<template>
  <div class="app-wrapper" :style="glassThemeStyle">
    <div class="toast-message" style="background:#ff4d4f; top: 10px;" v-if="globalRenderError">
      内部组件加载遇到致命错误，已进行安全拦截。部分功能可能受限，请尝试刷新页面。
    </div>
    <Transition name="incoming-call-fade">
      <div class="incoming-call-fullscreen" v-if="incomingCall">
        <div
          class="incoming-call-bg"
          :style="incomingCall.callerAvatar ? { backgroundImage: `url(${getFileUrl(incomingCall.callerAvatar)})` } : {}"
        ></div>
        <div class="incoming-call-scrim"></div>

        <div class="incoming-call-body">
          <div class="incoming-call-top">
            <span class="incoming-call-badge">
              视频通话来电
              <em v-if="incomingCall.callType === 'trtc'">HD 高清</em>
            </span>
          </div>

          <div class="incoming-call-center">
            <div class="incoming-avatar-halo">
              <div class="incoming-ring ring-1"></div>
              <div class="incoming-ring ring-2"></div>
              <div
                class="incoming-avatar-large"
                :style="{
                  backgroundImage: incomingCall.callerAvatar ? `url(${getFileUrl(incomingCall.callerAvatar)})` : 'none',
                  backgroundColor: 'var(--theme-color, #07c160)'
                }"
              >
                <span v-if="!incomingCall.callerAvatar">{{ incomingCall.callerName.charAt(0).toUpperCase() }}</span>
              </div>
            </div>
            <h2 class="incoming-caller-name">{{ incomingCall.callerName }}</h2>
            <p class="incoming-caller-sub">邀请你进行视频通话...</p>
          </div>

          <div class="incoming-call-bottom">
            <button type="button" class="incoming-reject-pill lg-glass dark-glass" @click="rejectCall">
              <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"></path>
                <line x1="23" y1="1" x2="1" y2="23"></line>
              </svg>
              <span>拒绝接听</span>
            </button>

            <LiquidSlideToConfirm
              label="滑动接听视频通话"
              confirmed-label="正在接通..."
              fill-color="#07c160"
              @confirm="acceptCall"
            >
              <template #icon>
                <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                  <polygon points="23 7 16 12 23 17 23 7"></polygon>
                  <rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>
                </svg>
              </template>
            </LiquidSlideToConfirm>
          </div>
        </div>
      </div>
    </Transition>

    <div class="outgoing-call-toast" v-if="outgoingCall">
      <div class="call-overlay-content">
        <div class="call-avatar-large" :style="{ backgroundColor: 'var(--theme-color, #1890ff)' }">{{ outgoingCall.targetName.charAt(0).toUpperCase() }}</div>
        <div class="call-info">
          <h2>正在呼叫 {{ outgoingCall.targetName }}...</h2><p class="pulse-text">等待对方接听</p>
        </div>
        <button class="cancel-call-btn" @click="cancelOutgoingCall"><svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"></path><line x1="23" y1="1" x2="1" y2="23"></line></svg></button>
      </div>
    </div>

    <div class="toast-message" v-if="toastMsg">{{ toastMsg }}</div>

    <!-- iPhone 同款全局顶部新消息悬浮弹窗（支持点击直达聊天 / 原地快捷回复不离开当前页面） -->
    <InAppNotificationBanner
      ref="inAppBannerRef"
      :visible="showInAppBanner"
      :notification="inAppNotification"
      @open-session="handleBannerOpenSession"
      @quick-reply="handleBannerQuickReply"
      @dismiss="dismissInAppBanner"
      @pause-timer="pauseInAppBannerTimer"
      @resume-timer="resumeInAppBannerTimer"
    />

    <Transition name="fade-in">
      <div
        class="mobile-search-overlay mobile-only"
        v-if="showMobileSearch"
        :style="mobileSearchSwipe.swipeStyle.value"
        @click.self="closeMobileSearch"
        @touchstart="mobileSearchSwipe.onSwipeStart"
        @touchmove="mobileSearchSwipe.onSwipeMove"
        @touchend="mobileSearchSwipe.onSwipeEnd"
      >
        <div class="floating-header search-floating-header">
           <LiquidSearchBar
             v-model="globalSearchQuery"
             placeholder="搜索联系人、群聊、记录、文件..."
             :autofocus="true"
             :closable="true"
             @input="handleGlobalSearch"
             @close="closeMobileSearch"
             ref="globalSearchInput"
           />
        </div>

        <div class="search-results-area scroll-list-area" @click.self="closeMobileSearch">
           <template v-if="globalSearchQuery">
            <div class="section-title" v-if="searchGlobalResults.users?.length">联系人 / 小程序</div>
            <div class="list-item bounce-active-item" v-for="u in searchGlobalResults.users" :key="u.username" @click="['gfkf', 'openclaw', 'csdh'].includes(u.username) ? openChatSession({id: u.username, name: u.nickname || u.username, isGroup: false}) : openProfile(u.username); closeMobileSearch();">
              <div class="item-avatar" :style="{ backgroundImage: u.avatar ? `url(${getFileUrl(u.avatar)})` : 'none', backgroundSize: 'cover', backgroundColor: '#888'}">
                <span v-if="!u.avatar">{{ u.nickname ? u.nickname.charAt(0).toUpperCase() : u.username.charAt(0).toUpperCase() }}</span>
              </div>
              <div class="item-info">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span class="name">{{ u.nickname || u.username }}</span>
                  <div style="display:flex; gap:6px;">
                      <button v-if="u.username.startsWith('app_')" class="mp-plain-btn is-collect" @click.stop="toggleCollectApp(u)">{{ collectedApps.includes(u.username) ? '取消收藏' : '收藏' }}</button>
                      <button v-if="['gfkf', 'openclaw', 'csdh'].includes(u.username) || u.username.startsWith('app_')" class="mp-plain-btn is-enter" @click.stop="openChatSession({id: u.username, name: u.nickname || u.username, isGroup: false}); closeMobileSearch();">进入</button>
                      <span v-else-if="u.isFriend" class="tag-text">已添加</span>
                      <span v-else-if="u.isPending" class="tag-text">待通过</span>
                      <button v-else class="small-btn theme-btn" @click.stop="sendFriendReq(u.username)">添加</button>
                  </div>
                </div>
              </div>
            </div>
            
            <div class="section-title" v-if="searchGlobalResults.groups?.length">群组</div>
            <div class="list-item bounce-active-item" v-for="g in searchGlobalResults.groups" :key="g.id" @click="g.isMember ? openChatSession({id: g.id, name: g.name, isGroup: true}) : null; closeMobileSearch();"><div class="item-avatar" :style="{ background: 'var(--theme-color, #07c160)', fontSize: '14px' }">群</div><div class="item-info"><div style="display:flex; justify-content:space-between; align-items:center;"><span class="name">{{ g.name }}</span><span v-if="g.isMember" class="tag-text">已加入</span><button v-else class="small-btn theme-btn" @click.stop="joinGroup(g.id)">加入</button></div></div></div>
            
            <div class="section-title" v-if="searchGlobalResults.files?.length">云盘文件</div>
            <div class="list-item bounce-active-item" v-for="f in searchGlobalResults.files" :key="f.name" @click="openFileInDrive(f)">
              <div class="item-avatar" style="background: #ff9800; font-size: 14px;">文件</div>
              <div class="item-info">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span class="name">{{ f.name }}</span>
                  <span class="tag-text">{{ formatSize(f.size) }}</span>
                </div>
              </div>
            </div>

            <div class="section-title" v-if="searchGlobalResults.messages?.length">聊天记录</div>
            <div class="list-item bounce-active-item" v-for="res in searchGlobalResults.messages" :key="res.id" @click="locateMessage(res); closeMobileSearch();"><div class="item-avatar" style="background:#576b95; font-size: 12px;">记录</div><div class="item-info"><div class="item-header"><span class="name">{{ res.sender === currentUser ? '我' : res.sender }}</span></div><div class="item-desc">{{ res.content }}</div></div></div>
            
            <div class="section-title" v-if="searchGlobalResults.moments?.length">发现动态</div>
            <div class="list-item bounce-active-item" v-for="res in searchGlobalResults.moments" :key="res.id" @click="switchTab('discover'); closeMobileSearch();"><div class="item-avatar" :style="{ backgroundImage: res.author_avatar ? `url(${getFileUrl(res.author_avatar)})` : 'none', backgroundSize: 'cover', backgroundColor: '#f5f5f5' }"><span v-if="!res.author_avatar">{{ res.author_nickname?.charAt(0).toUpperCase() || res.username?.charAt(0).toUpperCase() }}</span></div><div class="item-info"><div class="item-header"><span class="name">{{ res.author_nickname || res.username }}</span></div><div class="item-desc">{{ res.content }}</div></div></div>
          </template>
        </div>
      </div>
    </Transition>

    <div class="layout-container" :class="{'is-shrinking': isInteracting, 'has-overlay-active': !!(profileModalUser || showMiniProgramStore || showCloudDrive || showOoMail || showGroupModal || showMiniProgramModal)}">
      <div class="sidebar desktop-only">
        <div class="avatar" @click="switchTab('me')" :style="{ backgroundImage: myAvatar ? `url(${getFileUrl(myAvatar)})` : 'none', backgroundSize: 'cover', backgroundColor: 'var(--theme-color, #07c160)' }">
          <span v-if="!myAvatar">{{ currentUser.charAt(0).toUpperCase() }}</span>
        </div>
        <div class="nav-icons">
          <div class="icon" :class="{ active: currentTab === 'chat' }" @click="switchTab('chat')"><div class="unread-badge" v-if="totalUnread > 0">{{ totalUnread > 99 ? '99+' : totalUnread }}</div><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg></div>
          <div class="icon" :class="{ active: currentTab === 'contacts' }" @click="switchTab('contacts')"><div class="red-dot" v-if="pendingRequests.length > 0"></div><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle></svg></div>
          <div class="icon" :class="{ active: currentTab === 'discover' }" @click="switchTab('discover')"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="3"></circle></svg></div>
        </div>
        <div class="bottom-icons">
          <div class="icon" @click="logout" title="退出登录"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg></div>
        </div>
      </div>

      <div class="main-content-track" :class="{ 'chat-foreground-active': isMobile && mobileView === 'chat' }" :style="trackStyle">
        
        <div class="track-pane" :class="{'pc-active': currentTab === 'chat', 'chat-layout-split': currentTab === 'chat' && !isMobile}">
          <div class="chat-list-panel">
            <div class="list-header-wrapper desktop-only">
              <div class="search-bar">
                <LiquidSearchBar
                  v-model="globalSearchQuery"
                  placeholder="搜索联系人、群聊、记录或文件..."
                  :arrive="false"
                  :compact="true"
                  @input="handleGlobalSearch"
                />
              </div>
            </div>
            <div class="scroll-list-area">
              
              <!-- 快捷头像栏 -->
              <div class="quick-avatars-bar" v-if="!globalSearchQuery && quickAvatars && quickAvatars.length > 0" @wheel="handleWheelScroll">
                <div class="quick-avatars-list">
                  <div v-for="item in quickAvatars" :key="item.type + '_' + item.id" 
                       class="quick-avatar-item bounce-active" @click="handleQuickAction(item)">
                    
                    <!-- 扫一扫 -->
                    <div v-if="item.type === 'scan'" class="quick-avatar scan-bg" title="扫一扫">
                      <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"></path>
                      </svg>
                    </div>
                    
                    <!-- 新建群聊 -->
                    <div v-else-if="item.type === 'group'" class="quick-avatar group-bg" title="发起群聊">
                      <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                        <circle cx="9" cy="7" r="4"></circle>
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                        <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                      </svg>
                    </div>
                    
                    <!-- 小程序 -->
                    <div v-else-if="item.type === 'app'" class="quick-avatar app-bg" :title="item.name"
                         :style="{ backgroundImage: item.avatar ? `url(${getFileUrl(item.avatar)})` : 'none' }">
                      <span v-if="!item.avatar">{{ item.name.charAt(0).toUpperCase() }}</span>
                    </div>
                    
                    <!-- 在线好友 -->
                    <div v-else-if="item.type === 'friend'" class="quick-avatar friend-bg" :title="item.name"
                         :style="{ backgroundImage: item.avatar ? `url(${getFileUrl(item.avatar)})` : 'none' }">
                      <span v-if="!item.avatar">{{ item.name.charAt(0).toUpperCase() }}</span>
                      <div class="online-indicator-dot"></div>
                    </div>
                    
                  </div>
                </div>
              </div>

              <template v-if="globalSearchQuery && !showMobileSearch">
                <div class="section-title" v-if="searchGlobalResults.users?.length">联系人/小程序</div>
                <div class="list-item" v-for="u in searchGlobalResults.users" :key="u.username" @click="['gfkf', 'openclaw', 'csdh'].includes(u.username) ? openChatSession({id: u.username, name: u.nickname || u.username, isGroup: false}) : openProfile(u.username)">
                  <div class="item-avatar" :style="{ backgroundImage: u.avatar ? `url(${getFileUrl(u.avatar)})` : 'none', backgroundSize: 'cover', background: '#888'}">
                    <span v-if="!u.avatar">{{ u.nickname ? u.nickname.charAt(0).toUpperCase() : u.username.charAt(0).toUpperCase() }}</span>
                  </div>
                  <div class="item-info">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <span class="name">{{ u.remark ? `${u.remark}(${u.nickname || u.username})` : (u.nickname || u.username) }}</span>
                      <div style="display:flex; gap:6px;">
                          <button v-if="u.username.startsWith('app_')" class="mp-plain-btn is-collect" @click.stop="toggleCollectApp(u)">{{ collectedApps.includes(u.username) ? '取消收藏' : '收藏' }}</button>
                          <button v-if="['gfkf', 'openclaw', 'csdh'].includes(u.username) || u.username.startsWith('app_')" class="mp-plain-btn is-enter" @click.stop="openChatSession({id: u.username, name: u.nickname || u.username, isGroup: false}); globalSearchQuery='';">进入</button>
                          <span v-else-if="u.isFriend" class="tag-text">已添加</span>
                          <span v-else-if="u.isPending" class="tag-text">待通过</span>
                          <button v-else class="small-btn theme-btn" @click.stop="sendFriendReq(u.username)">添加</button>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="section-title" v-if="searchGlobalResults.groups?.length">群组</div>
                <div class="list-item" v-for="g in searchGlobalResults.groups" :key="g.id" @click="g.isMember ? openChatSession({id: g.id, name: g.name, isGroup: true}) : null"><div class="item-avatar" :style="{ background: 'var(--theme-color, #07c160)', fontSize: '14px' }">群</div><div class="item-info"><div style="display:flex; justify-content:space-between; align-items:center;"><span class="name">{{ g.name }}</span><span v-if="g.isMember" class="tag-text">已加入</span><button v-else class="small-btn theme-btn" @click.stop="joinGroup(g.id)">加入</button></div></div></div>
                <div class="section-title" v-if="searchGlobalResults.files?.length">云盘文件</div>
                <div class="list-item" v-for="f in searchGlobalResults.files" :key="f.name" @click="openFileInDrive(f)">
                  <div class="item-avatar" style="background: #ff9800; font-size: 14px;">文件</div>
                  <div class="item-info">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <span class="name">{{ f.name }}</span>
                      <span class="tag-text">{{ formatSize(f.size) }}</span>
                    </div>
                  </div>
                </div>
                <div class="section-title" v-if="searchGlobalResults.messages?.length">聊天记录</div>
                <div class="list-item" v-for="res in searchGlobalResults.messages" :key="res.id" @click="locateMessage(res)"><div class="item-avatar" style="background:#576b95; font-size: 12px;">记录</div><div class="item-info"><div class="item-header"><span class="name">{{ res.sender === currentUser ? '我' : res.sender }}</span></div><div class="item-desc">{{ res.content }}</div></div></div>
                <div class="section-title" v-if="searchGlobalResults.moments?.length">发现动态</div>
                <div class="list-item bounce-active-item" v-for="res in searchGlobalResults.moments" :key="res.id" @click="setTab(2); closeMobileSearch();"><div class="item-avatar" :style="{ backgroundImage: res.author_avatar ? `url(${getFileUrl(res.author_avatar)})` : 'none', backgroundSize: 'cover', backgroundColor: '#f5f5f5' }"><span v-if="!res.author_avatar">{{ res.author_nickname?.charAt(0).toUpperCase() || res.username?.charAt(0).toUpperCase() }}</span></div><div class="item-info"><div class="item-header"><span class="name">{{ res.author_nickname || res.username }}</span></div><div class="item-desc">{{ res.content }}</div></div></div>
              </template>

              <template v-else>
                <div class="list-item-swipe-container" v-for="session in displaySessions" :key="session.id" style="position: relative; overflow: hidden; background: var(--app-bg);">
                  <div class="list-item" :class="{ active: currentChatTarget === session.id, pinned: pinnedChats.includes(session.id) }" 
                       @click="swipeOffset[session.id] ? swipeOffset[session.id] = 0 : openChatSession(session)"
                       :style="{ transform: `translateX(${swipeOffset[session.id] || 0}px)`, transition: currentSwipingId === session.id ? 'none' : 'transform 0.2s', zIndex: 1, position: 'relative' }"
                       @touchstart="onSwipeStart($event, session.id)"
                       @touchmove="onSwipeMove($event, session.id)"
                       @touchend="onSwipeEnd($event, session.id)"
                       @contextmenu.prevent="showContextMenu($event, session.id)">
                    
                    <div class="item-avatar" :style="{ background: session.isGroup && !session.avatar ? 'transparent' : (session.isGroup ? 'var(--theme-color, #07c160)' : (session.id.startsWith('app_') ? '#1890ff' : 'var(--theme-color, #07c160)')), backgroundImage: session.avatar ? `url(${getFileUrl(session.avatar)})` : 'none', backgroundSize: 'cover' }">
                      <div class="unread-badge-small" v-if="unreadCounts[session.id]">{{ unreadCounts[session.id] > 99 ? '99+' : unreadCounts[session.id] }}</div>
                      <GroupAvatarCollage v-if="session.isGroup && !session.avatar" :group-id="session.id" :group-name="session.name" />
                      <span v-else-if="!session.avatar">{{ session.name.charAt(0).toUpperCase() }}</span>
                      <div class="online-indicator" v-if="!session.isGroup && !session.id.startsWith('app_') && onlineUsersList && onlineUsersList.includes(session.id)"></div>
                    </div>
                    <div class="item-info">
                      <div class="item-header">
                        <span class="name">{{ session.name }}</span>
                        <span class="session-time">{{ formatSessionTime(session.latest_time) }}</span>
                      </div>
                      <div class="item-desc">
                        <span class="typing-text" v-if="typingStatus[session.id]">正在输入...</span>
                        <span v-else-if="session.latest_msg && session.latest_msg.includes('【消息发送失败】')" style="color:#ff4d4f;">❗ {{ formatLatestMsg(session) }}</span>
                        <span v-else>{{ formatLatestMsg(session) }}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div class="swipe-actions" style="position: absolute; right: 0; top: 0; height: 100%; display: flex; z-index: 0; width: 140px; justify-content: flex-end;">
                     <div class="swipe-btn" style="background: #ccc; color: white; display:flex; align-items:center; justify-content: center; width: 70px; cursor: pointer; font-size: 14px;" @click.stop="togglePin(session.id)">{{ pinnedChats.includes(session.id) ? '取消置顶' : '置顶' }}</div>
                     <div class="swipe-btn" style="background: #ff4d4f; color: white; display:flex; align-items:center; justify-content: center; width: 70px; cursor: pointer; font-size: 14px;" @click.stop="hideSession(session.id)">隐藏</div>
                  </div>
                </div>
              </template>
            </div>
          </div>
        <div class="chat-context-menu glass-element" v-if="contextMenu.visible" :style="{ left: contextMenu.x + 'px', top: contextMenu.y + 'px', position: 'fixed', zIndex: 9999, background: 'var(--app-bg)', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', overflow: 'hidden' }" @click.stop>
            <div style="padding: 10px 20px; cursor: pointer; border-bottom: 1px solid rgba(0,0,0,0.05); font-size:14px;" @click="togglePin(contextMenu.sessionId); closeContextMenu()" class="context-item">{{ pinnedChats.includes(contextMenu.sessionId) ? '取消置顶' : '置顶' }}</div>
            <div style="padding: 10px 20px; cursor: pointer; color: #ff4d4f; font-size:14px;" @click="hideSession(contextMenu.sessionId); closeContextMenu()" class="context-item">隐藏</div>
        </div>
          <ChatWindow class="desktop-only-chat" v-if="!isMobile && currentChatTarget" :targetId="currentChatTarget" :targetName="currentChatName" :isGroup="currentChatTarget.startsWith('group_')" :onlineUsersList="onlineUsersList" :isTyping="typingStatus[currentChatTarget]" :initialUnreadCount="currentUnreadCount" :productMoment="currentChatProductMoment" :isTemp="isCurrentChatTemp" @back="goBackToList" @open-profile="openProfile" @message-sent="handleLocalMessageSent" @open-chat="openChatSession" @open-moment="handleOpenMomentOverlay" />
          <div class="chat-main-panel placeholder-welcome desktop-only-chat" v-else-if="!isMobile"><svg viewBox="0 0 24 24" width="80" height="80" stroke="#d9d9d9" stroke-width="1" fill="none"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg><h2>欢迎使用 oochat</h2><p>随时随地，想聊就聊。</p></div>
        </div>

        <div class="track-pane" :class="{'pc-active': currentTab === 'contacts', 'chat-layout-split': currentTab === 'contacts' && !isMobile}">
          <Contacts 
            v-if="visitedTabs.contacts"
            v-show="currentTab === 'contacts' || isMobile"
            :currentUser="currentUser" 
            :friendList="friendList" 
            :pendingRequests="pendingRequests"
            :contactSearchResults="contactSearchResults"
            :showMobileSearch="showMobileSearch"
            :isMobile="isMobile"
            :chatSessions="chatSessions"
            :collectedApps="collectedApps"
            :collectedAppsList="collectedAppsList"
            :onlineUsersList="onlineUsersList"
            :activeChatTarget="currentChatTarget"
            :activeChatName="currentChatName"
            :activeChatProductMoment="currentChatProductMoment"
            :isCurrentChatTemp="isCurrentChatTemp"
            :currentUnreadCount="currentUnreadCount"
            :typingStatus="typingStatus"
            :activeProfileUser="profileModalUser"
            @open-profile="openProfile"
            @open-chat="openChatSession"
            @show-group-modal="openGroupModal(); recordQuickAction('group', 'group')"
            @open-mini-program-store="openMiniProgramStoreModal"
            @toggle-collect-app="toggleCollectApp"
            @search-contact="handleContactSearch"
            @send-friend-req="sendFriendReq"
            @handle-req="handleReq"
            @open-cloud-drive="openCloudDriveModal"
            @open-oo-mail="openOoMailModal"
            @open-scanner="openScannerModal(); recordQuickAction('scan', 'scan')"
            @message-sent="handleLocalMessageSent"
            @open-moment="handleOpenMomentOverlay"
            @back-to-list="goBackToList"
          />
        </div>

        <div class="track-pane" :class="{'pc-active': currentTab === 'discover'}">
          <div class="chat-main-panel discover-panel my-profile-desktop-card" v-if="visitedTabs.discover" v-show="currentTab === 'discover' || isMobile">
            <DiscoverTab :initial-moment-id="pendingXhsMomentId" @open-profile="openProfile" @start-chat="startChatWith" @open-remote-control="openRemoteControlModal()" class="full-width-mobile" />
          </div>
        </div>
        
        <div class="track-pane" :class="{'pc-active': currentTab === 'me'}">
          <div class="chat-main-panel me-panel my-profile-desktop-card">
            <Profile v-if="visitedTabs.me" v-show="currentTab === 'me' || isMobile" :username="currentUser" :isTab="true" @close="goBackToPreviousAction" @logout="logout" :key="'me_' + currentUser" />
          </div>
        </div>
      </div>

      <Transition name="ios-slide-layer">
         <ChatWindow v-if="isMobile && currentChatTarget && mobileView === 'chat'" :key="currentChatTarget" :targetId="currentChatTarget" :targetName="currentChatName" :isGroup="currentChatTarget.startsWith('group_')" :onlineUsersList="onlineUsersList" :isTyping="typingStatus[currentChatTarget]" :initialUnreadCount="currentUnreadCount" :productMoment="currentChatProductMoment" :isTemp="isCurrentChatTemp" @back="goBackToList" @open-profile="openProfile" @message-sent="handleLocalMessageSent" @open-chat="openChatSession" @open-moment="handleOpenMomentOverlay" class="mobile-chat-overlay" />
      </Transition>
      <Transition :name="isMobile ? 'ios-slide-layer' : 'responsive-slide'">
         <GroupProfile v-if="profileModalUser && profileModalUser.startsWith('group_')" :groupId="profileModalUser" @close="handleGroupClose(); handleOverlayClose('group_profile')" @open-profile="openProfile" class="global-profile-overlay" :key="'group_' + profileModalUser" />
      </Transition>
      <Transition :name="isMobile ? 'ios-slide-layer' : 'responsive-slide'">
         <Profile v-if="profileModalUser && !profileModalUser.startsWith('group_')" :username="profileModalUser" :collectedApps="collectedApps" @close="handleOverlayClose('profile')" @send-message="startPrivateChat" @add-friend="sendFriendReq" @toggle-collect-app="toggleCollectApp" @open-chat="openChatSession" @logout="logout" class="global-profile-overlay" />
      </Transition>
      <Transition :name="isMobile ? 'ios-slide-layer' : 'responsive-slide'">
         <MiniProgramStore v-if="showMiniProgramStore" :socket="socket" :currentUser="currentUser" :isMobile="isMobile" @close="handleOverlayClose('miniprogram_store')" @open-chat="openChatSession" class="global-profile-overlay" />
      </Transition>
      <Transition :name="isMobile ? 'ios-slide-layer' : 'responsive-slide'">
         <CloudDrive v-if="showCloudDrive" :initial-file-rel-path="driveJumpFilePath" @close="handleOverlayClose('cloud_drive')" class="global-profile-overlay" />
      </Transition>
      <Transition name="subpage-slide">
         <OoMail v-if="showOoMail" @close="handleOverlayClose('oo_mail')" class="global-profile-overlay" />
      </Transition>



      <!-- 动态详情顶层卡片浮层 (长师导航直达查看失物招领动态) -->
      <Transition name="fade-in">
        <div v-if="activeMomentOverlay" class="moment-detail-overlay" @click.self="activeMomentOverlay = null" :style="{ zIndex: 100006 }">
          <div class="moment-modal-card glass-element">
            <div class="moment-modal-header">
              <div class="moment-user-info">
                <div class="moment-avatar" :style="{ backgroundImage: activeMomentOverlay.avatar ? `url(${getFileUrl(activeMomentOverlay.avatar)})` : 'none', backgroundSize: 'cover' }">
                  <span v-if="!activeMomentOverlay.avatar">{{ (activeMomentOverlay.nickname || activeMomentOverlay.username)?.charAt(0).toUpperCase() }}</span>
                </div>
                <div class="moment-user-meta">
                  <div class="moment-nickname">{{ activeMomentOverlay.nickname || activeMomentOverlay.username }}</div>
                  <div class="moment-time">{{ formatSessionTime(activeMomentOverlay.created_at) }} · {{ activeMomentOverlay.is_product ? '校园闲置交易' : '失物招领' }}</div>
                </div>
              </div>
              <button class="moment-close-btn" @click="activeMomentOverlay = null">✕</button>
            </div>

            <div class="moment-modal-body custom-scrollbar">
              <!-- 商品专属价格与状态展示条 -->
              <div class="moment-product-banner" v-if="activeMomentOverlay.is_product">
                <div class="product-price-info">
                  <span class="price-symbol">￥</span>
                  <span class="price-number">{{ activeMomentOverlay.price }}</span>
                </div>
                <div class="product-status-tag" :class="activeMomentOverlay.product_status || 'onsale'">
                  {{ activeMomentOverlay.product_status === 'sold' ? '已售出' : '在售中' }}
                </div>
              </div>

              <div class="moment-content-text">{{ activeMomentOverlay.content }}</div>
              
              <div class="moment-images-grid" v-if="getMomentImages(activeMomentOverlay.images).length > 0">
                <img 
                  v-for="(img, idx) in getMomentImages(activeMomentOverlay.images)" 
                  :key="idx" 
                  :src="getFileUrl(img)" 
                  class="moment-grid-img" 
                  @click="openImagePreview(getFileUrl(img))" 
                />
              </div>
            </div>

            <div class="moment-modal-footer">
              <button class="moment-contact-author-btn bounce-active" @click="startChatFromMoment(activeMomentOverlay.username)">
                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                <span>{{ activeMomentOverlay.is_product ? '私信联系卖家' : '私信联系发布人' }}</span>
              </button>
              <button class="moment-confirm-close-btn bounce-active" @click="activeMomentOverlay = null">关闭</button>
            </div>
          </div>
        </div>
      </Transition>
      <Transition :name="isMobile ? 'ios-slide-layer' : 'responsive-slide'">
          <RemoteControl v-if="showRemoteControl" :currentUser="currentUser" :initialMode="remoteControlMode" :initialTargetId="remoteControlTargetId" @close="closeRemoteControl" class="rc-fullscreen-overlay" />
      </Transition>
      <Transition name="fade-in">
         <Scanner v-if="showScanner" @close="handleOverlayClose('scanner')" @open-profile="handleScanProfile" />
      </Transition>
    </div>

    <!-- 发起群聊：采用与小红书发表动态完全同款的右侧滑入动画 + 右滑返回 -->
    <Transition name="subpage-slide">
      <div
        class="oo-subpage-shell group-create-subpage"
        v-if="showGroupModal"
        :style="groupCreateSwipe.swipeStyle.value"
        @touchstart="groupCreateSwipe.onSwipeStart"
        @touchmove="groupCreateSwipe.onSwipeMove"
        @touchend="groupCreateSwipe.onSwipeEnd"
      >
        <header class="oo-subpage-header group-subpage-header">
          <div style="width: 40px; flex-shrink: 0;"></div>
          <NativeGlassButton size="md" label="发起群聊" />
          <NativeGlassButton
            size="md"
            icon-name="search"
            aria-label="搜索好友"
            @click="toggleGroupFriendSearch"
          />
        </header>

        <div class="oo-subpage-scroll">
          <div class="oo-subpage-container group-subpage-container">
            <section class="oo-subpage-section" v-if="showGroupSearchInput">
              <LiquidSearchBar
                v-model="groupFriendSearchQuery"
                placeholder="搜索好友昵称或账号..."
                :autofocus="true"
                :closable="true"
                @close="showGroupSearchInput = false; groupFriendSearchQuery = ''"
              />
            </section>

            <section class="oo-subpage-section">
              <label class="oo-subpage-section-label">群聊名称</label>
              <input
                type="text"
                v-model="newGroupName"
                placeholder="请输入群聊名称..."
                class="miniapp-line-input"
              />
            </section>

            <section class="oo-subpage-section">
              <div class="group-friends-head">
                <span class="oo-subpage-section-label" style="margin-bottom: 0;">选择好友</span>
                <span class="group-selected-count">已选 {{ selectedFriendsForGroup.length }} 人</span>
              </div>

              <div v-if="filteredGroupFriends.length === 0" class="group-friends-empty">
                {{ groupFriendSearchQuery ? '未找到匹配的好友' : '暂无可邀请的好友' }}
              </div>

              <div v-else class="group-friend-list">
                <label
                  v-for="friend in filteredGroupFriends"
                  :key="friend.friendName"
                  class="group-friend-row"
                  :class="{ 'is-selected': selectedFriendsForGroup.includes(friend.friendName) }"
                >
                  <input
                    type="checkbox"
                    :value="friend.friendName"
                    v-model="selectedFriendsForGroup"
                    style="display:none;"
                  />
                  <div
                    class="group-friend-avatar"
                    :style="{
                      backgroundImage: friend.avatar ? `url(${getFileUrl(friend.avatar)})` : 'none',
                      backgroundColor: 'var(--theme-color, #07c160)'
                    }"
                  >
                    <span v-if="!friend.avatar">{{ (friend.nickname || friend.friendName).charAt(0).toUpperCase() }}</span>
                  </div>
                  <div class="group-friend-meta">
                    <span class="group-friend-name">{{ friend.nickname || friend.friendName }}</span>
                    <span class="group-friend-id">@{{ friend.friendName }}</span>
                  </div>
                  <span class="group-friend-check" :class="{ checked: selectedFriendsForGroup.includes(friend.friendName) }">
                    <svg v-if="selectedFriendsForGroup.includes(friend.friendName)" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                  </span>
                </label>
              </div>
            </section>
          </div>
        </div>

        <footer class="oo-subpage-footer">
          <div class="oo-subpage-footer-inner">
            <NativeGlassButton size="lg" label="取消" @click="closeGroupModal" />
            <NativeSweepActionButton
              size="lg"
              :label="selectedFriendsForGroup.length ? `发起群聊 (${selectedFriendsForGroup.length})` : '发起群聊'"
              pending-label="创建群聊"
              success-label="已创建"
              :action="createGroupAsync"
              :on-change="finishCreateGroup"
            />
          </div>
        </footer>
      </div>
    </Transition>

    <!-- 新建小程序：统一简约无矩形框二级页面 + 右侧滑入动画 -->
    <Transition name="subpage-slide">
      <div
        class="oo-subpage-shell miniapp-subpage"
        v-if="showMiniProgramModal"
        :style="miniProgramSwipe.swipeStyle.value"
        @touchstart="miniProgramSwipe.onSwipeStart"
        @touchmove="miniProgramSwipe.onSwipeMove"
        @touchend="miniProgramSwipe.onSwipeEnd"
      >
        <header class="oo-subpage-header" style="justify-content: center;">
          <NativeGlassButton size="md" label="新建小程序" />
        </header>

        <div class="oo-subpage-scroll">
          <div class="oo-subpage-container miniapp-subpage-container">
            <section class="oo-subpage-section miniapp-icon-section">
              <div
                class="miniapp-icon-picker bounce-active"
                @click="$refs.appIconInput.click()"
                :style="{ backgroundImage: miniForm.icon ? `url(${getFileUrl(miniForm.icon)})` : 'none' }"
              >
                <span v-if="!miniForm.icon">+</span>
              </div>
              <p class="miniapp-icon-tip">点击上传应用图标（可选）</p>
              <input type="file" ref="appIconInput" accept="image/*" style="display:none;" @change="handleAppIconUpload" />
            </section>

            <section class="oo-subpage-section miniapp-form-section">
              <div class="miniapp-field">
                <label class="oo-subpage-section-label">应用名称</label>
                <input type="text" v-model="miniForm.name" placeholder="将自动加前缀「小程序-」" class="miniapp-line-input" />
              </div>
              <div class="miniapp-field">
                <label class="oo-subpage-section-label">网页网址</label>
                <input type="text" v-model="miniForm.url" placeholder="例如 https://example.com" class="miniapp-line-input" />
              </div>
              <div class="miniapp-field">
                <label class="oo-subpage-section-label">功能简介</label>
                <textarea v-model="miniForm.desc" rows="3" placeholder="一句话介绍你的小程序功能..." class="miniapp-line-textarea"></textarea>
              </div>
            </section>
          </div>
        </div>

        <footer class="oo-subpage-footer">
          <div class="oo-subpage-footer-inner">
            <NativeGlassButton size="lg" label="取消" @click="handleOverlayClose('mini_program_modal')" />
            <NativeSweepActionButton
              size="lg"
              label="自动上架"
              pending-label="正在上架"
              success-label="已上架"
              :action="createMiniProgramAsync"
              :on-change="finishCreateMiniProgram"
            />
          </div>
        </footer>
      </div>
    </Transition>

    <div class="ios-liquid-nav-container mobile-only-nav" :class="{ 'hide-nav': mobileView === 'chat' || profileModalUser || showMiniProgramStore || showMiniProgramModal || showGroupModal || showRemoteControl || showCloudDrive || showMobileSearch || isDiscoverDetailOpen, 'is-ios-device': isIOS }">
      <div class="liquid-pill">
        <NativeBottomGlassTabs
          :model-value="currentTab"
          :total-unread="totalUnread"
          :pending-requests-count="pendingRequests.length"
          @change="(tabName) => setTab(tabs.indexOf(tabName))"
        />
      </div>
      <div class="liquid-circle" @click="openMobileSearchModal()">
        <svg viewBox="0 0 24 24" stroke="#fff" stroke-width="2" fill="none" width="22" height="22"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, shallowRef, reactive, watch, onMounted, onUnmounted, computed, provide, nextTick, onErrorCaptured, defineAsyncComponent } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { socket } from '../utils/socket';
import { resolveMediaUrl, getApiBase } from '../utils/endpoint';
import { updateScreenContext, setFallbackBackHandler, registerBackHandler, unregisterBackHandler } from '../utils/screenContext';
import { detectClientDeviceInfo } from '../utils/deviceInfo';
import ChatWindow from '../components/ChatWindow.vue'; 
import LiquidSlideToConfirm from '../components/LiquidSlideToConfirm.vue';
import LiquidSearchBar from '../components/LiquidSearchBar.vue';
import NativeGlassButton from '../components/NativeGlassButton.vue';
import NativeSweepActionButton from '../components/NativeSweepActionButton.vue';
import NativeBottomGlassTabs from '../components/NativeBottomGlassTabs.vue';
import GroupAvatarCollage from '../components/GroupAvatarCollage.vue';
import { useSwipeBack } from '../composables/useSwipeBack';
import { clearAllChatRuntimeCache, getChatHistoryKey } from '../composables/useChat';

// 大型弹窗、次级 Tab 与重型模块全部异步按需懒加载，将登录首屏 JS 压到极致，实现毫秒秒进
const Contacts = defineAsyncComponent(() => import('../components/Contacts.vue'));
const Profile = defineAsyncComponent(() => import('../components/Profile.vue'));
const DiscoverTab = defineAsyncComponent(() => import('../components/Discover.vue'));
const GroupProfile = defineAsyncComponent(() => import('../components/GroupProfile.vue')); 
const CloudDrive = defineAsyncComponent(() => import('../components/CloudDrive.vue'));
const OoMail = defineAsyncComponent(() => import('../components/OoMail.vue'));
const Scanner = defineAsyncComponent(() => import('../components/Scanner.vue'));
const MiniProgramStore = defineAsyncComponent(() => import('../components/MiniProgramStore.vue'));
const RemoteControl = defineAsyncComponent(() => import('../components/RemoteControl.vue'));
const InAppNotificationBanner = defineAsyncComponent(() => import('../components/InAppNotificationBanner.vue'));

// ================= iPhone 同款全局顶部新消息弹窗 & 原地快捷回复 =================
const inAppBannerRef = ref(null);
const showInAppBanner = ref(false);
const inAppNotification = ref(null);
let inAppBannerTimer = null;

const pauseInAppBannerTimer = () => {
  clearTimeout(inAppBannerTimer);
};

const resumeInAppBannerTimer = () => {
  clearTimeout(inAppBannerTimer);
  inAppBannerTimer = setTimeout(() => {
    showInAppBanner.value = false;
  }, 5200);
};

const dismissInAppBanner = () => {
  clearTimeout(inAppBannerTimer);
  showInAppBanner.value = false;
};

const formatBannerPreview = (msg) => {
  if (!msg) return '';
  if (msg.type === 'audio') return '[语音消息]';
  if (msg.type === 'sticker') {
    try { const st = JSON.parse(msg.content || '{}'); return st.label ? `[表情] ${st.label}` : '[表情包]'; } catch (_) { return '[表情包]'; }
  }
  if (msg.type === 'sprite_reply') {
    try { const sp = JSON.parse(msg.content || '{}'); return `✨ ${sp.spriteName || '精灵'}: ${(sp.text || '').slice(0, 26)}`; } catch (_) { return '✨ [精灵回复]'; }
  }
  if (msg.type === 'location') return '[位置信息]';
  if (msg.type === 'red_packet') return '[红包消息]';
  if (msg.type === 'video') return '[视频]';
  if (msg.type === 'image') return '[图片]';
  if (msg.type === 'file') {
    const fn = msg.file_name || msg.fileName || '';
    if (/\.(jpg|jpeg|png|gif|webp)$/i.test(fn || msg.content || '')) return '[图片]';
    if (/\.(mp4|mov|webm|m3u8)$/i.test(fn || msg.content || '')) return '[视频]';
    return fn ? `[文件] ${fn}` : '[文件]';
  }
  const raw = String(msg.content || '');
  if (raw.startsWith('{') && raw.includes('"isMailNotify"')) {
    try {
      const m = JSON.parse(raw);
      return `📧 ${m.subject || '(无主题)'} - ${m.fromName || m.fromEmail || ''}`;
    } catch (_) {
      return '📧 收到一封新邮件';
    }
  }
  if (raw.startsWith('{') && raw.includes('"isMomentForward"')) {
    return '[转发了一条小红书动态]';
  }
  if (raw.startsWith('{') && raw.includes('"quote"')) {
    try {
      const parsed = JSON.parse(raw);
      return parsed.text || '[引用消息]';
    } catch (_) {
      return '[引用消息]';
    }
  }
  return raw.replace(/\[(?:APP|MOMENT|XHS_POST|DRIVE_FILE):[^\]]+\]/g, '').trim() || '[新消息]';
};

const triggerInAppBanner = (msg, targetSession) => {
  const isGroup = targetSession.startsWith('group_');
  const sessionInfo = chatSessions.value.find((s) => s.id === targetSession);
  const friendInfo = !isGroup ? friendList.value.find((f) => f.friendName === targetSession) : null;
  const senderDisplay = msg.sender_nickname || friendInfo?.remark || friendInfo?.nickname || msg.sender || targetSession;
  const title = isGroup ? (sessionInfo?.name || '群聊消息') : (friendInfo?.remark || sessionInfo?.name || senderDisplay);
  const rawAvatar = isGroup ? (sessionInfo?.avatar || '') : (msg.sender_avatar || friendInfo?.avatar || sessionInfo?.avatar || '');
  const previewBody = formatBannerPreview(msg);
  const preview = isGroup ? `${senderDisplay}: ${previewBody}` : previewBody;

  inAppBannerRef.value?.resetInternal?.();
  inAppNotification.value = {
    sessionId: targetSession,
    title,
    isGroup,
    avatar: rawAvatar ? getFileUrl(rawAvatar) : '',
    preview
  };
  showInAppBanner.value = true;
  resumeInAppBannerTimer();
};

const handleBannerOpenSession = (payload) => {
  dismissInAppBanner();
  if (!payload?.sessionId) return;
  profileModalUser.value = null;
  showMiniProgramStore.value = false;
  showCloudDrive.value = false;
  showMobileSearch.value = false;
  switchTab('chat');
  nextTick(() => {
    openChatSession({
      id: payload.sessionId,
      name: payload.title || payload.sessionId,
      isGroup: !!payload.isGroup
    });
  });
};

const handleBannerQuickReply = ({ notification, text }) => {
  dismissInAppBanner();
  if (!notification?.sessionId || !text) return;
  let senderNick = currentUser.value;
  try {
    const cachedProf = JSON.parse(localStorage.getItem(`profile_cache_${currentUser.value}`) || '{}');
    if (cachedProf && cachedProf.nickname) senderNick = cachedProf.nickname;
  } catch (_) {}
  const msgData = {
    client_id: 'quick_' + Date.now(),
    sender: currentUser.value,
    receiver: notification.sessionId,
    content: text,
    type: 'text',
    created_at: new Date().toISOString(),
    is_read: 0,
    sender_nickname: senderNick,
    sender_avatar: myAvatar.value || ''
  };
  socket.emit('send_message', msgData);
  socket.emit('mark_read', notification.sessionId);
  if (unreadCounts.value[notification.sessionId]) {
    unreadCounts.value = { ...unreadCounts.value, [notification.sessionId]: 0 };
  }
  handleLocalMessageSent(msgData);
  showToast(`已回复 ${notification.title}`);
};

const globalRenderError = ref(null);
onErrorCaptured((err, instance, info) => {
  console.error('Caught error in Chat.vue child component:', err, info);
  globalRenderError.value = err;
  return false; // Prevent bubbling and crashing the whole app
});

const visitedTabs = reactive({ chat: true, contacts: false, discover: false, me: false });

// ================= 智能推荐算法（扫一扫、建群聊、小程序、在线好友） =================
const recordQuickAction = (id, type) => {
  try {
    const key = `recent_quick_actions_${currentUser.value || 'Guest'}`;
    let history = JSON.parse(localStorage.getItem(key)) || [];
    const now = Date.now();
    const existing = history.find(item => item.id === id && item.type === type);
    if (existing) {
      existing.lastUsed = now;
      existing.count += 1;
    } else {
      history.push({ id, type, lastUsed: now, count: 1 });
    }
    if (history.length > 20) {
      history.sort((a, b) => b.lastUsed - a.lastUsed);
      history = history.slice(0, 20);
    }
    localStorage.setItem(key, JSON.stringify(history));
  } catch (e) {
    console.error('Error saving action history', e);
  }
};

const quickAvatars = computed(() => {
  let history = [];
  try {
    history = JSON.parse(localStorage.getItem(`recent_quick_actions_${currentUser.value || 'Guest'}`)) || [];
  } catch (e) {}

  const candidates = [];

  // A. 扫一扫
  candidates.push({
    id: 'scan',
    type: 'scan',
    name: '扫一扫',
    avatar: '',
    baseScore: 100
  });

  // B. 新建群聊
  candidates.push({
    id: 'group',
    type: 'group',
    name: '建群聊',
    avatar: '',
    baseScore: 90
  });

  // C. 小程序
  const apps = collectedAppsList.value || [];
  apps.forEach(app => {
    candidates.push({
      id: app.username,
      type: 'app',
      name: app.nickname,
      avatar: app.avatar,
      baseScore: 80
    });
  });

  // D. 在线好友
  const onlineFriends = friendList.value.filter(f => onlineUsersList.value && onlineUsersList.value.includes(f.friendName));
  onlineFriends.forEach(friend => {
    candidates.push({
      id: friend.friendName,
      type: 'friend',
      name: friend.nickname || friend.friendName,
      avatar: friend.avatar,
      baseScore: 70
    });
  });

  const now = Date.now();
  candidates.forEach(cand => {
    const hist = history.find(h => h.id === cand.id && h.type === cand.type);
    let useScore = 0;
    if (hist) {
      const countScore = Math.min(hist.count * 30, 300);
      const hoursSinceLastUsed = (now - hist.lastUsed) / 3600000;
      let recencyScore = 0;
      if (hoursSinceLastUsed < 24) {
        recencyScore = 150 * (1 - hoursSinceLastUsed / 24);
      } else if (hoursSinceLastUsed < 168) {
        recencyScore = 50 * (1 - hoursSinceLastUsed / 168);
      }
      useScore = countScore + recencyScore;
    }
    cand.score = cand.baseScore + useScore;
  });

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 8);
});

const handleQuickAction = (item) => {
  recordQuickAction(item.id, item.type);
  if (item.type === 'scan') {
    showScanner.value = true;
  } else if (item.type === 'group') {
    showGroupModal.value = true;
  } else {
    openChatSession({
      id: item.id,
      name: item.name,
      isGroup: false,
      avatar: item.avatar
    });
  }
};

const handleWheelScroll = (e) => {
  const container = e.currentTarget;
  if (container) {
    e.preventDefault();
    container.scrollLeft += e.deltaY;
  }
};

const showScanner = ref(false);

const handleScanProfile = (targetId) => {
    if (targetId === currentUser.value) {
        showToast('不能添加自己哦');
        return;
    }
    openProfile(targetId);
};

const windowWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1024);
const isMobile = computed(() => windowWidth.value <= 768);
const isIOS = computed(() => {
    return (typeof plus !== 'undefined' && plus.os && plus.os.name === 'iOS') || 
           /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent);
});
const isAppInBackground = ref(false);

// ================= 主题颜色全局绑定 & 85% 混白自适应底色 =================
const currentThemeColor = ref(localStorage.getItem('wechat_color_theme') || 'default');
const isDarkMode = ref(document.documentElement.getAttribute('data-theme') === 'dark');

const hexToRgb = (hex) => {
    if (!hex || !hex.startsWith('#')) return '24, 144, 255';
    let r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return `${r}, ${g}, ${b}`;
};

const handleColorChange = (e) => { currentThemeColor.value = e.detail; };
const handleThemeChange = (e) => { isDarkMode.value = (e.detail === 'dark'); };

onMounted(() => {
  window.addEventListener('color-changed', handleColorChange);
  window.addEventListener('theme-changed', handleThemeChange);
});
onUnmounted(() => {
  window.removeEventListener('color-changed', handleColorChange);
  window.removeEventListener('theme-changed', handleThemeChange);
});

const glassThemeStyle = computed(() => {
    let rgb = '245, 245, 245'; // 默认底色 RGB
    let themeColorHex = '#07c160'; // 默认微信绿
    let rgbBg = '245, 245, 245'; // 背景专属 RGB
    
    if (isDarkMode.value) {
        rgb = '17, 17, 17'; 
        rgbBg = '17, 17, 17';
        if (currentThemeColor.value === 'pink') themeColorHex = '#ffb4d0';
        else if (currentThemeColor.value === 'yellow') themeColorHex = '#ffe164';
        else if (currentThemeColor.value === 'blue') themeColorHex = '#96d2ff';
        else if (currentThemeColor.value.startsWith('#')) themeColorHex = currentThemeColor.value;
    } else {
        if (currentThemeColor.value === 'pink') { rgb = '255, 180, 208'; themeColorHex = '#ffb4d0'; rgbBg = '255, 240, 245'; }
        else if (currentThemeColor.value === 'yellow') { rgb = '255, 225, 100'; themeColorHex = '#ffe164'; rgbBg = '255, 251, 230'; }
        else if (currentThemeColor.value === 'blue') { rgb = '150, 210, 255'; themeColorHex = '#96d2ff'; rgbBg = '240, 248, 255'; }
        else if (currentThemeColor.value.startsWith('#')) {
            themeColorHex = currentThemeColor.value;
            // 85% 白混色，生成柔和背景
            let r = parseInt(themeColorHex.slice(1, 3), 16);
            let g = parseInt(themeColorHex.slice(3, 5), 16);
            let b = parseInt(themeColorHex.slice(5, 7), 16);
            let bgR = Math.round(r + (255 - r) * 0.85);
            let bgG = Math.round(g + (255 - g) * 0.85);
            let bgB = Math.round(b + (255 - b) * 0.85);
            rgbBg = `${bgR}, ${bgG}, ${bgB}`;
            rgb = `${r}, ${g}, ${b}`;
        }
    }
    return { 
        '--theme-rgb': rgb, 
        '--theme-color': themeColorHex,
        '--app-bg': `rgba(${rgbBg}, 1)`,
        'background-color': `rgba(${rgbBg}, 1)`,
        '--app-wrapper-bg': '#f2f2f2'
    };
});
// =======================================================================

function getFileUrl(url) { 
  if (!url || url === 'null' || url === 'undefined') return '';
  return resolveMediaUrl(url); 
}

const formatSize = (bytes) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024; const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

onMounted(() => { 
  if (typeof window !== 'undefined') { window.addEventListener('resize', () => { windowWidth.value = window.innerWidth; }); }

  // 错峰空闲预加载次级 Tab，避免首屏冷启动 60ms 时同时挂载三大重型页面导致 iOS 掉帧发热与首屏在线状态延迟
  const scheduleIdle = (cb, delayMs) => {
    setTimeout(() => {
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        window.requestIdleCallback(cb, { timeout: 1200 });
      } else {
        cb();
      }
    }, delayMs);
  };
  scheduleIdle(() => {
    import('../components/Contacts.vue').catch(() => {});
    visitedTabs.contacts = true;
  }, 500);
  scheduleIdle(() => {
    import('../components/Discover.vue').catch(() => {});
    visitedTabs.discover = true;
  }, 1100);
  scheduleIdle(() => {
    import('../components/Profile.vue').catch(() => {});
    visitedTabs.me = true;
  }, 1700);

  // 监听小红书进入/退出二级详情页，让底栏四大按钮丝滑缩到底部/弹回
  window.addEventListener('hide-tab-bar', () => { isDiscoverDetailOpen.value = true; });
  window.addEventListener('show-tab-bar', () => { isDiscoverDetailOpen.value = false; });

  // 监听打开动态详情页（兼容旧事件与转发卡片）
  window.addEventListener('open-moment-detail', (e) => {
      const detail = e?.detail;
      const mId = detail?.id && !String(detail.id).startsWith('fw_moment_') ? detail.id : null;
      switchTab('discover');
      if (isMobile.value) { mobileView.value = 'list'; }
      currentChatTarget.value = null;
      if (mId) pendingXhsMomentId.value = mId;
      nextTick(() => {
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('open-xhs-moment', { detail: { momentId: mId, fallbackMoment: detail } }));
        }, 320);
      });
  });

  // 监听“oo船”跨模块直达跳转指令
  window.addEventListener('oo-ship-open-drive', (e) => {
      const relPath = e?.detail?.relPath || '';
      pushViewHistory();
      driveJumpFilePath.value = relPath;
      profileModalUser.value = null;
      showMiniProgramStore.value = false;
      showOoMail.value = false;
      showMobileSearch.value = false;
      showCloudDrive.value = true;
  });

  window.addEventListener('oo-ship-open-xhs', (e) => {
      const momentId = e?.detail?.momentId || null;
      const fallbackMoment = e?.detail?.fallbackMoment || null;
      profileModalUser.value = null;
      showCloudDrive.value = false;
      showMiniProgramStore.value = false;
      showOoMail.value = false;
      showMobileSearch.value = false;
      switchTab('discover');
      if (isMobile.value) { mobileView.value = 'list'; }
      currentChatTarget.value = null;
      if (momentId) {
        pendingXhsMomentId.value = null;
        nextTick(() => { pendingXhsMomentId.value = momentId; });
      }
      nextTick(() => {
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('open-xhs-moment', { detail: { momentId, fallbackMoment } }));
        }, 260);
      });
  });

  window.addEventListener('oo-ship-open-app', (e) => {
      const app = e?.detail;
      if (app && app.id) {
        openChatSession({ id: app.id, name: app.name || app.id, isGroup: false });
      }
  });

  // 监听“oo船”直达联系人聊天或历史聊天记录会话
  window.addEventListener('oo-ship-open-chat', (e) => {
      const target = e?.detail;
      if (target && target.id) {
        openChatSession({
          id: target.id,
          name: target.name || target.id,
          isGroup: !!target.isGroup || String(target.id).startsWith('group_')
        });
      }
  });

  // 全局返回统一路由：严格按动作历史栈返回「上一个动作的页面」，栈空时逐级退出当前浮层并保底留在聊天列表
  setFallbackBackHandler(() => {
    return goBackToPreviousAction();
  });

  // 监听长按 oo飞船 放射轮盘发出的全局导航指令（微信/联系人/发现/我/搜索/网盘/小程序/oo邮箱）
  window.addEventListener('oo-ship-nav-action', (e) => {
      const action = e?.detail?.action || e?.detail;
      if (!action) return;
      if (['chat', 'contacts', 'discover', 'me'].includes(action)) {
        switchTab(action);
      } else if (action === 'drive') {
        openCloudDriveModal();
      } else if (action === 'miniprogram') {
        openMiniProgramStoreModal();
      } else if (action === 'oomail') {
        openChatSession({ id: 'app_oomail', name: 'ooMail邮箱', isGroup: false });
      } else if (action === 'search') {
        if (isMobile.value) {
          openMobileSearchModal();
        } else {
          switchTab('chat');
          nextTick(() => {
            const input = document.querySelector('.search-input-glass, .desktop-search-input, input[placeholder*="搜索"]');
            if (input) input.focus();
          });
        }
      }
  });

  // 处理独立子页或外链回跳的 query 参数
  const q = route.query || {};
  if (q.driveFile) {
      driveJumpFilePath.value = String(q.driveFile);
      showCloudDrive.value = true;
  } else if (q.openApp) {
      openChatSession({ id: String(q.openApp), name: String(q.appName || q.openApp), isGroup: false });
  } else if (q.chatWith) {
      setTimeout(() => startChatWith(String(q.chatWith)), 250);
  } else if (q.profile) {
      setTimeout(() => openProfile(String(q.profile)), 250);
  }

  let metaViewport = document.querySelector('meta[name="viewport"]');
  if (!metaViewport) { metaViewport = document.createElement('meta'); metaViewport.name = 'viewport'; document.head.appendChild(metaViewport); }
  metaViewport.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=0, viewport-fit=cover';
  const fixIosKeyboard = () => { setTimeout(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); document.body.scrollTop = 0; }, 10); };
  window.addEventListener('focusout', fixIosKeyboard);

  const savedTheme = localStorage.getItem('wechat_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);

  if (typeof document !== 'undefined') {
    document.addEventListener('plusready', () => {
      if (plus.device && plus.device.setWakelock) { plus.device.setWakelock(true); }

      if (plus.os.name === 'Android') {
        const Build = plus.android.importClass('android.os.Build');
        if (Build && Build.VERSION.SDK_INT >= 33) {
          plus.android.requestPermissions(['android.permission.POST_NOTIFICATIONS'], (e) => {});
        }
      }

      document.addEventListener('pause', () => { isAppInBackground.value = true; }, false);
      
      document.addEventListener('resume', () => { 
        isAppInBackground.value = false; 
        if (!socket.connected) socket.connect();
        fetchSessions();
      }, false);

      if (plus.push) {
        plus.push.addEventListener('click', (pushMessage) => {
          try {
            const payloadStr = typeof pushMessage.payload === 'object' ? JSON.stringify(pushMessage.payload) : pushMessage.payload;
            const msgData = JSON.parse(payloadStr);
            if (msgData && msgData.sender) {
              locateMessage(msgData);
              plus.push.clear(); 
            }
          } catch(e) {}
        }, false);
      }
    }, false);
  }
});

const router = useRouter();
const route = useRoute();
const driveJumpFilePath = ref('');
const pendingXhsMomentId = ref(null);
const isDiscoverDetailOpen = ref(false);
const currentUser = ref(localStorage.getItem('wechat_username') || 'Guest');
const myAvatar = ref('');

const currentTab = ref('chat');
const mobileView = ref('list'); 
const currentChatTarget = ref(null); 
const currentChatName = ref(''); 
const currentChatProductMoment = ref(null);
const isCurrentChatTemp = ref(false);
const safeParseLocalArray = (key) => {
  if (typeof localStorage === 'undefined' || !key) return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    try { localStorage.removeItem(key); } catch (__) {}
    return [];
  }
};

const safeParseLocalObject = (key) => {
  if (typeof localStorage === 'undefined' || !key) return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    try { localStorage.removeItem(key); } catch (__) {}
    return {};
  }
};

const getInitialSessions = () => {
  return currentUser.value ? safeParseLocalArray(`sessions_${currentUser.value}`) : [];
};
const chatSessions = shallowRef(getInitialSessions());
const pinnedChats = ref(currentUser.value ? safeParseLocalArray(`pinned_${currentUser.value}`) : []);
const hiddenChats = ref(currentUser.value ? safeParseLocalArray(`hidden_${currentUser.value}`) : []);
const displaySessions = computed(() => {
    let list = chatSessions.value.filter(s => !hiddenChats.value.includes(s.id));
    return list.sort((a, b) => {
        const pinA = pinnedChats.value.includes(a.id);
        const pinB = pinnedChats.value.includes(b.id);
        if(pinA && !pinB) return -1;
        if(!pinA && pinB) return 1;
        return new Date(b.latest_time || 0) - new Date(a.latest_time || 0);
    });
});

const swipeOffset = ref({});
let swipeStartX = 0; let swipeStartY = 0;
const currentSwipingId = ref(null);

const contextMenu = reactive({ visible: false, x: 0, y: 0, sessionId: null });
const showContextMenu = (e, id) => {
    e.preventDefault();
    contextMenu.visible = true;
    contextMenu.x = e.clientX;
    contextMenu.y = e.clientY;
    contextMenu.sessionId = id;
};
const closeContextMenu = () => { contextMenu.visible = false; };

const onSwipeStart = (e, id) => {
    swipeStartX = e.touches ? e.touches[0].clientX : e.clientX;
    swipeStartY = e.touches ? e.touches[0].clientY : e.clientY;
    currentSwipingId.value = id;
};
const onSwipeMove = (e, id) => {
    if(currentSwipingId.value !== id) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const dx = clientX - swipeStartX;
    const dy = clientY - swipeStartY;
    if(Math.abs(dy) > Math.abs(dx)) return; 
    if(dx < 0) { swipeOffset.value = { ...swipeOffset.value, [id]: Math.max(dx, -140) }; }
    else if(swipeOffset.value[id] < 0) { swipeOffset.value = { ...swipeOffset.value, [id]: Math.min(0, -140 + dx) }; }
};
const onSwipeEnd = (e, id) => {
    if(currentSwipingId.value !== id) return;
    const currentOffset = swipeOffset.value[id] || 0;
    if(currentOffset < -70) { swipeOffset.value = { ...swipeOffset.value, [id]: -140 }; }
    else { swipeOffset.value = { ...swipeOffset.value, [id]: 0 }; }
    currentSwipingId.value = null;
};
const togglePin = (id) => {
    if(pinnedChats.value.includes(id)) { pinnedChats.value = pinnedChats.value.filter(i => i !== id); }
    else { pinnedChats.value.push(id); }
    localStorage.setItem(`pinned_${currentUser.value}`, JSON.stringify(pinnedChats.value));
    swipeOffset.value = { ...swipeOffset.value, [id]: 0 };
};
const hideSession = (id) => {
    if(!hiddenChats.value.includes(id)) hiddenChats.value.push(id);
    localStorage.setItem(`hidden_${currentUser.value}`, JSON.stringify(hiddenChats.value));
    swipeOffset.value = { ...swipeOffset.value, [id]: 0 };
};

const unreadCounts = ref({}); 
const totalUnread = computed(() => Object.values(unreadCounts.value).reduce((a,b) => a+b, 0));

const currentUnreadCount = ref(0);

const onlineUsersList = ref(currentUser.value ? safeParseLocalArray(`online_users_cache_${currentUser.value}`) : []); 
const globalSearchQuery = ref('');
const searchGlobalResults = ref({ users: [], messages: [], groups: [], files: [], moments: [] });
const contactSearchQuery = ref('');
const contactSearchResults = ref([]);
const showMobileSearch = ref(false); 
const globalSearchInput = ref(null);
const mobileSearchSwipe = useSwipeBack(() => closeMobileSearch());

const showGroupModal = ref(false);
const newGroupName = ref('');
const selectedFriendsForGroup = ref([]);

const showMiniProgramModal = ref(false);
const miniProgramSwipe = useSwipeBack(() => { showMiniProgramModal.value = false; });

const showGroupSearchInput = ref(false);
const groupFriendSearchQuery = ref('');
const filteredGroupFriends = computed(() => {
  const q = groupFriendSearchQuery.value.trim().toLowerCase();
  if (!q) return friendList.value || [];
  return (friendList.value || []).filter((f) => {
    const nick = String(f.nickname || '').toLowerCase();
    const uname = String(f.friendName || '').toLowerCase();
    return nick.includes(q) || uname.includes(q);
  });
});
const toggleGroupFriendSearch = () => {
  showGroupSearchInput.value = !showGroupSearchInput.value;
  if (!showGroupSearchInput.value) groupFriendSearchQuery.value = '';
};
const closeGroupModal = () => {
  showGroupSearchInput.value = false;
  groupFriendSearchQuery.value = '';
  handleOverlayClose('group_modal');
};
const groupCreateSwipe = useSwipeBack(() => closeGroupModal());

// 发起群聊 & 新建小程序二级页面接入 oo船 单击返回栈，解决在发起群聊页面点击 oo船无响应问题
watch(showGroupModal, (open) => {
  if (open) {
    profileModalUser.value = null;
    showMiniProgramStore.value = false;
    showCloudDrive.value = false;
    registerBackHandler('create_group', () => {
      if (showGroupModal.value) {
        closeGroupModal();
        return true;
      }
      return false;
    });
  } else {
    unregisterBackHandler('create_group');
  }
});

watch(showMiniProgramModal, (open) => {
  if (open) {
    registerBackHandler('create_mini_program', () => {
      if (showMiniProgramModal.value) {
        handleOverlayClose('mini_program_modal');
        return true;
      }
      return false;
    });
  } else {
    unregisterBackHandler('create_mini_program');
  }
});
const showMiniProgramStore = ref(false);
const miniForm = ref({ name: '', url: '', desc: '', icon: '' });
const collectedApps = ref(currentUser.value ? safeParseLocalArray(`collected_apps_cache_${currentUser.value}`) : []);
const collectedAppsList = computed(() => {
    const list = Array.isArray(collectedApps.value) ? collectedApps.value : [];
    return list.map(appId => {
       const cache = safeParseLocalObject(`profile_cache_${appId}`);
       return { username: appId, nickname: cache.nickname || appId, avatar: cache.avatar };
    });
});

const showCloudDrive = ref(false);
const showOoMail = ref(false);
const showRemoteControl = ref(false);
const remoteControlMode = ref('');
const remoteControlTargetId = ref('');

const closeRemoteControl = () => {
  handleOverlayClose('remote_control');
};

const toggleCollectApp = (u) => {
    const appId = u.username;
    if(collectedApps.value.includes(appId)){
        collectedApps.value = collectedApps.value.filter(id => id !== appId);
    } else {
        collectedApps.value.push(appId);
        localStorage.setItem(`profile_cache_${appId}`, JSON.stringify({nickname: u.nickname, avatar: u.avatar}));
    }
    socket.emit('update_collected_apps', collectedApps.value);
};

const handleAppIconUpload = (e) => {
    const file = e.target.files[0];
    if(!file) return;
    showToast('图标上传中...');
    const reader = new FileReader();
    reader.onload = async (event) => {
        const fileId = 'icon_' + Date.now();
        const buffer = event.target.result;
        socket.emit('upload_chunk', { fileId, chunkIndex: 0, chunkData: buffer }, () => {
            socket.emit('upload_merge', { fileId, fileName: file.name }, (res) => {
                if(res.success) miniForm.value.icon = res.url;
                else showToast('图标上传失败');
            });
        });
    };
    reader.readAsArrayBuffer(file);
};

const createMiniProgramAsync = () => {
    if(!miniForm.value.name || !miniForm.value.url) {
        showToast('必须填写名称和网址');
        return Promise.reject(new Error('missing_fields'));
    }
    return new Promise((resolve, reject) => {
        socket.emit('create_mini_program', miniForm.value, (res) => {
            if(res && res.success) {
                resolve(res);
            } else {
                showToast(res?.error || '创建失败');
                reject(new Error(res?.error || '创建失败'));
            }
        });
    });
};

const finishCreateMiniProgram = () => {
    showToast('小程序自动上架成功');
    showMiniProgramModal.value = false;
    miniForm.value = {name:'', url:'', desc:'', icon:''};
};

const friendList = ref(safeParseLocalArray('friends_cache'));
const pendingRequests = ref([]);
const profileModalUser = ref(null);
const toastMsg = ref('');
const showToast = (msg) => { toastMsg.value = msg; setTimeout(() => toastMsg.value = '', 2000); };
const typingStatus = reactive({});
const typingTimeouts = {};

const incomingCall = ref(null);
const outgoingCall = ref(null);

const tabs = ['chat', 'contacts', 'discover', 'me'];
const activeIndex = ref(0); 
const isInteracting = ref(false); 

const formatLatestMsg = (session) => {
  if (session.latest_type === 'audio') return '[语音]';
  if (session.latest_type === 'sticker') {
    try { const st = JSON.parse(session.latest_msg || '{}'); return st.label ? `[表情] ${st.label}` : '[表情包]'; } catch (_) { return '[表情包]'; }
  }
  if (session.latest_type === 'sprite_reply') {
    try { const sp = JSON.parse(session.latest_msg || '{}'); return `✨ ${sp.spriteName || '精灵'}: ${sp.text || ''}`; } catch (_) { return '✨ [精灵回复]'; }
  }
  if (session.latest_type === 'file' || session.latest_type === 'image') return '[图片/文件]';
  if (session.latest_type === 'location') return '[位置]';
  if (session.latest_type === 'redpacket') return '[红包]';
  if (session.latest_type === 'system' || session.latest_type === 'system_info') return session.latest_msg;
  let text = session.latest_msg || '';
  if (text.startsWith('{') && text.includes('"isMailNotify"')) {
    try { const m = JSON.parse(text); return `📧 ${m.subject || '(无主题)'} - ${m.fromName || m.fromEmail || ''}`; } catch(e) { return '📧 收到一封新邮件'; }
  }
  if (text.startsWith('{') && text.includes('"isMomentForward"')) {
    return '[转发了一条小红书动态]';
  }
  if (text.startsWith('{') && text.includes('"quote"')) {
    try { const parsed = JSON.parse(text); return parsed.text; } catch(e) { const match = text.match(/"text":"([^"]*)"/); if (match) return match[1]; return '[引用消息]'; }
  }
  return text;
};

const tabTitlesMap = {
  chat: '微信聊天列表',
  contacts: '联系人与功能入口',
  discover: '小红书发现广场',
  me: '个人中心'
};

const syncTabScreenContext = (tabName) => {
  try {
    const safeTab = tabName || currentTab.value || 'chat';
    let summary = '';
    if (safeTab === 'chat') {
      const rawList = Array.isArray(displaySessions?.value) && displaySessions.value.length > 0
        ? displaySessions.value
        : (Array.isArray(chatSessions?.value) ? chatSessions.value : []);
      const recentList = rawList.slice(0, 5);
      const preview = recentList
        .map((s) => {
          if (!s) return '';
          const msgTxt = String(formatLatestMsg(s) || '').replace(/\s+/g, ' ').slice(0, 14);
          return `${s.remark || s.name || s.id || '会话'}:${msgTxt}`;
        })
        .filter(Boolean)
        .join('；');
      summary = preview ? `最近会话：${preview}` : '当前停留在微信聊天列表';
    } else if (safeTab === 'contacts') {
      summary = `共 ${friendList?.value?.length || 0} 位好友，快捷入口包含 oo网盘、小程序商店、扫一扫`;
    } else if (safeTab === 'discover') {
      summary = '正在浏览小红书发现广场';
    } else if (safeTab === 'me') {
      summary = `当前登录账号：${currentUser?.value || ''}`;
    }
    updateScreenContext({
      page: safeTab,
      pageTitle: tabTitlesMap[safeTab] || '微信聊天列表',
      appId: '',
      appName: '',
      chatId: '',
      chatName: '',
      momentId: null,
      driveDir: '',
      summary
    });
  } catch (err) {
    console.warn('[ooChat] syncTabScreenContext skipped:', err);
  }
};

// 统一兜底同步 oo 船屏幕上下文：位于所有相关 ref 与 syncTabScreenContext 声明之后，避免 TDZ 未初始化异常
watch(
  [showMiniProgramStore, showCloudDrive, profileModalUser, currentChatTarget, showMobileSearch],
  ([miniOpen, driveOpen, profileUser, chatTarget, searchOpen], [prevMini, prevDrive, prevProfile]) => {
    if (miniOpen) {
      updateScreenContext({
        page: 'miniprogram_store',
        pageTitle: '热门小程序风云榜',
        appId: '',
        appName: '小程序商店',
        chatId: '',
        chatName: '',
        summary: '正在浏览热门小程序风云榜，可长按 oo 飞船新增小程序'
      });
      return;
    }
    if (!miniOpen && !driveOpen && !profileUser && !searchOpen) {
      if (!chatTarget) {
        syncTabScreenContext(currentTab.value);
      } else if (prevMini || prevDrive || prevProfile) {
        const activeSession = chatSessions.value.find((s) => s.id === chatTarget);
        if (activeSession && String(chatTarget).startsWith('app_')) {
          updateScreenContext({
            page: 'miniprogram',
            pageTitle: `小程序 - ${activeSession.name || chatTarget}`,
            appId: chatTarget,
            appName: activeSession.name || chatTarget,
            summary: `正在使用小程序「${activeSession.name || chatTarget}」`
          });
        } else if (activeSession) {
          const displayName = activeSession.remark || activeSession.name || chatTarget;
          updateScreenContext({
            page: 'chat',
            pageTitle: `与 ${displayName} 聊天中`,
            chatId: chatTarget,
            chatName: displayName,
            appId: '',
            appName: '',
            summary: `当前正在与 ${displayName} 聊天`
          });
        } else {
          syncTabScreenContext(currentTab.value);
        }
      }
    }
  }
);

const setTab = (index, options = {}) => {
  const safeIndex = index >= 0 && index < tabs.length ? index : 0;
  const targetTab = tabs[safeIndex];
  const willChange = currentTab.value !== targetTab;
  if (!options.skipHistory && willChange) {
    pushViewHistory();
  }
  if (Math.round(activeIndex.value) !== safeIndex) {
    triggerNavLensTravel();
  }
  activeIndex.value = safeIndex;
  currentTab.value = targetTab;
  visitedTabs[currentTab.value] = true;
  isDiscoverDetailOpen.value = false;
  syncTabScreenContext(currentTab.value);
};

const switchTab = (tab, options = {}) => {
  const safeIdx = tabs.indexOf(tab);
  const safeTab = safeIdx !== -1 ? tab : 'chat';
  const hasOverlay = !!(
    profileModalUser.value ||
    showMiniProgramStore.value ||
    showCloudDrive.value ||
    showOoMail.value ||
    showMobileSearch.value ||
    showGroupModal.value ||
    showMiniProgramModal.value ||
    showRemoteControl.value ||
    showScanner.value ||
    activeMomentOverlay.value ||
    (isMobile.value && mobileView.value === 'chat' && currentChatTarget.value)
  );
  if (!options.skipHistory && (currentTab.value !== safeTab || hasOverlay)) {
    pushViewHistory();
  }
  isInteracting.value = false; 
  currentTab.value = safeTab; 
  activeIndex.value = tabs.indexOf(safeTab); 
  visitedTabs[safeTab] = true;
  isDiscoverDetailOpen.value = false;
  mobileView.value = 'list'; 
  globalSearchQuery.value = ''; 
  contactSearchQuery.value = ''; 
  showMobileSearch.value = false; 
  profileModalUser.value = null; 
  showMiniProgramStore.value = false;
  showCloudDrive.value = false;
  showOoMail.value = false;
  showGroupModal.value = false;
  showMiniProgramModal.value = false;
  showRemoteControl.value = false;
  showScanner.value = false;
  activeMomentOverlay.value = null;
  if (safeTab === 'discover' || safeTab === 'me' || (isMobile.value && safeTab === 'chat')) {
    if (safeTab !== 'chat' || (currentChatTarget.value && currentChatTarget.value.startsWith('app_'))) {
      currentChatTarget.value = null;
    }
  }
  syncTabScreenContext(safeTab);
};

const trackStyle = computed(() => { 
    if (!isMobile.value) return {}; 
    return { 
        transform: `translate3d(${-activeIndex.value * 25}%, 0, 0)`, 
        transition: isInteracting.value ? 'none' : 'transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)' 
    }; 
});

// 分段透镜（Tabs）拖动与滑行放大动效状态（仅引入放大动画，液态玻璃参数保持 3.0 默认配置不变）
const isNavPressed = ref(false);
const isNavTraveling = ref(false);
const navDragStretch = ref(0);
let navTravelTimer = null;
let navLastX = 0;
let navLastTime = 0;

const isNavLensActive = computed(() => isInteracting.value || isNavPressed.value || isNavTraveling.value);

const triggerNavLensTravel = () => {
  isNavTraveling.value = true;
  if (navTravelTimer) clearTimeout(navTravelTimer);
  navTravelTimer = setTimeout(() => {
    isNavTraveling.value = false;
  }, 340);
};

const sliderStyle = computed(() => {
  const sx = isNavLensActive.value ? 1.12 + Math.abs(navDragStretch.value) : 1;
  const sy = isNavLensActive.value ? 1.32 - Math.abs(navDragStretch.value) * 0.35 : 1;
  return {
    '--tx': `calc(${activeIndex.value} * 100%)`,
    '--lens-sx': sx.toFixed(3),
    '--lens-sy': sy.toFixed(3),
    transition: isInteracting.value
      ? 'width 0.18s ease'
      : 'transform 0.42s cubic-bezier(0.32, 1.42, 0.52, 1)'
  };
});

// 滑块作为放大透镜经过某 Tab 时，对应图标与文字平滑凸起放大
const getNavItemLensStyle = (idx) => {
  if (!isNavLensActive.value) return {};
  const dist = Math.abs(activeIndex.value - idx);
  const proximity = Math.max(0, 1 - dist * 1.15);
  const scale = 1 + proximity * 0.16;
  return {
    transform: `scale(${scale.toFixed(3)})`,
    transition: isInteracting.value ? 'transform 0.08s linear' : 'transform 0.32s cubic-bezier(0.34, 1.56, 0.64, 1)'
  };
};

const navPillRef = ref(null);
let navStartX = 0;
let navMouseDragging = false;

const updateNavIndexFromClientX = (clientX) => {
  if (!navPillRef.value) return;
  const now = performance.now();
  const dt = Math.max(1, now - navLastTime);
  const speed = (clientX - navLastX) / dt;
  navLastX = clientX;
  navLastTime = now;
  navDragStretch.value = Math.max(-0.1, Math.min(0.1, speed * 0.07));

  const rect = navPillRef.value.getBoundingClientRect();
  const itemW = (rect.width - 10) / 4;
  const x = clientX - rect.left - 5 - itemW / 2;
  const usableWidth = Math.max(1, rect.width - 10 - itemW);
  const ratio = Math.max(0, Math.min(1, x / usableWidth));
  activeIndex.value = ratio * 3;
  if (activeIndex.value > 1.1) visitedTabs.discover = true;
  if (activeIndex.value > 2.1) visitedTabs.me = true;
  if (activeIndex.value > 0.3) visitedTabs.contacts = true;
};

const onNavTouchStart = (e) => {
  navStartX = e.touches[0].clientX;
  navLastX = navStartX;
  navLastTime = performance.now();
  isNavPressed.value = true;
  navDragStretch.value = 0;
};

const onNavTouchMove = (e) => {
  if (!navPillRef.value || !isMobile.value) return;
  const cx = e.touches[0].clientX;
  if (!isInteracting.value && Math.abs(cx - navStartX) > 6) {
    isInteracting.value = true;
  }
  if (isInteracting.value) {
    if (e.cancelable) e.preventDefault();
    updateNavIndexFromClientX(cx);
  }
};

const onNavTouchEnd = () => {
  isNavPressed.value = false;
  navDragStretch.value = 0;
  if (isInteracting.value) {
    isInteracting.value = false;
    activeIndex.value = Math.round(activeIndex.value);
    currentTab.value = tabs[activeIndex.value];
    visitedTabs[currentTab.value] = true;
    syncTabScreenContext(currentTab.value);
  }
};

const onNavMouseMove = (e) => {
  if (!navMouseDragging) return;
  if (!isInteracting.value && Math.abs(e.clientX - navStartX) > 5) {
    isInteracting.value = true;
  }
  if (isInteracting.value) {
    updateNavIndexFromClientX(e.clientX);
  }
};

const onNavMouseUp = () => {
  if (!navMouseDragging) return;
  navMouseDragging = false;
  window.removeEventListener('mousemove', onNavMouseMove);
  window.removeEventListener('mouseup', onNavMouseUp);
  onNavTouchEnd();
};

const onNavMouseDown = (e) => {
  if (e.button !== 0 || !isMobile.value) return;
  navMouseDragging = true;
  navStartX = e.clientX;
  navLastX = e.clientX;
  navLastTime = performance.now();
  isNavPressed.value = true;
  navDragStretch.value = 0;
  window.addEventListener('mousemove', onNavMouseMove);
  window.addEventListener('mouseup', onNavMouseUp);
};

const formatSessionTime = (timeStr) => { if (!timeStr) return ''; let d = new Date(timeStr.endsWith('Z') ? timeStr : timeStr.replace(' ', 'T') + 'Z'); if (isNaN(d.getTime())) return ''; const now = new Date(); const isToday = d.toDateString() === now.toDateString(); const pad = n => n.toString().padStart(2, '0'); if (isToday) return `${pad(d.getHours())}:${pad(d.getMinutes())}`; const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1); if (d.toDateString() === yesterday.toDateString()) return '昨天'; return `${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
const safeSetItem = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith('chat_history_')) { localStorage.removeItem(k); } } try { localStorage.setItem(key, value); } catch(err) {} } };
const loadMyProfile = () => { const cacheKey = `profile_cache_${currentUser.value}`; const cached = localStorage.getItem(cacheKey); if (cached) { try { myAvatar.value = JSON.parse(cached).avatar || ''; } catch(e){} } socket.emit('get_profile', currentUser.value, (data) => { if(data) { myAvatar.value = data.avatar || ''; safeSetItem(cacheKey, JSON.stringify(data)); } }); };

onMounted(() => {
  window.addEventListener('click', closeContextMenu);
  if (currentUser.value) {
    const clientDevice = detectClientDeviceInfo();
    socket.auth = {
      username: currentUser.value,
      deviceId: clientDevice.deviceId,
      deviceInfo: clientDevice
    };
    
    const triggerInitialSync = () => {
      socket.emit('request_online_status');
      fetchSessions();
      fetchContactsAndRequests();
      socket.emit('get_collected_apps', (list) => {
        if (Array.isArray(list)) {
          collectedApps.value = list;
          if (currentUser.value) safeSetItem(`collected_apps_cache_${currentUser.value}`, JSON.stringify(list));
        }
      });
      // 闲置时静默预加载发现页首屏动态数据，用户点击发现Tab时完全0毫秒进入
      if (typeof window !== 'undefined') {
        const preheatDiscover = () => {
          fetch(`${getApiBase()}/api/v3/moments?username=${encodeURIComponent(currentUser.value || '')}&limit=60`)
            .then((r) => r.json())
            .then((res) => {
              if (res && res.success && Array.isArray(res.data)) {
                const parsed = res.data.map((m) => {
                  let imgs = []; let lks = [];
                  try { imgs = JSON.parse(m.images || '[]'); } catch (_) {}
                  try { lks = JSON.parse(m.likes || '[]'); } catch (_) {}
                  return { ...m, images: imgs, likes: lks, comments_raw: m.comments };
                });
                try { localStorage.setItem('discover_moments_cache', JSON.stringify(parsed.slice(0, 60))); } catch (_) {}
              }
            })
            .catch(() => {});
        };
        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(preheatDiscover, { timeout: 2000 });
        } else {
          setTimeout(preheatDiscover, 1000);
        }
      }
    };

    socket.off('connect', triggerInitialSync);
    socket.on('connect', triggerInitialSync);
    socket.off('online_status_update'); socket.on('online_status_update', (data) => {
      const users = Array.isArray(data?.users) ? data.users : [];
      onlineUsersList.value = users;
      if (currentUser.value) safeSetItem(`online_users_cache_${currentUser.value}`, JSON.stringify(users));
    });
    
    if (socket.connected && socket.auth?.username !== currentUser.value) {
      try { socket.disconnect(); } catch (_) {}
    }
    if (!socket.connected) {
      socket.connect();
    } else {
      triggerInitialSync();
    }
    setTimeout(() => syncTabScreenContext(currentTab.value), 400);
    
    loadMyProfile(); 
    
    socket.off('global_profile_updated'); socket.on('global_profile_updated', () => { loadMyProfile(); fetchSessions(); fetchContactsAndRequests(); });
    socket.off('receive_message', handleGlobalReceiveMessage); socket.on('receive_message', handleGlobalReceiveMessage);
    socket.off('new_friend_request'); socket.on('new_friend_request', () => fetchContactsAndRequests());
    socket.off('friends_list_updated'); socket.on('friends_list_updated', () => { fetchContactsAndRequests(); fetchSessions(); });
    socket.off('session_updated'); socket.on('session_updated', () => fetchSessions());
    socket.off('message_recalled'); socket.on('message_recalled', () => fetchSessions());
    socket.off('force_logout');
    socket.on('force_logout', (payload) => {
      try { socket.disconnect(); } catch (_) {}
      clearAllChatRuntimeCache(true);
      localStorage.removeItem('wechat_username');
      alert(payload?.reason || '当前设备已被远程下线，请重新登录');
      router.replace('/login');
    });
    
    socket.off('remote_call');
    socket.on('remote_call', (data) => {
      const callTarget = data.senderPeerId || data.sender;
      if (data.sender === currentUser.value) {
        console.log('[Remote Control] Self-control call from peer:', callTarget);
        remoteControlMode.value = 'host';
        remoteControlTargetId.value = callTarget;
        showRemoteControl.value = true;
      } else {
        if (confirm(`微信用户 ${data.sender} 正在请求远程协助您的电脑，是否同意共享您的屏幕？`)) {
          remoteControlMode.value = 'host';
          remoteControlTargetId.value = callTarget;
          showRemoteControl.value = true;
        }
      }
    });

    socket.off('message_failed'); 
    socket.on('message_failed', (data) => {
        showToast(data.error || '消息发送失败');
        const currentList = [...chatSessions.value];
        const existingIdx = currentList.findIndex(s => s.id === currentChatTarget.value);
        if (existingIdx > -1) {
            const sessionToMove = { ...currentList[existingIdx], latest_msg: '【消息发送失败】' + data.error, latest_type: 'system', latest_time: new Date().toISOString() };
            currentList.splice(existingIdx, 1); currentList.unshift(sessionToMove); chatSessions.value = currentList; safeSetItem(`sessions_${currentUser.value}`, JSON.stringify(currentList));
        }
    });

    socket.off('user_typing'); socket.on('user_typing', (data) => { 
      const s = data.sender; 
      typingStatus[s] = true; 
      clearTimeout(typingTimeouts[s]); 
      typingTimeouts[s] = setTimeout(() => { typingStatus[s] = false; }, 3000); 
    });
    
    socket.off('incoming_call'); 
    socket.on('incoming_call', (data) => { 
        if(data.callerId !== currentUser.value) incomingCall.value = data; 
    });
    
    socket.off('call_cancelled'); socket.on('call_cancelled', () => { incomingCall.value = null; showToast('对方已取消通话'); });
    
    socket.off('call_accepted'); 
    socket.on('call_accepted', (res) => { 
        if (outgoingCall.value) { 
            const room = outgoingCall.value.roomId; 
            const cType = res.callType || 'webrtc'; 
            outgoingCall.value = null; 
            showToast('对方已接听，正在连接...'); 
            if (cType === 'trtc') {
                router.push(`/call/trtc?roomId=${room}&role=caller`); 
            } else {
                router.push(`/call?roomId=${room}&role=caller`); 
            }
        } 
    }); 
    socket.off('call_rejected'); socket.on('call_rejected', () => { outgoingCall.value = null; showToast('对方拒绝了视频通话'); });
  }
});

const handleGlobalReceiveMessage = (msg) => {
  if (msg.type === 'nudge') {
    window.dispatchEvent(new CustomEvent('trigger-window-shake'));
  }
  let targetSession = msg.receiver.startsWith('group_') ? msg.receiver : (msg.sender === currentUser.value ? msg.receiver : msg.sender);
  const currentList = [...chatSessions.value];
  const existingIdx = currentList.findIndex(s => s.id === targetSession);

  if (existingIdx > -1) {
    const updatedSession = { ...currentList[existingIdx], latest_msg: msg.content, latest_type: msg.type, latest_time: msg.created_at };
    currentList.splice(existingIdx, 1); currentList.unshift(updatedSession);
  } else { 
    currentList.unshift({ id: targetSession, name: msg.sender_nickname || targetSession, isGroup: targetSession.startsWith('group_'), latest_msg: msg.content, latest_type: msg.type, latest_time: msg.created_at }); 
  }
  
  chatSessions.value = currentList; 
  safeSetItem(`sessions_${currentUser.value}`, JSON.stringify(currentList));
  
  const hasTopOverlay = !!(profileModalUser.value || showMiniProgramStore.value || showCloudDrive.value || showMobileSearch.value);
  const isCurrentChatting = !hasTopOverlay && currentTab.value === 'chat' && currentChatTarget.value === targetSession && (!isMobile.value || mobileView.value === 'chat');

  if (!isCurrentChatting && msg.sender !== currentUser.value) {
    unreadCounts.value = { ...unreadCounts.value, [targetSession]: (unreadCounts.value[targetSession] || 0) + 1 };
    // 应用内任何页面收到新消息：弹出 iPhone 同款顶部悬浮通知（支持点击直达或原地快捷回复）
    triggerInAppBanner(msg, targetSession);
  }
  if (hiddenChats.value.includes(targetSession)) {
      hiddenChats.value = hiddenChats.value.filter(id => id !== targetSession);
      localStorage.setItem(`hidden_${currentUser.value}`, JSON.stringify(hiddenChats.value));
  }

  if (msg.sender) typingStatus[msg.sender] = false;  

  if (msg.sender !== currentUser.value && (isAppInBackground.value || !isCurrentChatting)) {
    if (typeof plus !== 'undefined') {
      if (plus.device && plus.device.vibrate) plus.device.vibrate(200);
      if (plus.push) {
        const title = msg.sender_nickname || msg.sender;
        let contentStr = '';
        if (msg.type === 'text') {
          let text = msg.content || '';
          if (text.startsWith('{') && text.includes('"quote"')) {
            try { 
              const parsed = JSON.parse(text); 
              contentStr = parsed.text; 
            } catch(e) { 
              const match = text.match(/"text":"([^"]*)"/); 
              contentStr = match ? match[1] : '[引用消息]'; 
            }
          } else {
            contentStr = text;
          }
        } else if (msg.type === 'audio') {
          contentStr = '[语音消息]';
        } else if (msg.type === 'location') {
          contentStr = '[位置信息]';
        } else {
          contentStr = '[图片/文件]';
        }
        plus.push.createMessage(contentStr, JSON.stringify(msg), { title: title, cover: false, sound: 'system' });
      }
    }
  }
};

onUnmounted(() => { 
  socket.off('connect');
  socket.off('global_profile_updated'); 
  socket.off('receive_message', handleGlobalReceiveMessage); 
  socket.off('message_recalled'); 
  socket.off('message_failed'); 
  // 核心清理：解除全部呼叫和远程协助监听事件，杜绝卸载后的内存闭包悬空
  socket.off('incoming_call');
  socket.off('call_accepted');
  socket.off('call_rejected');
  socket.off('call_cancelled');
  socket.off('remote_call');
});

const handleLocalMessageSent = (msg) => {
  let targetSession = msg.receiver; const currentList = [...chatSessions.value];
  const existingIdx = currentList.findIndex(s => s.id === targetSession);
  if (existingIdx > -1) {
    const sessionToMove = { ...currentList[existingIdx], latest_msg: msg.content, latest_type: msg.type, latest_time: msg.created_at };
    currentList.splice(existingIdx, 1); currentList.unshift(sessionToMove); chatSessions.value = currentList; safeSetItem(`sessions_${currentUser.value}`, JSON.stringify(currentList));
  } else {
    currentList.unshift({ id: targetSession, name: msg.receiver, isGroup: targetSession.startsWith('group_'), latest_msg: msg.content, latest_type: msg.type, latest_time: msg.created_at });
    chatSessions.value = currentList; safeSetItem(`sessions_${currentUser.value}`, JSON.stringify(currentList));
  }
};

const fetchSessions = () => { 
  socket.emit('get_recent_sessions', (sessions) => { 
    
    let newUnreadCounts = { ...unreadCounts.value };
    sessions.forEach(s => {
      if (s.unread !== undefined && s.unread > 0) {
        newUnreadCounts[s.id] = s.unread;
      }
    });
    unreadCounts.value = newUnreadCounts;

    if(JSON.stringify(chatSessions.value) !== JSON.stringify(sessions)) { 
      chatSessions.value = sessions; 
      safeSetItem(`sessions_${currentUser.value}`, JSON.stringify(sessions)); 
      sessions.slice(0, 10).forEach(session => { 
        const cacheKey = getChatHistoryKey(currentUser.value, session.id); 
        if (!localStorage.getItem(cacheKey)) { 
          socket.emit('get_history', { target: session.id, offset: 0 }, (historyMsgs) => { 
            if (Array.isArray(historyMsgs) && historyMsgs.length > 0) safeSetItem(cacheKey, JSON.stringify(historyMsgs)); 
          }); 
        } 
      }); 
    } 
  }); 
};

const chatHistoryStack = ref([]);
const openedFromStore = ref(false);
const openedFromContacts = ref(false);

// ==================== 3.2 全站统一动作级返回历史栈 ====================
const viewHistoryStack = ref([]);
let isRestoringHistory = false;

const captureViewSnapshot = () => ({
  tab: currentTab.value || 'chat',
  mobileView: mobileView.value || 'list',
  chatTarget: currentChatTarget.value || null,
  chatName: currentChatName.value || '',
  chatProductMoment: currentChatProductMoment.value || null,
  chatIsTemp: !!isCurrentChatTemp.value,
  profileModalUser: profileModalUser.value || null,
  showMiniProgramStore: !!showMiniProgramStore.value,
  showCloudDrive: !!showCloudDrive.value,
  driveJumpFilePath: driveJumpFilePath.value || '',
  showOoMail: !!showOoMail.value,
  showMobileSearch: !!showMobileSearch.value,
  showGroupModal: !!showGroupModal.value,
  showMiniProgramModal: !!showMiniProgramModal.value,
  showRemoteControl: !!showRemoteControl.value,
  showScanner: !!showScanner.value,
  activeMomentOverlay: activeMomentOverlay.value || null
});

const getSnapshotKey = (s) => {
  if (!s) return '';
  return [
    s.tab,
    s.mobileView,
    s.chatTarget || '',
    s.profileModalUser || '',
    s.showMiniProgramStore ? 1 : 0,
    s.showCloudDrive ? 1 : 0,
    s.showOoMail ? 1 : 0,
    s.showMobileSearch ? 1 : 0,
    s.showGroupModal ? 1 : 0,
    s.showMiniProgramModal ? 1 : 0,
    s.showRemoteControl ? 1 : 0,
    s.showScanner ? 1 : 0,
    s.activeMomentOverlay?.id || ''
  ].join('|');
};

const pushViewHistory = () => {
  if (isRestoringHistory) return;
  const snap = captureViewSnapshot();
  const key = getSnapshotKey(snap);
  const top = viewHistoryStack.value[viewHistoryStack.value.length - 1];
  if (top && getSnapshotKey(top) === key) return;
  viewHistoryStack.value.push(snap);
  if (viewHistoryStack.value.length > 40) {
    viewHistoryStack.value.shift();
  }
};

const syncRestoredScreenContext = () => {
  if (showMiniProgramStore.value) {
    updateScreenContext({
      page: 'miniprogram_store',
      pageTitle: '热门小程序风云榜',
      appId: '',
      appName: '小程序商店',
      chatId: '',
      chatName: '',
      summary: '正在浏览热门小程序风云榜，可长按 oo 飞船新增小程序'
    });
    return;
  }
  if (showCloudDrive.value) {
    updateScreenContext({ page: 'drive', pageTitle: 'oo网盘' });
    return;
  }
  if (showOoMail.value) {
    updateScreenContext({ page: 'oomail', pageTitle: 'oo邮箱' });
    return;
  }
  if (profileModalUser.value) {
    const u = profileModalUser.value;
    updateScreenContext({
      page: 'profile',
      pageTitle: u.startsWith('group_') ? '群聊资料' : `个人主页 - ${u}`,
      chatId: '',
      chatName: '',
      appId: '',
      appName: ''
    });
    return;
  }
  if (currentChatTarget.value && (!isMobile.value || mobileView.value === 'chat')) {
    const id = currentChatTarget.value;
    if (String(id).startsWith('app_')) {
      updateScreenContext({
        page: 'miniprogram',
        pageTitle: currentChatName.value || '小程序',
        appId: id,
        appName: currentChatName.value || id,
        chatId: '',
        chatName: ''
      });
    } else {
      updateScreenContext({
        page: 'chat_detail',
        pageTitle: `与 ${currentChatName.value || id} 的聊天`,
        chatId: id,
        chatName: currentChatName.value || id,
        appId: '',
        appName: ''
      });
    }
    return;
  }
  syncTabScreenContext(currentTab.value);
};

const restoreViewSnapshot = (snap) => {
  if (!snap) return;
  isRestoringHistory = true;
  try {
    const targetTab = tabs.includes(snap.tab) ? snap.tab : 'chat';
    currentTab.value = targetTab;
    activeIndex.value = tabs.indexOf(targetTab);
    visitedTabs[targetTab] = true;
    isDiscoverDetailOpen.value = false;

    mobileView.value = snap.mobileView || 'list';
    currentChatTarget.value = snap.chatTarget || null;
    currentChatName.value = snap.chatName || '';
    currentChatProductMoment.value = snap.chatProductMoment || null;
    isCurrentChatTemp.value = !!snap.chatIsTemp;

    profileModalUser.value = snap.profileModalUser || null;
    showMiniProgramStore.value = !!snap.showMiniProgramStore;
    showCloudDrive.value = !!snap.showCloudDrive;
    driveJumpFilePath.value = snap.driveJumpFilePath || '';
    showOoMail.value = !!snap.showOoMail;
    showMobileSearch.value = !!snap.showMobileSearch;
    if (!showMobileSearch.value) {
      globalSearchQuery.value = '';
      searchGlobalResults.value = { users: [], messages: [], groups: [], files: [], moments: [] };
    }
    showGroupModal.value = !!snap.showGroupModal;
    showMiniProgramModal.value = !!snap.showMiniProgramModal;
    showRemoteControl.value = !!snap.showRemoteControl;
    if (!showRemoteControl.value) {
      remoteControlMode.value = '';
      remoteControlTargetId.value = '';
    }
    showScanner.value = !!snap.showScanner;
    activeMomentOverlay.value = snap.activeMomentOverlay || null;
  } finally {
    nextTick(() => {
      isRestoringHistory = false;
      syncRestoredScreenContext();
    });
  }
};

const goBackToPreviousAction = () => {
  if (isRestoringHistory) return true;
  const currentKey = getSnapshotKey(captureViewSnapshot());
  while (viewHistoryStack.value.length > 0) {
    const prev = viewHistoryStack.value.pop();
    if (getSnapshotKey(prev) !== currentKey) {
      restoreViewSnapshot(prev);
      return true;
    }
  }
  // 历史栈已空时的逐级降落兜底（绝不退出应用）
  if (activeMomentOverlay.value) { activeMomentOverlay.value = null; syncRestoredScreenContext(); return true; }
  if (showGroupModal.value) { showGroupModal.value = false; showGroupSearchInput.value = false; groupFriendSearchQuery.value = ''; syncRestoredScreenContext(); return true; }
  if (showMiniProgramModal.value) { showMiniProgramModal.value = false; syncRestoredScreenContext(); return true; }
  if (showScanner.value) { showScanner.value = false; syncRestoredScreenContext(); return true; }
  if (showRemoteControl.value) { showRemoteControl.value = false; remoteControlMode.value = ''; remoteControlTargetId.value = ''; syncRestoredScreenContext(); return true; }
  if (showMobileSearch.value) { showMobileSearch.value = false; globalSearchQuery.value = ''; searchGlobalResults.value = { users: [], messages: [], groups: [], files: [], moments: [] }; syncRestoredScreenContext(); return true; }
  if (profileModalUser.value) { profileModalUser.value = null; syncRestoredScreenContext(); return true; }
  if (showOoMail.value) { showOoMail.value = false; syncRestoredScreenContext(); return true; }
  if (showCloudDrive.value) { showCloudDrive.value = false; driveJumpFilePath.value = ''; syncRestoredScreenContext(); return true; }
  if (showMiniProgramStore.value) { showMiniProgramStore.value = false; syncRestoredScreenContext(); return true; }
  if (currentChatTarget.value && (!isMobile.value || mobileView.value === 'chat')) {
    currentChatTarget.value = null;
    mobileView.value = 'list';
    syncTabScreenContext(currentTab.value);
    return true;
  }
  if (currentTab.value !== 'chat') {
    switchTab('chat', { skipHistory: true });
    return true;
  }
  return true;
};

const handleOverlayClose = (kind) => {
  if (isRestoringHistory) return;
  if (viewHistoryStack.value.length > 0) {
    goBackToPreviousAction();
    return;
  }
  if (kind === 'miniprogram_store') showMiniProgramStore.value = false;
  else if (kind === 'cloud_drive') { showCloudDrive.value = false; driveJumpFilePath.value = ''; }
  else if (kind === 'oo_mail') showOoMail.value = false;
  else if (kind === 'profile' || kind === 'group_profile') profileModalUser.value = null;
  else if (kind === 'scanner') showScanner.value = false;
  else if (kind === 'remote_control') { showRemoteControl.value = false; remoteControlMode.value = ''; remoteControlTargetId.value = ''; }
  else if (kind === 'group_modal') { showGroupModal.value = false; showGroupSearchInput.value = false; groupFriendSearchQuery.value = ''; }
  else if (kind === 'mini_program_modal') showMiniProgramModal.value = false;
  else if (kind === 'mobile_search') { showMobileSearch.value = false; globalSearchQuery.value = ''; searchGlobalResults.value = { users: [], messages: [], groups: [], files: [], moments: [] }; }
  syncRestoredScreenContext();
};

const openGroupModal = () => {
  pushViewHistory();
  profileModalUser.value = null;
  showMiniProgramStore.value = false;
  showCloudDrive.value = false;
  showOoMail.value = false;
  showMobileSearch.value = false;
  showGroupModal.value = true;
};

const openScannerModal = () => {
  pushViewHistory();
  showScanner.value = true;
};

const openRemoteControlModal = () => {
  pushViewHistory();
  showRemoteControl.value = true;
};

const openMobileSearchModal = () => {
  pushViewHistory();
  profileModalUser.value = null;
  showMiniProgramStore.value = false;
  showCloudDrive.value = false;
  showOoMail.value = false;
  showMobileSearch.value = true;
  nextTick(() => globalSearchInput.value?.focus());
};

const goBackToList = () => {
  goBackToPreviousAction();
};

const handleGlobalSearch = () => { 
    if(!globalSearchQuery.value.trim()) { 
        searchGlobalResults.value = { users: [], messages: [], groups: [], files: [], moments: [] }; 
        return; 
    } 
    // 搜联系人、群、记录
    socket.emit('search_global', globalSearchQuery.value, (res) => { 
        searchGlobalResults.value = { ...searchGlobalResults.value, ...res }; 
    }); 
    // 搜云盘文件
    socket.emit('alist_get_files', (res) => {
        if (res && res.success) {
            const matchedFiles = res.data.filter(f => f.name.toLowerCase().includes(globalSearchQuery.value.toLowerCase())).slice(0, 10);
            searchGlobalResults.value = { ...searchGlobalResults.value, files: matchedFiles };
        }
    });
};

const handleContactSearch = (query) => { if(!query.trim()) { contactSearchResults.value = []; return; } socket.emit('search_contact', query, (res) => { contactSearchResults.value = res; }); };
const closeMobileSearch = () => {
  handleOverlayClose('mobile_search');
};

const openFileInDrive = (file) => {
    pushViewHistory();
    showMobileSearch.value = false;
    globalSearchQuery.value = '';
    searchGlobalResults.value = { users: [], messages: [], groups: [], files: [], moments: [] };
    showCloudDrive.value = true;
};

const locateMessage = (msgData) => {
  pushViewHistory();
  const targetSessionId = msgData.receiver.startsWith('group_') ? msgData.receiver : (msgData.sender === currentUser.value ? msgData.receiver : msgData.sender); 
  currentChatTarget.value = targetSessionId; 
  const sInfo = chatSessions.value.find(s => s.id === targetSessionId); 
  currentChatName.value = sInfo ? sInfo.name : targetSessionId; 
  globalSearchQuery.value = ''; 
  searchGlobalResults.value = { users: [], messages: [], groups: [], files:[] }; 
  showMobileSearch.value = false;
  setTab(0, { skipHistory: true }); 
  mobileView.value = 'chat'; 
  
  currentUnreadCount.value = unreadCounts.value[targetSessionId] || 0;
  unreadCounts.value = { ...unreadCounts.value, [targetSessionId]: 0 }; 
};

const activeMomentOverlay = ref(null);

const handleOpenMomentOverlay = (momentId) => {
  if (!momentId) return;
  socket.emit('get_moment_detail', { id: momentId }, (res) => {
    if (res && res.success && res.moment) {
      activeMomentOverlay.value = res.moment;
    } else {
      alert('动态不存在或已被作者删除');
    }
  });
};

const getMomentImages = (imagesStr) => {
  if (!imagesStr) return [];
  try {
    return typeof imagesStr === 'string' ? JSON.parse(imagesStr) : imagesStr;
  } catch (e) {
    return [];
  }
};

const startChatFromMoment = (authorUsername) => {
  if (!authorUsername) return;
  activeMomentOverlay.value = null;
  startPrivateChat(authorUsername);
};

const openChatSession = (session) => { 
  if (!session || !session.id) return;
  const alreadyViewingSame =
    currentChatTarget.value === session.id &&
    (!isMobile.value || mobileView.value === 'chat') &&
    !showMiniProgramStore.value &&
    !showCloudDrive.value &&
    !showOoMail.value &&
    !profileModalUser.value &&
    !showMobileSearch.value;
  if (alreadyViewingSame) return;

  // 在切换进入新聊天/小程序前，完整记录当前动作页面快照，以便返回精准回到上一个动作的页面
  pushViewHistory();

  openedFromStore.value = !!session.fromStore;

  const isMiniApp = String(session.id).startsWith('app_');
  const isFromContactsMp = currentTab.value === 'contacts' && (isMiniApp || session.fromStore);
  openedFromContacts.value = isFromContactsMp;

  // 移动端通过全屏浮层覆盖展示，不强行篡改底层 Tab；桌面端仅在当前 Tab 没有 ChatWindow 挂载槽时切到 chat Tab
  if (!isMobile.value && currentTab.value !== 'chat' && !isFromContactsMp) {
    setTab(0, { skipHistory: true });
  }
  showMiniProgramStore.value = false;
  showCloudDrive.value = false;
  showOoMail.value = false;
  showMobileSearch.value = false;
  profileModalUser.value = null;

  // 如果会话列表中没有该小程序或联系人，将其添加到会话列表首位
  if (!chatSessions.value.find(s => s.id === session.id)) {
    chatSessions.value.unshift({
      id: session.id,
      name: session.name || session.id,
      isGroup: !!session.isGroup,
      avatar: session.avatar || '',
      latest_msg: isMiniApp ? '点击打开小程序工作台' : '',
      latest_time: new Date().toISOString()
    });
  }

  // 如果传入了预加载的 url，立即同步写入本地缓存
  if (session.url && session.id) {
    const existingCache = JSON.parse(localStorage.getItem(`profile_cache_${session.id}`) || '{}');
    localStorage.setItem(`profile_cache_${session.id}`, JSON.stringify({
      ...existingCache,
      location: session.url,
      nickname: session.name || existingCache.nickname || session.id
    }));
  }

  currentChatTarget.value = session.id; 
  currentChatName.value = session.name || session.id; 
  currentChatProductMoment.value = session.productMoment || null;
  isCurrentChatTemp.value = session.isTemp || false;
  mobileView.value = 'chat'; 
  
  currentUnreadCount.value = unreadCounts.value[session.id] || 0;
  unreadCounts.value = { ...unreadCounts.value, [session.id]: 0 }; 

  // 新增行为统计
  if (session.id) {
    if (isMiniApp) {
      recordQuickAction(session.id, 'app');
    } else if (!session.isGroup && onlineUsersList.value && onlineUsersList.value.includes(session.id)) {
      recordQuickAction(session.id, 'friend');
    }
  }
};

const startChatWith = (targetUsername, options = {}) => {
    const session = {
       id: targetUsername,
       name: targetUsername,
       isGroup: false,
       productMoment: options.productMoment,
       isTemp: options.isTemp
    };
    if (!chatSessions.value.find(s => s.id === targetUsername)) {
        chatSessions.value.unshift(session);
    } else {
        const existing = chatSessions.value.find(s => s.id === targetUsername);
        existing.productMoment = options.productMoment;
        existing.isTemp = options.isTemp;
    }
    openChatSession(session);
};

const openProfile = (username) => {
  if (!username) return;
  if (profileModalUser.value === username) return;
  pushViewHistory();
  showMiniProgramStore.value = false;
  showCloudDrive.value = false;
  showOoMail.value = false;
  showMobileSearch.value = false;
  profileModalUser.value = username; 
  updateScreenContext({
    page: 'profile',
    pageTitle: username?.startsWith('group_') ? '群聊资料' : `个人主页 - ${username}`,
    chatId: '',
    chatName: '',
    appId: '',
    appName: '',
    summary: `正在查看 ${username} 的资料`
  });
};

const openMiniProgramStoreModal = () => {
  if (showMiniProgramStore.value) return;
  pushViewHistory();
  profileModalUser.value = null;
  showCloudDrive.value = false;
  showOoMail.value = false;
  showMobileSearch.value = false;
  showGroupModal.value = false;
  showMiniProgramStore.value = true;
  updateScreenContext({
    page: 'miniprogram_store',
    pageTitle: '热门小程序风云榜',
    appId: '',
    appName: '小程序商店',
    chatId: '',
    chatName: '',
    summary: '正在浏览热门小程序风云榜，可长按 oo 飞船新增小程序'
  });
};

const openCloudDriveModal = () => {
  if (showCloudDrive.value) return;
  pushViewHistory();
  profileModalUser.value = null;
  showMiniProgramStore.value = false;
  showOoMail.value = false;
  showMobileSearch.value = false;
  showCloudDrive.value = true;
};

const openOoMailModal = () => {
  if (showOoMail.value) return;
  pushViewHistory();
  profileModalUser.value = null;
  showMiniProgramStore.value = false;
  showCloudDrive.value = false;
  showMobileSearch.value = false;
  showOoMail.value = true;
};

const startPrivateChat = (friendName) => { openChatSession({ id: friendName, name: friendName, isGroup: false }); };

const fetchContactsAndRequests = () => { 
    const friendsKey = `friends_cache_${currentUser.value || 'Guest'}`;
    try {
      const cached = localStorage.getItem(friendsKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) friendList.value = parsed;
      }
    } catch (_) {
      try { localStorage.removeItem(friendsKey); } catch (__) {}
    }
    
    socket.emit('get_friends', (list) => {
        if (Array.isArray(list)) {
          friendList.value = list;
          safeSetItem(friendsKey, JSON.stringify(list));
        }
    }); 
    socket.emit('get_friend_requests', (reqs) => {
        if (Array.isArray(reqs)) pendingRequests.value = reqs;
    });
};

const sendFriendReq = (targetUser) => { 
  if (searchGlobalResults.value && searchGlobalResults.value.users) {
    const userInGlobal = searchGlobalResults.value.users.find(u => u.username === targetUser);
    if (userInGlobal) userInGlobal.isPending = true;
  }
  if (contactSearchResults.value) {
    const userInContact = contactSearchResults.value.find(u => u.username === targetUser);
    if (userInContact) userInContact.isPending = true;
  }
  socket.emit('send_friend_request', targetUser, (res) => { 
    if(res.success) { showToast('请求已发送'); handleContactSearch(); handleGlobalSearch(); profileModalUser.value = null;} 
  }); 
};

const handleReq = (id, sender, action) => { socket.emit('handle_friend_request', { id, sender, action }, (res) => { if(res.success) fetchContactsAndRequests(); }); };
const joinGroup = (groupId) => { socket.emit('join_group', groupId, (res) => { if(res.success) { showToast('成功加入群聊'); handleGlobalSearch(); fetchSessions(); } }); };
const createGroupAsync = () => {
    if(!newGroupName.value) {
        showToast('请输入群聊名称');
        return Promise.reject(new Error('missing_group_name'));
    }
    if(selectedFriendsForGroup.value.length === 0) {
        showToast('请选择好友');
        return Promise.reject(new Error('missing_members'));
    }
    return new Promise((resolve, reject) => {
        socket.emit('create_group', { groupName: newGroupName.value, members: selectedFriendsForGroup.value }, (res) => {
            if(res && res.success) {
                resolve(res);
            } else {
                showToast(res?.error || '创建失败');
                reject(new Error(res?.error || '创建失败'));
            }
        });
    });
};

const finishCreateGroup = () => {
    showToast('创建成功');
    closeGroupModal();
    newGroupName.value = '';
    selectedFriendsForGroup.value = [];
    fetchSessions();
};
const handleGroupClose = () => { fetchSessions(); };

const startVideoCall = (targetId, targetName, callType = 'webrtc') => { 
    const roomId = `call_${currentUser.value}_${targetId}_${Date.now()}`; 
    outgoingCall.value = { targetId, targetName: targetName || targetId, roomId }; 
    socket.emit('call_request', { targetId, roomId, callType }); 
};
provide('startVideoCall', startVideoCall); 

const cancelOutgoingCall = () => { 
    if (outgoingCall.value) { 
        socket.emit('call_cancel', { targetId: outgoingCall.value.targetId }); 
        outgoingCall.value = null; 
    } 
};

const acceptCall = () => { 
    const room = incomingCall.value.roomId; 
    const cType = incomingCall.value.callType || 'webrtc';
    
    socket.emit('call_accept', { targetId: incomingCall.value.callerId, roomId: room, callType: cType }); 
    incomingCall.value = null; 
    
    if (cType === 'trtc') {
        router.push(`/call/trtc?roomId=${room}&role=callee`); 
    } else {
        router.push(`/call?roomId=${room}&role=callee`); 
    }
};

const rejectCall = () => { socket.emit('call_reject', { targetId: incomingCall.value.callerId }); incomingCall.value = null; };
const logout = () => {
  clearAllChatRuntimeCache(true);
  localStorage.removeItem('wechat_username');
  try { socket.disconnect(); } catch (_) {}
  router.push('/login');
};
</script>

<style scoped>
* { margin: 0; padding: 0; box-sizing: border-box !important; -webkit-tap-highlight-color: transparent; }
:global(html), :global(body) { margin: 0; padding: 0; overflow: hidden; }

/* 电脑端默认布局：使用统一的全局背景色变量 --app-bg 并 100% 物理贴合视口 */
.app-wrapper { height: 100%; max-height: 100%; width: 100%; display: flex; overflow: hidden; font-family: -apple-system, sans-serif; position: relative; background: var(--app-bg, #f5f5f5); transition: background-color 0.3s; }

/* ======== iOS 切换后台的极客特效 ======== */
.layout-container { display: flex; width: 100%; height: 100%; min-height: 0; position: relative; background: var(--app-bg); overflow: hidden !important; max-width: 100%; transition: background-color 0.4s ease; }

.main-content-track { flex: 1; min-width: 0; min-height: 0; height: 100%; display: flex; width: 100%; will-change: transform; transform: translateZ(0); -webkit-backface-visibility: hidden; backface-visibility: hidden; }

/* .track-pane 作为常驻页面，修复 CSS 兼容性并加入极致缩放阴影 */
.track-pane { 
    width: 100%; height: 100%; flex-shrink: 0; display: flex; flex-direction: column; overflow: hidden; background: var(--app-bg); position: relative; contain: content; transform-origin: center center; 
    transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), border-radius 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.4s ease, opacity 0.4s; 
    will-change: transform, border-radius, opacity; 
    border: none; 
}

/* 缩放触发时的子页面形态 */
.is-shrinking .track-pane { 
    transform: scale(0.88) translateY(3vh) translateZ(0); 
    border-radius: 36px; 
    border: 1px solid rgba(255,255,255,0.1); 
    box-shadow: 0 15px 40px rgba(0,0,0,0.4); 
    opacity: 0.9;
}
/* ===================================== */

.sidebar { width: 60px; min-width: 60px; flex-shrink: 0; background: var(--nav-bg, #e0e0e0); display: flex; flex-direction: column; align-items: center; padding-top: 30px; padding-bottom: 20px; color: #999; position: relative; z-index: 10; height: 100%; box-sizing: border-box; border-right: 1px solid rgba(0,0,0,0.05); }
.nav-icons { flex: 1; display: flex; flex-direction: column; align-items: center; width: 100%; gap: 15px;}
.bottom-icons { margin-top: auto; display: flex; flex-direction: column; align-items: center; width: 100%; }

.icon { width: 100%; height: 50px; display: flex; justify-content: center; align-items: center; cursor: pointer; position: relative; z-index: 20; color: #8e8e93; transition: color 0.3s;}
.icon svg { pointer-events: none; width: 24px; height: 24px; stroke: currentColor; }
/* 全局左侧边栏高亮应用主题色 */
.icon:hover, .icon.active { color: var(--theme-color, #07c160); }

.avatar { width: 38px; height: 38px; background-color: var(--theme-color, #07c160); color: white; border-radius: var(--avatar-radius, 50%) !important; overflow: hidden; display: flex; align-items: center; justify-content: center; font-size: 17px; margin-bottom: 30px; cursor: pointer; position: relative; z-index: 50; }

.red-dot { position: absolute; top: 12px; right: 6px; width: 8px; height: 8px; background: #ff4d4f; border-radius: 50%; border: 2px solid #2e2e2e;}
.unread-badge { position: absolute; top: 8px; right: 0px; background: #ff4d4f; color: white; font-size: 10px; padding: 2px 5px; border-radius: 10px; font-weight: bold; border: 2px solid #2e2e2e;}

/* 聊天列表面板：电脑端顶部液态玻璃搜索框悬浮无遮罩，下滑列表可通透穿过搜索框 */
.chat-list-panel { width: 280px; min-width: 280px; flex-shrink: 0; background: var(--app-bg); border-right: 1px solid rgba(0,0,0,0.05); display: flex; flex-direction: column; position: relative; height: 100%; transition: background-color 0.3s;}
.list-header-wrapper { position: absolute; top: 0; left: 0; right: 0; height: 60px; padding: 0 14px; display: flex; align-items: center; background: transparent !important; border-bottom: none !important; z-index: 30; pointer-events: none; box-sizing: border-box; }
.search-bar { flex: 1; display: flex; gap: 8px; justify-content: center; pointer-events: auto; }
.search-bar input { flex: 1; padding: 6px 14px; border: 1px solid rgba(0,0,0,0.1); border-radius: 20px; background: rgba(255,255,255,0.4); color: var(--text-primary); outline: none; font-size: 12px; transition: background 0.3s;}
.add-btn { width: 28px; border: none; background: transparent; border-radius: 4px; cursor: pointer; display:flex; justify-content:center; align-items:center; font-size:18px; color: var(--text-secondary);}

.scroll-list-area { flex: 1; overflow-y: auto; overflow-x: hidden; }
.scroll-list-area::-webkit-scrollbar { width: 4px; }
.scroll-list-area::-webkit-scrollbar-thumb { background: #d0d0d0; border-radius: 2px; }
.section-title { font-size: 11px; color: #999; padding: 10px 15px 5px; background: rgba(0,0,0,0.05);}
.empty-text { font-size: 12px; color: #999; padding: 15px; text-align: center;}
.list-item { display: flex; padding: 12px 15px; cursor: pointer; align-items: center; transition: background 0.2s; background: var(--list-item-bg, var(--app-bg)); position: relative; z-index: 2; }
.list-item::after { content: ""; position: absolute; inset: 0; background: rgba(0,0,0,0.05); pointer-events: none; opacity: 0; transition: opacity 0.2s; z-index: 3; }
.list-item:hover::after { opacity: 1; }
.context-item:hover { background: rgba(0,0,0,0.05); }
.list-item.pinned { background: var(--list-item-bg, var(--app-bg)) !important; }
.list-item.pinned::before { content: ""; position: absolute; inset: 0; background: rgba(0,0,0,0.04); z-index: -1; pointer-events: none; }
.list-item.active { background: var(--theme-color, #07c160) !important; }
.list-item.active .name, .list-item.active .item-desc, .list-item.active .session-time { color: white !important; }
.list-item.active .typing-text { color: rgba(255,255,255,0.8) !important; }
.item-avatar { width: 40px; height: 40px; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: white; margin-right: 12px; font-size: 14px; position: relative;}
.unread-badge-small { position: absolute; top: -5px; right: -5px; background: #ff4d4f; color: white; font-size: 10px; padding: 1px 4px; border-radius: 10px;}
.item-info { flex: 1; overflow: hidden; }
.item-header { display: flex; justify-content: space-between; margin-bottom: 4px; font-size: 14px; color: var(--text-primary);}
.session-time { font-size: 11px; color: #b2b2b2; }
.item-desc { font-size: 12px; color: #999; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;}
.typing-text { color: var(--theme-color, #07c160); }
.small-btn { padding: 4px 10px; border: none; border-radius: 4px; font-size: 12px; cursor: pointer; color: white;}
/* 搜出小程序右侧原生简约按钮（不使用液态玻璃） */
.mp-plain-btn {
  border: none;
  border-radius: 8px;
  padding: 5px 11px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  line-height: 1.2;
  transition: opacity 0.16s ease, transform 0.16s ease;
}
.mp-plain-btn:active { transform: scale(0.95); opacity: 0.85; }
.mp-plain-btn.is-collect { background: rgba(255, 149, 0, 0.14); color: #ea580c; }
.mp-plain-btn.is-enter { background: #007aff; color: #ffffff; }
:global([data-theme="dark"]) .mp-plain-btn.is-collect { background: rgba(255, 159, 10, 0.22); color: #fbbf24; }
/* 按钮颜色使用主题色 */
.theme-btn { background: var(--theme-color, #07c160); }

.chat-main-panel { flex: 1; display: flex; flex-direction: column; background: var(--app-bg); position: relative; overflow: hidden; transition: background-color 0.3s;}

.placeholder-welcome { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #999; height: 100%; width: 100%; text-align: center; }
.placeholder-welcome h2 { margin: 20px 0 10px; color: var(--text-secondary); font-weight: 400;}

.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; justify-content: center; align-items: center; z-index: 1000;}
.premium-modal-box { background: var(--card-bg, white); color: var(--text-primary); padding: 30px; border-radius: 12px; width: 350px; box-shadow: 0 10px 40px rgba(0,0,0,0.1);}
.premium-modal-box h3 { margin: 0 0 5px; font-size: 20px;}
.sub-text { font-size: 12px; color: #999; margin-bottom: 20px;}
.input-group { margin-bottom: 20px;}
.input-group input[type="text"] { width: 100%; padding: 10px; border: 1px solid rgba(0,0,0,0.1); border-radius: 6px; outline: none; font-size: 14px; box-sizing: border-box; background: var(--app-bg); color: var(--text-primary);}
.friend-grid-select { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; max-height: 200px; overflow-y: auto; padding-right: 5px;}
.friend-select-item { display: flex; flex-direction: column; align-items: center; cursor: pointer; opacity: 0.6; transition: 0.2s;}
.friend-select-item.selected { opacity: 1;}
.friend-select-item.selected .s-avatar { border: 2px solid var(--theme-color, #07c160); }
.s-avatar { width: 40px; height: 40px; background: #1890ff; border-radius: 8px; color: white; display: flex; align-items: center; justify-content: center; font-size: 18px; margin-bottom: 5px; border: 2px solid transparent;}
.s-name { font-size: 11px; color: var(--text-primary); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;}
.modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 30px;}
.modal-actions button { padding: 10px 20px; border: none; cursor: pointer; border-radius: 6px; font-weight: bold;}
.cancel-btn { background: rgba(0,0,0,0.05); color: var(--text-secondary); }
.confirm-btn { background: var(--theme-color, #07c160); color: white; }

/* 全屏视频通话来电显示 + 底部滑动接听 */
.incoming-call-fullscreen {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: var(--app-height, 100dvh);
  z-index: 99990;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #0d1117;
  color: #ffffff;
}
.incoming-call-bg {
  position: absolute;
  inset: -40px;
  background-size: cover;
  background-position: center;
  filter: blur(42px) saturate(1.4) brightness(0.65);
  transform: scale(1.12);
  pointer-events: none;
}
.incoming-call-scrim {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 50% 28%, rgba(7, 193, 96, 0.28), transparent 55%),
    linear-gradient(180deg, rgba(10, 14, 22, 0.45) 0%, rgba(10, 14, 22, 0.78) 65%, rgba(6, 9, 15, 0.92) 100%);
  pointer-events: none;
}
.incoming-call-body {
  position: relative;
  z-index: 2;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 34px) 24px calc(var(--safe-bottom, env(safe-area-inset-bottom, 0px)) + 44px);
}
.incoming-call-top {
  display: flex;
  align-items: center;
  justify-content: center;
}
.incoming-call-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.22);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.92);
}
.incoming-call-badge em {
  font-style: normal;
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(255, 152, 0, 0.28);
  color: #ffd166;
}
.incoming-call-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-top: -20px;
}
.incoming-avatar-halo {
  position: relative;
  width: 124px;
  height: 124px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 24px;
}
.incoming-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.36);
  animation: incomingRipple 2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
  pointer-events: none;
}
.incoming-ring.ring-2 {
  animation-delay: 1.2s;
}
@keyframes incomingRipple {
  0% { transform: scale(1); opacity: 0.72; }
  100% { transform: scale(1.75); opacity: 0; }
}
.incoming-avatar-large {
  position: relative;
  z-index: 2;
  width: 116px;
  height: 116px;
  border-radius: 50%;
  background-size: cover;
  background-position: center;
  color: #ffffff;
  font-size: 44px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 16px 46px rgba(0, 0, 0, 0.45), 0 0 0 3px rgba(255, 255, 255, 0.28);
}
.incoming-caller-name {
  margin: 0 0 8px;
  font-size: 28px;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: 0.01em;
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.4);
}
.incoming-caller-sub {
  margin: 0;
  font-size: 15px;
  color: rgba(255, 255, 255, 0.75);
}
.incoming-call-bottom {
  width: 100%;
  max-width: 340px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}
.incoming-reject-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 44px;
  padding: 0 22px;
  border-radius: 999px;
  color: #ff6b6b !important;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  overflow: hidden;
  transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.incoming-reject-pill::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: rgba(255, 77, 79, 0.2);
  pointer-events: none;
  z-index: 1;
}
.incoming-reject-pill:active {
  transform: scale(1.08);
}
.incoming-call-fade-enter-active,
.incoming-call-fade-leave-active {
  transition: opacity 0.28s ease, transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}
.incoming-call-fade-enter-from,
.incoming-call-fade-leave-to {
  opacity: 0;
  transform: scale(1.04);
}

.outgoing-call-toast { position: fixed; top: 30px; left: 50%; transform: translateX(-50%); background: rgba(255, 255, 255, 0.95); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); padding: 12px 20px; border-radius: 40px; box-shadow: 0 8px 30px rgba(0, 0, 0, 0.15); display: flex; align-items: center; justify-content: center; z-index: 3000; animation: slideDown 0.3s cubic-bezier(0.25, 1, 0.5, 1); min-width: 280px;}
.call-overlay-content { display: flex; align-items: center; gap: 15px; width: 100%; }
.call-avatar-large { width: 40px; height: 40px; border-radius: 50%; color: white; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0;}
.outgoing-call-toast .call-info { flex: 1; text-align: left; }
.outgoing-call-toast h2 { margin: 0 0 4px; font-size: 15px; color: #333; }
.pulse-text { margin: 0; font-size: 12px; color: #666; animation: pulse 1.5s infinite; }
.cancel-call-btn { width: 36px; height: 36px; border-radius: 50%; border: none; background-color: #ff4d4f; color: white; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0;}
@keyframes pulse { 0% { opacity: 0.6; } 50% { opacity: 1; } 100% { opacity: 0.6; } }

.toast-message { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(0,0,0,0.7); color: white; padding: 10px 20px; border-radius: 8px; z-index: 4000; font-size: 14px; white-space: nowrap; }
.tag-text { font-size: 12px; color: #999; }

/* 新建小程序简约二级页面 */
.miniapp-subpage {
  z-index: 2600;
}
.miniapp-subpage-container {
  max-width: 560px;
}
.miniapp-icon-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 8px;
}
.miniapp-icon-picker {
  width: 78px;
  height: 78px;
  border-radius: 22px;
  background-color: rgba(15, 23, 42, 0.06);
  background-size: cover;
  background-position: center;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  font-weight: 500;
  color: var(--text-secondary, #6b7280);
  cursor: pointer;
}
:global([data-theme="dark"]) .miniapp-icon-picker {
  background-color: rgba(255, 255, 255, 0.08);
  color: #d1d5db;
}
.miniapp-icon-tip {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--text-secondary, #8e8e93);
}
.miniapp-form-section {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.miniapp-field {
  display: flex;
  flex-direction: column;
}
.miniapp-line-input,
.miniapp-line-textarea {
  width: 100%;
  border: none;
  border-bottom: 1px solid rgba(15, 23, 42, 0.1);
  background: transparent;
  padding: 10px 2px;
  font-size: 15px;
  color: var(--text-primary, #111827);
  outline: none;
  resize: none;
  transition: border-color 0.2s ease;
}
.miniapp-line-input:focus,
.miniapp-line-textarea:focus {
  border-bottom-color: var(--theme-color, #1d8cf8);
}
:global([data-theme="dark"]) .miniapp-line-input,
:global([data-theme="dark"]) .miniapp-line-textarea {
  border-bottom-color: rgba(255, 255, 255, 0.14);
  color: #f9fafb;
}

/* 发起群聊简约二级页面样式 */
.group-create-subpage {
  z-index: 2600;
}
.group-subpage-container {
  max-width: 580px;
}
.group-friends-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.group-selected-count {
  font-size: 12px;
  font-weight: 600;
  color: var(--theme-color, #1d8cf8);
}
.group-friends-empty {
  padding: 36px 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary, #8e8e93);
}
.group-friend-list {
  display: flex;
  flex-direction: column;
}
.group-friend-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 4px;
  border-bottom: 1px solid rgba(15, 23, 42, 0.06);
  cursor: pointer;
  user-select: none;
  transition: opacity 0.16s ease;
}
:global([data-theme="dark"]) .group-friend-row {
  border-bottom-color: rgba(255, 255, 255, 0.08);
}
.group-friend-row:active {
  opacity: 0.72;
}
.group-friend-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background-size: cover;
  background-position: center;
  color: #ffffff;
  font-size: 17px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.group-friend-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.group-friend-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #111827);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
:global([data-theme="dark"]) .group-friend-name {
  color: #f9fafb;
}
.group-friend-id {
  font-size: 12px;
  color: var(--text-secondary, #8e8e93);
}
.group-friend-check {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1.8px solid rgba(15, 23, 42, 0.22);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  flex-shrink: 0;
  transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1);
}
:global([data-theme="dark"]) .group-friend-check {
  border-color: rgba(255, 255, 255, 0.28);
}
.group-friend-check.checked {
  background: var(--theme-color, #07c160);
  border-color: var(--theme-color, #07c160);
  transform: scale(1.08);
}

@media (min-width: 769px) {
  .ios-liquid-nav-container, .liquid-circle { display: none !important; }
  .main-content-track { flex: 1 !important; width: auto !important; min-width: 0 !important; min-height: 0 !important; height: 100% !important; transform: none !important; display: block !important; padding: 8px !important; box-sizing: border-box; background: transparent; }
  .track-pane { display: none !important; width: 100% !important; height: 100% !important; min-height: 0 !important; border-radius: 0 !important; transform: none !important; background: transparent;}
  .track-pane.pc-active { display: flex !important; gap: 8px; height: 100% !important; min-height: 0 !important; }
  .app-wrapper { width: calc(100% - 16px) !important; height: calc(100% - 16px) !important; max-height: calc(100% - 16px) !important; margin: 8px auto; border-radius: 12px; box-shadow: 0 4px 24px rgba(0,0,0,0.15); border: 1px solid rgba(0,0,0,0.05); overflow: hidden; background: var(--app-wrapper-bg, #f2f2f2) !important; position: relative !important; }
  .sidebar.desktop-only { background: transparent !important; border-right: none !important; }
  .chat-layout-split { display: flex !important; flex-direction: row !important; height: 100% !important; min-height: 0 !important; }
  .chat-list-panel { --list-item-bg: var(--sidebar-bg, #f7f7f7); width: var(--list-panel-width, 320px) !important; min-width: var(--list-panel-width, 320px) !important; flex-shrink: 0; border: 1px solid rgba(0,0,0,0.07); border-radius: 12px; background: var(--sidebar-bg, #f7f7f7) !important; box-shadow: 0 4px 16px rgba(0,0,0,0.04); overflow: hidden; height: 100% !important; min-height: 0 !important; }
  .chat-list-panel .scroll-list-area { padding-top: 62px !important; }
  .desktop-only-chat { display: flex !important; flex: 1 !important; min-width: 0 !important; min-height: 0 !important; height: 100% !important; max-height: 100% !important; position: relative !important; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.04); border: 1px solid rgba(0,0,0,0.07); background: #f2f3f6 !important; }
  
  /* 电脑端发起群聊与新建小程序二级页面仅显示在右侧第三栏，不覆盖左栏和中栏 */
  .group-create-subpage,
  .miniapp-subpage {
    position: absolute !important;
    top: 8px !important;
    bottom: 8px !important;
    right: 8px !important;
    left: calc(var(--sidebar-width, 60px) + 8px + var(--list-panel-width, 320px) + 8px) !important;
    width: auto !important;
    height: auto !important;
    border-radius: 12px !important;
    overflow: hidden !important;
    box-shadow: 0 4px 16px rgba(0,0,0,0.06);
    border: 1px solid rgba(0,0,0,0.07);
    z-index: 260 !important;
  }
  
  /* 当覆盖层（好友主页、小程序、群资料等）处于激活状态时，彻底隐形底层第三栏容器，杜绝出现双重边框和圆角重叠 */
  .has-overlay-active .desktop-only-chat,
  .has-overlay-active .placeholder-welcome,
  .has-overlay-active :deep(.desktop-only-chat),
  .has-overlay-active :deep(.placeholder-welcome) {
    visibility: hidden !important;
  }

  .global-profile-overlay { 
    position: absolute !important; 
    top: 8px !important; 
    bottom: 8px !important; 
    right: 8px !important; 
    left: calc(var(--sidebar-width, 60px) + 8px + var(--list-panel-width, 320px) + 8px) !important; /* 严格对齐第三栏左边框，彻底消除8px白边 */
    width: auto !important; 
    height: auto !important;
    z-index: 100; 
    border-radius: 12px !important;
    overflow: hidden !important;
    box-shadow: 0 4px 16px rgba(0,0,0,0.04); 
    border: 1px solid rgba(0,0,0,0.07);
    background: #f2f3f6 !important;
    box-sizing: border-box !important;
  }
  
  /* 内部子组件完全填满第三栏圆角矩形，自身不重复生成圆角与边框 */
  .global-profile-overlay :deep(.tg-profile-container),
  .global-profile-overlay :deep(.profile-container),
  .global-profile-overlay :deep(.miniprogram-store-container),
  .global-profile-overlay :deep(.cloud-drive-container) {
    top: 0 !important;
    bottom: 0 !important;
    left: 0 !important;
    right: 0 !important;
    position: absolute !important;
    height: 100% !important;
    width: 100% !important;
    border-radius: 0 !important;
    border: none !important;
    box-shadow: none !important;
    overflow: hidden !important;
    background: transparent !important;
  }

  /* 我的主页与发现动态一体化悬浮大卡片 */
  .my-profile-desktop-card {
    position: relative !important;
    display: block !important;
    width: 100% !important;
    height: 100% !important;
    border-radius: 12px !important;
    overflow: hidden !important;
    box-shadow: 0 4px 16px rgba(0,0,0,0.04) !important;
    border: 1px solid rgba(0,0,0,0.07) !important;
    background: #f2f3f6 !important;
  }
  .my-profile-desktop-card :deep(.tg-profile-container),
  .my-profile-desktop-card :deep(.xhs-discover-container) {
    position: absolute !important;
    inset: 0 !important;
    border-radius: 0 !important;
    border: none !important;
    box-shadow: none !important;
    overflow: hidden !important;
    height: 100% !important;
    width: 100% !important;
    background: transparent !important;
  }
  
  /* 强力限制发现二级详情页局限在大卡片内 */
  .my-profile-desktop-card :deep(.xhs-detail-overlay) {
    position: absolute !important;
    inset: 0 !important;
    border-radius: 0 !important;
    border: none !important;
    box-shadow: none !important;
    overflow: hidden !important;
    height: 100% !important;
    width: 100% !important;
  }

  .responsive-slide-enter-active {
    transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease;
  }
  .responsive-slide-leave-active {
    transition: transform 0.22s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.2s ease;
  }
  .responsive-slide-enter-from {
    transform: translateX(36px);
    opacity: 0;
  }
  .responsive-slide-leave-to {
    transform: translateX(36px);
    opacity: 0;
  }
}

/* 🍏 macOS 原生桌面端沉浸式样式已迁移至 src/style.css 全局无副作用生效 */

@media (max-width: 768px) {
  .desktop-only, .desktop-only-chat { display: none !important; }
  .mobile-only { display: flex !important; }
  .mobile-only-nav { display: flex !important; } 
  
  .layout-container { overflow-x: hidden !important; overscroll-behavior-x: none; max-width: 100vw; }
  .main-content-track { width: 400vw !important; min-width: 400vw !important; height: 100%; display: flex; flex-direction: row; flex-shrink: 0; }
  .track-pane { width: 100vw !important; min-width: 100vw !important; max-width: 100vw !important; height: 100%; display: flex; flex-direction: column; position: relative; background: var(--app-bg); flex-shrink: 0; contain: content; overflow-x: hidden !important; touch-action: pan-y; overscroll-behavior-x: none; }
  
  .chat-list-panel { width: 100vw !important; min-width: 100vw !important; flex: 1; height: 100%; min-height: 0; display: flex; flex-direction: column; position: absolute; inset: 0; z-index: 1; background: var(--app-bg) !important; border: none; padding-top: 0 !important; box-sizing: border-box; }
  .me-panel { position: absolute !important; inset: 0 !important; display: flex !important; flex-direction: column !important; width: 100vw !important; height: 100% !important; background: transparent !important; }
  
  .scroll-list-area { padding-top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 6px); padding-bottom: calc(108px + var(--safe-bottom, env(safe-area-inset-bottom, 0px))); -webkit-overflow-scrolling: touch; } 

  /* 搜索框相关统一样式 */
  .mobile-search-overlay { position: fixed; inset:0; height: var(--app-height, 100dvh); background: var(--app-bg, #f5f5f5) !important; z-index: 2000; display: flex; flex-direction: column;}
  .search-floating-header { position: fixed; top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px); left: 15px; right: 15px; display: flex; gap: 10px; z-index: 100; }
  .glass-element { pointer-events: auto; }
  .bounce-active { transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); cursor: pointer; }
  .bounce-active:active { transform: scale(1.15); }
  .bounce-active-item:active { transform: scale(0.98); transition: transform 0.2s; }
  .header-left-btn { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .header-center-info { flex: 1; border-radius: 22px; padding: 0 15px; display: flex; align-items: center; justify-content: center; overflow: hidden; height: 44px; }
  .search-input-glass { width: 100%; height: 100%; border: none; background: transparent; outline: none; font-size: 15px; color: var(--text-primary); text-align: center;}
  .search-results-area { padding: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 66px) 0 100px; flex: 1; overflow-y: auto;}

  .fade-in-enter-active, .fade-in-leave-active { transition: opacity 0.3s; }
  .fade-in-enter-from, .fade-in-leave-to { opacity: 0; }

  /* 底栏胶囊导航 */
  .ios-liquid-nav-container { 
      position: fixed; 
      bottom: calc(16px + var(--safe-bottom, env(safe-area-inset-bottom, 0px))); 
      left: 0; right: 0; margin: 0 auto; width: calc(100vw - 48px); max-width: 312px; height: 56px; z-index: 1000; pointer-events: none; display: flex; gap: 10px; align-items: center; justify-content: center; transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.4s; 
  }
  .ios-liquid-nav-container.is-ios-device {
      bottom: calc(10px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
  }
  .ios-liquid-nav-container.hide-nav { transform: translateY(150px); opacity: 0; pointer-events: none; visibility: hidden; }
  .ios-liquid-nav-container.hide-nav .liquid-pill,
  .ios-liquid-nav-container.hide-nav .liquid-circle { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
  .main-content-track.chat-foreground-active { pointer-events: none; }
  
  .liquid-pill, .liquid-circle { pointer-events: auto; }
  
  .liquid-pill { flex: 1; height: 100%; border-radius: 30px; display: flex; position: relative; padding: 0; overflow: visible !important; }
  
  /* 底栏滑块：恢复上一版交互结构，静止时为灰色磨砂玻璃，字体与图标保持黑色（黑暗模式白色） */
  .nav-slider {
    position: absolute;
    top: 5px;
    bottom: 5px;
    left: 5px;
    width: calc((100% - 10px) / 4);
    background: rgba(142, 142, 147, 0.26);
    backdrop-filter: blur(14px) saturate(160%);
    -webkit-backdrop-filter: blur(14px) saturate(160%);
    border: 0.5px solid rgba(255, 255, 255, 0.36);
    border-radius: 25px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08), inset 0 1px 1px rgba(255, 255, 255, 0.32);
    z-index: 1;
    transform-origin: center center;
    transform: translateX(var(--tx, 0)) scale(var(--lens-sx, 1), var(--lens-sy, 1));
    transition: transform 0.42s cubic-bezier(0.32, 1.42, 0.52, 1);
    will-change: transform;
  }
  :global([data-theme="dark"]) .nav-slider {
    background: rgba(142, 142, 147, 0.34);
    border-color: rgba(255, 255, 255, 0.16);
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.28), inset 0 1px 1px rgba(255, 255, 255, 0.18);
  }
  .liquid-pill:active .nav-slider,
  .nav-slider.is-lens-swollen {
    transform: translateX(var(--tx, 0)) scale(var(--lens-sx, 1.12), var(--lens-sy, 1.32));
  }
  
  /* 四大按钮字体与图标保持纯黑色（黑暗模式下为纯白色） */
  .nav-item { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 10px; color: #000000; gap: 2px; position: relative; z-index: 2; font-weight: 600; cursor: pointer; user-select: none; transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), color 0.3s; }
  .nav-item:active { transform: scale(1.15); }
  .nav-item svg { width: 22px; height: 22px; transition: color 0.3s; }
  .nav-item.active { color: #000000; font-weight: 700; }
  :global([data-theme="dark"]) .nav-item,
  :global([data-theme="dark"]) .nav-item.active { color: #ffffff; }

  .liquid-circle { width: 56px; height: 56px; border-radius: 50%; display: flex; justify-content: center; align-items: center; flex-shrink: 0; transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); }
  .liquid-circle:active { transform: scale(1.15); }

  .red-dot { position: absolute; top: 4px; right: 25%; width: 6px; height: 6px; background: #ff3b30; border-radius: 50%;}
  .unread-badge-pill { position: absolute; top: -5px; right: 10%; background: #ff3b30; color: white; font-size: 9px; padding: 1px 4px; border-radius: 10px; box-shadow: 0 1px 2px rgba(0,0,0,0.2);}
  .ios-slide-layer-enter-active, .ios-slide-layer-leave-active { transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1); will-change: transform; }
  .ios-slide-layer-enter-from, .ios-slide-layer-leave-to { transform: translate3d(100%, 0, 0); }
  .full-width-mobile { width: 100vw !important; box-sizing: border-box; }
}

:global([data-theme="dark"] .contact-name),
:global([data-theme="dark"] .friend-name),
:global([data-theme="dark"] .group-name),
:global([data-theme="dark"] .name),
:global([data-theme="dark"] .f-name) { 
  color: #ffffff !important; 
}
:global([data-theme="dark"] .contact-item),
:global([data-theme="dark"] .friend-item),
:global([data-theme="dark"] .function-item),
:global([data-theme="dark"] .list-item),
:global([data-theme="dark"] .f-item) { 
  border-bottom-color: rgba(255,255,255,0.05) !important; 
}
:global([data-theme="dark"] .search-bar input) { background: rgba(255,255,255,0.1); color: #fff; border-color: rgba(255,255,255,0.05); }
:global([data-theme="dark"]) { --sidebar-bg: #1c1c1e; --nav-bg: #111111; }

.quick-avatars-bar {
  padding: 14px 15px;
  background: var(--app-bg, rgba(255, 255, 255, 0.6));
  border-bottom: 1px solid rgba(0, 0, 0, 0.04);
  overflow-x: auto;
  white-space: nowrap;
  flex-shrink: 0;
}
.quick-avatars-bar::-webkit-scrollbar {
  display: none;
}
.quick-avatars-list {
  display: flex;
  gap: 16px;
  align-items: center;
}
.quick-avatar-item {
  position: relative;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}
.quick-avatar-item:active {
  transform: scale(0.9);
}
.quick-avatar {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 18px;
  font-weight: bold;
  position: relative;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.08);
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
}
.scan-bg {
  background: var(--sidebar-bg, #ffffff) !important;
  color: var(--text-primary, #333333) !important;
  border: 1px solid rgba(0, 0, 0, 0.05);
}
.group-bg {
  background: var(--sidebar-bg, #ffffff) !important;
  color: var(--text-primary, #333333) !important;
  border: 1px solid rgba(0, 0, 0, 0.05);
}
.app-bg {
  background: linear-gradient(135deg, #4b5563 0%, #1f2937 100%);
}
.friend-bg {
  background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
}
.online-indicator-dot {
  position: absolute;
  bottom: 2px;
  right: 2px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background-color: #07c160;
  border: 2px solid var(--app-bg, #fff);
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

.rc-fullscreen-overlay {
  position: fixed !important;
  inset: 0 !important;
  width: 100% !important;
  height: var(--app-height, 100dvh) !important;
  left: 0 !important;
  right: 0 !important;
  top: 0 !important;
  bottom: 0 !important;
  z-index: 3000 !important;
  border-radius: 0 !important;
  border: none !important;
  background: var(--lg-subpage-bg, #f5f6f8) !important;
}


/* 动态详情弹窗样式 */
.moment-detail-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  backdrop-filter: blur(8px);
}

.moment-modal-card {
  width: 100%;
  max-width: 600px;
  max-height: 85vh;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(255, 255, 255, 0.4);
}

:global([data-theme="dark"]) .moment-modal-card {
  background: rgba(30, 30, 30, 0.95);
  border-color: rgba(255, 255, 255, 0.1);
}

.moment-modal-header {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}

.moment-user-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.moment-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #1890ff;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 16px;
}

.moment-user-meta .moment-nickname {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #262626);
}

.moment-user-meta .moment-time {
  font-size: 12px;
  color: #8c8c8c;
  margin-top: 2px;
}

.moment-close-btn {
  background: transparent;
  border: none;
  font-size: 20px;
  color: #8c8c8c;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
}

.moment-modal-body {
  padding: 20px;
  overflow-y: auto;
  flex: 1;
}

/* 二手在售商品价格横幅与状态 */
.moment-product-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(135deg, rgba(255, 77, 79, 0.08), rgba(250, 140, 22, 0.08));
  border: 1px solid rgba(255, 77, 79, 0.25);
  border-radius: 12px;
  padding: 10px 16px;
  margin-bottom: 16px;
}

.product-price-info {
  display: flex;
  align-items: baseline;
  color: #ff4d4f;
  font-weight: 700;
}

.product-price-info .price-symbol {
  font-size: 16px;
  margin-right: 2px;
}

.product-price-info .price-number {
  font-size: 24px;
}

.product-status-tag {
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 20px;
  font-weight: 600;
}

.product-status-tag.onsale {
  background: #52c41a;
  color: #fff;
}

.product-status-tag.sold {
  background: #bfbfbf;
  color: #fff;
}

:global([data-theme="dark"]) .moment-product-banner {
  background: rgba(255, 77, 79, 0.15);
  border-color: rgba(255, 77, 79, 0.4);
}

.moment-content-text {
  font-size: 15px;
  line-height: 1.6;
  color: var(--text-primary, #262626);
  white-space: pre-wrap;
  word-break: break-all;
  margin-bottom: 16px;
}

.moment-images-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
}

.moment-grid-img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 12px;
  cursor: pointer;
  transition: transform 0.2s ease;
}

.moment-grid-img:hover {
  transform: scale(1.03);
}

.moment-modal-footer {
  padding: 14px 20px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.moment-contact-author-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  background: #1890ff;
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.moment-confirm-close-btn {
  padding: 8px 18px;
  background: rgba(0, 0, 0, 0.05);
  color: var(--text-primary, #262626);
  border: none;
  border-radius: 10px;
  font-size: 13px;
  cursor: pointer;
}
</style>