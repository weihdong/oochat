<template>
  <div ref="containerRef" class="sprite-3d-root" :class="{ 'is-dragging': isDragging }" @click="triggerHappyHop">
    <!-- 无 WebGL 时的 2.5D 高颜值降级展示，确保全端 0 崩溃 -->
    <div v-if="webglFallback" class="sprite-fallback-box">
      <img :src="spriteMeta.badgeSvg" :alt="spriteMeta.name" class="sprite-fallback-img" :class="{ 'is-hopping': isHopping }" />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getSpriteMeta } from '../utils/spriteCatalog';

const props = defineProps({
  spriteId: { type: String, default: 'citrus_babe' },
  interactive: { type: Boolean, default: true },
  autoRotate: { type: Boolean, default: true },
  cameraZ: { type: Number, default: 4.35 }
});

const emit = defineEmits(['tap']);

const spriteMeta = computed(() => getSpriteMeta(props.spriteId));
const containerRef = ref(null);
const isDragging = ref(false);
const webglFallback = ref(false);
const isHopping = ref(false);

let renderer = null;
let scene = null;
let camera = null;
let controls = null;
let rafId = 0;
let resizeObserver = null;
let activeModelGroup = null;
let modelDisposables = [];
let hopTimer = 0;
let pointerDownPos = { x: 0, y: 0 };

const track = (obj) => {
  modelDisposables.push(obj);
  return obj;
};

// 辅助添加 Q 萌五官（亮晶晶豆豆眼 + 高光点 + 粉嫩腮红 + 笑嘴）
function addCuteFace(parent, { z = 1.02, y = 0.05, eyeSpread = 0.34, winkRight = false, catMouth = false, blushColor = 0xff6b8b, eyeColor = 0x22160f } = {}) {
  const eyeMat = track(new THREE.MeshPhysicalMaterial({ color: eyeColor, roughness: 0.12, clearcoat: 0.9 }));
  const shineMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const blushMat = track(new THREE.MeshBasicMaterial({ color: blushColor, transparent: true, opacity: 0.55 }));

  const eyeGeo = track(new THREE.SphereGeometry(0.115, 20, 16));
  const shineGeo = track(new THREE.SphereGeometry(0.042, 12, 12));
  const blushGeo = track(new THREE.SphereGeometry(0.13, 16, 12));
  blushGeo.scale(1.2, 0.65, 0.35);

  // 左眼
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-eyeSpread, y, z);
  parent.add(leftEye);
  const leftShine = new THREE.Mesh(shineGeo, shineMat);
  leftShine.position.set(-eyeSpread - 0.03, y + 0.04, z + 0.09);
  parent.add(leftShine);

  // 右眼（支持俏皮眨眼）
  if (winkRight) {
    const winkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(eyeSpread - 0.12, y - 0.02, z),
      new THREE.Vector3(eyeSpread, y + 0.07, z + 0.03),
      new THREE.Vector3(eyeSpread + 0.12, y - 0.02, z)
    ]);
    const winkGeo = track(new THREE.TubeGeometry(winkCurve, 12, 0.032, 8, false));
    parent.add(new THREE.Mesh(winkGeo, eyeMat));
  } else {
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(eyeSpread, y, z);
    parent.add(rightEye);
    const rightShine = new THREE.Mesh(shineGeo, shineMat);
    rightShine.position.set(eyeSpread - 0.03, y + 0.04, z + 0.09);
    parent.add(rightShine);
  }

  // 双侧腮红
  [-1, 1].forEach((dir) => {
    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.position.set(dir * (eyeSpread + 0.22), y - 0.15, z - 0.08);
    parent.add(blush);
  });

  // 嘴巴
  if (catMouth) {
    const mCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14, y - 0.18, z + 0.02),
      new THREE.Vector3(-0.06, y - 0.24, z + 0.04),
      new THREE.Vector3(0, y - 0.17, z + 0.05),
      new THREE.Vector3(0.06, y - 0.24, z + 0.04),
      new THREE.Vector3(0.14, y - 0.18, z + 0.02)
    ]);
    parent.add(new THREE.Mesh(track(new THREE.TubeGeometry(mCurve, 18, 0.024, 8, false)), eyeMat));
  } else {
    const mCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.15, y - 0.18, z + 0.02),
      new THREE.Vector3(0, y - 0.26, z + 0.05),
      new THREE.Vector3(0.15, y - 0.18, z + 0.02)
    ]);
    parent.add(new THREE.Mesh(track(new THREE.TubeGeometry(mCurve, 14, 0.028, 8, false)), eyeMat));
  }
}

// 为 8 款精灵分别构建独一无二的 3D 雕塑模型
function buildSpriteModel(spriteId) {
  const root = new THREE.Group();
  let extraAnim = null;

  if (spriteId === 'citrus_babe') {
    // 1. 暖橘小柑（春见耙耙柑精灵）
    const bodyGeo = track(new THREE.SphereGeometry(1.06, 56, 42));
    const pos = bodyGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const len = Math.hypot(x, y, z) || 1;
      const ny = y / len;
      let sXZ = 1.08, sY = 0.90, lift = 0;
      if (ny > 0.68) {
        const tf = (ny - 0.68) / 0.32;
        lift = Math.pow(tf, 1.5) * 0.16;
        sXZ -= Math.sin(tf * Math.PI) * 0.07;
      }
      pos.setXYZ(i, x * sXZ, y * sY + lift, z * sXZ);
    }
    bodyGeo.computeVertexNormals();
    const peelMat = track(new THREE.MeshPhysicalMaterial({
      color: 0xff8316, roughness: 0.36, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.32, sheen: 0.25, sheenColor: new THREE.Color('#ffd38a')
    }));
    const body = new THREE.Mesh(bodyGeo, peelMat);
    body.castShadow = true;
    root.add(body);

    // 顶部绿叶与果蒂
    const topGroup = new THREE.Group();
    topGroup.position.set(0, 1.11, 0);
    const leafMat = track(new THREE.MeshPhysicalMaterial({ color: 0x43a047, roughness: 0.32, clearcoat: 0.3 }));
    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.08, 0.24, 12)), leafMat);
    topGroup.add(stem);
    const leafGeo = track(new THREE.SphereGeometry(0.32, 20, 14));
    leafGeo.scale(1.5, 0.22, 0.72);
    const leaf1 = new THREE.Mesh(leafGeo, leafMat);
    leaf1.position.set(0.34, 0.16, 0.02);
    leaf1.rotation.z = 0.42;
    topGroup.add(leaf1);
    const leaf2 = new THREE.Mesh(leafGeo, leafMat);
    leaf2.scale.setScalar(0.72);
    leaf2.position.set(-0.26, 0.12, -0.02);
    leaf2.rotation.z = -0.5;
    topGroup.add(leaf2);
    root.add(topGroup);

    // 小圆手
    const handGeo = track(new THREE.SphereGeometry(0.18, 18, 16));
    const handMat = track(new THREE.MeshPhysicalMaterial({ color: 0xff9b33, roughness: 0.35 }));
    const lHand = new THREE.Mesh(handGeo, handMat);
    lHand.position.set(-1.12, -0.15, 0.32);
    const rHand = new THREE.Mesh(handGeo, handMat);
    rHand.position.set(1.12, 0.06, 0.38);
    root.add(lHand, rHand);

    addCuteFace(root, { z: 1.07, y: 0.06, eyeSpread: 0.33 });
    extraAnim = (t) => {
      topGroup.rotation.z = Math.sin(t * 2.8) * 0.1;
      rHand.position.y = 0.06 + Math.sin(t * 3.8) * 0.12;
    };
  } else if (spriteId === 'spark_flame') {
    // 2. 赤焰火宝（抖音经典小火苗 3D 升级版）
    const points = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      const y = -0.98 + t * 2.35;
      const r = t < 0.35
        ? Math.sin((t / 0.35) * (Math.PI / 2)) * 1.04
        : Math.pow(1 - (t - 0.35) / 0.65, 1.25) * 1.04;
      points.push(new THREE.Vector2(Math.max(0.004, r), y));
    }
    const flameGeo = track(new THREE.LatheGeometry(points, 48));
    // 让火苗尖轻轻弯曲更灵动
    const fPos = flameGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const x = fPos.getX(i), y = fPos.getY(i), z = fPos.getZ(i);
      const tipBend = Math.max(0, y - 0.35);
      fPos.setXYZ(i, x + tipBend * tipBend * 0.28, y, z);
    }
    flameGeo.computeVertexNormals();
    const flameMat = track(new THREE.MeshPhysicalMaterial({
      color: 0xff7b1c, emissive: 0xff4500, emissiveIntensity: 0.22, roughness: 0.26, clearcoat: 0.55, sheen: 0.35, sheenColor: new THREE.Color('#ffe066')
    }));
    const body = new THREE.Mesh(flameGeo, flameMat);
    body.castShadow = true;
    root.add(body);

    // 底部可爱小手与脚
    const limbGeo = track(new THREE.SphereGeometry(0.20, 18, 16));
    const limbMat = track(new THREE.MeshPhysicalMaterial({ color: 0xff922b, roughness: 0.3 }));
    const lHand = new THREE.Mesh(limbGeo, limbMat); lHand.position.set(-0.98, -0.25, 0.36);
    const rHand = new THREE.Mesh(limbGeo, limbMat); rHand.position.set(1.02, -0.05, 0.40);
    const lFoot = new THREE.Mesh(limbGeo, limbMat); lFoot.position.set(-0.42, -0.98, 0.22);
    const rFoot = new THREE.Mesh(limbGeo, limbMat); rFoot.position.set(0.42, -0.98, 0.22);
    root.add(lHand, rHand, lFoot, rFoot);

    // 漂浮火星粒子
    const sparks = [];
    const spGeo = track(new THREE.SphereGeometry(0.075, 12, 12));
    const spMat = track(new THREE.MeshBasicMaterial({ color: 0xffe066 }));
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(spGeo, spMat);
      sp.position.set((i % 2 === 0 ? 1 : -1) * (0.75 + i * 0.12), 0.7 + i * 0.22, (i - 1.5) * 0.25);
      root.add(sp);
      sparks.push(sp);
    }

    addCuteFace(root, { z: 0.94, y: -0.15, eyeSpread: 0.30, winkRight: true });
    extraAnim = (t) => {
      rHand.position.y = -0.05 + Math.sin(t * 4.2) * 0.14;
      sparks.forEach((sp, i) => {
        sp.position.y = 0.65 + i * 0.2 + Math.sin(t * 3 + i * 1.4) * 0.16;
      });
    };
  } else if (spriteId === 'cloud_puff') {
    // 3. 软云团子（多球雕塑蓬松云朵 + 金星发卡）
    const cloudMat = track(new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.42, clearcoat: 0.18, sheen: 0.45, sheenColor: new THREE.Color('#dbeafe')
    }));
    const puffs = [
      [0, 0.1, 0, 0.86], [-0.72, -0.16, 0.06, 0.64], [0.72, -0.16, 0.06, 0.64],
      [-0.42, 0.56, -0.05, 0.56], [0.42, 0.56, -0.05, 0.56],
      [0, -0.34, 0.1, 0.66], [0, 0.15, -0.35, 0.68]
    ];
    puffs.forEach(([x, y, z, r]) => {
      const m = new THREE.Mesh(track(new THREE.SphereGeometry(r, 28, 22)), cloudMat);
      m.position.set(x, y, z);
      m.castShadow = true;
      root.add(m);
    });

    // 头顶金色小星星发卡
    const starMat = track(new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, metalness: 0.35, roughness: 0.22, clearcoat: 0.7 }));
    const star = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.24, 0)), starMat);
    star.position.set(0.58, 0.96, 0.26);
    star.rotation.z = -0.3;
    root.add(star);

    addCuteFace(root, { z: 0.84, y: -0.02, eyeSpread: 0.32, blushColor: 0xf9a8d4 });
    extraAnim = (t) => {
      star.rotation.y = t * 1.8;
      star.position.y = 0.96 + Math.sin(t * 2.5) * 0.06;
    };
  } else if (spriteId === 'star_bobo') {
    // 4. 星尘波波（梦幻蓝紫星球 + 土星金环 + 卫星）
    const planetMat = track(new THREE.MeshPhysicalMaterial({
      color: 0x7c5cff, emissive: 0x3b1d8e, emissiveIntensity: 0.25, roughness: 0.22, metalness: 0.08, clearcoat: 0.65, sheen: 0.4, sheenColor: new THREE.Color('#c4b5fd')
    }));
    const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.95, 48, 36)), planetMat);
    body.castShadow = true;
    root.add(body);

    const ringMat = track(new THREE.MeshPhysicalMaterial({
      color: 0xfcd34d, emissive: 0xf59e0b, emissiveIntensity: 0.18, roughness: 0.22, metalness: 0.45, clearcoat: 0.6
    }));
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(1.42, 0.095, 18, 64)), ringMat);
    ring.rotation.x = Math.PI / 2.25;
    ring.rotation.y = -0.25;
    root.add(ring);

    // 绕行小卫星
    const moonPivot = new THREE.Group();
    const moon = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 20, 16)), track(new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: 0.25, clearcoat: 0.6 })));
    moon.position.set(1.42, 0.32, 0);
    moonPivot.add(moon);
    root.add(moonPivot);

    // 发光双触角
    const antMat = track(new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    [-0.3, 0.3].forEach((x) => {
      const stalk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.03, 0.38, 10)), ringMat);
      stalk.position.set(x, 1.05, 0);
      stalk.rotation.z = -x * 0.6;
      const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 14, 14)), antMat);
      bulb.position.set(x * 1.35, 1.24, 0);
      root.add(stalk, bulb);
    });

    addCuteFace(root, { z: 0.90, y: 0.04, eyeSpread: 0.32, eyeColor: 0xffffff, blushColor: 0xf472b6 });
    extraAnim = (t) => {
      moonPivot.rotation.y = t * 1.4;
      ring.rotation.z = Math.sin(t * 1.5) * 0.12;
    };
  } else if (spriteId === 'matcha_bear') {
    // 5. 抹茶熊宝（奶绿圆熊 + 奶油肚皮 + 橘色蝴蝶结）
    const bearMat = track(new THREE.MeshPhysicalMaterial({ color: 0x7ac74f, roughness: 0.52, sheen: 0.4, sheenColor: new THREE.Color('#d9f99d') }));
    const creamMat = track(new THREE.MeshPhysicalMaterial({ color: 0xfefce8, roughness: 0.45 }));
    const bowMat = track(new THREE.MeshPhysicalMaterial({ color: 0xf97316, roughness: 0.3, clearcoat: 0.3 }));

    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.84, 40, 32)), bearMat);
    head.position.y = 0.28;
    head.scale.set(1.06, 0.96, 0.96);
    head.castShadow = true;
    root.add(head);

    const torso = new THREE.Mesh(track(new THREE.SphereGeometry(0.76, 36, 28)), bearMat);
    torso.position.y = -0.64;
    torso.scale.set(1.04, 0.92, 0.94);
    torso.castShadow = true;
    root.add(torso);

    const belly = new THREE.Mesh(track(new THREE.SphereGeometry(0.52, 24, 20)), creamMat);
    belly.position.set(0, -0.66, 0.38);
    belly.scale.set(1, 0.92, 0.55);
    root.add(belly);

    const muzzle = new THREE.Mesh(track(new THREE.SphereGeometry(0.28, 22, 18)), creamMat);
    muzzle.position.set(0, 0.12, 0.72);
    muzzle.scale.set(1.15, 0.85, 0.7);
    root.add(muzzle);

    // 圆熊耳
    [-0.68, 0.68].forEach((x) => {
      const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.28, 22, 18)), bearMat);
      ear.position.set(x, 0.94, 0);
      const inner = new THREE.Mesh(track(new THREE.SphereGeometry(0.15, 16, 14)), creamMat);
      inner.position.set(x, 0.94, 0.16);
      root.add(ear, inner);
    });

    // 胸口小蝴蝶结
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, -0.22, 0.66);
    const wingGeo = track(new THREE.ConeGeometry(0.16, 0.32, 10));
    const bowL = new THREE.Mesh(wingGeo, bowMat); bowL.rotation.z = -Math.PI / 2; bowL.position.x = -0.14;
    const bowR = new THREE.Mesh(wingGeo, bowMat); bowR.rotation.z = Math.PI / 2; bowR.position.x = 0.14;
    const bowC = new THREE.Mesh(track(new THREE.SphereGeometry(0.08, 12, 12)), bowMat);
    bowGroup.add(bowL, bowR, bowC);
    root.add(bowGroup);

    // 小熊手脚
    [-0.78, 0.78].forEach((x) => {
      const arm = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 18, 16)), bearMat);
      arm.position.set(x, -0.52, 0.28);
      root.add(arm);
    });
    addCuteFace(root, { z: 0.82, y: 0.32, eyeSpread: 0.30, blushColor: 0xfb7185 });
    extraAnim = (t) => {
      bowGroup.rotation.z = Math.sin(t * 3.0) * 0.12;
    };
  } else if (spriteId === 'sakura_meow') {
    // 6. 樱花喵酱（粉白软萌猫 + 尖猫耳 + 金铃铛 + 晃动猫尾）
    const catMat = track(new THREE.MeshPhysicalMaterial({ color: 0xffe4ec, roughness: 0.34, clearcoat: 0.25, sheen: 0.45, sheenColor: new THREE.Color('#fbcfe8') }));
    const pinkMat = track(new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: 0.38 }));
    const goldMat = track(new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, metalness: 0.55, roughness: 0.2 }));

    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.88, 42, 32)), catMat);
    head.position.y = 0.24;
    head.scale.set(1.08, 0.94, 0.95);
    head.castShadow = true;
    root.add(head);

    const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.70, 34, 26)), catMat);
    body.position.y = -0.62;
    body.scale.set(0.98, 0.95, 0.90);
    body.castShadow = true;
    root.add(body);

    // 尖尖猫耳
    [-0.56, 0.56].forEach((x, idx) => {
      const ear = new THREE.Mesh(track(new THREE.ConeGeometry(0.30, 0.56, 16)), catMat);
      ear.position.set(x, 0.98, 0.04);
      ear.rotation.z = idx === 0 ? 0.34 : -0.34;
      const earIn = new THREE.Mesh(track(new THREE.ConeGeometry(0.17, 0.36, 12)), pinkMat);
      earIn.position.set(x * 0.98, 0.96, 0.14);
      earIn.rotation.z = idx === 0 ? 0.34 : -0.34;
      root.add(ear, earIn);
    });

    // 粉色项圈与金色小铃铛
    const collar = new THREE.Mesh(track(new THREE.TorusGeometry(0.56, 0.06, 12, 32)), pinkMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = -0.22;
    const bell = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 18, 16)), goldMat);
    bell.position.set(0, -0.28, 0.60);
    root.add(collar, bell);

    // 俏皮翘尾
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.78, -0.58),
      new THREE.Vector3(0.38, -0.55, -0.95),
      new THREE.Vector3(0.65, 0.02, -0.82),
      new THREE.Vector3(0.52, 0.38, -0.62)
    ]);
    const tail = new THREE.Mesh(track(new THREE.TubeGeometry(tailCurve, 22, 0.095, 10, false)), catMat);
    root.add(tail);

    addCuteFace(root, { z: 0.84, y: 0.25, eyeSpread: 0.32, catMouth: true, blushColor: 0xf472b6 });
    extraAnim = (t) => {
      tail.rotation.y = Math.sin(t * 3.4) * 0.22;
      bell.position.x = Math.sin(t * 4.5) * 0.03;
    };
  } else if (spriteId === 'jelly_bubble') {
    // 7. 水母泡泡（半透明玻璃果冻水母 + 飘动触须 + 梦幻泡泡）
    const capGeo = track(new THREE.SphereGeometry(1.04, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.58));
    const capMat = track(new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9, emissive: 0x4f46e5, emissiveIntensity: 0.22,
      roughness: 0.12, metalness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.08,
      transparent: true, opacity: 0.82, side: THREE.DoubleSide
    }));
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 0.08;
    root.add(cap);

    // 内部柔光果冻核
    const core = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.62, 28, 22)),
      track(new THREE.MeshPhysicalMaterial({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 0.28, roughness: 0.2, transparent: true, opacity: 0.65 }))
    );
    core.position.y = 0.22;
    root.add(core);

    // 6 条柔美触须
    const tentacles = [];
    const tentMat = track(new THREE.MeshPhysicalMaterial({ color: 0x818cf8, roughness: 0.25, clearcoat: 0.6, transparent: true, opacity: 0.88 }));
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const rx = Math.cos(ang) * 0.48;
      const rz = Math.sin(ang) * 0.48;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(rx, -0.05, rz),
        new THREE.Vector3(rx * 1.15, -0.45, rz * 1.15),
        new THREE.Vector3(rx * 0.85, -0.85, rz * 0.85),
        new THREE.Vector3(rx * 1.08, -1.18, rz * 1.08)
      ]);
      const mesh = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 18, 0.055, 8, false)), tentMat);
      root.add(mesh);
      tentacles.push(mesh);
    }

    // 悬浮小泡泡
    const bubbles = [];
    const bubMat = track(new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.6 }));
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(track(new THREE.SphereGeometry(0.08 + (i % 3) * 0.04, 16, 14)), bubMat);
      b.position.set((i - 2) * 0.48, 0.8 + (i % 2) * 0.35, (i % 2 ? 0.5 : -0.4));
      root.add(b);
      bubbles.push(b);
    }

    addCuteFace(root, { z: 0.94, y: 0.36, eyeSpread: 0.30, blushColor: 0xf472b6 });
    extraAnim = (t) => {
      cap.scale.y = 1 + Math.sin(t * 2.6) * 0.06;
      tentacles.forEach((m, i) => { m.rotation.z = Math.sin(t * 2.8 + i) * 0.12; });
      bubbles.forEach((b, i) => { b.position.y = 0.72 + (i % 2) * 0.35 + Math.sin(t * 2.2 + i * 1.3) * 0.14; });
    };
  } else {
    // 8. 暴富招财鸭（明黄 Q 鸭 + 酷炫墨镜 + 金色小皇冠 + 橘色扁嘴）
    const duckMat = track(new THREE.MeshPhysicalMaterial({ color: 0xfde047, roughness: 0.32, clearcoat: 0.3, sheen: 0.3, sheenColor: new THREE.Color('#fef9c3') }));
    const beakMat = track(new THREE.MeshPhysicalMaterial({ color: 0xf97316, roughness: 0.28, clearcoat: 0.4 }));
    const glassMat = track(new THREE.MeshPhysicalMaterial({ color: 0x18181b, roughness: 0.08, metalness: 0.35, clearcoat: 1.0 }));
    const crownMat = track(new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, metalness: 0.65, roughness: 0.18 }));

    const body = new THREE.Mesh(track(new THREE.SphereGeometry(1.02, 46, 36)), duckMat);
    body.scale.set(1.04, 0.96, 1.0);
    body.castShadow = true;
    root.add(body);

    // 橘色经典扁鸭嘴
    const beak = new THREE.Mesh(track(new THREE.SphereGeometry(0.34, 24, 18)), beakMat);
    beak.scale.set(1.35, 0.52, 0.95);
    beak.position.set(0, -0.14, 0.95);
    root.add(beak);

    // 酷炫黑墨镜
    const lensGeo = track(new THREE.BoxGeometry(0.42, 0.24, 0.08));
    const lLens = new THREE.Mesh(lensGeo, glassMat); lLens.position.set(-0.32, 0.18, 0.96);
    const rLens = new THREE.Mesh(lensGeo, glassMat); rLens.position.set(0.32, 0.18, 0.96);
    const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.06, 0.07)), glassMat); bridge.position.set(0, 0.20, 0.96);
    root.add(lLens, rLens, bridge);

    // 头顶小皇冠
    const crown = new THREE.Group();
    crown.position.set(0, 1.02, 0);
    const band = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.28, 0.20, 16)), crownMat);
    crown.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(track(new THREE.ConeGeometry(0.09, 0.22, 8)), crownMat);
      tip.position.set(Math.cos(a) * 0.26, 0.18, Math.sin(a) * 0.26);
      crown.add(tip);
    }
    root.add(crown);

    // 扑腾小翅膀
    const wingGeo = track(new THREE.SphereGeometry(0.28, 18, 14));
    wingGeo.scale(0.55, 1.0, 0.85);
    const lWing = new THREE.Mesh(wingGeo, duckMat); lWing.position.set(-1.05, -0.1, 0.08);
    const rWing = new THREE.Mesh(wingGeo, duckMat); rWing.position.set(1.05, -0.1, 0.08);
    root.add(lWing, rWing);

    extraAnim = (t) => {
      lWing.rotation.z = 0.25 + Math.sin(t * 4.5) * 0.2;
      rWing.rotation.z = -0.25 - Math.sin(t * 4.5) * 0.2;
      crown.rotation.y = t * 0.8;
    };
  }

  return { root, extraAnim };
}

function disposeModel() {
  if (activeModelGroup && scene) {
    scene.remove(activeModelGroup);
  }
  activeModelGroup = null;
  modelDisposables.forEach((d) => {
    try { d.dispose(); } catch (_) {}
  });
  modelDisposables = [];
}

let currentExtraAnim = null;
function mountSpriteToScene(id) {
  if (!scene) return;
  disposeModel();
  const { root, extraAnim } = buildSpriteModel(id);
  activeModelGroup = root;
  currentExtraAnim = extraAnim;
  scene.add(root);
}

const triggerHappyHop = () => {
  hopTimer = 1.0;
  isHopping.value = true;
  setTimeout(() => { isHopping.value = false; }, 520);
  emit('tap');
};

watch(() => props.spriteId, (newId) => {
  if (scene) {
    mountSpriteToScene(newId);
    hopTimer = 0.85;
  }
});

onMounted(() => {
  const container = containerRef.value;
  if (!container) return;

  const width = container.clientWidth || 240;
  const height = container.clientHeight || 240;

  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
    if (!gl) {
      webglFallback.value = true;
      return;
    }

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    camera.position.set(0.15, 0.65, props.cameraZ);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);
  } catch (_) {
    webglFallback.value = true;
    return;
  }

  // 高级柔和棚拍三点光（延续 3D 耙耙柑同款温润质感）
  scene.add(new THREE.HemisphereLight(0xfffaf2, 0xffd7b5, 1.35));
  const keyLight = new THREE.DirectionalLight(0xfff7ec, 1.65);
  keyLight.position.set(3.8, 5.5, 4.6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffbe76, 0.9);
  rimLight.position.set(-4.2, 2.5, -3.2);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0xffffff, 0.55, 14);
  fillLight.position.set(-2.4, -1.0, 3.6);
  scene.add(fillLight);

  if (props.interactive) {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 2.8;
    controls.maxDistance = 6.5;
    controls.target.set(0, 0.05, 0);

    controls.addEventListener('start', () => { isDragging.value = true; });
    controls.addEventListener('end', () => { isDragging.value = false; });

    renderer.domElement.addEventListener('pointerdown', (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    });
    renderer.domElement.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) < 6) {
        triggerHappyHop();
      }
    });
  } else {
    camera.lookAt(0, 0.05, 0);
  }

  mountSpriteToScene(props.spriteId);

  const clock = new THREE.Clock();
  const animate = () => {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.getElapsedTime();

    if (activeModelGroup) {
      let hopY = 0;
      let hopScale = 1;
      if (hopTimer > 0) {
        hopTimer = Math.max(0, hopTimer - dt * 2.2);
        hopY = Math.sin(hopTimer * Math.PI) * 0.42;
        hopScale = 1 + Math.sin(hopTimer * Math.PI) * 0.1;
      }
      activeModelGroup.position.y = Math.sin(t * 2.1) * 0.08 + hopY;
      activeModelGroup.scale.setScalar(hopScale);
      if (props.autoRotate && !isDragging.value) {
        activeModelGroup.rotation.y += 0.0085;
      }
      if (currentExtraAnim) currentExtraAnim(t);
    }

    if (controls) controls.update();
    renderer.render(scene, camera);
  };
  animate();

  const handleResize = () => {
    if (!container || !renderer || !camera) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
  }
});

onUnmounted(() => {
  if (rafId) cancelAnimationFrame(rafId);
  if (resizeObserver) resizeObserver.disconnect();
  if (controls) controls.dispose();
  disposeModel();
  if (renderer) {
    try {
      renderer.dispose();
      renderer.domElement?.remove();
    } catch (_) {}
  }
  renderer = null;
  scene = null;
  camera = null;
});
</script>

<style scoped>
.sprite-3d-root {
  width: 100%;
  height: 100%;
  position: relative;
  cursor: grab;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.sprite-3d-root.is-dragging {
  cursor: grabbing;
}
.sprite-3d-root :deep(canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
  outline: none;
}
.sprite-fallback-box {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sprite-fallback-img {
  width: 76%;
  height: 76%;
  object-fit: contain;
  animation: spFloat 2.8s ease-in-out infinite;
  filter: drop-shadow(0 12px 24px rgba(249, 115, 22, 0.25));
}
.sprite-fallback-img.is-hopping {
  animation: spHop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes spFloat {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}
@keyframes spHop {
  0% { transform: translateY(0) scale(1); }
  45% { transform: translateY(-22px) scale(1.12); }
  100% { transform: translateY(0) scale(1); }
}
</style>
