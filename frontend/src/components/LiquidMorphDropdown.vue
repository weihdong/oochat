<template>
  <span ref="hostRef" class="native-lg-host lq-morph-dd-host"></span>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { createNativeRoot, renderNativeDropdown } from '../lib/nativeGlassBridge.tsx';

const props = defineProps({
  modelValue: { type: [String, Number], required: true },
  options: { type: Array, required: true },
  align: { type: String, default: 'center' },
  over: { type: String, default: undefined }, // 不传即原版 Dropdown Menu（拉伸展开），'center' 为原地变形
  size: { type: String, default: 'md' }
});

const emit = defineEmits(['update:modelValue', 'change']);

const hostRef = ref(null);
let reactRoot = null;

const mapAlign = (a) => {
  if (a === 'right' || a === 'end') return 'end';
  if (a === 'left' || a === 'start') return 'start';
  return 'center';
};

const syncRender = () => {
  if (!reactRoot) return;
  renderNativeDropdown(reactRoot, {
    value: props.modelValue,
    options: props.options,
    align: mapAlign(props.align),
    over: props.over,
    triggerClassName: props.size === 'sm' ? 'h-9 px-4 text-[13px]' : 'h-10 px-5 text-sm',
    onChange: (next) => {
      if (next !== props.modelValue) {
        emit('update:modelValue', next);
        emit('change', next);
      }
    }
  });
};

onMounted(() => {
  if (!hostRef.value) return;
  reactRoot = createNativeRoot(hostRef.value);
  syncRender();
});

watch(() => [props.modelValue, props.options, props.align, props.over, props.size], syncRender, { deep: true });

onBeforeUnmount(() => {
  if (reactRoot) {
    reactRoot.unmount();
    reactRoot = null;
  }
});
</script>
