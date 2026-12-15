// 直接移植自 WebGL GLSL SDF 引擎 的 WebGL GLSL SDF 真液态玻璃引擎
// 3.1 极致能效与全场景实时渲染重构版（解决 iOS 发烫、主页实时渲染、小红书二级页视频/PDF实时折射与防黑球）：
// 1. 真·静止休眠（Idle = 0% CPU / 0% GPU）：交互/滚动/动画/视频活跃期间按需唤醒，静止即刻停表，彻底解决 iPhone 发烫
// 2. GPU 硬件 Scissor 裁剪：仅对所有可见玻璃元素的局部包围盒执行 Fragment Shader，丢弃 75%+ 空白像素算力
// 3. WebGL texSubImage2D 零显存重分配 + 自适应高能效分辨率（移动端 DPR≤1.35 / bgScale=0.85），杜绝显存抖动
// 4. 全场景实时折射：放开主页 (.tg-scroll-body) 实时渲染；支持 PDF Canvas/图片与同源/CORS 安全视频帧实时折射；
//    跨域 iframe 或刚进沉浸页黑屏瞬间自动使用默认纯白界面通透玻璃底色，彻底消灭「死黑球」
// 5. 支持 Glisse 风格底栏滑块（.nav-slider.is-lens-swollen）：静止为深灰标签零开销，拖动瞬间升格为真液态玻璃透镜

import { globalSettings, DEFAULT_LIQUID_GLASS } from './settingsStore';

export const LIQUID_GLASS_PARAMS = globalSettings.liquidGlass || { ...DEFAULT_LIQUID_GLASS };

const MAX_SHAPES = 36;

// 全站 + 聊天对话框内全部按钮、胶囊、输入框、导航、飞船、预览样本与弹窗选择器
const GLASS_SELECTOR = [
  '.drive-menu-trigger-btn',
  '.drive-menu-panel',
  '.lg-glass',
  '.glass-element',
  '.liquid-glass-element',
  '.liquid-pill',
  '.liquid-circle',
  '.oo-ship-orb',
  '.store-title-glass-pill',
  '.oo-native-glass-btn',
  '.radial-circle-btn',
  '.bottom-btn',
  '.bottom-input-pill',
  '.tool-circle',
  '.tg-right-capsule',
  '.header-left-btn',
  '.header-circle-btn',
  '.header-center-info',
  '.header-icon-btn',
  '.header-title-pill',
  '.search-pill',
  '.adopt-sprite-pill',
  '.oo-subpage-title-pill',
  '.publish-mode-switch',
  '.lg-action-btn',
  '.unread-float-bar',
  '.csdh-chip',
  '.quick-sticker-chip',
  '.at-sprite-suggest-bar',
  '.add-friend-btn',
  '.buy-btn',
  '.fallback-open-btn',
  '.preview-glass-btn',
  '.red-packet-pill',
  '.inline-web-address',
  '.edit-profile-btn',
  '.tg-action-btn',
  '.small-btn:not(.accept-btn):not(.reject-btn)',
  '.action-circle-btn',
  '.rc-copy-btn',
  '.pdf-floating-toolbar',
  '.ppt-floating-bar',
  '.pdf-action-btn',
  '.moment-contact-author-btn',
  '.moment-confirm-close-btn',
  '.modal-actions button',
  '.premium-modal-box',
  '.modal-card',
  '.moment-modal-card',
  '.forward-card',
  '.context-menu',
  '.chat-context-menu',
  '.oo-ship-panel',
  '.ios-noti-card'
].join(',');

// 需要被折射和 1.14x 放大的真实页面背景图形/容器/控件/图片/PDF/视频选择器
const BACKDROP_CONTENT_SELECTOR = [
  '.lg-preview-stage',
  '.lg-preview-bg-img',
  '.lg-preview-scrim',
  '.tg-hero-bg',
  '.tg-info-card',
  '.tg-avatar-large',
  '.tg-media-grid img',
  '.tg-bubble',
  '.system-bubble',
  '.tg-file-card',
  '.sticker-bubble-img',
  '.msg-bubble',
  '.bubble',
  '.message-bubble',
  '.text-bubble',
  '.msg-content',
  '.xhs-card',
  '.cover-media',
  '.doc-frame-cover',
  '.doc-type-badge',
  '.fake-cover',
  '.immersive-media-box img',
  '.immersive-media-box video',
  '.video-player',
  '.pdf-page-card',
  '.pdf-server-page-img',
  '.pdf-page-canvas',
  '.list-item',
  '.item-avatar',
  '.quick-avatar',
  '.contact-item',
  '.ios-list-group',
  '.ios-list-item',
  '.toggle-switch',
  '.toggle-knob',
  '.color-dot',
  '.slider-track-bar',
  '.slider-fill-bar',
  '.slider-thumb-ios',
  '.lq-switch-track',
  '.lq-slider-track',
  '.lq-slider-fill',
  '.lq-slide-confirm',
  '.lq-slide-fill',
  '.incoming-call-fullscreen',
  '.ui-mode-segment',
  '.ui-mode-slider',
  '.device-icon-box',
  '.devices-online-pill',
  '.platform-icon-card',
  '.oo-subpage-card',
  '.msg-avatar',
  '.chat-avatar',
  '.c-avatar',
  '.live-item',
  '.carousel-media',
  '.file-item',
  '.bd-file-row',
  '.bd-overview-card',
  '.apple-drive-row',
  '.apple-drive-card',
  '.profile-header-card',
  '.tg-profile-hero',
  '.podium-section',
  '.podium-avatar-box',
  '.podium-icon',
  '.podium-step',
  '.podium-btn',
  '.medal-badge',
  '.app-item',
  '.app-icon',
  '.open-btn',
  '.group-friend-row',
  '.group-friend-avatar',
  '.group-friend-check',
  '.subpage-preview-tile',
  '.subpage-upload-tile',
  '.check-item',
  '.rc-intro-icon',
  '.rc-status-pill',
  '.rc-code-box',
  '.live-host-avatar',
  '.message-list img',
  '.overlay-scroll-area img',
  '.xhs-scroll-area img',
  '.tg-scroll-body img',
  '.scroll-list-area img',
  '.apple-drive-scroll img'
].join(',');

const SKIP_TEXT_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'CANVAS', 'SVG', 'TITLE', 'OPTION']);

// 判断是否同源或天然免 CORS 的本地数据 URL（可直接安全 drawImage，零等待首帧即显）
function isDirectlySafeSameOriginUrl(url) {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) return true;
  try {
    const u = new URL(url, window.location.href);
    return u.origin === window.location.origin;
  } catch (_) {
    return false;
  }
}

// 已知支持 CORS (Access-Control-Allow-Origin: *) 的安全图片域白名单，彻底杜绝 Canvas Taint
function isCorsSafeImageUrl(url) {
  if (isDirectlySafeSameOriginUrl(url)) return true;
  if (!url || typeof url !== 'string') return false;
  try {
    const u = new URL(url, window.location.href);
    const h = u.hostname.toLowerCase();
    if (
      h === '127.0.0.1' ||
      h === 'localhost'
    ) {
      return true;
    }
  } catch (_) {}
  return false;
}

const VS = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FS = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uBg;
  uniform vec2 uRes;
  uniform float uDpr;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform int uCount;
  uniform vec4 uShapes[${MAX_SHAPES}]; // xy = centerPx, zw = halfSizePx
  uniform float uRadii[${MAX_SHAPES}]; // cornerRadiusPx
  uniform float uIsDark;

  uniform float uZoom;
  uniform float uBevelRatio;
  uniform float uRefract;
  uniform float uReflect;
  uniform float uDisp;
  uniform float uBlur;
  uniform float uSmooth;

  float sdRoundBox(vec2 p, vec2 b, float r) {
    float rr = min(r, min(b.x, b.y));
    vec2 q = abs(p) - b + rr;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
  }

  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  float mapGlass(vec2 p) {
    float d = 1e6;
    for (int i = 0; i < ${MAX_SHAPES}; i++) {
      if (i >= uCount) break;
      vec4 sh = uShapes[i];
      vec2 delta = abs(p - sh.xy);
      if (delta.x > sh.z + uSmooth + 18.0 || delta.y > sh.w + uSmooth + 18.0) continue;
      float di = sdRoundBox(p - sh.xy, sh.zw, uRadii[i]);
      if (d > 1e5) {
        d = di;
      } else if (uSmooth > 0.001 && abs(d - di) < uSmooth * 1.4 && min(d, di) < uSmooth * 0.75) {
        d = smin(d, di, uSmooth * 0.45);
      } else {
        d = min(d, di);
      }
    }
    return d;
  }

  vec3 getNearestLensInfo(vec2 p) {
    vec2 c = uShapes[0].xy;
    float r0 = uRadii[0];
    float rawB0 = max(4.0 * uDpr, min(uShapes[0].z, uShapes[0].w) * 2.0 * uBevelRatio);
    float bevel = r0 > 1.0 ? min(rawB0, min(r0 * 0.94, 34.0 * uDpr)) : min(rawB0, 34.0 * uDpr);
    float m = 1e6;
    for (int i = 0; i < ${MAX_SHAPES}; i++) {
      if (i >= uCount) break;
      vec4 sh = uShapes[i];
      vec2 delta = abs(p - sh.xy);
      if (delta.x > sh.z + uSmooth + 22.0 || delta.y > sh.w + uSmooth + 22.0) continue;
      float di = sdRoundBox(p - sh.xy, sh.zw, uRadii[i]);
      if (di < m) {
        m = di;
        c = sh.xy;
        float ri = uRadii[i];
        float rawBi = max(4.0 * uDpr, min(sh.z, sh.w) * 2.0 * uBevelRatio);
        bevel = ri > 1.0 ? min(rawBi, min(ri * 0.94, 34.0 * uDpr)) : min(rawBi, 34.0 * uDpr);
      }
    }
    return vec3(c, bevel);
  }

  vec3 sampleBg(vec2 uv, float radiusPx) {
    vec2 cuv = clamp(uv, 0.002, 0.998);
    if (radiusPx < 0.08) return texture2D(uBg, cuv).rgb;
    vec2 px = radiusPx / uRes;
    vec3 col = texture2D(uBg, cuv).rgb * 0.36;
    col += texture2D(uBg, clamp(uv + vec2( px.x,  0.0), 0.002, 0.998)).rgb * 0.16;
    col += texture2D(uBg, clamp(uv + vec2(-px.x,  0.0), 0.002, 0.998)).rgb * 0.16;
    col += texture2D(uBg, clamp(uv + vec2( 0.0,  px.y), 0.002, 0.998)).rgb * 0.16;
    col += texture2D(uBg, clamp(uv + vec2( 0.0, -px.y), 0.002, 0.998)).rgb * 0.16;
    return col;
  }

  void main() {
    if (uCount <= 0) {
      gl_FragColor = vec4(0.0);
      return;
    }

    vec2 p = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);
    vec2 bgUv = vec2(vUv.x, 1.0 - vUv.y);

    float d = mapGlass(p);
    float glassMask = smoothstep(1.3, -1.3, d);
    if (glassMask <= 0.001) {
      gl_FragColor = vec4(0.0);
      return;
    }

    float eps = 1.6 * uDpr;
    vec2 grad = vec2(
      mapGlass(p + vec2(eps, 0.0)) - mapGlass(p - vec2(eps, 0.0)),
      mapGlass(p + vec2(0.0, eps)) - mapGlass(p - vec2(0.0, eps))
    );
    vec2 dir = grad / max(length(grad), 0.0001);

    vec3 lensInfo = getNearestLensInfo(p);
    vec2 centerPx = lensInfo.xy;
    float localBevel = lensInfo.z;

    // 1. 球冠四分之一圆弧曲面高度场 h(t) = sqrt(1 - (1-t)^2)
    float t = clamp(-d / max(localBevel, 3.0), 0.0, 1.0);
    float oneMinusT = 1.0 - t;
    float domeHeight = sqrt(max(0.0001, 1.0 - oneMinusT * oneMinusT));
    float bevelSlope = oneMinusT / max(domeHeight, 0.16);
    float clampedSlope = clamp(bevelSlope, 0.0, 3.2) / 3.2;

    vec3 N = normalize(vec3(dir * clampedSlope * 2.2, max(0.18, domeHeight)));
    vec3 V = vec3(0.0, 0.0, 1.0);

    // 2. 中央凸透镜放大
    vec2 centerUv = centerPx / uRes;
    float zoomFactor = 1.0 / max(1.0, uZoom);
    vec2 magnifiedUv = centerUv + (bgUv - centerUv) * mix(1.0, zoomFactor, smoothstep(0.0, 0.65, t));

    // 3. Snell 弧形边框折射 + RGB 棱镜色散
    vec2 refractOffset = -N.xy * (uRefract * (0.28 + 0.92 * pow(oneMinusT, 1.65)));
    float dispAmt = uDisp * 0.42 * pow(oneMinusT, 1.35);

    vec2 uvR = magnifiedUv + refractOffset * (1.0 + dispAmt);
    vec2 uvG = magnifiedUv + refractOffset;
    vec2 uvB = magnifiedUv + refractOffset * (1.0 - dispAmt);

    float blurRad = uBlur * 2.2 * (0.4 + 0.6 * t);
    vec3 glassCol = vec3(
      sampleBg(uvR, blurRad).r,
      sampleBg(uvG, blurRad).g,
      sampleBg(uvB, blurRad).b
    );

    float luma = dot(glassCol, vec3(0.299, 0.587, 0.114));
    glassCol = mix(vec3(luma), glassCol, 1.24);

    // 4. 实时柔光箱全反射（Schlick Fresnel）
    vec2 ptrShift = (uPointer - 0.5) * 0.36;
    vec2 sway = vec2(sin(uTime * 0.9) * 0.07, cos(uTime * 0.72) * 0.07);
    vec3 lightDir1 = normalize(vec3(-0.62 + ptrShift.x + sway.x, -0.70 + ptrShift.y + sway.y, 0.44));
    vec3 lightDir2 = normalize(vec3( 0.60 - ptrShift.x - sway.x,  0.72 - ptrShift.y - sway.y, 0.38));

    float cosTheta = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - cosTheta, 3.6);
    vec3 R = reflect(-V, N);
    vec2 reflectUv = bgUv + R.xy * 0.22;
    vec3 envRefl = sampleBg(reflectUv, 1.2);
    float softbox = smoothstep(0.55, 0.96, dot(normalize(R), lightDir1));
    envRefl += vec3(1.0, 0.98, 0.95) * softbox * 0.92;

    glassCol = mix(glassCol, envRefl, clamp(fresnel * 0.62 * uReflect, 0.0, 0.78));

    // 5. 双层玻璃壁厚反光 + 对侧焦散亮弧 + 棱镜分色弧边
    vec3 H1 = normalize(lightDir1 + V);
    vec3 H2 = normalize(lightDir2 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), 40.0);
    float spec2 = pow(max(dot(N, H2), 0.0), 24.0);

    float depthNorm = clamp(-d / max(localBevel, 3.0), 0.0, 2.0);
    vec2 rimAxis1 = normalize(lightDir1.xy);
    vec2 rimAxis2 = normalize(lightDir2.xy);

    float outerRim = smoothstep(0.16, 0.0, abs(depthNorm - 0.06));
    float rimDir1 = clamp(dot(dir, rimAxis1) * 0.5 + 0.5, 0.14, 1.0);
    float innerRim = smoothstep(0.20, 0.0, abs(depthNorm - 0.32));
    float rimDir2 = clamp(dot(dir, rimAxis2) * 0.5 + 0.5, 0.0, 1.0);
    float caustic = pow(rimDir2, 3.0) * smoothstep(0.95, 0.08, abs(depthNorm - 0.44)) * 0.45;

    float prismBand = smoothstep(1.0, 0.03, depthNorm) * pow(oneMinusT, 1.3) * uDisp * 0.30;
    vec3 prismTint = vec3(
      max(0.0, dir.x * 0.68 + dir.y * 0.55),
      max(0.0, -dir.x * 0.25 + dir.y * 0.45),
      max(0.0, -dir.x * 0.74 - dir.y * 0.50)
    );

    float lightRimShade = (1.0 - uIsDark) * smoothstep(0.88, 0.0, depthNorm) * (1.0 - rimDir1) * 0.10;

    glassCol -= vec3(lightRimShade);
    glassCol += prismTint * prismBand;
    glassCol += vec3(1.0, 0.99, 1.0) * (spec1 * 0.95 + spec2 * 0.36) * uReflect;
    glassCol += vec3(1.0) * outerRim * rimDir1 * 0.82 * (0.48 + uReflect);
    glassCol += vec3(0.85, 0.95, 1.0) * innerRim * rimDir2 * 0.38 * (0.48 + uReflect);
    glassCol += vec3(1.0, 0.96, 0.88) * caustic * (0.48 + uReflect);

    float dCss = d / max(uDpr, 1.0);
    float contour = smoothstep(1.6, 0.0, abs(dCss - 0.4)) * (uIsDark > 0.5 ? 0.24 : 0.17);
    vec3 finalCol = clamp(glassCol - vec3(contour), 0.0, 1.0);

    gl_FragColor = vec4(finalCol, glassMask);
  }
`;

function parseBgColor(str) {
  if (!str || str === 'transparent' || str === 'rgba(0, 0, 0, 0)') return null;
  return str;
}

// 检测是否几乎纯黑的背景色（防止沉浸式黑底把液态玻璃染成死黑球）
function isPureBlackColor(str) {
  if (!str) return false;
  const m = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (!m) return str === '#000' || str === '#000000' || str === 'black';
  return Number(m[1]) < 14 && Number(m[2]) < 14 && Number(m[3]) < 14;
}

function isEffectivelyHidden(el) {
  let cur = el;
  let depth = 0;
  while (cur && cur.nodeType === 1 && depth < 6) {
    if (cur.classList && cur.classList.contains('oo-radial-item') && !cur.classList.contains('is-open')) {
      return true;
    }
    const cs = window.getComputedStyle(cur);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) {
      return true;
    }
    cur = cur.parentElement;
    depth++;
  }
  return false;
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function createApproxGradient(ctx, bgImageStr, x, y, w, h) {
  if (!bgImageStr || !bgImageStr.includes('linear-gradient')) return null;
  const colorMatches = bgImageStr.match(/(?:rgba?\([^)]+\)|hsla?\([^)]+\)|#[0-9a-fA-F]{3,8})/g);
  if (!colorMatches || colorMatches.length < 2) return null;
  const isVertical = bgImageStr.includes('180deg') || bgImageStr.includes('to bottom');
  const grad = isVertical
    ? ctx.createLinearGradient(x, y, x, y + h)
    : ctx.createLinearGradient(x, y, x + w, y + h);
  const last = colorMatches.length - 1;
  for (let i = 0; i < colorMatches.length; i++) {
    try {
      grad.addColorStop(i / last, colorMatches[i]);
    } catch (_) {}
  }
  return grad;
}

function fitSingleLineText(ctx, text, maxW, withEllipsis = false) {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxW) return text;
  const suffix = withEllipsis ? '…' : '';
  const suffixW = suffix ? ctx.measureText(suffix).width : 0;
  const limitW = Math.max(0, maxW - suffixW);
  let lo = 0;
  let hi = text.length;
  let best = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (ctx.measureText(text.slice(0, mid)).width <= limitW) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best > 0 ? text.slice(0, best) + suffix : suffix;
}

function splitTextForLines(ctx, text, lineRects, scale, clampLastLine = false, clipRight = Infinity) {
  const lineCount = lineRects.length;
  if (lineCount <= 0) return [];
  const out = [];
  let cursor = 0;
  const len = text.length;
  for (let li = 0; li < lineCount && cursor < len; li++) {
    const lr = lineRects[li];
    const availCssW = Math.max(0, Math.min(lr.right, clipRight) - lr.left);
    const maxW = Math.max(4, availCssW * scale + 2.5);
    if (li === lineCount - 1) {
      const rem = text.slice(cursor);
      out.push(clampLastLine ? fitSingleLineText(ctx, rem, maxW, true) : fitSingleLineText(ctx, rem, maxW, false));
      break;
    }
    let end = cursor + 1;
    let lo = cursor + 1;
    let hi = len;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const w = ctx.measureText(text.slice(cursor, mid)).width;
      if (w <= maxW) {
        end = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    out.push(text.slice(cursor, end));
    cursor = end;
    while (cursor < len && (text[cursor] === ' ' || text[cursor] === '\n')) cursor++;
  }
  return out;
}

const CLIP_OVERFLOW_VALUES = new Set(['hidden', 'clip', 'scroll', 'auto']);

function computeTextClipRect(parent, scanRoot, W, H) {
  let left = 0;
  let top = 0;
  let right = W;
  let bottom = H;
  let hasClip = false;
  let lineClamp = 0;
  let textOverflowEllipsis = false;

  let cur = parent;
  let depth = 0;
  while (cur && cur.nodeType === 1 && depth < 8) {
    const cs = window.getComputedStyle(cur);
    const ov = cs.overflow || '';
    const ovx = cs.overflowX || '';
    const ovy = cs.overflowY || '';
    if (!lineClamp) {
      const lc = parseInt(cs.webkitLineClamp || cs.lineClamp || '0', 10);
      if (Number.isFinite(lc) && lc > 0) lineClamp = lc;
    }
    if (!textOverflowEllipsis && (cs.textOverflow === 'ellipsis' || lineClamp > 0)) {
      textOverflowEllipsis = true;
    }
    if (CLIP_OVERFLOW_VALUES.has(ov) || CLIP_OVERFLOW_VALUES.has(ovx) || CLIP_OVERFLOW_VALUES.has(ovy) || lineClamp > 0) {
      const r = cur.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      if (CLIP_OVERFLOW_VALUES.has(ov) || CLIP_OVERFLOW_VALUES.has(ovx) || lineClamp > 0) {
        left = Math.max(left, r.left);
        right = Math.min(right, r.right);
        hasClip = true;
      }
      if (CLIP_OVERFLOW_VALUES.has(ov) || CLIP_OVERFLOW_VALUES.has(ovy) || lineClamp > 0) {
        top = Math.max(top, r.top);
        bottom = Math.min(bottom, r.bottom);
        hasClip = true;
      }
      if (right <= left || bottom <= top) return null;
    }
    if (cur === scanRoot) break;
    cur = cur.parentElement;
    depth++;
  }
  return { left, top, right, bottom, hasClip, lineClamp, textOverflowEllipsis };
}

export class LiquidGlassWebGLEngine {
  constructor() {
    this.running = false;
    this.rafId = 0;
    this.lastFrameTime = 0;
    this.lastBgDraw = 0;
    this.lastTargetScan = 0;
    this.bgDirty = true;
    this.targetsDirty = true;
    this.activeUntil = 0;
    this.texAllocated = false;
    this.lastGeometrySig = '';
    this.lastConfigSig = '';
    this.lastFgRoot = null;
    this.W = 390;
    this.H = 844;
    this.DPR = 1;
    this.bgScale = 0.85;
    this.isMobileDevice = false;

    this.pointerX = 0.35;
    this.pointerY = 0.28;
    this.pointerTargetX = 0.35;
    this.pointerTargetY = 0.28;

    this.glCanvas = null;
    this.gl = null;
    this.bgCanvas = null;
    this.bgCtx = null;
    this.prog = null;
    this.bgTex = null;
    this.U = {};
    this.cachedGlassEls = [];
    this.cachedBackdropEls = [];
    this.safeImageCache = new Map();
    this.videoSafetyCache = new WeakMap();
    this.probeCanvas = null;
    this.probeCtx = null;
    this.boundListeners = [];
    this.mutationObserver = null;
    this.shapesBuf = new Float32Array(MAX_SHAPES * 4);
    this.radiiBuf = new Float32Array(MAX_SHAPES);
    this._textRange = null;
    this._hasLiveVideo = false;
    this._lastVideoFrameAt = 0;
    this._idleRenderGrace = 0;
    this._mutationThrottleTimer = 0;
  }

  recreateBgCanvas() {
    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = Math.max(1, Math.floor(this.W * this.bgScale));
    this.bgCanvas.height = Math.max(1, Math.floor(this.H * this.bgScale));
    this.bgCtx = this.bgCanvas.getContext('2d', { alpha: false });
    if (this.bgCtx) {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      this.bgCtx.fillStyle = isDark ? '#121316' : '#f5f6f8';
      this.bgCtx.fillRect(0, 0, this.bgCanvas.width, this.bgCanvas.height);
    }
    this.bgDirty = true;
    this.texAllocated = false;
  }

  // 安全探测视频帧是否可读且非首帧纯黑（隔离 2x2 探针画布，绝不污染主 bgCanvas）
  checkVideoSafeAndNonBlack(videoEl) {
    if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) {
      return { readable: false, isBlack: true };
    }
    const src = videoEl.currentSrc || videoEl.src || '';
    const cached = this.videoSafetyCache.get(videoEl);
    if (cached && cached.src === src && cached.readable === false) {
      return { readable: false, isBlack: true };
    }
    if (!this.probeCanvas) {
      this.probeCanvas = document.createElement('canvas');
      this.probeCanvas.width = 4;
      this.probeCanvas.height = 4;
      this.probeCtx = this.probeCanvas.getContext('2d', { willReadFrequently: true });
    }
    const pctx = this.probeCtx;
    if (!pctx) return { readable: false, isBlack: true };
    try {
      pctx.clearRect(0, 0, 4, 4);
      pctx.drawImage(videoEl, 0, 0, 4, 4);
      const data = pctx.getImageData(0, 0, 4, 4).data;
      let maxLuma = 0;
      for (let i = 0; i < data.length; i += 4) {
        const lum = data[i] + data[i + 1] + data[i + 2];
        if (lum > maxLuma) maxLuma = lum;
      }
      this.videoSafetyCache.set(videoEl, { src, readable: true });
      return { readable: true, isBlack: maxLuma < 24 };
    } catch (_) {
      // 跨域视频无法 readback，记入缓存避免重复触发异常
      this.videoSafetyCache.set(videoEl, { src, readable: false });
      return { readable: false, isBlack: true };
    }
  }

  init() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    try {
      this._textRange = document.createRange();
      this.glCanvas = document.createElement('canvas');
      this.gl = this.glCanvas.getContext('webgl', {
        antialias: false,
        alpha: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
        powerPreference: 'default'
      });
      if (!this.gl) return false;

      const gl = this.gl;
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.error('[LiquidGlassWebGL] Shader compile error:', gl.getShaderInfoLog(s));
          return null;
        }
        return s;
      };

      const vs = compile(gl.VERTEX_SHADER, VS);
      const fs = compile(gl.FRAGMENT_SHADER, FS);
      if (!vs || !fs) return false;

      this.prog = gl.createProgram();
      gl.attachShader(this.prog, vs);
      gl.attachShader(this.prog, fs);
      gl.linkProgram(this.prog);
      if (!gl.getProgramParameter(this.prog, gl.LINK_STATUS)) {
        console.error('[LiquidGlassWebGL] Program link error:', gl.getProgramInfoLog(this.prog));
        return false;
      }
      gl.useProgram(this.prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(this.prog, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      this.bgTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.bgTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      for (const k of [
        'uRes', 'uDpr', 'uTime', 'uPointer', 'uCount', 'uShapes', 'uRadii', 'uIsDark',
        'uZoom', 'uBevelRatio', 'uRefract', 'uReflect', 'uDisp', 'uBlur', 'uSmooth'
      ]) {
        this.U[k] = gl.getUniformLocation(this.prog, k);
      }

      this.resize();
      this.bindEvents();
      this.running = true;
      this.lastFrameTime = performance.now();
      this.syncEnabledState();
      return true;
    } catch (err) {
      console.warn('[LiquidGlassWebGL] init failed:', err);
      return false;
    }
  }

  resize() {
    this.W = Math.max(1, window.innerWidth || 390);
    const cssAppH = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--app-height')) || 0;
    const rawH = Math.max(window.innerHeight || 844, document.documentElement.clientHeight || 0, cssAppH);
    this.H = Math.max(1, Math.round(rawH));
    this.isMobileDevice = this.W <= 768 || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
    // 移动端封顶 DPR=1.35、bgScale=0.82，大幅降低 iOS 像素填充率与发热，肉眼折射画质无损
    this.DPR = Math.min(window.devicePixelRatio || 1, this.isMobileDevice ? 1.35 : 1.5);
    this.bgScale = this.isMobileDevice ? 0.82 : Math.min(this.DPR, 1.0);

    this.glCanvas.width = Math.max(1, Math.floor(this.W * this.DPR));
    this.glCanvas.height = Math.max(1, Math.floor(this.H * this.DPR));
    this.recreateBgCanvas();

    if (this.gl) {
      this.gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);
    }
    this.targetsDirty = true;
    this.lastGeometrySig = '';
  }

  // 唤醒实时渲染窗口，结束后若完全静止自动休眠至 0% CPU/GPU
  markRealtimeBg(durationMs = 450, rescanDom = false) {
    this.bgDirty = true;
    if (rescanDom) this.targetsDirty = true;
    const until = performance.now() + durationMs;
    if (until > this.activeUntil) this.activeUntil = until;
    if (this.running && !document.hidden && !this.rafId && globalSettings.liquidGlass?.enabled !== false) {
      this.lastFrameTime = performance.now();
      this.startLoop();
    }
  }

  bindEvents() {
    const onScroll = () => this.markRealtimeBg(480, false);
    const onDomAction = () => this.markRealtimeBg(520, true);
    const onResize = () => {
      this.resize();
      this.markRealtimeBg(650, true);
    };
    const updatePointer = (x, y) => {
      if (this.W > 0 && this.H > 0) {
        this.pointerTargetX = Math.max(0, Math.min(1, x / this.W));
        this.pointerTargetY = Math.max(0, Math.min(1, y / this.H));
      }
    };

    const add = (target, evt, fn, opts) => {
      target.addEventListener(evt, fn, opts);
      this.boundListeners.push(() => target.removeEventListener(evt, fn, opts));
    };

    add(window, 'resize', onResize, { passive: true });
    add(window, 'scroll', onScroll, { capture: true, passive: true });
    add(window, 'wheel', () => this.markRealtimeBg(480, false), { passive: true });
    add(window, 'touchstart', (e) => {
      if (e.touches && e.touches[0]) updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      this.markRealtimeBg(600, true);
    }, { passive: true });
    add(window, 'touchmove', (e) => {
      if (e.touches && e.touches[0]) updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      this.markRealtimeBg(520, false);
    }, { passive: true });
    add(window, 'touchend', () => this.markRealtimeBg(620, true), { passive: true });
    add(window, 'pointerdown', (e) => {
      updatePointer(e.clientX, e.clientY);
      this.markRealtimeBg(580, true);
    }, { passive: true });
    add(window, 'pointermove', (e) => {
      // 仅在按下拖拽或桌面端鼠标移动时唤醒，避免移动端无效开销
      if (e.pointerType === 'touch' || e.buttons > 0) {
        updatePointer(e.clientX, e.clientY);
        this.markRealtimeBg(480, false);
      } else if (!this.isMobileDevice) {
        updatePointer(e.clientX, e.clientY);
        this.markRealtimeBg(220, false);
      }
    }, { passive: true });
    add(window, 'pointerup', () => this.markRealtimeBg(550, true), { passive: true });
    add(window, 'click', onDomAction, { capture: true, passive: true });
    add(window, 'input', () => this.markRealtimeBg(480, false), { capture: true, passive: true });
    add(window, 'load', onDomAction, { capture: true, passive: true });
    add(window, 'hashchange', () => this.markRealtimeBg(750, true), { passive: true });
    add(window, 'transitionrun', () => this.markRealtimeBg(420, false), { capture: true, passive: true });
    add(window, 'transitionend', () => this.markRealtimeBg(380, true), { capture: true, passive: true });
    add(window, 'theme-changed', () => this.markRealtimeBg(700, true));
    add(window, 'color-changed', () => this.markRealtimeBg(700, true));
    add(window, 'liquid-glass-config-changed', () => this.syncEnabledState());
    add(document, 'visibilitychange', () => {
      if (document.hidden) {
        if (this.rafId) {
          cancelAnimationFrame(this.rafId);
          this.rafId = 0;
        }
      } else if (this.running) {
        this.lastFrameTime = performance.now();
        this.markRealtimeBg(700, true);
      }
    });

    if (typeof MutationObserver !== 'undefined') {
      this.mutationObserver = new MutationObserver((mutations) => {
        for (let i = 0; i < mutations.length; i++) {
          const m = mutations[i];
          if (m.type === 'childList') {
            let onlyInternal = true;
            for (let j = 0; j < m.addedNodes.length; j++) {
              const n = m.addedNodes[j];
              if (!(n && n.nodeType === 1 && n.classList && n.classList.contains('lg-webgl-slot'))) {
                onlyInternal = false;
                break;
              }
            }
            if (onlyInternal && m.removedNodes.length === 0 && m.addedNodes.length > 0) continue;
          }
          if (!this._mutationThrottleTimer) {
            this._mutationThrottleTimer = window.setTimeout(() => {
              this._mutationThrottleTimer = 0;
              this.markRealtimeBg(480, true);
            }, 32);
          }
          return;
        }
      });
      this.mutationObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme', 'data-color']
      });
      if (document.body) {
        this.mutationObserver.observe(document.body, {
          childList: true,
          subtree: true
        });
      }
    }
  }

  clearAllSlotCanvases() {
    const slots = document.querySelectorAll('canvas.lg-webgl-slot');
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const p = s.parentElement;
      if (p) {
        p.__lgSlot = null;
        p.__lgSlotCtx = null;
      }
      try { s.remove(); } catch (_) {}
    }
  }

  syncEnabledState() {
    const enabled = globalSettings.liquidGlass?.enabled !== false;
    if (!enabled) {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      document.documentElement.classList.remove('lg-webgl-active');
      this.clearAllSlotCanvases();
      return;
    }
    document.documentElement.classList.add('lg-webgl-active');
    this.lastConfigSig = '';
    this.lastFrameTime = performance.now();
    this.markRealtimeBg(750, true);
  }

  startLoop() {
    if (!this.running || this.rafId || document.hidden) return;
    if (globalSettings.liquidGlass?.enabled === false) return;
    this.rafId = requestAnimationFrame((now) => this.tick(now));
  }

  getSafeCorsImage(url) {
    if (!isCorsSafeImageUrl(url)) return null;
    const entry = this.safeImageCache.get(url);
    if (entry) {
      return entry.ok ? entry.img : null;
    }
    const rec = { img: new Image(), ok: false };
    rec.img.crossOrigin = 'anonymous';
    rec.img.decoding = 'async';
    rec.img.onload = () => {
      if (rec.img.naturalWidth > 0) {
        rec.ok = true;
        this.markRealtimeBg(240, false);
      }
    };
    rec.img.onerror = () => {
      rec.ok = false;
    };
    rec.img.src = url;
    this.safeImageCache.set(url, rec);
    if (this.safeImageCache.size > 120) {
      const oldest = this.safeImageCache.keys().next().value;
      this.safeImageCache.delete(oldest);
    }
    return null;
  }

  getActiveForegroundRoot() {
    const candidates = [
      '.lg-subpage-overlay',
      '.rc-subpage',
      '.incoming-call-fullscreen',
      '.oo-subpage-shell',
      '.mobile-search-overlay',
      '.iframe-preview-overlay',
      '.xhs-detail-overlay',
      '.sliding-overlay',
      '.global-profile-overlay',
      '.mobile-chat-overlay'
    ];
    let best = null;
    let bestZ = -1;
    const isMobile = this.W <= 768;

    for (let i = 0; i < candidates.length; i++) {
      const list = document.querySelectorAll(candidates[i]);
      for (let j = 0; j < list.length; j++) {
        const el = list[j];
        const cs = window.getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 160 || r.height < 160 || r.right <= 24 || r.left >= this.W - 24) continue;
        if (!isMobile && el.matches('.sliding-overlay, .global-profile-overlay') && r.width < this.W * 0.85) continue;
        const z = (parseInt(cs.zIndex, 10) || 100) + (candidates.length - i) * 50;
        if (z >= bestZ) {
          bestZ = z;
          best = el;
        }
      }
    }
    return best;
  }

  rescanCachedNodes(now) {
    this.lastTargetScan = now;
    this.targetsDirty = false;
    this.cachedGlassEls = Array.from(document.querySelectorAll(GLASS_SELECTOR));
    this.cachedBackdropEls = Array.from(document.querySelectorAll(BACKDROP_CONTENT_SELECTOR));
  }

  collectVisibleGlassTargets(fgRoot) {
    const raw = this.cachedGlassEls;
    const items = [];
    const seen = new Set();
    const W = this.W;
    const H = this.H;

    const shipPanelEl = document.querySelector('.oo-ship-panel');
    let shipPanelRect = null;
    if (shipPanelEl && !isEffectivelyHidden(shipPanelEl)) {
      const sr = shipPanelEl.getBoundingClientRect();
      if (sr.width >= 40 && sr.height >= 40 && sr.bottom > 0 && sr.top < H) {
        shipPanelRect = sr;
      }
    }

    for (let i = 0; i < raw.length; i++) {
      const el = raw[i];
      if (!el || !el.isConnected || seen.has(el)) continue;
      seen.add(el);
      if (el.closest('.hide-nav')) continue;
      if (el.closest('.oo-radial-item:not(.is-open)')) continue;
      if (el.closest('.no-webgl-glass, .native-lg-host, [data-glass-host], [data-glass-popup]')) continue;
      if (el !== shipPanelEl && el.closest('.oo-ship-panel')) continue;

      if (
        fgRoot &&
        !fgRoot.contains(el) &&
        !el.closest('.oo-ship-global-root') &&
        !el.closest('.ios-liquid-nav-container') &&
        !el.closest('.modal-overlay') &&
        !el.closest('.lq-morph-backdrop')
      ) {
        continue;
      }

      const rect = el.getBoundingClientRect();
      if (rect.width < 12 || rect.height < 12) continue;
      if (rect.right <= 0 || rect.left >= W || rect.bottom <= 0 || rect.top >= H) continue;

      if (
        shipPanelRect &&
        el !== shipPanelEl &&
        !el.closest('.oo-ship-global-root') &&
        rect.right >= shipPanelRect.left - 40 &&
        rect.left <= shipPanelRect.right + 40 &&
        rect.bottom >= shipPanelRect.top - 40 &&
        rect.top <= shipPanelRect.bottom + 40
      ) {
        continue;
      }

      if (isEffectivelyHidden(el)) continue;
      const cs = window.getComputedStyle(el);

      let priority = 10;
      if (el.matches('.drive-menu-trigger-btn, .drive-menu-panel')) priority = 106;
      else if (el.matches('.ios-noti-card, .lg-preview-orb, .lg-preview-pill, .lq-morph-panel, .lq-slide-thumb')) priority = 105;
      else if (el.matches('.oo-ship-panel')) priority = 104;
      else if (el.matches('.lq-switch-knob, .lq-slider-thumb, .lq-morph-trigger, .lq-search-bar')) priority = 102;
      else if (el.matches('.oo-ship-orb, .store-title-glass-pill, .oo-native-glass-btn, .radial-circle-btn')) priority = 100;
      else if (el.matches('.bottom-input-pill, .bottom-btn, .tool-circle')) priority = 98;
      else if (el.matches('.liquid-pill, .liquid-circle')) priority = 94;
      else if (el.matches('.header-left-btn, .header-circle-btn, .header-icon-btn, .tg-right-capsule, .header-center-info, .oo-subpage-title-pill, .header-title-pill, .search-pill')) priority = 90;
      else if (el.matches('.unread-float-bar, .quick-sticker-chip, .at-sprite-suggest-bar, .adopt-sprite-pill, .preview-glass-btn, .red-packet-pill')) priority = 86;
      else if (el.matches('.premium-modal-box, .modal-card, .moment-modal-card, .forward-card, .context-menu, .chat-context-menu')) priority = 82;
      else if (el.matches('.csdh-chip, .add-friend-btn, .buy-btn, .lg-action-btn, .small-btn:not(.accept-btn):not(.reject-btn), .tg-action-btn, .edit-profile-btn, .action-circle-btn')) priority = 72;

      // 兼容单边圆角容器（如 oo飞船顶部抽屉 border-radius: 0 0 32px 32px），取四角最大有效圆角避免 SDF 误判为直角而产生 45° 折线
      const parseCornerRadius = (valStr) => {
        if (!valStr) return 0;
        if (valStr.includes('%')) return Math.min(rect.width, rect.height) * 0.5;
        return parseFloat(valStr) || 0;
      };
      const rawRadius = Math.max(
        parseCornerRadius(cs.borderTopLeftRadius),
        parseCornerRadius(cs.borderTopRightRadius),
        parseCornerRadius(cs.borderBottomRightRadius),
        parseCornerRadius(cs.borderBottomLeftRadius)
      );
      const radius = Math.min(rawRadius, rect.width * 0.5, rect.height * 0.5);

      items.push({ el, rect, radius, priority });
    }

    items.sort((a, b) => b.priority - a.priority);
    return items.slice(0, MAX_SHAPES);
  }

  // 绘制当前玻璃按钮后方的真实 DOM 背景图形 + PDF Canvas/图片 + 安全视频帧 + 精准文字
  drawDomBackdrop(targets, fgRoot) {
    const ctx = this.bgCtx;
    if (!ctx) return;
    const s = this.bgScale;
    const W = this.W;
    const H = this.H;
    const bw = this.bgCanvas.width;
    const bh = this.bgCanvas.height;

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const rootStyle = window.getComputedStyle(document.documentElement);
    let appBg = rootStyle.getPropertyValue('--app-bg').trim();
    if (!appBg) appBg = isDark ? '#121316' : '#f5f6f8';

    // 识别是否处于视频/文档沉浸页：使用默认纯白界面柔和底色，杜绝一进黑屏就把 oo飞船/按钮染成死黑球
    const isImmersiveOverlay = !!(
      fgRoot &&
      (fgRoot.classList.contains('immersive-bg') || fgRoot.classList.contains('iframe-preview-overlay'))
    );
    const safeDefaultLightBg = isDark ? '#1e2028' : '#f5f6f8';

    const pad = 96;
    const glassBoxes = targets.map((t) => ({
      l: t.rect.left - pad,
      t: t.rect.top - pad,
      r: t.rect.right + pad,
      b: t.rect.bottom + pad
    }));
    const boxCount = glassBoxes.length;

    const intersectsAnyGlass = (r) => {
      for (let k = 0; k < boxCount; k++) {
        const g = glassBoxes[k];
        if (r.right >= g.l && r.left <= g.r && r.bottom >= g.t && r.top <= g.b) {
          return true;
        }
      }
      return false;
    };

    this._hasLiveVideo = false;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // 完整铺底色：沉浸式视频/文档页默认先铺亮白通透底色（防黑球），有真实视频/PDF画面时会覆盖到上方
    ctx.fillStyle = isImmersiveOverlay ? safeDefaultLightBg : appBg;
    ctx.fillRect(0, 0, bw, bh);

    const drawPanelBackdrop = (pEl) => {
      const r = pEl.getBoundingClientRect();
      if (r.width < 40 || r.height < 40 || r.right <= 0 || r.left >= W || r.bottom <= 0 || r.top >= H) return;
      const cs = window.getComputedStyle(pEl);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return;
      const x = r.left * s;
      const y = r.top * s;
      const w = r.width * s;
      const h = r.height * s;
      const bg = parseBgColor(cs.backgroundColor);
      // 沉浸式黑底页跳过纯黑底板填充，避免跨域 iframe / 视频加载黑屏瞬间变黑球
      if (bg && !(isImmersiveOverlay && isPureBlackColor(bg))) {
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, w, h);
      }
      const bgImgStr = cs.backgroundImage || '';
      const bgImgMatch = bgImgStr.match(/url\(["']?([^"')]+)["']?\)/);
      if (bgImgMatch && bgImgMatch[1]) {
        const safeImg = this.getSafeCorsImage(bgImgMatch[1]);
        if (safeImg && safeImg.naturalWidth > 0 && safeImg.naturalHeight > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, w, h);
          ctx.clip();
          try {
            const imgRatio = safeImg.naturalWidth / safeImg.naturalHeight;
            const boxRatio = w / h;
            let dw = w, dh = h, dx = x, dy = y;
            if (imgRatio > boxRatio) {
              dw = h * imgRatio;
              dx = x - (dw - w) * 0.5;
            } else {
              dh = w / imgRatio;
              dy = y - (dh - h) * 0.5;
            }
            ctx.drawImage(safeImg, dx, dy, dw, dh);
          } catch (_) {}
          ctx.restore();
        }
      }
    };

    if (fgRoot) {
      drawPanelBackdrop(fgRoot);
    } else {
      const panels = document.querySelectorAll('.chat-list-panel, .desktop-only-chat, .chat-main-panel, .my-profile-desktop-card, .tg-profile-container, .xhs-discover-container, .sliding-overlay, .global-profile-overlay');
      for (let i = 0; i < panels.length; i++) {
        drawPanelBackdrop(panels[i]);
      }
    }

    // === 第一阶段：按 DOM 顺序绘制背景卡片、色块、图片、PDF Canvas、实时视频帧 ===
    const nodes = this.cachedBackdropEls;
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (!el || !el.isConnected) continue;
      if (el.closest('.oo-ship-anchor')) continue;
      if (fgRoot && !fgRoot.contains(el)) continue;
      if (el.closest(GLASS_SELECTOR) && !el.closest('.no-webgl-glass')) continue;

      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.right <= 0 || r.left >= W || r.bottom <= 0 || r.top >= H) continue;
      if (!intersectsAnyGlass(r)) continue;

      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) continue;

      const x = r.left * s;
      const y = r.top * s;
      const w = r.width * s;
      const h = r.height * s;
      const rawRad = parseFloat(cs.borderTopLeftRadius) || 0;
      const rad = cs.borderTopLeftRadius.includes('%')
        ? Math.min(w, h) * 0.5
        : Math.min(rawRad * s, w * 0.5, h * 0.5);

      // 1. 实时视频帧（支持小红书沉浸视频与网盘视频实时折射；黑屏首帧或跨域则自动跳过保持明亮通透玻璃）
      if (el.tagName === 'VIDEO') {
        const probe = this.checkVideoSafeAndNonBlack(el);
        if (probe.readable && !probe.isBlack) {
          if (!el.paused && !el.ended) {
            this._hasLiveVideo = true;
          }
          ctx.save();
          drawRoundedRectPath(ctx, x, y, w, h, rad);
          ctx.clip();
          try {
            const fit = cs.objectFit;
            const vRatio = el.videoWidth / Math.max(1, el.videoHeight);
            const boxRatio = w / Math.max(1, h);
            let dw = w, dh = h, dx = x, dy = y;
            if (fit === 'contain') {
              if (vRatio > boxRatio) {
                dh = w / vRatio;
                dy = y + (h - dh) * 0.5;
              } else {
                dw = h * vRatio;
                dx = x + (w - dw) * 0.5;
              }
            } else if (fit === 'cover') {
              if (vRatio > boxRatio) {
                dw = h * vRatio;
                dx = x - (dw - w) * 0.5;
              } else {
                dh = w / vRatio;
                dy = y - (dh - h) * 0.5;
              }
            }
            ctx.drawImage(el, dx, dy, dw, dh);
          } catch (_) {}
          ctx.restore();
        }
        continue;
      }

      // 2. 同源 PDF Canvas 实时渲染（PdfViewer.vue）
      if (el.tagName === 'CANVAS') {
        if (el.width > 0 && el.height > 0 && !el.classList.contains('lg-webgl-slot')) {
          ctx.save();
          drawRoundedRectPath(ctx, x, y, w, h, rad);
          ctx.clip();
          try {
            ctx.drawImage(el, x, y, w, h);
          } catch (_) {}
          ctx.restore();
        }
        continue;
      }

      // 3. 图片绘制（含云端 PDF 按页图、视频封面、个人主页照片、聊天图）
      if (el.tagName === 'IMG') {
        const src = el.currentSrc || el.src || '';
        let imgToDraw = null;
        if (isDirectlySafeSameOriginUrl(src) && el.complete && el.naturalWidth > 0) {
          imgToDraw = el;
        } else {
          imgToDraw = this.getSafeCorsImage(src);
        }

        if (!imgToDraw && isImmersiveOverlay) {
          // 沉浸页图片未就绪时跳过灰黑占位，保持纯白通透玻璃底板
          continue;
        }

        ctx.save();
        drawRoundedRectPath(ctx, x, y, w, h, rad);
        if (imgToDraw) {
          ctx.clip();
          try {
            const fit = cs.objectFit;
            const imgRatio = imgToDraw.naturalWidth / Math.max(1, imgToDraw.naturalHeight);
            const boxRatio = w / Math.max(1, h);
            let dw = w, dh = h, dx = x, dy = y;
            if (fit === 'cover') {
              if (imgRatio > boxRatio) {
                dw = h * imgRatio;
                dx = x - (dw - w) * 0.5;
              } else {
                dh = w / imgRatio;
                dy = y - (dh - h) * 0.5;
              }
            } else if (fit === 'contain') {
              if (imgRatio > boxRatio) {
                dh = w / imgRatio;
                dy = y + (h - dh) * 0.5;
              } else {
                dw = h * imgRatio;
                dx = x + (w - dw) * 0.5;
              }
            }
            ctx.drawImage(imgToDraw, dx, dy, dw, dh);
          } catch (_) {}
        } else {
          ctx.fillStyle = isDark ? '#27272a' : '#e5e7eb';
          ctx.fill();
        }
        ctx.restore();
        continue;
      }

      // 4. 卡片/气泡/开关/圆点底色、渐变与安全背景图
      const bgCol = parseBgColor(cs.backgroundColor);
      const bgImgStr = cs.backgroundImage || '';
      const bgImgMatch = bgImgStr.match(/url\(["']?([^"')]+)["']?\)/);
      const hasGrad = bgImgStr.includes('linear-gradient');

      if (bgCol || bgImgMatch || hasGrad) {
        if (isImmersiveOverlay && bgCol && isPureBlackColor(bgCol) && !bgImgMatch && !hasGrad) {
          continue;
        }
        ctx.save();
        const op = parseFloat(cs.opacity);
        if (!Number.isNaN(op) && op < 0.99) ctx.globalAlpha = op;
        drawRoundedRectPath(ctx, x, y, w, h, rad);
        if (bgCol && !(isImmersiveOverlay && isPureBlackColor(bgCol))) {
          ctx.fillStyle = bgCol;
          ctx.fill();
        }
        if (hasGrad) {
          const grad = createApproxGradient(ctx, bgImgStr, x, y, w, h);
          if (grad) {
            ctx.fillStyle = grad;
            ctx.fill();
          }
        }
        if (bgImgMatch && bgImgMatch[1]) {
          const safeBgImg = this.getSafeCorsImage(bgImgMatch[1]);
          if (safeBgImg) {
            ctx.clip();
            try {
              const imgRatio = safeBgImg.naturalWidth / Math.max(1, safeBgImg.naturalHeight);
              const boxRatio = w / Math.max(1, h);
              let dw = w, dh = h, dx = x, dy = y;
              if (imgRatio > boxRatio) {
                dw = h * imgRatio;
                dx = x - (dw - w) * 0.5;
              } else {
                dh = w / imgRatio;
                dy = y - (dh - h) * 0.5;
              }
              ctx.drawImage(safeBgImg, dx, dy, dw, dh);
            } catch (_) {}
          }
        }
        ctx.restore();
      }
    }

    // === 第二阶段：像素级真实文字精准绘制（上限收敛至 90，确保单帧 < 1.2ms） ===
    this.drawVisibleTextNodes(ctx, fgRoot, intersectsAnyGlass, s, W, H);

    ctx.restore();
  }

  drawVisibleTextNodes(ctx, fgRoot, intersectsAnyGlass, s, W, H) {
    const scanRoot = fgRoot || document.getElementById('app') || document.body;
    if (!scanRoot) return;
    const range = this._textRange || (this._textRange = document.createRange());

    const styleCache = new Map();
    const walker = document.createTreeWalker(scanRoot, NodeFilter.SHOW_TEXT);

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    let node;
    let drawnCount = 0;
    const MAX_TEXT_NODES_PER_FRAME = this.isMobileDevice ? 85 : 120;

    while ((node = walker.nextNode())) {
      const raw = node.nodeValue;
      if (!raw || !raw.trim()) continue;

      const parent = node.parentElement;
      if (!parent || SKIP_TEXT_TAGS.has(parent.tagName)) continue;

      let meta = styleCache.get(parent);
      if (meta === undefined) {
        const inGlass = parent.closest(GLASS_SELECTOR);
        const inShipUi = parent.closest('.oo-ship-anchor');
        if ((inGlass && !inGlass.closest('.no-webgl-glass')) || inShipUi) {
          meta = null;
        } else {
          const pr = parent.getBoundingClientRect();
          if (
            pr.width < 1 ||
            pr.height < 1 ||
            pr.right <= 0 ||
            pr.left >= W ||
            pr.bottom <= 0 ||
            pr.top >= H ||
            !intersectsAnyGlass(pr)
          ) {
            meta = null;
          } else if (isEffectivelyHidden(parent)) {
            meta = null;
          } else {
            const clip = computeTextClipRect(parent, scanRoot, W, H);
            if (!clip || !intersectsAnyGlass(clip)) {
              meta = null;
            } else {
              const cs = window.getComputedStyle(parent);
              const op = parseFloat(cs.opacity || '1');
              const fontSize = Math.max(9, parseFloat(cs.fontSize) || 14);
              const fontWeight = cs.fontWeight || '400';
              const fontFamily = cs.fontFamily || '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
              meta = {
                font: `${fontWeight} ${(fontSize * s).toFixed(2)}px ${fontFamily}`,
                color: cs.color || '#111827',
                opacity: op,
                clip
              };
            }
          }
        }
        styleCache.set(parent, meta);
      }

      if (!meta) continue;

      let rects;
      try {
        range.selectNodeContents(node);
        rects = range.getClientRects();
      } catch (_) {
        continue;
      }
      if (!rects || rects.length === 0) continue;

      const clip = meta.clip;
      const validRects = [];
      let rawLineCount = 0;
      let anyHit = false;
      for (let ri = 0; ri < rects.length; ri++) {
        const lr = rects[ri];
        if (lr.width < 1 || lr.height < 1) continue;
        rawLineCount++;
        const midY = (lr.top + lr.bottom) * 0.5;
        if (
          midY < clip.top ||
          midY > clip.bottom ||
          lr.right <= clip.left ||
          lr.left >= clip.right ||
          lr.right <= 0 ||
          lr.left >= W ||
          lr.bottom <= 0 ||
          lr.top >= H
        ) {
          continue;
        }
        validRects.push(lr);
        if (!anyHit && intersectsAnyGlass(lr)) anyHit = true;
      }
      if (!anyHit || validRects.length === 0) continue;

      if (clip.lineClamp > 0 && validRects.length > clip.lineClamp) {
        validRects.length = clip.lineClamp;
      }

      const text = raw.replace(/\s+/g, ' ').trim();
      if (!text) continue;

      const wasClamped = validRects.length < rawLineCount || (clip.lineClamp > 0 && rawLineCount > clip.lineClamp);

      ctx.save();
      if (clip.hasClip) {
        ctx.beginPath();
        ctx.rect(
          clip.left * s,
          clip.top * s,
          Math.max(0, (clip.right - clip.left) * s),
          Math.max(0, (clip.bottom - clip.top) * s)
        );
        ctx.clip();
      }
      ctx.font = meta.font;
      ctx.fillStyle = meta.color;
      ctx.globalAlpha = meta.opacity;

      const lines = splitTextForLines(
        ctx,
        text,
        validRects,
        s,
        wasClamped || clip.textOverflowEllipsis,
        clip.right
      );
      const count = Math.min(lines.length, validRects.length);
      for (let li = 0; li < count; li++) {
        const lr = validRects[li];
        if (!intersectsAnyGlass(lr)) continue;
        ctx.fillText(lines[li], lr.left * s, (lr.top + lr.height * 0.52) * s);
      }
      ctx.restore();

      drawnCount++;
      if (drawnCount >= MAX_TEXT_NODES_PER_FRAME) break;
    }

    ctx.restore();
  }

  ensureSlotContext(el) {
    if (el.__lgSlot && el.__lgSlot.isConnected && el.__lgSlotCtx) {
      return { slot: el.__lgSlot, ctx: el.__lgSlotCtx };
    }
    if (window.getComputedStyle(el).position === 'static') {
      el.style.position = 'relative';
    }
    let slot = el.querySelector(':scope > canvas.lg-webgl-slot');
    if (!slot) {
      slot = document.createElement('canvas');
      slot.className = 'lg-webgl-slot';
      slot.setAttribute('aria-hidden', 'true');
      el.insertBefore(slot, el.firstChild);
    }
    const ctx = slot.getContext('2d');
    if (ctx) ctx.imageSmoothingEnabled = false;
    el.__lgSlot = slot;
    el.__lgSlotCtx = ctx;
    return { slot, ctx };
  }

  renderFrame(now) {
    const gl = this.gl;
    if (!gl || !this.prog) return false;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    // 丝滑指针阻尼插值
    const lerp = Math.min(1, dt * 12);
    const pdx = this.pointerTargetX - this.pointerX;
    const pdy = this.pointerTargetY - this.pointerY;
    const pointerMoving = Math.abs(pdx) > 0.002 || Math.abs(pdy) > 0.002;
    this.pointerX += pdx * lerp;
    this.pointerY += pdy * lerp;

    if (this.targetsDirty || now - this.lastTargetScan > 380) {
      this.rescanCachedNodes(now);
    }

    const fgRoot = this.getActiveForegroundRoot();
    if (fgRoot !== this.lastFgRoot) {
      this.lastFgRoot = fgRoot;
      this.rescanCachedNodes(now);
      this.bgDirty = true;
    }
    const targets = this.collectVisibleGlassTargets(fgRoot);
    if (targets.length === 0) return false;

    const count = targets.length;
    const dpr = this.DPR;
    const shapesArr = this.shapesBuf;
    const radiiArr = this.radiiBuf;

    let geoSig = `${count}|${fgRoot ? fgRoot.className : ''}`;
    let minX = this.glCanvas.width;
    let minY = this.glCanvas.height;
    let maxX = 0;
    let maxY = 0;

    for (let i = 0; i < count; i++) {
      const { rect, radius } = targets[i];
      const cx = (rect.left + rect.width * 0.5) * dpr;
      const cy = (rect.top + rect.height * 0.5) * dpr;
      const hw = rect.width * 0.5 * dpr;
      const hh = rect.height * 0.5 * dpr;
      shapesArr[i * 4] = cx;
      shapesArr[i * 4 + 1] = cy;
      shapesArr[i * 4 + 2] = hw;
      shapesArr[i * 4 + 3] = hh;
      radiiArr[i] = radius * dpr;
      geoSig += `;${Math.round(cx)},${Math.round(cy)},${Math.round(hw)},${Math.round(hh)}`;

      const x0 = Math.floor(rect.left * dpr) - 4;
      const y0 = Math.floor(rect.top * dpr) - 4;
      const x1 = Math.ceil(rect.right * dpr) + 4;
      const y1 = Math.ceil(rect.bottom * dpr) + 4;
      if (x0 < minX) minX = x0;
      if (y0 < minY) minY = y0;
      if (x1 > maxX) maxX = x1;
      if (y1 > maxY) maxY = y1;
    }

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark' ? 1.0 : 0.0;
    const cfg = globalSettings.liquidGlass || DEFAULT_LIQUID_GLASS;
    const cfgSig = `${isDark}|${cfg.zoom}|${cfg.bevelRatio}|${cfg.refract}|${cfg.reflect}|${cfg.disp}|${cfg.blur}|${cfg.smooth}`;

    const geoChanged = geoSig !== this.lastGeometrySig;
    const cfgChanged = cfgSig !== this.lastConfigSig;
    const isActiveWindow = now < this.activeUntil;
    this.lastGeometrySig = geoSig;
    this.lastConfigSig = cfgSig;

    // 全时实时折射渲染：按用户刷新率档位平滑调度背景采样，滚动与交互期保持 100% 实时液态折射
    const fpsMode = String(globalSettings.refreshRateMode || '120');
    const targetInterval = fpsMode === '120' ? 16 : (fpsMode === '60' ? 24 : 38);
    const bgInterval = this._hasLiveVideo ? Math.max(33, targetInterval) : targetInterval;
    const needVideoTick = this._hasLiveVideo && (now - this._lastVideoFrameAt >= bgInterval);
    const needBgRefresh =
      this.bgDirty ||
      cfgChanged ||
      needVideoTick ||
      ((isActiveWindow || geoChanged) && now - this.lastBgDraw >= bgInterval);

    // 若既无几何变更、无配置变更、无指针移动、无背景刷新，则本帧完全跳过 GPU 绘制与回读！
    if (!needBgRefresh && !geoChanged && !cfgChanged && !pointerMoving) {
      return isActiveWindow || this._hasLiveVideo;
    }

    if (needBgRefresh) {
      this.drawDomBackdrop(targets, fgRoot);
      try {
        gl.bindTexture(gl.TEXTURE_2D, this.bgTex);
        if (!this.texAllocated) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.bgCanvas);
          this.texAllocated = true;
        } else {
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.bgCanvas);
        }
      } catch (texErr) {
        console.warn('[LiquidGlassWebGL] recover bgCanvas:', texErr?.message || texErr);
        this.recreateBgCanvas();
      }
      this.lastBgDraw = now;
      if (this._hasLiveVideo) this._lastVideoFrameAt = now;
      this.bgDirty = false;
    }

    // 硬件 Scissor 仅着色玻璃覆盖包围盒，大幅节省移动端 GPU 发热
    const glW = this.glCanvas.width;
    const glH = this.glCanvas.height;
    const scX = Math.max(0, Math.min(glW - 1, minX));
    const scRight = Math.max(scX + 1, Math.min(glW, maxX));
    const scTop = Math.max(0, Math.min(glH - 1, minY));
    const scBottom = Math.max(scTop + 1, Math.min(glH, maxY));
    const scW = scRight - scX;
    const scH = scBottom - scTop;
    const scYGl = glH - scBottom;

    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(scX, scYGl, scW, scH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniform2f(this.U.uRes, glW, glH);
    gl.uniform1f(this.U.uDpr, dpr);
    gl.uniform1f(this.U.uTime, now * 0.001);
    gl.uniform2f(this.U.uPointer, this.pointerX, this.pointerY);
    gl.uniform1i(this.U.uCount, count);
    gl.uniform4fv(this.U.uShapes, shapesArr);
    gl.uniform1fv(this.U.uRadii, radiiArr);
    gl.uniform1f(this.U.uIsDark, isDark);

    gl.uniform1f(this.U.uZoom, Number(cfg.zoom ?? DEFAULT_LIQUID_GLASS.zoom));
    gl.uniform1f(this.U.uBevelRatio, Number(cfg.bevelRatio ?? DEFAULT_LIQUID_GLASS.bevelRatio));
    gl.uniform1f(this.U.uRefract, Number(cfg.refract ?? DEFAULT_LIQUID_GLASS.refract));
    gl.uniform1f(this.U.uReflect, Number(cfg.reflect ?? DEFAULT_LIQUID_GLASS.reflect));
    gl.uniform1f(this.U.uDisp, Number(cfg.disp ?? DEFAULT_LIQUID_GLASS.disp));
    gl.uniform1f(this.U.uBlur, Number(cfg.blur ?? DEFAULT_LIQUID_GLASS.blur));
    gl.uniform1f(this.U.uSmooth, Number(cfg.smooth ?? DEFAULT_LIQUID_GLASS.smooth) * dpr);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.SCISSOR_TEST);

    // 批写：将 WebGL 结果拷入对应按钮的 Slot Canvas
    for (let i = 0; i < count; i++) {
      const { el, rect } = targets[i];
      const { slot, ctx: sctx } = this.ensureSlotContext(el);
      if (!sctx) continue;

      const dw = Math.max(1, Math.round(rect.width * dpr));
      const dh = Math.max(1, Math.round(rect.height * dpr));
      if (slot.width !== dw || slot.height !== dh) {
        slot.width = dw;
        slot.height = dh;
        sctx.imageSmoothingEnabled = false;
      }

      const sx = Math.max(0, Math.min(glW - 1, Math.round(rect.left * dpr)));
      const sy = Math.max(0, Math.min(glH - 1, Math.round(rect.top * dpr)));
      const sw = Math.max(1, Math.min(glW - sx, dw));
      const sh = Math.max(1, Math.min(glH - sy, dh));

      sctx.clearRect(0, 0, dw, dh);
      sctx.drawImage(this.glCanvas, sx, sy, sw, sh, 0, 0, dw, dh);
    }

    return isActiveWindow || geoChanged || pointerMoving || this._hasLiveVideo;
  }

  tick(now) {
    this.rafId = 0;
    if (!this.running || document.hidden || globalSettings.liquidGlass?.enabled === false) return;
    let shouldContinue = false;
    try {
      shouldContinue = !!this.renderFrame(now);
    } catch (err) {
      console.warn('[LiquidGlassWebGL] frame recovered:', err?.message || err);
    }
    // 关键节能：静止后彻底停止 rAF，实现 0% 后台 CPU/GPU 占用，终结 iOS 发烫
    if (shouldContinue && this.running && !document.hidden && globalSettings.liquidGlass?.enabled !== false) {
      this.rafId = requestAnimationFrame((t) => this.tick(t));
    }
  }

  destroy() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this._mutationThrottleTimer) {
      clearTimeout(this._mutationThrottleTimer);
      this._mutationThrottleTimer = 0;
    }
    this.boundListeners.forEach((off) => { try { off(); } catch (_) {} });
    this.boundListeners = [];
    if (this.mutationObserver) {
      try { this.mutationObserver.disconnect(); } catch (_) {}
      this.mutationObserver = null;
    }
    document.documentElement.classList.remove('lg-webgl-active');
  }
}

let singletonEngine = null;

export function startLiquidGlassEngine() {
  if (singletonEngine) return singletonEngine;
  const eng = new LiquidGlassWebGLEngine();
  if (eng.init()) {
    singletonEngine = eng;
    if (typeof window !== 'undefined') {
      window.__ooLiquidGlass = eng;
    }
  }
  return singletonEngine;
}

export function stopLiquidGlassEngine() {
  if (singletonEngine) {
    singletonEngine.destroy();
    singletonEngine = null;
  }
}
