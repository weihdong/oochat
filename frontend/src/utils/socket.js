import { io } from 'socket.io-client';
import { getApiBase, DIRECT_V6_API_BASE, fallbackToCloudRoute, activeRouteKind } from './endpoint';

// 优先连接最快链路（IPv6 直连通道），若探测超时或连续断连则自动无缝热切换回 Cloudflare 原通道
export const socket = io(getApiBase(), {
  transports: ['polling', 'websocket'],
  upgrade: true,
  rememberUpgrade: true,
  tryAllTransports: true,
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 600,
  reconnectionDelayMax: 3500,
  timeout: 4500
});

let currentSocketBase = getApiBase();
let v6FailCount = 0;

function applySocketTarget(newBase) {
  if (!newBase || newBase === currentSocketBase) return;
  try {
    const parsed = new URL(newBase);
    const shouldReconnect = socket.connected || socket.active;
    currentSocketBase = newBase;
    v6FailCount = 0;

    if (shouldReconnect) {
      socket.disconnect();
    }

    // 同步刷新 Socket.IO Manager 底层连接参数，确保精准指向新域名与端口，同时保留全部已注册事件监听器
    socket.io.uri = newBase;
    socket.io.opts.hostname = parsed.hostname;
    socket.io.opts.port = parsed.port || (parsed.protocol === 'https:' ? '443' : '80');
    socket.io.opts.secure = parsed.protocol === 'https:';

    if (shouldReconnect) {
      socket.connect();
    }
  } catch (err) {
    console.warn('[ooChat Socket] 热切换线路失败:', err);
  }
}

socket.on('connect', () => {
  v6FailCount = 0;
});

socket.on('connect_error', () => {
  // 若当前连着 IPv6 直连通道且连续 2 次失败（例如切入纯 IPv4 校园网），立刻自动熔断退回原 Cloudflare 通道
  if (currentSocketBase === DIRECT_V6_API_BASE || activeRouteKind.value === 'direct_v6') {
    v6FailCount += 1;
    if (v6FailCount >= 2) {
      v6FailCount = 0;
      fallbackToCloudRoute('socket_connect_error');
    }
  }
});

if (typeof window !== 'undefined') {
  window.addEventListener('oo-endpoint-changed', (ev) => {
    const nextBase = ev?.detail?.base;
    if (nextBase) {
      applySocketTarget(nextBase);
    }
  });
}
