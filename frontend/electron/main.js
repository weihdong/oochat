import { app, BrowserWindow, ipcMain, shell, systemPreferences, desktopCapturer, session, clipboard } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { mouse, keyboard, Point, Button, Key, screen as nutScreen } from '@nut-tree/nut-js';

import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let mainWindow;

function createWindow() {
  const preloadMjs = path.join(__dirname, 'preload.mjs');
  const preloadJs = path.join(__dirname, 'preload.js');
  const preloadPath = fs.existsSync(preloadMjs) ? preloadMjs : preloadJs;

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 960,
    minHeight: 640,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: process.platform === 'darwin' ? { x: 13, y: 17 } : undefined,
    backgroundColor: '#f2f2f2',
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false
    }
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    desktopCapturer.getSources({ types: ['screen'] }).then((sources) => {
      if (sources && sources.length > 0) {
        if (process.platform === 'win32' && request && request.audioRequested) {
          callback({ video: sources[0], audio: 'loopback' });
        } else {
          callback({ video: sources[0] });
        }
      } else {
        callback();
      }
    }).catch(err => {
      console.error('Error getting sources:', err);
      callback();
    });
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// 配置 nut-js 极速无延迟响应
try {
  mouse.config.autoDelayMs = 0;
  mouse.config.mouseSpeed = 10000;
  keyboard.config.autoDelayMs = 0;
} catch (e) {
  console.warn('Configuring nut-js failed:', e);
}

// 鼠标位置节流合批与屏幕 DPI / 视网膜高分屏绝对对齐解析
let isMovingMouse = false;
let pendingMousePos = null;
let cachedScreenWidth = 0;
let cachedScreenHeight = 0;
let lastScreenCheck = 0;

async function getScreenDimensions() {
  const now = Date.now();
  if (cachedScreenWidth > 0 && cachedScreenHeight > 0 && now - lastScreenCheck < 3000) {
    return { sw: cachedScreenWidth, sh: cachedScreenHeight };
  }
  try {
    cachedScreenWidth = await nutScreen.width();
    cachedScreenHeight = await nutScreen.height();
  } catch (e) {
    try {
      const primary = electronScreen.getPrimaryDisplay();
      cachedScreenWidth = primary.size.width;
      cachedScreenHeight = primary.size.height;
    } catch (err) {}
  }
  lastScreenCheck = now;
  return { sw: cachedScreenWidth, sh: cachedScreenHeight };
}

async function resolveScreenCoordinates(payload) {
  if (!payload) return { x: 0, y: 0 };
  const { sw, sh } = await getScreenDimensions();

  // 1. 如果控制端传递了高精度的归一化比例 (xPercent / yPercent: 0.0 ~ 1.0)
  if (payload.xPercent !== undefined && payload.yPercent !== undefined && sw > 0 && sh > 0) {
    const clampedXP = Math.max(0, Math.min(1, Number(payload.xPercent)));
    const clampedYP = Math.max(0, Math.min(1, Number(payload.yPercent)));
    return {
      x: Math.round(clampedXP * sw),
      y: Math.round(clampedYP * sh)
    };
  }

  // 2. 如果控制端传递了视频本身的逻辑尺寸 (vW, vH)
  if (payload.vW && payload.vH && sw > 0 && sh > 0) {
    const clampedX = Math.max(0, Math.min(payload.vW, Number(payload.x)));
    const clampedY = Math.max(0, Math.min(payload.vH, Number(payload.y)));
    return {
      x: Math.round((clampedX / payload.vW) * sw),
      y: Math.round((clampedY / payload.vH) * sh)
    };
  }

  // 3. 兜底直接坐标
  return { x: Math.round(payload.x || 0), y: Math.round(payload.y || 0) };
}

async function processPendingMouseMove() {
  if (isMovingMouse || !pendingMousePos) return;
  isMovingMouse = true;
  const targetPayload = pendingMousePos;
  pendingMousePos = null;
  try {
    const coords = await resolveScreenCoordinates(targetPayload);
    await mouse.setPosition(new Point(coords.x, coords.y));
  } catch (err) {
    console.error('Failed to set mouse pos:', err);
  } finally {
    isMovingMouse = false;
    if (pendingMousePos) {
      setImmediate(processPendingMouseMove);
    }
  }
}

ipcMain.on('remote-control-action', async (event, action) => {
  try {
    const { type, payload } = action;
    
    if (type === 'MOUSE_MOVE') {
      pendingMousePos = payload;
      processPendingMouseMove();
    } else if (type === 'MOUSE_CLICK') {
      // 若携带了坐标，先精确对齐坐标再触发点击
      if (payload && (payload.xPercent !== undefined || payload.x !== undefined)) {
        const coords = await resolveScreenCoordinates(payload);
        await mouse.setPosition(new Point(coords.x, coords.y));
      }
      if (payload.button === 'left') await mouse.click(Button.LEFT);
      else if (payload.button === 'right') await mouse.click(Button.RIGHT);
      else if (payload.button === 'middle') await mouse.click(Button.MIDDLE);
    } else if (type === 'MOUSE_DOWN') {
      if (payload && (payload.xPercent !== undefined || payload.x !== undefined)) {
        const coords = await resolveScreenCoordinates(payload);
        await mouse.setPosition(new Point(coords.x, coords.y));
      }
      if (payload.button === 'left') await mouse.pressButton(Button.LEFT);
      else if (payload.button === 'right') await mouse.pressButton(Button.RIGHT);
      else if (payload.button === 'middle') await mouse.pressButton(Button.MIDDLE);
    } else if (type === 'MOUSE_UP') {
      if (payload && (payload.xPercent !== undefined || payload.x !== undefined)) {
        const coords = await resolveScreenCoordinates(payload);
        await mouse.setPosition(new Point(coords.x, coords.y));
      }
      if (payload.button === 'left') await mouse.releaseButton(Button.LEFT);
      else if (payload.button === 'right') await mouse.releaseButton(Button.RIGHT);
      else if (payload.button === 'middle') await mouse.releaseButton(Button.MIDDLE);
    } else if (type === 'MOUSE_SCROLL') {
      if (payload.direction === 'up') await mouse.scrollUp(payload.amount || 1);
      else if (payload.direction === 'down') await mouse.scrollDown(payload.amount || 1);
    } else if (type === 'KEY_DOWN') {
      const keyMap = {
        'ENTER': Key.Enter,
        'ESC': Key.Escape,
        'BACKSPACE': Key.Backspace,
        'SPACE': Key.Space,
        'TAB': Key.Tab,
        'UP': Key.Up,
        'DOWN': Key.Down,
        'LEFT': Key.Left,
        'RIGHT': Key.Right
      };
      const keyToPress = keyMap[payload.key];
      if (keyToPress !== undefined) {
        try {
          await keyboard.click(keyToPress);
        } catch (e) {
          await keyboard.type(keyToPress);
        }
      }
    } else if (type === 'TYPE_TEXT') {
      clipboard.writeText(payload.text);
      if (process.platform === 'darwin') {
        await keyboard.pressKey(Key.LeftSuper, Key.V);
        await keyboard.releaseKey(Key.LeftSuper, Key.V);
      } else {
        await keyboard.pressKey(Key.LeftControl, Key.V);
        await keyboard.releaseKey(Key.LeftControl, Key.V);
      }
    }
  } catch (err) {
    console.error('Failed to execute remote control action:', err);
    try {
      event.reply('remote-control-error', err.message || String(err));
    } catch (replyErr) {}
  }
});

ipcMain.on('open-system-preferences', (event, type) => {
  if (process.platform === 'darwin') {
    if (type === 'screen') {
      shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
    } else if (type === 'accessibility') {
      shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
    }
  } else if (process.platform === 'win32') {
    if (type === 'screen') {
      shell.openExternal('ms-settings:privacy-webcam');
    }
  }
});

ipcMain.handle('check-permissions', async () => {
  let screen = true;
  let accessibility = true;
  if (process.platform === 'darwin') {
    try {
      const screenStatus = systemPreferences.getMediaAccessStatus('screen');
      screen = screenStatus === 'granted';
      accessibility = systemPreferences.isTrustedAccessibilityClient(false);
    } catch(e) {}
  }
  return { screen, accessibility };
});
