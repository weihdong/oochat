<template>
  <div class="message-row" :class="{ 'is-me': isMe, 'is-continuous': !isFirst, 'system-row': msg.type && msg.type.includes('system') }">
    
    <div v-if="msg.type && (msg.type.includes('system') || msg.type === 'nudge')" class="system-msg-container">
    <div class="system-bubble">
        <span v-if="msg.type === 'nudge'" style="color:#ff2442;">⚡ </span>
        {{ msg.content === '撤回了一条消息' ? `"${isMe ? '你' : msg.sender_nickname || msg.sender}" 撤回了一条消息` : msg.content }}
    </div>
    </div>

    <!-- 好友共同养成 3D 精灵 @唤醒专属回复气泡 -->
    <div v-else-if="msg.type === 'sprite_reply'" class="sprite-reply-row">
      <div class="sprite-reply-card" @click.stop="$emit('open-sprite')">
        <div class="sprite-reply-head">
          <span class="sprite-reply-avatar">{{ spriteReplyData.emoji || '✨' }}</span>
          <span class="sprite-reply-name">{{ spriteReplyData.spriteName || '共同精灵' }}</span>
          <span class="sprite-reply-tag">好友共养精灵</span>
        </div>
        <div class="sprite-reply-body">{{ spriteReplyData.text }}</div>
      </div>
    </div>

    <template v-else>
      <Transition name="fade-down">
        <div class="msg-time-pop" v-if="showTime || isTimeForced">
          {{ formatAccurateTime(msg.isImageGroup ? msg.images[msg.images.length-1].created_at : msg.created_at) }}
        </div>
      </Transition>

      <div class="msg-content-area" :class="{ 'has-group-avatar': isGroup && !isMe }">
        <!-- 群聊对方消息左侧头像（首条展示头像，连续消息占位对齐） -->
        <div v-if="isGroup && !isMe" class="group-sender-avatar-col">
          <div
            v-if="isFirst"
            class="group-sender-avatar bounce-active"
            :style="senderAvatarStyle"
            :title="senderDisplayName"
            @click.stop="$emit('open-profile', msg.sender)"
          >
            <span v-if="!senderAvatarUrl">{{ senderInitial }}</span>
          </div>
          <div v-else class="group-avatar-spacer" aria-hidden="true"></div>
        </div>

        <div class="tg-bubble-wrapper" 
             :class="{ 'has-table': hasMarkdownTable }"
             @click="toggleTime"
             @touchstart="onTouchStart" @touchmove="onTouchMove" @touchend="onTouchEnd" @touchcancel="onTouchEnd"
             @mousedown="onMouseDown" @mousemove="onMouseMove" @mouseup="onMouseUp" @mouseleave="onMouseUp"
             @contextmenu.prevent="onContextMenu($event, msg)">

          <!-- 群聊对方消息上方展示发送者昵称 -->
          <div
            v-if="isGroup && !isMe && isFirst"
            class="group-sender-name"
            @click.stop="$emit('open-profile', msg.sender)"
          >
            {{ senderDisplayName }}
          </div>
             
          <div class="tg-bubble" 
               :class="[
                 isMe ? 'bubble-me' : 'bubble-other',
                 { 'first-msg': isFirst, 'last-msg': isLast, 'middle-msg': !isFirst && !isLast },
                 {
                   'is-sticker': msg.type === 'sticker' || isPureEmojiOnly,
                   'is-image': checkIsImage(msg) || msg.isImageGroup || checkIsVideo(msg),
                   'is-file': (msg.type === 'file' && !checkIsImage(msg) && !checkIsVideo(msg)) || isForwardedMoment || isMailNotify,
                   'is-card-bubble': isCardBubble
                 }
               ]">
               
            <div class="quote-display-box" v-if="parsedContent.quote">
              <div class="quote-sender">{{ parsedContent.quote.sender }}:</div>
              <div class="quote-text">{{ parsedContent.quote.content }}</div>
            </div>

            <!-- 高清动态表情包贴纸 / 大号 Emoji -->
            <div v-if="msg.type === 'sticker' && stickerData" class="sticker-bubble-box" :class="'anim-' + (stickerData.anim || 'pop')" @click.stop="handleStickerClick" @contextmenu.prevent="onContextMenu($event, msg)">
              <div v-if="stickerData.kind === 'big_emoji'" class="big-emoji-sticker" :class="{ 'is-bouncing': stickerBouncing }">{{ stickerData.emoji }}</div>
              <img
                v-else
                :src="stickerData.kind === 'custom' ? getFileUrl(stickerData.url) : stickerData.url"
                :alt="stickerData.label || '表情包'"
                class="sticker-bubble-img"
                :class="{ 'is-custom': stickerData.kind === 'custom', 'is-bouncing': stickerBouncing }"
                draggable="false"
                loading="lazy"
                decoding="async"
              />
            </div>

            <div class="text-content" :class="{ 'pure-emoji-text': isPureEmojiOnly }" v-else-if="msg.type === 'text' && !isForwardedMoment && !isMailNotify" v-html="formatMessageText(parsedContent.text)" @click="handleTextClick"></div>

            <!-- oo邮箱新邮件实时提醒卡片（点击免密打开 ooMail 小程序直接回复） -->
            <div class="oo-mail-notify-card bounce-active" v-if="isMailNotify" @click.stop="handleOpenMailCard">
              <div class="mail-card-top">
                <span class="mail-card-pill">oo邮箱 · 新邮件</span>
                <span class="mail-card-from">{{ mailNotifyData.fromName || mailNotifyData.fromEmail }}</span>
              </div>
              <div class="mail-card-subject">{{ mailNotifyData.subject || '(无主题)' }}</div>
              <div class="mail-card-snippet" v-if="mailNotifyData.snippet">{{ mailNotifyData.snippet }}</div>
              <div class="mail-card-footer">
                <span class="mail-card-to">收件：{{ mailNotifyData.toEmail }}</span>
                <span class="mail-card-cta">免密打开回复 →</span>
              </div>
            </div>
            
            <!-- 校园动态/失物招领/闲置交易直达卡片 -->
            <div class="moment-rec-container" v-if="parsedMoments.length > 0">
              <div 
                class="moment-rec-card bounce-active" 
                v-for="m in parsedMoments" 
                :key="m.id"
                @click.stop="$emit('open-moment', m.id)"
              >
                <div class="moment-rec-icon-wrapper">
                  <span class="moment-rec-tag" :class="{ 'product-tag': m.isProduct }">
                    {{ m.isProduct ? '闲置交易' : '失物招领' }}
                  </span>
                </div>
                <div class="moment-rec-details">
                  <div class="moment-rec-title">{{ m.isProduct ? '校园闲置' : '校园动态' }} #{{ m.id }}</div>
                  <div class="moment-rec-sub">{{ m.isProduct ? '点击查看闲置交易详情与价格' : '点击查看失物招领详情与照片' }}</div>
                </div>
                <div class="moment-rec-btn">
                  <span>{{ m.isProduct ? '买闲置' : '查看' }}</span>
                  <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="9 18 15 12 9 6"></polyline></svg>
                </div>
              </div>
            </div>

            <!-- 小程序推荐快捷卡片 / 按钮 -->
            <div class="mp-rec-container" v-if="parsedApps.length > 0">
              <div 
                class="mp-rec-card bounce-active" 
                v-for="app in parsedApps" 
                :key="app.id"
                @click.stop="handleClickApp(app)"
              >
                <div class="mp-rec-icon-wrapper">
                  <span class="mp-rec-tag">小程序</span>
                </div>
                <div class="mp-rec-details">
                  <div class="mp-rec-title">{{ app.name }}</div>
                  <div class="mp-rec-sub">点击立即在工作台打开</div>
                </div>
                <div class="mp-rec-btn">
                  <span>打开</span>
                  <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="9 18 15 12 9 6"></polyline></svg>
                </div>
              </div>
            </div>
            
            <div class="apple-share-card forward-moment-card" v-else-if="isForwardedMoment" @click.stop="$emit('click-forward', msg)">
               <div class="apple-share-card-body">
                 <div class="apple-share-icon">
                    <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"></circle><polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="currentColor" stroke="none"></polygon></svg>
                 </div>
                 <div class="apple-share-details">
                    <span class="apple-share-title">{{ forwardMomentData.text }}</span>
                 </div>
               </div>
               <div class="apple-share-footer">
                 <span class="apple-share-source">ooChat 动态 · {{ forwardMomentData.author }}</span>
                 <span class="apple-share-time" v-if="showTime || isTimeForced">{{ formatAccurateTime(msg.created_at) }}</span>
               </div>
            </div>

            <div class="translate-text" v-if="msg.translated_text">
               <div class="t-line"></div>
               <span class="t-label">译</span> <span class="t-content">{{ msg.translated_text }}</span>
            </div>

            <div v-if="msg.isImageGroup" class="image-grid" :class="'grid-' + Math.min(msg.images.length, 4)">
                <div v-for="imgMsg in msg.images" :key="imgMsg.id || imgMsg.client_id" class="grid-media-wrapper">
                    <img :src="getBubbleThumbUrl(imgMsg.content)" 
                         loading="lazy" decoding="async"
                         class="grid-media" 
                         @error="handleImageError(imgMsg.content)"
                         @click.stop="$emit('click-image', imgMsg)" 
                         @contextmenu.prevent.stop="onContextMenu($event, imgMsg)" />
                    <div v-if="imageErrors[imgMsg.content]" 
                         class="image-retry-overlay-small" 
                         @click.stop="handleImageRetryClick(imgMsg.content, imgMsg)">
                        <span class="small-err-icon">⚠️</span>
                    </div>
                </div>
            </div>

            <div v-else-if="checkIsImage(msg)" class="single-image-wrapper">
                <img :src="getBubbleThumbUrl(msg.content)" 
                     loading="lazy" decoding="async"
                     class="preview-media" 
                     @error="handleImageError(msg.content)"
                     @click.stop="$emit('click-image', msg)" />
                <div v-if="imageErrors[msg.content]" 
                     class="image-retry-overlay" 
                     @click.stop="handleImageRetryClick(msg.content, msg)">
                    <span class="retry-icon">⚠️</span>
                    <span class="retry-text">图片加载失败，点击重试</span>
                </div>
            </div>

            <div v-else-if="checkIsVideo(msg)" class="single-video-wrapper" @click.stop="$emit('click-file', msg)">
                <video :src="getRetryFileUrl(msg.content) + '#t=0.05'" 
                       class="preview-media" 
                       preload="metadata"
                       muted playsinline />
                <div class="bubble-video-play-badge">
                  <svg viewBox="0 0 24 24" fill="#fff" width="22" height="22"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>
                </div>
            </div>

            <div class="apple-file-card" v-else-if="msg.type === 'file'" @click.stop="$emit('click-file', msg)">
               <div class="apple-file-icon" :style="{ backgroundColor: fileIconMeta.bg, color: fileIconMeta.color }">
                 <svg v-if="fileIconMeta.kind === 'archive'" viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round">
                   <path d="M21 8v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8"></path>
                   <path d="M1 3h22v5H1z"></path>
                   <path d="M10 12h4"></path>
                 </svg>
                 <svg v-else-if="fileIconMeta.kind === 'audio'" viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round">
                   <path d="M9 18V5l12-2v13"></path>
                   <circle cx="6" cy="18" r="3"></circle>
                   <circle cx="18" cy="16" r="3"></circle>
                 </svg>
                 <svg v-else-if="fileIconMeta.kind === 'sheet'" viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round">
                   <rect x="3" y="3" width="18" height="18" rx="3"></rect>
                   <line x1="3" y1="9" x2="21" y2="9"></line>
                   <line x1="3" y1="15" x2="21" y2="15"></line>
                   <line x1="9" y1="3" x2="9" y2="21"></line>
                 </svg>
                 <svg v-else-if="fileIconMeta.kind === 'slide'" viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round">
                   <rect x="2" y="4" width="20" height="13" rx="2.5"></rect>
                   <line x1="8" y1="21" x2="16" y2="21"></line>
                   <line x1="12" y1="17" x2="12" y2="21"></line>
                 </svg>
                 <svg v-else-if="fileIconMeta.kind === 'code'" viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">
                   <polyline points="16 18 22 12 16 6"></polyline>
                   <polyline points="8 6 2 12 8 18"></polyline>
                 </svg>
                 <svg v-else viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round">
                   <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                   <polyline points="14 2 14 8 20 8"></polyline>
                   <line x1="8" y1="13" x2="16" y2="13"></line>
                   <line x1="8" y1="17" x2="13" y2="17"></line>
                 </svg>
                 <span class="apple-file-ext">{{ fileIconMeta.badge }}</span>
               </div>
               <div class="apple-file-details">
                  <span class="apple-file-name">{{ msg.file_name || msg.fileName || '未知文件' }}</span>
                  <span class="apple-file-meta">
                    {{ displayFileSize || fileIconMeta.label }}
                    <template v-if="showTime || isTimeForced"> · {{ formatAccurateTime(msg.created_at) }}</template>
                  </span>
               </div>
            </div>

            <div class="tg-audio-box" v-else-if="msg.type === 'audio'" @click.stop="$emit('play-audio', msg)">
              <template v-if="!isMe">
                <div class="audio-wave-icon" :class="{ 'playing': isPlayingAudio }">
                  <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M11 5L6 9H2v6h4l5 4V5z"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" class="wave-lines"></path></svg>
                </div>
                <span class="audio-duration">{{ msg.file_name || '1"' }}</span>
              </template>
              <template v-else>
                <span class="audio-duration">{{ msg.file_name || '1"' }}</span>
                <div class="audio-wave-icon right-wave" :class="{ 'playing': isPlayingAudio }">
                  <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M11 5L6 9H2v6h4l5 4V5z"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" class="wave-lines"></path></svg>
                </div>
              </template>
            </div>
            <div class="voice-text-box" v-if="msg.voice_text"><span class="t-label">文</span> {{ msg.voice_text }}</div>

            <div class="tg-location-box" v-else-if="msg.type === 'location'" @click.stop="$emit('click-location', msg.content)">
               <div class="loc-title">{{ parseLocation(msg.content).address }}</div>
               <div class="loc-map-placeholder">📍 查看地图</div>
            </div>

            <div class="tg-redpacket-box" v-else-if="msg.type === 'redpacket'" @click.stop="$emit('click-redpacket', msg)" style="display: flex; align-items: center; background: #ff7b24; color: white; border-radius: 12px; padding: 12px; gap: 10px;">
               <div class="rp-icon" style="background: rgba(255,255,255,0.2); border-radius: 8px; padding: 8px;">
                  <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none"><rect x="4" y="6" width="16" height="14" rx="2" ry="2"></rect><path d="M8 10h8M12 10v4"></path></svg>
               </div>
               <div class="rp-content" style="display: flex; flex-direction: column;">
                  <div class="rp-title" style="font-weight: bold;">OO币红包</div>
                  <div class="rp-desc" style="font-size: 0.85rem; opacity: 0.9;" v-if="parsedContent && parsedContent.amount">
                     {{ parsedContent.amount }} OO币 <span v-if="parsedContent.status === 'opened'" style="background: rgba(0,0,0,0.1); padding: 2px 6px; border-radius: 4px; margin-left: 4px; font-size: 0.75rem;">已领取</span>
                  </div>
               </div>
            </div>

          </div>
        </div>

        <div class="msg-status-out" v-if="isMe">
          <span v-if="msg.status === 'failed'" class="failed-icon" @click.stop="$emit('failed-click', msg.errorMsg)">❗</span>
          <template v-else-if="!isGroup && globalShowRead">
            <svg v-if="msg.is_read || (msg.isImageGroup && msg.images.every(i => i.is_read))" class="read-check is-read" viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline><path d="M20 12l-7 7"></path>
            </svg>
            <svg v-else class="read-check unread" viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </template>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue';
import { socket } from '../utils/socket';
import { resolveThumbUrl } from '../utils/endpoint';
import { parseStickerPayload } from '../utils/stickerCatalog';
import {
  getAppleFileIconMeta,
  formatFileBytes,
  getCachedFileSize,
  rememberFileSize,
  resolveRemoteFileSize
} from '../utils/fileIconMeta';

const props = defineProps({
  msg: { type: Object, required: true },
  isMe: { type: Boolean, required: true },
  isGroup: { type: Boolean, default: false },
  isFirst: { type: Boolean, default: true }, 
  isLast: { type: Boolean, default: true },  
  globalShowRead: { type: Boolean, default: true }, 
  playingAudioId: { type: [String, Number], default: null },
  getFileUrl: { type: Function, required: true },
  currentUserInfo: { type: Object, default: () => ({}) },
  toggledTimeIds: { type: Set, default: () => new Set() } 
});

// 新增了 click-forward、open-app 与 open-moment 事件
const mailNotifyData = computed(() => {
  if (props.msg?.type !== 'text' || typeof props.msg?.content !== 'string') return null;
  const raw = props.msg.content.trim();
  if (!raw.startsWith('{') || !raw.includes('"isMailNotify"')) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && parsed.isMailNotify ? parsed : null;
  } catch (_) {
    return null;
  }
});

const isMailNotify = computed(() => !!mailNotifyData.value);

const handleOpenMailCard = () => {
  emit('open-app', {
    id: 'app_oomail',
    name: 'ooMail邮箱',
    emailId: mailNotifyData.value?.emailId || ''
  });
};

const emit = defineEmits(['contextmenu', 'click-image', 'click-file', 'click-location', 'play-audio', 'failed-click', 'click-forward', 'click-image-retry', 'click-redpacket', 'open-app', 'open-moment', 'open-link', 'open-sprite', 'open-profile']);

// 群聊发送者头像与昵称解析（兼容缓存兜底）
const cachedSenderProfile = computed(() => {
  const sender = props.msg?.sender;
  if (!sender || !props.isGroup || props.isMe) return null;
  try {
    const raw = localStorage.getItem(`profile_cache_${sender}`);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
});

const senderDisplayName = computed(() => {
  return props.msg?.sender_nickname || cachedSenderProfile.value?.nickname || props.msg?.sender || '群成员';
});

const senderAvatarUrl = computed(() => {
  const raw = props.msg?.sender_avatar || cachedSenderProfile.value?.avatar || '';
  return raw ? props.getFileUrl(raw) : '';
});

const senderInitial = computed(() => {
  const name = String(senderDisplayName.value || 'U').trim();
  return name.charAt(0).toUpperCase();
});

const senderAvatarColor = computed(() => {
  const palette = ['#007aff', '#34c759', '#ff9500', '#af52de', '#ff2d55', '#5856d6', '#30b0c7', '#5ac8fa'];
  const key = String(props.msg?.sender || 'u');
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
});

const senderAvatarStyle = computed(() => {
  if (senderAvatarUrl.value) {
    return {
      backgroundImage: `url(${senderAvatarUrl.value})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundColor: '#d1d1d6'
    };
  }
  return { backgroundColor: senderAvatarColor.value };
});

// 表情包贴纸解析与 Q 弹交互
const stickerData = computed(() => {
  if (props.msg?.type !== 'sticker') return null;
  return parseStickerPayload(props.msg.content);
});
const stickerBouncing = ref(false);
let didLongPressBubble = false;
const triggerStickerBounce = () => {
  stickerBouncing.value = false;
  requestAnimationFrame(() => {
    stickerBouncing.value = true;
    setTimeout(() => { stickerBouncing.value = false; }, 520);
  });
};
const handleStickerClick = () => {
  if (didLongPressBubble) {
    didLongPressBubble = false;
    return;
  }
  triggerStickerBounce();
};

// 精灵回复卡片数据解析
const spriteReplyData = computed(() => {
  if (props.msg?.type !== 'sprite_reply') return { spriteName: '共同精灵', emoji: '✨', text: '' };
  const raw = String(props.msg.content || '');
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      return {
        spriteName: parsed.spriteName || '共同精灵',
        spriteId: parsed.spriteId || '',
        emoji: parsed.emoji || '✨',
        text: parsed.text || raw
      };
    } catch (_) {}
  }
  return { spriteName: '共同精灵', emoji: '✨', text: raw };
});

// 1~3 个纯 Emoji 文本自动升级为大号无框表情呈现
const isPureEmojiOnly = computed(() => {
  if (props.msg?.type !== 'text' || isForwardedMoment.value || isMailNotify.value) return false;
  if (parsedContent.value?.quote) return false;
  const txt = String(parsedContent.value?.text || '').trim();
  if (!txt || txt.length > 12) return false;
  const stripped = txt.replace(/\s+/g, '');
  if (!stripped) return false;
  // 检测是否完全由 Emoji 组成且最多 3 个
  try {
    const segs = Array.from(stripped);
    if (segs.length > 6) return false;
    return /^(?:\p{Extended_Pictographic}|\uFE0F|\u200D){1,8}$/u.test(stripped);
  } catch (_) {
    return false;
  }
});

const showTime = ref(false);
let pressTimer = null; let touchStartX = 0; let touchStartY = 0;

const isPlayingAudio = computed(() => props.playingAudioId === (props.msg.id || props.msg.client_id));
const isTimeForced = computed(() => props.toggledTimeIds.has(props.msg.id || props.msg.client_id));

// 解析并提取文本中推荐的小程序 [APP:appId:小程序名]
const parsedApps = computed(() => {
  if (props.msg.type !== 'text' || !props.msg.content) return [];
  const raw = typeof props.msg.content === 'string' ? props.msg.content : '';
  const regex = /\[APP:(app_[a-zA-Z0-9_-]+):([^\]]+)\]/g;
  const list = [];
  let match;
  while ((match = regex.exec(raw)) !== null) {
    list.push({
      id: match[1],
      name: match[2].trim()
    });
  }
  return list;
});

const hasMarkdownTable = computed(() => {
  const content = props.msg && typeof props.msg.content === 'string' ? props.msg.content : '';
  return content.includes('|') && content.includes('\n');
});

// 推荐小程序静默预加载 profile 到本地缓存，确保用户点击时 0 毫秒呈现，杜绝白屏与未配置提示
watch(parsedApps, (apps) => {
  if (!apps || !apps.length) return;
  apps.forEach(app => {
    if (!localStorage.getItem(`profile_cache_${app.id}`)) {
      socket.emit('get_profile', app.id, (res) => {
        if (res && (res.location || res.url || res.content)) {
          localStorage.setItem(`profile_cache_${app.id}`, JSON.stringify(res));
        }
      });
    }
  });
}, { immediate: true });

function handleClickApp(app) {
  let cachedUrl = '';
  try {
    const cached = JSON.parse(localStorage.getItem(`profile_cache_${app.id}`) || '{}');
    cachedUrl = cached.location || cached.url || cached.content || '';
  } catch(e) {}
  emit('open-app', { id: app.id, name: app.name, url: cachedUrl, isGroup: false });
}

// 解析并提取文本中的失物招领/校园动态/闲置交易 [MOMENT:momentId:按钮文字]
const parsedMoments = computed(() => {
  if (props.msg.type !== 'text' || !props.msg.content) return [];
  const raw = typeof props.msg.content === 'string' ? props.msg.content : '';
  const regex = /\[MOMENT:([0-9]+):([^\]]+)\]/g;
  const list = [];
  let match;
  while ((match = regex.exec(raw)) !== null) {
    if (!list.some(item => item.id === match[1])) {
      const btnText = match[2].trim();
      const isProduct = btnText.includes('商品') || btnText.includes('闲置') || btnText.includes('买') || raw.includes('闲置') || raw.includes('在售') || raw.includes('二手') || raw.includes('价格') || raw.includes('￥');
      list.push({
        id: match[1],
        name: btnText,
        isProduct
      });
    }
  }
  return list;
});

// 🌟 新增判断：拦截带 "[动态分享]" 的纯文本消息
const isForwardedMoment = computed(() => {
  if (props.msg.type !== 'text' || typeof props.msg.content !== 'string') return false;
  if (props.msg.content.startsWith('[动态分享]')) return true;
  if (props.msg.content.startsWith('{"isMomentForward":true')) return true;
  return false;
});

const forwardMomentData = computed(() => {
  if (!isForwardedMoment.value) return null;
  if (props.msg.content.startsWith('{')) {
      try {
          const parsed = JSON.parse(props.msg.content);
          return { author: parsed.author, text: parsed.text };
      } catch (e) {}
  }
  // 兼容旧版
  const match = props.msg.content.match(/\[动态分享\] (.*?) 的内容：\n([\s\S]*)/);
  if (match) {
    return { author: match[1], text: match[2] };
  }
  return { author: '好友', text: props.msg.content };
});

const parsedContent = computed(() => {
  if (!props.msg.content || typeof props.msg.content !== 'string') return { text: String(props.msg.content || '') };
  if (props.msg.content.startsWith('{') && props.msg.content.includes('"quote"')) { try { const parsed = JSON.parse(props.msg.content); if (parsed.quote && parsed.text !== undefined) return parsed; } catch(e){} }
  return { text: props.msg.content };
});

const checkIsImage = (msg) => {
  if (msg.type === 'image') return true;
  const fName = msg.file_name || msg.fileName || '';
  if (msg.type === 'file' && fName) return /\.(jpeg|jpg|gif|png|webp|bmp)$/i.test(fName.toLowerCase());
  return msg.type === 'file' && msg.content && /\.(jpeg|jpg|gif|png|webp|bmp)(\?|$)/i.test(msg.content.toLowerCase());
};

const checkIsVideo = (msg) => {
  if (msg.type === 'video') return true;
  const fName = msg.file_name || msg.fileName || '';
  const url = msg.content || '';
  return /\.(mp4|webm|mov|mkv|m3u8)$/i.test(fName) || /\.(mp4|webm|mov|mkv|m3u8)(\?|$)/i.test(url);
};

const fileIconMeta = computed(() => getAppleFileIconMeta(props.msg?.file_name || props.msg?.fileName || ''));

const resolvedRemoteSize = ref('');

const normalizeRawSize = (raw) => {
  if (raw === null || raw === undefined || raw === '') return '';
  if (typeof raw === 'number') return formatFileBytes(raw);
  const str = String(raw).trim();
  if (/^\d+$/.test(str)) return formatFileBytes(Number(str));
  return str;
};

const displayFileSize = computed(() => {
  const direct = normalizeRawSize(props.msg?.file_size ?? props.msg?.fileSize ?? props.msg?.size);
  if (direct) return direct;
  const fullUrl = props.msg?.content ? props.getFileUrl(props.msg.content) : '';
  return resolvedRemoteSize.value || getCachedFileSize(fullUrl) || '';
});

watch(
  () => [props.msg?.type, props.msg?.content, props.msg?.file_size, props.msg?.fileSize],
  async () => {
    if (props.msg?.type !== 'file' || checkIsImage(props.msg) || checkIsVideo(props.msg)) return;
    const fullUrl = props.msg?.content ? props.getFileUrl(props.msg.content) : '';
    const direct = normalizeRawSize(props.msg?.file_size ?? props.msg?.fileSize ?? props.msg?.size);
    if (direct) {
      if (fullUrl) rememberFileSize(fullUrl, direct);
      return;
    }
    if (!fullUrl) return;
    const cached = getCachedFileSize(fullUrl);
    if (cached) {
      resolvedRemoteSize.value = cached;
      return;
    }
    const fetched = await resolveRemoteFileSize(fullUrl);
    if (fetched) resolvedRemoteSize.value = fetched;
  },
  { immediate: true }
);

const isCardBubble = computed(() => {
  if (props.msg?.type === 'file' && !checkIsImage(props.msg) && !checkIsVideo(props.msg)) return true;
  if (isForwardedMoment.value || isMailNotify.value) return true;
  if (parsedMoments.value.length > 0 || parsedApps.value.length > 0) return true;
  return false;
});

const getFileIcon = (filename) => {
  if (!filename) return '📄'; const ext = filename.split('.').pop().toLowerCase();
  if (['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'pdf'].includes(ext)) return '📄';
  if (['zip', 'rar', '7z', 'tar'].includes(ext)) return '🗜️'; return '📁';
};

const parseLocation = (content) => { try { return JSON.parse(content); } catch(e) { return { name: content, address: '位置信息' }; } };

const formatAccurateTime = (timeStr) => {
  if(!timeStr) return ''; let d = new Date(timeStr.endsWith('Z') ? timeStr : timeStr.replace(' ', 'T') + 'Z'); 
  if (isNaN(d.getTime())) d = new Date(); const pad = n => n.toString().padStart(2, '0'); 
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const renderMarkdownTable = (text) => {
  const lines = text.split('\n');
  let inTable = false;
  let tableHtml = '';
  const resultLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('|') && line.endsWith('|')) {
      if (/^\|[-:\s|]+\|$/.test(line)) {
        continue;
      }
      const rawCells = line.split('|').slice(1, -1);
      const cells = rawCells.map(c => c.trim());
      if (!inTable) {
        inTable = true;
        tableHtml = '<div class="tg-table-wrapper"><table class="tg-md-table"><thead><tr>';
        cells.forEach(c => {
          tableHtml += `<th>${c}</th>`;
        });
        tableHtml += '</tr></thead><tbody>';
      } else {
        tableHtml += '<tr>';
        cells.forEach(c => {
          let cellContent = c.replace(/\[MOMENT:([0-9]+):([^\]]+)\]/g, (match, mId, mTitle) => {
            return `<button class="inline-moment-btn bounce-active" data-moment-id="${mId}">🔍 ${mTitle}</button>`;
          });
          tableHtml += `<td>${cellContent}</td>`;
        });
        tableHtml += '</tr>';
      }
    } else {
      if (inTable) {
        tableHtml += '</tbody></table></div>';
        resultLines.push(tableHtml);
        inTable = false;
        tableHtml = '';
      }
      resultLines.push(line);
    }
  }
  if (inTable) {
    tableHtml += '</tbody></table></div>';
    resultLines.push(tableHtml);
  }
  return resultLines.join('\n');
};

const formatMessageText = (text) => {
  if (!text) return '';
  // 1. 过滤小程序推荐标签，由下方卡片渲染
  let cleanText = text.replace(/\[APP:app_[a-zA-Z0-9_-]+:[^\]]+\]/g, '').trim();

  // 2. 如果包含 Markdown 表格结构，格式化渲染为表格
  if (cleanText.includes('|') && cleanText.includes('\n')) {
    cleanText = renderMarkdownTable(cleanText);
  }

  // 3. 将其余独立的 [MOMENT:id:text] 渲染为内联按钮
  cleanText = cleanText.replace(/\[MOMENT:([0-9]+):([^\]]+)\]/g, (match, mId, mTitle) => {
    return `<button class="inline-moment-btn bounce-active" data-moment-id="${mId}">🔍 ${mTitle}</button>`;
  });

  // 4. 自动识别网页链接 (http/https/www) 并渲染为原地可点击内嵌浏览链接（避开已生成的 HTML 标签属性）
  cleanText = cleanText.replace(
    /(<[^>]+>)|((?:https?:\/\/|www\.)[^\s<>"'`，。！？；：、（）【】《》]+)/gi,
    (full, htmlTag, rawUrl) => {
      if (htmlTag) return htmlTag;
      if (!rawUrl) return full;
      let url = rawUrl;
      let trailing = '';
      while (/[),.;!?\]}]+$/.test(url)) {
        trailing = url.slice(-1) + trailing;
        url = url.slice(0, -1);
      }
      const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
      const safeHref = href.replace(/"/g, '&quot;');
      const safeLabel = url.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `<a class="chat-inline-link" data-url="${safeHref}" href="javascript:void(0)">${safeLabel}</a>${trailing}`;
    }
  );

  // 5. @提及高亮
  const myName = props.currentUserInfo?.nickname || props.currentUserInfo?.username;
  if(myName) { 
    const regex = new RegExp(`@${myName}`, 'g'); 
    cleanText = cleanText.replace(regex, `<span style="color:#007aff; font-weight:bold;">$&</span>`); 
  }
  return cleanText;
};

const handleTextClick = (e) => {
  const link = e.target.closest('.chat-inline-link');
  if (link) {
    e.preventDefault();
    e.stopPropagation();
    const url = link.getAttribute('data-url');
    if (url) {
      emit('open-link', url);
    }
    return;
  }
  const btn = e.target.closest('.inline-moment-btn');
  if (btn) {
    e.stopPropagation();
    const momentId = btn.getAttribute('data-moment-id');
    if (momentId) {
      emit('open-moment', momentId);
    }
  }
};

const toggleTime = () => {
  if (didLongPressBubble) {
    didLongPressBubble = false;
    return;
  }
  showTime.value = !showTime.value;
};

let mouseDownActive = false;
const onTouchStart = (e) => {
  if (e.touches && e.touches.length > 1) return;
  didLongPressBubble = false;
  const targetNode = e.currentTarget;
  const clientX = e.touches[0].clientX;
  const clientY = e.touches[0].clientY;
  touchStartX = clientX;
  touchStartY = clientY;
  clearTimeout(pressTimer);
  pressTimer = setTimeout(() => {
    didLongPressBubble = true;
    triggerMenu({ clientX, clientY, touches: [{ clientX, clientY }], currentTarget: targetNode }, props.msg);
  }, 420);
};
const onTouchMove = (e) => {
  if (!pressTimer) return;
  const dx = Math.abs(e.touches[0].clientX - touchStartX); const dy = Math.abs(e.touches[0].clientY - touchStartY);
  if (dx > 10 || dy > 10) clearTimeout(pressTimer); 
};
const onTouchEnd = () => { clearTimeout(pressTimer); };

const onMouseDown = (e) => {
  if (e.button !== 0) return;
  // 仅对表情包和图片消息启用桌面端鼠标左键长按（文本消息保留拖选复制体验）
  if (props.msg?.type !== 'sticker' && !checkIsImage(props.msg)) return;
  didLongPressBubble = false;
  mouseDownActive = true;
  const targetNode = e.currentTarget;
  const clientX = e.clientX;
  const clientY = e.clientY;
  touchStartX = clientX;
  touchStartY = clientY;
  clearTimeout(pressTimer);
  pressTimer = setTimeout(() => {
    if (!mouseDownActive) return;
    didLongPressBubble = true;
    triggerMenu({ clientX, clientY, currentTarget: targetNode }, props.msg);
  }, 450);
};
const onMouseMove = (e) => {
  if (!mouseDownActive || !pressTimer) return;
  if (Math.abs(e.clientX - touchStartX) > 10 || Math.abs(e.clientY - touchStartY) > 10) {
    clearTimeout(pressTimer);
  }
};
const onMouseUp = () => {
  mouseDownActive = false;
  clearTimeout(pressTimer);
};

const onContextMenu = (e, targetMsg) => { clearTimeout(pressTimer); emit('contextmenu', { event: e, msg: targetMsg, targetNode: e.currentTarget }); };
const triggerMenu = (e, targetMsg) => { clearTimeout(pressTimer); emit('contextmenu', { event: e, msg: targetMsg, targetNode: e.currentTarget || e.target }); };

const imageErrors = reactive({});
const thumbFallbacks = reactive({});
const retryParams = reactive({});

const getBubbleThumbUrl = (contentUrl) => {
  if (!contentUrl) return '';
  if (thumbFallbacks[contentUrl] || retryParams[contentUrl]) {
    return getRetryFileUrl(contentUrl);
  }
  return resolveThumbUrl(contentUrl);
};

const getRetryFileUrl = (contentUrl) => {
  const baseUrl = props.getFileUrl(contentUrl);
  if (!baseUrl) return '';
  const ts = retryParams[contentUrl];
  if (ts) {
    return baseUrl.includes('?') ? `${baseUrl}&retry=${ts}` : `${baseUrl}?retry=${ts}`;
  }
  return baseUrl;
};

const handleImageError = (contentUrl) => {
  if (!thumbFallbacks[contentUrl] && resolveThumbUrl(contentUrl) !== props.getFileUrl(contentUrl)) {
    thumbFallbacks[contentUrl] = true;
    return;
  }
  imageErrors[contentUrl] = true;
};

const retryImage = (contentUrl) => {
  imageErrors[contentUrl] = false;
  retryParams[contentUrl] = Date.now();
};

const handleImageRetryClick = (contentUrl, msg) => {
  retryImage(contentUrl);
  emit('click-image-retry', msg);
};
</script>

<style scoped>
.bubble-redpacket { background: transparent !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; }
.message-row { display: flex; flex-direction: column; width: 100%; margin-bottom: 2px; contain: layout style; }
.message-row:not(.is-continuous) { margin-top: 10px; }

.system-row { margin-top: 6px !important; margin-bottom: 6px !important; }
.system-msg-container { width: 100%; display: flex; justify-content: center; }
.system-bubble { background: rgba(0,0,0,0.08); color: #888; padding: 4px 12px; border-radius: 6px; font-size: 11px; text-align: center; max-width: 80%; }

.msg-time-pop { font-size: 11px; color: #aaa; margin-bottom: 2px; padding: 0 6px; }
.message-row:not(.is-me) .msg-time-pop { align-self: flex-start; }
.message-row.is-me .msg-time-pop { align-self: flex-end; }

.msg-content-area { display: flex; align-items: flex-end; gap: 6px; width: 100%; }
.msg-content-area.has-group-avatar { align-items: flex-start; gap: 8px; }
.message-row.is-me .msg-content-area { flex-direction: row-reverse; }
.group-sender-avatar-col {
  width: 34px;
  flex-shrink: 0;
  display: flex;
  justify-content: center;
  padding-top: 2px;
}
.group-sender-avatar {
  width: 34px;
  height: 34px;
  border-radius: var(--avatar-radius, 50%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
  flex-shrink: 0;
  user-select: none;
}
.group-avatar-spacer {
  width: 34px;
  height: 1px;
  flex-shrink: 0;
}
.group-sender-name {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--text-secondary, #8e8e93);
  margin: 0 0 3px 4px;
  line-height: 1.25;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
:global([data-theme="dark"]) .group-sender-name {
  color: rgba(235, 235, 245, 0.56);
}
.tg-bubble-wrapper { max-width: 78%; transition: max-width 0.2s ease; }
.msg-content-area.has-group-avatar .tg-bubble-wrapper { max-width: calc(78% - 20px); }
.tg-bubble-wrapper.has-table { max-width: 95% !important; width: 95%; }
@media (min-width: 769px) {
  .tg-bubble-wrapper.has-table { max-width: 85% !important; width: auto; }
}

.tg-bubble { padding: 8px 12px; font-size: 14px; line-height: 1.4; word-break: break-word; transition: filter 0.2s, background 0.2s; cursor: pointer; -webkit-touch-callout: none; user-select: none; }
.tg-bubble:active { filter: brightness(0.85); }

.bubble-me { background: var(--me-bg, #9eea6a); color: #000; border-radius: 16px 16px 4px 16px; }
.bubble-me.first-msg:not(.last-msg) { border-radius: 16px 16px 4px 16px; }
.bubble-me.middle-msg { border-radius: 16px 4px 4px 16px; }
.bubble-me.last-msg:not(.first-msg) { border-radius: 16px 4px 16px 16px; }
.bubble-me.first-msg.last-msg { border-radius: 16px 16px 4px 16px; }

.bubble-other { background: var(--other-bg, #ffffff); color: #000; border-radius: 16px 16px 16px 4px; }
.bubble-other.first-msg:not(.last-msg) { border-radius: 16px 16px 16px 4px; }
.bubble-other.middle-msg { border-radius: 4px 16px 16px 4px; }
.bubble-other.last-msg:not(.first-msg) { border-radius: 4px 16px 16px 16px; }
.bubble-other.first-msg.last-msg { border-radius: 16px 16px 16px 4px; }

:global([data-theme="dark"]) .bubble-me { background: var(--me-bg-dark, #0b5c32); color: #fff; }
:global([data-theme="dark"]) .bubble-other { background: var(--other-bg-dark, #2c2c2c); color: #fff; }
:global([data-theme="dark"]) .system-bubble { background: rgba(255,255,255,0.1); color: #bbb; }

.is-image { padding: 0 !important; background: transparent !important; box-shadow: none !important; border: none !important; overflow: hidden; display: flex; }
.single-video-wrapper { position: relative; display: flex; border-radius: inherit; overflow: hidden; background: #000; }
.bubble-video-play-badge { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 44px; height: 44px; border-radius: 50%; background: rgba(0, 0, 0, 0.55); display: flex; align-items: center; justify-content: center; pointer-events: none; border: 1.5px solid rgba(255, 255, 255, 0.65); }
.single-video-wrapper .preview-media { object-fit: cover; border-radius: inherit; max-width: 220px; background: transparent !important; }
.preview-media { 
    max-width: 220px; 
    max-height: 250px;
    width: auto;
    height: auto; 
    border-radius: inherit; 
    display: block; 
    vertical-align: middle; 
    background: transparent !important;
    object-fit: contain;
}

.image-grid { display: grid; gap: 2px; border-radius: inherit; overflow: hidden; width: 230px; }
.grid-2 { grid-template-columns: 1fr 1fr; }
.grid-3 { grid-template-columns: 1fr 1fr 1fr; }
.grid-4 { grid-template-columns: 1fr 1fr; }
.grid-media { width: 100%; height: 100%; aspect-ratio: 1; object-fit: cover; display: block; }

/* 文件与分享卡片统一微信/苹果风纯白/柔和浅灰卡片，彻底替换绿色气泡；不覆盖连续消息的开头/中间/结尾圆角 */
.tg-bubble.is-card-bubble,
.tg-bubble.is-card-bubble.bubble-me,
.tg-bubble.is-card-bubble.bubble-other {
  background: #ffffff !important;
  color: #1d1d1f !important;
  border: 1px solid rgba(15, 23, 42, 0.07);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.045);
}
:global([data-theme="dark"]) .tg-bubble.is-card-bubble,
:global([data-theme="dark"]) .tg-bubble.is-card-bubble.bubble-me,
:global([data-theme="dark"]) .tg-bubble.is-card-bubble.bubble-other {
  background: #252529 !important;
  color: #f5f5f7 !important;
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.32);
}

.is-file { padding: 10px 12px !important; }
.apple-file-card {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 208px;
  max-width: 258px;
}
.apple-file-icon {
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
.apple-file-ext {
  position: absolute;
  bottom: 3px;
  font-size: 7.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  line-height: 1;
  opacity: 0.92;
}
.apple-file-icon svg {
  transform: translateY(-3px);
}
.apple-file-details {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.apple-file-name {
  font-size: 13.5px;
  font-weight: 600;
  color: #1d1d1f;
  line-height: 1.32;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  word-break: break-all;
}
.apple-file-meta {
  font-size: 11px;
  color: #8e8e93;
  line-height: 1.1;
}
:global([data-theme="dark"]) .apple-file-name { color: #f5f5f7; }
:global([data-theme="dark"]) .apple-file-meta { color: rgba(235, 235, 245, 0.56); }

/* 转发动态等分享卡片（苹果/微信白卡片风格） */
.apple-share-card {
  display: flex;
  flex-direction: column;
  gap: 9px;
  min-width: 214px;
  max-width: 262px;
}
.apple-share-card-body {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.apple-share-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: rgba(255, 45, 85, 0.1);
  color: #ff2d55;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.apple-share-details {
  flex: 1;
  min-width: 0;
}
.apple-share-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #1d1d1f;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
}
:global([data-theme="dark"]) .apple-share-title {
  color: #f5f5f7;
}
.apple-share-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 7px;
  border-top: 0.5px solid rgba(60, 60, 67, 0.12);
  font-size: 11px;
  color: #8e8e93;
}
:global([data-theme="dark"]) .apple-share-footer {
  border-top-color: rgba(255, 255, 255, 0.1);
  color: rgba(235, 235, 245, 0.52);
}
.apple-share-source {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.apple-share-time {
  flex-shrink: 0;
}

.tg-file-card { display: flex; align-items: center; gap: 10px; min-width: 140px; max-width: 220px;}
.file-icon { font-size: 24px; background: rgba(0,0,0,0.04); padding: 6px; border-radius: 8px; display: flex; justify-content: center; align-items: center;}
.file-details { flex: 1; display: flex; flex-direction: column; gap: 2px; overflow: hidden;}
.file-name { font-size: 13px; font-weight: 500; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; line-height: 1.3;}
.file-time { font-size: 10px; color: #999; align-self: flex-end; line-height: 1; }

.translate-text { font-size: 13px; color: #666; margin-top: 6px;}
.t-label { background: #07c160; color: white; padding: 1px 4px; border-radius: 4px; font-size: 10px; margin-right: 4px; }
.t-content { font-size: 12px; }

.tg-audio-box { display: flex; align-items: center; gap: 6px; }
.audio-duration { font-size: 14px; font-weight: 500; line-height: 1; }
.audio-wave-icon { color: #007aff; display: flex; align-items: center; }
.right-wave svg { transform: scaleX(-1); }
.wave-lines { opacity: 1; transition: opacity 0.2s; }
.playing .wave-lines { animation: wave-flash 1s infinite alternate; }
@keyframes wave-flash { 0% { opacity: 0; } 100% { opacity: 1; } }

.tg-location-box { display: flex; flex-direction: column; width: 180px; }
.loc-title { font-size: 13px; font-weight: bold; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-bottom: 4px;}
.loc-map-placeholder { font-size: 12px; color: #666; background: rgba(0,0,0,0.05); padding: 4px; border-radius: 4px; text-align: center;}

.msg-status-out { display: flex; align-items: center; margin-bottom: 2px; }
.read-check { color: #a0a0a0; }
.read-check.is-read { color: #07c160; }
.failed-icon { color: white; background: #ff4d4f; border-radius: 50%; width: 14px; height: 14px; display: flex; align-items: center; justify-content: center; font-size: 10px; }

.quote-display-box { background: rgba(0,0,0,0.05); padding: 4px 8px; border-radius: 4px; font-size: 12px; color: #666; margin-bottom: 4px; border-left: 2px solid #007aff; }
.quote-sender { font-weight: bold; margin-bottom: 2px; }
.quote-text { overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }

.single-image-wrapper {
  position: relative;
  min-width: 120px;
  min-height: 120px;
  max-width: 180px;
  max-height: 240px;
  border-radius: inherit;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.04);
  display: block;
}
.grid-media-wrapper {
  position: relative;
  width: 100%;
  height: 100%;
  aspect-ratio: 1;
  background: rgba(0, 0, 0, 0.04);
}
.image-retry-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #fff;
  gap: 6px;
  cursor: pointer;
  z-index: 2;
  user-select: none;
}
.image-retry-overlay .retry-icon {
  font-size: 20px;
}
.image-retry-overlay .retry-text {
  font-size: 11px;
  opacity: 0.85;
  text-align: center;
  padding: 0 8px;
}
.image-retry-overlay-small {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  cursor: pointer;
  z-index: 2;
  user-select: none;
}
.small-err-icon {
  font-size: 16px;
}

:global([data-theme="dark"]) .single-image-wrapper,
:global([data-theme="dark"]) .grid-media-wrapper {
  background: rgba(255, 255, 255, 0.05);
}

.fade-down-enter-active, .fade-down-leave-active { transition: opacity 0.2s, transform 0.2s; }
.fade-down-enter-from, .fade-down-leave-to { opacity: 0; transform: translateY(5px); }

/* 小程序智能推荐卡片与一键直达按钮样式 */
.mp-rec-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
  width: 100%;
}

.mp-rec-card {
  display: flex;
  align-items: center;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(24, 144, 255, 0.35);
  border-radius: 12px;
  padding: 8px 12px;
  box-shadow: 0 4px 14px rgba(24, 144, 255, 0.1);
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  user-select: none;
}

:global([data-theme="dark"]) .mp-rec-card {
  background: rgba(35, 45, 60, 0.85);
  border-color: rgba(24, 144, 255, 0.4);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
}

.mp-rec-card:hover {
  border-color: #1890ff;
  transform: translateY(-2px);
  box-shadow: 0 6px 18px rgba(24, 144, 255, 0.2);
}

.mp-rec-icon-wrapper {
  margin-right: 10px;
  flex-shrink: 0;
}

.mp-rec-tag {
  display: inline-block;
  background: linear-gradient(135deg, #1890ff, #0050b3);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  padding: 3px 6px;
  border-radius: 6px;
  letter-spacing: 0.5px;
}

.mp-rec-details {
  flex: 1;
  min-width: 0;
}

.mp-rec-title {
  font-size: 13px;
  font-weight: 700;
  color: #1890ff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

:global([data-theme="dark"]) .mp-rec-title {
  color: #40a9ff;
}

.mp-rec-sub {
  font-size: 11px;
  color: #888;
  margin-top: 1px;
}

.mp-rec-btn {
  display: flex;
  align-items: center;
  gap: 2px;
  background: linear-gradient(135deg, #1890ff, #096dd9);
  color: #fff;
  border: none;
  font-size: 11px;
  font-weight: 600;
  padding: 5px 10px;
  border-radius: 14px;
  cursor: pointer;
  flex-shrink: 0;
  margin-left: 8px;
  box-shadow: 0 2px 6px rgba(24, 144, 255, 0.3);
}

/* 失物招领校园动态直达卡片样式 */
.moment-rec-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
  width: 100%;
}

.moment-rec-card {
  display: flex;
  align-items: center;
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid rgba(255, 122, 69, 0.4);
  border-radius: 12px;
  padding: 8px 12px;
  box-shadow: 0 4px 14px rgba(255, 122, 69, 0.12);
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  user-select: none;
}

:global([data-theme="dark"]) .moment-rec-card {
  background: rgba(45, 35, 30, 0.85);
  border-color: rgba(255, 122, 69, 0.45);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
}

.moment-rec-card:hover {
  border-color: #fa541c;
  transform: translateY(-2px);
  box-shadow: 0 6px 18px rgba(255, 122, 69, 0.25);
}

.moment-rec-icon-wrapper {
  margin-right: 10px;
  flex-shrink: 0;
}

.moment-rec-tag {
  display: inline-block;
  background: linear-gradient(135deg, #ff7a45, #d4380d);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  padding: 3px 6px;
  border-radius: 6px;
  letter-spacing: 0.5px;
}

.moment-rec-tag.product-tag {
  background: linear-gradient(135deg, #52c41a, #237804) !important;
}

.moment-rec-details {
  flex: 1;
  min-width: 0;
}

.moment-rec-title {
  font-size: 13px;
  font-weight: 700;
  color: #fa541c;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

:global([data-theme="dark"]) .moment-rec-title {
  color: #ff9c6e;
}

.moment-rec-sub {
  font-size: 11px;
  color: #888;
  margin-top: 1px;
}

.moment-rec-btn {
  display: flex;
  align-items: center;
  gap: 2px;
  background: linear-gradient(135deg, #ff7a45, #d4380d);
  color: #fff;
  border: none;
  font-size: 11px;
  font-weight: 600;
  padding: 5px 10px;
  border-radius: 14px;
  cursor: pointer;
  flex-shrink: 0;
  margin-left: 8px;
  box-shadow: 0 2px 6px rgba(255, 122, 69, 0.35);
}

/* Markdown 表格美化 - 支持手机端平滑左右拖拽与高质感通透设计 */
:deep(.tg-table-wrapper) {
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-x pan-y;
  margin: 8px 0;
  border-radius: 12px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.75);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  scrollbar-width: thin;
}

:deep(.tg-table-wrapper::-webkit-scrollbar) {
  height: 4px;
}
:deep(.tg-table-wrapper::-webkit-scrollbar-thumb) {
  background: rgba(0, 0, 0, 0.15);
  border-radius: 2px;
}

:global([data-theme="dark"]) :deep(.tg-table-wrapper) {
  border-color: rgba(255, 255, 255, 0.12);
  background: rgba(25, 25, 28, 0.75);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
}
:global([data-theme="dark"]) :deep(.tg-table-wrapper::-webkit-scrollbar-thumb) {
  background: rgba(255, 255, 255, 0.2);
}

:deep(.tg-md-table) {
  min-width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 12.5px;
  text-align: left;
}

:deep(.tg-md-table th) {
  background: rgba(24, 144, 255, 0.08);
  color: var(--text-primary, #1c1c1e);
  padding: 8px 12px;
  font-weight: 600;
  white-space: nowrap;
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
}
:global([data-theme="dark"]) :deep(.tg-md-table th) {
  background: rgba(24, 144, 255, 0.16);
  color: #fff;
  border-bottom-color: rgba(255, 255, 255, 0.1);
}

:deep(.tg-md-table td) {
  padding: 8px 12px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.04);
  color: var(--text-primary, #262626);
  line-height: 1.4;
  white-space: nowrap;
}
:global([data-theme="dark"]) :deep(.tg-md-table td) {
  border-bottom-color: rgba(255, 255, 255, 0.05);
  color: #e5e5ea;
}

:deep(.tg-md-table tr:last-child td) {
  border-bottom: none;
}

/* oo邮箱新邮件提醒卡片 */
.oo-mail-notify-card {
  width: 268px;
  max-width: 74vw;
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(15, 23, 42, 0.08);
  color: #111827;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
:global([data-theme="dark"]) .oo-mail-notify-card {
  background: rgba(34, 38, 48, 0.94);
  border-color: rgba(255, 255, 255, 0.12);
  color: #f3f4f6;
}
.mail-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.mail-card-pill {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.07);
  color: #374151;
  flex-shrink: 0;
}
:global([data-theme="dark"]) .mail-card-pill {
  background: rgba(255, 255, 255, 0.12);
  color: #e5e7eb;
}
.mail-card-from {
  font-size: 11px;
  opacity: 0.68;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mail-card-subject {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.mail-card-snippet {
  font-size: 12px;
  line-height: 1.45;
  opacity: 0.72;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.mail-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  margin-top: 2px;
  border-top: 0.5px solid rgba(128, 128, 128, 0.18);
  font-size: 11px;
}
.mail-card-to {
  opacity: 0.55;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mail-card-cta {
  color: #007aff;
  font-weight: 600;
  flex-shrink: 0;
}

:deep(.chat-inline-link) {
  color: #0a7aff;
  text-decoration: underline;
  text-underline-offset: 2px;
  word-break: break-all;
  cursor: pointer;
  font-weight: 500;
}
.bubble-me :deep(.chat-inline-link) {
  color: inherit;
  text-decoration: underline;
  text-decoration-thickness: 1.2px;
  opacity: 0.96;
}
:global([data-theme="dark"]) .bubble-other :deep(.chat-inline-link) {
  color: #60a5fa;
}

:deep(.inline-moment-btn) {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  background: linear-gradient(135deg, #ff7a45, #fa541c);
  color: #fff;
  border: none;
  font-size: 11px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 12px;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(255, 122, 69, 0.25);
  transition: all 0.2s ease;
  white-space: nowrap;
}

:deep(.inline-moment-btn:hover) {
  transform: scale(1.05);
  box-shadow: 0 4px 10px rgba(255, 122, 69, 0.35);
}

/* 超级表情包透明无框气泡与灵动动画 */
.tg-bubble.is-sticker {
  background: transparent !important;
  box-shadow: none !important;
  padding: 2px 4px !important;
}
.tg-bubble.is-sticker:active {
  filter: none;
}
.sticker-bubble-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.sticker-bubble-img {
  width: 118px;
  height: 118px;
  object-fit: contain;
  display: block;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.1));
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.sticker-bubble-img.is-custom {
  max-width: 136px;
  max-height: 136px;
  width: auto;
  height: auto;
  border-radius: 16px;
  object-fit: cover;
}
.sticker-bubble-img.is-bouncing,
.big-emoji-sticker.is-bouncing {
  animation: stickerClickPop 0.48s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.big-emoji-sticker {
  font-size: 62px;
  line-height: 1.1;
  user-select: none;
  filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.12));
}
.pure-emoji-text {
  font-size: 38px !important;
  line-height: 1.18 !important;
  letter-spacing: 2px;
}
.anim-bounce .sticker-bubble-img { animation: stickerInBounce 0.42s cubic-bezier(0.34, 1.56, 0.64, 1); }
.anim-wiggle .sticker-bubble-img { animation: stickerInWiggle 0.48s ease; }
.anim-float .sticker-bubble-img { animation: stickerInFloat 0.42s ease; }
.anim-pulse .sticker-bubble-img { animation: stickerInPulse 0.45s ease; }
.anim-pop .sticker-bubble-img { animation: stickerInPop 0.36s cubic-bezier(0.34, 1.56, 0.64, 1); }

@keyframes stickerInBounce {
  0% { transform: scale(0.45) translateY(14px); opacity: 0; }
  65% { transform: scale(1.08) translateY(-4px); opacity: 1; }
  100% { transform: scale(1) translateY(0); }
}
@keyframes stickerInWiggle {
  0% { transform: scale(0.6) rotate(-10deg); opacity: 0; }
  50% { transform: scale(1.06) rotate(6deg); opacity: 1; }
  80% { transform: scale(0.98) rotate(-3deg); }
  100% { transform: scale(1) rotate(0deg); }
}
@keyframes stickerInFloat {
  0% { transform: translateY(12px) scale(0.85); opacity: 0; }
  100% { transform: translateY(0) scale(1); opacity: 1; }
}
@keyframes stickerInPulse {
  0% { transform: scale(0.5); opacity: 0; }
  60% { transform: scale(1.1); opacity: 1; }
  100% { transform: scale(1); }
}
@keyframes stickerInPop {
  0% { transform: scale(0.55); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes stickerClickPop {
  0% { transform: scale(1); }
  35% { transform: scale(1.2) rotate(-6deg); }
  68% { transform: scale(0.92) rotate(4deg); }
  100% { transform: scale(1) rotate(0); }
}

/* 共同精灵 @唤醒 专属回复气泡卡片 */
.sprite-reply-row {
  width: 100%;
  display: flex;
  justify-content: center;
  margin: 10px 0 8px;
}
.sprite-reply-card {
  max-width: 86%;
  min-width: 210px;
  padding: 11px 14px;
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(255, 248, 232, 0.95), rgba(255, 237, 213, 0.92));
  border: 1.5px solid rgba(255, 146, 43, 0.35);
  box-shadow: 0 8px 22px rgba(249, 115, 22, 0.12);
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.sprite-reply-card:active {
  transform: scale(0.97);
}
:global([data-theme="dark"]) .sprite-reply-card {
  background: linear-gradient(135deg, rgba(52, 36, 22, 0.92), rgba(40, 28, 36, 0.92));
  border-color: rgba(255, 160, 72, 0.35);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.38);
}
.sprite-reply-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
}
.sprite-reply-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: linear-gradient(135deg, #ffb347, #ff6b00);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  box-shadow: 0 2px 6px rgba(249, 115, 22, 0.28);
}
.sprite-reply-name {
  font-size: 12.5px;
  font-weight: 800;
  color: #c2410c;
}
:global([data-theme="dark"]) .sprite-reply-name {
  color: #fdba74;
}
.sprite-reply-tag {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(249, 115, 22, 0.14);
  color: #ea580c;
}
:global([data-theme="dark"]) .sprite-reply-tag {
  background: rgba(251, 146, 60, 0.2);
  color: #fed7aa;
}
.sprite-reply-body {
  font-size: 13.5px;
  line-height: 1.55;
  color: #3f2b1d;
  white-space: pre-wrap;
  word-break: break-word;
}
:global([data-theme="dark"]) .sprite-reply-body {
  color: #f4f4f5;
}
</style>