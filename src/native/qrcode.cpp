#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "emscripten.h"
#include "qrcodegen.h"

extern "C" {
    EMSCRIPTEN_KEEPALIVE
    char* generate_qr(const char* text) {
        // 1. 初始化并生成二维码矩阵
        uint8_t qrcode[qrcodegen_BUFFER_LEN_MAX];
        uint8_t tempBuffer[qrcodegen_BUFFER_LEN_MAX];
        
        bool ok = qrcodegen_encodeText(
            text, 
            tempBuffer, 
            qrcode, 
            qrcodegen_Ecc_LOW,
            qrcodegen_VERSION_MIN, 
            qrcodegen_VERSION_MAX, 
            qrcodegen_Mask_AUTO, 
            true
        );
        
        if (!ok) {
            char* err = (char*)malloc(20);
            strcpy(err, "<svg>Error</svg>");
            return err;
        }

        // 2. 开始拼接 SVG 字符串
        int size = qrcodegen_getSize(qrcode);
        // 每个方块（像素）放大 4 倍
        int scale = 4; 
        int svgSize = size * scale;
        
        // 预留足够大的内存 (svg 文本)
        char* svg = (char*)malloc(size * size * 50 + 100);
        char* ptr = svg;
        
        ptr += sprintf(ptr, "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 %d %d' width='%d' height='%d'><rect width='100%%' height='100%%' fill='white'/>", svgSize, svgSize, svgSize, svgSize);

        // 3. 遍历矩阵，把黑色方块画出来
        for (int y = 0; y < size; y++) {
            for (int x = 0; x < size; x++) {
                if (qrcodegen_getModule(qrcode, x, y)) {
                    ptr += sprintf(ptr, "<rect x='%d' y='%d' width='%d' height='%d' fill='black'/>", x * scale, y * scale, scale, scale);
                }
            }
        }
        
        ptr += sprintf(ptr, "</svg>");
        return svg;
    }
}