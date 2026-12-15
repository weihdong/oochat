<template>
  <div class="super-emoji-panel glass-panel" @click.stop @touchstart.stop>
    <!-- 顶部极速搜索条 + 发送模式切换 -->
    <div class="ep-topbar">
      <div class="ep-search-box">
        <svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2.2" fill="none">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input
          v-model.trim="searchQuery"
          type="text"
          placeholder="搜索表情包：早安、摸鱼、尊嘟假嘟、猫猫、抱抱..."
          class="ep-search-input"
        />
        <button v-if="searchQuery" type="button" class="ep-clear-btn" @click="searchQuery = ''">✕</button>
      </div>

      <button
        v-if="activeTab === 'emoji' || searchQuery"
        type="button"
        class="ep-mode-pill"
        :class="{ 'is-instant': instantBigEmoji }"
        @click="instantBigEmoji = !instantBigEmoji"
        :title="instantBigEmoji ? '当前点击 Emoji 直接发大表情' : '当前点击 Emoji 插入输入框'"
      >
        {{ instantBigEmoji ? '⚡ 直发大表情' : '✏️ 插入输入' }}
      </button>

      <button type="button" class="ep-close-btn" @click="$emit('close')" title="收起表情面板">
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.3" fill="none" stroke-linecap="round">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </button>
    </div>

    <!-- 主内容滚动区 -->
    <div class="ep-body" ref="bodyRef">
      <!-- A. 搜索即时联想结果 -->
      <template v-if="searchQuery">
        <div v-if="searchResults.stickers.length === 0 && searchResults.emojis.length === 0" class="ep-empty">
          <div class="ep-empty-icon">🔍</div>
          <div>没有找到“{{ searchQuery }}”，换个情绪词试试（如 开心 / 贴贴 / 摸鱼）</div>
        </div>
        <template v-else>
          <div v-if="searchResults.stickers.length > 0" class="ep-section">
            <div class="ep-sec-title">精选动态贴纸（点击即发）</div>
            <div class="ep-sticker-grid">
              <div
                v-for="item in searchResults.stickers"
                :key="item.id"
                class="ep-sticker-cell"
                @click="onStickerCellClick(item)"
                @touchstart="onStickerPressStart(item)"
                @touchmove="onStickerPressCancel"
                @touchend="onStickerPressEnd"
                @touchcancel="onStickerPressCancel"
                @mousedown="onStickerPressStart(item)"
                @mouseup="onStickerPressEnd"
                @mouseleave="onStickerPressCancel"
                @contextmenu.prevent="collectBuiltinSticker(item)"
                title="点击发送 · 长按收藏"
              >
                <img :src="item.url" :alt="item.label" class="ep-sticker-img" loading="lazy" />
                <span class="ep-sticker-label">{{ item.label }}</span>
              </div>
            </div>
          </div>
          <div v-if="searchResults.emojis.length > 0" class="ep-section">
            <div class="ep-sec-title">匹配 Emoji（{{ instantBigEmoji ? '点击直发大表情' : '点击插入文字' }}）</div>
            <div class="ep-emoji-grid">
              <button
                v-for="em in searchResults.emojis"
                :key="em.e"
                type="button"
                class="ep-emoji-cell"
                @click="handleEmojiClick(em.e)"
              >
                {{ em.e }}
              </button>
            </div>
          </div>
        </template>
      </template>

      <!-- B. 最近使用 & 我的自定义收藏 -->
      <template v-else-if="activeTab === 'recent'">
        <div class="ep-section">
          <div class="ep-sec-header">
            <span class="ep-sec-title">我的自定义收藏（{{ customStickers.length }}）</span>
            <button type="button" class="ep-upload-btn" :disabled="uploadingCustom" @click="customFileInput?.click()">
              {{ uploadingCustom ? '上传中...' : '+ 上传表情包' }}
            </button>
            <input ref="customFileInput" type="file" accept="image/*" multiple style="display:none" @change="handleCustomUpload" />
          </div>
          <div class="ep-sticker-grid">
            <div class="ep-sticker-cell ep-add-card" @click="customFileInput?.click()">
              <div class="ep-add-plus">+</div>
              <span class="ep-sticker-label">添加表情</span>
            </div>
            <div
              v-for="cs in customStickers"
              :key="cs.id"
              class="ep-sticker-cell is-custom"
              @click="emitSendCustom(cs)"
            >
              <img :src="cs.kind === 'svg' ? (STICKER_MAP[cs.stickerId]?.url || cs.url) : resolveMediaUrl(cs.url)" :alt="cs.label" class="ep-sticker-img" :class="{ 'is-custom-img': cs.kind !== 'svg' }" loading="lazy" />
              <button type="button" class="ep-del-badge" @click.stop="deleteCustom(cs.id)" title="移除">✕</button>
            </div>
          </div>
        </div>

        <div class="ep-section" v-if="recentResolved.length > 0">
          <div class="ep-sec-title">最近常用（点击即发）</div>
          <div class="ep-sticker-grid">
            <div
              v-for="(item, idx) in recentResolved"
              :key="'rec_' + idx"
              class="ep-sticker-cell"
              @click="handleRecentClick(item)"
            >
              <span v-if="item.kind === 'emoji'" class="ep-recent-big-emoji">{{ item.emoji }}</span>
              <img v-else :src="item.kind === 'custom' ? resolveMediaUrl(item.url) : item.url" :alt="item.label" class="ep-sticker-img" loading="lazy" />
              <span class="ep-sticker-label">{{ item.label || item.emoji }}</span>
            </div>
          </div>
        </div>

        <div class="ep-section">
          <div class="ep-sec-title">全站人气推荐</div>
          <div class="ep-sticker-grid">
            <div
              v-for="item in hotRecommendedStickers"
              :key="'hot_' + item.id"
              class="ep-sticker-cell"
              @click="onStickerCellClick(item)"
              @touchstart="onStickerPressStart(item)"
              @touchmove="onStickerPressCancel"
              @touchend="onStickerPressEnd"
              @touchcancel="onStickerPressCancel"
              @mousedown="onStickerPressStart(item)"
              @mouseup="onStickerPressEnd"
              @mouseleave="onStickerPressCancel"
              @contextmenu.prevent="collectBuiltinSticker(item)"
              title="点击发送 · 长按收藏"
            >
              <img :src="item.url" :alt="item.label" class="ep-sticker-img" loading="lazy" />
              <span class="ep-sticker-label">{{ item.label }}</span>
            </div>
          </div>
        </div>
      </template>

      <!-- C. 原创主题动态贴纸套系（直接展示高密度贴纸网格，无顶部矩形横幅） -->
      <template v-else-if="activePack">
        <div class="ep-sticker-grid">
          <div
            v-for="item in activePack.items"
            :key="item.id"
            class="ep-sticker-cell"
            @click="onStickerCellClick(item)"
            @touchstart="onStickerPressStart(item)"
            @touchmove="onStickerPressCancel"
            @touchend="onStickerPressEnd"
            @touchcancel="onStickerPressCancel"
            @mousedown="onStickerPressStart(item)"
            @mouseup="onStickerPressEnd"
            @mouseleave="onStickerPressCancel"
            @contextmenu.prevent="collectBuiltinSticker(item)"
            title="点击发送 · 长按收藏"
          >
            <img :src="item.url" :alt="item.label" class="ep-sticker-img" loading="lazy" />
            <span class="ep-sticker-label">{{ item.label }}</span>
          </div>
        </div>
      </template>

      <!-- D. 全量高清 Emoji 宝库 -->
      <template v-else-if="activeTab === 'emoji'">
        <div class="ep-subtabs">
          <button
            v-for="grp in EMOJI_GROUPS"
            :key="grp.id"
            type="button"
            class="ep-subtab-chip"
            :class="{ active: activeEmojiGroup === grp.id }"
            @click="activeEmojiGroup = grp.id"
          >
            {{ grp.name }}
          </button>
        </div>
        <div class="ep-emoji-grid">
          <button
            v-for="em in currentEmojiItems"
            :key="em.e"
            type="button"
            class="ep-emoji-cell"
            @click="handleEmojiClick(em.e)"
          >
            {{ em.e }}
          </button>
        </div>
      </template>

      <!-- E. 颜文字艺术馆 -->
      <template v-else-if="activeTab === 'kaomoji'">
        <div v-for="grp in KAOMOJI_GROUPS" :key="grp.name" class="ep-section">
          <div class="ep-sec-title">{{ grp.name }}</div>
          <div class="ep-kaomoji-grid">
            <button
              v-for="km in grp.items"
              :key="km"
              type="button"
              class="ep-kaomoji-chip"
              @click="$emit('insert-text', km)"
            >
              {{ km }}
            </button>
          </div>
        </div>
      </template>
    </div>

    <!-- 底部极简分类 Dock 导航栏 -->
    <div class="ep-dock">
      <button
        v-for="tab in dockTabs"
        :key="tab.id"
        type="button"
        class="ep-dock-btn"
        :class="{ active: !searchQuery && activeTab === tab.id }"
        @click="selectTab(tab.id)"
      >
        <span class="ep-dock-icon">{{ tab.icon }}</span>
        <span class="ep-dock-label">{{ tab.label }}</span>
      </button>
    </div>
    <!-- 表情包选图预览与原地 8 向自由裁剪弹窗 -->
    <ImageCropperModal
      :visible="stickerCropVisible"
      :files="stickerCropFiles"
      mode="sticker"
      title="预览表情包"
      :allowMultiple="true"
      @confirm-batch="uploadCroppedStickerBatch"
      @cancel="cancelStickerCrop"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import {
  STICKER_PACKS,
  ALL_STICKERS,
  STICKER_MAP,
  EMOJI_GROUPS,
  ALL_EMOJIS_FLAT,
  KAOMOJI_GROUPS,
  DEFAULT_QUICK_ITEMS,
  loadCustomStickers,
  saveCustomSticker,
  removeCustomSticker,
  syncCustomStickersFromCloud,
  loadRecentStickers,
  recordRecentSticker
} from '../utils/stickerCatalog';
import { fastUploadFile } from '../utils/fastUpload';
import { resolveMediaUrl } from '../utils/endpoint';
import ImageCropperModal from './ImageCropperModal.vue';

const props = defineProps({
  currentUser: { type: String, default: '' }
});

const emit = defineEmits(['send-sticker', 'insert-text', 'close', 'toast']);

const activeTab = ref('citrus');
const activeEmojiGroup = ref('hot');
const searchQuery = ref('');
const instantBigEmoji = ref(false);
const bodyRef = ref(null);
const customFileInput = ref(null);
const uploadingCustom = ref(false);
const stickerCropVisible = ref(false);
const stickerCropFiles = ref([]);
let stickerLongPressTimer = null;
let stickerLongPressed = false;

const customStickers = ref(loadCustomStickers());
const recentRaw = ref(loadRecentStickers());

const syncLocalStickers = () => {
  customStickers.value = loadCustomStickers();
  recentRaw.value = loadRecentStickers();
};

onMounted(() => {
  window.addEventListener('oochat-stickers-updated', syncLocalStickers);
  syncCustomStickersFromCloud(props.currentUser);
});
onUnmounted(() => {
  window.removeEventListener('oochat-stickers-updated', syncLocalStickers);
});

const dockTabs = [
  { id: 'recent', icon: '⭐', label: '收藏' },
  { id: 'citrus', icon: '🍊', label: '耙耙柑' },
  { id: 'memes', icon: '🔥', label: '热梗' },
  { id: 'animals', icon: '🐱', label: '萌宠' },
  { id: 'love', icon: '💖', label: '心动' },
  { id: 'emoji', icon: '😀', label: 'Emoji' },
  { id: 'kaomoji', icon: '颜', label: '颜文字' }
];

const selectTab = (id) => {
  searchQuery.value = '';
  activeTab.value = id;
  if (bodyRef.value) bodyRef.value.scrollTop = 0;
};

const activePack = computed(() => STICKER_PACKS.find((p) => p.id === activeTab.value) || null);

const currentEmojiItems = computed(() => {
  const grp = EMOJI_GROUPS.find((g) => g.id === activeEmojiGroup.value);
  return grp ? grp.items : EMOJI_GROUPS[0].items;
});

const hotRecommendedStickers = computed(() => {
  return DEFAULT_QUICK_ITEMS
    .map((x) => STICKER_MAP[x.stickerId])
    .filter(Boolean)
    .slice(0, 12);
});

const recentResolved = computed(() => {
  return recentRaw.value
    .map((entry) => {
      if (entry.kind === 'emoji') return entry;
      if (entry.kind === 'custom' && entry.url) return entry;
      if (entry.stickerId && STICKER_MAP[entry.stickerId]) {
        return { ...STICKER_MAP[entry.stickerId], kind: 'svg', stickerId: entry.stickerId };
      }
      return null;
    })
    .filter(Boolean);
});

const searchResults = computed(() => {
  const q = searchQuery.value.toLowerCase();
  if (!q) return { stickers: [], emojis: [] };
  const stickers = ALL_STICKERS.filter((s) =>
    s.label.toLowerCase().includes(q) || (s.keywords && s.keywords.toLowerCase().includes(q)) || s.packName.includes(q)
  ).slice(0, 24);
  const emojis = ALL_EMOJIS_FLAT.filter((em) => em.k.toLowerCase().includes(q) || em.e.includes(q)).slice(0, 40);
  return { stickers, emojis };
});

const emitSendSticker = (item) => {
  recordRecentSticker({ kind: 'svg', stickerId: item.id, label: item.label });
  emit('send-sticker', {
    kind: 'svg',
    stickerId: item.id,
    label: item.label,
    anim: item.anim || 'pop'
  });
};

const emitSendCustom = (cs) => {
  if (cs.kind === 'svg' && cs.stickerId && STICKER_MAP[cs.stickerId]) {
    emitSendSticker(STICKER_MAP[cs.stickerId]);
    return;
  }
  recordRecentSticker({ kind: 'custom', url: cs.url, label: cs.label });
  emit('send-sticker', {
    kind: 'custom',
    url: cs.url,
    label: cs.label || '表情'
  });
};

const handleRecentClick = (item) => {
  if (item.kind === 'emoji') {
    handleEmojiClick(item.emoji);
  } else if (item.kind === 'custom') {
    emitSendCustom(item);
  } else {
    emitSendSticker(item);
  }
};

const handleEmojiClick = (emojiChar) => {
  recordRecentSticker({ kind: 'emoji', emoji: emojiChar, label: emojiChar });
  if (instantBigEmoji.value) {
    emit('send-sticker', { kind: 'big_emoji', emoji: emojiChar, label: emojiChar });
  } else {
    emit('insert-text', emojiChar);
  }
};

const handleCustomUpload = (e) => {
  const files = Array.from(e.target.files || []).filter((f) => f && f.type && f.type.startsWith('image/'));
  e.target.value = '';
  if (!files.length) return;
  stickerCropFiles.value = files;
  stickerCropVisible.value = true;
};

const cancelStickerCrop = () => {
  stickerCropVisible.value = false;
  stickerCropFiles.value = [];
};

const uploadCroppedStickerBatch = async ({ files }) => {
  stickerCropVisible.value = false;
  stickerCropFiles.value = [];
  if (!Array.isArray(files) || !files.length) return;
  uploadingCustom.value = true;
  let successCount = 0;
  try {
    for (const finalFile of files) {
      const res = await fastUploadFile(finalFile, {
        username: props.currentUser || 'Guest',
        target: 'sticker'
      });
      if (res && res.success && res.url) {
        saveCustomSticker(
          { url: res.url, label: finalFile.name.replace(/(_crop)?\.[^.]+$/, '').slice(0, 8) || '收藏表情' },
          props.currentUser
        );
        successCount += 1;
      }
    }
    if (successCount > 0) {
      emit('toast', successCount > 1 ? `已添加 ${successCount} 个表情包 ⭐` : '已添加到我的表情包 ⭐');
    } else {
      emit('toast', '上传表情失败，请重试');
    }
  } catch (err) {
    emit('toast', '上传失败: ' + (err?.message || '网络异常'));
  } finally {
    uploadingCustom.value = false;
  }
};

const collectBuiltinSticker = (item) => {
  if (!item || !item.url) return;
  saveCustomSticker(
    {
      url: item.url,
      stickerId: item.id,
      kind: 'svg',
      label: item.label || '收藏表情'
    },
    props.currentUser
  );
  emit('toast', `已收藏「${item.label || '表情'}」到我的表情包 ⭐`);
};

const onStickerPressStart = (item) => {
  stickerLongPressed = false;
  clearTimeout(stickerLongPressTimer);
  stickerLongPressTimer = setTimeout(() => {
    stickerLongPressed = true;
    collectBuiltinSticker(item);
  }, 480);
};

const onStickerPressCancel = () => {
  clearTimeout(stickerLongPressTimer);
};

const onStickerPressEnd = () => {
  clearTimeout(stickerLongPressTimer);
};

const onStickerCellClick = (item) => {
  if (stickerLongPressed) {
    stickerLongPressed = false;
    return;
  }
  emitSendSticker(item);
};

const deleteCustom = (id) => {
  removeCustomSticker(id, props.currentUser);
  emit('toast', '已移除表情');
};
</script>

<style scoped>
.super-emoji-panel {
  width: 100%;
  height: 332px;
  max-height: 52vh;
  margin-top: 8px;
  border-radius: 22px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(26px) saturate(180%);
  -webkit-backdrop-filter: blur(26px) saturate(180%);
  border: 1.5px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.14);
  animation: epSlideUp 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes epSlideUp {
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

:global([data-theme="dark"]) .super-emoji-panel {
  background: rgba(28, 28, 34, 0.94);
  border-color: rgba(255, 255, 255, 0.12);
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.55);
}

.ep-topbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 8px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
  flex-shrink: 0;
}

:global([data-theme="dark"]) .ep-topbar {
  border-bottom-color: rgba(255, 255, 255, 0.07);
}

.ep-search-box {
  flex: 1;
  min-width: 0;
  height: 34px;
  border-radius: 17px;
  padding: 0 11px;
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(0, 0, 0, 0.05);
  color: var(--text-secondary, #888);
}

:global([data-theme="dark"]) .ep-search-box {
  background: rgba(255, 255, 255, 0.09);
}

.ep-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  color: var(--text-primary, #18181b);
}

:global([data-theme="dark"]) .ep-search-input {
  color: #ffffff;
}

.ep-clear-btn {
  border: none;
  background: rgba(0, 0, 0, 0.12);
  color: #fff;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  font-size: 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ep-mode-pill {
  flex-shrink: 0;
  height: 30px;
  padding: 0 10px;
  border-radius: 15px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(0, 0, 0, 0.04);
  color: var(--text-primary, #333);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.ep-mode-pill.is-instant {
  background: linear-gradient(135deg, #ff8a1c, #ff512f);
  color: #fff;
  border-color: transparent;
}

.ep-close-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: none;
  background: rgba(0, 0, 0, 0.05);
  color: var(--text-secondary, #666);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

:global([data-theme="dark"]) .ep-close-btn {
  background: rgba(255, 255, 255, 0.1);
  color: #d4d4d8;
}

.ep-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px 12px 12px;
  -webkit-overflow-scrolling: touch;
}

.ep-body::-webkit-scrollbar {
  width: 4px;
}
.ep-body::-webkit-scrollbar-thumb {
  background: rgba(128, 128, 128, 0.25);
  border-radius: 4px;
}

.ep-section {
  margin-bottom: 14px;
}

.ep-sec-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.ep-sec-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--text-secondary, #71717a);
  margin-bottom: 8px;
}
.ep-sec-header .ep-sec-title {
  margin-bottom: 0;
}

.ep-upload-btn {
  border: none;
  border-radius: 999px;
  padding: 4px 11px;
  font-size: 11.5px;
  font-weight: 600;
  background: linear-gradient(135deg, #ff8e1a, #f97316);
  color: #fff;
  cursor: pointer;
}

.ep-sticker-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

@media (min-width: 680px) {
  .ep-sticker-grid {
    grid-template-columns: repeat(5, 1fr);
  }
}

.ep-sticker-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 6px 4px;
  border-radius: 14px;
  cursor: pointer;
  background: rgba(0, 0, 0, 0.025);
  transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.18s;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

:global([data-theme="dark"]) .ep-sticker-cell {
  background: rgba(255, 255, 255, 0.05);
}

.ep-sticker-cell:hover {
  transform: translateY(-2px) scale(1.05);
  background: rgba(255, 142, 26, 0.1);
}

.ep-sticker-cell:active {
  transform: scale(0.92);
}

.ep-sticker-img {
  width: 64px;
  height: 64px;
  object-fit: contain;
  display: block;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  pointer-events: none;
}

.ep-sticker-img.is-custom-img {
  border-radius: 10px;
  object-fit: cover;
}

.ep-sticker-label {
  margin-top: 4px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--text-secondary, #666);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.ep-add-card {
  border: 1.5px dashed rgba(255, 142, 26, 0.45);
  background: rgba(255, 142, 26, 0.05);
  min-height: 86px;
}

.ep-add-plus {
  font-size: 26px;
  font-weight: 300;
  color: #f97316;
  line-height: 1;
}

.ep-del-badge {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: none;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ep-recent-big-emoji {
  font-size: 38px;
  line-height: 64px;
  height: 64px;
}

.ep-subtabs {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 8px;
  margin-bottom: 6px;
}

.ep-subtabs::-webkit-scrollbar {
  display: none;
}

.ep-subtab-chip {
  flex-shrink: 0;
  padding: 4px 12px;
  border-radius: 999px;
  border: none;
  font-size: 12px;
  font-weight: 600;
  background: rgba(0, 0, 0, 0.05);
  color: var(--text-secondary, #666);
  cursor: pointer;
}

.ep-subtab-chip.active {
  background: #18181b;
  color: #fff;
}

:global([data-theme="dark"]) .ep-subtab-chip {
  background: rgba(255, 255, 255, 0.08);
  color: #a1a1aa;
}
:global([data-theme="dark"]) .ep-subtab-chip.active {
  background: #ff8e1a;
  color: #fff;
}

.ep-emoji-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 4px;
}

.ep-emoji-cell {
  border: none;
  background: transparent;
  font-size: 26px;
  height: 40px;
  border-radius: 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.14s, background 0.14s;
}

.ep-emoji-cell:hover {
  background: rgba(0, 0, 0, 0.06);
  transform: scale(1.18);
}

.ep-emoji-cell:active {
  transform: scale(0.9);
}

.ep-kaomoji-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.ep-kaomoji-chip {
  border: 1px solid rgba(0, 0, 0, 0.07);
  background: rgba(0, 0, 0, 0.03);
  color: var(--text-primary, #27272a);
  padding: 6px 11px;
  border-radius: 12px;
  font-size: 12.5px;
  cursor: pointer;
  transition: transform 0.14s, background 0.14s;
}

.ep-kaomoji-chip:hover {
  background: rgba(255, 142, 26, 0.12);
  transform: translateY(-1px);
}

:global([data-theme="dark"]) .ep-kaomoji-chip {
  background: rgba(255, 255, 255, 0.07);
  border-color: rgba(255, 255, 255, 0.09);
  color: #f4f4f5;
}

.ep-empty {
  height: 180px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text-secondary, #888);
  font-size: 13px;
  text-align: center;
}

.ep-empty-icon {
  font-size: 32px;
}

.ep-dock {
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 6px 8px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  background: rgba(255, 255, 255, 0.65);
  flex-shrink: 0;
}

:global([data-theme="dark"]) .ep-dock {
  background: rgba(20, 20, 24, 0.72);
  border-top-color: rgba(255, 255, 255, 0.08);
}

.ep-dock-btn {
  flex: 1;
  border: none;
  background: transparent;
  padding: 4px 2px;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  cursor: pointer;
  color: var(--text-secondary, #71717a);
  transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.ep-dock-btn.active {
  background: rgba(255, 142, 26, 0.14);
  color: #ea580c;
  transform: scale(1.05);
}

:global([data-theme="dark"]) .ep-dock-btn.active {
  background: rgba(255, 142, 26, 0.22);
  color: #fb923c;
}

.ep-dock-icon {
  font-size: 17px;
  line-height: 1.1;
}

.ep-dock-label {
  font-size: 10px;
  font-weight: 700;
}
</style>
