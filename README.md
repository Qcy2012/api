# 🚀 WebAssembly Serverless API Hub

一个基于 **Node.js + TypeScript + WebAssembly (WASM)** 构建的商业级 Serverless API 平台。本项目彻底摆脱了传统 Node.js 原生插件（`.node`）繁琐的跨平台编译噩梦，通过 Emscripten 将硬核的 C/C++ 算法库编译为 WASM，并完美运行在 Vercel Serverless 环境中。

## ✨ 核心特性

- **无原生编译依赖**：零 `node-gyp`、零 MSVC，一次编译，跨平台/跨云端运行。
- **硬核 C++ 算力**：内置大数运算 (`__int128`)、XXH32 极速哈希、Markdown 渲染以及真正的 QRCode 生成。
- **高性能图像处理**：集成 Google `libwebp` C 库，在边缘进行极速 WebP 图像编码压缩。
- **跨语言沙箱**：基于 `omnilua` 的 Lua 代码安全隔离沙箱，支持超时熔断与指令数限制。
- **完整 SaaS 生态**：自带 JWT 注册登录、API Key 生成、Upstash Redis 每日额度扣减与滑动窗口限流。
- **开发者体验拉满**：全暗黑毛玻璃 UI 文档、实时在线测试、一键生成 cURL 调用代码。

## 🛠️ 技术栈

- **后端**: Node.js, TypeScript, Express (本地), Vercel Functions (线上)
- **核心计算**: C/C++, Emscripten, WebAssembly
- **数据与鉴权**: Upstash Redis, JWT
- **前端**: 原生 HTML / CSS / Vanilla JS

## 📂 项目结构

```text
api/                        # Vercel Serverless 路由
├── compute.ts              # C++ 大数累加
├── cipher.ts               # C++ 字符串加密
├── hash.ts                 # C++ XXH32 哈希
├── markdown.ts             # C++ Markdown 渲染
├── qrcode.ts               # C++ 二维码生成
├── encode.ts               # libwebp 图像编码
├── eval.ts                 # Lua 沙箱执行
├── login.ts / register.ts  # JWT 认证
└── generate-key.ts         # API Key 生成
public/
├── index.html              # API 交互式文档主页
└── dashboard.html          # 用户控制台
src/
├── lib/
│   ├── auth.ts             # JWT & 额度鉴权
│   └── rate-limit.ts       # Upstash 限流配置
├── native/                 # C/C++ 源码与 TS 封装
│   ├── math.cpp            # 大数与加密算法
│   ├── hash.cpp            # XXH32 算法
│   ├── markdown.cpp        # Markdown 渲染
│   ├── qrcode.cpp          # 二维码生成胶水层
│   ├── qrcodegen.c/.h      # 官方 QR 生成库
│   ├── webp.c              # libwebp 胶水层
│   └── index.ts / webp.ts  # WASM 加载器
└── server.ts               # 本地 Express 调试入口
wasm/                       # 编译产物 (.wasm)
scripts/
└── build-wasm.mjs          # 自动扫描并编译 C/C++ 到 WASM 的脚本
```

## 🚀 本地开发

### 1. 环境准备
安装 Node.js (>= 18) 和 Python。如果需修改 C/C++ 代码，请安装 [Emscripten SDK (emsdk)](https://emscripten.org/docs/getting_started/downloads.html)。

### 2. 安装依赖
```bash
npm install
```

### 3. 编译 WASM 模块
```bash
# 编译所有核心 C/C++ 算法
npm run build:wasm

# 单独编译 libwebp
npm run build:webp
```

### 4. 启动本地服务
```bash
npm run dev
```
访问 `http://localhost:3000` 即可。

## ☁️ 部署到 Vercel

1. 导入项目到 Vercel。
2. **核心环境变量配置**：
   - `NODE_OPTIONS` = `--experimental-require-module --experimental-wasi-unstable-preview1`
   - `JWT_SECRET` = `你的随机密钥`
   - `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`（通过 Vercel 集成获取）
3. 点击 Deploy 即可。

## 🧠 架构避坑指南 (The Hard Way)

1. **为何不用原生 `.node`**：原生扩展依赖 ABI，且 Windows 下编译极其痛苦。WASM 完美解决了跨平台问题。
2. **Vercel ESM 报错**：因为 `omnilua` 只有 ESM 版本，Vercel 的 CommonJS 运行时会报错，必须通过 `NODE_OPTIONS` 开启实验性支持。
3. **WASI 依赖**：像 `qrcodegen` 和 `libwebp` 这种底层 C 库会引入操作系统接口依赖。需在 Node.js 端引入 `WASI` 注入 `wasi_snapshot_preview1`。
4. **内存视图分离**：WASM 扩容后旧的 `ArrayBuffer` 会 detached。每次读写 WASM 内存前，必须重新从 `exports.memory.buffer` 创建 `Uint8Array`。