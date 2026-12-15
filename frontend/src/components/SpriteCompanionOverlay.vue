<template>
  <div class="sprite-companion-layer" @click.self="$emit('close')">
    <!-- 可自由拖动屏幕任意位置的 3D 精灵悬浮互动主体 -->
    <div
      class="draggable-sprite-rig"
      :class="{ 'is-moving': isDraggingPos }"
      :style="{ transform: `translate3d(${posX}px, ${posY}px, 0)` }"
    >
      <!-- 顶部轻巧拖动手柄 + 收起按钮 -->
      <div
        class="rig-drag-bar"
        @mousedown.prevent="onMoveStart"
        @touchstart.prevent="onMoveStart"
        title="按住拖动 3D 精灵到屏幕任意位置"
      >
        <span class="drag-pill-dots">⋮⋮ 拖动精灵</span>
        <span class="rig-sprite-title">{{ spriteState?.activeSpriteName || activeMeta.name }} · Lv.{{ spriteState?.level || 1 }}</span>
        <button type="button" class="rig-close-btn" @click.stop="$emit('close')" @touchstart.stop title="收起">✕</button>
      </div>

      <!-- 中央 3D 精灵舞台 + 旁边冒出的 1~2 句动态消息气泡 -->
      <div class="rig-stage-row">
        <div class="rig-3d-viewport">
          <Sprite3DViewer
            :spriteId="spriteState?.activeSpriteId || 'citrus_babe'"
            :interactive="true"
            :autoRotate="true"
            :cameraZ="4.05"
            @tap="rotateQuip"
          />
          <div class="rig-3d-tip">360° 拖动旋转</div>
        </div>

        <!-- 3D 精灵旁边冒出的 1~2 句互动消息气泡 -->
        <div class="rig-speech-bubbles">
          <div class="speech-bubble bubble-primary" @click="rotateQuip">
            <span class="bubble-tail"></span>
            {{ primaryBubbleText }}
          </div>
          <div class="speech-bubble bubble-cta" @click="openStatsPanel">
            {{ secondaryBubbleText }}
          </div>

          <div class="rig-quick-actions">
            <button type="button" class="rig-chip" :class="{ active: activeSubPanel === 'stats' }" @click="openStatsPanel">聊天数据</button>
            <button type="button" class="rig-chip" :class="{ active: activeSubPanel === 'chat' }" @click="activeSubPanel = activeSubPanel === 'chat' ? '' : 'chat'">和它对话</button>
            <button type="button" class="rig-chip is-atlas" @click="$emit('open-atlas')">
              精灵图鉴
              <span v-if="(spriteState?.claimableCount || 0) > 0" class="chip-red-dot"></span>
            </button>
            <button type="button" class="rig-chip is-back" @click="$emit('back-to-list')">返回列表</button>
          </div>
        </div>
      </div>

      <!-- 展开区 A：双人专属聊天大数据档案 -->
      <Transition name="panel-drop">
        <div v-if="activeSubPanel === 'stats'" class="rig-expand-card stats-card">
          <div class="expand-header">
            <span>与 {{ targetName }} 的专属聊天数据</span>
            <button type="button" class="expand-close" @click="activeSubPanel = ''">收起</button>
          </div>
          <div v-if="statsLoading" class="expand-loading">正在统计你们的珍贵聊天记录...</div>
          <div v-else-if="statsData" class="stats-content">
            <div class="stats-grid-4">
              <div class="stat-box">
                <div class="stat-val">{{ statsData.friendDays }}<small>天</small></div>
                <div class="stat-lbl">成为好友</div>
              </div>
              <div class="stat-box">
                <div class="stat-val">{{ statsData.chatDays }}<small>天</small></div>
                <div class="stat-lbl">累计聊天天数</div>
              </div>
              <div class="stat-box">
                <div class="stat-val">{{ statsData.totalMessages }}<small>条</small></div>
                <div class="stat-lbl">消息总次数</div>
              </div>
              <div class="stat-box is-hot">
                <div class="stat-val">🔥{{ statsData.streakDays }}<small>天</small></div>
                <div class="stat-lbl">连续火花</div>
              </div>
            </div>

            <!-- 双方发言占比条 -->
            <div class="ratio-block" v-if="statsData.totalMessages > 0">
              <div class="ratio-labels">
                <span>{{ statsData.nameA }} · {{ statsData.userACount }}条</span>
                <span>{{ statsData.nameB }} · {{ statsData.userBCount }}条</span>
              </div>
              <div class="ratio-bar">
                <div class="ratio-a" :style="{ width: Math.round((statsData.userACount / statsData.totalMessages) * 100) + '%' }"></div>
              </div>
            </div>

            <!-- 深夜最晚聊天时间 & 黄金时段 -->
            <div class="night-info-box">
              <div class="night-row">
                <span class="night-k">深夜最晚聊天时间</span>
                <span class="night-v">{{ statsData.latestNightChat?.timeStr || '--:--' }}</span>
              </div>
              <div class="night-sub" v-if="statsData.latestNightChat?.dateStr">
                {{ statsData.latestNightChat.dateStr }} · {{ statsData.latestNightChat.senderName }}：{{ statsData.latestNightChat.snippet }}
              </div>
              <div class="night-sub" v-else>{{ statsData.latestNightChat?.snippet }}</div>
              <div class="night-row" style="margin-top:6px;">
                <span class="night-k">最爱聊天黄金时段</span>
                <span class="night-v">{{ statsData.peakHourLabel }}</span>
              </div>
            </div>

            <!-- 高频关键词云 -->
            <div class="keywords-block">
              <div class="kw-title">聊天高频关键词</div>
              <div class="kw-cloud" v-if="statsData.keywords?.length">
                <span v-for="(kw, i) in statsData.keywords" :key="kw.word" class="kw-tag" :class="'kw-c-' + (i % 4)">
                  #{{ kw.word }} <small>{{ kw.count }}</small>
                </span>
              </div>
              <div v-else class="kw-empty">多聊几句就能解锁你们的专属高频暗号啦~</div>
            </div>
          </div>
        </div>
      </Transition>

      <!-- 展开区 B：与共同精灵直接对话（豆包 AI 驱动） -->
      <Transition name="panel-drop">
        <div v-if="activeSubPanel === 'chat'" class="rig-expand-card chat-card">
          <div class="expand-header">
            <span>与 {{ spriteState?.activeSpriteName || activeMeta.name }} 对话</span>
            <button type="button" class="expand-close" @click="activeSubPanel = ''">收起</button>
          </div>

          <div class="sprite-chat-quick">
            <button type="button" class="s-q-chip" @click="sendSpriteQuestion('总结一下我们俩的聊天特点和关系吧')">总结我们的关系</button>
            <button type="button" class="s-q-chip" @click="sendSpriteQuestion('我们深夜最晚聊到几点？谁话更多？')">谁话更多/熬夜记录</button>
            <button type="button" class="s-q-chip" @click="sendSpriteQuestion('帮我想个有趣的话题跟TA聊')">给我一个聊天话题</button>
          </div>

          <div class="sprite-chat-log" ref="chatLogRef">
            <div v-if="chatMessages.length === 0" class="sprite-chat-welcome">
              {{ activeMeta.emoji }} 嗨！我是你们共同养成的「{{ spriteState?.activeSpriteName || activeMeta.name }}」，问我关于你们聊天数据的任何趣事，或者在聊天框直接 <b>@{{ spriteState?.activeSpriteName || activeMeta.name }}</b> 叫我出来玩！
            </div>
            <div v-for="(m, idx) in chatMessages" :key="idx" class="sc-row" :class="m.role === 'user' ? 'is-me' : 'is-ai'">
              <div class="sc-bubble">{{ m.content }}</div>
            </div>
            <div v-if="chatSending" class="sc-row is-ai">
              <div class="sc-bubble is-typing">正在翻看你们的聊天小本本...</div>
            </div>
          </div>

          <div class="sprite-chat-input-row">
            <input
              v-model.trim="chatInput"
              type="text"
              placeholder="问问精灵你们的聊天趣事或话题..."
              @keydown.enter.prevent="sendSpriteQuestion()"
            />
            <button type="button" :disabled="!chatInput || chatSending" @click="sendSpriteQuestion()">发送</button>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, defineAsyncComponent } from 'vue';
import { getSpriteMeta } from '../utils/spriteCatalog';
import { getApiBase } from '../utils/endpoint';

const Sprite3DViewer = defineAsyncComponent(() => import('./Sprite3DViewer.vue'));

const props = defineProps({
  currentUser: { type: String, required: true },
  targetId: { type: String, required: true },
  targetName: { type: String, default: '' },
  spriteState: { type: Object, default: null }
});

defineEmits(['close', 'open-atlas', 'back-to-list']);

const activeMeta = computed(() => getSpriteMeta(props.spriteState?.activeSpriteId || 'citrus_babe'));

// 初始居中偏上悬浮，随后可按住顶部条任意拖动到屏幕任何角落
const posX = ref(0);
const posY = ref(0);
const isDraggingPos = ref(false);
let moveStartX = 0;
let moveStartY = 0;
let originX = 0;
let originY = 0;

const onMoveStart = (e) => {
  const pt = e.touches ? e.touches[0] : e;
  if (!pt) return;
  isDraggingPos.value = true;
  moveStartX = pt.clientX;
  moveStartY = pt.clientY;
  originX = posX.value;
  originY = posY.value;
  window.addEventListener('mousemove', onMoving);
  window.addEventListener('mouseup', onMoveEnd);
  window.addEventListener('touchmove', onMoving, { passive: false });
  window.addEventListener('touchend', onMoveEnd);
};

const onMoving = (e) => {
  if (!isDraggingPos.value) return;
  if (e.cancelable) e.preventDefault();
  const pt = e.touches ? e.touches[0] : e;
  if (!pt) return;
  const maxX = Math.max(40, window.innerWidth * 0.42);
  const maxY = Math.max(60, window.innerHeight * 0.38);
  posX.value = Math.max(-maxX, Math.min(maxX, originX + (pt.clientX - moveStartX)));
  posY.value = Math.max(-maxY, Math.min(maxY, originY + (pt.clientY - moveStartY)));
};

const onMoveEnd = () => {
  isDraggingPos.value = false;
  window.removeEventListener('mousemove', onMoving);
  window.removeEventListener('mouseup', onMoveEnd);
  window.removeEventListener('touchmove', onMoving);
  window.removeEventListener('touchend', onMoveEnd);
};

// 精灵旁边冒出的 1~2 句俏皮话气泡
const quipIdx = ref(0);
const dynamicQuips = computed(() => {
  const s = props.spriteState?.statsSummary;
  const list = [...(activeMeta.value.quips || [])];
  if (s) {
    if (s.totalMessages > 0) {
      list.unshift(`哇！你们已经一起聊了 ${s.totalMessages} 条消息、认识 ${s.friendDays} 天啦~`);
    }
    if (s.streakDays > 0) {
      list.push(`连续聊天火花已经 🔥${s.streakDays} 天了，千万别断掉呀！`);
    }
  }
  return list;
});

const primaryBubbleText = computed(() => dynamicQuips.value[quipIdx.value % dynamicQuips.value.length] || '嗨！快戳我看看聊天数据吧~');
const secondaryBubbleText = computed(() => {
  const s = props.spriteState?.statsSummary;
  if (s?.latestNightTime && s.latestNightTime !== '--:--') {
    return `查看聊天数据（最晚聊到 ${s.latestNightTime}）`;
  }
  return '查看你们的专属聊天数据';
});

const rotateQuip = () => {
  quipIdx.value = (quipIdx.value + 1) % dynamicQuips.value.length;
};

// 聊天数据面板
const activeSubPanel = ref(''); // '' | 'stats' | 'chat'
const statsLoading = ref(false);
const statsData = ref(null);

const openStatsPanel = async () => {
  if (activeSubPanel.value === 'stats') {
    activeSubPanel.value = '';
    return;
  }
  activeSubPanel.value = 'stats';
  statsLoading.value = true;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/sprite/stats?userA=${encodeURIComponent(props.currentUser)}&userB=${encodeURIComponent(props.targetId)}`);
    const data = await res.json();
    if (data && data.success && data.stats) {
      statsData.value = data.stats;
    }
  } catch (_) {}
  statsLoading.value = false;
};

// 直接与精灵对话（豆包 AI）
const chatInput = ref('');
const chatSending = ref(false);
const chatMessages = ref([]);
const chatLogRef = ref(null);

const scrollChatLog = () => {
  nextTick(() => {
    if (chatLogRef.value) chatLogRef.value.scrollTop = chatLogRef.value.scrollHeight;
  });
};

const sendSpriteQuestion = async (presetText = '') => {
  const q = (presetText || chatInput.value || '').trim();
  if (!q || chatSending.value) return;
  if (!presetText) chatInput.value = '';
  chatMessages.value.push({ role: 'user', content: q });
  scrollChatLog();
  chatSending.value = true;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/sprite/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userA: props.currentUser,
        userB: props.targetId,
        message: q,
        history: chatMessages.value.slice(-6)
      })
    });
    const data = await res.json();
    chatMessages.value.push({
      role: 'assistant',
      content: data?.reply || '我刚刚走神抓蝴蝶去啦，再问我一次嘛~'
    });
  } catch (_) {
    chatMessages.value.push({ role: 'assistant', content: '网络信号被云朵挡住了，稍后再试一次吧☁️' });
  } finally {
    chatSending.value = false;
    scrollChatLog();
  }
};

let quipTimer = null;
onMounted(() => {
  quipTimer = setInterval(rotateQuip, 5200);
});
onUnmounted(() => {
  clearInterval(quipTimer);
  onMoveEnd();
});
</script>

<style scoped>
.sprite-companion-layer {
  position: fixed;
  inset: 0;
  z-index: 100060;
  background: rgba(15, 18, 28, 0.34);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.draggable-sprite-rig {
  width: 100%;
  max-width: 400px;
  border-radius: 28px;
  background: rgba(255, 253, 248, 0.92);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1.8px solid rgba(255, 255, 255, 0.85);
  box-shadow: 0 24px 64px rgba(133, 66, 18, 0.24), 0 4px 14px rgba(0, 0, 0, 0.08);
  padding: 12px 14px 16px;
  will-change: transform;
  transition: box-shadow 0.2s;
}

.draggable-sprite-rig.is-moving {
  box-shadow: 0 30px 80px rgba(249, 115, 22, 0.34);
  cursor: grabbing;
}

:global([data-theme="dark"]) .draggable-sprite-rig {
  background: rgba(28, 28, 34, 0.94);
  border-color: rgba(255, 255, 255, 0.14);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);
}

.rig-drag-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 6px 10px;
  cursor: grab;
  user-select: none;
  touch-action: none;
}

.drag-pill-dots {
  font-size: 11px;
  font-weight: 700;
  color: #ea580c;
  background: rgba(249, 115, 22, 0.12);
  padding: 3px 9px;
  border-radius: 999px;
}

.rig-sprite-title {
  font-size: 13.5px;
  font-weight: 800;
  color: var(--text-primary, #18181b);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rig-close-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background: rgba(0, 0, 0, 0.07);
  color: var(--text-secondary, #666);
  font-size: 13px;
  cursor: pointer;
  flex-shrink: 0;
}

:global([data-theme="dark"]) .rig-close-btn {
  background: rgba(255, 255, 255, 0.1);
  color: #e4e4e7;
}

.rig-stage-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.rig-3d-viewport {
  position: relative;
  width: 158px;
  height: 178px;
  flex-shrink: 0;
  border-radius: 22px;
  background: radial-gradient(circle at 50% 44%, rgba(255, 214, 153, 0.32), rgba(255, 248, 235, 0.08));
}

.rig-3d-tip {
  position: absolute;
  bottom: 4px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 10px;
  font-weight: 700;
  color: #9a5b13;
  background: rgba(255, 255, 255, 0.72);
  padding: 2px 8px;
  border-radius: 999px;
  pointer-events: none;
  white-space: nowrap;
}

.rig-speech-bubbles {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.speech-bubble {
  position: relative;
  padding: 9px 12px;
  border-radius: 16px;
  font-size: 12.5px;
  line-height: 1.48;
  font-weight: 600;
  cursor: pointer;
  animation: bubblePop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes bubblePop {
  from { opacity: 0; transform: translateX(-6px) scale(0.94); }
  to { opacity: 1; transform: translateX(0) scale(1); }
}

.bubble-primary {
  background: #ffffff;
  color: #27272a;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
  border: 1px solid rgba(249, 115, 22, 0.16);
}

:global([data-theme="dark"]) .bubble-primary {
  background: rgba(45, 45, 54, 0.95);
  color: #f4f4f5;
  border-color: rgba(255, 255, 255, 0.1);
}

.bubble-tail {
  position: absolute;
  left: -6px;
  top: 16px;
  width: 10px;
  height: 10px;
  background: inherit;
  transform: rotate(45deg);
  border-left: 1px solid rgba(249, 115, 22, 0.16);
  border-bottom: 1px solid rgba(249, 115, 22, 0.16);
}

.bubble-cta {
  background: linear-gradient(135deg, #fff3d6, #ffe0b2);
  color: #9a3412;
  border: 1px solid rgba(249, 115, 22, 0.28);
  transition: transform 0.15s;
}

.bubble-cta:active {
  transform: scale(0.96);
}

.rig-quick-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}

.rig-chip {
  position: relative;
  border: none;
  padding: 5px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  background: rgba(0, 0, 0, 0.055);
  color: var(--text-primary, #3f3f46);
  cursor: pointer;
  transition: all 0.18s;
}

:global([data-theme="dark"]) .rig-chip {
  background: rgba(255, 255, 255, 0.1);
  color: #e4e4e7;
}

.rig-chip.active,
.rig-chip.is-atlas {
  background: linear-gradient(135deg, #ff8c1a, #f97316);
  color: #ffffff;
}

.rig-chip.is-back {
  background: rgba(0, 0, 0, 0.07);
  color: var(--text-secondary, #52525b);
}

.chip-red-dot {
  position: absolute;
  top: -2px;
  right: -2px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ff3b30;
  border: 1.5px solid #fff;
}

/* 展开面板通用 */
.rig-expand-card {
  margin-top: 12px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(0, 0, 0, 0.06);
  padding: 12px;
  max-height: 44dvh;
  overflow-y: auto;
}

:global([data-theme="dark"]) .rig-expand-card {
  background: rgba(38, 38, 46, 0.92);
  border-color: rgba(255, 255, 255, 0.08);
}

.expand-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 800;
  color: var(--text-primary, #18181b);
  margin-bottom: 10px;
}

.expand-close {
  border: none;
  background: transparent;
  color: #f97316;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.expand-loading {
  text-align: center;
  padding: 20px 0;
  font-size: 12.5px;
  color: var(--text-secondary, #888);
}

/* 数据统计网格 */
.stats-grid-4 {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 7px;
  margin-bottom: 10px;
}

.stat-box {
  background: #fff8ed;
  border-radius: 13px;
  padding: 9px 4px;
  text-align: center;
}

:global([data-theme="dark"]) .stat-box {
  background: rgba(255, 255, 255, 0.06);
}

.stat-box.is-hot {
  background: linear-gradient(135deg, #fff1e0, #ffe0c2);
}

.stat-val {
  font-size: 15px;
  font-weight: 900;
  color: #ea580c;
}

.stat-val small {
  font-size: 10px;
  margin-left: 1px;
}

.stat-lbl {
  font-size: 10px;
  color: #78716c;
  margin-top: 2px;
}

.ratio-block {
  margin-bottom: 10px;
}

.ratio-labels {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  font-weight: 700;
  color: var(--text-secondary, #71717a);
  margin-bottom: 4px;
}

.ratio-bar {
  width: 100%;
  height: 7px;
  border-radius: 999px;
  background: #38bdf8;
  overflow: hidden;
}

.ratio-a {
  height: 100%;
  background: linear-gradient(90deg, #ff9f1c, #f97316);
}

.night-info-box {
  background: rgba(99, 102, 241, 0.08);
  border-radius: 14px;
  padding: 9px 11px;
  margin-bottom: 10px;
}

.night-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
}

.night-k {
  font-weight: 700;
  color: var(--text-primary, #312e81);
}

.night-v {
  font-weight: 900;
  color: #6366f1;
}

.night-sub {
  font-size: 11px;
  color: var(--text-secondary, #64748b);
  margin-top: 3px;
}

.kw-title {
  font-size: 12px;
  font-weight: 800;
  color: var(--text-primary, #27272a);
  margin-bottom: 7px;
}

.kw-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.kw-tag {
  font-size: 11.5px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
}

.kw-tag small {
  opacity: 0.7;
  margin-left: 2px;
}

.kw-c-0 { background: #ffedd5; color: #c2410c; }
.kw-c-1 { background: #fce7f3; color: #be185d; }
.kw-c-2 { background: #e0f2fe; color: #0369a1; }
.kw-c-3 { background: #ede9fe; color: #6d28d9; }

.kw-empty {
  font-size: 11.5px;
  color: #9ca3af;
}

/* 对话面板 */
.sprite-chat-quick {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 8px;
}

.sprite-chat-quick::-webkit-scrollbar {
  display: none;
}

.s-q-chip {
  flex-shrink: 0;
  border: 1px solid rgba(249, 115, 22, 0.28);
  background: rgba(249, 115, 22, 0.08);
  color: #ea580c;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
  cursor: pointer;
}

.sprite-chat-log {
  max-height: 170px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 10px;
  padding-right: 2px;
}

.sprite-chat-welcome {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary, #71717a);
  background: rgba(0, 0, 0, 0.03);
  padding: 9px 11px;
  border-radius: 12px;
}

.sc-row {
  display: flex;
}

.sc-row.is-me {
  justify-content: flex-end;
}

.sc-bubble {
  max-width: 86%;
  padding: 8px 11px;
  border-radius: 14px;
  font-size: 12.5px;
  line-height: 1.48;
  white-space: pre-wrap;
}

.sc-row.is-me .sc-bubble {
  background: linear-gradient(135deg, #ff8c1a, #f97316);
  color: #fff;
}

.sc-row.is-ai .sc-bubble {
  background: rgba(0, 0, 0, 0.05);
  color: var(--text-primary, #18181b);
}

:global([data-theme="dark"]) .sc-row.is-ai .sc-bubble {
  background: rgba(255, 255, 255, 0.1);
  color: #f4f4f5;
}

.sprite-chat-input-row {
  display: flex;
  gap: 8px;
}

.sprite-chat-input-row input {
  flex: 1;
  min-width: 0;
  height: 36px;
  border-radius: 18px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  background: rgba(0, 0, 0, 0.03);
  padding: 0 13px;
  font-size: 13px;
  outline: none;
  color: var(--text-primary, #18181b);
}

:global([data-theme="dark"]) .sprite-chat-input-row input {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.sprite-chat-input-row button {
  height: 36px;
  padding: 0 15px;
  border-radius: 18px;
  border: none;
  background: linear-gradient(135deg, #ff8c1a, #f97316);
  color: #fff;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
}

.sprite-chat-input-row button:disabled {
  opacity: 0.45;
}

.panel-drop-enter-active, .panel-drop-leave-active {
  transition: all 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}
.panel-drop-enter-from, .panel-drop-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
