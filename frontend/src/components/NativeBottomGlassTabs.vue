<template>
  <div
    ref="hostRef"
    class="native-lg-host native-bottom-tabs-host"
    @touchstart.stop
    @touchmove.stop
    @touchend.stop
    @contextmenu.prevent
  ></div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { createNativeRoot, renderNativeBottomTabs } from '../lib/nativeGlassBridge';

const props = defineProps({
  modelValue: { type: String, default: 'chat' },
  totalUnread: { type: Number, default: 0 },
  pendingRequestsCount: { type: Number, default: 0 }
});

const emit = defineEmits(['update:modelValue', 'change']);
const hostRef = ref(null);
let reactRoot = null;

const syncRender = () => {
  if (!reactRoot) return;
  renderNativeBottomTabs(reactRoot, {
    value: props.modelValue,
    totalUnread: props.totalUnread,
    pendingRequestsCount: props.pendingRequestsCount,
    onChange: (next) => {
      emit('update:modelValue', next);
      emit('change', next);
    }
  });
};

onMounted(() => {
  if (!hostRef.value) return;
  reactRoot = createNativeRoot(hostRef.value);
  syncRender();
});

watch(() => [props.modelValue, props.totalUnread, props.pendingRequestsCount], syncRender);

onBeforeUnmount(() => {
  if (reactRoot) {
    const r = reactRoot;
    reactRoot = null;
    queueMicrotask(() => {
      try { r.unmount(); } catch (_) {}
    });
  }
});
</script>

<style scoped>
.native-bottom-tabs-host {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
}
</style>
