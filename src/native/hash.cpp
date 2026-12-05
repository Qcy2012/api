#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include "emscripten.h"

// 简化的内部 xxHash32 算法实现
static inline uint32_t rotl32(uint32_t x, int8_t r) { return (x << r) | (x >> (32 - r)); }
#define PRIME32_1 2654435761U
#define PRIME32_2 2246822519U
#define PRIME32_3 3266489917U
#define PRIME32_4 668265263U
#define PRIME32_5 374761393U

uint32_t XXH32(const void* input, size_t len, uint32_t seed) {
    const uint8_t* p = (const uint8_t*)input;
    const uint8_t* const bEnd = p + len;
    uint32_t h32;
    if (len >= 16) {
        const uint8_t* const limit = bEnd - 16;
        uint32_t v1 = seed + PRIME32_1 + PRIME32_2;
        uint32_t v2 = seed + PRIME32_2;
        uint32_t v3 = seed + 0;
        uint32_t v4 = seed - PRIME32_1;
        do {
            v1 += ((uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24)) * PRIME32_2;
            v1 = rotl32(v1, 13); v1 *= PRIME32_1; p += 4;
            v2 += ((uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24)) * PRIME32_2;
            v2 = rotl32(v2, 13); v2 *= PRIME32_1; p += 4;
            v3 += ((uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24)) * PRIME32_2;
            v3 = rotl32(v3, 13); v3 *= PRIME32_1; p += 4;
            v4 += ((uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24)) * PRIME32_2;
            v4 = rotl32(v4, 13); v4 *= PRIME32_1; p += 4;
        } while (p <= limit);
        h32 = rotl32(v1, 1) + rotl32(v2, 7) + rotl32(v3, 12) + rotl32(v4, 18);
    } else {
        h32 = seed + PRIME32_5;
    }
    h32 += (uint32_t)len;
    while (p + 4 <= bEnd) { h32 += ((uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24)) * PRIME32_3; h32 = rotl32(h32, 17) * PRIME32_4; p += 4; }
    while (p < bEnd) { h32 += (*p) * PRIME32_5; h32 = rotl32(h32, 11) * PRIME32_1; p++; }
    h32 ^= h32 >> 15; h32 *= PRIME32_2; h32 ^= h32 >> 13; h32 *= PRIME32_3; h32 ^= h32 >> 16;
    return h32;
}

extern "C" {
    // 返回十六进制字符串形式
    EMSCRIPTEN_KEEPALIVE
    char* compute_hash(const char* str) {
        uint32_t h = XXH32(str, strlen(str), 0);
        char* out = (char*)malloc(9);
        for (int i = 7; i >= 0; i--) {
            int v = h & 0xF;
            out[i] = v < 10 ? '0' + v : 'a' + (v - 10);
            h >>= 4;
        }
        out[8] = '\0';
        return out;
    }
}