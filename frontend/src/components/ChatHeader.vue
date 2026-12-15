<template>
  <div>
    <div class="tg-header-container" v-if="chatStyle === 'telegram'">
      <!-- 开启精灵后，精灵位于左上角；未开启精灵时不显示左上角返回按钮 -->
      <div
        v-if="hasActiveSprite"
        class="header-left-btn glass-element bounce-active sprite-header-trigger"
        @click="$emit('open-sprite')"
        :title="`点击展开 3D 精灵「${spriteState.activeSpriteName || activeSpriteMeta.name}」`"
      >
        <img :src="activeSpriteMeta.badgeSvg" :alt="activeSpriteMeta.name" class="mini-sprite-avatar" />
        <span v-if="(spriteState?.claimableCount || 0) > 0" class="sprite-mini-dot"></span>
      </div>

      <!-- 尚未开启共同精灵的好友私聊，提供轻巧一键开启入口 -->
      <button
        v-if="isFriendChat && !hasActiveSprite"
        type="button"
        class="adopt-sprite-pill glass-element bounce-active"
        @click.stop="$emit('enable-sprite')"
        title="与好友共同领养一只 3D 精灵"
      >
        <span>养精灵</span>
      </button>

      <div style="flex: 1;"></div>
      
      <div
        ref="rightCapsuleRef"
        class="tg-right-capsule glass-element"
        @touchstart.stop
        @touchmove.stop
        @touchend.stop
        @contextmenu.prevent
      >
        <div class="tg-text-info">
          <div class="tg-line-top">
            <span class="tg-name">{{ targetName }}</span>
            <span v-if="isGroup" class="tg-group-tag">(群聊)</span>
            <span v-else-if="chatStreak > 0" class="tg-streak">🔥{{ chatStreak }}</span>
          </div>
          <div class="tg-line-bottom" :class="{ 'tg-online': isOnline || isTyping }">
            <span class="online-dot-small" v-if="!isGroup && (isOnline || isTyping)"></span>
            <template v-if="isTyping">对方正在输入...</template>
            <template v-else-if="isGroup">群组会话</template>
            <template v-else>{{ isOnline ? '当前在线' : formatLastSeen(lastSeenTime) }}</template>
          </div>
        </div>
        <div class="tg-avatar" 
             @click.stop="handleAvatarClick"
             :style="{ backgroundImage: targetAvatar ? `url(${getFileUrl(targetAvatar)})` : 'none', backgroundColor: isGroup && !targetAvatar ? 'transparent' : '#07c160' }">
          <GroupAvatarCollage v-if="isGroup && !targetAvatar" :group-id="targetId" :group-name="targetName" />
          <span v-else-if="!targetAvatar">{{ targetName.charAt(0).toUpperCase() }}</span>
        </div>
      </div>
    </div>

    <div class="classic-header-container" v-else>
      <div
        v-if="hasActiveSprite"
        class="header-left-btn glass-element bounce-active sprite-header-trigger"
        @click="$emit('open-sprite')"
        :title="`点击展开 3D 精灵「${spriteState.activeSpriteName || activeSpriteMeta.name}」`"
      >
        <img :src="activeSpriteMeta.badgeSvg" :alt="activeSpriteMeta.name" class="mini-sprite-avatar" />
        <span v-if="(spriteState?.claimableCount || 0) > 0" class="sprite-mini-dot"></span>
      </div>
      <button
        v-if="isFriendChat && !hasActiveSprite"
        type="button"
        class="adopt-sprite-pill glass-element bounce-active"
        @click.stop="$emit('enable-sprite')"
      >
        <span>养精灵</span>
      </button>
      <div
        ref="centerInfoRef"
        class="header-center-info glass-element"
        @click.stop="handleAvatarClick"
        @touchstart.stop
        @touchmove.stop
        @touchend.stop
        @contextmenu.prevent
      >
         <div class="classic-title-col">
            <div class="classic-top-line">
               <span class="chat-title">{{ targetName }}</span>
               <span v-if="isGroup" class="status-text">(群聊)</span>
               <span class="chat-streak" v-if="!isGroup && chatStreak > 0">🔥{{ chatStreak }}</span>
            </div>
            <div class="classic-bottom-line" v-if="!isGroup">
               <span class="online-dot-small" v-if="isOnline || isTyping"></span>
               <span class="status-text" :class="{ 'text-green': isOnline || isTyping }">
                  <template v-if="isTyping">对方正在输入...</template>
                  <template v-else>{{ isOnline ? '当前在线' : formatLastSeen(lastSeenTime) }}</template>
               </span>
            </div>
         </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { getSpriteMeta } from '../utils/spriteCatalog';
import { useLiquidPullButton } from '../composables/useLiquidPullButton';
import GroupAvatarCollage from './GroupAvatarCollage.vue';

const rightCapsuleRef = ref(null);
const centerInfoRef = ref(null);
useLiquidPullButton(rightCapsuleRef);
useLiquidPullButton(centerInfoRef);

const props = defineProps({
  chatStyle: { type: String, default: 'telegram' }, 
  targetId: { type: String, required: true },
  targetName: { type: String, required: true },
  targetAvatar: { type: String, default: '' },      
  isGroup: { type: Boolean, default: false },
  onlineUsersList: { type: Array, default: () => [] },
  isTyping: { type: Boolean, default: false },
  lastSeenTime: { type: String, default: null },
  chatStreak: { type: Number, default: 0 },
  getFileUrl: { type: Function, required: true },
  spriteState: { type: Object, default: null },
  isFriendChat: { type: Boolean, default: false }
});

const emit = defineEmits(['back', 'open-profile', 'pat', 'open-sprite', 'enable-sprite']);
const isOnline = computed(() => props.onlineUsersList.includes(props.targetId));
const hasActiveSprite = computed(() => !!(props.isFriendChat && props.spriteState && props.spriteState.enabled));
const activeSpriteMeta = computed(() => getSpriteMeta(props.spriteState?.activeSpriteId || 'citrus_babe'));

// 手动实现毫秒级双击检测
let tapCount = 0;
let tapTimer = null;
const handleAvatarClick = () => {
    tapCount++;
    if (tapCount === 1) {
        tapTimer = setTimeout(() => {
            emit('open-profile', props.targetId);
            tapCount = 0;
        }, 250);
    } else if (tapCount === 2) {
        clearTimeout(tapTimer);
        emit('pat', props.targetId); // 触发双击拍一拍
        tapCount = 0;
    }
};

const formatLastSeen = (timestamp) => {
  if (!timestamp) return '离线'; let dateStr = timestamp.endsWith('Z') ? timestamp : timestamp.replace(' ', 'T') + 'Z'; 
  const date = new Date(dateStr); if (isNaN(date.getTime())) return '离线';
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 180) return '刚刚在线'; if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)} 分钟前在线`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)} 小时前在线`; return `${Math.floor(diffSeconds / 86400)} 天前在线`;
};
</script>

<style scoped>
.glass-element {
  pointer-events: auto;
}
.bounce-active { transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.3s; cursor: pointer; }
.bounce-active:active { transform: scale(1.15) !important; background: rgba(var(--theme-rgb, 255, 255, 255), 0.8) !important; }

.header-left-btn { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0;}
.online-dot-small { width: 6px; height: 6px; background: #07c160; border-radius: 50%; display: inline-block; margin-right: 4px; box-shadow: 0 0 4px rgba(7, 193, 96, 0.4);}

.tg-header-container { position: absolute; top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px); left: 15px; right: 15px; display: flex; gap: 10px; z-index: 100; pointer-events: none; }
.tg-right-capsule { display: flex; align-items: center; padding: 4px 4px 4px 14px; border-radius: 26px; gap: 10px; max-width: calc(100% - 64px); pointer-events: auto; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; will-change: translate, scale; }
.tg-text-info { display: flex; flex-direction: column; align-items: flex-end; justify-content: center; }
.tg-line-top { display: flex; align-items: center; gap: 4px; }
.tg-name { font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 150px; }
.tg-streak { font-size: 12px; color: #ff5722; font-weight: bold; }
.tg-group-tag { font-size: 12px; color: #888; }
.tg-line-bottom { font-size: 11px; color: #888; display: flex; align-items: center; white-space: nowrap; }
.tg-online { color: #07c160; font-weight: 500; }
.tg-avatar { width: 36px; height: 36px; border-radius: 50%; background-color: #07c160; background-size: cover; background-position: center; display: flex; align-items: center; justify-content: center; color: white; font-size: 16px; font-weight: bold; flex-shrink: 0; box-shadow: 0 2px 6px rgba(0,0,0,0.15);}

.classic-header-container { position: absolute; top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px); left: 15px; right: 15px; display: flex; gap: 10px; z-index: 100; pointer-events: none; }
.header-center-info { flex: 1; border-radius: 22px; padding: 0 15px; display: flex; align-items: center; justify-content: center; overflow: hidden; height: 44px; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; will-change: translate, scale; }
.classic-title-col { display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; line-height: 1.1; }
.classic-top-line, .classic-bottom-line { display: flex; align-items: center; justify-content: center; gap: 4px; }
.chat-title { font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 120px; }
.status-text, .chat-streak { font-size: 10px; white-space: nowrap; }
.text-green { color: #07c160 !important; font-weight: bold;}

/* 深色模式玻璃已由全局 liquid-glass.css 统一接管 */

/* 左上角 44x44 动态精灵按钮（与原返回按钮完全同尺寸，统一使用 WebGL 液态玻璃） */
.sprite-header-trigger {
  position: relative;
  overflow: visible !important;
}
.mini-sprite-avatar {
  width: 34px;
  height: 34px;
  object-fit: contain;
  display: block;
  transform-origin: center 82%;
  animation: spriteIdlePlay 6.8s ease-in-out infinite;
  filter: drop-shadow(0 2px 4px rgba(180, 82, 12, 0.2));
}
@keyframes spriteIdlePlay {
  0%, 54%, 100% { transform: translateY(0) rotate(0deg) scale(1); }
  59% { transform: translateY(-4px) rotate(-6deg) scale(1.06, 0.96); }
  64% { transform: translateY(0.5px) rotate(4deg) scale(0.96, 1.04); }
  69% { transform: translateY(-2.5px) rotate(-3deg) scale(1.03); }
  74% { transform: translateY(0) rotate(0deg) scale(1); }
  85% { transform: translateY(-1px) rotate(5deg) scale(1.02); }
  91% { transform: translateY(0) rotate(-3deg) scale(1); }
}
.sprite-mini-dot {
  position: absolute;
  top: 1px;
  right: 1px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #ff3b30;
  border: 1.5px solid #ffffff;
  box-shadow: 0 1px 4px rgba(255, 59, 48, 0.5);
}
.adopt-sprite-pill {
  height: 34px;
  margin-top: 5px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  color: #c2410c !important;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  flex-shrink: 0;
}
:global([data-theme="dark"]) .adopt-sprite-pill {
  color: #fdba74 !important;
}
</style>