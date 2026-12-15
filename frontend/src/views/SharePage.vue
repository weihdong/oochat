<template>
  <div class="share-page-wrapper">
    <div class="share-header">
      <button class="share-back-btn bounce-active" @click="goHome">
        <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="15 18 9 12 15 6"></polyline></svg>
        <span>进入 ooChat</span>
      </button>
      <div class="share-brand">oo网盘 · 文件分享</div>
      <div style="width: 82px;"></div>
    </div>

    <div class="share-center-area">
      <div v-if="loading" class="share-card">
        <div class="spinner"></div>
        <p style="color:#888; font-size:14px;">正在解析分享内容...</p>
      </div>

      <div v-else-if="errorMsg" class="share-card">
        <div style="font-size:42px; margin-bottom:10px;">🔗</div>
        <h3 style="margin:0 0 8px;">{{ errorMsg }}</h3>
        <button class="primary-btn" @click="goHome">返回主页</button>
      </div>

      <div v-else-if="needCode" class="share-card">
        <div class="owner-row">
          <div class="owner-avatar">{{ (shareInfo.ownerNickname || shareInfo.owner || 'O').charAt(0).toUpperCase() }}</div>
          <div>
            <div class="owner-name">{{ shareInfo.ownerNickname || shareInfo.owner }} 的分享</div>
            <div class="share-sub">{{ shareInfo.title }}</div>
          </div>
        </div>
        <div class="pwd-box">
          <input v-model="extractPwd" placeholder="请输入 4 位提取码" maxlength="10" @keydown.enter="fetchShare(true)" />
          <button class="primary-btn" @click="fetchShare(true)">提取文件</button>
        </div>
      </div>

      <div v-else class="share-card share-detail-card">
        <div class="owner-row">
          <div class="owner-avatar">{{ (shareInfo.ownerNickname || shareInfo.owner || 'O').charAt(0).toUpperCase() }}</div>
          <div style="flex:1; min-width:0;">
            <div class="owner-name">{{ shareInfo.ownerNickname || shareInfo.owner }} 分享了文件</div>
            <div class="share-sub">{{ shareInfo.title }} · {{ shareInfo.views || 1 }} 次浏览</div>
          </div>
        </div>

        <div class="share-items-list">
          <div class="share-file-row" v-for="item in shareInfo.items" :key="item.relPath">
            <div class="file-badge">{{ getExtBadge(item.name, item.isDir) }}</div>
            <div class="file-meta-col">
              <div class="file-title">{{ item.name }}</div>
              <div class="file-size">{{ item.formattedSize }}</div>
            </div>
            <button v-if="!item.isDir" class="dl-btn bounce-active" @click="downloadItem(item)">极速下载</button>
          </div>
        </div>

        <div class="share-actions-bar">
          <button class="secondary-btn bounce-active" @click="saveToMyDrive" :disabled="saving">
            {{ saving ? '转存中...' : '📥 转存到我的 oo网盘' }}
          </button>
          <button class="primary-btn bounce-active" v-if="shareInfo.items?.length === 1 && !shareInfo.items[0].isDir" @click="downloadItem(shareInfo.items[0])">
            ⚡ 立即下载
          </button>
        </div>
      </div>
    </div>

    <div v-if="toast" class="share-toast">{{ toast }}</div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getApiBase, probeFastestEndpoint, resolveDownloadUrl } from '../utils/endpoint';

const route = useRoute();
const router = useRouter();
const loading = ref(true);
const errorMsg = ref('');
const needCode = ref(false);
const extractPwd = ref('');
const shareInfo = ref({});
const saving = ref(false);
const toast = ref('');

const showToast = (msg) => {
  toast.value = msg;
  setTimeout(() => (toast.value = ''), 2200);
};

const getExtBadge = (name, isDir) => {
  if (isDir) return '📁';
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') return '📕';
  if (['ppt', 'pptx'].includes(ext)) return '📊';
  if (['doc', 'docx'].includes(ext)) return '📘';
  if (['xls', 'xlsx'].includes(ext)) return '📗';
  if (['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext)) return '🎬';
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return '🖼️';
  return '📄';
};

const fetchShare = async (isSubmitPwd = false) => {
  const code = route.params.code;
  if (!code) {
    errorMsg.value = '分享口令无效';
    loading.value = false;
    return;
  }
  await probeFastestEndpoint();
  try {
    const res = await fetch(`${getApiBase()}/api/v3/share/${encodeURIComponent(code)}?pwd=${encodeURIComponent(extractPwd.value || '')}`);
    const data = await res.json();
    loading.value = false;
    if (!data.success) {
      errorMsg.value = data.error || '分享不存在或已过期';
      return;
    }
    shareInfo.value = data;
    needCode.value = !!data.needCode;
    if (isSubmitPwd && data.needCode) {
      showToast('提取码不正确');
    }
  } catch (e) {
    loading.value = false;
    errorMsg.value = '网络异常，请稍后重试';
  }
};

const downloadItem = (item) => {
  const dlUrl = resolveDownloadUrl(item.url, item.name);
  const a = document.createElement('a');
  a.href = dlUrl;
  a.download = item.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast('已触发极速下载');
};

const saveToMyDrive = async () => {
  const username = localStorage.getItem('wechat_username');
  if (!username) {
    showToast('请先登录 ooChat 后再转存');
    setTimeout(() => router.push('/login'), 900);
    return;
  }
  saving.value = true;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/share/${encodeURIComponent(route.params.code)}/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`已成功转存 ${data.savedCount} 项到 oo网盘`);
    } else {
      showToast(data.error || '转存失败');
    }
  } catch (_) {
    showToast('转存请求失败');
  } finally {
    saving.value = false;
  }
};

const goHome = () => router.push('/');

onMounted(() => fetchShare(false));
</script>

<style scoped>
.share-page-wrapper {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: var(--app-bg, #f2f5f9);
  color: var(--text-primary, #222);
}
.share-header {
  height: calc(56px + env(safe-area-inset-top, 0px));
  padding: env(safe-area-inset-top, 0px) 16px 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(255, 255, 255, 0.85);
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}
.share-back-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  background: rgba(0, 0, 0, 0.05);
  border: none;
  padding: 6px 12px;
  border-radius: 18px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.share-brand {
  font-size: 15px;
  font-weight: 700;
  color: #06a7ff;
}
.share-center-area {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.share-card {
  width: 100%;
  max-width: 460px;
  background: #ffffff;
  border-radius: 22px;
  padding: 26px;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.08);
  text-align: center;
}
.share-detail-card {
  text-align: left;
}
.owner-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 16px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
  margin-bottom: 16px;
}
.owner-avatar {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: linear-gradient(135deg, #06a7ff, #1890ff);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 700;
}
.owner-name {
  font-size: 15px;
  font-weight: 700;
}
.share-sub {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pwd-box {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}
.pwd-box input {
  flex: 1;
  border: 1px solid #d9e1ea;
  border-radius: 12px;
  padding: 10px 14px;
  outline: none;
  font-size: 14px;
}
.share-items-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 44vh;
  overflow-y: auto;
  margin-bottom: 20px;
}
.share-file-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 14px;
  background: #f7f9fc;
}
.file-badge {
  font-size: 24px;
}
.file-meta-col {
  flex: 1;
  min-width: 0;
}
.file-title {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.file-size {
  font-size: 12px;
  color: #888;
}
.dl-btn {
  padding: 6px 12px;
  border-radius: 16px;
  border: none;
  background: rgba(6, 167, 255, 0.12);
  color: #06a7ff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.share-actions-bar {
  display: flex;
  gap: 10px;
}
.primary-btn {
  flex: 1;
  padding: 12px 16px;
  border-radius: 14px;
  border: none;
  background: linear-gradient(135deg, #06a7ff, #007aff);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.secondary-btn {
  flex: 1;
  padding: 12px 16px;
  border-radius: 14px;
  border: 1px solid rgba(6, 167, 255, 0.35);
  background: rgba(6, 167, 255, 0.08);
  color: #007aff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.spinner {
  width: 32px;
  height: 32px;
  margin: 0 auto 12px;
  border: 3px solid rgba(6, 167, 255, 0.2);
  border-top-color: #06a7ff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.share-toast {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(0, 0, 0, 0.8);
  color: #fff;
  padding: 10px 20px;
  border-radius: 10px;
  font-size: 13px;
  z-index: 99999;
}
:global([data-theme="dark"]) .share-header {
  background: rgba(24, 24, 26, 0.9);
}
:global([data-theme="dark"]) .share-card {
  background: #1c1c1e;
}
:global([data-theme="dark"]) .share-file-row {
  background: rgba(255, 255, 255, 0.06);
}
</style>
