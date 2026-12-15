<template>
  <div
    ref="trackRef"
    class="lq-slide-confirm"
    :class="{
      'is-dragging': isDragging,
      'is-confirmed': confirmed
    }"
    :style="trackWrapStyle"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerCancel"
  >
    <!-- 拖出绿色/主题色填充条 -->
    <div
      class="lq-slide-fill"
      :style="fillStyle"
      aria-hidden="true"
    ></div>

    <!-- 轨道中央流动高光文字（Shimmer） -->
    <div class="lq-slide-label-wrap" :style="labelStyle">
      <span class="lq-slide-shimmer-text">
        {{ confirmed ? confirmedLabel : label }}
      </span>
    </div>

    <!-- 左侧圆形 3.0 液态玻璃滑块 -->
    <div
      class="lq-slide-thumb lg-glass"
      :class="{ 'is-lens-open': isDragging || isPressed, 'is-confirmed': confirmed }"
      :style="thumbStyle"
    >
      <span class="lq-slide-thumb-white"></span>
      <span class="lq-slide-thumb-icon">
        <svg v-if="confirmed" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        <slot v-else name="icon">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
          </svg>
        </slot>
      </span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';

const props = defineProps({
  label: { type: String, default: '滑动接听' },
  confirmedLabel: { type: String, default: '正在接通...' },
  fillColor: { type: String, default: '#07c160' },
  threshold: { type: Number, default: 0.76 }
});

const emit = defineEmits(['confirm']);

const trackRef = ref(null);
const trackWidth = ref(288);
const isPressed = ref(false);
const isDragging = ref(false);
const confirmed = ref(false);
const progress = ref(0); // 0 ~ 1
const stretch = ref(0);

const THUMB_SIZE = 56;
const PAD = 6;

let activePointerId = null;
let startX = 0;
let lastX = 0;
let lastTime = 0;
let velocity = 0;
let resizeObs = null;

const maxTravel = computed(() => Math.max(1, trackWidth.value - THUMB_SIZE - PAD * 2));

const measure = () => {
  if (trackRef.value) {
    trackWidth.value = trackRef.value.getBoundingClientRect().width || 288;
  }
};

onMounted(() => {
  measure();
  if (typeof ResizeObserver !== 'undefined' && trackRef.value) {
    resizeObs = new ResizeObserver(measure);
    resizeObs.observe(trackRef.value);
  }
});

onBeforeUnmount(() => {
  if (resizeObs) resizeObs.disconnect();
});

const trackWrapStyle = computed(() => ({
  '--lq-slide-fill': props.fillColor
}));

const fillStyle = computed(() => {
  const w = progress.value > 0.005 ? PAD * 2 + THUMB_SIZE + progress.value * maxTravel.value : 0;
  return {
    width: `${Math.min(trackWidth.value, w)}px`,
    opacity: progress.value > 0.01 ? 1 : 0,
    transition: isDragging.value ? 'none' : 'width 0.42s cubic-bezier(0.32, 1.25, 0.5, 1), opacity 0.25s ease'
  };
});

const labelStyle = computed(() => ({
  opacity: confirmed.value ? 1 : Math.max(0.18, 1 - progress.value * 1.15)
}));

const thumbStyle = computed(() => {
  const tx = progress.value * maxTravel.value;
  const sx = isDragging.value || isPressed.value ? 1.18 + Math.abs(stretch.value) : 1;
  const sy = isDragging.value || isPressed.value ? 1.12 - Math.abs(stretch.value) * 0.35 : 1;
  return {
    transform: `translate3d(${tx}px, 0, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
    transition: isDragging.value
      ? 'none'
      : 'transform 0.46s cubic-bezier(0.34, 1.38, 0.52, 1)'
  };
});

const doConfirm = () => {
  if (confirmed.value) return;
  confirmed.value = true;
  progress.value = 1;
  isDragging.value = false;
  isPressed.value = false;
  stretch.value = 0;
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try { navigator.vibrate(25); } catch (_) {}
  }
  setTimeout(() => {
    emit('confirm');
  }, 240);
};

const onPointerDown = (e) => {
  if (confirmed.value || (e.pointerType === 'mouse' && e.button !== 0)) return;
  measure();
  activePointerId = e.pointerId;
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch (_) {}
  isPressed.value = true;
  isDragging.value = true;
  startX = e.clientX - progress.value * maxTravel.value;
  lastX = e.clientX;
  lastTime = performance.now();
  velocity = 0;
  stretch.value = 0;
};

const onPointerMove = (e) => {
  if (activePointerId !== e.pointerId || confirmed.value) return;
  const now = performance.now();
  const dt = Math.max(1, now - lastTime);
  velocity = (e.clientX - lastX) / dt;
  lastX = e.clientX;
  lastTime = now;

  const dx = e.clientX - startX;
  const p = Math.max(0, Math.min(1, dx / maxTravel.value));
  progress.value = p;
  stretch.value = Math.max(-0.1, Math.min(0.14, velocity * 0.08));

  // 滑到最右端时松手前即刻触发确认（对齐 GlassSlideToConfirm 行为）
  if (p >= 0.96) {
    activePointerId = null;
    doConfirm();
  }
};

const onPointerUp = (e) => {
  if (activePointerId !== e.pointerId) return;
  try {
    e.currentTarget.releasePointerCapture(e.pointerId);
  } catch (_) {}
  activePointerId = null;
  isPressed.value = false;
  isDragging.value = false;
  stretch.value = 0;

  if (confirmed.value) return;
  if (progress.value >= props.threshold || (velocity > 0.45 && progress.value > 0.42)) {
    doConfirm();
  } else {
    progress.value = 0;
  }
};

const onPointerCancel = (e) => {
  if (activePointerId !== e.pointerId) return;
  activePointerId = null;
  isPressed.value = false;
  isDragging.value = false;
  stretch.value = 0;
  if (!confirmed.value) progress.value = 0;
};
</script>

<style scoped>
.lq-slide-confirm {
  position: relative;
  width: 100%;
  max-width: 320px;
  height: 68px;
  padding: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  border: 1.5px solid rgba(255, 255, 255, 0.36);
  box-shadow:
    0 12px 34px rgba(0, 0, 0, 0.28),
    inset 0 1px 1px rgba(255, 255, 255, 0.42);
  display: flex;
  align-items: center;
  user-select: none;
  touch-action: none;
  cursor: grab;
  overflow: visible;
  transition: transform 0.3s cubic-bezier(0.32, 1.3, 0.5, 1), border-color 0.25s ease;
}

.lq-slide-confirm.is-dragging {
  cursor: grabbing;
  transform: scale(1.025);
  border-color: rgba(255, 255, 255, 0.62);
}

.lq-slide-fill {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(7, 193, 96, 0.72), var(--lq-slide-fill, #07c160));
  pointer-events: none;
  z-index: 1;
}

.lq-slide-label-wrap {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-left: 36px;
  pointer-events: none;
  z-index: 2;
  transition: opacity 0.2s ease;
}

.lq-slide-shimmer-text {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.04em;
  background: linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.48) 0%,
    rgba(255, 255, 255, 0.48) 38%,
    #ffffff 50%,
    rgba(255, 255, 255, 0.48) 62%,
    rgba(255, 255, 255, 0.48) 100%
  );
  background-size: 220% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: lqSlideShimmer 2.3s linear infinite;
}

@keyframes lqSlideShimmer {
  0% { background-position: 120% 0; }
  100% { background-position: -120% 0; }
}

.lq-slide-thumb {
  position: relative;
  z-index: 3;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  transform-origin: center center;
  will-change: transform;
  flex-shrink: 0;
}

.lq-slide-thumb-white {
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;
  background: radial-gradient(circle at 35% 30%, #ffffff 0%, #f1f5f9 100%);
  box-shadow:
    0 4px 14px rgba(0, 0, 0, 0.22),
    inset 0 2px 3px rgba(255, 255, 255, 0.95);
  opacity: 0.96;
  transition: opacity 0.22s cubic-bezier(0.23, 1, 0.32, 1);
}

.lq-slide-thumb.is-lens-open .lq-slide-thumb-white {
  opacity: 0.14;
}

.lq-slide-thumb.is-confirmed .lq-slide-thumb-white {
  background: var(--lq-slide-fill, #07c160);
  opacity: 0.96;
}

.lq-slide-thumb-icon {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #07c160;
  transition: color 0.2s ease, transform 0.2s ease;
}

.lq-slide-thumb.is-lens-open .lq-slide-thumb-icon {
  color: #ffffff;
  filter: drop-shadow(0 1px 4px rgba(0, 0, 0, 0.35));
}

.lq-slide-thumb.is-confirmed .lq-slide-thumb-icon {
  color: #ffffff;
}
</style>
