<template>
  <div class="scanner-container" @dblclick="cycleZoom">
    <!-- 顶部悬浮栏 -->
    <div class="floating-header">
      <button type="button" class="header-circle-btn bounce-active" @click="closeScanner" title="关闭扫一扫">
        <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4" fill="none" width="22" height="22">
          <polyline points="15 18 9 12 15 6"></polyline>
        </svg>
      </button>
      <div class="header-title-pill">
        <span class="scan-title">扫一扫</span>
      </div>
      <div class="header-circle-placeholder"></div>
    </div>

    <!-- App 原生扫码容器 -->
    <div v-if="isApp" id="reader" class="reader-view"></div>

    <!-- Web / 桌面高清实时相机视图（全画面零遮挡，远近偏斜秒识别） -->
    <div v-else class="camera-stage">
      <video
        ref="videoRef"
        class="camera-video"
        :style="videoStyle"
        autoplay
        playsinline
        muted
      ></video>

      <!-- 微信同款全屏柔光扫描波（无黑框遮挡） -->
      <div class="wx-scan-overlay" v-if="cameraReady && !isPaused">
        <div class="wx-scan-beam"></div>
        <div class="wx-scan-corners">
          <span class="c tl"></span>
          <span class="c tr"></span>
          <span class="c bl"></span>
          <span class="c br"></span>
        </div>
      </div>

      <!-- 相机初始化或异常提示 -->
      <div v-if="!cameraReady" class="camera-loading-layer">
        <div v-if="!cameraError" class="cam-spinner"></div>
        <p class="cam-status-text">{{ cameraError || '正在开启高清镜头...' }}</p>
        <button v-if="cameraError" type="button" class="retry-cam-btn" @click="openGallery">
          从相册选择二维码图片
        </button>
      </div>
    </div>

    <!-- 底部提示与微信级功能工具栏（变焦、手电筒、相册） -->
    <div class="bottom-dock">
      <p class="scan-hint-text" v-if="!isApp && cameraReady && !isPaused">
        全屏自动对焦识别 · 支持登录 / 加好友 / 网页 / 外部应用
      </p>

      <div class="zoom-bar" v-if="!isApp && cameraReady && !isPaused">
        <button
          v-for="z in [1, 2, 3]"
          :key="z"
          type="button"
          class="zoom-chip"
          :class="{ active: zoomLevel === z }"
          @click.stop="setZoom(z)"
        >
          {{ z }}x
        </button>
      </div>

      <div class="tools-row">
        <button v-if="!isApp && torchSupported" type="button" class="tool-btn bounce-active" @click.stop="toggleTorch">
          <div class="tool-circle" :class="{ active: torchOn }">
            <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none">
              <path d="M9 18h6M10 22h4M12 2v3M4.93 4.93l2.12 2.12M19.07 4.93l-2.12 2.12M15 14a4 4 0 1 0-6 0c.6.6 1 1.4 1 2.2V17h4v-.8c0-.8.4-1.6 1-2.2z"></path>
            </svg>
          </div>
          <span>{{ torchOn ? '关闭照明' : '轻触照亮' }}</span>
        </button>

        <button type="button" class="tool-btn bounce-active" @click.stop="openGallery">
          <div class="tool-circle">
            <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="22" height="22">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
          </div>
          <span>相册</span>
        </button>
      </div>

      <input
        v-if="!isApp"
        ref="fileInput"
        type="file"
        accept="image/*"
        style="display: none;"
        @change="handleWebFileUpload"
      />
    </div>

    <!-- 1. 扫码登录确认弹窗 -->
    <Transition name="fade-up">
      <div class="modal-backdrop" v-if="qrLoginModal.show">
        <div class="modal-sheet">
          <div class="login-confirm-icon">
            <svg viewBox="0 0 24 24" width="32" height="32" stroke="#fff" stroke-width="2" fill="none">
              <rect x="2" y="3" width="20" height="14" rx="2"></rect>
              <line x1="8" y1="21" x2="16" y2="21"></line>
              <line x1="12" y1="17" x2="12" y2="21"></line>
            </svg>
          </div>
          <h3>确认登录 ooChat</h3>
          <p class="confirm-device-name">{{ qrLoginModal.deviceName || '网页 / 桌面端设备' }}</p>
          <p class="confirm-account-tip">将使用当前账号 <strong>{{ currentUsername }}</strong> 授权登录</p>

          <div class="modal-actions">
            <button
              type="button"
              class="sheet-btn primary"
              :disabled="qrLoginModal.submitting"
              @click="confirmQrLogin"
            >
              {{ qrLoginModal.submitting ? '授权中...' : '确认登录' }}
            </button>
            <button type="button" class="sheet-btn secondary" @click="cancelQrLogin">取消登录</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 2. 通用扫码结果弹窗（网页 / 外部 App Scheme / 普通文本） -->
    <Transition name="fade-up">
      <div class="modal-backdrop" v-if="scanResultModal.show">
        <div class="modal-sheet">
          <div class="result-badge" :class="scanResultModal.kind">
            {{ scanResultModal.badgeText }}
          </div>
          <h3>{{ scanResultModal.title }}</h3>
          <div class="result-content">{{ scanResultModal.raw }}</div>

          <div class="modal-actions">
            <!-- 网页链接：支持直接跳转与内置浏览 -->
            <template v-if="scanResultModal.kind === 'web'">
              <button type="button" class="sheet-btn primary" @click="openExternalUrl(scanResultModal.url)">
                打开网页
              </button>
              <button type="button" class="sheet-btn subtle" @click="openInlineBrowser(scanResultModal.url)">
                应用内预览
              </button>
            </template>

            <!-- 外部 App Scheme（微信/支付宝/QQ/小红书/B站/电话等） -->
            <template v-else-if="scanResultModal.kind === 'app'">
              <button type="button" class="sheet-btn primary" @click="openExternalUrl(scanResultModal.url)">
                {{ scanResultModal.actionLabel }}
              </button>
            </template>

            <button type="button" class="sheet-btn subtle" @click="copyText(scanResultModal.raw)">复制内容</button>
            <button type="button" class="sheet-btn secondary" @click="resumeScan">继续扫描</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 3. 内置网页预览层 -->
    <div v-if="inlineWebUrl" class="inline-browser-layer">
      <div class="inline-browser-bar">
        <button type="button" class="inline-bar-btn" @click="closeInlineBrowser">返回</button>
        <span class="inline-bar-url">{{ inlineWebUrl }}</span>
        <button type="button" class="inline-bar-btn accent" @click="openExternalUrl(inlineWebUrl)">浏览器打开</button>
      </div>
      <iframe :src="inlineWebUrl" class="inline-browser-iframe" referrerpolicy="no-referrer"></iframe>
    </div>

    <div class="toast-message" v-if="toastMsg">{{ toastMsg }}</div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import jsQR from 'jsqr';
import { getApiBase } from '../utils/endpoint';
import { registerBackHandler, unregisterBackHandler } from '../utils/screenContext';

const emit = defineEmits(['close', 'open-profile']);

const isApp = typeof plus !== 'undefined';
const currentUsername = localStorage.getItem('wechat_username') || '';

const videoRef = ref(null);
const fileInput = ref(null);

const cameraReady = ref(false);
const cameraError = ref('');
const isPaused = ref(false);
const toastMsg = ref('');

// 变焦与手电筒
const zoomLevel = ref(1);
const hardwareZoomActive = ref(false);
const hardwareZoomRange = ref({ min: 1, max: 1 });
const torchSupported = ref(false);
const torchOn = ref(false);

// 扫码登录确认弹窗
const qrLoginModal = ref({
  show: false,
  token: '',
  deviceName: '',
  submitting: false
});

// 通用扫码结果弹窗
const scanResultModal = ref({
  show: false,
  kind: 'text', // 'web' | 'app' | 'text'
  title: '扫描结果',
  badgeText: '文本内容',
  actionLabel: '打开外部应用',
  raw: '',
  url: ''
});

const inlineWebUrl = ref('');

let mediaStream = null;
let videoTrack = null;
let appBarcode = null;
let scanRafId = 0;
let lastDecodeTs = 0;
let decodePassIndex = 0;
let isDecodingFrame = false;
let isProcessingResult = false;
let barcodeDetector = null;
let toastTimer = null;

// 复用离屏画布减少 GC 抖动
const workCanvas = document.createElement('canvas');
const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });

// 仅在没有硬件变焦时，用 CSS 画面放大配合裁切区放大
const videoStyle = computed(() => {
  if (!hardwareZoomActive.value && zoomLevel.value > 1) {
    return { transform: `scale(${zoomLevel.value})` };
  }
  return {};
});

const showToast = (msg, duration = 2200) => {
  toastMsg.value = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMsg.value = '';
  }, duration);
};

// 识别常见外部软件 Scheme 名称
const APP_SCHEME_MAP = [
  { prefix: 'weixin://', name: '微信' },
  { prefix: 'wechat://', name: '微信' },
  { prefix: 'alipays://', name: '支付宝' },
  { prefix: 'alipay://', name: '支付宝' },
  { prefix: 'mqq://', name: 'QQ' },
  { prefix: 'mqqapi://', name: 'QQ' },
  { prefix: 'mqqwpa://', name: 'QQ' },
  { prefix: 'tim://', name: 'TIM' },
  { prefix: 'taobao://', name: '淘宝' },
  { prefix: 'tbopen://', name: '淘宝' },
  { prefix: 'openapp.jdmobile://', name: '京东' },
  { prefix: 'pinduoduo://', name: '拼多多' },
  { prefix: 'snssdk1128://', name: '抖音' },
  { prefix: 'xhsdiscover://', name: '小红书' },
  { prefix: 'bilibili://', name: '哔哩哔哩' },
  { prefix: 'zhihu://', name: '知乎' },
  { prefix: 'sinaweibo://', name: '微博' },
  { prefix: 'iosamap://', name: '高德地图' },
  { prefix: 'androidamap://', name: '高德地图' },
  { prefix: 'baidumap://', name: '百度地图' },
  { prefix: 'imeituan://', name: '美团' },
  { prefix: 'dingtalk://', name: '钉钉' },
  { prefix: 'lark://', name: '飞书' },
  { prefix: 'feishu://', name: '飞书' },
  { prefix: 'tel:', name: '拨号应用' },
  { prefix: 'mailto:', name: '邮件应用' },
  { prefix: 'sms:', name: '短信应用' }
];

function classifyDecodedPayload(rawText) {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();

  // 1. ooChat 扫码登录
  const qrLoginMatch = text.match(/oochat:\/\/qr-login\/([a-zA-Z0-9_-]+)/i) || text.match(/[?&]qr_login=([a-zA-Z0-9_-]+)/i);
  if (qrLoginMatch && qrLoginMatch[1]) {
    return { type: 'oochat_qr_login', token: qrLoginMatch[1] };
  }

  // 2. ooChat 好友名片
  let targetId = null;
  if (text.includes('invite?id=')) {
    targetId = text.split('invite?id=')[1].split('&')[0];
  } else if (lower.startsWith('oochat://')) {
    const m = text.match(/id=([^&]+)/i);
    if (m) targetId = m[1];
  }
  if (targetId) {
    return { type: 'oochat_profile', targetId };
  }

  // 3. 标准网页链接（含纯 www. 或常见域名链接）
  if (/^https?:\/\/\S+/i.test(text)) {
    let host = text;
    try { host = new URL(text).hostname; } catch (_) {}
    return { type: 'web', url: text, host };
  }
  if (/^www\.[^\s]+\.[^\s]+/i.test(text)) {
    return { type: 'web', url: `https://${text}`, host: text.split('/')[0] };
  }

  // 4. 外部软件 Scheme（任意 protocol:// 或 tel:/mailto:/sms:）
  const matchedApp = APP_SCHEME_MAP.find((item) => lower.startsWith(item.prefix));
  if (matchedApp) {
    return { type: 'app', url: text, appName: matchedApp.name };
  }
  if (/^[a-z][a-z0-9+.-]{1,24}:\/\/\S+/i.test(text)) {
    const scheme = text.split('://')[0];
    return { type: 'app', url: text, appName: `${scheme} 应用` };
  }

  // 5. 普通文本
  return { type: 'text', raw: text };
}

function vibrateFeedback() {
  if (isApp && plus.device) {
    try { plus.device.vibrate(45); } catch (_) {}
  } else if (navigator && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(45); } catch (_) {}
  }
}

// 暂停扫描画面
function pauseScanning() {
  isPaused.value = true;
  if (isApp && appBarcode) {
    try { appBarcode.cancel(); } catch (_) {}
  }
}

// 恢复扫描画面
const resumeScan = () => {
  scanResultModal.value.show = false;
  qrLoginModal.value.show = false;
  inlineWebUrl.value = '';
  isProcessingResult = false;
  isPaused.value = false;

  if (isApp && appBarcode) {
    try { appBarcode.start(); } catch (_) {}
  }
};

// 核心扫码成功分发
const onScanSuccess = async (decodedText) => {
  if (!decodedText || isProcessingResult) return;
  isProcessingResult = true;
  vibrateFeedback();

  const parsed = classifyDecodedPayload(decodedText);

  // 场景 A：ooChat 好友名片 -> 瞬间跳转
  if (parsed.type === 'oochat_profile') {
    emit('open-profile', parsed.targetId);
    emit('close');
    return;
  }

  pauseScanning();

  // 场景 B：ooChat 扫码登录 -> 通知登录端已扫码并弹出确认卡
  if (parsed.type === 'oochat_qr_login') {
    if (!currentUsername) {
      showToast('请先登录您的 ooChat 账号后再扫码授权');
      resumeScan();
      return;
    }
    qrLoginModal.value = {
      show: true,
      token: parsed.token,
      deviceName: '正在读取目标设备...',
      submitting: false
    };
    try {
      const res = await fetch(`${getApiBase()}/api/v3/qr-login/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: parsed.token, username: currentUsername })
      });
      const data = await res.json();
      if (!data || !data.success) {
        showToast(data?.error || '登录二维码已失效，请刷新后重试');
        qrLoginModal.value.show = false;
        resumeScan();
        return;
      }
      qrLoginModal.value.deviceName = data.deviceName || 'ooChat 新设备';
    } catch (_) {
      showToast('网络连接异常，请稍后重试');
      qrLoginModal.value.show = false;
      resumeScan();
    }
    return;
  }

  // 场景 C：外部网页链接
  if (parsed.type === 'web') {
    scanResultModal.value = {
      show: true,
      kind: 'web',
      badgeText: '网页链接',
      title: parsed.host || '外部网页',
      actionLabel: '打开网页',
      raw: decodedText,
      url: parsed.url
    };
    return;
  }

  // 场景 D：外部软件 Scheme
  if (parsed.type === 'app') {
    scanResultModal.value = {
      show: true,
      kind: 'app',
      badgeText: '外部软件',
      title: `跳转到 ${parsed.appName}`,
      actionLabel: `打开 ${parsed.appName}`,
      raw: decodedText,
      url: parsed.url
    };
    return;
  }

  // 场景 E：普通文本
  scanResultModal.value = {
    show: true,
    kind: 'text',
    badgeText: '文本内容',
    title: '扫描结果',
    actionLabel: '',
    raw: decodedText,
    url: ''
  };
};

// 扫码登录确认/取消
const confirmQrLogin = async () => {
  if (!qrLoginModal.value.token || qrLoginModal.value.submitting) return;
  qrLoginModal.value.submitting = true;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/qr-login/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: qrLoginModal.value.token,
        username: currentUsername,
        action: 'confirm'
      })
    });
    const data = await res.json();
    if (data && data.success) {
      showToast('已确认登录', 1600);
      qrLoginModal.value.show = false;
      setTimeout(() => emit('close'), 500);
    } else {
      showToast(data?.error || '登录授权失败，二维码可能已过期');
      qrLoginModal.value.show = false;
      resumeScan();
    }
  } catch (_) {
    showToast('网络请求失败，请重试');
    qrLoginModal.value.submitting = false;
  }
};

const cancelQrLogin = async () => {
  const token = qrLoginModal.value.token;
  qrLoginModal.value.show = false;
  if (token) {
    fetch(`${getApiBase()}/api/v3/qr-login/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, username: currentUsername, action: 'cancel' })
    }).catch(() => {});
  }
  resumeScan();
};

// 对比度增强（提升暗光/屏幕反光/低对比二维码识别率）
function enhanceContrastInPlace(imageData) {
  const d = imageData.data;
  const factor = 1.45;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const v = Math.max(0, Math.min(255, (lum - 128) * factor + 128));
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  return imageData;
}

// 从指定视频区域抽取并执行 jsQR 解码
function decodeVideoCropWithJsQR(video, sx, sy, sw, sh, targetMaxDim, enhance = false) {
  if (sw <= 8 || sh <= 8) return null;
  const scale = Math.min(1, targetMaxDim / Math.max(sw, sh));
  const dw = Math.max(64, Math.round(sw * scale));
  const dh = Math.max(64, Math.round(sh * scale));
  workCanvas.width = dw;
  workCanvas.height = dh;
  workCtx.drawImage(video, sx, sy, sw, sh, 0, 0, dw, dh);
  const imgData = workCtx.getImageData(0, 0, dw, dh);
  if (enhance) enhanceContrastInPlace(imgData);
  const found = jsQR(imgData.data, dw, dh, { inversionAttempts: 'attemptBoth' });
  return found && found.data ? found.data : null;
}

// 高速双核多尺度扫描循环（全画面 + 远景放大 + 对比度增强）
async function runDecodeStep() {
  if (isDecodingFrame || isPaused.value || isProcessingResult) return;
  const video = videoRef.value;
  if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;

  isDecodingFrame = true;
  try {
    // 1. 原生硬件 BarcodeDetector（支持 Chrome / Edge / Android / 新版系统，20ms 秒扫任意角度和距离）
    if (barcodeDetector) {
      try {
        const codes = await barcodeDetector.detect(video);
        if (codes && codes.length > 0 && codes[0].rawValue) {
          onScanSuccess(codes[0].rawValue);
          return;
        }
      } catch (_) {}
    }

    // 2. 多尺度 jsQR 极速引擎（全平台通用，交替覆盖：偏斜全图 / 远景中心放大 / 暗光反色增强）
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const pass = decodePassIndex % 4;
    decodePassIndex++;

    let result = null;
    if (pass === 0) {
      // 全画面零裁剪（解决偏了、在边角也能一秒扫出）
      result = decodeVideoCropWithJsQR(video, 0, 0, vw, vh, 920, false);
    } else if (pass === 1) {
      // 中心 2.1x 放大高清裁切（解决远了、二维码很小时秒识别）
      const factor = Math.max(2.1, zoomLevel.value * 1.15);
      const cw = vw / factor;
      const ch = vh / factor;
      result = decodeVideoCropWithJsQR(video, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 760, false);
    } else if (pass === 2) {
      // 中心 3.2x 超远景裁切（极远码也能直接拉近解码）
      const cw = vw / 3.2;
      const ch = vh / 3.2;
      result = decodeVideoCropWithJsQR(video, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 720, true);
    } else {
      // 全画面对比度增强 + 反色扫描（暗光/屏幕反光/黑底白码秒出）
      result = decodeVideoCropWithJsQR(video, 0, 0, vw, vh, 820, true);
    }

    if (result) {
      onScanSuccess(result);
    }
  } finally {
    isDecodingFrame = false;
  }
}

function startDecodeLoop() {
  const tick = (ts) => {
    scanRafId = requestAnimationFrame(tick);
    if (isPaused.value || isProcessingResult) return;
    if (ts - lastDecodeTs < 85) return;
    lastDecodeTs = ts;
    runDecodeStep();
  };
  scanRafId = requestAnimationFrame(tick);
}

// 变焦控制（优先硬件变焦，无硬件则软件变焦+裁切聚焦）
const setZoom = async (level) => {
  zoomLevel.value = level;
  if (!videoTrack || !hardwareZoomActive.value) return;
  try {
    const clamped = Math.min(hardwareZoomRange.value.max, Math.max(hardwareZoomRange.value.min, level));
    await videoTrack.applyConstraints({ advanced: [{ zoom: clamped }] });
  } catch (_) {}
};

const cycleZoom = () => {
  if (isApp || !cameraReady.value || isPaused.value) return;
  const next = zoomLevel.value === 1 ? 2 : zoomLevel.value === 2 ? 3 : 1;
  setZoom(next);
};

// 手电筒切换
const toggleTorch = async () => {
  if (!videoTrack || !torchSupported.value) return;
  try {
    const next = !torchOn.value;
    await videoTrack.applyConstraints({ advanced: [{ torch: next }] });
    torchOn.value = next;
  } catch (_) {
    showToast('当前设备不支持手电筒控制');
  }
};

// 启动高清相机
const startCamera = async () => {
  if (isApp) {
    setTimeout(() => {
      try {
        appBarcode = new plus.barcode.Barcode(
          'reader',
          [plus.barcode.QR, plus.barcode.EAN13, plus.barcode.EAN8, plus.barcode.CODE128],
          { frameColor: '#07c160', scanbarColor: '#07c160' }
        );
        appBarcode.onmarked = (_type, result) => onScanSuccess(result);
        appBarcode.onerror = () => showToast('扫码器初始化失败');
        appBarcode.start();
        cameraReady.value = true;
      } catch (_) {
        cameraError.value = '扫码组件初始化失败';
      }
    }, 200);
    return;
  }

  // 初始化硬件 BarcodeDetector（如果浏览器支持）
  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    try {
      const supported = typeof window.BarcodeDetector.getSupportedFormats === 'function'
        ? await window.BarcodeDetector.getSupportedFormats()
        : ['qr_code'];
      if (supported.includes('qr_code')) {
        barcodeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
      }
    } catch (_) {
      barcodeDetector = null;
    }
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    cameraError.value = '当前浏览器不支持直接调用摄像头，可点击下方按钮从相册识别';
    return;
  }

  const constraintCandidates = [
    {
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    },
    {
      video: {
        facingMode: 'environment',
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    },
    { video: true, audio: false }
  ];

  let stream = null;
  for (const constraints of constraintCandidates) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (stream) break;
    } catch (_) {}
  }

  if (!stream) {
    cameraError.value = '未获取到摄像头权限，请在浏览器设置中允许访问摄像头，或从相册识图';
    return;
  }

  mediaStream = stream;
  videoTrack = stream.getVideoTracks()[0] || null;

  // 自动尝试开启连续对焦、检测硬件变焦与手电筒
  if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
    try {
      const caps = videoTrack.getCapabilities();
      const adv = [];
      if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
        adv.push({ focusMode: 'continuous' });
      }
      if (caps.zoom && typeof caps.zoom.max === 'number' && caps.zoom.max > 1.2) {
        hardwareZoomActive.value = true;
        hardwareZoomRange.value = { min: caps.zoom.min || 1, max: caps.zoom.max };
      }
      if (caps.torch) {
        torchSupported.value = true;
      }
      if (adv.length > 0) {
        await videoTrack.applyConstraints({ advanced: adv }).catch(() => {});
      }
    } catch (_) {}
  }

  const video = videoRef.value;
  if (video) {
    video.srcObject = stream;
    try {
      await video.play();
    } catch (_) {}
    cameraReady.value = true;
    startDecodeLoop();
  }
};

// 相册选图多尺度精准识别
const openGallery = () => {
  if (isApp) {
    plus.gallery.pick(
      (path) => {
        plus.barcode.scan(
          path,
          (_type, result) => onScanSuccess(result),
          () => showToast('图片中未识别到二维码')
        );
      },
      () => {},
      { filter: 'image' }
    );
  } else if (fileInput.value) {
    fileInput.value.click();
  }
};

async function decodeImageElementMultiScale(img) {
  // 1. 原生硬件直接识别原图
  if (barcodeDetector) {
    try {
      const codes = await barcodeDetector.detect(img);
      if (codes && codes.length > 0 && codes[0].rawValue) return codes[0].rawValue;
    } catch (_) {}
  }

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return null;

  // 2. 多尺度 + 对比度增强策略依次尝试（全图高分辨率、全图缩略、中心局部放大）
  const attempts = [
    { sx: 0, sy: 0, sw: iw, sh: ih, maxDim: 1600, enhance: false },
    { sx: 0, sy: 0, sw: iw, sh: ih, maxDim: 900, enhance: false },
    { sx: 0, sy: 0, sw: iw, sh: ih, maxDim: 1200, enhance: true },
    { sx: iw * 0.15, sy: ih * 0.15, sw: iw * 0.7, sh: ih * 0.7, maxDim: 1200, enhance: false },
    { sx: iw * 0.25, sy: ih * 0.25, sw: iw * 0.5, sh: ih * 0.5, maxDim: 1000, enhance: true }
  ];

  const tempCanvas = document.createElement('canvas');
  const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });

  for (const a of attempts) {
    const scale = Math.min(1, a.maxDim / Math.max(a.sw, a.sh));
    const dw = Math.max(64, Math.round(a.sw * scale));
    const dh = Math.max(64, Math.round(a.sh * scale));
    tempCanvas.width = dw;
    tempCanvas.height = dh;
    tempCtx.drawImage(img, a.sx, a.sy, a.sw, a.sh, 0, 0, dw, dh);
    const imgData = tempCtx.getImageData(0, 0, dw, dh);
    if (a.enhance) enhanceContrastInPlace(imgData);
    const res = jsQR(imgData.data, dw, dh, { inversionAttempts: 'attemptBoth' });
    if (res && res.data) return res.data;
  }
  return null;
}

const handleWebFileUpload = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;

  showToast('正在高清识图中...', 4000);
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });
    const decoded = await decodeImageElementMultiScale(img);
    if (decoded) {
      toastMsg.value = '';
      onScanSuccess(decoded);
    } else {
      showToast('未在图片中检测到二维码，请换一张清晰的图片重试');
    }
  } catch (_) {
    showToast('图片解析失败，请重试');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

// 跳转外部网页 / 唤起外部软件
const openExternalUrl = (url) => {
  if (!url) return;
  if (isApp) {
    try { plus.runtime.openURL(url); } catch (_) {}
    return;
  }
  // 对于自定义 App Scheme，直接 location.href + 隐形 a 标签最容易触发系统弹窗唤起
  if (!/^https?:\/\//i.test(url)) {
    const a = document.createElement('a');
    a.href = url;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

const openInlineBrowser = (url) => {
  inlineWebUrl.value = url;
};

const closeInlineBrowser = () => {
  inlineWebUrl.value = '';
};

const copyText = async (text) => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    showToast('已复制到剪贴板');
  } catch (_) {
    showToast('复制失败，请长按内容手动复制');
  }
};

const stopCamera = () => {
  if (scanRafId) {
    cancelAnimationFrame(scanRafId);
    scanRafId = 0;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => {
      try { t.stop(); } catch (_) {}
    });
    mediaStream = null;
    videoTrack = null;
  }
  if (isApp && appBarcode) {
    try {
      appBarcode.cancel();
      appBarcode.close();
    } catch (_) {}
    appBarcode = null;
  }
};

const closeScanner = () => {
  stopCamera();
  emit('close');
};

const scannerBackHandlerId = `scanner_${Math.random().toString(36).slice(2, 8)}`;

onMounted(() => {
  registerBackHandler(scannerBackHandlerId, () => {
    if (inlineWebUrl.value) {
      closeInlineBrowser();
      return true;
    }
    if (qrLoginModal.value.show) {
      cancelQrLogin();
      return true;
    }
    if (scanResultModal.value.show) {
      resumeScan();
      return true;
    }
    closeScanner();
    return true;
  });
  startCamera();
});

onUnmounted(() => {
  unregisterBackHandler(scannerBackHandlerId);
  clearTimeout(toastTimer);
  stopCamera();
});
</script>

<style scoped>
*, *::before, *::after {
  box-sizing: border-box;
}

.scanner-container {
  position: fixed;
  inset: 0;
  background: #000;
  z-index: 999999;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}

.floating-header {
  position: absolute;
  top: calc(env(safe-area-inset-top, 18px) + 12px);
  left: 16px;
  right: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  z-index: 30;
}

.header-circle-btn {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(0, 0, 0, 0.42);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.header-circle-placeholder {
  width: 42px;
  height: 42px;
}

.header-title-pill {
  padding: 7px 18px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.scan-title {
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.6px;
}

.reader-view,
.camera-stage {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: #000;
  overflow: hidden;
}

.camera-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}

/* 微信级无遮挡全屏扫描光幕 */
.wx-scan-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
}

.wx-scan-beam {
  position: absolute;
  left: 8%;
  right: 8%;
  height: 68px;
  background: linear-gradient(
    to bottom,
    rgba(7, 193, 96, 0) 0%,
    rgba(7, 193, 96, 0.16) 72%,
    rgba(7, 193, 96, 0.72) 100%
  );
  border-bottom: 2px solid #22c55e;
  border-radius: 0 0 50% 50% / 0 0 10px 10px;
  filter: drop-shadow(0 0 10px rgba(34, 197, 94, 0.65));
  animation: wxBeamSweep 2.4s cubic-bezier(0.42, 0, 0.58, 1) infinite;
}

@keyframes wxBeamSweep {
  0% { top: 14%; opacity: 0; }
  12% { opacity: 1; }
  88% { opacity: 1; }
  100% { top: 72%; opacity: 0; }
}

.wx-scan-corners {
  position: relative;
  width: min(74vw, 320px);
  height: min(74vw, 320px);
  opacity: 0.55;
}

.wx-scan-corners .c {
  position: absolute;
  width: 22px;
  height: 22px;
  border: 2.5px solid rgba(255, 255, 255, 0.85);
}

.wx-scan-corners .tl { top: 0; left: 0; border-right: none; border-bottom: none; border-top-left-radius: 8px; }
.wx-scan-corners .tr { top: 0; right: 0; border-left: none; border-bottom: none; border-top-right-radius: 8px; }
.wx-scan-corners .bl { bottom: 0; left: 0; border-right: none; border-top: none; border-bottom-left-radius: 8px; }
.wx-scan-corners .br { bottom: 0; right: 0; border-left: none; border-top: none; border-bottom-right-radius: 8px; }

.camera-loading-layer {
  position: absolute;
  inset: 0;
  z-index: 15;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 24px;
  text-align: center;
  background: rgba(12, 12, 14, 0.88);
}

.cam-spinner {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 3px solid rgba(255, 255, 255, 0.18);
  border-top-color: #22c55e;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.cam-status-text {
  color: rgba(255, 255, 255, 0.86);
  font-size: 14px;
  line-height: 1.5;
  max-width: 280px;
  margin: 0;
}

.retry-cam-btn {
  margin-top: 6px;
  padding: 10px 20px;
  border-radius: 999px;
  border: none;
  background: #22c55e;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

/* 底部工具栏 */
.bottom-dock {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(env(safe-area-inset-bottom, 0px) + 28px);
  z-index: 30;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 0 20px;
}

.scan-hint-text {
  margin: 0;
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.82);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.65);
  text-align: center;
}

.zoom-bar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.46);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.15);
}

.zoom-chip {
  min-width: 40px;
  height: 28px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.82);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.zoom-chip.active {
  background: #ffffff;
  color: #111827;
}

.tools-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 36px;
}

.tool-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  border: none;
  background: transparent;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}

.tool-circle {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.48);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s ease, color 0.2s ease;
}

.tool-circle.active {
  background: #f59e0b;
  border-color: #fbbf24;
  color: #fff;
}

.bounce-active {
  transition: transform 0.18s ease;
}
.bounce-active:active {
  transform: scale(0.92);
}

/* 模态弹窗（扫码登录确认 & 通用结果） */
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(0, 0, 0, 0.62);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.modal-sheet {
  width: 100%;
  max-width: 340px;
  border-radius: 24px;
  padding: 26px 22px 22px;
  background: rgba(28, 28, 32, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
  color: #fff;
  text-align: center;
}

.login-confirm-icon {
  width: 64px;
  height: 64px;
  margin: 0 auto 14px;
  border-radius: 20px;
  background: linear-gradient(135deg, #22c55e, #16a34a);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 10px 24px rgba(34, 197, 94, 0.35);
}

.modal-sheet h3 {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 700;
  color: #fff;
}

.confirm-device-name {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 600;
  color: #e4e4e7;
}

.confirm-account-tip {
  margin: 0 0 20px;
  font-size: 12.5px;
  color: #a1a1aa;
}

.confirm-account-tip strong {
  color: #fff;
}

.result-badge {
  display: inline-block;
  padding: 4px 11px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  margin-bottom: 10px;
  background: rgba(255, 255, 255, 0.12);
  color: #e4e4e7;
}

.result-badge.web {
  background: rgba(59, 130, 246, 0.22);
  color: #93c5fd;
}

.result-badge.app {
  background: rgba(34, 197, 94, 0.22);
  color: #86efac;
}

.result-content {
  background: rgba(0, 0, 0, 0.36);
  border: 1px solid rgba(255, 255, 255, 0.08);
  padding: 12px 14px;
  border-radius: 14px;
  font-size: 13px;
  line-height: 1.5;
  word-break: break-all;
  max-height: 140px;
  overflow-y: auto;
  margin: 12px 0 18px;
  color: #d4d4d8;
  text-align: left;
  user-select: text;
  -webkit-user-select: text;
}

.modal-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sheet-btn {
  width: 100%;
  height: 44px;
  border-radius: 13px;
  border: none;
  font-size: 14.5px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.15s ease, opacity 0.2s ease;
}

.sheet-btn:active {
  transform: scale(0.97);
}

.sheet-btn.primary {
  background: #22c55e;
  color: #fff;
}

.sheet-btn.subtle {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.sheet-btn.secondary {
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #d4d4d8;
}

/* 内置网页预览 */
.inline-browser-layer {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: #fff;
  display: flex;
  flex-direction: column;
}

.inline-browser-bar {
  height: calc(52px + env(safe-area-inset-top, 0px));
  padding: env(safe-area-inset-top, 0px) 12px 0;
  background: #18181b;
  color: #fff;
  display: flex;
  align-items: center;
  gap: 10px;
}

.inline-bar-btn {
  border: none;
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 10px;
  cursor: pointer;
  flex-shrink: 0;
}

.inline-bar-btn.accent {
  background: #22c55e;
}

.inline-bar-url {
  flex: 1;
  font-size: 12px;
  color: #a1a1aa;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.inline-browser-iframe {
  flex: 1;
  width: 100%;
  border: none;
  background: #fff;
}

.fade-up-enter-active,
.fade-up-leave-active {
  transition: opacity 0.24s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}
.fade-up-enter-from,
.fade-up-leave-to {
  opacity: 0;
  transform: translateY(16px);
}

.toast-message {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 120;
  background: rgba(18, 18, 22, 0.88);
  color: #fff;
  padding: 10px 20px;
  border-radius: 12px;
  font-size: 13.5px;
  font-weight: 500;
  max-width: 82vw;
  text-align: center;
  backdrop-filter: blur(8px);
}
</style>
