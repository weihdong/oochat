<template>
  <div
    class="oo-mail-container apple-mail-theme"
    :style="[dynamicBackgroundStyle, swipe.swipeStyle.value]"
    @touchstart="swipe.onSwipeStart"
    @touchmove="swipe.onSwipeMove"
    @touchend="swipe.onSwipeEnd"
  >
    <!-- 顶部苹果风悬浮透明顶栏（参考 oo网盘：左侧液态玻璃标题 + 右侧圆形液态玻璃菜单按钮） -->
    <header class="apple-mail-header">
      <div class="apple-mail-header-left">
        <NativeGlassButton size="md" :label="headerTitle" @click="handleHeaderTitleClick" />
      </div>

      <div class="apple-mail-header-right" ref="menuAnchorRef">
        <button
          ref="menuTriggerRef"
          type="button"
          class="drive-menu-trigger-btn mail-menu-trigger-btn oo-native-glass-btn lg-glass is-icon-only is-size-md"
          :class="{ 'is-open': isMenuOpen }"
          aria-label="邮箱菜单"
          aria-haspopup="menu"
          :aria-expanded="isMenuOpen"
          @touchstart.stop
          @touchmove.stop
          @touchend.stop
          @contextmenu.prevent
          @click.stop="toggleMenu"
        >
          <svg v-if="!isMenuOpen" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"></circle>
            <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"></circle>
            <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"></circle>
          </svg>
          <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <div v-if="isMenuOpen" class="mail-menu-backdrop" @click.stop.prevent="closeMenu" @touchstart.stop.prevent="closeMenu"></div>

        <Transition name="mail-menu-grow">
          <div
            v-if="isMenuOpen"
            class="drive-menu-panel mail-menu-panel lg-glass"
            role="menu"
            @click.stop
            @touchstart.stop
            @touchmove.stop
            @touchend.stop
          >
            <div class="mail-menu-scroll">
              <div class="mail-menu-section">快捷操作</div>
              <button type="button" class="mail-menu-item" @click="runMenuAction(() => openCompose())">
                <span>写邮件</span>
              </button>
              <button type="button" class="mail-menu-item" @click="runMenuAction(() => openSearch())">
                <span>搜索邮件</span>
              </button>
              <button type="button" class="mail-menu-item" @click="runMenuAction(() => toggleSelectMode())">
                <span>{{ isSelectMode ? '退出多选' : '多选管理' }}</span>
              </button>
              <button type="button" class="mail-menu-item" @click="runMenuAction(() => openNewCategoryDialog())">
                <span>新建分类</span>
              </button>
              <button type="button" class="mail-menu-item" @click="runMenuAction(() => refreshAll(true))">
                <span>刷新邮件</span>
              </button>

              <div class="mail-menu-divider"></div>
              <div class="mail-menu-section">信箱</div>
              <button type="button" class="mail-menu-item" :class="{ 'is-active': activeView === 'inbox' }" @click="runMenuAction(() => switchMailbox('inbox'))">
                <span>收件箱</span>
                <span class="mail-menu-count" v-if="unreadInboxCount > 0">{{ unreadInboxCount }}</span>
              </button>
              <button type="button" class="mail-menu-item" :class="{ 'is-active': activeView === 'sent' }" @click="runMenuAction(() => switchMailbox('sent'))">
                <span>已发送</span>
              </button>
              <button type="button" class="mail-menu-item" :class="{ 'is-active': activeView === 'drafts' }" @click="runMenuAction(() => switchMailbox('drafts'))">
                <span>草稿箱</span>
                <span class="mail-menu-count" v-if="drafts.length > 0">{{ drafts.length }}</span>
              </button>
              <button type="button" class="mail-menu-item" :class="{ 'is-active': activeView === 'starred' }" @click="runMenuAction(() => switchMailbox('starred'))">
                <span>星标邮件</span>
              </button>

              <template v-if="categories.length > 0">
                <div class="mail-menu-divider"></div>
                <div class="mail-menu-section">自定义分类</div>
                <button
                  v-for="cat in categories"
                  :key="cat.id"
                  type="button"
                  class="mail-menu-item"
                  :class="{ 'is-active': activeView === 'cat:' + cat.id }"
                  @click="runMenuAction(() => switchMailbox('cat:' + cat.id))"
                >
                  <span class="cat-dot-row">
                    <span class="cat-dot" :style="{ background: cat.color || '#007aff' }"></span>
                    <span>{{ cat.name }}</span>
                  </span>
                  <span class="mail-menu-count" v-if="getCategoryCount(cat.id) > 0">{{ getCategoryCount(cat.id) }}</span>
                </button>
              </template>

              <div class="mail-menu-divider"></div>
              <button type="button" class="mail-menu-item" :class="{ 'is-active': activeView === 'settings' }" @click="runMenuAction(() => openSettings())">
                <span>设置与分类规则</span>
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </header>

    <!-- 搜索栏浮层 -->
    <div v-if="showSearchBar && !readingEmail && !showCompose && activeView !== 'settings'" class="mail-search-strip">
      <div class="mail-search-box">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <input
          ref="searchInputRef"
          v-model.trim="searchQuery"
          type="text"
          class="mail-search-input"
          placeholder="搜索主题、发件人、正文关键词..."
          @keyup.enter="runSearch"
        />
        <button v-if="searchQuery" type="button" class="mail-search-clear" @click="searchQuery = ''; runSearch()">✕</button>
        <button type="button" class="mail-search-cancel" @click="closeSearch">取消</button>
      </div>
    </div>

    <!-- 主内容滚动区 -->
    <div class="apple-mail-scroll" :class="{ 'with-search': showSearchBar && !readingEmail && !showCompose && activeView !== 'settings' }">
      <div class="apple-mail-inner">

        <!-- A. 邮件详情阅读视图 -->
        <template v-if="readingEmail">
          <section class="apple-mail-card detail-card">
            <h1 class="detail-subject">{{ readingEmail.subject || '(无主题)' }}</h1>
            <div class="detail-meta-row">
              <div class="detail-avatar">{{ getSenderInitial(readingEmail) }}</div>
              <div class="detail-meta-info">
                <div class="detail-sender-line">
                  <span class="detail-sender-name">{{ readingEmail.name || readingEmail.sendEmail || '发件人' }}</span>
                  <span class="detail-time">{{ formatMailTime(readingEmail.createTime) }}</span>
                </div>
                <div class="detail-addr-line">{{ readingEmail.sendEmail }} → {{ readingEmail.toEmail || userEmail }}</div>
              </div>
            </div>

            <div class="detail-action-pills">
              <button type="button" class="detail-pill" @click="replyToEmail(readingEmail)">回复</button>
              <button type="button" class="detail-pill" @click="forwardEmail(readingEmail)">转发</button>
              <button type="button" class="detail-pill" :class="{ 'is-star': isStarred(readingEmail) }" @click="toggleStar(readingEmail)">
                {{ isStarred(readingEmail) ? '★ 已星标' : '☆ 星标' }}
              </button>
              <button type="button" class="detail-pill" @click="toggleReadSingle(readingEmail)">
                {{ isEmailUnread(readingEmail) ? '标为已读' : '标为未读' }}
              </button>
              <button v-if="categories.length" type="button" class="detail-pill" @click="openAssignCategory([readingEmail.emailId])">分类</button>
              <button type="button" class="detail-pill is-danger" @click="deleteEmails([readingEmail.emailId])">删除</button>
            </div>

            <div class="detail-divider"></div>

            <iframe
              v-if="readingEmail.content"
              :srcdoc="buildSafeEmailHtml(readingEmail.content)"
              sandbox="allow-same-origin"
              class="detail-html-frame"
              @load="resizeEmailIframe"
            ></iframe>
            <pre v-else class="detail-plain-body">{{ readingEmail.text || '（邮件正文为空）' }}</pre>
          </section>
        </template>

        <!-- B. 写邮件 / 回复 / 转发视图 -->
        <template v-else-if="showCompose">
          <section class="apple-mail-card compose-card">
            <div class="compose-row">
              <label>发件人</label>
              <div class="compose-readonly">{{ userEmail || `${currentUser}@example.com` }}</div>
            </div>
            <div class="compose-row">
              <label>收件人</label>
              <input v-model.trim="composeForm.to" type="text" placeholder="多个邮箱用逗号分隔" class="compose-input" />
            </div>
            <div class="compose-row">
              <label>抄送</label>
              <input v-model.trim="composeForm.cc" type="text" placeholder="选填" class="compose-input" />
            </div>
            <div class="compose-row">
              <label>主题</label>
              <input v-model.trim="composeForm.subject" type="text" placeholder="请输入邮件主题" class="compose-input" />
            </div>
            <textarea
              v-model="composeForm.body"
              class="compose-textarea"
              placeholder="撰写邮件正文..."
            ></textarea>
            <div class="compose-actions">
              <button type="button" class="compose-btn is-secondary" @click="saveDraft">存草稿</button>
              <button type="button" class="compose-btn is-secondary" @click="cancelCompose">取消</button>
              <button type="button" class="compose-btn is-primary" :disabled="sendingMail" @click="sendEmail">
                {{ sendingMail ? '发送中...' : '发送' }}
              </button>
            </div>
          </section>
        </template>

        <!-- C. 设置与自动分类规则视图 -->
        <template v-else-if="activeView === 'settings'">
          <div class="mail-section-title">邮箱账户</div>
          <section class="apple-mail-card">
            <div class="mail-setting-row">
              <span>当前地址</span>
              <span class="setting-val">{{ userEmail || `${currentUser}@example.com` }}</span>
            </div>
            <div class="mail-setting-row">
              <span>服务状态</span>
              <span class="setting-val" :style="{ color: authReady ? '#34c759' : '#ff9500' }">
                {{ authReady ? '已连接' : '连接中' }}
              </span>
            </div>
          </section>

          <div class="mail-section-title-row">
            <span class="mail-section-title">自定义分类</span>
            <button type="button" class="mail-mini-add" @click="openNewCategoryDialog">+ 新建分类</button>
          </div>
          <section class="apple-mail-card">
            <div v-if="categories.length === 0" class="mail-empty-inline">暂无分类，点击右上角新建</div>
            <div v-for="cat in categories" :key="cat.id" class="mail-setting-row">
              <span class="cat-dot-row">
                <span class="cat-dot" :style="{ background: cat.color || '#007aff' }"></span>
                <span>{{ cat.name }}</span>
              </span>
              <button type="button" class="mail-mini-del" @click="removeCategory(cat.id)">删除</button>
            </div>
          </section>

          <div class="mail-section-title-row">
            <span class="mail-section-title">自动分类规则（按关键词 / 主题 / 发件人）</span>
          </div>
          <section class="apple-mail-card rule-builder-card">
            <div class="rule-form-grid">
              <select v-model="newRule.field" class="rule-input">
                <option value="keyword">关键词（主题或正文）</option>
                <option value="subject">主题包含</option>
                <option value="sender">发件人包含</option>
              </select>
              <input v-model.trim="newRule.pattern" type="text" class="rule-input" placeholder="输入匹配内容，如：验证码、通知、github" />
              <select v-model="newRule.categoryId" class="rule-input">
                <option value="" disabled>选择目标分类</option>
                <option v-for="cat in categories" :key="cat.id" :value="cat.id">{{ cat.name }}</option>
              </select>
              <button type="button" class="compose-btn is-primary" @click="addFilterRule">添加规则</button>
            </div>
            <div v-if="categories.length === 0" class="rule-tip">提示：请先新建至少一个分类，即可创建自动归类规则。</div>
          </section>

          <section v-if="filterRules.length > 0" class="apple-mail-card" style="margin-top: 12px;">
            <div v-for="rule in filterRules" :key="rule.id" class="mail-setting-row">
              <div class="rule-item-meta">
                <div class="rule-item-title">
                  {{ ruleFieldLabel(rule.field) }}「{{ rule.pattern }}」 → {{ getCategoryName(rule.categoryId) }}
                </div>
              </div>
              <button type="button" class="mail-mini-del" @click="removeFilterRule(rule.id)">删除</button>
            </div>
          </section>
        </template>

        <!-- D. 邮件列表视图（收件箱 / 已发送 / 草稿箱 / 星标 / 分类） -->
        <template v-else>
          <!-- 顶部轻量筛选条（全部 / 未读） -->
          <div class="mail-filter-bar" v-if="activeView !== 'drafts'">
            <div class="mail-meta-caption">
              {{ userEmail || `${currentUser}@example.com` }} · 共 {{ displayedEmails.length }} 封
            </div>
            <div class="mail-filter-pills">
              <button type="button" class="filter-chip" :class="{ 'is-active': readFilter === 'all' }" @click="readFilter = 'all'">全部</button>
              <button type="button" class="filter-chip" :class="{ 'is-active': readFilter === 'unread' }" @click="readFilter = 'unread'">未读</button>
            </div>
          </div>

          <div v-if="loading && displayedEmails.length === 0" class="apple-mail-card">
            <div class="mail-empty-state">正在同步邮件...</div>
          </div>

          <div v-else-if="errorMsg && displayedEmails.length === 0" class="apple-mail-card">
            <div class="mail-empty-state">
              <div>{{ errorMsg }}</div>
              <button type="button" class="compose-btn is-primary" style="margin-top: 12px;" @click="initAndLoad(true)">重新加载</button>
            </div>
          </div>

          <!-- 草稿箱列表 -->
          <section v-else-if="activeView === 'drafts'" class="apple-mail-card">
            <div v-if="drafts.length === 0" class="mail-empty-state">草稿箱为空</div>
            <div v-for="d in drafts" :key="d.id" class="mail-row" @click="editDraft(d)">
              <div class="mail-row-content">
                <div class="mail-row-top">
                  <span class="mail-sender">{{ d.to || '(未填写收件人)' }}</span>
                  <span class="mail-time">{{ formatMailTime(d.updatedAt) }}</span>
                </div>
                <div class="mail-subject">{{ d.subject || '(无主题草稿)' }}</div>
                <div class="mail-snippet">{{ d.body || '点击继续编辑草稿...' }}</div>
              </div>
              <button type="button" class="mail-mini-del" @click.stop="deleteDraft(d.id)">删除</button>
            </div>
          </section>

          <!-- 收件箱 / 已发送 / 星标 / 分类邮件列表 -->
          <section v-else class="apple-mail-card">
            <div v-if="displayedEmails.length === 0" class="mail-empty-state">
              {{ readFilter === 'unread' ? '没有未读邮件' : (searchQuery ? '未找到匹配邮件' : '暂无邮件') }}
            </div>
            <div
              v-for="item in displayedEmails"
              :key="item.emailId"
              class="mail-row"
              :class="{ 'is-selected': selectedIds.includes(item.emailId) }"
              @click="handleRowClick(item)"
            >
              <div v-if="isSelectMode" class="mail-check-circle" :class="{ checked: selectedIds.includes(item.emailId) }">
                <span v-if="selectedIds.includes(item.emailId)">✓</span>
              </div>
              <div v-else class="mail-unread-dot-slot">
                <span v-if="isEmailUnread(item)" class="mail-unread-dot"></span>
              </div>

              <div class="mail-row-content">
                <div class="mail-row-top">
                  <span class="mail-sender" :class="{ 'is-unread': isEmailUnread(item) }">
                    {{ activeView === 'sent' ? (item.toEmail || '收件人') : (item.name || item.sendEmail || '未知发件人') }}
                  </span>
                  <span class="mail-time">{{ formatMailTime(item.createTime) }}</span>
                </div>
                <div class="mail-subject" :class="{ 'is-unread': isEmailUnread(item) }">
                  {{ item.subject || '(无主题)' }}
                </div>
                <div class="mail-snippet-line">
                  <span class="mail-snippet">{{ getEmailSnippet(item) }}</span>
                  <span v-for="cid in getMatchedCategoryIds(item)" :key="cid" class="mail-cat-tag" :style="{ background: getCategoryColor(cid) }">
                    {{ getCategoryName(cid) }}
                  </span>
                </div>
              </div>

              <button
                v-if="!isSelectMode"
                type="button"
                class="mail-star-btn"
                :class="{ 'is-on': isStarred(item) }"
                @click.stop="toggleStar(item)"
                aria-label="星标"
              >
                {{ isStarred(item) ? '★' : '☆' }}
              </button>
            </div>
          </section>
        </template>
      </div>
    </div>

    <!-- 多选批量操作底栏 -->
    <Transition name="fade-in">
      <div v-if="isSelectMode && !readingEmail && !showCompose && activeView !== 'settings'" class="mail-batch-dock lg-glass">
        <button type="button" class="batch-btn" :disabled="selectedIds.length === 0" @click="batchMarkRead(true)">已读</button>
        <button type="button" class="batch-btn" :disabled="selectedIds.length === 0" @click="batchMarkRead(false)">未读</button>
        <button type="button" class="batch-btn" :disabled="selectedIds.length === 0" @click="batchStar">星标</button>
        <button v-if="categories.length" type="button" class="batch-btn" :disabled="selectedIds.length === 0" @click="openAssignCategory(selectedIds)">分类</button>
        <button type="button" class="batch-btn is-danger" :disabled="selectedIds.length === 0" @click="deleteEmails(selectedIds)">删除</button>
      </div>
    </Transition>

    <!-- 新建分类弹窗 -->
    <Transition name="fade-in">
      <div v-if="showCategoryDialog" class="mail-sheet-backdrop" @click.self="showCategoryDialog = false">
        <div class="mail-sheet-card">
          <div class="mail-sheet-title">新建分类</div>
          <input v-model.trim="newCategoryName" type="text" class="mail-sheet-input" placeholder="如：工作、账单、校园通知" @keyup.enter="createCategory" />
          <div class="cat-color-row">
            <button
              v-for="c in categoryPalette"
              :key="c"
              type="button"
              class="cat-color-chip"
              :class="{ 'is-picked': newCategoryColor === c }"
              :style="{ background: c }"
              @click="newCategoryColor = c"
            ></button>
          </div>
          <div class="mail-sheet-actions">
            <button type="button" class="mail-sheet-btn is-cancel" @click="showCategoryDialog = false">取消</button>
            <button type="button" class="mail-sheet-btn is-confirm" @click="createCategory">创建</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 归类选择弹窗 -->
    <Transition name="fade-in">
      <div v-if="assignTargetIds.length > 0" class="mail-sheet-backdrop" @click.self="assignTargetIds = []">
        <div class="mail-sheet-card">
          <div class="mail-sheet-title">添加到分类（已选 {{ assignTargetIds.length }} 封）</div>
          <div class="assign-list">
            <button v-for="cat in categories" :key="cat.id" type="button" class="assign-row" @click="assignEmailsToCategory(cat.id)">
              <span class="cat-dot" :style="{ background: cat.color || '#007aff' }"></span>
              <span>{{ cat.name }}</span>
            </button>
          </div>
          <div class="mail-sheet-actions">
            <button type="button" class="mail-sheet-btn is-cancel" @click="assignTargetIds = []">取消</button>
          </div>
        </div>
      </div>
    </Transition>

    <div v-if="toastMsg" class="mail-toast">{{ toastMsg }}</div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, nextTick } from 'vue';
import NativeGlassButton from './NativeGlassButton.vue';
import { useSwipeBack } from '../composables/useSwipeBack';
import { useLiquidPullButton } from '../composables/useLiquidPullButton';
import { getApiBase } from '../utils/endpoint';
import { registerBackHandler, unregisterBackHandler, updateScreenContext } from '../utils/screenContext';

const emit = defineEmits(['close']);

const MAIL_API_ORIGIN = '';
const currentUser = localStorage.getItem('wechat_username') || 'Guest';

const isDarkMode = ref(typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') === 'dark' : false);
const currentThemeColor = ref(typeof localStorage !== 'undefined' ? localStorage.getItem('wechat_color_theme') || 'default' : 'default');

const dynamicBackgroundStyle = computed(() => {
  if (isDarkMode.value) return { background: '#000000', color: '#f5f5f7' };
  if (currentThemeColor.value === 'pink') return { background: '#fff5f8', color: '#1c1c1e' };
  if (currentThemeColor.value === 'yellow') return { background: '#fffcf0', color: '#1c1c1e' };
  if (currentThemeColor.value === 'blue') return { background: '#f2f8ff', color: '#1c1c1e' };
  return { background: '#f2f2f7', color: '#1c1c1e' };
});

// 菜单与手势
const isMenuOpen = ref(false);
const menuAnchorRef = ref(null);
const menuTriggerRef = ref(null);
useLiquidPullButton(menuTriggerRef);

const toggleMenu = () => { isMenuOpen.value = !isMenuOpen.value; };
const closeMenu = () => { isMenuOpen.value = false; };
const runMenuAction = (fn) => { closeMenu(); nextTick(() => fn && fn()); };

const handleOutsideMenuPointerDown = (e) => {
  if (!isMenuOpen.value) return;
  if (menuAnchorRef.value && menuAnchorRef.value.contains(e.target)) return;
  e.preventDefault();
  e.stopPropagation();
  closeMenu();
};

const toastMsg = ref('');
let toastTimer = null;
const showToast = (msg) => {
  toastMsg.value = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastMsg.value = ''; }, 2200);
};

// 邮箱状态
const authReady = ref(false);
const mailToken = ref('');
const accountId = ref(0);
const userEmail = ref('');
const loading = ref(false);
const errorMsg = ref('');

const activeView = ref('inbox'); // inbox | sent | drafts | starred | settings | cat:<id>
const readFilter = ref('all'); // all | unread
const showSearchBar = ref(false);
const searchInputRef = ref(null);
const searchQuery = ref('');
const isSelectMode = ref(false);
const selectedIds = ref([]);

const inboxEmails = ref([]);
const sentEmails = ref([]);
const starredEmails = ref([]);
const searchResults = ref(null);
const readingEmail = ref(null);

// 写邮件状态
const showCompose = ref(false);
const sendingMail = ref(false);
const editingDraftId = ref('');
const composeForm = reactive({ to: '', cc: '', subject: '', body: '', sendType: '', emailId: 0 });

// 本地持久化：草稿箱、自定义分类、自动分类规则、手动归类映射、本地未读标记
const storageKey = (name) => `oomail_${name}_${currentUser}`;
const loadJson = (name, fallback) => {
  try {
    const raw = localStorage.getItem(storageKey(name));
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
};
const saveJson = (name, val) => {
  try { localStorage.setItem(storageKey(name), JSON.stringify(val)); } catch (_) {}
};

const drafts = ref(loadJson('drafts', []));
const categories = ref(loadJson('categories', [
  { id: 'cat_work', name: '重要通知', color: '#007aff' },
  { id: 'cat_code', name: '验证码', color: '#34c759' }
]));
const filterRules = ref(loadJson('rules', [
  { id: 'rule_code_default', field: 'keyword', pattern: '验证码', categoryId: 'cat_code' }
]));
const manualCatMap = ref(loadJson('cat_map', {})); // { [emailId]: [catId, ...] }
const localUnreadIds = ref(loadJson('local_unread', []));

const showCategoryDialog = ref(false);
const newCategoryName = ref('');
const categoryPalette = ['#007aff', '#34c759', '#ff9500', '#ff3b30', '#af52de', '#5856d6'];
const newCategoryColor = ref('#007aff');
const assignTargetIds = ref([]);
const newRule = reactive({ field: 'keyword', pattern: '', categoryId: '' });

// 标题计算
const headerTitle = computed(() => {
  if (readingEmail.value) return '‹ 返回';
  if (showCompose.value) return '‹ 写邮件';
  if (activeView.value === 'inbox') return '收件箱';
  if (activeView.value === 'sent') return '已发送';
  if (activeView.value === 'drafts') return '草稿箱';
  if (activeView.value === 'starred') return '星标邮件';
  if (activeView.value === 'settings') return '邮箱设置';
  if (activeView.value.startsWith('cat:')) {
    const cid = activeView.value.slice(4);
    return getCategoryName(cid);
  }
  return '收件箱';
});

const handleHeaderTitleClick = () => {
  if (readingEmail.value) {
    readingEmail.value = null;
    return;
  }
  if (showCompose.value) {
    showCompose.value = false;
    return;
  }
  if (activeView.value === 'settings') {
    activeView.value = 'inbox';
    return;
  }
  emit('close');
};

const handleBack = () => {
  if (isMenuOpen.value) { closeMenu(); return true; }
  if (showCategoryDialog.value) { showCategoryDialog.value = false; return true; }
  if (assignTargetIds.value.length) { assignTargetIds.value = []; return true; }
  if (readingEmail.value) { readingEmail.value = null; return true; }
  if (showCompose.value) { showCompose.value = false; return true; }
  if (activeView.value === 'settings') { activeView.value = 'inbox'; return true; }
  emit('close');
  return true;
};

const swipe = useSwipeBack(() => handleBack());

// Auth & API 请求封装（直接通过现有 SSO 接口提取 JWT，直连 mail.localhost）
const mailFetch = async (path, options = {}) => {
  const headers = { ...(options.headers || {}) };
  if (mailToken.value) headers.Authorization = mailToken.value;
  if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  const res = await fetch(`${MAIL_API_ORIGIN}${path}`, { ...options, headers });
  const json = await res.json();
  if (!res.ok || (json && json.code && json.code !== 200)) {
    throw new Error(json?.message || `HTTP ${res.status}`);
  }
  return json?.data;
};

const ensureMailAuth = async (forceRefresh = false) => {
  const sessionKey = `oomail_jwt_${currentUser}`;
  if (!forceRefresh) {
    const cachedToken = sessionStorage.getItem(sessionKey);
    if (cachedToken) {
      mailToken.value = cachedToken;
      try {
        const accounts = await mailFetch('/api/account/list?accountId=0&size=20');
        if (Array.isArray(accounts) && accounts.length > 0) {
          accountId.value = accounts[0].accountId;
          userEmail.value = accounts[0].email;
          authReady.value = true;
          return true;
        }
      } catch (_) {
        sessionStorage.removeItem(sessionKey);
      }
    }
  }

  const ssoRes = await fetch(`${getApiBase()}/api/v3/mail/sso-url?username=${encodeURIComponent(currentUser)}`);
  const ssoData = await ssoRes.json();
  if (!ssoData || !ssoData.success || !ssoData.ssoUrl) {
    throw new Error(ssoData?.error || '未能获取邮箱登录凭证');
  }
  if (ssoData.email) userEmail.value = ssoData.email;

  const htmlRes = await fetch(ssoData.ssoUrl, { mode: 'cors' });
  const html = await htmlRes.text();
  const match = html.match(/localStorage\.setItem\(['"]token['"],\s*["']([^"']+)["']\)/);
  if (!match || !match[1]) {
    throw new Error('邮箱登录态解析失败');
  }
  mailToken.value = match[1];
  sessionStorage.setItem(sessionKey, match[1]);

  const accounts = await mailFetch('/api/account/list?accountId=0&size=20');
  if (Array.isArray(accounts) && accounts.length > 0) {
    accountId.value = accounts[0].accountId;
    userEmail.value = accounts[0].email || userEmail.value;
  }
  authReady.value = true;
  return true;
};

const loadInbox = async () => {
  const data = await mailFetch(`/api/email/list?accountId=${accountId.value}&allReceive=1&emailId=0&timeSort=0&size=50&type=0&full=1`);
  inboxEmails.value = Array.isArray(data?.list) ? data.list : [];
};

const loadSent = async () => {
  const data = await mailFetch(`/api/email/list?accountId=${accountId.value}&allReceive=1&emailId=0&timeSort=0&size=50&type=1&full=1`);
  sentEmails.value = Array.isArray(data?.list) ? data.list : [];
};

const loadStarred = async () => {
  const data = await mailFetch('/api/star/list?emailId=0&size=50&full=1');
  starredEmails.value = Array.isArray(data?.list) ? data.list : [];
};

const initAndLoad = async (forceAuth = false) => {
  loading.value = true;
  errorMsg.value = '';
  try {
    await ensureMailAuth(forceAuth);
    await Promise.all([loadInbox(), loadStarred()]);
  } catch (err) {
    errorMsg.value = err?.message || '邮箱加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
};

const refreshAll = async (toast = false) => {
  loading.value = true;
  try {
    if (!authReady.value) await ensureMailAuth(false);
    const jobs = [loadInbox(), loadStarred()];
    if (activeView.value === 'sent') jobs.push(loadSent());
    await Promise.all(jobs);
    if (toast) showToast('已刷新邮件');
  } catch (err) {
    showToast(err?.message || '刷新失败');
  } finally {
    loading.value = false;
  }
};

const switchMailbox = async (view) => {
  readingEmail.value = null;
  showCompose.value = false;
  isSelectMode.value = false;
  selectedIds.value = [];
  searchResults.value = null;
  activeView.value = view;
  if (view === 'sent' && sentEmails.value.length === 0) {
    loading.value = true;
    try { await loadSent(); } catch (_) {} finally { loading.value = false; }
  } else if (view === 'starred') {
    try { await loadStarred(); } catch (_) {}
  }
};

// 已读未读逻辑（cloud-mail 中 unread === 0 表示未读，unread === 1 表示已读）
const isEmailUnread = (item) => {
  if (!item) return false;
  if (localUnreadIds.value.includes(item.emailId)) return true;
  return item.unread === 0;
};

const isStarred = (item) => {
  if (!item) return false;
  return item.isStar === 1 || starredEmails.value.some((s) => s.emailId === item.emailId);
};

// 分类与规则引擎
const getCategoryName = (cid) => categories.value.find((c) => c.id === cid)?.name || '分类';
const getCategoryColor = (cid) => categories.value.find((c) => c.id === cid)?.color || '#007aff';

const getMatchedCategoryIds = (item) => {
  if (!item) return [];
  const set = new Set(manualCatMap.value[item.emailId] || []);
  const subj = String(item.subject || '').toLowerCase();
  const sender = `${item.name || ''} ${item.sendEmail || ''}`.toLowerCase();
  const text = `${subj} ${String(item.text || '').toLowerCase()}`;
  for (const r of filterRules.value) {
    const p = String(r.pattern || '').trim().toLowerCase();
    if (!p || !r.categoryId) continue;
    if (!categories.value.some((c) => c.id === r.categoryId)) continue;
    if (r.field === 'subject' && subj.includes(p)) set.add(r.categoryId);
    else if (r.field === 'sender' && sender.includes(p)) set.add(r.categoryId);
    else if (r.field === 'keyword' && text.includes(p)) set.add(r.categoryId);
  }
  return Array.from(set);
};

const getCategoryCount = (cid) => inboxEmails.value.filter((m) => getMatchedCategoryIds(m).includes(cid)).length;

const unreadInboxCount = computed(() => inboxEmails.value.filter((m) => isEmailUnread(m)).length);

const displayedEmails = computed(() => {
  if (searchResults.value !== null) {
    return readFilter.value === 'unread' ? searchResults.value.filter(isEmailUnread) : searchResults.value;
  }
  let base = [];
  if (activeView.value === 'inbox') base = inboxEmails.value;
  else if (activeView.value === 'sent') base = sentEmails.value;
  else if (activeView.value === 'starred') base = starredEmails.value;
  else if (activeView.value.startsWith('cat:')) {
    const cid = activeView.value.slice(4);
    base = inboxEmails.value.filter((m) => getMatchedCategoryIds(m).includes(cid));
  }
  if (readFilter.value === 'unread') return base.filter(isEmailUnread);
  return base;
});

// 邮件交互
const handleRowClick = (item) => {
  if (isSelectMode.value) {
    const idx = selectedIds.value.indexOf(item.emailId);
    if (idx > -1) selectedIds.value.splice(idx, 1);
    else selectedIds.value.push(item.emailId);
    return;
  }
  readingEmail.value = item;
  if (isEmailUnread(item)) {
    markEmailsReadServer([item.emailId]);
  }
};

const markEmailsReadServer = async (ids) => {
  if (!ids.length) return;
  localUnreadIds.value = localUnreadIds.value.filter((id) => !ids.includes(id));
  saveJson('local_unread', localUnreadIds.value);
  [inboxEmails.value, starredEmails.value].forEach((arr) => {
    arr.forEach((m) => { if (ids.includes(m.emailId)) m.unread = 1; });
  });
  try {
    await mailFetch('/api/email/read', { method: 'PUT', body: { emailIds: ids } });
  } catch (_) {}
};

const toggleReadSingle = (item) => {
  if (isEmailUnread(item)) {
    markEmailsReadServer([item.emailId]);
    showToast('已标为已读');
  } else {
    if (!localUnreadIds.value.includes(item.emailId)) {
      localUnreadIds.value = [...localUnreadIds.value, item.emailId];
      saveJson('local_unread', localUnreadIds.value);
    }
    showToast('已标为未读');
  }
};

const batchMarkRead = async (asRead) => {
  const ids = [...selectedIds.value];
  if (asRead) {
    await markEmailsReadServer(ids);
    showToast(`已将 ${ids.length} 封标为已读`);
  } else {
    const set = new Set([...localUnreadIds.value, ...ids]);
    localUnreadIds.value = Array.from(set);
    saveJson('local_unread', localUnreadIds.value);
    showToast(`已将 ${ids.length} 封标为未读`);
  }
  isSelectMode.value = false;
  selectedIds.value = [];
};

const toggleStar = async (item) => {
  const currently = isStarred(item);
  try {
    if (currently) {
      await mailFetch(`/api/star/cancel?emailId=${item.emailId}`, { method: 'DELETE' });
      item.isStar = 0;
      starredEmails.value = starredEmails.value.filter((s) => s.emailId !== item.emailId);
      showToast('已取消星标');
    } else {
      await mailFetch('/api/star/add', { method: 'POST', body: { emailId: item.emailId } });
      item.isStar = 1;
      if (!starredEmails.value.some((s) => s.emailId === item.emailId)) {
        starredEmails.value = [item, ...starredEmails.value];
      }
      showToast('已设为星标');
    }
  } catch (err) {
    showToast(err?.message || '操作失败');
  }
};

const batchStar = async () => {
  const ids = [...selectedIds.value];
  await Promise.all(ids.map((id) => mailFetch('/api/star/add', { method: 'POST', body: { emailId: id } }).catch(() => {})));
  await loadStarred();
  showToast(`已星标 ${ids.length} 封邮件`);
  isSelectMode.value = false;
  selectedIds.value = [];
};

const deleteEmails = async (ids) => {
  if (!ids.length) return;
  try {
    await mailFetch(`/api/email/delete?emailIds=${ids.join(',')}`, { method: 'DELETE' });
    inboxEmails.value = inboxEmails.value.filter((m) => !ids.includes(m.emailId));
    sentEmails.value = sentEmails.value.filter((m) => !ids.includes(m.emailId));
    starredEmails.value = starredEmails.value.filter((m) => !ids.includes(m.emailId));
    if (readingEmail.value && ids.includes(readingEmail.value.emailId)) {
      readingEmail.value = null;
    }
    selectedIds.value = [];
    isSelectMode.value = false;
    showToast('已删除');
  } catch (err) {
    showToast(err?.message || '删除失败');
  }
};

// 搜索
const openSearch = () => {
  readingEmail.value = null;
  showCompose.value = false;
  if (activeView.value === 'settings' || activeView.value === 'drafts') activeView.value = 'inbox';
  showSearchBar.value = true;
  nextTick(() => searchInputRef.value?.focus());
};
const closeSearch = () => {
  showSearchBar.value = false;
  searchQuery.value = '';
  searchResults.value = null;
};
const runSearch = async () => {
  const q = searchQuery.value.trim();
  if (!q) { searchResults.value = null; return; }
  const lower = q.toLowerCase();
  const pool = [...inboxEmails.value, ...sentEmails.value];
  const localHits = pool.filter((m) =>
    `${m.subject || ''} ${m.name || ''} ${m.sendEmail || ''} ${m.toEmail || ''} ${m.text || ''}`.toLowerCase().includes(lower)
  );
  searchResults.value = localHits;
  try {
    const data = await mailFetch(`/api/email/list?accountId=${accountId.value}&allReceive=1&emailId=0&timeSort=0&size=40&type=0&full=1&searchType=subject&text=${encodeURIComponent(q)}`);
    if (Array.isArray(data?.list) && data.list.length > 0) {
      const seen = new Set(localHits.map((m) => m.emailId));
      const merged = [...localHits, ...data.list.filter((m) => !seen.has(m.emailId))];
      searchResults.value = merged;
    }
  } catch (_) {}
};

// 多选 / 写邮件 / 草稿
const toggleSelectMode = () => {
  if (activeView.value === 'settings' || activeView.value === 'drafts') activeView.value = 'inbox';
  readingEmail.value = null;
  showCompose.value = false;
  isSelectMode.value = !isSelectMode.value;
  selectedIds.value = [];
};

const openCompose = (preset = {}) => {
  readingEmail.value = null;
  isSelectMode.value = false;
  editingDraftId.value = preset.draftId || '';
  composeForm.to = preset.to || '';
  composeForm.cc = preset.cc || '';
  composeForm.subject = preset.subject || '';
  composeForm.body = preset.body || '';
  composeForm.sendType = preset.sendType || '';
  composeForm.emailId = preset.emailId || 0;
  showCompose.value = true;
};

const replyToEmail = (email) => {
  openCompose({
    to: email.sendEmail || '',
    subject: email.subject?.startsWith('Re:') ? email.subject : `Re: ${email.subject || ''}`,
    body: `\n\n--- 原邮件 ---\n发件人: ${email.sendEmail || ''}\n${email.text || ''}`,
    sendType: 'reply',
    emailId: email.emailId
  });
};

const forwardEmail = (email) => {
  openCompose({
    subject: email.subject?.startsWith('Fwd:') ? email.subject : `Fwd: ${email.subject || ''}`,
    body: `\n\n--- 转发邮件 ---\n发件人: ${email.sendEmail || ''}\n主题: ${email.subject || ''}\n${email.text || ''}`
  });
};

const cancelCompose = () => { showCompose.value = false; };

const saveDraft = () => {
  const draft = {
    id: editingDraftId.value || 'draft_' + Date.now(),
    to: composeForm.to,
    cc: composeForm.cc,
    subject: composeForm.subject,
    body: composeForm.body,
    updatedAt: new Date().toISOString()
  };
  const rest = drafts.value.filter((d) => d.id !== draft.id);
  drafts.value = [draft, ...rest];
  saveJson('drafts', drafts.value);
  showCompose.value = false;
  showToast('已保存到草稿箱');
};

const editDraft = (d) => {
  openCompose({ draftId: d.id, to: d.to, cc: d.cc, subject: d.subject, body: d.body });
};

const deleteDraft = (id) => {
  drafts.value = drafts.value.filter((d) => d.id !== id);
  saveJson('drafts', drafts.value);
  showToast('已删除草稿');
};

const sendEmail = async () => {
  const receiveEmail = composeForm.to.split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
  if (receiveEmail.length === 0) return showToast('请填写收件人邮箱');
  if (!composeForm.subject) return showToast('请填写邮件主题');
  sendingMail.value = true;
  try {
    const ccEmail = composeForm.cc ? composeForm.cc.split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean) : [];
    const safeHtml = `<div>${composeForm.body.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br/>')}</div>`;
    await mailFetch('/api/email/send', {
      method: 'POST',
      body: {
        accountId: accountId.value,
        name: currentUser,
        sendType: composeForm.sendType || undefined,
        emailId: composeForm.emailId || undefined,
        receiveEmail,
        ccEmail,
        bccEmail: [],
        subject: composeForm.subject,
        text: composeForm.body,
        content: safeHtml,
        attachments: []
      }
    });
    if (editingDraftId.value) {
      drafts.value = drafts.value.filter((d) => d.id !== editingDraftId.value);
      saveJson('drafts', drafts.value);
    }
    showCompose.value = false;
    showToast('邮件已发送');
    loadSent().catch(() => {});
  } catch (err) {
    showToast(err?.message || '发送失败');
  } finally {
    sendingMail.value = false;
  }
};

// 分类 & 规则管理
const openSettings = () => {
  readingEmail.value = null;
  showCompose.value = false;
  isSelectMode.value = false;
  activeView.value = 'settings';
  if (!newRule.categoryId && categories.value.length) {
    newRule.categoryId = categories.value[0].id;
  }
};

const openNewCategoryDialog = () => {
  newCategoryName.value = '';
  newCategoryColor.value = categoryPalette[categories.value.length % categoryPalette.length];
  showCategoryDialog.value = true;
};

const createCategory = () => {
  const name = newCategoryName.value.trim();
  if (!name) return showToast('请输入分类名称');
  const cat = { id: 'cat_' + Date.now(), name, color: newCategoryColor.value };
  categories.value = [...categories.value, cat];
  saveJson('categories', categories.value);
  if (!newRule.categoryId) newRule.categoryId = cat.id;
  showCategoryDialog.value = false;
  showToast(`已新建分类「${name}」`);
};

const removeCategory = (cid) => {
  categories.value = categories.value.filter((c) => c.id !== cid);
  filterRules.value = filterRules.value.filter((r) => r.categoryId !== cid);
  saveJson('categories', categories.value);
  saveJson('rules', filterRules.value);
  if (activeView.value === 'cat:' + cid) activeView.value = 'inbox';
  showToast('已删除分类');
};

const openAssignCategory = (ids) => {
  assignTargetIds.value = [...ids];
};

const assignEmailsToCategory = (cid) => {
  const map = { ...manualCatMap.value };
  assignTargetIds.value.forEach((eid) => {
    const arr = Array.isArray(map[eid]) ? [...map[eid]] : [];
    if (!arr.includes(cid)) arr.push(cid);
    map[eid] = arr;
  });
  manualCatMap.value = map;
  saveJson('cat_map', map);
  assignTargetIds.value = [];
  isSelectMode.value = false;
  selectedIds.value = [];
  showToast(`已归入「${getCategoryName(cid)}」`);
};

const ruleFieldLabel = (f) => (f === 'subject' ? '主题包含' : f === 'sender' ? '发件人包含' : '关键词包含');

const addFilterRule = () => {
  if (!newRule.pattern.trim()) return showToast('请输入匹配关键词');
  if (!newRule.categoryId) return showToast('请选择目标分类');
  filterRules.value = [
    ...filterRules.value,
    { id: 'rule_' + Date.now(), field: newRule.field, pattern: newRule.pattern.trim(), categoryId: newRule.categoryId }
  ];
  saveJson('rules', filterRules.value);
  newRule.pattern = '';
  showToast('规则已生效');
};

const removeFilterRule = (id) => {
  filterRules.value = filterRules.value.filter((r) => r.id !== id);
  saveJson('rules', filterRules.value);
  showToast('已删除规则');
};

// 工具方法
const getSenderInitial = (item) => String(item?.name || item?.sendEmail || 'M').trim().charAt(0).toUpperCase();
const getEmailSnippet = (item) => {
  const txt = String(item?.text || '').replace(/\s+/g, ' ').trim();
  if (txt) return txt.slice(0, 80);
  const htmlTxt = String(item?.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return htmlTxt.slice(0, 80) || '点击查看邮件详情';
};
const formatMailTime = (t) => {
  if (!t) return '';
  const d = new Date(String(t).includes('T') ? t : String(t).replace(' ', 'T') + 'Z');
  if (isNaN(d.getTime())) return String(t).slice(5, 16);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  if (d.toDateString() === now.toDateString()) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return `${d.getMonth() + 1}/${d.getDate()}`;
};
const buildSafeEmailHtml = (html) => {
  const darkCss = isDarkMode.value ? 'body{background:#1c1c1e;color:#f5f5f7;}a{color:#0a84ff;}' : 'body{background:#ffffff;color:#1c1c1e;}a{color:#007aff;}';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:4px 0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;font-size:15px;line-height:1.6;word-break:break-word;}img{max-width:100%;height:auto;}${darkCss}</style></head><body>${html}</body></html>`;
};
const resizeEmailIframe = (e) => {
  try {
    const doc = e.target.contentDocument;
    if (doc && doc.body) {
      e.target.style.height = Math.max(240, doc.body.scrollHeight + 24) + 'px';
    }
  } catch (_) {}
};

// 底栏隐藏恢复与生命周期
const parentNavStash = [];
const onThemeChanged = (e) => { isDarkMode.value = e.detail === 'dark'; };
const onColorChanged = (e) => { currentThemeColor.value = e.detail; };

onMounted(() => {
  window.addEventListener('theme-changed', onThemeChanged);
  window.addEventListener('color-changed', onColorChanged);
  document.addEventListener('pointerdown', handleOutsideMenuPointerDown, true);
  document.querySelectorAll('.ios-liquid-nav-container').forEach((el) => {
    parentNavStash.push({ el, origTransform: el.style.transform, origOpacity: el.style.opacity, origPointer: el.style.pointerEvents });
    el.style.transform = 'translateY(150px)';
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
  });
  registerBackHandler('oo_mail', handleBack);
  updateScreenContext({ page: 'oomail', pageTitle: 'oo邮箱', summary: '正在浏览 oo邮箱收件箱' });
  initAndLoad(false);
});

onUnmounted(() => {
  clearTimeout(toastTimer);
  window.removeEventListener('theme-changed', onThemeChanged);
  window.removeEventListener('color-changed', onColorChanged);
  document.removeEventListener('pointerdown', handleOutsideMenuPointerDown, true);
  unregisterBackHandler('oo_mail');
  parentNavStash.forEach(({ el, origTransform, origOpacity, origPointer }) => {
    el.style.transform = origTransform;
    el.style.opacity = origOpacity;
    el.style.pointerEvents = origPointer;
  });
});
</script>

<style scoped>
.oo-mail-container {
  position: absolute;
  inset: 0;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
}

.apple-mail-header {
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
.apple-mail-header-left,
.apple-mail-header-right {
  pointer-events: auto;
  position: relative;
}
.mail-menu-trigger-btn {
  position: relative;
  z-index: 210;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: inherit;
  cursor: pointer;
  touch-action: none;
  user-select: none;
  will-change: translate, scale;
}
.mail-menu-backdrop {
  position: fixed;
  inset: 0;
  z-index: 199;
  background: transparent;
}
.mail-menu-panel {
  position: absolute;
  top: 50px;
  right: 0;
  width: 220px;
  max-height: min(72vh, 520px);
  border-radius: 24px;
  padding: 7px;
  z-index: 220;
  box-shadow: 0 18px 46px rgba(15, 23, 42, 0.22);
  transform-origin: top right;
  overflow: hidden;
}
.mail-menu-scroll {
  max-height: min(68vh, 500px);
  overflow-y: auto;
  scrollbar-width: none;
}
.mail-menu-scroll::-webkit-scrollbar {
  display: none;
}
.mail-menu-section {
  padding: 6px 12px 4px;
  font-size: 11px;
  font-weight: 600;
  color: #8e8e93;
}
.mail-menu-item {
  width: 100%;
  border: none;
  background: transparent;
  color: inherit;
  padding: 10px 12px;
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
}
.mail-menu-item:active { background: rgba(120, 120, 128, 0.14); }
.mail-menu-item.is-active { color: #007aff; font-weight: 600; }
.mail-menu-count {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
}
.mail-menu-divider {
  height: 0.5px;
  margin: 5px 10px;
  background: rgba(120, 120, 128, 0.22);
}

.mail-menu-grow-enter-active,
.mail-menu-grow-leave-active {
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
}
.mail-menu-grow-enter-from,
.mail-menu-grow-leave-to {
  opacity: 0;
  transform: scale(0.92) translateY(-6px);
}

.mail-search-strip {
  position: absolute;
  top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 62px);
  left: 16px;
  right: 16px;
  z-index: 120;
}
.mail-search-box {
  max-width: 720px;
  margin: 0 auto;
  height: 38px;
  border-radius: 12px;
  background: rgba(118, 118, 128, 0.14);
  backdrop-filter: blur(18px);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
}
.mail-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  font-size: 14px;
}
.mail-search-clear,
.mail-search-cancel {
  border: none;
  background: transparent;
  color: #007aff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.apple-mail-scroll {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 66px) 16px calc(88px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
}
.apple-mail-scroll.with-search {
  padding-top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 110px);
}
.apple-mail-inner {
  max-width: 720px;
  margin: 0 auto;
}

.mail-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 0 4px 10px;
}
.mail-meta-caption {
  font-size: 12px;
  color: #8e8e93;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mail-filter-pills {
  display: inline-flex;
  gap: 6px;
  flex-shrink: 0;
}
.filter-chip {
  border: none;
  background: rgba(118, 118, 128, 0.12);
  color: inherit;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 11px;
  border-radius: 999px;
  cursor: pointer;
}
.filter-chip.is-active {
  background: #007aff;
  color: #fff;
}

.apple-mail-card {
  background: #ffffff;
  border-radius: 18px;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}
.mail-empty-state {
  padding: 48px 16px;
  text-align: center;
  font-size: 14px;
  color: #8e8e93;
}
.mail-empty-inline {
  padding: 16px;
  text-align: center;
  font-size: 13px;
  color: #8e8e93;
}

.mail-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 13px 14px;
  position: relative;
  cursor: pointer;
}
.mail-row + .mail-row::before,
.mail-setting-row + .mail-setting-row::before {
  content: '';
  position: absolute;
  top: 0;
  left: 34px;
  right: 0;
  height: 0.5px;
  background: rgba(60, 60, 67, 0.12);
}
.mail-row:active { background: rgba(120, 120, 128, 0.08); }
.mail-row.is-selected { background: rgba(0, 122, 255, 0.08); }

.mail-unread-dot-slot {
  width: 12px;
  padding-top: 6px;
  display: flex;
  justify-content: center;
  flex-shrink: 0;
}
.mail-unread-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #007aff;
}
.mail-check-circle {
  width: 20px;
  height: 20px;
  margin-top: 2px;
  border-radius: 50%;
  border: 1.5px solid #c7c7cc;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  flex-shrink: 0;
}
.mail-check-circle.checked {
  background: #007aff;
  border-color: #007aff;
}

.mail-row-content { flex: 1; min-width: 0; }
.mail-row-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.mail-sender {
  font-size: 15px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mail-sender.is-unread,
.mail-subject.is-unread { font-weight: 700; }
.mail-time { font-size: 12px; color: #8e8e93; flex-shrink: 0; }
.mail-subject {
  font-size: 14px;
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mail-snippet-line {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 3px;
}
.mail-snippet {
  font-size: 13px;
  color: #8e8e93;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}
.mail-cat-tag {
  font-size: 10px;
  color: #fff;
  padding: 1px 6px;
  border-radius: 6px;
  font-weight: 600;
  flex-shrink: 0;
}
.mail-star-btn {
  border: none;
  background: transparent;
  color: #c7c7cc;
  font-size: 17px;
  padding: 2px 4px;
  cursor: pointer;
  flex-shrink: 0;
}
.mail-star-btn.is-on { color: #ff9500; }

/* 详情页 */
.detail-card { padding: 18px 16px; }
.detail-subject { font-size: 20px; font-weight: 700; margin: 0 0 14px; line-height: 1.35; }
.detail-meta-row { display: flex; align-items: center; gap: 11px; }
.detail-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: #007aff;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 700;
  flex-shrink: 0;
}
.detail-meta-info { flex: 1; min-width: 0; }
.detail-sender-line { display: flex; justify-content: space-between; gap: 8px; }
.detail-sender-name { font-size: 14px; font-weight: 600; }
.detail-time { font-size: 12px; color: #8e8e93; }
.detail-addr-line { font-size: 12px; color: #8e8e93; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.detail-action-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}
.detail-pill {
  border: none;
  background: rgba(118, 118, 128, 0.12);
  color: inherit;
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 999px;
  cursor: pointer;
}
.detail-pill.is-star { color: #ff9500; }
.detail-pill.is-danger { color: #ff3b30; }
.detail-divider { height: 0.5px; background: rgba(60, 60, 67, 0.12); margin: 14px 0; }
.detail-html-frame { width: 100%; min-height: 260px; border: none; background: transparent; }
.detail-plain-body { white-space: pre-wrap; word-break: break-word; font-family: inherit; font-size: 15px; line-height: 1.65; margin: 0; }

/* 写邮件 */
.compose-card { padding: 8px 16px 16px; }
.compose-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 0;
  border-bottom: 0.5px solid rgba(60, 60, 67, 0.12);
}
.compose-row label { width: 52px; font-size: 13px; color: #8e8e93; flex-shrink: 0; }
.compose-readonly { font-size: 14px; color: #8e8e93; }
.compose-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  font-size: 15px;
}
.compose-textarea {
  width: 100%;
  min-height: 220px;
  border: none;
  outline: none;
  resize: vertical;
  background: transparent;
  color: inherit;
  font-size: 15px;
  line-height: 1.6;
  padding: 12px 0;
  font-family: inherit;
}
.compose-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }
.compose-btn {
  border: none;
  height: 36px;
  padding: 0 18px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.compose-btn.is-primary { background: #007aff; color: #fff; }
.compose-btn.is-primary:disabled { opacity: 0.5; }
.compose-btn.is-secondary { background: rgba(118, 118, 128, 0.14); color: inherit; }

/* 设置与规则 */
.mail-section-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 16px 4px 8px;
}
.mail-section-title { font-size: 13px; font-weight: 600; color: #8e8e93; margin: 14px 4px 8px; }
.mail-section-title-row .mail-section-title { margin: 0; }
.mail-mini-add { border: none; background: transparent; color: #007aff; font-size: 13px; font-weight: 600; cursor: pointer; }
.mail-mini-del { border: none; background: transparent; color: #ff3b30; font-size: 13px; font-weight: 600; cursor: pointer; flex-shrink: 0; }
.mail-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 16px;
  font-size: 14px;
  position: relative;
}
.setting-val { color: #8e8e93; font-size: 13px; }
.cat-dot-row { display: inline-flex; align-items: center; gap: 8px; }
.cat-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
.rule-builder-card { padding: 14px; }
.rule-form-grid { display: flex; flex-direction: column; gap: 10px; }
.rule-input {
  width: 100%;
  height: 38px;
  border-radius: 10px;
  border: 1px solid rgba(118, 118, 128, 0.22);
  background: transparent;
  color: inherit;
  padding: 0 10px;
  font-size: 14px;
  outline: none;
  box-sizing: border-box;
}
.rule-tip { margin-top: 8px; font-size: 12px; color: #8e8e93; }
.rule-item-title { font-size: 13px; font-weight: 500; }

/* 多选底栏 */
.mail-batch-dock {
  position: absolute;
  left: 50%;
  bottom: calc(18px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
  transform: translateX(-50%);
  z-index: 180;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  border-radius: 999px;
}
.batch-btn {
  border: none;
  background: transparent;
  color: inherit;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 12px;
  border-radius: 999px;
  cursor: pointer;
}
.batch-btn:disabled { opacity: 0.35; }
.batch-btn.is-danger { color: #ff3b30; }

/* 轻量弹窗 */
.mail-sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 260000;
  background: rgba(0, 0, 0, 0.36);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.mail-sheet-card {
  width: 100%;
  max-width: 330px;
  background: #ffffff;
  color: #1c1c1e;
  border-radius: 20px;
  padding: 18px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.22);
}
.mail-sheet-title { font-size: 16px; font-weight: 700; text-align: center; margin-bottom: 12px; }
.mail-sheet-input {
  width: 100%;
  height: 40px;
  border-radius: 12px;
  border: 1px solid rgba(60, 60, 67, 0.16);
  padding: 0 12px;
  font-size: 14px;
  outline: none;
  box-sizing: border-box;
}
.cat-color-row { display: flex; justify-content: center; gap: 12px; margin-top: 12px; }
.cat-color-chip {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
}
.cat-color-chip.is-picked { border-color: #1c1c1e; transform: scale(1.12); }
.mail-sheet-actions { display: flex; gap: 10px; margin-top: 14px; }
.mail-sheet-btn {
  flex: 1;
  height: 38px;
  border-radius: 12px;
  border: none;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.mail-sheet-btn.is-cancel { background: rgba(118, 118, 128, 0.14); color: inherit; }
.mail-sheet-btn.is-confirm { background: #007aff; color: #fff; }
.assign-list { display: flex; flex-direction: column; gap: 6px; }
.assign-row {
  border: none;
  background: rgba(118, 118, 128, 0.1);
  color: inherit;
  padding: 10px 12px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.mail-toast {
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

:global([data-theme="dark"]) .apple-mail-card,
:global([data-theme="dark"]) .mail-sheet-card {
  background: #1c1c1e;
  color: #f5f5f7;
}
:global([data-theme="dark"]) .mail-row + .mail-row::before,
:global([data-theme="dark"]) .mail-setting-row + .mail-setting-row::before,
:global([data-theme="dark"]) .compose-row,
:global([data-theme="dark"]) .detail-divider {
  border-color: rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.1);
}
:global([data-theme="dark"]) .mail-sheet-input,
:global([data-theme="dark"]) .rule-input {
  background: #2c2c2e;
  border-color: rgba(255, 255, 255, 0.14);
  color: #fff;
}
:global([data-theme="dark"]) .cat-color-chip.is-picked { border-color: #fff; }
</style>
