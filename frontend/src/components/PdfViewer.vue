<template>
  <Teleport to="body" :disabled="!isFullscreenActive">
    <div
      class="oo-pdf-pro-shell"
      :class="{
        'is-fullscreen': isFullscreenActive,
        'is-night-invert': nightInvert,
        'has-sidebar-open': sidebarOpen && !isMobileView
      }"
      @click.stop
      @wheel.stop
    >
      <!-- ==================== 顶部极简专业阅读工具栏（内嵌 hideTopbar 时隐藏，全屏时自动展示） ==================== -->
      <header v-if="!hideTopbar || isFullscreenActive" class="oo-pdf-topbar" :style="!isFullscreenActive && topPadding > 0 ? { paddingTop: Math.max(8, topPadding - 52) + 'px' } : {}">
        <div class="oo-pdf-top-left">
          <button
            v-if="showCloseButton || isFullscreenActive"
            type="button"
            class="oo-pdf-icon-btn"
            @click="handleExitOrClose"
            :title="isFullscreenActive && !fullscreen ? '退出全屏' : '关闭'"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
          </button>

          <!-- 左侧快捷预览栏开关（缩略图 / 目录 / 搜索） -->
          <button
            type="button"
            class="oo-pdf-icon-btn"
            :class="{ active: sidebarOpen }"
            @click="toggleSidebar"
            title="展开/收起左侧快捷预览栏"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2"></rect>
              <line x1="9" y1="3" x2="9" y2="21"></line>
            </svg>
          </button>

          <div class="oo-pdf-doc-title" :title="displayTitle">{{ displayTitle }}</div>
        </div>

        <!-- 中央页码直达器 -->
        <div v-if="totalPages > 0 && !loading" class="oo-pdf-pager">
          <button type="button" class="oo-pdf-mini-btn" :disabled="currentPage <= 1" @click="jumpToPage(currentPage - 1)" title="上一页">‹</button>
          <input
            type="number"
            class="oo-pdf-page-input"
            :value="currentPage"
            :min="1"
            :max="totalPages"
            @keydown.enter.prevent="onPageInputJump"
            @blur="onPageInputJump"
          />
          <span class="oo-pdf-page-total">/ {{ totalPages }}</span>
          <button type="button" class="oo-pdf-mini-btn" :disabled="currentPage >= totalPages" @click="jumpToPage(currentPage + 1)" title="下一页">›</button>
        </div>

        <!-- 右侧极简无框工具组（含顶栏缩放，移动端与桌面端统一清爽排版） -->
        <div class="oo-pdf-top-right">
          <div v-if="totalPages > 0" class="oo-pdf-zoom-group">
            <button
              type="button"
              class="oo-pdf-icon-btn oo-pdf-zoom-btn"
              @click="changeZoom(-0.2)"
              :disabled="zoom <= 0.6"
              title="缩小"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            </button>
            <button
              type="button"
              class="oo-pdf-pill-btn oo-pdf-zoom-val"
              @click="resetZoom"
              title="复位 100%"
            >
              {{ Math.round(zoom * 100) }}%
            </button>
            <button
              type="button"
              class="oo-pdf-icon-btn oo-pdf-zoom-btn"
              @click="changeZoom(0.2)"
              :disabled="zoom >= 3.0"
              title="放大"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            </button>
          </div>

          <button
            v-if="renderMode === 'server' && totalPages > 0"
            type="button"
            class="oo-pdf-pill-btn"
            :class="{ active: ultraQuality }"
            @click="toggleQuality"
            title="切换超清画质"
          >
            {{ ultraQuality ? '超清' : '极速' }}
          </button>

          <button
            v-if="totalPages > 0 && !isMobileView"
            type="button"
            class="oo-pdf-icon-btn"
            @click="rotatePages"
            title="旋转 90°"
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="23 4 23 10 17 10"></polyline>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
          </button>

          <button
            v-if="totalPages > 0"
            type="button"
            class="oo-pdf-icon-btn"
            :class="{ active: nightInvert }"
            @click="nightInvert = !nightInvert"
            title="夜间护眼模式"
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
            </svg>
          </button>

          <!-- 内嵌模式支持一键全屏展开 -->
          <button
            v-if="!fullscreen"
            type="button"
            class="oo-pdf-icon-btn"
            :class="{ active: localFullscreen }"
            @click="toggleLocalFullscreen"
            :title="localFullscreen ? '退出全屏' : '全屏专业阅读'"
          >
            <svg v-if="!localFullscreen" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 3 21 3 21 9"></polyline>
              <polyline points="9 21 3 21 3 15"></polyline>
              <line x1="21" y1="3" x2="14" y2="10"></line>
              <line x1="3" y1="21" x2="10" y2="14"></line>
            </svg>
            <svg v-else viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="4 14 10 14 10 20"></polyline>
              <polyline points="20 10 14 10 14 4"></polyline>
              <line x1="14" y1="10" x2="21" y2="3"></line>
              <line x1="3" y1="21" x2="10" y2="14"></line>
            </svg>
          </button>

          <a
            :href="downloadHref"
            target="_blank"
            rel="noopener"
            class="oo-pdf-icon-btn"
            title="下载原 PDF"
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </a>
        </div>
      </header>

      <!-- ==================== 主体工作区：左侧快捷预览栏 + 右侧高清阅读区 ==================== -->
      <div class="oo-pdf-workspace">
        <!-- 移动端左侧栏背景遮罩 -->
        <Transition name="pdf-fade">
          <div
            v-if="sidebarOpen && isMobileView"
            class="oo-pdf-sidebar-backdrop"
            @click="sidebarOpen = false"
          ></div>
        </Transition>

        <!-- 左侧专业快捷预览栏（缩略图 / 目录大纲 / 全文搜索） -->
        <Transition name="pdf-sidebar-slide">
          <aside v-if="sidebarOpen" class="oo-pdf-sidebar">
            <div class="oo-pdf-sidebar-tabs">
              <button
                type="button"
                class="oo-pdf-stab"
                :class="{ active: sidebarTab === 'thumbs' }"
                @click="sidebarTab = 'thumbs'"
              >
                缩略图
              </button>
              <button
                type="button"
                class="oo-pdf-stab"
                :class="{ active: sidebarTab === 'toc' }"
                @click="sidebarTab = 'toc'"
              >
                目录{{ tocList.length ? `(${tocList.length})` : '' }}
              </button>
              <button
                v-if="renderMode === 'server'"
                type="button"
                class="oo-pdf-stab"
                :class="{ active: sidebarTab === 'search' }"
                @click="sidebarTab = 'search'"
              >
                搜索
              </button>
            </div>

            <!-- Tab 1: 缩略图导航列表 -->
            <div v-if="sidebarTab === 'thumbs'" class="oo-pdf-sidebar-body" ref="thumbListRef">
              <div
                v-for="pNum in totalPages"
                :key="'th_' + pNum"
                class="oo-pdf-thumb-card"
                :class="{ active: pNum === currentPage }"
                :data-thumb-page="pNum"
                :ref="(el) => setThumbEl(pNum, el)"
                @click="jumpToPage(pNum, true)"
              >
                <div class="oo-pdf-thumb-frame" :style="getThumbFrameStyle(pNum)">
                  <img
                    v-if="renderMode === 'server' && visibleThumbs[pNum]"
                    :src="getServerThumbUrl(pNum)"
                    class="oo-pdf-thumb-img"
                    loading="lazy"
                    decoding="async"
                  />
                  <div v-else class="oo-pdf-thumb-placeholder">P{{ pNum }}</div>
                </div>
                <span class="oo-pdf-thumb-num">{{ pNum }}</span>
              </div>
            </div>

            <!-- Tab 2: 原生书签目录大纲 -->
            <div v-else-if="sidebarTab === 'toc'" class="oo-pdf-sidebar-body">
              <div v-if="tocList.length === 0" class="oo-pdf-sidebar-empty">
                此 PDF 文档未嵌入书签目录<br />可切换到「缩略图」快速定位页面
              </div>
              <button
                v-for="(item, idx) in tocList"
                :key="'toc_' + idx"
                type="button"
                class="oo-pdf-toc-item"
                :class="{ active: item.page === currentPage }"
                :style="{ paddingLeft: (12 + (item.level - 1) * 14) + 'px' }"
                @click="jumpToPage(item.page, true)"
              >
                <span class="oo-pdf-toc-title">{{ item.title }}</span>
                <span class="oo-pdf-toc-page">{{ item.page }}</span>
              </button>
            </div>

            <!-- Tab 3: 全文档瞬时关键词检索 -->
            <div v-else class="oo-pdf-sidebar-body">
              <div class="oo-pdf-search-box">
                <input
                  v-model.trim="searchQuery"
                  type="text"
                  class="oo-pdf-search-input"
                  placeholder="输入关键词全篇秒搜..."
                  @keydown.enter.prevent="runSearch"
                />
                <button type="button" class="oo-pdf-search-btn" :disabled="searching" @click="runSearch">
                  {{ searching ? '...' : '搜' }}
                </button>
              </div>
              <div v-if="searchDone && searchHits.length === 0" class="oo-pdf-sidebar-empty">
                未找到包含「{{ searchQuery }}」的内容
              </div>
              <button
                v-for="(hit, idx) in searchHits"
                :key="'hit_' + idx"
                type="button"
                class="oo-pdf-hit-card"
                @click="jumpToPage(hit.page, true)"
              >
                <div class="oo-pdf-hit-head">
                  <span class="oo-pdf-hit-page">第 {{ hit.page }} 页</span>
                  <span class="oo-pdf-hit-count">{{ hit.count }} 处匹配</span>
                </div>
                <div class="oo-pdf-hit-snippet">{{ hit.snippet }}</div>
              </button>
            </div>
          </aside>
        </Transition>

        <!-- 右侧高清文档主阅读区（支持双指捏合缩放 + 双击放大 + Ctrl滚轮缩放） -->
        <div
          class="oo-pdf-scroll-stage"
          ref="stageScrollRef"
          @scroll.passive="onMainScroll"
          @touchstart.stop="onStageTouchStart"
          @touchmove="onStageTouchMove"
          @touchend="onStageTouchEnd"
          @touchcancel="onStageTouchEnd"
          @dblclick="onStageDoubleClick"
          @wheel="onStageWheel"
          @mousedown.stop
        >
          <!-- 加载态 -->
          <div v-if="loading" class="oo-pdf-status-box">
            <div class="oo-pdf-spinner"></div>
            <div class="oo-pdf-status-text">PyMuPDF 引擎秒速载入中{{ loadProgress > 0 ? ` (${loadProgress}%)` : '...' }}</div>
          </div>

          <!-- 错误态 -->
          <div v-else-if="errorMsg" class="oo-pdf-status-box">
            <div class="oo-pdf-error-title">{{ errorMsg }}</div>
            <div class="oo-pdf-error-actions">
              <button type="button" class="oo-pdf-action-btn" @click="loadPdf">重新加载</button>
              <a :href="downloadHref" target="_blank" rel="noopener" class="oo-pdf-action-btn primary">浏览器打开 / 下载</a>
            </div>
          </div>

          <!-- 模式 A：云端 PyMuPDF 极速分页渲染流 -->
          <div
            v-else-if="renderMode === 'server'"
            class="oo-pdf-pages-column"
            :style="hideTopbar && !isFullscreenActive ? { paddingTop: Math.max(58, topPadding) + 'px' } : null"
          >
            <div
              v-for="pageNum in totalPages"
              :key="'srv_' + pageNum + '_' + (ultraQuality ? 'u' : 'h')"
              class="oo-pdf-page-sheet"
              :data-page="pageNum"
              :ref="(el) => setPageEl(pageNum, el)"
              :style="getPageSheetStyle(pageNum)"
            >
              <img
                v-if="visibleServerPages[pageNum]"
                :src="getServerPageUrl(pageNum)"
                class="oo-pdf-page-img"
                :style="rotationDeg ? { transform: `rotate(${rotationDeg}deg)` } : null"
                decoding="async"
                @load="loadedServerPages[pageNum] = true"
                @error="handleServerPageError(pageNum)"
              />
              <div v-if="!loadedServerPages[pageNum]" class="oo-pdf-page-skeleton">
                <div class="oo-pdf-mini-spin"></div>
                <span>第 {{ pageNum }} 页</span>
              </div>
              <span class="oo-pdf-page-corner-num">{{ pageNum }}</span>
            </div>
          </div>

          <!-- 模式 B：本地 PDF.js Canvas 渲染兜底（用于外部跨域文档） -->
          <div
            v-show="!loading && !errorMsg && renderMode === 'canvas'"
            class="oo-pdf-pages-column"
            :style="hideTopbar && !isFullscreenActive ? { paddingTop: Math.max(58, topPadding) + 'px' } : null"
          >
            <div
              v-for="pageNum in totalPages"
              :key="'cvs_' + pageNum"
              class="oo-pdf-page-sheet"
              :data-page="pageNum"
              :ref="(el) => setPageEl(pageNum, el)"
              :style="getPageSheetStyle(pageNum)"
            >
              <canvas
                :ref="(el) => setCanvasEl(pageNum, el)"
                class="oo-pdf-page-canvas"
                :style="rotationDeg ? { transform: `rotate(${rotationDeg}deg)` } : null"
              ></canvas>
              <div v-if="!renderedPages[pageNum]" class="oo-pdf-page-skeleton">
                <div class="oo-pdf-mini-spin"></div>
                <span>第 {{ pageNum }} 页</span>
              </div>
              <span class="oo-pdf-page-corner-num">{{ pageNum }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { getApiBase, resolveDownloadUrl } from '../utils/endpoint';
import { registerBackHandler, unregisterBackHandler } from '../utils/screenContext';

const props = defineProps({
  url: { type: String, required: true },
  title: { type: String, default: '' },
  topPadding: { type: Number, default: 0 },
  fullscreen: { type: Boolean, default: false },
  showCloseButton: { type: Boolean, default: false },
  hideTopbar: { type: Boolean, default: false }
});

const emit = defineEmits(['close']);

const stageScrollRef = ref(null);
const thumbListRef = ref(null);

const loading = ref(true);
const loadProgress = ref(0);
const errorMsg = ref('');
const totalPages = ref(0);
const currentPage = ref(1);
const zoom = ref(1);
const rotationDeg = ref(0);
const ultraQuality = ref(false);
const nightInvert = ref(false);
const renderMode = ref('server'); // 'server' | 'canvas'

const docMetaTitle = ref('');
const tocList = ref([]);
const pageAspects = ref([]);

const isMobileView = ref(typeof window !== 'undefined' ? window.innerWidth <= 768 : false);
const localFullscreen = ref(false);
const isFullscreenActive = computed(() => props.fullscreen || localFullscreen.value);

// 宽屏进入全屏时默认展开左侧快捷预览栏，手机端可一键展开抽屉
const sidebarOpen = ref(false);
const sidebarTab = ref('thumbs'); // 'thumbs' | 'toc' | 'search'

// 搜索状态
const searchQuery = ref('');
const searching = ref(false);
const searchDone = ref(false);
const searchHits = ref([]);

const visibleServerPages = reactive({});
const loadedServerPages = reactive({});
const visibleThumbs = reactive({});
const renderedPages = reactive({});
const renderingPages = new Set();
const pageSizes = reactive({});

const pageElMap = new Map();
const canvasElMap = new Map();
const thumbElMap = new Map();

let pdfDoc = null;
let pageObserver = null;
let thumbObserver = null;
let loadSeq = 0;

const displayTitle = computed(() => {
  if (props.title) return props.title;
  if (docMetaTitle.value) return docMetaTitle.value;
  try {
    const clean = String(props.url || '').split('?')[0];
    return decodeURIComponent(clean.split('/').pop() || 'PDF 文档');
  } catch (_) {
    return 'PDF 文档';
  }
});

const downloadHref = computed(() => resolveDownloadUrl(props.url, displayTitle.value) || props.url);

const setPageEl = (pageNum, el) => {
  if (el) pageElMap.set(pageNum, el);
  else pageElMap.delete(pageNum);
};

const setCanvasEl = (pageNum, el) => {
  if (el) canvasElMap.set(pageNum, el);
  else canvasElMap.delete(pageNum);
};

const setThumbEl = (pageNum, el) => {
  if (el) thumbElMap.set(pageNum, el);
  else thumbElMap.delete(pageNum);
};

// 提取可供后端 PyMuPDF 极速流渲染的标准化目标 URL
const extractServerPdfTarget = (fullUrl) => {
  if (!fullUrl) return '';
  const clean = String(fullUrl).split('#')[0];
  if (clean.startsWith('/uploads/')) return clean.split('?')[0];
  const m = clean.match(/(\/uploads\/[^?]+)/i);
  if (m && m[1]) return m[1];
  if (/^https?:\/\/(?:pictureofoochat|api|cloud|oo)\.085410\.xyz\//i.test(clean)) {
    return clean.split('?')[0];
  }
  return '';
};

const getServerPageUrl = (pageNum) => {
  const target = extractServerPdfTarget(props.url);
  const q = ultraQuality.value ? 'ultra' : 'hd';
  return `${getApiBase()}/api/v3/pdf/page?url=${encodeURIComponent(target)}&page=${pageNum}&quality=${q}`;
};

const getServerThumbUrl = (pageNum) => {
  const target = extractServerPdfTarget(props.url);
  return `${getApiBase()}/api/v3/pdf/thumb?url=${encodeURIComponent(target)}&page=${pageNum}`;
};

const getContainerInnerWidth = () => {
  const el = stageScrollRef.value;
  const sideW = sidebarOpen.value && !isMobileView.value ? 248 : 0;
  const w = el ? el.clientWidth : Math.max(300, (window.innerWidth || 390) - sideW);
  const pad = isMobileView.value ? 12 : 40;
  return Math.max(260, Math.min(w - pad, 1080));
};

const getPageAspect = (pageNum) => {
  if (pageAspects.value[pageNum - 1]) return pageAspects.value[pageNum - 1];
  const sz = pageSizes[pageNum] || pageSizes[1];
  if (sz && sz.width > 0) return sz.height / sz.width;
  return 1.414;
};

const getPageSheetStyle = (pageNum) => {
  const baseW = Math.round(getContainerInnerWidth() * zoom.value);
  const aspect = getPageAspect(pageNum);
  return {
    width: `${baseW}px`,
    minHeight: `${Math.round(baseW * aspect)}px`
  };
};

const getThumbFrameStyle = (pageNum) => {
  const aspect = Math.max(0.55, Math.min(1.8, getPageAspect(pageNum)));
  return { aspectRatio: `${(1 / aspect).toFixed(3)}` };
};

const cleanupDoc = () => {
  if (pageObserver) { pageObserver.disconnect(); pageObserver = null; }
  if (thumbObserver) { thumbObserver.disconnect(); thumbObserver = null; }
  if (pdfDoc) {
    try { pdfDoc.destroy(); } catch (_) {}
    pdfDoc = null;
  }
  renderingPages.clear();
  Object.keys(visibleServerPages).forEach((k) => delete visibleServerPages[k]);
  Object.keys(loadedServerPages).forEach((k) => delete loadedServerPages[k]);
  Object.keys(visibleThumbs).forEach((k) => delete visibleThumbs[k]);
  Object.keys(renderedPages).forEach((k) => delete renderedPages[k]);
  Object.keys(pageSizes).forEach((k) => delete pageSizes[k]);
  tocList.value = [];
  pageAspects.value = [];
  searchHits.value = [];
  searchDone.value = false;
};

const handleServerPageError = (pageNum) => {
  if (pageNum === 1 && renderMode.value === 'server') {
    loadPdfViaCanvas(loadSeq);
  }
};

const renderSingleCanvasPage = async (pageNum, force = false) => {
  if (!pdfDoc) return;
  if (!force && (renderedPages[pageNum] || renderingPages.has(pageNum))) return;
  const canvas = canvasElMap.get(pageNum);
  if (!canvas) return;
  renderingPages.add(pageNum);
  try {
    const page = await pdfDoc.getPage(pageNum);
    const unscaled = page.getViewport({ scale: 1 });
    pageSizes[pageNum] = { width: unscaled.width, height: unscaled.height };
    const targetCssWidth = getContainerInnerWidth() * zoom.value;
    const cssScale = targetCssWidth / unscaled.width;
    const dpr = Math.min(window.devicePixelRatio || 2, 2.5);
    const viewport = page.getViewport({ scale: cssScale * dpr });
    const ctx = canvas.getContext('2d', { alpha: false });
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = `${Math.floor(unscaled.width * cssScale)}px`;
    canvas.style.height = `${Math.floor(unscaled.height * cssScale)}px`;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    renderedPages[pageNum] = true;
  } catch (_) {
  } finally {
    renderingPages.delete(pageNum);
  }
};

const setupLazyObserver = () => {
  if (pageObserver) pageObserver.disconnect();
  if (!stageScrollRef.value) return;
  pageObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const p = Number(entry.target.getAttribute('data-page'));
        if (!p) return;
        if (renderMode.value === 'server') {
          visibleServerPages[p] = true;
          if (p + 1 <= totalPages.value) visibleServerPages[p + 1] = true;
          if (p + 2 <= totalPages.value) visibleServerPages[p + 2] = true;
        } else {
          renderSingleCanvasPage(p);
        }
      });
    },
    { root: stageScrollRef.value, rootMargin: '900px 0px' }
  );
  pageElMap.forEach((el) => pageObserver.observe(el));
};

const setupThumbObserver = () => {
  if (thumbObserver) thumbObserver.disconnect();
  if (!thumbListRef.value || renderMode.value !== 'server') return;
  thumbObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const p = Number(entry.target.getAttribute('data-thumb-page'));
        if (p) visibleThumbs[p] = true;
      });
    },
    { root: thumbListRef.value, rootMargin: '400px 0px' }
  );
  thumbElMap.forEach((el) => thumbObserver.observe(el));
};

const loadPdfViaCanvas = async (mySeq) => {
  renderMode.value = 'canvas';
  loading.value = true;
  loadProgress.value = 0;
  errorMsg.value = '';
  try {
    const [pdfjsLib, workerMod] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    ]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default || workerMod;

    const loadingTask = pdfjsLib.getDocument({
      url: props.url,
      withCredentials: false,
      cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/cmaps/',
      cMapPacked: true,
      disableRange: false,
      disableStream: false,
      disableAutoFetch: true
    });

    loadingTask.onProgress = (p) => {
      if (mySeq !== loadSeq) return;
      if (p && p.total > 0) loadProgress.value = Math.min(99, Math.round((p.loaded / p.total) * 100));
    };

    const doc = await loadingTask.promise;
    if (mySeq !== loadSeq) { doc.destroy(); return; }

    pdfDoc = doc;
    totalPages.value = doc.numPages;

    try {
      const firstPage = await doc.getPage(1);
      const vp = firstPage.getViewport({ scale: 1 });
      pageSizes[1] = { width: vp.width, height: vp.height };
    } catch (_) {}

    // 尝试解析书签目录
    try {
      const outline = await doc.getOutline();
      if (Array.isArray(outline) && outline.length > 0) {
        const flat = [];
        const walk = async (nodes, lvl) => {
          for (const n of nodes) {
            let pNo = 1;
            try {
              const dest = typeof n.dest === 'string' ? await doc.getDestination(n.dest) : n.dest;
              if (Array.isArray(dest) && dest[0]) {
                pNo = (await doc.getPageIndex(dest[0])) + 1;
              }
            } catch (_) {}
            flat.push({ level: lvl, title: n.title || '章节', page: pNo });
            if (Array.isArray(n.items) && n.items.length > 0 && lvl < 3) {
              await walk(n.items, lvl + 1);
            }
          }
        };
        await walk(outline, 1);
        tocList.value = flat;
      }
    } catch (_) {}

    loading.value = false;
    await nextTick();
    renderSingleCanvasPage(1);
    if (totalPages.value >= 2) renderSingleCanvasPage(2);
    setupLazyObserver();
  } catch (err) {
    if (mySeq !== loadSeq) return;
    console.error('[PdfViewer] 加载失败:', err);
    loading.value = false;
    errorMsg.value = 'PDF 加载失败，请重试或点击下方按钮打开';
  }
};

const loadPdf = async () => {
  const url = props.url;
  if (!url) return;
  const mySeq = ++loadSeq;
  cleanupDoc();
  loading.value = true;
  loadProgress.value = 0;
  errorMsg.value = '';
  totalPages.value = 0;
  currentPage.value = 1;
  rotationDeg.value = 0;

  const serverTarget = extractServerPdfTarget(url);
  if (serverTarget) {
    try {
      const metaRes = await fetch(`${getApiBase()}/api/v3/pdf/meta?url=${encodeURIComponent(serverTarget)}`);
      const meta = await metaRes.json();
      if (mySeq !== loadSeq) return;
      if (meta && meta.success && meta.pageCount > 0) {
        renderMode.value = 'server';
        totalPages.value = meta.pageCount;
        docMetaTitle.value = meta.title || '';
        tocList.value = Array.isArray(meta.toc) ? meta.toc : [];
        pageAspects.value = Array.isArray(meta.aspects) ? meta.aspects : [];

        // 第 1~3 页即刻开始显示（第 1 页已在后端 meta 预热完成，真正毫秒秒开！）
        visibleServerPages[1] = true;
        if (meta.pageCount >= 2) visibleServerPages[2] = true;
        if (meta.pageCount >= 3) visibleServerPages[3] = true;
        for (let i = 1; i <= Math.min(8, meta.pageCount); i++) {
          visibleThumbs[i] = true;
        }
        loading.value = false;
        // 宽屏全屏模式自动展开左侧快捷预览栏
        if (isFullscreenActive.value && !isMobileView.value && meta.pageCount > 1) {
          sidebarOpen.value = true;
        }
        await nextTick();
        setupLazyObserver();
        if (sidebarOpen.value) setupThumbObserver();
        return;
      }
    } catch (_) {
      // 自动回退本地 PDF.js
    }
  }
  await loadPdfViaCanvas(mySeq);
};

// ==================== 交互控制 ====================
const toggleSidebar = () => {
  sidebarOpen.value = !sidebarOpen.value;
  if (sidebarOpen.value) {
    nextTick(() => {
      setupThumbObserver();
      scrollActiveThumbIntoView();
    });
  }
};

const toggleLocalFullscreen = () => {
  localFullscreen.value = !localFullscreen.value;
  if (localFullscreen.value && !isMobileView.value && totalPages.value > 1) {
    sidebarOpen.value = true;
  }
  nextTick(() => {
    setupLazyObserver();
    if (sidebarOpen.value) setupThumbObserver();
  });
};

const handleExitOrClose = () => {
  if (localFullscreen.value && !props.fullscreen) {
    localFullscreen.value = false;
    return;
  }
  emit('close');
};

const jumpToPage = (targetPage, closeMobileDrawer = false) => {
  const p = Math.max(1, Math.min(totalPages.value || 1, Number(targetPage) || 1));
  currentPage.value = p;
  if (renderMode.value === 'server') {
    visibleServerPages[p] = true;
    if (p + 1 <= totalPages.value) visibleServerPages[p + 1] = true;
    if (p - 1 >= 1) visibleServerPages[p - 1] = true;
  } else {
    renderSingleCanvasPage(p);
  }
  const el = pageElMap.get(p);
  if (el && stageScrollRef.value) {
    stageScrollRef.value.scrollTo({ top: Math.max(0, el.offsetTop - 14), behavior: 'smooth' });
  }
  if (closeMobileDrawer && isMobileView.value) {
    sidebarOpen.value = false;
  }
};

const onPageInputJump = (e) => {
  const val = parseInt(String(e.target.value || ''), 10);
  if (!isNaN(val)) jumpToPage(val);
};

const rerenderVisibleCanvasPages = async () => {
  if (renderMode.value === 'server') return;
  Object.keys(renderedPages).forEach((k) => delete renderedPages[k]);
  renderingPages.clear();
  await nextTick();
  for (let p = Math.max(1, currentPage.value - 1); p <= Math.min(totalPages.value, currentPage.value + 2); p++) {
    renderSingleCanvasPage(p, true);
  }
  setupLazyObserver();
};

const changeZoom = (delta) => {
  const next = Math.max(0.6, Math.min(3.0, Number((zoom.value + delta).toFixed(2))));
  if (next === zoom.value) return;
  zoom.value = next;
  rerenderVisibleCanvasPages();
};

const resetZoom = () => {
  zoom.value = 1;
  rerenderVisibleCanvasPages();
};

// ==================== 原生双指捏合缩放 + 双击放大 + Ctrl滚轮缩放 ====================
let pinchActive = false;
let pinchStartDist = 0;
let pinchStartZoom = 1;
let lastTapTs = 0;
let pinchRerenderTimer = null;

const getTouchDist = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

const onStageTouchStart = (e) => {
  if (e.touches && e.touches.length === 2) {
    pinchActive = true;
    pinchStartDist = getTouchDist(e.touches[0], e.touches[1]) || 1;
    pinchStartZoom = zoom.value;
    return;
  }
  if (e.touches && e.touches.length === 1) {
    const now = Date.now();
    if (now - lastTapTs < 260) {
      lastTapTs = 0;
      zoom.value = zoom.value > 1.15 ? 1 : 1.65;
      rerenderVisibleCanvasPages();
    } else {
      lastTapTs = now;
    }
  }
};

const onStageTouchMove = (e) => {
  if (!pinchActive || !e.touches || e.touches.length !== 2) return;
  if (e.cancelable) e.preventDefault();
  const dist = getTouchDist(e.touches[0], e.touches[1]);
  if (!dist || !pinchStartDist) return;
  const ratio = dist / pinchStartDist;
  const next = Math.max(0.6, Math.min(3.0, Number((pinchStartZoom * ratio).toFixed(2))));
  if (next !== zoom.value) {
    zoom.value = next;
  }
};

const onStageTouchEnd = (e) => {
  if (!pinchActive) return;
  if (!e.touches || e.touches.length < 2) {
    pinchActive = false;
    clearTimeout(pinchRerenderTimer);
    pinchRerenderTimer = setTimeout(() => {
      rerenderVisibleCanvasPages();
    }, 140);
  }
};

const onStageDoubleClick = () => {
  zoom.value = zoom.value > 1.15 ? 1 : 1.65;
  rerenderVisibleCanvasPages();
};

const onStageWheel = (e) => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  const step = e.deltaY < 0 ? 0.15 : -0.15;
  changeZoom(step);
};

const toggleQuality = () => {
  ultraQuality.value = !ultraQuality.value;
  Object.keys(loadedServerPages).forEach((k) => delete loadedServerPages[k]);
};

const rotatePages = () => {
  rotationDeg.value = (rotationDeg.value + 90) % 360;
};

const runSearch = async () => {
  const q = searchQuery.value.trim();
  if (!q || renderMode.value !== 'server') return;
  const target = extractServerPdfTarget(props.url);
  if (!target) return;
  searching.value = true;
  searchDone.value = false;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/pdf/search?url=${encodeURIComponent(target)}&q=${encodeURIComponent(q)}`);
    const data = await res.json();
    searchHits.value = data && data.success && Array.isArray(data.hits) ? data.hits : [];
    searchDone.value = true;
  } catch (_) {
    searchHits.value = [];
    searchDone.value = true;
  } finally {
    searching.value = false;
  }
};

const scrollActiveThumbIntoView = () => {
  const el = thumbElMap.get(currentPage.value);
  if (el && typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
};

let scrollTick = null;
const onMainScroll = () => {
  if (scrollTick) return;
  scrollTick = requestAnimationFrame(() => {
    scrollTick = null;
    const container = stageScrollRef.value;
    if (!container || totalPages.value <= 1) return;
    const midY = container.scrollTop + container.clientHeight * 0.35;
    let bestPage = 1;
    let minDiff = Infinity;
    pageElMap.forEach((el, pNum) => {
      const diff = Math.abs(el.offsetTop - midY);
      if (diff < minDiff) {
        minDiff = diff;
        bestPage = pNum;
      }
    });
    if (bestPage !== currentPage.value) {
      currentPage.value = bestPage;
      if (sidebarOpen.value && sidebarTab.value === 'thumbs') {
        scrollActiveThumbIntoView();
      }
    }
  });
};

let resizeTimer = null;
const onResize = () => {
  isMobileView.value = window.innerWidth <= 768;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (renderMode.value === 'canvas' && pdfDoc && totalPages.value > 0) rerenderVisibleCanvasPages();
  }, 240);
};

watch(() => props.url, () => {
  zoom.value = 1;
  loadPdf();
});

watch(sidebarTab, (tab) => {
  if (tab === 'thumbs' && sidebarOpen.value) {
    nextTick(() => setupThumbObserver());
  }
});

watch(localFullscreen, (open) => {
  if (open) {
    registerBackHandler('pdf_local_fullscreen', () => {
      if (localFullscreen.value) {
        localFullscreen.value = false;
        return true;
      }
      return false;
    });
  } else {
    unregisterBackHandler('pdf_local_fullscreen');
  }
});

onMounted(() => {
  loadPdf();
  window.addEventListener('resize', onResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', onResize);
  clearTimeout(resizeTimer);
  unregisterBackHandler('pdf_local_fullscreen');
  cleanupDoc();
});

const toggleNightInvert = () => {
  nightInvert.value = !nightInvert.value;
};

defineExpose({
  toggleSidebar,
  changeZoom,
  resetZoom,
  toggleQuality,
  rotatePages,
  toggleNightInvert,
  toggleLocalFullscreen,
  zoom,
  currentPage,
  totalPages,
  ultraQuality,
  nightInvert,
  sidebarOpen,
  downloadHref
});
</script>

<style scoped>
.oo-pdf-pro-shell {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #f3f4f6;
  color: #1f2937;
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
}

.oo-pdf-pro-shell.is-night-invert {
  background: #1b1d22;
  color: #e5e7eb;
}

.oo-pdf-pro-shell.is-fullscreen {
  position: fixed;
  inset: 0;
  z-index: 200950;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
}

/* ==================== 极简通透顶栏（全无矩形按钮框） ==================== */
.oo-pdf-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 48px;
  padding: calc(env(safe-area-inset-top, 0px) + 5px) 12px 5px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border-bottom: 0.5px solid rgba(15, 23, 42, 0.08);
  flex-shrink: 0;
  z-index: 20;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-topbar {
  background: rgba(28, 30, 36, 0.94);
  border-bottom-color: rgba(255, 255, 255, 0.08);
}

.oo-pdf-top-left,
.oo-pdf-top-right {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.oo-pdf-top-left {
  flex: 1;
}

.oo-pdf-zoom-group {
  display: inline-flex;
  align-items: center;
  gap: 0;
  margin-right: 2px;
}

.oo-pdf-doc-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #111827;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 240px;
  margin-left: 4px;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-doc-title {
  color: #f3f4f6;
}

/* 纯净无框图标按钮：无矩形边线、无底块，仅悬停微晕 */
.oo-pdf-icon-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: #374151;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  text-decoration: none;
  transition: background 0.15s ease, color 0.15s ease, transform 0.12s ease;
}

.oo-pdf-icon-btn:hover {
  background: rgba(15, 23, 42, 0.06);
  color: #111827;
}

.oo-pdf-icon-btn:active {
  transform: scale(0.92);
}

.oo-pdf-icon-btn.active {
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
}

.oo-pdf-icon-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-icon-btn {
  color: #d1d5db;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-icon-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-icon-btn.active {
  background: rgba(10, 132, 255, 0.2);
  color: #60a5fa;
}

/* 纯净无框文字按钮（缩放百分比 / 画质） */
.oo-pdf-pill-btn {
  height: 28px;
  padding: 0 6px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: #374151;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
  transition: background 0.15s ease, color 0.15s ease;
}

.oo-pdf-pill-btn:hover {
  background: rgba(15, 23, 42, 0.06);
}

.oo-pdf-pill-btn.active {
  color: #059669;
  background: rgba(16, 185, 129, 0.1);
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-pill-btn {
  color: #d1d5db;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-pill-btn.active {
  color: #34d399;
  background: rgba(16, 185, 129, 0.18);
}

/* 中央极简无框页码器 */
.oo-pdf-pager {
  display: flex;
  align-items: center;
  gap: 2px;
  background: transparent;
  border: none;
  padding: 0 2px;
  flex-shrink: 0;
}

.oo-pdf-mini-btn {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: #4b5563;
  font-size: 17px;
  line-height: 1;
  cursor: pointer;
  border-radius: 50%;
}

.oo-pdf-mini-btn:hover:not(:disabled) {
  background: rgba(15, 23, 42, 0.06);
  color: #111827;
}

.oo-pdf-mini-btn:disabled {
  opacity: 0.25;
  cursor: default;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-mini-btn {
  color: #d1d5db;
}

.oo-pdf-page-input {
  width: 32px;
  height: 24px;
  border: none;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.05);
  color: #111827;
  text-align: center;
  font-size: 12.5px;
  font-weight: 600;
  outline: none;
  font-variant-numeric: tabular-nums;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-page-input {
  background: rgba(255, 255, 255, 0.1);
  color: #f9fafb;
}

.oo-pdf-page-input::-webkit-inner-spin-button,
.oo-pdf-page-input::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.oo-pdf-page-total {
  font-size: 12px;
  color: #6b7280;
  padding-right: 2px;
  font-variant-numeric: tabular-nums;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-page-total {
  color: #9ca3af;
}

/* ==================== 主体工作区 ==================== */
.oo-pdf-workspace {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.oo-pdf-sidebar-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.26);
  z-index: 24;
}

.oo-pdf-sidebar {
  width: 242px;
  max-width: 76vw;
  height: 100%;
  background: rgba(255, 255, 255, 0.96);
  border-right: 0.5px solid rgba(15, 23, 42, 0.08);
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  z-index: 26;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-sidebar {
  background: rgba(26, 28, 34, 0.98);
  border-right-color: rgba(255, 255, 255, 0.08);
}

@media (max-width: 768px) {
  .oo-pdf-topbar {
    padding: calc(env(safe-area-inset-top, 0px) + 4px) 6px 4px;
    gap: 2px;
  }
  .oo-pdf-icon-btn {
    width: 30px;
    height: 30px;
  }
  .oo-pdf-zoom-btn {
    width: 24px;
    height: 28px;
  }
  .oo-pdf-zoom-val {
    padding: 0 3px;
    font-size: 11px;
  }
  .oo-pdf-sidebar {
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    box-shadow: 10px 0 30px rgba(15, 23, 42, 0.14);
  }
  .oo-pdf-doc-title {
    display: none;
  }
}

.oo-pdf-sidebar-tabs {
  display: flex;
  padding: 8px;
  gap: 4px;
  border-bottom: 0.5px solid rgba(15, 23, 42, 0.08);
  flex-shrink: 0;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-sidebar-tabs {
  border-bottom-color: rgba(255, 255, 255, 0.08);
}

.oo-pdf-stab {
  flex: 1;
  height: 30px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #6b7280;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.oo-pdf-stab.active {
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-stab {
  color: #9ca3af;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-stab.active {
  background: rgba(10, 132, 255, 0.22);
  color: #60a5fa;
}

.oo-pdf-sidebar-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  -webkit-overflow-scrolling: touch;
}

.oo-pdf-sidebar-empty {
  font-size: 12.5px;
  color: #9ca3af;
  text-align: center;
  padding: 28px 10px;
  line-height: 1.6;
}

/* 缩略图卡片 */
.oo-pdf-thumb-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 7px;
  border-radius: 10px;
  border: 2px solid transparent;
  background: transparent;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.oo-pdf-thumb-card:hover {
  background: rgba(15, 23, 42, 0.04);
}

.oo-pdf-thumb-card.active {
  border-color: #007aff;
  background: rgba(0, 122, 255, 0.07);
}

.oo-pdf-thumb-frame {
  width: 152px;
  background: #ffffff;
  border-radius: 6px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.12);
}

.oo-pdf-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.oo-pdf-thumb-placeholder {
  font-size: 12px;
  color: #9ca3af;
  font-weight: 600;
}

.oo-pdf-thumb-num {
  font-size: 11.5px;
  color: #6b7280;
  font-variant-numeric: tabular-nums;
}

/* 目录项 */
.oo-pdf-toc-item {
  width: 100%;
  border: none;
  background: transparent;
  color: #374151;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  text-align: left;
  font-size: 12.5px;
  cursor: pointer;
}

.oo-pdf-toc-item:hover {
  background: rgba(15, 23, 42, 0.05);
}

.oo-pdf-toc-item.active {
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
  font-weight: 600;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-toc-item {
  color: #e5e7eb;
}

.oo-pdf-toc-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.oo-pdf-toc-page {
  font-size: 11.5px;
  opacity: 0.6;
  font-variant-numeric: tabular-nums;
}

/* 搜索框与结果 */
.oo-pdf-search-box {
  display: flex;
  gap: 6px;
}

.oo-pdf-search-input {
  flex: 1;
  min-width: 0;
  height: 34px;
  border-radius: 9px;
  border: 1px solid rgba(15, 23, 42, 0.12);
  background: #f9fafb;
  color: #111827;
  padding: 0 10px;
  font-size: 13px;
  outline: none;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-search-input {
  border-color: rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.oo-pdf-search-btn {
  height: 34px;
  padding: 0 12px;
  border-radius: 9px;
  border: none;
  background: #007aff;
  color: #fff;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.oo-pdf-hit-card {
  width: 100%;
  border: 1px solid rgba(15, 23, 42, 0.07);
  background: #f9fafb;
  border-radius: 10px;
  padding: 8px 10px;
  text-align: left;
  color: #1f2937;
  cursor: pointer;
}

.oo-pdf-hit-card:hover {
  background: rgba(0, 122, 255, 0.07);
  border-color: rgba(0, 122, 255, 0.3);
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-hit-card {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.1);
  color: #e5e7eb;
}

.oo-pdf-hit-head {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  color: #007aff;
  font-weight: 600;
  margin-bottom: 4px;
}

.oo-pdf-hit-snippet {
  font-size: 12px;
  line-height: 1.45;
  color: #4b5563;
  word-break: break-word;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-hit-snippet {
  color: rgba(255, 255, 255, 0.8);
}

/* ==================== 右侧亮色纸感专业阅读区 ==================== */
.oo-pdf-scroll-stage {
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow-y: auto;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-x pan-y;
  position: relative;
  background: #f3f4f6;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-scroll-stage {
  background: #1b1d22;
}

.oo-pdf-pages-column {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 16px 10px calc(env(safe-area-inset-bottom, 12px) + 28px);
  box-sizing: border-box;
  min-width: 100%;
}

.oo-pdf-page-sheet {
  position: relative;
  background: #ffffff;
  border-radius: 6px;
  overflow: hidden;
  box-shadow: 0 4px 20px rgba(15, 23, 42, 0.08), 0 0 0 0.5px rgba(15, 23, 42, 0.05);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.oo-pdf-pro-shell.is-night-invert .oo-pdf-page-sheet,
.oo-pdf-pro-shell.is-night-invert .oo-pdf-thumb-frame {
  filter: invert(0.92) hue-rotate(180deg);
}

.oo-pdf-page-img,
.oo-pdf-page-canvas {
  width: 100%;
  height: auto;
  display: block;
  transition: transform 0.2s ease;
}

.oo-pdf-page-skeleton {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #6b7280;
  font-size: 12.5px;
  background: #ffffff;
}

.oo-pdf-mini-spin {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2.5px solid rgba(0, 122, 255, 0.18);
  border-top-color: #007aff;
  animation: ooPdfSpin 0.75s linear infinite;
}

.oo-pdf-page-corner-num {
  position: absolute;
  right: 8px;
  bottom: 6px;
  font-size: 10.5px;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.08);
  color: #6b7280;
  pointer-events: none;
  font-variant-numeric: tabular-nums;
}

/* 加载 / 错误态 */
.oo-pdf-status-box {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: #4b5563;
  padding: 24px;
  text-align: center;
}

.oo-pdf-spinner {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 3px solid rgba(15, 23, 42, 0.1);
  border-top-color: #007aff;
  animation: ooPdfSpin 0.75s linear infinite;
}

@keyframes ooPdfSpin {
  to { transform: rotate(360deg); }
}

.oo-pdf-status-text {
  font-size: 13.5px;
  color: #4b5563;
}

.oo-pdf-error-title {
  font-size: 14px;
  color: #dc2626;
}

.oo-pdf-error-actions {
  display: flex;
  gap: 10px;
}

.oo-pdf-action-btn {
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid rgba(15, 23, 42, 0.14);
  background: #ffffff;
  color: #1f2937;
  font-size: 13px;
  cursor: pointer;
  text-decoration: none;
}

.oo-pdf-action-btn.primary {
  background: #007aff;
  border-color: #007aff;
  color: #ffffff;
}

/* 过渡动效 */
.pdf-sidebar-slide-enter-active,
.pdf-sidebar-slide-leave-active {
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
}

.pdf-sidebar-slide-enter-from,
.pdf-sidebar-slide-leave-to {
  transform: translateX(-100%);
  opacity: 0.7;
}

.pdf-fade-enter-active,
.pdf-fade-leave-active {
  transition: opacity 0.2s ease;
}

.pdf-fade-enter-from,
.pdf-fade-leave-to {
  opacity: 0;
}
</style>
