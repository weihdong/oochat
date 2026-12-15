<template>
  <div
    class="apple-group-page"
    :style="rootSwipe.swipeStyle.value"
    @touchstart="onRootTouchStart"
    @touchmove="onRootTouchMove"
    @touchend="onRootTouchEnd"
  >
    <!-- 顶部通透悬浮栏：无固定遮罩，内容滚动时可完整通透穿透 -->
    <header class="apple-group-header">
      <div class="apple-group-header-left">
        <NativeGlassButton size="md" label="群聊信息" @click="triggerBack" />
      </div>
      <div class="apple-group-header-right" v-if="groupInfo">
        <NativeGlassButton
          v-if="isEditing"
          size="md"
          label="取消"
          @click="cancelEditing"
        />
        <NativeGlassButton
          size="md"
          :label="isEditing ? '保存' : '编辑'"
          @click="isEditing ? saveGroupProfile() : startEditing()"
        />
      </div>
    </header>

    <!-- 全屏滚动主体 -->
    <div class="apple-group-scroll">
      <div class="apple-group-inner" v-if="groupInfo">
        <!-- 顶部苹果极简群聊概览 Hero -->
        <section class="group-hero-block">
          <div class="group-avatar-collage" :class="'count-' + Math.min(4, (groupInfo.members || []).length || 1)">
            <template v-if="heroMembers.length > 0">
              <div
                v-for="m in heroMembers"
                :key="m.username"
                class="collage-cell"
                :style="getAvatarStyle(m.avatar, m.username)"
              >
                <span v-if="!m.avatar">{{ (m.nickname || m.username || '群').charAt(0).toUpperCase() }}</span>
              </div>
            </template>
            <div v-else class="collage-cell" style="background: #007aff;">群</div>
          </div>

          <h1 class="group-hero-name" v-if="!isEditing">{{ groupInfo.name || '未命名群聊' }}</h1>
          <input
            v-else
            v-model="editForm.name"
            type="text"
            class="group-hero-name-input"
            placeholder="输入群聊名称"
            maxlength="30"
          />
          <p class="group-hero-sub">群聊 · 共 {{ (groupInfo.members || []).length }} 位成员</p>
        </section>

        <!-- 快捷操作胶囊行 -->
        <section class="group-quick-grid">
          <button type="button" class="group-quick-card bounce-active" @click="openInviteModal">
            <span class="quick-icon-wrap is-blue">
              <svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="8.5" cy="7" r="4"></circle>
                <line x1="20" y1="8" x2="20" y2="14"></line>
                <line x1="23" y1="11" x2="17" y2="11"></line>
              </svg>
            </span>
            <span class="quick-label">邀请成员</span>
          </button>

          <button type="button" class="group-quick-card bounce-active" @click="isEditing ? saveGroupProfile() : startEditing()">
            <span class="quick-icon-wrap is-gray">
              <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
              </svg>
            </span>
            <span class="quick-label">{{ isEditing ? '保存资料' : '编辑资料' }}</span>
          </button>
        </section>

        <!-- 群成员分组卡片 -->
        <section class="apple-section-block">
          <div class="apple-section-head">
            <span class="apple-section-title">群成员</span>
            <span class="apple-section-meta">{{ (groupInfo.members || []).length }} 人</span>
          </div>
          <div class="apple-card member-card">
            <div class="member-grid">
              <div
                class="member-cell bounce-active"
                v-for="m in groupInfo.members"
                :key="m.username"
                @click="$emit('open-profile', m.username)"
              >
                <div class="member-avatar" :style="getAvatarStyle(m.avatar, m.username)">
                  <span v-if="!m.avatar">{{ (m.nickname || m.username).charAt(0).toUpperCase() }}</span>
                </div>
                <span class="member-name">{{ m.nickname || m.username }}</span>
              </div>

              <div class="member-cell bounce-active" @click="openInviteModal">
                <div class="member-avatar add-member-circle">
                  <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                  </svg>
                </div>
                <span class="member-name is-accent">邀请</span>
              </div>
            </div>
          </div>
        </section>

        <!-- 群资料分组卡片 -->
        <section class="apple-section-block">
          <div class="apple-section-head">
            <span class="apple-section-title">群聊资料</span>
          </div>
          <div class="apple-card">
            <div class="apple-row">
              <span class="apple-row-label">群聊名称</span>
              <span class="apple-row-value" v-if="!isEditing">{{ groupInfo.name || '未命名群聊' }}</span>
              <input
                v-else
                type="text"
                v-model="editForm.name"
                class="apple-row-input"
                placeholder="请输入群聊名称"
              />
            </div>
            <div class="apple-row is-vertical">
              <span class="apple-row-label">群简介</span>
              <p class="apple-row-desc" v-if="!isEditing">{{ groupInfo.description || '群主很懒，暂未填写群聊简介' }}</p>
              <textarea
                v-else
                v-model="editForm.description"
                class="apple-row-textarea"
                rows="3"
                placeholder="介绍一下这个群聊吧..."
              ></textarea>
            </div>
          </div>
        </section>

        <!-- 退出群聊独立危险操作卡片 -->
        <section class="apple-section-block">
          <div class="apple-card">
            <button type="button" class="apple-danger-btn" @click="exitGroup">
              退出群聊
            </button>
          </div>
        </section>

        <div class="apple-bottom-spacer"></div>
      </div>

      <!-- 载入中占位 -->
      <div v-else class="apple-group-loading">
        <div class="apple-spinner"></div>
        <span>载入群聊信息...</span>
      </div>
    </div>

    <!-- 右侧滑入二级页面：邀请好友加入群聊（与发表动态/发起群聊完全同款右侧滑入动画） -->
    <Transition name="subpage-slide">
      <div
        v-if="showInviteModal"
        class="oo-subpage-shell group-invite-subpage"
        :style="inviteSwipe.swipeStyle.value"
        @touchstart.stop="inviteSwipe.onSwipeStart"
        @touchmove.stop="inviteSwipe.onSwipeMove"
        @touchend.stop="inviteSwipe.onSwipeEnd"
      >
        <header class="oo-subpage-header group-invite-header">
          <NativeGlassButton size="md" label="邀请好友" @click="showInviteModal = false" />
        </header>

        <div class="oo-subpage-scroll group-invite-scroll">
          <div class="oo-subpage-container group-invite-container">
            <div class="invite-search-wrap">
              <LiquidSearchBar
                v-model="inviteSearchQuery"
                placeholder="搜索好友昵称或账号"
                :arrive="false"
                :compact="true"
              />
            </div>

            <div class="apple-section-head" style="padding: 0 4px;">
              <span class="apple-section-title">选择要邀请的好友</span>
              <span class="apple-section-meta" v-if="selectedFriendsToInvite.length > 0">
                已选 {{ selectedFriendsToInvite.length }} 人
              </span>
            </div>

            <div v-if="filteredInvitableFriends.length === 0" class="invite-empty-box">
              {{ invitableFriends.length === 0 ? '所有好友都已在群聊中' : '未找到匹配的好友' }}
            </div>

            <div v-else class="apple-card invite-list-card">
              <div
                v-for="friend in filteredInvitableFriends"
                :key="friend.friendName"
                class="invite-friend-row"
                :class="{ 'is-selected': selectedFriendsToInvite.includes(friend.friendName) }"
                @click="toggleSelectFriend(friend.friendName)"
              >
                <div class="invite-friend-avatar" :style="getAvatarStyle(friend.avatar, friend.friendName)">
                  <span v-if="!friend.avatar">{{ (friend.nickname || friend.friendName).charAt(0).toUpperCase() }}</span>
                </div>
                <div class="invite-friend-info">
                  <div class="invite-friend-name">{{ friend.remark || friend.nickname || friend.friendName }}</div>
                  <div class="invite-friend-id">@{{ friend.friendName }}</div>
                </div>
                <div class="invite-check-circle" :class="{ checked: selectedFriendsToInvite.includes(friend.friendName) }">
                  <svg v-if="selectedFriendsToInvite.includes(friend.friendName)" viewBox="0 0 24 24" width="14" height="14" stroke="#ffffff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>

        <footer class="oo-subpage-footer group-invite-footer">
          <div class="oo-subpage-footer-inner">
            <NativeGlassButton size="lg" label="取消" @click="showInviteModal = false" />
            <NativeGlassButton
              size="lg"
              :label="selectedFriendsToInvite.length ? `发送邀请 (${selectedFriendsToInvite.length})` : '发送邀请'"
              @click="confirmInvite"
            />
          </div>
        </footer>
      </div>
    </Transition>

    <div class="group-toast" v-if="toastMsg">{{ toastMsg }}</div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { registerBackHandler, unregisterBackHandler } from '../utils/screenContext';
import { socket } from '../utils/socket';
import { resolveMediaUrl } from '../utils/endpoint';
import { useSwipeBack } from '../composables/useSwipeBack';
import NativeGlassButton from './NativeGlassButton.vue';
import LiquidSearchBar from './LiquidSearchBar.vue';
import { updateGroupMembersCache } from '../utils/groupAvatarCache';

const props = defineProps({ groupId: String });
const emit = defineEmits(['close', 'open-profile']);

const groupInfo = ref(null);
const isEditing = ref(false);
const editForm = ref({ name: '', description: '' });
const showInviteModal = ref(false);
const friendList = ref([]);
const selectedFriendsToInvite = ref([]);
const inviteSearchQuery = ref('');
const toastMsg = ref('');

const showToast = (msg) => {
  toastMsg.value = msg;
  setTimeout(() => { toastMsg.value = ''; }, 2000);
};

function getFileUrl(url) {
  if (!url || url === 'null' || url === 'undefined') return '';
  return resolveMediaUrl(url);
}

const getAvatarColor = (seed) => {
  const palette = ['#007aff', '#34c759', '#ff9500', '#af52de', '#ff2d55', '#5856d6', '#30b0c7'];
  const s = String(seed || 'g');
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
};

const getAvatarStyle = (avatar, seed) => {
  const url = getFileUrl(avatar);
  if (url) {
    return {
      backgroundImage: `url(${url})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundColor: '#d1d1d6'
    };
  }
  return { backgroundColor: getAvatarColor(seed) };
};

const triggerBack = () => {
  emit('close');
};

const rootSwipe = useSwipeBack(triggerBack);
const inviteSwipe = useSwipeBack(() => { showInviteModal.value = false; });

const onRootTouchStart = (e) => {
  if (showInviteModal.value) return;
  rootSwipe.onSwipeStart(e);
};
const onRootTouchMove = (e) => {
  if (showInviteModal.value) return;
  rootSwipe.onSwipeMove(e);
};
const onRootTouchEnd = (e) => {
  if (showInviteModal.value) return;
  rootSwipe.onSwipeEnd(e);
};

const heroMembers = computed(() => {
  return (groupInfo.value?.members || []).slice(0, 4);
});

const invitableFriends = computed(() => {
  if (!groupInfo.value) return [];
  const memberUsernames = (groupInfo.value.members || []).map(m => m.username);
  return friendList.value.filter(f => !memberUsernames.includes(f.friendName));
});

const filteredInvitableFriends = computed(() => {
  const q = inviteSearchQuery.value.trim().toLowerCase();
  if (!q) return invitableFriends.value;
  return invitableFriends.value.filter(f => {
    const name = `${f.remark || ''} ${f.nickname || ''} ${f.friendName || ''}`.toLowerCase();
    return name.includes(q);
  });
});

const fetchGroupData = () => {
  socket.emit('get_group_profile', props.groupId, (data) => {
    if (!data) return;
    groupInfo.value = data;
    editForm.value = { name: data.name || '', description: data.description || '' };
    if (Array.isArray(data.members)) {
      updateGroupMembersCache(props.groupId, data.members);
    }
  });
};

const handleGroupUpdated = (id) => {
  if (id === props.groupId) fetchGroupData();
};

onMounted(() => {
  fetchGroupData();
  socket.on('group_updated', handleGroupUpdated);
  registerBackHandler('group_profile', () => {
    if (showInviteModal.value) {
      showInviteModal.value = false;
      return true;
    }
    triggerBack();
    return true;
  });
});

onUnmounted(() => {
  socket.off('group_updated', handleGroupUpdated);
  unregisterBackHandler('group_profile');
});

const startEditing = () => {
  if (!groupInfo.value) return;
  editForm.value = {
    name: groupInfo.value.name || '',
    description: groupInfo.value.description || ''
  };
  isEditing.value = true;
};

const cancelEditing = () => {
  isEditing.value = false;
  if (groupInfo.value) {
    editForm.value = {
      name: groupInfo.value.name || '',
      description: groupInfo.value.description || ''
    };
  }
};

const saveGroupProfile = () => {
  const trimmedName = (editForm.value.name || '').trim();
  if (!trimmedName) {
    showToast('群聊名称不能为空');
    return;
  }
  socket.emit(
    'update_group_profile',
    { groupId: props.groupId, name: trimmedName, description: editForm.value.description || '' },
    (res) => {
      if (res && res.success) {
        isEditing.value = false;
        showToast('群资料已更新');
        fetchGroupData();
      } else {
        showToast('保存失败');
      }
    }
  );
};

const openInviteModal = () => {
  inviteSearchQuery.value = '';
  selectedFriendsToInvite.value = [];
  socket.emit('get_friends', (list) => {
    friendList.value = Array.isArray(list) ? list : [];
    showInviteModal.value = true;
  });
};

const toggleSelectFriend = (friendName) => {
  const idx = selectedFriendsToInvite.value.indexOf(friendName);
  if (idx >= 0) selectedFriendsToInvite.value.splice(idx, 1);
  else selectedFriendsToInvite.value.push(friendName);
};

const confirmInvite = () => {
  if (selectedFriendsToInvite.value.length === 0) {
    showToast('请先选择要邀请的好友');
    return;
  }
  socket.emit('invite_to_group', { groupId: props.groupId, members: selectedFriendsToInvite.value }, (res) => {
    if (res && res.success) {
      showInviteModal.value = false;
      showToast('已成功邀请加入群聊');
      fetchGroupData();
    } else {
      showToast('邀请失败');
    }
  });
};

const exitGroup = () => {
  if (confirm('确定要退出该群聊吗？')) {
    socket.emit('leave_group', props.groupId, (res) => {
      if (res && res.success) emit('close');
    });
  }
};
</script>

<style scoped>
/* 苹果极简 + oo网盘风格群聊详情页 */
.apple-group-page {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #f5f5f7;
  color: #1d1d1f;
  will-change: transform;
}
:global([data-theme="dark"]) .apple-group-page {
  background: #121214;
  color: #f5f5f7;
}

/* 顶部悬浮液态玻璃胶囊栏：无背景遮罩，列表完全通透穿过 */
.apple-group-header {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 14px) 18px 10px;
  background: transparent;
  pointer-events: none;
}
.apple-group-header-left,
.apple-group-header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
}

/* 全屏通透滚动区 */
.apple-group-scroll {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  padding-top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 74px);
}
.apple-group-inner {
  max-width: 680px;
  margin: 0 auto;
  padding: 6px 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Hero 群聊头像簇与标题 */
.group-hero-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 6px 0 2px;
}
.group-avatar-collage {
  width: 78px;
  height: 78px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(0, 0, 0, 0.06);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.07);
  padding: 5px;
  display: grid;
  gap: 4px;
  grid-template-columns: repeat(2, 1fr);
  grid-template-rows: repeat(2, 1fr);
  margin-bottom: 14px;
}
.group-avatar-collage.count-1 {
  grid-template-columns: 1fr;
  grid-template-rows: 1fr;
}
:global([data-theme="dark"]) .group-avatar-collage {
  background: #242428;
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.36);
}
.collage-cell {
  width: 100%;
  height: 100%;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  overflow: hidden;
}
.group-avatar-collage.count-1 .collage-cell {
  border-radius: 17px;
  font-size: 26px;
}

.group-hero-name {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #1d1d1f;
  line-height: 1.25;
}
:global([data-theme="dark"]) .group-hero-name {
  color: #f5f5f7;
}
.group-hero-name-input {
  width: min(280px, 82%);
  text-align: center;
  font-size: 20px;
  font-weight: 700;
  color: #007aff;
  background: rgba(0, 122, 255, 0.08);
  border: 1px solid rgba(0, 122, 255, 0.25);
  border-radius: 12px;
  padding: 6px 12px;
  outline: none;
}
.group-hero-sub {
  margin: 5px 0 0;
  font-size: 13px;
  color: #86868b;
}
:global([data-theme="dark"]) .group-hero-sub {
  color: rgba(235, 235, 245, 0.56);
}

/* 快捷操作行 */
.group-quick-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
.group-quick-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 14px 12px;
  border-radius: 16px;
  border: 1px solid rgba(0, 0, 0, 0.045);
  background: #ffffff;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  cursor: pointer;
  color: inherit;
  transition: transform 0.16s ease, background-color 0.16s ease;
}
.group-quick-card:active {
  transform: scale(0.97);
}
:global([data-theme="dark"]) .group-quick-card {
  background: #1c1c1e;
  border-color: rgba(255, 255, 255, 0.06);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
}
.quick-icon-wrap {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.quick-icon-wrap.is-blue {
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
}
.quick-icon-wrap.is-gray {
  background: rgba(142, 142, 147, 0.14);
  color: #636366;
}
:global([data-theme="dark"]) .quick-icon-wrap.is-blue {
  background: rgba(10, 132, 255, 0.22);
  color: #38bdf8;
}
:global([data-theme="dark"]) .quick-icon-wrap.is-gray {
  background: rgba(255, 255, 255, 0.1);
  color: #d1d1d6;
}
.quick-label {
  font-size: 12.5px;
  font-weight: 600;
}

/* 苹果分组卡片 */
.apple-section-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.apple-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 6px;
}
.apple-section-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #86868b;
  letter-spacing: 0.02em;
}
.apple-section-meta {
  font-size: 12px;
  color: #8e8e93;
}
.apple-card {
  background: #ffffff;
  border-radius: 18px;
  border: 1px solid rgba(0, 0, 0, 0.045);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.032);
  overflow: hidden;
}
:global([data-theme="dark"]) .apple-card {
  background: #1c1c1e;
  border-color: rgba(255, 255, 255, 0.06);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28);
}

/* 成员网格 */
.member-card {
  padding: 18px 14px;
}
.member-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(60px, 1fr));
  gap: 16px 10px;
}
.member-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.member-avatar {
  width: 48px;
  height: 48px;
  border-radius: var(--avatar-radius, 50%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 16px;
  font-weight: 600;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.add-member-circle {
  background: rgba(0, 122, 255, 0.08) !important;
  color: #007aff !important;
  border: 1.5px dashed rgba(0, 122, 255, 0.36);
  box-shadow: none;
}
:global([data-theme="dark"]) .add-member-circle {
  background: rgba(10, 132, 255, 0.16) !important;
  color: #38bdf8 !important;
  border-color: rgba(56, 189, 248, 0.4);
}
.member-name {
  font-size: 11.5px;
  color: #3a3a3c;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: center;
}
.member-name.is-accent {
  color: #007aff;
  font-weight: 600;
}
:global([data-theme="dark"]) .member-name {
  color: rgba(235, 235, 245, 0.78);
}
:global([data-theme="dark"]) .member-name.is-accent {
  color: #38bdf8;
}

/* 群聊资料行 */
.apple-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 16px;
  border-bottom: 0.5px solid rgba(60, 60, 67, 0.1);
}
.apple-row:last-child {
  border-bottom: none;
}
:global([data-theme="dark"]) .apple-row {
  border-bottom-color: rgba(255, 255, 255, 0.08);
}
.apple-row.is-vertical {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}
.apple-row-label {
  font-size: 15px;
  font-weight: 500;
  color: #1d1d1f;
  flex-shrink: 0;
}
:global([data-theme="dark"]) .apple-row-label {
  color: #f5f5f7;
}
.apple-row-value {
  font-size: 15px;
  color: #86868b;
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.apple-row-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: #6e6e73;
  white-space: pre-wrap;
}
:global([data-theme="dark"]) .apple-row-desc {
  color: rgba(235, 235, 245, 0.62);
}
.apple-row-input {
  flex: 1;
  text-align: right;
  border: none;
  outline: none;
  background: transparent;
  font-size: 15px;
  color: #007aff;
  font-weight: 500;
}
.apple-row-textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid rgba(0, 122, 255, 0.22);
  border-radius: 12px;
  padding: 10px 12px;
  font-size: 14px;
  line-height: 1.5;
  background: rgba(0, 122, 255, 0.04);
  color: inherit;
  outline: none;
  resize: none;
  font-family: inherit;
}
:global([data-theme="dark"]) .apple-row-textarea {
  background: rgba(255, 255, 255, 0.05);
  border-color: rgba(56, 189, 248, 0.3);
}

/* 退出群聊按钮 */
.apple-danger-btn {
  width: 100%;
  padding: 15px 16px;
  border: none;
  background: transparent;
  color: #ff3b30;
  font-size: 15.5px;
  font-weight: 600;
  text-align: center;
  cursor: pointer;
  transition: background-color 0.16s ease;
}
.apple-danger-btn:active {
  background: rgba(255, 59, 48, 0.08);
}

.apple-bottom-spacer {
  height: calc(76px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
}

/* 加载中 */
.apple-group-loading {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #86868b;
  font-size: 13.5px;
}
.apple-spinner {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2.5px solid rgba(142, 142, 147, 0.25);
  border-top-color: #007aff;
  animation: appleSpin 0.8s linear infinite;
}
@keyframes appleSpin {
  to { transform: rotate(360deg); }
}

/* 右侧滑入二级页面：邀请好友（同分享/发起群聊风格，PC 端完美限位第三栏） */
.group-invite-subpage {
  position: absolute !important;
  inset: 0 !important;
  z-index: 120 !important;
  background: #f5f5f7;
  display: flex;
  flex-direction: column;
}
:global([data-theme="dark"]) .group-invite-subpage {
  background: #121214;
}
.group-invite-header {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  justify-content: center !important;
  padding: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 14px) 18px 10px;
  background: transparent !important;
  pointer-events: none;
}
.group-invite-header > * {
  pointer-events: auto;
}
.group-invite-scroll {
  flex: 1;
  overflow-y: auto;
  padding-top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 74px);
  padding-bottom: calc(96px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
}
.group-invite-container {
  max-width: 620px;
  margin: 0 auto;
  padding: 0 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.invite-search-wrap {
  width: 100%;
}
.invite-empty-box {
  text-align: center;
  padding: 46px 16px;
  font-size: 14px;
  color: #86868b;
}
.invite-list-card {
  border-radius: 18px;
}
.invite-friend-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 15px;
  cursor: pointer;
  border-bottom: 0.5px solid rgba(60, 60, 67, 0.08);
  transition: background-color 0.15s ease;
}
.invite-friend-row:last-child {
  border-bottom: none;
}
.invite-friend-row:active {
  background: rgba(0, 0, 0, 0.04);
}
:global([data-theme="dark"]) .invite-friend-row {
  border-bottom-color: rgba(255, 255, 255, 0.08);
}
:global([data-theme="dark"]) .invite-friend-row:active {
  background: rgba(255, 255, 255, 0.06);
}
.invite-friend-avatar {
  width: 42px;
  height: 42px;
  border-radius: var(--avatar-radius, 50%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 15px;
  font-weight: 600;
  flex-shrink: 0;
  overflow: hidden;
}
.invite-friend-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.invite-friend-name {
  font-size: 15px;
  font-weight: 600;
  color: #1d1d1f;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
:global([data-theme="dark"]) .invite-friend-name {
  color: #f5f5f7;
}
.invite-friend-id {
  font-size: 12px;
  color: #8e8e93;
}
.invite-check-circle {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1.8px solid rgba(142, 142, 147, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.16s ease;
  flex-shrink: 0;
}
.invite-check-circle.checked {
  background: #007aff;
  border-color: #007aff;
}
.group-invite-footer {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 12px 18px calc(14px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
  background: transparent;
  pointer-events: none;
}
.group-invite-footer .oo-subpage-footer-inner {
  display: flex;
  justify-content: center;
  gap: 14px;
  pointer-events: auto;
}

.group-toast {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(28, 28, 30, 0.86);
  color: #ffffff;
  padding: 10px 18px;
  border-radius: 12px;
  font-size: 13.5px;
  font-weight: 500;
  z-index: 9999;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}
</style>
