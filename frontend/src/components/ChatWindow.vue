<template>
  <div class="chat-main-panel" 
       ref="chatMainPanelRef"
       :class="{ 'is-miniprogram-panel': targetId.startsWith('app_') }"
       :style="[chatPanelBgStyle, glassThemeStyle, dynamicSettingsStyle]"
       @touchstart="onSwipeStart" @touchmove="onSwipeMove" @touchend="onSwipeEnd"
       @click="closeContextMenu">
       
    <ChatHeader 
       v-if="!targetId.startsWith('app_')"
       :chatStyle="chatStyle" :targetId="targetId" :targetName="targetName" :targetAvatar="targetAvatar"
       :isGroup="isGroup" :onlineUsersList="onlineUsersList" :isTyping="isTyping" :lastSeenTime="lastSeenTime"
       :chatStreak="chatStreak" :getFileUrl="getFileUrl"
       :spriteState="pairSpriteState" :isFriendChat="isFriendSpriteEligible"
       @back="triggerBack" @open-profile="$emit('open-profile', $event)" @pat="triggerPat"
       @open-sprite="openSpriteCompanion" @enable-sprite="enablePairSprite"
    />

    <template v-if="targetId.startsWith('app_')">
      <div class="mp-iframe-container">
         <!-- 屏幕最左侧手势滑动返回探测条，穿透在 iframe 顶层，保证右滑手势百发百中 -->
         <div class="edge-swipe-detector" 
              @touchstart="onSwipeStart" 
              @touchmove="onSwipeMove" 
              @touchend="onSwipeEnd">
         </div>

         <iframe 
           v-if="realEmbedUrl" 
           :key="realEmbedUrl + '_' + mpRefreshKey"
           :src="realEmbedUrl" 
           class="mp-webview-frame"
           allow="geolocation; microphone; camera; midi; encrypted-media;"
         ></iframe>
         <div v-else class="mp-loading-placeholder">
           <div class="spinner"></div>
           <span>正在连接并加载小程序...</span>
           <button v-if="rawTargetUrl" class="fallback-open-btn bounce-active" @click="openInBrowser">
             在系统浏览器中打开
           </button>
         </div>
      </div>
    </template>

    <template v-else>
      <div class="unread-float-bar" v-if="showUnreadBar" @click="jumpToUnread">↑ {{ initialUnreadCount }} 条新消息</div>
      <div class="new-bottom-float-bar bounce-active" v-if="pendingBottomCount > 0 && userScrolledUp" @click="jumpToBottomLatest">↓ {{ pendingBottomCount }} 条新消息</div>

      <div
        class="message-list"
        ref="msgListRef"
        :class="{ 'chat-ready': isChatReady }"
        @scroll.passive="handleScrollAndHideMenu"
        @touchstart.passive="markUserScrolling"
        @wheel.passive="onMessageListWheel"
        @click="blurInput"
      >
        <div class="message-list-inner" ref="msgInnerRef">
        <div class="chat-safe-spacer-top"></div>

        <!-- 长师导航(AI) 专属开场白与猜你想问快捷交互区 -->
        <div v-if="targetId === 'csdh'" class="csdh-welcome-card glass-element">
          <div class="csdh-welcome-header">
            <div class="csdh-avatar-badge">🧭</div>
            <div class="csdh-welcome-meta">
              <div class="csdh-welcome-title">长师导航 (AI) · 校园专属助手</div>
              <div class="csdh-welcome-sub">连接全校小程序 · 实时共享知识库 · 动态智能汇总</div>
            </div>
          </div>
          <div class="csdh-welcome-desc">
            同学你好！我是长师校园专属智能生活与小程序导航助手。你可以随时问我食堂美食、办事指南、校园漫游等问题，我将为你精准推荐校内小程序！如果你丢了东西，问我也能直接为你汇总这周的失物招领动态哦！
          </div>
          <div class="csdh-chips-title">💡 猜你想问（点击快速咨询）：</div>
          <div class="csdh-chips-container">
            <button class="csdh-chip bounce-active" @click="quickAskQuestion('今天中午吃什么？推荐个干饭小程序')">🍽️ 今天吃什么？</button>
            <button class="csdh-chip bounce-active" @click="quickAskQuestion('带我逛逛校园，有全景漫游吗？')">🏫 校园全景漫游在哪看？</button>
            <button class="csdh-chip bounce-active" @click="quickAskQuestion('学校网上办事大厅怎么进？')">🏛️ 网上办事大厅入口</button>
            <button class="csdh-chip bounce-active" @click="quickAskQuestion('写论文怎么在线使用 Overleaf？')">📝 论文 LaTeX 在线排版</button>
            <button class="csdh-chip bounce-active" @click="quickAskQuestion('学校心理咨询怎么预约？')">💚 心理咨询与健康预约</button>
            <button class="csdh-chip bounce-active" @click="quickAskQuestion('我想做一张学术海报有什么小程序？')">🎨 学术海报快速生成</button>
            <button class="csdh-chip bounce-active" @click="quickAskQuestion('证件照换底色用什么工具？')">📸 证件照换底色与工具</button>
          </div>
          <div class="csdh-chips-title" style="margin-top: 14px;">🎒 校园实用功能与动态直达：</div>
          <div class="csdh-chips-container">
            <button class="csdh-chip kb-chip bounce-active" @click="showKnowledgeBaseModal = true">📚 校园共享知识库 (上传/查阅)</button>
            <button class="csdh-chip bounce-active" @click="quickAskQuestion('我想在学校收个二手羽毛球拍，有没有在卖的？')">🏸 我要收羽毛球拍</button>
            <button class="csdh-chip bounce-active" @click="quickAskQuestion('学校二手市集目前有什么在售闲置？列表格推荐一下')">🛒 查校园二手在售</button>
            <button class="csdh-chip bounce-active" @click="quickAskQuestion('帮我总结这一周内发布的失物招领动态，列表格输出')">🔍 查这周失物招领</button>
            <button class="csdh-chip bounce-active" @click="quickAskQuestion('我在学校丢了东西，怎么寻找？')">🔑 丢东西了怎么办？</button>
          </div>
        </div>
        
        <div v-if="isTemp" class="temp-banner glass-element">
            <div class="temp-text">对方暂不是您的联系人，请注意交易安全。</div>
            <button class="add-friend-btn bounce-active" @click="addTempFriend">加为联系人</button>
        </div>
        <div v-if="productMoment" class="product-banner glass-element">
            <div class="p-img" v-if="productMoment.images"><img :src="getFileUrl(Array.isArray(productMoment.images) ? productMoment.images[0] : JSON.parse(productMoment.images)[0])" /></div>
            <div class="p-info">
               <div class="p-title">{{ productMoment.content }}</div>
               <div class="p-price">￥{{ productMoment.price }}</div>
            </div>
            <button class="buy-btn bounce-active" :disabled="productMoment.product_status === 'sold'" :style="{opacity: productMoment.product_status === 'sold' ? 0.5 : 1}" @click="buyTempProduct">{{ productMoment.product_status === 'sold' ? '已售出' : '购买' }}</button>
        </div>

        <div v-if="isLoadingMore" class="loading-text">正在拉取更早的消息...</div>
        <div v-if="!hasMore && messages.length > 0" class="loading-text">没有更多消息了</div>
        
        <MessageBubble 
          v-for="(msg, index) in visibleDisplayMessages" :key="msg.id || msg.client_id || index" :id="'msg-'+(msg.id||msg.client_id)" 
          :msg="msg" :isMe="msg.sender === currentUser" :isGroup="isGroup"
          :showTime="index === 0 || (parseTime(msg.isImageGroup ? msg.images[0].created_at : msg.created_at) - parseTime(visibleDisplayMessages[index-1].isImageGroup ? visibleDisplayMessages[index-1].images[visibleDisplayMessages[index-1].images.length-1].created_at : visibleDisplayMessages[index-1].created_at)) > 300000"
          :isFirst="checkIsFirst(msg, index, visibleDisplayMessages)"
          :isLast="checkIsLast(msg, index, visibleDisplayMessages)"
          :isContinuous="!checkIsFirst(msg, index, visibleDisplayMessages)"
          :playingAudioId="playingAudioId"
          :getFileUrl="getFileUrl" :currentUserInfo="currentUserInfo" :toggledTimeIds="toggledTimeIds"
          @contextmenu="handleContextMenu" @click-image="openImagePreview" @click-file="handleFileClick"
          @click-location="openLocation" @play-audio="playAudioWrapper" @failed-click="showToast"
          @click-forward="handleForwardClick" @click-image-retry="handleImageRetry" @click-redpacket="openRedPacketClick"
          @open-app="handleOpenApp"
          @open-moment="handleOpenMoment"
          @open-link="openInlineWebLink"
          @open-sprite="openSpriteCompanion"
          @open-profile="$emit('open-profile', $event)"
        />

        <!-- 发送中气泡：直接按微信/苹果风格发出对应图片/视频/文件气泡，在气泡内部优雅展示进度 -->
        <div v-for="task in myUploadingFiles" :key="task.id" class="message-row is-me uploading-msg-row">
          <div class="msg-content-area uploading-content-area">
            <!-- 图片 / 视频发送中气泡（带居中苹果毛玻璃圆环进度） -->
            <div v-if="task.isImage || task.isVideo" class="tg-bubble uploading-media-bubble">
              <img v-if="task.isImage" :src="task.objectUrl" class="uploading-media-thumb" />
              <video v-else :src="task.objectUrl" class="uploading-media-thumb" muted playsinline />
              <div class="apple-ring-overlay">
                <div class="apple-ring-pill">
                  <svg class="apple-ring-svg" viewBox="0 0 40 40" width="44" height="44">
                    <circle class="apple-ring-track" cx="20" cy="20" r="16" />
                    <circle
                      class="apple-ring-fill"
                      cx="20"
                      cy="20"
                      r="16"
                      :style="{ strokeDashoffset: (100.53 * (1 - Math.min(100, Math.max(0, Number(task.progress) || 0)) / 100)).toFixed(2) }"
                    />
                  </svg>
                  <span class="apple-ring-pct">{{ Math.round(task.progress || 0) }}%</span>
                </div>
              </div>
            </div>

            <!-- 普通文件发送中气泡（苹果/微信白灰卡片 + 内嵌极细进度条） -->
            <div v-else class="tg-bubble uploading-file-bubble">
              <div class="uploading-file-icon" :style="{ backgroundColor: getUploadFileMeta(task.name).bg, color: getUploadFileMeta(task.name).color }">
                <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="8" y1="13" x2="16" y2="13"></line>
                  <line x1="8" y1="17" x2="13" y2="17"></line>
                </svg>
                <span class="uploading-file-ext">{{ getUploadFileMeta(task.name).badge }}</span>
              </div>
              <div class="uploading-file-body">
                <div class="uploading-file-name">{{ task.name }}</div>
                <div class="apple-linear-track">
                  <div class="apple-linear-fill" :style="{ width: Math.min(100, Math.max(2, Number(task.progress) || 0)) + '%' }"></div>
                </div>
                <div class="uploading-file-meta">
                  <span>{{ task.sizeText || '正在发送' }}</span>
                  <span>{{ Math.round(task.progress || 0) }}%{{ task.speed ? ' · ' + task.speed : '' }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="chat-safe-spacer-bottom"></div>
        </div>
      </div>

      <Transition name="fade-menu">
        <div class="context-menu glass-element" v-if="contextMenu.show" :style="{ top: contextMenu.y + 'px', left: contextMenu.x + 'px', transform: contextMenu.transform }" @click.stop>
           <div class="menu-item" v-if="contextMenu.msg && contextMenu.msg.type === 'text'" @click="copyMessage">复制</div>
           <div class="menu-item" v-if="contextMenu.msg && contextMenu.msg.type === 'sticker' && canCollectStickerMsg(contextMenu.msg)" @click="collectStickerMessage">{{ isStickerMsgCollected(contextMenu.msg) ? '已收藏' : '收藏表情' }}</div>
           <div class="menu-item" v-if="contextMenu.msg && checkIsImage(contextMenu.msg)" @click="saveContextImage">保存</div>
           <div class="menu-item" v-if="contextMenu.msg && checkIsImage(contextMenu.msg)" @click="collectImageAsSticker">存为表情</div>
           <div class="menu-item" @click="openForwardModal">转发</div>
           <div class="menu-item" v-if="contextMenu.msg && !contextMenu.msg.type.includes('system')" @click="toggleMsgTime">时间</div>
           <div class="menu-item" v-if="contextMenu.msg && contextMenu.msg.type === 'text'" @click="translateMessage">翻译</div>
           <div class="menu-item" v-if="contextMenu.msg && contextMenu.msg.type === 'audio'" @click="voiceToText">转写</div>
           <div class="menu-item" @click="quoteMessage">引用</div>
           <div class="menu-item" v-if="canRecall(contextMenu.msg)" @click="recallMessage">撤回</div>
           <div class="menu-item" @click="closeContextMenu">取消</div>
        </div>
      </Transition>

      <div class="floating-bottom" :class="{ 'keyboard-open': isKeyboardOpen }">
        <!-- @精灵 快捷唤醒补全浮条 -->
        <Transition name="fade-menu">
          <div v-if="showAtSpriteSuggestion" class="at-sprite-suggest-bar glass-element bounce-active" @click.stop="insertAtSpriteMention">
            <img :src="activeSpriteMeta.badgeSvg" class="at-sprite-mini-img" />
            <div class="at-sprite-meta">
              <div class="at-sprite-name">@{{ pairSpriteState?.activeSpriteName || activeSpriteMeta.name }}</div>
              <div class="at-sprite-desc">唤醒共同培养的 3D 精灵（豆包 AI · 懂你们的聊天数据）</div>
            </div>
            <span class="at-sprite-go">选择</span>
          </div>
        </Transition>

        <!-- 输入框上方一键快捷发送表情包栏（参考抖音/小红书，简洁模式与设置关闭时自动隐藏） -->
        <div
          v-if="shouldShowQuickEmojiBar && !showEmoji && !quoteTargetMsg"
          class="quick-sticker-strip"
          @wheel="onQuickStickerWheel"
          @click.stop
        >
          <button
            v-for="(item, idx) in quickStickerList"
            :key="'qst_' + idx"
            type="button"
            class="quick-sticker-chip bounce-active"
            @click="handleQuickStickerClick(item)"
            :title="`点击一键发送「${item.label || item.emoji}」`"
          >
            <span v-if="item.kind === 'emoji'" class="qst-emoji">{{ item.emoji }}</span>
            <img v-else :src="item.kind === 'custom' ? getFileUrl(item.url) : item.url" :alt="item.label" class="qst-img" />
          </button>
        </div>

        <div class="quote-preview-bar" v-if="quoteTargetMsg">
           <div class="quote-preview-content"><span class="q-name">{{ quoteTargetMsg.sender_nickname || quoteTargetMsg.sender }}:</span><span class="q-text">{{ extractPureText(quoteTargetMsg) }}</span></div>
           <div class="q-close" @click="quoteTargetMsg = null">✕</div>
        </div>

        <div class="vertical-tools" :class="{ 'show': showToolMenu }">
            <div class="glass-element bounce-active tool-circle" @click="openRedPacketModal" style="color:#ff2442;"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><rect x="4" y="6" width="16" height="14" rx="2" ry="2"></rect><path d="M8 10h8M12 10v4"></path></svg></div>
            <div class="glass-element bounce-active tool-circle trtc-icon" @click="initiateCall('trtc')"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14v-4z"></path><rect x="3" y="6" width="12" height="12" rx="2" ry="2"></rect><text x="5" y="14" font-size="6" font-weight="bold" fill="currentColor" stroke="none">HD</text></svg></div>
            <div class="glass-element bounce-active tool-circle" @click="initiateCall('webrtc')"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg></div>
            <div class="glass-element bounce-active tool-circle" @click="sendLocation"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg></div>
            <div class="glass-element bounce-active tool-circle" @click="$refs.sharedFileInput.click()"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg></div>
            <div class="glass-element bounce-active tool-circle" @click="toggleEmojiPanel"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"></circle><path d="M8 14s1.5 2 4 2 4-2 4-2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg></div>
        </div>

        <div class="glass-bottom-row">
            <div class="bottom-btn glass-element bounce-active" :class="{'squeezed-left': inputPillActive}" @click="showToolMenu = !showToolMenu; if (showToolMenu) showEmoji = false;"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" class="plus-icon" :class="{ 'rotated': showToolMenu }"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg></div>
            <div class="bottom-input-pill glass-element bounce-active" :class="{ 'pill-pressed': inputPillActive }" @touchstart="inputPillActive = true" @touchend="inputPillActive = false" @touchcancel="inputPillActive = false" @mousedown="inputPillActive = true" @mouseup="inputPillActive = false" @mouseleave="inputPillActive = false">
                <input v-if="!audioPreviewUrl" v-model="inputText" type="text" :placeholder="isFriendSpriteEligible && pairSpriteState?.enabled ? `长按录音 / @${pairSpriteState.activeSpriteName || '精灵'} 唤醒精灵` : '输入消息 / 长按录音'" @keydown.enter.prevent="sendMessage" @paste="handlePaste" @input="handleTyping" @mousedown="closePanelsForInput" @touchstart="onInputTouchStart" @touchmove="onPointerMove" @touchend="onPointerUp" @contextmenu.prevent="onInputContextMenu" @focus="onInputFocus" @blur="onInputBlur" ref="textInputRef" />
                <div class="audio-preview-ui-mobile" v-else><div class="audio-play-btn" @click="playAudioWrapper('preview', audioPreviewUrl)">🔊 {{ audioDurationSec }}" 点击试听</div><span class="cancel-audio-btn" @click.stop="cancelAudio">✕</span></div>
                <button v-if="!audioPreviewUrl && !isRecording" type="button" class="inline-emoji-trigger" :class="{ active: showEmoji }" @click.stop="toggleEmojiPanel" title="打开超级表情包">
                  <svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M8 14s1.5 2 4 2 4-2 4-2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>
                </button>
                <div v-if="isRecording" class="recording-pill-overlay">🎙️ 松开结束录音</div>
            </div>
            <div class="bottom-btn glass-element bounce-active" :class="{'squeezed-right': inputPillActive}" @click="sendMessage" title="发送"><svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg></div>
        </div>

        <!-- 全能超级表情包面板（支持动态矢量贴纸 / 热梗 / 软萌动物 / 全量 Emoji / 颜文字 / 自定义收藏 / 搜索） -->
        <EmojiStickerPanel
          v-if="showEmoji"
          :currentUser="currentUser"
          @send-sticker="sendStickerMessage"
          @insert-text="insertTextFromEmojiPanel"
          @close="showEmoji = false"
          @toast="showToast"
        />
      </div>

      <!-- 3D 精灵展开互动浮层（可任意拖动位置、360°旋转、冒泡说话、查看聊天数据、豆包 AI 对话） -->
      <SpriteCompanionOverlay
        v-if="showSpriteCompanion && pairSpriteState?.enabled"
        :currentUser="currentUser"
        :targetId="targetId"
        :targetName="targetName"
        :spriteState="pairSpriteState"
        @close="showSpriteCompanion = false"
        @open-atlas="showSpriteCompanion = false; showSpriteAtlas = true"
        @back-to-list="showSpriteCompanion = false; triggerBack()"
      />

      <!-- 抖音同款 3D 精灵图鉴 + 任务 + 抽卡盲盒弹窗 -->
      <SpriteAtlasModal
        v-if="showSpriteAtlas"
        :currentUser="currentUser"
        :targetId="targetId"
        :targetName="targetName"
        :spriteState="pairSpriteState"
        @close="showSpriteAtlas = false"
        @state-updated="pairSpriteState = $event"
        @toast="showToast"
      />
    </template>

    <!-- 长按消息/文件转发：与小红书分享完全同款右侧滑出二级页面 + 右滑返回 + 扫光推进按钮 -->
    <Transition name="subpage-slide">
      <div
        class="oo-subpage-shell chat-forward-subpage"
        v-if="showForwardModal"
        :style="forwardSwipe.swipeStyle.value"
        @touchstart="forwardSwipe.onSwipeStart"
        @touchmove="forwardSwipe.onSwipeMove"
        @touchend="forwardSwipe.onSwipeEnd"
      >
        <header class="oo-subpage-header group-subpage-header">
          <div style="width: 40px; flex-shrink: 0;"></div>
          <NativeGlassButton size="md" label="转发给好友" />
          <NativeGlassButton
            size="md"
            icon-name="search"
            aria-label="搜索联系人"
            @click="toggleForwardSearch"
          />
        </header>

        <div class="oo-subpage-scroll">
          <div class="oo-subpage-container share-subpage-container">
            <section class="oo-subpage-section" v-if="showForwardSearchInput">
              <LiquidSearchBar
                v-model="forwardSearchQuery"
                placeholder="搜索好友昵称或账号..."
                :autofocus="true"
                :closable="true"
                @close="showForwardSearchInput = false; forwardSearchQuery = ''"
              />
            </section>

            <section class="oo-subpage-section" v-if="pendingForwardMsg">
              <div class="forward-preview-banner">
                <span class="forward-preview-tag">即将转发</span>
                <span class="forward-preview-text">{{ forwardPreviewSummary }}</span>
              </div>
            </section>

            <section class="oo-subpage-section">
              <div class="share-friends-head">
                <span class="oo-subpage-section-label" style="margin-bottom: 0;">选择转发对象</span>
                <span class="share-selected-count">已选 {{ selectedForwardTargets.length }} 人</span>
              </div>

              <div v-if="filteredForwardTargets.length === 0" class="share-friends-empty">
                {{ forwardSearchQuery ? '未找到匹配的联系人' : '加载联系人中...' }}
              </div>

              <div v-else class="share-friend-list">
                <label
                  v-for="item in filteredForwardTargets"
                  :key="item.id"
                  class="share-friend-row"
                  :class="{ 'is-selected': selectedForwardTargets.includes(item.id) }"
                >
                  <input
                    type="checkbox"
                    :value="item.id"
                    v-model="selectedForwardTargets"
                    style="display:none;"
                  />
                  <div
                    class="share-friend-avatar"
                    :style="{
                      backgroundImage: item.avatar ? `url(${getFileUrl(item.avatar)})` : 'none',
                      backgroundColor: item.isHelper ? '#1890ff' : 'var(--theme-color, #07c160)'
                    }"
                  >
                    <span v-if="!item.avatar">{{ item.initial }}</span>
                  </div>
                  <div class="share-friend-meta">
                    <span class="share-friend-name">{{ item.name }}</span>
                    <span class="share-friend-id">{{ item.sub }}</span>
                  </div>
                  <span class="share-friend-check" :class="{ checked: selectedForwardTargets.includes(item.id) }">
                    <svg v-if="selectedForwardTargets.includes(item.id)" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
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
            <NativeGlassButton size="lg" label="取消" @click="closeForwardModal" />
            <NativeSweepActionButton
              :label="selectedForwardTargets.length > 0 ? `转发 (${selectedForwardTargets.length})` : '转发'"
              loading-label="转发中"
              done-label="已转发"
              :disabled="selectedForwardTargets.length === 0"
              :action="confirmForwardSelectedAsync"
              @done="finishForwardSelected"
            />
          </div>
        </footer>
      </div>
    </Transition>

    <!-- 聊天链接原地内嵌浏览器弹窗 -->
    <Transition name="slide-left">
      <div class="iframe-preview-overlay inline-web-overlay" v-if="inlineWebUrl">
        <div class="inline-web-topbar">
          <div class="header-left-btn glass-element bounce-active" @click.stop="closeInlineWebLink" title="返回聊天">
            <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" fill="none" width="20" height="20"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </div>
          <div class="inline-web-address glass-element" :title="inlineWebUrl">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none" style="opacity:0.65;flex-shrink:0;"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
            <span class="inline-web-host">{{ inlineWebHost }}</span>
          </div>
          <a class="header-left-btn glass-element bounce-active inline-web-ext-btn" :href="inlineWebUrl" target="_blank" rel="noopener noreferrer" title="在浏览器新标签页打开">
            <svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
          </a>
        </div>
        <iframe :src="inlineWebUrl" class="inline-web-frame" frameborder="0" allowfullscreen allow="clipboard-read; clipboard-write; fullscreen"></iframe>
      </div>
    </Transition>

    <Transition name="slide-left">
      <div class="iframe-preview-overlay" v-if="showIframeOverlay" :style="{ background: isVideoPreview ? '#000' : 'var(--app-bg)' }">
        <div v-if="!isPdfPreview" class="floating-header preview-top-bar" style="z-index: 1000000;">
           <div class="header-left-btn preview-glass-btn bounce-active" @click.stop="closeIframePreview"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="22" height="22"><polyline points="15 18 9 12 15 6"></polyline></svg></div><div style="flex: 1;"></div>
           <div class="header-left-btn preview-glass-btn bounce-active" @click.stop="downloadFromIframe"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="20" height="20"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg></div>
        </div>
        <div class="preview-loading" v-if="!activeIframePreview"><div class="spinner"></div><p :style="{ color: isVideoPreview ? '#fff' : 'var(--text-primary)' }">资源加载中...</p></div>
        <template v-else>
           <video v-if="isVideoPreview" ref="chatVideoPlayerRef" :src="activeIframePreview.includes('.m3u8') ? undefined : activeIframePreview" controls autoplay playsinline class="video-player"></video>
           <PdfViewer v-else-if="isPdfPreview" :url="activeIframePreview" :title="activePreviewFile?.file_name || activePreviewFile?.fileName || 'PDF 文档'" :fullscreen="true" :show-close-button="true" @close="closeIframePreview" />
           <PptViewer v-else-if="isPptxPreview" :url="activeIframePreview" :top-padding="76" />
           <iframe v-else :src="activeIframePreview" frameborder="0"></iframe>
        </template>
      </div>
    </Transition>

    <div class="image-gallery-overlay" v-if="currentPreviewIndex !== -1" @click.self="closeGallery" @touchstart="onGalleryTouchStart" @touchmove.prevent="onGalleryTouchMove" @touchend="onGalleryTouchEnd">
      <div class="floating-header preview-top-bar" style="z-index: 1000000;">
         <div class="header-left-btn preview-glass-btn bounce-active" @click.stop="closeGallery"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="22" height="22"><polyline points="15 18 9 12 15 6"></polyline></svg></div><div style="flex: 1;"></div>
         <div class="header-left-btn preview-glass-btn bounce-active" @click.stop="saveImageFromBtn"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="20" height="20"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg></div>
      </div>
      <transition :name="gallerySlideDir">
         <div :key="currentPreviewIndex" class="gallery-slide-wrapper" @click.self="closeGallery">
            <div v-if="galleryImageError" class="gallery-error-container" @click.stop="retryGalleryImage">
                <div class="g-error-icon">⚠️</div>
                <div class="g-error-text">图片加载失败，网络连接超时</div>
                <div class="g-retry-btn">点击重新加载</div>
            </div>
            <img v-else
                 :src="getGalleryImageUrl(imageGalleryList[currentPreviewIndex].content)" 
                 class="gallery-image" 
                 :style="galleryImageStyle" 
                 @error="galleryImageError = true"
                 @click.stop />
         </div>
      </transition>
    </div>

    <div class="location-overlay" v-if="activeLocation">
      <div class="loc-header">
        <div class="loc-back" @click="closeLocation"><svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none"><polyline points="15 18 9 12 15 6"></polyline></svg></div><div class="loc-title-header">位置信息</div>
      </div>
      <iframe class="loc-iframe" :src="`https://m.amap.com/navi/?dest=${activeLocation.lng},${activeLocation.lat}&destName=${activeLocation.name || activeLocation.address}&hideRouteIcon=1`" frameborder="0"></iframe>
    </div>

    <div class="toast-message" v-if="toastMsg">{{ toastMsg }}</div>
    <input type="file" @change="uploadFilesDirectly" ref="sharedFileInput" multiple style="display: none;" accept="*/*" />
      <!-- 发红包 Modal -->
      <div class="modal-overlay" v-if="showRedPacketModal" @click.self="showRedPacketModal = false" style="z-index: 10000; display:flex; align-items:center; justify-content:center; padding-bottom: 20vh;">
         <div class="red-packet-pill glass-element bounce-active" style="display: flex; align-items: center; border-radius: 50px; padding: 6px 6px 6px 20px; width: 85%; max-width: 320px;">
           <span style="color: #666; font-size: 0.95rem; font-weight: 500; margin-right: 10px;">红包</span>
           <input type="number" v-model="redPacketAmount" placeholder="0.00 oo币" style="flex: 1; border: none; background: transparent; font-size: 1rem; outline: none; padding: 4px 0; color: #333;" autofocus @keyup.enter="sendRedPacket" />
           <div class="confirm-btn bounce-active" @click="sendRedPacket" :style="{ opacity: (!redPacketAmount || redPacketAmount<=0) ? 0.5 : 1 }" style="width: 36px; height: 36px; border-radius: 50%; background: #ff2442; display: flex; justify-content: center; align-items: center; color: white; margin-left: 10px; cursor: pointer; flex-shrink: 0;">
             <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="3" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg>
           </div>
         </div>
      </div>

    <!-- 校园实时共享知识库 Modal -->
    <Transition name="fade-in">
      <KnowledgeBaseModal 
        v-if="showKnowledgeBaseModal" 
        :socket="socket" 
        :currentUser="currentUser" 
        :isMobile="isMobile" 
        @close="showKnowledgeBaseModal = false" 
      />
    </Transition>

    <!-- 聊天图片选图预览与原地 8 向自由裁剪弹窗 -->
    <ImageCropperModal
      :visible="chatCropVisible"
      :files="chatImageCropQueue"
      mode="chat"
      title="预览图片"
      :allowMultiple="true"
      @confirm-batch="handleChatBatchConfirm"
      @cancel="handleChatCropCancel"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, nextTick, inject, onMounted, onUnmounted, watch, defineAsyncComponent } from 'vue';
import { useRouter } from 'vue-router';
import { socket } from '../utils/socket';
import { useChat } from '../composables/useChat';
import { fastUploadFile } from '../utils/fastUpload';
import { resolveDownloadUrl, resolveMediaUrl, getApiBase } from '../utils/endpoint';
import { screenContextState, updateScreenContext, registerBackHandler, unregisterBackHandler, isElementVisible } from '../utils/screenContext';
import { globalSettings } from '../utils/settingsStore';
import {
  DEFAULT_QUICK_ITEMS,
  STICKER_MAP,
  loadCustomStickers,
  loadRecentStickers,
  parseStickerPayload,
  recordRecentSticker,
  saveCustomSticker,
  serializeStickerPayload,
  syncCustomStickersFromCloud
} from '../utils/stickerCatalog';
import { getSpriteMeta } from '../utils/spriteCatalog';
import { getAppleFileIconMeta } from '../utils/fileIconMeta';
import ChatHeader from './ChatHeader.vue';
import MessageBubble from './MessageBubble.vue';
import ImageCropperModal from './ImageCropperModal.vue';
import NativeGlassButton from './NativeGlassButton.vue';
import NativeSweepActionButton from './NativeSweepActionButton.vue';
import LiquidSearchBar from './LiquidSearchBar.vue';
import { useSwipeBack } from '../composables/useSwipeBack';

const getUploadFileMeta = (filename) => getAppleFileIconMeta(filename);

// 重型预览器、表情包与 3D 精灵弹窗按需异步加载，彻底切断 Chat 首屏对 pdfjs-dist / pptx-preview / three 的静态依赖
const PdfViewer = defineAsyncComponent(() => import('./PdfViewer.vue'));
const PptViewer = defineAsyncComponent(() => import('./PptViewer.vue'));
const KnowledgeBaseModal = defineAsyncComponent(() => import('./KnowledgeBaseModal.vue'));
const EmojiStickerPanel = defineAsyncComponent(() => import('./EmojiStickerPanel.vue'));
const SpriteCompanionOverlay = defineAsyncComponent(() => import('./SpriteCompanionOverlay.vue'));
const SpriteAtlasModal = defineAsyncComponent(() => import('./SpriteAtlasModal.vue'));

const chatMainPanelRef = ref(null);
const chatWindowBackId = 'chat_window_' + Math.random().toString(36).slice(2, 8);
const isChatReady = ref(true);
const showKnowledgeBaseModal = ref(false);
const inlineWebUrl = ref('');
const inlineWebHost = computed(() => {
  if (!inlineWebUrl.value) return '';
  try {
    return new URL(inlineWebUrl.value).host || inlineWebUrl.value;
  } catch (_) {
    return inlineWebUrl.value;
  }
});
const openInlineWebLink = (url) => {
  if (!url) return;
  inlineWebUrl.value = url;
};
const closeInlineWebLink = () => {
  inlineWebUrl.value = '';
};

const props = defineProps(['targetId', 'targetName', 'isGroup', 'onlineUsersList', 'isTyping', 'initialUnreadCount', 'productMoment', 'isTemp']);
const emit = defineEmits(['back', 'open-profile', 'message-sent', 'open-chat', 'open-app', 'open-moment']);
const router = useRouter();
const startVideoCall = inject('startVideoCall', null);

const { currentUser, messages, isLoadingMore, hasMore, lastSeenTime, chatStreak, isSyncingInitialHistory, globalUploadingFiles, getFileUrl, checkIsImage, saveToCache } = useChat(props, emit);

const appInfo = ref({});
const mpRefreshKey = ref(0);

const rawTargetUrl = computed(() => {
  return appInfo.value.location || appInfo.value.url || appInfo.value.content || '';
});

// 智能区分网页内嵌模式：
// 1. DIRECT_HOSTS：包含同源API/内部跨域检查的单页应用或已验证无同源限制的站点，必须直接直连
const DIRECT_HOSTS = [
  'ai.yznu.edu.cn',
  'localhost',
  '720yun.com',
  'ykm.yznu.edu.cn',
  'bilibili.com',
  'uutool.cn'
];

// 2. PROXY_HOSTS：已知服务端配置了 X-Frame-Options: SAMEORIGIN 限制的站点，必须走反向代理剥离响应头
const PROXY_HOSTS = [
  'dpsirperson.localhost',
  'ehall.yznu.cn',
  'overleaf.localhost',
  'www.yznu.edu.cn',
  'xlwj.yznu.edu.cn'
];

// 3. 动态探测结果缓存：hostname -> boolean (是否需要走反向代理)
const dynamicProxyHosts = reactive({});

function getHostname(urlStr) {
  try {
    return new URL(urlStr).hostname.toLowerCase();
  } catch(e) {
    return '';
  }
}

// ooMail 免密 SSO 地址（自动登录当前账号对应的 @example.com 邮箱）
const oomailSsoUrl = ref('');
const isOoMailApp = computed(() => {
  return props.targetId === 'app_oomail' || (rawTargetUrl.value && rawTargetUrl.value.includes('mail.localhost'));
});

const loadOoMailSsoUrl = async () => {
  if (!isOoMailApp.value || !currentUser.value) return;
  oomailSsoUrl.value = '';
  try {
    const res = await fetch(`${getApiBase()}/api/v3/mail/sso-url?username=${encodeURIComponent(currentUser.value)}`);
    const data = await res.json();
    if (data && data.success && data.ssoUrl) {
      oomailSsoUrl.value = data.ssoUrl;
      return;
    }
  } catch (_) {}
  oomailSsoUrl.value = '';
};

watch([() => props.targetId, rawTargetUrl], () => {
  if (isOoMailApp.value) {
    loadOoMailSsoUrl();
  } else {
    oomailSsoUrl.value = '';
  }
}, { immediate: true });

// 计算真实嵌入地址：智能路由
const realEmbedUrl = computed(() => {
  if (isOoMailApp.value) {
    return oomailSsoUrl.value || '';
  }
  const raw = rawTargetUrl.value;
  if (!raw) return '';
  const host = getHostname(raw);
  if (!host) return raw;

  // 1. 优先命中已知反代黑名单 (如 dpsirperson.localhost 网盘、办事大厅等，拥有最高反代优先级)
  if (PROXY_HOSTS.some(d => host === d || host.endsWith('.' + d))) {
    return `${getApiBase()}/api/proxy_embed?url=${encodeURIComponent(raw)}`;
  }

  // 2. 命中直接直连白名单 (如 ai.yznu.edu.cn 饭搭子、长师小i等)
  if (DIRECT_HOSTS.some(d => host === d || host.endsWith('.' + d))) {
    return raw;
  }

  // 3. 动态探测结果
  if (dynamicProxyHosts[host] === true) {
    return `${getApiBase()}/api/proxy_embed?url=${encodeURIComponent(raw)}`;
  }

  // 4. 针对 oo 背单词等协同小程序，智能注入当前 ooChat 登录用户身份
  if (raw.includes('3090') || raw.includes('oo_words') || raw.includes('momo-words')) {
    const sep = raw.includes('?') ? '&' : '?';
    const uid = currentUser.value || '';
    const uname = currentUserInfo.value?.nickname || uid;
    const uavatar = currentUserInfo.value?.avatar || '';
    return `${raw}${sep}userId=${encodeURIComponent(uid)}&username=${encodeURIComponent(uname)}&avatar=${encodeURIComponent(uavatar)}`;
  }

  return raw;
});

// 当小程序网址变动时，对未列出的未知新域名自动进行后台异步探测
watch(rawTargetUrl, (newUrl) => {
  if (!newUrl) return;
  const host = getHostname(newUrl);
  if (!host) return;
  if (PROXY_HOSTS.some(d => host === d || host.endsWith('.' + d))) return;
  if (DIRECT_HOSTS.some(d => host === d || host.endsWith('.' + d))) return;
  if (dynamicProxyHosts[host] !== undefined) return;

  fetch(`${getApiBase()}/api/check_embed_support?url=${encodeURIComponent(newUrl)}`)
    .then(r => r.json())
    .then(res => {
      if (res && res.success && res.needProxy) {
        dynamicProxyHosts[host] = true;
      } else {
        dynamicProxyHosts[host] = false;
      }
    })
    .catch(() => {
      dynamicProxyHosts[host] = false;
    });
}, { immediate: true });

function refreshMpIframe() {
  mpRefreshKey.value++;
}

function openInBrowser() {
  const raw = rawTargetUrl.value;
  if (!raw) return;
  if (typeof plus !== 'undefined' && plus.runtime && plus.runtime.openURL) {
    plus.runtime.openURL(raw);
  } else {
    window.open(raw, '_blank');
  }
}

watch(() => props.targetId, (newId) => {
    if (newId && newId.startsWith('app_')) {
        updateScreenContext({
            page: 'miniprogram',
            pageTitle: props.targetName || '小程序',
            appId: newId,
            appName: props.targetName || '',
            chatId: '',
            chatName: ''
        });
        registerBackHandler(chatWindowBackId, () => {
            if (chatMainPanelRef.value && !isElementVisible(chatMainPanelRef.value)) return false;
            triggerBack();
            return true;
        });

        // 1. 同步优先读取本地持久化缓存，实现 0 毫秒秒开，绝不出现空白或未配置主页提示
        const cacheStr = localStorage.getItem(`profile_cache_${newId}`);
        if (cacheStr) {
            try {
                const c = JSON.parse(cacheStr);
                if (c && (c.location || c.url || c.content)) {
                    appInfo.value = c;
                }
            } catch(e) {}
        }
        // 2. 检查在线用户列表
        const found = props.onlineUsersList?.find(u => u.username === newId);
        if (found && (found.location || found.url || found.content)) {
            appInfo.value = { ...appInfo.value, ...found };
        }
        // 3. 同时向服务器请求最新 profile 并写入缓存
        socket.emit('get_profile', newId, (res) => {
            if (res && (res.location || res.url || res.content || res.username)) {
                appInfo.value = res;
                localStorage.setItem(`profile_cache_${newId}`, JSON.stringify(res));
            }
        });
    } else {
        appInfo.value = {};
        if (newId) {
            updateScreenContext({
                page: 'chat_detail',
                pageTitle: `与 ${props.targetName || newId} 的聊天`,
                chatId: newId,
                chatName: props.targetName || newId,
                appId: '',
                appName: '',
                summary: `正在与 ${props.targetName || newId} 聊天`
            });
            registerBackHandler(chatWindowBackId, () => {
                if (chatMainPanelRef.value && !isElementVisible(chatMainPanelRef.value)) return false;
                triggerBack();
                return true;
            });
        }
    }
}, { immediate: true });

onUnmounted(() => {
    unregisterBackHandler(chatWindowBackId);
    if (screenContextState.chatId === props.targetId || screenContextState.appId === props.targetId) {
        updateScreenContext({
            page: 'chat',
            pageTitle: '微信聊天列表',
            chatId: '',
            chatName: '',
            appId: '',
            appName: '',
            summary: '当前停留在微信聊天列表'
        });
    }
});

// 实时把当前聊天窗口最近几条可见文本摘要同步给 oo船，用于生成精准无图标智能快捷提问
watch(() => [props.targetId, Array.isArray(messages?.value) ? messages.value.length : 0], () => {
    try {
        if (!props.targetId || props.targetId.startsWith('app_')) return;
        const list = Array.isArray(messages?.value) ? messages.value : [];
        const recentTexts = list
            .slice(-5)
            .filter((m) => m && (m.type === 'text' || m.type === 'file'))
            .map((m) => {
                if (m.type === 'file') return `文件:${m.file_name || m.fileName || ''}`;
                const txt = String(m.content || '').trim();
                if (txt.startsWith('{') && txt.includes('"text"')) {
                    try { return String(JSON.parse(txt).text || ''); } catch (_) { return ''; }
                }
                return txt.startsWith('{') ? '' : txt.slice(0, 28);
            })
            .filter(Boolean)
            .slice(-3)
            .join('；');
        if (recentTexts) {
            updateScreenContext({ summary: recentTexts });
        }
    } catch (_) {}
}, { immediate: true });

const myUploadingFiles = computed(() => globalUploadingFiles.value.filter(t => t.targetId === props.targetId));

const chatStyle = ref(localStorage.getItem('setting_chat_style') || 'telegram');
const isDarkMode = ref(document.documentElement.getAttribute('data-theme') === 'dark');
const msgFontSize = ref(localStorage.getItem('setting_font_size') || '14');
const msgGap = ref(localStorage.getItem('setting_msg_gap') || '12');
const showReadStatus = ref(localStorage.getItem('setting_show_read') !== 'false');

// ================= 主题颜色全局绑定 & 85% 混白自适应底色 =================
const currentThemeColor = ref(typeof localStorage !== 'undefined' ? localStorage.getItem('wechat_color_theme') || 'default' : 'default');

const hexToRgb = (hex) => {
    if (!hex || !hex.startsWith('#')) return '24, 144, 255';
    let r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return `${r}, ${g}, ${b}`;
};

const glassThemeStyle = computed(() => {
    let rgb = '245, 245, 245'; 
    let themeColorHex = '#07c160'; 

    if (isDarkMode.value) {
        rgb = '40, 40, 40'; 
        if (currentThemeColor.value === 'pink') themeColorHex = '#ffb4d0';
        else if (currentThemeColor.value === 'yellow') themeColorHex = '#ffe164';
        else if (currentThemeColor.value === 'blue') themeColorHex = '#96d2ff';
        else if (currentThemeColor.value.startsWith('#')) themeColorHex = currentThemeColor.value;
    } else {
        if (currentThemeColor.value === 'pink') { rgb = '255, 180, 208'; themeColorHex = '#ffb4d0'; }
        else if (currentThemeColor.value === 'yellow') { rgb = '255, 225, 100'; themeColorHex = '#ffe164'; }
        else if (currentThemeColor.value === 'blue') { rgb = '150, 210, 255'; themeColorHex = '#96d2ff'; }
        else if (currentThemeColor.value.startsWith('#')) {
            themeColorHex = currentThemeColor.value;
            rgb = hexToRgb(currentThemeColor.value);
        }
    }
    
    return { '--theme-rgb': rgb, '--theme-color': themeColorHex };
});

const dynamicSettingsStyle = computed(() => ({ '--msg-font-size': `${msgFontSize.value}px`, '--msg-gap': `${msgGap.value}px` }));

const handleSettingChange = (e) => { const { key, value } = e.detail; if (key === 'chat_style') chatStyle.value = value; if (key === 'font_size') msgFontSize.value = value; if (key === 'msg_gap') msgGap.value = value; if (key === 'show_read') showReadStatus.value = value; };
const handleColorChange = (e) => { currentThemeColor.value = e.detail; };
const handleThemeChange = (e) => { isDarkMode.value = (e.detail === 'dark'); };

const showRedPacketModal = ref(false);
const redPacketAmount = ref('');
const openRedPacketModal = () => {
    showToolMenu.value = false;
    showRedPacketModal.value = true;
};
const sendRedPacket = () => {
    if (!redPacketAmount.value || redPacketAmount.value <= 0) return;
    const msgData = {
        client_id: 'temp_' + Date.now(),
        sender: currentUser.value,
        receiver: props.targetId,
        content: JSON.stringify({ amount: redPacketAmount.value, status: 'unread' }),
        type: 'redpacket',
        created_at: new Date().toISOString(),
        is_read: 0,
        sender_nickname: currentUserInfo.value.nickname || currentUser.value,
        sender_avatar: currentUserInfo.value.avatar || ''
    };
    messages.value.push(msgData);
    saveToCache(props.targetId, messages.value); 
    
    socket.emit('send_redpacket', msgData, (res) => {
        if (!res.success) {
            messages.value = messages.value.filter(m => m.client_id !== msgData.client_id);
            saveToCache(props.targetId, messages.value);
            showToast(res.error || '发红包失败', 3000);
            return;
        }
        const idx = messages.value.findIndex(m => m.client_id === msgData.client_id);
        if (idx !== -1) {
            messages.value[idx] = res.message;
            saveToCache(props.targetId, messages.value);
        }
        emit('message-sent', res.message);
    });

    showRedPacketModal.value = false;
    redPacketAmount.value = '';
    scrollToBottom(true);
};

const openRedPacketClick = (msg) => {
    let parsed = {};
    try { parsed = JSON.parse(msg.content); } catch(e){}
    
    if (parsed.status === 'opened') {
        const who = parsed.opened_by === currentUser.value ? '您' : (parsed.opened_by || '别人');
        showToast(`此红包已被 ${who} 领取`, 3000);
        return;
    }
    
    if (!msg.id) {
        showToast('红包还未发送成功，请稍后再试', 2000);
        return;
    }

    socket.emit('open_redpacket', msg.id, (res) => {
        if (res.success) {
            showToast(`红包已拆开！获得 ${res.amount} oo币`, 3000);
            parsed.status = 'opened';
            parsed.opened_by = currentUser.value;
            msg.content = JSON.stringify(parsed);
            saveToCache(props.targetId, messages.value);
        } else {
            showToast(`领取失败: ${res.error || '发生错误'}`, 3000);
            if (res.error === '该红包已被领取' || res.error === '红包已被领取') {
               parsed.status = 'opened';
               msg.content = JSON.stringify(parsed);
               saveToCache(props.targetId, messages.value);
            }
        }
    });
};

let msgResizeObserver = null;
onMounted(() => { 
  window.addEventListener('setting-changed', handleSettingChange); 
  window.addEventListener('color-changed', handleColorChange); 
  window.addEventListener('theme-changed', handleThemeChange); 
  window.addEventListener('oochat-stickers-updated', refreshQuickStickers);
  updateChatBg(); 
  socket.on('global_profile_updated', updateChatBg); 
  socket.on('pair_sprite_updated', handlePairSpriteSocketUpdate);
  instantPinToBottom(true);
  nextTick(() => { instantPinToBottom(true); });
  // ResizeObserver 磁吸锁底：当用户未主动上滑时，图片/贴纸加载或历史补全撑高列表同帧无感锁死底部，杜绝不在最底或延迟弹跳
  if (typeof ResizeObserver !== 'undefined') {
    msgResizeObserver = new ResizeObserver(() => {
      if (!userScrolledUp.value && !isPrependingHistory && msgListRef.value) {
        msgListRef.value.style.scrollBehavior = 'auto';
        msgListRef.value.scrollTop = msgListRef.value.scrollHeight;
        lastObservedScrollTop = msgListRef.value.scrollTop;
      }
    });
    if (msgInnerRef.value) msgResizeObserver.observe(msgInnerRef.value);
    if (msgListRef.value) msgResizeObserver.observe(msgListRef.value);
  }
});
onUnmounted(() => {
  clearPinTimers();
  if (msgResizeObserver) {
    msgResizeObserver.disconnect();
    msgResizeObserver = null;
  }
  window.removeEventListener('setting-changed', handleSettingChange);
  window.removeEventListener('color-changed', handleColorChange);
  window.removeEventListener('theme-changed', handleThemeChange);
  window.removeEventListener('oochat-stickers-updated', refreshQuickStickers);
  socket.off('global_profile_updated', updateChatBg);
  socket.off('pair_sprite_updated', handlePairSpriteSocketUpdate);
});
// =======================================================================

const chatBgImage = ref('');
const updateChatBg = () => { const myProfile = JSON.parse(localStorage.getItem(`profile_cache_${currentUser.value}`) || '{}'); chatBgImage.value = myProfile.chat_bg_image ? getFileUrl(myProfile.chat_bg_image) : ''; };

const sendNudge = () => {
    const msgData = { 
        client_id: 'temp_' + Date.now(), 
        sender: currentUser.value, 
        receiver: props.targetId, 
        content: '发送了一个窗口抖动', 
        type: 'nudge',
        created_at: new Date().toISOString(), 
        is_read: 0, 
        sender_nickname: currentUserInfo.value.nickname || currentUser.value, 
        sender_avatar: currentUserInfo.value.avatar || '' 
    }; 
    messages.value.push(msgData); 
    saveToCache(props.targetId, messages.value); 
    socket.emit('send_message', msgData); 
    emit('message-sent', msgData); 
    scrollToBottom(true);
    showToolMenu.value = false;
    
    // 让自己的屏幕也抖一下
    const event = new CustomEvent('trigger-window-shake');
    window.dispatchEvent(event);
    window.dispatchEvent(event);
};

const parseTime = (t) => {
  if (!t) return Date.now();
  if (typeof t === 'string' && /^\d+$/.test(t)) return new Date(Number(t));
  const d = new Date(t);
  return isNaN(d.getTime()) ? Date.now() : d;
};

const checkIsFirst = (msg, index, messages) => {
  if (index === 0) return true;
  const prevMsg = messages[index - 1];
  if (!prevMsg || prevMsg.type?.includes('system') || prevMsg.type === 'nudge') return true;
  if (msg.type?.includes('system') || msg.type === 'nudge') return true;
  if (String(prevMsg.sender) !== String(msg.sender)) return true;
  return false;
};

const checkIsLast = (msg, index, messages) => {
  if (index === messages.length - 1) return true;
  const nextMsg = messages[index + 1];
  if (!nextMsg || nextMsg.type?.includes('system') || nextMsg.type === 'nudge') return true;
  if (msg.type?.includes('system') || msg.type === 'nudge') return true;
  if (String(nextMsg.sender) !== String(msg.sender)) return true;
  return false;
};

const chatPanelBgStyle = computed(() => {
  // 仅在主动跟手拖动时才注入内联 transform/transition，彻底避免与 Vue 滑入过渡冲突引发安卓背景透明残影
  let baseStyle = {};
  if (swipeTransform.value) baseStyle.transform = swipeTransform.value;
  if (swipeTransition.value) baseStyle.transition = swipeTransition.value;
  if (isMobile.value) {
    const isIosStandalone = typeof document !== 'undefined' && document.documentElement.classList.contains('is-ios-standalone');
    baseStyle.position = 'fixed';
    baseStyle.left = '0';
    baseStyle.right = '0';
    baseStyle.width = '100%';
    baseStyle.zIndex = props.targetId?.startsWith('app_') ? '60' : '50';
    // 1. 软键盘真实弹起：精准收缩至 visualViewport 可视高度
    // 2. iOS 独立全屏(.mobileconfig/PWA)：用 --app-height 物理铺满底部 34px 消除白条，输入框由 --safe-bottom 托起
    // 3. 安卓及普通浏览器：top:0 + bottom:0 严丝合缝贴紧真实可视区四边，绝不跑出屏幕底边
    if (isKeyboardOpen.value && vpHeight.value > 180) {
      baseStyle.top = `${vpOffsetTop.value}px`;
      baseStyle.bottom = 'auto';
      baseStyle.height = `${vpHeight.value}px`;
    } else if (isIosStandalone) {
      baseStyle.top = '0';
      baseStyle.bottom = 'auto';
      baseStyle.height = 'var(--app-height, 100vh)';
    } else {
      baseStyle.top = '0';
      baseStyle.bottom = '0';
      baseStyle.height = 'auto';
    }
  }
  if (chatBgImage.value) { 
      baseStyle.backgroundImage = `url(${chatBgImage.value})`; baseStyle.backgroundSize = 'cover'; baseStyle.backgroundPosition = 'center';
      baseStyle.backgroundColor = isDarkMode.value ? '#000000' : '#f5f5f5';
  } else { 
      // 85% 混白柔和自适应实色底（首帧 100% 实底不透底）
      let rgbBg = '245, 245, 245'; 
      if (isDarkMode.value) {
          rgbBg = '0, 0, 0'; 
      } else {
          if (currentThemeColor.value === 'pink') rgbBg = '255, 240, 245';
          else if (currentThemeColor.value === 'yellow') rgbBg = '255, 251, 230';
          else if (currentThemeColor.value === 'blue') rgbBg = '240, 248, 255';
          else if (currentThemeColor.value.startsWith('#')) {
              let r = parseInt(currentThemeColor.value.slice(1, 3), 16);
              let g = parseInt(currentThemeColor.value.slice(3, 5), 16);
              let b = parseInt(currentThemeColor.value.slice(5, 7), 16);
              r = Math.round(r + (255 - r) * 0.85);
              g = Math.round(g + (255 - g) * 0.85);
              b = Math.round(b + (255 - b) * 0.85);
              rgbBg = `${r}, ${g}, ${b}`;
          }
      }
      baseStyle.backgroundColor = `rgb(${rgbBg})`; 
  }
  return baseStyle;
});

const displayMessages = computed(() => {
   const result = []; let currentGroup = null;
   for (let i = 0; i < messages.value.length; i++) {
       const msg = messages.value[i];
       if (checkIsImage(msg) && msg.type && !msg.type.includes('system')) {
           if (currentGroup && currentGroup.sender === msg.sender) { currentGroup.images.push(msg); } 
           else { currentGroup = { isImageGroup: true, sender: msg.sender, client_id: msg.client_id || msg.id, created_at: msg.created_at, images: [msg], type: 'image_group', sender_nickname: msg.sender_nickname, sender_avatar: msg.sender_avatar }; result.push(currentGroup); }
       } else { currentGroup = null; result.push(msg); }
   }
   return result.map(item => (item.isImageGroup && item.images.length === 1) ? item.images[0] : item);
});

// 【超越微信极速首屏引擎】打开聊天首帧仅挂载最后 18 条填满当前视口（<5ms 瞬间出画面），滑入完成后无感补全其余历史记录
const renderFullHistory = ref(false);
let fullHistoryTimer = null;
const visibleDisplayMessages = computed(() => {
  const all = displayMessages.value;
  if (renderFullHistory.value || all.length <= 18) return all;
  return all.slice(-18);
});

const targetAvatar = computed(() => { const lastTargetMsg = messages.value.slice().reverse().find(m => m.sender === props.targetId); return lastTargetMsg ? lastTargetMsg.sender_avatar : ''; });
const currentUserInfo = computed(() => JSON.parse(localStorage.getItem(`profile_cache_${currentUser.value}`) || '{}'));
const triggerPat = (targetUser) => { socket.emit('pat_user', { targetId: targetUser }); };

const toastMsg = ref(''); function showToast(msg) { toastMsg.value = msg; setTimeout(() => toastMsg.value = '', 2000); }
const isIOS = computed(() => (/iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent))); const isMobile = computed(() => typeof window !== 'undefined' && window.innerWidth <= 768);
const vpHeight = ref(0);
const vpOffsetTop = ref(0);
const isKeyboardOpen = ref(false);

const updateVpHeight = () => {
  if (typeof window === 'undefined') return;
  const vv = window.visualViewport;
  const layoutH = Math.round(window.innerHeight || document.documentElement.clientHeight || 0);
  const activeTag = (document.activeElement?.tagName || '').toLowerCase();
  const isEditing = activeTag === 'input' || activeTag === 'textarea' || !!document.activeElement?.isContentEditable;
  if (vv && Number.isFinite(vv.height)) {
    const curVvH = Math.round(vv.height);
    const keyboardActive = isEditing && curVvH > 180 && layoutH > 0 && curVvH < layoutH - 100;
    isKeyboardOpen.value = keyboardActive;
    vpHeight.value = keyboardActive ? curVvH : 0;
    vpOffsetTop.value = keyboardActive ? Math.max(0, Math.round(vv.offsetTop || 0)) : 0;
    if (keyboardActive) {
      window.scrollTo(0, 0);
      document.body.scrollTop = 0;
    }
  } else {
    isKeyboardOpen.value = false;
    vpHeight.value = 0;
    vpOffsetTop.value = 0;
  }
};
onMounted(() => {
  if (currentUser.value) syncCustomStickersFromCloud(currentUser.value);
  window.addEventListener('resize', updateVpHeight, { passive: true });
  window.addEventListener('orientationchange', updateVpHeight, { passive: true });
  window.addEventListener('focusin', updateVpHeight, { passive: true });
  window.addEventListener('focusout', updateVpHeight, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', updateVpHeight);
    window.visualViewport.addEventListener('scroll', updateVpHeight);
  }
  updateVpHeight();
});
onUnmounted(() => {
  window.removeEventListener('resize', updateVpHeight);
  window.removeEventListener('orientationchange', updateVpHeight);
  window.removeEventListener('focusin', updateVpHeight);
  window.removeEventListener('focusout', updateVpHeight);
  if (window.visualViewport) {
    window.visualViewport.removeEventListener('resize', updateVpHeight);
    window.visualViewport.removeEventListener('scroll', updateVpHeight);
  }
});

const msgListRef = ref(null); const msgInnerRef = ref(null); const textInputRef = ref(null); const sharedFileInput = ref(null);
const inputText = ref(''); const showEmoji = ref(false); const showToolMenu = ref(false);
const emojis = ['😀','😂','😍','😎','😭','😡','👍','🎉','❤️','🔥','🤔','🙄']; 
const headerPillActive = ref(false); const inputPillActive = ref(false);

const swipeTransform = ref(''); const swipeTransition = ref('');
let swipeStartX = 0; let swipeStartY = 0; let isEdgeSwiping = false;
let swipeDirLock = ''; // '' | 'horizontal' | 'vertical'

// 与小红书二级页一致：全屏任意位置（含中间屏幕）均可丝滑右滑返回，并通过方向锁 100% 避免干扰上下滑动历史记录
const onSwipeStart = (e) => { 
  if (window.innerWidth > 768 || currentPreviewIndex.value !== -1 || showKnowledgeBaseModal.value || showSpriteCompanion.value || showSpriteAtlas.value) return; 
  const target = e.target;
  // 横向滚动条/表格/表情包内部不抢手势
  if (target && target.closest && target.closest('.quick-sticker-strip, .super-emoji-panel, .tg-table-wrapper, .sprite-companion-layer, .atlas-overlay')) {
    isEdgeSwiping = false;
    return;
  }
  const touch = e.touches && e.touches[0];
  if (!touch) return;
  swipeStartX = touch.clientX; swipeStartY = touch.clientY; 
  isEdgeSwiping = true;
  swipeDirLock = '';
  swipeTransition.value = '';
};
const onSwipeMove = (e) => { 
  if (!isEdgeSwiping) return;
  const touch = e.touches && e.touches[0];
  if (!touch) return;
  const dx = touch.clientX - swipeStartX;
  const dy = touch.clientY - swipeStartY;

  if (!swipeDirLock) {
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
    // 只有向右水平滑动明显大于纵向位移时才锁定为右滑返回，否则立刻锁定为纵向并全程放行给列表滚动
    if (dx > 10 && dx > Math.abs(dy) * 1.35) {
      swipeDirLock = 'horizontal';
      swipeTransition.value = 'none';
    } else {
      swipeDirLock = 'vertical';
      isEdgeSwiping = false;
      return;
    }
  }

  if (swipeDirLock === 'horizontal') {
    if (dx > 0) {
      if (e.cancelable) e.preventDefault();
      swipeTransform.value = `translate3d(${dx}px, 0, 0)`;
    } else {
      swipeTransform.value = '';
    }
  }
};
const onSwipeEnd = (e) => { 
  if (!isEdgeSwiping) return;
  const wasHorizontal = swipeDirLock === 'horizontal';
  isEdgeSwiping = false;
  swipeDirLock = '';
  if (!wasHorizontal) return;
  const dx = e.changedTouches[0].clientX - swipeStartX; 
  if (dx > window.innerWidth * 0.18) {
    triggerBack();
  } else {
    swipeTransition.value = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)';
    swipeTransform.value = 'translate3d(0, 0, 0)';
    setTimeout(() => {
      if (!isEdgeSwiping) {
        swipeTransform.value = '';
        swipeTransition.value = '';
      }
    }, 230);
  }
};
const triggerBack = () => { 
  if (inlineWebUrl.value) { closeInlineWebLink(); return; }
  if (showIframeOverlay.value) { closeIframePreview(); return; }
  if (currentPreviewIndex.value !== -1) { closeGallery(); return; }
  if (isMobile.value) {
    swipeTransition.value = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
    swipeTransform.value = 'translate3d(100vw, 0, 0)';
    setTimeout(() => {
      emit('back');
      swipeTransform.value = '';
      swipeTransition.value = '';
    }, 230);
  } else {
    emit('back');
  }
};

const showUnreadBar = ref(false);
watch(() => props.initialUnreadCount, (val) => { if (val > 0) showUnreadBar.value = true; }, { immediate: true });
const jumpToUnread = () => { if (props.initialUnreadCount > 0 && messages.value.length >= props.initialUnreadCount) { const el = document.getElementById('msg-' + (messages.value[messages.value.length - props.initialUnreadCount].id || messages.value[messages.value.length - props.initialUnreadCount].client_id)); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } showUnreadBar.value = false; };

// ================= 丝滑滚动 & 历史记录像素级锚点锁定（彻底消除上滑闪回原点与开屏延迟下弹） =================
const userScrolledUp = ref(false);
const pendingBottomCount = ref(0);
let pinTimers = [];
let isPrependingHistory = false;
let isInitialLoad = true;
let lastKnownMsgKey = '';
let lastObservedScrollTop = 0;
let userInitiatedTouch = false;

const clearPinTimers = () => {
  pinTimers.forEach((t) => clearTimeout(t));
  pinTimers = [];
  if (fullHistoryTimer) {
    clearTimeout(fullHistoryTimer);
    fullHistoryTimer = null;
  }
};

const isNearBottom = (el, threshold = 80) => {
  if (!el) return true;
  return (el.scrollHeight - el.scrollTop - el.clientHeight) <= threshold;
};

const markUserScrolling = () => {
  userInitiatedTouch = true;
  if (msgListRef.value) lastObservedScrollTop = msgListRef.value.scrollTop;
};

const onMessageListWheel = (e) => {
  if (e && e.deltaY < 0) {
    userScrolledUp.value = true;
  }
};

const jumpToBottomLatest = () => {
  userScrolledUp.value = false;
  pendingBottomCount.value = 0;
  scrollToBottom(true, true);
};

async function handleScrollAndHideMenu(e) {
    if (contextMenu.value.show) closeContextMenu();
    const el = e.target;
    if (!el || isPrependingHistory) return;

    const currentTop = el.scrollTop;
    const nearBottom = isNearBottom(el, 68);
    if (nearBottom) {
      userScrolledUp.value = false;
      pendingBottomCount.value = 0;
    } else if (userInitiatedTouch || currentTop < lastObservedScrollTop - 6) {
      // 仅当用户真正主动向上滚动时才脱离底部磁吸，防止图片撑高列表误判为用户上滑
      userScrolledUp.value = true;
    }
    lastObservedScrollTop = currentTop;

    // 提前在距离顶部 <= 120px 时无感预加载更早历史，杜绝撞顶停滞与反弹闪回
    if (el.scrollTop <= 120 && !renderFullHistory.value) {
      // 若尚在首帧 18 条渐进期且用户已迅速上滑，立刻补齐本地已缓存完整历史并锁死位置
      if (fullHistoryTimer) { clearTimeout(fullHistoryTimer); fullHistoryTimer = null; }
      const oldH = el.scrollHeight;
      const oldT = el.scrollTop;
      isPrependingHistory = true;
      renderFullHistory.value = true;
      nextTick(() => {
        el.style.scrollBehavior = 'auto';
        const diff = el.scrollHeight - oldH;
        if (diff > 0) el.scrollTop = oldT + diff;
        requestAnimationFrame(() => { isPrependingHistory = false; });
      });
      return;
    }

    if (el.scrollTop <= 120 && hasMore.value && !isLoadingMore.value && !props.targetId.startsWith('app_')) {
      isLoadingMore.value = true;
      isPrependingHistory = true;
      const currentTarget = props.targetId;
      const oldScrollHeight = el.scrollHeight;
      const oldScrollTop = el.scrollTop;

      // 找到当前视口内最靠上的第一条消息 DOM，作为像素级位置锚点
      const containerTop = el.getBoundingClientRect().top;
      let anchorId = '';
      let anchorOffsetTop = 0;
      const msgNodes = el.querySelectorAll('[id^="msg-"]');
      for (let i = 0; i < msgNodes.length; i++) {
        const rect = msgNodes[i].getBoundingClientRect();
        if (rect.bottom > containerTop + 4) {
          anchorId = msgNodes[i].id;
          anchorOffsetTop = rect.top - containerTop;
          break;
        }
      }

      socket.emit('get_history', { target: currentTarget, offset: messages.value.length }, (olderMsgs) => {
        if (props.targetId !== currentTarget) {
          isLoadingMore.value = false;
          isPrependingHistory = false;
          return;
        }
        const incoming = Array.isArray(olderMsgs) ? olderMsgs : [];
        if (incoming.length < 60) hasMore.value = false;

        if (incoming.length > 0) {
          // 去重拼接，防止重复 ID 导致 DOM 错乱
          const existingKeys = new Set(messages.value.map((m) => String(m.id || m.client_id)));
          const uniqueOlder = incoming.filter((m) => !existingKeys.has(String(m.id || m.client_id)));

          if (uniqueOlder.length > 0) {
            messages.value = [...uniqueOlder, ...messages.value];
            saveToCache(currentTarget, messages.value);

            nextTick(() => {
              el.style.scrollBehavior = 'auto';
              const anchorNode = anchorId ? document.getElementById(anchorId) : null;
              if (anchorNode) {
                const newContainerTop = el.getBoundingClientRect().top;
                const newOffsetTop = anchorNode.getBoundingClientRect().top - newContainerTop;
                const delta = newOffsetTop - anchorOffsetTop;
                if (Math.abs(delta) > 0.5) {
                  el.scrollTop = el.scrollTop + delta;
                }
              } else {
                const diff = el.scrollHeight - oldScrollHeight;
                if (diff > 0) {
                  el.scrollTop = oldScrollTop + diff;
                }
              }
              requestAnimationFrame(() => {
                isPrependingHistory = false;
              });
            });
          } else {
            isPrependingHistory = false;
          }
        } else {
          isPrependingHistory = false;
        }
        isLoadingMore.value = false;
      });
    }
}

const instantPinToBottom = (force = false) => {
  if (!msgListRef.value) return;
  if (!force && userScrolledUp.value) return;
  msgListRef.value.style.scrollBehavior = 'auto';
  msgListRef.value.scrollTop = msgListRef.value.scrollHeight;
  lastObservedScrollTop = msgListRef.value.scrollTop;
};

async function scrollToBottom(smooth = false, force = false) { 
  await nextTick(); 
  if (!msgListRef.value) return;
  if (!force && userScrolledUp.value) return;
  if (smooth) {
    msgListRef.value.style.scrollBehavior = 'smooth'; 
    msgListRef.value.scrollTop = msgListRef.value.scrollHeight; 
  } else {
    instantPinToBottom(force);
  }
}

const toggledTimeIds = ref(new Set());

watch(() => props.targetId, () => { 
    clearPinTimers();
    isChatReady.value = true;
    isInitialLoad = true;
    userScrolledUp.value = false;
    userInitiatedTouch = false;
    pendingBottomCount.value = 0;
    isPrependingHistory = false;
    lastKnownMsgKey = '';
    lastObservedScrollTop = 0;
    renderFullHistory.value = false;
    toggledTimeIds.value.clear(); 
    
    // 双重帧对齐置底：首帧仅渲染最后 18 条，5ms 内瞬间出画面并锚定底部
    nextTick(() => {
      instantPinToBottom(true);
      requestAnimationFrame(() => {
        if (!userScrolledUp.value) instantPinToBottom(true);
      });
    });

    // 滑入动画结束后无感补全剩余 42 条历史消息，保持视觉位置纹丝不动
    fullHistoryTimer = setTimeout(() => {
      const el = msgListRef.value;
      if (!el) {
        renderFullHistory.value = true;
        return;
      }
      const prevScrollHeight = el.scrollHeight;
      const prevScrollTop = el.scrollTop;
      const wasUp = userScrolledUp.value;
      isPrependingHistory = true;
      renderFullHistory.value = true;
      nextTick(() => {
        el.style.scrollBehavior = 'auto';
        if (!wasUp) {
          el.scrollTop = el.scrollHeight;
        } else {
          const diff = el.scrollHeight - prevScrollHeight;
          if (diff > 0) el.scrollTop = prevScrollTop + diff;
        }
        requestAnimationFrame(() => { isPrependingHistory = false; });
      });
    }, 240);
}, { immediate: true });

// 只监听数组长度与尾部消息标识变化，彻底避免 deep watch 导致状态更新（如已读/翻译/加载老消息）触发回弹
watch(
  () => {
    const arr = messages.value;
    const len = arr.length;
    const last = len > 0 ? arr[len - 1] : null;
    const lastKey = last ? String(last.id || last.client_id || '') : '';
    const lastSender = last ? String(last.sender || '') : '';
    return `${len}::${lastKey}::${lastSender}`;
  },
  async (_curr, prev) => {
    const arr = messages.value;
    if (!arr || arr.length === 0) return;
    if (isPrependingHistory) return;

    const last = arr[arr.length - 1];
    const currLastKey = String(last?.id || last?.client_id || '');

    // 首次进入且用户尚未主动上滑时，瞬间置底
    if (isInitialLoad) {
      isInitialLoad = false;
      lastKnownMsgKey = currLastKey;
      if (!userScrolledUp.value) {
        await nextTick();
        instantPinToBottom();
        requestAnimationFrame(() => {
          if (!userScrolledUp.value) instantPinToBottom();
          isChatReady.value = true;
        });
      }
      return;
    }

    // 如果末尾消息并未变化（说明是向前翻页或修改了历史消息状态），绝不滚动！
    if (currLastKey && currLastKey === lastKnownMsgKey) {
      return;
    }

    const prevKeyWasEmpty = !lastKnownMsgKey;
    lastKnownMsgKey = currLastKey;

    // 首次进房的服务端 get_history 同步或空列表首次填充：一律使用瞬时无动画置底，绝不在 1 秒后突然 smooth 下弹
    if ((prevKeyWasEmpty || isSyncingInitialHistory.value) && !userScrolledUp.value) {
      await nextTick();
      instantPinToBottom();
      requestAnimationFrame(() => {
        if (!userScrolledUp.value) instantPinToBottom();
      });
      return;
    }

    // 自己刚发的消息：始终滚回底部；对方发的新消息：若用户在翻看历史记录则保持原位并弹出「新消息」胶囊
    const isMyOwnMsg = last && String(last.sender) === String(currentUser.value);
    if (isMyOwnMsg) {
      userScrolledUp.value = false;
      pendingBottomCount.value = 0;
      scrollToBottom(true, true);
    } else if (!userScrolledUp.value || isNearBottom(msgListRef.value, 140)) {
      scrollToBottom(true, true);
    } else {
      pendingBottomCount.value += 1;
    }
  }
);

function closePanelsForInput() {
  if (showEmoji.value) showEmoji.value = false;
  if (showToolMenu.value) showToolMenu.value = false;
}
function onInputTouchStart(e) {
  closePanelsForInput();
  onPointerDown(e);
}
function onInputFocus() {
  // 点开表情包后再点击输入框时，优先自动关闭表情包与工具菜单
  closePanelsForInput();
  // 仅移动端软键盘弹出时才贴底移动，彻底避免电脑端点击对话框时输入框往下移
  if (typeof window !== 'undefined' && window.innerWidth <= 768) {
    isKeyboardOpen.value = true;
    setTimeout(() => { scrollToBottom(true); }, 150);
  }
}
function onInputBlur() { isKeyboardOpen.value = false; }
function blurInput() { if (textInputRef.value) textInputRef.value.blur(); showEmoji.value = false; showToolMenu.value = false; }
function parseMsgContent(content) { if (!content || typeof content !== 'string') return { text: String(content || '') }; if (content.startsWith('{') && content.includes('"quote"')) { try { const parsed = JSON.parse(content); if (parsed.quote && parsed.text !== undefined) return parsed; } catch(e){} } return { text: content }; }

const toggleMsgTime = () => { const msg = contextMenu.value.msg; if (!msg) return; const id = msg.id || msg.client_id; if (toggledTimeIds.value.has(id)) toggledTimeIds.value.delete(id); else toggledTimeIds.value.add(id); closeContextMenu(); }

const contextMenu = ref({ show: false, x: 0, y: 0, transform: '', msg: null });
const quoteTargetMsg = ref(null);

const handleContextMenu = ({ event: e, msg, targetNode }) => {
  const rect = targetNode.getBoundingClientRect();
  const screenW = window.innerWidth; const screenH = window.innerHeight;
  let x = rect.left + rect.width / 2; let y = rect.bottom + 10; let transform = 'translate(-50%, 0)';
  if (x < 120) x = 120; if (x > screenW - 120) x = screenW - 120;
  if (y > screenH - 200) { y = rect.top - 10; transform = 'translate(-50%, -100%)'; }
  contextMenu.value = { show: true, x, y, transform, msg };
};
function closeContextMenu() { contextMenu.value.show = false; }
function quoteMessage() { quoteTargetMsg.value = contextMenu.value.msg; closeContextMenu(); nextTick(() => textInputRef.value?.focus()); }

// ================== 🌟 核心：转发卡片点击直达小红书对应动态/商品 ==================
const handleForwardClick = (msg) => {
    let realMomentId = null;
    let fakeMomentData = {
        id: 'fw_moment_' + Date.now(),
        username: msg.sender,
        nickname: msg.sender_nickname || msg.sender,
        avatar: msg.sender_avatar,
        content: msg.content,
        images: [],
        likes: [],
        comments_raw: '[]',
        created_at: msg.created_at
    };

    if (typeof msg.content === 'string' && msg.content.startsWith('{')) {
        try {
            const parsed = JSON.parse(msg.content);
            if (parsed.isMomentForward) {
                if (parsed.id && !String(parsed.id).startsWith('fw_moment_')) {
                    realMomentId = parsed.id;
                }
                fakeMomentData.id = parsed.id || fakeMomentData.id;
                fakeMomentData.nickname = parsed.author || fakeMomentData.nickname;
                fakeMomentData.avatar = parsed.avatar || fakeMomentData.avatar;
                fakeMomentData.content = parsed.text || '';
                if (Array.isArray(parsed.images)) {
                    fakeMomentData.images = parsed.images;
                } else if (typeof parsed.images === 'string') {
                    try { fakeMomentData.images = JSON.parse(parsed.images); } catch (_) { fakeMomentData.images = []; }
                }
                fakeMomentData.created_at = parsed.created_at || fakeMomentData.created_at;
            }
        } catch (e) {}
    } else if (typeof msg.content === 'string') {
        const match = msg.content.match(/\[动态分享\] (.*?) 的内容：\n([\s\S]*)/);
        if (match) {
            fakeMomentData.nickname = match[1];
            fakeMomentData.content = match[2];
        }
    }

    // 统一通过 oo-ship-open-xhs 精准切到小红书并打开该真实动态/商品详情（兼容未懒加载状态）
    window.dispatchEvent(new CustomEvent('oo-ship-open-xhs', {
        detail: { momentId: realMomentId, fallbackMoment: fakeMomentData }
    }));
};
// =========================================================================

async function copyMessage() { const msg = contextMenu.value.msg; if(!msg) return; try { await navigator.clipboard.writeText(parseMsgContent(msg.content).text); showToast('已复制'); } catch(e) { showToast('复制失败'); } closeContextMenu(); }
function translateMessage() { const msg = contextMenu.value.msg; if(!msg) return; showToast('正在翻译...'); socket.emit('translate_message', { msgId: msg.id || msg.client_id, content: parseMsgContent(msg.content).text }); closeContextMenu(); }
function voiceToText() { const msg = contextMenu.value.msg; if(!msg) return; showToast('正在转写...'); socket.emit('voice_to_text', { msgId: msg.id || msg.client_id, fileUrl: msg.content }, (res) => { if (res && !res.success) showToast(res.error || '转写失败'); }); closeContextMenu(); }
function canRecall(msg) { if (!msg || msg.sender !== currentUser.value || msg.type.includes('system')) return false; const msgTimeStr = msg.created_at.endsWith('Z') ? msg.created_at : msg.created_at.replace(' ', 'T') + 'Z'; return (Date.now() - new Date(msgTimeStr).getTime()) <= 120000; }
function recallMessage() { const msg = contextMenu.value.msg; if (!msg) return; const idx = messages.value.findIndex(m => m.id === msg.id || m.client_id === msg.client_id); if (idx !== -1) { messages.value[idx].type = 'system'; messages.value[idx].content = '撤回了一条消息'; saveToCache(props.targetId, messages.value); } socket.emit('recall_message', { msgId: msg.id || msg.client_id, targetId: props.targetId }); closeContextMenu(); }

const showForwardModal = ref(false);
const forwardFriendList = ref([]);
const pendingForwardMsg = ref(null);
const selectedForwardTargets = ref([]);
const showForwardSearchInput = ref(false);
const forwardSearchQuery = ref('');

const closeForwardModal = () => {
  showForwardModal.value = false;
  showForwardSearchInput.value = false;
  forwardSearchQuery.value = '';
  selectedForwardTargets.value = [];
  unregisterBackHandler('chat_forward_subpage');
};

const forwardSwipe = useSwipeBack(() => closeForwardModal());

const toggleForwardSearch = () => {
  showForwardSearchInput.value = !showForwardSearchInput.value;
  if (!showForwardSearchInput.value) forwardSearchQuery.value = '';
};

const forwardPreviewSummary = computed(() => {
  const m = pendingForwardMsg.value;
  if (!m) return '';
  if (m.type === 'file') return `[文件] ${m.file_name || '附件文档'}`;
  if (m.type === 'image') return '[图片]';
  if (m.type === 'video') return '[视频]';
  if (m.type === 'audio') return '[语音消息]';
  if (m.type === 'sticker') return '[表情包]';
  const parsed = parseMsgContent(m.content);
  return String(parsed?.text || m.content || '').slice(0, 60);
});

const filteredForwardTargets = computed(() => {
  const q = forwardSearchQuery.value.trim().toLowerCase();
  const base = [
    { id: 'filehelper', name: '文件助手', sub: '跨端文件传输', avatar: '', initial: '文', isHelper: true },
    ...(forwardFriendList.value || []).map((f) => ({
      id: f.friendName,
      name: f.nickname || f.friendName,
      sub: '@' + f.friendName,
      avatar: f.avatar || '',
      initial: (f.nickname || f.friendName || 'U').charAt(0).toUpperCase(),
      isHelper: false
    }))
  ];
  if (!q) return base;
  return base.filter((it) => it.name.toLowerCase().includes(q) || it.id.toLowerCase().includes(q));
});

const openForwardModal = () => {
  const msg = contextMenu.value.msg;
  if (!msg) return;
  pendingForwardMsg.value = { ...msg };
  selectedForwardTargets.value = [];
  showForwardSearchInput.value = false;
  forwardSearchQuery.value = '';
  showForwardModal.value = true;
  closeContextMenu();
  registerBackHandler('chat_forward_subpage', () => {
    if (showForwardModal.value) {
      closeForwardModal();
      return true;
    }
    return false;
  });
  socket.emit('get_friends', (list) => {
    forwardFriendList.value = Array.isArray(list) ? list : [];
  });
};

const confirmForwardSelectedAsync = async () => {
  const msg = pendingForwardMsg.value;
  const targets = [...selectedForwardTargets.value];
  if (!msg || targets.length === 0) return false;
  const nowIso = new Date().toISOString();
  targets.forEach((targetId, idx) => {
    const msgData = {
      client_id: `temp_fw_${Date.now()}_${idx}`,
      sender: currentUser.value,
      receiver: targetId,
      content: msg.content,
      type: msg.type,
      file_name: msg.file_name || null,
      created_at: nowIso,
      is_read: 0,
      sender_nickname: currentUserInfo.value.nickname || currentUser.value,
      sender_avatar: currentUserInfo.value.avatar || ''
    };
    if (targetId === props.targetId) {
      messages.value.push(msgData);
      saveToCache(props.targetId, messages.value);
      scrollToBottom(true);
    }
    socket.emit('send_message', msgData);
  });
  await new Promise((r) => setTimeout(r, 240));
  return true;
};

const finishForwardSelected = () => {
  const count = selectedForwardTargets.value.length;
  closeForwardModal();
  showToast(`已转发给 ${count} 位联系人`);
};

const isRecording = ref(false); const audioPreviewUrl = ref(null); const audioBlob = ref(null); const audioDurationSec = ref(0);
let mediaRecorder = null; let audioChunks = []; let pressTimer = null; let recordStartTime = 0; 
let activeAudioPlayer = null; const playingAudioId = ref(null);

function playAudioWrapper(msg, urlOverride) { const id = msg === 'preview' ? 'preview' : (msg.id || msg.client_id); const src = urlOverride || getFileUrl(msg.content); if(activeAudioPlayer) { activeAudioPlayer.pause(); activeAudioPlayer = null; } playingAudioId.value = id; activeAudioPlayer = new Audio(src); activeAudioPlayer.onended = () => { playingAudioId.value = null; }; activeAudioPlayer.play().catch(e => { playingAudioId.value = null; showToast('格式不支持'); }); }
function onPointerDown(e) { if (audioPreviewUrl.value) return; pressTimer = setTimeout(() => { if (inputText.value.length === 0) { isRecording.value = true; startRealRecording(); if(textInputRef.value) textInputRef.value.blur(); } }, 500); }
async function startRealRecording() { try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); let options = {}; if (MediaRecorder.isTypeSupported('audio/mp4')) options = { mimeType: 'audio/mp4' }; else if (MediaRecorder.isTypeSupported('audio/webm')) options = { mimeType: 'audio/webm' }; mediaRecorder = new MediaRecorder(stream, options); audioChunks = []; mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunks.push(e.data); }; mediaRecorder.onstop = () => { const durationSec = Math.max(1, Math.round((Date.now() - recordStartTime) / 1000)); stream.getTracks().forEach(track => track.stop()); if (durationSec < 1) { showToast('录音太短'); } else { const blob = new Blob(audioChunks, { type: options.mimeType || 'audio/mp4' }); audioBlob.value = blob; audioPreviewUrl.value = URL.createObjectURL(blob); audioDurationSec.value = durationSec; } isRecording.value = false; }; recordStartTime = Date.now(); mediaRecorder.start(); } catch (err) { showToast('无麦克风权限'); isRecording.value = false; } }
function onPointerMove() { clearTimeout(pressTimer); }
function onPointerUp(e) { clearTimeout(pressTimer); if(isRecording.value) { isRecording.value = false; if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop(); } }
function cancelAudio() { audioPreviewUrl.value = null; audioBlob.value = null; }
let typingEmitTimeout = null;
function handleTyping() {
    if (!typingEmitTimeout) {
        socket.emit('typing', { targetId: props.targetId });
        typingEmitTimeout = setTimeout(() => { typingEmitTimeout = null; }, 2000);
    }
}

function handlePaste(e) {
    const items = (e.clipboardData || e.originalEvent.clipboardData).items;
    for (const item of items) {
        if (item.type.indexOf('image') === 0) {
            e.preventDefault();
            const blob = item.getAsFile();
            const dt = new DataTransfer();
            dt.items.add(blob);
            uploadFilesDirectly({ target: { files: dt.files } }, 'image');
            break;
        }
    }
}

function sendMessage() { if (audioBlob.value) { let ext = '.webm'; if (audioBlob.value.type.includes('mp4')) ext = '.m4a'; else if (audioBlob.value.type.includes('mpeg')) ext = '.mp3'; const audioFile = new File([audioBlob.value], audioDurationSec.value + '"' + ext, { type: audioBlob.value.type }); const dT = new DataTransfer(); dT.items.add(audioFile); uploadFilesDirectly({ target: { files: dT.files } }, 'audio'); cancelAudio(); return; } if (!inputText.value.trim()) return; let finalContent = inputText.value; if (quoteTargetMsg.value) { finalContent = JSON.stringify({ text: inputText.value, quote: { sender: quoteTargetMsg.value.sender_nickname || quoteTargetMsg.value.sender, content: extractPureText(quoteTargetMsg.value) }}); } const msgData = { client_id: 'temp_' + Date.now(), sender: currentUser.value, receiver: props.targetId, content: finalContent, type: 'text', created_at: new Date().toISOString(), is_read: 0, sender_nickname: currentUserInfo.value.nickname || currentUser.value, sender_avatar: currentUserInfo.value.avatar || '' }; messages.value.push(msgData); saveToCache(props.targetId, messages.value); socket.emit('send_message', msgData); emit('message-sent', msgData); inputText.value = ''; showEmoji.value = false; quoteTargetMsg.value = null; showToolMenu.value = false; scrollToBottom(true); }

function quickAskQuestion(text) {
  inputText.value = text;
  sendMessage();
}

function handleOpenApp(appData) {
  emit('open-app', appData);
  emit('open-chat', appData);
}

function handleOpenMoment(momentId) {
  emit('open-moment', momentId);
}

const compressImageToBlob = (file, maxWidth = 1440) => { return new Promise((resolve) => { const reader = new FileReader(); reader.onload = (event) => { const img = new Image(); img.src = event.target.result; img.onload = () => { const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d'); let width = img.width; let height = img.height; if (width > maxWidth) { height = Math.round(height * maxWidth / width); width = maxWidth; } canvas.width = width; canvas.height = height; ctx.drawImage(img, 0, 0, width, height); canvas.toBlob((blob) => { resolve(blob); }, file.type || 'image/jpeg', 0.78); }; img.onerror = () => resolve(null); }; reader.onerror = () => resolve(null); reader.readAsDataURL(file); }); };

const chatImageCropQueue = ref([]);
const chatCropVisible = ref(false);

const resetChatCropQueue = () => {
  chatCropVisible.value = false;
  chatImageCropQueue.value = [];
};

const handleChatBatchConfirm = async ({ files, useOriginal }) => {
  resetChatCropQueue();
  if (Array.isArray(files) && files.length > 0) {
    await performUploadFiles(files, 'image', { skipCompress: !!useOriginal });
  }
};

const handleChatCropCancel = () => {
  resetChatCropQueue();
};

const uploadFilesDirectly = async (e, overrideType = null) => {
  const filesToUpload = Array.from(e.target.files || []);
  if (e.target && e.target.value !== undefined) e.target.value = '';
  if (!filesToUpload.length) return;
  showToolMenu.value = false;

  // 语音消息直接走极速上传，不进入选图预览
  if (overrideType === 'audio') {
    await performUploadFiles(filesToUpload, overrideType);
    return;
  }

  const imageFiles = [];
  const otherFiles = [];
  for (const f of filesToUpload) {
    if (f && f.type && f.type.startsWith('image/')) {
      imageFiles.push(f);
    } else {
      otherFiles.push(f);
    }
  }

  if (otherFiles.length > 0) {
    performUploadFiles(otherFiles, overrideType);
  }

  if (imageFiles.length > 0) {
    chatImageCropQueue.value = imageFiles;
    chatCropVisible.value = true;
  }
};

const performUploadFiles = async (filesToUpload, overrideType = null, options = {}) => {
  if (!filesToUpload || !filesToUpload.length) return;

  const formatSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  for (let i = 0; i < filesToUpload.length; i++) {
    let file = filesToUpload[i];
    if (!options.skipCompress && file.type.startsWith('image/') && file.type !== 'image/gif' && file.size > 300 * 1024) {
      const compressed = await compressImageToBlob(file);
      if (compressed && compressed.size < file.size) {
        file = new File([compressed], file.name, { type: compressed.type || 'image/jpeg' });
      }
    }
    const fileId = Date.now().toString() + '_' + i;
    const isImg = file.type.startsWith('image/');
    const isVid = file.type.startsWith('video/') || /\.(mp4|mov|avi|mkv|webm)$/i.test(file.name);
    const objectUrl = isImg || isVid ? URL.createObjectURL(file) : null;
    const uploadTask = {
      id: fileId,
      targetId: props.targetId,
      name: file.name,
      sizeText: formatSize(file.size),
      progress: 0,
      speed: '',
      objectUrl,
      isImage: isImg,
      isVideo: isVid
    };
    globalUploadingFiles.value.push(uploadTask);
    scrollToBottom(true);

    try {
      const res = await fastUploadFile(file, {
        username: currentUser.value,
        target: 'chat',
        onProgress: (pct, speedText) => {
          const taskRef = globalUploadingFiles.value.find(t => t.id === fileId);
          if (taskRef) {
            taskRef.progress = pct;
            taskRef.speed = speedText;
          }
        }
      });
      if (res && res.success && res.url) {
        const msgData = {
          client_id: 'temp_' + Date.now() + '_' + i,
          sender: currentUser.value,
          receiver: props.targetId,
          content: res.url,
          file_name: file.name,
          file_size: res.formattedSize || formatSize(file.size),
          type: overrideType || (isVid ? 'video' : 'file'),
          created_at: new Date().toISOString(),
          is_read: 0,
          sender_nickname: currentUserInfo.value.nickname || currentUser.value,
          sender_avatar: currentUserInfo.value.avatar || ''
        };
        messages.value.push(msgData);
        saveToCache(props.targetId, messages.value);
        socket.emit('send_message', msgData);
        emit('message-sent', msgData);
        setTimeout(() => scrollToBottom(true), 120);
      } else {
        showToast('上传失败');
      }
    } catch (err) {
      showToast('上传失败: ' + (err?.message || '网络异常'));
    } finally {
      globalUploadingFiles.value = globalUploadingFiles.value.filter(u => u.id !== fileId);
    }
  }
};
function extractPureText(msg) { if (!msg) return ''; if (msg.type === 'audio') return '[语音]'; if (msg.type === 'file') return checkIsImage(msg) ? '[图片]' : '[文件]'; if (msg.type === 'location') return '[位置]'; return msg.content.length > 30 ? msg.content.substring(0, 30) + '...' : msg.content; }

const imageGalleryList = computed(() => messages.value.filter(m => checkIsImage(m) && m.type && !m.type.includes('system')));
const currentPreviewIndex = ref(-1);
const galleryZoom = ref(1); const galleryPanX = ref(0); const galleryPanY = ref(0);
const gallerySlideDir = ref('gal-slide-left');
let touchState = { isZooming: false, isSliding: false, startDist: 0, startZoom: 1, startX: 0, startY: 0, startPanX: 0, startPanY: 0 };
const galleryImageStyle = computed(() => { let transform = `translate3d(${galleryPanX.value}px, ${galleryPanY.value}px, 0) scale(${galleryZoom.value})`; return { transform, transition: (touchState.isSliding || touchState.isZooming) ? 'none' : 'transform 0.3s cubic-bezier(0.25, 1, 0.5, 1)' }; });

const preloadGalleryNeighbors = (idx) => {
  const list = imageGalleryList.value;
  [idx - 1, idx + 1].forEach((n) => {
    if (n >= 0 && n < list.length && list[n]?.content) {
      const img = new Image();
      img.src = getGalleryImageUrl(list[n].content);
    }
  });
};

function openImagePreview(msg) { const targetId = msg.id || msg.client_id; currentPreviewIndex.value = imageGalleryList.value.findIndex(m => (m.id || m.client_id) === targetId); galleryZoom.value=1; galleryPanX.value=0; galleryPanY.value=0; preloadGalleryNeighbors(currentPreviewIndex.value); }
function closeGallery() { currentPreviewIndex.value = -1; galleryZoom.value = 1; galleryPanX.value = 0; galleryPanY.value = 0; }
function getDistance(touches) { return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY); }

function onGalleryTouchStart(e) { 
  if (e.touches.length === 2) { touchState.isZooming = true; touchState.isSliding = false; touchState.startDist = getDistance(e.touches); touchState.startZoom = galleryZoom.value; } 
  else if (e.touches.length === 1) { touchState.isZooming = false; touchState.startX = e.touches[0].clientX; touchState.startY = e.touches[0].clientY; touchState.startPanX = galleryPanX.value; touchState.startPanY = galleryPanY.value; if (galleryZoom.value === 1) touchState.isSliding = true; } 
}
function onGalleryTouchMove(e) { 
  if (touchState.isZooming && e.touches.length === 2) { const currentDist = getDistance(e.touches); galleryZoom.value = Math.max(1, Math.min(touchState.startZoom * (currentDist / touchState.startDist), 5)); } 
  else if (!touchState.isZooming && e.touches.length === 1) { const dx = e.touches[0].clientX - touchState.startX; const dy = e.touches[0].clientY - touchState.startY; if (galleryZoom.value > 1) { galleryPanX.value = touchState.startPanX + dx; galleryPanY.value = touchState.startPanY + dy; } else if (touchState.isSliding) { galleryPanX.value = dx; } } 
}
function onGalleryTouchEnd(e) { 
  if (touchState.isZooming) { touchState.isZooming = false; return; } 
  if (galleryZoom.value === 1 && touchState.isSliding) { 
    const dx = e.changedTouches[0].clientX - touchState.startX; 
    galleryPanX.value = 0; 
    if (dx < -80 && currentPreviewIndex.value < imageGalleryList.value.length - 1) { gallerySlideDir.value = 'gal-slide-left'; currentPreviewIndex.value++; } 
    else if (dx > 80) { if (currentPreviewIndex.value > 0) { gallerySlideDir.value = 'gal-slide-right'; currentPreviewIndex.value--; } else closeGallery(); } 
    touchState.isSliding = false; 
  } 
}

const activeLocation = ref(null); function openLocation(content) { activeLocation.value = parseLocation(content); } function closeLocation() { activeLocation.value = null; } function parseLocation(content) { try { return JSON.parse(content); } catch(e) { return { name: content, address: '位置信息' }; } }
const initiateCall = (callType = 'webrtc') => { if (startVideoCall) { startVideoCall(props.targetId, props.targetName, callType); } else { const callRoomId = props.isGroup ? props.targetId : `call_${Date.now()}`; socket.emit('call_request', { targetId: props.targetId, roomId: callRoomId, callType }); router.push(`/call?roomId=${callRoomId}&type=${callType}`); } showToolMenu.value = false; };

const addTempFriend = () => {
    socket.emit('send_friend_request', props.targetId, (res) => {
        if(res.success) { showToast('请求已发送'); }
    });
};
const buyTempProduct = () => {
    if (props.productMoment.product_status === 'sold') return;
    if (confirm(`确认花费 ￥${props.productMoment.price} 购买此商品？将扣除等值OO币。`)) {
        socket.emit('create_order', props.productMoment.id, (res) => {
            if (res.success) {
                showToast('购买成功！请等待卖家发货');
                props.productMoment.product_status = 'sold';
                localStorage.setItem('has_new_order', 'true');
                window.dispatchEvent(new Event('new-order'));
            } else {
                showToast(res.error || '购买失败');
            }
        });
    }
};

const sendLocation = () => { if (typeof plus !== 'undefined' && plus.geolocation) { showToast('正在获取位置...'); plus.geolocation.getCurrentPosition((p) => { let addrStr = p.addresses; if (!addrStr && p.address) { const parts = [p.address.province, p.address.city, p.address.district, p.address.street, p.address.poiName].filter(Boolean); addrStr = parts.join(''); } if (!addrStr) { addrStr = '位置信息'; } const content = JSON.stringify({ lat: p.coords.latitude, lng: p.coords.longitude, address: addrStr }); const msgData = { client_id: 'temp_' + Date.now(), sender: currentUser.value, receiver: props.targetId, content, type: 'location', created_at: new Date().toISOString(), is_read: 0, sender_nickname: currentUserInfo.value.nickname || currentUser.value, sender_avatar: currentUserInfo.value.avatar || '' }; messages.value.push(msgData); saveToCache(props.targetId, messages.value); scrollToBottom(true); socket.emit('send_message', msgData); emit('message-sent', msgData); }, (e) => { showToast('获取位置失败：' + e.message); }, { provider: 'system', geocode: false }); } else { showToast('当前环境不支持定位，请在App内使用'); } showToolMenu.value = false; };

const showIframeOverlay = ref(false); const activeIframePreview = ref(null); const activePreviewFile = ref(null); const isVideoPreview = ref(false); const isPdfPreview = ref(false); const isPptxPreview = ref(false);
const chatVideoPlayerRef = ref(null);
let chatHlsInstance = null;

const destroyChatHls = () => {
  if (chatHlsInstance) {
    try { chatHlsInstance.destroy(); } catch (_) {}
    chatHlsInstance = null;
  }
};

const closeIframePreview = () => { destroyChatHls(); showIframeOverlay.value = false; setTimeout(() => { activeIframePreview.value = null; activePreviewFile.value = null; isVideoPreview.value = false; isPdfPreview.value = false; isPptxPreview.value = false; }, 350); };

const handleFileClick = async (msg) => { 
    if (checkIsImage(msg)) { openImagePreview(msg); return; } 
    activePreviewFile.value = msg; 
    const url = getFileUrl(msg.content); 
    const ext = (msg.file_name || msg.fileName || url.split('?')[0] || '').split('.').pop().toLowerCase(); 
    let pUrl = url; 
    
    isVideoPreview.value = msg.type === 'video' || ['mp4', 'mov', 'avi', 'mkv', 'webm', 'm3u8'].includes(ext) || url.includes('.m3u8'); 
    isPdfPreview.value = !isVideoPreview.value && ext === 'pdf';
    isPptxPreview.value = !isVideoPreview.value && ext === 'pptx';

    // Word/Excel/旧版 .ppt 交由微软官方解析；PDF 与 .pptx 走本地浏览器原生极速渲染引擎，视频走 HLS/Range 秒播
    if (!isPdfPreview.value && !isPptxPreview.value && ['doc', 'docx', 'ppt', 'xls', 'xlsx'].includes(ext)) { 
        pUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`; 
    } 
    
    if (isIOS.value && !isVideoPreview.value && !isPdfPreview.value && !isPptxPreview.value && !['doc', 'docx', 'ppt', 'xls', 'xlsx'].includes(ext)) { window.location.href = pUrl; return; } 
    activeIframePreview.value = ''; showIframeOverlay.value = true;
    setTimeout(async () => {
      activeIframePreview.value = pUrl;
      if (isVideoPreview.value && pUrl.includes('.m3u8')) {
        await nextTick();
        const videoEl = chatVideoPlayerRef.value;
        if (videoEl) {
          const { default: Hls } = await import('hls.js');
          if (Hls.isSupported()) {
            destroyChatHls();
            chatHlsInstance = new Hls({ enableWorker: true, startFragPrefetch: true, maxBufferLength: 6 });
            chatHlsInstance.loadSource(pUrl);
            chatHlsInstance.attachMedia(videoEl);
            chatHlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
              videoEl.play().catch(() => {
                videoEl.muted = true;
                videoEl.play().catch(() => {});
              });
            });
          } else {
            videoEl.src = pUrl;
          }
        }
      }
    }, 30); 
};

async function triggerDownload(fileName, directUrl = '') {
  const targetUrl = directUrl ? resolveDownloadUrl(directUrl, fileName) : '';
  const executeUrlDownload = (dlUrl) => {
    if (typeof plus !== 'undefined' && plus.os && plus.os.name === 'Android') {
      showToast('拉起极速下载...');
      plus.runtime.openURL(dlUrl);
    } else if (typeof plus !== 'undefined' && plus.downloader) {
      const dtask = plus.downloader.createDownload(dlUrl, { filename: '_downloads/' + fileName }, (d, status) => {
        if (status === 200) { showToast('下载完成'); plus.runtime.openFile(d.filename); } else { showToast('下载失败'); }
      });
      dtask.start();
    } else {
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = dlUrl;
      a.download = fileName || 'download';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('已开始高速下载');
    }
  };

  if (targetUrl) {
    executeUrlDownload(targetUrl);
    return;
  }
  showToast('准备下载...');
  socket.emit('alist_get_file_link', { fileName }, (res) => {
    if (res && res.success && res.url) {
      executeUrlDownload(resolveDownloadUrl(res.url, fileName));
    } else {
      showToast('链接获取失败');
    }
  });
}
const downloadFromIframe = () => { if (activePreviewFile.value) triggerDownload(activePreviewFile.value.file_name || activePreviewFile.value.fileName, activePreviewFile.value.content); }; const saveImageFromBtn = () => { if (currentPreviewIndex.value !== -1) { const file = imageGalleryList.value[currentPreviewIndex.value]; triggerDownload(file.file_name || file.fileName, file.content); } }; const saveContextImage = () => { if (contextMenu.value.msg) { triggerDownload(contextMenu.value.msg.file_name || contextMenu.value.msg.fileName, contextMenu.value.msg.content); closeContextMenu(); } }; const openExternalUrl = (url) => { window.open(url, '_blank'); };

const galleryImageError = ref(false);
const galleryRetryTimestamp = ref(0);

watch(currentPreviewIndex, () => {
    galleryImageError.value = false;
    galleryRetryTimestamp.value = 0;
});

const getGalleryImageUrl = (content) => {
    const baseUrl = getFileUrl(content);
    if (!baseUrl) return '';
    if (galleryRetryTimestamp.value) {
        return baseUrl.includes('?') ? `${baseUrl}&retry=${galleryRetryTimestamp.value}` : `${baseUrl}?retry=${galleryRetryTimestamp.value}`;
    }
    return baseUrl;
};

const refreshAlistFileLink = (msg) => {
  const fileName = msg.file_name || msg.fileName;
  if (!fileName) {
     const currentUrl = msg.content;
     if (currentUrl) {
         const sep = currentUrl.includes('?') ? '&' : '?';
         const fallbackUrl = currentUrl.replace(/([?&]retry=)\d+/, '') + sep + 'retry=' + Date.now();
         const targetId = msg.id || msg.client_id;
         const msgIdx = messages.value.findIndex(m => (m.id || m.client_id) === targetId);
         if (msgIdx !== -1) {
             messages.value[msgIdx].content = fallbackUrl;
         }
         return Promise.resolve(fallbackUrl);
     }
     return Promise.resolve(null);
  }
  
  return new Promise((resolve) => {
    socket.emit('alist_get_file_link', { fileName }, (res) => {
      if (res && res.success && res.url) {
        const targetId = msg.id || msg.client_id;
        const msgIdx = messages.value.findIndex(m => (m.id || m.client_id) === targetId);
        if (msgIdx !== -1) {
          messages.value[msgIdx].content = res.url;
          saveToCache(props.targetId, messages.value);
        }
        resolve(res.url);
      } else {
        resolve(null);
      }
    });
  });
};

const handleImageRetry = async (msg) => {
  showToast('正在重新刷新链接...');
  const newUrl = await refreshAlistFileLink(msg);
  if (newUrl) {
    showToast('更新完成，正在重新加载');
  } else {
    showToast('更新链接失败，请重试');
  }
};

const retryGalleryImage = async () => {
    galleryImageError.value = false;
    const currentMsg = imageGalleryList.value[currentPreviewIndex.value];
    if (currentMsg) {
        showToast('正在刷新链接...');
        const newUrl = await refreshAlistFileLink(currentMsg);
        if (newUrl) {
            galleryRetryTimestamp.value = Date.now();
            showToast('已加载最新大图');
            return;
        }
    }
    galleryRetryTimestamp.value = Date.now();
};

// ================= 🌟 全能表情包发送 & 一键快捷表情条逻辑 =================
const recentStickersTrigger = ref(0);
const refreshQuickStickers = () => { recentStickersTrigger.value++; };

// 简洁模式或设置关闭时彻底隐藏输入框上方的快捷表情包条
const shouldShowQuickEmojiBar = computed(() => {
  return globalSettings.uiMode !== 'simple' && globalSettings.showQuickEmojiBar !== false;
});

const quickStickerList = computed(() => {
  void recentStickersTrigger.value;
  const recent = loadRecentStickers();
  const resolved = [];
  const seenKeys = new Set();

  const pushUnique = (item, key) => {
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    resolved.push(item);
  };

  for (const r of recent) {
    if (resolved.length >= 16) break;
    if (r.kind === 'custom' && r.url) {
      pushUnique({ kind: 'custom', url: r.url, label: r.label || '表情' }, `c:${r.url}`);
    } else if (r.stickerId && STICKER_MAP[r.stickerId]) {
      const m = STICKER_MAP[r.stickerId];
      pushUnique({ kind: 'svg', stickerId: m.id, url: m.url, label: m.label, anim: m.anim }, `s:${m.id}`);
    } else if (r.kind === 'emoji' && r.emoji) {
      pushUnique({ kind: 'emoji', emoji: r.emoji, label: r.emoji }, `e:${r.emoji}`);
    }
  }

  for (const d of DEFAULT_QUICK_ITEMS) {
    if (resolved.length >= 16) break;
    const m = STICKER_MAP[d.stickerId];
    if (m) {
      pushUnique({ kind: 'svg', stickerId: m.id, url: m.url, label: m.label, anim: m.anim }, `s:${m.id}`);
    }
  }
  return resolved;
});

const onQuickStickerWheel = (e) => {
  const el = e.currentTarget;
  if (el && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
    e.preventDefault();
    el.scrollLeft += e.deltaY * 1.1;
  }
};

const toggleEmojiPanel = () => {
  showEmoji.value = !showEmoji.value;
  if (showEmoji.value) showToolMenu.value = false;
};

const insertTextFromEmojiPanel = (txt) => {
  inputText.value += txt;
  nextTick(() => textInputRef.value?.focus());
};

const sendStickerMessage = (payload) => {
  if (!payload) return;
  const content = serializeStickerPayload(payload);
  const msgData = {
    client_id: 'temp_stk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
    sender: currentUser.value,
    receiver: props.targetId,
    content,
    type: 'sticker',
    created_at: new Date().toISOString(),
    is_read: 0,
    sender_nickname: currentUserInfo.value.nickname || currentUser.value,
    sender_avatar: currentUserInfo.value.avatar || ''
  };
  messages.value.push(msgData);
  saveToCache(props.targetId, messages.value);
  socket.emit('send_message', msgData);
  emit('message-sent', msgData);
  userScrolledUp.value = false;
  scrollToBottom(true, true);
};

const handleQuickStickerClick = (item) => {
  if (item.kind === 'emoji') {
    recordRecentSticker({ kind: 'emoji', emoji: item.emoji, label: item.emoji });
    sendStickerMessage({ kind: 'big_emoji', emoji: item.emoji, label: item.emoji });
  } else if (item.kind === 'custom') {
    recordRecentSticker({ kind: 'custom', url: item.url, label: item.label });
    sendStickerMessage({ kind: 'custom', url: item.url, label: item.label });
  } else {
    recordRecentSticker({ kind: 'svg', stickerId: item.stickerId, label: item.label });
    sendStickerMessage({ kind: 'svg', stickerId: item.stickerId, label: item.label, anim: item.anim });
  }
};

const canCollectStickerMsg = (msg) => {
  if (!msg || msg.type !== 'sticker') return false;
  const parsed = parseStickerPayload(msg.content);
  return !!(parsed && (parsed.url || parsed.stickerId));
};

const isStickerMsgCollected = (msg) => {
  if (!msg || msg.type !== 'sticker') return false;
  const parsed = parseStickerPayload(msg.content);
  if (!parsed) return false;
  const list = loadCustomStickers();
  return list.some((x) => {
    if (parsed.stickerId && x.stickerId && x.stickerId === parsed.stickerId) return true;
    if (parsed.url && x.url && x.url === parsed.url) return true;
    return false;
  });
};

const collectStickerMessage = () => {
  const msg = contextMenu.value.msg;
  if (!msg || msg.type !== 'sticker') return;
  const parsed = parseStickerPayload(msg.content);
  if (!parsed || (!parsed.url && !parsed.stickerId)) {
    closeContextMenu();
    return;
  }
  const already = isStickerMsgCollected(msg);
  saveCustomSticker(
    {
      url: parsed.url || '',
      stickerId: parsed.stickerId || '',
      kind: parsed.kind === 'svg' ? 'svg' : 'custom',
      label: parsed.label || '收藏表情'
    },
    currentUser.value
  );
  closeContextMenu();
  showToast(already ? '已在「我的表情包」中并置顶 ⭐' : '已收藏到「我的表情包」⭐');
};

const collectImageAsSticker = () => {
  const msg = contextMenu.value.msg;
  if (!msg || !msg.content) return;
  saveCustomSticker({ url: msg.content, kind: 'custom', label: '收藏表情' }, currentUser.value);
  closeContextMenu();
  showToast('已收藏到「我的表情包」⭐');
};

// ================= 🍊 好友共同养成 3D 精灵状态 & @唤醒 =================
const pairSpriteState = ref(null);
const showSpriteCompanion = ref(false);
const showSpriteAtlas = ref(false);

const isFriendSpriteEligible = computed(() => {
  const id = String(props.targetId || '');
  if (!id || props.isGroup) return false;
  if (id.startsWith('group_') || id.startsWith('app_')) return false;
  if (['gfkf', 'openclaw', 'csdh', 'oomail', 'filehelper', 'system'].includes(id)) return false;
  return true;
});

const activeSpriteMeta = computed(() => getSpriteMeta(pairSpriteState.value?.activeSpriteId || 'citrus_babe'));

const loadPairSpriteState = async (targetId) => {
  if (!isFriendSpriteEligible.value || !currentUser.value || !targetId) {
    pairSpriteState.value = null;
    return;
  }
  try {
    const res = await fetch(`${getApiBase()}/api/v3/sprite/state?userA=${encodeURIComponent(currentUser.value)}&userB=${encodeURIComponent(targetId)}`);
    const data = await res.json();
    if (props.targetId === targetId && data && data.success) {
      pairSpriteState.value = data.state;
    }
  } catch (_) {}
};

const enablePairSprite = async () => {
  if (!isFriendSpriteEligible.value || !currentUser.value) return;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/sprite/enable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userA: currentUser.value, userB: props.targetId })
    });
    const data = await res.json();
    if (data && data.success && data.state) {
      pairSpriteState.value = data.state;
      showToast(`🎉 已共同领养 3D 精灵「${data.state.activeSpriteName}」！点击左上角即可展开互动`);
      showSpriteCompanion.value = true;
    } else {
      showToast(data?.error || '开启精灵失败');
    }
  } catch (_) {
    showToast('网络异常，请稍后重试');
  }
};

const openSpriteCompanion = () => {
  if (!pairSpriteState.value?.enabled) {
    enablePairSprite();
    return;
  }
  showSpriteCompanion.value = true;
  loadPairSpriteState(props.targetId);
};

const handlePairSpriteSocketUpdate = (payload) => {
  if (!payload || !Array.isArray(payload.pairUsers) || !payload.state) return;
  if (payload.pairUsers.includes(currentUser.value) && payload.pairUsers.includes(props.targetId)) {
    pairSpriteState.value = payload.state;
  }
};

// 输入框输入 @ 时，自动提示唤醒共同精灵
const showAtSpriteSuggestion = computed(() => {
  if (!isFriendSpriteEligible.value || !pairSpriteState.value?.enabled) return false;
  const txt = String(inputText.value || '');
  return /(?:^|\s)@[^\s@]{0,6}$/.test(txt);
});

const insertAtSpriteMention = () => {
  const spName = pairSpriteState.value?.activeSpriteName || activeSpriteMeta.value.name || '精灵';
  inputText.value = String(inputText.value || '').replace(/@[^\s@]{0,6}$/, `@${spName} `);
  nextTick(() => textInputRef.value?.focus());
};

watch(() => props.targetId, (newId) => {
  showSpriteCompanion.value = false;
  showSpriteAtlas.value = false;
  showEmoji.value = false;
  pairSpriteState.value = null;
  if (newId) loadPairSpriteState(newId);
}, { immediate: true });
</script>

<style scoped>
.chat-main-panel { display: flex; flex-direction: column; background-color: var(--app-bg, #f5f5f5); position: absolute; inset: 0; width: 100%; height: 100%; max-height: 100%; min-height: 0; overflow: hidden; border-radius: 0; isolation: isolate; contain: layout paint; }
@media (min-width: 769px) {
  .chat-main-panel { border-radius: 12px !important; }
}

/* 安全边距（透明，底部绝不垫纯色矩形） */
.chat-safe-spacer-top { flex-shrink: 0; width: 100%; height: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 64px); }
.chat-safe-spacer-bottom { flex-shrink: 0; width: 100%; height: calc(74px + var(--safe-bottom, env(safe-area-inset-bottom, 0px))); background: transparent; pointer-events: none; }

.temp-banner { display:flex; justify-content:space-between; align-items:center; padding:10px 15px; margin: 10px; border-radius: 12px; background: rgba(250,140,22,0.1); border: 1px solid rgba(250,140,22,0.3); flex-shrink: 0; }
.temp-text { font-size: 12px; color: #fa8c16; flex:1; margin-right: 10px; }
.add-friend-btn { background: #fa8c16; color: #fff; border:none; border-radius:15px; padding: 6px 12px; font-size: 12px; cursor: pointer; white-space: nowrap; }

.product-banner { display:flex; align-items:center; padding:10px; margin: 0 10px 10px; border-radius:12px; background: rgba(255,255,255,0.8); gap:10px; flex-shrink: 0; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
.p-img img { width: 50px; height: 50px; object-fit: cover; border-radius: 8px; }
.p-info { flex:1; overflow: hidden; }
.p-title { font-size: 14px; color: #333; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 4px; }
.p-price { font-size: 16px; color: #ff2442; font-weight: bold; }
.buy-btn { background: #ff2442; color: #fff; border:none; border-radius:15px; padding: 6px 16px; font-size: 14px; font-weight:bold; cursor: pointer; white-space: nowrap; }

.message-list { 
  flex: 1; 
  min-height: 0;
  overflow-y: auto; 
  display: flex; 
  flex-direction: column; 
  scroll-behavior: auto; 
  overflow-x: hidden; 
  overflow-anchor: none;
  overscroll-behavior-y: contain;
  -webkit-overflow-scrolling: touch; 
  width: 100%; 
  padding: 0 15px; 
}
.message-list-inner {
  display: flex;
  flex-direction: column;
  width: 100%;
  flex-shrink: 0;
  min-height: 100%;
}
.loading-text { text-align: center; color: #999; font-size: 12px; padding-bottom: 15px;}
.unread-float-bar { position: absolute; top: 120px; right: 20px; color: var(--theme-color, #07c160); padding: 6px 15px; border-radius: 20px; font-size: 12px; font-weight: bold; cursor: pointer; z-index: 20;}
.new-bottom-float-bar {
  position: absolute;
  bottom: 132px;
  right: 18px;
  color: var(--theme-color, #07c160);
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.08);
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.12);
  padding: 7px 14px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  z-index: 95;
}
:global([data-theme="dark"]) .new-bottom-float-bar {
  background: #24262d;
  border-color: rgba(255, 255, 255, 0.12);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42);
}

/* 全统一液态玻璃底部输入栏（完全悬浮透明，精准适配全机型安全区，既不掉出底边也不偏上） */
.floating-bottom { position: absolute; bottom: calc(12px + var(--safe-bottom, env(safe-area-inset-bottom, 0px))); left: 15px; right: 15px; z-index: 100; background: transparent !important; border: none !important; box-shadow: none !important; pointer-events: none; }
.floating-bottom > * { pointer-events: auto; }
.floating-bottom.keyboard-open { bottom: 10px !important; }
@media (min-width: 769px) {
  .floating-bottom,
  .floating-bottom.keyboard-open {
    bottom: 16px !important;
  }
}

/* 聊天内嵌网页浏览器遮罩 */
.inline-web-overlay {
  position: absolute !important;
  inset: 0 !important;
  z-index: 100050 !important;
  background: var(--app-bg, #ffffff) !important;
  display: flex;
  flex-direction: column;
}
.inline-web-topbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: calc(env(safe-area-inset-top, 10px) + 8px) 12px 8px;
  border-bottom: 1px solid rgba(128, 128, 128, 0.14);
  background: var(--sidebar-bg, rgba(255, 255, 255, 0.92));
  flex-shrink: 0;
}
.inline-web-address {
  flex: 1;
  min-width: 0;
  height: 38px;
  border-radius: 19px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary, #333);
}
.inline-web-host {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.inline-web-ext-btn {
  text-decoration: none;
}
.inline-web-frame {
  flex: 1;
  width: 100%;
  height: 100%;
  border: none;
  background: #ffffff;
}

.glass-element {
  pointer-events: auto;
}
.bounce-active { transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s; cursor: pointer; }
.bounce-active:active { transform: scale(1.15) !important; }
.bottom-input-pill.pill-pressed,
.bottom-input-pill.bounce-active:active { transform: scale(1.08) !important; }

.squeezed-left { transform: translateX(-15px) scale(0.9) !important; opacity: 0.6; }
.squeezed-right { transform: translateX(15px) scale(0.9) !important; opacity: 0.6; }

.glass-bottom-row { display: flex; align-items: center; gap: 10px; width: 100%; background: transparent !important; border: none !important; box-shadow: none !important; }
.bottom-btn { position: relative; overflow: hidden; width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.plus-icon { transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); }
.plus-icon.rotated { transform: rotate(135deg); }
.bottom-input-pill { flex: 1; height: 44px; border-radius: 22px; padding: 0 16px; display: flex; align-items: center; position: relative; overflow: hidden; }
.bottom-input-pill input { width: 100%; height: 100%; border: none; background: transparent !important; -webkit-appearance: none; appearance: none; outline: none; font-size: 15px; color: var(--text-primary); }
.audio-preview-ui-mobile { width: 100%; display: flex; justify-content: space-between; align-items: center; font-size: 14px; }
.audio-play-btn { cursor: pointer; color: var(--theme-color, #007aff); font-weight: bold; }
.cancel-audio-btn { color: #ff4d4f; font-weight: bold; font-size: 16px; cursor: pointer; }
.recording-pill-overlay { position: absolute; inset: 0; background: rgba(0,0,0,0.6); color: white; font-size: 14px; font-weight: bold; display: flex; align-items: center; justify-content: center; z-index: 10; border-radius: 22px; }

.vertical-tools { position: absolute; bottom: 54px; left: 0; display: flex; flex-direction: column-reverse; gap: 12px; pointer-events: none; }
.tool-circle { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; opacity: 0; transform: translateY(20px) scale(0.5); transition: all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); pointer-events: none; }
.tool-circle svg { width: 20px; height: 20px; } 
.vertical-tools.show .tool-circle { opacity: 1; transform: translateY(0) scale(1); pointer-events: auto; }
.vertical-tools.show .tool-circle:nth-child(1) { transition-delay: 0.00s; }
.vertical-tools.show .tool-circle:nth-child(2) { transition-delay: 0.05s; }
.vertical-tools.show .tool-circle:nth-child(3) { transition-delay: 0.10s; }
.vertical-tools.show .tool-circle:nth-child(4) { transition-delay: 0.15s; }
.vertical-tools.show .tool-circle:nth-child(5) { transition-delay: 0.20s; }
.vertical-tools.show .tool-circle:nth-child(6) { transition-delay: 0.25s; }
.vertical-tools.show .tool-circle:nth-child(7) { transition-delay: 0.30s; }
.mobile-emoji { position: absolute; bottom: 60px; left: 0; right: 0; width: 100%; padding: 10px; border-radius: 12px; font-size: 24px; display: flex; gap: 10px; flex-wrap: wrap;}

.context-menu { position: fixed; border-radius: 12px; display: flex; flex-wrap: wrap; max-width: 280px; box-shadow: 0 4px 20px rgba(0,0,0,0.15); z-index: 10000; overflow: hidden; justify-content: center;}
.menu-item { padding: 10px 14px; font-size: 13px; font-weight: 500; cursor: pointer; flex-grow: 1; text-align: center; border-bottom: 1px solid rgba(0,0,0,0.05);}
.menu-item:not(:last-child) { border-right: 1px solid rgba(0,0,0,0.05); }

.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 200000; display: flex; align-items: center; justify-content: center;}
.modal-card { width: 85%; max-width: 320px; border-radius: 16px; padding: 24px 20px 0; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.2);}
.modal-card h3 { margin: 0 0 16px; font-size: 18px; text-align: center;}
.friend-grid-select { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; max-height: 250px; overflow-y: auto; padding: 10px 5px;}
.friend-select-item { display: flex; flex-direction: column; align-items: center; cursor: pointer;}
.s-avatar { width: 44px; height: 44px; border-radius: 12px; color: white; display: flex; align-items: center; justify-content: center; font-size: 18px; margin-bottom: 6px; }
.s-name { font-size: 12px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;}
.modal-btns { display: flex; border-top: 1px solid rgba(0,0,0,0.05); margin-top: 20px; margin-left: -20px; margin-right: -20px;}
.modal-btns span { flex: 1; padding: 14px 0; text-align: center; font-size: 16px; cursor: pointer;}
.slide-up-enter-active, .slide-up-leave-active { transition: transform 0.3s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.3s; }
.slide-up-enter-from, .slide-up-leave-to { transform: translateY(100%); opacity: 0; }
.bounce-in { animation: bounceIn 0.4s cubic-bezier(0.25, 1, 0.5, 1); }
@keyframes bounceIn { 0% { transform: scale(0.9); opacity: 0;} 100% { transform: scale(1); opacity: 1;} }

:global(.slide-left-enter-active), :global(.slide-left-leave-active) { transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); }
:global(.slide-left-enter-from), :global(.slide-left-leave-to) { transform: translateX(100vw); }
:global(.slide-left-enter-to), :global(.slide-left-leave-from) { transform: translateX(0); }

.iframe-preview-overlay { position: fixed; inset: 0; z-index: 100000; display: flex; flex-direction: column; }
.iframe-preview-overlay iframe { flex: 1; width: 100%; height: 100%; border: none; }
.video-player { flex: 1; width: 100%; height: 100%; background: #000; outline: none; }
.preview-loading { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 10; font-size: 14px; gap: 15px; }
.spinner { width: 30px; height: 30px; border: 3px solid rgba(100,100,100,0.3); border-top: 3px solid var(--theme-color, #07c160); border-radius: 50%; animation: spin 1s linear infinite; }
@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }

/* 核心画廊容器 */
.image-gallery-overlay { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100dvh !important; background: #000 !important; z-index: 999999 !important; display: flex; justify-content: center; align-items: center; touch-action: none; overflow: hidden; }
.gallery-slide-wrapper { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; width: 100vw; height: 100dvh; }
.gallery-image { max-width: 100vw !important; max-height: 100dvh !important; object-fit: contain !important; position: absolute; }
.preview-top-bar { position: absolute; top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px); left: 15px; right: 15px; display: flex; gap: 10px; pointer-events: none; z-index: 10;}
.preview-top-bar .preview-glass-btn { pointer-events: auto; color: white !important; width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center;}

.gal-slide-left-enter-active, .gal-slide-left-leave-active { transition: transform 0.3s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.3s; }
.gal-slide-left-enter-from { transform: translateX(100vw); opacity: 0; }
.gal-slide-left-leave-to { transform: translateX(-100vw); opacity: 0; }
.gal-slide-right-enter-active, .gal-slide-right-leave-active { transition: transform 0.3s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.3s; }
.gal-slide-right-enter-from { transform: translateX(-100vw); opacity: 0; }
.gal-slide-right-leave-to { transform: translateX(100vw); opacity: 0; }

/* 深色模式玻璃已由全局 liquid-glass.css 统一接管 */
:global([data-theme="dark"]) .bottom-input-pill input { color: #fff !important; }
:global([data-theme="dark"]) .menu-item { border-bottom-color: rgba(255,255,255,0.05); border-right-color: rgba(255,255,255,0.05); }

/* 发送中气泡：苹果/微信风直接发出的气泡与内嵌进度条 */
.uploading-msg-row {
  display: flex;
  flex-direction: column;
  width: 100%;
  margin: 6px 0 4px;
}
.uploading-content-area {
  display: flex;
  flex-direction: row-reverse;
  align-items: flex-end;
  width: 100%;
}
.uploading-media-bubble {
  position: relative;
  padding: 0 !important;
  border-radius: 16px !important;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.06) !important;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
  max-width: 210px;
}
.uploading-media-thumb {
  display: block;
  max-width: 210px;
  max-height: 240px;
  width: auto;
  height: auto;
  object-fit: cover;
  filter: brightness(0.84);
}
.apple-ring-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}
.apple-ring-pill {
  position: relative;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgba(24, 24, 28, 0.54);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.22);
}
.apple-ring-svg {
  transform: rotate(-90deg);
}
.apple-ring-track {
  fill: none;
  stroke: rgba(255, 255, 255, 0.24);
  stroke-width: 3;
}
.apple-ring-fill {
  fill: none;
  stroke: #ffffff;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 100.53;
  transition: stroke-dashoffset 0.16s ease-out;
}
.apple-ring-pct {
  position: absolute;
  font-size: 10.5px;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: -0.02em;
}

.uploading-file-bubble {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 220px;
  max-width: 266px;
  padding: 11px 13px !important;
  border-radius: 16px 16px 4px 16px;
  background: #ffffff !important;
  color: #1d1d1f !important;
  border: 1px solid rgba(15, 23, 42, 0.07);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
}
:global([data-theme="dark"]) .uploading-file-bubble {
  background: #252529 !important;
  color: #f5f5f7 !important;
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.32);
}
.uploading-file-icon {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 11px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.uploading-file-icon svg {
  transform: translateY(-3px);
}
.uploading-file-ext {
  position: absolute;
  bottom: 3px;
  font-size: 7.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  line-height: 1;
}
.uploading-file-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.uploading-file-name {
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.apple-linear-track {
  width: 100%;
  height: 3.5px;
  border-radius: 999px;
  background: rgba(60, 60, 67, 0.12);
  overflow: hidden;
}
:global([data-theme="dark"]) .apple-linear-track {
  background: rgba(255, 255, 255, 0.14);
}
.apple-linear-fill {
  height: 100%;
  border-radius: 999px;
  background: #007aff;
  transition: width 0.16s ease-out;
}
.uploading-file-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 10.5px;
  color: #8e8e93;
  line-height: 1.1;
}
:global([data-theme="dark"]) .uploading-file-meta {
  color: rgba(235, 235, 245, 0.56);
}

.location-overlay { position: fixed; inset: 0; z-index: 100000; background: var(--app-bg, #f5f5f5); display: flex; flex-direction: column; }
.loc-header { height: calc(60px + env(safe-area-inset-top, 0px)); padding-top: env(safe-area-inset-top, 0px); background: var(--app-bg, #f5f5f5); display: flex; align-items: center; padding-left: 20px; padding-right: 20px; border-bottom: 1px solid rgba(0,0,0,0.05); }
.loc-back { width: 40px; height: 40px; display: flex; align-items: center; justify-content: flex-start; cursor: pointer; color: var(--text-primary); }
.loc-title-header { flex: 1; text-align: center; font-size: 18px; font-weight: 500; margin-right: 40px; color: var(--text-primary); }
.loc-iframe { flex: 1; width: 100%; border: none; }

.toast-message { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(0,0,0,0.8); color: white; padding: 10px 20px; border-radius: 8px; font-size: 14px; z-index: 4000; }

:global([data-theme="dark"]) .bottom-input-pill input { color: #fff !important; }
:global([data-theme="dark"]) .menu-item { border-bottom-color: rgba(255,255,255,0.05); border-right-color: rgba(255,255,255,0.05); }

.gallery-error-container {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 100;
  color: #fff;
  text-align: center;
  padding: 24px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(15px);
  -webkit-backdrop-filter: blur(15px);
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  width: 260px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
  user-select: none;
}
.g-error-icon {
  font-size: 32px;
  margin-bottom: 8px;
}
.g-error-text {
  font-size: 13px;
  margin-bottom: 16px;
  opacity: 0.8;
  line-height: 1.4;
}
.g-retry-btn {
  font-size: 12px;
  background: var(--theme-color, #07c160);
  color: #fff;
  padding: 8px 24px;
  border-radius: 20px;
  font-weight: bold;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(7, 193, 96, 0.3);
  transition: transform 0.2s, background-color 0.2s;
}
.g-retry-btn:active {
  transform: scale(0.95);
  background: #06ad56;
}
/* 上传中气泡样式已在上方统一定义 */

/* 长师导航(AI)专属迎宾卡片与猜你想问样式 */
.csdh-welcome-card {
  margin: 12px 14px 18px 14px;
  padding: 16px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.7);
  border: 1.5px solid rgba(24, 144, 255, 0.25);
  box-shadow: 0 8px 24px rgba(24, 144, 255, 0.08);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

:global([data-theme="dark"]) .csdh-welcome-card {
  background: rgba(20, 30, 45, 0.7);
  border-color: rgba(24, 144, 255, 0.35);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
}

.csdh-welcome-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}

.csdh-avatar-badge {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: linear-gradient(135deg, #1890ff, #0050b3);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  box-shadow: 0 4px 12px rgba(24, 144, 255, 0.35);
  flex-shrink: 0;
}

.csdh-welcome-title {
  font-size: 15px;
  font-weight: 700;
  color: #1890ff;
}

.csdh-welcome-sub {
  font-size: 11px;
  color: #888;
  margin-top: 2px;
}

.csdh-welcome-desc {
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-primary, #333);
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px dashed rgba(0, 0, 0, 0.08);
}

:global([data-theme="dark"]) .csdh-welcome-desc {
  border-bottom-color: rgba(255, 255, 255, 0.08);
}

.csdh-chips-title {
  font-size: 12px;
  font-weight: 600;
  color: #666;
  margin-bottom: 8px;
}

:global([data-theme="dark"]) .csdh-chips-title {
  color: #aaa;
}

.csdh-chips-container {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.csdh-chip {
  background: rgba(24, 144, 255, 0.08);
  color: #1890ff;
  border: 1px solid rgba(24, 144, 255, 0.25);
  border-radius: 16px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  text-align: left;
}

.csdh-chip:hover {
  background: rgba(24, 144, 255, 0.16);
  border-color: #1890ff;
  transform: translateY(-2px);
}

:global([data-theme="dark"]) .csdh-chip {
  background: rgba(24, 144, 255, 0.15);
  color: #40a9ff;
  border-color: rgba(24, 144, 255, 0.35);
}

.csdh-chip.kb-chip {
  background: linear-gradient(135deg, rgba(82, 196, 26, 0.12), rgba(24, 144, 255, 0.12));
  border-color: rgba(82, 196, 26, 0.4);
  color: #52c41a;
  font-weight: 600;
}

.csdh-chip.kb-chip:hover {
  background: linear-gradient(135deg, rgba(82, 196, 26, 0.2), rgba(24, 144, 255, 0.2));
  border-color: #52c41a;
}

/* 小程序专属容器与边缘手势探测条 */
.edge-swipe-detector {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 24px;
  z-index: 102;
  pointer-events: auto;
  touch-action: pan-y;
}

.mp-iframe-container {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden !important;
  border-radius: 0 !important;
  background: var(--app-bg, #ffffff);
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  z-index: 10;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  -webkit-mask-image: none !important;
  mask-image: none !important;
}

.chat-main-panel.is-miniprogram-panel {
  border-radius: 0 !important;
  -webkit-mask-image: none !important;
  mask-image: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

@media (min-width: 769px) {
  .mp-iframe-container {
    padding-top: 0;
    padding-bottom: 0;
    border-radius: 12px !important;
  }
}

:global([data-theme="dark"]) .mp-iframe-container {
  background: #111111;
}

.mp-webview-frame {
  width: 100%;
  height: 100%;
  flex: 1;
  border: none;
  display: block;
  border-radius: 0 !important;
  overflow: hidden !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  -webkit-mask-image: none !important;
  mask-image: none !important;
}

.mp-loading-placeholder {
  width: 100%;
  height: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #888;
  gap: 12px;
}

.fallback-open-btn {
  margin-top: 10px;
  padding: 8px 18px;
  background: var(--theme-color, #07c160);
  color: #fff;
  border: none;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(7, 193, 96, 0.3);
}

/* 输入框上方一键快捷发送表情包条（抖音/小红书风格，极速横滑，充足阴影留白杜绝底部裁切横线） */
.quick-sticker-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 10px 26px;
  margin: -9px -10px -18px;
  overflow-x: auto;
  overflow-y: hidden;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
}
.quick-sticker-strip::-webkit-scrollbar {
  display: none;
}
.quick-sticker-chip {
  flex-shrink: 0;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  border: 1px solid rgba(0, 0, 0, 0.06);
  background: rgba(255, 255, 255, 0.88);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.06);
  padding: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.16s;
}
.quick-sticker-chip:hover {
  transform: translateY(-3px) scale(1.08);
  background: rgba(255, 255, 255, 0.96);
}
:global([data-theme="dark"]) .quick-sticker-chip {
  background: rgba(38, 38, 44, 0.8);
  border-color: rgba(255, 255, 255, 0.14);
}
.qst-img {
  width: 38px;
  height: 38px;
  object-fit: contain;
  display: block;
  border-radius: 9px;
}
.qst-emoji {
  font-size: 26px;
  line-height: 1;
}

/* 输入框内常驻笑脸表情按钮 */
.inline-emoji-trigger {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  margin-left: 6px;
  margin-right: -6px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--text-secondary, #666);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: color 0.18s, transform 0.18s, background 0.18s;
}
.inline-emoji-trigger:hover,
.inline-emoji-trigger.active {
  color: #f97316;
  background: rgba(249, 115, 22, 0.12);
  transform: scale(1.08);
}

/* @精灵 快捷唤醒补全浮条 */
.at-sprite-suggest-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  margin-bottom: 8px;
  border-radius: 18px;
  background: rgba(255, 248, 232, 0.94) !important;
  border: 1.5px solid rgba(249, 115, 22, 0.38) !important;
  box-shadow: 0 8px 24px rgba(249, 115, 22, 0.16) !important;
}
:global([data-theme="dark"]) .at-sprite-suggest-bar {
  background: rgba(48, 34, 22, 0.94) !important;
  border-color: rgba(251, 146, 60, 0.4) !important;
}
.at-sprite-mini-img {
  width: 34px;
  height: 34px;
  object-fit: contain;
  flex-shrink: 0;
}
.at-sprite-meta {
  flex: 1;
  min-width: 0;
}
.at-sprite-name {
  font-size: 13.5px;
  font-weight: 800;
  color: #ea580c;
}
:global([data-theme="dark"]) .at-sprite-name {
  color: #fdba74;
}
.at-sprite-desc {
  font-size: 11px;
  color: var(--text-secondary, #78716c);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.at-sprite-go {
  font-size: 11.5px;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 999px;
  background: linear-gradient(135deg, #ff8c1a, #f97316);
  color: #fff;
  flex-shrink: 0;
}

/* 与小红书分享完全同款的聊天长按转发二级页面样式 */
.chat-forward-subpage {
  z-index: 9500 !important;
}
.share-subpage-container {
  max-width: 640px;
}
.forward-preview-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 13px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.045);
  border: 0.5px solid rgba(15, 23, 42, 0.08);
}
:global([data-theme="dark"]) .forward-preview-banner {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.12);
}
.forward-preview-tag {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--theme-color, #07c160);
  color: #fff;
  flex-shrink: 0;
}
.forward-preview-text {
  font-size: 12.5px;
  color: var(--text-primary, #1f2937);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.share-friends-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.share-selected-count {
  font-size: 12px;
  font-weight: 600;
  color: var(--theme-color, #07c160);
}
.share-friends-empty {
  text-align: center;
  padding: 28px 16px;
  font-size: 13px;
  color: var(--text-secondary, #8e8e93);
}
.share-friend-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.share-friend-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 13px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.62);
  border: 1px solid rgba(15, 23, 42, 0.06);
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
}
.share-friend-row:active {
  transform: scale(0.985);
}
.share-friend-row.is-selected {
  background: rgba(7, 193, 96, 0.08);
  border-color: rgba(7, 193, 96, 0.36);
}
:global([data-theme="dark"]) .share-friend-row {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.08);
}
:global([data-theme="dark"]) .share-friend-row.is-selected {
  background: rgba(7, 193, 96, 0.16);
  border-color: rgba(7, 193, 96, 0.45);
}
.share-friend-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background-size: cover;
  background-position: center;
  color: #fff;
  font-weight: 700;
  font-size: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.share-friend-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.share-friend-name {
  font-size: 14.5px;
  font-weight: 600;
  color: var(--text-primary, #111827);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.share-friend-id {
  font-size: 11.5px;
  color: var(--text-secondary, #8e8e93);
}
.share-friend-check {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1.8px solid rgba(142, 142, 147, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.share-friend-check.checked {
  background: var(--theme-color, #07c160);
  border-color: var(--theme-color, #07c160);
}

</style>
