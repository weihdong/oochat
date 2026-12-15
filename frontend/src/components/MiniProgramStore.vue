<template>
  <div class="tg-profile-container miniprogram-store-container"
       :style="[{ transform: isMobile ? swipeTransform : 'none', transition: isMobile ? swipeTransition : 'none' }]"
       @touchstart="onSwipeStart" @touchmove="onSwipeMove" @touchend="onSwipeEnd">
    
    <div class="store-header" style="justify-content: center;">
      <button
        ref="storeTitlePillRef"
        type="button"
        class="store-title-glass-pill lg-glass"
        @touchstart.stop
        @touchmove.stop
        @touchend.stop
        @contextmenu.prevent
      >
        <span>小程序</span>
      </button>
    </div>

    <!-- 屏幕正中心统一样式转圈 Loading -->
    <div v-if="loading && apps.length === 0" class="unified-center-loading">
      <div class="unified-spinner"></div>
      <span class="unified-loading-text">载入小程序中...</span>
    </div>

    <!-- 列表区 -->
    <div class="store-body">
      
      <div v-if="apps.length === 0 && !loading" class="empty-state">
        暂无已上架小程序，长按 oo 飞船球即可上架一个吧！
      </div>
      
      <div v-else class="store-content-area">
        <!-- 领奖台区域 (前三名) -->
        <div class="podium-section" v-if="topThree.length > 0">
          <div class="podium-title-bar">
            <span class="podium-title">🏆 热门小程序风云榜</span>
            <span class="podium-sub">热度实时排行</span>
          </div>

          <div class="podium-stage">
            <!-- 第二名 (居左) -->
            <div class="podium-col rank-2" v-if="topThree[1]" @click="openApp(topThree[1])">
              <div class="medal-badge silver">🥈 2</div>
              <div class="podium-avatar-box silver-border">
                <div class="podium-icon" :style="{ backgroundImage: topThree[1].icon ? `url(${getFileUrl(topThree[1].icon)})` : 'none', backgroundColor: '#8a9ba8' }">
                  <span v-if="!topThree[1].icon">{{ topThree[1].name?.replace(/^小程序-/, '')?.charAt(0)?.toUpperCase() }}</span>
                </div>
              </div>
              <div class="podium-name" :title="topThree[1].name?.replace(/^小程序-/, '')">{{ topThree[1].name?.replace(/^小程序-/, '') }}</div>
              <div class="podium-hot">🔥 {{ topThree[1].visit_count || 0 }}</div>
              <button class="podium-btn bounce-active" @click.stop="openApp(topThree[1])">打开</button>
              <div class="podium-step step-2">
                <span class="step-num">2</span>
              </div>
            </div>

            <!-- 第一名 (居中，最顶上最高阶梯) -->
            <div class="podium-col rank-1" v-if="topThree[0]" @click="openApp(topThree[0])">
              <div class="crown-icon">👑</div>
              <div class="medal-badge gold">🥇 1</div>
              <div class="podium-avatar-box gold-border">
                <div class="podium-icon" :style="{ backgroundImage: topThree[0].icon ? `url(${getFileUrl(topThree[0].icon)})` : 'none', backgroundColor: '#ff9800' }">
                  <span v-if="!topThree[0].icon">{{ topThree[0].name?.replace(/^小程序-/, '')?.charAt(0)?.toUpperCase() }}</span>
                </div>
              </div>
              <div class="podium-name" :title="topThree[0].name?.replace(/^小程序-/, '')">{{ topThree[0].name?.replace(/^小程序-/, '') }}</div>
              <div class="podium-hot">🔥 {{ topThree[0].visit_count || 0 }}</div>
              <button class="podium-btn gold-btn bounce-active" @click.stop="openApp(topThree[0])">打开</button>
              <div class="podium-step step-1">
                <span class="step-num">1</span>
              </div>
            </div>

            <!-- 第三名 (居右) -->
            <div class="podium-col rank-3" v-if="topThree[2]" @click="openApp(topThree[2])">
              <div class="medal-badge bronze">🥉 3</div>
              <div class="podium-avatar-box bronze-border">
                <div class="podium-icon" :style="{ backgroundImage: topThree[2].icon ? `url(${getFileUrl(topThree[2].icon)})` : 'none', backgroundColor: '#b87333' }">
                  <span v-if="!topThree[2].icon">{{ topThree[2].name?.replace(/^小程序-/, '')?.charAt(0)?.toUpperCase() }}</span>
                </div>
              </div>
              <div class="podium-name" :title="topThree[2].name?.replace(/^小程序-/, '')">{{ topThree[2].name?.replace(/^小程序-/, '') }}</div>
              <div class="podium-hot">🔥 {{ topThree[2].visit_count || 0 }}</div>
              <button class="podium-btn bounce-active" @click.stop="openApp(topThree[2])">打开</button>
              <div class="podium-step step-3">
                <span class="step-num">3</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 更多列表 (从第4名开始) -->
        <div class="other-apps-section" v-if="otherApps.length > 0">
          <div class="section-divider-title">更多小程序</div>
          <div class="app-list">
            <div class="app-item" v-for="(app, index) in otherApps" :key="app.username">
              <div class="app-rank">{{ index + 4 }}</div>
              <div class="app-icon" :style="{ backgroundImage: app.icon ? `url(${getFileUrl(app.icon)})` : 'none', backgroundColor: '#1890ff' }">
                 <span v-if="!app.icon">{{ app.name?.replace(/^小程序-/, '')?.charAt(0)?.toUpperCase() }}</span>
              </div>
              <div class="app-details">
                <div class="app-name">{{ app.name?.replace(/^小程序-/, '') || app.name }}</div>
                <div class="app-desc">{{ app.desc || '这是一个轻量级小程序。' }}</div>
                <div class="app-stats">
                  <span>🔥 热度 {{ app.visit_count || 0 }}</span>
                </div>
              </div>
              <div class="app-action">
                <button class="open-btn bounce-active" @click="openApp(app)">打开</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 新建/自动上架小程序：统一简约无矩形框二级页面 + 聊天同款右滑返回 -->
    <Transition name="ios-slide-layer">
      <div
        class="oo-subpage-shell store-create-subpage"
        v-if="showCreateModal"
        :style="createSwipe.swipeStyle.value"
        @touchstart="createSwipe.onSwipeStart"
        @touchmove="createSwipe.onSwipeMove"
        @touchend="createSwipe.onSwipeEnd"
      >
        <header class="oo-subpage-header" style="justify-content: center;">
          <NativeGlassButton size="md" label="新建小程序" />
        </header>

        <div class="oo-subpage-scroll">
          <div class="oo-subpage-container store-create-container">
            <section class="oo-subpage-section store-icon-section">
              <label class="store-icon-picker bounce-active" :style="newApp.icon ? { backgroundImage: `url(${getFileUrl(newApp.icon)})` } : {}">
                <span v-if="!newApp.icon">+</span>
                <input type="file" accept="image/*" style="display:none;" @change="uploadIcon" />
              </label>
              <span class="store-icon-tip">点击上传应用图标（可选）</span>
            </section>

            <section class="oo-subpage-section store-form-section">
              <div class="store-field">
                <label class="oo-subpage-section-label">名称（必填）</label>
                <input v-model="newApp.name" placeholder="请输入小程序名称" maxlength="15" class="store-line-input" />
              </div>
              <div class="store-field">
                <label class="oo-subpage-section-label">网址（必填）</label>
                <input v-model="newApp.url" placeholder="如 https://m.baidu.com" class="store-line-input" />
              </div>
              <div class="store-field">
                <label class="oo-subpage-section-label">简介</label>
                <textarea v-model="newApp.desc" rows="3" placeholder="一句话介绍您的小程序" maxlength="40" class="store-line-textarea"></textarea>
              </div>
            </section>
          </div>
        </div>

        <footer class="oo-subpage-footer">
          <div class="oo-subpage-footer-inner">
            <NativeGlassButton size="lg" label="取消" @click="showCreateModal = false" />
            <NativeSweepActionButton
              label="自动上架"
              pending-label="正在上架..."
              done-label="已上架"
              button-class="min-w-[136px]"
              :action="createAppAsync"
              @done="finishCreateApp"
            />
          </div>
        </footer>
      </div>
    </Transition>

    <!-- 简易 Toast -->
    <div class="toast-message" v-if="toastMsg">{{ toastMsg }}</div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { registerBackHandler, unregisterBackHandler, updateScreenContext, screenContextState } from '../utils/screenContext';
import NativeGlassButton from './NativeGlassButton.vue';
import NativeSweepActionButton from './NativeSweepActionButton.vue';
import { useSwipeBack } from '../composables/useSwipeBack';
import { useLiquidPullButton } from '../composables/useLiquidPullButton';

const props = defineProps({
  socket: Object,
  currentUser: String,
  isMobile: Boolean
});

const emit = defineEmits(['close', 'open-chat']);

const apps = ref([]);
const loading = ref(true);
const showCreateModal = ref(false);
const createSwipe = useSwipeBack(() => { showCreateModal.value = false; });
const storeTitlePillRef = ref(null);
useLiquidPullButton(storeTitlePillRef);
const newApp = ref({ name: '', url: '', desc: '', icon: '' });
const toastMsg = ref('');

const topThree = computed(() => apps.value.slice(0, 3));
const otherApps = computed(() => apps.value.slice(3));

// 手势滑动手势
const swipeTransform = ref(''); const swipeTransition = ref('');
let swipeStartX = 0; let swipeStartY = 0; let isSwiping = false; let swipeDirection = null;

const showToast = (msg) => {
  toastMsg.value = msg;
  setTimeout(() => { toastMsg.value = ''; }, 2000);
};

const getFileUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `http://${window.location.hostname}:3000${url}`;
};

const loadApps = (showSpinner = true) => {
  if (showSpinner && apps.value.length === 0) {
    loading.value = true;
  }
  props.socket.emit('get_mini_programs', (res) => {
    loading.value = false;
    if (res && res.success) {
      apps.value = res.data;
      try {
        localStorage.setItem('miniprograms_cache', JSON.stringify(res.data));
      } catch(e) {}
    } else if (apps.value.length === 0) {
      showToast('获取小程序列表失败');
    }
  });
};

const handleShipCreateMiniProgram = () => {
  showCreateModal.value = true;
};

onMounted(() => {
  updateScreenContext({
    page: 'miniprogram_store',
    pageTitle: '热门小程序风云榜',
    summary: '正在浏览热门小程序风云榜，可长按 oo 飞船新增小程序'
  });
  window.addEventListener('oo-ship-create-miniprogram', handleShipCreateMiniProgram);

  // 1. 本地缓存秒开呈现
  try {
    const cached = localStorage.getItem('miniprograms_cache');
    if (cached) {
      const list = JSON.parse(cached);
      if (Array.isArray(list) && list.length > 0) {
        apps.value = list;
        loading.value = false;
      }
    }
  } catch(e) {}

  // 2. 静默增量拉取最新上架列表
  loadApps(apps.value.length === 0);
  
  // 监听别的小程序上架成功广播以自动更新列表
  props.socket.on('miniprogram_list_updated', () => {
    loadApps(false);
  });

  // 接入全局返回球栈：点击返回球立刻退出小程序风云榜
  registerBackHandler('mini_program_store', () => {
    if (showCreateModal.value) {
      showCreateModal.value = false;
      return;
    }
    emit('close');
  });
});

onUnmounted(() => {
  window.removeEventListener('oo-ship-create-miniprogram', handleShipCreateMiniProgram);
  unregisterBackHandler('mini_program_store');
  if (screenContextState.page === 'miniprogram_store') {
    updateScreenContext({
      page: 'chat',
      pageTitle: '微信聊天列表',
      summary: ''
    });
  }
});

const openApp = (app) => {
  props.socket.emit('record_app_visit', app.username);
  // 交由 Chat.vue 统一记录动作历史快照并切换到小程序视图，避免过早 emit('close') 覆盖返回栈与上下文
  emit('open-chat', { id: app.username, name: app.name, isGroup: false, fromStore: true });
};

const uploadIcon = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  showToast('图标上传中...');
  const reader = new FileReader();
  reader.onload = async (event) => {
    const fileId = 'icon_' + Date.now();
    const buffer = event.target.result;
    props.socket.emit('upload_chunk', { fileId, chunkIndex: 0, chunkData: buffer }, () => {
      props.socket.emit('upload_merge', { fileId, fileName: file.name }, (res) => {
        if (res.success) {
          newApp.value.icon = res.url;
          showToast('图标上传成功');
        } else {
          showToast('图标上传失败');
        }
      });
    });
  };
  reader.readAsArrayBuffer(file);
};

const createAppAsync = () => new Promise((resolve) => {
  if (!newApp.value.name || !newApp.value.url) {
    showToast('必须填写名称和网址');
    resolve(false);
    return;
  }
  props.socket.emit('create_mini_program', newApp.value, (res) => {
    if (res && res.success) {
      showToast('小程序自动上架成功');
      newApp.value = { name: '', url: '', desc: '', icon: '' };
      loadApps(false);
      resolve(true);
    } else {
      showToast(res?.error || '上架失败');
      resolve(false);
    }
  });
});

const finishCreateApp = () => {
  showCreateModal.value = false;
};

// 手机端滑动手势
const onSwipeStart = (e) => {
  if (!props.isMobile || showCreateModal.value) return;
  swipeStartX = e.touches[0].clientX;
  swipeStartY = e.touches[0].clientY;
  isSwiping = true;
  swipeDirection = null;
  swipeTransition.value = 'none';
};

const onSwipeMove = (e) => {
  if (!isSwiping) return;
  const dx = e.touches[0].clientX - swipeStartX;
  const dy = e.touches[0].clientY - swipeStartY;
  if (swipeDirection === null) {
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
      swipeDirection = 'vertical';
      isSwiping = false;
      return;
    } else if (Math.abs(dx) > 10) {
      swipeDirection = 'horizontal';
    }
  }
  if (swipeDirection === 'horizontal' && dx > 0) {
    if (e.cancelable) e.preventDefault();
    swipeTransform.value = `translate3d(${dx}px, 0, 0)`;
  }
};

const onSwipeEnd = (e) => {
  if (!isSwiping || swipeDirection !== 'horizontal') return;
  isSwiping = false;
  const dx = e.changedTouches[0].clientX - swipeStartX;
  if (dx > window.innerWidth * 0.15) {
    triggerBack();
  } else {
    swipeTransition.value = 'transform 0.2s cubic-bezier(0.25, 1, 0.5, 1)';
    void document.body.offsetHeight;
    swipeTransform.value = 'translate3d(0,0,0)';
  }
};

const triggerBack = () => {
  if (props.isMobile) {
    swipeTransition.value = 'transform 0.35s cubic-bezier(0.25, 1, 0.5, 1)';
    swipeTransform.value = 'translate3d(100vw, 0, 0)';
    setTimeout(() => {
      emit('close');
      setTimeout(() => { swipeTransform.value = ''; }, 50);
    }, 350);
  } else {
    emit('close');
  }
};
</script>

<style scoped>
*, *::before, *::after { box-sizing: border-box !important; -webkit-tap-highlight-color: transparent; }

.miniprogram-store-container {
  position: absolute;
  inset: 0;
  z-index: 50;
  height: 100%;
  width: 100%;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
  overflow-y: hidden;
  background-color: var(--app-bg, #f5f5f5);
  color: var(--text-primary, #333);
}

@media (min-width: 769px) {
  .miniprogram-store-container {
    position: absolute !important;
    top: 8px !important;
    bottom: 8px !important;
    right: 8px !important;
    left: calc(var(--sidebar-width, 60px) + 8px + 320px + 8px) !important;
    width: auto !important;
    height: auto !important;
    border-radius: 12px !important;
    border: 1px solid rgba(0, 0, 0, 0.07) !important;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04) !important;
    overflow: hidden !important;
    background-color: #f2f3f6 !important;
  }
  :global([data-theme="dark"]) .miniprogram-store-container {
    background-color: #18181a !important;
    border: 1px solid rgba(255, 255, 255, 0.06) !important;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25) !important;
  }
}

.store-header {
  position: absolute;
  top: calc(env(safe-area-inset-top, 20px) + 12px);
  left: 15px;
  right: 15px;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  pointer-events: none;
}

.store-title-glass-pill {
  position: relative;
  height: 40px;
  padding: 0 20px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  pointer-events: auto;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  touch-action: none;
  outline: none;
  color: var(--text-primary, #1f2937);
  will-change: translate, scale;
}

:global([data-theme="dark"]) .store-title-glass-pill {
  color: #f3f4f6;
}

.header-left-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.glass-element {
  pointer-events: auto;
}

.bounce-active {
  transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.3s;
  cursor: pointer;
}

.bounce-active:active {
  transform: scale(1.15) !important;
  background: rgba(var(--theme-rgb, 255, 255, 255), 0.8) !important;
}

.store-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  padding-top: 80px;
  padding-bottom: env(safe-area-inset-bottom, 20px);
}

.app-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.app-item {
  display: flex;
  align-items: center;
  padding: 12px;
  background: rgba(255, 255, 255, 0.65);
  border: 1px solid rgba(0, 0, 0, 0.03);
  border-radius: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.02);
  backdrop-filter: blur(5px);
}

:global([data-theme="dark"]) .app-item {
  background: rgba(30, 30, 30, 0.65);
  border-color: rgba(255, 255, 255, 0.03);
}

.app-rank {
  font-size: 16px;
  font-weight: 700;
  color: #999;
  width: 24px;
  text-align: center;
  margin-right: 8px;
}

.app-icon {
  width: 54px;
  height: 54px;
  border-radius: 12px;
  background-size: cover;
  background-position: center;
  background-color: #1890ff;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: bold;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.1);
  flex-shrink: 0;
}

.app-details {
  flex: 1;
  margin-left: 14px;
  min-width: 0;
}

.app-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #333);
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.app-desc {
  font-size: 12px;
  color: #666;
  margin-bottom: 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.app-stats {
  display: flex;
  align-items: center;
  font-size: 10px;
  color: #999;
}

.app-stats .dot {
  margin: 0 4px;
}

.app-action {
  margin-left: 10px;
}

.open-btn {
  background: rgba(0, 122, 255, 0.08);
  color: #007aff;
  border: none;
  padding: 6px 16px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: bold;
  cursor: pointer;
  transition: background-color 0.2s, transform 0.1s;
}

.open-btn:active {
  background: rgba(0, 122, 255, 0.15);
  transform: scale(0.95);
}

/* 领奖台区域样式 */
.podium-section {
  background: rgba(255, 255, 255, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 24px;
  padding: 16px 12px 0 12px;
  margin-bottom: 24px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.05);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

:global([data-theme="dark"]) .podium-section {
  background: rgba(30, 30, 35, 0.6);
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
}

.podium-title-bar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 6px 12px 6px;
}

.podium-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary, #222);
}

.podium-sub {
  font-size: 11px;
  color: #999;
}

.podium-stage {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 10px;
  padding-top: 24px;
}

.podium-col {
  flex: 1;
  max-width: 120px;
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  cursor: pointer;
  transition: transform 0.25s ease;
}

.podium-col:hover {
  transform: translateY(-4px);
}

.crown-icon {
  font-size: 24px;
  margin-bottom: -6px;
  animation: crown-float 2s ease-in-out infinite alternate;
  filter: drop-shadow(0 2px 6px rgba(255, 215, 0, 0.6));
}

@keyframes crown-float {
  0% { transform: translateY(0) scale(1); }
  100% { transform: translateY(-4px) scale(1.08); }
}

.medal-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 12px;
  margin-bottom: 6px;
  box-shadow: 0 2px 6px rgba(0,0,0,0.1);
}

.medal-badge.gold {
  background: linear-gradient(135deg, #FFE066, #FF9800);
  color: #5c3b00;
}

.medal-badge.silver {
  background: linear-gradient(135deg, #F0F2F5, #B0BEC5);
  color: #263238;
}

.medal-badge.bronze {
  background: linear-gradient(135deg, #FFE0B2, #D87D4A);
  color: #4e2600;
}

.podium-avatar-box {
  width: 58px;
  height: 58px;
  border-radius: 16px;
  padding: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 6px;
  transition: transform 0.3s;
}

.rank-1 .podium-avatar-box {
  width: 66px;
  height: 66px;
  border-radius: 18px;
}

.gold-border {
  background: linear-gradient(135deg, #FFD700, #FF8C00);
  box-shadow: 0 4px 14px rgba(255, 140, 0, 0.4);
}

.silver-border {
  background: linear-gradient(135deg, #E0E0E0, #90A4AE);
  box-shadow: 0 4px 12px rgba(144, 164, 174, 0.35);
}

.bronze-border {
  background: linear-gradient(135deg, #F4A261, #C86D3C);
  box-shadow: 0 4px 12px rgba(200, 109, 60, 0.35);
}

.podium-icon {
  width: 100%;
  height: 100%;
  border-radius: 14px;
  background-size: cover;
  background-position: center;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: bold;
  color: #fff;
}

.podium-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #333);
  text-align: center;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 2px;
}

.rank-1 .podium-name {
  font-size: 14px;
  font-weight: 700;
}

.podium-hot {
  font-size: 11px;
  color: #ff5722;
  font-weight: 600;
  margin-bottom: 6px;
}

.podium-btn {
  border: none;
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
  font-size: 11px;
  font-weight: bold;
  padding: 4px 12px;
  border-radius: 12px;
  cursor: pointer;
  margin-bottom: 8px;
  transition: background 0.2s, transform 0.1s;
}

.gold-btn {
  background: linear-gradient(135deg, #ff9800, #f57c00);
  color: #fff;
  box-shadow: 0 2px 8px rgba(245, 124, 0, 0.35);
}

/* 阶梯立体柱体 */
.podium-step {
  width: 100%;
  border-top-left-radius: 12px;
  border-top-right-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

.podium-step::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: rgba(255, 255, 255, 0.7);
}

.step-1 {
  height: 96px;
  background: linear-gradient(180deg, rgba(255, 193, 7, 0.35) 0%, rgba(255, 152, 0, 0.5) 100%);
  border: 1px solid rgba(255, 193, 7, 0.5);
  border-bottom: none;
}

.step-2 {
  height: 72px;
  background: linear-gradient(180deg, rgba(176, 190, 197, 0.35) 0%, rgba(144, 164, 174, 0.45) 100%);
  border: 1px solid rgba(176, 190, 197, 0.5);
  border-bottom: none;
}

.step-3 {
  height: 52px;
  background: linear-gradient(180deg, rgba(216, 125, 74, 0.3) 0%, rgba(184, 115, 51, 0.45) 100%);
  border: 1px solid rgba(216, 125, 74, 0.4);
  border-bottom: none;
}

.step-num {
  font-size: 28px;
  font-weight: 900;
  font-style: italic;
  opacity: 0.55;
  color: var(--text-primary, #333);
}

.rank-1 .step-num {
  font-size: 34px;
  opacity: 0.75;
  color: #d97706;
}

.section-divider-title {
  font-size: 13px;
  font-weight: 600;
  color: #888;
  margin: 16px 0 12px 4px;
}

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

.unified-loading-text {
  font-size: 13px;
  color: #888;
  font-weight: 500;
  letter-spacing: 0.3px;
}

:global([data-theme="dark"]) .unified-spinner {
  border-color: rgba(255, 255, 255, 0.12);
  border-top-color: #07c160;
}

@keyframes unifiedSpin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 50px 20px;
  color: #888;
  font-size: 14px;
  text-align: center;
}

/* 弹窗设计 */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(4px);
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.modal-content {
  width: 100%;
  max-width: 360px;
  background: var(--app-bg, #fff);
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.25);
  border: 1px solid rgba(255,255,255,0.1);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.modal-header h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
}

.close-btn {
  font-size: 18px;
  cursor: pointer;
  color: #999;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: #666;
  margin-bottom: 6px;
}

.form-group input {
  width: 100%;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(0, 0, 0, 0.02);
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 14px;
  color: var(--text-primary);
  outline: none;
}

:global([data-theme="dark"]) .form-group input {
  border-color: rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.02);
}

.icon-upload-wrapper {
  display: flex;
  align-items: center;
  gap: 16px;
}

.preview-icon {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  background-color: #e0e0e0;
  background-size: cover;
  background-position: center;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #666;
}

.upload-btn {
  background: #f0f0f0;
  color: #333;
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 12px;
  cursor: pointer;
  font-weight: bold;
}

:global([data-theme="dark"]) .upload-btn {
  background: #333;
  color: #eee;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
}

.modal-actions button {
  border: none;
  padding: 10px 20px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: bold;
  cursor: pointer;
}

.cancel-btn {
  background: #eee;
  color: #333;
}

:global([data-theme="dark"]) .cancel-btn {
  background: #222;
  color: #ccc;
}

.theme-btn {
  background: #07c160;
  color: white;
}

.store-create-subpage {
  z-index: 2600;
}
.store-create-container {
  max-width: 560px;
}
.store-icon-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 8px;
}
.store-icon-picker {
  width: 78px;
  height: 78px;
  border-radius: 22px;
  background-color: rgba(15, 23, 42, 0.06);
  background-size: cover;
  background-position: center;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  font-weight: 500;
  color: var(--text-secondary, #6b7280);
  cursor: pointer;
}
:global([data-theme="dark"]) .store-icon-picker {
  background-color: rgba(255, 255, 255, 0.08);
  color: #d1d5db;
}
.store-icon-tip {
  margin-top: 10px;
  font-size: 12px;
  color: var(--text-secondary, #8e8e93);
}
.store-form-section {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.store-field {
  display: flex;
  flex-direction: column;
}
.store-line-input,
.store-line-textarea {
  width: 100%;
  border: none;
  border-bottom: 1px solid rgba(15, 23, 42, 0.1);
  background: transparent;
  padding: 10px 2px;
  font-size: 15px;
  color: var(--text-primary, #111827);
  outline: none;
  resize: none;
  transition: border-color 0.2s ease;
}
.store-line-input:focus,
.store-line-textarea:focus {
  border-bottom-color: var(--theme-color, #1d8cf8);
}
:global([data-theme="dark"]) .store-line-input,
:global([data-theme="dark"]) .store-line-textarea {
  border-bottom-color: rgba(255, 255, 255, 0.14);
  color: #f9fafb;
}

.toast-message {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(0,0,0,0.8);
  padding: 10px 20px;
  border-radius: 8px;
  z-index: 9999;
  font-size: 14px;
  color: white;
}
</style>
