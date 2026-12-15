<template>
  <div class="xhs-standalone-shell">
    <div class="xhs-top-bar">
      <button class="xhs-back-pill bounce-active" @click="backToChat" title="返回 ooChat">
        <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="15 18 9 12 15 6"></polyline></svg>
        <span>返回 ooChat</span>
      </button>
      <span class="xhs-domain-badge">小红书 · 独立极速版</span>
      <button class="xhs-share-pill bounce-active" @click="copyPageLink" title="复制直达链接">
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
        <span>复制链接</span>
      </button>
    </div>

    <div class="xhs-main-body">
      <Discover
        :standalone-mode="true"
        :initial-moment-id="activeMomentId"
        @open-profile="handleOpenProfile"
        @start-chat="handleStartChat"
        @open-remote-control="handleOpenRemote"
      />
    </div>

    <div v-if="toast" class="xhs-toast">{{ toast }}</div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Discover from '../components/Discover.vue';
import { socket } from '../utils/socket';
import { updateScreenContext } from '../utils/screenContext';

const route = useRoute();
const router = useRouter();
const toast = ref('');

const showToast = (msg) => {
  toast.value = msg;
  setTimeout(() => (toast.value = ''), 2000);
};

const activeMomentId = computed(() => {
  return route.params?.momentId || route.query?.moment || route.query?.id || null;
});

onMounted(() => {
  // 支持子域名跨站登录态同步 (?user=xxx)
  const qUser = route.query?.user;
  if (qUser && !localStorage.getItem('wechat_username')) {
    localStorage.setItem('wechat_username', String(qUser));
  }
  const currentUser = localStorage.getItem('wechat_username');
  if (currentUser && !socket.connected) {
    socket.auth = { username: currentUser };
    socket.connect();
  }
  updateScreenContext({
    page: 'xhs',
    pageTitle: '小红书独立页面',
    momentId: activeMomentId.value ? Number(activeMomentId.value) : null,
    summary: '当前正在浏览小红书独立广场'
  });
});

const backToChat = () => {
  if (window.location.hostname.startsWith('xhs.')) {
    window.location.href = '/';
    return;
  }
  if (window.location.pathname.endsWith('/xhs.html')) {
    window.location.href = './index.html';
    return;
  }
  router.push('/');
};

const copyPageLink = () => {
  const mId = activeMomentId.value;
  const link = mId
    ? `${window.location.origin}/#/xhs/${mId}`
    : `${window.location.origin}/#/xhs`;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(link).then(() => showToast('已复制小红书直达链接'));
  } else {
    showToast(link);
  }
};

const handleOpenProfile = (targetUser) => {
  if (window.location.hostname.startsWith('xhs.') || window.location.pathname.endsWith('/xhs.html')) {
    window.location.href = `/#/?profile=${encodeURIComponent(targetUser)}`;
    return;
  }
  router.push({ path: '/', query: { profile: targetUser } });
};

const handleStartChat = (targetUser, extra) => {
  const mId = extra?.productMoment?.id || '';
  if (window.location.hostname.startsWith('xhs.') || window.location.pathname.endsWith('/xhs.html')) {
    window.location.href = `/#/?chatWith=${encodeURIComponent(targetUser)}&momentId=${mId}`;
    return;
  }
  router.push({ path: '/', query: { chatWith: targetUser, momentId: mId } });
};

const handleOpenRemote = () => {
  backToChat();
};
</script>

<style scoped>
.xhs-standalone-shell {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: var(--app-bg, #f5f5f5);
  overflow: hidden;
}
.xhs-top-bar {
  height: calc(46px + env(safe-area-inset-top, 0px));
  padding: env(safe-area-inset-top, 0px) 14px 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--header-glass, rgba(255, 255, 255, 0.85));
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
  z-index: 60;
  flex-shrink: 0;
}
.xhs-back-pill,
.xhs-share-pill {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 18px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.75);
  color: var(--text-primary, #333);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.xhs-domain-badge {
  font-size: 13px;
  font-weight: 700;
  color: #ff2442;
}
.xhs-main-body {
  position: relative;
  flex: 1;
  overflow: hidden;
}
.xhs-main-body :deep(.xhs-discover-container) {
  position: absolute;
  inset: 0;
}
.xhs-toast {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(0, 0, 0, 0.78);
  color: #fff;
  padding: 10px 20px;
  border-radius: 10px;
  font-size: 13px;
  z-index: 999999;
}
:global([data-theme="dark"]) .xhs-top-bar {
  background: rgba(24, 24, 26, 0.92);
  border-bottom-color: rgba(255, 255, 255, 0.08);
}
:global([data-theme="dark"]) .xhs-back-pill,
:global([data-theme="dark"]) .xhs-share-pill {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.12);
  color: #fff;
}
</style>
