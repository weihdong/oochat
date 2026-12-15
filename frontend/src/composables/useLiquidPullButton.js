import { onBeforeUnmount, watch } from 'vue';

// 与原版 liquidglass2 (engine.ts / glass-layer.tsx) 完全一致的点击缩放与弹性拖拽拉扯物理参数
const PRESS_SCALE = 1.08;
const HOVER_SCALE = 1.04;
const MAX_GROW_PX = 6;

const PRESS_SPRING = { omega: 16, zeta: 0.6 };

const PULL = {
  smallUntil: 72,
  smallReach: 4,
  smallReachPerPx: 0.15,
  reach: 3,
  reachPerPx: 0.04,
  reachMax: 10,
  resistance: 0.55,
  follow: 0.18,
  followPerPx: 5e-4,
  release: 0.5,
  releaseBounce: 0.42,
  stretch: 0.5,
  stretchPerSpeed: 7e-5,
  stretchPerDrift: 5e-5,
  smallStretchMax: 0.2,
  stretchMax: 0.12,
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

/**
 * 为 WebGL 液态玻璃按钮/标题胶囊附加与原版 GlassButton 完全一致的：
 * 1. 悬停/按压弹性放大（SPRINGS.press）
 * 2. 按住拖动时的橡皮筋跟随、沿拖动方向拉伸变薄、松手果冻回弹（PULL）
 */
export function useLiquidPullButton(elRef) {
  let rafId = 0;
  let lastTime = 0;
  let hovered = false;
  let pressed = false;
  let by = null; // { id, x, y, nowX, nowY, cx, cy, lastX, lastY, size }
  let driftX = 0;
  let driftY = 0;
  let movedStr = '';
  let scaledStr = '';
  let boundEl = null;

  const scaleSpring = { x: 1, v: 0 };
  const pullX = { x: 0, v: 0 };
  const pullY = { x: 0, v: 0 };

  const restOf = (host) => {
    const r = host.getBoundingClientRect();
    return {
      x: r.left + r.width / 2 - pullX.x,
      y: r.top + r.height / 2 - pullY.x
    };
  };

  const wake = () => {
    if (rafId) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  };

  const tick = (now) => {
    rafId = 0;
    const host = elRef.value;
    if (!host || !host.isConnected) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const w = Math.max(host.offsetWidth, 1);
    const h = Math.max(host.offsetHeight, 1);
    const maxScale = 1 + (2 * MAX_GROW_PX) / w;
    const down = pressed || !!by;
    const targetScale = down ? Math.min(PRESS_SCALE, maxScale) : hovered ? Math.min(HOVER_SCALE, maxScale) : 1;

    let moving = false;
    let sx = 1;
    let sy = 1;

    if (reduced) {
      scaleSpring.x = 1;
      scaleSpring.v = 0;
      pullX.x = pullX.v = pullY.x = pullY.v = driftX = driftY = 0;
    } else {
      const ms = stepSpring(scaleSpring, targetScale, PRESS_SPRING, dt);
      if (ms) moving = true;

      if (by || pullX.x !== 0 || pullY.x !== 0 || pullX.v !== 0 || pullY.v !== 0 || driftX !== 0 || driftY !== 0) {
        const size = Math.max(w, h);
        const small = size <= PULL.smallUntil;
        let tx = 0;
        let ty = 0;

        if (by) {
          const at = restOf(host);
          const dx = small
            ? by.nowX - by.x - (at.x - by.cx)
            : by.nowX - clamp(by.nowX, at.x - w / 2, at.x + w / 2);
          const dy = small
            ? by.nowY - by.y - (at.y - by.cy)
            : by.nowY - clamp(by.nowY, at.y - h / 2, at.y + h / 2);
          const limit = small
            ? PULL.smallReach + PULL.smallReachPerPx * size
            : Math.min(PULL.reachMax, PULL.reach + PULL.reachPerPx * size);
          tx = rubberBand(dx, limit, PULL.resistance);
          ty = rubberBand(dy, limit, PULL.resistance);
          if (dt > 0) {
            driftX += ((at.x - by.lastX) / dt - driftX) * Math.min(1, dt * PULL.driftIn);
            driftY += ((at.y - by.lastY) / dt - driftY) * Math.min(1, dt * PULL.driftIn);
          }
          by.lastX = at.x;
          by.lastY = at.y;
        } else {
          driftX = Math.abs(driftX) < 1 ? 0 : driftX * Math.exp(-dt * PULL.driftOut);
          driftY = Math.abs(driftY) < 1 ? 0 : driftY * Math.exp(-dt * PULL.driftOut);
        }

        const pullSpring = by
          ? { omega: (2 * Math.PI) / (PULL.follow + PULL.followPerPx * by.size), zeta: 1 }
          : { omega: (2 * Math.PI) / PULL.release, zeta: 1 - PULL.releaseBounce };
        const mx = stepSpring(pullX, tx, pullSpring, dt);
        const my = stepSpring(pullY, ty, pullSpring, dt);

        const most = small ? PULL.smallStretchMax : PULL.stretchMax;
        const along = (pull, length, drift) =>
          Math.min(
            most,
            (PULL.stretch * Math.abs(pull.x)) / length +
              PULL.stretchPerSpeed * Math.abs(pull.v) +
              PULL.stretchPerDrift * Math.abs(drift)
          );
        const kx = along(pullX, w, driftX);
        const ky = along(pullY, h, driftY);
        sx = (1 + kx) / Math.sqrt(1 + ky);
        sy = (1 + ky) / Math.sqrt(1 + kx);

        if (by || mx || my || driftX !== 0 || driftY !== 0) moving = true;
      }
    }

    const on = Math.abs(pullX.x) > 0.01 || Math.abs(pullY.x) > 0.01;
    const nextMoved = on ? `${pullX.x.toFixed(3)}px ${pullY.x.toFixed(3)}px` : '';
    const grow = scaleSpring.x;
    const even = Math.abs(sx - 1) < 1e-4 && Math.abs(sy - 1) < 1e-4;
    const nextScaled = even
      ? Math.abs(grow - 1) < 1e-4
        ? ''
        : grow.toFixed(4)
      : `${(grow * sx).toFixed(5)} ${(grow * sy).toFixed(5)}`;

    if (nextMoved !== movedStr || nextScaled !== scaledStr) {
      moving = true;
      if (nextMoved !== movedStr) {
        host.style.translate = movedStr = nextMoved;
      }
      if (nextScaled !== scaledStr) {
        host.style.scale = scaledStr = nextScaled;
      }
      if (typeof window !== 'undefined' && window.__ooLiquidGlass) {
        window.__ooLiquidGlass.markRealtimeBg(200, false);
      }
    }

    if (moving) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const onPointerDown = (e) => {
    const host = elRef.value;
    if (!host || (e.pointerType === 'mouse' && e.button !== 0)) return;
    host.dataset.lgLocalPull = '1';
    pressed = true;
    const at = restOf(host);
    by = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      nowX: e.clientX,
      nowY: e.clientY,
      cx: at.x,
      cy: at.y,
      lastX: at.x,
      lastY: at.y,
      size: Math.max(host.offsetWidth, host.offsetHeight)
    };
    driftX = 0;
    driftY = 0;
    wake();
  };

  const onWindowPointerMove = (e) => {
    if (!by || by.id !== e.pointerId) return;
    by.nowX = e.clientX;
    by.nowY = e.clientY;
    wake();
  };

  const onWindowPointerUp = (e) => {
    if (by && by.id === e.pointerId) {
      by = null;
      pressed = false;
      wake();
    }
  };

  const onPointerEnter = (e) => {
    if (e.pointerType !== 'mouse') return;
    hovered = true;
    wake();
  };

  const onPointerLeave = () => {
    hovered = false;
    if (!by) pressed = false;
    wake();
  };

  const bind = (el) => {
    if (!el) return;
    boundEl = el;
    el.addEventListener('pointerdown', onPointerDown, { passive: true });
    el.addEventListener('pointerenter', onPointerEnter, { passive: true });
    el.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('pointermove', onWindowPointerMove, { passive: true, capture: true });
    window.addEventListener('pointerup', onWindowPointerUp, { passive: true, capture: true });
    window.addEventListener('pointercancel', onWindowPointerUp, { passive: true, capture: true });
  };

  const unbind = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (boundEl) {
      boundEl.removeEventListener('pointerdown', onPointerDown);
      boundEl.removeEventListener('pointerenter', onPointerEnter);
      boundEl.removeEventListener('pointerleave', onPointerLeave);
      boundEl.style.translate = '';
      boundEl.style.scale = '';
      boundEl = null;
    }
    window.removeEventListener('pointermove', onWindowPointerMove, { capture: true });
    window.removeEventListener('pointerup', onWindowPointerUp, { capture: true });
    window.removeEventListener('pointercancel', onWindowPointerUp, { capture: true });
    by = null;
    pressed = false;
    hovered = false;
    movedStr = '';
    scaledStr = '';
  };

  watch(
    elRef,
    (next, prev) => {
      if (prev) unbind();
      if (next) bind(next);
    },
    { immediate: true }
  );

  onBeforeUnmount(unbind);
}
