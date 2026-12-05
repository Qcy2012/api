#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "emscripten.h"

extern "C" {
    EMSCRIPTEN_KEEPALIVE
    char* parse_markdown(const char* md) {
        char* out = (char*)malloc(strlen(md) + 50);
        
        // 查找换行符
        const char* newline = strchr(md, '\n');
        
        if (md[0] == '#' && md[1] == ' ') {
            if (newline) {
                // 有换行，拆分为标题和段落
                int title_len = newline - (md + 2);
                sprintf(out, "<h1>%.*s</h1>\n<p>%s</p>", title_len, md + 2, newline + 1);
            } else {
                // 只有单行标题
                sprintf(out, "<h1>%s</h1>", md + 2);
            }
        } else {
            // 没有标题，直接包装为段落
            sprintf(out, "<p>%s</p>", md);
        }
        return out;
    }
}