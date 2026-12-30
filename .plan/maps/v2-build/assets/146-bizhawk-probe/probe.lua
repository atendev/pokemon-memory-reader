local out = io.open("/tmp/lua.log", "w")
local function log(...)
    local t = {}
    for i = 1, select("#", ...) do t[#t + 1] = tostring((select(i, ...))) end
    out:write(table.concat(t, " "), "\n")
    out:flush()
end
log("version", _VERSION)
log("cpath", package.cpath)
local ok, socket = pcall(require, "socket.core")
log("require socket.core", ok, socket)
log("require socket (wrapper)", (pcall(require, "socket")))
if not ok then log("DONE"); return end

local lazy = socket.tcp()
log("tcp() then setoption before bind", lazy:setoption("reuseaddr", true))
lazy:close()
local server = assert(socket.tcp4())
assert(server:setoption("reuseaddr", true))
assert(server:bind("127.0.0.1", 7427))
assert(server:listen(1))
server:settimeout(0)
log("listening")
local client, mode = nil, "yield"
while true do
    if not client then
        client = server:accept()
        if client then client:settimeout(0); log("accepted") end
    else
        local line = client:receive("*l")
        if line == "pause" then client:send("ok\n"); _G.client.pause()
        elseif line == "unpause" then client:send("ok\n"); _G.client.unpause()
        elseif line == "frameadvance" then client:send("ok\n"); mode = "frameadvance"
        elseif line == "ping" then
            client:send(string.format("frame=%d paused=%s mode=%s\n", emu.framecount(), tostring(_G.client.ispaused()), mode))
        end
    end
    if mode == "yield" then emu.yield() else emu.frameadvance() end
end
