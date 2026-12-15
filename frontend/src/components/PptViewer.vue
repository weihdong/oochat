<template>
  <div class="ppt-viewer-scroll-root pdf-viewer-scroll-root" ref="rootRef" @touchstart.stop @mousedown.stop @wheel.stop>
    <!-- 加载进度 -->
    <div v-if="loading" class="ppt-status-box">
      <div class="ppt-spinner"></div>
      <div class="ppt-status-text">正在极速解析 PPT{{ loadPct > 0 ? ` (${loadPct}%)` : '...' }}</div>
    </div>

    <!-- 兜底：若遇到旧版 .ppt 或特殊格式解析失败，自动无缝切换微软在线预览 -->
    <iframe
      v-else-if="fallbackOfficeUrl"
      :src="fallbackOfficeUrl"
      frameborder="0"
      class="ppt-fallback-iframe"
    ></iframe>

    <!-- 原生高速幻灯片列表渲染区 -->
    <div v-show="!loading && !fallbackOfficeUrl" class="ppt-stage-wrap" :style="{ paddingTop: topPadding + 'px' }">
      <div ref="stageRef" class="ppt-stage-inner"></div>
    </div>

    <!-- 底部轻提示栏 -->
    <div v-if="!loading && !fallbackOfficeUrl && slideCount > 0" class="ppt-floating-bar" @click.stop>
      <span>共 {{ slideCount }} 页幻灯片 · 上下滑动翻页</span>
      <div class="ppt-bar-divider"></div>
      <button class="ppt-bar-btn" @click="useOfficeFallback" title="若排版异常可切换兼容模式">兼容视图</button>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue';

const props = defineProps({
  url: { type: String, required: true },
  topPadding: { type: Number, default: 72 }
});

const rootRef = ref(null);
const stageRef = ref(null);
const loading = ref(true);
const loadPct = ref(0);
const slideCount = ref(0);
const fallbackOfficeUrl = ref('');

let previewerInstance = null;
let loadSeq = 0;

const destroyPreviewer = () => {
  if (previewerInstance) {
    try { previewerInstance.destroy(); } catch (_) {}
    previewerInstance = null;
  }
  if (stageRef.value) {
    stageRef.value.innerHTML = '';
  }
};

const cleanDocUrl = (raw) => {
  let u = String(raw || '').split('#')[0];
  if (u.startsWith('http://127.0.0.1:3000/')) {
    u = u.replace('http://127.0.0.1:3000/', '/');
  }
  return u;
};

const useOfficeFallback = () => {
  destroyPreviewer();
  loading.value = false;
  const fullUrl = cleanDocUrl(props.url);
  fallbackOfficeUrl.value = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fullUrl)}`;
};

const fetchBufferWithProgress = async (url, mySeq) => {
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const total = Number(res.headers.get('content-length') || 0);
  if (!res.body || !total) {
    return await res.arrayBuffer();
  }
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (mySeq !== loadSeq) {
      reader.cancel().catch(() => {});
      return null;
    }
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    loadPct.value = Math.min(95, Math.round((loaded / total) * 95));
  }
  const merged = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return merged.buffer;
};

let cachedBuffer = null;
let cachedBufferUrl = '';
let resizeObserver = null;
let lastRenderedW = 0;
let resizeTimer = null;

const renderPptxBuffer = async (arrayBuffer, mySeq) => {
  const pptxMod = await import('pptx-preview');
  if (mySeq !== loadSeq || !stageRef.value) return;
  destroyPreviewer();
  await nextTick();
  if (mySeq !== loadSeq || !stageRef.value) return;

  const containerW = rootRef.value ? rootRef.value.clientWidth : (window.innerWidth || 390);
  // 全宽原画质矢量/DOM 渲染，取消原先 900px 上限，桌面端与全屏模式保持极致锐利
  const targetW = Math.max(300, Math.min(containerW - 16, 1920));
  const targetH = Math.round((targetW * 9) / 16);
  lastRenderedW = targetW;

  previewerInstance = pptxMod.init(stageRef.value, {
    width: targetW,
    height: targetH,
    mode: 'list'
  });
  await previewerInstance.preview(arrayBuffer);
  if (mySeq !== loadSeq) return;

  slideCount.value = previewerInstance.slideCount || 0;
  loading.value = false;
};

const loadPptx = async () => {
  const rawUrl = props.url;
  if (!rawUrl) return;
  const url = String(rawUrl).split('#')[0];
  const mySeq = ++loadSeq;
  destroyPreviewer();
  loading.value = true;
  loadPct.value = 0;
  slideCount.value = 0;
  fallbackOfficeUrl.value = '';

  const ext = url.split('?')[0].split('.').pop().toLowerCase();
  // 老式二进制 .ppt 走微软在线解析，.pptx 走本地浏览器原生原画质解析引擎
  if (ext !== 'pptx') {
    useOfficeFallback();
    return;
  }

  try {
    let arrayBuffer = cachedBuffer && cachedBufferUrl === url ? cachedBuffer : null;
    if (!arrayBuffer) {
      arrayBuffer = await fetchBufferWithProgress(url, mySeq);
      if (mySeq !== loadSeq || !arrayBuffer) return;
      cachedBuffer = arrayBuffer;
      cachedBufferUrl = url;
    }

    loadPct.value = 98;
    await renderPptxBuffer(arrayBuffer, mySeq);
  } catch (err) {
    if (mySeq !== loadSeq) return;
    console.warn('[PptViewer] 本地解析异常，自动切换兼容视图:', err);
    useOfficeFallback();
  }
};

watch(() => props.url, () => {
  loadPptx();
});

onMounted(() => {
  loadPptx();
  if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
    resizeObserver = new ResizeObserver(() => {
      if (!cachedBuffer || fallbackOfficeUrl.value || loading.value || !rootRef.value) return;
      const nextW = Math.max(300, Math.min(rootRef.value.clientWidth - 16, 1920));
      if (Math.abs(nextW - lastRenderedW) < 40) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (cachedBuffer && !fallbackOfficeUrl.value) {
          renderPptxBuffer(cachedBuffer, loadSeq).catch(() => {});
        }
      }, 180);
    });
    resizeObserver.observe(rootRef.value);
  }
});

onUnmounted(() => {
  loadSeq++;
  clearTimeout(resizeTimer);
  if (resizeObserver) {
    try { resizeObserver.disconnect(); } catch (_) {}
    resizeObserver = null;
  }
  cachedBuffer = null;
  cachedBufferUrl = '';
  destroyPreviewer();
});
</script>

<style scoped>
.ppt-viewer-scroll-root {
  width: 100%;
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y pinch-zoom;
  background: #1c1e24;
  position: relative;
  box-sizing: border-box;
}

.ppt-status-box {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: #e5e7eb;
}

.ppt-spinner {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 3px solid rgba(255, 255, 255, 0.2);
  border-top-color: #f97316;
  animation: pptSpin 0.8s linear infinite;
}

@keyframes pptSpin {
  to { transform: rotate(360deg); }
}

.ppt-status-text {
  font-size: 13px;
  opacity: 0.9;
}

.ppt-fallback-iframe {
  width: 100%;
  height: 100%;
  border: none;
  display: block;
}

.ppt-stage-wrap {
  width: 100%;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 72px 8px 96px;
  box-sizing: border-box;
}

.ppt-stage-inner {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.ppt-stage-inner :deep(.pptx-preview-wrapper) {
  background: transparent !important;
  height: auto !important;
  overflow: visible !important;
  padding: 0 !important;
}

.ppt-stage-inner :deep(.pptx-preview-slide-wrapper) {
  margin-bottom: 12px !important;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.35);
}

.ppt-floating-bar {
  position: fixed;
  bottom: calc(20px + env(safe-area-inset-bottom, 0px));
  left: 50%;
  transform: translateX(-50%);
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 14px;
  border-radius: 24px;
  background: rgba(20, 22, 28, 0.75);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 0.5px solid rgba(255, 255, 255, 0.25);
  color: #fff;
  font-size: 12px;
  white-space: nowrap;
}

.ppt-bar-divider {
  width: 1px;
  height: 12px;
  background: rgba(255, 255, 255, 0.24);
}

.ppt-bar-btn {
  border: none;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 12px;
  cursor: pointer;
}
</style>
