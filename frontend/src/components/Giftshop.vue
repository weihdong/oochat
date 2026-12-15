<template>
  <div class="sliding-overlay" :style="getOverlayStyle(show, transform, transition)">
    <div class="floating-header">
      <div class="header-left-btn glass-element bounce-active" @click="closePanel">
        <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" fill="none" width="22" height="22"><polyline points="15 18 9 12 15 6"></polyline></svg>
      </div>
      <div style="flex: 1;"></div>
      <div class="header-center-info glass-element bounce-active">
         <span class="chat-title">礼物商城</span>
      </div>
    </div>
    
    <div class="overlay-scroll-area custom-theme-bg" style="padding-top: 80px;">
      <div class="balance-card glass-element bounce-active" @click="showRecharge = true">
         <div class="b-title">当前账户余额 (点击充值)</div>
         <div class="b-amount"><span class="coin-icon">🪙</span> {{ ooCoins }} <span class="b-unit">oo币 ></span></div>
      </div>

      <div class="gift-grid">
         <div class="gift-item glass-element bounce-active" v-for="gift in giftList" :key="gift.id" @click="buyGift(gift)">
            <div class="gift-icon">{{ gift.icon }}</div>
            <div class="gift-name">{{ gift.name }}</div>
            <div class="gift-price"><span style="color:#ff9800; font-size:12px;">🪙</span> {{ gift.price }}</div>
         </div>
      </div>
    </div>

    <Transition name="fade-up">
      <div class="recharge-overlay" v-if="showRecharge" @click.self="showRecharge = false">
         <div class="recharge-card glass-element">
            <h3>充值中心</h3>
            <p style="color:var(--text-secondary); font-size:14px; margin-bottom:20px;">当前为演示模式，点击下方按钮免费增加余额。</p>
            <div class="recharge-btn bounce-active" @click="cheatCoins(1000)">+ 1,000 oo币</div>
            <div class="recharge-btn bounce-active" @click="cheatCoins(10000)">+ 10,000 oo币</div>
            <div class="recharge-btn bounce-active" style="background:#ff3b30;" @click="cheatCoins(999999)">无限火力 (99万)</div>
            <div style="margin-top:15px; color:#007aff; cursor:pointer; font-weight:bold;" @click="showRecharge = false">取消</div>
         </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';
import { socket } from '../utils/socket';

const props = defineProps({ show: Boolean, targetId: String });
const emit = defineEmits(['close', 'send-gift']);

const transform = ref('translateX(100vw)');
const transition = ref('transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)');
const showRecharge = ref(false);

const ooCoins = ref(10000);

// 扩充至 39 款精美礼物
const giftList = ref([
    { id: 1, name: '鲜花', price: 99, icon: '🌹' }, { id: 2, name: '气球', price: 166, icon: '🎈' }, { id: 3, name: '棒棒糖', price: 188, icon: '🍭' },
    { id: 4, name: '冰淇淋', price: 299, icon: '🍦' }, { id: 5, name: '草莓蛋糕', price: 399, icon: '🍰' }, { id: 6, name: '大西瓜', price: 499, icon: '🍉' },
    { id: 7, name: '干杯', price: 599, icon: '🍻' }, { id: 8, name: '汉堡', price: 699, icon: '🍔' }, { id: 9, name: '披萨', price: 799, icon: '🍕' },
    { id: 10, name: '爆米花', price: 888, icon: '🍿' }, { id: 11, name: '游戏机', price: 999, icon: '🎮' }, { id: 12, name: '耳机', price: 1299, icon: '🎧' },
    { id: 13, name: '吉他', price: 1699, icon: '🎸' }, { id: 14, name: '麦克风', price: 1888, icon: '🎤' }, { id: 15, name: '皇冠', price: 1999, icon: '👑' },
    { id: 16, name: '钻戒', price: 2888, icon: '💍' }, { id: 17, name: '新款手机', price: 3999, icon: '📱' }, { id: 18, name: '笔记本', price: 4999, icon: '💻' },
    { id: 19, name: '名表', price: 5999, icon: '⌚' }, { id: 20, name: '单反相机', price: 6888, icon: '📷' }, { id: 21, name: '大电视', price: 7999, icon: '📺' },
    { id: 22, name: '自行车', price: 8888, icon: '🚲' }, { id: 23, name: '小摩托', price: 9999, icon: '🛵' }, { id: 24, name: '重机车', price: 12999, icon: '🏍️' },
    { id: 25, name: '跑车', price: 18888, icon: '🏎️' }, { id: 26, name: '越野车', price: 19999, icon: '🚙' }, { id: 27, name: '直升机', price: 28888, icon: '🚁' },
    { id: 28, name: '私人飞机', price: 38888, icon: '✈️' }, { id: 29, name: '游艇', price: 48888, icon: '🛥️' }, { id: 30, name: '豪华邮轮', price: 58888, icon: '🛳️' },
    { id: 31, name: '飞碟', price: 68888, icon: '🛸' }, { id: 32, name: '梦幻城堡', price: 79999, icon: '🏰' }, { id: 33, name: '摩天轮', price: 88888, icon: '🎡' },
    { id: 34, name: '大别墅', price: 99999, icon: '🏡' }, { id: 35, name: '海岛', price: 168888, icon: '🏝️' }, { id: 36, name: '雪山', price: 188888, icon: '🏔️' },
    { id: 37, name: '自由女神', price: 288888, icon: '🗽' }, { id: 38, name: '地球', price: 666666, icon: '🌍' }, { id: 39, name: '宇宙', price: 999999, icon: '🌌' }
]);

watch(() => props.show, (newVal) => {
  if (newVal) {
      socket.emit('get_profile', localStorage.getItem('wechat_username'), (data) => {
          if (data) ooCoins.value = data.oo_coins || 10000;
      });
      transform.value = 'translateX(0)';
  } else {
      transform.value = 'translateX(100vw)';
      showRecharge.value = false;
  }
});

const closePanel = () => { emit('close'); };

const cheatCoins = (amount) => {
    socket.emit('recharge_coins', amount, (res) => {
        if(res.success) { ooCoins.value = res.coins; showRecharge.value = false; }
    });
};

const buyGift = (gift) => {
    if (ooCoins.value >= gift.price) {
        if (confirm(`确认花费 ${gift.price} oo币赠送【${gift.name}】吗？`)) {
            socket.emit('send_gift', { targetId: props.targetId, gift }, (res) => {
                if(res.success) { ooCoins.value = res.coins; emit('send-gift', gift); }
                else { alert(res.error || '赠送失败'); }
            });
        }
    } else {
        showRecharge.value = true;
    }
};

const getOverlayStyle = (isOpen, transStr, trStr) => {
    if (!isOpen) return { transform: 'translateX(100vw)', transition: trStr || 'transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)' };
    return { transform: transStr || 'translateX(0)', transition: trStr || 'none' };
};
</script>

<style scoped>
.sliding-overlay { position: fixed; inset: 0; background: var(--app-bg, #0f0f0f); z-index: 200000; display: flex; flex-direction: column; will-change: transform; color: var(--text-primary, white);}
.floating-header { position: absolute; top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px); left: 15px; right: 15px; display: flex; gap: 10px; z-index: 100; pointer-events: none; }
.glass-element { pointer-events: auto; }
.header-left-btn { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
.header-center-info { padding: 0 20px; border-radius: 22px; display: flex; align-items: center; justify-content: center; height: 44px; font-weight: bold; font-size: 16px;}

.bounce-active { transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s; cursor: pointer; }
.bounce-active:active { transform: scale(1.15) !important; opacity: 0.6 !important; }

.overlay-scroll-area { flex: 1; overflow-y: auto; padding-bottom: 40px; -webkit-overflow-scrolling: touch; padding-left: 15px; padding-right: 15px;}

.balance-card { margin-top: 10px; padding: 25px; border-radius: 20px; display: flex; flex-direction: column; align-items: center; justify-content: center; margin-bottom: 30px; }
.b-title { font-size: 14px; color: rgba(255,255,255,0.6); margin-bottom: 8px; }
.b-amount { font-size: 36px; font-weight: 800; color: #ff9800; display: flex; align-items: baseline; gap: 6px;}
.b-unit { font-size: 14px; font-weight: normal; color: rgba(255,255,255,0.8); }

.gift-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.gift-item { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px 10px; border-radius: 20px; }
.gift-icon { font-size: 40px; margin-bottom: 10px; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.3)); }
.gift-name { font-size: 14px; font-weight: bold; margin-bottom: 6px; }
.gift-price { font-size: 12px; color: rgba(255,255,255,0.7); font-weight: 600; display:flex; align-items:center; gap:4px;}

.recharge-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.7); z-index: 300000; display: flex; align-items: center; justify-content: center; padding: 20px;}
.recharge-card { width: 100%; max-width: 300px; padding: 25px; border-radius: 20px; text-align: center; background: #222 !important; border: 1px solid rgba(255,255,255,0.1) !important;}
.recharge-card h3 { margin: 0 0 10px 0; font-size: 20px; }
.recharge-btn { background: #07c160; color: white; padding: 12px; border-radius: 12px; font-weight: bold; margin-bottom: 12px; font-size: 16px; }

.fade-up-enter-active, .fade-up-leave-active { transition: opacity 0.3s, transform 0.3s; }
.fade-up-enter-from, .fade-up-leave-to { opacity: 0; transform: translateY(20px); }

/* 深色模式玻璃由全局 liquid-glass.css 统一接管 */
</style>