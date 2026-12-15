// ooChat 3.2 极速离线外壳 Service Worker（0ms 秒开主站壳，绝不拦截业务 API/上传/Socket）
const SHELL_CACHE = 'oochat-shell-v323';
const IMMUTABLE_ASSETS_RE = /^\/assets\/.+\.(?:js|css|woff2?|ttf|svg|png|jpg|webp|wasm)$/i;
const STATIC_SHELL_RE = /^\/(?:oochat\.png|icon\.png|favicon\.ico|开屏图片\/.+)$/i;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(['/', '/index.html', '/oochat.png']).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE)
          .map((k) => caches.delete(k).catch(() => {}))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // 绝不拦截跨源请求（外部跨域地址）以及后端动态接口
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/uploads/') ||
    url.pathname.startsWith('/socket.io/') ||
    url.pathname.startsWith('/__direct_health')
  ) {
    return;
  }

  // 1. 带内容哈希的构建产物与静态图标：Cache-First（0ms 本地硬盘直出）
  if (IMMUTABLE_ASSETS_RE.test(url.pathname) || STATIC_SHELL_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(SHELL_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((resp) => {
            if (resp && resp.ok && resp.status === 200) {
              cache.put(req, resp.clone()).catch(() => {});
            }
            return resp;
          });
        })
      )
    );
    return;
  }

  // 2. HTML 页面导航（/、index.html、xhs.html）：Stale-While-Revalidate（0ms 秒进 + 后台静默拉取新版）
  if (req.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html')) {
    const cacheKey = url.pathname.startsWith('/xhs') ? '/xhs.html' : '/index.html';
    event.respondWith(
      caches.open(SHELL_CACHE).then((cache) =>
        cache.match(cacheKey).then((cached) => {
          const networkPromise = fetch(req)
            .then((resp) => {
              if (resp && resp.ok && resp.status === 200) {
                cache.put(cacheKey, resp.clone()).catch(() => {});
              }
              return resp;
            })
            .catch(() => cached);
          return cached || networkPromise;
        })
      )
    );
  }
});
