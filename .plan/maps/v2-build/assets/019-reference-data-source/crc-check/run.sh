#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$(mktemp -d)"
work="$(mktemp -d)"
trap 'rm -rf "$src" "$work"' EXIT
gh api 'repos/mgba-emu/mgba/contents/src/util/crc32.c?ref=0.10.5' --jq .content | base64 -d | sed -n '1,114p' > "$src/mgba_crc32_core.c"
gh api 'repos/libretro/RetroArch/contents/libretro-common/encodings/encoding_crc32.c?ref=v1.22.2' --jq .content | base64 -d > "$src/ra_encoding_crc32.c"
gcc -O2 -std=c11 -I"$here/stubs" -o "$work/crc_table" "$here/harness.c" "$src/mgba_crc32_core.c" "$src/ra_encoding_crc32.c"
gcc -O2 -std=c11 -DHAVE_CRC32 -I"$here/stubs" -o "$work/crc_zlib" "$here/harness.c" "$src/mgba_crc32_core.c" "$src/ra_encoding_crc32.c" -lz
python3 -I "$here/compare.py" "$work" "$work/crc_table" "$work/crc_zlib"
