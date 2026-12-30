import os, socket, time

def lua_log():
    return open("/tmp/lua.log").read() if os.path.exists("/tmp/lua.log") else ""

for _ in range(600):
    if "listening" in lua_log() or "DONE" in lua_log():
        break
    time.sleep(0.1)
print(lua_log())
if "listening" not in lua_log():
    raise SystemExit
s = socket.create_connection(("127.0.0.1", 7427), timeout=2)
f = s.makefile("r")

def ask(cmd):
    t = time.monotonic()
    s.sendall((cmd + "\n").encode())
    try:
        r = f.readline().strip()
    except TimeoutError:
        r = "NO REPLY in 2 s"
    print(f"{cmd:12} -> {r}  ({(time.monotonic() - t) * 1000:.1f} ms)", flush=True)

def pings(n, gap=0.5):
    for _ in range(n):
        ask("ping")
        time.sleep(gap)

print("# running"); pings(3)
print("# paused, script loops on emu.yield()"); ask("pause"); time.sleep(0.5); pings(5)
print("# unpaused"); ask("unpause"); time.sleep(0.5); pings(2)
print("# paused, script loops on emu.frameadvance()"); ask("frameadvance"); ask("pause"); time.sleep(0.5); ask("ping")
