<template>
  <div class="contacts-layout-split" :style="glassThemeStyle">
    <div class="chat-list-panel" ref="scrollContainer">
      <div class="list-header-wrapper desktop-only">
        <div class="search-bar">
          <LiquidSearchBar
            v-model="localSearchQuery"
            placeholder="搜索添加新朋友"
            :arrive="false"
            :compact="true"
            @input="onSearch"
          />
        </div>
      </div>
      
      <div class="scroll-list-area custom-theme-bg" ref="listArea" @scroll="handleScrollEffect">
        <div v-if="localSearchQuery && !showMobileSearch" class="search-results-box">
          <div class="section-title">搜索结果</div>
          <div v-if="contactSearchResults.length === 0" class="empty-text">未找到该用户</div>
          <div class="list-item" v-for="user in contactSearchResults" :key="user.username" @click="$emit('open-profile', user.username)">
            <div class="item-avatar" :style="{ backgroundImage: user.avatar ? `url(${getFileUrl(user.avatar)})` : 'none', backgroundSize: 'cover', backgroundColor: '#888'}">
              <span v-if="!user.avatar">{{ user.nickname ? user.nickname.charAt(0).toUpperCase() : user.username.charAt(0).toUpperCase() }}</span>
            </div>
            <div class="item-info" style="display:flex; justify-content:space-between; align-items:center;">
              <span class="name">{{ user.nickname || user.username }}</span>
              <div v-if="user.username && user.username.startsWith('app_')" style="display:flex; gap:6px;">
                <button class="mp-plain-btn is-collect" @click.stop="$emit('toggle-collect-app', user)">
                  {{ Array.isArray(collectedApps) && collectedApps.includes(user.username) ? '取消收藏' : '收藏' }}
                </button>
                <button class="mp-plain-btn is-enter" @click.stop="$emit('open-chat', { id: user.username, name: user.nickname || user.username, isGroup: false })">
                  进入
                </button>
              </div>
              <span v-else-if="user.isFriend" class="tag-text">已添加</span>
              <span v-else-if="user.isPending" class="tag-text">待通过</span>
              <button v-else class="small-btn" @click.stop="$emit('send-friend-req', user.username)">添加</button>
            </div>
          </div>
        </div>

        <template v-if="!localSearchQuery">
          <div id="index-↑">
            <div class="list-item" @click="$emit('open-scanner')" style="border-bottom: 1px solid var(--border-color);">
              <div class="item-avatar border-avatar" style="background: var(--sidebar-bg, #fff); color: var(--text-primary, #333);">
                 <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"></path></svg>
              </div>
              <div class="item-info"><div class="item-header"><span class="name">扫一扫</span></div></div>
            </div>
            <div class="list-item" @click="$emit('show-group-modal')" style="border-bottom: 1px solid var(--border-color);">
              <div class="item-avatar border-avatar" style="background: var(--sidebar-bg, #fff); color: var(--text-primary, #333);">
                 <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
              </div>
              <div class="item-info"><div class="item-header"><span class="name">发起群聊</span></div></div>
            </div>
            <div class="list-item" @click="$emit('open-mini-program-store')" style="border-bottom: 1px solid var(--border-color);">
              <div class="item-avatar border-avatar" style="background: var(--sidebar-bg, #fff); color: var(--text-primary, #333);">
                 <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="4"></circle><line x1="12" y1="2" x2="12" y2="6"></line><line x1="12" y1="18" x2="12" y2="22"></line><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line><line x1="2" y1="12" x2="6" y2="12"></line><line x1="18" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line></svg>
              </div>
              <div class="item-info"><div class="item-header"><span class="name">小程序</span></div></div>
            </div>
            <div class="list-item" @click="$emit('open-cloud-drive')" style="border-bottom: 1px solid var(--border-color);">
              <div class="item-avatar border-avatar" style="background: var(--sidebar-bg, #fff); color: var(--text-primary, #333);">
                 <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a5 5 0 0 1-.5-9.97A6 6 0 0 1 20 11.5a4 4 0 0 1-2.5 7.5z"></path><circle cx="11.5" cy="14" r="1.5"></circle><circle cx="15" cy="14" r="1.5"></circle></svg>
              </div>
              <div class="item-info"><div class="item-header"><span class="name">oo网盘</span></div></div>
            </div>
            <div class="list-item" @click="$emit('open-oo-mail')" style="border-bottom: 1px solid var(--border-color);">
              <div class="item-avatar border-avatar" style="background: var(--sidebar-bg, #fff); color: var(--text-primary, #333);">
                 <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"></rect><polyline points="3.5 7 12 13 20.5 7"></polyline></svg>
              </div>
              <div class="item-info"><div class="item-header"><span class="name">oo邮箱</span></div></div>
            </div>
          </div>
          
          <div v-if="pendingRequests.length > 0" class="new-friends-box">
            <div class="section-title">验证请求</div>
            <div class="list-item" v-for="req in pendingRequests" :key="req.id">
              <div class="item-avatar pointer" style="background:#ff9800;" @click="$emit('open-profile', req.sender)">{{ req.sender.charAt(0).toUpperCase() }}</div>
              <div class="item-info" style="display:flex; justify-content:space-between; align-items:center;">
                <span class="name pointer" @click="$emit('open-profile', req.sender)">{{ req.sender }}</span>
                <div style="display:flex; gap:5px;">
                  <button class="small-btn accept-btn" @click="$emit('handle-req', req.id, req.sender, 'accept')">同意</button>
                  <button class="small-btn reject-btn" @click="$emit('handle-req', req.id, req.sender, 'reject')">拒绝</button>
                </div>
              </div>
            </div>
          </div>

          <div v-if="starredFriends.length > 0" id="index-☆">
            <div class="section-title">星标朋友</div>
            <div class="list-item" v-for="friend in starredFriends" :key="'s-'+friend.friendName" :class="{'active-contact-item': activeProfileUser === friend.friendName}" @click="$emit('open-profile', friend.friendName)">
              <div class="item-avatar" :style="{ backgroundImage: friend.avatar ? `url(${getFileUrl(friend.avatar)})` : 'none', backgroundSize: 'cover', backgroundColor: '#1890ff'}">
                <span v-if="!friend.avatar">{{ friend.nickname ? friend.nickname.charAt(0).toUpperCase() : friend.friendName.charAt(0).toUpperCase() }}</span>
                <div class="online-indicator" v-if="onlineUsersList && onlineUsersList.includes(friend.friendName)"></div>
              </div>
              <div class="item-info" style="display:flex; justify-content:space-between; align-items:center;">
                <span class="name">{{ friend.remark ? `${friend.remark}(${friend.nickname || friend.friendName})` : (friend.nickname || friend.friendName) }}</span>
                <span class="star-icon on" @click.stop="toggleStar(friend.friendName)" title="取消星标">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><polygon points="12 2.5 14.9 8.4 21.4 9.3 16.7 13.9 17.8 20.4 12 17.3 6.2 20.4 7.3 13.9 2.6 9.3 9.1 8.4 12 2.5"></polygon></svg>
                </span>
              </div>
            </div>
          </div>

          <div v-if="localCollectedApps.length > 0">
              <div class="section-title">小程序</div>
              <div class="list-item" v-for="app in localCollectedApps" :key="app.username" @click="$emit('open-chat', {id: app.username, name: app.nickname, isGroup: false})">
                  <div class="item-avatar" :style="{ backgroundImage: app.avatar ? `url(${getFileUrl(app.avatar)})` : 'none', backgroundSize: 'cover', backgroundColor: '#1890ff'}">
                     <span v-if="!app.avatar">{{ app.nickname.charAt(0).toUpperCase() }}</span>
                  </div>
                  <div class="item-info" style="display:flex; justify-content:space-between; align-items:center;">
                     <span class="name">{{ app.nickname }}</span>
                     <span class="star-icon on" @click.stop="$emit('toggle-collect-app', app)" title="取消收藏">
                       <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><polygon points="12 2.5 14.9 8.4 21.4 9.3 16.7 13.9 17.8 20.4 12 17.3 6.2 20.4 7.3 13.9 2.6 9.3 9.1 8.4 12 2.5"></polygon></svg>
                     </span>
                  </div>
              </div>
          </div>

          <div v-if="myGroups.length > 0">
            <div class="section-title">群聊</div>
            <div class="list-item" v-for="g in myGroups" :key="g.id" @click="$emit('open-chat', g)">
              <div class="item-avatar" style="background: transparent; overflow: hidden;">
                <GroupAvatarCollage :group-id="g.id" :group-name="g.name" :avatar="g.avatar || ''" />
              </div>
              <div class="item-info"><div class="item-header"><span class="name">{{ g.name }}</span></div></div>
            </div>
          </div>

          <div v-for="(group, letter) in groupedNormalFriends" :key="letter" :id="'index-' + letter">
            <div class="section-title">{{ letter }}</div>
            <div class="list-item" v-for="friend in group" :key="'n-'+friend.friendName" :class="{'active-contact-item': activeProfileUser === friend.friendName}" @click="$emit('open-profile', friend.friendName)">
              <div class="item-avatar" :style="{ backgroundImage: friend.avatar ? `url(${getFileUrl(friend.avatar)})` : 'none', backgroundSize: 'cover', backgroundColor: '#1890ff'}">
                <span v-if="!friend.avatar">{{ friend.nickname ? friend.nickname.charAt(0).toUpperCase() : friend.friendName.charAt(0).toUpperCase() }}</span>
                <div class="online-indicator" v-if="onlineUsersList && onlineUsersList.includes(friend.friendName)"></div>
              </div>
              <div class="item-info" style="display:flex; justify-content:space-between; align-items:center;">
                <span class="name">{{ friend.remark ? `${friend.remark}(${friend.nickname || friend.friendName})` : (friend.nickname || friend.friendName) }}</span>
                <span class="star-icon off" @click.stop="toggleStar(friend.friendName)" title="设为星标">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><polygon points="12 2.5 14.9 8.4 21.4 9.3 16.7 13.9 17.8 20.4 12 17.3 6.2 20.4 7.3 13.9 2.6 9.3 9.1 8.4 12 2.5"></polygon></svg>
                </span>
              </div>
            </div>
          </div>
        </template>
      </div>

      <div class="alphabet-sidebar" ref="alphaSidebar" v-show="!localSearchQuery"
           @touchstart.prevent="onAlphaTouchStart" 
           @touchmove.prevent="onAlphaTouchMove" 
           @touchend="onAlphaTouchEnd">
        <div class="alpha-item" v-for="item in alphabetList" :key="item" :data-letter="item" :class="{'active-alpha': activeLetter === item}">
          {{ item }}
        </div>
      </div>
      <div class="alpha-toast" v-show="isSlidingAlpha">{{ activeLetter }}</div>
    </div>

    <ChatWindow 
      class="desktop-only-chat desktop-only" 
      v-if="!isMobile && activeChatTarget" 
      :targetId="activeChatTarget" 
      :targetName="activeChatName" 
      :isGroup="activeChatTarget.startsWith('group_')" 
      :onlineUsersList="onlineUsersList" 
      :isTyping="typingStatus ? typingStatus[activeChatTarget] : false" 
      :initialUnreadCount="currentUnreadCount || 0" 
      :productMoment="activeChatProductMoment" 
      :isTemp="isCurrentChatTemp" 
      @back="$emit('back-to-list')" 
      @open-profile="$emit('open-profile', $event)" 
      @message-sent="$emit('message-sent', $event)" 
      @open-chat="$emit('open-chat', $event)" 
      @open-moment="$emit('open-moment', $event)" 
    />
    <div class="chat-main-panel placeholder-welcome desktop-only" v-else-if="!isMobile">
      <svg viewBox="0 0 24 24" width="80" height="80" stroke="#d9d9d9" stroke-width="1" fill="none">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
        <circle cx="9" cy="7" r="4"></circle>
        <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
        <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
      </svg>
      <h2>联系人管理</h2>
      <p>选择联系人查看详情，或在此管理你的社交圈。</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch, defineAsyncComponent } from 'vue';
import { socket } from '../utils/socket';
import { resolveMediaUrl } from '../utils/endpoint';
import LiquidSearchBar from './LiquidSearchBar.vue';
import GroupAvatarCollage from './GroupAvatarCollage.vue';
const ChatWindow = defineAsyncComponent(() => import('./ChatWindow.vue'));

const props = defineProps([
  'currentUser', 'friendList', 'pendingRequests', 'contactSearchResults', 
  'showMobileSearch', 'isMobile', 'chatSessions', 'collectedApps', 'onlineUsersList',
  'activeChatTarget', 'activeChatName', 'activeChatProductMoment', 'isCurrentChatTemp',
  'currentUnreadCount', 'typingStatus', 'activeProfileUser'
]);
const emit = defineEmits([
  'open-profile', 'open-chat', 'show-group-modal', 'show-mini-program-modal',
  'open-mini-program-store', 'toggle-collect-app', 'search-contact', 'send-friend-req',
  'handle-req', 'open-cloud-drive', 'open-oo-mail', 'open-scanner', 'back-to-list', 'message-sent', 'open-moment'
]);

function getFileUrl(url) { 
  if (!url || url === 'null' || url === 'undefined') return '';
  return resolveMediaUrl(url); 
}

// ================= 主题颜色全局绑定修复及浅色自适应 =================
const isDarkMode = ref(typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') === 'dark' : false);
const currentThemeColor = ref(typeof localStorage !== 'undefined' ? localStorage.getItem('wechat_color_theme') || 'default' : 'default');

const glassThemeStyle = computed(() => {
    let rgb = '245, 245, 245'; // 默认较浅背景
    let themeColorHex = '#07c160'; // 默认微信绿
    
    if (isDarkMode.value) {
        rgb = '17, 17, 17';
        if (currentThemeColor.value === 'pink') themeColorHex = '#ffb4d0';
        else if (currentThemeColor.value === 'yellow') themeColorHex = '#ffe164';
        else if (currentThemeColor.value === 'blue') themeColorHex = '#96d2ff';
        else if (currentThemeColor.value.startsWith('#')) themeColorHex = currentThemeColor.value;
    } else {
        if (currentThemeColor.value === 'pink') { rgb = '255, 235, 242'; themeColorHex = '#ffb4d0'; }
        else if (currentThemeColor.value === 'yellow') { rgb = '255, 250, 220'; themeColorHex = '#ffe164'; }
        else if (currentThemeColor.value === 'blue') { rgb = '235, 248, 255'; themeColorHex = '#96d2ff'; }
        else if (currentThemeColor.value.startsWith('#')) {
            themeColorHex = currentThemeColor.value;
            // 为自定义 Hex 颜色混合 85% 的白色，生成柔和的底色
            let r = parseInt(themeColorHex.slice(1, 3), 16);
            let g = parseInt(themeColorHex.slice(3, 5), 16);
            let b = parseInt(themeColorHex.slice(5, 7), 16);
            r = Math.round(r + (255 - r) * 0.85);
            g = Math.round(g + (255 - g) * 0.85);
            b = Math.round(b + (255 - b) * 0.85);
            rgb = `${r}, ${g}, ${b}`;
        }
    }

    return { 
        '--theme-rgb': rgb, 
        '--theme-color': themeColorHex,
        'background-color': `rgba(${rgb}, 1)` 
    };
});

onMounted(() => {
    window.addEventListener('color-changed', (e) => currentThemeColor.value = e.detail);
    window.addEventListener('theme-changed', (e) => isDarkMode.value = (e.detail === 'dark'));
    socket.emit('get_starred_friends', (data) => { if (data) starredContacts.value = data; });
});
// =======================================================

const localSearchQuery = ref('');
const onSearch = () => emit('search-contact', localSearchQuery.value);

const myGroups = computed(() => {
    if (!props.chatSessions) return [];
    return props.chatSessions.filter(s => s.isGroup);
});

const localCollectedApps = ref([]);
let lastCollectedIdsStr = '';
watch(() => props.collectedApps, (newIds) => {
    if (!newIds) return;
    const idsStr = Array.isArray(newIds) ? newIds.join(',') : '';
    if (idsStr === lastCollectedIdsStr) return;
    lastCollectedIdsStr = idsStr;
    const list = [];
    newIds.forEach(id => {
        const cacheStr = localStorage.getItem(`profile_cache_${id}`);
        let cache = {};
        try { cache = cacheStr ? JSON.parse(cacheStr) : {}; } catch(e) {}
        const appObj = { username: id, nickname: cache.nickname || id, avatar: cache.avatar };
        list.push(appObj);
        if (!cache.nickname || appObj.nickname === id) {
            socket.emit('get_profile', id, (data) => {
                if (data) {
                    localStorage.setItem(`profile_cache_${id}`, JSON.stringify(data));
                    const target = localCollectedApps.value.find(a => a.username === id);
                    if (target) { target.nickname = data.nickname; target.avatar = data.avatar; }
                }
            });
        }
    });
    localCollectedApps.value = list;
}, { immediate: true });

const starredContacts = ref([]);
const starredFriends = computed(() => props.friendList.filter(f => starredContacts.value.includes(f.friendName)));
const normalFriends = computed(() => props.friendList.filter(f => !starredContacts.value.includes(f.friendName)));

const letterCache = new Map();
const getFirstLetter = (str) => {
  if (!str || str.trim() === '') return '#';
  const char = str.trim().charAt(0);
  if (letterCache.has(char)) return letterCache.get(char);
  let result = '#';
  if (/[a-zA-Z]/.test(char)) {
    result = char.toUpperCase();
  } else if (/[\u4e00-\u9fa5]/.test(char)) {
    const letters = "ABCDEFGHJKLMNOPQRSTWXYZ".split('');
    const zh = "阿八嚓哒妸发噶哈击喀垃妈拿哦啪期然撒塌挖昔压匝".split('');
    for (let i = 0; i < zh.length; i++) {
      if (char.localeCompare(zh[i], 'zh-CN') >= 0) { result = letters[i]; } else { break; }
    }
  }
  letterCache.set(char, result);
  return result;
};

const groupedNormalFriends = computed(() => {
  const groups = {};
  normalFriends.value.forEach(friend => {
    const name = friend.nickname || friend.friendName;
    const letter = getFirstLetter(name);
    if (!groups[letter]) groups[letter] = [];
    groups[letter].push(friend);
  });
  
  const sortedKeys = Object.keys(groups).sort((a, b) => {
    if (a === '#') return 1; 
    if (b === '#') return -1;
    return a.localeCompare(b);
  });
  
  const sortedGroups = {};
  sortedKeys.forEach(k => sortedGroups[k] = groups[k]);
  return sortedGroups;
});

const toggleStar = (username) => {
  if (starredContacts.value.includes(username)) starredContacts.value = starredContacts.value.filter(u => u !== username);
  else starredContacts.value.push(username);
  socket.emit('update_starred_friends', starredContacts.value);
};

const alphabetList = computed(() => {
  const letters = ['↑', '☆'];
  Object.keys(groupedNormalFriends.value).forEach(l => letters.push(l));
  return letters;
});

const listArea = ref(null);
const activeLetter = ref('↑');
const isSlidingAlpha = ref(false);

const scrollToLetter = (letter) => {
  if (!listArea.value) return;
  activeLetter.value = letter;
  const targetId = 'index-' + letter;
  const el = document.getElementById(targetId);
  if (el) { listArea.value.scrollTo({ top: el.offsetTop, behavior: 'auto' }); } 
  else if (letter === '↑') { listArea.value.scrollTo({ top: 0, behavior: 'auto' }); }
};

const alphaSidebar = ref(null);

const applyWaveEffect = (activeIndex) => {
    if (!alphaSidebar.value) return;
    const items = alphaSidebar.value.querySelectorAll('.alpha-item');
    items.forEach((item, index) => {
        const diff = Math.abs(index - activeIndex);
        let scale = 1;
        let translateX = 0;
        if (diff === 0) {
            scale = 1.8;
            translateX = -20;
        } else if (diff === 1) {
            scale = 1.3;
            translateX = -10;
        } else if (diff === 2) {
            scale = 1.1;
            translateX = -5;
        }
        item.style.transform = `scale(${scale}) translateX(${translateX}px)`;
        item.style.transition = 'transform 0.1s ease-out';
        item.style.zIndex = diff === 0 ? 10 : 1;
    });
};

const resetWaveEffect = () => {
    if (!alphaSidebar.value) return;
    const items = alphaSidebar.value.querySelectorAll('.alpha-item');
    items.forEach(item => {
        item.style.transform = '';
        item.style.zIndex = '';
    });
};

const getLetterByTouch = (e) => {
  const touch = e.touches[0];
  if (!alphaSidebar.value) return null;
  const rect = alphaSidebar.value.getBoundingClientRect();
  const totalHeight = rect.height;
  const list = alphabetList.value;
  const itemHeight = totalHeight / list.length;
  let index = Math.floor((touch.clientY - rect.top) / itemHeight);
  if (index < 0) index = 0;
  if (index >= list.length) index = list.length - 1;
  return { letter: list[index], index };
};

const onAlphaTouchStart = (e) => { 
    isSlidingAlpha.value = true; 
    const result = getLetterByTouch(e); 
    if (result) {
        scrollToLetter(result.letter);
        applyWaveEffect(result.index);
    }
};

const onAlphaTouchMove = (e) => { 
    if (!isSlidingAlpha.value) return; 
    const result = getLetterByTouch(e); 
    if (result) {
        if (result.letter !== activeLetter.value) {
            scrollToLetter(result.letter);
        }
        applyWaveEffect(result.index);
    }
};

const onAlphaTouchEnd = () => { 
    isSlidingAlpha.value = false; 
    resetWaveEffect();
};

// ================= 精准双向联动 =================
let ticking = false;
const handleScrollEffect = (e) => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
        const container = e.target;
        const scrollTop = container.scrollTop;
        
        // 1. A-Z 侧边栏精准双向联动
        if (!isSlidingAlpha.value) {
            const headers = Array.from(container.querySelectorAll('[id^="index-"]'));
            let currentActive = '↑';
            for (let i = 0; i < headers.length; i++) {
                const header = headers[i];
                const relativeTop = header.offsetTop - scrollTop;
                // 只要标题到了距离顶部 150px 以内，就算进入了该字母的区域
                if (relativeTop <= 150) { 
                    currentActive = header.id.replace('index-', '');
                } else {
                    break;
                }
            }
            if (currentActive !== activeLetter.value) {
                activeLetter.value = currentActive;
            }
        }
        
        ticking = false;
    });
};
// ===================================================================

</script>

<style scoped>
/* 全局页面底色通过 .contacts-layout-split 接管，透明度给滚动区留呼吸感 */
.contacts-layout-split { display: flex; flex-direction: row; width: 100%; height: 100%; transition: background-color 0.3s;}
.chat-list-panel { width: 320px; flex-shrink: 0; display: flex; flex-direction: column; position: relative; background: rgba(var(--theme-rgb), 0.05); border-right: 1px solid rgba(0,0,0,0.05);}
.list-header-wrapper { position: absolute; top: 0; left: 0; right: 0; height: 60px; padding: 0 12px; display: flex; align-items: center; border-bottom: none !important; background: transparent !important; z-index: 30; pointer-events: none; flex-shrink: 0; }
.search-bar { flex: 1; display: flex; gap: 8px; pointer-events: auto; }
.search-bar input { flex: 1; padding: 6px 14px; border: 1px solid rgba(0,0,0,0.1); border-radius: 20px; background: rgba(255,255,255,0.4); color: var(--text-primary); outline: none; font-size: 12px; transition: background 0.3s;}
.scroll-list-area { flex: 1; overflow-y: auto; overflow-x: hidden; padding-top: 62px; padding-bottom: 20px; -webkit-overflow-scrolling: touch; scroll-behavior: auto; background: transparent;}
.section-title { font-size: 12px; color: var(--text-secondary); padding: 6px 15px; background: rgba(0,0,0,0.03); font-weight: bold;}

.list-item { display: flex; padding: 10px 15px; cursor: pointer; align-items: center; transition: background 0.2s;}
.list-item:hover { background: var(--hover-bg, rgba(0,0,0,0.05)); }
.list-item.active { background: rgba(0,0,0,0.1); }
.list-item.active-contact-item { 
  background: rgba(7, 193, 96, 0.1) !important; 
  border-left: 3px solid #07c160;
}
:global([data-theme="dark"]) .list-item.active-contact-item { 
  background: rgba(7, 193, 96, 0.2) !important; 
  border-left: 3px solid #07c160;
}
.item-avatar { width: 40px; height: 40px; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: white; margin-right: 12px; font-size: 14px; flex-shrink: 0;}
.item-info { flex: 1; overflow: hidden; border-bottom: 0.5px solid rgba(0,0,0,0.05); padding-bottom: 10px; padding-top: 10px;}
.list-item:last-child .item-info { border-bottom: none; }
.name { font-size: 16px; color: var(--text-primary);}
.tag-text { font-size: 12px; color: var(--text-secondary); }
.small-btn { padding: 4px 10px; border: none; border-radius: 4px; font-size: 12px; cursor: pointer;}
.mp-plain-btn {
  padding: 5px 11px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  transition: opacity 0.16s ease, transform 0.14s ease, background-color 0.16s ease;
}
.mp-plain-btn:active { transform: scale(0.95); }
.mp-plain-btn.is-collect {
  background: rgba(0, 0, 0, 0.06);
  color: var(--text-primary, #1d1d1f);
  border-color: rgba(0, 0, 0, 0.08);
}
.mp-plain-btn.is-enter {
  background: #007aff;
  color: #ffffff;
}
:global([data-theme="dark"]) .mp-plain-btn.is-collect {
  background: rgba(255, 255, 255, 0.12);
  color: #f5f5f7;
  border-color: rgba(255, 255, 255, 0.14);
}
:global([data-theme="dark"]) .mp-plain-btn.is-enter {
  background: #0a84ff;
  color: #ffffff;
}
.accept-btn {
  background: var(--theme-color, #07c160);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 5px 12px;
  font-weight: 600;
}
.reject-btn {
  background: rgba(120, 120, 128, 0.12);
  color: var(--text-primary);
  border: 0.5px solid rgba(120, 120, 128, 0.22);
  border-radius: 8px;
  padding: 5px 12px;
  font-weight: 500;
  margin-left: 5px;
}
:global([data-theme="dark"]) .reject-btn {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 255, 255, 0.16);
}

/* 纯图标星标样式 */
.star-icon { display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: transform 0.2s, color 0.2s, opacity 0.2s; padding: 5px; }
.star-icon:active { transform: scale(1.22); }
.star-icon.off { color: #a1a1aa; opacity: 0.48; }
.star-icon.on { color: #3f3f46; opacity: 0.92; }
:global([data-theme="dark"]) .star-icon.on { color: #d4d4d8; }
:global([data-theme="dark"]) .star-icon.off { color: #71717a; }
.star-toggle { font-size: 12px; color: var(--text-secondary); cursor: pointer; padding: 4px 8px; }

/* A-Z 右侧导航栏 */
.alphabet-sidebar { position: absolute; right: 2px; top: 10%; bottom: 10%; width: 20px; display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 50; }
.alpha-item { font-size: 10px; color: var(--text-secondary); font-weight: bold; width: 100%; text-align: center; padding: 2px 0; cursor: pointer; user-select: none; border-radius: 50%; transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);}

/* 🌟 无底色、直接字体变色的纯粹 A-Z 高亮 */
.alpha-item.active-alpha { background: transparent; color: var(--theme-color, #07c160); transform: scale(1.5); font-weight: 900;}

/* 屏幕中央的字母提示大写框 */
.alpha-toast { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 60px; height: 60px; background: rgba(0,0,0,0.6); color: white; font-size: 30px; font-weight: bold; display: flex; align-items: center; justify-content: center; border-radius: 12px; z-index: 100; backdrop-filter: blur(10px); pointer-events: none;}

.chat-main-panel { flex: 1; display: flex; flex-direction: column; background: transparent; position: relative; overflow: hidden; }
.placeholder-welcome { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #999; height: 100%; text-align: center; }
.placeholder-welcome h2 { margin: 20px 0 10px; color: var(--text-secondary); font-weight: 400;}

@media (max-width: 768px) {
  .chat-list-panel { width: 100%; border-right: none; }
  .desktop-only { display: none !important; }
}

/* 深色模式强力覆写 */
:global([data-theme="dark"]) .contacts-layout-split { background-color: #111; }

@media (max-width: 768px) {
  .contacts-layout-split {
      padding-top: 0 !important;
      box-sizing: border-box;
  }
  .scroll-list-area {
      padding-top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 6px) !important;
      padding-bottom: calc(108px + var(--safe-bottom, env(safe-area-inset-bottom, 0px))) !important;
  }
}

:global([data-theme="dark"]) .chat-list-panel { border-right-color: rgba(255,255,255,0.05); }
:global([data-theme="dark"]) .list-header-wrapper { border-bottom-color: rgba(255,255,255,0.05); }
:global([data-theme="dark"]) .search-bar input { background: rgba(255,255,255,0.1); color: #fff; border-color: rgba(255,255,255,0.05);}
:global([data-theme="dark"]) .section-title { background: rgba(255,255,255,0.03); color: #888;}
:global([data-theme="dark"]) .list-item:hover { background: rgba(255,255,255,0.05); }
:global([data-theme="dark"]) .item-info { border-bottom-color: rgba(255,255,255,0.05); }
:global([data-theme="dark"]) .name { color: #fff; }

.border-avatar {
  border: 1px solid rgba(0, 0, 0, 0.06);
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.02);
  border-radius: 50% !important;
}

@media (min-width: 769px) {
  .contacts-layout-split {
    background: transparent !important;
    display: flex !important;
    flex-direction: row !important;
    gap: 8px !important;
    width: 100% !important;
    height: 100% !important;
  }
  .chat-list-panel {
    width: var(--list-panel-width, 320px) !important;
    min-width: var(--list-panel-width, 320px) !important;
    flex-shrink: 0;
    border: 1px solid rgba(0,0,0,0.07) !important;
    border-radius: 12px !important;
    background: var(--sidebar-bg, #f7f7f7) !important;
    box-shadow: 0 4px 16px rgba(0,0,0,0.04) !important;
    overflow: hidden;
    height: 100% !important;
    min-height: 0 !important;
  }
  .chat-main-panel.placeholder-welcome.desktop-only {
    display: flex !important;
    flex: 1 !important;
    position: relative !important;
    border-radius: 12px !important;
    overflow: hidden;
    box-shadow: 0 4px 16px rgba(0,0,0,0.04) !important;
    border: 1px solid rgba(0,0,0,0.07) !important;
    background: #f2f3f6 !important;
    height: 100% !important;
  }
  :global([data-theme="dark"]) .chat-list-panel {
    background: #1e1e22 !important;
    border: 1px solid rgba(255,255,255,0.06) !important;
    box-shadow: 0 4px 16px rgba(0,0,0,0.25) !important;
  }
  :global([data-theme="dark"]) .chat-main-panel.placeholder-welcome.desktop-only {
    background: #18181a !important;
    border: 1px solid rgba(255,255,255,0.06) !important;
    box-shadow: 0 4px 16px rgba(0,0,0,0.25) !important;
  }
}
</style>