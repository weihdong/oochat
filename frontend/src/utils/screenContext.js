import { reactive } from 'vue';

/**
 * oo船 全局屏幕上下文与智能导航状态中心
 * 用于实时记录用户当前停留的页面、可见内容以及逐级返回处理器
 */
export const screenContextState = reactive({
  page: 'chat', // 'chat' | 'contacts' | 'discover' | 'xhs' | 'drive' | 'miniprogram' | 'me' | 'profile' | 'share'
  pageTitle: '聊天列表',
  appName: '',
  appId: '',
  chatName: '',
  chatId: '',
  momentId: null,
  summary: '',
  driveDir: '',
  canGoBack: false
});

const backStackHandlers = [];
let fallbackBackHandler = null;

export function updateScreenContext(partial) {
  Object.assign(screenContextState, partial);
}

/**
 * 准确判断 DOM 元素当前是否在视口内可见（兼容 position: fixed 全屏浮层，彻底避免 offsetParent === null 误判）
 */
export function isElementVisible(el) {
  if (!el || !el.isConnected) return false;
  try {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  } catch (_) {
    return true;
  }
}

/**
 * 注册兜底返回处理器（例如：在非聊天列表页点击返回保底回到聊天列表，绝不意外跳回浏览器首页）
 */
export function setFallbackBackHandler(fn) {
  fallbackBackHandler = typeof fn === 'function' ? fn : null;
}

/**
 * 注册当前激活页面的“返回上一级”处理器
 */
export function registerBackHandler(id, fn) {
  const idx = backStackHandlers.findIndex((item) => item.id === id);
  if (idx !== -1) backStackHandlers.splice(idx, 1);
  backStackHandlers.push({ id, fn });
  screenContextState.canGoBack = backStackHandlers.length > 0;
}

export function unregisterBackHandler(id) {
  const idx = backStackHandlers.findIndex((item) => item.id === id);
  if (idx !== -1) backStackHandlers.splice(idx, 1);
  screenContextState.canGoBack = backStackHandlers.length > 0;
}

export function triggerGlobalBack() {
  // 从栈顶向栈底依次尝试：若某隐藏 Tab 的残留处理器返回 false，自动跳过并执行下一个真正可见的页面处理器！
  for (let i = backStackHandlers.length - 1; i >= 0; i--) {
    const item = backStackHandlers[i];
    if (!item || typeof item.fn !== 'function') continue;
    try {
      const res = item.fn();
      if (res !== false) {
        return true;
      }
    } catch (e) {
      console.error(`返回处理器 [${item.id}] 执行异常:`, e);
    }
  }
  // 优先执行应用内保底返回（返回聊天列表页面），绝不直接 window.history.back() 退出到浏览器首页
  if (fallbackBackHandler) {
    try {
      const handled = fallbackBackHandler();
      if (handled !== false) return true;
    } catch (e) {
      console.error('兜底返回处理器异常:', e);
    }
  }
  return false;
}
