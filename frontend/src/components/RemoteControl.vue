<template>
  <div
    :class="isConnected ? 'rc-active-shell' : 'oo-subpage-shell rc-subpage'"
    :style="!isConnected ? rcSwipe.swipeStyle.value : {}"
    @touchstart="!isConnected && rcSwipe.onSwipeStart($event)"
    @touchmove="!isConnected && rcSwipe.onSwipeMove($event)"
    @touchend="!isConnected && rcSwipe.onSwipeEnd($event)"
  >
    <!-- Setup Phase：无矩形框简约大方二级页面 + 聊天同款右滑返回 -->
    <template v-if="!isConnected">
      <header class="oo-subpage-header" style="justify-content: center;">
        <NativeGlassButton size="md" label="远程" />
      </header>

      <div class="oo-subpage-scroll">
        <div class="oo-subpage-container rc-subpage-container">
          <!-- 状态摘要（无矩形框） -->
          <section class="oo-subpage-section rc-intro-card">
            <div class="rc-intro-left">
              <div class="rc-intro-icon">
                <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
              </div>
              <div>
                <div class="rc-intro-title">端到端实时桌面协助</div>
                <div class="rc-intro-desc">支持跨设备低延迟画面传输、虚拟触控板与键盘协同</div>
              </div>
            </div>
            <span class="rc-status-pill" :class="{ hosting: isHosting }">
              {{ isHosting ? '等待连接中' : '就绪' }}
            </span>
          </section>

          <!-- 双栏/纵向核心功能区（无矩形框） -->
          <div class="rc-grid">
            <section class="oo-subpage-section rc-panel-card">
              <span class="oo-subpage-section-label">允许被控 · 本机匹配号</span>
              <div class="rc-code-box">
                <span class="rc-code-digits">{{ myId }}</span>
                <NativeGlassButton size="sm" :label="copiedId ? '已复制' : '复制'" @click="copyMyMatchId" />
              </div>
              <NativeGlassButton
                size="lg"
                :block="true"
                :label="isHosting ? '正在等待对方连接...' : '开启被控模式'"
                :disabled="isHosting"
                @click="startHost"
              />
              <p class="rc-hint-text" v-if="isHosting">将上方 6 位匹配号告知协助者即可建立安全连接</p>
              <p class="rc-hint-text" v-else-if="isElectronApp">本机为桌面客户端，保持开启被控即可随时用手机操控</p>
              <p class="rc-hint-text" v-else>开启后将请求共享当前屏幕画面以接受远程协助</p>
              <button v-if="isElectronApp && !isHosting" type="button" class="rc-link-btn" @click="checkAndFixPermissions">
                修复系统权限（屏幕录制 / 辅助功能）
              </button>
            </section>

            <section class="oo-subpage-section rc-panel-card">
              <span class="oo-subpage-section-label">控制他人设备 · 输入匹配号</span>
              <input
                type="text"
                v-model="targetId"
                maxlength="12"
                placeholder="请输入 6 位匹配号"
                class="rc-target-input"
              />
              <NativeGlassButton
                size="lg"
                :block="true"
                :label="isConnecting ? '正在建立连接...' : '开始远程控制'"
                :disabled="!targetId || isConnecting"
                @click="startClient"
              />
              <NativeGlassButton
                size="lg"
                :block="true"
                label="一键控制自己（无人值守）"
                :disabled="isConnecting"
                @click="handleSelfControl"
              />
              <p class="rc-hint-text">支持同账号跨端直连控制，无需重复输入匹配号</p>
            </section>
          </div>
        </div>
      </div>
    </template>

    <!-- Active Phase -->
    <div v-else class="rc-active-container" @mousemove="handleContainerMouseMove">
      <!-- 极简控制悬浮按钮组（透明磨砂圆钮悬浮于右下角） -->
      <div v-if="!isHostMode && isConnected" class="rc-floating-action-group">
        <button class="action-circle-btn danger bounce-active" @click="stopSession(); $emit('close')" title="退出连接">
          退出
        </button>
        <button class="action-circle-btn bounce-active" @click="resetView" title="视角重置">
          视角
        </button>
        <button class="action-circle-btn bounce-active" :class="{ active: showKeyboardHelper }" @click="toggleKeyboard" title="唤起键盘">
          键盘
        </button>
        <button class="action-circle-btn bounce-active" :class="{ active: showVirtualMousePad }" @click="showVirtualMousePad = !showVirtualMousePad" title="虚拟鼠标">
          鼠标
        </button>
      </div>

      <!-- 被控端常驻极简退出按钮 -->
      <div v-if="isHostMode" class="rc-floating-action-group">
        <span class="host-badge">🖥️ 共享中</span>
        <button class="action-circle-btn danger bounce-active" @click="stopSession(); $emit('close')" title="断开共享">
          退出
        </button>
      </div>

      <!-- 虚拟鼠标控制器 (UU远程同款悬浮鼠标手柄，内置触摸板/左右键/滚轮) -->
      <div v-if="!isHostMode && isConnected && showVirtualMousePad" 
           class="virtual-mouse-pad glass-element" 
           :style="mousePadStyle"
           @touchstart.stop="onMousePadTouchStart"
           @touchmove.stop.prevent="onMousePadTouchMove"
           @touchend.stop="onMousePadTouchEnd">
        <div class="mouse-pad-buttons">
          <button class="mouse-btn-left" 
                  @touchstart.stop="onMouseLeftTouchStart"
                  @touchend.stop="onMouseLeftTouchEnd">左键</button>
          <div class="mouse-pad-wheel" 
               @touchstart.stop="onWheelTouchStart"
               @touchmove.stop.prevent="onWheelTouchMove"
               @touchend.stop="onWheelTouchEnd">
            <span>滚轮</span>
          </div>
          <button class="mouse-btn-right" 
                  @touchstart.stop="onMouseRightClick">右键</button>
        </div>
        <div class="mouse-pad-trackpad" @touchstart.stop @touchmove.stop.prevent @touchend.stop>
          <span>🖱️ 滑动移动光标 / 拖拽面板</span>
        </div>
      </div>

      <!-- 隐藏输入框，加上拼音输入法合成监听，防中文输入字母卡死 -->
      <input v-if="!isHostMode" ref="hiddenInput" type="text" 
             style="opacity:0; position:absolute; top:-100px; left:0; pointer-events:none;" 
             @input="handleVirtualInput" 
             @keydown="handleVirtualKeyDown"
             @compositionstart="handleCompositionStart"
             @compositionend="handleCompositionEnd" />

      <!-- 极简物理参数仪表盘 (UU远程同款, 左下角极简显示) -->
      <div v-if="!isHostMode && isConnected" class="rc-status-overlay glass-element">
        <span class="status-item">{{ fps }}FPS, {{ videoQuality }}, {{ rtt }}ms</span>
      </div>

      <!-- 视频画面包围盒：绑定拖拽、缩放和平移事件 -->
      <div class="video-wrapper" ref="videoWrapper" 
           @mousemove="onMouseMove" @mousedown="onMouseDown" @mouseup="onMouseUp"
           @touchstart.prevent="onTouchStart" @touchmove.prevent="onTouchMove" @touchend.prevent="onTouchEnd"
           @contextmenu.prevent>
        
        <!-- 视频容器应用缩放 pan/scale 样式 -->
        <video ref="remoteVideo" :style="videoStyle" autoplay playsinline muted></video>
        
        <!-- 虚拟鼠标光标，只在指针模式下渲染在画面之上，映射为被控端的真实鼠标坐标 -->
        <div v-if="controlMode === 'pointer' && !isHostMode"
             class="virtual-cursor"
             :style="virtualCursorStyle">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M4.5 3V17.5L8.93 13.07L13.75 21L16.25 19.5L11.5 11.5H17.5L4.5 3Z" fill="#333" stroke="white" stroke-width="1.5" stroke-linejoin="round"/>
          </svg>
        </div>

        <div v-if="isHostMode" class="host-pulse-overlay">
          <div class="pulse-dot"></div>
          <span>共享中</span>
        </div>
        
        <!-- 点击水波纹反馈（触碰直控或虚拟鼠标轻点都会投射） -->
        <div v-for="ripple in ripples" :key="ripple.id" 
             class="ripple-effect"
             :style="{ left: ripple.x + 'px', top: ripple.y + 'px' }">
        </div>
      </div>

      <!-- 手机端软键盘辅助快捷功能条 -->
      <div v-if="!isHostMode && showKeyboardHelper" class="keyboard-helper-bar glass-element">
        <button class="helper-btn" @click="sendKey('ESC')">Esc</button>
        <button class="helper-btn" @click="sendKey('TAB')">Tab</button>
        <button class="helper-btn" @click="sendKey('SPACE')">Space</button>
        <button class="helper-btn" @click="sendKey('ENTER')">Enter</button>
        <div class="helper-arrow-pad">
          <button class="helper-btn arrow" @click="sendKey('UP')">▲</button>
          <button class="helper-btn arrow" @click="sendKey('DOWN')">▼</button>
          <button class="helper-btn arrow" @click="sendKey('LEFT')">◀</button>
          <button class="helper-btn arrow" @click="sendKey('RIGHT')">▶</button>
        </div>
        <div class="helper-divider"></div>
        <button class="helper-btn close-bar" @click="showKeyboardHelper = false">✕</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { socket } from '../utils/socket';
import { registerBackHandler, unregisterBackHandler } from '../utils/screenContext';
import NativeGlassButton from './NativeGlassButton.vue';
import { useSwipeBack } from '../composables/useSwipeBack';

const emit = defineEmits(['close']);
const rcSwipe = useSwipeBack(() => {
  stopSession();
  emit('close');
});
const props = defineProps({
  currentUser: { type: String, required: true },
  initialMode: { type: String, default: '' },
  initialTargetId: { type: String, default: '' }
});

// UI states
const myId = ref('');
const copiedId = ref(false);
const copyMyMatchId = async () => {
  if (!myId.value) return;
  try {
    await navigator.clipboard.writeText(myId.value);
    copiedId.value = true;
    setTimeout(() => { copiedId.value = false; }, 1600);
  } catch (_) {}
};
const targetId = ref('');
const isHosting = ref(false);
const isConnecting = ref(false);
const isConnected = ref(false);
const isHostMode = ref(false);
const toolbarVisible = ref(true);
const rtt = ref(0);
let toolbarTimer = null;
const ripples = ref([]);

const remoteVideo = ref(null);
const videoWrapper = ref(null);
const hiddenInput = ref(null);

let peerConnection = null;
let dataChannel = null;
let localStream = null;
const isElectronApp = ref(!!window.electronAPI);

// 全球及国内高可用 ICE STUN 服务器池 (腾讯/小米/Bilibili/Cloudflare/Google)
const rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.qq.com:3478' },
    { urls: 'stun:stun.miwifi.com:3478' },
    { urls: 'stun:stun.chat.bilibili.com:3478' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ],
  iceCandidatePoolSize: 10
};

let disconnectGraceTimer = null;

// 高阶控制辅助状态
const controlMode = ref('touch'); // 'touch' (直接触控) | 'pointer' (虚拟鼠标)
const scale = ref(1);
const panX = ref(0);
const panY = ref(0);
const isDragLocked = ref(false);
const showKeyboardHelper = ref(false);
const showVirtualMousePad = ref(false);

// 虚拟鼠标面板绝对坐标定位，支持拖拽自适应
const mousePadX = ref(window.innerWidth > 800 ? window.innerWidth - 280 : 80);
const mousePadY = ref(window.innerHeight > 600 ? window.innerHeight - 300 : 250);

const mousePadStyle = computed(() => {
  return {
    transform: `translate(${mousePadX.value}px, ${mousePadY.value}px)`,
    position: 'absolute',
    left: '0',
    top: '0',
    zIndex: '1000'
  };
});

// 当开启虚拟鼠标控制手柄时自动且为虚拟光标（鼠标）模式；收起时切回直控（触控）模式
import { watch } from 'vue';
watch(showVirtualMousePad, (val) => {
  if (val) {
    controlMode.value = 'pointer';
  } else {
    controlMode.value = 'touch';
    resetDragLock();
  }
});
const virtualCursor = ref({ x: 960, y: 540 });

// 绑定设备列表
const boundDevices = ref([]);
try {
  boundDevices.value = JSON.parse(localStorage.getItem('rc_bound_devices') || '[]');
} catch (e) {
  boundDevices.value = [];
}

function addBoundDevice(id) {
  if (!id) return;
  const exists = boundDevices.value.some(d => d.id === id);
  if (!exists) {
    boundDevices.value.push({ id, name: `协作端-${id}`, lastUsed: Date.now() });
    localStorage.setItem('rc_bound_devices', JSON.stringify(boundDevices.value));
  } else {
    boundDevices.value = boundDevices.value.map(d => d.id === id ? { ...d, lastUsed: Date.now() } : d);
    localStorage.setItem('rc_bound_devices', JSON.stringify(boundDevices.value));
  }
}

function deleteBoundDevice(id) {
  if (confirm('确认要解除该设备的绑定吗？')) {
    boundDevices.value = boundDevices.value.filter(d => d.id !== id);
    localStorage.setItem('rc_bound_devices', JSON.stringify(boundDevices.value));
  }
}

let initialDistance = 0;
let initialScale = 1;
let prevTouchX = 0;
let prevTouchY = 0;
let isPinching = false;
let touchMode = 'none'; // 'none' | 'single' | 'multi'
let lastTapTime = 0;

// 动态计算视频拉伸/平移样式
const videoStyle = computed(() => {
  return {
    transform: `translate(${panX.value}px, ${panY.value}px) scale(${scale.value})`,
    transformOrigin: 'center center',
    transition: isPinching ? 'none' : 'transform 0.15s ease-out'
  };
});

// 动态计算虚拟鼠标在主控端视口下的 CSS 位置，结合 object-fit: contain 以及缩放平移偏置
const virtualCursorStyle = computed(() => {
  const video = remoteVideo.value;
  if (!video || !videoWrapper.value) return { display: 'none' };
  const vW = video.videoWidth;
  const vH = video.videoHeight;
  if (!vW || !vH) return { display: 'none' };

  const containerWidth = videoWrapper.value.clientWidth;
  const containerHeight = videoWrapper.value.clientHeight;

  const containerRatio = containerWidth / containerHeight;
  const videoRatio = vW / vH;

  let actualWidth, actualHeight, offsetX, offsetY;
  if (containerRatio > videoRatio) {
    actualHeight = containerHeight;
    actualWidth = actualHeight * videoRatio;
    offsetX = (containerWidth - actualWidth) / 2;
    offsetY = 0;
  } else {
    actualWidth = containerWidth;
    actualHeight = actualWidth / videoRatio;
    offsetX = 0;
    offsetY = (containerHeight - actualHeight) / 2;
  }

  // 虚拟光标未应用 scale / pan 时的物理像素位置
  const pixelX = (virtualCursor.value.x / vW) * actualWidth + offsetX;
  const pixelY = (virtualCursor.value.y / vH) * actualHeight + offsetY;

  // 根据视频中心点 (transformOrigin) 缩放与 pan 位移进行变换
  const centerX = containerWidth / 2;
  const centerY = containerHeight / 2;

  const finalX = (pixelX - centerX) * scale.value + centerX + panX.value;
  const finalY = (pixelY - centerY) * scale.value + centerY + panY.value;

  return {
    left: `${finalX}px`,
    top: `${finalY}px`,
    position: 'absolute',
    transform: 'translate(-2px, -2px)', // 箭尖微调
    pointerEvents: 'none',
    zIndex: 1000
  };
});

onMounted(() => {
  // 生成 6 位随机匹配数字
  myId.value = Math.floor(100000 + Math.random() * 900000).toString();
  // 注册到匹配码 socket 房间及个人专属 Peer 房间
  socket.emit('remote_register_code', { code: myId.value, myId: props.currentUser });
  socket.emit('remote_join', myId.value);
  socket.emit('remote_join', props.currentUser);

  socket.on('remote_offer', handleOffer);
  socket.on('remote_answer', handleAnswer);
  socket.on('remote_candidate', handleCandidate);
  socket.on('remote_leave', handleOpponentLeave);
  socket.on('remote_ready', handleOpponentReady);

  if (window.electronAPI && window.electronAPI.onRemoteControlError) {
    window.electronAPI.onRemoteControlError((msg) => {
      alert(`⚠️ 被控端操作系统拦截了该操作！\n\n错误信息: ${msg}\n\n请确保被控端已前往【系统设置 -> 隐私与安全性 -> 辅助功能】中勾选本软件允许控制。`);
    });
  }

  // 自动协助连接检查
  if (props.initialMode === 'host' && props.initialTargetId) {
    targetId.value = props.initialTargetId;
    startHost();
  } else if (props.initialMode === 'client' && props.initialTargetId) {
    targetId.value = props.initialTargetId;
    startClient();
  }

  registerBackHandler('remote_control', () => {
    stopSession();
    emit('close');
    return true;
  });
});

onBeforeUnmount(() => {
  unregisterBackHandler('remote_control');
  socket.off('remote_offer', handleOffer);
  socket.off('remote_answer', handleAnswer);
  socket.off('remote_candidate', handleCandidate);
  socket.off('remote_leave', handleOpponentLeave);
  socket.off('remote_ready', handleOpponentReady);
  if (pingInterval) {
    clearInterval(pingInterval);
    pingInterval = null;
  }
  stopSession();
});

function handleOpponentLeave() {
  console.log('[WebRTC] Opponent left. Terminating session.');
  stopSession();
  emit('close');
}

let pendingOffer = null;

function handleOpponentReady(data) {
  console.log('[WebRTC Client] Opponent host is ready. Starting ICE offer...');
  if (data && (data.hostPeerId || data.sender)) {
    targetId.value = data.hostPeerId || data.sender;
  }
  // 被控电脑屏幕流就绪，主控手机端立即生成正式 Offer 进行协商
  sendOfferNegotiate();
}

// --- 智能连接状态与重连容错管理 ---
function handleConnectionStateChange(pc) {
  if (!pc) return;
  const state = pc.connectionState;
  console.log('[WebRTC] Connection state changed:', state);

  if (state === 'connected') {
    if (disconnectGraceTimer) {
      clearTimeout(disconnectGraceTimer);
      disconnectGraceTimer = null;
    }
    isConnected.value = true;
    isConnecting.value = false;
  } else if (state === 'disconnected') {
    console.warn('[WebRTC] Connection temporarily disconnected, awaiting auto-recovery...');
    // 给予 8 秒自动重连容错缓冲期，网络轻微抖动不立即挂断
    if (!disconnectGraceTimer) {
      disconnectGraceTimer = setTimeout(() => {
        if (pc && pc.connectionState === 'disconnected') {
          console.error('[WebRTC] Disconnection timed out (8s), terminating session.');
          stopSession();
          emit('close');
        }
      }, 8000);
    }
  } else if (state === 'failed' || state === 'closed') {
    if (disconnectGraceTimer) {
      clearTimeout(disconnectGraceTimer);
      disconnectGraceTimer = null;
    }
    stopSession();
    emit('close');
  }
}

// 增强 WebRTC SDP 协商码率，强制开启 15Mbps 超清传输
function boostSdpBitrate(sdp, bitrateKbps = 15000) {
  if (!sdp) return sdp;
  let sdpStr = typeof sdp === 'string' ? sdp : (sdp.sdp || '');
  if (!sdpStr) return sdp;

  // 移除旧的码率限制
  sdpStr = sdpStr.replace(/b=AS:\d+\r?\n/g, '');
  sdpStr = sdpStr.replace(/b=TIAS:\d+\r?\n/g, '');

  // 在视频媒体行中注入带宽指令 (b=AS 为 kbps, b=TIAS 为 bps)
  if (sdpStr.includes('m=video')) {
    sdpStr = sdpStr.replace(/(m=video [^\r\n]+(?:\r?\n[^\r\n]+)*?\r?\nc=IN [^\r\n]+)/g, (match) => {
      return `${match}\r\nb=AS:${bitrateKbps}\r\nb=TIAS:${bitrateKbps * 1000}`;
    });
  }

  if (typeof sdp === 'object' && sdp.sdp) {
    return { type: sdp.type, sdp: sdpStr };
  }
  return sdpStr;
}

// --- Host Logic (被控端) ---
async function startHost() {
  try {
    // 优先尝试超清原画采集 (支持 1080P/2K/4K 原画与 60 FPS 极速高帧率)
    try {
      localStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          cursor: 'always',
          frameRate: { ideal: 60, max: 60 },
          width: { ideal: 2560, max: 3840 },
          height: { ideal: 1440, max: 2160 }
        },
        audio: false
      });
    } catch (e1) {
      console.warn('[ScreenCapture] 高清约束捕获重试，采用标准屏幕采集:', e1);
      // 自动自愈降级重试，确保 100% 成功唤起屏幕采集
      localStream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always' },
        audio: false
      });
    }

    // 开启 detail 细节保真模式，避免文字与线条发虚模糊
    const videoTrack = localStream.getVideoTracks()[0];
    if (videoTrack && 'contentHint' in videoTrack) {
      videoTrack.contentHint = 'detail';
    }

    isHosting.value = true;
    isHostMode.value = true;

    isConnected.value = true;
    nextTick(() => {
      if (remoteVideo.value) {
        remoteVideo.value.srcObject = localStream;
      }
    });

    // 监听系统原生停止屏幕共享
    localStream.getVideoTracks()[0].onended = () => {
      stopSession();
    };

    // 通知控制端，我这边屏幕流已经获取就绪，可以开始发起 Offer 进行协商了
    if (targetId.value) {
      socket.emit('remote_ready', { targetId: targetId.value, sender: props.currentUser, hostPeerId: myId.value });
    }

    // 若此前收到过手机端先行到达的 Offer，立即自愈消费处理
    if (pendingOffer) {
      const offerToProcess = pendingOffer;
      pendingOffer = null;
      console.log('[WebRTC Host] Processing buffered pending offer after stream ready.');
      handleOffer(offerToProcess);
    }

  } catch (err) {
    console.error('获取屏幕共享失败:', err);
    isHosting.value = false;

    // 若用户手动关闭或取消屏幕共享弹窗，不弹异常
    if (err.name === 'NotAllowedError' && (err.message || '').includes('Permission dismissed')) {
      return;
    }

    if (window.electronAPI) {
      const perms = await window.electronAPI.checkPermissions();
      if (!perms.screen) {
        const confirmOpen = confirm('您的【屏幕录制】系统权限未开启或未生效！开启后才能共享画面。\n\n是否立即跳转前往系统设置？');
        if (confirmOpen) window.electronAPI.openSystemPreferences('screen');
      } else {
        alert(`获取屏幕内容失败 (${err.name || '错误'}: ${err.message || '未知异常'})。\n\n若系统设置中已勾选屏幕录制，因 macOS 隐私安全机制，重新安装新版后需在系统设置中将本软件取消勾选并重新勾选，再重启软件即可正常使用。`);
      }
    } else {
      alert(`无法获取屏幕共享: ${err.message || '浏览器限制或系统权限未开启'}`);
    }
  }
}

async function checkAndFixPermissions() {
  if (!window.electronAPI) return;
  const perms = await window.electronAPI.checkPermissions();
  if (!perms.screen) {
    const confirmOpen = confirm('您的【屏幕录制】权限未开启！开启后才能共享画面给对方。\n\n是否立即跳转设置？');
    if (confirmOpen) window.electronAPI.openSystemPreferences('screen');
    return;
  }
  if (!perms.accessibility) {
    const confirmOpen = confirm('您的【辅助功能】权限未开启！开启后对方才能控制您的鼠标。\n\n是否立即跳转设置？');
    if (confirmOpen) window.electronAPI.openSystemPreferences('accessibility');
    return;
  }
  alert('所有系统核心权限检查通过！');
}

async function handleOffer(data) {
  if (!isHosting.value) {
    console.log('[WebRTC Host] Received offer before stream ready, buffering into pendingOffer...');
    pendingOffer = data;
    return;
  }
  
  // 若现有连接已处于正常通信状态，避免重复 Offer 打乱状态机
  if (peerConnection && (peerConnection.connectionState === 'connected' || peerConnection.signalingState === 'have-local-offer')) {
    console.log('[WebRTC Host] Existing connection is stable/negotiating, ignoring redundant offer.');
    return;
  }

  if (peerConnection) {
    try { peerConnection.close(); } catch (e) {}
    peerConnection = null;
  }

  peerConnection = new RTCPeerConnection(rtcConfig);
  peerConnection.onconnectionstatechange = () => handleConnectionStateChange(peerConnection);
  
  peerConnection.onicecandidate = (e) => {
    if (e.candidate) socket.emit('remote_candidate', { targetId: data.sender, candidate: e.candidate, sender: myId.value });
  };
  
  // Host listens for datachannel
  peerConnection.ondatachannel = (e) => {
    console.log('[WebRTC Host] Received incoming DataChannel control!');
    dataChannel = e.channel;
    dataChannel.onmessage = handleDataChannelMessage;
    dataChannel.onopen = () => {
      console.log('[WebRTC Host] DataChannel opened successfully!');
    };
    dataChannel.onclose = () => {
      console.warn('[WebRTC Host] DataChannel closed!');
    };
    dataChannel.onerror = (err) => {
      console.error('[WebRTC Host] DataChannel error:', err);
    };
  };

  // 视频轨道加入并优先配置超清 15Mbps 原画编码，绝不降级分辨率
  if (localStream) {
    localStream.getTracks().forEach(t => {
      if (t.kind === 'video' && 'contentHint' in t) {
        t.contentHint = 'detail';
      }
      const sender = peerConnection.addTrack(t, localStream);
      if (t.kind === 'video' && sender && sender.getParameters) {
        try {
          const params = sender.getParameters() || {};
          if (!params.encodings) params.encodings = [{}];
          params.encodings[0].maxBitrate = 15000000; // 15Mbps 超清原画码率
          params.encodings[0].networkPriority = 'high';
          params.degradationPreference = 'maintain-resolution'; // 绝不降分辨率，保证文字绝对清晰
          sender.setParameters(params).catch(() => {});
        } catch (e) {}
      }
    });
  }

  await peerConnection.setRemoteDescription(new RTCSessionDescription(data.sdp));
  const answer = await peerConnection.createAnswer();
  const boostedAnswer = boostSdpBitrate(answer, 15000);
  await peerConnection.setLocalDescription(new RTCSessionDescription(boostedAnswer));
  
  socket.emit('remote_answer', { targetId: data.sender, sdp: boostedAnswer });
}

function handleDataChannelMessage(e) {
  if (!isHostMode.value) return;
  try {
    const action = JSON.parse(e.data);
    if (action.type === 'PING') {
      if (dataChannel && dataChannel.readyState === 'open') {
        dataChannel.send(JSON.stringify({ type: 'PONG', payload: { ts: action.payload.ts } }));
      }
      return;
    }
    if (window.electronAPI) {
      window.electronAPI.sendControlCommand(action);
    }
  } catch (err) {
    console.error('[WebRTC Host] Failed to process DataChannel action:', err);
  }
}

// --- 处理一键控制自己 (无人值守) ---
function handleSelfControl() {
  if (isElectronApp.value) {
    const startNow = confirm(
      '🖥️ 本机当前运行在【电脑桌面端】！\n\n' +
      '【无人值守控制】使用方法：\n' +
      '1. 点击【确定】立即在本机开启被控模式；\n' +
      '2. 在您的【手机端】打开 ooChat 登录同一账号；\n' +
      '3. 在手机端点击【⚡ 一键控制自己】，即可随时远程操控本电脑！\n\n' +
      '是否立即在本电脑开启被控模式？'
    );
    if (startNow) {
      startHost();
    }
    return;
  }
  // 手机端或主控设备直接发起呼叫连接电脑
  targetId.value = props.currentUser;
  startClient();
}

// --- Client Logic (控制端) ---
async function startClient() {
  if (!targetId.value) return;
  isConnecting.value = true;
  isHostMode.value = false;

  if (peerConnection) {
    try { peerConnection.close(); } catch(e){}
    peerConnection = null;
  }

  peerConnection = new RTCPeerConnection(rtcConfig);
  peerConnection.onconnectionstatechange = () => handleConnectionStateChange(peerConnection);
  
  // Create data channel for sending commands
  dataChannel = peerConnection.createDataChannel('control', { ordered: true });
  dataChannel.onopen = () => { 
    console.log('[WebRTC Client] DataChannel control opened successfully!');
    clearOfferRetryTimer();
    isConnected.value = true; 
    isConnecting.value = false; 
    addBoundDevice(targetId.value);
    calculateFps();
    startPingPong();
  };
  dataChannel.onmessage = (e) => {
    try {
      const msg = JSON.parse(e.data);
      if (msg.type === 'PONG') {
        rtt.value = Date.now() - msg.payload.ts;
      }
    } catch(err){}
  };
  dataChannel.onclose = () => {
    console.warn('[WebRTC Client] DataChannel control closed!');
  };
  dataChannel.onerror = (err) => {
    console.error('[WebRTC Client] DataChannel error:', err);
  };
  
  peerConnection.onicecandidate = (e) => {
    if (e.candidate) {
      socket.emit('remote_candidate', { targetId: targetId.value, candidate: e.candidate, sender: myId.value });
    }
  };

  peerConnection.ontrack = (e) => {
    console.log('[WebRTC Client] ontrack event fired! Video track received:', e.streams);
    clearOfferRetryTimer();
    isConnected.value = true;
    isConnecting.value = false;
    addBoundDevice(targetId.value);
    calculateFps();
    startPingPong();
    nextTick(() => {
      if (remoteVideo.value) {
        remoteVideo.value.srcObject = e.streams[0];
        remoteVideo.value.play().catch(err => {
          console.warn('[WebRTC Client] Autoplay prevented, forcing muted play:', err);
          remoteVideo.value.muted = true;
          remoteVideo.value.play().catch(() => {});
        });
      }
    });
  };

  // 使用 myId 作为回调链路标识
  socket.emit('remote_join', myId.value);
  
  // 拨打网络协助呼叫，带上当前主控端的 peerId 便于被控电脑精准回呼
  socket.emit('remote_call', { targetId: targetId.value, sender: props.currentUser, senderPeerId: myId.value });
  
  // 发送初次协商 Offer
  clearOfferRetryTimer();
  await sendOfferNegotiate();
}

let offerRetryTimer = null;

async function sendOfferNegotiate() {
  if (isConnected.value || !peerConnection) return;
  try {
    if (peerConnection.signalingState !== 'stable') {
      console.log('[WebRTC Client] Current signaling state is', peerConnection.signalingState, ', waiting for stable.');
      return;
    }
    const offer = await peerConnection.createOffer({
      offerToReceiveVideo: true,
      voiceActivityDetection: false
    });
    const boostedOffer = boostSdpBitrate(offer, 15000);
    await peerConnection.setLocalDescription(new RTCSessionDescription(boostedOffer));
    socket.emit('remote_offer', { targetId: targetId.value, sdp: boostedOffer, sender: myId.value });
  } catch (err) {
    console.warn('[WebRTC Client] Offer generation error:', err);
  }
}

function clearOfferRetryTimer() {
  if (offerRetryTimer) {
    clearTimeout(offerRetryTimer);
    offerRetryTimer = null;
  }
}

async function handleAnswer(data) {
  if (isHostMode.value || !peerConnection) return;
  await peerConnection.setRemoteDescription(new RTCSessionDescription(data.sdp));
}

async function handleCandidate(data) {
  if (!peerConnection) return;
  await peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate));
}

// --- Core Coordinate Mapping ---
function calculateMappedCoordinates(clientX, clientY) {
  const video = remoteVideo.value;
  const wrapper = videoWrapper.value;
  if (!video || !wrapper) return null;
  const vW = video.videoWidth;
  const vH = video.videoHeight;
  if (!vW || !vH) return null;

  const wrapperRect = wrapper.getBoundingClientRect();
  if (!wrapperRect.width || !wrapperRect.height) return null;

  // 1. 将 client 坐标相对于 wrapper 中心进行逆平移与逆缩放（还原未平移、未缩放时的视口位置）
  const centerX = wrapperRect.left + wrapperRect.width / 2;
  const centerY = wrapperRect.top + wrapperRect.height / 2;

  const unscaledX = (clientX - centerX - panX.value) / (scale.value || 1) + wrapperRect.width / 2;
  const unscaledY = (clientY - centerY - panY.value) / (scale.value || 1) + wrapperRect.height / 2;

  // 2. 根据容器与视频宽高比计算 object-fit: contain 实际视频渲染区域及黑边 Offset
  const containerRatio = wrapperRect.width / wrapperRect.height;
  const videoRatio = vW / vH;

  let actualWidth, actualHeight, offsetX, offsetY;
  if (containerRatio > videoRatio) {
    actualHeight = wrapperRect.height;
    actualWidth = actualHeight * videoRatio;
    offsetX = (wrapperRect.width - actualWidth) / 2;
    offsetY = 0;
  } else {
    actualWidth = wrapperRect.width;
    actualHeight = actualWidth / videoRatio;
    offsetX = 0;
    offsetY = (wrapperRect.height - actualHeight) / 2;
  }

  // 3. 计算在真实视频内容区域内的位置并进行精准边界约束
  const clickX = unscaledX - offsetX;
  const clickY = unscaledY - offsetY;

  const clampedX = Math.max(0, Math.min(actualWidth, clickX));
  const clampedY = Math.max(0, Math.min(actualHeight, clickY));

  // 4. 精确计算归一化比例 (0.0 ~ 1.0)
  const xPercent = actualWidth > 0 ? Math.max(0, Math.min(1, clampedX / actualWidth)) : 0;
  const yPercent = actualHeight > 0 ? Math.max(0, Math.min(1, clampedY / actualHeight)) : 0;

  const x = Math.round(xPercent * vW);
  const y = Math.round(yPercent * vH);

  return { x, y, xPercent, yPercent, vW, vH };
}

// 获取虚拟鼠标光标的高精度对齐坐标
function getVirtualCursorPayload(extra = {}) {
  const video = remoteVideo.value;
  const vW = video && video.videoWidth ? video.videoWidth : 1920;
  const vH = video && video.videoHeight ? video.videoHeight : 1080;
  const xPercent = Math.max(0, Math.min(1, virtualCursor.value.x / (vW || 1)));
  const yPercent = Math.max(0, Math.min(1, virtualCursor.value.y / (vH || 1)));
  return {
    x: Math.round(virtualCursor.value.x),
    y: Math.round(virtualCursor.value.y),
    xPercent,
    yPercent,
    vW,
    vH,
    ...extra
  };
}

function showRipple(clientX, clientY) {
  if (!videoWrapper.value) return;
  const rect = videoWrapper.value.getBoundingClientRect();
  const id = Date.now() + Math.random();
  ripples.value.push({ id, x: clientX - rect.left, y: clientY - rect.top });
  setTimeout(() => {
    ripples.value = ripples.value.filter(r => r.id !== id);
  }, 600);
}

// 虚拟鼠标点击在主控端视口的位置转换渲染水波纹
function showVirtualCursorRipple() {
  const video = remoteVideo.value;
  if (!video || !videoWrapper.value) return;
  const vW = video.videoWidth;
  const vH = video.videoHeight;
  if (!vW || !vH) return;

  const containerWidth = videoWrapper.value.clientWidth;
  const containerHeight = videoWrapper.value.clientHeight;

  const containerRatio = containerWidth / containerHeight;
  const videoRatio = vW / vH;

  let actualWidth, actualHeight, offsetX, offsetY;
  if (containerRatio > videoRatio) {
    actualHeight = containerHeight;
    actualWidth = actualHeight * videoRatio;
    offsetX = (containerWidth - actualWidth) / 2;
    offsetY = 0;
  } else {
    actualWidth = containerWidth;
    actualHeight = actualWidth / videoRatio;
    offsetX = 0;
    offsetY = (containerHeight - actualHeight) / 2;
  }

  const pixelX = (virtualCursor.value.x / vW) * actualWidth + offsetX;
  const pixelY = (virtualCursor.value.y / vH) * actualHeight + offsetY;

  const centerX = containerWidth / 2;
  const centerY = containerHeight / 2;

  const finalX = (pixelX - centerX) * scale.value + centerX + panX.value;
  const finalY = (pixelY - centerY) * scale.value + centerY + panY.value;

  const id = Date.now() + Math.random();
  ripples.value.push({ id, x: finalX, y: finalY });
  setTimeout(() => {
    ripples.value = ripples.value.filter(r => r.id !== id);
  }, 600);
}

// --- Control Event Handlers ---
let lastSend = 0;
function onMouseMove(e) {
  if (isHostMode.value || !dataChannel || dataChannel.readyState !== 'open') return;
  
  if (controlMode.value === 'touch') {
    const now = Date.now();
    if (now - lastSend < 20) return; // ~50 fps
    lastSend = now;
    const coords = calculateMappedCoordinates(e.clientX, e.clientY);
    if (coords) dataChannel.send(JSON.stringify({ type: 'MOUSE_MOVE', payload: coords }));
  }
}

function onMouseDown(e) {
  if (isHostMode.value || !dataChannel || dataChannel.readyState !== 'open') return;
  const button = e.button === 0 ? 'left' : (e.button === 2 ? 'right' : 'middle');
  
  if (controlMode.value === 'touch') {
    showRipple(e.clientX, e.clientY);
    const coords = calculateMappedCoordinates(e.clientX, e.clientY);
    if (coords) {
      dataChannel.send(JSON.stringify({ type: 'MOUSE_MOVE', payload: coords }));
      dataChannel.send(JSON.stringify({ type: 'MOUSE_DOWN', payload: { button, ...coords } }));
    } else {
      dataChannel.send(JSON.stringify({ type: 'MOUSE_DOWN', payload: { button } }));
    }
  } else {
    dataChannel.send(JSON.stringify({ type: 'MOUSE_DOWN', payload: getVirtualCursorPayload({ button }) }));
  }
}

function onMouseUp(e) {
  if (isHostMode.value || !dataChannel || dataChannel.readyState !== 'open') return;
  const button = e.button === 0 ? 'left' : (e.button === 2 ? 'right' : 'middle');
  if (controlMode.value === 'touch') {
    const coords = calculateMappedCoordinates(e.clientX, e.clientY);
    if (coords) {
      dataChannel.send(JSON.stringify({ type: 'MOUSE_UP', payload: { button, ...coords } }));
    } else {
      dataChannel.send(JSON.stringify({ type: 'MOUSE_UP', payload: { button } }));
    }
  } else {
    dataChannel.send(JSON.stringify({ type: 'MOUSE_UP', payload: getVirtualCursorPayload({ button }) }));
  }
}

function sendRightClick() {
  if (isHostMode.value || !dataChannel || dataChannel.readyState !== 'open') return;
  if (controlMode.value === 'pointer') {
    dataChannel.send(JSON.stringify({ type: 'MOUSE_CLICK', payload: getVirtualCursorPayload({ button: 'right' }) }));
    showVirtualCursorRipple();
  } else {
    dataChannel.send(JSON.stringify({ type: 'MOUSE_CLICK', payload: { button: 'right' } }));
  }
}

// --- 三指滚轮手势辅助 ---
let isThreeFingerScrolling = false;
let threeFingerStartY = 0;
let threeFingerScrollInterval = null;
let currentScrollSpeed = 0;
let currentScrollDirection = 'down';

function startThreeFingerScrollTimer() {
  if (threeFingerScrollInterval) return;
  // 【核心性能优化】采样间隔由 120ms 压缩至 40ms（25 FPS 丝滑高频发送，响应速度提升 3 倍）
  threeFingerScrollInterval = setInterval(() => {
    if (isThreeFingerScrolling && currentScrollSpeed > 0 && dataChannel && dataChannel.readyState === 'open') {
      dataChannel.send(JSON.stringify({
        type: 'MOUSE_SCROLL',
        payload: { direction: currentScrollDirection, amount: currentScrollSpeed }
      }));
    }
  }, 40);
}

function stopThreeFingerScrollTimer() {
  if (threeFingerScrollInterval) {
    clearInterval(threeFingerScrollInterval);
    threeFingerScrollInterval = null;
  }
}

// --- 相对移动虚拟光标并在发送端绘制 ---
function moveVirtualCursorRelative(dx, dy) {
  const video = remoteVideo.value;
  if (!video) return;
  const vW = video.videoWidth;
  const vH = video.videoHeight;
  if (!vW || !vH) return;

  // 灵敏度提升为原本的 2 倍以上，极大降低手部移动负担
  const sensitivity = 2.8;
  const factorX = (vW / (video.clientWidth || 1920)) / (scale.value || 1) * sensitivity;
  const factorY = (vH / (video.clientHeight || 1080)) / (scale.value || 1) * sensitivity;

  virtualCursor.value.x = Math.max(0, Math.min(vW, virtualCursor.value.x + dx * factorX));
  virtualCursor.value.y = Math.max(0, Math.min(vH, virtualCursor.value.y + dy * factorY));

  if (dataChannel && dataChannel.readyState === 'open') {
    dataChannel.send(JSON.stringify({
      type: 'MOUSE_MOVE',
      payload: getVirtualCursorPayload()
    }));
  }
}

// --- 虚拟鼠标控制器手柄控制逻辑 ---
let isDraggingPad = false;
let padStartX = 0;
let padStartY = 0;
let padInitialX = 0;
let padInitialY = 0;
let lastTrackX = 0;
let lastTrackY = 0;

function onMousePadTouchStart(e) {
  const touch = e.touches[0];
  if (e.target.closest('.mouse-pad-trackpad')) {
    isDraggingPad = false;
    lastTrackX = touch.clientX;
    lastTrackY = touch.clientY;
  } else {
    isDraggingPad = true;
    padStartX = touch.clientX;
    padStartY = touch.clientY;
    padInitialX = mousePadX.value;
    padInitialY = mousePadY.value;
  }
}

function onMousePadTouchMove(e) {
  const touch = e.touches[0];
  if (isDraggingPad) {
    const dx = touch.clientX - padStartX;
    const dy = touch.clientY - padStartY;
    mousePadX.value = padInitialX + dx;
    mousePadY.value = padInitialY + dy;
  } else {
    const dx = touch.clientX - lastTrackX;
    const dy = touch.clientY - lastTrackY;
    lastTrackX = touch.clientX;
    lastTrackY = touch.clientY;
    moveVirtualCursorRelative(dx * 1.5, dy * 1.5);
  }
}

function onMousePadTouchEnd() {
  isDraggingPad = false;
}

function onMouseLeftTouchStart() {
  if (dataChannel && dataChannel.readyState === 'open') {
    dataChannel.send(JSON.stringify({ type: 'MOUSE_DOWN', payload: getVirtualCursorPayload({ button: 'left' }) }));
  }
}

function onMouseLeftTouchEnd() {
  if (dataChannel && dataChannel.readyState === 'open') {
    dataChannel.send(JSON.stringify({ type: 'MOUSE_UP', payload: getVirtualCursorPayload({ button: 'left' }) }));
  }
}

function onMouseRightClick() {
  if (dataChannel && dataChannel.readyState === 'open') {
    dataChannel.send(JSON.stringify({ type: 'MOUSE_CLICK', payload: getVirtualCursorPayload({ button: 'right' }) }));
  }
}

let wheelStartY = 0;
function onWheelTouchStart(e) {
  wheelStartY = e.touches[0].clientY;
}

function onWheelTouchMove(e) {
  const currentY = e.touches[0].clientY;
  const dy = currentY - wheelStartY;
  if (Math.abs(dy) >= 8) {
    const direction = dy > 0 ? 'down' : 'up';
    if (dataChannel && dataChannel.readyState === 'open') {
      dataChannel.send(JSON.stringify({
        type: 'MOUSE_SCROLL',
        payload: { direction, amount: 4 }
      }));
    }
    wheelStartY = currentY;
  }
}

function onWheelTouchEnd() {}

// --- Mobile Touch Gesture Handlers ---
let initialTouchX = 0;
let initialTouchY = 0;
let shouldPreventClick = false;

function onTouchStart(e) {
  if (isHostMode.value || !dataChannel || dataChannel.readyState !== 'open') return;
  
  if (e.touches.length === 3) {
    touchMode = 'three';
    shouldPreventClick = true;
    isThreeFingerScrolling = true;
    const t1 = e.touches[0];
    const t2 = e.touches[1];
    const t3 = e.touches[2];
    threeFingerStartY = (t1.clientY + t2.clientY + t3.clientY) / 3;
    currentScrollSpeed = 0;
    startThreeFingerScrollTimer();
    return;
  }
  
  if (e.touches.length === 1) {
    touchMode = 'single';
    const touch = e.touches[0];
    initialTouchX = touch.clientX;
    initialTouchY = touch.clientY;
    prevTouchX = touch.clientX;
    prevTouchY = touch.clientY;
    
    if (controlMode.value === 'touch' && !shouldPreventClick) {
      const coords = calculateMappedCoordinates(touch.clientX, touch.clientY);
      if (coords) {
        dataChannel.send(JSON.stringify({ type: 'MOUSE_MOVE', payload: coords }));
        const now = Date.now();
        if (now - lastTapTime < 300) {
          // 双击左键
          dataChannel.send(JSON.stringify({ type: 'MOUSE_CLICK', payload: { button: 'left', ...coords } }));
          dataChannel.send(JSON.stringify({ type: 'MOUSE_CLICK', payload: { button: 'left', ...coords } }));
        } else {
          dataChannel.send(JSON.stringify({ type: 'MOUSE_DOWN', payload: { button: 'left', ...coords } }));
        }
        lastTapTime = now;
        showRipple(touch.clientX, touch.clientY);
      }
    }
  } else if (e.touches.length === 2) {
    touchMode = 'multi';
    shouldPreventClick = true;
    isPinching = true;
    const t1 = e.touches[0];
    const t2 = e.touches[1];
    initialDistance = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
    initialScale = scale.value;
    prevTouchX = (t1.clientX + t2.clientX) / 2;
    prevTouchY = (t1.clientY + t2.clientY) / 2;
  }
}

function onTouchMove(e) {
  if (isHostMode.value || !dataChannel || dataChannel.readyState !== 'open') return;
  
  if (touchMode === 'three' && e.touches.length === 3) {
    const t1 = e.touches[0];
    const t2 = e.touches[1];
    const t3 = e.touches[2];
    const currentY = (t1.clientY + t2.clientY + t3.clientY) / 3;
    const dy = currentY - threeFingerStartY;
    const absDy = Math.abs(dy);
    
    // 【核心体验优化】三指滚轮非线性指数加速模型：滑动距离越大，速度呈指数倍剧烈暴增（提速 3~8 倍）
    if (absDy < 6) {
      currentScrollSpeed = 6;
    } else {
      // 指数级放大滚轮步长，上限放宽至 320
      const exponentialSpeed = Math.round(14 * Math.pow(absDy / 8, 1.45));
      currentScrollSpeed = Math.min(320, exponentialSpeed);
    }
    currentScrollDirection = dy > 0 ? 'down' : 'up';
    return;
  }
  
  if (touchMode === 'single' && e.touches.length === 1) {
    const touch = e.touches[0];
    const dx = touch.clientX - prevTouchX;
    const dy = touch.clientY - prevTouchY;
    prevTouchX = touch.clientX;
    prevTouchY = touch.clientY;
    
    if (controlMode.value === 'touch') {
      if (!shouldPreventClick) {
        const coords = calculateMappedCoordinates(touch.clientX, touch.clientY);
        if (coords) dataChannel.send(JSON.stringify({ type: 'MOUSE_MOVE', payload: coords }));
      }
    } else {
      // 虚拟光标位移折算：引入手势速度加成算法（Flick Acceleration），解决慢如蜗牛痛点
      const video = remoteVideo.value;
      if (video) {
        const vW = video.videoWidth;
        const vH = video.videoHeight;
        if (vW && vH) {
          const moveDist = Math.hypot(dx, dy);
          const accel = Math.min(2.0, 1.0 + moveDist / 20);
          const sensitivity = 2.6 * accel; // 基础提升2倍，快划时放大至5.2倍
          
          const factorX = (vW / (video.clientWidth || 1920)) / (scale.value || 1) * sensitivity;
          const factorY = (vH / (video.clientHeight || 1080)) / (scale.value || 1) * sensitivity;
          
          virtualCursor.value.x = Math.max(0, Math.min(vW, virtualCursor.value.x + dx * factorX));
          virtualCursor.value.y = Math.max(0, Math.min(vH, virtualCursor.value.y + dy * factorY));
          
          dataChannel.send(JSON.stringify({
            type: 'MOUSE_MOVE',
            payload: getVirtualCursorPayload()
          }));
        }
      }
    }
  } else if (touchMode === 'multi' && e.touches.length === 2) {
    const t1 = e.touches[0];
    const t2 = e.touches[1];
    
    const currentDistance = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
    if (initialDistance > 10) {
      const factor = currentDistance / initialDistance;
      scale.value = Math.max(1, Math.min(5, initialScale * factor));
    }
    
    const currentCenterX = (t1.clientX + t2.clientX) / 2;
    const currentCenterY = (t1.clientY + t2.clientY) / 2;
    const dx = currentCenterX - prevTouchX;
    const dy = currentCenterY - prevTouchY;
    
    panX.value += dx;
    panY.value += dy;
    
    prevTouchX = currentCenterX;
    prevTouchY = currentCenterY;
  }
}

function onTouchEnd(e) {
  if (isHostMode.value || !dataChannel || dataChannel.readyState !== 'open') return;
  
  if (isThreeFingerScrolling || e.touches.length < 3) {
    stopThreeFingerScrollTimer();
    isThreeFingerScrolling = false;
    currentScrollSpeed = 0;
  }
  
  if (shouldPreventClick) {
    // 缩放/滚动等多指操作时，彻底屏蔽点击及 MOUSE_UP 信号发送
    if (e.touches.length === 0) {
      setTimeout(() => {
        shouldPreventClick = false;
      }, 200);
      touchMode = 'none';
      isPinching = false;
    } else if (e.touches.length === 1) {
      touchMode = 'single';
      const touch = e.touches[0];
      prevTouchX = touch.clientX;
      prevTouchY = touch.clientY;
    }
    return;
  }
  
  if (touchMode === 'single') {
    if (controlMode.value === 'touch') {
      dataChannel.send(JSON.stringify({ type: 'MOUSE_UP', payload: { button: 'left' } }));
    } else {
      const touch = e.changedTouches[0];
      const moveDistance = Math.hypot(touch.clientX - initialTouchX, touch.clientY - initialTouchY);
      if (moveDistance < 10) {
        // 轻点屏幕触发虚拟光标点击，必须带上当前精确坐标
        const payload = getVirtualCursorPayload({ button: 'left' });
        dataChannel.send(JSON.stringify({ type: 'MOUSE_DOWN', payload }));
        setTimeout(() => {
          dataChannel.send(JSON.stringify({ type: 'MOUSE_UP', payload }));
        }, 30);
        showVirtualCursorRipple();
      }
    }
  }
  
  if (e.touches.length === 0) {
    touchMode = 'none';
    isPinching = false;
  } else if (e.touches.length === 1) {
    touchMode = 'single';
    const touch = e.touches[0];
    prevTouchX = touch.clientX;
    prevTouchY = touch.clientY;
  }
}

// 虚拟鼠标左键锁定与释放操作
function toggleDragLock() {
  if (isHostMode.value || !dataChannel || dataChannel.readyState !== 'open') return;
  isDragLocked.value = !isDragLocked.value;
  if (isDragLocked.value) {
    dataChannel.send(JSON.stringify({ type: 'MOUSE_DOWN', payload: { button: 'left' } }));
  } else {
    dataChannel.send(JSON.stringify({ type: 'MOUSE_UP', payload: { button: 'left' } }));
  }
}

function resetDragLock() {
  if (isDragLocked.value && dataChannel && dataChannel.readyState === 'open') {
    dataChannel.send(JSON.stringify({ type: 'MOUSE_UP', payload: { button: 'left' } }));
  }
  isDragLocked.value = false;
}

function resetView() {
  scale.value = 1;
  panX.value = 0;
  panY.value = 0;
}

function stopSession() {
  clearOfferRetryTimer();
  if (disconnectGraceTimer) {
    clearTimeout(disconnectGraceTimer);
    disconnectGraceTimer = null;
  }
  resetDragLock();
  if (pingInterval) {
    clearInterval(pingInterval);
    pingInterval = null;
  }
  if (threeFingerScrollInterval) {
    clearInterval(threeFingerScrollInterval);
    threeFingerScrollInterval = null;
  }
  // 向对端发送显式退出信令，避免 RTC 挂起导致无法二次连接
  if (targetId.value) {
    socket.emit('remote_leave', { targetId: targetId.value });
  }
  if (peerConnection) {
    peerConnection.onicecandidate = null;
    peerConnection.ontrack = null;
    peerConnection.onconnectionstatechange = null;
    peerConnection.ondatachannel = null;
    try { peerConnection.close(); } catch(e){}
    peerConnection = null;
  }
  if (localStream) {
    localStream.getTracks().forEach(t => t.stop());
    localStream = null;
  }
  if (dataChannel) {
    dataChannel.onopen = null;
    dataChannel.onclose = null;
    dataChannel.onerror = null;
    dataChannel.onmessage = null;
    try { dataChannel.close(); } catch(e){}
    dataChannel = null;
  }
  isConnected.value = false;
  isHosting.value = false;
  isConnecting.value = false;
}

// Toolbar visibility logic
function handleContainerMouseMove() {
}

// Send keyboard shortcut
function sendKey(key) {
  if (isHostMode.value || !dataChannel || dataChannel.readyState !== 'open') return;
  dataChannel.send(JSON.stringify({ type: 'KEY_DOWN', payload: { key } }));
}

// Virtual Keyboard Logic
function toggleKeyboard() {
  if (hiddenInput.value) {
    hiddenInput.value.focus();
    showKeyboardHelper.value = true;
  }
}

let pingInterval = null;
function startPingPong() {
  if (pingInterval) clearInterval(pingInterval);
  pingInterval = setInterval(() => {
    if (dataChannel && dataChannel.readyState === 'open') {
      dataChannel.send(JSON.stringify({ type: 'PING', payload: { ts: Date.now() } }));
    }
  }, 1500);
}

// --- 中文输入法 Composition 与防卡死节流 ---
const isComposing = ref(false);
const fps = ref(30);

function handleCompositionStart() {
  isComposing.value = true;
}

function handleCompositionEnd(e) {
  isComposing.value = false;
  const text = e.data || (hiddenInput.value ? hiddenInput.value.value : '');
  if (text && dataChannel && dataChannel.readyState === 'open') {
    dataChannel.send(JSON.stringify({ type: 'TYPE_TEXT', payload: { text } }));
  }
  nextTick(() => {
    if (hiddenInput.value) hiddenInput.value.value = '';
  });
}

function handleVirtualInput(e) {
  // 正在拼音录入未确认时，拦截字母发送，防止把拼音字母打上去
  if (isComposing.value) return;

  const char = e.data;
  if (char && dataChannel && dataChannel.readyState === 'open') {
    dataChannel.send(JSON.stringify({ type: 'TYPE_TEXT', payload: { text: char } }));
  }
  if (hiddenInput.value) {
    hiddenInput.value.value = '';
  }
}

let lastBackspaceTime = 0;
function handleVirtualKeyDown(e) {
  if (isHostMode.value || !dataChannel || dataChannel.readyState !== 'open') return;
  if (e.key === 'Backspace') {
    const now = Date.now();
    // 限制退格键发送最大频次为 80ms/次，防止频繁点击阻塞主进程事件队列导致卡死输入
    if (now - lastBackspaceTime < 80) return;
    lastBackspaceTime = now;
    dataChannel.send(JSON.stringify({ type: 'KEY_DOWN', payload: { key: 'BACKSPACE' } }));
  } else if (e.key === 'Enter') {
    dataChannel.send(JSON.stringify({ type: 'KEY_DOWN', payload: { key: 'ENTER' } }));
  }
}

// --- 帧率 FPS 与视频参数动态计算 ---
let fpsCount = 0;
let lastFpsTime = Date.now();
function calculateFps() {
  fpsCount++;
  const now = Date.now();
  if (now - lastFpsTime >= 1000) {
    fps.value = Math.min(60, fpsCount);
    fpsCount = 0;
    lastFpsTime = now;
  }
  if (isConnected.value) {
    requestAnimationFrame(calculateFps);
  }
}

const videoResolution = computed(() => {
  const video = remoteVideo.value;
  if (video && video.videoWidth) {
    return `${video.videoWidth}x${video.videoHeight}`;
  }
  return '1920x1080';
});

const videoQuality = computed(() => {
  const video = remoteVideo.value;
  if (video && video.videoHeight) {
    return `${video.videoHeight}P`;
  }
  return '1080P';
});
</script>

<style scoped>
.rc-subpage {
  z-index: 3000;
}
.rc-active-shell {
  position: fixed;
  inset: 0;
  width: 100%;
  height: var(--app-height, 100dvh);
  z-index: 3000;
  background: #000000;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.rc-subpage-container {
  max-width: 820px;
}
.rc-intro-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}
.rc-intro-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.rc-intro-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.06);
  color: var(--text-primary, #111827);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
:global([data-theme="dark"]) .rc-intro-icon {
  background: rgba(255, 255, 255, 0.08);
  color: #f9fafb;
}
.rc-intro-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary, #111827);
}
.rc-intro-desc {
  font-size: 12px;
  color: var(--text-secondary, #6b7280);
  margin-top: 3px;
}
.rc-status-pill {
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: rgba(34, 197, 94, 0.14);
  color: #16a34a;
  white-space: nowrap;
  flex-shrink: 0;
}
.rc-status-pill.hosting {
  background: rgba(59, 130, 246, 0.16);
  color: #2563eb;
}
.rc-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
@media (max-width: 720px) {
  .rc-grid {
    grid-template-columns: 1fr;
  }
}
.rc-panel-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rc-code-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 0 14px;
  border-bottom: 1px solid var(--lg-subpage-border, rgba(15, 23, 42, 0.1));
  background: transparent;
}
:global([data-theme="dark"]) .rc-code-box {
  background: transparent;
  border-bottom-color: rgba(255, 255, 255, 0.12);
}
.rc-code-digits {
  font-size: 30px;
  font-weight: 800;
  letter-spacing: 5px;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary, #111827);
}
.rc-copy-btn {
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}
.rc-target-input {
  width: 100%;
  height: 52px;
  padding: 0 4px;
  font-size: 22px;
  letter-spacing: 4px;
  text-align: center;
  font-weight: 700;
  border: none;
  border-bottom: 1px solid var(--lg-subpage-border, rgba(15, 23, 42, 0.12));
  border-radius: 0;
  background: transparent;
  color: var(--text-primary, #111827);
  outline: none;
  box-sizing: border-box;
}
.rc-target-input:focus {
  border-bottom-color: rgba(15, 23, 42, 0.34);
}
.rc-target-input::placeholder {
  font-size: 14px;
  letter-spacing: normal;
  font-weight: 500;
  color: var(--text-secondary, #9ca3af);
}
:global([data-theme="dark"]) .rc-target-input {
  background: transparent;
  border-bottom-color: rgba(255, 255, 255, 0.16);
  color: #f9fafb;
}
.rc-full-btn {
  width: 100%;
}
.rc-hint-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary, #6b7280);
}
.rc-link-btn {
  align-self: flex-start;
  background: transparent;
  border: none;
  padding: 2px 0;
  font-size: 12px;
  font-weight: 600;
  color: #2563eb;
  cursor: pointer;
}
.header-circle-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
}
.rc-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  justify-content: center;
  align-items: center;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.rc-modal-card {
  width: 90%;
  max-width: 500px;
  height: 80%;
  max-height: 800px;
  background: #ffffff !important;
  border-radius: 24px;
  box-shadow: 0 16px 50px rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
}

:global([data-theme="dark"]) .rc-modal-card {
  background: #1e1e1e !important;
  border-color: rgba(255, 255, 255, 0.08);
  color: #f0f0f0;
}

.rc-header {
  padding: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
}

:global([data-theme="dark"]) .rc-header {
  border-bottom-color: rgba(255, 255, 255, 0.08);
}

.rc-header h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-primary, #333);
}

.close-btn {
  font-size: 20px;
  color: #888;
  cursor: pointer;
  padding: 5px;
  background: transparent !important;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: opacity 0.2s;
}

.close-btn:hover {
  opacity: 0.7;
}

:global([data-theme="dark"]) .close-btn {
  color: #bbb;
}

.rc-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.glass-panel {
  background: rgba(255, 255, 255, 0.5);
  border-radius: 16px;
  padding: 20px;
  text-align: center;
  border: 1px solid rgba(255, 255, 255, 0.3);
  box-shadow: inset 0 2px 4px rgba(255, 255, 255, 0.5);
}

.rc-icon {
  font-size: 32px;
  margin-bottom: 12px;
}

.rc-section h3 {
  margin: 0 0 16px 0;
  font-size: 16px;
  color: #555;
  font-weight: 500;
}

.code-display {
  font-size: 36px;
  letter-spacing: 6px;
  font-weight: 800;
  color: #111;
  background: rgba(255,255,255,0.8);
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 16px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}

.glass-input {
  width: 100%;
  padding: 14px;
  font-size: 24px;
  letter-spacing: 4px;
  text-align: center;
  background: rgba(255, 255, 255, 0.8);
  border: none;
  border-radius: 12px;
  margin-bottom: 16px;
  box-sizing: border-box;
  font-weight: bold;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05) inset;
  outline: none;
}
.glass-input::placeholder {
  font-size: 16px;
  letter-spacing: normal;
  font-weight: normal;
  color: #aaa;
}

.glass-btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 12px;
  font-size: 16px;
  font-weight: bold;
  cursor: pointer;
  color: white;
  transition: all 0.2s ease;
}

.glass-btn.primary {
  background: linear-gradient(135deg, #07c160, #06ad56);
  box-shadow: 0 4px 12px rgba(7, 193, 96, 0.3);
}
.glass-btn.secondary {
  background: linear-gradient(135deg, #1890ff, #096dd9);
  box-shadow: 0 4px 12px rgba(24, 144, 255, 0.3);
}
.glass-btn.danger {
  background: linear-gradient(135deg, #ff4d4f, #d9363e);
  box-shadow: 0 4px 12px rgba(255, 77, 79, 0.3);
  width: auto;
  padding: 8px 16px;
}
.glass-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.desc-text {
  font-size: 13px;
  color: #666;
  margin: 12px 0 0 0;
}

.text-btn {
  background: none;
  border: none;
  color: #1890ff;
  font-size: 12px;
  margin-top: 12px;
  cursor: pointer;
  padding: 4px 8px;
}

.rc-divider {
  text-align: center;
  position: relative;
  color: #999;
  font-size: 12px;
  font-weight: bold;
}
.rc-divider::before, .rc-divider::after {
  content: "";
  position: absolute;
  top: 50%;
  width: 40%;
  height: 1px;
  background: rgba(0,0,0,0.1);
}
.rc-divider::before { left: 0; }
.rc-divider::after { right: 0; }

.rc-active-container {
  width: 100vw;
  height: 100vh;
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: #000;
  z-index: 150;
  overflow: hidden;
}

/* 顶部悬浮工具栏 */
.rc-toolbar {
  position: absolute;
  top: -120px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(20, 20, 20, 0.4);
  backdrop-filter: blur(25px);
  -webkit-backdrop-filter: blur(25px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 0 0 24px 24px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.3);
  display: flex;
  flex-direction: column;
  align-items: center;
  z-index: 200;
  transition: top 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  padding: 10px 24px 14px 24px;
}

.rc-toolbar.toolbar-visible {
  top: 0;
}

.toolbar-drag-handle {
  width: 36px;
  height: 4px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 2px;
  margin-bottom: 10px;
}

.toolbar-content-centered {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
}

.circular-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: center;
}

/* 极致圆形操控按钮样式 */
.circular-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.9);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  line-height: 1.2;
}

.circular-btn:hover {
  background: rgba(255, 255, 255, 0.25);
  border-color: rgba(255, 255, 255, 0.2);
}

.circular-btn:active {
  transform: scale(0.9);
}

.circular-btn.active {
  background: #07c160;
  border-color: #07c160;
  color: #fff;
}

.circular-btn.danger-btn {
  background: rgba(255, 77, 79, 0.6);
  border-color: rgba(255, 77, 79, 0.15);
}

.circular-btn.danger-btn:hover {
  background: rgba(255, 77, 79, 0.8);
}

.host-text {
  font-size: 13px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.85);
  margin-right: 8px;
}

.video-wrapper {
  flex: 1;
  width: 100%;
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: hidden; /* 保证缩放不溢出边界 */
}

video {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  image-rendering: -webkit-optimize-contrast;
  image-rendering: crisp-edges;
  transform-origin: center center;
}

.host-pulse-overlay {
  position: absolute;
  top: 40px;
  right: 40px;
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(0,0,0,0.5);
  padding: 8px 16px;
  border-radius: 20px;
  color: white;
  font-size: 14px;
  font-weight: bold;
}

.pulse-dot {
  width: 10px;
  height: 10px;
  background: #ff4d4f;
  border-radius: 50%;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255, 77, 79, 0.7); }
  70% { transform: scale(1.2); box-shadow: 0 0 0 10px rgba(255, 77, 79, 0); }
  100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255, 77, 79, 0); }
}

.ripple-effect {
  position: absolute;
  width: 20px;
  height: 20px;
  background: rgba(24, 144, 255, 0.6);
  border-radius: 50%;
  transform: translate(-50%, -50%) scale(1);
  pointer-events: none;
  animation: ripple-anim 0.6s ease-out forwards;
  z-index: 50;
}

@keyframes ripple-anim {
  0% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
  100% { transform: translate(-50%, -50%) scale(4); opacity: 0; }
}

/* --- 高阶控制专属样式 --- */

/* 虚拟光标样式 */
.virtual-cursor {
  width: 24px;
  height: 24px;
  pointer-events: none;
  z-index: 1000;
  transition: transform 0.05s ease-out; /* 光标跟手动效轻快 */
  filter: drop-shadow(0 2px 5px rgba(0,0,0,0.3));
}

/* 直控与虚拟鼠标模式切换容器 */
.mode-toggle {
  display: flex;
  background: rgba(0, 0, 0, 0.08);
  border-radius: 8px;
  padding: 2px;
  margin-right: 8px;
}

.mode-btn {
  background: transparent;
  border: none;
  outline: none;
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 6px;
  cursor: pointer;
  color: #555;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.mode-btn.active {
  background: #fff;
  color: #1890ff;
  box-shadow: 0 2px 6px rgba(0,0,0,0.1);
}

:global([data-theme="dark"]) .mode-btn.active {
  background: #333;
  color: #1890ff;
}

/* 拖拽锁定激活高亮 */
.tool-btn.drag-lock-btn.locked {
  background: #07c160 !important;
  color: white !important;
  border-color: #07c160 !important;
}

/* 键盘辅助快捷功能条 */
.keyboard-helper-bar {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  padding: 10px 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 110;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(255,255,255,0.4);
  max-width: 95vw;
  animation: slide-up 0.25s cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

:global([data-theme="dark"]) .keyboard-helper-bar {
  background: rgba(30, 30, 30, 0.85);
  border-color: rgba(255,255,255,0.1);
}

@keyframes slide-up {
  from { transform: translate(-50%, 100px); opacity: 0; }
  to { transform: translate(-50%, 0); opacity: 1; }
}

.helper-btn {
  background: rgba(0,0,0,0.06);
  border: 1px solid rgba(0,0,0,0.1);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  color: var(--text-primary);
  min-width: 46px;
  display: flex;
  justify-content: center;
  align-items: center;
  touch-action: manipulation;
}

:global([data-theme="dark"]) .helper-btn {
  background: rgba(255,255,255,0.08);
  border-color: rgba(255,255,255,0.1);
}

.helper-btn:active {
  transform: scale(0.92);
  background: rgba(0,0,0,0.15);
}

.helper-arrow-pad {
  display: grid;
  grid-template-columns: repeat(3, 34px);
  grid-template-rows: repeat(2, 30px);
  gap: 4px;
  margin-left: 6px;
}

.helper-btn.arrow {
  padding: 0;
  min-width: 0;
  font-size: 11px;
}

.helper-btn.arrow:nth-child(1) { grid-column: 2; grid-row: 1; } /* UP */
.helper-btn.arrow:nth-child(2) { grid-column: 2; grid-row: 2; } /* DOWN */
.helper-btn.arrow:nth-child(3) { grid-column: 1; grid-row: 2; } /* LEFT */
.helper-btn.arrow:nth-child(4) { grid-column: 3; grid-row: 2; } /* RIGHT */

.helper-divider {
  width: 1px;
  height: 30px;
  background: rgba(0,0,0,0.1);
  margin: 0 4px;
}

.helper-btn.close-bar {
  background: rgba(255, 77, 79, 0.1);
  color: #ff4d4f;
  border-color: rgba(255, 77, 79, 0.2);
  font-size: 12px;
  min-width: 32px;
  padding: 8px;
}

/* 悬浮控制球：右下角透明磨砂气泡 */
.rc-floating-ball-bottom {
  position: absolute;
  right: 20px;
  bottom: 20px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 18px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
  z-index: 105;
  cursor: pointer;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  touch-action: none;
}

:global([data-theme="dark"]) .rc-floating-ball-bottom {
  background: rgba(0, 0, 0, 0.4);
  border-color: rgba(255, 255, 255, 0.1);
}

.rc-floating-ball-bottom:active {
  transform: scale(0.9) rotate(15deg);
  background: rgba(255, 255, 255, 0.3);
}

/* 快捷绑定设备卡片 */
.bound-devices-section {
  width: 100%;
  margin-top: 16px;
  border-top: 1px dashed rgba(0, 0, 0, 0.15);
  padding-top: 12px;
}

:global([data-theme="dark"]) .bound-devices-section {
  border-top-color: rgba(255, 255, 255, 0.15);
}

.bound-title {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 8px;
  text-align: left;
}

.bound-device-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 150px;
  overflow-y: auto;
}

.bound-device-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px !important;
  background: rgba(0, 0, 0, 0.03) !important;
  border: 1px solid rgba(0, 0, 0, 0.05) !important;
  border-radius: 12px !important;
  cursor: pointer;
  transition: all 0.2s ease;
}

:global([data-theme="dark"]) .bound-device-card {
  background: rgba(255, 255, 255, 0.04) !important;
  border-color: rgba(255, 255, 255, 0.05) !important;
}

.bound-device-card:hover {
  background: rgba(24, 144, 255, 0.08) !important;
  border-color: rgba(24, 144, 255, 0.2) !important;
}

.dev-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}

.dev-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.dev-id {
  font-size: 11px;
  color: var(--text-secondary);
}

.dev-delete-btn {
  background: transparent;
  border: none;
  color: #ff4d4f;
  font-size: 14px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: background 0.2s;
}

.dev-delete-btn:hover {
  background: rgba(255, 77, 79, 0.1);
}

/* 极简物理参数仪表盘样式（左下角） */
.rc-status-overlay {
  position: absolute;
  bottom: 20px;
  left: 20px;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 14px;
  padding: 4px 10px;
  display: flex;
  align-items: center;
  z-index: 102;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  pointer-events: none;
}

:global([data-theme="dark"]) .rc-status-overlay {
  background: rgba(20, 20, 20, 0.55);
  border-color: rgba(255, 255, 255, 0.08);
}

.status-item {
  font-size: 11px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.85);
  display: flex;
  align-items: center;
  letter-spacing: 0.2px;
}

/* 右下角极简操作悬浮按钮组 */
.rc-floating-action-group {
  position: absolute;
  right: 20px;
  bottom: 20px;
  display: flex;
  align-items: center;
  gap: 10px;
  z-index: 105;
}

/* 微信返回键同款：透明悬浮磨砂圆纽 */
.action-circle-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.9);
  font-size: 11px;
  font-weight: 600;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
  cursor: pointer;
  padding: 0;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  line-height: 1.2;
}

:global([data-theme="dark"]) .action-circle-btn {
  background: rgba(0, 0, 0, 0.4);
  border-color: rgba(255, 255, 255, 0.1);
}

.action-circle-btn:active {
  transform: scale(0.9);
  background: rgba(255, 255, 255, 0.3);
}

.action-circle-btn.active {
  background: #07c160 !important;
  border-color: #07c160 !important;
  color: #fff !important;
}

.action-circle-btn.danger {
  background: rgba(255, 77, 79, 0.6) !important;
  border-color: rgba(255, 77, 79, 0.15) !important;
}

.action-circle-btn.danger:active {
  background: rgba(255, 77, 79, 0.8) !important;
}

.host-badge {
  font-size: 12px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.9);
  background: rgba(0, 0, 0, 0.5);
  padding: 4px 10px;
  border-radius: 12px;
  margin-right: 4px;
}

/* UU远程同款——虚拟鼠标控制器手柄样式 */
.virtual-mouse-pad {
  width: 220px;
  background: rgba(25, 25, 25, 0.7);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 20px;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.4);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  user-select: none;
  touch-action: none;
}

:global([data-theme="dark"]) .virtual-mouse-pad {
  background: rgba(15, 15, 15, 0.75);
}

/* 鼠标头部左右键与滚轮 */
.mouse-pad-buttons {
  display: flex;
  justify-content: space-between;
  align-items: stretch;
  gap: 6px;
  height: 54px;
}

.mouse-btn-left,
.mouse-btn-right {
  flex: 1;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  color: rgba(255, 255, 255, 0.9);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mouse-btn-left:active,
.mouse-btn-right:active {
  background: rgba(255, 255, 255, 0.25);
}

/* 滚轮滑块区域 */
.mouse-pad-wheel {
  width: 48px;
  background: rgba(255, 255, 255, 0.08);
  border: 1.5px dashed rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  color: rgba(255, 255, 255, 0.75);
  font-size: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  cursor: ns-resize;
}

.mouse-pad-wheel:active {
  background: rgba(255, 255, 255, 0.2);
}

/* 下部滑动移动光标与面板区域 */
.mouse-pad-trackpad {
  height: 80px;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  display: flex;
  justify-content: center;
  align-items: center;
  color: rgba(255, 255, 255, 0.45);
  font-size: 11px;
  cursor: move;
}

.glass-btn.self-ctrl-btn {
  background: linear-gradient(135deg, rgba(7, 193, 96, 0.45) 0%, rgba(9, 187, 7, 0.3) 100%) !important;
  border-color: rgba(7, 193, 96, 0.3) !important;
  color: #fff !important;
}
.glass-btn.self-ctrl-btn:active {
  background: linear-gradient(135deg, rgba(7, 193, 96, 0.6) 0%, rgba(9, 187, 7, 0.45) 100%) !important;
}
</style>
