<template>
  <div class="kb-container" 
       :style="swipeStyle"
       @touchstart="onSwipeStart" 
       @touchmove="onSwipeMove" 
       @touchend="onSwipeEnd">
    <!-- 二级页面经典顶栏 (左侧圆形玻璃返回、中间标题胶囊、右侧圆形玻璃加号) -->
    <div class="kb-header-container">
      <div class="header-left-btn liquid-glass-element bounce-active" 
           :class="{'squeezed-left': headerPillActive}" 
           @click="triggerClose" 
           title="返回长师导航">
        <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="22" height="22">
          <polyline points="15 18 9 12 15 6"></polyline>
        </svg>
      </div>

      <div class="header-center-info liquid-glass-element bounce-active"
           :class="{'header-pill-pressed': headerPillActive}"
           @touchstart="headerPillActive = true" 
           @touchend="headerPillActive = false" 
           @touchcancel="headerPillActive = false"
           @mousedown="headerPillActive = true" 
           @mouseup="headerPillActive = false" 
           @mouseleave="headerPillActive = false">
        <div class="classic-title-col">
          <span class="chat-title">长师知识库</span>
          <span class="status-text">全员共享 · 实时构建</span>
        </div>
      </div>

      <div class="header-left-btn liquid-glass-element bounce-active" 
           :class="{'squeezed-right': headerPillActive}" 
           @click="triggerUpload" 
           title="上传文件到知识库"
           style="color: var(--theme-color, #07c160);">
        <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" fill="none" width="20" height="20">
          <line x1="12" y1="5" x2="12" y2="19"></line>
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
      </div>
      <input type="file" ref="fileInputRef" style="display: none;" @change="onFileSelected" />
    </div>

    <!-- 知识库主体内容区 (纯色背景) -->
    <div class="kb-body custom-scrollbar">
      <!-- 知识库说明条 -->
      <div class="kb-tip-bar">
        <span>💡 全校师生共享此知识库，上传文档后长师导航(AI)将自动读取学习并用于问答</span>
      </div>

      <!-- 搜索栏与文件统计 -->
      <div class="kb-toolbar">
        <div class="kb-search-box">
          <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input type="text" v-model="searchQuery" placeholder="搜索已收录的知识库文件..." />
          <span v-if="searchQuery" class="clear-search" @click="searchQuery = ''">✕</span>
        </div>
        <div class="kb-stat-badge">
          共 {{ filteredFiles.length }} 个文件
        </div>
      </div>

      <!-- 上传中提示卡片 -->
      <div v-if="isUploading" class="uploading-state-card">
        <div class="spinner"></div>
        <span>正在上传并解析提取文档文本，请稍候...</span>
      </div>

      <!-- 屏幕正中心统一样式转圈 Loading -->
      <div v-if="isLoading" class="unified-center-loading">
        <div class="unified-spinner"></div>
        <span class="unified-loading-text">正在同步知识库文件...</span>
      </div>

      <div v-else-if="filteredFiles.length === 0" class="kb-empty-state">
        <div class="empty-icon">📁</div>
        <div class="empty-title">{{ searchQuery ? '未找到相关文档' : '知识库暂未收录文档' }}</div>
        <p class="empty-tip">点击右上角的「+」加号按钮，立即上传规章制度、活动通知等共享文档吧！</p>
        <button class="primary-upload-btn bounce-active" @click="triggerUpload">
          <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="16" height="16"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          <span>上传文件</span>
        </button>
      </div>

      <!-- 文件列表展示 -->
      <div v-else class="kb-files-list">
        <div class="kb-file-card bounce-active-item" v-for="file in filteredFiles" :key="file.id" @click="viewFileContent(file)">
          <div class="file-card-top">
            <div class="file-ext-badge" :class="getExtClass(file.original_name)">
              {{ getFileExt(file.original_name) }}
            </div>
            <div class="file-main-info">
              <div class="file-name-row" :title="file.original_name">
                {{ file.original_name }}
              </div>
              <div class="file-meta-row">
                <span class="meta-tag">{{ formatSize(file.file_size) }}</span>
                <span class="meta-dot">·</span>
                <span class="meta-tag">{{ formatTime(file.created_at) }}</span>
                <span class="meta-dot">·</span>
                <span class="meta-uploader">由 {{ file.uploader_nickname || file.uploaded_by }} 贡献</span>
              </div>
            </div>
            <div class="ai-learned-badge">
              <span>已学习</span>
            </div>
          </div>

          <div class="file-snippet-box" v-if="file.content_text">
            {{ getSnippet(file.content_text) }}
          </div>

          <div class="file-card-actions" @click.stop>
            <button class="card-action-btn primary bounce-active" @click="viewFileContent(file)">
              <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
              <span>阅读提取文本</span>
            </button>
            <button class="card-action-btn bounce-active" @click="downloadFile(file)">
              <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              <span>下载</span>
            </button>
            <button 
              v-if="file.uploaded_by === currentUser" 
              class="card-action-btn danger bounce-active" 
              @click="deleteFile(file)"
              title="删除文档"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              <span>删除</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 文档阅读/提取内容预览弹窗 -->
    <div class="kb-content-modal" v-if="activeReadingFile" @click.self="activeReadingFile = null">
      <div class="reading-card">
        <div class="reading-header">
          <div class="reading-title-box">
            <h3>📖 {{ activeReadingFile.original_name }}</h3>
            <p>上传者：{{ activeReadingFile.uploader_nickname || activeReadingFile.uploaded_by }} · 大小：{{ formatSize(activeReadingFile.file_size) }}</p>
          </div>
          <button class="reading-close-btn" @click="activeReadingFile = null">✕</button>
        </div>
        <div class="reading-body custom-scrollbar">
          <div class="reading-ai-tip">
            💡 <strong>AI 知识摘要</strong>：以下为长师导航读取到的文档文本，已实时纳入智能问答系统。
          </div>
          <pre class="reading-text">{{ activeReadingFile.content_text || '该文档无纯文本内容。' }}</pre>
        </div>
        <div class="reading-footer">
          <button class="copy-btn bounce-active" @click="copyDocText(activeReadingFile.content_text)">复制全文</button>
          <button class="confirm-btn bounce-active" @click="activeReadingFile = null">关闭</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';

const props = defineProps({
  socket: Object,
  currentUser: String,
  isMobile: Boolean
});

const emit = defineEmits(['close']);

const filesList = ref([]);
const searchQuery = ref('');
const isLoading = ref(true);
const isUploading = ref(false);
const activeReadingFile = ref(null);
const fileInputRef = ref(null);
const headerPillActive = ref(false);

// 手机端右滑返回长师导航聊天对话框
const swipeTransform = ref('');
const swipeTransition = ref('');
let swipeStartX = 0;
let swipeStartY = 0;
let isSwiping = false;

const swipeStyle = computed(() => {
  return {
    transform: swipeTransform.value || 'none',
    transition: swipeTransition.value || 'none'
  };
});

const onSwipeStart = (e) => {
  if (window.innerWidth > 768 || activeReadingFile.value) return;
  swipeStartX = e.touches[0].clientX;
  swipeStartY = e.touches[0].clientY;
  isSwiping = true;
  swipeTransition.value = 'none';
};

const onSwipeMove = (e) => {
  if (!isSwiping) return;
  const dx = e.touches[0].clientX - swipeStartX;
  const dy = e.touches[0].clientY - swipeStartY;
  if (Math.abs(dy) > Math.abs(dx) * 0.8 && dx < 30) {
    isSwiping = false;
    swipeTransition.value = 'transform 0.2s';
    swipeTransform.value = 'translateX(0)';
    return;
  }
  if (dx > 0) {
    if (e.cancelable) e.preventDefault();
    swipeTransform.value = `translateX(${dx}px)`;
  }
};

const triggerClose = () => {
  swipeTransition.value = 'transform 0.28s cubic-bezier(0.25, 1, 0.5, 1)';
  swipeTransform.value = 'translateX(100vw)';
  setTimeout(() => {
    emit('close');
    setTimeout(() => {
      swipeTransform.value = '';
    }, 280);
  }, 280);
};

const onSwipeEnd = (e) => {
  if (!isSwiping) return;
  isSwiping = false;
  const dx = e.changedTouches[0].clientX - swipeStartX;
  if (dx > window.innerWidth * 0.15) {
    triggerClose();
  } else {
    swipeTransition.value = 'transform 0.2s cubic-bezier(0.25, 1, 0.5, 1)';
    swipeTransform.value = 'translateX(0)';
  }
};

const filteredFiles = computed(() => {
  if (!searchQuery.value.trim()) return filesList.value;
  const q = searchQuery.value.toLowerCase().trim();
  return filesList.value.filter(f => 
    f.original_name.toLowerCase().includes(q) || 
    (f.content_text && f.content_text.toLowerCase().includes(q)) ||
    (f.uploader_nickname && f.uploader_nickname.toLowerCase().includes(q))
  );
});

function loadFiles() {
  if (!props.socket) return;
  isLoading.value = true;
  props.socket.emit('get_knowledge_files', (res) => {
    isLoading.value = false;
    if (res && res.success) {
      filesList.value = res.files || [];
    }
  });
}

function triggerUpload() {
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
    fileInputRef.value.click();
  }
}

function onFileSelected(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  if (file.size > 20 * 1024 * 1024) {
    alert('为了保证解析速度，知识库文件单份不能超过 20MB 哦！');
    return;
  }

  isUploading.value = true;
  const reader = new FileReader();
  reader.onload = (event) => {
    const fileData = event.target.result;
    props.socket.emit('upload_knowledge_file', {
      fileName: file.name,
      fileData: fileData,
      fileSize: file.size
    }, (res) => {
      isUploading.value = false;
      if (res && res.success) {
        const exists = filesList.value.find(f => f.id === res.file.id);
        if (!exists) filesList.value.unshift(res.file);
      } else {
        alert('上传解析失败: ' + (res?.error || '网络异常'));
      }
    });
  };
  reader.readAsArrayBuffer(file);
}

function deleteFile(file) {
  if (!confirm(`确定要从校园共享知识库中移除《${file.original_name}》吗？`)) return;
  props.socket.emit('delete_knowledge_file', { id: file.id }, (res) => {
    if (res && res.success) {
      filesList.value = filesList.value.filter(f => f.id !== file.id);
    }
  });
}

function viewFileContent(file) {
  activeReadingFile.value = file;
}

function downloadFile(file) {
  if (!file.file_path) return;
  const a = document.createElement('a');
  a.href = file.file_path;
  a.download = file.original_name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function copyDocText(text) {
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => {
    alert('已复制文档内容到剪贴板！');
  }).catch(() => {
    alert('复制失败，请手动长按选取。');
  });
}

function formatSize(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatTime(timeStr) {
  if (!timeStr) return '';
  const date = new Date(timeStr);
  const now = new Date();
  const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return '今天 ' + date.toTimeString().slice(0, 5);
  if (diffDays === 1) return '昨天 ' + date.toTimeString().slice(0, 5);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getFileExt(filename) {
  if (!filename) return 'DOC';
  const parts = filename.split('.');
  if (parts.length < 2) return 'FILE';
  return parts.pop().toUpperCase().slice(0, 4);
}

function getExtClass(filename) {
  const ext = getFileExt(filename).toLowerCase();
  if (['txt', 'md'].includes(ext)) return 'ext-txt';
  if (['doc', 'docx'].includes(ext)) return 'ext-word';
  if (['pdf'].includes(ext)) return 'ext-pdf';
  if (['json', 'csv', 'xml', 'log'].includes(ext)) return 'ext-data';
  return 'ext-default';
}

function getSnippet(text) {
  if (!text) return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 80 ? clean.slice(0, 80) + '...' : clean;
}

function handleFileAdded(newFile) {
  if (!filesList.value.some(f => f.id === newFile.id)) {
    filesList.value.unshift(newFile);
  }
}

function handleFileDeleted({ id }) {
  filesList.value = filesList.value.filter(f => f.id !== id);
  if (activeReadingFile.value && activeReadingFile.value.id === id) {
    activeReadingFile.value = null;
  }
}

onMounted(() => {
  loadFiles();
  if (props.socket) {
    props.socket.on('knowledge_file_added', handleFileAdded);
    props.socket.on('knowledge_file_deleted', handleFileDeleted);
  }
});

onUnmounted(() => {
  if (props.socket) {
    props.socket.off('knowledge_file_added', handleFileAdded);
    props.socket.off('knowledge_file_deleted', handleFileDeleted);
  }
});
</script>

<style scoped>
/* 整个页面纯色背景，与微信/聊天对话框二级页面一致，不使用透明 */
.kb-container {
  position: fixed;
  inset: 0;
  z-index: 999999;
  display: flex;
  flex-direction: column;
  background-color: var(--app-bg, #ededed) !important;
  overflow: hidden;
  will-change: transform;
}

:global([data-theme="dark"]) .kb-container {
  background-color: #111827 !important;
}

/* 屏幕正中心统一样式转圈 Loading */
.unified-center-loading {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 150;
  pointer-events: none;
  background: transparent;
}

.unified-spinner {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 3px solid rgba(0, 0, 0, 0.08);
  border-top-color: #07c160;
  animation: unifiedSpin 0.8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
  margin-bottom: 12px;
}
:global([data-theme="dark"]) .unified-spinner {
  border-color: rgba(255, 255, 255, 0.15);
  border-top-color: #07c160;
}

.unified-loading-text {
  font-size: 13px;
  color: #888;
  font-weight: 500;
  letter-spacing: 0.3px;
}

@keyframes unifiedSpin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

/* 经典二级页面顶栏 - 参考耙耙柑云液态玻璃与挤压联动 */
.kb-header-container {
  position: absolute;
  top: calc(env(safe-area-inset-top, 20px) + 12px);
  left: 14px;
  right: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  z-index: 100;
  pointer-events: none;
}

/* 实时流体液态玻璃材质 (Liquid Glass) */
.liquid-glass-element {
  pointer-events: auto;
  background: rgba(255, 255, 255, 0.45); 
  backdrop-filter: blur(20px) saturate(190%);
  -webkit-backdrop-filter: blur(20px) saturate(190%);
  border: 1.5px solid rgba(255, 255, 255, 0.72);
  box-shadow: 
    0 8px 24px rgba(0, 0, 0, 0.08),
    0 2px 6px rgba(0, 0, 0, 0.03),
    inset 0 1.5px 2px rgba(255, 255, 255, 0.85),
    inset 0 -1.5px 2px rgba(0, 0, 0, 0.05);
  color: var(--text-primary, #1c1c1e);
  user-select: none;
}

:global([data-theme="dark"]) .liquid-glass-element {
  background: rgba(32, 32, 36, 0.65) !important;
  backdrop-filter: blur(20px) saturate(180%) !important;
  -webkit-backdrop-filter: blur(20px) saturate(180%) !important;
  border-color: rgba(255, 255, 255, 0.22) !important;
  box-shadow: 
    0 8px 24px rgba(0, 0, 0, 0.4),
    0 2px 6px rgba(0, 0, 0, 0.25),
    inset 0 1.5px 2px rgba(255, 255, 255, 0.25),
    inset 0 -1.5px 2px rgba(0, 0, 0, 0.3) !important;
  color: #ffffff !important;
}

.bounce-active {
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.25s, opacity 0.25s;
  cursor: pointer;
}

.bounce-active:active {
  transform: scale(1.12) !important;
  background: rgba(var(--theme-rgb, 255, 255, 255), 0.75) !important;
}

.header-left-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.25s ease;
}

.header-center-info {
  flex: 1;
  border-radius: 22px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.25s;
}

/* 点按中间长条气泡时，微缩并向外弹性挤开左右两侧按钮 */
.header-pill-pressed {
  transform: scale(0.97) !important;
  background: rgba(255, 255, 255, 0.62) !important;
}
:global([data-theme="dark"]) .header-pill-pressed {
  background: rgba(48, 48, 52, 0.85) !important;
}

.squeezed-left {
  transform: translateX(-14px) scale(0.9) !important;
  opacity: 0.55 !important;
}

.squeezed-right {
  transform: translateX(14px) scale(0.9) !important;
  opacity: 0.55 !important;
}

.classic-title-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  line-height: 1.15;
}

.chat-title {
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
}

.status-text {
  font-size: 10px;
  color: #888;
  margin-top: 1px;
}

/* 页面内容区 */
.kb-body {
  flex: 1;
  overflow-y: auto;
  padding: calc(env(safe-area-inset-top, 20px) + 72px) 16px 80px 16px;
  max-width: 800px;
  margin: 0 auto;
  width: 100%;
}

.kb-tip-bar {
  font-size: 12px;
  color: #666;
  background: rgba(0, 0, 0, 0.04);
  padding: 10px 14px;
  border-radius: 12px;
  margin-bottom: 14px;
  line-height: 1.5;
}

:global([data-theme="dark"]) .kb-tip-bar {
  background: rgba(255, 255, 255, 0.06);
  color: #aaa;
}

.kb-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  gap: 12px;
}

.kb-search-box {
  flex: 1;
  display: flex;
  align-items: center;
  background: #fff;
  border-radius: 10px;
  padding: 8px 12px;
  gap: 8px;
  color: #8c8c8c;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

:global([data-theme="dark"]) .kb-search-box {
  background: #1f2937;
  color: #9ca3af;
}

.kb-search-box input {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  font-size: 14px;
  color: var(--text-primary, #262626);
}

.clear-search {
  cursor: pointer;
  font-size: 12px;
  color: #bfbfbf;
}

.kb-stat-badge {
  font-size: 12px;
  color: #8c8c8c;
  background: rgba(0, 0, 0, 0.04);
  padding: 6px 12px;
  border-radius: 16px;
  white-space: nowrap;
}

:global([data-theme="dark"]) .kb-stat-badge {
  background: rgba(255, 255, 255, 0.06);
}

.uploading-state-card {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #e6f7ff;
  border: 1px solid #91d5ff;
  color: #1890ff;
  padding: 12px 16px;
  border-radius: 10px;
  margin-bottom: 14px;
  font-size: 13px;
}

.kb-loading-state, .kb-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  color: #8c8c8c;
  text-align: center;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.empty-title {
  font-size: 16px;
  font-weight: 600;
  color: #262626;
  margin-bottom: 6px;
}

:global([data-theme="dark"]) .empty-title {
  color: #e5e7eb;
}

.empty-tip {
  font-size: 13px;
  margin-bottom: 16px;
  max-width: 320px;
}

.primary-upload-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #1890ff;
  color: #fff;
  border: none;
  border-radius: 10px;
  padding: 8px 18px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(24, 144, 255, 0.3);
}

.kb-files-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.kb-file-card {
  background: #fff;
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}

:global([data-theme="dark"]) .kb-file-card {
  background: #1f2937;
}

.kb-file-card:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.file-card-top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.file-ext-badge {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  flex-shrink: 0;
}

.ext-txt { background: #52c41a; }
.ext-word { background: #1890ff; }
.ext-pdf { background: #ff4d4f; }
.ext-data { background: #722ed1; }
.ext-default { background: #fa8c16; }

.file-main-info {
  flex: 1;
  min-width: 0;
}

.file-name-row {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #262626);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 2px;
}

.file-meta-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #8c8c8c;
}

.meta-dot { opacity: 0.5; }

.ai-learned-badge {
  background: rgba(82, 196, 26, 0.1);
  color: #52c41a;
  border: 1px solid rgba(82, 196, 26, 0.3);
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 12px;
  flex-shrink: 0;
}

.file-snippet-box {
  font-size: 12px;
  color: #666;
  background: rgba(0, 0, 0, 0.02);
  padding: 6px 10px;
  border-radius: 6px;
  line-height: 1.4;
  border-left: 3px solid #1890ff;
}

:global([data-theme="dark"]) .file-snippet-box {
  background: rgba(255, 255, 255, 0.04);
  color: #aaa;
}

.file-card-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  justify-content: flex-end;
}

.card-action-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 12px;
  border-radius: 6px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  background: transparent;
  font-size: 12px;
  color: #666;
  cursor: pointer;
}

:global([data-theme="dark"]) .card-action-btn {
  border-color: rgba(255, 255, 255, 0.15);
  color: #aaa;
}

.card-action-btn.primary {
  background: rgba(24, 144, 255, 0.08);
  border-color: rgba(24, 144, 255, 0.3);
  color: #1890ff;
}

.card-action-btn.danger {
  color: #ff4d4f;
  border-color: rgba(255, 77, 79, 0.2);
}

/* 阅读弹窗 */
.kb-content-modal {
  position: fixed;
  inset: 0;
  z-index: 1000000;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.reading-card {
  width: 100%;
  max-width: 680px;
  max-height: 85vh;
  background: #fff;
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
}

:global([data-theme="dark"]) .reading-card {
  background: #1f2937;
}

.reading-header {
  padding: 16px 20px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

:global([data-theme="dark"]) .reading-header {
  border-bottom-color: rgba(255, 255, 255, 0.08);
}

.reading-title-box h3 {
  margin: 0 0 2px 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #262626);
}

.reading-title-box p {
  margin: 0;
  font-size: 11px;
  color: #8c8c8c;
}

.reading-close-btn {
  background: transparent;
  border: none;
  font-size: 18px;
  color: #8c8c8c;
  cursor: pointer;
  padding: 4px 8px;
}

.reading-body {
  padding: 16px 20px;
  overflow-y: auto;
  flex: 1;
}

.reading-ai-tip {
  background: #f6ffed;
  border: 1px solid #b7eb8f;
  color: #52c41a;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 12px;
  margin-bottom: 12px;
}

.reading-text {
  white-space: pre-wrap;
  word-break: break-all;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-primary, #262626);
  background: #f9f9f9;
  padding: 14px;
  border-radius: 8px;
  border: 1px solid rgba(0, 0, 0, 0.05);
  margin: 0;
}

:global([data-theme="dark"]) .reading-text {
  background: #111827;
  border-color: rgba(255, 255, 255, 0.05);
}

.reading-footer {
  padding: 12px 20px;
  border-top: 1px solid rgba(0, 0, 0, 0.08);
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

:global([data-theme="dark"]) .reading-footer {
  border-top-color: rgba(255, 255, 255, 0.08);
}

.reading-footer .copy-btn {
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid rgba(0, 0, 0, 0.15);
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  color: var(--text-primary, #262626);
}

.reading-footer .confirm-btn {
  padding: 6px 16px;
  border-radius: 6px;
  background: #1890ff;
  color: #fff;
  border: none;
  cursor: pointer;
  font-size: 13px;
}

.spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(24, 144, 255, 0.2);
  border-top-color: #1890ff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  display: inline-block;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
