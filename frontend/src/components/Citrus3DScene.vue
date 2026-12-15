<template>
  <div ref="containerRef" class="citrus-3d-stage" :class="{ 'is-dragging': isDragging }">
    <!-- WebGL 不可用时的 2.5D 高颜值交互降级视图（保证老旧设备/无硬件加速浏览器 0 报错且同样可拖拽旋转） -->
    <div
      v-if="webglFallback"
      class="citrus-fallback-stage"
      @pointerdown="onFallbackDown"
      @pointermove="onFallbackMove"
      @pointerup="onFallbackUp"
      @pointercancel="onFallbackUp"
    >
      <div class="fallback-citrus" :style="{ transform: `perspective(700px) rotateX(${fbRotX}deg) rotateY(${fbRotY}deg)` }">
        <div class="fb-leaf leaf-main"></div>
        <div class="fb-leaf leaf-sub"></div>
        <div class="fb-stem"></div>
        <div class="fb-calyx"></div>
        <div class="fb-neck"></div>
        <div class="fb-body">
          <div class="fb-highlight"></div>
        </div>
      </div>
      <div class="fb-shadow"></div>
    </div>

    <div class="drag-hint" :class="{ 'is-hidden': hasInteracted }">
      <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 12a9 9 0 0 1-9 9m9-9a9 9 0 0 0-9-9m9 9H3m9 9a9 9 0 0 1-9-9m9 9c1.66 0 3-4.03 3-9s-1.34-9-3-9m0 18c-1.66 0-3-4.03-3-9s1.34-9 3-9"></path>
      </svg>
      <span>拖动旋转查看 3D 耙耙柑</span>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const containerRef = ref(null);
const isDragging = ref(false);
const hasInteracted = ref(false);
const webglFallback = ref(false);
const fbRotX = ref(-6);
const fbRotY = ref(12);
let fbStartX = 0;
let fbStartY = 0;
let fbOriginX = -6;
let fbOriginY = 12;

const onFallbackDown = (e) => {
  isDragging.value = true;
  hasInteracted.value = true;
  fbStartX = e.clientX;
  fbStartY = e.clientY;
  fbOriginX = fbRotX.value;
  fbOriginY = fbRotY.value;
  try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
};
const onFallbackMove = (e) => {
  if (!isDragging.value) return;
  fbRotY.value = Math.max(-42, Math.min(42, fbOriginY + (e.clientX - fbStartX) * 0.25));
  fbRotX.value = Math.max(-30, Math.min(30, fbOriginX - (e.clientY - fbStartY) * 0.2));
};
const onFallbackUp = () => {
  isDragging.value = false;
};

let renderer = null;
let scene = null;
let camera = null;
let controls = null;
let rafId = 0;
let resizeObserver = null;
const disposables = [];

// 程序化生成春见耙耙柑果皮贴图（色彩渐变 + 真实柑橘油胞凹凸纹理）
function createCitrusPeelTextures() {
  const size = 512;

  // 1. 颜色漫反射贴图
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  // 纵向自然渐变：顶部微带果蒂青暖色，中段饱满熟橙，底部略深润橘红
  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#f8a52a');
  grad.addColorStop(0.14, '#ff8e1a');
  grad.addColorStop(0.55, '#ff7710');
  grad.addColorStop(0.88, '#f4650c');
  grad.addColorStop(1.0, '#e45608');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  // 添加轻微自然色斑，让果皮更真实温润
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 6 + Math.random() * 22;
    const isWarm = Math.random() > 0.45;
    cCtx.fillStyle = isWarm ? 'rgba(255, 196, 86, 0.055)' : 'rgba(218, 72, 6, 0.045)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  // 2. 凹凸与粗糙度贴图（耙耙柑特有的细腻柑橘油胞颗粒）
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = '#9a9a9a';
  bCtx.fillRect(0, 0, size, size);

  // 柔和起伏的大肌理
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 4 + Math.random() * 11;
    const lum = Math.random() > 0.5 ? 175 : 132;
    bCtx.fillStyle = `rgba(${lum},${lum},${lum},0.16)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // 密集细腻油胞凹点（避免两极拉伸过重，在赤道及中段更清晰）
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const poleFactor = Math.sin((y / size) * Math.PI);
    const radius = (0.7 + Math.random() * 1.35) * (0.45 + 0.55 * poleFactor);
    const dimple = bCtx.createRadialGradient(x, y, 0, x, y, radius);
    dimple.addColorStop(0, 'rgba(42,42,42,0.75)');
    dimple.addColorStop(0.65, 'rgba(130,130,130,0.35)');
    dimple.addColorStop(1, 'rgba(185,185,185,0)');
    bCtx.fillStyle = dimple;
    bCtx.beginPath();
    bCtx.arc(x, y, radius, 0, Math.PI * 2);
    bCtx.fill();

    // 在颜色图上叠加极淡的油胞微光点
    if (i % 3 === 0) {
      cCtx.fillStyle = 'rgba(205, 76, 4, 0.14)';
      cCtx.beginPath();
      cCtx.arc(x, y, radius * 0.72, 0, Math.PI * 2);
      cCtx.fill();
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.ClampToEdgeWrapping;
  colorMap.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = 4;

  disposables.push(colorMap, bumpMap);
  return { colorMap, bumpMap };
}

// 程序化生成带清晰叶脉的橘叶纹理
function createLeafTexture() {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, '#2c6e2f');
  grad.addColorStop(0.5, '#3b8c38');
  grad.addColorStop(1, '#58ad45');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // 主叶脉
  ctx.strokeStyle = 'rgba(170, 224, 120, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w / 2, h);
  ctx.lineTo(w / 2, 18);
  ctx.stroke();

  // 羽状侧叶脉
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = 'rgba(170, 224, 120, 0.36)';
  for (let i = 1; i <= 9; i++) {
    const y = h - i * 48;
    const spread = 85 * Math.sin((i / 10) * Math.PI);
    ctx.beginPath();
    ctx.moveTo(w / 2, y);
    ctx.quadraticCurveTo(w / 2 - spread * 0.55, y - 16, w / 2 - spread, y - 34);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w / 2, y);
    ctx.quadraticCurveTo(w / 2 + spread * 0.55, y - 16, w / 2 + spread, y - 34);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

// 构建弯曲立体的橘叶几何体
function createCurvedLeafGeometry(length = 1.05, maxWidth = 0.44) {
  const segX = 14;
  const segY = 24;
  const geo = new THREE.PlaneGeometry(maxWidth, length, segX, segY);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    // t: 0(叶柄端) -> 1(叶尖端)
    const t = (py + length / 2) / length;
    // 轮廓宽度曲线：饱满卵圆并收尖
    const widthProfile = Math.sin(Math.pow(t, 0.78) * Math.PI) * (1 - 0.12 * t);
    const nx = px * widthProfile;

    // 纵向优雅下垂弧度 + 中脉微凹的立体 V 型折痕
    const archZ = Math.sin(t * Math.PI) * 0.16 - t * t * 0.24;
    const midribLift = Math.abs(nx / (maxWidth * 0.5 + 0.0001)) * 0.065;

    pos.setXYZ(i, nx, t * length, archZ + midribLift);
  }
  geo.computeVertexNormals();
  disposables.push(geo);
  return geo;
}

// 构建春见耙耙柑（橘子）完整 3D 模型组
function buildBabaGanModel() {
  const citrusGroup = new THREE.Group();
  const { colorMap, bumpMap } = createCitrusPeelTextures();
  const leafTex = createLeafTexture();

  // 1. 耙耙柑果身：扁圆饱满 + 顶部招牌微凸“春见果蒂颈” + 轻微 10 瓣自然肌理
  const bodyGeo = new THREE.SphereGeometry(1.18, 96, 72);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const len = Math.sqrt(x * x + y * y + z * z) || 1;
    const ny = y / len; // -1(底) ~ +1(顶)
    const angle = Math.atan2(z, x);
    const radial = Math.sqrt(x * x + z * z);

    // 扁圆比例（宽大饱满，像真实春见耙耙柑）
    let scaleXZ = 1.07;
    let scaleY = 0.89;

    // 底部略微扁平微凹，放桌上稳当自然
    if (ny < -0.58) {
      const botFactor = (-ny - 0.58) / 0.42;
      scaleY -= botFactor * 0.095;
    }

    // 顶部经典春见耙耙柑“小鼓包/颈部隆起”
    let neckLift = 0;
    if (ny > 0.68) {
      const topFactor = (ny - 0.68) / 0.32;
      // 柔和的钟形微凸起 + 轻微收腰
      neckLift = Math.pow(topFactor, 1.55) * 0.17;
      scaleXZ -= Math.sin(topFactor * Math.PI) * 0.075;
    }

    // 顶部围绕果蒂的细微褶皱 + 果身极柔和的橘瓣起伏
    const lobeWave = Math.cos(angle * 10) * 0.011 * Math.pow(1 - Math.abs(ny), 0.7);
    const neckPucker = ny > 0.65 ? Math.cos(angle * 12) * 0.014 * ((ny - 0.65) / 0.35) : 0;

    const finalRadialScale = scaleXZ + lobeWave + neckPucker;
    x = x * finalRadialScale;
    z = z * finalRadialScale;
    y = y * scaleY + neckLift;

    // 极底端中心做一点点果脐凹陷
    if (ny < -0.92 && radial < 0.45) {
      y += (0.45 - radial) * 0.06;
    }

    pos.setXYZ(i, x, y, z);
  }
  bodyGeo.computeVertexNormals();
  disposables.push(bodyGeo);

  const peelMat = new THREE.MeshPhysicalMaterial({
    map: colorMap,
    bumpMap,
    bumpScale: 0.032,
    roughness: 0.44,
    metalness: 0.0,
    clearcoat: 0.24,
    clearcoatRoughness: 0.42,
    sheen: 0.18,
    sheenColor: new THREE.Color('#ffbe6b'),
    sheenRoughness: 0.7
  });
  disposables.push(peelMat);

  const fruitMesh = new THREE.Mesh(bodyGeo, peelMat);
  fruitMesh.castShadow = true;
  fruitMesh.receiveShadow = true;
  citrusGroup.add(fruitMesh);

  // 2. 顶部果蒂底座（星形 5 瓣嫩绿萼片）
  const calyxGroup = new THREE.Group();
  calyxGroup.position.set(0, 1.21, 0);
  citrusGroup.add(calyxGroup);

  const calyxMat = new THREE.MeshStandardMaterial({
    color: 0x4b8b3b,
    roughness: 0.58,
    metalness: 0.02
  });
  disposables.push(calyxMat);

  // 中央花托圆盘
  const calyxCoreGeo = new THREE.CylinderGeometry(0.11, 0.15, 0.07, 16);
  disposables.push(calyxCoreGeo);
  const calyxCore = new THREE.Mesh(calyxCoreGeo, calyxMat);
  calyxCore.castShadow = true;
  calyxGroup.add(calyxCore);

  // 5 瓣星形萼片紧贴果顶
  const sepalGeo = new THREE.ConeGeometry(0.085, 0.22, 6);
  sepalGeo.scale(1.0, 1.0, 0.34);
  disposables.push(sepalGeo);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.35;
    const sepal = new THREE.Mesh(sepalGeo, calyxMat);
    sepal.position.set(Math.cos(a) * 0.145, -0.02, Math.sin(a) * 0.145);
    sepal.rotation.y = -a + Math.PI / 2;
    sepal.rotation.x = 1.24;
    sepal.castShadow = true;
    calyxGroup.add(sepal);
  }

  // 3. 优雅微弯短果梗
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.01, 0),
    new THREE.Vector3(0.02, 0.16, 0.01),
    new THREE.Vector3(0.07, 0.34, -0.02),
    new THREE.Vector3(0.11, 0.44, -0.04)
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 16, 0.046, 10, false);
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x5c7c32,
    roughness: 0.68
  });
  disposables.push(stemGeo, stemMat);
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  stemMesh.castShadow = true;
  calyxGroup.add(stemMesh);

  // 果梗顶端微切面
  const stemTipGeo = new THREE.SphereGeometry(0.045, 10, 10);
  const stemTipMat = new THREE.MeshStandardMaterial({ color: 0x9aa96c, roughness: 0.8 });
  disposables.push(stemTipGeo, stemTipMat);
  const stemTip = new THREE.Mesh(stemTipGeo, stemTipMat);
  stemTip.position.set(0.11, 0.44, -0.04);
  calyxGroup.add(stemTip);

  // 4. 一大一小两片立体新鲜绿叶（挂在果梗两侧，随旋转闪耀自然清脆光泽）
  const leafMat = new THREE.MeshPhysicalMaterial({
    map: leafTex,
    roughness: 0.36,
    metalness: 0.0,
    clearcoat: 0.25,
    clearcoatRoughness: 0.45,
    side: THREE.DoubleSide
  });
  disposables.push(leafMat);

  const mainLeafGeo = createCurvedLeafGeometry(1.06, 0.48);
  const mainLeaf = new THREE.Mesh(mainLeafGeo, leafMat);
  mainLeaf.position.set(0.05, 0.24, -0.01);
  mainLeaf.rotation.set(0.55, 0.35, -1.06);
  mainLeaf.castShadow = true;
  calyxGroup.add(mainLeaf);

  const subLeafGeo = createCurvedLeafGeometry(0.72, 0.34);
  const subLeaf = new THREE.Mesh(subLeafGeo, leafMat);
  subLeaf.position.set(0.01, 0.20, 0.02);
  subLeaf.rotation.set(-0.42, -2.55, -0.92);
  subLeaf.castShadow = true;
  calyxGroup.add(subLeaf);

  return { citrusGroup, calyxGroup };
}

onMounted(() => {
  const container = containerRef.value;
  if (!container) return;

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  // 预先检测 WebGL 可用性并包裹在 try/catch 中，防止低配/无硬件加速设备抛错
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
    if (!gl) {
      webglFallback.value = true;
      return;
    }

    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    // 根据画布比例自适应相机距离，确保顶部嫩叶与果蒂完整通透、永不顶头被裁切
    const isCompactViewport = width <= 860 || height < 440;
    camera.position.set(0.26, isCompactViewport ? 1.45 : 1.35, isCompactViewport ? 5.25 : 4.75);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);
  } catch (_) {
    renderer = null;
    scene = null;
    camera = null;
    webglFallback.value = true;
    return;
  }

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.minDistance = 3.4;
  controls.maxDistance = 7.4;
  controls.target.set(0, 0.28, 0);

  controls.addEventListener('start', () => {
    isDragging.value = true;
    hasInteracted.value = true;
  });
  controls.addEventListener('end', () => {
    isDragging.value = false;
  });

  // 柔和棚拍三点光（延续 3d模型.html 的温暖 Spline 高级棚拍质感）
  const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0xffd2a6, 1.15);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.75);
  keyLight.position.set(4.2, 6.2, 4.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 20;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffb56b, 0.85);
  rimLight.position.set(-4.5, 2.2, -3.5);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0xfff1dc, 0.55, 16);
  fillLight.position.set(-2.5, -1.2, 3.8);
  scene.add(fillLight);

  // 组装耙耙柑
  const { citrusGroup, calyxGroup } = buildBabaGanModel();
  citrusGroup.position.set(0, 0.08, 0);
  citrusGroup.rotation.z = -0.08;
  scene.add(citrusGroup);

  // 柔和地面投影
  const groundGeo = new THREE.PlaneGeometry(12, 12);
  const groundMat = new THREE.ShadowMaterial({ opacity: 0.14 });
  disposables.push(groundGeo, groundMat);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.16;
  ground.receiveShadow = true;
  scene.add(ground);

  const clock = new THREE.Clock();
  const animate = () => {
    rafId = requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    // 轻柔呼吸悬浮与优雅慢速自转（拖拽时暂停自转，完全跟手）
    citrusGroup.position.y = 0.08 + Math.sin(t * 1.65) * 0.065;
    if (!isDragging.value) {
      citrusGroup.rotation.y += 0.0042;
    }
    calyxGroup.rotation.z = Math.sin(t * 2.1) * 0.025;

    controls.update();
    renderer.render(scene, camera);
  };
  animate();

  const handleResize = () => {
    if (!container || !renderer || !camera) return;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.fov = (w / h) < 1.05 ? 45 : 40;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
  }
  window.addEventListener('resize', handleResize);
  container.__citrusCleanupResize = () => window.removeEventListener('resize', handleResize);
});

onUnmounted(() => {
  if (rafId) cancelAnimationFrame(rafId);
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  if (containerRef.value?.__citrusCleanupResize) {
    containerRef.value.__citrusCleanupResize();
  }
  if (controls) {
    controls.dispose();
    controls = null;
  }
  disposables.forEach((item) => {
    try { item.dispose(); } catch (_) {}
  });
  disposables.length = 0;
  if (renderer) {
    try {
      renderer.dispose();
      renderer.domElement?.remove();
    } catch (_) {}
    renderer = null;
  }
  scene = null;
  camera = null;
});
</script>

<style scoped>
.citrus-3d-stage {
  position: relative;
  width: 100%;
  height: 100%;
  cursor: grab;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.citrus-3d-stage.is-dragging {
  cursor: grabbing;
}

.citrus-3d-stage :deep(canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
  outline: none;
}

.drag-hint {
  position: absolute;
  bottom: 34px;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 138, 36, 0.18);
  color: #8c5a2b;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.2px;
  pointer-events: none;
  box-shadow: 0 4px 16px rgba(201, 112, 24, 0.08);
  transition: opacity 0.45s ease, transform 0.45s ease;
}

.drag-hint.is-hidden {
  opacity: 0;
  transform: translateX(-50%) translateY(8px);
}

:global([data-theme="dark"]) .drag-hint {
  background: rgba(34, 34, 38, 0.72);
  border-color: rgba(255, 155, 66, 0.22);
  color: #e6b98c;
}

/* WebGL 降级 2.5D 春见耙耙柑 */
.citrus-fallback-stage {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: relative;
}
.fallback-citrus {
  position: relative;
  width: 178px;
  height: 162px;
  transition: transform 0.12s ease-out;
  animation: fbFloat 3.6s ease-in-out infinite;
}
@keyframes fbFloat {
  0%, 100% { translate: 0 0; }
  50% { translate: 0 -8px; }
}
.fb-body {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 178px;
  height: 148px;
  border-radius: 52% 48% 49% 51% / 48% 48% 52% 52%;
  background: radial-gradient(circle at 34% 28%, #ffbe5c 0%, #ff851b 42%, #ea5c08 84%, #c44304 100%);
  box-shadow: inset -14px -18px 28px rgba(154, 44, 0, 0.35), inset 10px 12px 20px rgba(255, 224, 156, 0.45), 0 18px 34px rgba(217, 98, 16, 0.24);
}
.fb-neck {
  position: absolute;
  top: 6px;
  left: 50%;
  transform: translateX(-50%);
  width: 56px;
  height: 26px;
  border-radius: 50% 50% 40% 40%;
  background: radial-gradient(circle at 40% 35%, #ffbd57, #f57e15 80%);
}
.fb-highlight {
  position: absolute;
  top: 22px;
  left: 32px;
  width: 44px;
  height: 26px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.28);
  filter: blur(4px);
  transform: rotate(-22deg);
}
.fb-calyx {
  position: absolute;
  top: 4px;
  left: 50%;
  transform: translateX(-50%);
  width: 24px;
  height: 11px;
  border-radius: 50%;
  background: #488537;
  z-index: 3;
}
.fb-stem {
  position: absolute;
  top: -12px;
  left: 50%;
  width: 6px;
  height: 22px;
  border-radius: 4px;
  background: #5b7b31;
  transform: translateX(-50%) rotate(10deg);
  z-index: 4;
}
.fb-leaf {
  position: absolute;
  top: -18px;
  background: linear-gradient(135deg, #62b84d, #2d7330);
  border-radius: 80% 0 80% 0;
  box-shadow: 0 4px 10px rgba(34, 88, 36, 0.25);
  z-index: 2;
}
.fb-leaf.leaf-main {
  left: 52%;
  width: 66px;
  height: 32px;
  transform: rotate(-16deg);
}
.fb-leaf.leaf-sub {
  right: 52%;
  top: -12px;
  width: 44px;
  height: 22px;
  transform: scaleX(-1) rotate(-26deg);
}
.fb-shadow {
  width: 126px;
  height: 18px;
  margin-top: 14px;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(120, 62, 16, 0.22) 0%, rgba(120, 62, 16, 0) 72%);
}
</style>
