#include <stdint.h>
#include <stddef.h>
#ifdef HAVE_CRC32
#include <zlib.h>
#else
uint32_t crc32(uint32_t crc, const void* buf, size_t size);
#endif
uint32_t doCrc32(const void* buf, size_t size);
