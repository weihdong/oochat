import { createRouter, createWebHashHistory } from 'vue-router';

// 动态分包加载自动重试（弱网抖动时最多重试 2 次；若为发版旧缓存 404 则交由全局自愈刷新）
function lazyWithRetry(loader) {
  return async () => {
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await loader();
      } catch (err) {
        lastErr = err;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
        }
      }
    }
    throw lastErr;
  };
}

const Login = lazyWithRetry(() => import('./views/Login.vue'));
const Chat = lazyWithRetry(() => import('./views/Chat.vue'));
const VideoCall = lazyWithRetry(() => import('./views/VideoCall.vue'));
const TrtcCall = lazyWithRetry(() => import('./views/TrtcCall.vue'));
const LiveRoom = lazyWithRetry(() => import('./views/LiveRoom.vue'));
const XhsStandalone = lazyWithRetry(() => import('./views/XhsStandalone.vue'));
const SharePage = lazyWithRetry(() => import('./views/SharePage.vue'));

const isXhsSubdomain = typeof window !== 'undefined' && window.location.hostname.startsWith('xhs.');

const routes = [
  { path: '/login', component: Login },
  { path: '/', component: isXhsSubdomain ? XhsStandalone : Chat, meta: { requiresAuth: !isXhsSubdomain } },
  { path: '/xhs', component: XhsStandalone },
  { path: '/xhs/:momentId', component: XhsStandalone },
  { path: '/share/:code', component: SharePage },
  { path: '/call', component: VideoCall, meta: { requiresAuth: true } },
  { path: '/call/trtc', component: TrtcCall, meta: { requiresAuth: true } },
  { path: '/live/:roomId', component: LiveRoom, meta: { requiresAuth: true } },
  { path: '/:pathMatch(.*)*', redirect: '/' }
];

const router = createRouter({
  history: createWebHashHistory(),
  routes
});

router.beforeEach((to, _from, next) => {
  let username = '';
  try {
    username = localStorage.getItem('wechat_username') || '';
  } catch (_) {}

  if (to.meta.requiresAuth && !username) {
    next('/login');
  } else if (to.path === '/login' && username) {
    next('/');
  } else if (to.path === '/call' && to.query.type === 'trtc') {
    next({ path: '/call/trtc', query: to.query });
  } else {
    next();
  }
});

export default router;
