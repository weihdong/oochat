<template>
  <button
    ref="btnRef"
    type="button"
    class="oo-native-glass-btn lg-glass"
    :class="[
      `is-size-${size}`,
      {
        'is-disabled': disabled || state === 'pending',
        'is-pending': state === 'pending',
        'is-success': state === 'success'
      },
      buttonClass
    ]"
    :disabled="disabled || state === 'pending'"
    :aria-label="label"
    @touchstart.stop
    @touchmove.stop
    @touchend.stop
    @contextmenu.prevent
    @click="handlePress"
  >
    <span class="oo-ngb-label">{{ displayLabel }}</span>
  </button>
</template>

<script setup>
import { ref, computed, onBeforeUnmount } from 'vue';
import { useLiquidPullButton } from '../composables/useLiquidPullButton';
import { sweepFrom, sweepPage } from '../lib/liquid-glass/glass-sweep';

const props = defineProps({
  label: { type: String, required: true },
  pendingLabel: { type: String, default: '发布中...' },
  successLabel: { type: String, default: '已完成' },
  disabled: { type: Boolean, default: false },
  size: { type: String, default: 'lg' },
  colors: { type: Array, default: () => ['#007aff', '#22d3ee', '#34d399', '#bef264'] },
  buttonClass: { type: String, default: 'min-w-[136px]' },
  action: { type: Function, required: true },
  onChange: { type: Function, default: null },
  onError: { type: Function, default: null }
});

const btnRef = ref(null);
useLiquidPullButton(btnRef);

const state = ref('idle'); // 'idle' | 'pending' | 'success'
let resetTimer = null;

const displayLabel = computed(() => {
  if (state.value === 'pending') return props.pendingLabel || props.label;
  if (state.value === 'success') return props.successLabel || props.label;
  return props.label;
});

function playFallbackRibbonSweep(originEl, colors) {
  if (typeof document === 'undefined') return;
  const palette = colors && colors.length >= 4 ? colors : ['#007aff', '#22d3ee', '#34d399', '#bef264'];
  const rect = originEl?.getBoundingClientRect();
  const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const cy = rect ? rect.top + rect.height / 2 : window.innerHeight * 0.85;
  const maxR = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy)) * 1.18;

  const overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483646;pointer-events:none;overflow:hidden;';

  const ring = document.createElement('div');
  ring.style.cssText = [
    'position:absolute',
    `left:${cx}px`,
    `top:${cy}px`,
    `width:${maxR * 2}px`,
    `height:${maxR * 2}px`,
    'border-radius:50%',
    'transform:translate(-50%,-50%) scale(0.04)',
    `background:radial-gradient(circle, transparent 42%, ${palette[0]}aa 54%, ${palette[1]}dd 62%, ${palette[2]}ee 69%, ${palette[3]}ff 73%, transparent 78%)`,
    'filter:saturate(1.35) blur(2px)',
    'opacity:0.96',
    'will-change:transform,opacity',
    'transition:transform 0.92s cubic-bezier(0.16,1,0.3,1), opacity 0.92s ease-out'
  ].join(';');

  overlay.appendChild(ring);
  document.body.appendChild(overlay);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      ring.style.transform = 'translate(-50%,-50%) scale(1.22)';
      ring.style.opacity = '0';
    });
  });
  window.setTimeout(() => {
    try { overlay.remove(); } catch (_) {}
  }, 980);
}

const handlePress = () => {
  if (props.disabled || state.value !== 'idle') return;
  const host = btnRef.value;
  state.value = 'pending';

  const work = new Promise((resolve, reject) => {
    try {
      Promise.resolve(props.action()).then(resolve, reject);
    } catch (err) {
      reject(err);
    }
  });

  const onSuccessChange = () => {
    state.value = 'success';
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      state.value = 'idle';
    }, 900);
    return props.onChange ? props.onChange() : undefined;
  };

  const onFail = (err) => {
    state.value = 'idle';
    if (props.onError) props.onError(err);
  };

  let startedNativeSweep = false;
  if (host) {
    try {
      const from = sweepFrom(host, 'center');
      // 透明原版液态玻璃按钮允许彩带光波自然扫过自身，不留挖空
      from.under = null;
      startedNativeSweep = !!sweepPage({
        ...from,
        colors: props.colors,
        tune: { gather: 460, snap: 380, run: 1400 },
        work,
        change: onSuccessChange
      });
    } catch (_) {
      startedNativeSweep = false;
    }
  }

  if (startedNativeSweep) {
    work.catch(onFail);
  } else {
    work.then(() => {
      playFallbackRibbonSweep(host, props.colors);
      onSuccessChange();
    }, onFail);
  }
};

onBeforeUnmount(() => {
  clearTimeout(resetTimer);
});
</script>

<style scoped>
.oo-native-glass-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 9999px;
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

.oo-native-glass-btn.is-size-sm {
  height: 32px;
  padding: 0 16px;
  font-size: 13px;
}

.oo-native-glass-btn.is-size-md {
  height: 40px;
  padding: 0 20px;
  font-size: 14px;
}

.oo-native-glass-btn.is-size-lg {
  height: 48px;
  padding: 0 24px;
  font-size: 15px;
}

.oo-native-glass-btn.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.oo-ngb-label {
  position: relative;
  z-index: 2;
}

:global([data-theme="dark"]) .oo-native-glass-btn {
  color: #f9fafb;
}
</style>
