<template>
  <div class="cloud-drive-container apple-drive-theme"
       :style="[swipeStyle, dynamicBackgroundStyle]"
       @touchstart="onSwipeStart"
       @touchmove="onSwipeMove"
       @touchend="onSwipeEnd">

    <!-- 悬浮通透苹果顶栏（无背景遮罩，下滑时文件列表可完整穿透全屏）：左上角设置同款液态玻璃标题 + 右上角圆形液态玻璃 Menu -->
    <header class="apple-drive-header">
      <div class="apple-header-left">
        <NativeGlassButton
          size="md"
          :label="currentDir ? `‹ ${dirSegments[dirSegments.length - 1]}` : 'oo网盘'"
          @click="currentDir ? goParentDir() : null"
        />
        <span v-if="isManageMode" class="apple-manage-pill">已选 {{ selectedRelPaths.length }} 项</span>
      </div>

      <!-- 右上角唯一圆形液态玻璃 Menu 按钮（设置顶栏标题同款液态玻璃 + Menu 拖拽/点击光晕与液态生长展开） -->
      <div class="drive-menu-anchor" ref="menuAnchorRef">
        <button
          ref="menuTriggerRef"
          type="button"
          class="drive-menu-trigger-btn oo-native-glass-btn lg-glass is-icon-only is-size-md"
          :class="{ 'is-open': isMenuOpen }"
          aria-label="网盘菜单"
          aria-haspopup="menu"
          :aria-expanded="isMenuOpen"
          @touchstart.stop
          @touchmove.stop
          @touchend.stop
          @contextmenu.prevent
          @click.stop="toggleDriveMenu"
        >
          <svg v-if="!isMenuOpen" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"></circle>
            <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"></circle>
            <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"></circle>
          </svg>
          <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <!-- 点击外部透明收合遮罩（置于菜单按钮下方，且阻止触屏穿透触发底层点击） -->
        <div v-if="isMenuOpen" class="drive-menu-backdrop" @click.stop.prevent="closeDriveMenu" @touchstart.stop.prevent="closeDriveMenu"></div>

        <!-- liquidglass2 Menu 同款从右上角圆形按钮原位液态生长展开的玻璃菜单 -->
        <Transition name="drive-menu-grow">
          <div
            v-if="isMenuOpen"
            class="drive-menu-panel lg-glass"
            role="menu"
            @click.stop
            @touchstart.stop
            @touchmove.stop
            @touchend.stop
          >
            <div class="drive-menu-scroll">
              <div class="drive-menu-section-label">文件操作</div>
              <button type="button" class="drive-menu-item" @click="runMenuAction(() => openNewFolderModal())">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path><line x1="12" y1="11" x2="12" y2="17"></line><line x1="9" y1="14" x2="15" y2="14"></line></svg>
                <span>新建文件夹</span>
              </button>
              <button type="button" class="drive-menu-item" @click="runMenuAction(() => triggerUploadFile())">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                <span>添加文件</span>
              </button>
              <button type="button" class="drive-menu-item" @click="runMenuAction(() => openSearch())">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7.5"></circle><line x1="20" y1="20" x2="16.4" y2="16.4"></line></svg>
                <span>搜索文件</span>
              </button>
              <button type="button" class="drive-menu-item" @click="runMenuAction(() => { viewMode = viewMode === 'list' ? 'grid' : 'list'; })">
                <svg v-if="viewMode === 'list'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect></svg>
                <svg v-else viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>
                <span>{{ viewMode === 'list' ? '切换网格图标' : '切换列表视图' }}</span>
              </button>
              <button type="button" class="drive-menu-item" @click="runMenuAction(() => toggleManageMode())">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
                <span>{{ isManageMode ? '退出多选' : '选择文件' }}</span>
              </button>

              <div class="drive-menu-sep"></div>
              <div class="drive-menu-section-label">排序方式</div>
              <button type="button" class="drive-menu-item" :class="{ 'is-selected': sortMode === 'time' }" @click="runMenuAction(() => { sortMode = 'time'; })">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15.5 14"></polyline></svg>
                <span>按时间排序</span>
                <svg v-if="sortMode === 'time'" class="menu-check" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </button>
              <button type="button" class="drive-menu-item" :class="{ 'is-selected': sortMode === 'name' }" @click="runMenuAction(() => { sortMode = 'name'; })">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h13"></path><path d="M3 12h9"></path><path d="M3 18h5"></path><polyline points="16 14 19 17 22 14"></polyline><line x1="19" y1="7" x2="19" y2="17"></line></svg>
                <span>按名称排序</span>
                <svg v-if="sortMode === 'name'" class="menu-check" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </button>
              <button type="button" class="drive-menu-item" :class="{ 'is-selected': sortMode === 'size' }" @click="runMenuAction(() => { sortMode = 'size'; })">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4" rx="1"></rect><rect x="3" y="10" width="13" height="4" rx="1"></rect><rect x="3" y="16" width="8" height="4" rx="1"></rect></svg>
                <span>按大小排序</span>
                <svg v-if="sortMode === 'size'" class="menu-check" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </button>

              <div class="drive-menu-sep"></div>
              <div class="drive-menu-section-label">文件分类</div>
              <button type="button" class="drive-menu-item" :class="{ 'is-selected': currentCategory === 'all' }" @click="runMenuAction(() => setCategory('all', 0))">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path></svg>
                <span>全部文件</span>
                <svg v-if="currentCategory === 'all'" class="menu-check" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </button>
              <button type="button" class="drive-menu-item" :class="{ 'is-selected': currentCategory === 'media' }" @click="runMenuAction(() => setCategory('media', 1))">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
                <span>图片与视频</span>
                <svg v-if="currentCategory === 'media'" class="menu-check" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </button>
              <button type="button" class="drive-menu-item" :class="{ 'is-selected': currentCategory === 'doc' }" @click="runMenuAction(() => setCategory('doc', 2))">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
                <span>文档资料</span>
                <svg v-if="currentCategory === 'doc'" class="menu-check" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </button>
              <button type="button" class="drive-menu-item" :class="{ 'is-selected': currentCategory === 'other' }" @click="runMenuAction(() => setCategory('other', 3))">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>
                <span>其他文件</span>
                <svg v-if="currentCategory === 'other'" class="menu-check" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </button>
            </div>
          </div>
        </Transition>
      </div>

      <input type="file" ref="uploadInput" style="display:none" multiple @change="uploadFilesDirectly" />
    </header>

    <!-- 极速上传任务悬浮区 -->
    <div class="upload-tasks-area" v-if="uploadingTasks.length > 0">
      <div class="upload-task apple-surface-card" v-for="task in uploadingTasks" :key="task.id">
        <span class="task-name">{{ task.name }}</span>
        <div class="task-progress-bar"><div class="progress-fill" :style="{ width: task.progress + '%' }"></div></div>
        <span class="task-speed" v-if="task.speed">{{ task.speed }}</span>
        <span class="task-percent">{{ task.progress }}%</span>
      </div>
    </div>

    <!-- 屏幕中心 Loading -->
    <div v-if="isLoading" class="unified-center-loading">
      <div class="unified-spinner"></div>
      <span class="unified-loading-text">正在同步 iCloud 式云盘...</span>
    </div>

    <!-- 主内容滚动区（全屏通透穿透顶栏滚动，仅显示已使用量无容量上限） -->
    <div class="apple-drive-scroll">
      <!-- 极简使用量概览 + 面包屑 + 激活筛选条 -->
      <div class="apple-meta-strip">
        <div class="apple-storage-row">
          <span class="apple-storage-summary">
            {{ sortedFilteredFiles.length }} 项 · 已用 {{ totalUsedFormatted }}
          </span>
          <span class="apple-sort-hint">{{ sortLabel }}</span>
        </div>

        <div class="apple-crumb-and-chips" v-if="dirSegments.length > 0 || currentCategory !== 'all'">
          <div class="apple-breadcrumb" v-if="dirSegments.length > 0">
            <span class="apple-crumb" @click="enterDir('')">全部</span>
            <template v-for="(seg, idx) in dirSegments" :key="idx">
              <span class="apple-crumb-sep">›</span>
              <span
                class="apple-crumb"
                :class="{ active: idx === dirSegments.length - 1 }"
                @click="enterDir(dirSegments.slice(0, idx + 1).join('/'))"
              >{{ seg }}</span>
            </template>
          </div>
          <button
            v-if="currentCategory !== 'all'"
            type="button"
            class="apple-filter-chip"
            @click="setCategory('all', 0)"
          >
            <span>{{ categoryLabel }}</span>
            <span class="chip-x">✕</span>
          </button>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-if="!isLoading && sortedFilteredFiles.length === 0" class="apple-empty-state">
        <div class="apple-empty-icon">
          <svg viewBox="0 0 48 48" width="46" height="46" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M13 36h23a8 8 0 0 0 1.4-15.88A11 11 0 0 0 16.2 17.5 7 7 0 0 0 13 36Z" />
          </svg>
        </div>
        <div class="empty-title">暂无文件</div>
        <div class="empty-sub">点击右上角菜单即可新建文件夹或上传文件</div>
      </div>

      <!-- 苹果极简列表视图（分组圆角卡片 + 0.5px 左侧缩进分隔线） -->
      <div v-else-if="viewMode === 'list'" class="apple-list-group">
        <div
          class="apple-drive-row"
          v-for="file in sortedFilteredFiles"
          :key="file.relPath"
          :class="{ 'is-selected': isManageMode && selectedRelPaths.includes(file.relPath) }"
          @click="handleFileClick(file)"
          @touchstart="onItemTouchStart($event, file)"
          @touchmove="onItemTouchMove"
          @touchend="onItemTouchEnd"
        >
          <div class="checkbox-wrapper" v-if="isManageMode">
            <div class="checkbox-circle" :class="{ checked: selectedRelPaths.includes(file.relPath) }">
              <svg v-if="selectedRelPaths.includes(file.relPath)" viewBox="0 0 24 24" width="13" height="13" stroke="white" stroke-width="3" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg>
            </div>
          </div>

          <div class="apple-file-icon">
            <img
              v-if="file.category === 'image'"
              :src="getThumbPreview(file)"
              loading="lazy"
              class="apple-thumb-img"
              @error="$event.target.style.display='none'"
            />
            <div v-else-if="file.isDir" class="apple-folder-glyph">
              <svg viewBox="0 0 36 30" width="36" height="30" fill="none">
                <path d="M2 7.5A4.5 4.5 0 0 1 6.5 3h6.4a3.5 3.5 0 0 1 2.58 1.14l1.56 1.72A2.5 2.5 0 0 0 18.88 6.7H29.5A4.5 4.5 0 0 1 34 11.2v12.3a4.5 4.5 0 0 1-4.5 4.5h-23A4.5 4.5 0 0 1 2 23.5v-16Z" fill="url(#appleFolderGrad)" />
                <defs>
                  <linearGradient id="appleFolderGrad" x1="2" y1="3" x2="34" y2="28" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#64D2FF" />
                    <stop offset="1" stop-color="#007AFF" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div v-else class="apple-doc-badge" :class="'badge-' + getBadgeColor(file)">
              <span>{{ getBadgeText(file) }}</span>
            </div>
          </div>

          <div class="apple-file-info">
            <div class="apple-file-name">{{ file.name }}</div>
            <div class="apple-file-meta">
              <span>{{ formatDate(file.modified) }}</span>
              <span v-if="!file.isDir">· {{ file.formattedSize }}</span>
            </div>
          </div>

          <svg v-if="file.isDir && !isManageMode" class="apple-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </div>
      </div>

      <!-- 苹果极简网格视图 -->
      <div v-else class="apple-grid-container">
        <div
          class="apple-drive-card"
          v-for="file in sortedFilteredFiles"
          :key="file.relPath"
          :class="{ 'is-selected': isManageMode && selectedRelPaths.includes(file.relPath) }"
          @click="handleFileClick(file)"
          @touchstart="onItemTouchStart($event, file)"
          @touchmove="onItemTouchMove"
          @touchend="onItemTouchEnd"
        >
          <div class="checkbox-circle grid-check" v-if="isManageMode" :class="{ checked: selectedRelPaths.includes(file.relPath) }">
            <svg v-if="selectedRelPaths.includes(file.relPath)" viewBox="0 0 24 24" width="12" height="12" stroke="white" stroke-width="3" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg>
          </div>
          <div class="apple-grid-thumb">
            <img v-if="file.category === 'image'" :src="getThumbPreview(file)" loading="lazy" class="apple-grid-img" />
            <div v-else-if="file.isDir" class="apple-folder-glyph large">
              <svg viewBox="0 0 36 30" width="54" height="45" fill="none">
                <path d="M2 7.5A4.5 4.5 0 0 1 6.5 3h6.4a3.5 3.5 0 0 1 2.58 1.14l1.56 1.72A2.5 2.5 0 0 0 18.88 6.7H29.5A4.5 4.5 0 0 1 34 11.2v12.3a4.5 4.5 0 0 1-4.5 4.5h-23A4.5 4.5 0 0 1 2 23.5v-16Z" fill="url(#appleFolderGradGrid)" />
                <defs>
                  <linearGradient id="appleFolderGradGrid" x1="2" y1="3" x2="34" y2="28" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#64D2FF" />
                    <stop offset="1" stop-color="#007AFF" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div v-else class="apple-doc-badge large" :class="'badge-' + getBadgeColor(file)">
              <span>{{ getBadgeText(file) }}</span>
            </div>
          </div>
          <div class="apple-grid-name">{{ file.name }}</div>
          <div class="apple-grid-meta">{{ file.isDir ? '文件夹' : file.formattedSize }}</div>
        </div>
      </div>
    </div>

    <!-- 多选管理底部极简液态玻璃操作条 -->
    <Transition name="manage-bar-rise">
      <div v-if="isManageMode" class="apple-manage-dock lg-glass">
        <button type="button" class="manage-dock-btn" @click="downloadSelected">下载 ({{ selectedRelPaths.length }})</button>
        <span class="manage-dock-sep"></span>
        <button type="button" class="manage-dock-btn" @click="shareSelected">分享</button>
        <span class="manage-dock-sep"></span>
        <button type="button" class="manage-dock-btn is-danger" @click="deleteSelected">删除</button>
        <span class="manage-dock-sep"></span>
        <button type="button" class="manage-dock-btn" @click="cancelManage">完成</button>
      </div>
    </Transition>

    <!-- 搜索遮罩（支持右滑返回） -->
    <Transition name="fade-in">
      <div
        class="mobile-search-overlay"
        v-if="showMobileSearch"
        :style="[dynamicBackgroundStyle, driveSearchSwipe.swipeStyle.value]"
        @click.self="closeSearch"
        @touchstart="driveSearchSwipe.onSwipeStart"
        @touchmove="driveSearchSwipe.onSwipeMove"
        @touchend="driveSearchSwipe.onSwipeEnd"
      >
        <div class="floating-header search-floating-header">
          <LiquidSearchBar
            v-model="searchQuery"
            ref="searchInputRef"
            placeholder="搜索 oo网盘文件..."
            :autofocus="true"
            :closable="true"
            @close="closeSearch"
          />
        </div>

        <div class="search-results-area apple-drive-scroll" @click.self="closeSearch">
          <div v-if="searchFilteredFiles.length === 0 && searchQuery" class="apple-empty-state">
            <div class="empty-title">未找到匹配文件</div>
          </div>
          <div v-else-if="searchFilteredFiles.length > 0" class="apple-list-group">
            <div
              class="apple-drive-row"
              v-for="file in searchFilteredFiles"
              :key="file.relPath"
              @click="handleFileClick(file); closeSearch();"
            >
              <div class="apple-file-icon">
                <div class="apple-doc-badge" :class="'badge-' + getBadgeColor(file)"><span>{{ getBadgeText(file) }}</span></div>
              </div>
              <div class="apple-file-info">
                <div class="apple-file-name">{{ file.name }}</div>
                <div class="apple-file-meta"><span>{{ formatDate(file.modified) }}</span><span>· {{ file.formattedSize }}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 新建文件夹弹窗 -->
    <Transition name="fade-in">
      <div class="modal-overlay" v-if="showNewFolderModal" @click.self="showNewFolderModal = false">
        <div class="modal-card bounce-in apple-surface-card bd-modal-card">
          <h3>新建文件夹</h3>
          <input v-model="newFolderName" class="bd-input" placeholder="输入文件夹名称" @keydown.enter="createNewFolder" />
          <div class="modal-btns">
            <span @click="showNewFolderModal = false" style="color:var(--text-secondary);">取消</span>
            <span @click="createNewFolder" style="color:#007aff; font-weight:700;">创建</span>
          </div>
        </div>
      </div>
    </Transition>

    <!-- oo网盘分享：统一右侧滑入三级页面（支持多选好友分享 + 生成公开分享链接并拉起微信/QQ/系统分享） -->
    <Transition name="ios-slide-layer">
      <div
        class="oo-subpage-shell drive-share-subpage"
        v-if="showShareModal"
        :style="driveShareSwipe.swipeStyle.value"
        @touchstart="driveShareSwipe.onSwipeStart"
        @touchmove="driveShareSwipe.onSwipeMove"
        @touchend="driveShareSwipe.onSwipeEnd"
      >
        <header class="oo-subpage-header group-subpage-header">
          <div style="width: 40px; flex-shrink: 0;"></div>
          <NativeGlassButton size="md" label="分享" />
          <NativeGlassButton
            size="md"
            icon-name="search"
            aria-label="搜索好友"
            @click="toggleShareFriendSearch"
          />
        </header>

        <div class="oo-subpage-scroll">
          <div class="oo-subpage-container drive-share-container">
            <section class="oo-subpage-section" v-if="showShareSearchInput">
              <LiquidSearchBar
                v-model="shareFriendSearchQuery"
                placeholder="搜索好友昵称或账号..."
                :autofocus="true"
                :closable="true"
                @close="showShareSearchInput = false; shareFriendSearchQuery = ''"
              />
            </section>

            <!-- 外部应用分享：一键生成链接并直接调用系统分享 -->
            <section class="oo-subpage-section">
              <div class="drive-share-link-card">
                <div class="drive-share-link-head">
                  <span class="oo-subpage-section-label" style="margin-bottom:0;">分享到其他应用（已选 {{ shareTargets.length }} 项）</span>
                </div>

                <div v-if="!generatedShareLink" class="drive-share-link-form">
                  <div class="share-option-row">
                    <label>提取码保护（可选）</label>
                    <input v-model="shareExtractCode" maxlength="6" placeholder="留空则免密直下" class="bd-input-sm" />
                  </div>
                  <div class="share-option-row">
                    <label>链接有效期</label>
                    <select v-model="shareExpireDays" class="bd-input-sm">
                      <option :value="7">7 天有效</option>
                      <option :value="30">30 天有效</option>
                      <option :value="0">永久有效</option>
                    </select>
                  </div>
                  <button type="button" class="bd-primary-full" @click="createAndShareToOtherApps" :disabled="creatingShare">
                    {{ creatingShare ? '正在调起系统分享...' : '分享到其他应用' }}
                  </button>
                </div>

                <div v-else class="generated-link-box">
                  <div class="gen-success-tip">分享链接已就绪</div>
                  <div class="gen-url-card">{{ generatedShareLink }}</div>
                  <div v-if="shareExtractCode" class="gen-pwd-tip">提取码：<b>{{ shareExtractCode }}</b></div>
                  <div class="external-share-btns">
                    <button type="button" class="ext-share-btn is-system" @click="shareDriveViaSystem">分享到其他应用</button>
                    <button type="button" class="ext-share-btn is-wechat" @click="shareDriveViaApp('wechat')">分享到微信</button>
                    <button type="button" class="ext-share-btn is-qq" @click="shareDriveViaApp('qq')">分享到 QQ</button>
                    <button type="button" class="ext-share-btn" @click="copyShareTextAgain">复制口令</button>
                  </div>
                </div>
              </div>
            </section>

            <!-- 选择 ooChat 好友列表（与发起群聊/小红书分享一致） -->
            <section class="oo-subpage-section">
              <div class="drive-share-friends-head">
                <span class="oo-subpage-section-label" style="margin-bottom: 0;">分享给 ooChat 好友</span>
                <span class="drive-share-selected-count">已选 {{ selectedShareFriends.length }} 人</span>
              </div>

              <div class="drive-share-friend-list">
                <label
                  v-for="friend in filteredDriveShareFriends"
                  :key="friend.friendName"
                  class="drive-share-friend-row"
                  :class="{ 'is-selected': selectedShareFriends.includes(friend.friendName) }"
                >
                  <input type="checkbox" :value="friend.friendName" v-model="selectedShareFriends" style="display:none;" />
                  <div
                    class="drive-share-friend-avatar"
                    :style="{
                      backgroundImage: friend.avatar ? `url(${getFileUrl(friend.avatar)})` : 'none',
                      backgroundColor: friend.friendName === 'filehelper' ? '#007aff' : 'var(--theme-color, #07c160)'
                    }"
                  >
                    <span v-if="!friend.avatar">{{ (friend.nickname || friend.friendName).charAt(0).toUpperCase() }}</span>
                  </div>
                  <div class="drive-share-friend-meta">
                    <span class="drive-share-friend-name">{{ friend.nickname || friend.friendName }}</span>
                    <span class="drive-share-friend-id">@{{ friend.friendName }}</span>
                  </div>
                  <span class="drive-share-friend-check" :class="{ checked: selectedShareFriends.includes(friend.friendName) }">
                    <svg v-if="selectedShareFriends.includes(friend.friendName)" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                  </span>
                </label>
              </div>
            </section>
          </div>
        </div>

        <footer class="oo-subpage-footer">
          <div class="oo-subpage-footer-inner">
            <NativeGlassButton size="lg" label="取消" @click="closeDriveShare" />
            <NativeSweepActionButton
              size="lg"
              :label="selectedShareFriends.length ? `分享 (${selectedShareFriends.length})` : '分享给好友'"
              pending-label="分享中"
              success-label="已分享"
              :action="confirmShareToSelectedFriendsAsync"
              :on-change="finishDriveShareToFriends"
            />
          </div>
        </footer>
      </div>
    </Transition>

    <!-- 文档与视频极速预览覆盖层 -->
    <Transition name="slide-left">
      <div class="iframe-preview-overlay" v-if="showIframeOverlay" :style="{ background: isVideoPreview ? '#000' : 'var(--app-bg)' }">
        <div v-if="!isPdfPreview" class="floating-header preview-top-bar" style="z-index: 1000000;">
          <div class="header-left-btn preview-glass-btn bounce-active" @click.stop="closeIframePreview">
            <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="22" height="22"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </div>
          <div style="flex: 1;"></div>
          <div class="header-left-btn preview-glass-btn bounce-active" @click.stop="downloadFromIframe">
            <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="20" height="20"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
          </div>
        </div>

        <div class="preview-loading" v-if="!activeIframePreview">
          <div class="spinner"></div><p :style="{ color: isVideoPreview ? '#fff' : 'var(--text-primary)' }">极速载入中...</p>
        </div>

        <template v-else>
          <video v-if="isVideoPreview" :src="activeIframePreview" controls autoplay playsinline class="video-player"></video>
          <PdfViewer v-else-if="isPdfPreview" :url="activeIframePreview" :title="activePreviewFile?.name || 'PDF 文档'" :fullscreen="true" :show-close-button="true" @close="closeIframePreview" />
          <PptViewer v-else-if="isPptxPreview" :url="activeIframePreview" :top-padding="76" />
          <iframe v-else :src="activeIframePreview" frameborder="0"></iframe>
        </template>
      </div>
    </Transition>

    <!-- 图片画廊预览 -->
    <div class="image-gallery-overlay" v-if="currentPreviewIndex !== -1"
         @touchstart="onGalleryTouchStart" @touchmove.prevent="onGalleryTouchMove" @touchend="onGalleryTouchEnd">
      <div class="floating-header preview-top-bar" style="z-index: 1000000;">
        <div class="header-left-btn preview-glass-btn bounce-active" @click.stop="closeGallery">
          <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="22" height="22"><polyline points="15 18 9 12 15 6"></polyline></svg>
        </div>
        <div style="flex: 1;"></div>
        <div class="preview-actions-group">
          <div class="header-left-btn preview-glass-btn bounce-active" @click.stop="saveImageFromBtn">
            <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="20" height="20"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
          </div>
        </div>
      </div>
      <img v-if="currentPreviewUrl" :src="currentPreviewUrl" class="gallery-image" :style="galleryImageStyle" @click.stop />
      <div v-else style="color: white; font-size: 14px;">高清图加载中...</div>
    </div>

    <div class="toast-message" v-if="toastMsg">{{ toastMsg }}</div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue';
import { socket } from '../utils/socket';
import { fastUploadFile } from '../utils/fastUpload';
import { getApiBase, probeFastestEndpoint, resolveDownloadUrl, resolveMediaUrl } from '../utils/endpoint';
import { updateScreenContext, registerBackHandler, unregisterBackHandler } from '../utils/screenContext';
import { useSwipeBack } from '../composables/useSwipeBack';
import { useLiquidPullButton } from '../composables/useLiquidPullButton';
import { invokeSystemShare, launchAppWithShare } from '../utils/externalShare';
import PdfViewer from './PdfViewer.vue';
import PptViewer from './PptViewer.vue';
import LiquidSearchBar from './LiquidSearchBar.vue';
import NativeGlassButton from './NativeGlassButton.vue';
import NativeSweepActionButton from './NativeSweepActionButton.vue';

const props = defineProps({
  initialFileRelPath: { type: String, default: '' }
});
const emit = defineEmits(['close']);
const currentUser = localStorage.getItem('wechat_username') || 'Guest';

const isIOS = computed(() => {
  return (typeof plus !== 'undefined' && plus.os && plus.os.name === 'iOS') ||
         /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent);
});

const currentThemeColor = ref(typeof localStorage !== 'undefined' ? localStorage.getItem('wechat_color_theme') || 'default' : 'default');
const isDarkMode = ref(typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') === 'dark' : false);

const dynamicBackgroundStyle = computed(() => {
  if (isDarkMode.value) return { backgroundColor: '#000000' };
  if (currentThemeColor.value === 'pink') return { backgroundColor: '#fdf2f6' };
  if (currentThemeColor.value === 'yellow') return { backgroundColor: '#fcfaf0' };
  if (currentThemeColor.value === 'blue') return { backgroundColor: '#f2f7fc' };
  return { backgroundColor: '#f2f2f7' };
});

function getFileUrl(url) { return resolveMediaUrl(url); }

const files = ref([]);
const currentDir = ref('');
const totalUsed = ref(0);
const totalUsedFormatted = ref('0 B');
const quotaBytes = ref(10 * 1024 * 1024 * 1024);
const isLoading = ref(true);
const uploadingTasks = ref([]);
const uploadInput = ref(null);

// 右上角液态玻璃 Menu 展开状态与物理拖拽光晕绑定
const isMenuOpen = ref(false);
const menuAnchorRef = ref(null);
const menuTriggerRef = ref(null);
useLiquidPullButton(menuTriggerRef);

const toggleDriveMenu = () => {
  isMenuOpen.value = !isMenuOpen.value;
  if (typeof window !== 'undefined' && window.__ooLiquidGlass) {
    window.__ooLiquidGlass.markRealtimeBg(520, true);
  }
};
const handleOutsideMenuPointerDown = (e) => {
  if (!isMenuOpen.value) return;
  if (menuAnchorRef.value && menuAnchorRef.value.contains(e.target)) return;
  e.preventDefault();
  e.stopPropagation();
  closeDriveMenu();
};

const closeDriveMenu = () => {
  if (!isMenuOpen.value) return;
  isMenuOpen.value = false;
  if (typeof window !== 'undefined' && window.__ooLiquidGlass) {
    window.__ooLiquidGlass.markRealtimeBg(360, true);
  }
};
const runMenuAction = (fn) => {
  closeDriveMenu();
  nextTick(() => {
    if (typeof fn === 'function') fn();
  });
};
const triggerUploadFile = () => {
  uploadInput.value?.click();
};
const toggleManageMode = () => {
  if (isManageMode.value) {
    cancelManage();
  } else {
    isManageMode.value = true;
    selectedRelPaths.value = [];
  }
};

const viewMode = ref('list'); // 'list' | 'grid'
const sortMode = ref('time'); // 'time' | 'name' | 'size'
const sortLabel = computed(() => {
  if (sortMode.value === 'name') return '按名称';
  if (sortMode.value === 'size') return '按大小';
  return '按时间';
});

const currentCategory = ref('all');
const activeIndex = ref(0);
const categoryLabel = computed(() => {
  if (currentCategory.value === 'media') return '仅看图片与视频';
  if (currentCategory.value === 'doc') return '仅看文档资料';
  if (currentCategory.value === 'other') return '仅看其他文件';
  return '全部文件';
});

const dirSegments = computed(() => (currentDir.value ? currentDir.value.split('/').filter(Boolean) : []));
const quotaPercent = computed(() => Math.min(100, Math.max(2, (totalUsed.value / quotaBytes.value) * 100)));

const searchQuery = ref('');
const showMobileSearch = ref(false);
const searchInputRef = ref(null);
const closeSearch = () => { showMobileSearch.value = false; searchQuery.value = ''; };
const driveSearchSwipe = useSwipeBack(() => closeSearch());

const isManageMode = ref(false);
const selectedRelPaths = ref([]);

const showNewFolderModal = ref(false);
const newFolderName = ref('');
const openNewFolderModal = () => { newFolderName.value = ''; showNewFolderModal.value = true; };

const showShareModal = ref(false);
const shareTargets = ref([]);
const forwardFriendList = ref([]);
const selectedShareFriends = ref([]);
const showShareSearchInput = ref(false);
const shareFriendSearchQuery = ref('');
const shareExtractCode = ref('');
const shareExpireDays = ref(7);
const creatingShare = ref(false);
const generatedShareLink = ref('');

const closeDriveShare = () => {
  showShareModal.value = false;
  showShareSearchInput.value = false;
  shareFriendSearchQuery.value = '';
  selectedShareFriends.value = [];
};
const driveShareSwipe = useSwipeBack(() => closeDriveShare());
const toggleShareFriendSearch = () => {
  showShareSearchInput.value = !showShareSearchInput.value;
  if (!showShareSearchInput.value) shareFriendSearchQuery.value = '';
};
const filteredDriveShareFriends = computed(() => {
  const base = [{ friendName: 'filehelper', nickname: '文件助手', avatar: '' }, ...(forwardFriendList.value || [])];
  const q = shareFriendSearchQuery.value.trim().toLowerCase();
  if (!q) return base;
  return base.filter((f) => String(f.nickname || '').toLowerCase().includes(q) || String(f.friendName || '').toLowerCase().includes(q));
});

const toastMsg = ref('');
const showToast = (msg) => { toastMsg.value = msg; setTimeout(() => toastMsg.value = '', 2200); };

const onKeyDownEsc = (e) => {
  if (e.key === 'Escape' && isMenuOpen.value) closeDriveMenu();
};

let parentNavStash = [];
onMounted(async () => {
  window.addEventListener('color-changed', (e) => currentThemeColor.value = e.detail);
  window.addEventListener('theme-changed', (e) => isDarkMode.value = (e.detail === 'dark'));
  window.addEventListener('keydown', onKeyDownEsc);
  document.addEventListener('pointerdown', handleOutsideMenuPointerDown, true);

  document.querySelectorAll('.ios-liquid-nav-container:not(.cloud-liquid-nav)').forEach(el => {
    parentNavStash.push({ el, origTransform: el.style.transform, origOpacity: el.style.opacity, origPointer: el.style.pointerEvents });
    el.style.transform = 'translateY(150px)';
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
  });

  await probeFastestEndpoint();
  await loadFiles();
  updateDriveScreenContext();
  registerBackHandler('cloud_drive', () => handleHeaderBack());

  if (props.initialFileRelPath) {
    openTargetByRelPath(props.initialFileRelPath);
  }
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDownEsc);
  document.removeEventListener('pointerdown', handleOutsideMenuPointerDown, true);
  unregisterBackHandler('cloud_drive');
  parentNavStash.forEach(({ el, origTransform, origOpacity, origPointer }) => {
    el.style.transform = origTransform;
    el.style.opacity = origOpacity;
    el.style.pointerEvents = origPointer;
  });
});

const updateDriveScreenContext = () => {
  const fileNamesPreview = files.value.slice(0, 12).map((f) => f.name).join('、');
  updateScreenContext({
    page: 'drive',
    pageTitle: currentDir.value ? `oo网盘 - ${currentDir.value}` : 'oo网盘',
    driveDir: currentDir.value,
    summary: `当前目录文件：${fileNamesPreview || '空目录'}`
  });
};

const openTargetByRelPath = (relPath) => {
  if (!relPath) return;
  const parts = relPath.split('/').filter(Boolean);
  const fileName = parts[parts.length - 1];
  const parentDir = parts.slice(0, -1).join('/');
  const openMatched = () => {
    const matched = files.value.find((f) => f.relPath === relPath || f.name === fileName);
    if (matched) previewFile(matched);
  };
  if (parentDir !== currentDir.value) {
    currentDir.value = parentDir;
    loadFiles().then(openMatched);
  } else {
    openMatched();
  }
};

watch(() => props.initialFileRelPath, (val) => {
  if (val) openTargetByRelPath(val);
});

const goParentDir = () => {
  const segs = dirSegments.value;
  enterDir(segs.slice(0, -1).join('/'));
};

// 滑动与点击返回逻辑
const swipeTransform = ref(''); const swipeTransition = ref('');
let swipeStartX = 0; let swipeStartY = 0; let isEdgeSwiping = false;
const swipeStyle = computed(() => ({ transform: swipeTransform.value, transition: swipeTransition.value }));

const onSwipeStart = (e) => {
  if (window.innerWidth > 768 || isMenuOpen.value || showIframeOverlay.value || currentPreviewIndex.value !== -1 || showMobileSearch.value || showShareModal.value) return;
  swipeStartX = e.touches[0].clientX; swipeStartY = e.touches[0].clientY;
  isEdgeSwiping = true; swipeTransition.value = 'none';
};
const onSwipeMove = (e) => {
  if (!isEdgeSwiping) return;
  const dx = e.touches[0].clientX - swipeStartX;
  const dy = e.touches[0].clientY - swipeStartY;
  if (Math.abs(dy) > Math.abs(dx) && dx < 40) { isEdgeSwiping = false; return; }
  if (dx > 0) { if (e.cancelable) e.preventDefault(); swipeTransform.value = `translateX(${dx}px)`; }
};
const onSwipeEnd = (e) => {
  if (!isEdgeSwiping) return;
  isEdgeSwiping = false;
  const dx = e.changedTouches[0].clientX - swipeStartX;
  if (dx > window.innerWidth * 0.25) handleBack();
  else { swipeTransition.value = 'transform 0.45s cubic-bezier(0.25, 1, 0.5, 1)'; swipeTransform.value = `translateX(0)`; }
};

const handleHeaderBack = () => {
  if (isMenuOpen.value) { closeDriveMenu(); return; }
  if (currentPreviewIndex.value !== -1) { closeGallery(); return; }
  if (showIframeOverlay.value) { closeIframePreview(); return; }
  if (showMobileSearch.value) { closeSearch(); return; }
  if (showShareModal.value) { showShareModal.value = false; return; }
  if (currentDir.value) {
    goParentDir();
    return;
  }
  handleBack();
};

const handleBack = () => {
  swipeTransition.value = 'transform 0.45s cubic-bezier(0.25, 1, 0.5, 1)';
  swipeTransform.value = `translateX(100vw)`;
  setTimeout(() => { emit('close'); swipeTransform.value = ''; }, 320);
};

// 分类与角标映射
const getBadgeColor = (file) => {
  if (file.isDir) return 'folder';
  const ext = (file.ext || '').toLowerCase();
  if (ext === 'pdf') return 'pdf';
  if (['ppt', 'pptx'].includes(ext)) return 'ppt';
  if (['doc', 'docx'].includes(ext)) return 'word';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'excel';
  if (file.category === 'video') return 'video';
  if (file.category === 'audio') return 'audio';
  return 'other';
};

const getBadgeText = (file) => {
  if (file.isDir) return 'DIR';
  const ext = (file.ext || 'FILE').toUpperCase();
  return ext.length > 4 ? ext.slice(0, 4) : ext;
};

const getThumbPreview = (file) => resolveMediaUrl(file.url);

const setCategory = (cat, idx) => { currentCategory.value = cat; activeIndex.value = idx; };

const sortedFilteredFiles = computed(() => {
  let list = files.value;
  if (currentCategory.value === 'media') {
    list = list.filter(f => f.isDir || f.category === 'image' || f.category === 'video');
  } else if (currentCategory.value === 'doc') {
    list = list.filter(f => f.isDir || f.category === 'doc');
  } else if (currentCategory.value === 'other') {
    list = list.filter(f => f.isDir || f.category === 'other' || f.category === 'audio');
  }

  return [...list].sort((a, b) => {
    if (a.isDir && !b.isDir) return -1;
    if (!a.isDir && b.isDir) return 1;
    if (sortMode.value === 'name') return a.name.localeCompare(b.name, 'zh-CN');
    if (sortMode.value === 'size') return (b.size || 0) - (a.size || 0);
    return new Date(b.modified) - new Date(a.modified);
  });
});

const searchFilteredFiles = computed(() => {
  if (!searchQuery.value) return [];
  const kw = searchQuery.value.toLowerCase();
  return files.value.filter(f => f.name.toLowerCase().includes(kw));
});

const formatDate = (isoString) => {
  if (!isoString) return '';
  const d = new Date(isoString);
  const pad = n => n.toString().padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const loadFiles = async () => {
  isLoading.value = true;
  selectedRelPaths.value = [];
  isManageMode.value = false;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/drive/list?username=${encodeURIComponent(currentUser)}&dir=${encodeURIComponent(currentDir.value)}`);
    const data = await res.json();
    if (data && data.success) {
      files.value = data.items || [];
      totalUsed.value = data.totalUsed || 0;
      totalUsedFormatted.value = data.totalUsedFormatted || '0 B';
      quotaBytes.value = data.quotaBytes || quotaBytes.value;
      updateDriveScreenContext();
    } else {
      showToast('oo网盘加载失败');
    }
  } catch (e) {
    showToast('网络异常，请重试');
  } finally {
    isLoading.value = false;
  }
};

const enterDir = (dirPath) => {
  currentDir.value = dirPath;
  loadFiles();
};

const createNewFolder = async () => {
  const name = newFolderName.value.trim();
  if (!name) return showToast('请输入文件夹名称');
  try {
    const res = await fetch(`${getApiBase()}/api/v3/drive/mkdir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser, parentDir: currentDir.value, folderName: name })
    });
    const data = await res.json();
    if (data.success) {
      showNewFolderModal.value = false;
      showToast('文件夹已创建');
      loadFiles();
    } else {
      showToast(data.error || '创建失败');
    }
  } catch (_) {
    showToast('创建失败');
  }
};

let touchTimer = null;
const onItemTouchStart = (e, file) => {
  touchTimer = setTimeout(() => {
    if (!isManageMode.value) {
      isManageMode.value = true;
      if (typeof plus !== 'undefined' && plus.device) plus.device.vibrate(50);
      selectedRelPaths.value.push(file.relPath);
    }
  }, 480);
};
const onItemTouchMove = () => { clearTimeout(touchTimer); };
const onItemTouchEnd = () => { clearTimeout(touchTimer); };

const handleFileClick = (file) => {
  if (isManageMode.value) {
    const idx = selectedRelPaths.value.indexOf(file.relPath);
    if (idx > -1) selectedRelPaths.value.splice(idx, 1);
    else selectedRelPaths.value.push(file.relPath);
    if (selectedRelPaths.value.length === 0) isManageMode.value = false;
    return;
  }
  if (file.isDir) {
    enterDir(file.relPath);
    return;
  }
  previewFile(file);
};

const cancelManage = () => { isManageMode.value = false; selectedRelPaths.value = []; };

const openSearch = () => { showMobileSearch.value = true; nextTick(() => { if (searchInputRef.value) searchInputRef.value.focus(); }); };

// 下载
const triggerDownload = (file) => {
  if (!file || file.isDir) return showToast('文件夹暂不支持直接下载');
  const dlUrl = resolveDownloadUrl(file.url, file.name);
  if (typeof plus !== 'undefined' && plus.os && plus.os.name === 'Android') {
    showToast('正在拉起极速下载...');
    plus.runtime.openURL(dlUrl);
  } else {
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = dlUrl;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('已触发高速下载');
  }
};

const downloadSelected = () => {
  const targets = files.value.filter(f => selectedRelPaths.value.includes(f.relPath) && !f.isDir);
  if (targets.length === 0) return showToast('请选择文件');
  targets.forEach(triggerDownload);
  cancelManage();
};

const deleteSelected = async () => {
  if (selectedRelPaths.value.length === 0) return;
  if (!confirm(`确定删除选中的 ${selectedRelPaths.value.length} 项吗？`)) return;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/drive/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser, relPaths: selectedRelPaths.value })
    });
    const data = await res.json();
    if (data.success) {
      showToast('已删除');
      cancelManage();
      loadFiles();
    } else {
      showToast('删除失败');
    }
  } catch (_) {
    showToast('删除异常');
  }
};

// 双模式分享（右侧滑入三级页面：多选分享给 ooChat 用户 + 生成公开分享链接/拉起微信QQ）
const openShareModal = (targetFiles) => {
  shareTargets.value = targetFiles;
  generatedShareLink.value = '';
  shareExtractCode.value = '';
  selectedShareFriends.value = [];
  showShareSearchInput.value = false;
  shareFriendSearchQuery.value = '';
  try {
    const cached = JSON.parse(localStorage.getItem('friends_cache') || '[]');
    if (Array.isArray(cached) && cached.length > 0) forwardFriendList.value = cached;
  } catch (_) {}
  showShareModal.value = true;
  socket.emit('get_friends', (list) => {
    forwardFriendList.value = list || [];
  });
};

const shareSelected = () => {
  const targets = files.value.filter(f => selectedRelPaths.value.includes(f.relPath));
  if (targets.length === 0) return showToast('未选择文件');
  openShareModal(targets);
  cancelManage();
};

let lastDriveShareOkCount = 0;
const confirmShareToSelectedFriendsAsync = async () => {
  if (selectedShareFriends.value.length === 0) {
    showToast('请选择要分享的好友');
    throw new Error('no_target');
  }
  const list = [...selectedShareFriends.value];
  let okCount = 0;
  for (const targetId of list) {
    try {
      const res = await fetch(`${getApiBase()}/api/v3/drive/forward`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: currentUser,
          targetId,
          items: shareTargets.value.map(f => ({ relPath: f.relPath, name: f.name }))
        })
      });
      const data = await res.json();
      if (data.success) okCount++;
    } catch (_) {}
  }
  lastDriveShareOkCount = okCount;
  if (okCount === 0) {
    showToast('分享发送异常');
    throw new Error('share_failed');
  }
  return { okCount };
};

const finishDriveShareToFriends = () => {
  const okCount = lastDriveShareOkCount;
  closeDriveShare();
  showToast(okCount > 1 ? `已成功分享给 ${okCount} 位好友` : '分享成功');
};

const buildDriveShareMessage = () => {
  const pwdText = shareExtractCode.value.trim() ? ` 提取码: ${shareExtractCode.value.trim()}` : '';
  return `我通过 oo网盘 分享了文件，点击链接直达下载：${generatedShareLink.value}${pwdText}`;
};

const shareDriveViaSystem = () => {
  if (!generatedShareLink.value) return;
  invokeSystemShare(
    {
      title: 'oo网盘文件分享',
      text: buildDriveShareMessage(),
      url: generatedShareLink.value
    },
    showToast
  );
};

const shareDriveViaApp = (appType) => {
  if (!generatedShareLink.value) return;
  launchAppWithShare(appType, buildDriveShareMessage(), showToast);
};

const copyText = async (txt) => {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(txt);
      return true;
    }
  } catch (_) {}
  const input = document.createElement('input');
  input.value = txt;
  document.body.appendChild(input);
  input.select();
  document.execCommand('copy');
  document.body.removeChild(input);
  return true;
};

const createAndShareToOtherApps = async () => {
  creatingShare.value = true;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/drive/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: currentUser,
        items: shareTargets.value.map(f => f.relPath),
        extractCode: shareExtractCode.value.trim(),
        expireDays: shareExpireDays.value
      })
    });
    const data = await res.json();
    if (data.success) {
      const origin = window.location.origin.startsWith('http') ? window.location.origin : 'http://localhost:3000';
      const fullUrl = `${origin}${data.sharePath}`;
      generatedShareLink.value = fullUrl;
      shareDriveViaSystem();
    } else {
      showToast(data.error || '生成分享失败');
    }
  } catch (_) {
    showToast('分享请求失败');
  } finally {
    creatingShare.value = false;
  }
};

const copyShareTextAgain = async () => {
  if (!generatedShareLink.value) return;
  const pwdText = shareExtractCode.value.trim() ? ` 提取码: ${shareExtractCode.value.trim()}` : '';
  const msg = `我通过 oo网盘 分享了文件，点击链接直达下载：${generatedShareLink.value}${pwdText}`;
  await copyText(msg);
  showToast('已复制分享口令到剪贴板');
};

// 极速并发上传
const uploadFilesDirectly = async (e) => {
  const filesToUpload = Array.from(e.target.files || []);
  if (!filesToUpload.length) return;

  for (let i = 0; i < filesToUpload.length; i++) {
    const file = filesToUpload[i];
    const fileId = Date.now().toString() + '_' + i;
    uploadingTasks.value.push({ id: fileId, name: file.name, progress: 0, speed: '' });

    try {
      const res = await fastUploadFile(file, {
        username: currentUser,
        target: 'drive',
        driveDir: currentDir.value,
        onProgress: (pct, speedText) => {
          const refTask = uploadingTasks.value.find(t => t.id === fileId);
          if (refTask) {
            refTask.progress = pct;
            refTask.speed = speedText;
          }
        }
      });
      if (res && res.success) {
        showToast(res.instant ? `⚡ ${file.name} 极速秒传成功` : `${file.name} 上传完成`);
      } else {
        showToast(`${file.name} 上传失败`);
      }
    } catch (err) {
      showToast(`${file.name}: ${err?.message || '上传失败'}`);
    } finally {
      uploadingTasks.value = uploadingTasks.value.filter(u => u.id !== fileId);
    }
  }
  if (e.target) e.target.value = '';
  loadFiles();
};

// 文件预览
const showIframeOverlay = ref(false);
const activeIframePreview = ref('');
const activePreviewFile = ref(null);
const isVideoPreview = ref(false);
const isPdfPreview = ref(false);
const isPptxPreview = ref(false);

const imageGalleryList = computed(() => files.value.filter(f => f.category === 'image'));
const currentPreviewIndex = ref(-1);
const currentPreviewUrl = ref('');
const galleryZoom = ref(1); const galleryPanX = ref(0); const galleryPanY = ref(0);
let touchState = { isZooming: false, startDist: 0, startZoom: 1, startX: 0, startY: 0, startPanX: 0, startPanY: 0 };

const previewFile = (file) => {
  if (file.category === 'image') {
    currentPreviewIndex.value = imageGalleryList.value.findIndex(m => m.relPath === file.relPath);
    resetGalleryState();
    currentPreviewUrl.value = getFileUrl(file.url);
    return;
  }

  activePreviewFile.value = file;
  isVideoPreview.value = file.category === 'video';
  const fullUrl = getFileUrl(file.url);
  const ext = (file.ext || '').toLowerCase();
  isPdfPreview.value = !isVideoPreview.value && ext === 'pdf';
  isPptxPreview.value = !isVideoPreview.value && ext === 'pptx';
  let pUrl = fullUrl;
  if (!isPdfPreview.value && !isPptxPreview.value && ['doc', 'docx', 'ppt', 'xls', 'xlsx'].includes(ext)) {
    pUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fullUrl)}`;
  }

  if (isIOS.value && !isVideoPreview.value && !isPdfPreview.value && !isPptxPreview.value && !['doc', 'docx', 'ppt', 'xls', 'xlsx'].includes(ext)) {
    window.location.href = pUrl;
    return;
  }
  activeIframePreview.value = '';
  showIframeOverlay.value = true;
  setTimeout(() => { activeIframePreview.value = pUrl; }, 40);
};

const closeIframePreview = () => { showIframeOverlay.value = false; setTimeout(() => { activeIframePreview.value = ''; activePreviewFile.value = null; isVideoPreview.value = false; isPdfPreview.value = false; isPptxPreview.value = false; }, 320); };
const downloadFromIframe = () => { if (activePreviewFile.value) triggerDownload(activePreviewFile.value); };

const galleryImageStyle = computed(() => ({ transform: `translate(${galleryPanX.value}px, ${galleryPanY.value}px) scale(${galleryZoom.value})`, transition: touchState.isZooming || touchState.startX ? 'none' : 'transform 0.2s ease' }));
const closeGallery = () => { currentPreviewIndex.value = -1; resetGalleryState(); };
const resetGalleryState = () => { galleryZoom.value = 1; galleryPanX.value = 0; galleryPanY.value = 0; };
const getDistance = (touches) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);

function onGalleryTouchStart(e) {
  if (e.touches.length === 2) { touchState.isZooming = true; touchState.startDist = getDistance(e.touches); touchState.startZoom = galleryZoom.value; }
  else if (e.touches.length === 1) { touchState.isZooming = false; touchState.startX = e.touches[0].clientX; touchState.startY = e.touches[0].clientY; touchState.startPanX = galleryPanX.value; touchState.startPanY = galleryPanY.value; }
}
function onGalleryTouchMove(e) {
  if (e.touches.length === 2 && touchState.isZooming) { const currentDist = getDistance(e.touches); galleryZoom.value = Math.max(1, Math.min(touchState.startZoom * (currentDist / touchState.startDist), 5)); }
  else if (e.touches.length === 1 && !touchState.isZooming) { const deltaX = e.touches[0].clientX - touchState.startX; const deltaY = e.touches[0].clientY - touchState.startY; if (galleryZoom.value > 1) { galleryPanX.value = touchState.startPanX + deltaX; galleryPanY.value = touchState.startPanY + deltaY; } else { galleryPanX.value = deltaX; } }
}
function onGalleryTouchEnd(e) {
  if (touchState.isZooming && e.touches.length < 2) { touchState.isZooming = false; return; }
  if (galleryZoom.value === 1) {
    if (galleryPanX.value > 80 && currentPreviewIndex.value > 0) {
      currentPreviewIndex.value--;
      currentPreviewUrl.value = getFileUrl(imageGalleryList.value[currentPreviewIndex.value].url);
      resetGalleryState();
    } else if (galleryPanX.value < -80 && currentPreviewIndex.value < imageGalleryList.value.length - 1) {
      currentPreviewIndex.value++;
      currentPreviewUrl.value = getFileUrl(imageGalleryList.value[currentPreviewIndex.value].url);
      resetGalleryState();
    } else galleryPanX.value = 0;
  }
  touchState.startX = 0;
}
function saveImageFromBtn() { if (currentPreviewIndex.value !== -1) triggerDownload(imageGalleryList.value[currentPreviewIndex.value]); }
</script>

<style scoped>
*, *::before, *::after { box-sizing: border-box !important; -webkit-tap-highlight-color: transparent; }

.cloud-drive-container {
  position: absolute;
  inset: 0;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang SC", sans-serif;
  transition: background-color 0.3s ease;
}

@media (min-width: 769px) {
  .cloud-drive-container { border-radius: 0 !important; border: none !important; box-shadow: none !important; }
}

/* ==================== 悬浮通透苹果顶栏 + 右上角圆形液态玻璃 Menu ==================== */
.apple-drive-header {
  position: absolute;
  top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px);
  left: 16px;
  right: 16px;
  z-index: 160;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  pointer-events: none;
  background: transparent !important;
}

.apple-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  pointer-events: auto;
}

.drive-menu-anchor {
  pointer-events: auto;
}

.apple-back-crumb {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0;
  margin-left: -4px;
  border: none;
  background: transparent;
  color: #007aff;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  width: fit-content;
}

.apple-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.apple-large-title {
  margin: 0;
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.15;
  color: var(--text-primary, #111827);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.apple-manage-pill {
  font-size: 12px;
  font-weight: 600;
  color: #007aff;
  background: rgba(0, 122, 255, 0.12);
  padding: 3px 10px;
  border-radius: 999px;
  flex-shrink: 0;
}

/* 右上角圆形液态玻璃 Menu 按钮（设置顶栏标题同款液态玻璃样式） */
.drive-menu-anchor {
  position: relative;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.drive-menu-trigger-btn {
  position: relative;
  z-index: 210;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-primary, #111827);
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  outline: none;
  will-change: translate, scale;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.08) !important;
}

:global([data-theme="dark"]) .drive-menu-trigger-btn {
  color: #f9fafb;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5), 0 2px 8px rgba(0, 0, 0, 0.32) !important;
}

.drive-menu-backdrop {
  position: fixed;
  inset: 0;
  z-index: 199;
  background: transparent;
}

/* liquidglass2 Menu 生长展开液态玻璃面板 */
.drive-menu-panel {
  position: absolute;
  top: 50px;
  right: 0;
  width: 224px;
  border-radius: 26px;
  padding: 7px;
  z-index: 210;
  transform-origin: top right;
  box-shadow:
    0 22px 54px rgba(15, 23, 42, 0.18),
    0 4px 14px rgba(15, 23, 42, 0.08),
    inset 0 1.5px 1.5px rgba(255, 255, 255, 0.88) !important;
  overflow: hidden;
}

:global([data-theme="dark"]) .drive-menu-panel {
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.58),
    0 6px 18px rgba(0, 0, 0, 0.38),
    inset 0 1px 1.5px rgba(255, 255, 255, 0.24) !important;
}

.drive-menu-panel::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: rgba(255, 255, 255, 0.72);
  pointer-events: none;
  z-index: 1;
}

:global([data-theme="dark"]) .drive-menu-panel::before {
  background: rgba(28, 30, 38, 0.78);
}

.drive-menu-scroll {
  position: relative;
  z-index: 2;
  max-height: min(68vh, 460px);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.drive-menu-section-label {
  padding: 6px 12px 3px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--text-secondary, #8e8e93);
  user-select: none;
}

.drive-menu-item {
  width: 100%;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 39px;
  padding: 0 12px;
  border-radius: 16px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary, #111827);
  cursor: pointer;
  text-align: left;
  transition: background-color 0.16s ease, transform 0.16s ease;
}

.drive-menu-item:hover,
.drive-menu-item:active {
  background: rgba(0, 0, 0, 0.06);
}

:global([data-theme="dark"]) .drive-menu-item:hover,
:global([data-theme="dark"]) .drive-menu-item:active {
  background: rgba(255, 255, 255, 0.11);
}

.drive-menu-item.is-selected {
  color: #007aff;
  font-weight: 600;
}

:global([data-theme="dark"]) .drive-menu-item.is-selected {
  color: #5ac8fa;
}

.menu-check {
  margin-left: auto;
  flex-shrink: 0;
}

.drive-menu-sep {
  height: 1px;
  margin: 5px 10px;
  background: rgba(15, 23, 42, 0.08);
}

:global([data-theme="dark"]) .drive-menu-sep {
  background: rgba(255, 255, 255, 0.1);
}

/* Menu 生长形变展开动画（复刻 GlassMenu opening: 'grow' 弹性过冲曲线） */
.drive-menu-grow-enter-active {
  transition:
    transform 0.38s cubic-bezier(0.22, 1.24, 0.36, 1),
    opacity 0.22s ease,
    border-radius 0.34s cubic-bezier(0.22, 1.18, 0.36, 1);
}
.drive-menu-grow-leave-active {
  transition:
    transform 0.22s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.18s ease;
}
.drive-menu-grow-enter-from,
.drive-menu-grow-leave-to {
  opacity: 0;
  transform: translate3d(8px, -18px, 0) scale(0.24, 0.16);
  border-radius: 50%;
}

/* ==================== 主体滚动区（通透穿透顶栏，无顶部遮罩） ==================== */
.apple-drive-scroll {
  flex: 1;
  height: 100%;
  overflow-y: auto;
  padding: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 64px) 18px calc(92px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
  -webkit-overflow-scrolling: touch;
}

.apple-meta-strip {
  margin-bottom: 16px;
}

.apple-storage-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-secondary, #8e8e93);
  margin-bottom: 7px;
}

.apple-sort-hint {
  font-weight: 500;
}

.apple-storage-track {
  height: 3px;
  border-radius: 999px;
  background: rgba(120, 120, 128, 0.16);
  overflow: hidden;
}

.apple-storage-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #007aff, #5ac8fa);
  transition: width 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}

.apple-crumb-and-chips {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.apple-breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 13px;
  color: var(--text-secondary, #8e8e93);
}

.apple-crumb {
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 6px;
}

.apple-crumb.active {
  color: var(--text-primary, #111827);
  font-weight: 600;
}

.apple-crumb-sep {
  opacity: 0.45;
}

.apple-filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: none;
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.apple-filter-chip .chip-x {
  font-size: 10px;
  opacity: 0.7;
}

/* ==================== 苹果原生分组列表 ==================== */
.apple-list-group {
  background: #ffffff;
  border-radius: 18px;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

:global([data-theme="dark"]) .apple-list-group {
  background: #1c1c1e;
  box-shadow: none;
}

.apple-drive-row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 11px 16px;
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.apple-drive-row:active {
  background: rgba(120, 120, 128, 0.1);
}

.apple-drive-row.is-selected {
  background: rgba(0, 122, 255, 0.08);
}

.apple-drive-row + .apple-drive-row::before {
  content: "";
  position: absolute;
  top: 0;
  left: 69px;
  right: 0;
  height: 0.5px;
  background: rgba(60, 60, 67, 0.12);
}

:global([data-theme="dark"]) .apple-drive-row + .apple-drive-row::before {
  background: rgba(255, 255, 255, 0.1);
}

.checkbox-wrapper { width: 22px; display: flex; justify-content: flex-start; flex-shrink: 0; }
.checkbox-circle { width: 21px; height: 21px; border-radius: 50%; border: 1.8px solid rgba(142, 142, 147, 0.45); display: flex; align-items: center; justify-content: center; transition: all 0.18s ease; }
.checkbox-circle.checked { background: #007aff; border-color: #007aff; }

.apple-file-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.apple-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 10px;
}

.apple-folder-glyph {
  display: flex;
  align-items: center;
  justify-content: center;
}

.apple-doc-badge {
  width: 38px;
  height: 40px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: 0.02em;
}

.apple-doc-badge.large {
  width: 56px;
  height: 60px;
  font-size: 12px;
  border-radius: 14px;
}

.badge-pdf { background: linear-gradient(145deg, #ff5e57, #e03131); }
.badge-ppt { background: linear-gradient(145deg, #ff9f43, #ee5253); }
.badge-word { background: linear-gradient(145deg, #54a0ff, #007aff); }
.badge-excel { background: linear-gradient(145deg, #34c759, #248a3d); }
.badge-video { background: linear-gradient(145deg, #af52de, #7b2cbf); }
.badge-audio { background: linear-gradient(145deg, #ff2d55, #d6336c); }
.badge-other { background: linear-gradient(145deg, #8e8e93, #636366); }

.apple-file-info {
  flex: 1;
  min-width: 0;
}

.apple-file-name {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary, #111827);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 2px;
}

.apple-file-meta {
  font-size: 12px;
  color: var(--text-secondary, #8e8e93);
  display: flex;
  align-items: center;
  gap: 5px;
}

.apple-chevron {
  color: rgba(142, 142, 147, 0.55);
  flex-shrink: 0;
}

/* ==================== 苹果极简网格视图 ==================== */
.apple-grid-container {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(106px, 1fr));
  gap: 14px 10px;
}

.apple-drive-card {
  position: relative;
  border-radius: 16px;
  padding: 14px 8px 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.72);
  transition: transform 0.16s ease, background-color 0.16s ease;
}

:global([data-theme="dark"]) .apple-drive-card {
  background: rgba(28, 28, 30, 0.85);
}

.apple-drive-card:active {
  transform: scale(0.96);
}

.apple-drive-card.is-selected {
  background: rgba(0, 122, 255, 0.14);
}

.grid-check {
  position: absolute;
  top: 8px;
  left: 8px;
}

.apple-grid-thumb {
  width: 64px;
  height: 64px;
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 8px;
}

.apple-grid-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.apple-grid-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary, #111827);
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 2px;
}

.apple-grid-meta {
  font-size: 11px;
  color: var(--text-secondary, #8e8e93);
}

/* ==================== 空状态与底部多选管理条 ==================== */
.apple-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 78px 20px;
  color: var(--text-secondary, #8e8e93);
}

.apple-empty-icon {
  opacity: 0.45;
  margin-bottom: 12px;
}

.empty-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary, #111827);
  margin-bottom: 6px;
}

.empty-sub {
  font-size: 13px;
  opacity: 0.82;
}

.apple-manage-dock {
  position: fixed;
  left: 50%;
  bottom: calc(20px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
  transform: translateX(-50%);
  z-index: 300;
  display: inline-flex;
  align-items: center;
  height: 48px;
  padding: 0 8px;
  border-radius: 999px;
}

.manage-dock-btn {
  border: none;
  background: transparent;
  padding: 0 14px;
  height: 38px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #111827);
  cursor: pointer;
  white-space: nowrap;
}

.manage-dock-btn.is-danger {
  color: #ff3b30;
}

.manage-dock-sep {
  width: 1px;
  height: 18px;
  background: rgba(120, 120, 128, 0.25);
}

.manage-bar-rise-enter-active,
.manage-bar-rise-leave-active {
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease;
}
.manage-bar-rise-enter-from,
.manage-bar-rise-leave-to {
  opacity: 0;
  transform: translate(-50%, 30px) scale(0.92);
}

/* ==================== 上传进度 & 通用弹层 ==================== */
.apple-surface-card {
  background: rgba(255, 255, 255, 0.96);
  color: var(--text-primary, #111827);
  box-shadow: 0 14px 40px rgba(15, 23, 42, 0.14);
}
:global([data-theme="dark"]) .apple-surface-card {
  background: #1c1c1e;
  color: #ffffff;
}

.upload-tasks-area { position: fixed; top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 74px); left: 18px; right: 18px; z-index: 150; }
.upload-task { padding: 10px 14px; border-radius: 14px; margin-bottom: 6px; display: flex; align-items: center; gap: 10px; }
.task-name { font-size: 12px; width: 92px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
.task-progress-bar { flex: 1; height: 5px; background: rgba(0, 122, 255, 0.12); border-radius: 999px; overflow: hidden; }
.progress-fill { height: 100%; background: linear-gradient(90deg, #007aff, #34c759); transition: width 0.15s linear; }
.task-speed { font-size: 11px; color: #34c759; font-weight: 600; white-space: nowrap; }
.task-percent { font-size: 12px; color: #007aff; width: 36px; text-align: right; font-weight: 700; }

.bounce-active { transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.2s; cursor: pointer; }
.bounce-active:active { transform: scale(1.1); }

.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.42); z-index: 200000; display: flex; align-items: center; justify-content: center; padding: 18px; }
.modal-card { width: 100%; max-width: 340px; border-radius: 22px; padding: 20px; }
.bd-modal-card h3 { margin: 0 0 14px; font-size: 17px; text-align: center; font-weight: 600; }
.bd-input { width: 100%; border: 1px solid rgba(120,120,128,0.22); border-radius: 12px; padding: 11px 13px; outline: none; font-size: 15px; background: rgba(120,120,128,0.08); color: var(--text-primary); }
.modal-btns { display: flex; border-top: 0.5px solid rgba(120,120,128,0.2); margin: 18px -20px -20px; }
.modal-btns span { flex: 1; padding: 13px 0; text-align: center; font-size: 15px; cursor: pointer; }
.modal-btns span + span { border-left: 0.5px solid rgba(120,120,128,0.2); }

.share-modal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.share-modal-head h3 { margin: 0; font-size: 16px; font-weight: 600; }
.share-modal-close { cursor: pointer; font-size: 18px; color: var(--text-secondary); padding: 2px 6px; }
.share-mode-tabs { display: flex; gap: 6px; margin-bottom: 16px; background: rgba(120,120,128,0.12); padding: 3px; border-radius: 11px; }
.share-mode-tabs button { flex: 1; border: none; background: transparent; padding: 8px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; color: var(--text-secondary); }
.share-mode-tabs button.active { background: #ffffff; color: #007aff; box-shadow: 0 1px 4px rgba(0,0,0,0.08); }
:global([data-theme="dark"]) .share-mode-tabs button.active { background: #3a3a3c; color: #5ac8fa; }
.friend-grid-select { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; max-height: 220px; overflow-y: auto; padding: 4px; }
.friend-select-item { display: flex; flex-direction: column; align-items: center; cursor: pointer; }
.s-avatar { width: 42px; height: 42px; border-radius: 12px; color: white; display: flex; align-items: center; justify-content: center; font-size: 16px; margin-bottom: 5px; }
.s-name { font-size: 11px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }

.share-option-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; font-size: 13px; }
.bd-input-sm { width: 150px; border: 1px solid rgba(120,120,128,0.22); border-radius: 10px; padding: 6px 10px; font-size: 13px; outline: none; background: rgba(120,120,128,0.08); color: var(--text-primary); }
.bd-primary-full { width: 100%; border: none; padding: 11px; border-radius: 12px; background: #007aff; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; margin-top: 6px; }
.generated-link-box { text-align: center; }
.gen-success-tip { font-size: 14px; font-weight: 700; color: #34c759; margin-bottom: 10px; }
.gen-url-card { padding: 10px; border-radius: 10px; background: rgba(0, 122, 255, 0.08); color: #007aff; font-size: 12px; word-break: break-all; margin-bottom: 8px; }
.gen-pwd-tip { font-size: 13px; margin-bottom: 10px; }

.mobile-search-overlay { position: fixed; inset: 0; z-index: 2000; display: flex; flex-direction: column; }
.floating-header { position: fixed; top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px); left: 15px; right: 15px; display: flex; gap: 10px; z-index: 100; align-items: center; }
.search-floating-header { position: fixed; top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px); left: 15px; right: 15px; display: flex; gap: 10px; z-index: 100; }
.search-results-area { padding-top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 70px); }

.header-left-btn { width: 42px; height: 42px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.preview-top-bar { pointer-events: none; }
.preview-top-bar .preview-glass-btn { pointer-events: auto; color: #ffffff !important; }
.iframe-preview-overlay { position: fixed; inset: 0; z-index: 100000; display: flex; flex-direction: column; }
.iframe-preview-overlay iframe { flex: 1; width: 100%; height: 100%; border: none; }
.video-player { flex: 1; width: 100%; height: 100%; background: #000; outline: none; }
.preview-loading { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 10; font-size: 14px; gap: 15px; }
.unified-center-loading { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 150; pointer-events: none; }
.unified-spinner { width: 32px; height: 32px; border-radius: 50%; border: 2.8px solid rgba(0, 122, 255, 0.16); border-top-color: #007aff; animation: unifiedSpin 0.8s linear infinite; margin-bottom: 10px; }
.unified-loading-text { font-size: 13px; color: var(--text-secondary, #8e8e93); }
@keyframes unifiedSpin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }

.image-gallery-overlay { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100dvh !important; background: #000 !important; z-index: 999999 !important; display: flex; justify-content: center; align-items: center; touch-action: none; }
.gallery-image { max-width: 100vw !important; max-height: 100dvh !important; object-fit: contain !important; }
.toast-message { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(0,0,0,0.78); color: white; padding: 10px 20px; border-radius: 12px; z-index: 4000000; font-size: 13px; white-space: nowrap; }

/* oo网盘右侧滑入三级分享页面样式（与发起群聊/小红书分享一致） */
.drive-share-subpage {
  z-index: 200020;
}
.drive-share-container {
  max-width: 580px;
}
.drive-share-link-card {
  background: rgba(255, 255, 255, 0.85);
  border-radius: 18px;
  padding: 14px 16px;
  border: 0.5px solid rgba(15, 23, 42, 0.08);
}
:global([data-theme="dark"]) .drive-share-link-card {
  background: rgba(28, 28, 30, 0.9);
  border-color: rgba(255, 255, 255, 0.1);
}
.drive-share-link-head {
  margin-bottom: 10px;
}
.external-share-btns {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-top: 10px;
}
.ext-share-btn {
  border: none;
  border-radius: 12px;
  padding: 9px 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  background: rgba(120, 120, 128, 0.14);
  color: var(--text-primary, #111827);
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.ext-share-btn:active { transform: scale(0.97); opacity: 0.85; }
.ext-share-btn.is-system { background: #007aff; color: #ffffff; }
.ext-share-btn.is-wechat { background: #07c160; color: #ffffff; }
.ext-share-btn.is-qq { background: #12b7f5; color: #ffffff; }
.drive-share-friends-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.drive-share-selected-count { font-size: 12px; font-weight: 600; color: #007aff; }
.drive-share-friend-list { display: flex; flex-direction: column; }
.drive-share-friend-row { display: flex; align-items: center; gap: 12px; padding: 11px 4px; border-bottom: 0.5px solid rgba(15, 23, 42, 0.08); cursor: pointer; user-select: none; }
:global([data-theme="dark"]) .drive-share-friend-row { border-bottom-color: rgba(255, 255, 255, 0.08); }
.drive-share-friend-avatar { width: 42px; height: 42px; border-radius: 50%; background-size: cover; background-position: center; color: #fff; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.drive-share-friend-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.drive-share-friend-name { font-size: 15px; font-weight: 600; color: var(--text-primary, #111827); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.drive-share-friend-id { font-size: 12px; color: var(--text-secondary, #8e8e93); }
.drive-share-friend-check { width: 24px; height: 24px; border-radius: 50%; border: 1.8px solid rgba(142, 142, 147, 0.45); display: inline-flex; align-items: center; justify-content: center; color: #fff; flex-shrink: 0; transition: all 0.2s ease; }
.drive-share-friend-check.checked { background: #007aff; border-color: #007aff; }
</style>
