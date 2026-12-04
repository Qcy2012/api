# 🚀 WebAssembly Serverless API Hub

一个基于 **Node.js + TypeScript + WebAssembly (WASM)** 的高性能 Serverless API 演示项目。本项目完全脱离了繁琐的本地 C++ 原生编译（无需 `node-gyp`、MSVC 或 Visual Studio），通过 Emscripten 将 C/C++ 代码编译为平台无关的 WASM，并完美部署于 Vercel。

## ✨ 核心特性

*   **无原生编译依赖**：摆脱 `node-gyp` 和跨平台二进制编译的痛苦，本地和云端零 C++ 编译依赖。
*   **跨语言沙箱计算**：内置基于 `omnilua` 的 Lua 代码安全沙箱，支持超时控制与指令数限制，可作为动态规则引擎。
*   **高性能图像处理**：集成 Google `libwebp` C 库，直接在 Serverless 环境中进行极速 WebP 图像编码。
*   **Serverless 原生限流**：利用 Upstash Redis 和 `@upstash/ratelimit` 实现基于 HTTP 的分布式滑动窗口限流，不占用额外的 Active CPU 时间。
*   **现代化交互文档**：提供一个带有毛玻璃特效和实时测试功能的 GUI API 文档页面。

## 🛠️ 技术栈

*   **后端框架**: Node.js (Express 本地调试 / Vercel Functions 线上)
*   **开发语言**: TypeScript, C/C++ (通过 Emscripten 编译), Lua
*   **部署平台**: Vercel
*   **限流服务**: Upstash Redis
*   **前端文档**: 原生 HTML / CSS / Vanilla JS

## 📂 项目结构

```plain
api/                        # Vercel Serverless 路由目录
├── compute.ts              # GET /api/compute - C++ 大数累加
├── cipher.ts               # GET /api/cipher  - C++ 字符串加密
├── encode.ts               # POST /api/encode  - libwebp 图像编码
└── eval.ts                 # POST /api/eval    - Lua 安全沙箱执行
public/
└── index.html              # API GUI 可视化文档与测试页面
src/
├── lib/
│   └── rate-limit.ts       # Upstash Redis 限流配置
├── native/
│   ├── math.cpp            # 核心 C++ 计算源码
│   ├── webp.c              # libwebp 编码胶水代码
│   ├── index.ts            # C++ WASM 加载器与调用封装
│   ├── webp.ts             # libwebp WASM 加载器与调用封装
│   └── sandbox.ts          # Lua 沙箱加载器与执行逻辑
├── types/                  # TypeScript 类型声明
└── server.ts               # 本地 Express 调试入口
wasm/
├── math.wasm               # 编译后的 C++ 计算模块
└── webp.wasm               # 编译后的 libwebp 模块
scripts/
└── build-wasm.mjs          # 一键编译 C/C++ 到 WASM 的 Node 脚本
build-tools/                # 本地编译工具链 (不提交到 Git)
├── emsdk/                  # Emscripten 编译环境
└── libwebp/                # libwebp 源码
```

## 🚀 快速开始 (本地开发)

### 1. 环境准备
确保安装了 Node.js (>= 18) 和 Python (用于 Emscripten)。如果需要在本地重新编译 WASM，请安装 [Emscripten SDK (emsdk)](https://emscripten.org/docs/getting_started/downloads.html)。

### 2. 安装依赖
```shell
npm install
```

### 3. 编译 WASM 模块 (可选)
如果你修改了 `src/native/` 下的 C/C++ 代码，需要重新编译：

```shell
# 编译 C++ 数学计算模块 (math.wasm)
npm run build:wasm

# 编译 libwebp 图像处理模块 (webp.wasm)
npm run build:webp
```

### 4. 启动本地服务
```shell
npm run dev
```
访问 `http://localhost:3000` 即可看到带有交互功能的 API 文档页面。

## ☁️ 部署到 Vercel

1. 将代码推送到 GitHub 仓库。
2. 在 Vercel 导入该项目，框架选择 **Other**。
3. **关键配置（环境变量）**：
   * 因为 `omnilua` 是以 ESM (`.mjs`) 形式发布的，Vercel 默认的 CommonJS 加载会报错，必须在 Vercel 的环境变量中添加：
     * `NODE_OPTIONS` = `--experimental-require-module`
   * 配置 Upstash Redis 限流服务：
     * 在 Vercel 控制台通过 Integrations 安装 Upstash Redis，并确保注入 `UPSTASH_REDIS_REST_URL` 和 `UPSTASH_REDIS_REST_TOKEN`（或手动添加）。
4. 点击 Deploy 即可。

## 🧠 架构设计心得

1. **为何使用 WASM 而不是 `.node` 原生扩展？**
   原生的 C++ 扩展（`.node`）需要与 Node.js 的 ABI 严格绑定，且在不同操作系统（Windows / Linux）之间无法通用。这不仅导致本地编译极其痛苦（需要配置 MSVC 等），在 Vercel 的 Linux 构建环境中也极易失败。WebAssembly 作为平台无关的字节码，完美解决了“一次编译，到处运行”的问题。

2. **Lua 沙箱的隔离性**
   在 `/api/eval` 中，我们使用 `omnilua` 限制了最大指令数（100 万）和内存（16MB），并在 JS 层加入了 1.5 秒的强制超时控制。由于执行环境完全在 WASM 虚拟机和 Vercel 函数隔离中，用户传入的恶意代码（如 `while true do end`）无法影响宿主机，请求超时后即被强行熔断。

3. **Serverless 限流的挑战**
   传统的 Redis 客户端依赖 TCP 长连接，这在 Serverless 环境中极易导致连接池耗尽和冷启动卡顿。Upstash 提供了基于 HTTP 的 REST 接口，配合 `@upstash/ratelimit` 滑动窗口算法，不仅能精确限制频率，还完美契合 Vercel 的边缘网络。