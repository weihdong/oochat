<template>
  <div class="atlas-overlay" @click.self="$emit('close')">
    <div class="atlas-notebook">
      <!-- 顶部暖黄波点手账视觉区（致敬抖音精灵图鉴审美） -->
      <div class="atlas-hero">
        <button type="button" class="atlas-nav-btn left" @click="$emit('close')" title="返回">
          <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
        </button>

        <div class="atlas-hero-main">
          <div class="atlas-polaroid">
            <img :src="activeMeta.badgeSvg" :alt="activeMeta.name" class="polaroid-img" />
            <span class="polaroid-clip">📎</span>
          </div>
          <div class="atlas-title-block">
            <div class="atlas-art-title">精灵图鉴</div>
            <div class="atlas-sub-meta">与 {{ targetName }} 共养 · Lv.{{ spriteState?.level || 1 }}</div>
            <div class="atlas-tabs">
              <button
                v-for="t in filterTabs"
                :key="t.id"
                type="button"
                class="atlas-tab-pill"
                :class="{ active: viewMode === 'atlas' && activeFilter === t.id }"
                @click="viewMode = 'atlas'; activeFilter = t.id"
              >
                {{ t.label }}
              </button>
            </div>
          </div>
        </div>

        <button type="button" class="atlas-nav-btn right" @click="viewMode = viewMode === 'tasks' ? 'atlas' : 'tasks'" title="任务与抽卡">
          <span class="nav-ticket-badge" v-if="(spriteState?.claimableCount || 0) > 0">{{ spriteState.claimableCount }}</span>
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
        </button>
      </div>

      <!-- 主手账纸页 -->
      <div class="atlas-sheet">
        <!-- 顶部进度条 + 抽卡/任务快捷条 -->
        <div class="atlas-progress-card">
          <img :src="activeMeta.badgeSvg" class="prog-mini-sprite" />
          <div class="prog-center">
            <div class="prog-top-row">
              <span class="prog-label">图鉴收集进度</span>
              <span class="prog-count">{{ unlockedCount }}/{{ SPRITE_CATALOG.length }}</span>
            </div>
            <div class="prog-track">
              <div class="prog-fill" :style="{ width: Math.round((unlockedCount / SPRITE_CATALOG.length) * 100) + '%' }"></div>
            </div>
          </div>
        </div>

        <!-- 抽卡券与功能切换栏（极简纯文字无冗余图标） -->
        <div class="atlas-action-strip">
          <button
            type="button"
            class="strip-btn draw-btn"
            :disabled="drawing"
            @click="handleDrawSprite"
          >
            <span>{{ drawing ? '召唤中...' : '抽取精灵' }}</span>
            <span class="ticket-chip">×{{ spriteState?.drawTickets || 0 }}</span>
          </button>
          <button
            type="button"
            class="strip-btn task-btn"
            :class="{ active: viewMode === 'tasks' }"
            @click="viewMode = viewMode === 'tasks' ? 'atlas' : 'tasks'"
          >
            <span>{{ viewMode === 'tasks' ? '返回图鉴' : '聊天任务' }}</span>
            <span v-if="viewMode !== 'tasks' && (spriteState?.claimableCount || 0) > 0" class="claim-dot">{{ spriteState.claimableCount }}可领</span>
          </button>
        </div>

        <!-- A. 2 列精灵卡片网格（未获得灰态 / 已获得彩态） -->
        <div v-if="viewMode === 'atlas'" class="atlas-grid">
          <div
            v-for="item in filteredSprites"
            :key="item.id"
            class="sprite-card"
            :class="{
              'is-unlocked': isUnlocked(item.id),
              'is-active': spriteState?.activeSpriteId === item.id
            }"
            @click="openCardDetail(item)"
          >
            <div class="card-rarity" v-if="isUnlocked(item.id)">{{ item.rarity }}</div>
            <div class="card-equip-badge" v-if="spriteState?.activeSpriteId === item.id">陪伴中</div>

            <div class="card-art-stage" :style="isUnlocked(item.id) ? { background: item.bgGrad } : {}">
              <img :src="item.badgeSvg" :alt="item.name" class="card-sprite-img" :class="{ 'is-locked': !isUnlocked(item.id) }" />
            </div>

            <div class="card-name-row">
              <span class="card-dash"></span>
              <span class="card-name">{{ item.name }}</span>
              <span class="card-dash"></span>
            </div>
            <div class="card-status" :class="{ 'is-got': isUnlocked(item.id) }">
              {{ spriteState?.activeSpriteId === item.id ? '点击 3D 查看' : (isUnlocked(item.id) ? '已获得 · 3D查看' : '未获得') }}
            </div>
          </div>
        </div>

        <!-- B. 聊天任务列表（连续聊天天数、消息次数、深夜谈心等） -->
        <div v-else class="tasks-list-wrap">
          <div class="tasks-tip">和 {{ targetName }} 一起聊天即可自动累积进度，领取抽卡券解锁更多 3D 精灵！</div>
          <div
            v-for="task in (spriteState?.tasks || [])"
            :key="task.id"
            class="task-card"
            :class="{ 'is-claimed': task.claimed, 'can-claim': task.canClaim }"
          >
            <div class="task-info">
              <div class="task-title">{{ task.title }}</div>
              <div class="task-desc">{{ task.desc }}（{{ task.current }}/{{ task.target }}）</div>
              <div class="task-bar">
                <div class="task-bar-fill" :style="{ width: Math.min(100, Math.round((task.current / task.target) * 100)) + '%' }"></div>
              </div>
            </div>
            <button
              type="button"
              class="task-claim-btn"
              :disabled="!task.canClaim || claimingId === task.id"
              @click="handleClaimTask(task)"
            >
              <template v-if="task.claimed">已领取</template>
              <template v-else-if="task.canClaim">{{ claimingId === task.id ? '领取中' : `领取 ×${task.rewardTickets}` }}</template>
              <template v-else>进行中</template>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 3D 精灵卡片详情旋转检视弹窗 -->
    <Transition name="fade-zoom">
      <div v-if="inspectSprite" class="inspect-overlay" @click.self="inspectSprite = null">
        <div class="inspect-card" :style="{ '--sp-accent': inspectSprite.accent }">
          <button type="button" class="inspect-close" @click="inspectSprite = null">✕</button>

          <div class="inspect-badge-row">
            <span class="inspect-series">{{ inspectSprite.seriesName }}</span>
            <span class="inspect-rarity">{{ inspectSprite.rarity }}</span>
          </div>

          <div class="inspect-3d-stage" :style="{ background: inspectSprite.bgGrad }">
            <Sprite3DViewer :spriteId="inspectSprite.id" :interactive="true" :autoRotate="true" :cameraZ="4.2" />
            <div class="inspect-3d-hint">拖动 360° 旋转查看模型</div>
          </div>

          <div class="inspect-info">
            <div class="inspect-title">{{ inspectSprite.name }}</div>
            <p class="inspect-desc">{{ inspectSprite.desc }}</p>
          </div>

          <div v-if="isUnlocked(inspectSprite.id)" class="inspect-actions">
            <div class="rename-row">
              <input v-model.trim="renameInput" type="text" maxlength="12" placeholder="给它起个专属昵称（可选）" class="rename-input" />
            </div>
            <button
              type="button"
              class="inspect-primary-btn"
              :disabled="selecting"
              @click="equipSprite(inspectSprite.id)"
            >
              {{ spriteState?.activeSpriteId === inspectSprite.id ? (renameInput ? '保存专属昵称' : '当前正在陪伴你们') : '设为左上角陪伴精灵' }}
            </button>
          </div>
          <div v-else class="inspect-actions">
            <button type="button" class="inspect-primary-btn is-draw" :disabled="drawing" @click="inspectSprite = null; handleDrawSprite()">
              尚未获得 · 抽取精灵（剩余 {{ spriteState?.drawTickets || 0 }} 次）
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 抽卡开箱惊喜弹窗 -->
    <Transition name="fade-zoom">
      <div v-if="drawResult" class="inspect-overlay" @click.self="drawResult = null">
        <div class="inspect-card draw-celebrate-card">
          <div class="celebrate-banner">{{ drawResult.isNew ? '解锁全新精灵' : '重复召唤 · 亲密度提升' }}</div>
          <div class="inspect-3d-stage" :style="{ background: getSpriteMeta(drawResult.drawnSprite.id).bgGrad }">
            <Sprite3DViewer :spriteId="drawResult.drawnSprite.id" :interactive="true" :autoRotate="true" :cameraZ="4.1" />
          </div>
          <div class="inspect-info">
            <div class="inspect-title">{{ drawResult.drawnSprite.name }}</div>
            <p class="inspect-desc">亲密度 +{{ drawResult.bonusIntimacy }} · 拖动即可 360° 欣赏你的新伙伴！</p>
          </div>
          <button type="button" class="inspect-primary-btn" @click="drawResult = null">太棒了，收进图鉴</button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, defineAsyncComponent } from 'vue';
import { SPRITE_CATALOG, getSpriteMeta } from '../utils/spriteCatalog';
import { getApiBase } from '../utils/endpoint';

const Sprite3DViewer = defineAsyncComponent(() => import('./Sprite3DViewer.vue'));

const props = defineProps({
  currentUser: { type: String, required: true },
  targetId: { type: String, required: true },
  targetName: { type: String, default: '' },
  spriteState: { type: Object, default: null }
});

const emit = defineEmits(['close', 'state-updated', 'toast']);

const viewMode = ref('atlas'); // 'atlas' | 'tasks'
const activeFilter = ref('all'); // 'collection' | 'series' | 'all'
const inspectSprite = ref(null);
const renameInput = ref('');
const drawing = ref(false);
const claimingId = ref('');
const selecting = ref(false);
const drawResult = ref(null);

const filterTabs = [
  { id: 'collection', label: '典藏' },
  { id: 'series', label: '系列' },
  { id: 'all', label: '全部' }
];

const activeMeta = computed(() => getSpriteMeta(props.spriteState?.activeSpriteId || 'citrus_babe'));

const unlockedSet = computed(() => new Set(props.spriteState?.unlockedIds || ['citrus_babe']));
const unlockedCount = computed(() => unlockedSet.value.size);
const isUnlocked = (id) => unlockedSet.value.has(id);

const filteredSprites = computed(() => {
  if (activeFilter.value === 'all') return SPRITE_CATALOG;
  return SPRITE_CATALOG.filter((s) => s.category === activeFilter.value);
});

const openCardDetail = (item) => {
  inspectSprite.value = item;
  renameInput.value = props.spriteState?.activeSpriteId === item.id ? (props.spriteState?.customName || '') : '';
};

const handleClaimTask = async (task) => {
  if (!task.canClaim || claimingId.value) return;
  claimingId.value = task.id;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/sprite/claim-task`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userA: props.currentUser, userB: props.targetId, taskId: task.id })
    });
    const data = await res.json();
    if (data && data.success && data.state) {
      emit('state-updated', data.state);
      emit('toast', `领取成功！获得抽卡券 ×${data.reward?.tickets || 1}、亲密度 +${data.reward?.intimacy || 20}`);
    } else {
      emit('toast', data?.error || '领取失败');
    }
  } catch (_) {
    emit('toast', '网络异常，请稍后重试');
  } finally {
    claimingId.value = '';
  }
};

const handleDrawSprite = async () => {
  if (drawing.value) return;
  if ((props.spriteState?.drawTickets || 0) < 1) {
    viewMode.value = 'tasks';
    emit('toast', '抽卡券不足，先去领取聊天任务奖励吧~');
    return;
  }
  drawing.value = true;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/sprite/draw`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userA: props.currentUser, userB: props.targetId })
    });
    const data = await res.json();
    if (data && data.success && data.state) {
      emit('state-updated', data.state);
      drawResult.value = data;
    } else {
      emit('toast', data?.error || '抽卡失败');
    }
  } catch (_) {
    emit('toast', '召唤超时，请重试');
  } finally {
    drawing.value = false;
  }
};

const equipSprite = async (spriteId) => {
  if (selecting.value) return;
  selecting.value = true;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/sprite/select`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userA: props.currentUser,
        userB: props.targetId,
        spriteId,
        customName: renameInput.value
      })
    });
    const data = await res.json();
    if (data && data.success && data.state) {
      emit('state-updated', data.state);
      emit('toast', `已切换为「${data.state.activeSpriteName}」陪伴你们！`);
      inspectSprite.value = null;
    } else {
      emit('toast', data?.error || '切换失败');
    }
  } catch (_) {
    emit('toast', '切换失败，请重试');
  } finally {
    selecting.value = false;
  }
};
</script>

<style scoped>
.atlas-overlay {
  position: fixed;
  inset: 0;
  z-index: 100080;
  background: rgba(20, 16, 12, 0.56);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
}

.atlas-notebook {
  width: 100%;
  max-width: 440px;
  height: 88dvh;
  max-height: 790px;
  border-radius: 30px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: radial-gradient(circle at 82% 8%, #fff6c2 0%, #ffe68e 42%, #ffd66e 100%);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
  border: 2.5px solid rgba(255, 255, 255, 0.75);
  position: relative;
}

.atlas-hero {
  position: relative;
  padding: 16px 16px 10px;
  flex-shrink: 0;
}

.atlas-nav-btn {
  position: absolute;
  top: 14px;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.6);
  color: #7c4a12;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 16px;
  z-index: 5;
  box-shadow: 0 3px 10px rgba(180, 100, 10, 0.14);
}
.atlas-nav-btn.left { left: 14px; }
.atlas-nav-btn.right { right: 14px; }

.nav-ticket-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 17px;
  height: 17px;
  border-radius: 999px;
  background: #ff3b30;
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
}

.atlas-hero-main {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-top: 26px;
  padding-left: 8px;
}

.atlas-polaroid {
  position: relative;
  width: 96px;
  height: 98px;
  background: #ffffff;
  border-radius: 14px;
  padding: 7px 7px 14px;
  transform: rotate(-6deg);
  box-shadow: 0 10px 22px rgba(168, 92, 14, 0.22);
  flex-shrink: 0;
}

.polaroid-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 8px;
  background: linear-gradient(135deg, #e0f2fe, #fff3c4);
}

.polaroid-clip {
  position: absolute;
  bottom: -10px;
  left: 4px;
  font-size: 20px;
  transform: rotate(-28deg);
}

.atlas-title-block {
  flex: 1;
  min-width: 0;
}

.atlas-art-title {
  font-size: 31px;
  font-weight: 900;
  letter-spacing: 2px;
  color: #f97316;
  text-shadow:
    2px 0 0 #fff, -2px 0 0 #fff, 0 2px 0 #fff, 0 -2px 0 #fff,
    2px 2px 0 #fff, -2px -2px 0 #fff, 0 5px 10px rgba(194, 65, 12, 0.22);
  line-height: 1.1;
}

.atlas-sub-meta {
  font-size: 11.5px;
  font-weight: 700;
  color: #9a5b13;
  margin: 4px 0 10px;
}

.atlas-tabs {
  display: flex;
  gap: 6px;
}

.atlas-tab-pill {
  border: none;
  padding: 6px 14px;
  border-radius: 12px 12px 4px 4px;
  font-size: 13px;
  font-weight: 800;
  background: rgba(255, 255, 255, 0.55);
  color: #9a5b13;
  cursor: pointer;
  transition: all 0.2s;
}

.atlas-tab-pill.active {
  background: #f97316;
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(249, 115, 22, 0.35);
}

.atlas-sheet {
  flex: 1;
  margin: 0 10px 10px;
  background: #fffdf5;
  border-radius: 24px;
  padding: 14px 14px 18px;
  overflow-y: auto;
  box-shadow: inset 0 2px 8px rgba(180, 110, 20, 0.08);
  border: 2px solid #f7b756;
}

.atlas-progress-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 16px;
  background: #ffffff;
  box-shadow: 0 4px 14px rgba(180, 110, 20, 0.09);
  margin-bottom: 12px;
}

.prog-mini-sprite {
  width: 38px;
  height: 38px;
  object-fit: contain;
}

.prog-center {
  flex: 1;
}

.prog-top-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.prog-label {
  font-size: 12px;
  font-weight: 700;
  color: #78350f;
}

.prog-count {
  font-size: 14px;
  font-weight: 900;
  color: #ea580c;
}

.prog-track {
  width: 100%;
  height: 9px;
  border-radius: 999px;
  background: #efe2cf;
  overflow: hidden;
}

.prog-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #ff9f1c, #f97316);
  transition: width 0.4s ease;
}

.atlas-action-strip {
  display: flex;
  gap: 10px;
  margin-bottom: 14px;
}

.strip-btn {
  flex: 1;
  height: 40px;
  border-radius: 14px;
  border: none;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: transform 0.16s;
}

.strip-btn:active {
  transform: scale(0.96);
}

.draw-btn {
  background: linear-gradient(135deg, #ff8c1a, #ff512f);
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(249, 115, 22, 0.3);
}

.ticket-chip {
  background: rgba(255, 255, 255, 0.25);
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
}

.task-btn {
  background: #fff3d6;
  color: #9a3412;
  border: 1.5px solid #fdba74;
}

.task-btn.active {
  background: #18181b;
  color: #ffffff;
  border-color: #18181b;
}

.claim-dot {
  background: #ef4444;
  color: #fff;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 999px;
}

.atlas-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.sprite-card {
  position: relative;
  border-radius: 20px;
  padding: 12px 10px 14px;
  background: #f4f4f6;
  border: 1.5px solid rgba(0, 0, 0, 0.05);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s;
}

.sprite-card.is-unlocked {
  background: #ffffff;
  border-color: rgba(249, 115, 22, 0.24);
}

.sprite-card.is-active {
  border: 2px solid #f97316;
  box-shadow: 0 8px 22px rgba(249, 115, 22, 0.2);
}

.sprite-card:hover {
  transform: translateY(-2px);
}

.card-rarity {
  position: absolute;
  top: 8px;
  left: 8px;
  font-size: 10px;
  font-weight: 900;
  padding: 2px 7px;
  border-radius: 8px;
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #fff;
  z-index: 2;
}

.card-equip-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 8px;
  background: #16a34a;
  color: #fff;
  z-index: 2;
}

.card-art-stage {
  width: 100%;
  height: 112px;
  border-radius: 14px;
  background: linear-gradient(145deg, #e5e7eb, #f3f4f6);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 10px;
}

.card-sprite-img {
  width: 84px;
  height: 84px;
  object-fit: contain;
  transition: transform 0.25s;
}

.card-sprite-img.is-locked {
  filter: grayscale(100%) contrast(0.92) opacity(0.76);
}

.card-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.card-dash {
  width: 14px;
  height: 1.5px;
  background: rgba(0, 0, 0, 0.14);
}

.card-name {
  font-size: 14px;
  font-weight: 800;
  color: #27272a;
}

.card-status {
  font-size: 11.5px;
  font-weight: 600;
  color: #a1a1aa;
}

.card-status.is-got {
  color: #ea580c;
}

/* 任务列表 */
.tasks-list-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tasks-tip {
  font-size: 12px;
  color: #9a5b13;
  background: #fef3c7;
  padding: 9px 12px;
  border-radius: 12px;
  line-height: 1.45;
}

.task-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid rgba(0, 0, 0, 0.06);
}

.task-card.can-claim {
  border-color: #fb923c;
  background: #fff7ed;
}

.task-info {
  flex: 1;
  min-width: 0;
}

.task-title {
  font-size: 13.5px;
  font-weight: 800;
  color: #18181b;
}

.task-desc {
  font-size: 11.5px;
  color: #71717a;
  margin: 3px 0 6px;
}

.task-bar {
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: #e5e7eb;
  overflow: hidden;
}

.task-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #ff9f1c, #f97316);
}

.task-claim-btn {
  flex-shrink: 0;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  border: none;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  background: #e4e4e7;
  color: #71717a;
}

.task-card.can-claim .task-claim-btn {
  background: linear-gradient(135deg, #ff8c1a, #f97316);
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(249, 115, 22, 0.35);
}

/* 3D 精灵检视卡片弹窗 */
.inspect-overlay {
  position: fixed;
  inset: 0;
  z-index: 100100;
  background: rgba(15, 15, 20, 0.62);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
}

.inspect-card {
  position: relative;
  width: 100%;
  max-width: 360px;
  background: #ffffff;
  border-radius: 28px;
  padding: 18px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.inspect-close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: rgba(0, 0, 0, 0.08);
  color: #333;
  font-size: 14px;
  cursor: pointer;
  z-index: 5;
}

.inspect-badge-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.inspect-series {
  font-size: 12px;
  font-weight: 700;
  color: #71717a;
  background: #f4f4f5;
  padding: 4px 10px;
  border-radius: 999px;
}

.inspect-rarity {
  font-size: 11px;
  font-weight: 900;
  padding: 3px 9px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #fff;
}

.inspect-3d-stage {
  position: relative;
  width: 100%;
  height: 250px;
  border-radius: 22px;
  overflow: hidden;
}

.inspect-3d-hint {
  position: absolute;
  bottom: 10px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 11px;
  font-weight: 700;
  color: #78350f;
  background: rgba(255, 255, 255, 0.78);
  padding: 4px 12px;
  border-radius: 999px;
  pointer-events: none;
  white-space: nowrap;
}

.inspect-info {
  text-align: center;
}

.inspect-title {
  font-size: 20px;
  font-weight: 900;
  color: #18181b;
  margin-bottom: 5px;
}

.inspect-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: #71717a;
}

.inspect-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rename-input {
  width: 100%;
  height: 40px;
  border-radius: 12px;
  border: 1.5px solid #e4e4e7;
  padding: 0 12px;
  font-size: 13.5px;
  outline: none;
  color: #18181b;
}

.rename-input:focus {
  border-color: #f97316;
}

.inspect-primary-btn {
  width: 100%;
  height: 44px;
  border-radius: 14px;
  border: none;
  background: linear-gradient(135deg, #ff8c1a, #f97316);
  color: #ffffff;
  font-size: 14.5px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(249, 115, 22, 0.3);
}

.inspect-primary-btn.is-draw {
  background: linear-gradient(135deg, #6366f1, #8b5cf6);
  box-shadow: 0 8px 20px rgba(99, 102, 241, 0.3);
}

.celebrate-banner {
  text-align: center;
  font-size: 16px;
  font-weight: 900;
  color: #ea580c;
}

.fade-zoom-enter-active, .fade-zoom-leave-active {
  transition: opacity 0.24s ease, transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.fade-zoom-enter-from, .fade-zoom-leave-to {
  opacity: 0;
  transform: scale(0.92);
}
</style>
