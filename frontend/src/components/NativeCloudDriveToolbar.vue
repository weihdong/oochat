<template>
  <div ref="hostRef" class="native-lg-host is-block"></div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { createNativeRoot, renderNativeDriveToolbar } from '../lib/nativeGlassBridge.tsx';

const props = defineProps({
  sortMode: { type: String, default: 'time' },
  category: { type: String, default: 'all' },
  isManageMode: { type: Boolean, default: false },
  selectedCount: { type: Number, default: 0 }
});

const emit = defineEmits([
  'new-folder',
  'upload',
  'sort-change',
  'category-change',
  'download-selected',
  'share-selected',
  'delete-selected',
  'cancel-manage'
]);

const hostRef = ref(null);
let reactRoot = null;

const syncRender = () => {
  if (!reactRoot) return;
  renderNativeDriveToolbar(reactRoot, {
    sortMode: props.sortMode,
    category: props.category,
    isManageMode: props.isManageMode,
    selectedCount: props.selectedCount,
    onNewFolder: () => emit('new-folder'),
    onUpload: () => emit('upload'),
    onSortChange: (m) => emit('sort-change', m),
    onCategoryChange: (c) => emit('category-change', c),
    onDownloadSelected: () => emit('download-selected'),
    onShareSelected: () => emit('share-selected'),
    onDeleteSelected: () => emit('delete-selected'),
    onCancelManage: () => emit('cancel-manage')
  });
};

onMounted(() => {
  if (!hostRef.value) return;
  reactRoot = createNativeRoot(hostRef.value);
  syncRender();
});

watch(() => [props.sortMode, props.category, props.isManageMode, props.selectedCount], syncRender);

onBeforeUnmount(() => {
  if (reactRoot) {
    reactRoot.unmount();
    reactRoot = null;
  }
});
</script>
