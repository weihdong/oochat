// 全端多浏览器视口高度与安全区精确自适应引擎
// 解决：
// 1. 移动端各浏览器（Safari / Chrome / Edge / 夸克 / UC / 微信 / 系统浏览器 / PWA）顶部状态栏有的空一行、有的挡一行
// 2. 平板与桌面浏览器中 100vh 大于可视视口高度导致底部消息输入框被裁切超出屏幕

let initialized = false;
let probeEl = null;

function ensureSafeAreaProbe() {
  if (typeof document === 'undefined') return null;
  if (probeEl && probeEl.isConnected) return probeEl;
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = [
    'position:fixed',
    'top:0',
    'left:0',
    'width:0',
    'height:0',
    'visibility:hidden',
    'pointer-events:none',
    'z-index:-1',
    'padding-top:env(safe-area-inset-top, 0px)',
    'padding-bottom:env(safe-area-inset-bottom, 0px)',
    'padding-left:env(safe-area-inset-left, 0px)',
    'padding-right:env(safe-area-inset-right, 0px)'
  ].join(';');
  (document.body || document.documentElement).appendChild(el);
  probeEl = el;
  return el;
}

function isIosDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isStandaloneContainer() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    if (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) return true;
  } catch (_) {}
  if (window.navigator && window.navigator.standalone === true) return true;
  if (typeof window.plus !== 'undefined') return true;
  if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) {
    return true;
  }
  return false;
}

function isDesktopElectron() {
  if (typeof window === 'undefined') return false;
  return !!(window.electronAPI || (navigator.userAgent && /Electron/i.test(navigator.userAgent)));
}

export function syncViewportMetrics() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const root = document.documentElement;
  const vv = window.visualViewport;
  const innerW = Math.round(window.innerWidth || root.clientWidth || 390);
  const innerH = Math.round(window.innerHeight || root.clientHeight || 844);
  const iosStandalone = isIosDevice() && isStandaloneContainer();

  root.classList.toggle('is-ios-standalone', iosStandalone);

  // 正常浏览态：
  // - iOS WebClip (.mobileconfig) / PWA 独立全屏应用：使用 100vh 物理延伸到底部 Home Indicator 最底端，彻底消灭底部留白一截
  // - 普通移动端/平板/桌面浏览器：采用 100% 搭配 fixed inset:0 贴合真实可视视口，防止地址栏/平板底部溢出
  // - 移动端软键盘真实弹起时：收缩到键盘上方真实可视高度
  const activeTag = (document.activeElement?.tagName || '').toLowerCase();
  const isEditingInput = activeTag === 'input' || activeTag === 'textarea' || document.activeElement?.isContentEditable;
  const isMobileScreen = innerW <= 768;

  // 先读取浏览器实际生效的 env(safe-area-inset-*) 数值，供下方全屏高度计算使用
  let safeTop = 0;
  let safeBottom = 0;
  try {
    const probe = ensureSafeAreaProbe();
    if (probe) {
      const cs = window.getComputedStyle(probe);
      safeTop = Math.max(0, Math.round(parseFloat(cs.paddingTop) || 0));
      safeBottom = Math.max(0, Math.round(parseFloat(cs.paddingBottom) || 0));
    }
  } catch (_) {}

  const vvH = vv && Number.isFinite(vv.height) ? Math.round(vv.height) : 0;
  const isLandscape = innerW > innerH;
  const sw = Number(window.screen?.width) || 0;
  const sh = Number(window.screen?.height) || 0;
  const screenLogicalH = isLandscape ? Math.min(sw, sh) : Math.max(sw, sh);

  if (isMobileScreen && isEditingInput && vvH > 180 && vvH < innerH - 100) {
    root.style.setProperty('--app-height', `${vvH}px`);
  } else if (iosStandalone) {
    // iOS .mobileconfig / PWA 独立全屏：必须使用真实物理逻辑屏高铺满底部 34px Home Indicator 区域，彻底消灭底部白栏
    const fullH = screenLogicalH > 0 ? Math.round(screenLogicalH) : Math.max(innerH, vvH);
    root.style.setProperty('--app-height', `${fullH}px`);
  } else {
    // 安卓及所有普通手机/平板/桌面浏览器：100% 配合 fixed inset:0 严丝合缝贴紧真实可视区四边
    root.style.setProperty('--app-height', '100%');
  }
  root.style.setProperty('--app-width', `${innerW}px`);

  // iOS 独立全屏（全面屏 iPhone >= 812pt）部分机型 .mobileconfig 会返回 safeBottom=0，补齐安全距离防输入框贴死底边
  if (iosStandalone && !isLandscape && screenLogicalH >= 812 && safeBottom < 20) {
    safeBottom = 26;
  }

  // 仅在独立 App/PWA 沉浸式容器且系统未返回 safe-area-inset-top 时做安全兜底
  // 在普通手机/平板浏览器中绝不强加 44px，完全贴合浏览器真实视口顶部
  if (!isDesktopElectron() && isStandaloneContainer() && safeTop === 0) {
    try {
      if (typeof window.plus !== 'undefined' && window.plus.navigator && typeof window.plus.navigator.getStatusbarHeight === 'function') {
        safeTop = Math.round(window.plus.navigator.getStatusbarHeight() || 24);
      } else {
        safeTop = 24;
      }
    } catch (_) {
      safeTop = 24;
    }
  }

  // 限制异常极端值，防止个别魔改浏览器注入超大偏移导致偏上或偏下
  safeTop = Math.min(safeTop, 60);
  safeBottom = Math.min(safeBottom, 34);

  root.style.setProperty('--safe-top', `${safeTop}px`);
  root.style.setProperty('--safe-bottom', `${safeBottom}px`);
}

export function initViewportAdaptation() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  let rafId = 0;
  const scheduleSync = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      syncViewportMetrics();
    });
  };

  syncViewportMetrics();
  window.addEventListener('DOMContentLoaded', scheduleSync);
  window.addEventListener('load', scheduleSync);
  window.addEventListener('resize', scheduleSync, { passive: true });
  window.addEventListener('orientationchange', () => {
    scheduleSync();
    setTimeout(scheduleSync, 120);
    setTimeout(scheduleSync, 360);
  });
  window.addEventListener('pageshow', scheduleSync);
  window.addEventListener('focusin', scheduleSync, { passive: true });
  window.addEventListener('focusout', () => {
    scheduleSync();
    setTimeout(scheduleSync, 150);
  }, { passive: true });
  document.addEventListener('plusready', scheduleSync, false);

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', scheduleSync, { passive: true });
    window.visualViewport.addEventListener('scroll', scheduleSync, { passive: true });
  }
}
