# Emulator ROM hashes

Ticket 019, sub-question: what bytes does each emulator's reported ROM hash cover, and does it equal the No-Intro hash of a clean full dump?

Status: stopped by a rate limit on 2026-11-13. mGBA and RetroArch are written, except the items under "Open items". BizHawk is not written. The CRC-32 check under "Open items" was run afterwards by the main thread (see "CRC-32 check run"). Everything below was read on 2026-11-13.

Sources and versions. mGBA is read at tag `0.10.5` (the latest release, 2025-03-09; the `0.10` branch tip is the same commit, `26b7884`) and at master `d58ea8a` (2026-11-12). Master is the unreleased `0.11.0` (`CHANGES` line 1 reads "0.11.0: (Future)"). Claims marked **inferred** or **unverified** were not confirmed in a primary source. The No-Intro side is assumed from the task statement (hashes of the whole clean dump); no DAT was read for this note.

## mGBA

### What `emu:checksum` returns

- The Lua binding `_mScriptCoreChecksum` calls `core->checksum(core, data, type)` and returns the bytes as a Lua string through `mScriptStringCreateFromBytes`. The string holds raw bytes, not hex text. A CRC32 is 4 bytes, stored big-endian (the source comment says "let's just make it big endian for Lua"). The bridge has to hex-encode it itself, for example `("%02x%02x%02x%02x"):format(s:byte(1, 4))` (our suggestion, not mGBA code). An unknown type returns null.
  Sources: [scripting.c @0.10.5, lines 305-326](https://github.com/mgba-emu/mgba/blob/0.10.5/src/core/scripting.c#L305-L326), [scripting.c @master d58ea8a, lines 349-376](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/core/scripting.c#L349-L376).
- The method is registered as `checksum` on `mCore` with the doc string "Get the checksum of the loaded ROM" and a default argument of `mCHECKSUM_CRC32`, so `emu:checksum()` with no argument also returns the CRC32.
  Sources: scripting.c @0.10.5 lines 428, 489-490, 556-557; scripting.c @master lines 506, 572-573, 643-644.
- Each core fills the buffer from a stored field. `_GBACoreChecksum` and `_GBCoreChecksum` copy `romCrc32` out of the `GBA` or `GB` struct for `mCHECKSUM_CRC32`.
  Sources: [gba/core.c @0.10.5, lines 583-587](https://github.com/mgba-emu/mgba/blob/0.10.5/src/gba/core.c#L583-L587), [gb/core.c @0.10.5, lines 487-491](https://github.com/mgba-emu/mgba/blob/0.10.5/src/gb/core.c#L487-L491), [gba/core.c @master, lines 700-705](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/gba/core.c#L700-L705), [gb/core.c @master, lines 540-545](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/gb/core.c#L540-L545).

### Checksum kinds and the version that added them

- Release 0.10.5 and the whole 0.10 line know only `mCHECKSUM_CRC32`. Source: [core.h @0.10.5, lines 31-33](https://github.com/mgba-emu/mgba/blob/0.10.5/include/mgba/core/core.h#L31-L33).
- Master adds `mCHECKSUM_MD5` and `mCHECKSUM_SHA1`. Source: [interface.h @master, lines 202-206](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/include/mgba/core/interface.h#L202-L206). The commits are `2ccfde0f3` "Core: Add MD5 hashing for ROMs" (2024-10-08), `9f5c2aa00` "Scripting: Expose MD5 checksum" (2025-01-01) and `eb781d290` "Core: Add SHA1 hashing for ROMs" (2025-03-30). `CHANGES` @master lists the MD5 and SHA1 entries (lines 81 and 83) in the first section, which is the unreleased 0.11.0. So no released mGBA exposes MD5 or SHA-1 to Lua yet. A bridge that needs one must use CRC32 on 0.10.x.
- `emu:checksum` exists since 0.10.0 (2022-10-11), the first release with scripting. Commit `b84a549e8` "Scripting: Expose mCore.checksum function" (2022-05-28) is an ancestor of tag `0.10.0` (GitHub compare of `0.10.0...b84a549e8` reports 0 ahead, 284 behind), and `_mScriptCoreChecksum` is in the `0.10.0` tag's `scripting.c`.
  Sources: [CHANGES @0.10 branch, line 137](https://github.com/mgba-emu/mgba/blob/0.10/CHANGES#L137), [commit b84a549e8](https://github.com/mgba-emu/mgba/commit/b84a549e8).
- The C-level generic `core->checksum` is older. `CHANGES` line 1358 ("Core: Add generic checksum function") sits under the 0.6.0 header (2017-07-16). It is not reachable from scripts before 0.10.0.

### GBA: what `romCrc32` covers

- `GBALoadROM` sets `gba->romCrc32 = doCrc32(gba->memory.rom, gba->pristineRomSize)`. `pristineRomSize` is `vf->size(vf)`, the byte size of the file as opened, clamped to 32 MiB (`GBA_SIZE_ROM0`). For a normal ROM the CRC therefore covers every byte of the file and nothing else.
  Sources: [gba.c @0.10.5, line 450 (size at 407, clamp at 409-425)](https://github.com/mgba-emu/mgba/blob/0.10.5/src/gba/gba.c#L450), [gba.c @master, line 475 (size at 432, clamp at 434-450)](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/gba/gba.c#L475).
- Padding and mirroring do not change it. The CRC call comes before the block that copies a ROM whose size is not a power of two into a 32 MiB buffer (flash cart behavior, master lines 476-486). The 1 MiB mirroring (master lines 451-463) writes its copies after the first MiB, and the CRC length stays 1 MiB.
- A patch changes it. `GBAApplyPatch` ends with `gba->romCrc32 = doCrc32(gba->memory.rom, gba->memory.romSize)` over the patched buffer. If the patch fails to apply, or its output is empty or larger than 32 MiB, the function returns first and the CRC stays that of the unpatched file.
  Sources: [gba.c @0.10.5, lines 521-548, CRC at 547](https://github.com/mgba-emu/mgba/blob/0.10.5/src/gba/gba.c#L521-L548), [gba.c @master, lines 554-579, CRC at 578](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/gba/gba.c#L554-L579).

### GB and GBC: what `romCrc32` covers

- `GBLoadROM` sets `gb->romCrc32 = doCrc32(gb->memory.rom, gb->memory.romSize)`, where `romSize` equals `pristineRomSize`, the file size clamped to `GB_SIZE_CART_MAX`. A plain `.gb` or `.gbc` file is hashed whole. The value is set at load from the file bytes, so it does not depend on whether the core later runs the game in DMG or CGB mode (the only other assignments to `romCrc32` in `gb.c` are in `GBApplyPatch`).
  Sources: [gb.c @0.10.5, lines 161-190](https://github.com/mgba-emu/mgba/blob/0.10.5/src/gb/gb.c#L161-L190), [gb.c @master, lines 187-229](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/gb/gb.c#L187-L229).
- Two cases differ from "whole file". A file with a GBX footer is sized from the footer, so the 64 footer bytes are not hashed (`GBLoadGBX`; 0.10.5 lines 169-177, master lines 193-204). In master only, a file under 16 KiB (`GB_SIZE_CART_BANK0`) is copied into a padded buffer and the CRC covers the padded 16 KiB (master lines 212-219 and 229). Neither applies to a Pokemon dump.
- A patch changes it. `GBApplyPatch` recomputes the CRC over the patched ROM (0.10.5 line 506, master line 541), with the output clamped to `GB_SIZE_CART_MAX`.
  Sources: [gb.c @0.10.5, lines 471-508](https://github.com/mgba-emu/mgba/blob/0.10.5/src/gb/gb.c#L471-L508), [gb.c @master, lines 508-543](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/gb/gb.c#L508-L543).

### Patch auto-load, so patched hacks report the patched CRC

- `mCoreAutoloadPatch` looks in `core->dirs.patch` for a file named like the ROM with the suffix `.bps`, then `.ups`, then `.ips`, and applies the first it finds through `core->loadPatch`. The GBA and GB cores implement `loadPatch` by calling `GBAApplyPatch` and `GBApplyPatch`.
  Sources: [core.c @master, lines 270-290](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/core/core.c#L270-L290), [gba/core.c @master, lines 665-673](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/gba/core.c#L665-L673), [gb/core.c @master, lines 508-516](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/gb/core.c#L508-L516). The 0.10.5 function is at core.c lines 236-256 with the same call at line 253.
- The patch directory defaults to the ROM's own directory (`dirs->patch = dirs->base`, [directories.c @master, lines 67-68](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/core/directories.c#L67-L68)). The `patchPath` option overrides it (same file, lines 168-178).
- Callers. The Qt app calls `mCoreAutoloadPatch` when it starts a game ([CoreController.cpp @master, line 484](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/platform/qt/CoreController.cpp#L484)) and has a separate manual "load patch" path (`CoreController::loadPatch`, line 869). The command line frontend applies the file named by `--patch` or `-p` when given, and otherwise calls `mCoreAutoloadPatch` ([commandline.c @master, lines 267-274](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/feature/commandline.c#L267-L274)). `gui-runner.c` and the Python binding also call it; I did not read them.
- Consequence. When a `.ips`, `.ups` or `.bps` sits next to a clean ROM, `emu:checksum` returns the CRC32 of the patched result, not of the clean file. A manual patch applied mid-session changes the value again, so the bridge should read it after the game is running and may re-read it later. A ROM hack distributed as a complete ROM file is hashed as is.

### MD5 and SHA-1 in master, and the `C.CHECKSUM` constants

- Lua reaches the kinds through the `C.CHECKSUM` table. In 0.10.5 it holds only `CRC32` ([stdlib.c @0.10.5, lines 118-119](https://github.com/mgba-emu/mgba/blob/0.10.5/src/script/stdlib.c#L118-L119)). Master adds `MD5` and `SHA1` ([stdlib.c @master, lines 226-231](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/script/stdlib.c#L226-L231)).
- In master, MD5 and SHA-1 do not use the stored CRC field. When `romVf` is set they hash that open file from offset 0 to the end, with no size clamp (`md5File` seeks to 0 and reads to EOF in 2048-byte chunks, [md5.c @master, lines 208-228](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/util/md5.c#L208-L228)). Only when there is no `romVf` do they hash the mapped buffer (`pristineRomSize` bytes if the ROM is pristine, else `romSize`). Sources: [gba/core.c @master, lines 706-731](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/gba/core.c#L706-L731), [gb/core.c @master, lines 546-563](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/gb/core.c#L546-L563).
- `GBAApplyPatch` and `GBApplyPatch` never clear `romVf` (gba.c master lines 554-579, gb.c master lines 508-543). So once a patch is applied, MD5 and SHA-1 still describe the original unpatched file while CRC32 describes the patched ROM. **Inferred** from reading the code; I did not run it.

### Archives

- For a `.zip` or `.7z` input, `mDirectorySetOpenPath` opens the archive with `VDirOpenArchive`, takes the first entry that passes the core's ROM filter (`VDirFindFirst`), and gives that entry's `VFile` to `loadROM`. The patch lookup takes its base name from the archive's own path (`separatePath(path, dirname, dirs->baseName, 0)`). Source: [directories.c @master, lines 86-110](https://github.com/mgba-emu/mgba/blob/d58ea8a86f30598fbf3958585de3d33028535072/src/core/directories.c#L86-L110).
- The CRC is therefore taken from that entry's stream, which should be the decompressed ROM. I did not read the archive `VFile` implementations, so "decompressed" is **inferred**.

## RetroArch

Read at tag `v1.22.2` (commit `69a4f0e`, 2025-11-20, the latest release) of github.com/libretro/RetroArch. Links use that tag.

### What the reply contains

- `command_get_status` replies `GET_STATUS <PAUSED|PLAYING> <system_id>,<content basename>,crc32=<hex>` followed by a newline. `system_id` is the core info file's `system_id`, or the core's `library_name` when no info file matches. The basename is `path_basename(path_get(RARCH_PATH_BASENAME))`. Source: [command.c, lines 1034-1072](https://github.com/libretro/RetroArch/blob/v1.22.2/command.c#L1034-L1072).
- The CRC32 is printed with `%lx` (line 1064), which gives lowercase hex with no zero padding. A CRC of `0x0012abcd` prints as `12abcd`. The bridge must left-pad to 8 digits before it compares against a DAT value.
- When `CONTENT_ST_FLAG_IS_INITED` is not set, the reply is `GET_STATUS CONTENTLESS` and carries no CRC (lines 1066-1067). `content_init` sets that flag before it loads any content ([task_content.c, line 3095](https://github.com/libretro/RetroArch/blob/v1.22.2/tasks/task_content.c#L3095)). The function has no per-core branch, so every core that loads content gets the same `crc32=` field, computed by the frontend and not by the core.

### Where the value comes from

`content_get_crc()` returns `p_content->rom_crc`. When the `PENDING_ROM_CRC` flag is set it first computes the value from a stored path ([task_content.c, lines 2955-2970](https://github.com/libretro/RetroArch/blob/v1.22.2/tasks/task_content.c#L2955-L2970)). The flag and the stored path are set at load time. Three cases exist.

1. Core takes the content in memory (`need_fullpath` false), the file is not in an archive, and no soft patch applies. RetroArch stores the path and defers. `content_get_crc` then runs `file_crc32` on it, which reads at most the first 64 MiB (`CRC32_BUFFER_SIZE` 1 MiB times `CRC32_MAX_MB` 64). For a GB, GBC or GBA file that is the whole file. Sources: [lines 731-739](https://github.com/libretro/RetroArch/blob/v1.22.2/tasks/task_content.c#L731-L739), [lines 2904-2953](https://github.com/libretro/RetroArch/blob/v1.22.2/tasks/task_content.c#L2904-L2953).
2. Core takes the content in memory and the content comes from an archive, or a soft patch applied. RetroArch runs `encoding_crc32(0, content_data, content_size)` on the in-memory buffer at once ([lines 717-730](https://github.com/libretro/RetroArch/blob/v1.22.2/tasks/task_content.c#L717-L730)). For an archive the buffer is the decompressed entry (`file_archive_compressed_read`, line 679), so the value is a fresh CRC of the extracted bytes and not the CRC field stored in the zip directory. A bare `game.zip` path is first rewritten to `game.zip#<entry>`, taking the alphabetically first entry whose extension the core accepts ([lines 800-869](https://github.com/libretro/RetroArch/blob/v1.22.2/tasks/task_content.c#L800-L869)). If a soft patch applied, the buffer is the patched ROM.
3. Core needs a full path (`need_fullpath` true). RetroArch does not read the data. Archive content is extracted to a temporary file first (lines 990-996), unless the core sets `block_extract`, and the CRC is deferred to that file path ([lines 1078-1092](https://github.com/libretro/RetroArch/blob/v1.22.2/tasks/task_content.c#L1078-L1092)). The soft patch call sits inside `content_file_load_into_memory` only (lines 700-716), so no patch applies here and the CRC is that of the file as extracted.

The CRC is 0 when the first content item is a media type (`path_is_media_type`, lines 741-742 and 1090-1091) or when `file_crc32` cannot open or read the file (its doc comment says "or 0 if there was an error", line 2917). Neither applies to a normal ROM.

### Which cores take which path

- mGBA's libretro core sets `need_fullpath = false` and `block_extract = false`, so it takes case 1 or 2. Sources: [libretro.c @0.10.5, lines 404 and 412](https://github.com/mgba-emu/mgba/blob/0.10.5/src/platform/libretro/libretro.c#L404-L412), identical at master.
- The `libretro-core-info` repository lists `needs_fullpath = "false"` for `vbam`, `vba_next`, `gearboy` and `tgbdual`, and has no `needs_fullpath` key for `gpsp`, `gambatte` and `sameboy` ([libretro-core-info](https://github.com/libretro/libretro-core-info)). Those are metadata files, not each core's own `retro_get_system_info`, and I did not read the core sources.

### Soft patching, so patched hacks report the patched CRC

- Soft patching is on unless something blocks it (`CONTENT_INFO_FLAG_PATCH_IS_BLOCKED`, lines 704-715). `patch_content` tries IPS, then BPS, then UPS, then Xdelta, applies the first one it finds, and then tries numbered extras (the code comment reads `try to patch "*.ipsX"`). Source: [task_patch.c, lines 873-935](https://github.com/libretro/RetroArch/blob/v1.22.2/tasks/task_patch.c#L873-L935).
- The patch file names come from the content's base path (`runtime_content_path_basename`) plus `.ips`, `.bps`, `.ups` or `.xdelta` ([runloop.c, lines 4933-4975](https://github.com/libretro/RetroArch/blob/v1.22.2/runloop.c#L4933-L4975)).
- Result. With a core that takes content in memory, a patch file next to the ROM makes `crc32=` the CRC of the patched ROM, as in mGBA. A `need_fullpath` core is never patched, and its CRC is that of the unpatched file.

## Open items

- RetroArch and mGBA: `encoding_crc32` (whole, and chained over 1 MiB chunks in a re-created copy of `file_crc32`'s loop) and `doCrc32` (table and zlib builds) match zlib's CRC-32 on test buffers. **Checked**, see "CRC-32 check run". RetroArch's ARMv8 path was not run.
- No real dump has been hashed, and that No-Intro's CRC32 is the standard CRC-32 is assumed, not read from a No-Intro source. The mGBA bridge's HITL smoke test is the first chance to compare a reported CRC32 with a DAT value.
- RetroArch: confirm `patch_content` has no second caller in `task_content.c`, and read the numbered-extras loop (task_patch.c lines 933-990).
- mGBA: confirm whether a script given on the command line can run before `mCoreAutoloadPatch`. **Unverified.**
- BizHawk and the edge-case list (questions 3 and 4) are still to do.

## CRC-32 check run

Run by the main thread on 2026-11-13 after this note stopped. Re-run it with `crc-check/run.sh` (needs `gh`, `gcc`, zlib headers and `python3`). The script fetches mGBA `src/util/crc32.c` at tag `0.10.5` (lines 1-114) and RetroArch `libretro-common/encodings/encoding_crc32.c` at tag `v1.22.2` into a temp folder, so no emulator source enters the repo. It builds `crc-check/harness.c` twice with the stub headers in `crc-check/stubs/`: once on mGBA's own table code, and once with `HAVE_CRC32` so `doCrc32` calls zlib's `crc32`, as a zlib build of mGBA does. With `HAVE_CRC32` the fetched file defines no `crc32`, and glibc has none, so the linker can only resolve it from `-lz`. That build linked and ran. In `src/util/crc32.c` at `0.10.5`, `doCrc32` (lines 99-101) returns `crc32(0, buf, size)`, and the file defines `crc32` itself (lines 103-114) only under `#ifndef HAVE_CRC32`. So in the zlib build `doCrc32` calls zlib's `crc32`. Then `crc-check/compare.py` checks each binary against Python's `zlib.crc32`.

- Each test file gets four values: zlib, mGBA `doCrc32`, RetroArch `encoding_crc32` over the whole buffer, and `encoding_crc32` chained over 1 MiB chunks, a re-created copy of the loop `file_crc32` runs (the real function is not called) (`tasks/task_content.c` line 2919 at `v1.22.2`, `crc = encoding_crc32(crc, buf, nread)`).
- Test files: `123456789`, an empty file, and random files of 1, 7, 4096, 1 MiB, 1 MiB + 3, 2 MiB and 16 MiB.
- Result: all four values matched for every file in both builds, the script exited 0, and the check string gave `cbf43926`, the standard CRC-32 check value.
- Limits: RetroArch's ARMv8 instruction path was not compiled, because x86 does not define `__ARM_FEATURE_CRC32`. No real ROM was hashed, so the match to a DAT value rests on the assumption that No-Intro uses the standard CRC-32, and on the sections above, which show both emulators hash the whole unpatched file.
- Output of the main thread's run of `crc-check/run.sh` on 2026-11-13, before audit round 3:

```
crc_table check.bin zlib cbf43926 mgba cbf43926 ra cbf43926 ra_1MiB_chunks cbf43926 OK
crc_table empty.bin zlib 00000000 mgba 00000000 ra 00000000 ra_1MiB_chunks 00000000 OK
crc_table rand_1.bin zlib 2ebb67f1 mgba 2ebb67f1 ra 2ebb67f1 ra_1MiB_chunks 2ebb67f1 OK
crc_table rand_7.bin zlib 38345866 mgba 38345866 ra 38345866 ra_1MiB_chunks 38345866 OK
crc_table rand_4096.bin zlib cf9704ae mgba cf9704ae ra cf9704ae ra_1MiB_chunks cf9704ae OK
crc_table rand_1048576.bin zlib 78da4308 mgba 78da4308 ra 78da4308 ra_1MiB_chunks 78da4308 OK
crc_table rand_1048579.bin zlib 4f132c6a mgba 4f132c6a ra 4f132c6a ra_1MiB_chunks 4f132c6a OK
crc_table rand_2097152.bin zlib f9138c68 mgba f9138c68 ra f9138c68 ra_1MiB_chunks f9138c68 OK
crc_table rand_16777216.bin zlib 81f303ea mgba 81f303ea ra 81f303ea ra_1MiB_chunks 81f303ea OK
crc_zlib check.bin zlib cbf43926 mgba cbf43926 ra cbf43926 ra_1MiB_chunks cbf43926 OK
crc_zlib empty.bin zlib 00000000 mgba 00000000 ra 00000000 ra_1MiB_chunks 00000000 OK
crc_zlib rand_1.bin zlib 2ebb67f1 mgba 2ebb67f1 ra 2ebb67f1 ra_1MiB_chunks 2ebb67f1 OK
crc_zlib rand_7.bin zlib 38345866 mgba 38345866 ra 38345866 ra_1MiB_chunks 38345866 OK
crc_zlib rand_4096.bin zlib cf9704ae mgba cf9704ae ra cf9704ae ra_1MiB_chunks cf9704ae OK
crc_zlib rand_1048576.bin zlib 78da4308 mgba 78da4308 ra 78da4308 ra_1MiB_chunks 78da4308 OK
crc_zlib rand_1048579.bin zlib 4f132c6a mgba 4f132c6a ra 4f132c6a ra_1MiB_chunks 4f132c6a OK
crc_zlib rand_2097152.bin zlib f9138c68 mgba f9138c68 ra f9138c68 ra_1MiB_chunks f9138c68 OK
crc_zlib rand_16777216.bin zlib 81f303ea mgba 81f303ea ra 81f303ea ra_1MiB_chunks 81f303ea OK
exit=0
```
