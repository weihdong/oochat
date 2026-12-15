<template>
  <div class="live-room-container">
    <!-- 视频层 -->
    <div id="live-video-box" class="video-layer" 
         :style="{ transform: `scale(${videoScale})`, 'object-fit': videoFit }"
         @touchstart="onTouchStart"
         @touchmove="onTouchMove"
         @touchend="onTouchEnd">
    </div>

    <!-- 顶部状态栏 -->
    <div class="top-bar">
      <!-- 左上角返回 -->
      <div class="circle-btn glass-panel" @click="leaveRoom">
        <svg viewBox="0 0 24 24" width="20" height="20" stroke="white" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
      </div>
      <!-- 右上角胶囊信息 -->
      <div class="capsule-box glass-panel">
        <div class="host-avatar" :style="{ backgroundImage: `url(${getFileUrl(hostAvatar)})` }"></div>
        <div class="host-text">
          <span class="host-name">{{ hostName }}</span>
          <span class="live-duration">{{ durationStr }}</span>
        </div>
        <div class="viewers-count">{{ viewers }} 人在看</div>
      </div>
    </div>

    <!-- 直播信息横幅 -->
    <div class="live-info-banner glass-panel" v-if="roomInfoDisplay?.title">
      <span class="live-title">{{ roomInfoDisplay.title }}</span>
      <span class="live-tags">{{ roomInfoDisplay.tags }}</span>
    </div>

    <!-- 底部互动区 -->
    <div class="bottom-area">
      <!-- 弹幕列表 -->
      <div class="chat-list" ref="chatListRef">
        <div class="chat-msg" v-for="msg in chatMessages" :key="msg.id">
          <span class="msg-sender">{{ msg.senderName }}:</span>
          <span class="msg-content">{{ msg.content }}</span>
        </div>
      </div>

      <!-- 控制栏 -->
      <div class="control-bar">
        <!-- 观众视角 -->
        <template v-if="!isHost">
          <div class="input-trigger glass-panel" @click="showInput = true">说点什么...</div>
          <div class="action-btn glass-panel" @click="showGiftPanel = true">
            <span style="font-size:18px">🎁</span>
          </div>
          <div class="action-btn glass-panel" @click="sendHeart">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="white"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"></path></svg>
          </div>
        </template>
        <!-- 主播视角 -->
        <template v-else>
          <div class="action-btn glass-panel" @click="openSettings">
            <span style="font-size:18px">⚙️</span>
          </div>
          <div class="action-btn glass-panel" @click="switchCamera">
            <svg viewBox="0 0 24 24" width="22" height="22" stroke="white" stroke-width="2" fill="none"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="14" x2="9" y2="14"></line><polyline points="9 21 4 21 4 16"></polyline><line x1="20" y1="10" x2="15" y2="10"></line><path d="M21 3l-6 6"></path><path d="M3 21l6-6"></path></svg>
          </div>
          <div class="action-btn glass-panel danger" @click="leaveRoom">结束</div>
        </template>
      </div>
    </div>

    <!-- 点击播放遮罩层 (解决浏览器自动播放限制) -->
    <div class="play-overlay glass-panel-dark" v-if="showPlayBtn" @click="forcePlayStream">
      <div class="play-icon">▶️ 点击播放直播画面</div>
    </div>

    <!-- 弹幕输入层 -->
    <div class="input-overlay" v-if="showInput" @click.self="showInput = false">
      <div class="input-box">
        <input type="text" v-model="inputText" placeholder="和大家说点什么..." ref="inputRef" @keyup.enter="sendChat" />
        <button @click="sendChat">发送</button>
      </div>
    </div>

    <!-- 礼物选择面板 -->
    <transition name="slide-up">
      <div class="gift-panel" v-if="showGiftPanel">
        <div class="gift-header">
           <span>送礼物</span>
           <span @click="showGiftPanel=false" style="font-size:24px; cursor:pointer">&times;</span>
        </div>
        <div class="gift-list">
           <div class="gift-item" v-for="g in gifts" :key="g.id" @click="sendGift(g)">
              <div class="gift-icon">{{ g.icon }}</div>
              <div class="gift-name">{{ g.name }}</div>
           </div>
        </div>
      </div>
    </transition>

    <!-- 屏幕巨大动效层 -->
    <div class="gift-anim-layer" v-if="currentGift" :key="giftKey">
      <div class="gift-anim-content">
        <div class="gift-sender-text">{{ currentGift.sender }} 送出了</div>
        <div class="gift-huge-icon shake-anim">{{ currentGift.gift.icon }}</div>
        <div class="gift-huge-name text-glitch-anim">{{ currentGift.gift.name }}</div>
      </div>
    </div>

    <!-- 点赞动画层 -->
    <div class="heart-container" ref="heartContainerRef"></div>

    <!-- 开播设置台 / 运行中设备控制台（参考我的页面样式规范） -->
    <transition name="fade">
      <div class="settings-overlay" v-if="showSettingsPanel" @click.self="handleOverlayClick">
         <div class="my-center-card custom-live-card glass-element bounce-in">
            <div class="modal-header">
              <h2>{{ hasStartedLive ? '直播控制台' : '开启直播' }}</h2>
              <span class="close-btn bounce-active" @click="hasStartedLive ? showSettingsPanel = false : $emit('close')">✕</span>
            </div>
            
            <div class="modal-body-content">
              <template v-if="!hasStartedLive">
                <div class="form-group">
                  <label>直播间标题</label>
                  <input v-model="liveConfig.title" placeholder="给直播间起个响亮的名字" class="glass-input" />
                </div>
                <div class="form-group">
                  <label>直播间简介</label>
                  <textarea v-model="liveConfig.description" placeholder="介绍一下你的直播内容吧" rows="2" class="glass-input"></textarea>
                </div>
                <div class="form-group">
                  <label>标签 (空格分隔)</label>
                  <input v-model="liveConfig.tags" placeholder="例如：生活 颜值 游戏" class="glass-input" />
                </div>
              </template>

              <div class="form-group">
                <label>设备控制</label>
                <div class="toggle-row">
                   <span>启用麦克风</span>
                   <input type="checkbox" v-model="liveConfig.audioEnabled" @change="toggleAudio" />
                </div>
                <div class="toggle-row">
                   <span>启用摄像头</span>
                   <input type="checkbox" v-model="liveConfig.videoEnabled" @change="toggleVideo" />
                </div>
                <div class="toggle-row">
                   <span>分享屏幕</span>
                   <input type="checkbox" v-model="liveConfig.screenEnabled" @change="toggleScreen" />
                </div>
              </div>

              <div class="form-group" v-if="cameras.length > 0">
                 <label>选择摄像头</label>
                 <select v-model="selectedCamera" @change="switchCameraDev" class="glass-input">
                    <option v-for="cam in cameras" :key="cam.deviceId" :value="cam.deviceId">{{ cam.label || '摄像头' }}</option>
                 </select>
              </div>
            </div>

            <div class="modal-footer-actions">
               <button class="action-btn cancel-btn bounce-active" @click="hasStartedLive ? showSettingsPanel = false : $emit('close')">
                 {{ hasStartedLive ? '关闭面板' : '取消退出' }}
               </button>
               <button class="action-btn confirm-btn bounce-active" @click="confirmSettings">
                  {{ hasStartedLive ? '完成设置' : '🚀 开启直播' }}
               </button>
            </div>
         </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { socket } from '../utils/socket';
import TRTC from 'trtc-js-sdk';

const props = defineProps({ roomId: String, isHost: { type: Boolean, default: undefined }, currentUser: String });
const emit = defineEmits(['close']);

const route = useRoute();
const router = useRouter();
const roomId = props.roomId || route.params.roomId || ''; 
const currentUser = props.currentUser || localStorage.getItem('wechat_username') || 'Guest';
const myProfile = JSON.parse(localStorage.getItem(`profile_cache_${currentUser}`) || '{}');
const myNickname = myProfile.nickname || currentUser;

const isHost = computed(() => props.isHost !== undefined ? props.isHost : roomId === `live_${currentUser}`);
const hostName = ref(isHost.value ? myNickname : '加载中...');
const hostAvatar = ref(isHost.value ? myProfile.avatar : '');
const viewers = ref(0);
const roomInfoDisplay = ref(null);

const hasStartedLive = ref(!isHost.value);
const showSettingsPanel = ref(isHost.value);
const liveConfig = ref({ title: '', description: '', tags: '', audioEnabled: true, videoEnabled: true, screenEnabled: false });
const cameras = ref([]);
const selectedCamera = ref('');

const chatMessages = ref([]);
const chatListRef = ref(null);
const showInput = ref(false);
const inputText = ref('');
const inputRef = ref(null);
const heartContainerRef = ref(null);
const showPlayBtn = ref(false);
let pendingStream = null;

// 直播画面缩放与自适应
const videoScale = ref(1);
const videoFit = ref('cover');
let initialDistance = 0;
let initialScale = 1;

const getDistance = (touches) => {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
};

const onTouchStart = (e) => {
    if (e.touches.length === 2) {
        initialDistance = getDistance(e.touches);
        initialScale = videoScale.value;
    }
};

const onTouchMove = (e) => {
    if (e.touches.length === 2) {
        e.preventDefault(); // 阻止浏览器默认滚动缩放
        const currentDistance = getDistance(e.touches);
        const scaleDiff = currentDistance / initialDistance;
        let newScale = initialScale * scaleDiff;
        if (newScale < 0.3) newScale = 0.3;
        if (newScale > 5) newScale = 5;
        videoScale.value = newScale;

        // 如果用户尝试双指缩得更小，自动帮他切换成完整显示（contain）
        if (videoScale.value < 0.95 && videoFit.value === 'cover') {
            toggleVideoFit('contain');
        }
    }
};

const onTouchEnd = () => {
    // 释放后稍微平滑回弹小于 1 的比例，以免缩得过小留太多黑边，或者维持原样
    if (videoScale.value < 1 && videoFit.value === 'contain') {
        videoScale.value = 1;
    }
};

const toggleVideoFit = (force) => {
    if (typeof force === 'string') {
        videoFit.value = force;
    } else {
        videoFit.value = videoFit.value === 'cover' ? 'contain' : 'cover';
    }
    videoScale.value = 1; 
    const videoEl = document.querySelector('#live-video-box video');
    if(videoEl) videoEl.style.setProperty('object-fit', videoFit.value, 'important');
};

// 礼物机制变量
const showGiftPanel = ref(false);
const currentGift = ref(null);
const giftKey = ref(0);
const gifts = [
    { id: 1, name: '666', icon: '👍' },
    { id: 2, name: '马上来财', icon: '💰' },
    { id: 3, name: '豪车', icon: '🏎️' },
    { id: 4, name: '火箭', icon: '🚀' },
    { id: 5, name: '钻石', icon: '💎' }
];

// 直播时长
const duration = ref(0);
const durationStr = computed(() => {
    const m = Math.floor(duration.value / 60).toString().padStart(2, '0');
    const s = (duration.value % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
});
let timer = null;

let client = null;
let localStream = null;

const trtcRoomId = Math.abs(parseInt((roomId || '').replace(/\D/g, '')) % 1000000) || 123456;
const BACKEND_URL = '';
const getFileUrl = (path) => { if (!path) return ''; if (path.startsWith('http')) return path; if (path.startsWith('blob:')) return path; if (path.startsWith('/')) return `${BACKEND_URL}${path}`; return `${BACKEND_URL}/${path}`; };

const initLive = async () => {
    socket.emit('join_live_room', roomId);
    socket.on('live_viewers_update', (count) => { viewers.value = count; });
    socket.on('live_msg_receive', (msg) => {
        chatMessages.value.push(msg);
        if (chatMessages.value.length > 50) chatMessages.value.shift();
        nextTick(() => { if (chatListRef.value) chatListRef.value.scrollTop = chatListRef.value.scrollHeight; });
    });
    socket.on('live_heart_receive', () => { triggerHeartAnim(); });
    socket.on('live_gift_receive', (data) => {
        currentGift.value = null;
        nextTick(() => {
            currentGift.value = data;
            giftKey.value++;
            setTimeout(() => { if(currentGift.value === data) currentGift.value = null; }, 5000);
        });
    });
    socket.on('live_ended', () => {
        if (!isHost.value) {
            leaveRoom(true);
        }
    });

    // TRTC 初始化
    try {
        const sigRes = await new Promise(resolve => socket.emit('get_trtc_sig', resolve));
        if (!sigRes.success) throw new Error(sigRes.error);

        client = TRTC.createClient({ mode: 'live', sdkAppId: sigRes.sdkAppId, userId: currentUser, userSig: sigRes.userSig });

        if (!isHost.value) {
            // 观众只接收
            client.on('stream-added', event => { client.subscribe(event.stream); });
            client.on('stream-subscribed', event => {
                const remoteStream = event.stream;
                pendingStream = remoteStream;
                remoteStream.play('live-video-box').then(() => {
                    const videoEl = document.querySelector('#live-video-box video');
                    if(videoEl) videoEl.style.setProperty('object-fit', videoFit.value, 'important');
                }).catch(e => {
                    if (e.name === 'NotAllowedError' || e.message.includes('Audio play failed')) {
                        showPlayBtn.value = true;
                    }
                });
            });
            await client.join({ roomId: trtcRoomId, role: 'audience' });
            // 自动发送进入房间消息
            socket.emit('send_live_msg', { roomId, content: '进入了直播间', senderName: myNickname, senderAvatar: myProfile.avatar });
        }
    } catch (e) {
        console.error('直播初始化失败:', e);
        alert('加载直播失败');
    }
};

const forcePlayStream = () => {
    if (pendingStream) {
        pendingStream.resume().then(() => {
            showPlayBtn.value = false;
        }).catch(e => {
            pendingStream.play('live-video-box');
            showPlayBtn.value = false;
        });
    }
};

const initTRTCForHost = async () => {
    if (!client) {
        const sigRes = await new Promise(resolve => socket.emit('get_trtc_sig', resolve));
        client = TRTC.createClient({ mode: 'live', sdkAppId: sigRes.sdkAppId, userId: currentUser, userSig: sigRes.userSig });
    }
    await client.join({ roomId: trtcRoomId, role: 'anchor' });
    localStream = TRTC.createStream({ 
        userId: currentUser, 
        audio: liveConfig.value.audioEnabled, 
        video: liveConfig.value.screenEnabled ? false : liveConfig.value.videoEnabled, 
        screen: liveConfig.value.screenEnabled, 
        cameraId: liveConfig.value.screenEnabled ? undefined : selectedCamera.value 
    });
    await localStream.initialize();
    localStream.play('live-video-box').then(() => {
        const videoEl = document.querySelector('#live-video-box video');
        if(videoEl) videoEl.style.setProperty('object-fit', videoFit.value, 'important');
    });
    await client.publish(localStream);
};

const sendChat = () => {
    if (!inputText.value.trim()) return;
    socket.emit('send_live_msg', { roomId, content: inputText.value, senderName: myNickname, senderAvatar: myProfile.avatar });
    inputText.value = '';
    showInput.value = false;
};

const sendGift = (g) => {
    showGiftPanel.value = false;
    socket.emit('live_gift', { roomId, gift: g, sender: myNickname });
};

const sendHeart = () => {
    socket.emit('live_heart', roomId);
    triggerHeartAnim();
};

const triggerHeartAnim = () => {
    if (!heartContainerRef.value) return;
    const heart = document.createElement('div');
    heart.className = 'fly-heart';
    heart.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30" fill="#ff2442"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"></path></svg>';
    const startX = Math.random() * 40 - 20;
    heart.style.left = `calc(50% + ${startX}px)`;
    heartContainerRef.value.appendChild(heart);
    setTimeout(() => { heart.remove(); }, 2000);
};

const openSettings = async () => {
    showSettingsPanel.value = true;
    try {
        cameras.value = await TRTC.getCameras();
        if(!selectedCamera.value && cameras.value.length > 0) selectedCamera.value = cameras.value[0].deviceId;
    } catch(e) {}
};

const confirmSettings = async () => {
    if (!hasStartedLive.value) {
        socket.emit('start_live', { 
            hostName: myNickname, 
            hostAvatar: myProfile.avatar,
            title: liveConfig.value.title,
            description: liveConfig.value.description,
            tags: liveConfig.value.tags
        }, async (res) => {
            if (res.success) {
                hasStartedLive.value = true;
                showSettingsPanel.value = false;
                await initTRTCForHost();
                // 主播也显示同步后的信息
                roomInfoDisplay.value = { title: liveConfig.value.title, tags: liveConfig.value.tags };
                socket.emit('get_active_lives', (list) => {
                    const ri = list.find(l => l.roomId === roomId);
                    if(ri && !timer) {
                        duration.value = Math.floor((Date.now() - ri.startTime) / 1000);
                        timer = setInterval(() => duration.value++, 1000);
                    }
                });
            } else { alert('启动失败'); }
        });
    } else {
        alert('请输入直播间标题');
    }
};

const handleOverlayClick = () => {
    if (!hasStartedLive.value) {
        leaveRoom();
    } else {
        showSettingsPanel.value = false;
    }
};

const toggleAudio = () => { if(localStream) { liveConfig.value.audioEnabled ? localStream.unmuteAudio() : localStream.muteAudio(); } };
const toggleVideo = () => { if(localStream) { liveConfig.value.videoEnabled ? localStream.unmuteVideo() : localStream.muteVideo(); } };
const toggleScreen = async () => {
    if(!client) return;
    try {
        const newStream = TRTC.createStream({ 
            userId: currentUser, 
            audio: liveConfig.value.audioEnabled, 
            video: liveConfig.value.screenEnabled ? false : liveConfig.value.videoEnabled, 
            screen: liveConfig.value.screenEnabled, 
            cameraId: liveConfig.value.screenEnabled ? undefined : selectedCamera.value 
        });
        await newStream.initialize();
        
        if (localStream) {
            await client.unpublish(localStream);
            localStream.stop(); 
            localStream.close();
        }
        
        localStream = newStream;
        localStream.play('live-video-box').then(() => {
             const videoEl = document.querySelector('#live-video-box video');
             if(videoEl) videoEl.style.setProperty('object-fit', videoFit.value, 'important');
        });
        await client.publish(localStream);
    } catch(e) {
        console.error("屏幕/视频切换失败:", e);
        // 回退开关状态
        liveConfig.value.screenEnabled = false;
    }
};

const switchCameraDev = async () => {
    if(localStream && !liveConfig.value.screenEnabled) {
        await localStream.switchDevice('video', selectedCamera.value);
    }
};

const switchCamera = async () => {
    if(!localStream || liveConfig.value.screenEnabled) return;
    try {
        const cams = await TRTC.getCameras();
        if(cams.length > 1) {
            const currentId = localStream.getVideoTrack().getSettings().deviceId;
            const nextCamera = cams.find(c => c.deviceId !== currentId) || cams[0];
            selectedCamera.value = nextCamera.deviceId;
            await localStream.switchDevice('video', nextCamera.deviceId);
        }
    } catch(e) {}
};

const leaveRoom = async (fromServer = false) => {
    socket.emit('leave_live_room', roomId);
    if (isHost.value && !fromServer) { socket.emit('end_live', roomId); }
    
    if (localStream) { localStream.stop(); localStream.close(); localStream = null; }
    if (client) { await client.leave(); client.destroy(); client = null; }
    
    if (props.roomId) {
        emit('close');
    } else {
        router.replace('/');
    }
};

watch(() => showInput.value, (val) => { if (val) nextTick(() => { inputRef.value?.focus(); }); });

onMounted(() => { 
    if (!isHost.value) {
        socket.emit('get_active_lives', (list) => {
            const roomInfo = list.find(l => l.roomId === roomId);
            if (roomInfo) { 
                hostName.value = roomInfo.hostName; 
                hostAvatar.value = roomInfo.hostAvatar; 
                roomInfoDisplay.value = roomInfo;
                duration.value = Math.floor((Date.now() - roomInfo.startTime) / 1000);
                timer = setInterval(() => duration.value++, 1000);
            }
        });
        initLive(); 
    } else {
        openSettings();
        initLive(); // 先挂载事件监听
    }
});
onUnmounted(() => { 
    leaveRoom(); 
    if(timer) clearInterval(timer);
});
</script>

<style scoped>
.live-room-container { position: fixed; inset: 0; background: #000; z-index: 10000; display: flex; flex-direction: column; overflow: hidden; font-family: -apple-system, sans-serif; }
.video-layer { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; transform-origin: center; transition: transform 0.1s ease-out; }
:deep(.video-layer video) { width: 100%; height: 100%; }

.top-bar { position: absolute; top: env(safe-area-inset-top, 20px); left: 15px; right: 15px; display: flex; justify-content: space-between; align-items: flex-start; z-index: 10; }
.glass-panel { background: rgba(0,0,0,0.3); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border-radius: 20px; }
.host-info { display: flex; align-items: center; padding: 4px; padding-right: 12px; gap: 8px; }
.host-avatar { width: 36px; height: 36px; border-radius: 50%; background-size: cover; background-position: center; background-color: #333; }
.host-text { display: flex; flex-direction: column; }
.host-name { color: white; font-size: 14px; font-weight: bold; text-shadow: 0 1px 2px rgba(0,0,0,0.5); }
.viewers-count { color: rgba(255,255,255,0.8); font-size: 11px; }
.follow-btn { background: #ff2442; color: white; font-size: 12px; font-weight: bold; padding: 4px 10px; border-radius: 12px; margin-left: 4px; }
.close-btn { width: 32px; height: 32px; display: flex; justify-content: center; align-items: center; border-radius: 50%; cursor: pointer; }

.bottom-area { position: absolute; bottom: 0; left: 0; right: 0; padding: 15px; padding-bottom: env(safe-area-inset-bottom, 20px); z-index: 10; background: linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 100%); pointer-events: none; display: flex; flex-direction: column; gap: 15px; }
.chat-list { max-height: 250px; overflow-y: auto; pointer-events: auto; display: flex; flex-direction: column; gap: 8px; mask-image: linear-gradient(to bottom, transparent, black 20%); -webkit-mask-image: linear-gradient(to bottom, transparent, black 20%); scrollbar-width: none; }
.chat-list::-webkit-scrollbar { display: none; }
.chat-msg { background: rgba(0,0,0,0.3); backdrop-filter: blur(5px); border-radius: 12px; padding: 6px 12px; display: inline-block; max-width: 80%; align-self: flex-start; word-break: break-all; transition: all 0.3s ease; }
.msg-sender { color: #ffeb3b; font-size: 13px; font-weight: bold; margin-right: 6px; }
.msg-content { color: white; font-size: 14px; }

.control-bar { display: flex; justify-content: space-between; align-items: center; pointer-events: auto; gap: 10px; }
.input-trigger { flex: 1; padding: 10px 15px; color: rgba(255,255,255,0.7); font-size: 14px; cursor: pointer; }
.action-btn { width: 40px; height: 40px; display: flex; justify-content: center; align-items: center; border-radius: 50%; cursor: pointer; flex-shrink: 0; }
.action-btn.danger { background: rgba(255,36,66,0.8); color: white; font-size: 12px; font-weight: bold; }

.input-overlay { position: fixed; inset: 0; background: transparent; z-index: 100; display: flex; flex-direction: column; justify-content: flex-end; }
.input-box { background: white; padding: 10px 15px; padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px)); display: flex; gap: 10px; }
.input-box input { flex: 1; border: none; background: #f0f0f0; padding: 10px 15px; border-radius: 20px; outline: none; font-size: 15px; }
.input-box button { border: none; background: #ff2442; color: white; padding: 0 15px; border-radius: 20px; font-weight: bold; }

.heart-container { position: absolute; right: 20px; bottom: 80px; width: 60px; height: 200px; pointer-events: none; z-index: 5; }
:global(.fly-heart) { position: absolute; bottom: 0; opacity: 1; animation: floatUp 2s cubic-bezier(0.25, 1, 0.5, 1) forwards; }
@keyframes floatUp { 0% { transform: translateY(0) scale(0.5); opacity: 0; } 20% { transform: translateY(-20px) scale(1.2); opacity: 1; } 100% { transform: translateY(-150px) scale(1); opacity: 0; } }

/* 新增的 UI 样式 */
.capsule-box { display: flex; align-items: center; padding: 4px 12px 4px 4px; gap: 8px; border-radius: 30px; }
.circle-btn { width: 36px; height: 36px; display: flex; justify-content: center; align-items: center; border-radius: 50%; cursor: pointer; flex-shrink: 0; }
.live-duration { color: #ffeb3b; font-size: 11px; font-weight: bold; }
.viewers-count { color: white; font-size: 12px; margin-left: 6px; padding-left: 6px; border-left: 1px solid rgba(255,255,255,0.3); font-weight: 500; }

.live-info-banner { position: absolute; top: calc(env(safe-area-inset-top, 20px) + 50px); left: 15px; padding: 6px 12px; border-radius: 20px; display: flex; flex-direction: column; z-index: 9; }
.live-title { color: white; font-size: 13px; font-weight: bold; }
.live-tags { color: #ffeb3b; font-size: 11px; margin-top: 2px; }

.fit-toggle-btn { position: absolute; top: env(safe-area-inset-top, 20px); right: 15px; padding: 6px 12px; display: flex; align-items: center; justify-content: center; z-index: 15; cursor: pointer; color: white; font-size: 12px; font-weight: bold; transition: all 0.3s ease; }
.fit-toggle-btn:active { transform: scale(0.9); }

/* 礼物面板 */
.gift-panel { position: absolute; bottom: 0; left: 0; right: 0; z-index: 9999; background: rgba(0,0,0,0.7); backdrop-filter: blur(15px); -webkit-backdrop-filter: blur(15px); border-top-left-radius: 20px; border-top-right-radius: 20px; padding: 20px; padding-bottom: calc(20px + env(safe-area-inset-bottom, 10px)); color: white; pointer-events: auto; }
.gift-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; font-weight: bold; }
.gift-list { display: flex; overflow-x: auto; gap: 15px; scrollbar-width: none; }
.gift-item { display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 60px; cursor: pointer; }
.gift-icon { font-size: 40px; background: rgba(255,255,255,0.1); padding: 10px; border-radius: 16px; border: 1px solid rgba(255,255,255,0.2); transition: transform 0.2s; }
.gift-item:active .gift-icon { transform: scale(0.9); }
.gift-name { font-size: 12px; color: #ddd; }

/* 礼物夸张动效层 */
.gift-anim-layer { position: absolute; inset: 0; pointer-events: none; z-index: 500; display: flex; justify-content: center; align-items: center; }
.gift-anim-content { display: flex; flex-direction: column; align-items: center; text-align: center; animation: popIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards, fadeOut 0.5s 4.5s forwards; }
.gift-sender-text { font-size: 24px; color: #ffeb3b; text-shadow: 0 2px 10px rgba(255,235,59,0.5); font-weight: 900; margin-bottom: 20px; animation: slideDown 0.5s ease-out; }
.gift-huge-icon { font-size: 150px; filter: drop-shadow(0 0 30px rgba(255,215,0,0.8)); margin-bottom: 20px; }
.gift-huge-name { font-size: 40px; font-weight: 900; text-transform: uppercase; background: linear-gradient(to right, #ff2442, #ffeb3b, #ff2442); -webkit-background-clip: text; color: transparent; animation: shine 2s linear infinite; }

.shake-anim { animation: wildShake 0.5s infinite; }
@keyframes popIn { 0% { transform: scale(0); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
@keyframes fadeOut { 0% { opacity: 1; } 100% { opacity: 0; } }
@keyframes slideDown { 0% { transform: translateY(-50px); opacity: 0; } 100% { transform: translateY(0); opacity: 1; } }
@keyframes wildShake { 0%, 100% { transform: rotate(0deg) scale(1); } 25% { transform: rotate(-10deg) scale(1.1); } 50% { transform: rotate(10deg) scale(0.9); } 75% { transform: rotate(-10deg) scale(1.1); } }
@keyframes shine { 0% { background-position: 0% 50%; } 100% { background-position: 200% 50%; } }
.slide-up-enter-active, .slide-up-leave-active { transition: transform 0.3s ease; }
.slide-up-enter-from, .slide-up-leave-to { transform: translateY(100%); }

/* 参考我的页面(MyCenter)开播设置弹窗规范系统 */
.settings-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  z-index: 10001;
  display: flex;
  justify-content: center;
  align-items: center;
}

.custom-live-card {
  width: 90%;
  max-width: 480px;
  max-height: 85vh;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border-radius: 24px;
  border: 1px solid rgba(255, 255, 255, 0.5);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.25);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.modal-header {
  padding: 16px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}

.modal-header h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.close-btn {
  width: 32px;
  height: 32px;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 14px;
  color: #666;
  transition: all 0.2s;
}

.modal-body-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-size: 13px;
  font-weight: 600;
  color: #555;
}

.glass-input {
  background: rgba(0, 0, 0, 0.04);
  border: 1px solid rgba(0, 0, 0, 0.08);
  color: #333;
  padding: 11px 14px;
  border-radius: 12px;
  outline: none;
  font-size: 14px;
  box-sizing: border-box;
  width: 100%;
  transition: border-color 0.2s, background 0.2s;
}

.glass-input:focus {
  border-color: #ff2442;
  background: rgba(0, 0, 0, 0.01);
}

.form-group textarea.glass-input {
  resize: none;
  font-family: inherit;
}

.toggle-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(0, 0, 0, 0.02);
  border: 1px solid rgba(0, 0, 0, 0.05);
  padding: 10px 14px;
  border-radius: 12px;
}

.toggle-row span {
  font-size: 14px;
  color: #333;
}

.toggle-row input[type="checkbox"] {
  width: 18px;
  height: 18px;
  accent-color: #ff2442;
  cursor: pointer;
}

.modal-footer-actions {
  display: flex;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  background: rgba(0, 0, 0, 0.01);
}

.action-btn {
  flex: 1;
  padding: 12px;
  border-radius: 12px;
  border: none;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}

.cancel-btn {
  background: rgba(0, 0, 0, 0.06);
  color: #333;
}

.confirm-btn {
  background: linear-gradient(135deg, #ff2442, #ff4081);
  color: #fff;
  box-shadow: 0 4px 15px rgba(255, 36, 66, 0.35);
}

.fade-enter-active, .fade-leave-active { transition: opacity 0.25s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.play-overlay { position: fixed; inset: 0; z-index: 20000; display: flex; justify-content: center; align-items: center; cursor: pointer; }
.play-icon { font-size: 20px; font-weight: bold; color: white; padding: 20px 30px; border-radius: 20px; background: rgba(0,0,0,0.5); backdrop-filter: blur(10px); }
</style>
