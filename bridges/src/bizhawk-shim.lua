-- BizHawk shim for the protocol core (spec 4.1, 4.9). The build step joins core.lua and this file
-- into one bizhawk.lua and fills the three @...@ settings below.
--
-- The API calls were checked live in BizHawk 2.11.1 on Linux (Gambatte, SameBoy and mGBA cores).
-- CI runs this file against a stub of those calls (bridges/test/bizhawk_stub.lua).
--
-- `core` is the protocol core, provided by the build step as a local before this code.

local HOST = "@HOST@"
local PORT = @PORT@
local BUILD = "@BUILD@"

local function log(text)
  console.log("PMR bridge: " .. text)
end

local ok, why = core.check_runtime()
if not ok then
  console.log("PMR bridge stopped: " .. why)
  return
end

-- `socket.core`, because BizHawk ships no `socket.lua` for `require("socket")` to find.
local have_socket, socket = pcall(require, "socket.core")
if not have_socket then
  console.log("PMR bridge stopped: LuaSocket is missing. On Linux install it for Lua 5.4 (lua54-socket on Arch, lua-socket on Debian and Ubuntu)"
    .. " or copy its socket/core.so into BizHawk's Lua/socket folder. " .. tostring(socket))
  return
end

local shim = {}

shim.bind_hint = "port " .. PORT .. ", adapters.bizhawk.port"
shim.log = log

function shim.info()
  return { bridge = "bizhawk", build = BUILD, emulator = { name = "BizHawk", version = client.getversion() } }
end

function shim.clock()
  return os.time()
end

-- BizHawk's system ids. SGB is a Game Boy game shown with a Super Game Boy border.
local PLATFORMS = { GB = "gb", GBC = "gb", SGB = "gb", GBA = "gba" }

-- Domain names to BizHawk's, per platform.
local DOMAIN_NAMES = {
  gba = { rom = "ROM", ewram = "EWRAM", iwram = "IWRAM" },
  gb = { rom = "ROM", wram = "WRAM", hram = "HRAM", sram = "CartRAM" },
}

local game_table = nil
local game_key = nil
local game_platform = nil

local function sha1_text(hash)
  local hex = hash:gsub("^SHA1:", "")
  if #hex == 40 and hex:match("^%x+$") then return hex:lower() end
  return nil
end

local function describe_game(system, hash)
  local platform = PLATFORMS[system] or "other"
  local names = DOMAIN_NAMES[platform]
  local domains = {}
  if names then
    local present = {}
    for _, name in pairs(memory.getmemorydomainlist()) do present[name] = true end
    for name, field in pairs(names) do
      if present[field] then domains[name] = memory.getmemorydomainsize(field) end
    end
  end
  local title = gameinfo.getromname()
  game_platform = platform
  return {
    platform = platform,
    romName = title ~= "" and title or nil,
    crc32 = nil,
    sha1 = names and sha1_text(hash) or nil,
    domains = domains,
  }
end

-- A script outlives a ROM change and gets no event for it, so each call compares the system and hash.
function shim.game()
  local system = emu.getsystemid()
  -- "NULL" is BizHawk with no ROM, where the memory calls throw.
  if system == "NULL" then
    game_table, game_key, game_platform = nil, nil, nil
    return nil
  end
  local hash = gameinfo.getromhash()
  local key = system .. " " .. hash
  if key ~= game_key then
    game_table, game_key = describe_game(system, hash), key
  end
  return game_table
end

local CHUNK = 4096 -- table.unpack can't take 64 KiB of values at once

function shim.read(domain, offset, length)
  local names = DOMAIN_NAMES[game_platform]
  local name = names and names[domain]
  if name == nil then error("no memory domain " .. tostring(domain), 0) end
  local bytes = memory.read_bytes_as_array(offset, length, name)
  local parts = {}
  for i = 1, #bytes, CHUNK do
    parts[#parts + 1] = string.char(table.unpack(bytes, i, math.min(i + CHUNK - 1, #bytes)))
  end
  return table.concat(parts)
end

-- Every socket still open, so stopping the script frees the port for the next load.
local open_sockets = {}

local function close_socket(sock)
  open_sockets[sock] = nil
  sock:close()
end

-- LuaSocket with a zero timeout, polled once per turn of the loop (spec 4.1).
local function wrap_connection(c)
  c:settimeout(0)
  open_sockets[c] = true
  local conn = {}
  function conn:receive()
    local data, err, partial = c:receive(4096)
    data = data or partial
    if data and #data > 0 then return data end
    if err == "timeout" then return "" end
    return nil, "closed"
  end
  function conn:send(data)
    local last, err, partial = c:send(data)
    if last then return last end
    if err == "timeout" then return partial end
    return nil, "closed"
  end
  function conn:close() close_socket(c) end
  return conn
end

function shim.bind()
  local make = HOST:find(":", 1, true) and socket.tcp6 or socket.tcp4
  local server, err = make()
  if not server then return nil, err end
  -- On Windows this option would let a second bridge take the same port.
  if package.config:sub(1, 1) ~= "\\" then server:setoption("reuseaddr", true) end
  local bound, bind_err = server:bind(HOST, PORT)
  local listening, listen_err
  if bound then listening, listen_err = server:listen(8) end
  if not listening then
    server:close()
    return nil, bind_err or listen_err
  end
  server:settimeout(0)
  open_sockets[server] = true
  local wrapped = {}
  function wrapped:accept()
    local c = server:accept()
    if c == nil then return nil end
    return wrap_connection(c)
  end
  return wrapped
end

local bridge = core.new(shim)

event.onexit(function()
  for sock in pairs(open_sockets) do close_socket(sock) end
end)

-- `emu.yield` also returns while the emulator is paused. `emu.frameadvance` would not (spec 4.8).
while true do
  bridge:step()
  emu.yield()
end
