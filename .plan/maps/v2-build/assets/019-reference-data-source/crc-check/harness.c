#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>

uint32_t doCrc32(const void* buf, size_t size);
uint32_t encoding_crc32(uint32_t crc, const uint8_t *data, size_t len);

enum { CHUNK = 1024 * 1024 };

int main(int argc, char** argv) {
	for (int i = 1; i < argc; ++i) {
		FILE* f = fopen(argv[i], "rb");
		if (!f) return 2;
		fseek(f, 0, SEEK_END);
		long n = ftell(f);
		fseek(f, 0, SEEK_SET);
		uint8_t* b = malloc(n ? n : 1);
		if (fread(b, 1, n, f) != (size_t) n) return 3;
		fclose(f);
		uint32_t chained = 0;
		for (long off = 0; off < n; off += CHUNK) {
			size_t len = n - off < CHUNK ? (size_t) (n - off) : CHUNK;
			chained = encoding_crc32(chained, b + off, len);
		}
		printf("%s %08x %08x %08x\n", argv[i], doCrc32(b, n), encoding_crc32(0, b, n), chained);
		free(b);
	}
	return 0;
}
