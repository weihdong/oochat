// 兼容安卓旧版浏览器 / 微信 X5 内核：补充 CanvasRenderingContext2D.prototype.roundRect
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii) {
    let r = 0;
    if (typeof radii === 'number') r = radii;
    else if (Array.isArray(radii) && radii.length > 0) r = Number(radii[0]) || 0;
    const width = Math.max(0, Number(w) || 0);
    const height = Math.max(0, Number(h) || 0);
    const rr = Math.max(0, Math.min(r, width / 2, height / 2));
    this.moveTo(x + rr, y);
    this.arcTo(x + width, y, x + width, y + height, rr);
    this.arcTo(x + width, y + height, x, y + height, rr);
    this.arcTo(x, y + height, x, y, rr);
    this.arcTo(x, y, x + width, y, rr);
    this.closePath();
    return this;
  };
}

import "./utils/settingsStore";
import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import './style.css';
import './styles/native-liquid-glass.css';
import './styles/liquid-glass.css';
import { initViewportAdaptation } from './utils/viewport';
import { probeFastestEndpoint } from './utils/endpoint';

// 最早初始化全端视口高度与多浏览器安全区自适应变量
initViewportAdaptation();

// 启动时异步竞速探测最佳网络通道（本机直连 vs 公网加速）
probeFastestEndpoint();

const RELOAD_GUARD_KEY = 'oochat_chunk_reload_ts';

export function triggerChunkRecoveryReload(reason = '') {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
    const now = Date.now();
    // 30 秒内最多自动强制刷新一次，杜绝网络断开或设备兼容问题引发双开屏死循环
    if (now - last < 30000) {
      window.dispatchEvent(new CustomEvent('oochat-fatal-route-error', { detail: reason || '页面资源加载异常' }));
      return false;
    }
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
    console.warn('[ooChat] 检测到旧版缓存或模块加载失败，正在自动刷新恢复:', reason);
    const url = new URL(window.location.href);
    url.searchParams.set('_v', String(now));
    window.location.replace(url.toString());
    return true;
  } catch (_) {
    try { window.location.reload(); } catch (__) {}
    return true;
  }
}

function isChunkLoadFailure(errLike) {
  const msg = String(errLike?.message || errLike || '');
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /Loading chunk [\w-]+ failed/i.test(msg) ||
    /ChunkLoadError/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /Unable to preload CSS/i.test(msg)
  );
}

// Vite 动态模块预加载失败自动自愈
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  triggerChunkRecoveryReload('vite:preloadError');
});

window.addEventListener('unhandledrejection', (event) => {
  if (isChunkLoadFailure(event?.reason)) {
    event.preventDefault();
    triggerChunkRecoveryReload(event?.reason?.message || 'unhandledrejection');
  }
});

router.onError((err) => {
  console.error('[ooChat Router Error]', err);
  if (isChunkLoadFailure(err)) {
    triggerChunkRecoveryReload(err?.message || 'router.onError');
  } else {
    window.dispatchEvent(new CustomEvent('oochat-fatal-route-error', { detail: err?.message || '路由初始化失败' }));
  }
});

const app = createApp(App);
app.config.errorHandler = (err, _vm, info) => {
  console.error('Vue Error:', err, info);
  if (isChunkLoadFailure(err)) {
    triggerChunkRecoveryReload(err?.message || info);
  }
};
window.addEventListener('error', (event) => {
  if (event?.message?.includes('ResizeObserver')) return;
  console.error('Global Error:', event.message, event.error);
});

app.use(router).mount('#app');
