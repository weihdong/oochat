<template>
  <div class="sliding-overlay" 
       :class="{'is-dark': isDarkMode}"
       :style="getOverlayStyle(show, transform, transition)"
       @touchstart="onSwipeStart" @touchmove="onSwipeMove" @touchend="onSwipeEnd">
       
    <div class="floating-header" style="justify-content: center;">
      <div style="pointer-events: auto;">
        <NativeGlassButton size="md" label="设置" />
      </div>
    </div>
    
    <div class="overlay-scroll-area custom-theme-bg">
      
      <div class="ios-list-group">
        <div class="ios-list-item bounce-active" @click="$emit('show-qr')">
          <span class="label" style="font-weight: bold;">我的二维码名片</span>
          <div style="display:flex; align-items:center; gap: 8px;">
             <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" style="color: #07c160;"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><rect x="7" y="7" width="3" height="3"></rect><rect x="14" y="7" width="3" height="3"></rect><rect x="7" y="14" width="3" height="3"></rect><rect x="14" y="14" width="3" height="3"></rect></svg>
             <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" class="value"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </div>
        </div>
        <div class="ios-list-item bounce-active" @click="openMyOoMail">
          <span class="label" style="font-weight: 600;">我的 oo邮箱</span>
          <div style="display:flex; align-items:center; gap: 8px;">
             <span class="value" style="font-size: 12px; color: #007aff;">{{ myOoMailAddress || '自动开通中...' }}</span>
             <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" class="value"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </div>
        </div>
      </div>

      <!-- 登录设备实时展示 -->
      <div class="ios-list-group devices-group">
        <div class="devices-header">
          <div class="devices-title-wrap">
            <span class="devices-title">登录设备</span>
            <span class="devices-online-pill" v-if="onlineDeviceCount > 0">{{ onlineDeviceCount }} 台在线</span>
          </div>
          <button type="button" class="devices-refresh-btn" :disabled="devicesLoading" @click="fetchLoginDevices">
            {{ devicesLoading ? '刷新中...' : '刷新' }}
          </button>
        </div>

        <div v-if="devicesLoading && loginDevices.length === 0" class="devices-empty">正在获取登录设备...</div>
        <div v-else-if="loginDevices.length === 0" class="devices-empty">暂无设备记录</div>
        <div v-else class="devices-list">
          <div class="device-item" v-for="dev in loginDevices" :key="dev.deviceId">
            <div class="device-icon-box" :class="{ 'is-online': dev.online }">
              <!-- 手机图标 -->
              <svg v-if="dev.deviceType === 'mobile'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round">
                <rect x="6" y="2" width="12" height="20" rx="2.5"></rect>
                <line x1="12" y1="18" x2="12.01" y2="18"></line>
              </svg>
              <!-- 平板图标 -->
              <svg v-else-if="dev.deviceType === 'tablet'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round">
                <rect x="4" y="2" width="16" height="20" rx="2"></rect>
                <line x1="12" y1="18" x2="12.01" y2="18"></line>
              </svg>
              <!-- 电脑图标 -->
              <svg v-else viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="3" width="20" height="14" rx="2"></rect>
                <line x1="8" y1="21" x2="16" y2="21"></line>
                <line x1="12" y1="17" x2="12" y2="21"></line>
              </svg>
            </div>

            <div class="device-meta">
              <div class="device-name-row">
                <span class="device-name">{{ dev.deviceName || `${dev.os || '设备'} · ${dev.browser || ''}` }}</span>
                <span v-if="dev.isCurrent" class="device-self-tag">本机</span>
              </div>
              <div class="device-sub-row">
                <span v-if="dev.online" class="device-status-online"><i class="online-dot"></i>当前在线</span>
                <span v-else class="device-status-offline">最近活跃 {{ formatDeviceTime(dev.lastActive) }}</span>
              </div>
            </div>

            <button
              v-if="!dev.isCurrent"
              type="button"
              class="device-kick-btn"
              :disabled="kickingDeviceId === dev.deviceId"
              @click="kickLoginDevice(dev)"
            >
              {{ kickingDeviceId === dev.deviceId ? '处理中' : (dev.online ? '下线' : '移除') }}
            </button>
          </div>
        </div>
      </div>

      <div class="ios-list-group">
        <div class="ios-list-item ui-mode-row">
          <div class="ui-mode-meta">
            <span class="label">界面模式</span>
            <span class="ui-mode-desc">{{ globalSettings.uiMode === 'simple' ? '简洁版：去底栏/左栏与圆角，极简全屏搭配 oo 飞船操控' : '完整版：保留经典底栏、侧边栏与卡片布局' }}</span>
          </div>
          <LiquidMorphDropdown
            v-model="globalSettings.uiMode"
            :options="uiModeOptions"
            align="end"
            over="center"
            size="sm"
          />
        </div>
        <div class="ios-list-item">
          <span class="label">主题颜色</span>
          <div class="color-picker-group" v-if="!isDarkMode">
            <div class="color-dot default" :class="{active: currentColor === 'default'}" @click="changeColor('default')"></div>
            <div class="color-dot pink" :class="{active: currentColor === 'pink'}" @click="changeColor('pink')"></div>
            <div class="color-dot yellow" :class="{active: currentColor === 'yellow'}" @click="changeColor('yellow')"></div>
            <div class="color-dot blue" :class="{active: currentColor === 'blue'}" @click="changeColor('blue')"></div>
            <div class="color-dot custom-picker" title="自定义颜色" :class="{active: currentColor.startsWith('#')}">
               <input type="color" v-model="customColor" @input="changeColor($event.target.value)" />
            </div>
          </div>
          <span v-else class="value" style="font-size: 12px;">深色模式自动适配</span>
        </div>
        <div class="ios-list-item">
          <span class="label">深色模式</span>
          <LiquidSwitch :model-value="isDarkMode" @update:model-value="toggleDarkMode" />
        </div>
      </div>

      <!-- 液态玻璃二级页面入口 -->
      <div class="ios-list-group">
        <div class="ios-list-item no-scale-press" @click="openLiquidGlassPage">
          <div class="ui-mode-meta">
            <span class="label">液态玻璃效果</span>
            <span class="ui-mode-desc">自定义实时折射、凸透镜放大、色散与预览体验</span>
          </div>
          <div style="display:flex; align-items:center; gap: 6px; flex-shrink: 0;">
            <span class="lg-entry-status" :class="{ 'is-on': globalSettings.liquidGlass.enabled }">
              {{ globalSettings.liquidGlass.enabled ? '已开启' : '已关闭' }}
            </span>
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" class="value"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </div>
        </div>
      </div>

      <div class="ios-list-group">
        <div class="ios-list-item ios-font-slider-item">
          <div class="font-slider-header">
            <span class="label">全局字号大小</span>
            <span class="font-scale-tag">{{ Math.round((globalSettings.fontSizeScale || 1.0) * 100) }}%</span>
          </div>
          <div class="ios-slider-container">
            <span class="font-icon-small">A</span>
            <LiquidRangeSlider
              v-model="globalSettings.fontSizeScale"
              :min="0.80"
              :max="1.35"
              :step="0.01"
            />
            <span class="font-icon-large">A</span>
          </div>
        </div>
        <div class="ios-list-item">
          <span class="label">方形头像风格</span>
          <LiquidSwitch
            :model-value="globalSettings.avatarShape === 'square'"
            @update:model-value="v => globalSettings.avatarShape = v ? 'square' : 'circle'"
          />
        </div>
        <div class="ios-list-item">
          <span class="label">联系人在线状态灯</span>
          <LiquidSwitch v-model="globalSettings.showOnlineStatus" />
        </div>
        <div class="ios-list-item ui-mode-row">
          <div class="ui-mode-meta">
            <span class="label">快捷表情包栏</span>
            <span class="ui-mode-desc">在聊天输入框上方显示一键快捷表情包（简洁模式下自动隐藏）</span>
          </div>
          <LiquidSwitch v-model="globalSettings.showQuickEmojiBar" />
        </div>
      </div>

      <div class="ios-list-group">
      </div>

      <div class="ios-list-group">
        <div class="ios-list-item no-scale-press chat-bg-upload-row" @click="!bgUploading && triggerUpload('chat_bg_image')">
          <div class="chat-bg-row-top">
            <span class="label">聊天背景图</span>
            <div style="display:flex; align-items:center; gap: 8px;">
              <div class="preview-box" v-if="!bgUploading">
                 <img v-if="userInfo?.chat_bg_image" :src="getFileUrl(userInfo.chat_bg_image)" class="mini-preview" />
                 <span v-else class="value" style="font-size: 14px;">未设置</span>
              </div>
              <span v-else class="chat-bg-progress-text">
                极速上传 {{ bgUploadProgress }}%<template v-if="bgUploadSpeed"> · {{ bgUploadSpeed }}</template>
              </span>
              <svg v-if="!bgUploading" viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" class="value"><polyline points="9 18 15 12 9 6"></polyline></svg>
            </div>
          </div>
          <div v-if="bgUploading" class="chat-bg-progress-track">
            <div class="chat-bg-progress-fill" :style="{ width: bgUploadProgress + '%' }"></div>
          </div>
        </div>
        <div class="ios-list-item bounce-active center-text danger-text" v-if="userInfo?.chat_bg_image && !bgUploading" @click="$emit('restore-bg')">恢复默认聊天背景</div>
        <input type="file" ref="chatBgInput" accept="image/*" style="display:none" @change="e => handleImgUpload(e, 'chat_bg_image')" />
      </div>

      <div class="ios-list-group" style="padding: 15px 0;">
         <div style="padding: 0 15px 10px; font-weight: bold; color: #07c160; font-size: 15px; display: flex; align-items: center; gap: 6px;">
            <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>免 App 推送服务
         </div>
         <div class="push-desc">1. 微信扫描二维码，关注消息推送公众号。<br>2. 公众号回复任意消息，获取您的专属 <strong>OpenID</strong> 并填入下方。<br>3. 设置成功后，离线新消息将直接推送到您的微信。</div>
         <div style="text-align: center; margin-bottom: 15px; font-size: 12px; opacity: 0.7;">请在后端 .env 配置微信公众号参数后放置专属二维码</div>
         <div class="ios-list-item" style="border-top: 0.5px solid rgba(0,0,0,0.05); border-bottom: none;">
            <span class="label">OpenID</span>
            <input type="text" v-model="settingsForm.wechat_openid" @blur="syncSettings" class="edit-input right-align" placeholder="输入微信 OpenID" />
         </div>
      </div>

      <div class="ios-list-group">
         <div class="ios-list-item bounce-active center-text clean-action-btn" @click="openAdminPanel">管理员入口 (数据看板与小程序管理)</div>
      </div>

      <div class="ios-list-group">
        <div class="ios-list-item">
          <span class="label">拍一拍文案</span>
          <input type="text" v-model="settingsForm.pat_text" @blur="syncSettings" class="edit-input right-align" placeholder="默认: 拍了拍" />
        </div>
        <div class="ios-list-item">
          <span class="label" style="font-size: 14px;">找回密码邮箱</span>
          <input type="email" v-model="settingsForm.email" @blur="syncSettings" class="edit-input right-align" style="font-size: 14px;" placeholder="忘记密码时重置" />
        </div>
        <div class="ios-list-item">
          <span class="label" style="font-size: 14px;">离线邮件提醒</span>
          <input type="email" v-model="settingsForm.bind_email_notify" @blur="syncSettings" class="edit-input right-align" style="font-size: 14px;" placeholder="接收离线消息邮件" />
        </div>
      </div>

      <div class="ios-list-group clean-actions-group">
        <div class="ios-list-item bounce-active center-text clean-action-btn" @click="openIframe('register')">注册账户</div>
        <div class="ios-list-item bounce-active center-text clean-action-btn" @click="openIframe('bug')">反馈 Bug</div>
        <div class="ios-list-item bounce-active center-text clean-action-btn" @click="openIframe('report')">举报中心</div>
        <div class="ios-list-item bounce-active center-text clean-action-btn" @click="showDonateImage = true">打赏开发团队</div>
      </div>

      <!-- 刷新率与流畅度引擎（支持 120Hz 高刷与安卓滑动防掉帧） -->
      <div class="ios-list-group net-route-group">
        <div class="net-route-header">
          <div class="net-route-title-wrap">
            <span class="net-route-dot is-direct_v6"></span>
            <span class="net-route-title">屏幕刷新率与流畅度</span>
          </div>
          <span class="net-route-badge is-direct_v6">
            实时 {{ liveFps }} FPS
          </span>
        </div>
        <div class="net-route-seg">
          <button
            type="button"
            class="net-seg-btn"
            :class="{ active: globalSettings.refreshRateMode === '120' }"
            @click="setRefreshRateMode('120')"
          >120Hz 极速</button>
          <button
            type="button"
            class="net-seg-btn"
            :class="{ active: globalSettings.refreshRateMode === '60' }"
            @click="setRefreshRateMode('60')"
          >60Hz 标准</button>
          <button
            type="button"
            class="net-seg-btn"
            :class="{ active: globalSettings.refreshRateMode === '30' }"
            @click="setRefreshRateMode('30')"
          >30Hz 省电</button>
        </div>
        <div class="net-route-foot">
          <span>滑动高刷渲染加速（安卓/高刷屏防掉帧）</span>
          <LiquidSwitch v-model="globalSettings.highFpsScrollBoost" />
        </div>
      </div>

      <!-- 网络加速线路（IPv6 极速直连优先 + 失效自动回退 Cloudflare） -->
      <div class="ios-list-group net-route-group">
        <div class="net-route-header">
          <div class="net-route-title-wrap">
            <span class="net-route-dot" :class="'is-' + activeRouteKind"></span>
            <span class="net-route-title">网络加速线路</span>
          </div>
          <span class="net-route-badge" :class="'is-' + activeRouteKind">
            {{ routeStatusLabel }}
          </span>
        </div>
        <div class="net-route-sub">
          当前节点：<code>{{ activeApiBase }}</code>
          <span v-if="activeRouteLatencyMs !== null"> · {{ activeRouteLatencyMs }}ms</span>
        </div>
        <div class="net-route-seg">
          <button
            type="button"
            class="net-seg-btn"
            :class="{ active: netModePref === 'auto' }"
            @click="switchNetMode('auto')"
          >智能双线</button>
          <button
            type="button"
            class="net-seg-btn"
            :class="{ active: netModePref === 'direct' }"
            @click="switchNetMode('direct')"
          >极速直连</button>
          <button
            type="button"
            class="net-seg-btn"
            :class="{ active: netModePref === 'cloud' }"
            @click="switchNetMode('cloud')"
          >原版云节点</button>
        </div>
        <div class="net-route-foot">
          <span>智能双线优先使用本机 IPv6 满速直连，不可用时自动无缝切回 Cloudflare。</span>
          <button type="button" class="net-reprobe-btn" :disabled="isProbingNet" @click="reprobeNow">
            {{ isProbingNet ? '测速中...' : '重新测速' }}
          </button>
        </div>
      </div>

      <div class="ios-list-group action-group client-download-group">
        <div class="download-header-label">多端客户端下载</div>
        <div class="platform-icon-grid">
          <!-- 1. Mac 纯净版 (Pake 极简版 15MB) -->
          <a class="platform-icon-card bounce-active" href="/d/open/%E8%BD%AF%E4%BB%B6%E5%AE%89%E8%A3%85%E5%8C%85/ooChat/ooChat.dmg" target="_blank" title="Mac 纯净版 (Pake 极简版 15MB)">
            <div class="platform-svg-wrap">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.63-.78 1.06-1.87.94-2.97-.91.04-2.02.61-2.67 1.38-.58.67-1.09 1.77-.95 2.83 1.02.08 2.05-.46 2.68-1.24z"/></svg>
            </div>
            <span class="platform-name">Mac纯净版</span>
          </a>

          <!-- 2. Win 纯净版 (Pake 极简版 3.8MB) -->
          <a class="platform-icon-card bounce-active" href="/d/open/%E8%BD%AF%E4%BB%B6%E5%AE%89%E8%A3%85%E5%8C%85/ooChat/oo.msi" target="_blank" title="Win 纯净版 (Pake 极简版 3.8MB)">
            <div class="platform-svg-wrap">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801"/></svg>
            </div>
            <span class="platform-name">Win纯净版</span>
          </a>

          <!-- 3. Mac 远程版 (完整操控版 148MB) -->
          <a class="platform-icon-card bounce-active" href="/d/open/%E8%BD%AF%E4%BB%B6%E5%AE%89%E8%A3%85%E5%8C%85/ooChat/ooChat-mac-%E8%BF%9C%E7%A8%8B%E6%8E%A7%E5%88%B6%E7%89%88.dmg" target="_blank" title="Mac 远程版 (完整操控版 148MB)">
            <div class="platform-svg-wrap">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line><path d="M12 7c-1.5 0-2 1-2 2 0 1.2.9 2 2 2s2-.8 2-2c0-1-.5-2-2-2z" fill="currentColor"></path></svg>
            </div>
            <span class="platform-name">Mac远程版</span>
          </a>

          <!-- 4. Win 远程版 (完整操控版 124MB) -->
          <a class="platform-icon-card bounce-active" href="/d/open/%E8%BD%AF%E4%BB%B6%E5%AE%89%E8%A3%85%E5%8C%85/ooChat/ooChat-win-%E8%BF%9C%E7%A8%8B%E6%8E%A7%E5%88%B6%E7%89%88-Setup.exe" target="_blank" title="Win 远程版 (完整操控版 124MB)">
            <div class="platform-svg-wrap">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line><path d="M7 10l3 3-3 3"></path><line x1="12" y1="16" x2="16" y2="16"></line></svg>
            </div>
            <span class="platform-name">Win远程版</span>
          </a>

          <!-- 5. Android 版 (极速直连打包版 197KB) -->
          <a class="platform-icon-card bounce-active" :href="`${getApiBase()}/api/v3/download?url=%2Fuploads%2Fapps%2FooChat.apk&name=ooChat.apk`" download="ooChat.apk" target="_blank" title="Android 极速直连版 (仅 197KB，智能 IPv6/云双线)">
            <div class="platform-svg-wrap">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.551 0 .9993.4482.9993.9993.0001.5511-.4483.9997-.9993.9997m-11.046 0c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993 0 .5511-.4482.9997-.9993.9997m11.4045-6.02l1.996-3.46a.416.416 0 0 0-.1521-.5676.416.416 0 0 0-.5676.1521l-2.0223 3.503C15.5902 8.4101 13.8533 8.0834 12 8.0834c-1.8534 0-3.5902.3267-5.1316.8654L4.846 5.4459a.4161.4161 0 0 0-.5677-.1521.4157.4157 0 0 0-.1521.5676l1.9961 3.46C2.6889 11.1867.3432 14.6589 0 18.761h24c-.3432-4.1021-2.6889-7.5743-6.1185-9.4396"/></svg>
            </div>
            <span class="platform-name">安卓版</span>
          </a>

          <!-- 6. iOS 免签版 (桌面配置 98KB) -->
          <a class="platform-icon-card bounce-active" href="/d/open/%E8%BD%AF%E4%BB%B6%E5%AE%89%E8%A3%85%E5%8C%85/ooChat/ooChat.mobileconfig" target="_blank" title="iOS 免签版 (桌面配置 98KB)">
            <div class="platform-svg-wrap">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="3" ry="3"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>
            </div>
            <span class="platform-name">iOS免签版</span>
          </a>

          <!-- 7. 鸿蒙版 (原生包 6.5MB) -->
          <a class="platform-icon-card bounce-active" href="/d/open/ooChat.hap" target="_blank" title="鸿蒙版 (原生包 6.5MB)">
            <div class="platform-svg-wrap">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"></circle><circle cx="12" cy="12" r="4.2"></circle><circle cx="12" cy="12" r="1.2" fill="currentColor"></circle></svg>
            </div>
            <span class="platform-name">鸿蒙版</span>
          </a>

          <!-- 8. Linux 版 (DEB 安装包 8.3MB) -->
          <a class="platform-icon-card bounce-active" href="/d/open/%E8%BD%AF%E4%BB%B6%E5%AE%89%E8%A3%85%E5%8C%85/ooChat/oochat.deb" target="_blank" title="Linux 版 (DEB 安装包 8.3MB)">
            <div class="platform-svg-wrap">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12.002 0c-3.13 0-5.672 2.67-5.672 5.962 0 .97.237 1.884.654 2.688C4.542 9.537 3 11.758 3 14.347c0 3.321 2.378 6.079 5.534 6.643-.284.621-.444 1.312-.444 2.039 0 .535.435.971.97.971h5.88c.535 0 .97-.436.97-.971 0-.727-.16-1.418-.444-2.039C18.622 20.426 21 17.668 21 14.347c0-2.589-1.542-4.81-3.984-5.697.417-.804.654-1.718.654-2.688C17.67 2.67 15.132 0 12.002 0zm-2.03 5.48a.97.97 0 1 1 0 1.94.97.97 0 0 1 0-1.94zm4.06 0a.97.97 0 1 1 0 1.94.97.97 0 0 1 0-1.94z"/></svg>
            </div>
            <span class="platform-name">Linux版</span>
          </a>
        </div>
        <div class="ios-list-item bounce-active center-text clean-action-btn" @click="checkUpdate">检查更新 (当前版本: 3.2)</div>
      </div>
      <div class="ios-list-group action-group" style="margin-bottom: 40px;">
        <div class="ios-list-item bounce-active center-text danger-text" @click="$emit('logout')">退出登录</div>
      </div>

    </div>

    <!-- 液态玻璃专属二级设置与实时预览页面 -->
    <div
      class="sliding-overlay lg-subpage-overlay"
      :class="{ 'is-dark': isDarkMode }"
      :style="getOverlayStyle(showLiquidGlassPage, lgPageTransform, lgPageTransition)"
      @touchstart="onLgSwipeStart"
      @touchmove="onLgSwipeMove"
      @touchend="onLgSwipeEnd"
    >
      <div class="floating-header" style="justify-content: center;">
        <div style="pointer-events: auto;">
          <NativeGlassButton size="md" label="液态玻璃" />
        </div>
      </div>

      <div class="overlay-scroll-area custom-theme-bg">
        <!-- 实时光学交互预览舞台（彩色底图 + 清晰参考字 + 可自由拖动的真 WebGL 液态玻璃） -->
        <div class="ios-list-group lg-preview-card">
          <div class="lg-preview-header">
            <span class="lg-preview-title">实时光学预览</span>
            <button type="button" class="lg-preview-switch-btn" @click="cyclePreviewBg">
              切换底图 ({{ previewBgIdx + 1 }}/{{ previewBgList.length }})
            </button>
          </div>
          <div
            ref="previewStageRef"
            class="lg-preview-stage"
            @pointermove="onPreviewDragMove"
            @pointerup="onPreviewDragEnd"
            @pointercancel="onPreviewDragEnd"
          >
            <img :src="previewBgList[previewBgIdx]" alt="预览底图" class="lg-preview-bg-img" draggable="false" />
            <div class="lg-preview-scrim"></div>
            <div class="lg-preview-copy">
              <div class="lg-preview-copy-kicker">OPTICAL CRYSTAL ENGINE</div>
              <div class="lg-preview-copy-title">ooChat 3.0 液态玻璃</div>
              <div class="lg-preview-copy-sub">拖动下方水晶球或胶囊 · 实时感受凸透镜放大、折射与棱镜色散</div>
            </div>

            <!-- 可自由拖动的水晶球样本 -->
            <div
              class="lg-glass lg-preview-orb"
              :style="{ left: previewOrbPos.x + '%', top: previewOrbPos.y + '%' }"
              @pointerdown.stop="startPreviewDrag('orb', $event)"
              title="按住拖动观察折射"
            >
              <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"></path></svg>
            </div>

            <!-- 可自由拖动的液态玻璃胶囊样本 -->
            <div
              class="lg-glass lg-preview-pill"
              :style="{ left: previewPillPos.x + '%', top: previewPillPos.y + '%' }"
              @pointerdown.stop="startPreviewDrag('pill', $event)"
              title="按住拖动观察融合与色散"
            >
              <span>液态玻璃</span>
            </div>
          </div>
          <div class="lg-preview-tip">提示：按住上方玻璃球或胶囊在文字与图片上拖动，拉动下方滑块 0ms 实时生效</div>
        </div>

        <!-- 开关与光学参数 -->
        <div class="ios-list-group lg-settings-group">
          <div class="ios-list-item">
            <div class="ui-mode-meta">
              <span class="label">开启液态玻璃</span>
              <span class="ui-mode-desc">全局启用 WebGL 物理曲面折射（关闭可切回轻量样式以降低耗电）</span>
            </div>
            <LiquidSwitch v-model="globalSettings.liquidGlass.enabled" />
          </div>

          <div class="lg-param-list" :class="{ 'is-disabled': !globalSettings.liquidGlass.enabled }">
            <div class="lg-param-row">
              <div class="lg-param-head">
                <span>中央凸透镜放大</span>
                <b>{{ Number(globalSettings.liquidGlass.zoom).toFixed(2) }}x</b>
              </div>
              <LiquidRangeSlider v-model="globalSettings.liquidGlass.zoom" :min="1.00" :max="1.40" :step="0.01" :disabled="!globalSettings.liquidGlass.enabled" @input="notifyGlassLive" />
            </div>

            <div class="lg-param-row">
              <div class="lg-param-head">
                <span>边框曲面弧度宽度</span>
                <b>{{ Math.round(Number(globalSettings.liquidGlass.bevelRatio) * 100) }}%</b>
              </div>
              <LiquidRangeSlider v-model="globalSettings.liquidGlass.bevelRatio" :min="0.08" :max="0.40" :step="0.01" :disabled="!globalSettings.liquidGlass.enabled" @input="notifyGlassLive" />
            </div>

            <div class="lg-param-row">
              <div class="lg-param-head">
                <span>边缘透镜折射强度</span>
                <b>{{ Number(globalSettings.liquidGlass.refract).toFixed(3) }}</b>
              </div>
              <LiquidRangeSlider v-model="globalSettings.liquidGlass.refract" :min="0" :max="0.18" :step="0.005" :disabled="!globalSettings.liquidGlass.enabled" @input="notifyGlassLive" />
            </div>

            <div class="lg-param-row">
              <div class="lg-param-head">
                <span>边框环境全反射 + 焦散</span>
                <b>{{ Number(globalSettings.liquidGlass.reflect).toFixed(2) }}</b>
              </div>
              <LiquidRangeSlider v-model="globalSettings.liquidGlass.reflect" :min="0" :max="1.30" :step="0.02" :disabled="!globalSettings.liquidGlass.enabled" @input="notifyGlassLive" />
            </div>

            <div class="lg-param-row">
              <div class="lg-param-head">
                <span>棱镜 RGB 色散</span>
                <b>{{ Number(globalSettings.liquidGlass.disp).toFixed(2) }}</b>
              </div>
              <LiquidRangeSlider v-model="globalSettings.liquidGlass.disp" :min="0" :max="1.20" :step="0.02" :disabled="!globalSettings.liquidGlass.enabled" @input="notifyGlassLive" />
            </div>

            <div class="lg-param-row">
              <div class="lg-param-head">
                <span>毛玻璃雾化度（默认 0）</span>
                <b>{{ Number(globalSettings.liquidGlass.blur).toFixed(1) }}</b>
              </div>
              <LiquidRangeSlider v-model="globalSettings.liquidGlass.blur" :min="0" :max="4.0" :step="0.1" :disabled="!globalSettings.liquidGlass.enabled" @input="notifyGlassLive" />
            </div>

            <div class="lg-param-row">
              <div class="lg-param-head">
                <span>液态融合粘滞度</span>
                <b>{{ Math.round(Number(globalSettings.liquidGlass.smooth)) }}</b>
              </div>
              <LiquidRangeSlider v-model="globalSettings.liquidGlass.smooth" :min="4" :max="72" :step="2" :disabled="!globalSettings.liquidGlass.enabled" @input="notifyGlassLive" />
            </div>

            <button type="button" class="lg-reset-btn" @click="handleResetLiquidGlass">
              ↺ 恢复默认推荐参数
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="sliding-overlay" :style="getOverlayStyle(showWebviewModal, webviewTransform, webviewTransition)">
      <div class="floating-header" style="justify-content: center;">
        <div style="pointer-events: auto;">
          <NativeGlassButton size="md" :label="webviewTitle || '详情'" />
        </div>
      </div>
      <div class="webview-scroll-area custom-theme-bg"><div class="iframe-container"><iframe :src="webviewUrl" class="native-iframe"></iframe></div></div>
    </div>
    <div class="image-preview-overlay" v-if="showDonateImage" @click="showDonateImage = false"><div style="background:#fff; color:#111; padding:24px 28px; border-radius:16px; text-align:center;" @click.stop>感谢支持 ooChat 开源项目！</div></div>

  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { socket } from '../utils/socket';
import { globalSettings, resetLiquidGlassSettings } from '../utils/settingsStore';
import { registerBackHandler, unregisterBackHandler } from '../utils/screenContext';
import {
  getApiBase,
  activeApiBase,
  activeRouteKind,
  activeRouteLatencyMs,
  netModePref,
  setNetModePreference,
  probeFastestEndpoint
} from '../utils/endpoint';
import { getOrCreateDeviceId } from '../utils/deviceInfo';
import LiquidSwitch from './LiquidSwitch.vue';
import LiquidRangeSlider from './LiquidRangeSlider.vue';
import LiquidMorphDropdown from './LiquidMorphDropdown.vue';
import NativeGlassButton from './NativeGlassButton.vue';

const uiModeOptions = [
  { value: 'full', label: '完整版', desc: '保留底栏、侧边栏与卡片布局' },
  { value: 'simple', label: '简洁版', desc: '极简全屏搭配 oo 飞船操控' }
];

const props = defineProps({
  show: Boolean,
  userInfo: Object,
  bgUploading: { type: Boolean, default: false },
  bgUploadProgress: { type: Number, default: 0 },
  bgUploadSpeed: { type: String, default: '' }
});
const emit = defineEmits(['close', 'update-settings', 'logout', 'upload-bg', 'show-qr', 'restore-bg']);

// ---- 网络加速线路实时状态与切换 ----
const isProbingNet = ref(false);
const routeStatusLabel = computed(() => {
  if (activeRouteKind.value === 'local') return '⚡ 本机回环';
  if (activeRouteKind.value === 'direct_v6') return '⚡ IPv6 极速直连';
  return '☁️ Cloudflare 备用';
});

const switchNetMode = async (mode) => {
  if (isProbingNet.value) return;
  isProbingNet.value = true;
  try {
    await setNetModePreference(mode);
  } finally {
    isProbingNet.value = false;
  }
};

const reprobeNow = async () => {
  if (isProbingNet.value) return;
  isProbingNet.value = true;
  try {
    await probeFastestEndpoint(true);
  } finally {
    isProbingNet.value = false;
  }
};

// ---- 实时 FPS 监测与刷新率档位切换（仅在设置页打开时采样，零后台耗电） ----
const liveFps = ref(120);
let fpsRafId = 0;
let fpsFrameCount = 0;
let fpsLastTs = 0;

const stopFpsMonitor = () => {
  if (fpsRafId) {
    cancelAnimationFrame(fpsRafId);
    fpsRafId = 0;
  }
};

const startFpsMonitor = () => {
  stopFpsMonitor();
  fpsFrameCount = 0;
  fpsLastTs = performance.now();
  const loop = (now) => {
    fpsFrameCount += 1;
    const elapsed = now - fpsLastTs;
    if (elapsed >= 500) {
      liveFps.value = Math.min(240, Math.max(1, Math.round((fpsFrameCount * 1000) / elapsed)));
      fpsFrameCount = 0;
      fpsLastTs = now;
    }
    fpsRafId = requestAnimationFrame(loop);
  };
  fpsRafId = requestAnimationFrame(loop);
};

const setRefreshRateMode = (mode) => {
  globalSettings.refreshRateMode = mode;
};

watch(() => props.show, (visible) => {
  if (visible) startFpsMonitor();
  else stopFpsMonitor();
}, { immediate: true });

onUnmounted(() => {
  stopFpsMonitor();
});

// ---- iOS 27 同款无极字号滑块逻辑 ----
const sliderTrackRef = ref(null);
const minScale = 0.80;
const maxScale = 1.35;

const fontSliderPercent = computed(() => {
  const current = Number(globalSettings.fontSizeScale) || 1.0;
  const pct = ((current - minScale) / (maxScale - minScale)) * 100;
  return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
});

const setScaleFromPercent = (percent) => {
  const clamped = Math.min(100, Math.max(0, percent));
  const newScale = minScale + (clamped / 100) * (maxScale - minScale);
  const rounded = Math.round(newScale * 100) / 100;
  globalSettings.fontSizeScale = rounded;
};

const updateScaleFromClientX = (clientX) => {
  if (!sliderTrackRef.value) return;
  const rect = sliderTrackRef.value.getBoundingClientRect();
  if (rect.width <= 0) return;
  const offsetX = clientX - rect.left;
  const percent = (offsetX / rect.width) * 100;
  setScaleFromPercent(percent);
};

const handleTrackClick = (e) => {
  updateScaleFromClientX(e.clientX);
};

let isDraggingThumb = false;

const onSliderMouseMove = (e) => {
  if (!isDraggingThumb) return;
  e.preventDefault();
  updateScaleFromClientX(e.clientX);
};

const onSliderMouseUp = () => {
  if (!isDraggingThumb) return;
  isDraggingThumb = false;
  window.removeEventListener('mousemove', onSliderMouseMove);
  window.removeEventListener('mouseup', onSliderMouseUp);
};

const onSliderThumbDown = (e) => {
  isDraggingThumb = true;
  e.preventDefault();
  window.addEventListener('mousemove', onSliderMouseMove);
  window.addEventListener('mouseup', onSliderMouseUp);
};

const onSliderTouchMove = (e) => {
  if (!isDraggingThumb || !e.touches[0]) return;
  updateScaleFromClientX(e.touches[0].clientX);
};

const onSliderTouchEnd = () => {
  if (!isDraggingThumb) return;
  isDraggingThumb = false;
  window.removeEventListener('touchmove', onSliderTouchMove);
  window.removeEventListener('touchend', onSliderTouchEnd);
};

const onSliderThumbTouch = (e) => {
  isDraggingThumb = true;
  if (e.touches[0]) {
    updateScaleFromClientX(e.touches[0].clientX);
  }
  window.addEventListener('touchmove', onSliderTouchMove, { passive: false });
  window.addEventListener('touchend', onSliderTouchEnd);
};

const settingsBackHandlerId = `settings_panel_${Math.random().toString(36).slice(2, 8)}`;

onUnmounted(() => {
  unregisterBackHandler(settingsBackHandlerId);
  window.removeEventListener('mousemove', onSliderMouseMove);
  window.removeEventListener('mouseup', onSliderMouseUp);
  window.removeEventListener('touchmove', onSliderTouchMove);
  window.removeEventListener('touchend', onSliderTouchEnd);
});

const transform = ref('translateX(100vw)');
const transition = ref('transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)');

const isDarkMode = ref(document.documentElement.getAttribute('data-theme') === 'dark');
const currentColor = ref(localStorage.getItem('wechat_color_theme') || 'default');
const customColor = ref(currentColor.value.startsWith('#') ? currentColor.value : '#1890ff');

const chatSettingsForm = ref({
    msg_gap: parseInt(localStorage.getItem('setting_msg_gap') || '12'),
    font_size: parseInt(localStorage.getItem('setting_font_size') || '14'),
    show_read: localStorage.getItem('setting_show_read') !== 'false'
});

const settingsForm = ref({ pat_text: '', email: '', bind_email_notify: '', wechat_openid: '', bind_qq: '' });
const myOoMailAddress = ref('');
const loginDevices = ref([]);
const onlineDeviceCount = ref(0);
const devicesLoading = ref(false);
const kickingDeviceId = ref('');

const formatDeviceTime = (ts) => {
  if (!ts) return '刚刚';
  const diffSec = Math.max(0, Math.floor((Date.now() - Number(ts)) / 1000));
  if (diffSec < 60) return '刚刚';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}分钟前`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}小时前`;
  const d = new Date(Number(ts));
  if (isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const fetchLoginDevices = async () => {
  const uname = props.userInfo?.username || localStorage.getItem('wechat_username') || '';
  if (!uname) return;
  devicesLoading.value = true;
  try {
    const devId = getOrCreateDeviceId();
    const res = await fetch(`${getApiBase()}/api/v3/devices?username=${encodeURIComponent(uname)}&deviceId=${encodeURIComponent(devId)}`);
    const data = await res.json();
    if (data && data.success && Array.isArray(data.devices)) {
      loginDevices.value = data.devices;
      onlineDeviceCount.value = Number(data.onlineCount || data.devices.filter((d) => d.online).length);
    }
  } catch (_) {
  } finally {
    devicesLoading.value = false;
  }
};

const kickLoginDevice = async (dev) => {
  const uname = props.userInfo?.username || localStorage.getItem('wechat_username') || '';
  if (!uname || !dev?.deviceId || kickingDeviceId.value) return;
  const label = dev.deviceName || dev.os || '该设备';
  if (!confirm(`确定要将「${label}」${dev.online ? '强制下线' : '从记录中移除'}吗？`)) return;
  kickingDeviceId.value = dev.deviceId;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/devices/kick`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: uname, deviceId: dev.deviceId })
    });
    const data = await res.json();
    if (data && data.success) {
      await fetchLoginDevices();
    }
  } catch (_) {
  } finally {
    kickingDeviceId.value = '';
  }
};
const fetchMyOoMail = async () => {
  const uname = props.userInfo?.username || localStorage.getItem('wechat_username') || '';
  if (!uname) return;
  try {
    const r = await fetch(`${getApiBase()}/api/v3/mail/info?username=${encodeURIComponent(uname)}`);
    const d = await r.json();
    if (d && d.success && d.email) myOoMailAddress.value = d.email;
  } catch (_) {}
};
const openMyOoMail = async () => {
  const uname = props.userInfo?.username || localStorage.getItem('wechat_username') || '';
  if (!uname) return;
  webviewTitle.value = myOoMailAddress.value ? `ooMail · ${myOoMailAddress.value}` : 'ooMail 邮箱';
  try {
    const r = await fetch(`${getApiBase()}/api/v3/mail/sso-url?username=${encodeURIComponent(uname)}`);
    const d = await r.json();
    webviewUrl.value = (d && d.success && d.ssoUrl) ? d.ssoUrl : '';
  } catch (_) {
    webviewUrl.value = '';
  }
  showWebviewModal.value = true;
};
const showDonateImage = ref(false);
const showDownloadList = ref(false);

// ---- 液态玻璃二级设置页面与交互式预览舞台状态 ----
const showLiquidGlassPage = ref(false);
const lgPageTransform = ref('');
const lgPageTransition = ref('');
const previewStageRef = ref(null);
const previewBgList = ['/开屏图片/1.webp', '/开屏图片/2.webp', '/开屏图片/3.webp'];
const previewBgIdx = ref(0);
const previewOrbPos = ref({ x: 26, y: 62 });
const previewPillPos = ref({ x: 66, y: 62 });
let activePreviewDrag = null;

const notifyGlassLive = () => {
  try {
    if (window.__ooLiquidGlass && typeof window.__ooLiquidGlass.markRealtimeBg === 'function') {
      window.__ooLiquidGlass.markRealtimeBg(900, false);
    }
  } catch (_) {}
};

const openLiquidGlassPage = () => {
  lgPageTransition.value = 'transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)';
  lgPageTransform.value = 'translateX(0)';
  showLiquidGlassPage.value = true;
  setTimeout(() => {
    try {
      window.__ooLiquidGlass?.markRealtimeBg(1200, true);
    } catch (_) {}
  }, 60);
};

const closeLiquidGlassPage = () => {
  lgPageTransition.value = 'transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)';
  lgPageTransform.value = 'translateX(100vw)';
  setTimeout(() => {
    showLiquidGlassPage.value = false;
    lgPageTransform.value = '';
    try {
      window.__ooLiquidGlass?.markRealtimeBg(800, true);
    } catch (_) {}
  }, 300);
};

const cyclePreviewBg = () => {
  previewBgIdx.value = (previewBgIdx.value + 1) % previewBgList.length;
  setTimeout(() => {
    try { window.__ooLiquidGlass?.markRealtimeBg(1000, true); } catch (_) {}
  }, 40);
};

const startPreviewDrag = (which, e) => {
  activePreviewDrag = which;
  try { e.currentTarget?.setPointerCapture?.(e.pointerId); } catch (_) {}
  onPreviewDragMove(e);
};

const onPreviewDragMove = (e) => {
  if (!activePreviewDrag || !previewStageRef.value) return;
  const rect = previewStageRef.value.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const px = Math.max(12, Math.min(88, ((e.clientX - rect.left) / rect.width) * 100));
  const py = Math.max(18, Math.min(82, ((e.clientY - rect.top) / rect.height) * 100));
  if (activePreviewDrag === 'orb') {
    previewOrbPos.value = { x: px, y: py };
  } else {
    previewPillPos.value = { x: px, y: py };
  }
  notifyGlassLive();
};

const onPreviewDragEnd = () => {
  activePreviewDrag = null;
};

const handleResetLiquidGlass = () => {
  resetLiquidGlassSettings();
  notifyGlassLive();
};

let lgSwipeStartX = 0;
let lgSwipeStartY = 0;
let isLgSwiping = false;
const onLgSwipeStart = (e) => {
  if (window.innerWidth > 768 || activePreviewDrag) return;
  const target = e.target;
  if (target && target.closest && (target.closest('.lg-preview-stage') || target.closest('input[type="range"]') || target.closest('.lq-slider-wrap') || target.closest('.lq-switch'))) return;
  lgSwipeStartX = e.touches[0].clientX;
  lgSwipeStartY = e.touches[0].clientY;
  isLgSwiping = true;
  lgPageTransition.value = 'none';
};
const onLgSwipeMove = (e) => {
  if (!isLgSwiping) return;
  const dx = e.touches[0].clientX - lgSwipeStartX;
  const dy = e.touches[0].clientY - lgSwipeStartY;
  if (Math.abs(dy) > Math.abs(dx) * 0.8 && dx < 30) {
    isLgSwiping = false;
    lgPageTransition.value = 'transform 0.2s';
    lgPageTransform.value = 'translateX(0)';
    return;
  }
  if (dx > 0) {
    if (e.cancelable) e.preventDefault();
    lgPageTransform.value = `translateX(${dx}px)`;
  }
};
const onLgSwipeEnd = (e) => {
  if (!isLgSwiping) return;
  isLgSwiping = false;
  const dx = e.changedTouches[0].clientX - lgSwipeStartX;
  if (dx > window.innerWidth * 0.15) {
    closeLiquidGlassPage();
  } else {
    lgPageTransition.value = 'transform 0.2s';
    lgPageTransform.value = 'translateX(0)';
  }
};

const showWebviewModal = ref(false);
const webviewUrl = ref('');
const webviewTitle = ref('');
const webviewTransform = ref('');
const webviewTransition = ref('');
const chatBgInput = ref(null);

const closePanel = () => { emit('close'); };

watch(() => props.show, (newVal) => {
  if (newVal) {
    if(props.userInfo) {
      settingsForm.value = { pat_text: props.userInfo.pat_text || '', email: props.userInfo.email || '', bind_email_notify: props.userInfo.bind_email_notify || '', wechat_openid: props.userInfo.wechat_openid || '' };
    }
    fetchMyOoMail();
    fetchLoginDevices();
    transform.value = 'translateX(0)';
    registerBackHandler(settingsBackHandlerId, () => {
      if (!props.show) return false;
      if (showDonateImage.value) { showDonateImage.value = false; return true; }
      if (showWebviewModal.value) { closeIframe(); return true; }
      if (showLiquidGlassPage.value) { closeLiquidGlassPage(); return true; }
      closePanel();
      return true;
    });
  } else {
    unregisterBackHandler(settingsBackHandlerId);
    transform.value = 'translateX(100vw)';
  }
}, { immediate: true });

const getFileUrl = (url) => { return (url && url.startsWith('/uploads/')) ? `${getApiBase()}${url}` : url; };

const saveChatSetting = (key, value) => {
    chatSettingsForm.value[key] = value; localStorage.setItem(`setting_${key}`, value);
    window.dispatchEvent(new CustomEvent('setting-changed', { detail: { key, value } }));
};

const changeColor = (color) => {
  currentColor.value = color; localStorage.setItem('wechat_color_theme', color);
  window.dispatchEvent(new CustomEvent('color-changed', { detail: color }));
};

const toggleDarkMode = () => {
  isDarkMode.value = !isDarkMode.value; const theme = isDarkMode.value ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', theme); localStorage.setItem('wechat_theme', theme);
  window.dispatchEvent(new CustomEvent('theme-changed', { detail: theme }));
};

const syncSettings = () => { emit('update-settings', settingsForm.value); };

const getOverlayStyle = (isOpen, transStr, trStr) => {
    if (!isOpen) return { transform: 'translateX(100vw)', transition: trStr || 'transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)' };
    return { transform: transStr || 'translateX(0)', transition: trStr || 'none' };
};

// 独立设置页右滑返回
let swipeStartX = 0; let swipeStartY = 0; let isSwiping = false;
const onSwipeStart = (e) => { 
  if (window.innerWidth > 768 || showWebviewModal.value || showDonateImage.value || showLiquidGlassPage.value) return; 
  const target = e.target;
  if (target && target.closest && (target.closest('.lq-slider-wrap') || target.closest('.lq-switch') || target.closest('.lq-morph-dd-host'))) return;
  swipeStartX = e.touches[0].clientX; swipeStartY = e.touches[0].clientY; 
  isSwiping = true; transition.value = 'none'; 
};
const onSwipeMove = (e) => { 
  if (!isSwiping) return; const dx = e.touches[0].clientX - swipeStartX; const dy = e.touches[0].clientY - swipeStartY; 
  if (Math.abs(dy) > Math.abs(dx) * 0.8 && dx < 30) { isSwiping = false; transition.value = 'transform 0.2s'; transform.value = 'translateX(0)'; return; }
  if (dx > 0) { if(e.cancelable) e.preventDefault(); transform.value = `translateX(${dx}px)`; }
};
const onSwipeEnd = (e) => { 
  if (!isSwiping) return; isSwiping = false; const dx = e.changedTouches[0].clientX - swipeStartX; 
  if (dx > window.innerWidth * 0.15) { transition.value = 'transform 0.3s'; transform.value = 'translateX(100vw)'; setTimeout(closePanel, 300); } 
  else { transition.value = 'transform 0.2s'; transform.value = 'translateX(0)'; } 
};

const openIframe = (type) => {
    if (type === 'bug') { webviewTitle.value = '反馈 Bug'; webviewUrl.value = 'https://wj.qq.com/s2/25978696/0e34/'; } 
    else if (type === 'report') { webviewTitle.value = '举报中心'; webviewUrl.value = 'https://wj.qq.com/s2/25978735/47e2/'; } 
    else if (type === 'register') { webviewTitle.value = '注册账户'; webviewUrl.value = 'https://wj.qq.com/s2/25801086/c350/'; }
    showWebviewModal.value = true;
};
const closeIframe = () => { webviewTransition.value = 'transform 0.3s'; webviewTransform.value = 'translateX(100vw)'; setTimeout(() => { showWebviewModal.value = false; webviewTransform.value = ''; webviewUrl.value = ''; }, 300); };
const openAdminPanel = () => {
    webviewTitle.value = 'ooChat 运维数据看板';
    webviewUrl.value = `${getApiBase()}/admin`;
    showWebviewModal.value = true;
};
const checkUpdate = () => { alert("当前已是最新版本 (v3.0)"); };
const triggerUpload = (field) => { if(field === 'chat_bg_image') chatBgInput.value.click(); };
const handleImgUpload = (e, field) => { emit('upload-bg', { file: e.target.files[0], field }); e.target.value = ''; };
</script>

<style scoped>
/* 界面模式：完整版 / 简洁版 iOS 分段滑块 */
.ui-mode-row {
  gap: 12px;
  align-items: center !important;
}
.ui-mode-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}
.ui-mode-desc {
  font-size: 11px;
  color: var(--text-secondary, #888);
  line-height: 1.35;
}
.ui-mode-segment {
  position: relative;
  display: flex;
  align-items: center;
  width: 132px;
  height: 32px;
  padding: 2px;
  border-radius: 16px;
  background: rgba(120, 120, 128, 0.16);
  flex-shrink: 0;
}
.ui-mode-slider {
  position: absolute;
  top: 2px;
  left: 2px;
  width: calc(50% - 2px);
  height: calc(100% - 4px);
  border-radius: 14px;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
  transition: transform 0.28s cubic-bezier(0.34, 1.45, 0.64, 1);
  pointer-events: none;
}
.ui-mode-slider.is-simple {
  transform: translateX(100%);
}
.ui-mode-btn {
  position: relative;
  z-index: 1;
  flex: 1;
  height: 100%;
  border: none;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary, #666);
  cursor: pointer;
  transition: color 0.2s ease;
  padding: 0;
}
.ui-mode-btn.active {
  color: #111827;
}
:global([data-theme="dark"]) .ui-mode-segment {
  background: rgba(255, 255, 255, 0.12);
}
:global([data-theme="dark"]) .ui-mode-slider {
  background: rgba(255, 255, 255, 0.22);
}
:global([data-theme="dark"]) .ui-mode-btn.active {
  color: #ffffff;
}

.sliding-overlay { 
  position: fixed; 
  inset: 0; 
  background: var(--app-bg, #f5f5f5); 
  z-index: 1000; 
  display: flex; 
  flex-direction: column; 
  will-change: transform; 
}

@media (min-width: 769px) {
  .sliding-overlay {
    position: absolute !important;
    inset: 0 !important;
    top: 0 !important;
    left: 0 !important;
    right: 0 !important;
    bottom: 0 !important;
    width: 100% !important;
    height: 100% !important;
    border-radius: 0 !important; /* 移除内层重复圆角，由外层第三栏卡片统一控制12px裁切 */
    border: none !important;
    box-shadow: none !important;
    overflow: hidden !important;
    background: #f2f3f6 !important;
    z-index: 1000 !important;
  }
  :global([data-theme="dark"]) .sliding-overlay {
    background: #18181a !important;
  }
}

.floating-header { position: absolute; top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px); left: 15px; right: 15px; display: flex; gap: 10px; z-index: 1000; pointer-events: none; }
.glass-element { pointer-events: auto; }
.header-left-btn { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; -webkit-app-region: no-drag !important; pointer-events: auto !important; cursor: pointer !important; }
.header-center-info { padding: 0 20px; border-radius: 22px; display: flex; align-items: center; justify-content: center; height: 44px; font-weight: bold; font-size: 16px;}

.bounce-active { transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s; cursor: pointer; }
.bounce-active:active { transform: scale(1.15) !important; opacity: 0.6 !important; }
.no-scale-press { cursor: pointer; transition: opacity 0.16s ease, background-color 0.16s ease; }
.no-scale-press:active { opacity: 0.72; }

.overlay-scroll-area { flex: 1; overflow-y: auto; padding-top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 64px); padding-bottom: calc(96px + var(--safe-bottom, env(safe-area-inset-bottom, 0px))); -webkit-overflow-scrolling: touch; }
.ios-list-group { background: #fff; border-radius: 12px; margin: 16px 24px; box-shadow: 0 1px 5px rgba(0,0,0,0.02); overflow: visible; }
.ios-list-item { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; border-bottom: 0.5px solid rgba(0,0,0,0.05); }
.ios-list-item:last-child { border-bottom: none; }
.ios-list-item .label { font-size: 15px; font-weight: 500; color: #333; }
.ios-list-item .value { font-size: 15px; color: #888; }
.edit-input { flex: 1; border: none; font-size: 15px; color: #007aff; background: transparent; outline: none; text-align: right; }

.center-text { justify-content: center; font-size: 16px; font-weight: bold; }
.normal-text { color: #333; }
.blue-text { color: #007aff; }
.red-text { color: #ff3b30; }
.orange-text { color: #ff9800; }
.push-desc { padding: 0 15px 15px; font-size: 13px; color: #666; line-height: 1.5; }

.color-picker-group { display: flex; gap: 12px; align-items: center; }
.color-dot { width: 24px; height: 24px; border-radius: 50%; cursor: pointer; border: 2px solid transparent; box-shadow: 0 1px 3px rgba(0,0,0,0.1);}
.color-dot.active { transform: scale(1.15); border-color: #07c160; }
.color-dot.default { background: #f5f5f5; } .color-dot.pink { background: #ffcce0; } .color-dot.yellow { background: #ffea8a; } .color-dot.blue { background: #bfe6ff; }
.custom-picker { padding: 0; overflow: hidden; border: none; display: flex; align-items: center; justify-content: center;}
.custom-picker input { width: 30px; height: 30px; border: none; padding: 0; cursor: pointer; background: transparent;}

.toggle-switch { width: 50px; height: 30px; background: #e5e5ea; border-radius: 15px; position: relative; cursor: pointer; transition: background 0.3s; }
.toggle-switch.active { background: #34c759; }
.toggle-knob { width: 26px; height: 26px; background: white; border-radius: 50%; position: absolute; top: 2px; left: 2px; transition: transform 0.3s; box-shadow: 0 2px 4px rgba(0,0,0,0.2); }
.toggle-switch.active .toggle-knob { transform: translateX(20px); }
.slider-input { -webkit-appearance: none; width: 100%; height: 6px; border-radius: 3px; background: #e5e5ea; outline: none; }
.slider-input::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; border-radius: 50%; background: #07c160; cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.2); }

/* iOS 27 同款无极字号滑块与极简按钮 */
.ios-font-slider-item {
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
  padding: 16px 18px;
}
.font-slider-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.font-scale-tag {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary, #8e8e93);
  background: rgba(0, 0, 0, 0.04);
  padding: 2px 8px;
  border-radius: 12px;
}
:global([data-theme="dark"]) .font-scale-tag {
  background: rgba(255, 255, 255, 0.08);
  color: #aeaeb2;
}
.ios-slider-container {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  user-select: none;
  touch-action: none;
}
.font-icon-small {
  font-size: 13px;
  font-weight: 600;
  color: #8e8e93;
}
.font-icon-large {
  font-size: 20px;
  font-weight: 600;
  color: #8e8e93;
}
.slider-track-wrap {
  flex: 1;
  position: relative;
  height: 36px;
  display: flex;
  align-items: center;
  cursor: pointer;
}
.slider-track-bar {
  position: relative;
  width: 100%;
  height: 8px;
  background: rgba(0, 0, 0, 0.08);
  border-radius: 4px;
  overflow: hidden;
}
:global([data-theme="dark"]) .slider-track-bar {
  background: rgba(255, 255, 255, 0.15);
}
.slider-fill-bar {
  height: 100%;
  background: #34c759;
  border-radius: 4px;
  transition: width 0.04s linear;
}
.slider-thumb-ios {
  position: absolute;
  top: 50%;
  width: 28px;
  height: 28px;
  margin-left: -14px;
  transform: translateY(-50%);
  background: #ffffff;
  border-radius: 50%;
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.18), 0 1px 2px rgba(0, 0, 0, 0.12);
  cursor: grab;
  transition: transform 0.15s cubic-bezier(0.2, 0.8, 0.2, 1);
  touch-action: none;
}
.slider-thumb-ios:active {
  cursor: grabbing;
  transform: translateY(-50%) scale(1.15);
}
:global([data-theme="dark"]) .slider-thumb-ios {
  background: #f2f2f7;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.45);
}

/* 简约中性按钮风格（替代原本刺眼的黄/蓝/红） */
.clean-action-btn {
  color: var(--text-primary, #1c1c1e) !important;
  font-size: 15px;
  font-weight: 500;
  letter-spacing: -0.2px;
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.clean-action-btn:hover {
  opacity: 0.82;
}
:global([data-theme="dark"]) .clean-action-btn {
  color: #f2f2f7 !important;
}

.danger-text {
  color: #ff3b30 !important;
  font-size: 15px;
  font-weight: 500;
}

.preview-box { display: flex; align-items: center; justify-content: flex-end; margin-right: 8px; }
.mini-preview { width: 40px; height: 40px; border-radius: 6px; object-fit: cover; border: 1px solid rgba(0,0,0,0.1); }

.webview-scroll-area { flex: 1; overflow-y: auto; display: flex; flex-direction: column; padding-top: 80px; -webkit-overflow-scrolling: touch;}
.iframe-container { flex: 1; margin: 0 24px 100px 24px; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05); }
.native-iframe { width: 100%; height: 100%; border: none; display: block; }
.image-preview-overlay { position: fixed; inset: 0; background: #000; z-index: 999999; display: flex; align-items: center; justify-content: center;}
.zoomed-image { max-width: 100vw; max-height: 100dvh; object-fit: contain; }

/* 极简多端客户端下载样式 */
.client-download-group {
  padding: 14px 16px 4px 16px;
}
.download-header-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-tertiary, #8a8a8e);
  margin-bottom: 12px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  padding-left: 2px;
}
.platform-icon-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px 8px;
  padding-bottom: 12px;
  border-bottom: 0.5px solid var(--border-color, rgba(0, 0, 0, 0.06));
}
.platform-icon-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 10px 4px 8px 4px;
  text-decoration: none;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.025);
  transition: all 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
  border: 0.5px solid rgba(0, 0, 0, 0.04);
}
:global([data-theme="dark"]) .platform-icon-card {
  background: rgba(255, 255, 255, 0.05);
  border: 0.5px solid rgba(255, 255, 255, 0.06);
}
.platform-icon-card:hover {
  background: rgba(0, 0, 0, 0.05);
  transform: translateY(-1px);
}
:global([data-theme="dark"]) .platform-icon-card:hover {
  background: rgba(255, 255, 255, 0.08);
}
.platform-icon-card:active {
  transform: scale(0.92) !important;
  opacity: 0.8;
}
.platform-svg-wrap {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-primary, #1c1c1e);
  margin-bottom: 6px;
  background: #ffffff;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.04);
}
:global([data-theme="dark"]) .platform-svg-wrap {
  background: #2c2c2e;
  color: #f2f2f7;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
}
.platform-name {
  font-size: 11px;
  font-weight: 500;
  color: var(--text-secondary, #48484a);
  text-align: center;
  white-space: nowrap;
}
:global([data-theme="dark"]) .platform-name {
  color: #aeaeb2;
}

/* 登录设备实时卡片样式 */
.devices-group {
  padding: 14px 16px 12px;
}
.devices-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.devices-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}
.devices-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #1c1c1e);
}
.devices-online-pill {
  font-size: 11px;
  font-weight: 600;
  color: #16a34a;
  background: rgba(34, 197, 94, 0.12);
  padding: 2px 8px;
  border-radius: 999px;
}
.devices-refresh-btn {
  border: none;
  background: rgba(0, 0, 0, 0.05);
  color: #52525b;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 999px;
  cursor: pointer;
}
.devices-refresh-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.devices-empty {
  padding: 14px 0 6px;
  text-align: center;
  font-size: 13px;
  color: #8e8e93;
}
.devices-list {
  display: flex;
  flex-direction: column;
}
.device-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 0;
  border-top: 0.5px solid rgba(0, 0, 0, 0.06);
}
.device-icon-box {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: rgba(0, 0, 0, 0.045);
  color: #71717a;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.device-icon-box.is-online {
  background: rgba(34, 197, 94, 0.12);
  color: #16a34a;
}
.device-meta {
  flex: 1;
  min-width: 0;
}
.device-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 3px;
}
.device-name {
  font-size: 14px;
  font-weight: 600;
  color: #1c1c1e;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.device-self-tag {
  font-size: 10.5px;
  font-weight: 600;
  color: #0284c7;
  background: rgba(2, 132, 199, 0.12);
  padding: 1px 7px;
  border-radius: 999px;
  flex-shrink: 0;
}
.device-sub-row {
  font-size: 12px;
  color: #8e8e93;
}
.device-status-online {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #16a34a;
  font-weight: 500;
}
.online-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #22c55e;
  display: inline-block;
}
.device-kick-btn {
  border: 1px solid rgba(239, 68, 68, 0.25);
  background: rgba(239, 68, 68, 0.06);
  color: #ef4444;
  font-size: 12px;
  font-weight: 600;
  padding: 5px 11px;
  border-radius: 999px;
  cursor: pointer;
  flex-shrink: 0;
}
.device-kick-btn:disabled {
  opacity: 0.5;
}
.is-dark .devices-title,
.is-dark .device-name {
  color: #f4f4f5 !important;
}
.is-dark .devices-refresh-btn {
  background: rgba(255, 255, 255, 0.1);
  color: #d4d4d8;
}
.is-dark .device-item {
  border-top-color: rgba(255, 255, 255, 0.06);
}
.is-dark .device-icon-box {
  background: rgba(255, 255, 255, 0.07);
  color: #a1a1aa;
}
.is-dark .device-icon-box.is-online {
  background: rgba(34, 197, 94, 0.18);
  color: #4ade80;
}

/* ======== 修复：深色模式列表卡片样式（液态玻璃按钮由 liquid-glass.css 统一接管） ======== */
.is-dark .ios-list-group { background: #1c1c1e !important; }
.is-dark .ios-list-item .label { color: #fff !important; }
.is-dark .ios-list-item .value { color: #888 !important; }
.is-dark .ios-list-item { border-bottom-color: rgba(255,255,255,0.05) !important; }
.is-dark .center-text.normal-text { color: #fff !important; }
.is-dark .slider-input { background: #333 !important; }
.is-dark .push-desc { color: #aaa !important; }

/* 液态玻璃二级设置入口与实时交互预览舞台样式 */
.lg-entry-status {
  font-size: 13px;
  font-weight: 600;
  color: #8e8e93;
}
.lg-entry-status.is-on {
  color: var(--theme-color, #07c160);
}
.lg-subpage-overlay {
  z-index: 1020 !important;
}
.lg-preview-card {
  padding: 14px 16px 14px;
}
.lg-preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.lg-preview-title {
  font-size: 14px;
  font-weight: 700;
  color: #1c1c1e;
}
.is-dark .lg-preview-title {
  color: #f4f4f5;
}
.lg-preview-switch-btn {
  border: none;
  background: rgba(0, 0, 0, 0.06);
  color: #3f3f46;
  font-size: 12px;
  font-weight: 600;
  padding: 5px 11px;
  border-radius: 999px;
  cursor: pointer;
}
.is-dark .lg-preview-switch-btn {
  background: rgba(255, 255, 255, 0.12);
  color: #e4e4e7;
}
.lg-preview-stage {
  position: relative;
  width: 100%;
  height: 212px;
  border-radius: 16px;
  overflow: hidden;
  user-select: none;
  touch-action: none;
  background: linear-gradient(135deg, #0ea5e9 0%, #6366f1 50%, #ec4899 100%);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06);
}
.lg-preview-bg-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
  display: block;
}
.lg-preview-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.28) 0%, rgba(15, 23, 42, 0.14) 55%, rgba(15, 23, 42, 0.42) 100%);
  pointer-events: none;
}
.lg-preview-copy {
  position: relative;
  z-index: 1;
  padding: 18px 18px 0;
  pointer-events: none;
  color: #ffffff;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.38);
}
.lg-preview-copy-kicker {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  opacity: 0.88;
  margin-bottom: 4px;
}
.lg-preview-copy-title {
  font-size: 21px;
  font-weight: 800;
  line-height: 1.25;
  margin-bottom: 6px;
}
.lg-preview-copy-sub {
  font-size: 12.5px;
  line-height: 1.45;
  opacity: 0.94;
}
.lg-preview-orb {
  position: absolute;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff !important;
  cursor: grab;
  z-index: 5;
  touch-action: none;
}
.lg-preview-orb:active {
  cursor: grabbing;
}
.lg-preview-pill {
  position: absolute;
  width: 132px;
  height: 48px;
  border-radius: 999px;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  color: #ffffff !important;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.32);
  cursor: grab;
  z-index: 5;
  touch-action: none;
}
.lg-preview-pill:active {
  cursor: grabbing;
}
.lg-preview-tip {
  margin-top: 9px;
  font-size: 11.5px;
  color: #8e8e93;
  line-height: 1.4;
}
.lg-param-list.is-disabled {
  opacity: 0.45;
  pointer-events: none;
}
.lg-param-list {
  padding: 12px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  border-top: 0.5px solid rgba(0, 0, 0, 0.06);
}
.is-dark .lg-param-list {
  border-top-color: rgba(255, 255, 255, 0.08);
}
.lg-param-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.lg-param-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  color: #4b5563;
}
.lg-param-head b {
  font-size: 13px;
  font-weight: 700;
  color: #111827;
  font-variant-numeric: tabular-nums;
}
.is-dark .lg-param-head {
  color: #d1d5db;
}
.is-dark .lg-param-head b {
  color: #f9fafb;
}
.lg-range-input {
  width: 100%;
  accent-color: var(--theme-color, #07c160);
  cursor: pointer;
}
.lg-reset-btn {
  margin-top: 4px;
  width: 100%;
  height: 38px;
  border-radius: 10px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(0, 0, 0, 0.04);
  color: #374151;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.is-dark .lg-reset-btn {
  border-color: rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.08);
  color: #f3f4f6;
}
.chat-bg-upload-row {
  flex-direction: column;
  align-items: stretch !important;
  gap: 8px;
}
.chat-bg-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}
.chat-bg-progress-text {
  font-size: 12px;
  font-weight: 600;
  color: var(--theme-color, #1d8cf8);
  font-variant-numeric: tabular-nums;
}
.chat-bg-progress-track {
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.08);
  overflow: hidden;
}
.is-dark .chat-bg-progress-track {
  background: rgba(255, 255, 255, 0.14);
}
.chat-bg-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #3291ff, #07c160);
  transition: width 0.18s ease-out;
}

/* 网络加速线路状态与切换卡片 */
.net-route-group {
  padding: 13px 15px !important;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.net-route-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.net-route-title-wrap {
  display: flex;
  align-items: center;
  gap: 7px;
}
.net-route-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #9ca3af;
}
.net-route-dot.is-direct_v6,
.net-route-dot.is-local {
  background: #10b981;
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.7);
}
.net-route-dot.is-cloud {
  background: #f59e0b;
}
.net-route-title {
  font-size: 14px;
  font-weight: 700;
}
.net-route-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.06);
  color: #374151;
}
.net-route-badge.is-direct_v6,
.net-route-badge.is-local {
  background: rgba(16, 185, 129, 0.14);
  color: #059669;
}
.net-route-badge.is-cloud {
  background: rgba(245, 158, 11, 0.15);
  color: #b45309;
}
.is-dark .net-route-badge.is-direct_v6,
.is-dark .net-route-badge.is-local {
  color: #34d399;
}
.is-dark .net-route-badge.is-cloud {
  color: #fbbf24;
}
.net-route-sub {
  font-size: 11.5px;
  opacity: 0.74;
  word-break: break-all;
}
.net-route-sub code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
}
.net-route-seg {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
  padding: 3px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.06);
}
.is-dark .net-route-seg {
  background: rgba(255, 255, 255, 0.08);
}
.net-seg-btn {
  height: 30px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.16s ease, box-shadow 0.16s ease, color 0.16s ease;
}
.net-seg-btn.active {
  background: #ffffff;
  color: #111827;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.1);
}
.is-dark .net-seg-btn.active {
  background: rgba(255, 255, 255, 0.2);
  color: #ffffff;
}
.net-route-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  opacity: 0.68;
  line-height: 1.4;
}
.net-reprobe-btn {
  flex-shrink: 0;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(15, 23, 42, 0.14);
  background: transparent;
  color: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.is-dark .net-reprobe-btn {
  border-color: rgba(255, 255, 255, 0.2);
}
.net-reprobe-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>