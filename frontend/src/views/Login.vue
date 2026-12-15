<template>
  <div class="login-page">
    <!-- 柔和暖白氛围光斑 -->
    <div class="ambient-glow glow-a"></div>
    <div class="ambient-glow glow-b"></div>

    <div class="login-stage">
      <!-- 左侧（移动端上方）：3D 交互春见耙耙柑 -->
      <div class="citrus-showcase">
        <div class="brand-corner">
          <span class="brand-dot"></span>
          <span class="brand-name">ooChat</span>
        </div>
        <div class="citrus-canvas-box">
          <Citrus3DScene />
        </div>
      </div>

      <!-- 右侧（移动端下方）：极简大方登录卡片（已去除顶部绿线） -->
      <div class="login-card-col">
        <div class="login-card">
          <div class="card-header">
            <h1>{{ isForgot ? '重置密码' : '欢迎回来' }}</h1>
            <p class="subtitle" v-if="!isForgot">
              {{ loginMode === 'qr' ? '使用已登录 ooChat 的设备扫码快捷登录' : '输入账号密码进入 ooChat，首次登录自动注册' }}
            </p>
            <p class="subtitle" v-else>通过已绑定的安全邮箱验证并重置密码</p>
          </div>

          <!-- 模式切换：密码登录 / 扫码登录 -->
          <div class="mode-tabs" v-if="!isForgot">
            <div class="mode-slider" :class="{ 'is-qr': loginMode === 'qr' }"></div>
            <button
              type="button"
              class="mode-tab-btn"
              :class="{ active: loginMode === 'password' }"
              @click="switchLoginMode('password')"
            >
              密码登录
            </button>
            <button
              type="button"
              class="mode-tab-btn"
              :class="{ active: loginMode === 'qr' }"
              @click="switchLoginMode('qr')"
            >
              扫码登录
            </button>
          </div>

          <!-- 1. 密码登录表单 -->
          <template v-if="!isForgot && loginMode === 'password'">
            <div class="field-group">
              <label class="field-label">用户名</label>
              <input
                v-model.trim="form.username"
                type="text"
                placeholder="请输入用户名"
                autocomplete="username"
                @input="clearStatusMsg"
              />
            </div>

            <div class="field-group">
              <label class="field-label">密码</label>
              <input
                v-model="form.password"
                type="password"
                placeholder="请输入密码"
                autocomplete="current-password"
                @input="clearStatusMsg"
                @keyup.enter="handleLogin"
              />
            </div>

            <p v-if="statusMsg" class="status-msg inline-status" :class="{ 'is-success': statusType === 'success' }">
              {{ statusMsg }}
            </p>

            <button type="button" class="primary-btn" :disabled="submitting" @click="handleLogin">
              {{ submitting ? loginStageText : '登录' }}
            </button>

            <div class="card-footer-links">
              <button type="button" class="text-link" @click="enterForgot">忘记密码？</button>
              <button type="button" class="text-link accent" @click="switchLoginMode('qr')">
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none">
                  <rect x="3" y="3" width="7" height="7" rx="1"></rect>
                  <rect x="14" y="3" width="7" height="7" rx="1"></rect>
                  <rect x="3" y="14" width="7" height="7" rx="1"></rect>
                  <path d="M14 14h3v3h-3zM20 14v3h-3M14 20h6"></path>
                </svg>
                <span>扫码登录</span>
              </button>
            </div>
          </template>

          <!-- 2. 扫码登录面板 -->
          <template v-else-if="!isForgot && loginMode === 'qr'">
            <div class="qr-panel">
              <div class="qr-frame" :class="{ 'is-dimmed': qrStatus === 'expired' || qrStatus === 'cancelled' || qrStatus === 'error' }">
                <!-- 加载中 -->
                <div v-if="qrStatus === 'loading'" class="qr-state-box">
                  <div class="mini-spinner"></div>
                  <span>正在生成安全二维码...</span>
                </div>

                <!-- 二维码主体（pending / expired / cancelled / error 均可展示底座） -->
                <template v-else-if="qrStatus !== 'scanned' && qrStatus !== 'confirmed'">
                  <QrcodeVue
                    v-if="qrContent"
                    :value="qrContent"
                    :size="188"
                    level="M"
                    render-as="svg"
                    background="#ffffff"
                    foreground="#18181b"
                  />
                  <!-- 过期 / 取消 / 失败刷新遮罩 -->
                  <div
                    v-if="qrStatus === 'expired' || qrStatus === 'cancelled' || qrStatus === 'error'"
                    class="qr-mask"
                    @click="createQrSession"
                  >
                    <svg viewBox="0 0 24 24" width="26" height="26" stroke="#fff" stroke-width="2.2" fill="none">
                      <polyline points="23 4 23 10 17 10"></polyline>
                      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
                    </svg>
                    <span>{{ qrStatus === 'cancelled' ? '已在手机取消，点击刷新' : qrStatus === 'error' ? '获取失败，点击重试' : '二维码已过期，点击刷新' }}</span>
                  </div>
                </template>

                <!-- 已扫码待确认 -->
                <div v-else-if="qrStatus === 'scanned'" class="qr-scanned-box">
                  <div class="scanned-avatar" :style="scannedUser.avatar ? { backgroundImage: `url(${getFileUrl(scannedUser.avatar)})` } : {}">
                    <span v-if="!scannedUser.avatar">{{ (scannedUser.nickname || scannedUser.username || 'O').charAt(0).toUpperCase() }}</span>
                  </div>
                  <div class="scanned-badge">
                    <svg viewBox="0 0 24 24" width="14" height="14" stroke="#fff" stroke-width="3" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  </div>
                  <div class="scanned-title">扫描成功</div>
                  <div class="scanned-desc">请在手机上确认登录 {{ scannedUser.nickname || scannedUser.username }}</div>
                </div>

                <!-- 确认成功 -->
                <div v-else-if="qrStatus === 'confirmed'" class="qr-scanned-box">
                  <div class="confirmed-icon">
                    <svg viewBox="0 0 24 24" width="28" height="28" stroke="#fff" stroke-width="2.8" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  </div>
                  <div class="scanned-title">已确认登录</div>
                  <div class="scanned-desc">正在为您进入 ooChat...</div>
                </div>
              </div>

              <div class="qr-tips">
                <span v-if="qrStatus === 'pending'">打开手机端 <strong>ooChat → 扫一扫</strong>，对准上方二维码即可登录</span>
                <span v-else-if="qrStatus === 'scanned'">可在手机端确认或取消本次登录</span>
                <span v-else-if="qrStatus === 'confirmed'">身份校验通过，即将跳转</span>
                <span v-else>点击二维码区域重新获取</span>
              </div>

              <div class="card-footer-links qr-footer">
                <button type="button" class="text-link" @click="createQrSession">刷新二维码</button>
                <button type="button" class="text-link" @click="switchLoginMode('password')">使用账号密码登录</button>
              </div>
            </div>
          </template>

          <!-- 3. 忘记密码面板 -->
          <template v-else>
            <div class="field-group">
              <label class="field-label">用户名</label>
              <input v-model.trim="form.username" type="text" placeholder="请输入要找回的用户名" />
            </div>

            <div class="field-group">
              <label class="field-label">邮箱验证码</label>
              <div class="code-row">
                <input v-model.trim="form.code" type="text" placeholder="输入验证码" />
                <button
                  type="button"
                  class="code-btn"
                  @click="sendCode"
                  :disabled="coolingDown"
                >
                  {{ coolingDown ? `${timer}s` : '获取验证码' }}
                </button>
              </div>
            </div>

            <div class="field-group">
              <label class="field-label">设置新密码</label>
              <input v-model="form.newPassword" type="password" placeholder="请输入新密码" @keyup.enter="resetPassword" />
            </div>

            <p v-if="statusMsg" class="status-msg inline-status" :class="{ 'is-success': statusType === 'success' }">
              {{ statusMsg }}
            </p>

            <button type="button" class="primary-btn" @click="resetPassword">确认重置密码</button>

            <div class="card-footer-links center-only">
              <button type="button" class="text-link" @click="exitForgot">返回登录</button>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { useRouter } from 'vue-router';
import QrcodeVue from 'qrcode.vue';
import { getApiBase } from '../utils/endpoint';
import { detectClientDeviceInfo } from '../utils/deviceInfo';
import { clearAllChatRuntimeCache } from '../composables/useChat';

const Citrus3DScene = defineAsyncComponent(() => import('../components/Citrus3DScene.vue'));

const router = useRouter();
const AUTH_API = () => `${getApiBase()}/api/auth`;
const V3_API = () => `${getApiBase()}/api/v3`;

const isForgot = ref(false);
const loginMode = ref('password'); // 'password' | 'qr'
const submitting = ref(false);
const loginStageText = ref('登录中...');
const form = ref({ username: '', password: '', code: '', newPassword: '' });
const statusMsg = ref('');
const statusType = ref('error'); // 'error' | 'success'
const coolingDown = ref(false);
const timer = ref(60);

const clearStatusMsg = () => {
  if (statusType.value === 'error') statusMsg.value = '';
};

// 扫码登录状态
const qrToken = ref('');
const qrContent = ref('');
const qrStatus = ref('loading'); // loading | pending | scanned | confirmed | expired | cancelled | error
const scannedUser = ref({ username: '', nickname: '', avatar: '' });

let qrPollTimer = null;
let codeCountdownTimer = null;
let statusClearTimer = null;

const getFileUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${getApiBase()}${url.startsWith('/') ? '' : '/'}${url}`;
};

const showMessage = (msg, type = 'error', autoHideMs = 0) => {
  statusMsg.value = msg;
  statusType.value = type;
  clearTimeout(statusClearTimer);
  if (autoHideMs > 0) {
    statusClearTimer = setTimeout(() => {
      statusMsg.value = '';
    }, autoHideMs);
  }
};

// 预先在后台静默缓存 Chat 主视图，点击登录后 0ms 秒进，彻底告别等待与二次刷新
let chatPreloadPromise = null;
const preheatChatChunk = () => {
  if (!chatPreloadPromise) {
    chatPreloadPromise = import('./Chat.vue').catch(() => {
      chatPreloadPromise = null;
    });
  }
  return chatPreloadPromise;
};

// 极速安全进入主界面：直接走 SPA 路由无感切换，绝不再因 1.8s 短超时粗暴重载整页弹两次开屏
const navigateHomeSafely = async () => {
  loginStageText.value = '正在进入 ooChat...';
  try {
    await Promise.race([
      preheatChatChunk(),
      new Promise((resolve) => setTimeout(resolve, 4500))
    ]);
    await router.replace('/');
    if (router.currentRoute.value.path === '/') {
      return;
    }
  } catch (err) {
    console.warn('[ooChat] 路由切换重试:', err);
  }
  // 仅当 SPA 路由彻底异常时才使用 hash 切换兜底，不带刷新死循环
  try {
    await router.push('/');
  } catch (_) {
    window.location.hash = '#/';
  }
};

const stopQrPolling = () => {
  if (qrPollTimer) {
    clearInterval(qrPollTimer);
    qrPollTimer = null;
  }
};

const createQrSession = async () => {
  stopQrPolling();
  qrStatus.value = 'loading';
  qrToken.value = '';
  qrContent.value = '';
  scannedUser.value = { username: '', nickname: '', avatar: '' };
  statusMsg.value = '';

  try {
    const dev = detectClientDeviceInfo();
    const res = await fetch(`${V3_API()}/qr-login/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceName: dev.deviceName })
    });
    const data = await res.json();
    if (!data || !data.success || !data.token) {
      qrStatus.value = 'error';
      return;
    }
    qrToken.value = data.token;
    qrContent.value = data.qrContent || `oochat://qr-login/${data.token}`;
    qrStatus.value = 'pending';

    qrPollTimer = setInterval(pollQrStatus, 1000);
  } catch (_) {
    qrStatus.value = 'error';
  }
};

const pollQrStatus = async () => {
  if (!qrToken.value || loginMode.value !== 'qr' || isForgot.value) {
    stopQrPolling();
    return;
  }
  try {
    const res = await fetch(`${V3_API()}/qr-login/status?token=${encodeURIComponent(qrToken.value)}`);
    const data = await res.json();
    if (!data || !data.success) return;

    if (data.status === 'scanned') {
      qrStatus.value = 'scanned';
      scannedUser.value = {
        username: data.username || '',
        nickname: data.nickname || data.username || '',
        avatar: data.avatar || ''
      };
    } else if (data.status === 'confirmed' && data.username) {
      qrStatus.value = 'confirmed';
      stopQrPolling();
      clearAllChatRuntimeCache(true);
      localStorage.setItem('wechat_username', data.username);
      setTimeout(() => {
        navigateHomeSafely();
      }, 350);
    } else if (data.status === 'expired') {
      qrStatus.value = 'expired';
      stopQrPolling();
    } else if (data.status === 'cancelled') {
      qrStatus.value = 'cancelled';
      stopQrPolling();
    }
  } catch (_) {
    // 网络短暂抖动不中断轮询
  }
};

const switchLoginMode = (mode) => {
  if (loginMode.value === mode) return;
  loginMode.value = mode;
  statusMsg.value = '';
  if (mode === 'qr') {
    createQrSession();
  } else {
    stopQrPolling();
  }
};

const enterForgot = () => {
  stopQrPolling();
  isForgot.value = true;
  statusMsg.value = '';
};

const exitForgot = () => {
  isForgot.value = false;
  statusMsg.value = '';
  if (loginMode.value === 'qr') {
    createQrSession();
  }
};

const handleLogin = async () => {
  if (submitting.value) return;
  if (!form.value.username || !form.value.password) {
    return showMessage('请输入完整的用户名和密码');
  }
  statusMsg.value = '';
  submitting.value = true;
  loginStageText.value = '正在验证身份...';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(`${AUTH_API()}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: form.value.username, password: form.value.password }),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    const rawText = await res.text();
    let data = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch (_) {
      data = null;
    }

    if (!data) {
      return showMessage(`服务器响应异常（HTTP ${res.status}），请稍后重试`);
    }

    if (data.success && data.username) {
      try {
        clearAllChatRuntimeCache(true);
        localStorage.setItem('wechat_username', data.username);
      } catch (_) {}
      await navigateHomeSafely();
    } else {
      showMessage(data.error || '用户名或密码错误，请核对后重试');
    }
  } catch (err) {
    clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      showMessage('登录请求超时，请检查当前网络后重试');
    } else {
      showMessage('无法连接服务器，请检查网络或刷新页面重试');
    }
  } finally {
    submitting.value = false;
    loginStageText.value = '登录中...';
  }
};

const sendCode = async () => {
  if (!form.value.username) return showMessage('请先填写需要找回密码的用户名');
  try {
    const res = await fetch(`${AUTH_API()}/send-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: form.value.username })
    });
    const data = await res.json();
    if (data.success) {
      showMessage('验证码已发送至绑定邮箱', 'success');
      coolingDown.value = true;
      timer.value = 60;
      clearInterval(codeCountdownTimer);
      codeCountdownTimer = setInterval(() => {
        timer.value--;
        if (timer.value <= 0) {
          clearInterval(codeCountdownTimer);
          coolingDown.value = false;
          timer.value = 60;
        }
      }, 1000);
    } else {
      showMessage(data.error || '验证码发送失败');
    }
  } catch (_) {
    showMessage('网络通信故障');
  }
};

const resetPassword = async () => {
  if (!form.value.username || !form.value.code || !form.value.newPassword) {
    return showMessage('请填写完整的重置密码信息');
  }
  try {
    const res = await fetch(`${AUTH_API()}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: form.value.username,
        code: form.value.code,
        newPassword: form.value.newPassword
      })
    });
    const data = await res.json();
    if (data.success) {
      showMessage('密码重置成功，请重新登录', 'success');
      setTimeout(() => {
        isForgot.value = false;
        loginMode.value = 'password';
      }, 1300);
    } else {
      showMessage(data.error || '密码重置失败');
    }
  } catch (_) {
    showMessage('网络通信故障');
  }
};

onMounted(() => {
  const splash = document.getElementById('global-splash');
  if (splash) {
    splash.style.opacity = '0';
    setTimeout(() => splash.remove(), 220);
  }
  // 登录页空闲时立即预加载 Chat 主包，用户输入完点击登录瞬间进入
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(() => preheatChatChunk(), { timeout: 900 });
  } else {
    setTimeout(preheatChatChunk, 320);
  }
});

onUnmounted(() => {
  stopQrPolling();
  clearInterval(codeCountdownTimer);
  clearTimeout(statusClearTimer);
});
</script>

<style scoped>
* {
  box-sizing: border-box;
}

.login-page {
  width: 100vw;
  height: 100dvh;
  min-height: 100vh;
  position: relative;
  overflow: hidden;
  background: radial-gradient(circle at 26% 42%, #fff8ef 0%, #f8efe4 48%, #f2e8dc 100%);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ambient-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  pointer-events: none;
  z-index: 0;
}

.glow-a {
  width: 520px;
  height: 520px;
  left: 6%;
  top: 12%;
  background: rgba(255, 166, 77, 0.22);
}

.glow-b {
  width: 440px;
  height: 440px;
  right: 8%;
  bottom: 8%;
  background: rgba(255, 206, 150, 0.24);
}

.login-stage {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 1180px;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 48px 0 24px;
  gap: 20px;
}

/* 左侧 3D 耙耙柑无界通透舞台（直抵屏幕顶部，彻底移除方框高度限制） */
.citrus-showcase {
  flex: 1.25;
  height: 100%;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: visible;
}

.brand-corner {
  position: absolute;
  top: calc(env(safe-area-inset-top, 12px) + 18px);
  left: 16px;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  z-index: 6;
  pointer-events: none;
}

.brand-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: linear-gradient(135deg, #ff962e, #f2680f);
  box-shadow: 0 2px 10px rgba(242, 104, 15, 0.4);
}

.brand-name {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.4px;
  color: #1f1b16;
}

.citrus-canvas-box {
  width: 100%;
  height: 100%;
  min-height: 360px;
}

/* 右侧极简登录卡片 */
.login-card-col {
  flex: 0 0 400px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.login-card {
  width: 100%;
  background: rgba(255, 255, 255, 0.84);
  backdrop-filter: blur(28px);
  -webkit-backdrop-filter: blur(28px);
  border-radius: 28px;
  padding: 36px 32px 32px;
  border: 1px solid rgba(255, 255, 255, 0.88);
  box-shadow: 0 24px 60px rgba(133, 76, 26, 0.09), 0 2px 8px rgba(0, 0, 0, 0.03);
}

.card-header {
  margin-bottom: 24px;
}

.card-header h1 {
  margin: 0 0 8px;
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.6px;
  color: #18181b;
}

.subtitle {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: #71717a;
}

/* 顶部模式切换胶囊 */
.mode-tabs {
  position: relative;
  display: flex;
  background: rgba(24, 24, 27, 0.055);
  border-radius: 14px;
  padding: 4px;
  margin-bottom: 24px;
}

.mode-slider {
  position: absolute;
  top: 4px;
  left: 4px;
  width: calc(50% - 4px);
  height: calc(100% - 8px);
  border-radius: 10px;
  background: #ffffff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.07);
  transition: transform 0.28s cubic-bezier(0.32, 0.96, 0.45, 1);
}

.mode-slider.is-qr {
  transform: translateX(100%);
}

.mode-tab-btn {
  position: relative;
  z-index: 1;
  flex: 1;
  height: 36px;
  border: none;
  background: transparent;
  font-size: 14px;
  font-weight: 600;
  color: #71717a;
  cursor: pointer;
  transition: color 0.2s ease;
}

.mode-tab-btn.active {
  color: #18181b;
}

/* 输入框样式 */
.field-group {
  margin-bottom: 16px;
}

.field-label {
  display: block;
  font-size: 12.5px;
  font-weight: 600;
  color: #52525b;
  margin-bottom: 7px;
  padding-left: 2px;
}

.field-group input {
  width: 100%;
  height: 46px;
  padding: 0 15px;
  border-radius: 13px;
  border: 1px solid rgba(24, 24, 27, 0.1);
  background: rgba(255, 255, 255, 0.9);
  font-size: 15px;
  color: #18181b;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.field-group input::placeholder {
  color: #a1a1aa;
}

.field-group input:focus {
  border-color: #f37b1d;
  background: #ffffff;
  box-shadow: 0 0 0 3.5px rgba(243, 123, 29, 0.14);
}

.code-row {
  display: flex;
  gap: 10px;
}

.code-btn {
  flex-shrink: 0;
  width: 112px;
  height: 46px;
  border-radius: 13px;
  border: 1px solid rgba(24, 24, 27, 0.1);
  background: #fafafa;
  color: #27272a;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease, transform 0.15s ease;
}

.code-btn:hover:not(:disabled) {
  background: #f4f4f5;
}

.code-btn:disabled {
  color: #a1a1aa;
  cursor: not-allowed;
}

.primary-btn {
  width: 100%;
  height: 48px;
  margin-top: 6px;
  border: none;
  border-radius: 14px;
  background: #18181b;
  color: #ffffff;
  font-size: 15.5px;
  font-weight: 600;
  letter-spacing: 0.3px;
  cursor: pointer;
  transition: background 0.2s ease, transform 0.16s ease, box-shadow 0.2s ease;
  box-shadow: 0 10px 24px rgba(24, 24, 27, 0.16);
}

.primary-btn:hover:not(:disabled) {
  background: #27272a;
  transform: translateY(-1px);
  box-shadow: 0 12px 28px rgba(24, 24, 27, 0.22);
}

.primary-btn:active:not(:disabled) {
  transform: scale(0.985);
}

.primary-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.card-footer-links {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 18px;
}

.card-footer-links.center-only {
  justify-content: center;
}

.text-link {
  border: none;
  background: transparent;
  padding: 4px 2px;
  font-size: 13.5px;
  font-weight: 500;
  color: #71717a;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transition: color 0.2s ease;
}

.text-link:hover {
  color: #18181b;
}

.text-link.accent {
  color: #d96b14;
  font-weight: 600;
}

.text-link.accent:hover {
  color: #b85307;
}

/* 扫码登录区 */
.qr-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.qr-frame {
  position: relative;
  width: 216px;
  height: 216px;
  border-radius: 20px;
  background: #ffffff;
  border: 1px solid rgba(24, 24, 27, 0.08);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.04);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 14px;
}

.qr-state-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  font-size: 13px;
  color: #71717a;
}

.mini-spinner {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2.5px solid rgba(243, 123, 29, 0.2);
  border-top-color: #f37b1d;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.qr-mask {
  position: absolute;
  inset: 0;
  background: rgba(24, 24, 27, 0.76);
  backdrop-filter: blur(4px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 16px;
  text-align: center;
  color: #ffffff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.qr-scanned-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  position: relative;
  padding: 12px 8px;
}

.scanned-avatar {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  background: linear-gradient(135deg, #ff962e, #f2680f);
  background-size: cover;
  background-position: center;
  color: #fff;
  font-size: 26px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 20px rgba(242, 104, 15, 0.25);
  margin-bottom: 12px;
}

.scanned-badge {
  position: absolute;
  top: 56px;
  right: calc(50% - 34px);
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #22c55e;
  border: 2.5px solid #fff;
  display: flex;
  align-items: center;
  justify-content: center;
}

.confirmed-icon {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: #22c55e;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
  box-shadow: 0 8px 20px rgba(34, 197, 94, 0.28);
}

.scanned-title {
  font-size: 15px;
  font-weight: 700;
  color: #18181b;
  margin-bottom: 4px;
}

.scanned-desc {
  font-size: 12.5px;
  color: #71717a;
  line-height: 1.45;
}

.qr-tips {
  margin-top: 16px;
  font-size: 12.5px;
  color: #71717a;
  text-align: center;
  line-height: 1.5;
}

.qr-tips strong {
  color: #27272a;
  font-weight: 600;
}

.qr-footer {
  width: 100%;
  margin-top: 18px;
}

/* 提示消息 */
.status-msg {
  margin: 14px 0 0;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 500;
  text-align: center;
  color: #dc2626;
  background: rgba(220, 38, 38, 0.08);
}

.status-msg.inline-status {
  margin: 0 0 12px;
}

.status-msg.is-success {
  color: #15803d;
  background: rgba(22, 163, 74, 0.1);
}

/* 移动端响应式：上半屏全幅通透 3D 耙耙柑（顶部直达屏幕顶端无方框遮挡）+ 下半屏悬浮登录卡片 */
@media (max-width: 860px) {
  .login-page {
    overflow-y: auto;
    align-items: stretch;
  }

  .login-stage {
    flex-direction: column;
    justify-content: flex-start;
    padding: 0 0 28px;
    gap: 0;
    height: auto;
    min-height: 100dvh;
  }

  .citrus-showcase {
    flex: none;
    width: 100%;
    height: 48dvh;
    min-height: 330px;
    max-height: 460px;
    padding-top: 0;
    margin-top: 0;
    overflow: visible;
  }

  .citrus-canvas-box {
    width: 100%;
    height: 100%;
    min-height: 330px;
  }

  .brand-corner {
    top: calc(env(safe-area-inset-top, 10px) + 12px);
    left: 18px;
  }

  .login-card-col {
    flex: none;
    width: 100%;
    max-width: 420px;
    margin: -22px auto 0;
    padding: 0 16px;
    position: relative;
    z-index: 5;
  }

  .login-card {
    padding: 26px 22px 24px;
    border-radius: 26px;
  }

  .card-header h1 {
    font-size: 22px;
  }
}

/* 深色模式适配 */
:global([data-theme="dark"]) .login-page {
  background: radial-gradient(circle at 26% 42%, #241d17 0%, #161413 52%, #0f0f11 100%);
}

:global([data-theme="dark"]) .brand-name,
:global([data-theme="dark"]) .card-header h1,
:global([data-theme="dark"]) .mode-tab-btn.active,
:global([data-theme="dark"]) .scanned-title {
  color: #fafafa;
}

:global([data-theme="dark"]) .login-card {
  background: rgba(28, 28, 32, 0.82);
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
}

:global([data-theme="dark"]) .subtitle,
:global([data-theme="dark"]) .field-label,
:global([data-theme="dark"]) .mode-tab-btn,
:global([data-theme="dark"]) .text-link,
:global([data-theme="dark"]) .qr-tips,
:global([data-theme="dark"]) .scanned-desc {
  color: #a1a1aa;
}

:global([data-theme="dark"]) .qr-tips strong {
  color: #e4e4e7;
}

:global([data-theme="dark"]) .mode-tabs {
  background: rgba(255, 255, 255, 0.07);
}

:global([data-theme="dark"]) .mode-slider {
  background: rgba(255, 255, 255, 0.16);
}

:global([data-theme="dark"]) .field-group input {
  background: rgba(39, 39, 44, 0.85);
  border-color: rgba(255, 255, 255, 0.1);
  color: #fafafa;
}

:global([data-theme="dark"]) .field-group input:focus {
  border-color: #ff9436;
  background: rgba(45, 45, 52, 1);
}

:global([data-theme="dark"]) .code-btn {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.1);
  color: #e4e4e7;
}

:global([data-theme="dark"]) .primary-btn {
  background: #f37b1d;
  color: #ffffff;
  box-shadow: 0 10px 24px rgba(243, 123, 29, 0.28);
}

:global([data-theme="dark"]) .primary-btn:hover:not(:disabled) {
  background: #ff8c30;
}

:global([data-theme="dark"]) .text-link:hover {
  color: #ffffff;
}
</style>
