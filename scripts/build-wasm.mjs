import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

const rootDir = process.cwd();
const wasmDir = path.join(rootDir, 'wasm');
const nativeDir = path.join(rootDir, 'src', 'native');

if (!fs.existsSync(wasmDir)) {
  fs.mkdirSync(wasmDir, { recursive: true });
}

// 检查是否传入 --webp 参数
const isWebp = process.argv.includes('--webp');

try {
  if (isWebp) {
    console.log('📦 Building libwebp WASM...');
    
    const libwebpDir = path.join(rootDir, 'build-tools', 'libwebp');
    if (!fs.existsSync(libwebpDir)) {
      console.error('❌ libwebp not found at build-tools/libwebp');
      process.exit(1);
    }

    function getCFiles(dir) {
      let results = [];
      const list = fs.readdirSync(dir);
      for (const file of list) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat && stat.isDirectory()) {
          results = results.concat(getCFiles(filePath));
        } else if (file.endsWith('.c')) {
          results.push(filePath);
        }
      }
      return results;
    }

    const cFiles = [
      path.join(nativeDir, 'webp.c'),
      ...getCFiles(path.join(libwebpDir, 'src', 'dec')),
      ...getCFiles(path.join(libwebpDir, 'src', 'dsp')),
      ...getCFiles(path.join(libwebpDir, 'src', 'demux')),
      ...getCFiles(path.join(libwebpDir, 'src', 'enc')),
      ...getCFiles(path.join(libwebpDir, 'src', 'mux')),
      ...getCFiles(path.join(libwebpDir, 'src', 'utils')),
      ...getCFiles(path.join(libwebpDir, 'sharpyuv'))
    ];

    const responseFilePath = path.join(rootDir, 'emcc_webp_sources.txt');
    const fileContent = cFiles.map(f => `"${f}"`).join('\n');
    fs.writeFileSync(responseFilePath, fileContent, 'utf-8');

    const emccArgs = [
      '-O3',
      '--no-entry',
      '-s', 'WASM=1',
      '-s', 'STANDALONE_WASM=1',
      '-s', 'ALLOW_MEMORY_GROWTH=1',
      '-s', 'EXPORTED_FUNCTIONS=["_encode_webp","_free_webp_output","_malloc","_free"]',
      '-I', `"${libwebpDir}"`,
      '-I', `"${path.join(libwebpDir, 'src')}"`,
      `@${responseFilePath}`,
      '-o', '"wasm/webp.wasm"'
    ];

    const command = `emcc ${emccArgs.join(' ')}`;
    console.log('Executing build (using response file to bypass command length limits)...');
    
    try {
      execSync(command, { stdio: 'inherit' });
      console.log('✅ Build success: wasm/webp.wasm');
    } finally {
      if (fs.existsSync(responseFilePath)) {
        fs.unlinkSync(responseFilePath);
      }
    }
  } else {
    console.log('📦 Building math core WASM (auto-scanning all C/C++ files)...');
    
    // 自动扫描 src/native 目录下的所有 .c 和 .cpp 文件
    const files = fs.readdirSync(nativeDir);
    const sourceFiles = files
      .filter(f => f.endsWith('.c') || f.endsWith('.cpp'))
      .filter(f => f !== 'webp.c') // 排除 webp.c，因为它单独编译
      .map(f => `"${path.join(nativeDir, f)}"`);

    if (sourceFiles.length === 0) {
      console.error('❌ No C/C++ files found in src/native');
      process.exit(1);
    }

    console.log('📄 Found source files:', sourceFiles.map(f => path.basename(f.replace(/"/g, ''))).join(', '));

    const emccArgs = [
      '-O3',
      '--no-entry',
      '-s', 'WASM=1',
      '-s', 'STANDALONE_WASM=1',
      '-s', 'ALLOW_MEMORY_GROWTH=1',
      // 注意：这里加上你新写的函数导出
      '-s', 'EXPORTED_FUNCTIONS=["_heavy_compute","_caesar_cipher","_compute_hash","_parse_markdown","_generate_qr","_malloc","_free"]',
      ...sourceFiles,
      '-o', '"wasm/math.wasm"'
    ];

    const command = `emcc ${emccArgs.join(' ')}`;
    execSync(command, { stdio: 'inherit' });
    console.log('✅ Build success: wasm/math.wasm');
  }
} catch (error) {
  console.error('❌ Build failed. Please check the error messages above.');
  process.exit(1);
}