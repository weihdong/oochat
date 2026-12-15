<template>
  <div class="meeting-room">
    <div class="meeting-header">
      <div class="meeting-info"><span class="room-name">全栈开发组 - 视频会议</span></div>
    </div>

    <div class="video-grid" :class="gridClass">
      
      <div class="video-box" :class="{ 'focused-video': focusedPeer === 'local' }" @click="toggleFocus('local')">
        <video ref="localVideo" autoplay playsinline :muted="true"></video>
        <div class="video-placeholder" v-if="!isCamOn">
          <div class="avatar-large">{{ currentUser.charAt(0).toUpperCase() }}</div>
          <span>摄像头已关闭</span>
        </div>
        <div class="user-label">
          <svg v-if="!isMicOn" viewBox="0 0 24 24" width="14" height="14" stroke="red" stroke-width="2" fill="none"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"></path></svg>
          <svg v-else viewBox="0 0 24 24" width="14" height="14" stroke="#07c160" stroke-width="2" fill="none"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"></path></svg>
          我 ({{ currentUser }})
        </div>
      </div>
      
      <div class="video-box" v-for="(stream, peerId) in remoteStreams" :key="peerId" :class="{ 'focused-video': focusedPeer === peerId }" @click="toggleFocus(peerId)">
        <video :srcObject="stream" autoplay playsinline></video>
        <div class="user-label">
          <span>访客: {{ peerId.substring(0,4) }}</span>
        </div>
      </div>
    </div>

    <div class="control-bar-wrapper">
      <div class="control-bar liquid-glass">
        
        <div class="control-btn" @click="toggleMic" :class="{ disabled: !isMicOn }">
          <div class="icon-circle"><svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line></svg></div>
          <span>{{ isMicOn ? '静音' : '解除静音' }}</span>
        </div>

        <div class="control-btn" @click="toggleCam" :class="{ disabled: !isCamOn }">
          <div class="icon-circle"><svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg></div>
          <span>{{ isCamOn ? '关视频' : '开视频' }}</span>
        </div>

        <div class="control-btn" @click="flipCamera">
          <div class="icon-circle"><svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3"></path></svg></div>
          <span>翻转镜头</span>
        </div>

        <div class="control-btn" @click="toggleScreenShare" :class="{ active: isScreenSharing }">
          <div class="icon-circle"><svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg></div>
          <span>共享</span>
        </div>
        
        <div class="control-btn hangup-btn" @click="goBack">
          <div class="icon-circle red"><svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"></path></svg></div>
          <span>挂断</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { socket } from '../utils/socket';

const router = useRouter();
const currentUser = localStorage.getItem('wechat_username');
const localVideo = ref(null);
const localStream = ref(null);
const remoteStreams = ref({});
const peerConnections = {};

// 状态控制
const isMicOn = ref(false); // 默认关闭
const isCamOn = ref(false); // 默认关闭
const isScreenSharing = ref(false);
const currentFacingMode = ref('user');
const focusedPeer = ref(null); // 'local' 或 peerId

const ROOM_ID = 'wechat-group-call';
const configuration = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

// 根据人数计算网格样式
const gridClass = computed(() => {
  const total = Object.keys(remoteStreams.value).length + 1;
  if (total === 1) return 'grid-1';
  if (total === 2) return 'grid-2';
  if (total <= 4) return 'grid-4';
  return 'grid-auto';
});

onMounted(async () => {
  if (!socket.connected) socket.connect();
  try {
    // 请求权限，但立刻禁用轨道实现“默认关闭”
    localStream.value = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    
    localStream.value.getAudioTracks().forEach(t => t.enabled = false);
    localStream.value.getVideoTracks().forEach(t => t.enabled = false);
    
    localVideo.value.srcObject = localStream.value;
  } catch (e) {
    alert('无法访问设备或被拒绝授权');
    return;
  }
  
  socket.emit('join_room', ROOM_ID);
  
  socket.on('user_joined', async (newUserId) => {
    const pc = createPeerConnection(newUserId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('webrtc_offer', { target: newUserId, caller: socket.id, sdp: offer });
  });

  socket.on('webrtc_offer', async ({ caller, sdp }) => {
    const pc = createPeerConnection(caller);
    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    socket.emit('webrtc_answer', { target: caller, caller: socket.id, sdp: answer });
  });

  socket.on('webrtc_answer', async ({ caller, sdp }) => {
    if(peerConnections[caller]) await peerConnections[caller].setRemoteDescription(new RTCSessionDescription(sdp));
  });

  socket.on('webrtc_ice_candidate', ({ sender, candidate }) => {
    if(peerConnections[sender]) peerConnections[sender].addIceCandidate(new RTCIceCandidate(candidate));
  });

  socket.on('user_left', (userId) => {
    if (peerConnections[userId]) { peerConnections[userId].close(); delete peerConnections[userId]; }
    const streams = { ...remoteStreams.value }; delete streams[userId]; remoteStreams.value = streams;
    if(focusedPeer.value === userId) focusedPeer.value = null; // 退出放大模式
  });
});

const createPeerConnection = (targetUserId) => {
  const pc = new RTCPeerConnection(configuration);
  peerConnections[targetUserId] = pc;
  localStream.value.getTracks().forEach(track => pc.addTrack(track, localStream.value));
  pc.onicecandidate = (event) => {
    if (event.candidate) socket.emit('webrtc_ice_candidate', { target: targetUserId, candidate: event.candidate, sender: socket.id });
  };
  pc.ontrack = (event) => {
    remoteStreams.value = { ...remoteStreams.value, [targetUserId]: event.streams[0] };
  };
  return pc;
};

// --- 功能控制 ---
const toggleMic = () => {
  isMicOn.value = !isMicOn.value;
  localStream.value.getAudioTracks().forEach(t => t.enabled = isMicOn.value);
};

const toggleCam = () => {
  isCamOn.value = !isCamOn.value;
  localStream.value.getVideoTracks().forEach(t => t.enabled = isCamOn.value);
};

const flipCamera = async () => {
  currentFacingMode.value = currentFacingMode.value === 'user' ? 'environment' : 'user';
  try {
    const newStream = await navigator.mediaDevices.getUserMedia({ 
      video: { facingMode: { exact: currentFacingMode.value } }, 
      audio: false // 保持原有音频流
    });
    const newVideoTrack = newStream.getVideoTracks()[0];
    newVideoTrack.enabled = isCamOn.value; // 继承当前开关状态
    
    // 替换本地视频轨
    const oldTrack = localStream.value.getVideoTracks()[0];
    localStream.value.removeTrack(oldTrack);
    oldTrack.stop();
    localStream.value.addTrack(newVideoTrack);
    
    // 替换所有 PeerConnection 里的视频轨
    Object.values(peerConnections).forEach(pc => {
      const sender = pc.getSenders().find(s => s.track && s.track.kind === 'video');
      if (sender) sender.replaceTrack(newVideoTrack);
    });
  } catch(e) {
    console.warn("设备可能不支持翻转镜头或无后置摄像头", e);
  }
};

const toggleScreenShare = async () => {
  if (!isScreenSharing.value) {
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = screenStream.getVideoTracks()[0];
      Object.values(peerConnections).forEach(pc => {
        const sender = pc.getSenders().find(s => s.track.kind === 'video');
        if (sender) sender.replaceTrack(screenTrack);
      });
      localVideo.value.srcObject = screenStream;
      isScreenSharing.value = true;
      screenTrack.onended = () => stopScreenShare();
    } catch (e) {}
  } else stopScreenShare();
};

const stopScreenShare = () => {
  const videoTrack = localStream.value.getVideoTracks()[0];
  Object.values(peerConnections).forEach(pc => {
    const sender = pc.getSenders().find(s => s.track.kind === 'video');
    if (sender) sender.replaceTrack(videoTrack);
  });
  localVideo.value.srcObject = localStream.value;
  isScreenSharing.value = false;
};

const toggleFocus = (id) => {
  focusedPeer.value = focusedPeer.value === id ? null : id;
};

const goBack = () => router.push('/');

onUnmounted(() => {
  if (localStream.value) localStream.value.getTracks().forEach(track => track.stop());
  Object.values(peerConnections).forEach(pc => pc.close());
  socket.emit('leave_room', ROOM_ID);
});
</script>

<style scoped>
/* 全屏设定，无滚动条 */
.meeting-room { height: 100vh; width: 100vw; background: #111; display: flex; flex-direction: column; position: relative; font-family: -apple-system, sans-serif; overflow: hidden; }
.meeting-header { position: absolute; top: 20px; left: 0; right: 0; z-index: 10; display: flex; justify-content: center; pointer-events: none; }
.meeting-info { background: rgba(0,0,0,0.4); backdrop-filter: blur(10px); padding: 8px 16px; border-radius: 20px; color: white; font-size: 14px; pointer-events: auto;}

/* --- CSS Grid 动态矩阵满屏布局 --- */
.video-grid { 
  display: grid; 
  width: 100vw; height: 100vh; 
  gap: 2px; /* 画面之间的细缝 */
  background: #000;
  transition: all 0.3s ease;
}
/* 1人：满屏 */
.grid-1 { grid-template-columns: 1fr; grid-template-rows: 1fr; }
/* 2人：左右平分 */
.grid-2 { grid-template-columns: 1fr 1fr; grid-template-rows: 1fr; }
/* 3-4人：田字格 */
.grid-4 { grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; }
/* 更多人：自动填充格 */
.grid-auto { grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }

.video-box { position: relative; width: 100%; height: 100%; background: #222; overflow: hidden; display: flex; justify-content: center; align-items: center; cursor: pointer; transition: all 0.3s ease; }
video { width: 100%; height: 100%; object-fit: cover; } /* cover 保证占满格子不留黑边 */

/* 黑屏占位符 */
.video-placeholder { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; align-items: center; background: #222; color: #888; gap: 15px; }
.avatar-large { width: 80px; height: 80px; background: #444; border-radius: 50%; display: flex; justify-content: center; align-items: center; font-size: 32px; color: white; }

.user-label { position: absolute; bottom: 120px; left: 20px; color: white; background: rgba(0,0,0,0.5); backdrop-filter: blur(5px); padding: 6px 12px; border-radius: 6px; font-size: 13px; display: flex; align-items: center; gap: 6px; z-index: 5; }

/* === 焦点放大模式 === */
.video-box.focused-video {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  width: 100vw; height: 100vh;
  z-index: 20;
}

/* 底部毛玻璃控制栏 (已上移至 bottom: 60px) */
.control-bar-wrapper { position: absolute; bottom: 60px; left: 0; right: 0; display: flex; justify-content: center; z-index: 30; }
.liquid-glass { background: rgba(30, 30, 30, 0.6); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); border: 1px solid rgba(255,255,255,0.05); }
.control-bar { display: flex; gap: 15px; padding: 10px 25px; border-radius: 30px; box-shadow: 0 10px 40px rgba(0,0,0,0.5); }
.control-btn { display: flex; flex-direction: column; align-items: center; gap: 6px; color: #fff; cursor: pointer; font-size: 11px; transition: 0.2s;}
.icon-circle { width: 44px; height: 44px; border-radius: 50%; background: rgba(255,255,255,0.15); display: flex; justify-content: center; align-items: center; transition: 0.2s; }
.control-btn:hover .icon-circle { background: rgba(255,255,255,0.25); }

/* 关闭状态标红 */
.control-btn.disabled .icon-circle { background: #3a1c1c; color: #ff4d4f; }
.control-btn.disabled { color: #ff4d4f; }

.icon-circle.red { background: #ff4d4f; color: white; }
.hangup-btn:hover .icon-circle.red { background: #ff7875; }
</style>