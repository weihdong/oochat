<template>
  <div ref="hostRef" class="native-lg-host is-block lq-slider-wrap"></div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { createNativeRoot, renderNativeSlider } from '../lib/nativeGlassBridge.tsx';

const props = defineProps({
  modelValue: { type: Number, required: true },
  min: { type: Number, default: 0 },
  max: { type: Number, default: 100 },
  step: { type: Number, default: 1 },
  disabled: { type: Boolean, default: false },
  color: { type: String, default: undefined },
  size: { type: String, default: 'md' }
});

const emit = defineEmits(['update:modelValue', 'input', 'change']);

const hostRef = ref(null);
let reactRoot = null;

const syncRender = () => {
  if (!reactRoot) return;
  renderNativeSlider(reactRoot, {
    value: props.modelValue,
    min: props.min,
    max: props.max,
    step: props.step,
    disabled: props.disabled,
    color: props.color,
    size: props.size,
    onChange: (next) => {
      const decimals = (String(props.step).split('.')[1] || '').length;
      const clean = Number(Number(next).toFixed(decimals));
      if (clean !== props.modelValue) {
        emit('update:modelValue', clean);
        emit('input', clean);
        emit('change', clean);
      }
    }
  });
};

onMounted(() => {
  if (!hostRef.value) return;
  reactRoot = createNativeRoot(hostRef.value);
  syncRender();
});

watch(
  () => [props.modelValue, props.min, props.max, props.step, props.disabled, props.color, props.size],
  syncRender
);

onBeforeUnmount(() => {
  if (reactRoot) {
    reactRoot.unmount();
    reactRoot = null;
  }
});
</script>

<style scoped>
.lq-slider-wrap {
  flex: 1;
  min-width: 0;
  width: 100%;
  padding: 2px 4px;
  overflow: visible;
}
</style>
