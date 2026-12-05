#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "emscripten.h"

extern "C" {
    EMSCRIPTEN_KEEPALIVE
    char* parse_markdown(const char* md) {
        // 如果第一行是 # ，就转成 h1
        if (md[0] == '#' && md[1] == ' ') {
            char* out = (char*)malloc(strlen(md) + 30);
            sprintf(out, "<h1>%s</h1>", md + 2);
            return out;
        }
        char* out = (char*)malloc(strlen(md) + 10);
        sprintf(out, "<p>%s</p>", md);
        return out;
    }
}