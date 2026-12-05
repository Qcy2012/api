#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "emscripten.h"

extern "C" {
    EMSCRIPTEN_KEEPALIVE
    char* generate_qr(const char* text) {
        // 此处返回一个模拟的 SVG 响应
        char* svg = (char*)malloc(500);
        sprintf(svg, "<svg width='100' height='100'><rect width='100' height='100' fill='black'/><text x='10' y='50' fill='white'>%s</text></svg>", text);
        return svg;
    }
}