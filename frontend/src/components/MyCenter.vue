<template>
  <div
    class="apple-center-page"
    :style="[dynamicBackgroundStyle, swipe.swipeStyle.value]"
    @touchstart="swipe.onSwipeStart"
    @touchmove="swipe.onSwipeMove"
    @touchend="swipe.onSwipeEnd"
  >
    <!-- 顶部苹果风悬浮透明顶栏（参考 oo网盘） -->
    <header class="apple-center-header">
      <div class="apple-header-left">
        <NativeGlassButton size="md" :label="activeTabTitle" />
      </div>

      <div class="apple-header-right" ref="menuWrapRef">
        <button
          ref="menuBtnRef"
          type="button"
          class="center-menu-trigger-btn oo-native-glass-btn lg-glass"
          :class="{ 'is-open': isMenuOpen }"
          @click.stop="toggleMenu"
          @touchstart.stop
          @touchmove.stop
          @touchend.stop
          @contextmenu.prevent
          :aria-label="isMenuOpen ? '关闭菜单' : '切换视图'"
        >
          <span class="trigger-icon-slot">
            <svg v-if="!isMenuOpen" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
              <line x1="4" y1="7" x2="20" y2="7"></line>
              <line x1="4" y1="12" x2="20" y2="12"></line>
              <line x1="4" y1="17" x2="20" y2="17"></line>
            </svg>
            <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
              <line x1="6" y1="6" x2="18" y2="18"></line>
              <line x1="18" y1="6" x2="6" y2="18"></line>
            </svg>
          </span>
        </button>

        <Transition name="center-menu-grow">
          <div v-if="isMenuOpen" class="center-menu-panel lg-glass" @click.stop>
            <div class="center-menu-section-label">我的发现</div>
            <button type="button" class="center-menu-item" :class="{ 'is-active': activeTab === 'wallet' }" @click="selectTab('wallet')">
              <span class="center-menu-item-left">我的钱包</span>
              <span class="center-menu-check" v-if="activeTab === 'wallet'">✓</span>
            </button>
            <button type="button" class="center-menu-item" :class="{ 'is-active': activeTab === 'orders' }" @click="selectTab('orders')">
              <span class="center-menu-item-left">闲置订单</span>
              <span class="center-menu-badge" v-if="orders.length">{{ orders.length }}</span>
              <span class="center-menu-check" v-if="activeTab === 'orders'">✓</span>
            </button>
            <button type="button" class="center-menu-item" :class="{ 'is-active': activeTab === 'live' }" @click="selectTab('live')">
              <span class="center-menu-item-left">直播记录</span>
              <span class="center-menu-badge" v-if="liveHistory.length">{{ liveHistory.length }}</span>
              <span class="center-menu-check" v-if="activeTab === 'live'">✓</span>
            </button>
            <div class="center-menu-divider"></div>
            <button type="button" class="center-menu-item" @click="refreshData">
              <span class="center-menu-item-left">刷新数据</span>
            </button>
          </div>
        </Transition>
      </div>
    </header>

    <!-- 主内容滚动区 -->
    <div class="apple-center-scroll">
      <div class="apple-center-inner">
        <!-- 苹果风极简分段切换栏 -->
        <div class="apple-segment-bar">
          <button
            v-for="tab in tabItems"
            :key="tab.key"
            type="button"
            class="apple-segment-btn"
            :class="{ 'is-active': activeTab === tab.key }"
            @click="activeTab = tab.key"
          >
            {{ tab.label }}
          </button>
        </div>

        <!-- 1. 钱包视图 -->
        <template v-if="activeTab === 'wallet'">
          <section class="apple-hero-balance">
            <div class="hero-caption">当前 oo币余额</div>
            <div class="hero-amount">
              <span class="hero-num">{{ ooCoins }}</span>
              <span class="hero-unit">oo币</span>
            </div>
            <div class="hero-sub">可用于闲置好物交易与直播间打赏</div>
          </section>

          <div class="apple-section-title">兑换充值</div>
          <section class="apple-card-group">
            <div class="apple-recharge-row">
              <input
                v-model.trim="redeemCode"
                type="text"
                class="apple-line-input"
                placeholder="输入兑换码（如：OO888）"
                @keyup.enter="handleRecharge"
              />
              <button type="button" class="apple-action-pill" @click="handleRecharge">立即兑换</button>
            </div>
          </section>

          <div class="apple-section-title">收支明细</div>
          <section class="apple-card-group">
            <div v-if="walletLogs.length === 0" class="apple-empty-state">暂无收支记录</div>
            <div v-for="(log, idx) in walletLogs" :key="log.id || idx" class="apple-list-row">
              <div class="apple-row-main">
                <div class="apple-row-title">{{ log.description || '余额变动' }}</div>
                <div class="apple-row-sub">{{ formatTime(log.created_at) }}</div>
              </div>
              <div class="apple-row-amount" :class="Number(log.amount) >= 0 ? 'is-plus' : 'is-minus'">
                {{ Number(log.amount) >= 0 ? '+' : '' }}{{ log.amount }}
              </div>
            </div>
          </section>
        </template>

        <!-- 2. 闲置订单视图 -->
        <template v-else-if="activeTab === 'orders'">
          <div class="apple-section-title">交易记录（共 {{ orders.length }} 笔）</div>
          <div v-if="orders.length === 0" class="apple-card-group">
            <div class="apple-empty-state">暂无闲置订单</div>
          </div>
          <div v-else class="apple-order-stack">
            <section v-for="o in orders" :key="o.id" class="apple-card-group apple-order-card">
              <div class="order-top-row">
                <span class="order-id">订单 #{{ o.id }}</span>
                <span class="order-status-pill" :class="'status-' + o.status">
                  {{ o.status === 'paid' ? '待发货' : (o.status === 'shipped' ? '已发货' : '已完成') }}
                </span>
              </div>
              <div class="order-body-row">
                <img v-if="o.moment_images && o.moment_images.length" :src="getFileUrl(o.moment_images[0])" class="order-cover" />
                <div class="order-meta">
                  <div class="order-title">{{ o.moment_content || '闲置物品' }}</div>
                  <div class="order-price">{{ o.price }} oo币</div>
                  <div class="order-party">
                    {{ o.buyer === currentUser ? `卖家：${o.seller}` : `买家：${o.buyer}` }}
                  </div>
                </div>
              </div>
              <div v-if="o.tracking_number" class="order-tracking-bar">
                物流单号：{{ o.tracking_number }}
              </div>
              <div v-if="(o.seller === currentUser && o.status === 'paid') || (o.buyer === currentUser && o.status === 'shipped')" class="order-footer-row">
                <button v-if="o.seller === currentUser && o.status === 'paid'" type="button" class="apple-action-pill" @click="openShipDialog(o.id)">
                  填写单号发货
                </button>
                <button v-if="o.buyer === currentUser && o.status === 'shipped'" type="button" class="apple-action-pill is-green" @click="confirmReceipt(o.id)">
                  确认收货
                </button>
              </div>
            </section>
          </div>
        </template>

        <!-- 3. 直播记录视图 -->
        <template v-else-if="activeTab === 'live'">
          <div class="apple-section-title">历史开播（共 {{ liveHistory.length }} 场）</div>
          <section class="apple-card-group">
            <div v-if="liveHistory.length === 0" class="apple-empty-state">暂无直播记录</div>
            <div v-for="(l, idx) in liveHistory" :key="l.id || idx" class="apple-live-row">
              <div class="live-head">
                <span class="live-title">{{ l.title || '未命名直播间' }}</span>
                <span class="live-duration">{{ formatDuration(l.duration_seconds) }}</span>
              </div>
              <div class="live-metrics">
                <span>最高在线 {{ l.max_viewers || 0 }}</span>
                <span>累计观看 {{ l.total_viewers || 0 }}</span>
                <span>礼物 {{ l.gift_count || 0 }}</span>
              </div>
              <div class="apple-row-sub">{{ formatTime(l.created_at) }}</div>
            </div>
          </section>
        </template>
      </div>
    </div>

    <!-- 发货单号弹窗 -->
    <Transition name="fade-in">
      <div v-if="showShipModal" class="apple-sheet-backdrop" @click.self="showShipModal = false">
        <div class="apple-sheet-card">
          <div class="apple-sheet-title">填写发货信息</div>
          <input
            v-model.trim="trackingNumber"
            type="text"
            class="apple-sheet-input"
            placeholder="请输入物流单号或备注..."
            @keyup.enter="confirmShip"
          />
          <div class="apple-sheet-actions">
            <button type="button" class="apple-sheet-btn is-cancel" @click="showShipModal = false">取消</button>
            <button type="button" class="apple-sheet-btn is-confirm" @click="confirmShip">确认发货</button>
          </div>
        </div>
      </div>
    </Transition>

    <div v-if="toastText" class="apple-center-toast">{{ toastText }}</div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import NativeGlassButton from './NativeGlassButton.vue';
import { useSwipeBack } from '../composables/useSwipeBack';
import { useLiquidPullButton } from '../composables/useLiquidPullButton';
import { resolveMediaUrl } from '../utils/endpoint';
import { registerBackHandler, unregisterBackHandler } from '../utils/screenContext';

const props = defineProps({
  socket: Object
});
const emit = defineEmits(['close']);

const currentUser = localStorage.getItem('wechat_username') || '';
const activeTab = ref('wallet');
const ooCoins = ref(0);
const walletLogs = ref([]);
const orders = ref([]);
const liveHistory = ref([]);
const redeemCode = ref('');

const showShipModal = ref(false);
const shippingOrderId = ref(null);
const trackingNumber = ref('');

const isMenuOpen = ref(false);
const menuWrapRef = ref(null);
const menuBtnRef = ref(null);
useLiquidPullButton(menuBtnRef);

const toastText = ref('');
let toastTimer = null;
const showToast = (msg) => {
  toastText.value = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastText.value = ''; }, 2200);
};

const isDarkMode = ref(typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') === 'dark' : false);
const currentThemeColor = ref(typeof localStorage !== 'undefined' ? localStorage.getItem('wechat_color_theme') || 'default' : 'default');

const dynamicBackgroundStyle = computed(() => {
  if (isDarkMode.value) return { background: '#000000', color: '#f5f5f7' };
  if (currentThemeColor.value === 'pink') return { background: '#fff5f8', color: '#1c1c1e' };
  if (currentThemeColor.value === 'yellow') return { background: '#fffcf0', color: '#1c1c1e' };
  if (currentThemeColor.value === 'blue') return { background: '#f2f8ff', color: '#1c1c1e' };
  return { background: '#f2f2f7', color: '#1c1c1e' };
});

const tabItems = [
  { key: 'wallet', label: '我的钱包' },
  { key: 'orders', label: '闲置订单' },
  { key: 'live', label: '直播记录' }
];

const activeTabTitle = computed(() => {
  const hit = tabItems.find((t) => t.key === activeTab.value);
  return hit ? hit.label : '我的';
});

const swipe = useSwipeBack(() => emit('close'));

const toggleMenu = () => { isMenuOpen.value = !isMenuOpen.value; };
const closeMenu = () => { isMenuOpen.value = false; };
const selectTab = (key) => {
  activeTab.value = key;
  closeMenu();
};

const handleOutsidePointerDown = (e) => {
  if (!isMenuOpen.value) return;
  if (menuWrapRef.value && menuWrapRef.value.contains(e.target)) return;
  closeMenu();
};

const toggleBottomNav = (show) => {
  try {
    document.querySelectorAll('.ios-liquid-nav-container').forEach((el) => {
      el.style.display = show ? '' : 'none';
    });
  } catch (_) {}
};

const onThemeChanged = (e) => { isDarkMode.value = e.detail === 'dark'; };
const onColorChanged = (e) => { currentThemeColor.value = e.detail; };

const fetchData = () => {
  if (!props.socket) return;
  props.socket.emit('get_my_center_data', (res) => {
    if (res && res.success) {
      ooCoins.value = res.coins || 0;
      walletLogs.value = res.walletLogs || [];
      orders.value = (res.orders || []).map((o) => {
        let imgs = [];
        try { imgs = JSON.parse(o.moment_images || '[]'); } catch (_) {}
        return { ...o, moment_images: imgs };
      });
      liveHistory.value = res.liveHistory || [];
    }
  });
};

const refreshData = () => {
  closeMenu();
  fetchData();
  showToast('已刷新');
};

const handleRecharge = () => {
  if (!redeemCode.value.trim()) return showToast('请输入兑换码');
  props.socket.emit('recharge_with_code', redeemCode.value.trim(), (res) => {
    if (res && res.success) {
      showToast(`兑换成功，已到账 ${res.added} oo币`);
      redeemCode.value = '';
      fetchData();
    } else {
      showToast(res?.error || '兑换码无效');
    }
  });
};

const openShipDialog = (orderId) => {
  shippingOrderId.value = orderId;
  trackingNumber.value = '';
  showShipModal.value = true;
};

const confirmShip = () => {
  if (!trackingNumber.value.trim()) return showToast('请输入单号或发货备注');
  props.socket.emit('ship_order', { orderId: shippingOrderId.value, trackingNumber: trackingNumber.value.trim() }, (res) => {
    if (res && res.success) {
      showShipModal.value = false;
      showToast('发货成功');
      fetchData();
    } else {
      showToast(res?.error || '发货失败');
    }
  });
};

const confirmReceipt = (orderId) => {
  if (!confirm('确认已收到货物？确认后货款将转入卖家账户。')) return;
  props.socket.emit('confirm_receipt', { orderId }, (res) => {
    if (res && res.success) {
      showToast('已确认收货');
      fetchData();
    } else {
      showToast(res?.error || '操作失败');
    }
  });
};

const getFileUrl = (url) => resolveMediaUrl(url);
const formatTime = (t) => {
  if (!t) return '';
  const d = new Date(t.endsWith('Z') ? t : t.replace(' ', 'T') + 'Z');
  if (isNaN(d.getTime())) return t;
  return `${d.getMonth() + 1}-${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const formatDuration = (sec) => {
  const s = Number(sec || 0);
  if (s < 60) return `${s}秒`;
  const m = Math.floor(s / 60);
  return `${m}分${s % 60}秒`;
};

onMounted(() => {
  fetchData();
  toggleBottomNav(false);
  window.addEventListener('theme-changed', onThemeChanged);
  window.addEventListener('color-changed', onColorChanged);
  document.addEventListener('pointerdown', handleOutsidePointerDown, true);
  registerBackHandler('my_center_modal', () => {
    if (isMenuOpen.value) { closeMenu(); return true; }
    if (showShipModal.value) { showShipModal.value = false; return true; }
    emit('close');
    return true;
  });
});

onUnmounted(() => {
  clearTimeout(toastTimer);
  toggleBottomNav(true);
  window.removeEventListener('theme-changed', onThemeChanged);
  window.removeEventListener('color-changed', onColorChanged);
  document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
  unregisterBackHandler('my_center_modal');
});
</script>

<style scoped>
.apple-center-page {
  position: fixed;
  inset: 0;
  z-index: 250000;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
}

.apple-center-header {
  position: absolute;
  top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px);
  left: 16px;
  right: 16px;
  z-index: 160;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
  background: transparent;
}
.apple-header-left,
.apple-header-right {
  pointer-events: auto;
  position: relative;
}

.center-menu-trigger-btn {
  position: relative;
  z-index: 210;
  width: 40px;
  height: 40px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: inherit;
  touch-action: none;
  user-select: none;
  will-change: translate, scale;
}
.trigger-icon-slot {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.center-menu-panel {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  width: 186px;
  padding: 6px;
  border-radius: 18px;
  z-index: 220;
  box-shadow: 0 18px 42px rgba(15, 23, 42, 0.18);
  transform-origin: top right;
}
.center-menu-section-label {
  padding: 6px 12px 4px;
  font-size: 11px;
  font-weight: 600;
  color: #8e8e93;
}
.center-menu-item {
  width: 100%;
  border: none;
  background: transparent;
  color: inherit;
  padding: 10px 12px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
}
.center-menu-item:active { background: rgba(120, 120, 128, 0.14); }
.center-menu-item.is-active { color: #007aff; font-weight: 600; }
.center-menu-badge {
  font-size: 11px;
  color: #8e8e93;
  margin-left: auto;
}
.center-menu-check { color: #007aff; font-weight: 700; }
.center-menu-divider {
  height: 0.5px;
  margin: 4px 10px;
  background: rgba(120, 120, 128, 0.22);
}

.center-menu-grow-enter-active,
.center-menu-grow-leave-active {
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
}
.center-menu-grow-enter-from,
.center-menu-grow-leave-to {
  opacity: 0;
  transform: scale(0.92) translateY(-6px);
}

.apple-center-scroll {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 68px) 16px calc(44px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
}
.apple-center-inner {
  max-width: 680px;
  margin: 0 auto;
}

.apple-segment-bar {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  padding: 3px;
  border-radius: 12px;
  background: rgba(118, 118, 128, 0.12);
  margin-bottom: 18px;
}
.apple-segment-btn {
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.72;
  height: 32px;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s, opacity 0.2s, box-shadow 0.2s;
}
.apple-segment-btn.is-active {
  background: #ffffff;
  color: #1c1c1e;
  opacity: 1;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}

.apple-hero-balance {
  background: #ffffff;
  border-radius: 20px;
  padding: 22px 20px;
  margin-bottom: 18px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}
.hero-caption { font-size: 13px; color: #8e8e93; font-weight: 500; }
.hero-amount {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin: 8px 0 6px;
}
.hero-num { font-size: 38px; font-weight: 700; letter-spacing: -0.02em; }
.hero-unit { font-size: 15px; color: #8e8e93; font-weight: 600; }
.hero-sub { font-size: 12px; color: #8e8e93; }

.apple-section-title {
  font-size: 13px;
  font-weight: 600;
  color: #8e8e93;
  margin: 14px 4px 8px;
}

.apple-card-group {
  background: #ffffff;
  border-radius: 18px;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}
.apple-empty-state {
  padding: 36px 16px;
  text-align: center;
  font-size: 14px;
  color: #8e8e93;
}

.apple-recharge-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
}
.apple-line-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 15px;
  color: inherit;
}
.apple-action-pill {
  border: none;
  background: #007aff;
  color: #fff;
  height: 34px;
  padding: 0 16px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}
.apple-action-pill.is-green { background: #34c759; }

.apple-list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 16px;
  position: relative;
}
.apple-list-row + .apple-list-row::before,
.apple-live-row + .apple-live-row::before {
  content: '';
  position: absolute;
  top: 0;
  left: 16px;
  right: 0;
  height: 0.5px;
  background: rgba(60, 60, 67, 0.12);
}
.apple-row-main { min-width: 0; flex: 1; }
.apple-row-title { font-size: 15px; font-weight: 500; }
.apple-row-sub { font-size: 12px; color: #8e8e93; margin-top: 3px; }
.apple-row-amount { font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; }
.apple-row-amount.is-plus { color: #34c759; }
.apple-row-amount.is-minus { color: #ff3b30; }

.apple-order-stack { display: flex; flex-direction: column; gap: 12px; }
.apple-order-card { padding: 14px 16px; }
.order-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.order-id { font-size: 12px; color: #8e8e93; }
.order-status-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
}
.status-paid { background: rgba(255, 149, 0, 0.14); color: #ff9500; }
.status-shipped { background: rgba(0, 122, 255, 0.14); color: #007aff; }
.status-received { background: rgba(52, 199, 89, 0.14); color: #34c759; }
.order-body-row { display: flex; gap: 12px; align-items: center; }
.order-cover { width: 58px; height: 58px; border-radius: 12px; object-fit: cover; flex-shrink: 0; }
.order-meta { flex: 1; min-width: 0; }
.order-title { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.order-price { font-size: 15px; font-weight: 700; color: #ff3b30; margin-top: 3px; }
.order-party { font-size: 12px; color: #8e8e93; margin-top: 2px; }
.order-tracking-bar {
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(118, 118, 128, 0.1);
  font-size: 12px;
  color: #6e6e73;
}
.order-footer-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.apple-live-row {
  padding: 14px 16px;
  position: relative;
}
.live-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.live-title { font-size: 15px; font-weight: 600; }
.live-duration { font-size: 12px; color: #007aff; font-weight: 600; }
.live-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: #6e6e73;
  margin-top: 6px;
}

.apple-sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 260000;
  background: rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.apple-sheet-card {
  width: 100%;
  max-width: 340px;
  background: #ffffff;
  color: #1c1c1e;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.22);
}
.apple-sheet-title { font-size: 16px; font-weight: 700; margin-bottom: 12px; text-align: center; }
.apple-sheet-input {
  width: 100%;
  height: 40px;
  border-radius: 12px;
  border: 1px solid rgba(60, 60, 67, 0.16);
  padding: 0 12px;
  font-size: 14px;
  outline: none;
  box-sizing: border-box;
}
.apple-sheet-actions { display: flex; gap: 10px; margin-top: 14px; }
.apple-sheet-btn {
  flex: 1;
  height: 38px;
  border-radius: 12px;
  border: none;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.apple-sheet-btn.is-cancel { background: rgba(118, 118, 128, 0.14); color: inherit; }
.apple-sheet-btn.is-confirm { background: #007aff; color: #fff; }

.apple-center-toast {
  position: fixed;
  left: 50%;
  bottom: calc(36px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
  transform: translateX(-50%);
  z-index: 270000;
  background: rgba(28, 28, 30, 0.88);
  color: #fff;
  padding: 9px 18px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
}

:global([data-theme="dark"]) .apple-hero-balance,
:global([data-theme="dark"]) .apple-card-group,
:global([data-theme="dark"]) .apple-sheet-card {
  background: #1c1c1e;
  color: #f5f5f7;
}
:global([data-theme="dark"]) .apple-segment-bar {
  background: rgba(118, 118, 128, 0.24);
}
:global([data-theme="dark"]) .apple-segment-btn.is-active {
  background: #2c2c2e;
  color: #ffffff;
}
:global([data-theme="dark"]) .apple-list-row + .apple-list-row::before,
:global([data-theme="dark"]) .apple-live-row + .apple-live-row::before {
  background: rgba(255, 255, 255, 0.1);
}
:global([data-theme="dark"]) .order-tracking-bar,
:global([data-theme="dark"]) .live-metrics {
  color: #a1a1a6;
}
:global([data-theme="dark"]) .apple-sheet-input {
  background: #2c2c2e;
  border-color: rgba(255, 255, 255, 0.14);
  color: #fff;
}
</style>
