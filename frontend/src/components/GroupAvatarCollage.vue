<template>
  <div
    class="oo-group-collage"
    :class="[`count-${Math.min(4, Math.max(1, displayMembers.length))}`, { 'has-custom': !!avatarUrl }]"
    :style="avatarUrl ? { backgroundImage: `url(${avatarUrl})` } : null"
  >
    <template v-if="!avatarUrl">
      <div
        v-for="(m, idx) in displayMembers"
        :key="(m.username || 'm') + '_' + idx"
        class="oo-collage-cell"
        :style="getCellStyle(m, idx)"
      >
        <span v-if="!m.avatar">{{ getInitial(m) }}</span>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue';
import { resolveMediaUrl } from '../utils/endpoint';
import { groupMembersCache, ensureGroupMembersLoaded } from '../utils/groupAvatarCache';

const props = defineProps({
  groupId: { type: String, required: true },
  groupName: { type: String, default: '群' },
  avatar: { type: String, default: '' },
  members: { type: Array, default: null }
});

const PALETTE = ['#07c160', '#007aff', '#ff9500', '#af52de', '#ff2d55', '#5856d6'];

const avatarUrl = computed(() => (props.avatar ? resolveMediaUrl(props.avatar) : ''));

watch(
  () => props.groupId,
  (gid) => {
    if (gid && !props.avatar && (!props.members || props.members.length === 0)) {
      ensureGroupMembersLoaded(gid);
    }
  },
  { immediate: true }
);

const displayMembers = computed(() => {
  if (Array.isArray(props.members) && props.members.length > 0) {
    return props.members.slice(0, 4);
  }
  const cached = groupMembersCache[props.groupId];
  if (Array.isArray(cached) && cached.length > 0) {
    return cached.slice(0, 4);
  }
  return [{ username: props.groupId, nickname: props.groupName || '群', avatar: '' }];
});

const getInitial = (m) => {
  const s = String(m?.nickname || m?.username || '群').trim();
  return s ? s.charAt(0).toUpperCase() : '群';
};

const getCellStyle = (m, idx) => {
  if (m && m.avatar) {
    return {
      backgroundImage: `url(${resolveMediaUrl(m.avatar)})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    };
  }
  const seed = String(m?.username || m?.nickname || idx);
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return {
    backgroundColor: PALETTE[Math.abs(h) % PALETTE.length]
  };
};
</script>

<style scoped>
.oo-group-collage {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  overflow: hidden;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 1.5px;
  padding: 2px;
  background: rgba(142, 142, 147, 0.18);
  box-sizing: border-box;
}
.oo-group-collage.has-custom {
  display: block;
  padding: 0;
  background-size: cover;
  background-position: center;
}
.oo-group-collage.count-1 {
  grid-template-columns: 1fr;
  grid-template-rows: 1fr;
  padding: 0;
  gap: 0;
}
.oo-collage-cell {
  width: 100%;
  height: 100%;
  border-radius: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  overflow: hidden;
}
.oo-group-collage.count-1 .oo-collage-cell {
  border-radius: inherit;
  font-size: 14px;
}
</style>
