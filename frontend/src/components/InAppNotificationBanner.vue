<template>
  <Teleport to="body">
    <!-- 展开快捷回复时的轻背景遮罩（点击外部立即收起，保持停留在原页面） -->
    <Transition name="ios-noti-fade">
      <div
        v-if="visible && isReplyExpanded"
        class="ios-noti-reply-backdrop"
        @click="dismiss"
      ></div>
    </Transition>

    <Transition name="ios-noti-drop">
      <div
        v-if="visible && notification"
        class="ios-noti-wrapper"
        :class="{ 'is-expanded': isReplyExpanded }"
        :style="dragStyle"
        @touchstart="onTouchStart"
        @touchmove="onTouchMove"
        @touchend="onTouchEnd"
      >
        <div class="ios-noti-card lg-glass" @click="handleCardClick">
          <div class="ios-noti-main-row">
            <div
              class="ios-noti-avatar"
              :style="{
                backgroundImage: notification.avatar ? `url(${notification.avatar})` : 'none',
                backgroundColor: notification.isGroup ? '#07c160' : 'var(--theme-color, #007aff)'
              }"
            >
              <span v-if="!notification.avatar">{{ avatarInitial }}</span>
            </div>

            <div class="ios-noti-body">
              <div class="ios-noti-head">
                <span class="ios-noti-title">{{ notification.title }}</span>
                <span class="ios-noti-time">现在</span>
              </div>
              <div class="ios-noti-preview" :class="{ 'is-full': isReplyExpanded }">
                {{ notification.preview }}
              </div>
            </div>

            <button
              v-if="!isReplyExpanded"
              type="button"
              class="ios-noti-reply-pill"
              @click.stop="expandQuickReply"
              title="原地快捷回复"
            >
              回复
            </button>
          </div>

          <!-- 原地快捷回复展开区：回复完自动关闭，仍停留在当前页面 -->
          <div v-if="isReplyExpanded" class="ios-noti-quick-reply-box" @click.stop>
            <div class="quick-reply-input-wrap">
              <input
                ref="replyInputRef"
                v-model="replyText"
                type="text"
                class="quick-reply-input"
                :placeholder="`回复 ${notification.title}...`"
                @keydown.enter.prevent="submitQuickReply"
              />
              <button
                type="button"
                class="quick-reply-send-btn"
                :disabled="!replyText.trim()"
                @click="submitQuickReply"
                title="发送回复"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="19" x2="12" y2="5"></line>
                  <polyline points="5 12 12 5 19 12"></polyline>
                </svg>
              </button>
            </div>
            <div class="quick-reply-footer-actions">
              <button type="button" class="qr-link-btn" @click="jumpToSession">进入完整对话</button>
              <button type="button" class="qr-close-btn" @click="dismiss">收起</button>
            </div>
          </div>

          <!-- 底部 iPhone 风格手势小横条 -->
          <div class="ios-noti-grabber" v-if="!isReplyExpanded"></div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, nextTick, onUnmounted } from 'vue';

const props = defineProps({
  notification: {
    type: Object,
    default: null
  },
  visible: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['open-session', 'quick-reply', 'dismiss', 'pause-timer', 'resume-timer']);

const isReplyExpanded = ref(false);
const replyText = ref('');
const replyInputRef = ref(null);
const dragOffsetY = ref(0);
let touchStartY = 0;
let isDragging = false;

const avatarInitial = computed(() => {
  const t = props.notification?.title || 'oo';
  return t.charAt(0).toUpperCase();
});

const dragStyle = computed(() => {
  if (!dragOffsetY.value) return {};
  return {
    transform: `translate3d(-50%, ${dragOffsetY.value}px, 0)`,
    transition: isDragging ? 'none' : 'transform 0.25s cubic-bezier(0.22, 1.25, 0.36, 1)'
  };
});

const resetInternal = () => {
  isReplyExpanded.value = false;
  replyText.value = '';
  dragOffsetY.value = 0;
  isDragging = false;
};

const dismiss = () => {
  resetInternal();
  emit('dismiss');
};

const handleCardClick = () => {
  if (isReplyExpanded.value) return;
  jumpToSession();
};

const jumpToSession = () => {
  const payload = props.notification;
  resetInternal();
  if (payload) emit('open-session', payload);
};

const expandQuickReply = () => {
  isReplyExpanded.value = true;
  emit('pause-timer');
  nextTick(() => {
    replyInputRef.value?.focus();
  });
};

const submitQuickReply = () => {
  const content = replyText.value.trim();
  if (!content || !props.notification) return;
  const payload = props.notification;
  resetInternal();
  emit('quick-reply', { notification: payload, text: content });
};

const onTouchStart = (e) => {
  if (isReplyExpanded.value) return;
  const pt = e.touches && e.touches[0];
  if (!pt) return;
  touchStartY = pt.clientY;
  isDragging = true;
  emit('pause-timer');
};

const onTouchMove = (e) => {
  if (!isDragging || isReplyExpanded.value) return;
  const pt = e.touches && e.touches[0];
  if (!pt) return;
  const dy = pt.clientY - touchStartY;
  if (dy < 0) {
    // 向上滑收起
    dragOffsetY.value = Math.max(-100, dy);
  } else {
    // 向下轻拉带阻尼，超过阈值可展开快捷回复
    dragOffsetY.value = Math.min(36, dy * 0.45);
  }
};

const onTouchEnd = () => {
  if (!isDragging) return;
  isDragging = false;
  const dy = dragOffsetY.value;
  dragOffsetY.value = 0;
  if (dy <= -28) {
    dismiss();
  } else if (dy >= 22) {
    expandQuickReply();
  } else {
    emit('resume-timer');
  }
};

defineExpose({ resetInternal });

onUnmounted(() => {
  resetInternal();
});
</script>

<style scoped>
.ios-noti-reply-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  z-index: 1000008;
}

.ios-noti-wrapper {
  position: fixed;
  top: calc(env(safe-area-inset-top, 10px) + 10px);
  left: 50%;
  transform: translate3d(-50%, 0, 0);
  width: calc(100vw - 20px);
  max-width: 410px;
  z-index: 1000010;
  pointer-events: auto;
  user-select: none;
}

.ios-noti-card {
  position: relative;
  border-radius: 26px;
  padding: 12px 14px 10px;
  color: #111827;
  cursor: pointer;
  overflow: hidden;
  transition: box-shadow 0.25s ease;
}

.ios-noti-card::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: rgba(255, 255, 255, 0.56);
  pointer-events: none;
  z-index: 1;
}

:global([data-theme="dark"]) .ios-noti-card {
  color: #f3f4f6;
}

:global([data-theme="dark"]) .ios-noti-card::after {
  background: rgba(22, 24, 32, 0.64);
}

.ios-noti-main-row {
  display: flex;
  align-items: center;
  gap: 11px;
}

.ios-noti-avatar {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background-size: cover;
  background-position: center;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-weight: 700;
  font-size: 16px;
  flex-shrink: 0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
}

.ios-noti-body {
  flex: 1;
  min-width: 0;
}

.ios-noti-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 2px;
}

.ios-noti-title {
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ios-noti-time {
  font-size: 11px;
  opacity: 0.55;
  flex-shrink: 0;
}

.ios-noti-preview {
  font-size: 13px;
  line-height: 1.38;
  opacity: 0.85;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ios-noti-preview.is-full {
  white-space: normal;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

.ios-noti-reply-pill {
  flex-shrink: 0;
  border: none;
  border-radius: 16px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 600;
  background: rgba(120, 120, 128, 0.14);
  color: inherit;
  cursor: pointer;
  transition: transform 0.16s ease, background 0.16s ease;
}

.ios-noti-reply-pill:active {
  transform: scale(0.94);
  background: rgba(120, 120, 128, 0.24);
}

:global([data-theme="dark"]) .ios-noti-reply-pill {
  background: rgba(255, 255, 255, 0.14);
}

.ios-noti-quick-reply-box {
  margin-top: 11px;
  padding-top: 10px;
  border-top: 0.5px solid rgba(128, 128, 128, 0.2);
}

.quick-reply-input-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.quick-reply-input {
  flex: 1;
  min-width: 0;
  height: 38px;
  border-radius: 19px;
  border: 0.5px solid rgba(128, 128, 128, 0.24);
  background: rgba(255, 255, 255, 0.72);
  padding: 0 14px;
  font-size: 16px; /* 16px 避免 iOS Safari 聚焦时放大页面 */
  color: inherit;
  outline: none;
}

:global([data-theme="dark"]) .quick-reply-input {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.18);
  color: #ffffff;
}

.quick-reply-send-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: none;
  background: var(--theme-color, #007aff);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.16s ease, opacity 0.16s ease;
}

.quick-reply-send-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.quick-reply-send-btn:not(:disabled):active {
  transform: scale(0.92);
}

.quick-reply-footer-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
  padding: 0 2px;
}

.qr-link-btn,
.qr-close-btn {
  border: none;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 4px;
}

.qr-link-btn {
  color: var(--theme-color, #007aff);
}

.qr-close-btn {
  color: inherit;
  opacity: 0.58;
}

.ios-noti-grabber {
  width: 34px;
  height: 3.5px;
  border-radius: 2px;
  background: rgba(128, 128, 128, 0.32);
  margin: 6px auto 0;
}

/* iOS 27 风格弹出提醒：先弹性放大越过 1.0 再轻柔缩小回弹稳定 */
@keyframes ios27NotiPopIn {
  0% {
    transform: translate3d(-50%, -118%, 0) scale(0.84);
    opacity: 0;
  }
  58% {
    transform: translate3d(-50%, 5px, 0) scale(1.045);
    opacity: 1;
  }
  82% {
    transform: translate3d(-50%, -1.5px, 0) scale(0.992);
    opacity: 1;
  }
  100% {
    transform: translate3d(-50%, 0, 0) scale(1);
    opacity: 1;
  }
}

@keyframes ios27NotiPopOut {
  0% {
    transform: translate3d(-50%, 0, 0) scale(1);
    opacity: 1;
  }
  100% {
    transform: translate3d(-50%, -115%, 0) scale(0.9);
    opacity: 0;
  }
}

.ios-noti-drop-enter-active {
  animation: ios27NotiPopIn 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.ios-noti-drop-leave-active {
  animation: ios27NotiPopOut 0.24s cubic-bezier(0.4, 0, 0.2, 1) both;
}

.ios-noti-fade-enter-active,
.ios-noti-fade-leave-active {
  transition: opacity 0.2s ease;
}
.ios-noti-fade-enter-from,
.ios-noti-fade-leave-to {
  opacity: 0;
}
</style>
