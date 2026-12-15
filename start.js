#!/usr/bin/env node
/**
 * ooChat 开源版一键智能启动器（跨平台支持 macOS / Windows / Linux）
 * 功能：
 *  1. 首次运行自动生成 .env（基于 .env.example）
 *  2. 自动检测并安装前后端依赖、自动构建前端 dist
 *  3. 自动探测可用空闲端口（默认 3000，被占用自动顺延 3001/3002...）
 *  4. 单端口全栈启动（前端页面 + API + WebSocket + 网盘 + PDF 引擎同源一体）
 *  5. 就绪后终端高亮输出本机与局域网访问端口，并自动弹出默认浏览器打开！
 */
const fs = require('fs');
const path = require('path');
const net = require('net');
const os = require('os');
const http = require('http');
const { spawn, spawnSync } = require('child_process');

const ROOT_DIR = __dirname;
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const FRONTEND_DIR = path.join(ROOT_DIR, 'frontend');
const ENV_FILE = path.join(ROOT_DIR, '.env');
const ENV_EXAMPLE = path.join(ROOT_DIR, '.env.example');

const args = new Set(process.argv.slice(2));
const NO_OPEN = args.has('--no-open');
const SETUP_ONLY = args.has('--setup-only');
const FORCE_BUILD = args.has('--rebuild');
const NPM_CMD = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function runStep(cmd, cmdArgs, cwd, label) {
  console.log(`\n🔧 ${label}...`);
  const res = spawnSync(cmd, cmdArgs, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });
  if (res.status !== 0) {
    throw new Error(`${label} 失败（退出码 ${res.status}）`);
  }
}

function isPortAvailable(port) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', () => resolve(false));
    tester.once('listening', () => {
      tester.close(() => resolve(true));
    });
    tester.listen(port, '0.0.0.0');
  });
}

async function findFreePort(startPort = 3000, maxTries = 50) {
  for (let p = startPort; p < startPort + maxTries; p++) {
    // eslint-disable-next-line no-await-in-loop
    if (await isPortAvailable(p)) return p;
  }
  throw new Error(`端口 ${startPort}~${startPort + maxTries - 1} 均被占用，请通过 PORT=xxxx 手动指定`);
}

function getLanIp() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const info of ifaces[name] || []) {
      if (info.family === 'IPv4' && !info.internal) {
        return info.address;
      }
    }
  }
  return '';
}

function openBrowser(url) {
  try {
    if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch (_) {}
}

function waitForReady(port, timeoutMs = 20000) {
  const start = Date.now();
  return new Promise((resolve) => {
    const probe = () => {
      if (Date.now() - start > timeoutMs) return resolve(false);
      const req = http.get(`http://127.0.0.1:${port}/api/v3/ping`, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) return resolve(true);
        setTimeout(probe, 250);
      });
      req.on('error', () => setTimeout(probe, 250));
      req.setTimeout(1500, () => {
        req.destroy();
        setTimeout(probe, 250);
      });
    };
    probe();
  });
}

async function main() {
  console.log('======================================================');
  console.log('   🚀 ooChat 开源版一键本地部署与启动器 (v3.2)');
  console.log('======================================================');

  // 1. 初始化 .env
  if (!fs.existsSync(ENV_FILE) && fs.existsSync(ENV_EXAMPLE)) {
    fs.copyFileSync(ENV_EXAMPLE, ENV_FILE);
    console.log('✅ 已自动生成默认配置文件 .env（可按需填入 AI / 语音等密钥）');
  }

  // 2. 自动安装后端依赖
  if (!fs.existsSync(path.join(BACKEND_DIR, 'node_modules'))) {
    runStep(NPM_CMD, ['install'], BACKEND_DIR, '首次运行：正在安装后端依赖');
  }

  // 3. 自动安装前端依赖并构建前端产物
  const distIndex = path.join(FRONTEND_DIR, 'dist', 'index.html');
  if (FORCE_BUILD || !fs.existsSync(distIndex)) {
    if (!fs.existsSync(path.join(FRONTEND_DIR, 'node_modules'))) {
      runStep(NPM_CMD, ['install'], FRONTEND_DIR, '首次运行：正在安装前端依赖');
    }
    runStep(NPM_CMD, ['run', 'build'], FRONTEND_DIR, '正在构建前端生产产物');
  }

  if (SETUP_ONLY) {
    console.log('\n✅ 环境初始化与前端构建完成！运行 npm start 即可启动服务。');
    return;
  }

  // 4. 自动选择空闲端口
  const preferredPort = Number(process.env.PORT || 3000);
  const port = await findFreePort(preferredPort);
  if (port !== preferredPort) {
    console.log(`ℹ️  默认端口 ${preferredPort} 已被占用，已自动切换至空闲端口: ${port}`);
  }

  // 5. 启动单端口一体服务
  const serverProc = spawn(process.execPath, ['server.js'], {
    cwd: BACKEND_DIR,
    stdio: 'inherit',
    env: { ...process.env, PORT: String(port) }
  });

  const handleExit = () => {
    try { serverProc.kill('SIGTERM'); } catch (_) {}
    process.exit(0);
  };
  process.on('SIGINT', handleExit);
  process.on('SIGTERM', handleExit);

  serverProc.on('exit', (code) => {
    process.exit(code || 0);
  });

  // 6. 等待服务就绪后醒目展示端口并自动弹出浏览器
  const ok = await waitForReady(port);
  const localUrl = `http://localhost:${port}`;
  const lanIp = getLanIp();

  console.log('\n======================================================');
  console.log('   ✨ ooChat 已启动就绪！');
  console.log(`   👉 本机访问地址:   ${localUrl}`);
  if (lanIp) {
    console.log(`   📱 同Wi-Fi手机访问: http://${lanIp}:${port}`);
  }
  console.log(`   🛡️  后台管理面板:   ${localUrl}/admin`);
  console.log('   💡 按 Ctrl + C 可随时停止服务');
  console.log('======================================================\n');

  if (ok && !NO_OPEN) {
    openBrowser(localUrl);
  }
}

main().catch((err) => {
  console.error('\n❌ 启动失败:', err.message);
  process.exit(1);
});
