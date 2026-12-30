#!/bin/sh
# usage: run.sh <plain|system|dropin> inside the container
cp -r /dl/BizHawk-2.11.1-linux-x64 /tmp/bh
[ "$1" = dropin ] && cp /dropin/core.so /tmp/bh/Lua/socket/core.so
python /work/mkrom.py
Xvfb :99 -screen 0 1280x1024x24 >/tmp/x.log 2>&1 &
sleep 2
ALSOFT_DRIVERS=null DISPLAY=:99 HOME=/tmp TERM=dumb timeout 90 /tmp/bh/EmuHawkMono.sh --lua=/work/probe.lua /tmp/loop.gb >/tmp/hawk.log 2>&1 &
python -u /work/drive.py
echo "# emulator output"; grep -v '^$' /tmp/hawk.log | head -30
