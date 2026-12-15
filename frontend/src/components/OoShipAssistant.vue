<template>
  <div v-if="shouldShowShip" class="oo-ship-global-root">
    <!-- iOS 17.4+ / 18+ 原生 Taptic Engine 开关震动桥接（隐形无占位，在用户手势栈内联动真实手机震动） -->
    <label ref="iosHapticLabelRef" class="ios-haptic-bridge" aria-hidden="true">
      <input type="checkbox" switch tabindex="-1" />
    </label>

    <!-- 长按放射轮盘背景轻遮罩（点击外部取消展开） -->
    <Transition name="fade-mask">
      <div v-if="isRadialOpen" class="oo-radial-backdrop" @click="closeRadialMenu" @touchstart.self.prevent="closeRadialMenu"></div>
    </Transition>

    <!-- 悬浮液态玻璃热气球主锚点：上方圆球(单击返回 / 长按滑选轮盘) + 下方吊篮手柄(随意拖动全屏任意角落) -->
    <div
      v-show="!isOpen"
      class="oo-ship-anchor"
      :class="{ 'is-dragging-balloon': isDraggingBalloon }"
      :style="orbPositionStyle"
    >
      <!-- 周围智能自适应【内外双圈】放射展开的功能圆圈们 -->
      <div
        v-for="(item, idx) in activeRadialItems"
        :key="item.id"
        class="oo-radial-item"
        :class="{
          'is-open': isRadialOpen,
          'is-outer-ring': item.ring === 2,
          'is-hovered': hoveredRadialId === item.id,
          'is-dimmed': hoveredRadialId && hoveredRadialId !== item.id
        }"
        :style="getRadialItemStyle(item, idx, hoveredRadialId === item.id)"
        @click.stop="executeRadialAction(item)"
      >
        <div class="radial-circle-btn">
          <!-- + 合并发布 / 新增小程序 -->
          <svg v-if="item.icon === 'plus'" viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          <!-- 直播 -->
          <svg v-else-if="item.icon === 'live'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>
          <!-- 远程 -->
          <svg v-else-if="item.icon === 'remote'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
          <!-- 我的 / 我 -->
          <svg v-else-if="item.icon === 'me'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
          <!-- 微信 -->
          <svg v-else-if="item.icon === 'chat'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
          <!-- 联系人 -->
          <svg v-else-if="item.icon === 'contacts'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
          <!-- 发现 -->
          <svg v-else-if="item.icon === 'discover'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon></svg>
          <!-- 搜索 -->
          <svg v-else-if="item.icon === 'search'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <!-- oo网盘 -->
          <svg v-else-if="item.icon === 'drive'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path></svg>
          <!-- oo邮箱 -->
          <svg v-else-if="item.icon === 'mail'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"></rect><polyline points="22,6 12,13 2,6"></polyline></svg>
          <!-- 小程序 -->
          <svg v-else-if="item.icon === 'miniprogram'" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect></svg>
          <!-- oo船AI -->
          <svg v-else viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"></path>
            <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"></path>
          </svg>
        </div>
        <span class="radial-item-label">{{ item.label }}</span>
      </div>

      <!-- 1. 热气球主圆球（内部图标用 v-show 永不销毁 DOM，确保长按哪怕 10 秒后再滑选也 100% 持续响应！） -->
      <div
        ref="shipOrbRef"
        class="oo-ship-orb"
        :class="{ 'is-pressed': isOrbPressed, 'is-radial-active': isRadialOpen }"
        :style="orbRubberStyle"
        @mousedown.prevent="onOrbMouseDown"
        @touchstart.prevent="onOrbTouchStart"
        @touchmove.prevent="onOrbTouchMove"
        @touchend.prevent="onOrbTouchEnd"
        @touchcancel.prevent="onOrbTouchEnd"
        @contextmenu.prevent
        title="单击返回上一级 · 长按展开快捷功能轮盘"
      >
        <svg v-show="!isRadialOpen" class="orb-ship-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 18 9 12 15 6"></polyline>
        </svg>
        <svg v-show="isRadialOpen" class="orb-ship-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </div>

      <!-- 2. 热气球底部迷你吊篮拖动手柄（圆内功能不变，按住此圆角小吊篮可拖到屏幕任意角落） -->
      <div
        class="oo-balloon-drag-zone"
        :class="{ 'is-hidden': isRadialOpen }"
        @mousedown.stop.prevent="onBasketDragStart"
        @touchstart.stop.prevent="onBasketDragStart"
        @contextmenu.prevent
        title="按住此处拖动到屏幕任意位置"
      >
        <div class="balloon-ropes">
          <span class="rope rope-l"></span>
          <span class="rope rope-r"></span>
        </div>
        <div class="balloon-basket-pill">
          <span class="basket-dot"></span>
          <span class="basket-dot"></span>
          <span class="basket-dot"></span>
        </div>
      </div>
    </div>

    <!-- 点击外部半透明遮罩 -->
    <Transition name="fade-mask">
      <div v-if="isOpen" class="oo-ship-backdrop" @click="closePanel"></div>
    </Transition>

    <!-- 顶部展开液态玻璃 AI 飞船面板（底部圆角 + 底部可拖拽横条缩放窗口高度） -->
    <Transition name="ship-drop">
      <div
        v-if="isOpen"
        class="oo-ship-panel"
        :class="{ 'is-resizing': isResizingPanel }"
        :style="{ height: panelHeightPx + 'px' }"
      >
        <!-- 顶部控制栏（绝对居中对称，已移除右上角收起按钮） -->
        <div class="ship-top-bar">
          <div class="ship-title-center">
            <div class="ship-name-row">
              <span class="ship-dot-pulse"></span>
              <span class="ship-brand">oo船 · AI飞船</span>
            </div>
            <div class="ship-context-tag">当前页面：{{ currentContextLabel }}</div>
          </div>

          <div class="ship-right-btns" v-if="messages.length > 0">
            <button class="ship-icon-circle" @click="messages = []" title="清空对话">
              <svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2" fill="none"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14H6L5 6"></path></svg>
            </button>
          </div>
        </div>

        <!-- 猜你想问快捷指令（纯文字无图标，电脑端支持鼠标滚轮直接横向滚动） -->
        <div class="ship-suggestions-strip">
          <div class="ship-chip-scroll" ref="suggestScrollRef" @wheel="onSuggestWheel">
            <button
              v-for="(s, idx) in suggestions"
              :key="idx"
              class="ship-suggest-chip"
              @click="askQuestion(s)"
            >
              {{ s }}
            </button>
          </div>
        </div>

        <!-- 对话滚动区 -->
        <div class="ship-chat-body" ref="chatBodyRef">
          <div v-if="messages.length === 0" class="ship-welcome-empty">
            <div class="welcome-ship-title">超级个人 AI Agent「oo船」</div>
            <div class="welcome-ship-desc">
              已升级多步自主 Agent 引擎：实时识别「{{ currentContextLabel }}」，可深度读取<b>聊天记录</b>、<b>oo网盘</b>与<b>小红书</b>，支持<b>聊天总结生成精美 PDF 发你</b>、<b>打包多文件为 ZIP 存入网盘</b>、以及<b>长按豆包同款极速语音输入</b>。
            </div>
          </div>

          <div
            v-for="(m, i) in messages"
            :key="i"
            class="ship-msg-row"
            :class="m.role === 'user' ? 'is-user' : 'is-ai'"
          >
            <div class="ship-msg-bubble">
              <!-- Agent 自主工具执行轨迹 -->
              <div v-if="m.agentSteps?.length" class="agent-steps-box">
                <div class="agent-steps-head">
                  <span class="agent-steps-dot"></span>
                  <span>Agent 已自主完成 {{ m.agentSteps.length }} 项操作</span>
                </div>
                <div v-for="(st, sIdx) in m.agentSteps" :key="'st_' + sIdx" class="agent-step-row">
                  <span class="agent-step-icon">{{ st.icon || '⚡' }}</span>
                  <span class="agent-step-title">{{ st.title }}</span>
                  <span v-if="st.detail" class="agent-step-detail">{{ st.detail }}</span>
                </div>
              </div>

              <div class="ship-msg-text" v-html="formatReplyHtml(m.content)"></div>

              <!-- Agent 真实生成的 PDF / ZIP / 文档成果卡片 -->
              <div v-if="m.artifacts?.length" class="ship-cards-list">
                <div
                  v-for="(art, aIdx) in m.artifacts"
                  :key="'art_' + aIdx"
                  class="agent-artifact-card"
                  :class="'is-' + (art.kind || 'file')"
                >
                  <div class="artifact-main-row">
                    <div class="artifact-icon-pill">
                      {{ art.kind === 'pdf' ? 'PDF' : (art.kind === 'zip' ? 'ZIP' : 'DOC') }}
                    </div>
                    <div class="artifact-meta">
                      <div class="artifact-name">{{ art.name }}</div>
                      <div class="artifact-sub">
                        <template v-if="art.kind === 'pdf'">{{ art.pageCount || 1 }} 页 · {{ art.size }} · 已存网盘{{ art.sentToChat ? '并发送至文件助手' : '' }}</template>
                        <template v-else-if="art.kind === 'zip'">共打包 {{ art.count || 0 }} 个文件 · {{ art.size }} · 已存网盘</template>
                        <template v-else>{{ art.size }} · 已存入网盘</template>
                      </div>
                      <div v-if="art.included?.length" class="artifact-zip-list">
                        内含：{{ art.included.join('、') }}
                      </div>
                    </div>
                  </div>
                  <div class="artifact-actions">
                    <button
                      v-if="art.kind === 'pdf'"
                      type="button"
                      class="artifact-btn is-primary"
                      @click.stop="openAgentPdfPreview(art)"
                    >
                      全屏秒开预览
                    </button>
                    <button
                      v-if="art.relPath"
                      type="button"
                      class="artifact-btn"
                      @click.stop="jumpToDriveFile({ relPath: art.relPath })"
                    >
                      打开网盘
                    </button>
                    <a
                      :href="getArtifactDownloadUrl(art)"
                      target="_blank"
                      rel="noopener"
                      class="artifact-btn"
                      @click.stop
                    >
                      下载
                    </a>
                  </div>
                </div>
              </div>

              <!-- 极简素雅联系人直达聊天卡片 -->
              <div v-if="m.contacts?.length" class="ship-cards-list">
                <div
                  v-for="(ct, idx) in m.contacts"
                  :key="'ct_' + idx"
                  class="ship-jump-card"
                  @click="jumpToContactChat(ct)"
                >
                  <div class="jump-card-badge">联系人</div>
                  <div class="jump-card-info">
                    <div class="jump-card-title">{{ ct.name }}</div>
                    <div class="jump-card-sub">{{ ct.extra }}</div>
                  </div>
                  <span class="jump-card-go">发消息</span>
                </div>
              </div>

              <!-- 极简素雅历史聊天记录搜索直达卡片 -->
              <div v-if="m.chatMsgs?.length" class="ship-cards-list">
                <div
                  v-for="(cm, idx) in m.chatMsgs"
                  :key="'cm_' + idx"
                  class="ship-jump-card"
                  @click="jumpToChatMessage(cm)"
                >
                  <div class="jump-card-badge">聊天</div>
                  <div class="jump-card-info">
                    <div class="jump-card-title">{{ cm.sessionName }} · {{ cm.senderName }}</div>
                    <div class="jump-card-sub">{{ cm.snippet }} · {{ cm.time }}</div>
                  </div>
                  <span class="jump-card-go">直达</span>
                </div>
              </div>

              <!-- 极简素雅网盘文件直达卡片 -->
              <div v-if="m.driveFiles?.length" class="ship-cards-list">
                <div
                  v-for="(df, idx) in m.driveFiles"
                  :key="'df_' + idx"
                  class="ship-jump-card"
                  @click="jumpToDriveFile(df)"
                >
                  <div class="jump-card-badge">网盘</div>
                  <div class="jump-card-info">
                    <div class="jump-card-title">{{ df.name }}</div>
                    <div class="jump-card-sub">{{ df.relPath }} · {{ df.size }}</div>
                  </div>
                  <span class="jump-card-go">查看</span>
                </div>
              </div>

              <!-- 极简素雅小红书商品/动态分享直达卡片 -->
              <div v-if="m.xhsPosts?.length" class="ship-cards-list">
                <div
                  v-for="(xp, idx) in m.xhsPosts"
                  :key="'xp_' + idx"
                  class="ship-jump-card"
                  @click="jumpToXhsPost(xp)"
                >
                  <div class="jump-card-badge">小红书</div>
                  <div class="jump-card-info">
                    <div class="jump-card-title">{{ xp.title }}</div>
                    <div class="jump-card-sub">{{ xp.extra }}</div>
                  </div>
                  <span class="jump-card-go">直达</span>
                </div>
              </div>

              <!-- 极简素雅小程序直达卡片 -->
              <div v-if="m.apps?.length" class="ship-cards-list">
                <div
                  v-for="(ap, idx) in m.apps"
                  :key="'ap_' + idx"
                  class="ship-jump-card"
                  @click="jumpToMiniProgram(ap)"
                >
                  <div class="jump-card-badge">小程序</div>
                  <div class="jump-card-info">
                    <div class="jump-card-title">{{ ap.name }}</div>
                    <div class="jump-card-sub">点击打开应用</div>
                  </div>
                  <span class="jump-card-go">打开</span>
                </div>
              </div>
            </div>
          </div>

          <div v-if="isSending" class="ship-msg-row is-ai">
            <div class="ship-msg-bubble typing-bubble">
              <span class="dot"></span><span class="dot"></span><span class="dot"></span>
              <span style="margin-left: 6px; font-size: 12px; opacity: 0.82;">oo船 Agent 正在自主规划与执行中...</span>
            </div>
          </div>
        </div>

        <!-- 豆包同款语音输入灵动浮层（实时声波 + 边说边出字 + 上滑取消 / 右滑仅转文字编辑） -->
        <Transition name="fade-mask">
          <div v-if="voiceState.recording || voiceState.transcribing" class="ship-voice-hud" :class="{ 'is-cancel': voiceState.gestureMode === 'cancel', 'is-edit': voiceState.gestureMode === 'edit' }">
            <div class="voice-hud-top">
              <span class="voice-hud-status">
                <template v-if="voiceState.transcribing">⚡ 正在高精度语音转文字...</template>
                <template v-else-if="voiceState.gestureMode === 'cancel'">松开手指 · 取消发送</template>
                <template v-else-if="voiceState.gestureMode === 'edit'">松开手指 · 转文字填入编辑</template>
                <template v-else>正在聆听 {{ voiceState.durationSec }}s · 松手快发</template>
              </span>
              <div class="voice-wave-bars">
                <span v-for="(lvl, idx) in voiceWaveLevels" :key="idx" class="voice-wave-bar" :style="{ height: lvl + 'px' }"></span>
              </div>
            </div>
            <div v-if="voiceState.liveText" class="voice-live-preview">{{ voiceState.liveText }}</div>
            <div v-if="voiceState.recording" class="voice-hud-hints">
              <span :class="{ active: voiceState.gestureMode === 'cancel' }">↑ 上滑取消</span>
              <span>·</span>
              <span :class="{ active: voiceState.gestureMode === 'edit' }">→ 右滑转文字编辑</span>
            </div>
          </div>
        </Transition>

        <!-- 底部输入框 + 豆包同款语音输入 + 发送按钮（16px 防 iOS 点击自动放大） -->
        <div class="ship-input-bar">
          <!-- 语音/键盘模式切换按钮，也支持直接长按麦克风说话 -->
          <button
            type="button"
            class="ship-voice-toggle-btn"
            :class="{ active: isVoiceHoldMode || voiceState.recording }"
            @click="toggleVoiceHoldMode"
            @pointerdown="onMicBtnPointerDown"
            @pointermove="onVoicePointerMove"
            @pointerup="onVoicePointerUp"
            @pointercancel="onVoicePointerCancel"
            @contextmenu.prevent
            :title="isVoiceHoldMode ? '切换键盘输入' : '点击切语音 / 长按直接说话'"
          >
            <svg v-if="!isVoiceHoldMode" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
              <line x1="12" y1="19" x2="12" y2="23"></line>
              <line x1="8" y1="23" x2="16" y2="23"></line>
            </svg>
            <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="5" width="20" height="14" rx="2"></rect>
              <line x1="6" y1="9" x2="6.01" y2="9"></line>
              <line x1="10" y1="9" x2="10.01" y2="9"></line>
              <line x1="14" y1="9" x2="14.01" y2="9"></line>
              <line x1="18" y1="9" x2="18.01" y2="9"></line>
              <line x1="7" y1="15" x2="17" y2="15"></line>
            </svg>
          </button>

          <!-- 按住说话大胶囊（豆包同款语音输入条） -->
          <div
            v-if="isVoiceHoldMode"
            class="ship-hold-voice-pill"
            :class="{ 'is-recording': voiceState.recording, 'is-cancel': voiceState.gestureMode === 'cancel' }"
            @pointerdown.prevent="onHoldPillPointerDown"
            @pointermove.prevent="onVoicePointerMove"
            @pointerup.prevent="onVoicePointerUp"
            @pointercancel="onVoicePointerCancel"
            @contextmenu.prevent
          >
            {{ voiceState.transcribing ? '正在极速转文字...' : (voiceState.recording ? (voiceState.gestureMode === 'cancel' ? '松开 取消发送' : (voiceState.gestureMode === 'edit' ? '松开 转文字编辑' : '松开 立即发送')) : '按住 说话（上滑取消 · 右滑转文字）') }}
          </div>

          <div v-else class="ship-input-pill">
            <input
              v-model="inputText"
              ref="shipInputRef"
              type="text"
              placeholder="发指令给 oo船 Agent（如：总结与ch近两天聊天生成PDF发我）"
              @keydown.enter.prevent="askQuestion()"
            />
          </div>

          <button class="ship-send-btn" :disabled="!inputText.trim() || isSending" @click="askQuestion()" title="发送">
            <svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="19" x2="12" y2="5"></line>
              <polyline points="5 12 12 5 19 12"></polyline>
            </svg>
          </button>
        </div>

        <!-- 底部可拖拽缩放横条（上下拖动自由调整展开窗口大小） -->
        <div
          class="ship-resize-handle-area"
          @mousedown.prevent="onResizeStart"
          @touchstart.prevent="onResizeStart"
          title="上下拖动调节窗口大小"
        >
          <div class="ship-resize-pill-bar"></div>
        </div>
      </div>
    </Transition>

    <!-- Agent 生成 PDF 一键全屏秒开专业阅读器 -->
    <PdfViewer
      v-if="activeAgentPdf"
      :url="activeAgentPdf.url"
      :title="activeAgentPdf.name"
      :fullscreen="true"
      :show-close-button="true"
      @close="activeAgentPdf = null"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, nextTick, watch, defineAsyncComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getApiBase, probeFastestEndpoint, resolveMediaUrl, resolveDownloadUrl } from '../utils/endpoint';
import { screenContextState, triggerGlobalBack, registerBackHandler, unregisterBackHandler } from '../utils/screenContext';

const PdfViewer = defineAsyncComponent(() => import('./PdfViewer.vue'));

const route = useRoute();
const router = useRouter();

const shouldShowShip = computed(() => {
  return route.path !== '/login' && !!localStorage.getItem('wechat_username');
});

const currentContextLabel = computed(() => {
  if (screenContextState.pageTitle) return screenContextState.pageTitle;
  const fallbackMap = {
    chat: '微信聊天列表',
    chat_detail: screenContextState.chatName ? `与 ${screenContextState.chatName} 的聊天` : '聊天对话',
    contacts: '联系人与功能入口',
    discover: '小红书发现广场',
    xhs: '小红书独立广场',
    drive: 'oo网盘',
    miniprogram: screenContextState.appName || '小程序',
    me: '个人中心',
    profile: '个人主页'
  };
  return fallbackMap[screenContextState.page] || '微信聊天列表';
});

const isOpen = ref(false);
const isRadialOpen = ref(false);
const isOrbPressed = ref(false);
const isDraggingBalloon = ref(false);
const isPointerMovingRadial = ref(false);
const hoveredRadialId = ref(null);
const orbRubberStyle = ref({});
const isResizingPanel = ref(false);
const inputText = ref('');
const isSending = ref(false);
const messages = ref([]);
const suggestions = ref([
  '列出我网盘里的所有 PDF 文件',
  '帮我找开题报告 PPT',
  '小红书有没有卖羽毛球拍'
]);
const chatBodyRef = ref(null);
const shipInputRef = ref(null);
const suggestScrollRef = ref(null);
const iosHapticLabelRef = ref(null);
const shipOrbRef = ref(null);
let orbReboundTimer = null;

// 跨端手机震动反馈引擎：Android 走 Vibration API，iOS 17.4+/18+ 走原生 switch Taptic Engine
let lastHapticAt = 0;
const triggerHaptic = (level = 'light') => {
  const now = Date.now();
  if (now - lastHapticAt < 28) return;
  lastHapticAt = now;
  const patternMap = {
    tick: 8,
    light: 12,
    medium: 20,
    heavy: 30
  };
  const ms = patternMap[level] || 12;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const ok = navigator.vibrate(ms);
      if (ok) return;
    }
  } catch (_) {}
  // iOS Safari 原生 Taptic 开关触觉兜底
  try {
    const lbl = iosHapticLabelRef.value;
    if (lbl) lbl.click();
  } catch (_) {}
};

// 电脑端鼠标滚轮在「智能推荐」区域自动转为横向左右滚动
const onSuggestWheel = (e) => {
  const el = suggestScrollRef.value;
  if (!el) return;
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
    e.preventDefault();
    el.scrollLeft += e.deltaY * 1.1;
  }
};

const getDefaultPanelHeight = () => {
  const vh = typeof window !== 'undefined' ? (window.innerHeight || 844) : 844;
  return Math.min(Math.max(Math.round(vh * 0.54), 380), Math.round(vh * 0.72));
};
const panelHeightPx = ref(getDefaultPanelHeight());

// 热气球坐标（总高约 78px：56px 圆球 + 22px 吊篮，支持通过下方吊篮拖到屏幕任意位置并记忆）
const ORB_SIZE = 56;
const BALLOON_TOTAL_H = 78;
const posX = ref(0);
const posY = ref(0);

const clampBalloonPosition = (x, y) => {
  const w = window.innerWidth || 390;
  const h = window.innerHeight || 844;
  return {
    x: Math.max(8, Math.min(w - ORB_SIZE - 8, Math.round(x))),
    y: Math.max(46, Math.min(h - BALLOON_TOTAL_H - 12, Math.round(y)))
  };
};

const initBalloonPosition = () => {
  const w = window.innerWidth || 390;
  const h = window.innerHeight || 844;
  try {
    const saved = localStorage.getItem('oo_ship_balloon_pos_v3');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        const c = clampBalloonPosition(parsed.x, parsed.y);
        posX.value = c.x;
        posY.value = c.y;
        return;
      }
    }
  } catch (_) {}
  posX.value = w - ORB_SIZE - 14;
  posY.value = Math.round(h * 0.66);
};

const onWindowResize = () => {
  const c = clampBalloonPosition(posX.value, posY.value);
  posX.value = c.x;
  posY.value = c.y;
  const h = window.innerHeight || 844;
  panelHeightPx.value = Math.max(260, Math.min(Math.round(h * 0.92), panelHeightPx.value));
};

const orbPositionStyle = computed(() => ({
  transform: `translate3d(${posX.value}px, ${posY.value}px, 0)`
}));

onMounted(() => {
  initBalloonPosition();
  window.addEventListener('resize', onWindowResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', onWindowResize);
  clearTimeout(longPressTimer);
  clearTimeout(orbReboundTimer);
  if (voiceMediaRecorder && voiceMediaRecorder.state !== 'inactive') {
    try { voiceMediaRecorder.stop(); } catch (_) {}
  }
  stopVoiceTimersAndAudio();
});

// ==================== 1. 底部吊篮手柄：拖动整只热气球到屏幕任意位置 ====================
const onBasketDragStart = (e) => {
  if (isRadialOpen.value) closeRadialMenu();
  triggerHaptic('light');
  const pt = e.touches && e.touches.length > 0 ? e.touches[0] : e;
  const startClientX = pt.clientX;
  const startClientY = pt.clientY;
  const originX = posX.value;
  const originY = posY.value;
  isDraggingBalloon.value = true;

  const onMove = (moveEvt) => {
    if (moveEvt.cancelable) moveEvt.preventDefault();
    const mPt = moveEvt.touches && moveEvt.touches.length > 0 ? moveEvt.touches[0] : moveEvt;
    const c = clampBalloonPosition(originX + (mPt.clientX - startClientX), originY + (mPt.clientY - startClientY));
    posX.value = c.x;
    posY.value = c.y;
  };

  const onEnd = () => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onEnd);
    window.removeEventListener('touchmove', onMove);
    window.removeEventListener('touchend', onEnd);
    window.removeEventListener('touchcancel', onEnd);
    isDraggingBalloon.value = false;
    try {
      localStorage.setItem('oo_ship_balloon_pos_v3', JSON.stringify({ x: posX.value, y: posY.value }));
    } catch (_) {}
  };

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onEnd);
  window.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('touchend', onEnd);
  window.addEventListener('touchcancel', onEnd);
};

// ==================== 2. 按页面动态生成放射圆圈 + 360° 全屏防裁切智能扇区 ====================
const isOnXhsPage = computed(() => {
  return (
    screenContextState.page === 'discover' ||
    screenContextState.page === 'xhs' ||
    route.path.startsWith('/xhs') ||
    window.location.pathname.endsWith('/xhs.html')
  );
});

const isOnMiniProgramStore = computed(() => {
  return screenContextState.page === 'miniprogram_store';
});

// 内外双圈放射菜单：
// 内圈 (ring=1)：当前页面专属高频按钮（数量少、手指最近，小红书页即发布/直播/远程/我的）
// 外圈 (ring=2)：全站固定导航 6 键（微信/联系人/发现/我/搜索/oo船AI，数量多放外圈周长更宽敞！）
const activeRadialItems = computed(() => {
  let innerPageTools = [];
  if (isOnXhsPage.value) {
    innerPageTools = [
      { id: 'xhs_plus', label: '发布', icon: 'plus', kind: 'xhs', action: 'publish', ring: 1 },
      { id: 'xhs_live', label: '直播', icon: 'live', kind: 'xhs', action: 'live', ring: 1 },
      { id: 'xhs_remote', label: '远程', icon: 'remote', kind: 'xhs', action: 'remote', ring: 1 },
      { id: 'xhs_me', label: '我的', icon: 'me', kind: 'xhs', action: 'center', ring: 1 }
    ];
  } else if (isOnMiniProgramStore.value) {
    innerPageTools = [
      { id: 'mp_add', label: '新增小程序', icon: 'plus', kind: 'miniprogram_store', action: 'create', ring: 1 },
      { id: 'nav_oomail', label: 'oo邮箱', icon: 'mail', kind: 'nav', action: 'oomail', ring: 1 },
      { id: 'nav_drive', label: 'oo网盘', icon: 'drive', kind: 'nav', action: 'drive', ring: 1 }
    ];
  } else {
    innerPageTools = [
      { id: 'nav_drive', label: 'oo网盘', icon: 'drive', kind: 'nav', action: 'drive', ring: 1 },
      { id: 'nav_oomail', label: 'oo邮箱', icon: 'mail', kind: 'nav', action: 'oomail', ring: 1 },
      { id: 'nav_mp', label: '小程序', icon: 'miniprogram', kind: 'nav', action: 'miniprogram', ring: 1 }
    ];
  }

  const outerFixedCore = [
    { id: 'nav_chat', label: '微信', icon: 'chat', kind: 'nav', action: 'chat', ring: 2 },
    { id: 'nav_contacts', label: '联系人', icon: 'contacts', kind: 'nav', action: 'contacts', ring: 2 },
    { id: 'nav_discover', label: '发现', icon: 'discover', kind: 'nav', action: 'discover', ring: 2 },
    { id: 'nav_me', label: '我', icon: 'me', kind: 'nav', action: 'me', ring: 2 },
    { id: 'nav_search', label: '搜索', icon: 'search', kind: 'nav', action: 'search', ring: 2 },
    { id: 'oo_ai', label: 'oo船AI', icon: 'ai', kind: 'ai', action: 'open_ai', ring: 2 }
  ];

  return [...innerPageTools, ...outerFixedCore];
});

// 智能四向双圈扇区算法：内圈放 3~4 个页面专属键（紧凑顺手），外圈放 6 个固定键（大半径舒展绝不挤压）！
const getRadialOffset = (item) => {
  const w = typeof window !== 'undefined' ? (window.innerWidth || 390) : 390;
  const h = typeof window !== 'undefined' ? (window.innerHeight || 844) : 844;
  const cx = posX.value + ORB_SIZE / 2;
  const cy = posY.value + ORB_SIZE / 2;

  const ring = item?.ring === 2 ? 2 : 1;
  const sameRingItems = activeRadialItems.value.filter((it) => (it.ring === 2 ? 2 : 1) === ring);
  const idx = Math.max(0, sameRingItems.findIndex((it) => it.id === item?.id));
  const total = Math.max(1, sameRingItems.length);

  const isNearTop = cy < 215;
  const isNearBottom = cy > h - 225;
  const isNearLeft = cx < 140;
  const isNearRight = cx > w - 140;

  const isCompactScreen = w <= 430;
  let radius = ring === 1 ? (isCompactScreen ? 82 : 90) : (isCompactScreen ? 152 : 168);
  let startDeg, endDeg;

  if (isNearBottom && !isNearLeft && !isNearRight) {
    // 贴底中段 -> 双层上半圆拱形
    startDeg = ring === 1 ? -156 : -174;
    endDeg = ring === 1 ? -24 : -6;
  } else if (isNearTop && !isNearLeft && !isNearRight) {
    // 贴顶中段 -> 双层下半圆拱形
    startDeg = ring === 1 ? 24 : 6;
    endDeg = ring === 1 ? 156 : 174;
  } else if (isNearBottom && isNearRight) {
    // 右下角 -> 向左上方双层宽扇
    startDeg = ring === 1 ? -168 : -178;
    endDeg = ring === 1 ? -94 : -82;
    radius = ring === 1 ? (isCompactScreen ? 96 : 104) : (isCompactScreen ? 168 : 186);
  } else if (isNearBottom && isNearLeft) {
    // 左下角 -> 向右上方双层宽扇
    startDeg = ring === 1 ? -86 : -98;
    endDeg = ring === 1 ? -12 : -2;
    radius = ring === 1 ? (isCompactScreen ? 96 : 104) : (isCompactScreen ? 168 : 186);
  } else if (isNearTop && isNearRight) {
    // 右上角 -> 向左下方双层宽扇
    startDeg = ring === 1 ? 94 : 82;
    endDeg = ring === 1 ? 168 : 178;
    radius = ring === 1 ? (isCompactScreen ? 96 : 104) : (isCompactScreen ? 168 : 186);
  } else if (isNearTop && isNearLeft) {
    // 左上角 -> 向右下方双层宽扇
    startDeg = ring === 1 ? 12 : 2;
    endDeg = ring === 1 ? 86 : 98;
    radius = ring === 1 ? (isCompactScreen ? 96 : 104) : (isCompactScreen ? 168 : 186);
  } else if (cx >= w * 0.5) {
    // 右侧中段 -> 双层左半圆（内圈 3~4 键收窄居中，外圈 6 键全半圆舒展）
    startDeg = ring === 1 ? 114 : 92;
    endDeg = ring === 1 ? 246 : 268;
  } else {
    // 左侧中段 -> 双层右半圆
    startDeg = ring === 1 ? -66 : -88;
    endDeg = ring === 1 ? 66 : 88;
  }

  const step = total > 1 ? (endDeg - startDeg) / (total - 1) : 0;
  const deg = total === 1 ? (startDeg + endDeg) / 2 : startDeg + idx * step;
  const rad = (deg * Math.PI) / 180;
  let tx = Math.round(Math.cos(rad) * radius);
  let ty = Math.round(Math.sin(rad) * radius);

  // 屏幕可视边距保护
  const absX = cx + tx;
  const absY = cy + ty;
  const clampedAbsX = Math.max(30, Math.min(w - 30, absX));
  const clampedAbsY = Math.max(54, Math.min(h - 56, absY));
  tx = Math.round(clampedAbsX - cx);
  ty = Math.round(clampedAbsY - cy);
  return { tx, ty };
};

const getRadialItemStyle = (item, idx, isHovered) => {
  if (!isRadialOpen.value) {
    return {
      transform: 'translate3d(0px, 0px, 0) scale(0.25)',
      opacity: 0,
      transitionDelay: '0ms'
    };
  }
  const { tx, ty } = getRadialOffset(item);
  const scale = isHovered ? 1.26 : (hoveredRadialId.value ? 0.92 : 1);
  return {
    transform: `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`,
    opacity: 1,
    transitionDelay: isPointerMovingRadial.value ? '0ms' : `${idx * 18}ms`
  };
};

// ==================== 3. 主圆球核心交互：单击返回 / 长按展开放射轮盘（按住10秒再滑选也100%跟手） ====================
let longPressTimer = null;
let pointerStartX = 0;
let pointerStartY = 0;
let activeOrbGesture = false;
let triggeredLongPressThisGesture = false;
let hasSlidToItemThisGesture = false;

const closeRadialMenu = () => {
  isRadialOpen.value = false;
  hoveredRadialId.value = null;
  isPointerMovingRadial.value = false;
  orbRubberStyle.value = { transform: 'scale(1)', transition: 'transform 0.38s cubic-bezier(0.34, 1.56, 0.64, 1)' };
};

const hitTestRadialItem = (clientX, clientY) => {
  const orbCenterX = posX.value + ORB_SIZE / 2;
  const orbCenterY = posY.value + ORB_SIZE / 2;
  const items = activeRadialItems.value;
  let bestId = null;
  let bestDist = 44;
  items.forEach((item) => {
    const { tx, ty } = getRadialOffset(item);
    const ix = orbCenterX + tx;
    const iy = orbCenterY + ty;
    const dist = Math.hypot(clientX - ix, clientY - iy);
    if (dist < bestDist) {
      bestDist = dist;
      bestId = item.id;
    }
  });
  return bestId;
};

const startOrbGesture = (clientX, clientY) => {
  if (isRadialOpen.value) {
    closeRadialMenu();
    activeOrbGesture = false;
    return false;
  }

  activeOrbGesture = true;
  pointerStartX = clientX;
  pointerStartY = clientY;
  isOrbPressed.value = true;
  triggeredLongPressThisGesture = false;
  hasSlidToItemThisGesture = false;
  isPointerMovingRadial.value = false;
  hoveredRadialId.value = null;

  clearTimeout(orbReboundTimer);
  orbRubberStyle.value = { transform: 'scale(1.16)', transition: 'transform 0.16s cubic-bezier(0.22, 1.32, 0.36, 1)' };
  if (typeof window !== 'undefined' && window.__ooLiquidGlass) {
    window.__ooLiquidGlass.markRealtimeBg(480, false);
  }
  triggerHaptic('light');

  clearTimeout(longPressTimer);
  longPressTimer = setTimeout(() => {
    if (!activeOrbGesture) return;
    triggeredLongPressThisGesture = true;
    isRadialOpen.value = true;
    orbRubberStyle.value = { transform: 'scale(1.12)', transition: 'transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)' };
    triggerHaptic('heavy');
  }, 190);
  return true;
};

const moveOrbGesture = (clientX, clientY) => {
  if (!activeOrbGesture) return;
  const dx = clientX - pointerStartX;
  const dy = clientY - pointerStartY;
  const dist = Math.hypot(dx, dy);

  if (!isRadialOpen.value && dist > 14) {
    clearTimeout(longPressTimer);
    triggeredLongPressThisGesture = true;
    isRadialOpen.value = true;
    triggerHaptic('heavy');
  }

  if (isRadialOpen.value) {
    isPointerMovingRadial.value = true;
    // 参考小红书右上角灵动岛的果冻拉伸弹性形变（无论按住过了 1 秒还是 10 秒，只要手没松开滑过来都持续生效）
    const sx = 1 + Math.min(Math.abs(dx) * 0.0012, 0.14) - Math.min(Math.abs(dy) * 0.0005, 0.06);
    const sy = 1 + Math.min(Math.abs(dy) * 0.0012, 0.14) - Math.min(Math.abs(dx) * 0.0005, 0.06);
    orbRubberStyle.value = {
      transform: `scaleX(${sx.toFixed(3)}) scaleY(${sy.toFixed(3)})`,
      transition: 'none'
    };

    const hitId = hitTestRadialItem(clientX, clientY);
    if (hitId !== hoveredRadialId.value) {
      hoveredRadialId.value = hitId;
      if (hitId) {
        hasSlidToItemThisGesture = true;
        triggerHaptic('tick');
      }
    }
  }
};

const endOrbGesture = () => {
  if (!activeOrbGesture) return;
  activeOrbGesture = false;
  clearTimeout(longPressTimer);
  isOrbPressed.value = false;

  if (!triggeredLongPressThisGesture) {
    // 轻点单击：先推到放大弹性峰值，再优雅过冲回弹，确保每次轻点都能清晰感受到 Q 弹放大回弹动画
    orbRubberStyle.value = { transform: 'scale(1.2)', transition: 'transform 0.13s cubic-bezier(0.22, 1.35, 0.36, 1)' };
    clearTimeout(orbReboundTimer);
    orbReboundTimer = setTimeout(() => {
      orbRubberStyle.value = { transform: 'scale(1)', transition: 'transform 0.44s cubic-bezier(0.34, 1.56, 0.64, 1)' };
      if (typeof window !== 'undefined' && window.__ooLiquidGlass) {
        window.__ooLiquidGlass.markRealtimeBg(450, false);
      }
    }, 95);
    triggerHaptic('medium');
    triggerGlobalBack();
    return;
  }

  orbRubberStyle.value = { transform: 'scale(1)', transition: 'transform 0.42s cubic-bezier(0.34, 1.56, 0.64, 1)' };

  if (hoveredRadialId.value) {
    const targetItem = activeRadialItems.value.find((it) => it.id === hoveredRadialId.value);
    closeRadialMenu();
    triggerHaptic('medium');
    if (targetItem) executeRadialAction(targetItem);
    return;
  }

  if (hasSlidToItemThisGesture) {
    closeRadialMenu();
  } else {
    // 原地长按松手：保持展开态，方便用户随后点击选择或点外部取消
    isPointerMovingRadial.value = false;
  }
};

// 移动端触摸直绑在永不销毁的 .oo-ship-orb 元素上，彻底杜绝 iOS 长按后触控流中断
const onOrbTouchStart = (e) => {
  const pt = e.touches && e.touches[0];
  if (!pt) return;
  startOrbGesture(pt.clientX, pt.clientY);
};
const onOrbTouchMove = (e) => {
  const pt = e.touches && e.touches[0];
  if (!pt) return;
  moveOrbGesture(pt.clientX, pt.clientY);
};
const onOrbTouchEnd = () => {
  endOrbGesture();
};

// 桌面端鼠标兼容
const onOrbMouseDown = (e) => {
  if (e.button !== 0) return;
  if (!startOrbGesture(e.clientX, e.clientY)) return;
  const onMouseMove = (moveEvt) => moveOrbGesture(moveEvt.clientX, moveEvt.clientY);
  const onMouseUp = () => {
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    endOrbGesture();
  };
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
};

const executeRadialAction = (item) => {
  closeRadialMenu();
  if (!item) return;
  triggerHaptic('medium');
  if (item.kind === 'miniprogram_store' && item.action === 'create') {
    window.dispatchEvent(new CustomEvent('oo-ship-create-miniprogram'));
    return;
  }
  if (item.kind === 'ai') {
    openPanel();
    return;
  }
  if (item.kind === 'xhs') {
    window.dispatchEvent(new CustomEvent('oo-ship-xhs-action', { detail: { action: item.action } }));
    return;
  }
  if (item.kind === 'nav') {
    if (route.path !== '/') {
      router.push('/').then(() => {
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('oo-ship-nav-action', { detail: { action: item.action } }));
        }, 180);
      });
    } else {
      window.dispatchEvent(new CustomEvent('oo-ship-nav-action', { detail: { action: item.action } }));
    }
  }
};

// ==================== 4. 面板底部横条上下拖动改变窗口大小 ====================
const onResizeStart = (e) => {
  const pt = e.touches && e.touches.length > 0 ? e.touches[0] : e;
  const startY = pt.clientY;
  const startHeight = panelHeightPx.value;
  isResizingPanel.value = true;

  const onMove = (moveEvt) => {
    if (moveEvt.cancelable) moveEvt.preventDefault();
    const mPt = moveEvt.touches && moveEvt.touches.length > 0 ? moveEvt.touches[0] : moveEvt;
    const dy = mPt.clientY - startY;
    const maxH = Math.round((window.innerHeight || 844) * 0.92);
    panelHeightPx.value = Math.max(180, Math.min(maxH, Math.round(startHeight + dy)));
  };

  const onEnd = () => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onEnd);
    window.removeEventListener('touchmove', onMove);
    window.removeEventListener('touchend', onEnd);
    isResizingPanel.value = false;
    if (panelHeightPx.value < 220) {
      closePanel();
      panelHeightPx.value = getDefaultPanelHeight();
    } else if (panelHeightPx.value < 270) {
      panelHeightPx.value = 280;
    }
  };

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onEnd);
  window.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('touchend', onEnd);
};

// ==================== 5. oo船 AI 对话与上下文智能推荐 ====================
const buildInstantLocalSuggestions = () => {
  const ctx = screenContextState;
  const page = ctx.page || 'chat';
  const summary = String(ctx.summary || '').replace(/\s+/g, ' ').trim();
  const shortSummary = summary.slice(0, 14);

  if (page === 'discover' || page === 'xhs') {
    if (ctx.momentId && shortSummary) {
      return [
        `总结这条「${shortSummary}」的核心内容`,
        `网盘里有没有和「${shortSummary}」相关的资料`,
        '小红书最近还有哪些在售闲置好物',
        '列出我网盘里的所有 PDF 文件'
      ];
    }
    return [
      '帮我汇总小红书广场目前在售的闲置商品',
      '搜索小红书里大家最近分享的文档和课件',
      '小红书有没有卖羽毛球拍',
      '列出我网盘里的所有 PDF 文件'
    ];
  }
  if (page === 'drive') {
    return [
      ctx.driveDir ? `整理「${ctx.driveDir}」目录里的重要文件` : '列出我网盘里的所有 PDF 文件',
      '帮我找网盘里的开题报告 PPT',
      '按文件类型帮我梳理网盘里的全部文档',
      '去小红书搜搜大家最近发了什么学习资料'
    ];
  }
  if (page === 'miniprogram') {
    const cleanApp = (ctx.appName || ctx.pageTitle || '这个小程序').replace(/^小程序-/, '');
    return [
      `介绍一下「${cleanApp}」的常用功能和用法`,
      `查查我网盘里有没有和「${cleanApp}」相关的文件`,
      '列出我网盘里的所有 PDF 和 PPT',
      '看看小红书最近有什么校园二手好物'
    ];
  }
  if (page === 'chat_detail' || (page === 'chat' && ctx.chatName)) {
    const cname = ctx.chatName || '好友';
    return [
      `结合和「${cname}」的聊天帮我找相关网盘资料`,
      `找出我要发给「${cname}」的 PDF 或 PPT 文件`,
      '小红书有没有卖羽毛球拍',
      '列出我网盘里的所有 PDF 文件'
    ];
  }
  if (page === 'contacts') {
    return [
      '打开 oo网盘里的 PDF 或开题报告 PPT',
      '推荐几个好用的校园小程序',
      '小红书广场最近有哪些在售闲置物品',
      '列出我网盘里最近修改的文件'
    ];
  }
  if (page === 'me' || page === 'profile') {
    return [
      '帮我统计一下我网盘里有哪些 PDF 和 PPT',
      '帮我找网盘里的开题报告相关文档',
      '看看小红书最近新发布了什么闲置商品',
      '推荐我现在可以打开的小程序'
    ];
  }
  return [
    '根据最近聊天帮我快速定位网盘里的文档',
    '列出我网盘里的所有 PDF 文件',
    '帮我找出网盘里的开题报告 PPT',
    '小红书有没有卖羽毛球拍'
  ];
};

const stripLeadingIcons = (str) => {
  return String(str || '').replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\u2600-\u27BF\s]+/gu, '').trim();
};

const openPanel = async () => {
  isRadialOpen.value = false;
  isOpen.value = true;
  registerBackHandler('oo_ship_ai_panel', () => {
    if (isOpen.value) {
      closePanel();
      return true;
    }
    return false;
  });
  if (panelHeightPx.value < 260) panelHeightPx.value = getDefaultPanelHeight();
  suggestions.value = buildInstantLocalSuggestions();
  await probeFastestEndpoint();
  loadDynamicSuggestions();
  nextTick(() => {
    scrollToBottom();
  });
};

const closePanel = () => {
  isOpen.value = false;
  unregisterBackHandler('oo_ship_ai_panel');
};

const handleBackClick = () => {
  triggerGlobalBack();
  closePanel();
};

const loadDynamicSuggestions = async () => {
  try {
    const username = localStorage.getItem('wechat_username') || 'Guest';
    const res = await fetch(`${getApiBase()}/api/v3/ai/oo-ship/suggestions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username,
        screenContext: { ...screenContextState }
      })
    });
    const data = await res.json();
    if (data && data.success && Array.isArray(data.suggestions) && data.suggestions.length > 0) {
      suggestions.value = data.suggestions.map(stripLeadingIcons).filter(Boolean);
    }
  } catch (_) {}
};

const parseStructuredReply = (rawText) => {
  const contacts = [];
  const chatMsgs = [];
  const driveFiles = [];
  const xhsPosts = [];
  const apps = [];

  const contactRe = /\[CONTACT:([^:\]]+):([^:\]]+):([^\]]*)\]/g;
  let m;
  while ((m = contactRe.exec(rawText)) !== null) {
    contacts.push({ username: m[1].trim(), name: m[2].trim(), extra: m[3].trim() || '联系人' });
  }

  const chatMsgRe = /\[CHAT_MSG:([^:\]]+):([^:\]]+):([^:\]]+):([^:\]]+):([^\]]*)\]/g;
  while ((m = chatMsgRe.exec(rawText)) !== null) {
    chatMsgs.push({
      sessionId: m[1].trim(),
      sessionName: m[2].trim(),
      senderName: m[3].trim(),
      snippet: m[4].trim(),
      time: m[5].trim()
    });
  }

  const driveRe = /\[DRIVE_FILE:([^:\]]+):([^:\]]+):([^\]]*)\]/g;
  while ((m = driveRe.exec(rawText)) !== null) {
    driveFiles.push({ relPath: m[1].trim(), name: m[2].trim(), size: m[3].trim() || '网盘文件' });
  }

  const xhsRe = /\[XHS_POST:([0-9]+):([^:\]]+):([^\]]*)\]/g;
  while ((m = xhsRe.exec(rawText)) !== null) {
    xhsPosts.push({ id: m[1].trim(), title: m[2].trim(), extra: m[3].trim() || '小红书动态' });
  }

  const appRe = /\[APP:(app_[a-zA-Z0-9_-]+):([^\]]+)\]/g;
  while ((m = appRe.exec(rawText)) !== null) {
    apps.push({ id: m[1].trim(), name: m[2].trim() });
  }

  return { contacts, chatMsgs, driveFiles, xhsPosts, apps };
};

const formatReplyHtml = (text) => {
  if (!text) return '';
  let clean = text
    .replace(/\[CONTACT:[^\]]+\]/g, '')
    .replace(/\[CHAT_MSG:[^\]]+\]/g, '')
    .replace(/\[DRIVE_FILE:[^\]]+\]/g, '')
    .replace(/\[XHS_POST:[^\]]+\]/g, '')
    .replace(/\[APP:[^\]]+\]/g, '')
    .replace(/\[AUTO_OPEN_APP:[^\]]+\]/g, '')
    .trim();
  clean = clean
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/^#{1,4}\s+(.+)$/gm, '<b>$1</b>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\n/g, '<br/>');
  return clean;
};

const scrollToBottom = () => {
  if (chatBodyRef.value) {
    chatBodyRef.value.scrollTop = chatBodyRef.value.scrollHeight;
  }
};

const askQuestion = async (presetText = '') => {
  const q = (presetText || inputText.value || '').trim();
  if (!q || isSending.value) return;
  if (!presetText) inputText.value = '';

  messages.value.push({ role: 'user', content: q });
  isSending.value = true;
  await nextTick();
  scrollToBottom();

  try {
    await probeFastestEndpoint();
    const username = localStorage.getItem('wechat_username') || 'Guest';
    const historyPayload = messages.value.slice(-7, -1).map((m) => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.content }));
    const res = await fetch(`${getApiBase()}/api/v3/ai/oo-ship`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username,
        question: q,
        screenContext: { ...screenContextState },
        history: historyPayload
      })
    });
    const data = await res.json();
    const replyText = data?.reply || data?.error || '抱歉，oo船没有收到响应';
    const parsed = parseStructuredReply(replyText);
    messages.value.push({
      role: 'ai',
      content: replyText,
      agentSteps: Array.isArray(data?.agentSteps) ? data.agentSteps : [],
      artifacts: Array.isArray(data?.artifacts) ? data.artifacts : [],
      ...parsed
    });
    // 如果指令命中自动执行动作（如“打开xx小程序”或“发送消息给好友”），立刻执行反馈！
    if (data?.autoAction && data.autoAction.type === 'open_app' && data.autoAction.id) {
      setTimeout(() => {
        jumpToMiniProgram({ id: data.autoAction.id, name: data.autoAction.name });
      }, 320);
    } else if (data?.autoAction && data.autoAction.type === 'message_sent') {
      triggerHaptic('medium');
    }
  } catch (e) {
    messages.value.push({ role: 'ai', content: '网络波动，请稍后再试一次~' });
  } finally {
    isSending.value = false;
    await nextTick();
    scrollToBottom();
  }
};

// ==================== Agent PDF 成果一键全屏秒开预览 ====================
const activeAgentPdf = ref(null);

const openAgentPdfPreview = (art) => {
  if (!art || !art.url) return;
  activeAgentPdf.value = {
    url: resolveMediaUrl(art.url),
    name: art.name || art.title || 'PDF 文档'
  };
};

const getArtifactDownloadUrl = (art) => {
  if (!art || !art.url) return '#';
  return resolveDownloadUrl(art.url, art.name || '') || resolveMediaUrl(art.url);
};

// ==================== 6. 豆包同款长按语音输入 + 实时双引擎极速高精度转文字 ====================
const isVoiceHoldMode = ref(false);
const voiceState = reactive({
  recording: false,
  transcribing: false,
  gestureMode: 'send', // 'send' | 'cancel' | 'edit'
  durationSec: 0,
  liveText: ''
});
const voiceWaveLevels = ref([6, 10, 14, 18, 12, 16, 10, 8]);

let voiceMediaRecorder = null;
let voiceStream = null;
let voiceChunks = [];
let voiceSpeechRec = null;
let voiceAudioCtx = null;
let voiceAnalyser = null;
let voiceWaveRaf = 0;
let voiceDurationTimer = null;
let voiceStartClientX = 0;
let voiceStartClientY = 0;
let voicePointerId = null;
let micHoldTimer = null;
let micDidHoldStart = false;
let voiceFinalLiveTranscript = '';
let voiceStartTs = 0;

const stopVoiceTimersAndAudio = () => {
  clearTimeout(micHoldTimer);
  clearInterval(voiceDurationTimer);
  if (voiceWaveRaf) { cancelAnimationFrame(voiceWaveRaf); voiceWaveRaf = 0; }
  if (voiceSpeechRec) {
    try { voiceSpeechRec.onresult = null; voiceSpeechRec.onerror = null; voiceSpeechRec.stop(); } catch (_) {}
    voiceSpeechRec = null;
  }
  if (voiceAudioCtx) {
    try { voiceAudioCtx.close(); } catch (_) {}
    voiceAudioCtx = null;
    voiceAnalyser = null;
  }
  if (voiceStream) {
    try { voiceStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
    voiceStream = null;
  }
};

const startWaveAnimation = (stream) => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    voiceAudioCtx = new AudioCtx();
    const src = voiceAudioCtx.createMediaStreamSource(stream);
    voiceAnalyser = voiceAudioCtx.createAnalyser();
    voiceAnalyser.fftSize = 64;
    src.connect(voiceAnalyser);
    const dataArr = new Uint8Array(voiceAnalyser.frequencyBinCount);
    const tick = () => {
      if (!voiceState.recording || !voiceAnalyser) return;
      voiceAnalyser.getByteFrequencyData(dataArr);
      const next = [];
      for (let i = 0; i < 8; i++) {
        const v = dataArr[i * 2] || 0;
        next.push(Math.max(5, Math.min(26, Math.round(5 + (v / 255) * 24))));
      }
      voiceWaveLevels.value = next;
      voiceWaveRaf = requestAnimationFrame(tick);
    };
    tick();
  } catch (_) {}
};

const startSpeechRecognitionIfSupported = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  try {
    const rec = new SR();
    rec.lang = 'zh-CN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let full = '';
      for (let i = 0; i < ev.results.length; i++) {
        full += ev.results[i][0]?.transcript || '';
      }
      const cleaned = full.trim();
      if (cleaned) {
        voiceFinalLiveTranscript = cleaned;
        voiceState.liveText = cleaned;
      }
    };
    rec.onerror = () => {};
    rec.start();
    voiceSpeechRec = rec;
  } catch (_) {}
};

const beginVoiceCapture = async (clientX, clientY) => {
  if (voiceState.recording || voiceState.transcribing) return;
  voiceStartClientX = clientX;
  voiceStartClientY = clientY;
  voiceState.recording = true;
  voiceState.transcribing = false;
  voiceState.gestureMode = 'send';
  voiceState.durationSec = 0;
  voiceState.liveText = '';
  voiceFinalLiveTranscript = '';
  voiceChunks = [];
  voiceStartTs = Date.now();
  triggerHaptic('medium');

  voiceDurationTimer = setInterval(() => {
    voiceState.durationSec = Math.max(1, Math.round((Date.now() - voiceStartTs) / 1000));
  }, 300);

  startSpeechRecognitionIfSupported();

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (!voiceState.recording) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    voiceStream = stream;
    startWaveAnimation(stream);
    let opts = {};
    if (typeof MediaRecorder !== 'undefined') {
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) opts = { mimeType: 'audio/webm;codecs=opus' };
      else if (MediaRecorder.isTypeSupported('audio/mp4')) opts = { mimeType: 'audio/mp4' };
      else if (MediaRecorder.isTypeSupported('audio/webm')) opts = { mimeType: 'audio/webm' };
      voiceMediaRecorder = new MediaRecorder(stream, opts);
      voiceMediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) voiceChunks.push(ev.data);
      };
      voiceMediaRecorder.start(200);
    }
  } catch (err) {
    if (!voiceSpeechRec) {
      stopVoiceTimersAndAudio();
      voiceState.recording = false;
      messages.value.push({ role: 'ai', content: '无法访问麦克风，请在浏览器设置中允许麦克风权限后再试~' });
    }
  }
};

const finishVoiceCapture = async (modeOverride = '') => {
  if (!voiceState.recording) return;
  const finalMode = modeOverride || voiceState.gestureMode;
  const elapsedMs = Date.now() - voiceStartTs;
  const liveSnapshot = String(voiceFinalLiveTranscript || voiceState.liveText || '').trim();

  voiceState.recording = false;
  voicePointerId = null;

  // 若用户上滑取消或录音过短且无识别字
  if (finalMode === 'cancel') {
    if (voiceMediaRecorder && voiceMediaRecorder.state !== 'inactive') {
      try { voiceMediaRecorder.stop(); } catch (_) {}
    }
    voiceMediaRecorder = null;
    stopVoiceTimersAndAudio();
    triggerHaptic('light');
    return;
  }

  let audioBlob = null;
  if (voiceMediaRecorder && voiceMediaRecorder.state !== 'inactive') {
    audioBlob = await new Promise((resolve) => {
      const rec = voiceMediaRecorder;
      const mime = rec.mimeType || 'audio/webm';
      rec.onstop = () => {
        resolve(voiceChunks.length ? new Blob(voiceChunks, { type: mime }) : null);
      };
      try { rec.stop(); } catch (_) { resolve(null); }
    });
  }
  voiceMediaRecorder = null;
  stopVoiceTimersAndAudio();

  if (elapsedMs < 350 && !liveSnapshot) {
    return;
  }

  // 优先走后端百度高精度普通话带标点 ASR；若浏览器实时流式结果已经很完整，直接秒上屏并用后端兜底/校准！
  let recognizedText = liveSnapshot;
  if (audioBlob && audioBlob.size > 512 && (!recognizedText || recognizedText.length < 2)) {
    voiceState.transcribing = true;
    try {
      await probeFastestEndpoint();
      const b64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read_err'));
        reader.readAsDataURL(audioBlob);
      });
      const username = localStorage.getItem('wechat_username') || 'oochat_user';
      const resp = await fetch(`${getApiBase()}/api/v3/ai/speech-to-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: b64,
          mimeType: audioBlob.type || 'audio/webm',
          username
        })
      });
      const data = await resp.json();
      if (data && data.success && data.text) {
        recognizedText = String(data.text).trim();
      }
    } catch (_) {
    } finally {
      voiceState.transcribing = false;
    }
  } else if (audioBlob && audioBlob.size > 1024 && recognizedText && !/[，。？！,.?!]$/.test(recognizedText)) {
    // 浏览器原生实时识别无标点时，如果录音较长尝试 1.5s 限时高精度润色，超时立刻用实时字零等待！
    voiceState.transcribing = true;
    try {
      const b64 = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(audioBlob);
      });
      if (b64) {
        const username = localStorage.getItem('wechat_username') || 'oochat_user';
        const resp = await fetch(`${getApiBase()}/api/v3/ai/speech-to-text`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audioBase64: b64, mimeType: audioBlob.type || 'audio/webm', username }),
          signal: AbortSignal.timeout(2200)
        });
        const data = await resp.json();
        if (data && data.success && data.text && String(data.text).trim().length >= 2) {
          recognizedText = String(data.text).trim();
        }
      }
    } catch (_) {
      // 超时则瞬间回退使用浏览器实时识别文本，确保 0 卡顿
    } finally {
      voiceState.transcribing = false;
    }
  }

  if (!recognizedText) return;
  triggerHaptic('medium');

  if (finalMode === 'edit') {
    isVoiceHoldMode.value = false;
    inputText.value = inputText.value ? `${inputText.value} ${recognizedText}` : recognizedText;
    nextTick(() => shipInputRef.value?.focus());
  } else {
    // 松手快速发送给 oo船 Agent
    askQuestion(recognizedText);
  }
};

const toggleVoiceHoldMode = () => {
  if (micDidHoldStart) {
    micDidHoldStart = false;
    return;
  }
  isVoiceHoldMode.value = !isVoiceHoldMode.value;
  if (!isVoiceHoldMode.value) {
    nextTick(() => shipInputRef.value?.focus());
  }
};

const onMicBtnPointerDown = (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  micDidHoldStart = false;
  voicePointerId = e.pointerId;
  const cx = e.clientX;
  const cy = e.clientY;
  clearTimeout(micHoldTimer);
  // 长按麦克风按钮 220ms 直接启动录音（无需先切模式，单手超快！）
  micHoldTimer = setTimeout(() => {
    micDidHoldStart = true;
    try { e.target?.setPointerCapture?.(e.pointerId); } catch (_) {}
    beginVoiceCapture(cx, cy);
  }, 220);
};

const onHoldPillPointerDown = (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  voicePointerId = e.pointerId;
  try { e.currentTarget?.setPointerCapture?.(e.pointerId); } catch (_) {}
  beginVoiceCapture(e.clientX, e.clientY);
};

const onVoicePointerMove = (e) => {
  if (!voiceState.recording || (voicePointerId !== null && e.pointerId !== voicePointerId)) return;
  const dx = e.clientX - voiceStartClientX;
  const dy = e.clientY - voiceStartClientY;
  let nextMode = 'send';
  if (dy < -52) nextMode = 'cancel';
  else if (dx > 52) nextMode = 'edit';
  if (nextMode !== voiceState.gestureMode) {
    voiceState.gestureMode = nextMode;
    triggerHaptic('tick');
  }
};

const onVoicePointerUp = (e) => {
  clearTimeout(micHoldTimer);
  if (!voiceState.recording) return;
  try { e.currentTarget?.releasePointerCapture?.(e.pointerId); } catch (_) {}
  finishVoiceCapture();
};

const onVoicePointerCancel = () => {
  clearTimeout(micHoldTimer);
  if (voiceState.recording) finishVoiceCapture('cancel');
};

const jumpToContactChat = (ct) => {
  closePanel();
  const payload = { id: ct.username, name: ct.name || ct.username, isGroup: String(ct.username || '').startsWith('group_') };
  if (route.path !== '/') {
    router.push({ path: '/', query: { chatWith: ct.username } });
    return;
  }
  window.dispatchEvent(new CustomEvent('oo-ship-open-chat', { detail: payload }));
};

const jumpToChatMessage = (cm) => {
  closePanel();
  const payload = {
    id: cm.sessionId,
    name: cm.sessionName || cm.sessionId,
    isGroup: String(cm.sessionId || '').startsWith('group_')
  };
  if (route.path !== '/') {
    router.push({ path: '/', query: { chatWith: cm.sessionId } });
    return;
  }
  window.dispatchEvent(new CustomEvent('oo-ship-open-chat', { detail: payload }));
};

const jumpToDriveFile = (df) => {
  closePanel();
  if (route.path !== '/') {
    router.push({ path: '/', query: { driveFile: df.relPath } });
    return;
  }
  window.dispatchEvent(new CustomEvent('oo-ship-open-drive', { detail: { relPath: df.relPath } }));
};

const jumpToXhsPost = (xp) => {
  closePanel();
  if (window.location.hostname.startsWith('xhs.') || window.location.pathname.endsWith('/xhs.html') || route.path.startsWith('/xhs')) {
    window.dispatchEvent(new CustomEvent('open-xhs-moment', { detail: { momentId: xp.id } }));
    return;
  }
  window.dispatchEvent(new CustomEvent('oo-ship-open-xhs', { detail: { momentId: xp.id } }));
};

const jumpToMiniProgram = (ap) => {
  closePanel();
  if (route.path !== '/') {
    router.push({ path: '/', query: { openApp: ap.id, appName: ap.name } });
    return;
  }
  window.dispatchEvent(new CustomEvent('oo-ship-open-app', { detail: { id: ap.id, name: ap.name } }));
};

watch(
  () => [
    route.fullPath,
    screenContextState.page,
    screenContextState.pageTitle,
    screenContextState.chatName,
    screenContextState.momentId,
    screenContextState.driveDir
  ],
  () => {
    if (isOpen.value) {
      suggestions.value = buildInstantLocalSuggestions();
      loadDynamicSuggestions();
    }
  }
);
</script>

<style scoped>
/* 长按放射轮盘背景轻遮罩 */
.oo-radial-backdrop {
  position: fixed;
  inset: 0;
  z-index: 999978;
  background: rgba(0, 0, 0, 0.14);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
}

/* 悬浮热气球锚点容器 */
.oo-ship-anchor {
  position: fixed;
  top: 0;
  left: 0;
  width: 56px;
  height: 78px;
  z-index: 999980;
  pointer-events: none;
  will-change: transform;
  transition: transform 0.18s cubic-bezier(0.25, 1, 0.5, 1);
}
.oo-ship-anchor.is-dragging-balloon {
  transition: none !important;
}

/* 1. 主圆球（由全局 liquid-glass.css 统一提供物理液态玻璃光学材质） */
.oo-ship-orb {
  position: relative;
  z-index: 5;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  touch-action: none;
  color: var(--text-primary, #1f2937);
  transition: transform 0.38s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s;
}
.oo-ship-orb * {
  pointer-events: none;
}
.oo-ship-orb.is-radial-active {
  transform: scale(1.06);
}

:global([data-theme="dark"]) .oo-ship-orb {
  color: #f3f4f6;
}

/* 2. 热气球底部吊篮拖动手柄（独立触摸热区，拖动整只热气球到任意位置） */
.oo-balloon-drag-zone {
  position: relative;
  z-index: 6;
  width: 56px;
  height: 28px;
  margin-top: -2px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  pointer-events: auto;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  touch-action: none;
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.oo-balloon-drag-zone:active {
  cursor: grabbing;
  transform: scale(1.08);
}
.oo-balloon-drag-zone.is-hidden {
  opacity: 0;
  pointer-events: none;
}
.balloon-ropes {
  width: 24px;
  height: 5px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 4px;
  pointer-events: none;
}
.rope {
  width: 1px;
  height: 6px;
  background: rgba(255, 255, 255, 0.65);
  box-shadow: 0 0 2px rgba(0, 0, 0, 0.2);
}
.rope-l { transform: rotate(-14deg); }
.rope-r { transform: rotate(14deg); }
.balloon-basket-pill {
  width: 34px;
  height: 14px;
  border-radius: 7px 7px 9px 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  pointer-events: none;
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.14), inset 0 1px 1px rgba(255, 255, 255, 0.95);
}
.basket-dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: rgba(60, 60, 67, 0.5);
}
:global([data-theme="dark"]) .balloon-basket-pill {
  background: rgba(38, 42, 52, 0.5);
  border-color: rgba(255, 255, 255, 0.28);
}
:global([data-theme="dark"]) .basket-dot {
  background: rgba(255, 255, 255, 0.65);
}

/* 放射功能圆圈（参考小红书右上角灵动岛的放大缩小弹簧动效） */
.oo-radial-item {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 52px;
  height: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  visibility: hidden;
  z-index: 4;
  transition: transform 0.34s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.22s ease, visibility 0.22s ease;
  will-change: transform, opacity;
}
.oo-radial-item.is-open {
  pointer-events: auto;
  visibility: visible;
  cursor: pointer;
}
.oo-radial-item.is-hovered {
  z-index: 8;
}
.oo-radial-item.is-dimmed {
  opacity: 0.72 !important;
}

.radial-circle-btn {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-primary, #1f2937);
  transition: transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.18s ease, color 0.18s ease;
}
.oo-radial-item.is-hovered .radial-circle-btn {
  transform: scale(1.1);
  color: var(--theme-color, #007aff);
}
.radial-item-label {
  position: absolute;
  top: 54px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
  padding: 2px 6px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.74);
  backdrop-filter: blur(12px);
  color: #1f2937;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  pointer-events: none;
}
.oo-radial-item.is-hovered .radial-item-label {
  background: rgba(20, 22, 28, 0.85);
  color: #fff;
}

:global([data-theme="dark"]) .radial-circle-btn {
  background: rgba(34, 38, 48, 0.55);
  border-color: rgba(255, 255, 255, 0.26);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45), inset 0 1px 2px rgba(255, 255, 255, 0.22);
  color: #f3f4f6;
}
:global([data-theme="dark"]) .oo-radial-item.is-hovered .radial-circle-btn {
  background: rgba(255, 255, 255, 0.22);
  border-color: rgba(255, 255, 255, 0.6);
  color: #fff;
}
:global([data-theme="dark"]) .radial-item-label {
  background: rgba(28, 32, 42, 0.84);
  color: #f3f4f6;
}

/* 顶部展开半屏液态玻璃面板 */
.oo-ship-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.22);
  z-index: 999985;
}
.oo-ship-panel {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  margin: 0 auto;
  width: 100%;
  max-width: 720px;
  z-index: 999990;
  display: flex;
  flex-direction: column;
  border-radius: 0 0 32px 32px;
  padding-top: var(--safe-top, env(safe-area-inset-top, 0px));
  background: rgba(255, 255, 255, 0.44);
  backdrop-filter: blur(40px) saturate(250%);
  -webkit-backdrop-filter: blur(40px) saturate(250%);
  border: 0.5px solid rgba(255, 255, 255, 0.55);
  border-top: none;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.14), inset 0 1px 2px rgba(255, 255, 255, 0.65);
  color: var(--text-primary, #1f2937);
  overflow: hidden;
  transition: height 0.18s ease-out;
}
.oo-ship-panel.is-resizing {
  transition: none !important;
  user-select: none;
}

:global([data-theme="dark"]) .oo-ship-panel {
  background: rgba(24, 28, 38, 0.72);
  border-color: rgba(255, 255, 255, 0.2);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.55), inset 0 1px 2px rgba(255, 255, 255, 0.18);
  color: #f5f7fa;
}

.ios-haptic-bridge {
  position: fixed;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
  left: -9999px;
  top: -9999px;
  overflow: hidden;
}

.ship-top-bar {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px 48px 8px;
  flex-shrink: 0;
}
.ship-glass-pill-btn {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 6px 12px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.28);
  backdrop-filter: blur(20px) saturate(200%);
  -webkit-backdrop-filter: blur(20px) saturate(200%);
  border: 0.5px solid rgba(255, 255, 255, 0.55);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06), inset 0 1px 1px rgba(255, 255, 255, 0.6);
  color: var(--text-primary, #1f2937);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.ship-glass-pill-btn:active { transform: scale(0.95); }
.ship-left-spacer {
  width: 70px;
  flex-shrink: 0;
}
.ship-title-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}
.ship-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ship-dot-pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--theme-color, #007aff);
  box-shadow: 0 0 8px var(--theme-color, #007aff);
}
.ship-brand {
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.2px;
  text-shadow: 0 1px 6px rgba(255, 255, 255, 0.72);
}
.ship-context-tag {
  font-size: 11px;
  opacity: 0.82;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 190px;
  text-shadow: 0 1px 6px rgba(255, 255, 255, 0.72);
}
:global([data-theme="dark"]) .ship-brand,
:global([data-theme="dark"]) .ship-context-tag {
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.65);
}
.ship-right-btns {
  position: absolute;
  right: 14px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  gap: 6px;
}
.ship-icon-circle {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(15, 23, 42, 0.08);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--text-primary, #333);
}

:global([data-theme="dark"]) .ship-glass-pill-btn,
:global([data-theme="dark"]) .ship-icon-circle {
  background: rgba(38, 43, 55, 0.92);
  border-color: rgba(255, 255, 255, 0.14);
  color: #f5f7fa;
}

.ship-suggestions-strip {
  padding: 2px 14px 8px;
  flex-shrink: 0;
}
.ship-chip-scroll {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 2px;
}
.ship-chip-scroll::-webkit-scrollbar { display: none; }
.ship-suggest-chip {
  flex-shrink: 0;
  padding: 6px 13px;
  border-radius: 18px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
  color: var(--text-primary, #1f2937);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.15s, background 0.15s;
}
.ship-suggest-chip:hover {
  background: #ffffff;
}
.ship-suggest-chip:active { transform: scale(0.96); }

:global([data-theme="dark"]) .ship-suggest-chip {
  background: rgba(36, 41, 52, 0.92);
  border-color: rgba(255, 255, 255, 0.12);
  color: #e5e7eb;
}
:global([data-theme="dark"]) .ship-suggest-chip:hover {
  background: rgba(48, 54, 68, 0.96);
}

.ship-chat-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px 14px 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  -webkit-overflow-scrolling: touch;
}
.ship-welcome-empty {
  text-align: center;
  margin: auto 10px;
  padding: 16px 14px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(15, 23, 42, 0.08);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06);
}
:global([data-theme="dark"]) .ship-welcome-empty {
  background: rgba(34, 39, 50, 0.92);
  border-color: rgba(255, 255, 255, 0.12);
}
.welcome-ship-title { font-size: 14px; font-weight: 700; margin-bottom: 6px; }
.welcome-ship-desc { font-size: 12px; line-height: 1.55; opacity: 0.78; }

.ship-msg-row { display: flex; width: 100%; }
.ship-msg-row.is-user { justify-content: flex-end; }
.ship-msg-row.is-ai { justify-content: flex-start; }

.ship-msg-bubble {
  max-width: 88%;
  padding: 10px 13px;
  border-radius: 18px;
  font-size: 13px;
  line-height: 1.55;
  word-break: break-word;
}
.ship-msg-row.is-user .ship-msg-bubble {
  background: #1f2937;
  color: #fff;
  border-bottom-right-radius: 6px;
}
:global([data-theme="dark"]) .ship-msg-row.is-user .ship-msg-bubble {
  background: rgba(255, 255, 255, 0.22);
  color: #fff;
}
.ship-msg-row.is-ai .ship-msg-bubble {
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(15, 23, 42, 0.07);
  color: #1f2937;
  border-bottom-left-radius: 6px;
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.06);
}
:global([data-theme="dark"]) .ship-msg-row.is-ai .ship-msg-bubble {
  background: rgba(38, 43, 55, 0.94);
  border-color: rgba(255, 255, 255, 0.14);
  color: #f3f4f6;
}

.ship-cards-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}
.ship-jump-card {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 11px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.035);
  border: 0.5px solid rgba(0, 0, 0, 0.09);
  cursor: pointer;
  transition: background 0.15s, transform 0.15s;
}
.ship-jump-card:hover {
  background: rgba(0, 0, 0, 0.065);
}
.ship-jump-card:active {
  transform: scale(0.985);
}
.jump-card-badge {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.07);
  color: #4b5563;
  flex-shrink: 0;
}
.jump-card-info { flex: 1; min-width: 0; }
.jump-card-title { font-size: 12px; font-weight: 600; color: #111827; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.jump-card-sub { font-size: 10px; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.jump-card-go { font-size: 11px; font-weight: 600; color: #4b5563; flex-shrink: 0; }

:global([data-theme="dark"]) .ship-jump-card {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.14);
}
:global([data-theme="dark"]) .jump-card-badge {
  background: rgba(255, 255, 255, 0.12);
  color: #d1d5db;
}
:global([data-theme="dark"]) .jump-card-title { color: #f3f4f6; }
:global([data-theme="dark"]) .jump-card-sub { color: #9ca3af; }
:global([data-theme="dark"]) .jump-card-go { color: #d1d5db; }

.ship-input-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px 4px;
  flex-shrink: 0;
}
.ship-input-pill {
  flex: 1;
  height: 40px;
  border-radius: 20px;
  padding: 0 14px;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.1);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
  display: flex;
  align-items: center;
}
.ship-input-pill input {
  width: 100%;
  border: none;
  background: transparent;
  outline: none;
  font-size: 16px !important;
  line-height: 1.3;
  color: var(--text-primary, #1f2937);
}
:global([data-theme="dark"]) .ship-input-pill {
  background: rgba(34, 39, 50, 0.95);
  border-color: rgba(255, 255, 255, 0.14);
}
:global([data-theme="dark"]) .ship-input-pill input {
  color: #f3f4f6;
}
.ship-send-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: none;
  background: #1f2937;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
}
:global([data-theme="dark"]) .ship-send-btn {
  background: #374151;
  color: #fff;
}
.ship-send-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.ship-resize-handle-area {
  width: 100%;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: ns-resize;
  touch-action: none;
  flex-shrink: 0;
}
.ship-resize-pill-bar {
  width: 44px;
  height: 5px;
  border-radius: 99px;
  background: rgba(60, 60, 67, 0.28);
  transition: width 0.18s ease, background 0.18s ease;
}
.ship-resize-handle-area:active .ship-resize-pill-bar,
.oo-ship-panel.is-resizing .ship-resize-pill-bar {
  width: 64px;
  background: var(--theme-color, #007aff);
}
:global([data-theme="dark"]) .ship-resize-pill-bar {
  background: rgba(255, 255, 255, 0.36);
}

.typing-bubble { display: flex; align-items: center; gap: 4px; }
.typing-bubble .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #6b7280;
  animation: shipBlink 1.2s infinite ease-in-out;
}
.typing-bubble .dot:nth-child(2) { animation-delay: 0.2s; }
.typing-bubble .dot:nth-child(3) { animation-delay: 0.4s; }
@keyframes shipBlink { 0%, 80%, 100% { opacity: 0.25; } 40% { opacity: 1; } }

.ship-drop-enter-active, .ship-drop-leave-active {
  transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.26s ease;
}
.ship-drop-enter-from, .ship-drop-leave-to {
  transform: translateY(-100%);
  opacity: 0;
}
.fade-mask-enter-active, .fade-mask-leave-active { transition: opacity 0.22s ease; }
.fade-mask-enter-from, .fade-mask-leave-to { opacity: 0; }

/* ==================== Agent 多步自主执行轨迹 ==================== */
.agent-steps-box {
  margin-bottom: 9px;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.04);
  border: 0.5px solid rgba(15, 23, 42, 0.08);
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.agent-steps-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 700;
  color: #374151;
}
.agent-steps-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 6px rgba(16, 185, 129, 0.7);
  flex-shrink: 0;
}
.agent-step-row {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 11px;
  line-height: 1.45;
  color: #4b5563;
}
.agent-step-icon {
  flex-shrink: 0;
  font-size: 11px;
}
.agent-step-title {
  font-weight: 600;
  color: #1f2937;
  flex-shrink: 0;
}
.agent-step-detail {
  color: #6b7280;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
:global([data-theme="dark"]) .agent-steps-box {
  background: rgba(255, 255, 255, 0.055);
  border-color: rgba(255, 255, 255, 0.12);
}
:global([data-theme="dark"]) .agent-steps-head {
  color: #e5e7eb;
}
:global([data-theme="dark"]) .agent-step-title {
  color: #f3f4f6;
}
:global([data-theme="dark"]) .agent-step-detail {
  color: #9ca3af;
}

/* ==================== Agent 产出成果卡片（PDF / ZIP / 文档） ==================== */
.agent-artifact-card {
  padding: 10px 11px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(15, 23, 42, 0.1);
  box-shadow: 0 3px 12px rgba(15, 23, 42, 0.06);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.agent-artifact-card.is-pdf {
  border-color: rgba(239, 68, 68, 0.24);
  background: linear-gradient(135deg, rgba(254, 242, 242, 0.85), rgba(255, 255, 255, 0.92));
}
.agent-artifact-card.is-zip {
  border-color: rgba(59, 130, 246, 0.26);
  background: linear-gradient(135deg, rgba(239, 246, 255, 0.85), rgba(255, 255, 255, 0.92));
}
.artifact-main-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.artifact-icon-pill {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: #1f2937;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.4px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 3px 8px rgba(15, 23, 42, 0.18);
}
.agent-artifact-card.is-pdf .artifact-icon-pill {
  background: linear-gradient(135deg, #ef4444, #dc2626);
}
.agent-artifact-card.is-zip .artifact-icon-pill {
  background: linear-gradient(135deg, #3b82f6, #2563eb);
}
.artifact-meta {
  flex: 1;
  min-width: 0;
}
.artifact-name {
  font-size: 12.5px;
  font-weight: 700;
  color: #111827;
  line-height: 1.35;
  word-break: break-all;
}
.artifact-sub {
  margin-top: 2px;
  font-size: 11px;
  color: #6b7280;
}
.artifact-zip-list {
  margin-top: 4px;
  font-size: 10.5px;
  color: #4b5563;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.artifact-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.artifact-btn {
  height: 28px;
  padding: 0 11px;
  border-radius: 99px;
  border: 1px solid rgba(15, 23, 42, 0.12);
  background: rgba(255, 255, 255, 0.92);
  color: #1f2937;
  font-size: 11.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  cursor: pointer;
  transition: transform 0.14s ease, background 0.14s ease;
}
.artifact-btn:active {
  transform: scale(0.95);
}
.artifact-btn.is-primary {
  background: #111827;
  border-color: #111827;
  color: #ffffff;
}
:global([data-theme="dark"]) .agent-artifact-card {
  background: rgba(30, 36, 48, 0.92);
  border-color: rgba(255, 255, 255, 0.14);
}
:global([data-theme="dark"]) .agent-artifact-card.is-pdf {
  background: linear-gradient(135deg, rgba(127, 29, 29, 0.28), rgba(30, 36, 48, 0.94));
  border-color: rgba(248, 113, 113, 0.28);
}
:global([data-theme="dark"]) .agent-artifact-card.is-zip {
  background: linear-gradient(135deg, rgba(30, 58, 138, 0.3), rgba(30, 36, 48, 0.94));
  border-color: rgba(96, 165, 250, 0.28);
}
:global([data-theme="dark"]) .artifact-name {
  color: #f9fafb;
}
:global([data-theme="dark"]) .artifact-sub,
:global([data-theme="dark"]) .artifact-zip-list {
  color: #9ca3af;
}
:global([data-theme="dark"]) .artifact-btn {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.16);
  color: #f3f4f6;
}
:global([data-theme="dark"]) .artifact-btn.is-primary {
  background: #3b82f6;
  border-color: #3b82f6;
  color: #ffffff;
}

/* ==================== 豆包同款长按语音浮层与输入胶囊 ==================== */
.ship-voice-hud {
  margin: 0 14px 6px;
  padding: 10px 14px;
  border-radius: 18px;
  background: rgba(17, 24, 39, 0.9);
  color: #ffffff;
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.26);
  border: 1px solid rgba(255, 255, 255, 0.14);
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex-shrink: 0;
  transition: background 0.18s ease, border-color 0.18s ease;
}
.ship-voice-hud.is-cancel {
  background: rgba(220, 38, 38, 0.92);
  border-color: rgba(254, 202, 202, 0.4);
}
.ship-voice-hud.is-edit {
  background: rgba(37, 99, 235, 0.92);
  border-color: rgba(191, 219, 254, 0.45);
}
.voice-hud-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.voice-hud-status {
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.2px;
}
.voice-wave-bars {
  display: flex;
  align-items: center;
  gap: 3px;
  height: 26px;
}
.voice-wave-bar {
  width: 3px;
  min-height: 5px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.92);
  transition: height 0.08s linear;
}
.voice-live-preview {
  font-size: 13px;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.96);
  background: rgba(255, 255, 255, 0.12);
  border-radius: 10px;
  padding: 6px 10px;
  max-height: 70px;
  overflow-y: auto;
  word-break: break-word;
}
.voice-hud-hints {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.72);
}
.voice-hud-hints .active {
  color: #ffffff;
  font-weight: 800;
}

.ship-voice-toggle-btn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1px solid rgba(15, 23, 42, 0.1);
  background: rgba(255, 255, 255, 0.94);
  color: #1f2937;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
  transition: transform 0.14s ease, background 0.16s ease, color 0.16s ease;
}
.ship-voice-toggle-btn:active {
  transform: scale(0.92);
}
.ship-voice-toggle-btn.active {
  background: #111827;
  color: #ffffff;
  border-color: #111827;
}
:global([data-theme="dark"]) .ship-voice-toggle-btn {
  background: rgba(34, 39, 50, 0.95);
  border-color: rgba(255, 255, 255, 0.14);
  color: #f3f4f6;
}
:global([data-theme="dark"]) .ship-voice-toggle-btn.active {
  background: #3b82f6;
  border-color: #3b82f6;
  color: #ffffff;
}

.ship-hold-voice-pill {
  flex: 1;
  min-width: 0;
  height: 40px;
  border-radius: 20px;
  padding: 0 12px;
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid rgba(15, 23, 42, 0.12);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
  color: #1f2937;
  font-size: 13.5px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  transition: transform 0.12s ease, background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}
.ship-hold-voice-pill.is-recording {
  background: #111827;
  border-color: #111827;
  color: #ffffff;
  transform: scale(0.985);
}
.ship-hold-voice-pill.is-cancel {
  background: #dc2626;
  border-color: #dc2626;
  color: #ffffff;
}
:global([data-theme="dark"]) .ship-hold-voice-pill {
  background: rgba(34, 39, 50, 0.95);
  border-color: rgba(255, 255, 255, 0.16);
  color: #f3f4f6;
}
:global([data-theme="dark"]) .ship-hold-voice-pill.is-recording {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}
:global([data-theme="dark"]) .ship-hold-voice-pill.is-cancel {
  background: #dc2626;
  border-color: #dc2626;
  color: #ffffff;
}
</style>
