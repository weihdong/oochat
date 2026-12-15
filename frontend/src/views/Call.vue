<template>
  <div class="video-container">
    <div class="header-bar">
       <span>{{ callTitle }}</span>
    </div>
    
    <div class="video-grid">
      <div class="video-box">
        <video ref="localVideo" autoplay muted playsinline></video>
        <span class="label">我 ({{ myNickname }})</span>
      </div>
      
      <div class="video-box" v-for="(streamData, peerId) in remoteStreams" :key="peerId + '_' + (streamData.stream ? streamData.stream.id : Date.now())">
        <video :ref="el => setVideoSrc(el, streamData.stream)" autoplay playsinline></video>
        <span class="label">{{ streamData.name || peerId }}</span>
      </div>
    </div>

    <div class="controls-bottom">
      <button class="control-btn" :class="{ 'off': !isAudioOn }" @click="toggleAudio">
        <svg v-if="isAudioOn" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
        <svg v-else viewBox="0 0 24 24" stroke="currentColor"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"></path><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
        <span>麦克风</span>
      </button>

      <button class="control-btn" :class="{ 'off': !isVideoOn }" @click="toggleVideo">
        <svg v-if="isVideoOn" viewBox="0 0 24 24" stroke="currentColor"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>
        <svg v-else viewBox="0 0 24 24" stroke="currentColor"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.34m-7.72-2.06a4 4 0 1 1-5.56-5.56"></path></svg>
        <span>摄像头</span>
      </button>

      <button class="control-btn desktop-only" @click="toggleScreenShare" :class="{ 'active-share': isScreenSharing }">
        <svg viewBox="0 0 24 24" stroke="currentColor"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
        <span>{{ isScreenSharing ? '停止共享' : '共享屏幕' }}</span>
      </button>

      <button class="control-btn danger-btn" @click="goBack">
        <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"></path><line x1="23" y1="1" x2="1" y2="23"></line></svg>
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, markRaw, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { socket } from '../utils/socket';

const router = useRouter();
const route = useRoute();
const currentUser = localStorage.getItem('wechat_username') || 'Guest';

const myProfile = JSON.parse(localStorage.getItem(`profile_cache_${currentUser}`) || '{}');
const myNickname = myProfile.nickname || currentUser;

const localVideo = ref(null);
const localStream = ref(null);
const remoteStreams = ref({}); 
const peerConnections = {}; 
const iceCandidateQueue = {}; 

const isAudioOn = ref(true);
const isVideoOn = ref(true);
const isScreenSharing = ref(false);

const ROOM_ID = route.query.roomId || 'default_room';
const myRole = route.query.role || 'caller'; 

const callTitle = computed(() => {
  if (ROOM_ID.startsWith('group_')) return '群聊视频会议';
  const parts = ROOM_ID.split('_');
  if (parts.length >= 4) {
      const target = parts[1] === currentUser ? parts[2] : parts[1];
      return `与 ${target} 的通话`;
  }
  return '视频通话';
});

const configuration = { 
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.qq.com:3478' }
  ] 
};

const setVideoSrc = (el, stream) => {
  if (el && stream && el.srcObject !== stream) {
    el.srcObject = stream;
    setTimeout(() => { el.play().catch(e => {}); }, 100);
  }
};

const handleRoomUsers = (users) => {
  users.forEach(userId => {
    if (userId !== socket.id && myRole === 'caller') initiateCall(userId);
  });
};

const handleUserJoined = async (newUserId) => {
  if (newUserId === socket.id) return;
  if (myRole === 'caller') initiateCall(newUserId);
};

// 核心修复：接收带有 callerName 的 offer 并回传自己的名字
const handleWebrtcOffer = async ({ caller, sdp, callerName }) => {
  if (!localStream.value) {
    console.warn('[WebRTC Callee] localStream not ready. Deferring Offer handling...');
    setTimeout(() => handleWebrtcOffer({ caller, sdp, callerName }), 300);
    return;
  }
  let pc = peerConnections[caller];
  if (!pc) pc = createPeerConnection(caller, callerName || caller); // 保存对方名字
  if (pc.signalingState !== 'stable' || pc.isProcessingOffer) return;

  pc.isProcessingOffer = true;
  try {
    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    
    socket.emit('webrtc_answer', { target: caller, caller: socket.id, sdp: answer, callerName: myNickname });
    processIceQueue(caller, pc);
  } catch (err) {} finally {
    pc.isProcessingOffer = false;
  }
};

// 核心修复：接收带有 callerName 的 answer，增加状态过滤与定时器极速注销
const handleWebrtcAnswer = async ({ caller, sdp, callerName }) => {
  const pc = peerConnections[caller];
  if (!pc) return;
  if (pc.signalingState === 'stable') {
    clearCallOfferRetry();
    return;
  }
  if (pc.signalingState !== 'have-local-offer' || pc.isProcessingAnswer) return;

  pc.isProcessingAnswer = true;
  try {
    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    clearCallOfferRetry();
    if (remoteStreams.value[caller]) {
        remoteStreams.value[caller].name = callerName || caller; // 更新名字
    }
    processIceQueue(caller, pc);
  } catch (err) {} finally {
    pc.isProcessingAnswer = false;
  }
};

const handleIceCandidate = async ({ sender, candidate }) => {
  const pc = peerConnections[sender];
  if (pc && pc.remoteDescription && pc.remoteDescription.type) {
    await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(e => {});
  } else {
    if (!iceCandidateQueue[sender]) iceCandidateQueue[sender] = [];
    iceCandidateQueue[sender].push(candidate);
  }
};

const handleUserLeft = (userId) => { 
  console.log('[WebRTC Call] Opponent left room:', userId);
  goBack(); 
};
const handleCallCancelled = () => { goBack(); };

onMounted(async () => {
  if (!socket.connected) {
    socket.auth = { username: currentUser };
    socket.connect();
  }
  
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: true });
    localStream.value = markRaw(stream);
    if (localVideo.value) localVideo.value.srcObject = localStream.value;
  } catch (e) {
    alert('无法访问摄像头/麦克风，请检查权限');
    return goBack();
  }

  socket.off('room_users'); socket.off('user_joined'); socket.off('webrtc_offer'); socket.off('webrtc_answer'); socket.off('webrtc_ice_candidate'); socket.off('user_left');
  socket.on('room_users', handleRoomUsers);
  socket.on('user_joined', handleUserJoined);
  socket.on('webrtc_offer', handleWebrtcOffer);
  socket.on('webrtc_answer', handleWebrtcAnswer);
  socket.on('webrtc_ice_candidate', handleIceCandidate);
  socket.on('user_left', handleUserLeft);
  socket.off('call_cancelled', handleCallCancelled);
  socket.on('call_cancelled', handleCallCancelled);

  socket.emit('join_room', ROOM_ID);
});

let callOfferRetryTimer = null;

function startCallOfferRetry() {
  if (callOfferRetryTimer) return;
  callOfferRetryTimer = setInterval(async () => {
    if (myRole !== 'caller') return;
    for (let userId in peerConnections) {
      const pc = peerConnections[userId];
      if (pc && pc.connectionState !== 'connected' && !remoteStreams.value[userId]) {
        console.log('[WebRTC Call] Connection not established yet. Retrying Offer for:', userId);
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('webrtc_offer', { target: userId, caller: socket.id, sdp: offer, callerName: myNickname });
        } catch(e) {
          console.warn('[WebRTC Call] Retry offer fail:', e);
        }
      }
    }
  }, 2000);
}

function clearCallOfferRetry() {
  if (callOfferRetryTimer) {
    clearInterval(callOfferRetryTimer);
    callOfferRetryTimer = null;
  }
}

async function initiateCall(targetUserId) {
  if (!localStream.value) {
    console.warn('[WebRTC Caller] localStream is not ready yet. Deferring call initialization...');
    setTimeout(() => initiateCall(targetUserId), 300);
    return;
  }
  if (peerConnections[targetUserId]) return; 

  const pc = createPeerConnection(targetUserId, targetUserId);
  try {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('webrtc_offer', { target: targetUserId, caller: socket.id, sdp: offer, callerName: myNickname });
    
    // 拨打接通期间每隔2秒自动重发 Offer 防丢包
    startCallOfferRetry();
  } catch (err) {}
}

function processIceQueue(sender, pc) {
  if (iceCandidateQueue[sender]) {
    iceCandidateQueue[sender].forEach(async c => { await pc.addIceCandidate(new RTCIceCandidate(c)).catch(e => {}); });
    delete iceCandidateQueue[sender];
  }
}

const createPeerConnection = (targetUserId, initName) => {
  const pc = new RTCPeerConnection(configuration);
  pc.isProcessingOffer = false; pc.isProcessingAnswer = false;
  peerConnections[targetUserId] = pc;
  
  if (localStream.value) {
    localStream.value.getTracks().forEach(track => pc.addTrack(track, localStream.value));
  } else {
    console.warn('[WebRTC] localStream is not ready inside createPeerConnection.');
  }

  pc.onicecandidate = (event) => {
    if (event.candidate) socket.emit('webrtc_ice_candidate', { target: targetUserId, candidate: event.candidate, sender: socket.id });
  };

  pc.ontrack = (event) => {
    if (event.streams && event.streams[0]) {
      const rawStream = markRaw(event.streams[0]);
      remoteStreams.value = { ...remoteStreams.value, [targetUserId]: { stream: rawStream, name: initName } };
      // 成功接通对端流，即刻停止 Offer 轮询
      clearCallOfferRetry();
    }
  };
  return pc;
};

const toggleAudio = () => {
    if(!localStream.value) return;
    isAudioOn.value = !isAudioOn.value;
    localStream.value.getAudioTracks().forEach(t => t.enabled = isAudioOn.value);
};

const toggleVideo = () => {
    if(!localStream.value) return;
    isVideoOn.value = !isVideoOn.value;
    localStream.value.getVideoTracks().forEach(t => t.enabled = isVideoOn.value);
};

const toggleScreenShare = async () => { /* 预留给后续优化 */ };

const goBack = () => {
  const parts = ROOM_ID.split('_');
  let targetId = null;
  if (parts.length >= 4) targetId = parts[1] === currentUser ? parts[2] : parts[1];
  else targetId = ROOM_ID.replace('call_', '');

  if (targetId) socket.emit('call_cancel', { targetId, callType: 'webrtc' });
  cleanup();
  router.push('/');
};

// 核心修复：极致暴力地杀掉所有物理硬件设备追踪！
const cleanup = () => {
  clearCallOfferRetry();
  socket.emit('leave_room', ROOM_ID);

  if (localStream.value) {
    localStream.value.getTracks().forEach(track => {
        track.stop(); // 切断物理硬件连线
        localStream.value.removeTrack(track);
    });
    localStream.value = null;
  }
  if (localVideo.value) localVideo.value.srcObject = null;

  Object.values(peerConnections).forEach(pc => {
    pc.onicecandidate = null; pc.ontrack = null;
    pc.getSenders().forEach(sender => pc.removeTrack(sender));
    pc.close();
  });
  
  for(let k in peerConnections) delete peerConnections[k];
  for(let k in iceCandidateQueue) delete iceCandidateQueue[k];
  remoteStreams.value = {};

  socket.off('room_users'); socket.off('user_joined'); socket.off('webrtc_offer'); socket.off('webrtc_answer'); socket.off('webrtc_ice_candidate'); socket.off('user_left'); socket.off('call_cancelled');
};

onUnmounted(() => { cleanup(); });
</script>

<style scoped>
.desktop-only { display: none; }
@media (min-width: 768px) { .desktop-only { display: block; } }

.video-container { height: 100vh; background: #111; display: flex; flex-direction: column; font-family: -apple-system, sans-serif;}
.header-bar { height: 50px; background: rgba(0,0,0,0.8); display: flex; justify-content: center; align-items: center; color: white; font-weight: bold; letter-spacing: 1px;}

.video-grid { flex: 1; display: flex; flex-wrap: wrap; gap: 15px; padding: 20px; justify-content: center; align-items: center; align-content: center; overflow-y: auto;}
.video-box { position: relative; width: 320px; height: 240px; background: #000; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.5); border: 2px solid #444; transition: 0.3s;}
@media (max-width: 768px) { .video-box { width: 100%; height: 40vh; } } 
video { width: 100%; height: 100%; object-fit: cover; background: #111;}
.label { position: absolute; bottom: 10px; left: 10px; color: white; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); padding: 4px 10px; border-radius: 6px; font-size: 13px; z-index: 5;}

.controls-bottom { height: 80px; padding-bottom: env(safe-area-inset-bottom, 15px); background: #222; display: flex; justify-content: space-evenly; align-items: center; border-top: 1px solid #333;}
.control-btn { width: 60px; display: flex; flex-direction: column; align-items: center; gap: 6px; background: transparent; border: none; color: white; cursor: pointer; transition: 0.2s;}
.control-btn svg { width: 28px; height: 28px; fill: none; stroke-width: 2; padding: 12px; background: #333; border-radius: 50%; transition: 0.2s;}
.control-btn span { font-size: 12px; color: #aaa; }
.control-btn.off svg { background: #ff4d4f; color: white; }
.control-btn.active-share svg { background: #1890ff; color: white; }
.control-btn:active svg { transform: scale(0.9); }
.danger-btn svg { background: #ff4d4f !important; transform: rotate(135deg); stroke: white;}
</style>