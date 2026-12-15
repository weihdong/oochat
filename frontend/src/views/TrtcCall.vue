<template>
  <div class="trtc-container">
    <div class="header-bar" v-show="!fullscreenUserId">
       <span>{{ callTitle }} (HD)</span>
    </div>
    
    <div class="video-grid" id="video-grid" :class="'grid-count-' + (remoteCount + 1)">
      <div id="local-video-box" 
           class="video-box" 
           :class="{'is-fullscreen': fullscreenUserId === currentUser, 'is-hidden': fullscreenUserId && fullscreenUserId !== currentUser}"
           @click="toggleFullscreen(currentUser)">
        <span class="label" v-show="!fullscreenUserId">我 ({{ myNickname }})</span>
      </div>
    </div>

    <div class="controls-bottom" v-show="!fullscreenUserId">
      <button class="control-btn" :class="{ 'off': !isAudioOn }" @click="toggleAudio">
        <svg v-if="isAudioOn" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
        <svg v-else viewBox="0 0 24 24" stroke="currentColor"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"></path><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
        <span>静音</span>
      </button>

      <button class="control-btn" :class="{ 'off': !isVideoOn }" @click="toggleVideo">
        <svg v-if="isVideoOn" viewBox="0 0 24 24" stroke="currentColor"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>
        <svg v-else viewBox="0 0 24 24" stroke="currentColor"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.34m-7.72-2.06a4 4 0 1 1-5.56-5.56"></path></svg>
        <span>镜头</span>
      </button>

      <button class="control-btn desktop-only" @click="toggleScreenShare" :class="{ 'active-share': isScreenSharing }">
        <svg viewBox="0 0 24 24" stroke="currentColor"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
        <span>{{ isScreenSharing ? '停止共享' : '屏幕共享' }}</span>
      </button>

      <button class="control-btn" @click="switchCamera" v-if="isMobile">
        <svg viewBox="0 0 24 24" stroke="currentColor"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="14" x2="9" y2="14"></line><polyline points="9 21 4 21 4 16"></polyline><line x1="20" y1="10" x2="15" y2="10"></line><path d="M21 3l-6 6"></path><path d="M3 21l6-6"></path></svg>
        <span>翻转</span>
      </button>

      <button class="control-btn danger-btn" @click="goBack">
        <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"></path><line x1="23" y1="1" x2="1" y2="23"></line></svg>
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { socket } from '../utils/socket';
import TRTC from 'trtc-js-sdk'; 

const router = useRouter();
const route = useRoute();
const currentUser = localStorage.getItem('wechat_username') || 'Guest';

const myProfile = JSON.parse(localStorage.getItem(`profile_cache_${currentUser}`) || '{}');
const myNickname = myProfile.nickname || currentUser;

const ROOM_ID = route.query.roomId || 'default_room';
const trtcRoomId = Math.abs(parseInt(ROOM_ID.replace(/\D/g, '')) % 1000000) || 123456;

const isAudioOn = ref(true);
const isVideoOn = ref(true);
const isScreenSharing = ref(false);
const isMobile = computed(() => typeof window !== 'undefined' && window.innerWidth <= 768);

const fullscreenUserId = ref(null);
const remoteCount = ref(0); // 维护远端人数以计算宫格

const getPeerName = (peerId) => {
  const cache = JSON.parse(localStorage.getItem(`profile_cache_${peerId}`) || '{}');
  return cache.nickname || peerId;
};

const callTitle = computed(() => {
  if (ROOM_ID.startsWith('group_')) return '群聊视频会议';
  const parts = ROOM_ID.split('_');
  if (parts.length >= 4) {
      const target = parts[1] === currentUser ? parts[2] : parts[1];
      return `与 ${getPeerName(target)} 的通话`;
  }
  return '高清视频通话';
});

let client = null;
let localStream = null;
let screenStream = null;
let originalVideoTrack = null;
let remoteStreamsMap = new Map(); 

const toggleFullscreen = (userId) => {
  if (fullscreenUserId.value === userId) {
    fullscreenUserId.value = null; // 取消放大
  } else {
    fullscreenUserId.value = userId; // 放大
  }
  setTimeout(updateVideoObjectFit, 50);
};

const updateVideoObjectFit = () => {
  const allVideos = document.querySelectorAll('.video-box video');
  allVideos.forEach(v => {
    // 全屏时完整显示对方画面，普通状态占满格子
    v.style.setProperty('object-fit', fullscreenUserId.value ? 'contain' : 'cover', 'important');
  });
};

const initTRTC = async () => {
  try {
    const sigRes = await new Promise(resolve => socket.emit('get_trtc_sig', resolve));
    if (!sigRes.success) throw new Error(sigRes.error);

    client = TRTC.createClient({
      mode: 'rtc',
      sdkAppId: sigRes.sdkAppId,
      userId: currentUser,
      userSig: sigRes.userSig
    });

    client.on('stream-added', event => {
      client.subscribe(event.stream);
    });

    client.on('stream-subscribed', event => {
      const remoteStream = event.stream;
      const remoteUserId = remoteStream.getUserId();
      remoteStreamsMap.set(remoteUserId, remoteStream);
      remoteCount.value = remoteStreamsMap.size;
      
      const container = document.getElementById('video-grid');
      const box = document.createElement('div');
      box.id = 'remote-' + remoteUserId;
      box.className = 'video-box';
      box.onclick = () => { toggleFullscreen(remoteUserId); };
      
      const label = document.createElement('span');
      label.className = 'label';
      label.innerText = getPeerName(remoteUserId); 
      
      box.appendChild(label);
      container.appendChild(box);
      
      remoteStream.play(box.id).then(() => { updateVideoObjectFit(); });
    });

    client.on('stream-removed', event => {
      const remoteStream = event.stream;
      remoteStream.stop();
      remoteStreamsMap.delete(remoteStream.getUserId());
      remoteCount.value = remoteStreamsMap.size;
      
      const box = document.getElementById('remote-' + remoteStream.getUserId());
      if (box) box.remove();
      
      if (fullscreenUserId.value === remoteStream.getUserId()) fullscreenUserId.value = null; 
    });

    await client.join({ roomId: trtcRoomId });

    localStream = TRTC.createStream({ userId: currentUser, audio: true, video: true });
    await localStream.initialize();
    
    localStream.play('local-video-box').then(() => { updateVideoObjectFit(); });
    await client.publish(localStream);

  } catch (error) {
    console.error('TRTC 初始化失败:', error);
    alert('视频初始化失败，如果是电脑测试，请勿两端登录同一个账号！');
    goBack();
  }
};

// 核心重构：无缝投屏替换轨道技术
const toggleScreenShare = async () => {
    if (!isScreenSharing.value) {
        try {
            screenStream = TRTC.createStream({ audio: false, screen: true });
            await screenStream.initialize();
            
            // 备份原版摄像头 Track
            originalVideoTrack = localStream.getVideoTrack();
            // 狸猫换太子，用屏幕轨道替换摄像头轨道发送给别人
            await localStream.replaceTrack(screenStream.getVideoTrack());
            isScreenSharing.value = true;
            
            // 监听用户点击浏览器自带的“停止共享”按钮
            screenStream.getVideoTrack().onended = async () => {
                await localStream.replaceTrack(originalVideoTrack);
                screenStream.close();
                isScreenSharing.value = false;
            };
        } catch (e) { console.error('投屏失败或被取消', e); }
    } else {
        await localStream.replaceTrack(originalVideoTrack);
        screenStream.close();
        isScreenSharing.value = false;
    }
};

const toggleAudio = () => {
    if(!localStream) return;
    if(isAudioOn.value) { localStream.muteAudio(); isAudioOn.value = false; }
    else { localStream.unmuteAudio(); isAudioOn.value = true; }
};

const toggleVideo = () => {
    if(!localStream) return;
    if(isVideoOn.value) { localStream.muteVideo(); isVideoOn.value = false; }
    else { localStream.unmuteVideo(); isVideoOn.value = true; }
};

const switchCamera = async () => {
    if(!localStream) return;
    try {
        const cameras = await TRTC.getCameras();
        if(cameras.length > 1) {
            const currentId = localStream.getVideoTrack().getSettings().deviceId;
            const nextCamera = cameras.find(c => c.deviceId !== currentId) || cameras[0];
            await localStream.switchDevice('video', nextCamera.deviceId);
        }
    } catch(e) {}
};

const goBack = async () => {
  const parts = ROOM_ID.split('_');
  let targetId = null;
  if (parts.length >= 4) targetId = parts[1] === currentUser ? parts[2] : parts[1];
  else targetId = ROOM_ID.replace('call_', '');

  if (targetId) socket.emit('call_cancel', { targetId, callType: 'trtc' });
  
  await cleanup();
  router.push('/');
};

const cleanup = async () => {
  if (screenStream) { screenStream.close(); }
  if (localStream) { localStream.stop(); localStream.close(); localStream = null; }
  if (client) { await client.leave(); client.destroy(); client = null; }
  remoteStreamsMap.forEach(s => { s.stop(); s.close(); });
  remoteStreamsMap.clear();
};

onMounted(() => { initTRTC(); });
onUnmounted(() => { cleanup(); });
</script>

<style scoped>
.desktop-only { display: none; }
@media (min-width: 768px) { .desktop-only { display: block; } }

.trtc-container { height: 100vh; width: 100vw; background: #000; display: flex; flex-direction: column; font-family: -apple-system, sans-serif; overflow: hidden; position: relative;}
.header-bar { position: absolute; top: 0; left: 0; right: 0; height: 60px; background: linear-gradient(to bottom, rgba(0,0,0,0.8) 0%, transparent 100%); display: flex; justify-content: center; align-items: center; color: white; font-weight: bold; letter-spacing: 1px; z-index: 10; padding-top: env(safe-area-inset-top, 10px);}

/* 动态计算宫格：无论几人都必须榨干整个屏幕 */
.video-grid { flex: 1; display: flex; flex-wrap: wrap; align-content: flex-start; overflow: hidden; width: 100%; height: 100%; }
:deep(.video-box) { position: relative; display: flex; align-items: center; justify-content: center; background: #111; overflow: hidden; box-shadow: inset 0 0 10px rgba(0,0,0,0.5); cursor: zoom-in; transition: 0.3s; }
:deep(.video-box video) { width: 100%; height: 100%; object-fit: cover; background: #000; transition: object-fit 0.3s; }

/* 1人：满屏 */
.grid-count-1 :deep(.video-box) { width: 100%; height: 100%; }
/* 2人：平分 */
.grid-count-2 :deep(.video-box) { width: 100%; height: 50%; }
@media (min-width: 768px) { .grid-count-2 :deep(.video-box) { width: 50%; height: 100%; } }
/* 3-4人：宫格 */
.grid-count-3 :deep(.video-box), .grid-count-4 :deep(.video-box) { width: 50%; height: 50%; }

/* 全屏覆盖类 */
:deep(.video-box.is-fullscreen) { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 50; border-radius: 0; border: none; cursor: zoom-out; }
:deep(.video-box.is-fullscreen video) { object-fit: contain !important; }
:deep(.video-box.is-hidden) { display: none !important; }

:deep(.label) { position: absolute; bottom: 15px; left: 15px; color: white; background: rgba(0,0,0,0.4); backdrop-filter: blur(8px); padding: 6px 12px; border-radius: 8px; font-size: 13px; z-index: 5;}

/* 悬浮底栏 */
.controls-bottom { position: absolute; bottom: 40px; left: 50%; transform: translateX(-50%); display: flex; gap: 30px; background: rgba(30, 30, 30, 0.7); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); padding: 15px 30px; border-radius: 40px; box-shadow: 0 10px 40px rgba(0,0,0,0.5); z-index: 100;}
@media (max-width: 768px) { .controls-bottom { bottom: 30px; gap: 20px; padding: 12px 25px; } }

.control-btn { display: flex; flex-direction: column; align-items: center; gap: 6px; background: transparent; border: none; color: white; cursor: pointer; transition: 0.2s;}
.control-btn svg { width: 32px; height: 32px; fill: none; stroke-width: 1.5; padding: 14px; background: rgba(255,255,255,0.15); border-radius: 50%; transition: 0.2s;}
@media (max-width: 768px) { .control-btn svg { width: 28px; height: 28px; padding: 12px; } }

.control-btn span { font-size: 12px; color: #ddd; font-weight: 500;}
.control-btn.off svg { background: #fff; color: #333; }
.control-btn.active-share svg { background: #1890ff; color: white; }
.control-btn:active svg { transform: scale(0.9); }
.danger-btn svg { background: #ff4d4f !important; color: white !important; transform: rotate(135deg); stroke-width: 2;}
</style>