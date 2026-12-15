<template>
  <div
    class="lq-search-shell"
    :class="{
      'is-focused': isFocused,
      'has-value': !!modelValue,
      'is-arrive': arrive,
      'is-compact': compact
    }"
  >
    <div class="lq-search-bar lg-glass" @click="focusInput">
      <svg
        class="lq-search-icon"
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7.5"></circle>
        <line x1="20" y1="20" x2="16.4" y2="16.4"></line>
      </svg>

      <input
        ref="inputRef"
        type="text"
        :value="modelValue"
        :placeholder="placeholder"
        class="lq-search-input"
        @input="onInput"
        @focus="isFocused = true; $emit('focus')"
        @blur="isFocused = false; $emit('blur')"
        @keydown.esc="handleEsc"
      />

      <!-- 输入内容时或需要退出时显示精致液态小叉 -->
      <button
        v-if="modelValue"
        type="button"
        class="lq-search-clear-btn"
        aria-label="清空搜索"
        @click.stop="clearValue"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>

      <button
        v-else-if="closable"
        type="button"
        class="lq-search-close-chip"
        aria-label="关闭搜索"
        @click.stop="$emit('close')"
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: 'Search' },
  autofocus: { type: Boolean, default: false },
  arrive: { type: Boolean, default: true },
  closable: { type: Boolean, default: false },
  compact: { type: Boolean, default: false }
});

const emit = defineEmits(['update:modelValue', 'input', 'close', 'focus', 'blur']);

const inputRef = ref(null);
const isFocused = ref(false);

const focusInput = () => {
  inputRef.value?.focus();
};

const onInput = (e) => {
  const val = e.target.value;
  emit('update:modelValue', val);
  emit('input', val);
};

const clearValue = () => {
  emit('update:modelValue', '');
  emit('input', '');
  focusInput();
};

const handleEsc = () => {
  if (props.modelValue) {
    clearValue();
  } else if (props.closable) {
    emit('close');
  }
};

onMounted(() => {
  if (props.autofocus) {
    setTimeout(() => inputRef.value?.focus(), 40);
  }
});

defineExpose({
  focus: focusInput,
  inputEl: inputRef
});
</script>

<style scoped>
.lq-search-shell {
  width: 100%;
  display: flex;
  align-items: center;
}

.lq-search-shell.is-arrive {
  animation: lqSearchArrive 0.38s cubic-bezier(0.22, 1.18, 0.36, 1) both;
}

@keyframes lqSearchArrive {
  0% {
    opacity: 0;
    transform: scale(1.06) translateY(-4px);
    filter: blur(6px);
  }
  100% {
    opacity: 1;
    transform: scale(1) translateY(0);
    filter: blur(0);
  }
}

.lq-search-bar {
  position: relative;
  width: 100%;
  height: 48px;
  border-radius: 999px;
  padding: 0 14px 0 18px;
  display: flex;
  align-items: center;
  gap: 10px;
  overflow: hidden;
  cursor: text;
  transition:
    transform 0.34s cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow 0.25s ease;
}

.lq-search-shell.is-compact .lq-search-bar {
  height: 38px;
  padding: 0 10px 0 14px;
  gap: 8px;
}

/* 复刻图 5 通透柔白液态搜索胶囊表面微光 */
.lq-search-bar::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: rgba(255, 255, 255, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.78);
  pointer-events: none;
  z-index: 1;
  transition: background-color 0.22s ease, border-color 0.22s ease;
}

:global([data-theme="dark"]) .lq-search-bar::after {
  background: rgba(34, 36, 44, 0.48);
  border-color: rgba(255, 255, 255, 0.18);
}

.lq-search-shell.is-focused .lq-search-bar {
  transform: scale(1.015);
}

.lq-search-shell.is-focused .lq-search-bar::after {
  background: rgba(255, 255, 255, 0.54);
  border-color: rgba(255, 255, 255, 0.94);
}

:global([data-theme="dark"]) .lq-search-shell.is-focused .lq-search-bar::after {
  background: rgba(44, 46, 56, 0.6);
  border-color: rgba(255, 255, 255, 0.3);
}

.lq-search-icon {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  color: rgba(60, 60, 67, 0.6);
  transition: color 0.2s ease, transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}

:global([data-theme="dark"]) .lq-search-icon {
  color: rgba(235, 235, 245, 0.58);
}

.lq-search-shell.is-focused .lq-search-icon {
  color: var(--lg-text, #111827);
  transform: scale(1.06);
}

.lq-search-input {
  position: relative;
  z-index: 2;
  flex: 1;
  min-width: 0;
  height: 100%;
  border: none;
  background: transparent !important;
  outline: none;
  font-size: 15px !important;
  font-weight: 500;
  color: var(--lg-text, #111827);
  text-align: left;
}

.lq-search-shell.is-compact .lq-search-input {
  font-size: 13px !important;
}

.lq-search-input::placeholder {
  color: rgba(60, 60, 67, 0.48);
  font-weight: 400;
}

:global([data-theme="dark"]) .lq-search-input {
  color: #ffffff;
}

:global([data-theme="dark"]) .lq-search-input::placeholder {
  color: rgba(235, 235, 245, 0.46);
}

.lq-search-clear-btn,
.lq-search-close-chip {
  position: relative;
  z-index: 2;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: none;
  background: rgba(15, 23, 42, 0.08);
  color: rgba(60, 60, 67, 0.72);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.18s ease;
}

.lq-search-clear-btn:active,
.lq-search-close-chip:active {
  transform: scale(0.86);
}

:global([data-theme="dark"]) .lq-search-clear-btn,
:global([data-theme="dark"]) .lq-search-close-chip {
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.8);
}
</style>
