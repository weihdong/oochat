<template>
  <span ref="hostRef" class="native-lg-host lq-switch"></span>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { createNativeRoot, renderNativeSwitch } from '../lib/nativeGlassBridge.tsx';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  color: { type: String, default: undefined },
  size: { type: String, default: 'md' }
});

const emit = defineEmits(['update:modelValue', 'change']);

const hostRef = ref(null);
let reactRoot = null;

const syncRender = () => {
  if (!reactRoot) return;
  renderNativeSwitch(reactRoot, {
    checked: props.modelValue,
    disabled: props.disabled,
    color: props.color,
    size: props.size,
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

watch(() => [props.modelValue, props.disabled, props.color, props.size], syncRender);

onBeforeUnmount(() => {
  if (reactRoot) {
    reactRoot.unmount();
    reactRoot = null;
  }
});
</script>
