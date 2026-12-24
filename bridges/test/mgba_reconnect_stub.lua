-- Runs a generated mgba.lua against mGBA 0.10.5's socket lifetime, under stock Lua.
-- In 0.10.5 a connection's close() leaves its descriptor number in place, and the garbage
-- collector closes that number again when it frees the connection (src/script/socket.c). The system
-- hands out the lowest free number, so the second close can hit a newer connection.
--
--   lua mgba_reconnect_stub.lua BRIDGE.lua
--
-- Its recv() of a closed peer reads no bytes and reports whatever errno an earlier call left, so
-- only select() (hasdata) shows that something arrived.
-- The first listen() fails, so the bridge binds twice. Output lines, each after a late garbage
-- collection: `server fd N open|closed`, then `peer N fd N open|closed` for each connection.

local open_fds = {} -- descriptor -> "server" or peer number
local peer_gone = {}
local waiting = nil

local function lowest_free_fd()
  local fd = 3
  while open_fds[fd] do fd = fd + 1 end
  return fd
end

local ERRORS = { AGAIN = "temporary failure", ADDRESS_IN_USE = "address in use" }
local errno = nil

-- The C object. Its __gc is the deinit that runs close a second time.
local raw_mt = { __gc = function(raw)
  if open_fds[raw.fd] == nil then errno = "unknown error" end
  open_fds[raw.fd] = nil
end }

local hooks = {}
callbacks = { add = function(_, name, fn) hooks[name] = fn end }
console = { log = function() end, error = function(_, text) print("error " .. text) end }
C = { CHECKSUM = { CRC32 = 1 }, PLATFORM = { GBA = 0, GB = 1 } }
emu = nil

local last_fd = nil
local function open_raw(owner)
  last_fd = lowest_free_fd()
  open_fds[last_fd] = owner
  return setmetatable({ fd = last_fd }, raw_mt)
end

local function report(name, owner)
  print(name .. " fd " .. last_fd .. (open_fds[last_fd] == owner and " open" or " closed"))
end

local now = 1000
os.time = function() return now end
local listen_fails = true

local function accept_peer(peer)
  local raw = open_raw(peer)
  return {
    receive = function()
      local at = open_fds[raw.fd]
      if at == nil then return nil, "unknown error" end
      if peer_gone[at] then return nil, errno or "disconnected" end
      errno = ERRORS.AGAIN
      return nil, errno
    end,
    hasdata = function()
      local at = open_fds[raw.fd]
      return at == nil or peer_gone[at] == true
    end,
    send = function(_, data)
      if open_fds[raw.fd] == nil then return nil, "unknown error" end
      return #data
    end,
    close = function() open_fds[raw.fd] = nil end,
  }
end

socket = {
  ERRORS = ERRORS,
  bind = function()
    local raw = open_raw("server")
    return {
      listen = function()
        if listen_fails then
          listen_fails = false
          return nil, ERRORS.ADDRESS_IN_USE
        end
        return 1
      end,
      accept = function()
        if waiting == nil then
          errno = ERRORS.AGAIN
          return nil, errno
        end
        local peer = waiting
        waiting = nil
        return accept_peer(peer)
      end,
      close = function() open_fds[raw.fd] = nil end,
    }
  end,
}

-- The automatic collector stays off, so the late collection below is the only one the stub causes.
collectgarbage("stop")
dofile(arg[1])
now = now + 2
hooks.frame()
collectgarbage()
report("server", "server")

for peer = 1, 3 do
  waiting = peer
  hooks.frame()
  collectgarbage()
  hooks.frame()
  report("peer " .. peer, peer)
  peer_gone[peer] = true
  hooks.frame()
end
