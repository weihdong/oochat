<template>
  <div class="app-root-container" :class="[globalClasses, {'shake-anim': isGlobalShaking}]">
    <div v-if="fatalCrashMsg" class="fatal-recovery-overlay">
      <div class="fatal-recovery-card">
        <div class="fatal-icon">🍊</div>
        <h3>页面加载遇到波动</h3>
        <p>{{ fatalCrashMsg }}</p>
        <div class="fatal-actions">
          <button type="button" class="fatal-btn primary" @click="hardReloadApp">立即刷新恢复</button>
          <button type="button" class="fatal-btn secondary" @click="resetCacheAndReload">清理本地缓存并重新登录</button>
        </div>
      </div>
    </div>
    <router-view v-else></router-view>
    <OoShipAssistant />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, defineAsyncComponent, onErrorCaptured } from 'vue';
import { globalSettings } from './utils/settingsStore';
import { startLiquidGlassEngine, stopLiquidGlassEngine } from './utils/liquidGlassWebGL';
import { installGlobalCircleGlassPhysics } from './utils/liquidButtonPhysics';

const OoShipAssistant = defineAsyncComponent(() => import('./components/OoShipAssistant.vue'));

const isGlobalShaking = ref(false);
const fatalCrashMsg = ref('');

onErrorCaptured((err, _instance, info) => {
  console.error('[App ErrorBoundary]', err, info);
  const msg = String(err?.message || err || '');
  // 若是动态分包 404/版本更新引起，直接自动强制刷新恢复一次
  if (/dynamically imported module|ChunkLoadError|Importing a module script failed|Loading chunk/i.test(msg)) {
    const last = Number(sessionStorage.getItem('oochat_chunk_reload_ts') || 0);
    if (Date.now() - last > 15000) {
      sessionStorage.setItem('oochat_chunk_reload_ts', String(Date.now()));
      const url = new URL(window.location.href);
      url.searchParams.set('_v', String(Date.now()));
      window.location.replace(url.toString());
      return false;
    }
  }
  fatalCrashMsg.value = '检测到当前浏览器缓存或运行环境异常，点击下方按钮即可快速恢复。';
  return false;
});

const hardReloadApp = () => {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('_v', String(Date.now()));
    window.location.replace(url.toString());
  } catch (_) {
    window.location.reload();
  }
};

const resetCacheAndReload = () => {
  try {
    const keepUser = localStorage.getItem('wechat_username');
    localStorage.clear();
    if (keepUser && confirm('是否保留当前登录账号状态？（取消则重新登录）')) {
      localStorage.setItem('wechat_username', keepUser);
    }
  } catch (_) {}
  hardReloadApp();
};

const globalClasses = computed(() => {
    return [
        globalSettings.avatarShape === 'square' ? 'global-avatar-square' : '',
        'global-font-' + globalSettings.fontSize,
        !globalSettings.showOnlineStatus ? 'hide-online-status' : ''
    ].join(' ');
});

const triggerShake = () => {
    isGlobalShaking.value = true;
    // 手机物理震动 500 毫秒
    if (typeof plus !== 'undefined' && plus.device) plus.device.vibrate(500); 
    // 800毫秒后移除抖动CSS
    setTimeout(() => { isGlobalShaking.value = false; }, 800);
};

onMounted(() => {
  // 监听全局路由/资源崩溃兜底事件，彻底杜绝平板/安卓端静默白屏仅剩 oo船
  window.addEventListener('oochat-fatal-route-error', (e) => {
    fatalCrashMsg.value = `页面模块加载受阻（${String(e?.detail || '网络或缓存波动').slice(0, 48)}），点击下方按钮即可快速恢复。`;
  });
  // 监听全局抖动事件
  window.addEventListener('trigger-window-shake', triggerShake);

  // ================= 开屏动画：首屏就绪即丝滑退场，杜绝白屏与长时间等待 =================
  const splash = document.getElementById('global-splash');
  if (splash) {
    const dismissSplash = () => {
      if (splash.dataset.dismissed) return;
      splash.dataset.dismissed = '1';
      splash.classList.add('fade-out');
      setTimeout(() => {
        try { splash.remove(); } catch(e) {}
      }, 220);
    };
    // 首屏挂载完毕瞬间退场，极致秒进
    setTimeout(dismissSplash, 30);
  }

  // ================= 原有主题控制逻辑 =================
  const savedTheme = localStorage.getItem('wechat_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  
  const savedColor = localStorage.getItem('wechat_color_theme') || 'default';
  document.documentElement.setAttribute('data-color', savedColor);
  
  window.addEventListener('color-changed', (e) => {
    document.documentElement.setAttribute('data-color', e.detail);
  });
  
  window.addEventListener('theme-changed', (e) => {
    document.documentElement.setAttribute('data-theme', e.detail);
  });

  // 启动物理级 WebGL 液态玻璃光学引擎与全站圆形按钮 Menu 同款拖拽光晕物理
  startLiquidGlassEngine();
  uninstallCirclePhysics = installGlobalCircleGlassPhysics();
});

let uninstallCirclePhysics = null;
onUnmounted(() => {
  if (uninstallCirclePhysics) {
    uninstallCirclePhysics();
    uninstallCirclePhysics = null;
  }
  stopLiquidGlassEngine();
});
</script>

<style>
/* 1. 默认浅色模式全局变量 */
:root {
  --app-bg: #f5f5f5;      
  --header-glass: rgba(245, 245, 245, 0.95); 
  --card-bg: #ffffff;     
  --text-primary: #000000;
  --text-secondary: #8e8e93;
  --border-color: rgba(0, 0, 0, 0.05);
}

/* 多彩主题：樱花粉 */
:root[data-color="pink"] {
  --app-bg: #fff0f5;
  --header-glass: rgba(255, 240, 245, 0.95);
}

/* 多彩主题：柠檬黄 */
:root[data-color="yellow"] {
  --app-bg: #fffbe6;
  --header-glass: rgba(255, 251, 230, 0.95);
}

/* 多彩主题：天空蓝 */
:root[data-color="blue"] {
  --app-bg: #e6f7ff;
  --header-glass: rgba(230, 247, 255, 0.95);
}

/* 2. 深色模式强制覆盖 */
:root[data-theme="dark"] {
  --app-bg: #000000;
  --header-glass: rgba(20, 20, 20, 0.95);
  --card-bg: #1c1c1e;
  --text-primary: #ffffff;
  --text-secondary: #8e8e93;
  --border-color: #222222;
}

/* 3. 基础全局样式 */
html, body {
  margin: 0; 
  padding: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  background-color: var(--app-bg);
  color: var(--text-primary);
  overscroll-behavior-y: none; 
  transition: background-color 0.3s ease;
}

.contacts-container, .contact-list-panel, .contact-scroll-area {
  background-color: var(--app-bg) !important;
}
.contact-item, .friend-item, .group-item, .new-friend-item, .function-item {
  background-color: transparent !important;
  border-bottom: 1px solid var(--border-color) !important;
}
.contact-name, .friend-name, .group-name, .f-name {
  color: var(--text-primary) !important;
}
:root[data-theme="dark"] .section-title,
:root[data-theme="dark"] .contact-title,
:root[data-theme="dark"] .group-title {
  background-color: #111111 !important;
  color: #888888 !important;
  border-top: 1px solid #222222 !important;
  border-bottom: 1px solid #222222 !important;
}
:root[data-theme="dark"] * {
  border-color: #222222;
}

.shake-anim {
    animation: window-shake 0.6s cubic-bezier(.36,.07,.19,.97) both;
    /* 解决抖动时出现的白边瑕疵 */
    transform-origin: center center;
}
@keyframes window-shake {
    10%, 90% { transform: translate3d(-5px, 0, 0) rotate(-1deg); }
    20%, 80% { transform: translate3d(7px, 0, 0) rotate(1deg); }
    30%, 50%, 70% { transform: translate3d(-10px, 0, 0) rotate(-2deg); }
    40%, 60% { transform: translate3d(10px, 0, 0) rotate(2deg); }
}

.fatal-recovery-overlay {
  position: fixed;
  inset: 0;
  z-index: 50000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--app-bg, #f5f5f5);
}
.fatal-recovery-card {
  width: 100%;
  max-width: 340px;
  background: var(--card-bg, #ffffff);
  color: var(--text-primary, #18181b);
  border-radius: 22px;
  padding: 28px 22px;
  text-align: center;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.08);
  border: 1px solid var(--border-color, rgba(0, 0, 0, 0.06));
}
.fatal-icon {
  font-size: 40px;
  margin-bottom: 10px;
}
.fatal-recovery-card h3 {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 700;
}
.fatal-recovery-card p {
  margin: 0 0 20px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-secondary, #71717a);
}
.fatal-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.fatal-btn {
  width: 100%;
  height: 42px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  border: none;
}
.fatal-btn.primary {
  background: #18181b;
  color: #ffffff;
}
.fatal-btn.secondary {
  background: rgba(128, 128, 128, 0.12);
  color: var(--text-primary, #18181b);
}
</style>