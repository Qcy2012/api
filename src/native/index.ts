import fs from 'fs';
import path from 'path';
import { WASI } from 'wasi'; // 1. 引入 Node.js 的 WASI 模块

let wasmInstance: WebAssembly.Instance | null = null;

// ==========================================
// 1. WASM 初始化加载
// ==========================================
try {
  const wasmPath = path.join(process.cwd(), 'wasm', 'math.wasm');
  if (fs.existsSync(wasmPath)) {
    const wasmBuffer = fs.readFileSync(wasmPath);
    const wasmModule = new WebAssembly.Module(wasmBuffer);
    
    // 2. 创建 WASI 实例
    const wasi = new WASI({
      version: 'preview1',
      args: [],
      env: {},
    });

    // 3. 注入 wasi_snapshot_preview1
    wasmInstance = new WebAssembly.Instance(wasmModule, {
      ...wasi.getImportObject(), // 关键：提供 WASI 接口
      env: {
        emscripten_notify_memory_growth: () => {},
      }
    });
    
    console.log('✅ math.wasm loaded successfully');
  } else {
    console.log('⚠️ math.wasm not found, falling back to JS');
  }
} catch (err) {
  console.error('❌ Failed to load math.wasm:', err);
}

// ==========================================
// 2. 通用辅助函数：将 JS 字符串写入 WASM 内存并调用
// ==========================================
function callWasmStringFunction(funcName: string, input: string, extraArgs: any[] = []): string {
  if (!wasmInstance) throw new Error('WASM not loaded');
  
  const exports = wasmInstance.exports as any;
  const memory = exports.memory as WebAssembly.Memory;

  // 写入数据
  const bytes = new TextEncoder().encode(input + '\0');
  const ptr = exports.malloc(bytes.length);
  new Uint8Array(memory.buffer).set(bytes, ptr);

  // 调用函数（传入指针和其他参数）
  const resultPtr = exports[funcName](ptr, ...extraArgs);

  // 读取结果
  const resultBytes = new Uint8Array(memory.buffer, resultPtr);
  let end = 0;
  while (resultBytes[end] !== 0) end++;
  const resultText = new TextDecoder().decode(resultBytes.slice(0, end));

  // 释放内存
  exports.free(ptr);
  exports.free(resultPtr);

  return resultText;
}

// ==========================================
// 3. 导出给 API 路由使用的方法
// ==========================================
export const mathNative = {
  
  // [旧版保留] 大数计算 n*(n+1)/2
  heavyCompute(n: string | number): { result: string, backend: string } {
    const inputStr = String(n);
    if (wasmInstance && (wasmInstance.exports as any).heavy_compute) {
      try {
        const result = callWasmStringFunction('heavy_compute', inputStr);
        return { result, backend: 'wasm' };
      } catch (err) {
        console.error("WASM heavyCompute error:", err);
      }
    }
    // JS 降级
    const inputBigInt = BigInt(inputStr);
    const resultBigInt = (inputBigInt * (inputBigInt + 1n)) / 2n;
    return { result: resultBigInt.toString(), backend: 'js' };
  },

  // [旧版保留] 凯撒密码
  caesarCipher(text: string, shift: number): { result: string, backend: string } {
    if (wasmInstance && (wasmInstance.exports as any).caesar_cipher) {
      try {
        const result = callWasmStringFunction('caesar_cipher', text, [shift]);
        return { result, backend: 'wasm' };
      } catch (err) {
        console.error("WASM caesarCipher error:", err);
      }
    }
    // JS 降级
    let res = '';
    for (let i = 0; i < text.length; i++) {
      let c = text.charCodeAt(i);
      if (c >= 97 && c <= 122) res += String.fromCharCode((c - 97 + shift) % 26 + 97);
      else if (c >= 65 && c <= 90) res += String.fromCharCode((c - 65 + shift) % 26 + 65);
      else res += text[i];
    }
    return { result: res, backend: 'js' };
  },

  // [新增] 极速 Hash 计算
  computeHash(text: string): { result: string, backend: string } {
    if (wasmInstance && (wasmInstance.exports as any).compute_hash) {
      try {
        const result = callWasmStringFunction('compute_hash', text);
        return { result, backend: 'wasm' };
      } catch (err) {
        console.error("WASM computeHash error:", err);
      }
    }
    // JS 降级 (简单模拟，实际可引入 crypto 库)
    return { result: 'JS_FALLBACK_HASH_' + text.length, backend: 'js' };
  },

  // [新增] Markdown 渲染
  parseMarkdown(markdown: string): { result: string, backend: string } {
    if (wasmInstance && (wasmInstance.exports as any).parse_markdown) {
      try {
        const result = callWasmStringFunction('parse_markdown', markdown);
        return { result, backend: 'wasm' };
      } catch (err) {
        console.error("WASM parseMarkdown error:", err);
      }
    }
    // JS 降级
    return { result: `<p>${markdown}</p>`, backend: 'js' };
  },

  // [新增] 二维码 SVG 生成
  generateQrCode(text: string): { result: string, backend: string } {
    if (wasmInstance && (wasmInstance.exports as any).generate_qr) {
      try {
        const result = callWasmStringFunction('generate_qr', text);
        return { result, backend: 'wasm' };
      } catch (err) {
        console.error("WASM generateQrCode error:", err);
      }
    }
    // JS 降级
    return { 
      result: `<svg width="100" height="100"><rect width="100" height="100" fill="black"/><text x="10" y="50" fill="white">${text}</text></svg>`, 
      backend: 'js' 
    };
  }
};