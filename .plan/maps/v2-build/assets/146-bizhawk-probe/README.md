# BizHawk on Linux probe

Checked on 2026-12-30 with BizHawk 2.11.1 (`BizHawk-2.11.1-linux-x64.tar.gz`, SHA-256 `38c9c12287e337a0a6923fd527767c853457d61d71e7d8ad1a772d64ce8bc93f`), in an Arch Linux Docker container with Mono 6.12.0, Lua 5.4.9 and `lua54-socket` 3.1.0, on a virtual X screen with a silent audio device and no network. The ROM is our own 32 KiB loop, made by `mkrom.py`.

`run.sh` runs inside the container, with this folder at `/work`, the unpacked release at `/dl`, and for `dropin` a copy of `socket/core.so` at `/dropin`:

- `plain`: the `Dockerfile` image as it is.
- `system`: the same image plus `pacman -S lua54-socket`.
- `dropin`: the plain image, with only `core.so` copied into `BizHawk/Lua/socket/`.

`output.txt` is what each run printed, with two cuts: the list of searched paths in the `plain` error, and the `# emulator output` section (BizHawk's own console lines).
