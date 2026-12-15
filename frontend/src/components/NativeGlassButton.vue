<template>
  <button
    ref="btnRef"
    type="button"
    class="oo-native-glass-btn lg-glass"
    :class="[
      `is-size-${size}`,
      {
        'is-block': block,
        'is-icon-only': !label && !!iconName,
        'is-disabled': disabled
      },
      buttonClass
    ]"
    :disabled="disabled"
    :aria-label="ariaLabel || label || undefined"
    @touchstart.stop
    @touchmove.stop
    @touchend.stop
    @contextmenu.prevent
    @click="handleClick"
  >
    <svg
      v-if="iconName === 'edit'"
      class="oo-ngb-icon"
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
    <svg
      v-else-if="iconName === 'settings'"
      class="oo-ngb-icon"
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
    <svg
      v-else-if="iconName === 'search'"
      class="oo-ngb-icon"
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      stroke-width="2.1"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <circle cx="11" cy="11" r="7.5" />
      <line x1="20" y1="20" x2="16.4" y2="16.4" />
    </svg>
    <svg
      v-else-if="iconName === 'plus'"
      class="oo-ngb-icon"
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      stroke-width="2.3"
      stroke-linecap="round"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
    <svg
      v-else-if="iconName === 'folder'"
      class="oo-ngb-icon"
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
      <line x1="12" y1="11" x2="12" y2="17" />
      <line x1="9" y1="14" x2="15" y2="14" />
    </svg>
    <span v-if="label" class="oo-ngb-label">{{ label }}</span>
  </button>
</template>

<script setup>
import { ref } from 'vue';
import { useLiquidPullButton } from '../composables/useLiquidPullButton';

const props = defineProps({
  label: { type: String, default: '' },
  iconName: { type: String, default: '' }, // '' | 'edit' | 'settings' | 'search' | 'plus' | 'folder'
  material: { type: String, default: 'clear' },
  size: { type: String, default: 'md' }, // 'sm' | 'md' | 'lg' | 'xl'
  disabled: { type: Boolean, default: false },
  tint: { type: Number, default: undefined },
  buttonClass: { type: String, default: '' },
  ariaLabel: { type: String, default: '' },
  block: { type: Boolean, default: false }
});

const emit = defineEmits(['click']);

const btnRef = ref(null);
useLiquidPullButton(btnRef);

const handleClick = (e) => {
  if (props.disabled) return;
  emit('click', e);
};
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
  gap: 6px;
  font-size: 13px;
}

.oo-native-glass-btn.is-size-md {
  height: 40px;
  padding: 0 20px;
  gap: 8px;
  font-size: 14px;
}

.oo-native-glass-btn.is-size-lg {
  height: 48px;
  padding: 0 24px;
  gap: 8px;
  font-size: 15px;
}

.oo-native-glass-btn.is-size-xl {
  height: 64px;
  padding: 0 32px;
  gap: 10px;
  font-size: 18px;
}

.oo-native-glass-btn.is-icon-only {
  padding: 0;
}

.oo-native-glass-btn.is-icon-only.is-size-sm {
  width: 32px;
}

.oo-native-glass-btn.is-icon-only.is-size-md {
  width: 40px;
}

.oo-native-glass-btn.is-icon-only.is-size-lg {
  width: 48px;
}

.oo-native-glass-btn.is-block {
  display: flex;
  width: 100%;
}

.oo-native-glass-btn.is-disabled,
.oo-native-glass-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.oo-ngb-icon {
  flex-shrink: 0;
}

.oo-ngb-label {
  display: inline-block;
}

:global([data-theme="dark"]) .oo-native-glass-btn {
  color: #f3f4f6;
}
</style>
