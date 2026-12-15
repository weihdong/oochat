import { ref, computed } from 'vue';

/**
 * 与 ChatWindow.vue 聊天对话框完全同款的跟手右滑返回手势
 * - 水平位移明显大于纵向位移时锁定为右滑返回，竖向滚动完全不抢手势
 * - 跟手 translate3d(dx, 0, 0)，松手超过 18% 屏宽或快速右甩即丝滑滑出并触发 onBack
 */
export function useSwipeBack(onBack, options = {}) {
  const { ignoreSelector = '.lq-slider-wrap, .lq-switch, .native-lg-host, input[type="range"], [data-glass-popup]' } = options;

  const swipeTransform = ref('');
  const swipeTransition = ref('');

  let isSwiping = false;
  let dirLock = '';
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let lastDx = 0;

  const swipeStyle = computed(() => {
    const s = {};
    if (swipeTransform.value) s.transform = swipeTransform.value;
    if (swipeTransition.value) s.transition = swipeTransition.value;
    return s;
  });

  const resetSwipe = () => {
    isSwiping = false;
    dirLock = '';
    lastDx = 0;
    swipeTransform.value = '';
    swipeTransition.value = '';
  };

  const onSwipeStart = (e) => {
    if (typeof window !== 'undefined' && window.innerWidth > 768) return;
    const target = e.target;
    if (ignoreSelector && target && target.closest && target.closest(ignoreSelector)) {
      isSwiping = false;
      return;
    }
    const touch = e.touches && e.touches[0];
    if (!touch) return;
    startX = touch.clientX;
    startY = touch.clientY;
    startTime = performance.now();
    lastDx = 0;
    isSwiping = true;
    dirLock = '';
    swipeTransition.value = '';
  };

  const onSwipeMove = (e) => {
    if (!isSwiping) return;
    const touch = e.touches && e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;

    if (!dirLock) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (dx > 10 && dx > Math.abs(dy) * 1.35) {
        dirLock = 'horizontal';
        swipeTransition.value = 'none';
      } else {
        dirLock = 'vertical';
        isSwiping = false;
        return;
      }
    }

    if (dirLock === 'horizontal') {
      if (dx > 0) {
        if (e.cancelable) e.preventDefault();
        lastDx = dx;
        swipeTransform.value = `translate3d(${dx}px, 0, 0)`;
      } else {
        lastDx = 0;
        swipeTransform.value = '';
      }
    }
  };

  const onSwipeEnd = (e) => {
    if (!isSwiping) return;
    isSwiping = false;
    const wasHorizontal = dirLock === 'horizontal';
    dirLock = '';
    if (!wasHorizontal) return;

    const touch = e.changedTouches && e.changedTouches[0];
    const dx = touch ? touch.clientX - startX : lastDx;
    const dt = Math.max(1, performance.now() - startTime);
    const velocity = dx / dt;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;

    if (dx > vw * 0.18 || (dx > 48 && velocity > 0.45)) {
      swipeTransition.value = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
      swipeTransform.value = 'translate3d(100vw, 0, 0)';
      setTimeout(() => {
        onBack?.();
        setTimeout(resetSwipe, 60);
      }, 220);
    } else {
      swipeTransition.value = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
      swipeTransform.value = 'translate3d(0, 0, 0)';
      setTimeout(() => {
        swipeTransform.value = '';
        swipeTransition.value = '';
      }, 280);
    }
  };

  return {
    swipeStyle,
    onSwipeStart,
    onSwipeMove,
    onSwipeEnd,
    resetSwipe
  };
}
