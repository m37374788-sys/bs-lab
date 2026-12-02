import struct, sys
p = sys.argv[1]
d = open(p,'rb').read()
assert d[:4] == b'\x7fELF' and d[4] == 1 and d[5] == 1
shoff, = struct.unpack_from('<I', d, 0x20)
shentsize, shnum = struct.unpack_from('<HH', d, 0x2e)
img = bytearray()
for i in range(shnum):
    o = shoff + i*shentsize
    name, typ, flags, addr, off, size = struct.unpack_from('<IIIIII', d, o)
    if typ != 1 or not (flags & 4) or size == 0:
        continue
    end = addr + size
    if end > len(img): img += bytes(end - len(img))
    seg = d[off:off+size]
    if img[addr:end] != bytes(size):
        sys.exit('overlap at %#x' % addr)
    img[addr:end] = seg
    if addr % 2: sys.exit('odd section addr %#x' % addr)
open(sys.argv[2],'wb').write(bytes(img))
print('image %d bytes' % len(img))
