# Our own 32 KiB Game Boy ROM that loops forever, so a core runs without any real game.
rom = bytearray(0x8000)
rom[0x100:0x104] = bytes([0x00, 0xC3, 0x50, 0x01])  # nop; jp 0x150
rom[0x134:0x13B] = b"LOOPROM"
rom[0x150:0x152] = bytes([0x18, 0xFE])              # jr -2
x = 0
for b in rom[0x134:0x14D]:
    x = (x - b - 1) & 0xFF
rom[0x14D] = x
open("/tmp/loop.gb", "wb").write(rom)
