<template>
  <div ref="wrapRef" class="oo-native-glass-select" :class="widthClass">
    <button
      ref="triggerRef"
      type="button"
      class="oo-native-glass-btn oo-native-select-trigger lg-glass"
      :aria-expanded="isOpen"
      @touchstart.stop
      @touchmove.stop
      @touchend.stop
      @contextmenu.prevent
      @click="toggleOpen"
    >
      <span class="oo-select-label">{{ activeOption?.label || placeholder }}</span>
      <svg
        class="oo-select-chevron"
        :class="{ 'is-open': isOpen }"
        aria-hidden="true"
        viewBox="0 0 24 24"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </button>

    <Transition name="oo-select-pop">
      <div
        v-if="isOpen"
        class="oo-native-select-menu modal-card"
        @touchstart.stop
        @touchmove.stop
        @touchend.stop
      >
        <button
          v-for="opt in options"
          :key="opt.value"
          type="button"
          class="oo-native-select-item"
          :class="{ 'is-selected': opt.value === modelValue }"
          @click="selectOption(opt.value)"
        >
          <span>{{ opt.label }}</span>
          <svg
            v-if="opt.value === modelValue"
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </button>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useLiquidPullButton } from '../composables/useLiquidPullButton';

const props = defineProps({
  modelValue: { type: String, required: true },
  options: { type: Array, required: true },
  placeholder: { type: String, default: '请选择' },
  widthClass: { type: String, default: 'w-40' }
});

const emit = defineEmits(['update:modelValue', 'change']);

const wrapRef = ref(null);
const triggerRef = ref(null);
const isOpen = ref(false);

useLiquidPullButton(triggerRef);

const activeOption = computed(() =>
  props.options.find((o) => o.value === props.modelValue) || props.options[0]
);

const toggleOpen = () => {
  isOpen.value = !isOpen.value;
};

const selectOption = (val) => {
  isOpen.value = false;
  if (val !== props.modelValue) {
    emit('update:modelValue', val);
    emit('change', val);
  }
};

const onDocPointerDown = (e) => {
  if (!isOpen.value) return;
  if (wrapRef.value && wrapRef.value.contains(e.target)) return;
  isOpen.value = false;
};

const onKeyDown = (e) => {
  if (isOpen.value && e.key === 'Escape') isOpen.value = false;
};

onMounted(() => {
  document.addEventListener('pointerdown', onDocPointerDown, true);
  document.addEventListener('keydown', onKeyDown, true);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocPointerDown, true);
  document.removeEventListener('keydown', onKeyDown, true);
});
</script>

<style scoped>
.oo-native-glass-select {
  position: relative;
  display: inline-flex;
  justify-content: center;
  pointer-events: auto;
}

.oo-native-select-trigger {
  position: relative;
  height: 40px;
  min-width: 124px;
  width: 100%;
  padding: 0 16px 0 20px;
  gap: 8px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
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

:global([data-theme="dark"]) .oo-native-select-trigger {
  color: #f3f4f6;
}

.oo-select-chevron {
  opacity: 0.72;
  flex-shrink: 0;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.oo-select-chevron.is-open {
  transform: rotate(180deg);
}

.oo-native-select-menu {
  position: absolute;
  top: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%);
  min-width: 152px;
  padding: 6px;
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 999;
  overflow: hidden;
}

.oo-native-select-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  height: 40px;
  padding: 0 14px;
  border: none;
  border-radius: 14px;
  background: transparent;
  color: var(--text-primary, #1f2937);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.16s ease;
}

.oo-native-select-item:hover,
.oo-native-select-item:active {
  background: rgba(15, 23, 42, 0.07);
}

.oo-native-select-item.is-selected {
  font-weight: 700;
  color: var(--theme-color, #07c160);
}

:global([data-theme="dark"]) .oo-native-select-item {
  color: #f3f4f6;
}

:global([data-theme="dark"]) .oo-native-select-item:hover,
:global([data-theme="dark"]) .oo-native-select-item:active {
  background: rgba(255, 255, 255, 0.12);
}

.oo-select-pop-enter-active,
.oo-select-pop-leave-active {
  transition: opacity 0.2s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.oo-select-pop-enter-from,
.oo-select-pop-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-6px) scale(0.95);
}
</style>
