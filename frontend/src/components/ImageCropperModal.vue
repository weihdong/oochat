<template>
  <Teleport to="body">
    <Transition name="oo-editor-fade">
      <div
        v-if="visible && items.length > 0"
        class="oo-media-editor-overlay"
        @click.stop
      >
        <!-- ==================== 顶部导航栏 ==================== -->
        <header class="oo-ed-header">
          <template v-if="isCropping">
            <button type="button" class="oo-ed-nav-btn" @click="cancelCropping">取消</button>
            <div class="oo-ed-title-wrap">
              <span class="oo-ed-title">自由裁剪</span>
              <span v-if="cropOutputDims.w > 0" class="oo-ed-dim-chip">
                {{ cropOutputDims.w }} × {{ cropOutputDims.h }}
              </span>
            </div>
            <button
              type="button"
              class="oo-ed-nav-btn is-reset"
              :disabled="!hasCropChanges"
              @click="resetCropSession"
            >
              还原
            </button>
          </template>

          <template v-else>
            <button type="button" class="oo-ed-nav-btn" @click="handleCloseAll">取消</button>
            <div class="oo-ed-title-wrap">
              <span class="oo-ed-title">{{ previewTitle }}</span>
              <span v-if="items.length > 1" class="oo-ed-count-chip">
                {{ activeIndex + 1 }} / {{ items.length }}
              </span>
            </div>
            <button
              v-if="activeItem?.isCropped"
              type="button"
              class="oo-ed-nav-btn is-reset"
              @click="revertItemToOriginal(activeIndex)"
            >
              恢复原图
            </button>
            <span v-else class="oo-ed-nav-spacer"></span>
          </template>
        </header>

        <!-- GIF 动图提示条（仅在裁剪态展示） -->
        <div v-if="isCropping && activeItem?.isGif" class="oo-ed-gif-tip">
          GIF 动图裁剪后会导出静态图；如需保留动效，请点左上角「取消」直接原图发送
        </div>

        <!-- ==================== 中央舞台区（预览态 / 裁剪态原地无缝切换） ==================== -->
        <div
          ref="stageRef"
          class="oo-ed-stage"
          :class="{ 'is-cropping': isCropping }"
          @pointerdown="onStagePointerDown"
          @pointermove="onStagePointerMove"
          @pointerup="onStagePointerUp"
          @pointercancel="onStagePointerUp"
          @touchstart="onStageTouchStart"
          @touchmove="onStageTouchMove"
          @touchend="onStageTouchEnd"
          @touchcancel="onStageTouchEnd"
          @wheel.prevent="onStageWheel"
        >
          <!-- 1. 选图预览态（默认进入，不强弹裁剪框） -->
          <template v-if="!isCropping">
            <div class="oo-preview-canvas">
              <img
                v-if="activeItem"
                :src="activeItem.previewUrl"
                class="oo-preview-img"
                :class="{ 'is-avatar-preview': mode === 'avatar' }"
                draggable="false"
              />
              <!-- 头像模式叠加柔和圆形取景预览环，直观预览头像成片 -->
              <div v-if="mode === 'avatar'" class="oo-avatar-preview-guide">
                <div class="oo-avatar-circle-outline"></div>
              </div>
              <!-- 已裁剪角标 -->
              <div v-if="activeItem?.isCropped" class="oo-preview-edited-tag">
                ✓ 已裁剪 · {{ activeItem.editedSizeText }}
              </div>
              <div v-else-if="activeItem?.isGif" class="oo-preview-gif-tag">GIF 动图</div>
            </div>
          </template>

          <!-- 2. 原地专业级 8 向自由裁剪态 -->
          <template v-else>
            <div v-if="!cropImgLoaded" class="oo-ed-loading">
              <div class="oo-ed-spinner"></div>
              <span>加载高清原图...</span>
            </div>

            <img
              v-if="activeItem"
              ref="cropImgRef"
              :src="activeItem.rawUrl"
              class="oo-crop-source-img"
              :style="cropImgTransformStyle"
              draggable="false"
              @load="onCropImgLoad"
              @error="onCropImgError"
            />

            <!-- 裁剪暗色遮罩与 8 向全能自由裁剪框 -->
            <div v-if="cropImgLoaded" class="oo-crop-mask-layer">
              <div
                class="oo-crop-box"
                :class="{ 'is-interacting': isInteractingBox, 'is-circle-guide': showCircleGuide }"
                :style="cropBoxStyle"
                @pointerdown.stop="onCropBoxPointerDown"
                @pointermove.stop="onCropBoxPointerMove"
                @pointerup.stop="onCropBoxPointerUp"
                @pointercancel.stop="onCropBoxPointerUp"
              >
                <!-- 圆形参考圈（头像 1:1 时显示） -->
                <div v-if="showCircleGuide" class="oo-crop-circle-guide"></div>

                <!-- 动态三分九宫格线 -->
                <div class="oo-grid-line h1"></div>
                <div class="oo-grid-line h2"></div>
                <div class="oo-grid-line v1"></div>
                <div class="oo-grid-line v2"></div>

                <!-- 拖动时中心尺寸悬浮气泡 -->
                <Transition name="hud-pop">
                  <div v-if="isInteractingBox" class="oo-crop-hud-pill">
                    {{ cropOutputDims.w }} × {{ cropOutputDims.h }}
                  </div>
                </Transition>

                <!-- 4 个直角加粗 L 型手柄（48×48 超大触控热区，Pointer Capture 100% 免疫冒泡拦截） -->
                <div
                  class="oo-handle corner-nw"
                  @pointerdown.stop.prevent="onResizePointerDown($event, 'nw')"
                  @pointermove.stop.prevent="onResizePointerMove"
                  @pointerup.stop="onResizePointerUp"
                  @pointercancel.stop="onResizePointerUp"
                ></div>
                <div
                  class="oo-handle corner-ne"
                  @pointerdown.stop.prevent="onResizePointerDown($event, 'ne')"
                  @pointermove.stop.prevent="onResizePointerMove"
                  @pointerup.stop="onResizePointerUp"
                  @pointercancel.stop="onResizePointerUp"
                ></div>
                <div
                  class="oo-handle corner-sw"
                  @pointerdown.stop.prevent="onResizePointerDown($event, 'sw')"
                  @pointermove.stop.prevent="onResizePointerMove"
                  @pointerup.stop="onResizePointerUp"
                  @pointercancel.stop="onResizePointerUp"
                ></div>
                <div
                  class="oo-handle corner-se"
                  @pointerdown.stop.prevent="onResizePointerDown($event, 'se')"
                  @pointermove.stop.prevent="onResizePointerMove"
                  @pointerup.stop="onResizePointerUp"
                  @pointercancel.stop="onResizePointerUp"
                ></div>

                <!-- 4 条整边居中苹果风白条手柄（整条上/下/左/右边均可直接按住任意拉长拉宽！） -->
                <div
                  class="oo-edge-handle edge-n"
                  @pointerdown.stop.prevent="onResizePointerDown($event, 'n')"
                  @pointermove.stop.prevent="onResizePointerMove"
                  @pointerup.stop="onResizePointerUp"
                  @pointercancel.stop="onResizePointerUp"
                ></div>
                <div
                  class="oo-edge-handle edge-s"
                  @pointerdown.stop.prevent="onResizePointerDown($event, 's')"
                  @pointermove.stop.prevent="onResizePointerMove"
                  @pointerup.stop="onResizePointerUp"
                  @pointercancel.stop="onResizePointerUp"
                ></div>
                <div
                  class="oo-edge-handle edge-w"
                  @pointerdown.stop.prevent="onResizePointerDown($event, 'w')"
                  @pointermove.stop.prevent="onResizePointerMove"
                  @pointerup.stop="onResizePointerUp"
                  @pointercancel.stop="onResizePointerUp"
                ></div>
                <div
                  class="oo-edge-handle edge-e"
                  @pointerdown.stop.prevent="onResizePointerDown($event, 'e')"
                  @pointermove.stop.prevent="onResizePointerMove"
                  @pointerup.stop="onResizePointerUp"
                  @pointercancel.stop="onResizePointerUp"
                ></div>
              </div>
            </div>
          </template>
        </div>

        <!-- ==================== 底部操作栏 ==================== -->
        <footer class="oo-ed-footer">
          <!-- A. 选图预览态底部栏：多图缩略图条 + [裁剪按钮] + [原图开关] + [发送/确定] -->
          <template v-if="!isCropping">
            <!-- 多图缩略图快速切换条（支持多选场景或追加图片） -->
            <div v-if="allowMultiple && items.length > 0" class="oo-thumb-strip">
              <div
                v-for="(item, idx) in items"
                :key="item.uid"
                class="oo-thumb-item"
                :class="{ active: idx === activeIndex }"
                @click="activeIndex = idx"
              >
                <img :src="item.previewUrl" class="oo-thumb-img" draggable="false" />
                <span v-if="item.isCropped" class="oo-thumb-crop-dot" title="已裁剪">✂</span>
                <button
                  v-if="items.length > 1"
                  type="button"
                  class="oo-thumb-remove"
                  @click.stop="removeItemAt(idx)"
                  title="移除此图"
                >
                  ×
                </button>
              </div>
              <button
                type="button"
                class="oo-thumb-add-btn"
                @click="appendInputRef?.click()"
                title="继续添加图片"
              >
                <span>+</span>
              </button>
              <input
                ref="appendInputRef"
                type="file"
                accept="image/*"
                multiple
                style="display: none"
                @change="handleAppendFiles"
              />
            </div>

            <!-- 微信超越版底部主工具条：左下「裁剪」按钮 · 中间「原图」 · 右下「发送/使用」 -->
            <div class="oo-preview-toolbar">
              <div class="oo-toolbar-left">
                <button
                  type="button"
                  class="oo-crop-trigger-btn"
                  :class="{ 'is-edited': activeItem?.isCropped }"
                  @click="enterCroppingMode"
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M6.13 1L6 16a2 2 0 0 0 2 2h15"></path>
                    <path d="M1 6.13L16 6a2 2 0 0 1 2 2v15"></path>
                  </svg>
                  <span>{{ activeItem?.isCropped ? '继续裁剪' : '裁剪' }}</span>
                </button>
              </div>

              <label v-if="showOriginalToggle" class="oo-original-toggle" @click.stop>
                <input type="checkbox" v-model="useOriginalQuality" />
                <span class="oo-original-check" :class="{ checked: useOriginalQuality }">
                  <svg v-if="useOriginalQuality" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </span>
                <span class="oo-original-text">原图 ({{ totalSizeText }})</span>
              </label>

              <button
                type="button"
                class="oo-send-primary-btn"
                :disabled="processing"
                @click="handleFinalConfirm"
              >
                {{ finalActionLabel }}
              </button>
            </div>
          </template>

          <!-- B. 裁剪态底部栏：比例胶囊 + 精密校平刻度尺 + 旋转/镜像 + [完成裁剪] -->
          <template v-else>
            <!-- 1. 精密角度微调滑尺（-45° ~ +45°，超越微信，带 0° 磁吸） -->
            <div class="oo-straighten-bar">
              <span class="oo-straighten-val" :class="{ active: fineAngle !== 0 }" @click="setFineAngle(0)" title="点击归零">
                {{ fineAngle > 0 ? '+' : '' }}{{ fineAngle }}°
              </span>
              <input
                type="range"
                class="oo-straighten-slider"
                min="-45"
                max="45"
                step="1"
                :value="fineAngle"
                @input="onFineAngleInput"
              />
              <span class="oo-zoom-readout">{{ Math.round((imgScale / Math.max(baseFitScale, 0.001)) * 100) }}%</span>
            </div>

            <!-- 2. 比例选择胶囊（支持自由任意长宽、原图、1:1、4:3、3:4、16:9、9:16） -->
            <div class="oo-ratio-strip">
              <button
                v-for="preset in ratioPresets"
                :key="preset.key"
                type="button"
                class="oo-ratio-chip"
                :class="{ active: activeRatioKey === preset.key }"
                @click="applyRatioPreset(preset)"
              >
                {{ preset.label }}
              </button>
            </div>

            <!-- 3. 旋转 / 镜像 / 完成操作条 -->
            <div class="oo-crop-actions-row">
              <div class="oo-transform-btns">
                <button type="button" class="oo-tool-icon-btn" @click="rotate90(-90)" title="逆时针旋转 90°">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="1 4 1 10 7 10"></polyline>
                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                  </svg>
                </button>
                <button type="button" class="oo-tool-icon-btn" @click="rotate90(90)" title="顺时针旋转 90°">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="23 4 23 10 17 10"></polyline>
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
                  </svg>
                </button>
                <button
                  type="button"
                  class="oo-tool-icon-btn"
                  :class="{ active: flipH }"
                  @click="toggleFlipH"
                  title="水平镜像翻转"
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 3v18"></path>
                    <polygon points="8 7 3 12 8 17 8 7"></polygon>
                    <polygon points="16 7 21 12 16 17 16 7" fill="currentColor" fill-opacity="0.3"></polygon>
                  </svg>
                </button>
                <button
                  type="button"
                  class="oo-tool-icon-btn"
                  :class="{ active: flipV }"
                  @click="toggleFlipV"
                  title="垂直镜像翻转"
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M3 12h18"></path>
                    <polygon points="7 8 12 3 17 8 7 8"></polygon>
                    <polygon points="7 16 12 21 17 16 7 16" fill="currentColor" fill-opacity="0.3"></polygon>
                  </svg>
                </button>
              </div>

              <button
                type="button"
                class="oo-crop-done-btn"
                :disabled="!cropImgLoaded || processing"
                @click="applyCurrentCrop"
              >
                {{ processing ? '处理中...' : '完成裁剪' }}
              </button>
            </div>
          </template>
        </footer>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { registerBackHandler, unregisterBackHandler } from '../utils/screenContext';

const props = defineProps({
  visible: { type: Boolean, default: false },
  // 兼容单文件 file 或多文件数组 files
  file: { type: Object, default: null },
  files: { type: Array, default: () => [] },
  mode: { type: String, default: 'chat' }, // 'chat' | 'sticker' | 'avatar' | 'cover'
  title: { type: String, default: '' },
  confirmLabel: { type: String, default: '' },
  allowMultiple: { type: Boolean, default: false }
});

const emit = defineEmits(['confirm', 'confirm-batch', 'cancel']);

// ==================== 选图预览列表状态 ====================
const items = ref([]);
const activeIndex = ref(0);
const isCropping = ref(false);
const processing = ref(false);
const useOriginalQuality = ref(false);
const appendInputRef = ref(null);

const activeItem = computed(() => items.value[activeIndex.value] || null);

const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

const totalSizeText = computed(() => {
  const sum = items.value.reduce((acc, it) => acc + (it.activeFile?.size || 0), 0);
  return formatBytes(sum);
});

const showOriginalToggle = computed(() => props.mode === 'chat');

const previewTitle = computed(() => {
  if (props.title) return props.title;
  if (props.mode === 'avatar') return '预览头像';
  if (props.mode === 'cover') return '预览主页封面';
  if (props.mode === 'sticker') return '预览表情包';
  return '预览图片';
});

const finalActionLabel = computed(() => {
  if (props.confirmLabel) return props.confirmLabel;
  const n = items.value.length;
  if (props.mode === 'avatar') return '使用此头像';
  if (props.mode === 'cover') return '使用此封面';
  if (props.mode === 'sticker') return n > 1 ? `添加表情 (${n})` : '添加表情';
  return n > 1 ? `发送 (${n})` : '发送';
});

let uidSeq = 0;
const createItemFromFile = (f) => {
  const rawUrl = URL.createObjectURL(f);
  const isGif = f.type === 'image/gif' || /\.gif$/i.test(f.name || '');
  return {
    uid: `img_${Date.now()}_${++uidSeq}`,
    rawFile: f,
    rawUrl,
    activeFile: f,
    previewUrl: rawUrl,
    isGif,
    isCropped: false,
    editedSizeText: ''
  };
};

const cleanupItems = () => {
  items.value.forEach((it) => {
    try { if (it.rawUrl) URL.revokeObjectURL(it.rawUrl); } catch (_) {}
    try { if (it.previewUrl && it.previewUrl !== it.rawUrl) URL.revokeObjectURL(it.previewUrl); } catch (_) {}
  });
  items.value = [];
  activeIndex.value = 0;
  isCropping.value = false;
};

const removeItemAt = (idx) => {
  if (items.value.length <= 1) return;
  const [removed] = items.value.splice(idx, 1);
  if (removed) {
    try { if (removed.rawUrl) URL.revokeObjectURL(removed.rawUrl); } catch (_) {}
    try { if (removed.previewUrl && removed.previewUrl !== removed.rawUrl) URL.revokeObjectURL(removed.previewUrl); } catch (_) {}
  }
  if (activeIndex.value >= items.value.length) {
    activeIndex.value = Math.max(0, items.value.length - 1);
  }
};

const handleAppendFiles = (e) => {
  const list = Array.from(e.target.files || []).filter((f) => f && f.type && f.type.startsWith('image/'));
  e.target.value = '';
  if (!list.length) return;
  const startIdx = items.value.length;
  list.forEach((f) => items.value.push(createItemFromFile(f)));
  activeIndex.value = startIdx;
};

const revertItemToOriginal = (idx) => {
  const it = items.value[idx];
  if (!it || !it.isCropped) return;
  if (it.previewUrl && it.previewUrl !== it.rawUrl) {
    try { URL.revokeObjectURL(it.previewUrl); } catch (_) {}
  }
  it.activeFile = it.rawFile;
  it.previewUrl = it.rawUrl;
  it.isCropped = false;
  it.editedSizeText = '';
};

// ==================== 8 向全能自由裁剪引擎 ====================
const stageRef = ref(null);
const cropImgRef = ref(null);
const cropImgLoaded = ref(false);
const isInteractingBox = ref(false);

const stageW = ref(360);
const stageH = ref(440);
const natW = ref(1);
const natH = ref(1);

// 图像变换状态（以舞台中心为锚点）
const imgOffsetX = ref(0);
const imgOffsetY = ref(0);
const imgScale = ref(1);
const baseFitScale = ref(1);
const baseRotate = ref(0); // 0 | 90 | 180 | 270
const fineAngle = ref(0);  // -45 ~ +45 精密校平
const flipH = ref(false);
const flipV = ref(false);

// 裁剪框（相对舞台左上角）
const boxL = ref(30);
const boxT = ref(40);
const boxW = ref(280);
const boxH = ref(280);

const activeRatioKey = ref('free');
const activeRatioVal = ref(null); // null 表示完全自由任意拉长宽

const ratioPresets = computed(() => {
  if (props.mode === 'avatar') {
    return [
      { key: '1:1', label: '1:1 头像', ratio: 1 },
      { key: 'free', label: '自由', ratio: null },
      { key: '3:4', label: '3:4', ratio: 3 / 4 },
      { key: '4:3', label: '4:3', ratio: 4 / 3 }
    ];
  }
  return [
    { key: 'free', label: '自由', ratio: null },
    { key: 'original', label: '原图', ratio: 'original' },
    { key: '1:1', label: '1:1', ratio: 1 },
    { key: '4:3', label: '4:3', ratio: 4 / 3 },
    { key: '3:4', label: '3:4', ratio: 3 / 4 },
    { key: '16:9', label: '16:9', ratio: 16 / 9 },
    { key: '9:16', label: '9:16', ratio: 9 / 16 }
  ];
});

const totalAngleDeg = computed(() => baseRotate.value + fineAngle.value);
const showCircleGuide = computed(() => props.mode === 'avatar' && activeRatioKey.value === '1:1');

const hasCropChanges = computed(() => {
  return (
    baseRotate.value !== 0 ||
    fineAngle.value !== 0 ||
    flipH.value ||
    flipV.value ||
    Math.abs(imgOffsetX.value) > 1 ||
    Math.abs(imgOffsetY.value) > 1 ||
    Math.abs(imgScale.value - baseFitScale.value) > 0.01 ||
    activeRatioKey.value !== (props.mode === 'avatar' ? '1:1' : 'free') ||
    Math.abs(boxW.value - initialBoxSnapshot.w) > 2 ||
    Math.abs(boxH.value - initialBoxSnapshot.h) > 2 ||
    Math.abs(boxL.value - initialBoxSnapshot.l) > 2 ||
    Math.abs(boxT.value - initialBoxSnapshot.t) > 2
  );
});

const initialBoxSnapshot = { l: 0, t: 0, w: 0, h: 0 };

// 计算旋转 90° 后的有效未缩放底图宽高
const orthoDims = computed(() => {
  const r = ((baseRotate.value % 360) + 360) % 360;
  if (r === 90 || r === 270) {
    return { w: natH.value || 1, h: natW.value || 1 };
  }
  return { w: natW.value || 1, h: natH.value || 1 };
});

// 计算图片在舞台上的有效可视化安全边界矩形（用于防黑边边界吸附）
const getImageStageBounds = () => {
  const dims = orthoDims.value;
  // 当有细微角度 fineAngle 时，计算内接无黑边缩放补偿
  const rad = Math.abs((fineAngle.value * Math.PI) / 180);
  const wDisp = dims.w * imgScale.value;
  const hDisp = dims.h * imgScale.value;

  const cx = stageW.value / 2 + imgOffsetX.value;
  const cy = stageH.value / 2 + imgOffsetY.value;

  // 若无微调斜角，精确贴合图片矩形；有斜角时按旋转后外包边界限定
  const halfW = rad < 0.001 ? wDisp / 2 : (wDisp * Math.cos(rad) + hDisp * Math.sin(rad)) / 2;
  const halfH = rad < 0.001 ? hDisp / 2 : (wDisp * Math.sin(rad) + hDisp * Math.cos(rad)) / 2;

  return {
    left: Math.max(8, cx - halfW),
    right: Math.min(stageW.value - 8, cx + halfW),
    top: Math.max(8, cy - halfH),
    bottom: Math.min(stageH.value - 8, cy + halfH),
    rawLeft: cx - halfW,
    rawRight: cx + halfW,
    rawTop: cy - halfH,
    rawBottom: cy + halfH
  };
};

// 实时输出像素宽高（用于 HUD 与顶栏展示）
const cropOutputDims = computed(() => {
  if (!cropImgLoaded.value || imgScale.value <= 0) return { w: 0, h: 0 };
  const rawW = boxW.value / imgScale.value;
  const rawH = boxH.value / imgScale.value;
  const maxEdge = props.mode === 'avatar' ? 800 : props.mode === 'sticker' ? 640 : 2048;
  const longest = Math.max(rawW, rawH, 1);
  const factor = Math.min(1, maxEdge / longest);
  return {
    w: Math.max(1, Math.round(rawW * factor)),
    h: Math.max(1, Math.round(rawH * factor))
  };
});

const cropImgTransformStyle = computed(() => {
  const sx = (flipH.value ? -1 : 1) * imgScale.value;
  const sy = (flipV.value ? -1 : 1) * imgScale.value;
  return {
    width: `${natW.value}px`,
    height: `${natH.value}px`,
    transform: `translate(-50%, -50%) translate3d(${imgOffsetX.value}px, ${imgOffsetY.value}px, 0) rotate(${totalAngleDeg.value}deg) scale(${sx}, ${sy})`
  };
});

const cropBoxStyle = computed(() => ({
  left: `${boxL.value}px`,
  top: `${boxT.value}px`,
  width: `${boxW.value}px`,
  height: `${boxH.value}px`
}));

const measureStage = () => {
  if (!stageRef.value) return;
  const rect = stageRef.value.getBoundingClientRect();
  stageW.value = Math.max(240, rect.width || window.innerWidth || 360);
  stageH.value = Math.max(240, rect.height || (window.innerHeight - 250) || 440);
};

// 初始化裁剪布局：底图完整适配舞台，裁剪框默认精准贴合图片全幅（头像模式贴合居中 1:1）
const initCropLayout = (keepRatio = false) => {
  measureStage();
  const sw = stageW.value;
  const sh = stageH.value;
  const pad = Math.max(28, Math.round(Math.min(sw, sh) * 0.08));
  const availW = Math.max(140, sw - pad * 2);
  const availH = Math.max(140, sh - pad * 2);

  const dims = orthoDims.value;
  const fit = Math.min(availW / dims.w, availH / dims.h);
  baseFitScale.value = fit;
  imgScale.value = fit;
  imgOffsetX.value = 0;
  imgOffsetY.value = 0;

  const dispW = dims.w * fit;
  const dispH = dims.h * fit;
  const imgLeft = (sw - dispW) / 2;
  const imgTop = (sh - dispH) / 2;

  if (!keepRatio) {
    if (props.mode === 'avatar') {
      activeRatioKey.value = '1:1';
      activeRatioVal.value = 1;
    } else {
      activeRatioKey.value = 'free';
      activeRatioVal.value = null;
    }
  }

  let bw = dispW;
  let bh = dispH;
  const targetRatio = activeRatioVal.value === 'original' ? dims.w / dims.h : activeRatioVal.value;
  if (targetRatio) {
    bw = dispW;
    bh = bw / targetRatio;
    if (bh > dispH) {
      bh = dispH;
      bw = bh * targetRatio;
    }
  }

  boxW.value = Math.max(56, Math.round(bw));
  boxH.value = Math.max(56, Math.round(bh));
  boxL.value = Math.round(imgLeft + (dispW - boxW.value) / 2);
  boxT.value = Math.round(imgTop + (dispH - boxH.value) / 2);

  initialBoxSnapshot.l = boxL.value;
  initialBoxSnapshot.t = boxT.value;
  initialBoxSnapshot.w = boxW.value;
  initialBoxSnapshot.h = boxH.value;
};

// 约束底图位移，确保底图始终覆盖住裁剪框，绝不漏黑边
const ensureImageCoversBox = () => {
  const dims = orthoDims.value;
  const minScaleNeeded = Math.max(boxW.value / dims.w, boxH.value / dims.h);
  // 若开启了微调斜角 fineAngle，按 cos+sin 扩大所需最小缩放避免斜角露出黑角
  const rad = Math.abs((fineAngle.value * Math.PI) / 180);
  const angleBoost = rad > 0.001
    ? Math.max(
        (boxW.value * Math.cos(rad) + boxH.value * Math.sin(rad)) / dims.w,
        (boxW.value * Math.sin(rad) + boxH.value * Math.cos(rad)) / dims.h
      )
    : 0;
  const minAllowedScale = Math.max(minScaleNeeded, angleBoost);
  if (imgScale.value < minAllowedScale) {
    imgScale.value = minAllowedScale;
  }
  const maxAllowedScale = Math.max(baseFitScale.value * 8, minAllowedScale * 5);
  if (imgScale.value > maxAllowedScale) {
    imgScale.value = maxAllowedScale;
  }

  // 把裁剪框四角逆旋转回图片局部坐标系约束偏移（严格零黑边）
  const halfImgW = (dims.w * imgScale.value) / 2;
  const halfImgH = (dims.h * imgScale.value) / 2;
  const halfBoxRotW = (boxW.value * Math.cos(rad) + boxH.value * Math.sin(rad)) / 2;
  const halfBoxRotH = (boxW.value * Math.sin(rad) + boxH.value * Math.cos(rad)) / 2;

  const boxCenterX = boxL.value + boxW.value / 2;
  const boxCenterY = boxT.value + boxH.value / 2;
  const stageCenterX = stageW.value / 2;
  const stageCenterY = stageH.value / 2;

  const maxShiftX = Math.max(0, halfImgW - halfBoxRotW);
  const maxShiftY = Math.max(0, halfImgH - halfBoxRotH);

  const desiredCenterX = stageCenterX + imgOffsetX.value;
  const desiredCenterY = stageCenterY + imgOffsetY.value;

  const clampedCenterX = Math.min(boxCenterX + maxShiftX, Math.max(boxCenterX - maxShiftX, desiredCenterX));
  const clampedCenterY = Math.min(boxCenterY + maxShiftY, Math.max(boxCenterY - maxShiftY, desiredCenterY));

  imgOffsetX.value = clampedCenterX - stageCenterX;
  imgOffsetY.value = clampedCenterY - stageCenterY;
};

const enterCroppingMode = () => {
  if (!activeItem.value) return;
  cropImgLoaded.value = false;
  baseRotate.value = 0;
  fineAngle.value = 0;
  flipH.value = false;
  flipV.value = false;
  isCropping.value = true;
};

const cancelCropping = () => {
  isCropping.value = false;
};

const resetCropSession = () => {
  baseRotate.value = 0;
  fineAngle.value = 0;
  flipH.value = false;
  flipV.value = false;
  nextTick(() => initCropLayout(false));
};

const onCropImgLoad = () => {
  if (!cropImgRef.value) return;
  natW.value = cropImgRef.value.naturalWidth || 1;
  natH.value = cropImgRef.value.naturalHeight || 1;
  cropImgLoaded.value = true;
  nextTick(() => initCropLayout(false));
};

const onCropImgError = () => {
  isCropping.value = false;
};

const applyRatioPreset = (preset) => {
  activeRatioKey.value = preset.key;
  activeRatioVal.value = preset.ratio;
  if (!cropImgLoaded.value) return;
  if (preset.ratio === null) return; // 切到“自由”保持当前裁剪框尺寸不动，立即可任意拖动

  const dims = orthoDims.value;
  const targetRatio = preset.ratio === 'original' ? dims.w / dims.h : preset.ratio;
  const bounds = getImageStageBounds();
  const availW = Math.max(64, bounds.right - bounds.left);
  const availH = Math.max(64, bounds.bottom - bounds.top);

  const cx = boxL.value + boxW.value / 2;
  const cy = boxT.value + boxH.value / 2;

  let nw = Math.min(availW, Math.max(boxW.value, Math.min(availW, availH * targetRatio)));
  let nh = nw / targetRatio;
  if (nh > availH) {
    nh = availH;
    nw = nh * targetRatio;
  }

  let nl = cx - nw / 2;
  let nt = cy - nh / 2;
  nl = Math.max(bounds.left, Math.min(bounds.right - nw, nl));
  nt = Math.max(bounds.top, Math.min(bounds.bottom - nh, nt));

  boxW.value = Math.round(nw);
  boxH.value = Math.round(nh);
  boxL.value = Math.round(nl);
  boxT.value = Math.round(nt);
  ensureImageCoversBox();
};

const rotate90 = (delta) => {
  baseRotate.value = ((baseRotate.value + delta) % 360 + 360) % 360;
  nextTick(() => initCropLayout(true));
};

const setFineAngle = (deg) => {
  fineAngle.value = deg;
  ensureImageCoversBox();
};

const onFineAngleInput = (e) => {
  let val = Number(e.target.value) || 0;
  // 0° 附近 1° 磁吸归零
  if (Math.abs(val) <= 1) val = 0;
  fineAngle.value = val;
  ensureImageCoversBox();
};

const toggleFlipH = () => {
  flipH.value = !flipH.value;
};

const toggleFlipV = () => {
  flipV.value = !flipV.value;
};

// ==================== 手柄拖拽：Pointer Capture 8 方向任意独立调节长宽（手机/电脑 100% 丝滑） ====================
let activeResizeSession = null;

const onResizePointerDown = (e, dir) => {
  if (!cropImgLoaded.value) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  try { e.currentTarget?.setPointerCapture?.(e.pointerId); } catch (_) {}

  const dims = orthoDims.value;
  const lockedRatio = activeRatioVal.value === 'original' ? dims.w / dims.h : activeRatioVal.value;

  activeResizeSession = {
    pointerId: e.pointerId,
    dir,
    startX: e.clientX,
    startY: e.clientY,
    initL: boxL.value,
    initT: boxT.value,
    initW: boxW.value,
    initH: boxH.value,
    initR: boxL.value + boxW.value,
    initB: boxT.value + boxH.value,
    bounds: getImageStageBounds(),
    lockedRatio
  };
  isInteractingBox.value = true;
};

const onResizePointerMove = (e) => {
  const s = activeResizeSession;
  if (!s || e.pointerId !== s.pointerId) return;
  const dx = e.clientX - s.startX;
  const dy = e.clientY - s.startY;
  const { dir, initL, initT, initW, initH, initR, initB, bounds, lockedRatio } = s;
  const minEdge = 44;

  let nL = initL;
  let nT = initT;
  let nR = initR;
  let nB = initB;

  if (!lockedRatio) {
    // ★ 自由模式：上下左右四条边框与四个角完全独立无锁，任意自定义长宽！
    if (dir.includes('w')) {
      nL = Math.max(bounds.left, Math.min(initR - minEdge, initL + dx));
    }
    if (dir.includes('e')) {
      nR = Math.min(bounds.right, Math.max(initL + minEdge, initR + dx));
    }
    if (dir.includes('n')) {
      nT = Math.max(bounds.top, Math.min(initB - minEdge, initT + dy));
    }
    if (dir.includes('s')) {
      nB = Math.min(bounds.bottom, Math.max(initT + minEdge, initB + dy));
    }
  } else {
    // 固定比例模式：4 条边与 4 个角均以对应锚点平滑等比缩放
    const r = lockedRatio;
    if (dir === 'e' || dir === 'w') {
      if (dir === 'e') {
        nR = Math.min(bounds.right, Math.max(initL + minEdge, initR + dx));
      } else {
        nL = Math.max(bounds.left, Math.min(initR - minEdge, initL + dx));
      }
      let w = nR - nL;
      let h = w / r;
      const cy = (initT + initB) / 2;
      const maxH = Math.min((cy - bounds.top) * 2, (bounds.bottom - cy) * 2);
      if (h > maxH) {
        h = maxH;
        w = h * r;
        if (dir === 'e') nR = nL + w;
        else nL = nR - w;
      }
      nT = cy - h / 2;
      nB = cy + h / 2;
    } else if (dir === 'n' || dir === 's') {
      if (dir === 's') {
        nB = Math.min(bounds.bottom, Math.max(initT + minEdge, initB + dy));
      } else {
        nT = Math.max(bounds.top, Math.min(initB - minEdge, initT + dy));
      }
      let h = nB - nT;
      let w = h * r;
      const cx = (initL + initR) / 2;
      const maxW = Math.min((cx - bounds.left) * 2, (bounds.right - cx) * 2);
      if (w > maxW) {
        w = maxW;
        h = w / r;
        if (dir === 's') nB = nT + h;
        else nT = nB - h;
      }
      nL = cx - w / 2;
      nR = cx + w / 2;
    } else {
      const anchorX = dir.includes('w') ? initR : initL;
      const anchorY = dir.includes('n') ? initB : initT;
      const rawW = dir.includes('w') ? initW - dx : initW + dx;
      const rawH = dir.includes('n') ? initH - dy : initH + dy;
      let w = Math.max(minEdge, Math.abs(dx) >= Math.abs(dy) ? rawW : rawH * r);
      let h = w / r;
      if (h < minEdge) {
        h = minEdge;
        w = h * r;
      }
      const maxW = dir.includes('w') ? anchorX - bounds.left : bounds.right - anchorX;
      const maxH = dir.includes('n') ? anchorY - bounds.top : bounds.bottom - anchorY;
      if (w > maxW) {
        w = maxW;
        h = w / r;
      }
      if (h > maxH) {
        h = maxH;
        w = h * r;
      }
      nL = dir.includes('w') ? anchorX - w : anchorX;
      nR = dir.includes('w') ? anchorX : anchorX + w;
      nT = dir.includes('n') ? anchorY - h : anchorY;
      nB = dir.includes('n') ? anchorY : anchorY + h;
    }
  }

  boxL.value = Math.round(nL);
  boxT.value = Math.round(nT);
  boxW.value = Math.max(minEdge, Math.round(nR - nL));
  boxH.value = Math.max(minEdge, Math.round(nB - nT));
  if (fineAngle.value !== 0) {
    ensureImageCoversBox();
  }
};

const onResizePointerUp = (e) => {
  if (!activeResizeSession || e.pointerId !== activeResizeSession.pointerId) return;
  try { e.currentTarget?.releasePointerCapture?.(e.pointerId); } catch (_) {}
  activeResizeSession = null;
  isInteractingBox.value = false;
  ensureImageCoversBox();
};

// ==================== 按住裁剪框内部拖动：Pointer Capture 平移裁剪框选区 ====================
let activeBoxDragSession = null;

const onCropBoxPointerDown = (e) => {
  if (!cropImgLoaded.value || pinching) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (activeBoxDragSession) {
    // 第二根手指按下，取消单指拖拽，让双指捏合接管
    activeBoxDragSession = null;
    isInteractingBox.value = false;
    return;
  }
  try { e.currentTarget?.setPointerCapture?.(e.pointerId); } catch (_) {}
  activeBoxDragSession = {
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    initL: boxL.value,
    initT: boxT.value,
    bounds: getImageStageBounds()
  };
  isInteractingBox.value = true;
};

const onCropBoxPointerMove = (e) => {
  const s = activeBoxDragSession;
  if (!s || e.pointerId !== s.pointerId || pinching) return;
  const dx = e.clientX - s.startX;
  const dy = e.clientY - s.startY;
  const maxL = Math.max(s.bounds.left, s.bounds.right - boxW.value);
  const maxT = Math.max(s.bounds.top, s.bounds.bottom - boxH.value);
  boxL.value = Math.round(Math.min(maxL, Math.max(s.bounds.left, s.initL + dx)));
  boxT.value = Math.round(Math.min(maxT, Math.max(s.bounds.top, s.initT + dy)));
};

const onCropBoxPointerUp = (e) => {
  if (!activeBoxDragSession || e.pointerId !== activeBoxDragSession.pointerId) return;
  try { e.currentTarget?.releasePointerCapture?.(e.pointerId); } catch (_) {}
  activeBoxDragSession = null;
  isInteractingBox.value = false;
};

// ==================== 舞台拖拽底图 / 双指捏合缩放 / 鼠标滚轮缩放 ====================
let activeStageDrag = null;
let pinching = false;
let pinchStartDist = 1;
let pinchStartScale = 1;

const onStagePointerDown = (e) => {
  if (!isCropping.value || !cropImgLoaded.value || pinching) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  try { e.currentTarget?.setPointerCapture?.(e.pointerId); } catch (_) {}
  activeStageDrag = {
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    initOx: imgOffsetX.value,
    initOy: imgOffsetY.value
  };
};

const onStagePointerMove = (e) => {
  if (!activeStageDrag || e.pointerId !== activeStageDrag.pointerId || pinching) return;
  imgOffsetX.value = activeStageDrag.initOx + (e.clientX - activeStageDrag.startX);
  imgOffsetY.value = activeStageDrag.initOy + (e.clientY - activeStageDrag.startY);
  ensureImageCoversBox();
};

const onStagePointerUp = (e) => {
  if (!activeStageDrag || e.pointerId !== activeStageDrag.pointerId) return;
  try { e.currentTarget?.releasePointerCapture?.(e.pointerId); } catch (_) {}
  activeStageDrag = null;
};

let previewSwipeStartX = 0;
let previewSwipeStartY = 0;
let previewSwiping = false;

const onStageTouchStart = (e) => {
  if (!isCropping.value) {
    if (items.value.length > 1 && e.touches.length === 1) {
      previewSwiping = true;
      previewSwipeStartX = e.touches[0].clientX;
      previewSwipeStartY = e.touches[0].clientY;
    }
    return;
  }
  if (!cropImgLoaded.value) return;
  if (e.touches.length === 2) {
    activeStageDrag = null;
    activeBoxDragSession = null;
    activeResizeSession = null;
    isInteractingBox.value = false;
    pinching = true;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    pinchStartDist = Math.hypot(dx, dy) || 1;
    pinchStartScale = imgScale.value;
  }
};

const onStageTouchMove = (e) => {
  if (!isCropping.value || !cropImgLoaded.value) return;
  if (pinching && e.touches.length === 2) {
    if (e.cancelable) e.preventDefault();
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy) || 1;
    imgScale.value = pinchStartScale * (dist / pinchStartDist);
    ensureImageCoversBox();
  }
};

const onStageTouchEnd = (e) => {
  if (!isCropping.value) {
    if (previewSwiping && e.changedTouches && e.changedTouches.length > 0) {
      const dx = e.changedTouches[0].clientX - previewSwipeStartX;
      const dy = e.changedTouches[0].clientY - previewSwipeStartY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0 && activeIndex.value < items.value.length - 1) activeIndex.value += 1;
        else if (dx > 0 && activeIndex.value > 0) activeIndex.value -= 1;
      }
    }
    previewSwiping = false;
    return;
  }
  if (!e.touches || e.touches.length < 2) {
    pinching = false;
  }
};

const onStageWheel = (e) => {
  if (!isCropping.value || !cropImgLoaded.value) return;
  const factor = e.deltaY < 0 ? 1.08 : 0.92;
  imgScale.value = imgScale.value * factor;
  ensureImageCoversBox();
};

// ==================== 高清离屏 Canvas 裁剪渲染（严格支持任意长宽、旋转、校平、镜像） ====================
const applyCurrentCrop = async () => {
  if (!cropImgLoaded.value || !cropImgRef.value || !activeItem.value || processing.value) return;
  processing.value = true;
  try {
    const imgEl = cropImgRef.value;
    const { w: outW, h: outH } = cropOutputDims.value;
    const canvasW = Math.max(32, outW);
    const canvasH = Math.max(32, outH);

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');

    const rawFile = activeItem.value.rawFile;
    const keepAlpha =
      props.mode === 'sticker' ||
      rawFile?.type === 'image/png' ||
      rawFile?.type === 'image/webp';
    const mimeType = keepAlpha ? 'image/png' : 'image/jpeg';
    const quality = mimeType === 'image/jpeg' ? 0.92 : undefined;

    if (!keepAlpha) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    const imgCenterX = stageW.value / 2 + imgOffsetX.value;
    const imgCenterY = stageH.value / 2 + imgOffsetY.value;
    const scaleXRatio = canvasW / boxW.value;
    const scaleYRatio = canvasH / boxH.value;

    const relCenterX = (imgCenterX - boxL.value) * scaleXRatio;
    const relCenterY = (imgCenterY - boxT.value) * scaleYRatio;
    const drawScaleX = (flipH.value ? -1 : 1) * imgScale.value * scaleXRatio;
    const drawScaleY = (flipV.value ? -1 : 1) * imgScale.value * scaleYRatio;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(relCenterX, relCenterY);
    ctx.rotate((totalAngleDeg.value * Math.PI) / 180);
    ctx.scale(drawScaleX, drawScaleY);
    ctx.drawImage(imgEl, -natW.value / 2, -natH.value / 2, natW.value, natH.value);
    ctx.restore();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, mimeType, quality));
    if (blob) {
      const baseName = (rawFile?.name || 'image').replace(/\.[^.]+$/, '');
      const ext = mimeType === 'image/png' ? '.png' : '.jpg';
      const croppedFile = new File([blob], `${baseName}_crop${ext}`, { type: mimeType });

      const target = activeItem.value;
      if (target.previewUrl && target.previewUrl !== target.rawUrl) {
        try { URL.revokeObjectURL(target.previewUrl); } catch (_) {}
      }
      target.activeFile = croppedFile;
      target.previewUrl = URL.createObjectURL(croppedFile);
      target.isCropped = true;
      target.editedSizeText = `${canvasW}×${canvasH}`;
    }
    isCropping.value = false;
  } catch (err) {
    console.error('[ImageCropperModal] 裁剪导出失败:', err);
    isCropping.value = false;
  } finally {
    processing.value = false;
  }
};

// ==================== 最终提交（预览态点击 发送 / 使用此头像 / 添加表情） ====================
const handleFinalConfirm = () => {
  if (processing.value || items.value.length === 0) return;
  const outputFiles = items.value.map((it) => it.activeFile);
  if (props.allowMultiple) {
    emit('confirm-batch', { files: outputFiles, useOriginal: useOriginalQuality.value });
  } else {
    emit('confirm', outputFiles[0]);
  }
};

const handleCloseAll = () => {
  if (processing.value) return;
  emit('cancel');
};

// ==================== 生命周期与 oo 飞船返回栈接入 ====================
const initFromProps = () => {
  cleanupItems();
  useOriginalQuality.value = false;
  const sourceList = [];
  if (Array.isArray(props.files) && props.files.length > 0) {
    sourceList.push(...props.files);
  } else if (props.file) {
    sourceList.push(props.file);
  }
  items.value = sourceList.filter(Boolean).map(createItemFromFile);
  activeIndex.value = 0;
  isCropping.value = false;
};

watch(
  () => [props.visible, props.file, props.files],
  ([vis]) => {
    if (vis) {
      initFromProps();
      registerBackHandler('image_cropper_modal', () => {
        if (isCropping.value) {
          cancelCropping();
          return true;
        }
        handleCloseAll();
        return true;
      });
    } else {
      unregisterBackHandler('image_cropper_modal');
      cleanupItems();
    }
  },
  { immediate: true }
);

const onWinResize = () => {
  if (props.visible && isCropping.value && cropImgLoaded.value) {
    initCropLayout(true);
  }
};

onMounted(() => {
  window.addEventListener('resize', onWinResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', onWinResize);
  unregisterBackHandler('image_cropper_modal');
  cleanupItems();
});
</script>

<style scoped>
.oo-media-editor-overlay {
  position: fixed;
  inset: 0;
  z-index: 200800;
  background: #060608;
  color: #ffffff;
  display: flex;
  flex-direction: column;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}

/* ==================== 顶部导航 ==================== */
.oo-ed-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: calc(env(safe-area-inset-top, 12px) + 10px) 16px 12px;
  background: rgba(14, 14, 18, 0.92);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  flex-shrink: 0;
  z-index: 10;
}

.oo-ed-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.oo-ed-title {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

.oo-ed-count-chip,
.oo-ed-dim-chip {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.92);
  font-variant-numeric: tabular-nums;
}

.oo-ed-nav-btn {
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.88);
  font-size: 15px;
  padding: 6px 10px;
  border-radius: 10px;
  cursor: pointer;
}

.oo-ed-nav-btn:active {
  background: rgba(255, 255, 255, 0.12);
}

.oo-ed-nav-btn.is-reset {
  color: #ffd60a;
  font-weight: 500;
}

.oo-ed-nav-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.oo-ed-nav-spacer {
  width: 56px;
}

.oo-ed-gif-tip {
  background: rgba(255, 196, 0, 0.14);
  color: #ffd666;
  font-size: 12px;
  text-align: center;
  padding: 7px 14px;
  border-bottom: 1px solid rgba(255, 196, 0, 0.22);
  flex-shrink: 0;
}

/* ==================== 中央舞台 ==================== */
.oo-ed-stage {
  position: relative;
  flex: 1;
  min-height: 220px;
  overflow: hidden;
  background: radial-gradient(circle at center, #16161b 0%, #060608 100%);
}

.oo-ed-stage.is-cropping {
  cursor: grab;
}

.oo-ed-stage.is-cropping:active {
  cursor: grabbing;
}

/* 选图预览态 */
.oo-preview-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  box-sizing: border-box;
}

.oo-preview-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 12px;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.45);
}

.oo-preview-img.is-avatar-preview {
  max-width: min(82vw, 340px);
  max-height: min(56vh, 340px);
  border-radius: 18px;
}

.oo-avatar-preview-guide {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.oo-avatar-circle-outline {
  width: min(72vw, 280px);
  height: min(72vw, 280px);
  border-radius: 50%;
  border: 1.5px dashed rgba(255, 255, 255, 0.55);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
}

.oo-preview-edited-tag,
.oo-preview-gif-tag {
  position: absolute;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.oo-preview-edited-tag {
  background: rgba(7, 193, 96, 0.85);
  color: #fff;
}

.oo-preview-gif-tag {
  background: rgba(255, 179, 0, 0.86);
  color: #111;
}

/* 裁剪态 */
.oo-ed-loading {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: rgba(255, 255, 255, 0.75);
  font-size: 13px;
  z-index: 6;
}

.oo-ed-spinner {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2.5px solid rgba(255, 255, 255, 0.2);
  border-top-color: #fff;
  animation: ooEdSpin 0.8s linear infinite;
}

@keyframes ooEdSpin {
  to { transform: rotate(360deg); }
}

.oo-crop-source-img {
  position: absolute;
  top: 50%;
  left: 50%;
  max-width: none !important;
  max-height: none !important;
  transform-origin: center center;
  pointer-events: none;
  will-change: transform;
}

.oo-crop-mask-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.oo-crop-box {
  position: absolute;
  border: 1.5px solid rgba(255, 255, 255, 0.96);
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.64);
  pointer-events: auto;
  cursor: move;
  box-sizing: border-box;
}

.oo-crop-circle-guide {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1.5px dashed rgba(255, 255, 255, 0.86);
  pointer-events: none;
}

.oo-grid-line {
  position: absolute;
  background: rgba(255, 255, 255, 0.34);
  pointer-events: none;
  opacity: 0.55;
  transition: opacity 0.16s ease;
}

.oo-crop-box.is-interacting .oo-grid-line {
  opacity: 0.92;
}

.oo-grid-line.h1 { left: 0; right: 0; top: 33.333%; height: 1px; }
.oo-grid-line.h2 { left: 0; right: 0; top: 66.666%; height: 1px; }
.oo-grid-line.v1 { top: 0; bottom: 0; left: 33.333%; width: 1px; }
.oo-grid-line.v2 { top: 0; bottom: 0; left: 66.666%; width: 1px; }

.oo-crop-hud-pill {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.24);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  pointer-events: none;
  font-variant-numeric: tabular-nums;
}

/* 4 个加粗 L 型角标（44×44 超大隐形触控热区） */
.oo-handle {
  position: absolute;
  width: 44px;
  height: 44px;
  pointer-events: auto;
  z-index: 12;
}

.oo-handle::after {
  content: '';
  position: absolute;
  width: 20px;
  height: 20px;
  border-color: #ffffff;
  border-style: solid;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.55));
}

.corner-nw { top: -20px; left: -20px; cursor: nwse-resize; }
.corner-nw::after { top: 18px; left: 18px; border-width: 3.5px 0 0 3.5px; border-radius: 2px 0 0 0; }

.corner-ne { top: -20px; right: -20px; cursor: nesw-resize; }
.corner-ne::after { top: 18px; right: 18px; border-width: 3.5px 3.5px 0 0; border-radius: 0 2px 0 0; }

.corner-sw { bottom: -20px; left: -20px; cursor: nesw-resize; }
.corner-sw::after { bottom: 18px; left: 18px; border-width: 0 0 3.5px 3.5px; border-radius: 0 0 0 2px; }

.corner-se { bottom: -20px; right: -20px; cursor: nwse-resize; }
.corner-se::after { bottom: 18px; right: 18px; border-width: 0 3.5px 3.5px 0; border-radius: 0 0 2px 0; }

/* 4 条边居中苹果风粗白条手柄（支持上下左右任意自由拉长拉宽） */
.oo-edge-handle {
  position: absolute;
  pointer-events: auto;
  z-index: 11;
  display: flex;
  align-items: center;
  justify-content: center;
}

.oo-edge-handle::after {
  content: '';
  background: #ffffff;
  border-radius: 999px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
}

.edge-n {
  top: -20px;
  left: 20px;
  right: 20px;
  height: 40px;
  cursor: ns-resize;
  touch-action: none;
}
.edge-n::after { width: 38px; height: 4.5px; }

.edge-s {
  bottom: -20px;
  left: 20px;
  right: 20px;
  height: 40px;
  cursor: ns-resize;
  touch-action: none;
}
.edge-s::after { width: 38px; height: 4.5px; }

.edge-w {
  left: -20px;
  top: 20px;
  bottom: 20px;
  width: 40px;
  cursor: ew-resize;
  touch-action: none;
}
.edge-w::after { width: 4.5px; height: 38px; }

.edge-e {
  right: -20px;
  top: 20px;
  bottom: 20px;
  width: 40px;
  cursor: ew-resize;
  touch-action: none;
}
.edge-e::after { width: 4.5px; height: 38px; }

/* ==================== 底部控制栏 ==================== */
.oo-ed-footer {
  background: rgba(16, 16, 20, 0.96);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  padding: 10px 16px calc(env(safe-area-inset-bottom, 12px) + 12px);
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex-shrink: 0;
  z-index: 10;
}

/* 缩略图条 */
.oo-thumb-strip {
  display: flex;
  align-items: center;
  gap: 10px;
  overflow-x: auto;
  padding: 2px 0 4px;
  scrollbar-width: none;
}
.oo-thumb-strip::-webkit-scrollbar { display: none; }

.oo-thumb-item {
  position: relative;
  width: 54px;
  height: 54px;
  border-radius: 10px;
  overflow: hidden;
  border: 2px solid transparent;
  flex-shrink: 0;
  cursor: pointer;
  background: #222;
}

.oo-thumb-item.active {
  border-color: #07c160;
  box-shadow: 0 0 0 2px rgba(7, 193, 96, 0.28);
}

.oo-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.oo-thumb-crop-dot {
  position: absolute;
  left: 3px;
  bottom: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgba(7, 193, 96, 0.92);
  color: #fff;
  font-size: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.oo-thumb-remove {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: none;
  background: rgba(0, 0, 0, 0.68);
  color: #fff;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.oo-thumb-add-btn {
  width: 54px;
  height: 54px;
  border-radius: 10px;
  border: 1.5px dashed rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.85);
  font-size: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
}

/* 预览态底栏 */
.oo-preview-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  max-width: 640px;
  width: 100%;
  margin: 0 auto;
}

.oo-toolbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.oo-crop-trigger-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: transform 0.14s ease, background 0.16s ease;
}

.oo-crop-trigger-btn:active {
  transform: scale(0.95);
}

.oo-crop-trigger-btn.is-edited {
  background: rgba(7, 193, 96, 0.2);
  border-color: rgba(7, 193, 96, 0.65);
  color: #5ef29d;
}

.oo-original-toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.86);
}

.oo-original-toggle input {
  display: none;
}

.oo-original-check {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.5);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all 0.16s ease;
}

.oo-original-check.checked {
  background: #07c160;
  border-color: #07c160;
}

.oo-send-primary-btn {
  height: 38px;
  min-width: 94px;
  padding: 0 18px;
  border-radius: 999px;
  border: none;
  background: linear-gradient(135deg, #07c160 0%, #10b981 100%);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(7, 193, 96, 0.34);
}

.oo-send-primary-btn:active {
  transform: scale(0.96);
}

/* 裁剪态精密校平条 */
.oo-straighten-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 520px;
  width: 100%;
  margin: 0 auto;
}

.oo-straighten-val {
  min-width: 40px;
  font-size: 12px;
  font-weight: 600;
  text-align: right;
  color: rgba(255, 255, 255, 0.68);
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}

.oo-straighten-val.active {
  color: #ffd60a;
}

.oo-straighten-slider {
  flex: 1;
  accent-color: #ffd60a;
  height: 4px;
  cursor: pointer;
}

.oo-zoom-readout {
  min-width: 42px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.62);
  font-variant-numeric: tabular-nums;
}

/* 比例预设条 */
.oo-ratio-strip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  flex-wrap: wrap;
}

.oo-ratio-chip {
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.84);
  font-size: 12px;
  padding: 5px 11px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.16s ease;
}

.oo-ratio-chip.active {
  background: #ffffff;
  color: #101014;
  border-color: #ffffff;
  font-weight: 600;
}

/* 裁剪态底部动作行 */
.oo-crop-actions-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  max-width: 520px;
  width: 100%;
  margin: 0 auto;
}

.oo-transform-btns {
  display: flex;
  align-items: center;
  gap: 8px;
}

.oo-tool-icon-btn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.oo-tool-icon-btn.active {
  background: rgba(255, 214, 10, 0.22);
  border-color: rgba(255, 214, 10, 0.72);
  color: #ffd60a;
}

.oo-tool-icon-btn:active {
  transform: scale(0.92);
}

.oo-crop-done-btn {
  height: 38px;
  min-width: 112px;
  padding: 0 20px;
  border-radius: 999px;
  border: none;
  background: linear-gradient(135deg, #07c160 0%, #10b981 100%);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(7, 193, 96, 0.34);
}

.oo-crop-done-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.oo-editor-fade-enter-active,
.oo-editor-fade-leave-active {
  transition: opacity 0.2s ease;
}

.oo-editor-fade-enter-from,
.oo-editor-fade-leave-to {
  opacity: 0;
}

.hud-pop-enter-active,
.hud-pop-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.hud-pop-enter-from,
.hud-pop-leave-to {
  opacity: 0;
  transform: translateX(-50%) scale(0.92);
}
</style>
