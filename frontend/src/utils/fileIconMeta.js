// 苹果极简风格文件类型视觉元数据，供聊天气泡与上传中卡片复用
export function getAppleFileIconMeta(filename = '') {
  const raw = String(filename || '').trim();
  const ext = raw.includes('.') ? raw.split('.').pop().toLowerCase() : '';

  if (ext === 'pdf') {
    return { kind: 'doc', badge: 'PDF', color: '#FF3B30', bg: 'rgba(255, 59, 48, 0.11)', label: 'PDF 文档' };
  }
  if (['doc', 'docx', 'pages', 'rtf'].includes(ext)) {
    return { kind: 'doc', badge: 'DOC', color: '#007AFF', bg: 'rgba(0, 122, 255, 0.11)', label: 'Word 文档' };
  }
  if (['xls', 'xlsx', 'csv', 'numbers'].includes(ext)) {
    return { kind: 'sheet', badge: 'XLS', color: '#28A745', bg: 'rgba(52, 199, 89, 0.12)', label: '表格文件' };
  }
  if (['ppt', 'pptx', 'key'].includes(ext)) {
    return { kind: 'slide', badge: 'PPT', color: '#FF9500', bg: 'rgba(255, 149, 0, 0.12)', label: '演示文稿' };
  }
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'].includes(ext)) {
    return { kind: 'archive', badge: 'ZIP', color: '#5856D6', bg: 'rgba(88, 86, 214, 0.11)', label: '压缩包' };
  }
  if (['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg'].includes(ext)) {
    return { kind: 'audio', badge: 'MP3', color: '#AF52DE', bg: 'rgba(175, 82, 222, 0.11)', label: '音频文件' };
  }
  if (['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v'].includes(ext)) {
    return { kind: 'video', badge: 'VID', color: '#0A84FF', bg: 'rgba(10, 132, 255, 0.11)', label: '视频文件' };
  }
  if (['js', 'ts', 'jsx', 'tsx', 'vue', 'py', 'java', 'c', 'cpp', 'go', 'rs', 'html', 'css', 'json', 'sql', 'sh', 'yaml', 'yml', 'xml', 'md'].includes(ext)) {
    return { kind: 'code', badge: ext.toUpperCase().slice(0, 4), color: '#475569', bg: 'rgba(100, 116, 139, 0.12)', label: '代码文件' };
  }
  if (['txt', 'log'].includes(ext)) {
    return { kind: 'text', badge: 'TXT', color: '#6E6E73', bg: 'rgba(110, 110, 115, 0.11)', label: '纯文本' };
  }
  if (['apk', 'ipa', 'dmg', 'exe', 'pkg'].includes(ext)) {
    return { kind: 'app', badge: ext.toUpperCase().slice(0, 3), color: '#30B0C7', bg: 'rgba(48, 176, 199, 0.12)', label: '安装包' };
  }
  return {
    kind: 'generic',
    badge: ext ? ext.toUpperCase().slice(0, 4) : 'FILE',
    color: '#8E8E93',
    bg: 'rgba(142, 142, 147, 0.12)',
    label: '文件'
  };
}

export function formatFileBytes(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = num;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  const fixed = val >= 100 || idx === 0 ? Math.round(val) : Number(val.toFixed(val >= 10 ? 1 : 2));
  return `${fixed} ${units[idx]}`;
}

const SIZE_CACHE_KEY = 'oo_file_size_cache_v1';
const memorySizeCache = new Map();
const pendingSizeRequests = new Map();

function loadPersistentSizeCache() {
  if (memorySizeCache.size > 0) return;
  try {
    const raw = localStorage.getItem(SIZE_CACHE_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object') {
      Object.entries(obj).forEach(([k, v]) => {
        if (typeof v === 'string' && v) memorySizeCache.set(k, v);
      });
    }
  } catch (_) {}
}

function savePersistentSizeCache() {
  try {
    const entries = Array.from(memorySizeCache.entries()).slice(-300);
    localStorage.setItem(SIZE_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch (_) {}
}

export function rememberFileSize(url, formattedSize) {
  if (!url || !formattedSize) return;
  loadPersistentSizeCache();
  memorySizeCache.set(url, String(formattedSize));
  savePersistentSizeCache();
}

export function getCachedFileSize(url) {
  if (!url) return '';
  loadPersistentSizeCache();
  return memorySizeCache.get(url) || '';
}

/** 轻量读取远程文件大小（优先 HEAD Content-Length，兜底 1 字节 Range Content-Range），结果持久缓存 */
export async function resolveRemoteFileSize(url) {
  if (!url || typeof url !== 'string') return '';
  loadPersistentSizeCache();
  if (memorySizeCache.has(url)) return memorySizeCache.get(url) || '';
  if (pendingSizeRequests.has(url)) return pendingSizeRequests.get(url);

  const task = (async () => {
    try {
      const headRes = await fetch(url, { method: 'HEAD', mode: 'cors' });
      const cl = headRes.headers.get('content-length');
      if (headRes.ok && cl && Number(cl) > 0) {
        const formatted = formatFileBytes(Number(cl));
        if (formatted) {
          rememberFileSize(url, formatted);
          return formatted;
        }
      }
      // 兜底：部分代理对 HEAD 不返 Content-Length，发 1 字节 Range 探测总大小
      const rangeRes = await fetch(url, {
        method: 'GET',
        mode: 'cors',
        headers: { Range: 'bytes=0-0' }
      });
      const cr = rangeRes.headers.get('content-range');
      if (cr) {
        const m = cr.match(/\/(\d+)$/);
        if (m && Number(m[1]) > 0) {
          const formatted = formatFileBytes(Number(m[1]));
          if (formatted) {
            rememberFileSize(url, formatted);
            return formatted;
          }
        }
      }
      const fallbackCl = rangeRes.headers.get('content-length');
      if (rangeRes.ok && fallbackCl && Number(fallbackCl) > 0) {
        const formatted = formatFileBytes(Number(fallbackCl));
        if (formatted) {
          rememberFileSize(url, formatted);
          return formatted;
        }
      }
    } catch (_) {}
    return '';
  })();

  pendingSizeRequests.set(url, task);
  try {
    return await task;
  } finally {
    pendingSizeRequests.delete(url);
  }
}
