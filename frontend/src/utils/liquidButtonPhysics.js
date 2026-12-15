// 全站圆形液态玻璃按钮统一物理引擎（拖拽果冻弹性拉伸与回弹）
// 采用全局单事件委托 + 按需 rAF 驱动，静止时 0% CPU 消耗，零内存泄漏

const CIRCLE_BUTTON_SELECTOR = [
  '.liquid-circle',
  '.header-circle-btn',
  '.header-left-btn',
  '.header-icon-btn',
  '.tool-circle',
  '.bottom-btn',
  '.action-circle-btn',
  '.preview-glass-btn',
  '.drive-menu-trigger-btn',
  '.oo-native-glass-btn.is-icon-only'
].join(',');

const PRESS_SCALE = 1.1;
const MAX_GROW_PX = 6;
const PRESS_SPRING = { omega: 17, zeta: 0.58 };

const PULL = {
  smallUntil: 76,
  smallReach: 5,
  smallReachPerPx: 0.16,
  reach: 4,
  reachPerPx: 0.05,
  reachMax: 12,
  resistance: 0.55,
  follow: 0.16,
  followPerPx: 5e-4,
  release: 0.48,
  releaseBounce: 0.44,
  stretch: 0.54,
  stretchPerSpeed: 7.5e-5,
  stretchPerDrift: 5e-5,
  smallStretchMax: 0.22,
  stretchMax: 0.14,
  driftIn: 12,
  driftOut: 10
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function rubberBand(offset, limit, resistance = 0.55) {
  if (!(limit > 0)) return 0;
  return Math.sign(offset) * limit * (1 - 1 / ((Math.abs(offset) * resistance) / limit + 1));
}

function stepSpring(s, target, { omega, zeta }, dt) {
  const d = s.x - target;
  if (zeta > 0.9995) {
    const b = s.v + omega * d;
    const e = Math.exp(-omega * dt);
    s.x = target + (d + b * dt) * e;
    s.v = (s.v - omega * b * dt) * e;
  } else {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const b = (s.v + zeta * omega * d) / wd;
    const e = Math.exp(-zeta * omega * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    const x = (d * cos + b * sin) * e;
    s.x = target + x;
    s.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
  }
  const scale = Math.max(1, Math.abs(target));
  const settled = Math.abs(s.x - target) < 5e-4 * scale && Math.abs(s.v) < 0.005 * scale;
  if (settled) {
    s.x = target;
    s.v = 0;
  }
  return !settled;
}

let installed = false;
let cleanupFn = null;

export function installGlobalCircleGlassPhysics() {
  if (installed || typeof window === 'undefined') return cleanupFn || (() => {});
  installed = true;

  const activeMap = new Map(); // el -> state
  let rafId = 0;
  let lastTime = 0;

  const getOrCreateState = (el) => {
    let st = activeMap.get(el);
    if (!st) {
      st = {
        el,
        pressed: false,
        by: null,
        scaleSpring: { x: 1, v: 0 },
        pullX: { x: 0, v: 0 },
        pullY: { x: 0, v: 0 },
        driftX: 0,
        driftY: 0,
        movedStr: '',
        scaledStr: ''
      };
      activeMap.set(el, st);
    }
    return st;
  };

  const restOf = (st) => {
    const r = st.el.getBoundingClientRect();
    return {
      x: r.left + r.width / 2 - st.pullX.x,
      y: r.top + r.height / 2 - st.pullY.x
    };
  };

  const wake = () => {
    if (rafId) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  };

  const tick = (now) => {
    rafId = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let anyMoving = false;
    let notifyWebGL = false;

    for (const [el, st] of activeMap.entries()) {
      if (!el.isConnected) {
        activeMap.delete(el);
        continue;
      }
      const w = Math.max(el.offsetWidth, 1);
      const h = Math.max(el.offsetHeight, 1);
      const maxScale = 1 + (2 * MAX_GROW_PX) / w;
      const down = st.pressed || !!st.by;
      const targetScale = down ? Math.min(PRESS_SCALE, maxScale) : 1;

      let moving = false;
      let sx = 1;
      let sy = 1;

      if (reduced) {
        st.scaleSpring.x = 1;
        st.scaleSpring.v = 0;
        st.pullX.x = st.pullX.v = st.pullY.x = st.pullY.v = st.driftX = st.driftY = 0;
      } else {
        if (stepSpring(st.scaleSpring, targetScale, PRESS_SPRING, dt)) moving = true;

        if (st.by || st.pullX.x !== 0 || st.pullY.x !== 0 || st.pullX.v !== 0 || st.pullY.v !== 0 || st.driftX !== 0 || st.driftY !== 0) {
          const size = Math.max(w, h);
          const small = size <= PULL.smallUntil;
          let tx = 0;
          let ty = 0;

          if (st.by) {
            const at = restOf(st);
            const dx = small
              ? st.by.nowX - st.by.x - (at.x - st.by.cx)
              : st.by.nowX - clamp(st.by.nowX, at.x - w / 2, at.x + w / 2);
            const dy = small
              ? st.by.nowY - st.by.y - (at.y - st.by.cy)
              : st.by.nowY - clamp(st.by.nowY, at.y - h / 2, at.y + h / 2);
            const limit = small
              ? PULL.smallReach + PULL.smallReachPerPx * size
              : Math.min(PULL.reachMax, PULL.reach + PULL.reachPerPx * size);
            tx = rubberBand(dx, limit, PULL.resistance);
            ty = rubberBand(dy, limit, PULL.resistance);
            st.driftX += ((at.x - st.by.lastX) / dt - st.driftX) * Math.min(1, dt * PULL.driftIn);
            st.driftY += ((at.y - st.by.lastY) / dt - st.driftY) * Math.min(1, dt * PULL.driftIn);
            st.by.lastX = at.x;
            st.by.lastY = at.y;
          } else {
            st.driftX = Math.abs(st.driftX) < 1 ? 0 : st.driftX * Math.exp(-dt * PULL.driftOut);
            st.driftY = Math.abs(st.driftY) < 1 ? 0 : st.driftY * Math.exp(-dt * PULL.driftOut);
          }

          const pullSpring = st.by
            ? { omega: (2 * Math.PI) / (PULL.follow + PULL.followPerPx * st.by.size), zeta: 1 }
            : { omega: (2 * Math.PI) / PULL.release, zeta: 1 - PULL.releaseBounce };
          const mx = stepSpring(st.pullX, tx, pullSpring, dt);
          const my = stepSpring(st.pullY, ty, pullSpring, dt);

          const most = small ? PULL.smallStretchMax : PULL.stretchMax;
          const along = (pull, length, drift) =>
            Math.min(
              most,
              (PULL.stretch * Math.abs(pull.x)) / length +
                PULL.stretchPerSpeed * Math.abs(pull.v) +
                PULL.stretchPerDrift * Math.abs(drift)
            );
          const kx = along(st.pullX, w, st.driftX);
          const ky = along(st.pullY, h, st.driftY);
          sx = (1 + kx) / Math.sqrt(1 + ky);
          sy = (1 + ky) / Math.sqrt(1 + kx);

          if (st.by || mx || my || st.driftX !== 0 || st.driftY !== 0) moving = true;
        }
      }

      const on = Math.abs(st.pullX.x) > 0.01 || Math.abs(st.pullY.x) > 0.01;
      const nextMoved = on ? `${st.pullX.x.toFixed(2)}px ${st.pullY.x.toFixed(2)}px` : '';
      const grow = st.scaleSpring.x;
      const even = Math.abs(sx - 1) < 1e-4 && Math.abs(sy - 1) < 1e-4;
      const nextScaled = even
        ? Math.abs(grow - 1) < 1e-4
          ? ''
          : grow.toFixed(4)
        : `${(grow * sx).toFixed(4)} ${(grow * sy).toFixed(4)}`;

      if (nextMoved !== st.movedStr || nextScaled !== st.scaledStr) {
        moving = true;
        notifyWebGL = true;
        if (nextMoved !== st.movedStr) el.style.translate = st.movedStr = nextMoved;
        if (nextScaled !== st.scaledStr) el.style.scale = st.scaledStr = nextScaled;
      }

      if (moving) {
        anyMoving = true;
      } else if (!down) {
        activeMap.delete(el);
      }
    }

    if (notifyWebGL && window.__ooLiquidGlass) {
      window.__ooLiquidGlass.markRealtimeBg(220, false);
    }

    if (anyMoving) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target && e.target.closest ? e.target.closest(CIRCLE_BUTTON_SELECTOR) : null;
    if (!target) return;
    if (target.dataset && target.dataset.lgLocalPull === '1') return;
    if (target.disabled || target.classList.contains('is-disabled')) return;

    const st = getOrCreateState(target);
    st.pressed = true;
    const at = restOf(st);
    st.by = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      nowX: e.clientX,
      nowY: e.clientY,
      cx: at.x,
      cy: at.y,
      lastX: at.x,
      lastY: at.y,
      size: Math.max(target.offsetWidth, target.offsetHeight)
    };
    st.driftX = 0;
    st.driftY = 0;
    wake();
  };

  const onPointerMove = (e) => {
    let hit = false;
    for (const st of activeMap.values()) {
      if (st.by && st.by.id === e.pointerId) {
        st.by.nowX = e.clientX;
        st.by.nowY = e.clientY;
        hit = true;
      }
    }
    if (hit) wake();
  };

  const onPointerEnd = (e) => {
    let hit = false;
    for (const st of activeMap.values()) {
      if (st.by && st.by.id === e.pointerId) {
        st.by = null;
        st.pressed = false;
        hit = true;
      }
    }
    if (hit) wake();
  };

  window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerEnd, { passive: true });
  window.addEventListener('pointercancel', onPointerEnd, { passive: true });

  cleanupFn = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    activeMap.clear();
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerEnd);
    window.removeEventListener('pointercancel', onPointerEnd);
    installed = false;
  };

  return cleanupFn;
}
