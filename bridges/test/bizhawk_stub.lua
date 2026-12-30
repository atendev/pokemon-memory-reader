-- Runs a generated bizhawk.lua against a stub of BizHawk's Lua API and LuaSocket, under stock Lua.
-- The stub copies what BizHawk 2.11.1 on Linux did when probed: the domain names, the uppercase
-- hash with no prefix, `NULL` with no ROM and memory calls that throw there.
--
--   lua bizhawk_stub.lua BRIDGE.lua READ_FRAME_HEX
--
-- Output lines: `bind FAMILY HOST PORT`, `reuseaddr`, `send HEX`, `log TEXT`, `closed NAME`, `step N`.
-- STUB_NO_SOCKET=1 removes LuaSocket, STUB_BIND_FAILURES and STUB_TICK work as in mgba_stub.lua.

local bridge_path, read_hex = arg[1], arg[2]

local function to_hex(s)
  return (s:gsub(".", function(c) return string.format("%02x", c:byte()) end))
end

local function from_hex(hex)
  return (hex:gsub("%x%x", function(h) return string.char(tonumber(h, 16)) end))
end

local function domain(code, size)
  return { code = code, size = size }
end

local games = {
  gba = {
    system = "GBA",
    hash = "03636E97190D4F5C3A230748B47484652DD43617",
    name = "loop",
    domains = { ROM = domain(1, 1048576), EWRAM = domain(2, 262144), IWRAM = domain(3, 32768), SRAM = domain(6, 131072) },
  },
  gbc = {
    system = "GBC",
    hash = "SHA1:E87856A7BE53646BC715354355047937DEF5EE4C",
    name = "",
    domains = { ROM = domain(1, 32768), WRAM = domain(4, 32768), HRAM = domain(5, 127) },
  },
  sgb = {
    system = "SGB",
    hash = "B9BABC33262ADF100F2130448B73BFDB784B0D41",
    name = "loop",
    domains = { ROM = domain(1, 32768), WRAM = domain(4, 8192), HRAM = domain(5, 127), CartRAM = domain(6, 8192) },
  },
  nes = { system = "NES", hash = "B9BABC33262ADF100F2130448B73BFDB784B0D41", name = "other", domains = {} },
}

local current = games.gba

local function loaded()
  if current == nil then error("NullHawk does not implement memory domains") end
  return current
end

gameinfo = {
  getromhash = function() return current and current.hash or "" end,
  getromname = function() return current and current.name or "Null" end,
}

memory = {
  getmemorydomainlist = function()
    local list, i = {}, 0
    for name in pairs(loaded().domains) do
      list[i] = name
      i = i + 1
    end
    return list
  end,
  getmemorydomainsize = function(name) return loaded().domains[name].size end,
  read_bytes_as_array = function(offset, length, name)
    local d = loaded().domains[name]
    local bytes = {}
    for i = 1, length do bytes[i] = ((offset + i - 1) * 7 + d.code) % 256 end
    return bytes
  end,
}

client = { getversion = function() return "2.11.1" end }
console = { log = function(text) print("log " .. text) end }

local on_exit
event = { onexit = function(fn) on_exit = fn end }

local bind_failures = tonumber(os.getenv("STUB_BIND_FAILURES") or "0")
local fake_now = 1000
local tick = tonumber(os.getenv("STUB_TICK") or "0")
os.time = function() return fake_now end

local inbox = ""
local sent = {}
local accepted = false

-- LuaSocket with `settimeout(0)`: nothing to do is `nil, "timeout"`, and a short send reports how far it got.
local peer = {}
function peer:settimeout() end
function peer:receive()
  if #inbox == 0 then return nil, "timeout", "" end
  local data = inbox
  inbox = ""
  return nil, "timeout", data
end
function peer:send(data)
  local n = math.min(#data, 100)
  sent[#sent + 1] = data:sub(1, n)
  if n < #data then return nil, "timeout", n end
  return n
end
function peer:close() print("closed peer") end

local function server(family)
  local s = {}
  function s:setoption(name) if name == "reuseaddr" then print("reuseaddr") end return 1 end
  function s:bind(host, port)
    print("bind " .. family .. " " .. host .. " " .. port)
    if bind_failures > 0 then
      bind_failures = bind_failures - 1
      return nil, "address already in use"
    end
    return 1
  end
  function s:listen() return 1 end
  function s:settimeout() end
  function s:accept()
    if accepted then return nil, "timeout" end
    accepted = true
    return peer
  end
  function s:close() print("closed server") end
  return s
end

if not os.getenv("STUB_NO_SOCKET") then
  package.preload["socket.core"] = function()
    return {
      tcp4 = function() return server("tcp4") end,
      tcp6 = function() return server("tcp6") end,
    }
  end
else
  package.path, package.cpath = "", ""
end

-- Each step is one turn of the bridge's loop. `before` changes the emulator ahead of that turn.
local before = {
  [2] = function() inbox = from_hex(read_hex) end,
  [3] = function() end,
  [6] = function() current = games.gbc end,
  [7] = function() current = games.sgb end,
  [8] = function() current = games.nes end,
  [9] = function() current = nil end,
}
local LAST_STEP = 9
local step = 1
local STOP = {}

emu = {
  getsystemid = function() return current and current.system or "NULL" end,
  yield = function()
    for _, data in ipairs(sent) do print("send " .. to_hex(data)) end
    sent = {}
    print("step " .. step)
    if step == LAST_STEP then error(STOP) end
    step = step + 1
    fake_now = fake_now + tick
    if before[step] then before[step]() end
  end,
}

local ok, err = pcall(dofile, bridge_path)
if not ok and err ~= STOP then
  print("error " .. tostring(err))
  os.exit(1)
end
if on_exit then on_exit() end
