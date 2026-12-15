import { ref } from 'vue';

// 开源自托管版本：默认同源（前后端单端口一体运行），开发模式自动指向本机后端，亦可通过 VITE_API_BASE 自定义
function resolveInitialBase() {
  const envBase = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE)
    ? String(import.meta.env.VITE_API_BASE).replace(/\/+$/, '')
    : '';
  if (envBase) return envBase;

  if (typeof window !== 'undefined' && window.location) {
    const { protocol, hostname, port, origin } = window.location;
    if (protocol === 'http:' || protocol === 'https:') {
      // Vite 开发服务器默认端口 5173 时，自动指向本地后端 3000 端口
      if ((hostname === 'localhost' || hostname === '127.0.0.1') && port === '5173') {
        return `http://${hostname}:3000`;
      }
      return origin;
    }
  }
  return 'http://127.0.0.1:3000';
}

const INITIAL_BASE = resolveInitialBase();

export const DIRECT_V6_API_BASE = INITIAL_BASE;
export const FALLBACK_CF_API_BASE = INITIAL_BASE;

export const activeApiBase = ref(INITIAL_BASE);
export const activeRouteKind = ref('local'); // 'local' | 'direct_v6' | 'cloud'
export const activeRouteLatencyMs = ref(null);
export const netModePref = ref('auto');
export const isLocalDirect = ref(true);
export const isIpv6DirectMode = ref(false);

export function fallbackToCloudRoute() {
  return activeApiBase.value;
}

export async function setNetModePreference(mode = 'auto') {
  netModePref.value = mode;
  return probeFastestEndpoint(true);
}

export async function probeFastestEndpoint() {
  const base = getApiBase();
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  try {
    const res = await fetch(`${base}/api/v3/ping?_t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
      activeRouteLatencyMs.value = Math.max(1, Math.round(end - start));
    }
  } catch (_) {}
  return base;
}

export function getApiBase() {
  return activeApiBase.value || INITIAL_BASE;
}

export function rewriteLegacyAlistUrl(url) {
  return url;
}

export function resolveMediaUrl(rawUrl) {
  if (!rawUrl) return '';
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://') || rawUrl.startsWith('blob:') || rawUrl.startsWith('data:')) {
    return rawUrl;
  }
  if (rawUrl.startsWith('/uploads/')) {
    return `${getApiBase()}${rawUrl}`;
  }
  return rawUrl;
}

export function resolveDownloadUrl(rawUrl, fileName = '') {
  if (!rawUrl) return '';
  if (rawUrl.startsWith('/uploads/')) {
    return `${getApiBase()}/api/v3/download?url=${encodeURIComponent(rawUrl)}&name=${encodeURIComponent(fileName || '')}`;
  }
  return resolveMediaUrl(rawUrl);
}

export function resolveThumbUrl(rawUrl, width = 420) {
  if (!rawUrl) return '';
  const currentBase = getApiBase();
  const casMatch = rawUrl.match(/\/uploads\/cas\/([a-f0-9]{16,64})\.(jpg|jpeg|png|webp|gif|bmp)/i);
  if (casMatch) {
    return `${currentBase}/uploads/thumbs/${casMatch[1]}_thumb.jpg`;
  }
  if (rawUrl.startsWith('/uploads/') && /\.(jpg|jpeg|png|webp|bmp|heic)$/i.test(rawUrl.split('?')[0])) {
    return `${currentBase}/api/v3/thumb?url=${encodeURIComponent(rawUrl.split('?')[0])}&w=${width}`;
  }
  return resolveMediaUrl(rawUrl);
}
