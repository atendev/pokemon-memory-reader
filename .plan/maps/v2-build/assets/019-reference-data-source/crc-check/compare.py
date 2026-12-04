import os
import subprocess
import sys
import zlib

work, binaries = sys.argv[1], sys.argv[2:]
cases = {"check.bin": b"123456789", "empty.bin": b""}
for size in (1, 7, 4096, 1 << 20, (1 << 20) + 3, 2 << 20, 16 << 20):
    cases[f"rand_{size}.bin"] = os.urandom(size)
paths = []
for name, data in cases.items():
    path = os.path.join(work, name)
    with open(path, "wb") as f:
        f.write(data)
    paths.append(path)
bad = 0
for binary in binaries:
    out = subprocess.run([binary, *paths], capture_output=True, text=True, check=True).stdout
    for line in filter(None, out.split("\n")):
        path, mgba, ra_whole, ra_chunked = line.split()
        with open(path, "rb") as f:
            want = format(zlib.crc32(f.read()) & 0xFFFFFFFF, "08x")
        ok = mgba == ra_whole == ra_chunked == want
        bad += not ok
        print(os.path.basename(binary), os.path.basename(path), "zlib", want, "mgba", mgba,
              "ra", ra_whole, "ra_1MiB_chunks", ra_chunked, "OK" if ok else "MISMATCH")
sys.exit(1 if bad else 0)
