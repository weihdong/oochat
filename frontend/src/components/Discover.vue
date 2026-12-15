<template>
  <div class="xhs-discover-container" :style="glassThemeStyle">
    
    <div class="scroll-area" ref="scrollAreaRef">
      
      <div class="search-results-list" v-if="isSearching && searchKeyword">
          <div class="s-msg-item bounce-active" v-for="moment in searchResults" :key="moment.id" @click="openDetail(moment)">
             <div class="s-msg-avatar" :style="{ backgroundImage: `url(${getFileUrl(moment.avatar)})` }"></div>
             <div class="s-msg-info">
                <div class="s-msg-top"><span class="s-msg-name">{{ moment.remark ? `${moment.remark}(${moment.nickname || moment.username})` : (moment.nickname || moment.username) }}</span></div>
                <div class="s-msg-content" v-html="highlightKeyword(moment.content)"></div>
             </div>
          </div>
          <div v-if="searchResults.length === 0" class="empty-search">未找到包含“{{ searchKeyword }}”的内容</div>
      </div>

      <div class="active-lives-banner" v-if="activeLives.length > 0 && !isSearching">
           <div class="live-item glass-element bounce-active" v-for="live in activeLives" :key="live.roomId" @click="joinLive(live.roomId)">
               <div class="live-avatar-ring">
                   <div class="live-avatar" :style="{ backgroundImage: `url(${getFileUrl(live.hostAvatar)})` }"></div>
                   <div class="live-badge">直播中</div>
               </div>
               <span class="live-name">{{ live.hostName }}</span>
           </div>
      </div>

      <div class="waterfall-layout" :class="{ 'desktop-three-cols': waterfallColCount === 3 }" v-if="moments.length > 0 && !isSearching">
        <div class="waterfall-column" v-for="(colMoments, colIdx) in waterfallColumns" :key="'col_' + colIdx">
          <div class="xhs-card" v-for="(moment, rowIdx) in colMoments" :key="moment.id" @mouseenter="preloadMomentMedia(moment)" @touchstart.passive="preloadMomentMedia(moment)" @click="openDetail(moment)">
            <div class="card-cover">
               <div v-if="failedCovers[moment.id]" class="fake-cover" :style="getFakeGradient(moment.id)">
                   <div class="video-failed-placeholder">
                       <span class="error-icon">⚠️</span>
                       <span class="error-text">加载失败</span>
                   </div>
               </div>
               <template v-else>
                   <img v-if="hasVideo(moment) && getVideoCover(getFileUrl(getFirstMedia(moment))) && rowIdx < 4"
                        :src="getVideoCover(getFileUrl(getFirstMedia(moment)))"
                        decoding="async" fetchpriority="high"
                        class="cover-media"
                        @error="handleCoverError(moment)" />
                   <img v-else-if="hasVideo(moment) && getVideoCover(getFileUrl(getFirstMedia(moment)))" 
                        v-lazy-src="getVideoCover(getFileUrl(getFirstMedia(moment)))" 
                        loading="lazy" decoding="async"
                        class="cover-media" 
                        @error="handleCoverError(moment)" />
                   <video v-else-if="hasVideo(moment) && !getFileUrl(getFirstMedia(moment)).includes('.m3u8')"
                          :src="stripMediaHash(getFileUrl(getFirstMedia(moment))) + '#t=0.25'"
                          preload="metadata" muted playsinline
                          class="cover-media" />
                   <div v-else-if="hasVideo(moment)" class="fake-cover" :style="getFakeGradient(moment.id)">
                       <svg viewBox="0 0 24 24" fill="white" width="40" height="40"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                   </div>
                   <img v-else-if="isImage(getFirstMedia(moment)) && rowIdx < 4"
                        :src="getThumbCoverUrl(getFirstMedia(moment))"
                        decoding="async" fetchpriority="high"
                        class="cover-media"
                        @error="handleCoverError(moment, $event)" />
                   <img v-else-if="isImage(getFirstMedia(moment))" 
                        v-lazy-src="getThumbCoverUrl(getFirstMedia(moment))" 
                        loading="lazy" decoding="async"
                        class="cover-media" 
                        @error="handleCoverError(moment, $event)" />
                   <template v-else-if="isDoc(getFirstMedia(moment))">
                      <img v-if="!failedDocCovers[moment.id] && getDocCover(getFirstMedia(moment)) && rowIdx < 4"
                           :src="getDocCover(getFirstMedia(moment))"
                           decoding="async" fetchpriority="high"
                           class="cover-media doc-frame-cover"
                           @error="handleDocCoverError(moment)" />
                      <img v-else-if="!failedDocCovers[moment.id] && getDocCover(getFirstMedia(moment))"
                           v-lazy-src="getDocCover(getFirstMedia(moment))"
                           loading="lazy" decoding="async"
                           class="cover-media doc-frame-cover"
                           @error="handleDocCoverError(moment)" />
                      <div v-else class="doc-cover" :style="getFakeGradient(moment.id)">
                         <svg viewBox="0 0 24 24" fill="white" width="36" height="36"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                         <span class="doc-name">{{ getFileName(getFirstMedia(moment)) }}</span>
                      </div>
                      <div class="doc-type-badge" :class="'doc-' + getDocBadgeLabel(getFirstMedia(moment)).toLowerCase()">
                         {{ getDocBadgeLabel(getFirstMedia(moment)) }}
                      </div>
                   </template>
                   <div v-else class="fake-cover" :style="getFakeGradient(moment.id)">
                      <span class="fake-text">{{ moment.content.substring(0, 30) }}...</span>
                   </div>
                   <div class="video-badge" v-if="hasVideo(moment)">
                      <svg viewBox="0 0 24 24" fill="white" width="16" height="16"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                   </div>
               </template>
            </div>
            <div class="card-body">
               <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
                 <div class="card-title" style="flex: 1;">{{ moment.content || (isDoc(getFirstMedia(moment)) ? '分享文档' : '分享动态') }}</div>
                 <div class="card-price" v-if="moment.is_product" style="color: #ff2442; font-weight: bold; font-size: 14px; white-space: nowrap;">{{ moment.price }} oo币</div>
               </div>
               <div class="card-footer">
                  <div class="card-author" @click.stop="$emit('open-profile', moment.username)">
                     <div class="c-avatar" :style="{ backgroundImage: `url(${getFileUrl(moment.avatar)})` }">
                        <span v-if="!moment.avatar">{{ (moment.nickname||moment.username)?.charAt(0)?.toUpperCase() || 'U' }}</span>
                     </div>
                     <span class="c-name">{{ moment.remark ? `${moment.remark}(${moment.nickname || moment.username})` : (moment.nickname || moment.username) }}</span>
                  </div>
                  <div class="card-like" @click.stop="toggleLike(moment)">
                     <svg viewBox="0 0 24 24" :fill="hasLiked(moment) ? '#ff2442' : 'none'" :stroke="hasLiked(moment) ? '#ff2442' : 'currentColor'" stroke-width="2.5" width="14" height="14"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                     <span>{{ moment.likes.length || '赞' }}</span>
                  </div>
               </div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- 无限滚动指示器 -->
      <div class="load-more-indicator" ref="loadMoreRef" v-if="moments.length > 0 && !isSearching">
          <div v-if="isLoadingMore" class="loading-spinner"></div>
          <span v-else-if="displayedMoments.length < moments.length">下滑加载更多...</span>
          <span v-else>已经到底啦，去发布新动态吧</span>
      </div>
      <div v-else-if="!isSearching" class="empty-state">暂无动态，点击右上角发布笔记吧</div>
      <div style="height: 100px;"></div>
    </div>

    <!-- 二级详情页覆盖层（统一由 detailTransform 驱动唯一入离场动画，彻底消除退出后再闪一次返回动画） -->
    <div class="xhs-detail-overlay" :class="{'immersive-bg': isImmersive}"
         v-show="!!activeMoment" 
         :style="{ transform: detailTransform, transition: detailTransition }"
         @touchstart="onDetailSwipeStart" @touchmove="onDetailSwipeMove" @touchend="onDetailSwipeEnd" @touchcancel="onDetailSwipeEnd">
        
        <div class="tg-header-container" v-if="activeMoment" v-show="(!isImmersive || !showCommentSheet) && !isPureFullscreen">
          <div style="flex: 1;"></div>
          
          <!-- 小红书 PDF 动态：原删除按钮位改为极简「菜单」按钮，展开聚合全部 PDF 工具 + 删除 -->
          <div v-if="isActivePdfMoment" class="xhs-pdf-menu-anchor" @click.stop>
            <div
              class="header-circle-btn glass-element bounce-active"
              :class="{ 'dark-glass': isImmersive, 'is-menu-open': showXhsPdfMenu }"
              @click.stop="showXhsPdfMenu = !showXhsPdfMenu"
              style="margin-right: 10px;"
              title="PDF 功能菜单"
            >
              <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round" width="20" height="20">
                <line x1="4" y1="7" x2="20" y2="7"></line>
                <line x1="4" y1="12" x2="20" y2="12"></line>
                <line x1="4" y1="17" x2="20" y2="17"></line>
              </svg>
            </div>

            <div v-if="showXhsPdfMenu" class="xhs-pdf-menu-backdrop" @click.stop="showXhsPdfMenu = false"></div>

            <Transition name="xhs-menu-pop">
              <div v-if="showXhsPdfMenu" class="xhs-pdf-dropdown-menu" @click.stop>
                <div class="xhs-pdf-menu-meta">
                  <span>第 {{ xhsPdfViewerRef?.currentPage || 1 }} / {{ xhsPdfViewerRef?.totalPages || 1 }} 页</span>
                  <div class="xhs-pdf-menu-zoom">
                    <button type="button" @click="runXhsPdfAction('zoomOut')">−</button>
                    <button type="button" class="zoom-pct" @click="runXhsPdfAction('zoomReset')">
                      {{ Math.round((xhsPdfViewerRef?.zoom || 1) * 100) }}%
                    </button>
                    <button type="button" @click="runXhsPdfAction('zoomIn')">+</button>
                  </div>
                </div>

                <button type="button" class="xhs-pdf-menu-item" @click="runXhsPdfAction('sidebar')">
                  <span>{{ xhsPdfViewerRef?.sidebarOpen ? '收起快捷预览栏' : '打开快捷预览栏' }}</span>
                  <span class="xhs-pdf-menu-sub">缩略图 / 目录 / 搜索</span>
                </button>

                <button type="button" class="xhs-pdf-menu-item" @click="runXhsPdfAction('fullscreen')">
                  <span>全屏专业阅读</span>
                  <span class="xhs-pdf-menu-sub">沉浸视图</span>
                </button>

                <button type="button" class="xhs-pdf-menu-item" @click="runXhsPdfAction('quality')">
                  <span>{{ xhsPdfViewerRef?.ultraQuality ? '切回极速画质' : '切换超清画质' }}</span>
                  <span class="xhs-pdf-menu-sub">{{ xhsPdfViewerRef?.ultraQuality ? '当前超清' : '当前极速' }}</span>
                </button>

                <button type="button" class="xhs-pdf-menu-item" @click="runXhsPdfAction('rotate')">
                  <span>顺时针旋转 90°</span>
                </button>

                <button type="button" class="xhs-pdf-menu-item" @click="runXhsPdfAction('night')">
                  <span>{{ xhsPdfViewerRef?.nightInvert ? '关闭夜间护眼' : '开启夜间护眼' }}</span>
                </button>

                <a
                  class="xhs-pdf-menu-item"
                  :href="xhsPdfViewerRef?.downloadHref || getFileUrl(getFirstMedia(activeMoment))"
                  target="_blank"
                  rel="noopener"
                  @click="showXhsPdfMenu = false"
                >
                  <span>下载原 PDF 文件</span>
                </a>

                <template v-if="activeMoment && activeMoment.username === currentUser">
                  <div class="xhs-pdf-menu-divider"></div>
                  <button type="button" class="xhs-pdf-menu-item is-danger" @click="showXhsPdfMenu = false; deleteCurrentMoment()">
                    <span>删除这条动态</span>
                  </button>
                </template>
              </div>
            </Transition>
          </div>

          <div class="header-circle-btn glass-element bounce-active" 
               v-else-if="activeMoment && activeMoment.username === currentUser" 
               @click.stop="deleteCurrentMoment" 
               :class="{'dark-glass': isImmersive}" 
               style="margin-right: 10px; color: #ff2442;">
               <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" width="20" height="20"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </div>

          <div
            ref="detailAuthorCapsuleRef"
            class="tg-right-capsule glass-element"
            v-if="!isImmersive"
            @touchstart.stop
            @touchmove.stop
            @touchend.stop
            @contextmenu.prevent
          >
            <div class="tg-text-info">
              <div class="tg-name">{{ activeMoment.nickname || activeMoment.username }}</div>
              <div class="tg-line-bottom">
                 <span class="online-dot-small" v-if="isUserOnline(activeMoment.username)"></span>
                 <span :style="{color: isUserOnline(activeMoment.username) ? '#07c160' : '#888'}">{{ isUserOnline(activeMoment.username) ? '当前在线' : '刚刚在线' }}</span>
              </div>
            </div>
            <div class="tg-avatar" :style="{ backgroundImage: `url(${getFileUrl(activeMoment.avatar)})` }" @click.stop="$emit('open-profile', activeMoment.username)">
              <span v-if="!activeMoment.avatar">{{ (activeMoment.nickname||activeMoment.username)?.charAt(0)?.toUpperCase() || 'U' }}</span>
            </div>
          </div>
        </div>

        <div class="immersive-wrapper" v-show="!!activeMoment && isImmersive"
             :style="{ transform: wrapperTransform, transition: wrapperTransition }"
             @mousedown="onDetailMouseDown"
             @wheel="onDetailWheel">
             <!-- 上一条视频/文档无缝相连预览槽位（向下拖动时立刻可见，全程零黑屏） -->
             <div v-if="prevImmersiveMoment" class="immersive-neighbor-slide is-prev">
               <img v-if="hasVideo(prevImmersiveMoment) && getVideoCover(getFileUrl(getFirstMedia(prevImmersiveMoment)))"
                    :src="getVideoCover(getFileUrl(getFirstMedia(prevImmersiveMoment)))"
                    class="neighbor-cover-img" />
               <img v-else-if="isDoc(getFirstMedia(prevImmersiveMoment)) && !failedDocCovers[prevImmersiveMoment.id] && getDocCover(getFirstMedia(prevImmersiveMoment))"
                    :src="getDocCover(getFirstMedia(prevImmersiveMoment))"
                    class="neighbor-cover-img" />
               <div v-else class="neighbor-doc-placeholder" :style="getFakeGradient(prevImmersiveMoment.id)">
                 <span class="neighbor-doc-title">{{ prevImmersiveMoment.content || getFileName(getFirstMedia(prevImmersiveMoment)) }}</span>
               </div>
               <div class="immersive-bottom-info">
                 <div class="i-name">@{{ prevImmersiveMoment.nickname || prevImmersiveMoment.username }}</div>
                 <div class="i-content">{{ prevImmersiveMoment.content || '分享了文件' }}</div>
               </div>
             </div>

             <!-- 当前播放视频/文档主槽位 -->
             <div class="immersive-current-slide">
             <div class="immersive-media-box" style="position: relative;" @click="handleMediaBoxClick">
                  
                  <img v-if="activeMoment && hasVideo(activeMoment) && !isVideoPlaying && !detailCoverFailed" 
                       :key="'cover_' + activeMoment.id"
                       :src="getVideoCover(getFileUrl(getFirstMedia(activeMoment)))" 
                       @error="detailCoverFailed = true"
                       style="position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; z-index: 2; pointer-events: none;" />
                  
                  <div v-if="activeMoment && videoPlayError" class="video-error-overlay" @click.stop="retryVideoPlay">
                      <span class="v-error-icon">⚠️</span>
                      <span class="v-error-text">视频加载失败或播放超时</span>
                      <span class="v-retry-btn">点击重新播放</span>
                  </div>
                  
                  <!-- 常驻单一 video 实例（永不销毁重建，确保点击卡片同步激活永久有声自动播放，无需二次点击） -->
                  <video v-show="activeMoment && hasVideo(activeMoment) && !videoPlayError" 
                         ref="immersiveVideoRef"
                         :crossorigin="videoUseCors ? 'anonymous' : undefined"
                         :muted="isVideoMuted"
                         @timeupdate="onVideoTimeUpdate"
                         @loadedmetadata="onVideoLoadedMeta"
                         @loadeddata="onVideoCanPlay"
                         @canplay="onVideoCanPlay"
                         @progress="onVideoProgress"
                         @waiting="onVideoWaiting"
                         @playing="onVideoPlaying"
                         @pause="onVideoPausedEvent"
                         @error="handleVideoPlayError"
                         loop autoplay playsinline preload="auto"
                         x5-video-player-type="h5"
                         x5-playsinline="true"
                         webkit-playsinline="true"
                         style="width: 100%; height: 100%; object-fit: contain; position: relative; z-index: 1;"></video>

                  <!-- 仅当用户主动点击暂停时才显示中心播放图标，绝不在首次打开加载时闪烁出现 -->
                  <div v-if="activeMoment && hasVideo(activeMoment) && userManuallyPaused && !videoPlayError" class="video-center-pause-icon">
                    <svg viewBox="0 0 24 24" fill="#fff" width="38" height="38"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>
                  </div>
                  <div v-if="activeMoment && hasVideo(activeMoment) && isVideoBuffering && !userManuallyPaused && !videoPlayError" class="video-buffer-pill">
                    缓冲中...
                  </div>
                         
                  <PdfViewer v-if="activeMoment && isPdf(getFirstMedia(activeMoment))"
                             ref="xhsPdfViewerRef"
                             :key="'pdf_' + activeMoment.id"
                             :url="getFileUrl(getFirstMedia(activeMoment))"
                             :title="(activeMoment.content || '').slice(0, 26) || '小红书 PDF 文档'"
                             :hide-topbar="true"
                             :top-padding="isPureFullscreen ? 12 : 66"
                             style="width: 100%; height: 100%; z-index: 1; position: relative;" />
                  <div v-else-if="activeMoment && isDoc(getFirstMedia(activeMoment))"
                       class="office-hd-stage"
                       :style="officeStageStyle">
                    <iframe :key="'doc_' + activeMoment.id"
                            class="office-hd-iframe"
                            :src="getDocPreviewUrl(getFirstMedia(activeMoment))"
                            frameborder="0"
                            allowfullscreen
                            :style="officeIframeStyle"></iframe>
                  </div>
             </div>
             
             <!-- 统一缩小 30% 的右侧操作栏（自下而上：全屏、转发、评论、赞、头像、下一个、上一个、倍速[仅视频]） -->
             <div class="immersive-sidebar" v-if="activeMoment" v-show="!showCommentSheet && !isPureFullscreen" @mousedown.stop @touchstart.stop>
                 <div class="side-action bounce-active" v-if="hasVideo(activeMoment)" @click.stop="cyclePlaybackRate" title="切换播放倍速">
                     <div class="rate-badge-circle">{{ videoPlaybackRate }}x</div>
                     <span>倍速</span>
                 </div>
                 <div class="side-action side-switch-action bounce-active" :class="{ 'is-disabled': !prevImmersiveMoment }" @click.stop="switchImmersiveMoment(-1)" title="上一个">
                     <div class="side-switch-circle">
                       <svg viewBox="0 0 24 24" width="13" height="13" stroke="#fff" stroke-width="2.5" fill="none"><polyline points="18 15 12 9 6 15"></polyline></svg>
                     </div>
                     <span>上一个</span>
                 </div>
                 <div class="side-action side-switch-action bounce-active" :class="{ 'is-disabled': !nextImmersiveMoment }" @click.stop="switchImmersiveMoment(1)" title="下一个">
                     <div class="side-switch-circle">
                       <svg viewBox="0 0 24 24" width="13" height="13" stroke="#fff" stroke-width="2.5" fill="none"><polyline points="6 9 12 15 18 9"></polyline></svg>
                     </div>
                     <span>下一个</span>
                 </div>
                 <div class="side-avatar bounce-active" :style="{ backgroundImage: `url(${getFileUrl(activeMoment.avatar)})` }" @click.stop="$emit('open-profile', activeMoment.username)">
                     <span v-if="!activeMoment.avatar">{{ (activeMoment.nickname||activeMoment.username)?.charAt(0)?.toUpperCase() || 'U' }}</span>
                 </div>
                 <div class="side-action bounce-active" @click.stop="toggleLike(activeMoment)">
                     <svg viewBox="0 0 24 24" :fill="hasLiked(activeMoment) ? '#ff2442' : 'none'" :stroke="hasLiked(activeMoment) ? '#ff2442' : '#fff'" stroke-width="2.4" width="19" height="19"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                     <span :style="{color: hasLiked(activeMoment) ? '#ff2442' : '#fff'}">{{ activeMoment.likes.length || '赞' }}</span>
                 </div>
                 <div class="side-action bounce-active" @click.stop="showCommentSheet = true">
                     <svg viewBox="0 0 24 24" stroke="#fff" stroke-width="2.4" fill="none" width="19" height="19"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                     <span>{{ getRealComments(activeMoment).length || '评论' }}</span>
                 </div>
                 <div class="side-action bounce-active" @click.stop="openForwardModal">
                     <svg viewBox="0 0 24 24" stroke="#fff" stroke-width="2.4" fill="none" width="19" height="19"><path d="M11 4L20 12L11 20M20 12H4" stroke-linecap="round" stroke-linejoin="round"/></svg>
                     <span>转发</span>
                 </div>
                 <div class="side-action bounce-active" @click.stop="togglePureFullscreen" title="纯净全屏 (F)">
                     <svg viewBox="0 0 24 24" width="17" height="17" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
                     <span>全屏</span>
                 </div>
             </div>

             <!-- 纯净全屏模式：隐藏全部简介、进度条、侧栏与悬浮控件，仅留一个退出全屏按钮 -->
             <button
               v-if="activeMoment && isPureFullscreen"
               type="button"
               class="pure-fullscreen-exit-btn bounce-active"
               @click.stop="setPureFullscreen(false)"
               @mousedown.stop
               @touchstart.stop
               title="退出全屏 (ESC)"
             >
               <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round">
                 <polyline points="4 14 10 14 10 20"></polyline>
                 <polyline points="20 10 14 10 14 4"></polyline>
                 <line x1="14" y1="10" x2="21" y2="3"></line>
                 <line x1="3" y1="21" x2="10" y2="14"></line>
               </svg>
               <span>退出全屏</span>
             </button>

             <div class="immersive-bottom-info" v-if="activeMoment" v-show="!showCommentSheet && !isPureFullscreen" @mousedown.stop>
                 <div class="i-name">@{{ activeMoment.nickname || activeMoment.username }}</div>
                 <div class="i-content">{{ activeMoment.content || '分享了文件' }}</div>
                 <div class="i-time">{{ formatTime(activeMoment.created_at) }}</div>
             </div>

             <!-- 拖动进度条时的悬浮大号时间提示 -->
             <div v-if="isSeekingVideo && !isPureFullscreen" class="seek-time-preview-bubble">
               <span>{{ formatDuration(seekPreviewTime) }}</span>
               <span class="seek-slash">/</span>
               <span class="seek-total">{{ formatDuration(videoDuration) }}</span>
             </div>

             <!-- 抖音/B站同款跟手拖动视频进度条 -->
             <div v-if="activeMoment && hasVideo(activeMoment) && !showCommentSheet && !isPureFullscreen"
                  class="video-seekbar-container"
                  :class="{ 'is-seeking': isSeekingVideo }"
                  ref="seekBarRef"
                  @click.stop
                  @mousedown.stop.prevent="onSeekStart"
                  @touchstart.stop.prevent="onSeekStart">
               <div class="seekbar-track">
                 <div class="seekbar-buffered" :style="{ width: videoBufferedPct + '%' }"></div>
                 <div class="seekbar-fill" :style="{ width: displaySeekPct + '%' }"></div>
                 <div class="seekbar-thumb" :style="{ left: displaySeekPct + '%' }"></div>
               </div>
               <div class="seekbar-time-row">
                 <span>{{ formatDuration(isSeekingVideo ? seekPreviewTime : videoCurrentTime) }}</span>
                 <span>{{ formatDuration(videoDuration) }}</span>
               </div>
             </div>
             </div>

             <!-- 下一条视频/文档无缝相连预览槽位（向上滑动时立刻连在一起顶上来，全程零黑屏） -->
             <div v-if="nextImmersiveMoment" class="immersive-neighbor-slide is-next">
               <img v-if="hasVideo(nextImmersiveMoment) && getVideoCover(getFileUrl(getFirstMedia(nextImmersiveMoment)))"
                    :src="getVideoCover(getFileUrl(getFirstMedia(nextImmersiveMoment)))"
                    class="neighbor-cover-img" />
               <img v-else-if="isDoc(getFirstMedia(nextImmersiveMoment)) && !failedDocCovers[nextImmersiveMoment.id] && getDocCover(getFirstMedia(nextImmersiveMoment))"
                    :src="getDocCover(getFirstMedia(nextImmersiveMoment))"
                    class="neighbor-cover-img" />
               <div v-else class="neighbor-doc-placeholder" :style="getFakeGradient(nextImmersiveMoment.id)">
                 <span class="neighbor-doc-title">{{ nextImmersiveMoment.content || getFileName(getFirstMedia(nextImmersiveMoment)) }}</span>
               </div>
               <div class="immersive-bottom-info">
                 <div class="i-name">@{{ nextImmersiveMoment.nickname || nextImmersiveMoment.username }}</div>
                 <div class="i-content">{{ nextImmersiveMoment.content || '分享了文件' }}</div>
               </div>
             </div>
        </div>

        <div class="detail-scroll-body" @click="replyTarget = null;" v-if="activeMoment && !isImmersive">
           <div class="snap-carousel" v-if="getMedias(activeMoment).length > 0">
              <div class="snap-slide" v-for="(media, idx) in getMedias(activeMoment)" :key="idx" style="position: relative;">
                 <!-- 底层：直接复用瀑布流已缓存的 420px 缩略图，点开 0ms 完整显示全图 -->
                 <img :src="getThumbCoverUrl(media)" class="carousel-media carousel-thumb-bg" />
                 <!-- 上层：1080p 轻量高清图（约 120KB，比原图快 25 倍），载入后丝滑淡入锐化 -->
                 <img :src="getDetailImageUrl(media)"
                      class="carousel-media carousel-hd-img"
                      :class="{ 'is-loaded': loadedDetailImgs[getDetailImageUrl(media)] }"
                      @load="loadedDetailImgs[getDetailImageUrl(media)] = true"
                      @error="handleDetailImageError($event, media)" />
              </div>
           </div>
           <div class="snap-carousel" v-else>
              <div class="snap-slide fake-cover-large" :style="getFakeGradient(activeMoment.id)">
                 <span class="fake-text-large">{{ activeMoment.content }}</span>
              </div>
           </div>

           <div class="detail-content-box">
              <div v-if="activeMoment.is_product" class="d-product-info" style="margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;">
                  <div class="d-price" style="color:#ff2442; font-size:24px; font-weight:bold;">{{ activeMoment.price }} oo币</div>
                  <div class="d-status" style="font-size:12px; color:#888;">{{ activeMoment.product_status === 'sold' ? '已售出' : '在售' }}</div>
              </div>
              <div class="d-text">{{ activeMoment.content }}</div>
              <div class="d-time-loc">{{ formatTime(activeMoment.created_at) }} · <span>{{ activeMoment.location || '未知属地' }}</span></div>
              <div v-if="activeMoment.is_product && activeMoment.username !== currentUser && activeMoment.product_status === 'onsale'" class="d-product-actions" style="margin-top:15px; display:flex; gap:10px;">
                  <button @click.stop="chatWithSeller(activeMoment)" style="flex:1; background:#f0f0f0; border:none; padding:10px; border-radius:20px; color:#333; font-weight:bold;">💬 聊一聊</button>
                  <button @click.stop="buyProduct(activeMoment)" style="flex:1; background:#ff2442; border:none; padding:10px; border-radius:20px; color:#fff; font-weight:bold;">🛍️ 立即购买</button>
              </div>
              <div v-if="activeMoment.is_product && activeMoment.product_status === 'sold'" class="d-product-actions" style="margin-top:15px;">
                  <button disabled style="width:100%; background:#ccc; border:none; padding:10px; border-radius:20px; color:#fff; font-weight:bold;">已售出</button>
              </div>
           </div>

           <div class="emoji-reactions-box">
              <div class="reaction-btn bounce-active" v-for="emo in walineEmojis" :key="emo.id" @click.stop="reactEmoji(activeMoment, emo.id)">
                 <img :src="emo.url" />
                 <span class="r-count">{{ getEmojiCount(activeMoment, emo.id) || '' }}</span>
              </div>
           </div>

           <div class="detail-interaction-row">
               <div class="bottom-input-pill glass-element custom-input-bounce" :class="{'focused-mode': inputPillActive}" @click.stop>
                   <input type="text" v-model="commentText" :placeholder="replyTarget ? `回复 @${replyTarget.nickname || replyTarget.username}...` : '说点什么...'" 
                          @focus="inputPillActive = true" @blur="inputPillActive = false" @keydown.enter.prevent="submitComment" ref="commentInputRef" />
                   <div class="send-btn bounce-active" v-if="commentText.trim()" @click.stop="submitComment">
                       <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" style="transform: rotate(45deg); margin-left:-2px; margin-top:2px;"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                   </div>
               </div>
               
               <div class="row-tools" :class="{'hide-tools': commentText.trim().length > 0}">
                   <div class="header-circle-btn glass-element bounce-active mini-action" @click.stop="toggleLike(activeMoment)">
                       <svg viewBox="0 0 24 24" :fill="hasLiked(activeMoment) ? '#ff2442' : 'none'" :stroke="hasLiked(activeMoment) ? '#ff2442' : 'currentColor'" stroke-width="2.5" width="20" height="20"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                   </div>
                   <div class="header-circle-btn glass-element bounce-active mini-action" @click.stop="openForwardModal">
                       <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" fill="none" width="18" height="18"><path d="M11 4L20 12L11 20M20 12H4" stroke-linecap="round" stroke-linejoin="round"/></svg>
                   </div>
               </div>
           </div>

           <div class="comments-section">
              <div class="c-section-header">
                 <span class="c-section-title">
                    共 {{ getRealComments(activeMoment).length }} 条评论
                    <span style="color:#ff2442; margin-left: 15px; font-weight: bold;">{{ activeMoment.likes.length || 0 }} 赞</span>
                 </span>
              </div>
              <div class="c-list">
                 <div class="c-row" v-for="comment in getRealComments(activeMoment)" :key="comment.id">
                    <div class="c-row-avatar bounce-active" :style="{ backgroundImage: `url(${getFileUrl(comment.avatar)})` }" @click.stop="$emit('open-profile', comment.username)">
                       <span v-if="!comment.avatar">{{ comment.nickname?.charAt(0) || comment.username?.charAt(0) || 'U' }}</span>
                    </div>
                    <div class="c-row-main">
                       <div class="c-row-name">{{ comment.nickname || comment.username }}</div>
                       <div class="c-row-text">
                          <span v-if="comment.replyTo" style="color: var(--theme-color, #007aff);">回复 @{{ comment.replyToName }}：</span>
                          {{ comment.content }}
                       </div>
                       <div class="c-row-meta">
                          <span>{{ formatTime(comment.created_at) }}</span> · <span>{{ comment.location || '未知属地' }}</span>
                          <span class="c-reply-btn bounce-active" @click.stop="prepareReply(comment)">回复</span>
                       </div>
                    </div>
                    <div class="c-row-like bounce-active" @click.stop="likeComment(activeMoment, comment.id)">
                       <svg viewBox="0 0 24 24" :fill="comment.likes?.includes(currentUser) ? '#ff2442' : 'none'" :stroke="comment.likes?.includes(currentUser) ? '#ff2442' : '#999'" stroke-width="2.5" width="14" height="14"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                       <span :style="{color: comment.likes?.includes(currentUser) ? '#ff2442' : '#999'}">{{ comment.likes?.length || 0 }}</span>
                    </div>
                 </div>
              </div>
           </div>
           <div style="height: 50px;"></div>
        </div>

        <Transition name="slide-up">
            <div class="comment-sheet-overlay" v-if="showCommentSheet && isImmersive" @click.self="showCommentSheet = false">
                <div class="comment-sheet">
                    <div class="sheet-drag-bar"><div class="bar-line"></div></div>
                    <div class="sheet-title">共 {{ getRealComments(activeMoment).length }} 条评论</div>
                    <div class="sheet-comments-list">
                         <div class="c-row" v-for="comment in getRealComments(activeMoment)" :key="comment.id">
                            <div class="c-row-avatar bounce-active" :style="{ backgroundImage: `url(${getFileUrl(comment.avatar)})` }" @click.stop="$emit('open-profile', comment.username)">
                               <span v-if="!comment.avatar">{{ comment.nickname?.charAt(0) || comment.username?.charAt(0) || 'U' }}</span>
                            </div>
                            <div class="c-row-main">
                               <div class="c-row-name">{{ comment.nickname || comment.username }}</div>
                               <div class="c-row-text">
                                  <span v-if="comment.replyTo" style="color: var(--theme-color, #007aff);">回复 @{{ comment.replyToName }}：</span>
                                  {{ comment.content }}
                               </div>
                               <div class="c-row-meta">
                                  <span>{{ formatTime(comment.created_at) }}</span>
                                  <span class="c-reply-btn bounce-active" @click.stop="prepareReply(comment)">回复</span>
                               </div>
                            </div>
                            <div class="c-row-like bounce-active" @click.stop="likeComment(activeMoment, comment.id)">
                               <svg viewBox="0 0 24 24" :fill="comment.likes?.includes(currentUser) ? '#ff2442' : 'none'" :stroke="comment.likes?.includes(currentUser) ? '#ff2442' : '#999'" stroke-width="2.5" width="14" height="14"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                               <span :style="{color: comment.likes?.includes(currentUser) ? '#ff2442' : '#999'}">{{ comment.likes?.length || 0 }}</span>
                            </div>
                         </div>
                    </div>
                    <div class="sheet-input-box">
                        <div class="bottom-input-pill glass-element custom-input-bounce" style="width: 100%;">
                           <input type="text" v-model="commentText" :placeholder="replyTarget ? `回复 @${replyTarget.nickname || replyTarget.username}...` : '说点什么...'" 
                                  @keydown.enter.prevent="submitComment" ref="commentInputRef" />
                           <div class="send-btn bounce-active" v-if="commentText.trim()" @click.stop="submitComment">
                               <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg>
                           </div>
                       </div>
                    </div>
                </div>
            </div>
        </Transition>

      </div>

    <!-- 发表动态 / 发布闲置：无矩形框简约大方二级页面 + 聊天同款右滑返回 -->
    <Transition name="subpage-slide">
      <div
        class="oo-subpage-shell xhs-subpage"
        v-if="showPublish"
        :style="publishSwipe.swipeStyle.value"
        @touchstart="publishSwipe.onSwipeStart"
        @touchmove="publishSwipe.onSwipeMove"
        @touchend="publishSwipe.onSwipeEnd"
      >
        <header class="oo-subpage-header" style="justify-content: center;">
          <NativeGlassSelect
            v-model="publishMode"
            :options="publishModeOptions"
            width-class="w-36"
          />
        </header>

        <div class="oo-subpage-scroll">
          <div class="oo-subpage-container">
            <!-- 媒体与文档选择区（无矩形外框） -->
            <section class="oo-subpage-section">
              <div class="subpage-card-head">
                <span class="oo-subpage-section-label" style="margin-bottom:0;">图片 / 视频 / 文档（支持 PDF、Word、PPT、Excel 自动截取首帧封面）</span>
                <span class="subpage-count-meta">{{ uploadTasks.length }} / 9</span>
              </div>
              <div class="upload-preview subpage-upload-grid">
                <div class="preview-img-box subpage-preview-tile" v-for="(file, idx) in uploadTasks" :key="file.id || idx">
                  <video v-if="file.isVideo" :src="file.url" class="media-fit"></video>
                  <img v-else-if="!file.isDoc" :src="file.url" class="media-fit" @click="openPublishEditCrop(idx)" title="点击裁剪或编辑图片" style="cursor: pointer;" />
                  <img v-else-if="file.coverPreviewUrl" :src="file.coverPreviewUrl" class="media-fit doc-preview-thumb" @error="file.coverPreviewUrl = ''" />
                  <div v-else class="doc-preview-box">
                    <span class="doc-ext">{{ file.ext }}</span>
                    <span class="doc-preview-name">{{ file.name }}</span>
                  </div>
                  <span v-if="file.isDoc" class="preview-doc-chip">{{ file.ext }}</span>
                  <span class="remove-img bounce-active" @click="removeUploadTask(idx)">✕</span>
                  <div class="prog-bar" v-if="file.progress < 100"><div class="prog-fill" :style="{width: file.progress + '%'}"></div></div>
                </div>
                <div class="upload-btn subpage-upload-tile bounce-active" @click="$refs.mediaInput.click()" v-if="uploadTasks.length < 9">
                  <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  <span>添加文件</span>
                </div>
                <input type="file" ref="mediaInput" multiple accept="image/*,video/*,.pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx" style="display:none" @change="onPublishMediaInputChange" />
              </div>
            </section>

            <!-- 正文内容区（无矩形外框） -->
            <section class="oo-subpage-section">
              <label class="oo-subpage-section-label">{{ publishMode === 'product' ? '闲置描述' : '正文内容' }}</label>
              <textarea
                class="subpage-textarea"
                v-model="newContent"
                rows="6"
                :placeholder="publishMode === 'product' ? '描述商品名称、新旧成色、转手原因及交易方式...' : '分享你的新鲜事、笔记心得，或上传 Word / PDF / PPT 自动生成封面展示...'"
              ></textarea>

              <Transition name="price-expand">
                <div v-if="publishMode === 'product'" class="subpage-price-row">
                  <span class="subpage-price-label">出售价格</span>
                  <div class="subpage-price-input-wrap">
                    <span class="price-symbol">￥</span>
                    <input type="number" v-model="newProductPrice" placeholder="0" class="subpage-price-input" />
                    <span class="subpage-price-unit">oo币</span>
                  </div>
                </div>
              </Transition>
            </section>
          </div>
        </div>

        <footer class="oo-subpage-footer">
          <div class="oo-subpage-footer-inner">
            <NativeGlassButton size="lg" label="取消" @click="closePublishModal" />
            <NativeSweepActionButton
              size="lg"
              :label="uploadStatusText.includes('上传') ? uploadStatusText : (publishMode === 'product' ? '发布闲置' : '发表动态')"
              :pending-label="publishMode === 'product' ? '发布闲置中' : '发表动态中'"
              success-label="已发布"
              :disabled="isMediaProcessing || isPublishing"
              :action="publishMomentAsync"
              :on-change="finishPublishMoment"
            />
          </div>
        </footer>
      </div>
    </Transition>

    <!-- 开启直播：无矩形框简约大方二级页面 + 聊天同款右滑返回 -->
    <Transition name="subpage-slide">
      <div
        class="oo-subpage-shell xhs-subpage"
        v-if="showLiveSetupModal"
        :style="liveSetupSwipe.swipeStyle.value"
        @touchstart="liveSetupSwipe.onSwipeStart"
        @touchmove="liveSetupSwipe.onSwipeMove"
        @touchend="liveSetupSwipe.onSwipeEnd"
      >
        <header class="oo-subpage-header" style="justify-content: center;">
          <NativeGlassButton size="md" label="开启直播" />
        </header>

        <div class="oo-subpage-scroll">
          <div class="oo-subpage-container">
            <!-- 主播身份概览（无矩形外框） -->
            <section class="oo-subpage-section live-subpage-host-card">
              <div class="live-host-avatar" :style="{ backgroundImage: myProfile.avatar ? `url(${getFileUrl(myProfile.avatar)})` : 'none' }">
                <span v-if="!myProfile.avatar">{{ (myProfile.nickname || currentUser).charAt(0).toUpperCase() }}</span>
              </div>
              <div class="live-host-meta">
                <div class="live-host-name">{{ myProfile.nickname || currentUser }}</div>
                <div class="live-host-badge">
                  <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.5" fill="none"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path></svg>
                  <span>已认证主播 · 频道实时广播</span>
                </div>
              </div>
            </section>

            <!-- 直播间主题设置（无矩形外框） -->
            <section class="oo-subpage-section">
              <label class="oo-subpage-section-label">直播间主题</label>
              <input
                type="text"
                v-model="liveStreamTitle"
                placeholder="输入简洁清晰的直播主题..."
                class="subpage-line-input"
              />
            </section>

            <!-- 推流与设备检测清单（无矩形外框） -->
            <section class="oo-subpage-section">
              <label class="oo-subpage-section-label">推流与硬件环境检测</label>
              <div class="hardware-check-list subpage-check-list">
                <div class="check-item">
                  <div class="check-left">
                    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>
                    <span>摄像头视频采集</span>
                  </div>
                  <span class="status-tag ready">就绪</span>
                </div>
                <div class="check-item">
                  <div class="check-left">
                    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
                    <span>麦克风音频采集</span>
                  </div>
                  <span class="status-tag ready">就绪</span>
                </div>
                <div class="check-item">
                  <div class="check-left">
                    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
                    <span>超清超低延迟推流</span>
                  </div>
                  <span class="status-tag active">已开启</span>
                </div>
              </div>
              <div class="live-rule-tips" style="margin-top: 14px;">
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                <span>开播信号将实时同步至发现频道与好友列表，请遵守社区规范文明开播。</span>
              </div>
            </section>
          </div>
        </div>

        <footer class="oo-subpage-footer">
          <div class="oo-subpage-footer-inner">
            <NativeGlassButton size="lg" label="取消" @click="showLiveSetupModal = false" />
            <NativeGlassButton size="lg" label="立即开播" button-class="min-w-[136px]" @click="confirmStartLive" />
          </div>
        </footer>
      </div>
    </Transition>

    <Transition name="subpage-slide">
      <MyCenter v-if="showMyCenter" @close="showMyCenter = false" :socket="socket" />
    </Transition>

    <!-- 小红书分享：与发起群聊完全同款右侧滑出三级页面 + 聊天同款右滑返回 -->
    <Transition name="subpage-slide">
      <div
        class="oo-subpage-shell xhs-share-subpage"
        v-if="showForwardModal"
        :style="forwardSwipe.swipeStyle.value"
        @touchstart="forwardSwipe.onSwipeStart"
        @touchmove="forwardSwipe.onSwipeMove"
        @touchend="forwardSwipe.onSwipeEnd"
      >
        <header class="oo-subpage-header group-subpage-header">
          <div style="width: 40px; flex-shrink: 0;"></div>
          <NativeGlassButton size="md" label="分享" />
          <NativeGlassButton
            size="md"
            icon-name="search"
            aria-label="搜索好友"
            @click="toggleForwardFriendSearch"
          />
        </header>

        <div class="oo-subpage-scroll">
          <div class="oo-subpage-container share-subpage-container">
            <section class="oo-subpage-section" v-if="showForwardSearchInput">
              <LiquidSearchBar
                v-model="forwardFriendSearchQuery"
                placeholder="搜索好友昵称或账号..."
                :autofocus="true"
                :closable="true"
                @close="showForwardSearchInput = false; forwardFriendSearchQuery = ''"
              />
            </section>

            <!-- 直接调用系统分享 / 外部应用 -->
            <section class="oo-subpage-section">
              <div class="xhs-share-link-card">
                <div class="oo-subpage-section-label" style="margin-bottom: 8px;">外部应用分享</div>
                <button type="button" class="xhs-gen-link-btn" @click="shareMomentToOtherApps">分享到其他应用</button>
                <div v-if="momentShareLink" class="xhs-link-ready" style="margin-top: 10px;">
                  <div class="xhs-link-url">{{ momentShareLink }}</div>
                  <div class="xhs-ext-share-grid">
                    <button type="button" class="xhs-ext-btn is-wechat" @click="shareMomentViaApp('wechat')">分享到微信</button>
                    <button type="button" class="xhs-ext-btn is-qq" @click="shareMomentViaApp('qq')">分享到 QQ</button>
                    <button type="button" class="xhs-ext-btn" @click="copyMomentShareLink">复制链接</button>
                  </div>
                </div>
              </div>
            </section>

            <section class="oo-subpage-section">
              <div class="share-friends-head">
                <span class="oo-subpage-section-label" style="margin-bottom: 0;">选择分享给好友</span>
                <span class="share-selected-count">已选 {{ selectedFriendsForForward.length }} 人</span>
              </div>

              <div v-if="filteredForwardFriends.length === 0" class="share-friends-empty">
                {{ forwardFriendSearchQuery ? '未找到匹配的好友' : '暂无可分享的好友' }}
              </div>

              <div v-else class="share-friend-list">
                <label
                  v-for="friend in filteredForwardFriends"
                  :key="friend.friendName"
                  class="share-friend-row"
                  :class="{ 'is-selected': selectedFriendsForForward.includes(friend.friendName) }"
                >
                  <input
                    type="checkbox"
                    :value="friend.friendName"
                    v-model="selectedFriendsForForward"
                    style="display:none;"
                  />
                  <div
                    class="share-friend-avatar"
                    :style="{
                      backgroundImage: friend.avatar ? `url(${getFileUrl(friend.avatar)})` : 'none',
                      backgroundColor: 'var(--theme-color, #07c160)'
                    }"
                  >
                    <span v-if="!friend.avatar">{{ (friend.nickname || friend.friendName)?.charAt(0)?.toUpperCase() || 'U' }}</span>
                  </div>
                  <div class="share-friend-meta">
                    <span class="share-friend-name">{{ friend.nickname || friend.friendName }}</span>
                    <span class="share-friend-id">@{{ friend.friendName }}</span>
                  </div>
                  <span class="share-friend-check" :class="{ checked: selectedFriendsForForward.includes(friend.friendName) }">
                    <svg v-if="selectedFriendsForForward.includes(friend.friendName)" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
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
            <NativeGlassButton size="lg" label="取消" @click="closeForwardModal" />
            <NativeSweepActionButton
              size="lg"
              :label="selectedFriendsForForward.length ? `分享 (${selectedFriendsForForward.length})` : '分享'"
              pending-label="分享中"
              success-label="已分享"
              :action="confirmForwardSelectedAsync"
              :on-change="finishForwardSelected"
            />
          </div>
        </footer>
      </div>
    </Transition>

  <div class="full-page-overlay z-max" v-if="showLiveRoom">
      <LiveRoom :roomId="liveRoomId" :isHost="isLiveHost" :currentUser="currentUser" @close="showLiveRoom = false" />
  </div>

    <!-- 小红书发布选图预览与同款 8 向自由裁剪弹窗 -->
    <ImageCropperModal
      :show="publishCropShow"
      :src="publishCropSrc"
      :file-name="publishCropFilename"
      :aspect-ratio="0"
      title="图片预览与编辑"
      confirm-text="使用图片"
      @confirm="handlePublishCropConfirm"
      @cancel="handlePublishCropCancel"
    />

    <div class="toast-message" v-if="toastMsg">{{ toastMsg }}</div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted, computed, nextTick, watch, defineAsyncComponent } from 'vue';
import { useRouter } from 'vue-router';
import { useIntersectionObserver } from '@vueuse/core';
import { socket } from '../utils/socket';
import { resolveMediaUrl, resolveThumbUrl, getApiBase } from '../utils/endpoint';
import { updateScreenContext, registerBackHandler, unregisterBackHandler } from '../utils/screenContext';
import MyCenter from './MyCenter.vue';
import LiveRoom from '../views/LiveRoom.vue';
import NativeGlassSelect from './NativeGlassSelect.vue';
import NativeGlassButton from './NativeGlassButton.vue';
import NativeSweepActionButton from './NativeSweepActionButton.vue';
import LiquidSearchBar from './LiquidSearchBar.vue';
import ImageCropperModal from './ImageCropperModal.vue';
import { useSwipeBack } from '../composables/useSwipeBack';
import { useLiquidPullButton } from '../composables/useLiquidPullButton';
import { copyToClipboard, invokeSystemShare, launchAppWithShare } from '../utils/externalShare';

const detailAuthorCapsuleRef = ref(null);
useLiquidPullButton(detailAuthorCapsuleRef);

const publishModeOptions = [
  { value: 'moment', label: '发表动态', desc: '图文、视频或文档笔记' },
  { value: 'product', label: '发布闲置', desc: '二手好物标价转让' }
];

const publishSwipe = useSwipeBack(() => closePublishModal());
const liveSetupSwipe = useSwipeBack(() => { showLiveSetupModal.value = false; });
const forwardSwipe = useSwipeBack(() => closeForwardModal());
const videoUseCors = ref(true);
import PdfViewer from './PdfViewer.vue';

import Hls from 'hls.js';
import { useMediaUpload } from '../composables/useMediaUpload';

const detailTransform = ref('');
const detailTransition = ref('');
const wrapperTransform = ref(''); 
const wrapperTransition = ref('');
const isVideoPlaying = ref(false); 
const failedCovers = reactive({});
const failedDocCovers = reactive({});
const detailCoverFailed = ref(false);
const videoPlayError = ref(false);
const videoRetryTimestamp = ref(0);

// 3.0 沉浸式视频播放控制与跟手进度条状态
const immersiveVideoRef = ref(null);
const seekBarRef = ref(null);
const isVideoPaused = ref(false);
const userManuallyPaused = ref(false);
const isVideoBuffering = ref(false);
const isVideoMuted = ref(false);
const isPureFullscreen = ref(false);

const setPureFullscreen = (enable) => {
  isPureFullscreen.value = !!enable;
  if (typeof document !== 'undefined') {
    if (isPureFullscreen.value) {
      document.documentElement.setAttribute('data-xhs-fullscreen', 'true');
    } else {
      document.documentElement.removeAttribute('data-xhs-fullscreen');
    }
  }
};

const togglePureFullscreen = () => {
  setPureFullscreen(!isPureFullscreen.value);
};
const loadedDetailImgs = reactive({});
const videoCurrentTime = ref(0);
const videoDuration = ref(0);
const videoBufferedPct = ref(0);
const isSeekingVideo = ref(false);
const seekPreviewTime = ref(0);
const videoPlaybackRate = ref(1);

let bufferingDelayTimer = null;
let neighborPreloadTimer = null;

// 严格尊重用户声音设置，绝不在切换视频时擅自静音，且非用户手动暂停绝不弹出中间播放按钮
const safeAutoPlay = (el) => {
  if (!el || !el.isConnected || userManuallyPaused.value) return;
  try {
    el.muted = isVideoMuted.value;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        isVideoPaused.value = false;
        isVideoBuffering.value = false;
      }).catch(() => {
        // 加载期间不强行显示中间播放图标，等待 canplay 再次尝试播放
      });
    }
  } catch (_) {}
};

const onVideoPausedEvent = () => {
  isVideoPaused.value = true;
};

const stopImmersiveVideo = () => {
  const el = immersiveVideoRef.value;
  if (!el) return;
  try {
    el.pause();
    if (el._hls) {
      el._hls.stopLoad();
      el._hls.detachMedia();
      el._hls.destroy();
      el._hls = null;
    }
    el.removeAttribute('src');
    el.load();
  } catch (_) {}
};

// 在用户点击卡片的同步手势栈内直接驱动常驻 <video>，让 iOS/Android 立即授予永久有声自动播放权限
const loadImmersiveVideoNow = (moment) => {
  const el = immersiveVideoRef.value;
  if (!el) return;
  if (!moment || !hasVideo(moment)) {
    stopImmersiveVideo();
    return;
  }
  const url = getDetailVideoUrl(getFirstMedia(moment));
  if (!url) {
    stopImmersiveVideo();
    return;
  }
  userManuallyPaused.value = false;
  isVideoPaused.value = false;
  el.muted = isVideoMuted.value;
  initHls(el, url);
  // 紧跟在同步用户点击手势栈内调用 play() 锁定该 video 元素的有声播放许可
  try {
    const p = el.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) {}
};

const onVideoWaiting = () => {
  clearTimeout(bufferingDelayTimer);
  // 延迟 650ms 再展示缓冲提示，过滤分片切换与瞬间抖动，避免一直误报“缓冲中”
  bufferingDelayTimer = setTimeout(() => {
    const el = immersiveVideoRef.value;
    if (el && !el.paused && el.readyState < 3) {
      isVideoBuffering.value = true;
    }
  }, 650);
};

const onVideoCanPlay = (e) => {
  clearTimeout(bufferingDelayTimer);
  isVideoBuffering.value = false;
  const el = e?.target || immersiveVideoRef.value;
  if (el && el.paused && !userManuallyPaused.value && activeMoment.value && hasVideo(activeMoment.value)) {
    safeAutoPlay(el);
  }
};

const onVideoPlaying = () => {
  clearTimeout(bufferingDelayTimer);
  isVideoBuffering.value = false;
  isVideoPlaying.value = true;
  isVideoPaused.value = false;
  userManuallyPaused.value = false;
  // 视频开始出画的瞬间唤醒液态玻璃引擎，立即刷新为真实视频画面折射
  if (typeof window !== 'undefined' && window.__ooLiquidGlass) {
    window.__ooLiquidGlass.markRealtimeBg(420, true);
  }
  // 等当前视频稳定播放 400ms 后，静默预加载下一条极速小片流的首片（约 150KB）
  clearTimeout(neighborPreloadTimer);
  const currentM = activeMoment.value;
  neighborPreloadTimer = setTimeout(() => {
    if (activeMoment.value && currentM && activeMoment.value.id === currentM.id) {
      preloadNeighborVideos(currentM);
    }
  }, 400);
};

const displaySeekPct = computed(() => {
  if (!videoDuration.value || videoDuration.value <= 0) return 0;
  const t = isSeekingVideo.value ? seekPreviewTime.value : videoCurrentTime.value;
  return Math.max(0, Math.min(100, (t / videoDuration.value) * 100));
});

const formatDuration = (secs) => {
  if (!secs || isNaN(secs) || secs < 0) return '00:00';
  const total = Math.floor(secs);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const onVideoLoadedMeta = (e) => {
  const el = e.target;
  if (el && el.duration && !isNaN(el.duration)) {
    videoDuration.value = el.duration;
  }
  if (el && videoPlaybackRate.value !== 1) {
    el.playbackRate = videoPlaybackRate.value;
  }
};

const onVideoProgress = (e) => {
  const el = e.target;
  if (el && el.buffered && el.buffered.length > 0 && el.duration > 0) {
    const end = el.buffered.end(el.buffered.length - 1);
    videoBufferedPct.value = Math.min(100, (end / el.duration) * 100);
  }
};

const onVideoTimeUpdate = (e) => {
  const el = e.target;
  if (el.currentTime > 0.02) {
    if (!isVideoPlaying.value) isVideoPlaying.value = true;
    if (isVideoBuffering.value) isVideoBuffering.value = false;
    clearTimeout(bufferingDelayTimer);
  }
  if (el.duration && !isNaN(el.duration)) {
    videoDuration.value = el.duration;
  }
  if (!isSeekingVideo.value) {
    videoCurrentTime.value = el.currentTime || 0;
  }
};

const handleMediaBoxClick = () => {
  if (isMouseDraggedRecently) return;
  if (!activeMoment.value || !hasVideo(activeMoment.value)) return;
  const el = immersiveVideoRef.value;
  if (!el) return;
  if (el.paused) {
    userManuallyPaused.value = false;
    el.muted = isVideoMuted.value;
    el.play().catch(() => {});
    isVideoPaused.value = false;
  } else {
    userManuallyPaused.value = true;
    el.pause();
    isVideoPaused.value = true;
  }
};

const cyclePlaybackRate = () => {
  const rates = [1, 1.25, 1.5, 2];
  const next = rates[(rates.indexOf(videoPlaybackRate.value) + 1) % rates.length];
  videoPlaybackRate.value = next;
  if (immersiveVideoRef.value) {
    immersiveVideoRef.value.playbackRate = next;
  }
  showToast(`播放倍速 ${next}x`);
};

// 跟手进度条拖动核心逻辑（支持鼠标与手指，实时预览 + 极速定位）
let seekThrottleRaf = null;
const calcSeekTimeFromEvent = (evt) => {
  if (!seekBarRef.value || !videoDuration.value) return 0;
  const rect = seekBarRef.value.getBoundingClientRect();
  const clientX = evt.touches && evt.touches.length > 0
    ? evt.touches[0].clientX
    : (evt.changedTouches && evt.changedTouches.length > 0 ? evt.changedTouches[0].clientX : evt.clientX);
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(rect.width, 1)));
  return ratio * videoDuration.value;
};

const applyVideoSeek = (targetTime) => {
  const el = immersiveVideoRef.value;
  if (!el || isNaN(targetTime)) return;
  try {
    if (typeof el.fastSeek === 'function' && isSeekingVideo.value) {
      el.fastSeek(targetTime);
    } else {
      el.currentTime = targetTime;
    }
    videoCurrentTime.value = targetTime;
  } catch (_) {}
};

const onSeekStart = (e) => {
  if (!videoDuration.value) return;
  isSeekingVideo.value = true;
  seekPreviewTime.value = calcSeekTimeFromEvent(e);

  const onMove = (moveEvt) => {
    if (moveEvt.cancelable) moveEvt.preventDefault();
    seekPreviewTime.value = calcSeekTimeFromEvent(moveEvt);
    if (!seekThrottleRaf) {
      seekThrottleRaf = requestAnimationFrame(() => {
        seekThrottleRaf = null;
        if (immersiveVideoRef.value) {
          immersiveVideoRef.value.currentTime = seekPreviewTime.value;
        }
      });
    }
  };

  const onEnd = (endEvt) => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onEnd);
    window.removeEventListener('touchmove', onMove);
    window.removeEventListener('touchend', onEnd);
    const finalTime = calcSeekTimeFromEvent(endEvt);
    isSeekingVideo.value = false;
    applyVideoSeek(finalTime);
    if (immersiveVideoRef.value && immersiveVideoRef.value.paused) {
      immersiveVideoRef.value.play().catch(() => {});
      isVideoPaused.value = false;
    }
  };

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onEnd);
  window.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('touchend', onEnd);
};

// 视频 & 纯图片极速预加载缓存池（并发预热连续多片 .ts 进入浏览器强缓存，实现点击秒播 + 连续零卡顿）
const preloadedMediaSet = new Set();
const preloadedSegmentSet = new Set();

const prefetchHlsSegments = (m3u8Url, maxSegs = 4) => {
  const cleanUrl = stripMediaHash(m3u8Url);
  if (!cleanUrl || !cleanUrl.includes('.m3u8')) return;
  const cacheKey = `${cleanUrl}#${maxSegs}`;
  if (preloadedMediaSet.has(cacheKey)) return;
  preloadedMediaSet.add(cacheKey);

  fetch(cleanUrl, { mode: 'cors' })
    .then((r) => (r.ok ? r.text() : ''))
    .then((m3u8Text) => {
      if (!m3u8Text) return;
      const lines = m3u8Text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
      if (lines.length === 0) return;
      const baseDir = cleanUrl.substring(0, cleanUrl.lastIndexOf('/') + 1);

      // 若是双码率 ABR Master Playlist（含 #EXT-X-STREAM-INF）：
      // 1) 优先预热第 1 条极速起播流前 2 片确保 0ms 秒开；
      // 2) 同步静默预热高清原画流清单与首片，实现无缝自动升高清！
      if (m3u8Text.includes('#EXT-X-STREAM-INF')) {
        const fastPlaylistUrl = lines[0].startsWith('http') ? lines[0] : baseDir + lines[0];
        prefetchHlsSegments(fastPlaylistUrl, 2);
        if (lines.length > 1) {
          const hdPlaylistUrl = lines[lines.length - 1].startsWith('http') ? lines[lines.length - 1] : baseDir + lines[lines.length - 1];
          prefetchHlsSegments(hdPlaylistUrl, 2);
        }
        return;
      }

      const targets = lines.slice(0, maxSegs);
      // 并发预取前 maxSegs 个连续片段落入浏览器 HTTP 缓存，点开即无缝连播
      targets.forEach((seg) => {
        const segUrl = seg.startsWith('http') ? seg : baseDir + seg;
        if (preloadedSegmentSet.has(segUrl)) return;
        preloadedSegmentSet.add(segUrl);
        fetch(segUrl, { mode: 'cors', priority: 'low' }).catch(() => {
          preloadedSegmentSet.delete(segUrl);
        });
      });
    })
    .catch(() => {
      preloadedMediaSet.delete(cacheKey);
    });
};

const preloadMomentMedia = (moment, segCount = 4) => {
  if (!moment) return;
  const media = getFirstMedia(moment);
  if (!media) return;

  // 1. 纯图片动态：提前静默预热首张 1080p 轻量高清图（约 120KB，点开 0ms 秒出锐化）
  if (isImage(media)) {
    const hdUrl = getDetailImageUrl(media);
    if (hdUrl && !preloadedMediaSet.has(hdUrl)) {
      preloadedMediaSet.add(hdUrl);
      const img = new Image();
      img.onload = () => { loadedDetailImgs[hdUrl] = true; };
      img.src = hdUrl;
    }
    return;
  }

  if (!isVideo(media)) return;
  const fullUrl = getFileUrl(media);
  if (!fullUrl) return;

  if (fullUrl.includes('.m3u8')) {
    prefetchHlsSegments(fullUrl, segCount);
  } else {
    if (preloadedMediaSet.has(fullUrl)) return;
    preloadedMediaSet.add(fullUrl);
    // faststart MP4 预加载前 1MB 头部与前几秒视频流，确保连续播放不卡顿
    fetch(fullUrl, {
      mode: 'cors',
      headers: { Range: 'bytes=0-1048575' }
    }).catch(() => {
      preloadedMediaSet.delete(fullUrl);
    });
  }
};

const preloadNeighborVideos = (currentMoment) => {
  if (!currentMoment) return;
  const immersiveMoments = moments.value.filter((m) => hasVideo(m));
  const idx = immersiveMoments.findIndex((m) => m.id === currentMoment.id);
  if (idx === -1) return;
  // 并发预热下一条视频的前 4 个连续片段（8 秒），以及上一条视频的前 2 个片段，实现丝滑零等待切换
  if (idx + 1 < immersiveMoments.length) {
    preloadMomentMedia(immersiveMoments[idx + 1], 4);
  }
  if (idx - 1 >= 0) {
    preloadMomentMedia(immersiveMoments[idx - 1], 2);
  }
};

const handleVideoPlayError = (e) => {
    // 若开启 anonymous CORS 导致外链视频加载受阻，自动降级去除 CORS 属性重试一次，确保 100% 播放不断流
    if (videoUseCors.value && activeMoment.value && hasVideo(activeMoment.value)) {
        videoUseCors.value = false;
        nextTick(() => {
            const el = immersiveVideoRef.value;
            if (el) {
                el.removeAttribute('crossorigin');
                try { el.load(); el.play().catch(() => {}); } catch (_) {}
            }
        });
        return;
    }
    console.error("Video element error:", e);
    videoPlayError.value = true;
    isVideoPlaying.value = false;
};

const getDetailVideoUrl = (media) => {
    const baseUrl = getFileUrl(media);
    if (!baseUrl) return '';
    if (videoRetryTimestamp.value) {
        return baseUrl.includes('?') ? `${baseUrl}&retry=${videoRetryTimestamp.value}` : `${baseUrl}?retry=${videoRetryTimestamp.value}`;
    }
    return baseUrl;
};

const refreshMomentMediaLink = (moment, oldUrl) => {
  if (!oldUrl || !oldUrl.includes('/d/oochat_drive/')) return Promise.resolve(null);
  
  const parts = oldUrl.split('?')[0].split('/');
  const fileName = parts[parts.length - 1];
  if (!fileName) return Promise.resolve(null);
  
  return new Promise((resolve) => {
    socket.emit('alist_get_file_link', { fileName }, (res) => {
      if (res && res.success && res.url) {
        const momentIdx = moments.value.findIndex(m => m.id === moment.id);
        if (momentIdx !== -1) {
          const m = moments.value[momentIdx];
          const newImages = m.images.map(img => img === oldUrl ? res.url : img);
          moments.value[momentIdx].images = newImages;
        }
        
        if (activeMoment.value && activeMoment.value.id === moment.id) {
          const newActiveImages = activeMoment.value.images.map(img => img === oldUrl ? res.url : img);
          activeMoment.value.images = newActiveImages;
        }
        
        resolve(res.url);
      } else {
        resolve(null);
      }
    });
  });
};

const handleCoverError = async (moment, event) => {
  const media = getFirstMedia(moment);
  // 若缩略图不存在，自动回退加载原图，保证老图片 100% 正常展示
  if (event && event.target && media) {
    const rawUrl = getFileUrl(media);
    if (event.target.src !== rawUrl && !event.target.dataset.thumbFallback) {
      event.target.dataset.thumbFallback = '1';
      event.target.src = rawUrl;
      return;
    }
  }
  if (media && media.includes('/d/oochat_drive/')) {
    const newUrl = await refreshMomentMediaLink(moment, media);
    if (newUrl) return; 
  }
  failedCovers[moment.id] = true;
};

const handleDetailImageError = (event, media) => {
    event.target.onerror = null;
    event.target.style.opacity = '0.3';
    
    // 如果已经有重试按钮，不再添加
    if (event.target.parentElement.querySelector('.c-retry-btn')) return;
    
    const retryBtn = document.createElement('div');
    retryBtn.className = 'c-retry-btn';
    retryBtn.innerHTML = '↻ 点击加载原图';
    retryBtn.style.cssText = 'position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); color: white; background: rgba(0,0,0,0.6); padding: 8px 16px; border-radius: 20px; z-index: 10; font-size: 14px; box-shadow: 0 4px 10px rgba(0,0,0,0.3);';
    
    event.target.parentElement.appendChild(retryBtn);
    
    retryBtn.onclick = (e) => {
        e.stopPropagation(); // 阻止进入下方的事件
        event.target.style.opacity = '1';
        retryBtn.remove();
        const baseUrl = getFileUrl(media);
        event.target.src = baseUrl + (baseUrl.includes('?') ? '&' : '?') + 't=' + Date.now();
    };
};

const retryVideoPlay = async () => {
    videoPlayError.value = false;
    const media = getFirstMedia(activeMoment.value);
    if (media) {
        showToast('正在更新视频链接...');
        const newUrl = await refreshMomentMediaLink(activeMoment.value, media);
        if (newUrl) {
            videoRetryTimestamp.value = Date.now();
            showToast('链接已刷新，正在重新播放');
            loadImmersiveVideoNow(activeMoment.value);
            return;
        }
    }
    videoRetryTimestamp.value = Date.now();
    loadImmersiveVideoNow(activeMoment.value);
};

const initHls = (el, url) => {
    if (!url) return;
    const cleanUrl = stripMediaHash(url);
    if (!cleanUrl) return;
    
    if (el._hls) {
        el._hls.stopLoad();
        el._hls.detachMedia();
        el._hls.destroy();
        el._hls = null;
    }

    if (cleanUrl.includes('.m3u8') && Hls.isSupported()) {
        // 立刻并发预热当前视频（自动兼容 ABR master.m3u8 极速首片 + 高清流预热）
        prefetchHlsSegments(cleanUrl, 4);
        const hls = new Hls({ 
            enableWorker: true, 
            lowLatencyMode: false, 
            startLevel: 0, // 强制先用极速档 0ms 秒播
            maxBufferLength: 60, 
            maxMaxBufferLength: 120, 
            backBufferLength: 30,
            maxBufferHole: 0.5,
            maxStarvationDelay: 1,
            startFragPrefetch: true,
            capLevelToPlayerSize: false,
            manifestLoadingTimeOut: 15000,
            fragLoadingTimeOut: 20000,
            fragLoadingMaxRetry: 4,
            abrBandWidthFactor: 0.95,
            abrBandWidthUpFactor: 0.85,
            abrEwmaDefaultEstimate: 2800000
        });
        let upgradedToHd = false;
        hls.loadSource(cleanUrl);
        hls.attachMedia(el);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
            safeAutoPlay(el);
        });
        // 首片流畅画质（仅 2 秒）秒播加载完后，若存在高清原画档且网络良好，自动无缝平滑切到高清！
        hls.on(Hls.Events.FRAG_LOADED, (_evt, data) => {
            if (!upgradedToHd && hls.levels && hls.levels.length > 1) {
                const hdLevel = hls.levels.length - 1;
                const loadMs = (data?.frag?.stats?.loading?.end || 0) - (data?.frag?.stats?.loading?.start || 0);
                if (loadMs <= 2200) {
                    upgradedToHd = true;
                    hls.nextLevel = hdLevel;
                }
            }
        });
        // 流水线超前预取：每次加载第 N 片时，自动并发预取紧随其后的连续 3 个片段进入浏览器强缓存，杜绝卡顿
        hls.on(Hls.Events.FRAG_LOADING, (_evt, data) => {
            try {
                const level = hls.levels?.[data?.frag?.level ?? 0];
                const frags = level?.details?.fragments;
                if (!frags || !frags.length) return;
                const curSn = data.frag.sn;
                const curIdx = frags.findIndex((f) => f.sn === curSn);
                if (curIdx === -1) return;
                for (let k = 1; k <= 3; k++) {
                    const nextFrag = frags[curIdx + k];
                    if (nextFrag && nextFrag.url && !preloadedSegmentSet.has(nextFrag.url)) {
                        preloadedSegmentSet.add(nextFrag.url);
                        fetch(nextFrag.url, { mode: 'cors', priority: 'low' }).catch(() => {
                            preloadedSegmentSet.delete(nextFrag.url);
                        });
                    }
                }
            } catch (_) {}
        });
        
        // 致命网络/媒体错误自动检测与恢复机制
        hls.on(Hls.Events.ERROR, (event, data) => {
            if (data.fatal) {
                switch (data.type) {
                    case Hls.ErrorTypes.NETWORK_ERROR:
                        console.warn('HLS 致命网络错误，正在尝试自动重新加载分片...', data);
                        hls.startLoad();
                        break;
                    case Hls.ErrorTypes.MEDIA_ERROR:
                        console.warn('HLS 致命媒体错误，正在尝试自动恢复播放...', data);
                        hls.recoverMediaError();
                        break;
                    default:
                        console.error('HLS 致命未知错误，重新初始化播放器', data);
                        setTimeout(() => {
                            if (el && el.isConnected) initHls(el, url);
                        }, 2000);
                        break;
                }
            }
        });
        
        el._hls = hls;
    } else if (cleanUrl.includes('.m3u8') && el.canPlayType('application/vnd.apple.mpegurl')) {
        // iOS Safari 原生支持 ABR master.m3u8 自适应升高清
        el.src = cleanUrl;
        el.load();
        safeAutoPlay(el);
        el.addEventListener('loadedmetadata', () => safeAutoPlay(el), { once: true });
        el.addEventListener('canplay', () => safeAutoPlay(el), { once: true });
    } else {
        el.src = cleanUrl;
        el.load();
        safeAutoPlay(el);
        el.addEventListener('loadedmetadata', () => safeAutoPlay(el), { once: true });
        el.addEventListener('canplay', () => safeAutoPlay(el), { once: true });
    }
};

const vHls = {
  mounted(el, binding) {
      initHls(el, binding.value);
  },
  updated(el, binding) {
      if (binding.value !== binding.oldValue) {
          initHls(el, binding.value);
      }
  },
  unmounted(el) { 
      if (el._hls) {
          el._hls.stopLoad();
          el._hls.detachMedia();
          el._hls.destroy();
          el._hls = null;
      }
      el.removeAttribute('src');
      el.load();
  }
};

const stripMediaHash = (url) => {
  if (!url || typeof url !== 'string') return '';
  return url.split('#')[0];
};

const handleDocCoverError = (moment) => {
  if (!moment) return;
  failedDocCovers[moment.id] = true;
};

const getDocBadgeLabel = (url) => {
  if (!url) return 'DOC';
  const ext = String(url).split('#')[0].split('?')[0].split('.').pop().toLowerCase();
  if (ext === 'pdf') return 'PDF';
  if (ext === 'ppt' || ext === 'pptx' || ext === 'key') return 'PPT';
  if (ext === 'doc' || ext === 'docx' || ext === 'pages' || ext === 'rtf') return 'WORD';
  if (ext === 'xls' || ext === 'xlsx' || ext === 'numbers') return 'XLS';
  return ext ? ext.toUpperCase().slice(0, 4) : 'DOC';
};

const getDocCover = (url) => {
  if (!url) return '';
  const coverMatch = String(url).match(/#cover=([^&]+)/i);
  if (coverMatch && coverMatch[1]) {
    try {
      return resolveMediaUrl(decodeURIComponent(coverMatch[1]));
    } catch (_) {}
  }
  const clean = stripMediaHash(String(url));
  if (!clean) return '';
  return `${getApiBase()}/api/v3/doc/cover?url=${encodeURIComponent(clean)}`;
};

const getVideoCover = (url) => {
  if (!url) return '';
  // 1. 优先识别发布时自动抽取并挂载的 #cover=... 封面图
  const coverMatch = url.match(/#cover=([^&]+)/i);
  if (coverMatch && coverMatch[1]) {
    try {
      return resolveMediaUrl(decodeURIComponent(coverMatch[1]));
    } catch (_) {}
  }
  const clean = stripMediaHash(url);
  if (clean.includes('master.m3u8')) return clean.replace('master.m3u8', 'cover.jpg');
  if (clean.includes('index.m3u8')) return clean.replace('index.m3u8', 'cover.jpg');
  if (clean.includes('play.mp4')) return clean.replace('play.mp4', 'cover.jpg');
  return '';
};
const getThumbCoverUrl = (url) => resolveThumbUrl(url, 420);
// 详情页采用 1080px 高清极速压缩图（约 120KB，比 3MB 原图快 25 倍，画质清晰锐利）
const getDetailImageUrl = (url) => resolveThumbUrl(url, 1080);

// 【核心性能优化】彻底废除人工限流阻塞队列，释放浏览器 HTTP/2 多路复用与并行下载能力
const vLazySrc = {
  mounted: (el, binding) => {
    const originalSrc = binding.value;
    if (!originalSrc) return;
    el.setAttribute('data-src', originalSrc);
    
    if (!el.style.backgroundColor) {
      el.style.backgroundColor = 'rgba(128,128,128,0.08)';
    }
    
    // 收敛视口预判边距为 200px，避免冷启动瞬间并发拉取几十张图挤爆公网通道导致视频排队等待
    const observer = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        if (isIntersecting) {
          el.src = originalSrc;
          el.onload = () => { el.style.backgroundColor = 'transparent'; };
          el.onerror = () => { el.style.backgroundColor = 'transparent'; };
          observer.unobserve(el);
        }
      },
      { rootMargin: '200px 0px' }
    );
    observer.observe(el);
    el._lazyObserver = observer;
  },
  updated: (el, binding) => {
    if (binding.value !== binding.oldValue && el._lazyObserver) {
       el.src = binding.value;
    }
  },
  unmounted: (el) => {
    if (el._lazyObserver) {
      el._lazyObserver.disconnect();
      el._lazyObserver = null;
    }
  }
};

const props = defineProps({
  onlineUsersList: { type: Array, default: () => [] },
  initialMomentId: { type: [String, Number], default: null },
  standaloneMode: { type: Boolean, default: false }
});
const emit = defineEmits(['contact-profile', 'open-remote-control']);
const router = useRouter();

const showAddMenu = ref(false);
const islandStyle = ref({});
const hoveredIslandItem = ref(null);
let islandTouchTimer = null;
let isIslandDragging = false;
let islandStartX = 0, islandStartY = 0;

const handleIslandTouchStart = (e) => {
    isIslandDragging = false;
    let clientX, clientY;
    if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX; clientY = e.touches[0].clientY;
    } else {
        clientX = e.clientX; clientY = e.clientY;
    }
    islandStartX = clientX; islandStartY = clientY;
    
    islandStyle.value = { transform: 'scaleY(1)', transition: 'transform 0.1s' };
    
    if (!showAddMenu.value) {
        islandTouchTimer = setTimeout(() => { showAddMenu.value = true; }, 150); 
    }
};

const handleIslandTouchMove = (e) => {
    let clientX, clientY;
    if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX; clientY = e.touches[0].clientY;
    } else {
        clientX = e.clientX; clientY = e.clientY;
    }
    const dy = clientY - islandStartY;
    if (Math.abs(clientX - islandStartX) > 10 || Math.abs(dy) > 10 || showAddMenu.value) {
        if (!showAddMenu.value) {
            showAddMenu.value = true;
            if (islandTouchTimer) clearTimeout(islandTouchTimer);
        }
        isIslandDragging = true;
    }
    if (!showAddMenu.value || !isIslandDragging) return; 
    e.preventDefault();
    
    let scaleY = 1.0;
    let scaleX = 1.0;
    if (dy > 0) {
        scaleY = 1.0 + Math.min(dy * 0.0015, 0.15); 
        scaleX = 1.0 - Math.min(dy * 0.0005, 0.05); 
    } else {
        scaleY = 1.0 - Math.min(Math.abs(dy) * 0.0015, 0.1); 
        scaleX = 1.0 + Math.min(Math.abs(dy) * 0.0005, 0.05); 
    }
    islandStyle.value = { transform: `scaleX(${scaleX}) scaleY(${scaleY})`, transformOrigin: dy > 0 ? 'top center' : 'bottom center', transition: 'none' };
    
    const el = document.elementFromPoint(clientX, clientY);
    if (el && el.classList.contains('island-menu-item')) {
        hoveredIslandItem.value = el.getAttribute('data-action');
    } else {
        hoveredIslandItem.value = null;
    }
};

const handleIslandTouchEnd = (e) => {
    clearTimeout(islandTouchTimer);
    islandStyle.value = { transform: 'scaleY(1)', transition: 'transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)' };
    if (isIslandDragging && hoveredIslandItem.value) {
        executeIslandAction(hoveredIslandItem.value);
    }
    isIslandDragging = false;
    hoveredIslandItem.value = null;
};
const showLiveSetupModal = ref(false);
const liveStreamTitle = ref('');
const confirmStartLive = () => {
    showLiveSetupModal.value = false;
    liveRoomId.value = 'live_' + currentUser.value;
    isLiveHost.value = true;
    showLiveRoom.value = true;
};

const executeIslandAction = (action) => {
    if (action === 'publish') {
        publishMode.value = 'moment';
        showPublish.value = true;
    } else if (action === 'product') {
        publishMode.value = 'product';
        showPublish.value = true;
    } else if (action === 'live') {
        showLiveSetupModal.value = true;
    } else if (action === 'remote') {
        emit('open-remote-control');
    } else if (action === 'center') {
        openMyCenter();
    } else if (action === 'cancel') {
        showAddMenu.value = false;
    }
    showAddMenu.value = false;
};
const activeLives = ref([]);

const currentUser = ref(typeof localStorage !== 'undefined' ? localStorage.getItem('wechat_username') || 'Me' : 'Me');
const myProfile = ref({}); 

const joinLive = (roomId) => {
    // We are no longer using router for live since it's an overlay? 
    // Wait, let's just restore the router code:
    // Actually, in the code I injected, I used showLiveRoom instead of router, 
    // but joinLive is still called in the template!
    liveRoomId.value = roomId;
    isLiveHost.value = false;
    showLiveRoom.value = true;
};

// 【SWR 极致秒开机制】优先从本地缓存同步恢复前次动态列表，点开 Tab 瞬间 0 毫秒呈现瀑布流
const getInitialMoments = () => {
  try {
    const raw = localStorage.getItem('discover_moments_cache');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return [];
};

const moments = ref(getInitialMoments());

// ==== 前端分片无限滚动加载机制 ====
const pageSize = 8;
const currentPage = ref(1);
const isLoadingMore = ref(false);
const loadMoreRef = ref(null);
let lastLoadTime = 0;

const viewportWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 390);
const viewportHeight = ref(typeof window !== 'undefined' ? window.innerHeight : 844);
const handleViewportResize = () => {
    viewportWidth.value = window.innerWidth || 390;
    viewportHeight.value = window.innerHeight || 844;
};
const waterfallColCount = computed(() => (viewportWidth.value >= 769 ? 3 : 2));

const displayedMoments = computed(() => {
    return moments.value.slice(0, currentPage.value * pageSize);
});

const waterfallColumns = computed(() => {
    const count = waterfallColCount.value;
    const cols = Array.from({ length: count }, () => []);
    displayedMoments.value.forEach((m, idx) => {
        cols[idx % count].push(m);
    });
    return cols;
});

useIntersectionObserver(loadMoreRef, ([{ isIntersecting }]) => {
    if (activeMoment.value || showPublish.value || showForwardModal.value) return;
    const now = Date.now();
    // 强制每次翻页之间必须间隔至少 1.5 秒，彻底杜绝因为图片高度未撑开引发的瞬间连环穿透
    if (isIntersecting && displayedMoments.value.length < moments.value.length && !isLoadingMore.value && (now - lastLoadTime > 1500)) {
        isLoadingMore.value = true;
        lastLoadTime = now;
        // 刻意制造停顿让UI缓冲，避免疯狂刷新给手机浏览器渲染带来压力
        setTimeout(() => {
            currentPage.value++;
            isLoadingMore.value = false;
        }, 500);
    }
}, { rootMargin: '200px 0px' });
const activeMoment = ref(null);
const replyTarget = ref(null);
const commentText = ref('');
const commentInputRef = ref(null);
const inputPillActive = ref(false);

const showPublish = ref(false);
const publishMode = ref('moment'); // 'moment' | 'product'
const newProductPrice = ref('');
const showMyCenter = ref(false);
const closePublishModal = () => { showPublish.value = false; };
const openPublishProduct = () => { publishMode.value = 'product'; showPublish.value = true; showAddMenu.value = false; };

// 发表页 / 直播设置页升级为二级页面后，统一联动底栏显隐与物理/oo飞船返回栈
watch([showPublish, showLiveSetupModal], ([pubOpen, liveOpen]) => {
  if (pubOpen) {
    toggleTabBar(false);
    registerBackHandler('discover_publish', () => {
      if (showPublish.value) {
        showPublish.value = false;
        return true;
      }
      return false;
    });
  } else {
    unregisterBackHandler('discover_publish');
  }

  if (liveOpen) {
    toggleTabBar(false);
    registerBackHandler('discover_live_setup', () => {
      if (showLiveSetupModal.value) {
        showLiveSetupModal.value = false;
        return true;
      }
      return false;
    });
  } else {
    unregisterBackHandler('discover_live_setup');
  }

  if (!pubOpen && !liveOpen && !activeMoment.value) {
    toggleTabBar(true);
  }
});
const hasNewOrderReminder = ref(localStorage.getItem('has_new_order') === 'true');
const openMyCenter = () => { 
    showMyCenter.value = true; 
    showAddMenu.value = false; 
    hasNewOrderReminder.value = false;
    localStorage.removeItem('has_new_order');
};

const handleNewOrderEvent = () => { hasNewOrderReminder.value = true; };
onMounted(() => { window.addEventListener('new-order', handleNewOrderEvent); });
onUnmounted(() => { window.removeEventListener('new-order', handleNewOrderEvent); });

const showLiveRoom = ref(false);
const liveRoomId = ref('');
const isLiveHost = ref(false);



const isPublishing = ref(false); 
const newContent = ref('');

const isSearching = ref(false);
const searchKeyword = ref('');
const searchResults = ref([]);
const scrollAreaRef = ref(null);

const showCommentSheet = ref(false);
const isImmersive = computed(() => activeMoment.value && (hasVideo(activeMoment.value) || isDoc(getFirstMedia(activeMoment.value))));

// 三连屏无缝纵滑队列（实时计算上一条和下一条视频/文档，滑动时直接同时可见，全程零黑屏）
const immersiveMomentsList = computed(() => moments.value.filter((m) => hasVideo(m) || isDoc(getFirstMedia(m))));
const currentImmersiveIndex = computed(() => {
  if (!activeMoment.value) return -1;
  return immersiveMomentsList.value.findIndex((m) => Number(m.id) === Number(activeMoment.value.id));
});
const prevImmersiveMoment = computed(() => {
  const idx = currentImmersiveIndex.value;
  return idx > 0 ? immersiveMomentsList.value[idx - 1] : null;
});
const nextImmersiveMoment = computed(() => {
  const idx = currentImmersiveIndex.value;
  return idx >= 0 && idx + 1 < immersiveMomentsList.value.length ? immersiveMomentsList.value[idx + 1] : null;
});

const isDarkMode = ref(typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') === 'dark' : false);
const currentThemeColor = ref(typeof localStorage !== 'undefined' ? localStorage.getItem('wechat_color_theme') || 'default' : 'default');

const glassThemeStyle = computed(() => {
    let rgb = '245, 245, 245'; let themeColorHex = '#07c160'; 
    if (isDarkMode.value) {
        rgb = '17, 17, 17';
        if (currentThemeColor.value === 'pink') themeColorHex = '#ffb4d0';
        else if (currentThemeColor.value === 'yellow') themeColorHex = '#ffe164';
        else if (currentThemeColor.value === 'blue') themeColorHex = '#96d2ff';
        else if (currentThemeColor.value.startsWith('#')) themeColorHex = currentThemeColor.value;
    } else {
        if (currentThemeColor.value === 'pink') { rgb = '255, 235, 242'; themeColorHex = '#ffb4d0'; }
        else if (currentThemeColor.value === 'yellow') { rgb = '255, 250, 220'; themeColorHex = '#ffe164'; }
        else if (currentThemeColor.value === 'blue') { rgb = '235, 248, 255'; themeColorHex = '#96d2ff'; }
        else if (currentThemeColor.value.startsWith('#')) {
            themeColorHex = currentThemeColor.value;
            let r = parseInt(themeColorHex.slice(1, 3), 16); let g = parseInt(themeColorHex.slice(3, 5), 16); let b = parseInt(themeColorHex.slice(5, 7), 16);
            r = Math.round(r + (255 - r) * 0.85); g = Math.round(g + (255 - g) * 0.85); b = Math.round(b + (255 - b) * 0.85);
            rgb = `${r}, ${g}, ${b}`;
        }
    }
    return { '--theme-rgb': rgb, '--theme-color': themeColorHex, 'background-color': `rgba(${rgb}, 1)` };
});

const toggleTabBar = (show) => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent(show ? 'show-tab-bar' : 'hide-tab-bar'));
    const tabs = document.querySelectorAll('.bottom-tab-bar, .nav-bar, .tabbar, .van-tabbar');
    tabs.forEach(tab => {
        if (!tab.classList.contains('xhs-discover-container')) {
            tab.style.transition = 'transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)';
            tab.style.transform = show ? 'translateY(0)' : 'translateY(120%)';
        }
    });
};

const walineEmojis = [
    { id: 'agree', url: 'https://unpkg.com/@waline/emojis@1.2.0/tieba/tieba_agree.png' }, { id: 'look_down', url: 'https://unpkg.com/@waline/emojis@1.2.0/tieba/tieba_look_down.png' }, { id: 'desire', url: 'https://unpkg.com/@waline/emojis@1.2.0/weibo/weibo_desire.png' }, { id: 'sunglasses', url: 'https://unpkg.com/@waline/emojis@1.2.0/tieba/tieba_sunglasses.png' }, { id: 'awkward', url: 'https://unpkg.com/@waline/emojis@1.2.0/tieba/tieba_awkward.png' }, { id: 'sleep', url: 'https://unpkg.com/@waline/emojis@1.2.0/tieba/tieba_sleep.png' }
];

const toastMsg = ref('');
const showToast = (msg) => { toastMsg.value = msg; setTimeout(() => toastMsg.value = '', 2000); };
function getFileUrl(url) { return resolveMediaUrl(url); }

const isUserOnline = (username) => props.onlineUsersList.includes(username);
const isVideo = (url) => { if (!url) return false; return /\.(mp4|mov|avi|mkv|webm|m3u8)$/i.test(url.split('#')[0].split('?')[0]); };
const isPdf = (url) => { if (!url) return false; return /\.pdf$/i.test(url.split('#')[0].split('?')[0]); };
const isPptx = (url) => { if (!url) return false; return /\.pptx$/i.test(url.split('#')[0].split('?')[0]); };
const isDoc = (url) => { if (!url) return false; return /\.(pdf|ppt|pptx|doc|docx|xls|xlsx|rtf|pages|key|numbers)$/i.test(url.split('#')[0].split('?')[0]); };
const isImage = (url) => { if (!url) return false; return /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(url.split('#')[0].split('?')[0]); };

const getMedias = (moment) => moment?.images || [];
const getFirstMedia = (moment) => { const m = getMedias(moment); return m.length > 0 ? m[0] : null; };

// 小红书 PDF 详情页右上角统一功能菜单（收拢 PDF 全部工具与作者删除，置于 activeMoment/isPdf/getFirstMedia 初始化之后）
const xhsPdfViewerRef = ref(null);
const showXhsPdfMenu = ref(false);
const isActivePdfMoment = computed(() => {
  return !!(activeMoment.value && isPdf(getFirstMedia(activeMoment.value)));
});

const runXhsPdfAction = (action) => {
  const viewer = xhsPdfViewerRef.value;
  if (!viewer) return;
  if (action === 'zoomOut') { viewer.changeZoom(-0.2); return; }
  if (action === 'zoomIn') { viewer.changeZoom(0.2); return; }
  if (action === 'zoomReset') { viewer.resetZoom(); return; }
  showXhsPdfMenu.value = false;
  if (action === 'sidebar') viewer.toggleSidebar();
  else if (action === 'fullscreen') viewer.toggleLocalFullscreen();
  else if (action === 'quality') viewer.toggleQuality();
  else if (action === 'rotate') viewer.rotatePages();
  else if (action === 'night') viewer.toggleNightInvert();
};

watch(() => activeMoment.value?.id, () => {
  showXhsPdfMenu.value = false;
});
const hasVideo = (moment) => isVideo(getFirstMedia(moment));
const getFileName = (url) => { if(!url) return ''; try { return decodeURIComponent(url.split('/').pop().split('?')[0]); }catch(e){return '文档文件';}};

const getDocPreviewUrl = (url) => { 
    let fullUrl = getFileUrl(url).split('#')[0];
    // 微软在线预览服务器需通过公网直链抓取文件，若本机处于直连模式则自动转为公网节点地址
    if (fullUrl.startsWith('http://127.0.0.1:3000/')) {
      fullUrl = fullUrl.replace('http://127.0.0.1:3000/', '/');
    }
    const ext = fullUrl.split('?')[0].split('.').pop().toLowerCase();
    if (['ppt', 'pptx', 'doc', 'docx', 'xls', 'xlsx'].includes(ext)) {
      return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fullUrl)}&wdAr=1.7777777777777777`;
    }
    if (ext === 'pdf') return fullUrl;
    return `https://view.xdocin.com/view?src=${encodeURIComponent(fullUrl)}`; 
};

const isPptFile = (url) => { if (!url) return false; return /\.(ppt|pptx)$/i.test(url.split('#')[0].split('?')[0]); };

// 微软 Office Online 按 iframe 逻辑宽度请求幻灯片位图：
// 竖屏手机端将 PPT 收敛到贴合幻灯片比例的居中舞台（裁掉上下纯黑无效高度），再按 iOS WebKit 单块 2048px GPU 纹理安全预算适度放大逻辑视口，
// 既强制微软下发高清幻灯片，又把显存严格控制在普通 1x 全屏 iframe 同等水平，杜绝 iOS Safari / PWA Jetsam 爆内存白屏重启。
const officeViewportMetrics = computed(() => {
    const vw = viewportWidth.value || 390;
    const vh = viewportHeight.value || 844;
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const media = activeMoment.value ? getFirstMedia(activeMoment.value) : null;
    const isPpt = isPptFile(media);
    if (isPpt && vw < 768 && vh > vw) {
      const stageH = Math.min(vh, Math.round(vw * 0.74));
      const targetLogicalW = Math.min(720, Math.floor(2040 / Math.max(1, dpr)));
      const factor = Math.max(1, Math.min(1.85, targetLogicalW / vw));
      return { isCompactPptStage: true, stageH, factor };
    }
    return { isCompactPptStage: false, stageH: vh, factor: 1 };
});

const officeStageStyle = computed(() => {
    const { isCompactPptStage, stageH } = officeViewportMetrics.value;
    if (isCompactPptStage) {
      return {
        position: 'relative',
        width: '100%',
        height: `${stageH}px`,
        overflow: 'hidden',
        background: '#000',
        zIndex: 1
      };
    }
    return {
      position: 'relative',
      width: '100%',
      height: '100%',
      overflow: 'hidden',
      zIndex: 1
    };
});

const officeIframeStyle = computed(() => {
    const { isCompactPptStage, factor } = officeViewportMetrics.value;
    if (!isCompactPptStage || factor <= 1.02) {
      return {
        width: '100%',
        height: '100%',
        maxWidth: 'none',
        maxHeight: 'none',
        border: '0',
        display: 'block'
      };
    }
    const pct = `${(factor * 100).toFixed(2)}%`;
    const inv = (1 / factor).toFixed(6);
    return {
      position: 'absolute',
      top: '0',
      left: '0',
      width: pct,
      height: pct,
      maxWidth: 'none',
      maxHeight: 'none',
      border: '0',
      display: 'block',
      transform: `scale(${inv})`,
      transformOrigin: '0 0'
    };
});

const getFakeGradient = (id) => { let hash = 0; const strId = String(id || ''); for (let i = 0; i < strId.length; i++) { hash = strId.charCodeAt(i) + ((hash << 5) - hash); } hash = Math.abs(hash) % 360; return { background: `linear-gradient(135deg, hsl(${hash}, 70%, 75%), hsl(${(hash+40)%360}, 70%, 65%))` }; };

const parseCommentsField = (commentsStr) => { try { return JSON.parse(commentsStr || '[]'); } catch(e) { return []; } };

const getRealComments = (moment) => {
    if(!moment) return [];
    return parseCommentsField(moment.comments_raw).filter(c => c.type !== 'emoji_reaction').map(c => {
        if (!c.id) c.id = 'cmt_' + Math.random().toString(36).substr(2, 9);
        if (!c.likes) c.likes = [];
        return c;
    });
};

const getEmojiCount = (moment, emojiId) => { const all = parseCommentsField(moment.comments_raw); const count = all.filter(c => c.type === 'emoji_reaction' && c.emoji_id === emojiId).length; return count > 0 ? count : ''; };

const reactEmoji = (moment, emojiId) => {
    const all = parseCommentsField(moment.comments_raw);
    const existingIdx = all.findIndex(c => c.type === 'emoji_reaction' && c.emoji_id === emojiId && c.username === currentUser.value);
    if (existingIdx > -1) all.splice(existingIdx, 1); else all.push({ type: 'emoji_reaction', emoji_id: emojiId, username: currentUser.value, created_at: new Date().toISOString() });
    moment.comments_raw = JSON.stringify(all); socket.emit('update_moment_comments_hack', { momentId: moment.id, comments: moment.comments_raw });
};

const likeComment = (moment, commentId) => {
    const all = parseCommentsField(moment.comments_raw); const target = all.find(c => c.id === commentId);
    if (target) {
        if (!target.likes) target.likes = [];
        const idx = target.likes.indexOf(currentUser.value);
        if (idx > -1) target.likes.splice(idx, 1); else target.likes.push(currentUser.value);
        moment.comments_raw = JSON.stringify(all); socket.emit('update_moment_comments_hack', { momentId: moment.id, comments: moment.comments_raw });
    }
};

const prepareReply = (comment) => { replyTarget.value = comment; nextTick(() => { if (commentInputRef.value) commentInputRef.value.focus(); }); };

const submitComment = async () => {
  if(!commentText.value.trim() || !activeMoment.value) return;
  let loc = '未知'; try { const res = await fetch('https://ipapi.co/json/'); const data = await res.json(); if (data.city) loc = data.city; } catch(e){}
  const all = parseCommentsField(activeMoment.value.comments_raw);
  all.push({ id: 'cmt_' + Date.now(), type: 'text', username: currentUser.value, nickname: myProfile.value.nickname, avatar: myProfile.value.avatar, content: commentText.value, created_at: new Date().toISOString(), location: loc, likes: [], replyTo: replyTarget.value ? replyTarget.value.username : null, replyToName: replyTarget.value ? (replyTarget.value.nickname || replyTarget.value.username) : null });
  activeMoment.value.comments_raw = JSON.stringify(all);
  socket.emit('update_moment_comments_hack', { momentId: activeMoment.value.id, comments: activeMoment.value.comments_raw }, () => { commentText.value = ''; replyTarget.value = null; });
};

const warmedCoverUrls = new Set();
const warmUpTopCovers = (list) => {
  if (!Array.isArray(list) || typeof Image === 'undefined') return;
  for (const m of list.slice(0, 14)) {
    const first = getFirstMedia(m);
    if (!first) continue;
    let url = '';
    if (isDoc(first)) url = getDocCover(first);
    else if (isImage(first)) url = getThumbCoverUrl(first);
    else if (isVideo(first)) url = getVideoCover(getFileUrl(first));
    if (url && !warmedCoverUrls.has(url)) {
      warmedCoverUrls.add(url);
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
    }
  }
};

const safeParse = (str, def = []) => { try { return JSON.parse(str || '[]'); } catch (e) { return def; } };
const fetchMoments = () => { 
  socket.emit('get_moments', (res) => { 
    const dataList = (res && typeof res.map === 'function') ? res : (res && res.data && typeof res.data.map === 'function' ? res.data : []);
    const parsedList = dataList.map(m => { return { ...m, images: safeParse(m.images), likes: safeParse(m.likes), comments_raw: m.comments }; });
    moments.value = parsedList;
    warmUpTopCovers(parsedList);
    try {
      // 存储前 60 条最新动态快照，下次点击发现页 0ms 瞬间直出
      localStorage.setItem('discover_moments_cache', JSON.stringify(parsedList.slice(0, 60)));
    } catch(e) {}
  }); 
};
// 启动即对本地快照中的首屏封面（含 Word/PDF/PPT R2 封面）预热解码
warmUpTopCovers(moments.value);

const deleteCurrentMoment = () => {
    if (!activeMoment.value) return;
    if (window.confirm('确定要删除这条动态吗？删除后将无法恢复。')) {
        socket.emit('delete_moment', activeMoment.value.id, (res) => {
            if (res.success) { showToast('动态已删除'); closeDetail(); } 
            else { showToast('删除失败，请稍后再试'); }
        });
    }
};

const normalizeMomentObj = (raw) => {
  if (!raw) return null;
  return {
    ...raw,
    images: Array.isArray(raw.images) ? raw.images : safeParse(raw.images),
    likes: Array.isArray(raw.likes) ? raw.likes : safeParse(raw.likes),
    comments_raw: raw.comments_raw ?? raw.comments ?? '[]'
  };
};

const handleOpenForwardedMoment = (e) => {
  const detail = e?.detail;
  if (!detail) return;
  if (detail.id && !String(detail.id).startsWith('fw_moment_')) {
    openMomentById(detail.id, detail);
  } else {
    openDetail(normalizeMomentObj(detail));
  }
};

// 根据动态ID精准直达打开详情（供转发卡片、独立链接、子域名或“oo船”跨页面跳转调用）
const openMomentById = async (targetMomentId, fallbackMoment = null) => {
  if (!targetMomentId) {
    if (fallbackMoment) openDetail(normalizeMomentObj(fallbackMoment));
    return;
  }
  const numId = Number(targetMomentId);
  if (activeMoment.value && Number(activeMoment.value.id) === numId) return;
  const existing = moments.value.find((m) => Number(m.id) === numId);
  if (existing) {
    openDetail(existing);
    return;
  }
  try {
    const res = await fetch(`${getApiBase()}/api/v3/moments/${numId}`);
    const data = await res.json();
    if (data && data.success && data.data) {
      openDetail(normalizeMomentObj(data.data));
      return;
    }
  } catch (_) {}
  if (fallbackMoment) {
    openDetail(normalizeMomentObj(fallbackMoment));
  } else {
    showToast('未找到该动态');
  }
};

const handleOpenXhsMomentEvent = (e) => {
  const detail = e?.detail;
  const mId = typeof detail === 'object' ? (detail?.momentId || detail?.id) : detail;
  const fallback = typeof detail === 'object' ? (detail?.fallbackMoment || null) : null;
  if (mId || fallback) openMomentById(mId, fallback);
};

// 响应长按 oo飞船 展开的小红书专属快捷功能圆圈
const handleOoShipXhsAction = (e) => {
  const action = e?.detail?.action || e?.detail;
  if (!action) return;
  executeIslandAction(action);
};

// 电脑端键盘快捷键支持（↑↓切视频、Space暂停/播放、←→快进退5秒、Esc关闭）
const handleDetailKeydown = (e) => {
  if (!activeMoment.value) return;
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea') return;

  if (e.key === 'Escape') {
    e.preventDefault();
    if (isPureFullscreen.value) {
      setPureFullscreen(false);
      return;
    }
    closeDetail();
    return;
  }
  if ((e.key === 'f' || e.key === 'F') && isImmersive.value) {
    e.preventDefault();
    togglePureFullscreen();
    return;
  }
  if (!isImmersive.value) return;
  if (e.key === 'ArrowDown' || e.key === 'PageDown') {
    e.preventDefault();
    switchImmersiveMoment(1);
  } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    e.preventDefault();
    switchImmersiveMoment(-1);
  } else if (e.key === ' ' && hasVideo(activeMoment.value)) {
    e.preventDefault();
    handleMediaBoxClick();
  } else if (e.key === 'ArrowRight' && hasVideo(activeMoment.value) && immersiveVideoRef.value) {
    e.preventDefault();
    applyVideoSeek(Math.min(videoDuration.value || 0, (immersiveVideoRef.value.currentTime || 0) + 5));
  } else if (e.key === 'ArrowLeft' && hasVideo(activeMoment.value) && immersiveVideoRef.value) {
    e.preventDefault();
    applyVideoSeek(Math.max(0, (immersiveVideoRef.value.currentTime || 0) - 5));
  }
};

watch(() => props.initialMomentId, (newId) => {
  if (newId) openMomentById(newId);
}, { immediate: true });

const syncFeedScreenContext = () => {
  if (activeMoment.value) return;
  const topTitles = moments.value
    .slice(0, 6)
    .map((m) => {
      const txt = String(m.content || '').replace(/\s+/g, ' ').trim().slice(0, 22);
      if (m.is_product) return `${txt || '闲置商品'}(${m.price}oo币)`;
      return txt || (hasVideo(m) ? '视频动态' : isDoc(getFirstMedia(m)) ? getFileName(getFirstMedia(m)) : '图文动态');
    })
    .filter(Boolean)
    .join('；');
  updateScreenContext({
    page: props.standaloneMode ? 'xhs' : 'discover',
    pageTitle: '小红书发现广场',
    momentId: null,
    summary: topTitles ? `当前广场内容：${topTitles}` : '小红书发现广场'
  });
};

onMounted(() => { 
  socket.emit('get_active_lives', (list) => { activeLives.value = list; });
  socket.on('live_rooms_update', (list) => { activeLives.value = list; });
  socket.emit('get_profile', currentUser.value, (res) => { if (res) myProfile.value = res; });
  fetch(`${getApiBase()}/api/v3/moments?username=${encodeURIComponent(currentUser.value || '')}&limit=60`)
    .then((r) => r.json())
    .then((res) => {
      if (res && res.success && Array.isArray(res.data)) {
        const parsedList = res.data.map((m) => ({ ...m, images: safeParse(m.images), likes: safeParse(m.likes), comments_raw: m.comments }));
        moments.value = parsedList;
        try { localStorage.setItem('discover_moments_cache', JSON.stringify(parsedList.slice(0, 60))); } catch (_) {}
        syncFeedScreenContext();
        // 列表渲染完成 400ms 后，静默预热首屏前 2 条视频的连续前 4 个片段，点开即刻无缝连播
        setTimeout(() => {
          if (!activeMoment.value) {
            const topVids = parsedList.filter((item) => hasVideo(item)).slice(0, 2);
            topVids.forEach((v, idx) => preloadMomentMedia(v, idx === 0 ? 4 : 3));
          }
        }, 400);
      } else {
        fetchMoments();
      }
    })
    .catch(() => { fetchMoments(); });
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', handleViewportResize);
    window.addEventListener('color-changed', (e) => currentThemeColor.value = e.detail);
    window.addEventListener('theme-changed', (e) => isDarkMode.value = (e.detail === 'dark'));
    window.addEventListener('keydown', handleDetailKeydown);
    window.addEventListener('open-xhs-moment', handleOpenXhsMomentEvent);
    window.addEventListener('oo-ship-xhs-action', handleOoShipXhsAction);
  }
  socket.on('moment_updated', fetchMoments);
  window.addEventListener('open-moment-detail', handleOpenForwardedMoment);
});

onUnmounted(() => {
  setPureFullscreen(false);
  clearTimeout(bufferingDelayTimer);
  clearTimeout(neighborPreloadTimer);
  stopImmersiveVideo();
  toggleTabBar(true);
  socket.off('moment_updated');
  window.removeEventListener('open-moment-detail', handleOpenForwardedMoment);
  window.removeEventListener('keydown', handleDetailKeydown);
  window.removeEventListener('open-xhs-moment', handleOpenXhsMomentEvent);
  window.removeEventListener('oo-ship-xhs-action', handleOoShipXhsAction);
  unregisterBackHandler('discover_detail');
});

const resetVideoPlaybackState = () => {
  clearTimeout(bufferingDelayTimer);
  clearTimeout(neighborPreloadTimer);
  isVideoPlaying.value = false;
  isVideoPaused.value = false;
  userManuallyPaused.value = false;
  isVideoBuffering.value = false;
  videoCurrentTime.value = 0;
  videoDuration.value = 0;
  videoBufferedPct.value = 0;
  isSeekingVideo.value = false;
  detailCoverFailed.value = false;
  videoPlayError.value = false;
  videoRetryTimestamp.value = 0;
  videoUseCors.value = true;
};

const openDetail = (moment) => { 
    activeMoment.value = moment; 
    detailTransition.value = 'none';
    detailTransform.value = 'translate3d(100%, 0, 0)'; 
    wrapperTransform.value = '';
    wrapperTransition.value = '';
    showCommentSheet.value = false; 
    resetVideoPlaybackState();
    toggleTabBar(false);
    // 下一帧丝滑左滑入场；入场动画结束后清除静态 translate3d，防止跨源微软 iframe 被 GPU 图层降采样发糊
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        detailTransition.value = 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)';
        detailTransform.value = 'translate3d(0, 0, 0)';
        setTimeout(() => {
          if (activeMoment.value && detailTransform.value === 'translate3d(0, 0, 0)') {
            detailTransition.value = 'none';
            detailTransform.value = '';
          }
        }, 340);
      });
    });
    // 关键：在点击卡片的同步用户手势栈内直接激活常驻 video 播放，实现 100% 有声秒播不弹暂停按钮
    if (hasVideo(moment)) {
      loadImmersiveVideoNow(moment);
    } else {
      stopImmersiveVideo();
    }
    const firstM = getFirstMedia(moment);
    const titleLabel = moment.is_product
      ? '小红书商品详情'
      : isPdf(firstM)
        ? '小红书PDF文档'
        : hasVideo(moment)
          ? '小红书视频'
          : '小红书动态详情';
    updateScreenContext({
      page: props.standaloneMode ? 'xhs' : 'discover',
      pageTitle: titleLabel,
      momentId: moment.id,
      summary: moment.content || (firstM ? getFileName(firstM) : '')
    });
    registerBackHandler('discover_detail', () => {
      if (isPureFullscreen.value) {
        setPureFullscreen(false);
        return true;
      }
      closeDetail();
      return true;
    });
};
let isClosingDetail = false;
const closeDetail = () => {
    if (isClosingDetail || !activeMoment.value) return;
    isClosingDetail = true;
    setPureFullscreen(false);
    unregisterBackHandler('discover_detail');
    clearTimeout(bufferingDelayTimer);
    clearTimeout(neighborPreloadTimer);
    stopImmersiveVideo();
    detailTransition.value = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
    detailTransform.value = 'translate3d(100%, 0, 0)';
    toggleTabBar(true);
    setTimeout(() => {
      activeMoment.value = null;
      detailTransition.value = 'none';
      detailTransform.value = '';
      showCommentSheet.value = false;
      isClosingDetail = false;
      syncFeedScreenContext();
    }, 290);
};

// 三连屏无缝相连上下切换逻辑（全程上下两个视频连在一起平滑滑动，绝对零黑屏断层）
let isSwitchingVideo = false;
const switchImmersiveMoment = (delta) => {
  if (!isImmersive.value || !activeMoment.value || isSwitchingVideo) return;
  const list = immersiveMomentsList.value;
  if (list.length === 0) {
    wrapperTransition.value = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
    wrapperTransform.value = 'translate3d(0, 0, 0)';
    return;
  }
  const currentIndex = currentImmersiveIndex.value;
  const targetIndex = currentIndex + delta;
  if (targetIndex < 0 || targetIndex >= list.length) {
    wrapperTransition.value = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
    wrapperTransform.value = 'translate3d(0, 0, 0)';
    showToast(delta > 0 ? '到底啦' : '已经是第一个');
    return;
  }

  isSwitchingVideo = true;
  const nextMoment = list[targetIndex];
  // 将整条三连屏轨道平滑滑到 -100%（下一条）或 +100%（上一条），屏幕始终有画面相连
  const slideTarget = delta > 0 ? '-100%' : '100%';
  wrapperTransition.value = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
  wrapperTransform.value = `translate3d(0, ${slideTarget}, 0)`;

  setTimeout(() => {
    // 滑到位的瞬间，无过渡回正轨道到 0 并将主槽切换为 nextMoment，视觉严丝合缝零闪烁
    wrapperTransition.value = 'none';
    wrapperTransform.value = 'translate3d(0, 0, 0)';
    activeMoment.value = nextMoment;
    resetVideoPlaybackState();
    showCommentSheet.value = false;
    if (hasVideo(nextMoment)) {
      loadImmersiveVideoNow(nextMoment);
    } else {
      stopImmersiveVideo();
    }
    updateScreenContext({
      page: props.standaloneMode ? 'xhs' : 'discover',
      pageTitle: isPdf(getFirstMedia(nextMoment)) ? '小红书PDF文档' : '小红书视频/文档',
      momentId: nextMoment.id,
      summary: nextMoment.content || getFileName(getFirstMedia(nextMoment))
    });
    nextTick(() => {
      isSwitchingVideo = false;
    });
  }, 280);
};

// 电脑端鼠标上下拖动切换视频
let mouseDragStartY = 0;
let isMouseDraggingVideo = false;
let isMouseDraggedRecently = false;

const onDetailMouseDown = (e) => {
  if (e.button !== 0 || !isImmersive.value || showCommentSheet.value) return;
  if (e.target.closest('.video-seekbar-container') || e.target.closest('.immersive-sidebar') || e.target.closest('.desktop-video-switchers') || e.target.closest('.comment-sheet') || e.target.closest('.pdf-viewer-scroll-root')) return;
  mouseDragStartY = e.clientY;
  isMouseDraggingVideo = true;
  isMouseDraggedRecently = false;
  wrapperTransition.value = 'none';

  const onMouseMove = (moveEvt) => {
    if (!isMouseDraggingVideo) return;
    const dy = moveEvt.clientY - mouseDragStartY;
    if (Math.abs(dy) > 8) {
      isMouseDraggedRecently = true;
      wrapperTransform.value = `translateY(${dy}px)`;
    }
  };

  const onMouseUp = (upEvt) => {
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    if (!isMouseDraggingVideo) return;
    isMouseDraggingVideo = false;
    const dy = upEvt.clientY - mouseDragStartY;
    if (Math.abs(dy) > 65) {
      switchImmersiveMoment(dy < 0 ? 1 : -1);
    } else {
      wrapperTransition.value = 'transform 0.28s cubic-bezier(0.25, 1, 0.5, 1)';
      wrapperTransform.value = 'translateY(0)';
    }
    if (isMouseDraggedRecently) {
      setTimeout(() => { isMouseDraggedRecently = false; }, 80);
    }
  };

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
};

// 电脑端滚轮上下切换视频（节流防抖）
let lastWheelSwitchTime = 0;
const onDetailWheel = (e) => {
  if (!isImmersive.value || showCommentSheet.value) return;
  if (e.target.closest('.comment-sheet') || e.target.closest('.pdf-viewer-scroll-root')) return;
  const now = Date.now();
  if (now - lastWheelSwitchTime < 420) return;
  if (Math.abs(e.deltaY) > 28) {
    lastWheelSwitchTime = now;
    switchImmersiveMoment(e.deltaY > 0 ? 1 : -1);
  }
};

let swipeStartX = 0; let swipeStartY = 0; let isEdgeSwiping = false; let swipeDirection = null; let swipeStartedInCommentSheet = false;
const onDetailSwipeStart = (e) => { 
    if (typeof window !== 'undefined' && window.innerWidth > 768) return; 
    if (!e.touches || e.touches.length === 0) return;
    if (e.target.closest('.snap-carousel') || e.target.closest('.emoji-reactions-box') || e.target.closest('.video-seekbar-container') || e.target.closest('.pdf-viewer-scroll-root')) return; 
    swipeStartedInCommentSheet = !!e.target.closest('.comment-sheet');
    swipeStartX = e.touches[0].clientX; 
    swipeStartY = e.touches[0].clientY; 
    isEdgeSwiping = true; 
    swipeDirection = null; 
    detailTransition.value = 'none'; 
    wrapperTransition.value = 'none';
};

const onDetailSwipeMove = (e) => {
    if (!isEdgeSwiping || !e.touches || e.touches.length === 0) return; 
    const dx = e.touches[0].clientX - swipeStartX; 
    const dy = e.touches[0].clientY - swipeStartY; 
    
    if (swipeDirection === null) { 
        // 明确判定横纵意图：横向右滑需满足水平位移明显大于垂直位移，避免评论区上下滚时误触发导致卡住
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx) * 0.9) {
            swipeDirection = 'vertical';
            // 在非沉浸式页面或评论抽屉内部上下滚动时，立刻交还给浏览器原生滚动，绝不锁定页面
            if (!isImmersive.value || swipeStartedInCommentSheet) {
                isEdgeSwiping = false;
                detailTransform.value = '';
                return;
            }
            return;
        } else if (dx > 14 && Math.abs(dx) > Math.abs(dy) * 1.25) {
            swipeDirection = 'horizontal';
        } else {
            return;
        }
    }
    
    if (swipeDirection === 'horizontal' && dx > 0) { 
        if (e.cancelable) e.preventDefault(); 
        if (!swipeStartedInCommentSheet) {
            detailTransform.value = `translate3d(${dx}px, 0, 0)`; 
        }
    } else if (swipeDirection === 'vertical' && isImmersive.value && !swipeStartedInCommentSheet) { 
        if (e.cancelable) e.preventDefault(); 
        wrapperTransform.value = `translate3d(0, ${dy}px, 0)`; 
    }
};

const onDetailSwipeEnd = (e) => {
    const wasSwiping = isEdgeSwiping;
    const dir = swipeDirection;
    const inSheet = swipeStartedInCommentSheet;
    isEdgeSwiping = false;
    swipeDirection = null;
    swipeStartedInCommentSheet = false;

    const touchPt = (e && e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : null;
    const dx = touchPt ? (touchPt.clientX - swipeStartX) : 0;
    const dy = touchPt ? (touchPt.clientY - swipeStartY) : 0;
    const isCancel = e && e.type === 'touchcancel';

    if (wasSwiping && dir === 'horizontal' && !isCancel) {
        if (inSheet && showCommentSheet.value) {
            if (dx > 60) showCommentSheet.value = false;
            return;
        }
        if (typeof window !== 'undefined' && dx > Math.min(window.innerWidth * 0.18, 85)) {
            closeDetail();
            return;
        }
    } else if (wasSwiping && dir === 'vertical' && isImmersive.value && !inSheet && !isCancel) {
        if (Math.abs(dy) > 75) {
            switchImmersiveMoment(dy < 0 ? 1 : -1);
            return;
        }
    }

    // 无论任何结束或 touchcancel，只要没触发关闭/切页，强制丝滑回正到 0，彻底杜绝拖一点卡住
    if (detailTransform.value && detailTransform.value !== 'translateX(100%)') {
        detailTransition.value = 'transform 0.22s cubic-bezier(0.25, 1, 0.5, 1)';
        detailTransform.value = 'translate3d(0, 0, 0)';
        setTimeout(() => { if (!isEdgeSwiping && detailTransform.value === 'translate3d(0, 0, 0)') detailTransform.value = ''; }, 230);
    }
    if (wrapperTransform.value && !isSwitchingVideo) {
        wrapperTransition.value = 'transform 0.28s cubic-bezier(0.25, 1, 0.5, 1)';
        wrapperTransform.value = 'translate3d(0, 0, 0)';
    }
};

const hasLiked = (moment) => moment.likes.includes(currentUser.value);
const toggleLike = (moment) => { const idx = moment.likes.indexOf(currentUser.value); if (idx > -1) moment.likes.splice(idx, 1); else moment.likes.push(currentUser.value); socket.emit('like_moment', moment.id, () => {}); };

const showForwardModal = ref(false);
const forwardFriendList = ref([]);
const selectedFriendsForForward = ref([]);
const showForwardSearchInput = ref(false);
const forwardFriendSearchQuery = ref('');
const momentShareLink = ref('');

const shareMomentToOtherApps = async () => {
  if (!activeMoment.value) return;
  const origin = window.location.origin.startsWith('http') ? window.location.origin : '';
  const url = `${origin}/xhs.html?moment=${encodeURIComponent(activeMoment.value.id)}`;
  momentShareLink.value = url;
  await invokeSystemShare(
    {
      title: 'ooChat 发现分享',
      text: buildMomentShareText(),
      url
    },
    showToast
  );
};

const buildMomentShareText = () => {
  const title = (activeMoment.value?.content || '分享了一条精彩动态').slice(0, 60);
  return `【ooChat 发现】${title} ${momentShareLink.value}`;
};

const copyMomentShareLink = async () => {
  if (!momentShareLink.value) return;
  await copyToClipboard(buildMomentShareText());
  showToast('已复制分享链接');
};

const shareMomentViaSystem = () => {
  if (!momentShareLink.value) return;
  invokeSystemShare(
    {
      title: 'ooChat 发现分享',
      text: buildMomentShareText(),
      url: momentShareLink.value
    },
    showToast
  );
};

const shareMomentViaApp = (appType) => {
  if (!momentShareLink.value) return;
  launchAppWithShare(appType, buildMomentShareText(), showToast);
};

const filteredForwardFriends = computed(() => {
  const q = forwardFriendSearchQuery.value.trim().toLowerCase();
  if (!q) return forwardFriendList.value || [];
  return (forwardFriendList.value || []).filter((f) => {
    const nick = String(f.nickname || '').toLowerCase();
    const uname = String(f.friendName || '').toLowerCase();
    return nick.includes(q) || uname.includes(q);
  });
});

const toggleForwardFriendSearch = () => {
  showForwardSearchInput.value = !showForwardSearchInput.value;
  if (!showForwardSearchInput.value) forwardFriendSearchQuery.value = '';
};

const closeForwardModal = () => {
  showForwardModal.value = false;
  showForwardSearchInput.value = false;
  forwardFriendSearchQuery.value = '';
  selectedFriendsForForward.value = [];
  unregisterBackHandler('discover_forward');
};

const openForwardModal = () => {
    selectedFriendsForForward.value = [];
    showForwardSearchInput.value = false;
    forwardFriendSearchQuery.value = '';
    momentShareLink.value = '';
    try {
      const cached = JSON.parse(localStorage.getItem('friends_cache') || '[]');
      if (Array.isArray(cached) && cached.length > 0) forwardFriendList.value = cached;
    } catch (_) {}
    showForwardModal.value = true;
    registerBackHandler('discover_forward', () => {
      if (showForwardModal.value) {
        closeForwardModal();
        return true;
      }
      return false;
    });
    socket.emit('get_friends', (list) => {
      if (Array.isArray(list)) forwardFriendList.value = list;
    });
};

const executeForward = (targetId) => {
    if (!activeMoment.value) return;
    const fContent = JSON.stringify({
        isMomentForward: true,
        id: activeMoment.value.id,
        author: activeMoment.value.nickname || activeMoment.value.username,
        avatar: activeMoment.value.avatar,
        text: activeMoment.value.content,
        images: activeMoment.value.images,
        created_at: activeMoment.value.created_at
    });
    const msgData = {
        client_id: 'fw_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        sender: currentUser.value,
        receiver: targetId,
        content: fContent,
        type: 'text',
        created_at: new Date().toISOString()
    };
    socket.emit('send_message', msgData);
};

let lastForwardCount = 0;
const confirmForwardSelectedAsync = () => {
    if (selectedFriendsForForward.value.length === 0) {
      showToast('请选择要分享的好友');
      return Promise.reject(new Error('no_target'));
    }
    const targets = [...selectedFriendsForForward.value];
    lastForwardCount = targets.length;
    return new Promise((resolve) => {
      targets.forEach((fid) => executeForward(fid));
      setTimeout(() => resolve({ count: targets.length }), 360);
    });
};

const finishForwardSelected = () => {
    const count = lastForwardCount;
    closeForwardModal();
    showToast(count > 1 ? `已分享给 ${count} 位好友` : '分享成功');
};

const { uploadTasks, isMediaProcessing, uploadStatusText, handleMediaSelect, removeUploadTask } = useMediaUpload(socket, '', currentUser.value, showToast);

// ==================== 小红书发布选图同款预览与自由裁剪队列 ====================
const publishCropShow = ref(false);
const publishCropSrc = ref('');
const publishCropFilename = ref('photo.jpg');
const publishCropQueue = ref([]);
const publishCropEditIdx = ref(-1);

const revokePublishCropSrc = () => {
  if (publishCropSrc.value && publishCropSrc.value.startsWith('blob:')) {
    try { URL.revokeObjectURL(publishCropSrc.value); } catch (_) {}
  }
  publishCropSrc.value = '';
};

const openNextPublishCrop = () => {
  revokePublishCropSrc();
  if (!publishCropQueue.value.length) {
    publishCropShow.value = false;
    publishCropEditIdx.value = -1;
    return;
  }
  const nextFile = publishCropQueue.value.shift();
  publishCropSrc.value = URL.createObjectURL(nextFile);
  publishCropFilename.value = nextFile.name || 'photo.jpg';
  publishCropShow.value = true;
};

const onPublishMediaInputChange = async (e) => {
  const files = Array.from(e?.target?.files || []);
  if (e?.target) e.target.value = '';
  if (!files.length) return;

  const remainingSlots = Math.max(0, 9 - uploadTasks.value.length);
  const picked = files.slice(0, remainingSlots);
  const editableImages = [];
  const directFiles = [];

  for (const f of picked) {
    const isStaticImg = f.type && f.type.startsWith('image/') && f.type !== 'image/gif';
    if (isStaticImg) editableImages.push(f);
    else directFiles.push(f);
  }

  if (directFiles.length) {
    await handleMediaSelect({ target: { files: directFiles } });
  }
  if (editableImages.length) {
    publishCropEditIdx.value = -1;
    publishCropQueue.value.push(...editableImages);
    if (!publishCropShow.value) {
      openNextPublishCrop();
    }
  }
};

const openPublishEditCrop = (idx) => {
  const task = uploadTasks.value[idx];
  if (!task || task.isVideo || task.isDoc) return;
  revokePublishCropSrc();
  publishCropEditIdx.value = idx;
  publishCropSrc.value = task.file ? URL.createObjectURL(task.file) : task.url;
  publishCropFilename.value = task.name || 'photo.jpg';
  publishCropShow.value = true;
};

const handlePublishCropConfirm = async ({ file }) => {
  const editingIdx = publishCropEditIdx.value;
  publishCropShow.value = false;
  publishCropEditIdx.value = -1;
  revokePublishCropSrc();
  if (file) {
    if (editingIdx >= 0 && editingIdx < uploadTasks.value.length) {
      removeUploadTask(editingIdx);
    }
    await handleMediaSelect({ target: { files: [file] } });
  }
  if (publishCropQueue.value.length > 0) {
    nextTick(() => openNextPublishCrop());
  }
};

const handlePublishCropCancel = () => {
  publishCropShow.value = false;
  publishCropEditIdx.value = -1;
  revokePublishCropSrc();
  if (publishCropQueue.value.length > 0) {
    nextTick(() => openNextPublishCrop());
  }
};

const publishMomentAsync = () => {
  if (isMediaProcessing.value) {
    showToast('文件仍在处理中，请稍候');
    return Promise.reject(new Error('media_processing'));
  }

  const finalUrls = uploadTasks.value.filter(t => t.finalUrl).map(t => t.finalUrl);
  if(!newContent.value.trim() && finalUrls.length === 0) {
    showToast('正在上传或内容为空');
    return Promise.reject(new Error('empty_content'));
  }

  let priceVal = 0;
  const isProdMode = publishMode.value === 'product';
  if (isProdMode) {
      if (!newProductPrice.value || isNaN(newProductPrice.value) || Number(newProductPrice.value) <= 0) {
          showToast('请输入有效的商品价格');
          return Promise.reject(new Error('invalid_price'));
      }
      priceVal = Number(newProductPrice.value);
  }

  isPublishing.value = true;
  return new Promise((resolve, reject) => {
    socket.emit('publish_moment', { content: newContent.value, images: finalUrls, is_product: isProdMode, price: priceVal }, (res) => {
      isPublishing.value = false;
      if (res && res.success) {
        resolve(res);
      } else {
        showToast('发布失败');
        reject(new Error(res?.error || '发布失败'));
      }
    });
  });
};

const finishPublishMoment = () => {
  showPublish.value = false;
  publishMode.value = 'moment';
  newContent.value = '';
  newProductPrice.value = '';
  uploadTasks.value = [];
  showToast('发布成功');
};

const chatWithSeller = (moment) => {
    emit('start-chat', moment.username, { isTemp: true, productMoment: moment });
};

const buyProduct = (moment) => {
    if (confirm(`确认花费 ${moment.price} OO币 购买此商品？`)) {
        socket.emit('create_order', moment.id, (res) => {
            if (res.success) {
                showToast('购买成功！请等待卖家发货');
                moment.product_status = 'sold';
            } else {
                showToast(res.error || '购买失败');
            }
        });
    }
};

const cancelSearch = () => { isSearching.value = false; searchKeyword.value = ''; searchResults.value = []; };
const handleSearch = () => { if (!searchKeyword.value.trim()) { searchResults.value = []; return; } const kw = searchKeyword.value.toLowerCase(); searchResults.value = moments.value.filter(m => (m.content && m.content.toLowerCase().includes(kw)) || (m.nickname && m.nickname.toLowerCase().includes(kw))); };
const highlightKeyword = (text) => { if (!searchKeyword.value) return text; const regex = new RegExp(`(${searchKeyword.value})`, 'gi'); return text.replace(regex, `<span style="color: var(--theme-color, #007aff); font-weight:bold;">$1</span>`); };
const scrollToTop = () => { if (scrollAreaRef.value) { scrollAreaRef.value.scrollTo({ top: 0, behavior: 'smooth' }); } };
const formatTime = (timeStr) => { if(!timeStr) return ''; try { let dStr = String(timeStr); if(!dStr.endsWith('Z') && !dStr.includes('+')) { dStr = dStr.replace(' ', 'T') + 'Z'; } const date = new Date(dStr); const diff = Math.floor((Date.now() - date.getTime()) / 1000); if(diff < 60) return '刚刚'; if(diff < 3600) return `${Math.floor(diff/60)}分钟前`; if(diff < 86400) return `${Math.floor(diff/3600)}小时前`; const pad = n => n.toString().padStart(2, '0'); return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`; } catch (e) { return '刚刚'; } };
</script>

<style scoped>
*, *::before, *::after {
  box-sizing: border-box !important;
  -webkit-tap-highlight-color: transparent;
}
.xhs-discover-container {
  position: absolute;
  inset: 0;
  z-index: 50;
  height: 100%;
  width: 100%;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  overflow-x: hidden !important;
  touch-action: pan-y;
  overscroll-behavior-x: none;
  color: var(--text-primary, #333);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", Arial, sans-serif;
  transition: background-color 0.3s;
}
.floating-header {
  position: fixed;
  top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px);
  left: 15px;
  right: 15px;
  display: flex;
  align-items: center;
  z-index: 1000;
  pointer-events: none;
}
.header-circle-btn {
  width: 44px; height: 44px; display: flex; justify-content: center; align-items: center; border-radius: 50%; color: var(--text-primary); cursor: pointer !important; transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  -webkit-app-region: no-drag !important;
  pointer-events: auto !important;
  position: relative;
  z-index: 10001;
}
.add-menu { position: absolute; top: 60px; right: 15px; border-radius: 12px; padding: 5px; z-index: 1000; box-shadow: 0 4px 15px rgba(0,0,0,0.1); display: flex; flex-direction: column; }
.add-menu .menu-item { padding: 12px 20px; font-size: 15px; color: var(--text-primary); cursor: pointer; border-radius: 8px; transition: background 0.2s; white-space: nowrap; font-weight: bold; }
.add-menu .menu-item:hover { background: rgba(0,0,0,0.05); }
.fade-menu-enter-active, .fade-menu-leave-active { transition: opacity 0.2s, transform 0.2s; }
.fade-menu-enter-from, .fade-menu-leave-to { opacity: 0; transform: translateY(-10px) scale(0.95); }

.active-lives-banner { display: flex; gap: 15px; padding: 60px 15px 5px; overflow-x: auto; scrollbar-width: none; margin-bottom: 10px; }
.active-lives-banner::-webkit-scrollbar { display: none; }
.live-item { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px; border-radius: 16px; min-width: 70px; cursor: pointer; }
.live-avatar-ring { position: relative; padding: 3px; border-radius: 50%; background: linear-gradient(45deg, #ff2442, #ffeb3b); display: flex; justify-content: center; align-items: center; }
.live-avatar { width: 44px; height: 44px; border-radius: 50%; background-size: cover; background-position: center; border: 2px solid white; background-color: #333; }
.live-badge { position: absolute; bottom: -4px; left: 50%; transform: translateX(-50%); background: #ff2442; color: white; font-size: 9px; font-weight: bold; padding: 2px 6px; border-radius: 8px; border: 1px solid white; white-space: nowrap; }
.live-name { font-size: 12px; color: var(--text-primary); font-weight: bold; width: 60px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.header-flex-spacer {
  flex: 1;
  transition: flex 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.header-transition {
  transition: all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
  overflow: hidden;
  white-space: nowrap;
  transform-origin: center;
}
.header-hidden {
  width: 0 !important;
  opacity: 0 !important;
  padding: 0 !important;
  margin: 0 !important;
  transform: scale(0.6);
  pointer-events: none;
  border: none !important;
  flex: 0 !important;
}
.glass-element {
  pointer-events: auto;
}
.bounce-active {
  transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s;
  cursor: pointer;
}
.bounce-active:active {
  transform: scale(1.15) !important;
}
.dark-glass {
  color: white !important;
}
.search-pill {
  display: flex;
  align-items: center;
  border-radius: 22px;
  height: 44px;
  width: 44px;
  justify-content: center;
  transition: all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
  overflow: hidden;
  flex-shrink: 0;
}
.search-pill.expanded {
  width: 100%;
  flex: 1;
  justify-content: flex-start;
  padding: 0 15px;
  gap: 8px;
  background: rgba(255,255,255, 0.8) !important;
}
.search-pill input {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  font-size: 15px;
  color: var(--text-primary);
}
.cancel-search {
  font-size: 14px;
  font-weight: bold;
  color: var(--theme-color, #007aff);
  cursor: pointer;
  flex-shrink: 0;
  padding: 5px;
}
.header-circle-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  -webkit-app-region: no-drag !important;
  pointer-events: auto !important;
  cursor: pointer !important;
}
.header-title-pill {
  padding: 0 20px;
  border-radius: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  font-weight: bold;
  font-size: 16px;
}
.scroll-area {
  flex: 1;
  z-index: 10;
  overflow-y: auto;
  overflow-x: hidden !important;
  touch-action: pan-y;
  overscroll-behavior-x: none;
  overscroll-behavior-y: contain;
  -webkit-overflow-scrolling: touch;
  padding-top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 8px);
  width: 100%;
  max-width: 100%;
  display: block;
  background: transparent;
  contain: layout style;
}
/* 根治进入二级页返回后移动端/Safari 右侧覆盖滚动条因合成层变化持续闪烁 */
@media (max-width: 768px) {
  .scroll-area {
    scrollbar-width: none;
  }
  .scroll-area::-webkit-scrollbar {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
  }
}
.waterfall-layout {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  padding: 0 6px;
  align-items: flex-start;
  width: 100%;
  max-width: 100%;
  overflow-x: hidden;
  box-sizing: border-box;
}
.waterfall-column {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
/* 电脑端三栏瀑布流精细润色：参考小红书极克制微圆角与高信息密度 */
.waterfall-layout.desktop-three-cols {
  gap: 14px;
  padding: 8px 18px 0;
}
.waterfall-layout.desktop-three-cols .waterfall-column {
  flex: 1;
  min-width: 0;
  width: auto;
}
.waterfall-layout.desktop-three-cols .xhs-card {
  margin-bottom: 14px;
  border-radius: 6px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
  transition: transform 0.22s ease, box-shadow 0.22s ease;
}
.waterfall-layout.desktop-three-cols .xhs-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.09);
}
.load-more-indicator {
  text-align: center;
  padding: 20px 0 40px;
  color: #888;
  font-size: 13px;
  display: flex;
  justify-content: center;
  align-items: center;
}
.loading-spinner {
  width: 16px; height: 16px;
  border: 2px solid #ccc; border-top-color: #ff2442;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.xhs-card {
  break-inside: avoid;
  margin-bottom: 6px;
  background: var(--card-bg, #fff);
  border-radius: 4px;
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(0,0,0,0.04);
  display: flex;
  flex-direction: column;
  border: 1px solid rgba(0,0,0,0.045);
  cursor: pointer;
  transition: opacity 0.14s ease;
}
.xhs-card:active {
  opacity: 0.9;
}
.card-cover {
  position: relative;
  width: 100%;
  height: auto;
  background: #f0f0f0;
}
.cover-media {
  width: 100%;
  height: auto;
  max-height: 80vh;
  object-fit: contain;
  display: block;
}
.fake-cover, .doc-cover {
  width: 100%;
  height: 180px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
  text-align: center;
}
.doc-name {
  font-size: 14px;
  font-weight: bold;
  color: white;
  margin-top: 10px;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.fake-text {
  font-size: 18px;
  font-weight: bold;
  color: white;
  text-shadow: 0 2px 4px rgba(0,0,0,0.3);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  overflow: hidden;
}
.video-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  background: rgba(0,0,0,0.5);
  border-radius: 50%;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.card-body {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.card-title {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.card-author {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow: hidden;
  flex: 1;
}
.c-avatar {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #1890ff;
  background-size: cover;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: white;
}
.c-name {
  font-size: 12px;
  color: var(--text-secondary, #666);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.card-like {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-secondary, #666);
  font-weight: 500;
}
.search-results-list {
  padding: 0 15px;
}
.s-msg-item {
  display: flex;
  gap: 12px;
  padding: 15px;
  background: var(--card-bg);
  border-radius: 12px;
  margin-bottom: 10px;
}
.s-msg-avatar {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  background: #1890ff;
  background-size: cover;
  flex-shrink: 0;
}
.s-msg-info {
  flex: 1;
  overflow: hidden;
}
.s-msg-name {
  font-size: 15px;
  font-weight: bold;
  color: var(--text-primary);
}
.s-msg-content {
  font-size: 14px;
  color: var(--text-secondary);
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.empty-state { text-align: center; color: #999; margin-top: 50px; font-size: 0.95rem; }

.red-dot { position: absolute; top: 6px; right: 6px; width: 8px; height: 8px; background: #ff2442; border-radius: 50%; box-shadow: 0 0 4px rgba(255, 36, 66, 0.5); }
.red-dot-inline { display: inline-block; width: 6px; height: 6px; background: #ff2442; border-radius: 50%; margin-left: 6px; vertical-align: middle; }

/* 底部安全区 */
.slide-left-enter-active, .slide-left-leave-active {
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.slide-left-enter-from, .slide-left-leave-to {
  transform: translateX(100%);
}
.xhs-detail-overlay {
  position: fixed;
  inset: 0;
  z-index: 200000;
  display: flex;
  flex-direction: column;
  background-color: rgba(var(--theme-rgb), 1);
  overflow: hidden;
}
.immersive-bg {
  background-color: #000 !important;
}
.tg-header-container {
  position: absolute;
  top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px);
  left: 15px;
  right: 15px;
  display: flex;
  gap: 10px;
  z-index: 200001;
  pointer-events: none;
}
.tg-right-capsule {
  display: flex;
  align-items: center;
  padding: 4px 4px 4px 14px;
  border-radius: 26px;
  gap: 10px;
  pointer-events: auto;
  cursor: pointer;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  will-change: translate, scale;
}
.tg-text-info {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
}
.tg-name {
  font-size: 15px;
  font-weight: 600;
}
.tg-line-bottom {
  font-size: 11px;
  display: flex;
  align-items: center;
  white-space: nowrap;
}
.online-dot-small {
  width: 6px;
  height: 6px;
  background: #07c160;
  border-radius: 50%;
  display: inline-block;
  margin-right: 4px;
}
.tg-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background-color: #07c160;
  background-size: cover;
  background-position: center;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: bold;
}
.immersive-wrapper {
  height: 100%;
  width: 100%;
  position: relative;
}
.immersive-current-slide {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.immersive-neighbor-slide {
  position: absolute;
  left: 0;
  width: 100%;
  height: 100%;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  pointer-events: none;
}
.immersive-neighbor-slide.is-prev {
  top: -100%;
}
.immersive-neighbor-slide.is-next {
  top: 100%;
}
.neighbor-cover-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.neighbor-doc-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 36px;
  text-align: center;
}
.neighbor-doc-title {
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
}
.immersive-media-box {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.immersive-media-box video, .immersive-media-box iframe:not(.office-hd-iframe) {
  max-width: 100%;
  max-height: 100%;
  width: 100%;
  height: 100%;
  object-fit: contain;
  border: none;
}
.immersive-media-box iframe.office-hd-iframe {
  max-width: none !important;
  max-height: none !important;
  border: none;
  display: block;
}
.immersive-sidebar {
  position: absolute;
  right: 11px;
  bottom: 66px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: center;
  z-index: 10;
  padding-bottom: env(safe-area-inset-bottom, 16px);
}
.side-avatar {
  width: 31px;
  height: 31px;
  border-radius: 50%;
  border: 1.5px solid white;
  background-size: cover;
  background-color: #1890ff;
  display: flex;
  justify-content: center;
  align-items: center;
  color: white;
  font-size: 13px;
  font-weight: 700;
  margin-bottom: 2px;
}
.side-action {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  color: white;
  font-size: 10px;
  font-weight: 600;
  text-shadow: 0 1px 2px rgba(0,0,0,0.5);
}
.pure-fullscreen-exit-btn {
  position: absolute;
  right: 16px;
  bottom: calc(20px + env(safe-area-inset-bottom, 0px));
  z-index: 40;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border-radius: 999px;
  border: 0.5px solid rgba(255, 255, 255, 0.36);
  background: rgba(18, 20, 26, 0.56);
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.32);
}
.immersive-bottom-info {
  position: absolute;
  left: 15px;
  bottom: 30px;
  width: calc(100% - 80px);
  color: #fff;
  z-index: 10;
  text-shadow: 0 1px 2px rgba(0,0,0,0.5);
  padding-bottom: env(safe-area-inset-bottom, 20px);
}
.i-name {
  font-size: 16px;
  font-weight: bold;
  margin-bottom: 8px;
}
.i-content {
  font-size: 14px;
  line-height: 1.5;
  margin-bottom: 8px;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
}
.i-time {
  font-size: 12px;
  opacity: 0.8;
}
.comment-sheet-overlay {
  position: absolute;
  inset: 0;
  z-index: 200005;
  display: flex;
  align-items: flex-end;
  background: rgba(0,0,0,0.1);
}
.comment-sheet {
  width: 100%;
  height: 65vh;
  border-radius: 20px 20px 0 0;
  display: flex;
  flex-direction: column;
  background-color: rgba(var(--theme-rgb), 1);
  position: relative;
}
.sheet-drag-bar {
  width: 100%;
  display: flex;
  justify-content: center;
  padding: 12px 0;
}
.bar-line {
  width: 40px;
  height: 5px;
  background: #ccc;
  border-radius: 3px;
}
.sheet-title {
  text-align: center;
  font-size: 14px;
  font-weight: bold;
  padding-bottom: 15px;
  border-bottom: 0.5px solid rgba(0,0,0,0.05);
  color: var(--text-primary);
}
.sheet-comments-list {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  padding-bottom: 100px;
  -webkit-overflow-scrolling: touch;
}
.sheet-input-box {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 10px 15px;
  padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px));
  border-top: 0.5px solid rgba(0,0,0,0.05);
  z-index: 10;
}
.detail-scroll-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  height: 100%;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 120px;
}
.snap-carousel {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scroll-behavior: smooth;
  width: 100%;
  background: #000;
}
.snap-carousel::-webkit-scrollbar {
  display: none;
}
.snap-slide {
  flex: 0 0 100%;
  width: 100%;
  min-height: 44vh;
  scroll-snap-align: start;
  display: flex;
  justify-content: center;
  align-items: center;
  background: #000;
  overflow: hidden;
}
.carousel-media {
  width: 100%;
  max-height: 70vh;
  object-fit: contain;
}
.carousel-thumb-bg {
  position: relative;
  z-index: 1;
}
.carousel-hd-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  max-height: 70vh;
  object-fit: contain;
  z-index: 2;
  opacity: 0;
  transition: opacity 0.18s ease-out;
}
.carousel-hd-img.is-loaded {
  opacity: 1;
}
.fake-cover-large {
  width: 100%;
  height: 60vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
  text-align: center;
}
.fake-text-large {
  font-size: 28px;
  font-weight: bold;
  color: white;
  text-shadow: 0 4px 8px rgba(0,0,0,0.3);
}
.detail-content-box {
  padding: 20px;
}
.d-text {
  font-size: 16px;
  line-height: 1.6;
  margin-bottom: 12px;
  white-space: pre-wrap;
}
.d-time-loc {
  font-size: 12px;
  color: var(--text-secondary, #999);
}
.emoji-reactions-box {
  display: flex;
  justify-content: center;
  gap: 25px;
  overflow-x: auto;
  padding: 15px 20px;
  margin-bottom: 10px;
  scrollbar-width: none;
  width: 100%;
}
.emoji-reactions-box::-webkit-scrollbar {
  display: none;
}
.reaction-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 0;
  flex-shrink: 0;
  background: transparent !important;
  border: none;
}
.reaction-btn img {
  width: 44px;
  height: 44px;
}
.r-count {
  font-size: 12px;
  font-weight: bold;
  color: var(--text-secondary, #666);
}
.detail-interaction-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 20px 20px 20px;
  width: 100%;
  overflow: hidden;
}
.custom-input-bounce {
  flex: 1;
  height: 44px;
  border-radius: 22px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.custom-input-bounce input {
  width: 100%;
  border: none;
  background: transparent;
  outline: none;
  font-size: 15px;
  color: var(--text-primary);
}
.send-btn {
  background: var(--theme-color, #ff2442);
  color: white;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.custom-input-bounce:active {
  transform: scale(1.02);
  background: rgba(255,255,255, 0.8) !important;
}
.custom-input-bounce:active ~ .row-tools {
  transform: translateX(6px);
  opacity: 0.8;
}
.focused-mode {
  background: rgba(255,255,255, 0.8) !important;
}
.row-tools {
  display: flex;
  gap: 10px;
  transition: all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
  width: 98px;
  transform-origin: right center;
  overflow: visible;
}
.hide-tools {
  width: 0;
  opacity: 0;
  transform: scale(0.5);
  pointer-events: none;
  margin-left: -10px;
}
.mini-action {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
}
.comments-section {
  padding: 20px;
}
.c-section-header {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
}
.c-section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary, #666);
  margin: 0;
  display: flex;
  align-items: center;
}
.c-row {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}
.c-row-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #1890ff;
  background-size: cover;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: bold;
}
.c-row-main {
  flex: 1;
  border-bottom: 0.5px solid rgba(0,0,0,0.05);
  padding-bottom: 15px;
}
.c-row-name {
  font-size: 13px;
  color: var(--text-secondary, #666);
  font-weight: bold;
  margin-bottom: 4px;
}
.c-row-text {
  font-size: 15px;
  line-height: 1.5;
  margin-bottom: 8px;
  word-break: break-all;
}
.c-row-meta {
  font-size: 12px;
  color: #999;
  display: flex;
  gap: 10px;
  align-items: center;
}
.c-reply-btn {
  font-weight: bold;
  color: var(--text-primary, #333);
  padding: 4px 10px;
  background: rgba(0,0,0,0.05);
  border-radius: 12px;
}
.c-row-like {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  font-weight: bold;
  color: #999;
  padding-top: 5px;
}
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45) !important;
  backdrop-filter: blur(12px) !important;
  -webkit-backdrop-filter: blur(12px) !important;
  z-index: 300000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

@media (min-width: 769px) {
  .modal-overlay,
  .my-profile-desktop-card .modal-overlay,
  .xhs-discover-container .modal-overlay {
    position: absolute !important;
    inset: 0 !important;
    border-radius: 12px !important;
    overflow: hidden !important;
  }
}

.back-btn-clickable {
  -webkit-app-region: no-drag !important;
  pointer-events: auto !important;
  cursor: pointer !important;
  position: relative !important;
  z-index: 300005 !important;
}
/* 参考我的页面(MyCenter)纯色背景与虚化底层规范 */
.custom-modal-card {
  width: 90%;
  max-width: 500px;
  height: 80%;
  max-height: 800px;
  background: #ffffff !important;
  border-radius: 24px;
  border: 1px solid rgba(0, 0, 0, 0.06);
  box-shadow: 0 16px 50px rgba(0, 0, 0, 0.25);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

:global([data-theme="dark"]) .custom-modal-card {
  background: #1e1e1e !important;
  border-color: rgba(255, 255, 255, 0.08);
  color: #f0f0f0;
}

.modal-header {
  padding: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
}

:global([data-theme="dark"]) .modal-header {
  border-bottom-color: rgba(255, 255, 255, 0.08);
}

.modal-header h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-primary, #333);
}

.close-btn {
  font-size: 20px;
  color: #888;
  cursor: pointer;
  padding: 5px;
  background: transparent !important;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: opacity 0.2s;
}

.close-btn:hover {
  opacity: 0.7;
}

:global([data-theme="dark"]) .close-btn {
  color: #bbb;
}

.modal-body-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
}

/* 开播设置卡片与控件 */
.live-setup-body {
  gap: 16px;
}
.live-host-preview {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  background: rgba(0, 0, 0, 0.03);
  border-radius: 16px;
  border: 1px solid rgba(0, 0, 0, 0.05);
}
:global([data-theme="dark"]) .live-host-preview {
  background: rgba(255, 255, 255, 0.05);
  border-color: rgba(255, 255, 255, 0.08);
}
.live-host-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: #07c160;
  background-size: cover;
  background-position: center;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: bold;
}
.live-host-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.live-host-name {
  font-size: 16px;
  font-weight: bold;
  color: var(--text-primary, #333);
}
.live-host-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #07c160;
  background: rgba(7, 193, 96, 0.1);
  padding: 2px 8px;
  border-radius: 10px;
  width: fit-content;
}
.live-setup-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.form-group-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.live-form-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary, #666);
}
.glass-input-full {
  width: 100%;
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(0, 0, 0, 0.03);
  color: var(--text-primary, #333);
  font-size: 14px;
  outline: none;
  box-sizing: border-box;
}
:global([data-theme="dark"]) .glass-input-full {
  background: rgba(255, 255, 255, 0.05);
  border-color: rgba(255, 255, 255, 0.1);
  color: #f0f0f0;
}
.hardware-check-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.check-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.02);
  border: 1px solid rgba(0, 0, 0, 0.04);
}
:global([data-theme="dark"]) .check-item {
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.06);
}
.check-left {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  color: var(--text-primary, #333);
}
.status-tag {
  font-size: 12px;
  padding: 3px 8px;
  border-radius: 8px;
  font-weight: 500;
}
.status-tag.ready {
  background: rgba(7, 193, 96, 0.15);
  color: #07c160;
}
.status-tag.active {
  background: rgba(24, 144, 255, 0.15);
  color: #1890ff;
}
.live-rule-tips {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
  color: var(--text-secondary, #888);
  line-height: 1.5;
  background: rgba(0, 0, 0, 0.02);
  padding: 10px 12px;
  border-radius: 10px;
}
.live-start-btn {
  background: linear-gradient(135deg, #07c160, #059649) !important;
}

.glass-textarea {
  width: 100%;
  height: 120px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: #f8f8f8 !important;
  border-radius: 14px;
  padding: 14px 16px;
  font-size: 15px;
  outline: none;
  resize: none;
  margin-bottom: 15px;
  color: var(--text-primary, #333);
  box-sizing: border-box;
  font-family: inherit;
  transition: border-color 0.2s, background 0.2s;
}

:global([data-theme="dark"]) .glass-textarea {
  background: #282828 !important;
  border-color: rgba(255, 255, 255, 0.1);
  color: #f0f0f0;
}

.glass-textarea:focus {
  border-color: var(--theme-color, #07c160);
  background: #ffffff !important;
}

.product-price-input-row {
  display: flex;
  align-items: center;
  background: #f8f8f8 !important;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 14px;
  padding: 4px 14px;
  margin-bottom: 16px;
}

:global([data-theme="dark"]) .product-price-input-row {
  background: #282828 !important;
  border-color: rgba(255, 255, 255, 0.1);
}

.price-symbol {
  font-size: 18px;
  font-weight: bold;
  color: #ff4d4f;
  margin-right: 6px;
}

.price-glass-input {
  flex: 1;
  border: none;
  background: transparent;
  padding: 10px 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  outline: none;
}

.modal-footer-actions {
  display: flex;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  background: rgba(0, 0, 0, 0.01);
}

:global([data-theme="dark"]) .modal-footer-actions {
  border-top-color: rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.02);
}

.action-btn {
  flex: 1;
  padding: 12px;
  border-radius: 12px;
  border: none;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}

.cancel-btn {
  background: rgba(0, 0, 0, 0.06);
  color: var(--text-primary);
}

:global([data-theme="dark"]) .cancel-btn {
  background: rgba(255, 255, 255, 0.08);
  color: #ddd;
}

.confirm-btn {
  background: var(--theme-color, #07c160);
  color: #fff;
  box-shadow: 0 4px 12px rgba(7, 193, 96, 0.25);
}

.disabled-btn {
  opacity: 0.5;
  cursor: not-allowed;
  box-shadow: none;
}
.upload-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 20px;
}
.preview-img-box, .upload-btn {
  width: 70px;
  height: 70px;
  border-radius: 10px;
  overflow: hidden;
  position: relative;
}
.media-fit {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.doc-preview-box {
  width: 100%;
  height: 100%;
  background: #007aff;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: bold;
  font-size: 14px;
}
.upload-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: #f8f8f8 !important;
  border: 1.5px dashed rgba(0, 0, 0, 0.15) !important;
  color: #888;
  border-radius: 12px;
}
:global([data-theme="dark"]) .upload-btn {
  background: #282828 !important;
  border-color: rgba(255, 255, 255, 0.15) !important;
  color: #aaa;
}
.remove-img {
  position: absolute;
  top: 4px;
  right: 4px;
  background: rgba(0,0,0,0.6);
  color: white;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  z-index: 10;
}
.prog-bar {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 4px;
  background: rgba(0,0,0,0.5);
}
.prog-fill {
  height: 100%;
  background: #07c160;
  transition: width 0.2s;
}
.modal-actions {
  display: flex;
  gap: 10px;
}
.publish-btn {
  flex: 1;
  padding: 12px 0;
  border-radius: 16px;
  font-weight: bold;
  text-align: center;
  font-size: 15px;
}
.publish-btn.confirm {
  background: var(--theme-color, #ff2442);
  color: white;
  border: none;
  transition: opacity 0.3s;
}
.disabled-btn {
  opacity: 0.5 !important;
  cursor: not-allowed !important;
  pointer-events: none;
}
.forward-card {
  width: 100%;
  max-width: 320px;
  border-radius: 20px;
  padding: 24px 20px 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  max-height: 70vh;
}
.friend-grid-select {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  overflow-y: auto;
  padding: 10px 5px;
}
.friend-select-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.s-avatar {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 20px;
  margin-bottom: 6px;
}
.s-name {
  font-size: 12px;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
  color: var(--text-primary);
}
.fade-up-enter-active, .fade-up-leave-active {
  transition: opacity 0.3s, transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.fade-up-enter-from, .fade-up-leave-to {
  opacity: 0;
  transform: translateY(20px);
}
:global([data-theme="dark"]) .xhs-card {
  background: rgba(40,40,40,0.8);
  border-color: rgba(255,255,255,0.05);
}
/* 文档首帧封面与文档角标样式 */
.doc-frame-cover {
  background: #ffffff;
  min-height: 140px;
  max-height: 360px;
  object-fit: cover;
  object-position: top center;
}
.doc-type-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #ffffff;
  background: rgba(15, 23, 42, 0.72);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
  z-index: 3;
}
.doc-type-badge.doc-pdf { background: rgba(220, 38, 38, 0.86); }
.doc-type-badge.doc-ppt { background: rgba(234, 88, 12, 0.88); }
.doc-type-badge.doc-word { background: rgba(37, 99, 235, 0.86); }
.doc-type-badge.doc-xls { background: rgba(22, 163, 74, 0.86); }

/* 二级页面（发表 / 直播）统一样式与丝滑入场动效 */
.xhs-subpage {
  z-index: 250000;
}
.subpage-slide-enter-active,
.subpage-slide-leave-active {
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease;
}
.subpage-slide-enter-from,
.subpage-slide-leave-to {
  transform: translate3d(100%, 0, 0);
  opacity: 0.96;
}
.subpage-top-submit {
  height: 38px !important;
  padding: 0 16px !important;
  font-size: 13px !important;
}
.subpage-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.subpage-count-meta {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary, #6b7280);
  font-variant-numeric: tabular-nums;
}
.subpage-upload-grid {
  display: grid !important;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 10px;
}
.subpage-preview-tile,
.subpage-upload-tile {
  width: 100% !important;
  height: auto !important;
  aspect-ratio: 1;
  border-radius: 8px !important;
  overflow: hidden;
  position: relative;
}
.subpage-upload-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary, #6b7280);
  background: rgba(15, 23, 42, 0.03);
  border: 1px dashed rgba(15, 23, 42, 0.16);
}
:global([data-theme="dark"]) .subpage-upload-tile {
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.16);
  color: rgba(255, 255, 255, 0.72);
}
.doc-preview-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
  background: #ffffff;
}
.doc-preview-name {
  font-size: 10px;
  margin-top: 4px;
  padding: 0 6px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.78;
}
.preview-doc-chip {
  position: absolute;
  left: 5px;
  bottom: 5px;
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 700;
  color: #fff;
  background: rgba(15, 23, 42, 0.74);
  z-index: 2;
}
.subpage-textarea {
  width: 100%;
  min-height: 156px;
  border: none;
  border-bottom: 1px solid var(--lg-subpage-border, rgba(15, 23, 42, 0.1));
  border-radius: 0;
  padding: 10px 2px;
  font-size: 16px;
  line-height: 1.65;
  resize: vertical;
  outline: none;
  background: transparent;
  color: var(--text-primary, #111827);
  font-family: inherit;
}
.subpage-textarea:focus {
  border-bottom-color: rgba(15, 23, 42, 0.3);
}
:global([data-theme="dark"]) .subpage-textarea {
  background: transparent;
  border-bottom-color: rgba(255, 255, 255, 0.12);
  color: #f9fafb;
}
.subpage-price-row {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--lg-subpage-border, rgba(15, 23, 42, 0.07));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.subpage-price-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #111827);
}
.subpage-price-input-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 10px;
  background: rgba(255, 36, 66, 0.06);
  border: 1px solid rgba(255, 36, 66, 0.22);
}
.subpage-price-input {
  width: 110px;
  border: none;
  background: transparent;
  outline: none;
  font-size: 16px;
  font-weight: 700;
  color: #ff2442;
  text-align: right;
}
.subpage-price-unit {
  font-size: 12px;
  font-weight: 600;
  color: #ff2442;
}
.live-subpage-host-card {
  display: flex;
  align-items: center;
  gap: 14px;
}
.subpage-line-input {
  width: 100%;
  height: 46px;
  padding: 0 2px;
  border: none;
  border-bottom: 1px solid var(--lg-subpage-border, rgba(15, 23, 42, 0.12));
  border-radius: 0;
  background: transparent;
  color: var(--text-primary, #111827);
  font-size: 16px;
  outline: none;
}
.subpage-line-input:focus {
  border-bottom-color: rgba(15, 23, 42, 0.32);
}
:global([data-theme="dark"]) .subpage-line-input {
  background: transparent;
  border-bottom-color: rgba(255, 255, 255, 0.14);
  color: #f9fafb;
}
.subpage-check-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
:global([data-theme="dark"]) .c-name,
:global([data-theme="dark"]) .card-like span,
:global([data-theme="dark"]) .c-row-name,
:global([data-theme="dark"]) .d-time-loc {
  color: #aaa;
}
:global([data-theme="dark"]) .c-reply-btn {
  background: rgba(255,255,255,0.1);
  color: #fff;
}
:global([data-theme="dark"]) .r-count {
  color: #ccc;
}
:global([data-theme="dark"]) .c-row-main {
  border-bottom-color: rgba(255,255,255,0.05);
}
:global([data-theme="dark"]) .publish-box textarea {
  background: rgba(255,255,255,0.05);
  color: #fff;
}
:global([data-theme="dark"]) .upload-btn {
  background: rgba(255,255,255,0.05);
  border-color: rgba(255,255,255,0.2);
}
.toast-message {
  z-index: 999999 !important;
}

/* 新增：视频加载失败与封面兜底的样式 */
.video-failed-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: #fff;
  gap: 8px;
  background: rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(5px);
}
.video-failed-placeholder .error-icon {
  font-size: 24px;
}
.video-failed-placeholder .error-text {
  font-size: 11px;
  opacity: 0.8;
  font-weight: bold;
}

.video-error-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 10;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(15px);
  -webkit-backdrop-filter: blur(15px);
  color: #fff;
  gap: 12px;
  padding: 20px;
}
.v-error-icon {
  font-size: 36px;
}
.v-error-text {
  font-size: 14px;
  opacity: 0.85;
  text-align: center;
}
.v-retry-btn {
  font-size: 13px;
  background: var(--theme-color, #07c160);
  color: #fff;
  padding: 8px 24px;
  border-radius: 20px;
  font-weight: bold;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(7, 193, 96, 0.4);
  transition: transform 0.2s, background-color 0.2s;
}
.v-retry-btn:active {
  transform: scale(0.95);
  background: #06ad56;
}
.dynamic-island-wrapper {
  position: relative;
  width: 44px;
  height: 44px;
  z-index: 1000;
}
.dynamic-island {
  position: absolute;
  top: 0; right: 0;
  width: 44px; height: 44px;
  border-radius: 22px;
  display: flex; align-items: center; justify-content: center;
  flex-direction: column;
  transition: all 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
  overflow: hidden;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.85); 
  box-shadow: 0 4px 20px rgba(0,0,0,0.1);
  backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
}
:global([data-theme="dark"]) .dynamic-island {
  background: rgba(40,40,40,0.85);
}
.dynamic-island.expanded {
  width: 156px;
  height: auto;
  border-radius: 20px;
  top: -4px; right: -4px;
  justify-content: flex-start;
  padding: 6px 0;
}
.island-menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 16px;
  font-size: 14px;
  font-weight: 500;
  text-align: left;
  transition: background 0.2s, transform 0.2s;
  opacity: 0;
  animation: fadeInIsland 0.3s forwards;
  animation-delay: 0.1s;
  user-select: none;
  cursor: pointer;
  box-sizing: border-box;
}
.island-menu-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  opacity: 0.85;
}
.island-menu-item.hovered, .island-menu-item:active {
  background: rgba(0,0,0,0.08);
  transform: scale(0.98);
}
:global([data-theme="dark"]) .island-menu-item.hovered { background: rgba(255,255,255,0.1); }
.cancel-item {
  color: #ff2442;
  border-top: 1px solid rgba(0,0,0,0.06);
  margin-top: 2px;
}
:global([data-theme="dark"]) .cancel-item {
  border-top-color: rgba(255,255,255,0.08);
}
@keyframes fadeInIsland {
  to { opacity: 1; }
}

/* 3.0 沉浸式视频进度条、暂停图标与桌面切换控制 */
.video-center-pause-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 70px;
  height: 70px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1.5px solid rgba(255, 255, 255, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  padding-left: 4px;
  z-index: 5;
  pointer-events: none;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.4);
}
.video-buffer-pill {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 6px 14px;
  border-radius: 16px;
  background: rgba(0, 0, 0, 0.65);
  color: #fff;
  font-size: 12px;
  z-index: 6;
  pointer-events: none;
}
.video-seekbar-container {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: calc(10px + env(safe-area-inset-bottom, 0px));
  z-index: 20;
  padding: 10px 0 4px;
  cursor: pointer;
  user-select: none;
  touch-action: none;
}
.seekbar-track {
  position: relative;
  width: 100%;
  height: 3px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.28);
  transition: height 0.15s ease;
}
.video-seekbar-container:hover .seekbar-track,
.video-seekbar-container.is-seeking .seekbar-track {
  height: 6px;
}
.seekbar-buffered {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  background: rgba(255, 255, 255, 0.45);
  border-radius: 3px;
  pointer-events: none;
}
.seekbar-fill {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  background: #ffffff;
  border-radius: 3px;
  pointer-events: none;
}
.seekbar-thumb {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #ffffff;
  transform: translate(-50%, -50%) scale(0.7);
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.5);
  transition: transform 0.15s ease;
  pointer-events: none;
}
.video-seekbar-container:hover .seekbar-thumb,
.video-seekbar-container.is-seeking .seekbar-thumb {
  transform: translate(-50%, -50%) scale(1.25);
}
.seekbar-time-row {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.78);
  margin-top: 6px;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
}
.seek-time-preview-bubble {
  position: absolute;
  left: 50%;
  bottom: 92px;
  transform: translateX(-50%);
  padding: 8px 18px;
  border-radius: 24px;
  background: rgba(20, 20, 22, 0.8);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.25);
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  z-index: 25;
  pointer-events: none;
  display: flex;
  align-items: center;
  gap: 6px;
}
.seek-slash, .seek-total {
  opacity: 0.6;
  font-size: 15px;
  font-weight: 500;
}
.rate-badge-circle {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  border: 1.2px solid rgba(255, 255, 255, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  font-weight: 700;
  color: #fff;
}
.desktop-video-switchers {
  display: none;
}
@media (min-width: 769px) {
  .desktop-video-switchers {
    position: absolute;
    right: 20px;
    top: 44%;
    transform: translateY(-50%);
    display: flex;
    flex-direction: column;
    gap: 12px;
    z-index: 15;
  }
  .switch-circle-btn {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.16);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(255, 255, 255, 0.35);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
  }
  .switch-circle-btn:hover {
    background: rgba(255, 255, 255, 0.28);
  }
}

.side-switch-action.is-disabled {
  opacity: 0.35;
}
.side-switch-circle {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(20px) saturate(200%);
  -webkit-backdrop-filter: blur(20px) saturate(200%);
  border: 0.5px solid rgba(255, 255, 255, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.24);
}

/* 合并发布弹窗：动态/闲置 iOS 分段滑块样式 */
.publish-merged-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.publish-mode-switch {
  position: relative;
  display: flex;
  align-items: center;
  width: 196px;
  height: 36px;
  padding: 3px;
  border-radius: 18px;
  background: rgba(120, 120, 128, 0.14);
  user-select: none;
}
.publish-mode-slider {
  position: absolute;
  top: 3px;
  left: 3px;
  width: calc(50% - 3px);
  height: calc(100% - 6px);
  border-radius: 15px;
  background: #ffffff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
  z-index: 1;
}
.publish-mode-slider.is-product {
  transform: translateX(100%);
}
:global([data-theme="dark"]) .publish-mode-slider {
  background: rgba(255, 255, 255, 0.2);
}
.publish-mode-tab {
  flex: 1;
  position: relative;
  z-index: 2;
  height: 100%;
  border: none;
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary, #666);
  cursor: pointer;
  transition: color 0.2s;
}
.publish-mode-tab.active {
  color: var(--text-primary, #111);
}
.price-expand-enter-active, .price-expand-leave-active {
  transition: all 0.22s ease;
  overflow: hidden;
}
.price-expand-enter-from, .price-expand-leave-to {
  opacity: 0;
  max-height: 0;
  margin-top: 0;
  margin-bottom: 0;
}

/* 小红书分享右侧滑出三级页面样式（与发起群聊统一视觉规范） */
.xhs-share-subpage {
  z-index: 200020;
}
.share-subpage-container {
  max-width: 580px;
}
.share-friends-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.share-selected-count {
  font-size: 12px;
  font-weight: 600;
  color: var(--theme-color, #1d8cf8);
}
.share-friends-empty {
  padding: 36px 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary, #8e8e93);
}
.share-friend-list {
  display: flex;
  flex-direction: column;
}
.share-friend-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 4px;
  border-bottom: 1px solid rgba(15, 23, 42, 0.06);
  cursor: pointer;
  user-select: none;
  transition: opacity 0.16s ease;
}
:global([data-theme="dark"]) .share-friend-row {
  border-bottom-color: rgba(255, 255, 255, 0.08);
}
.share-friend-row:active {
  opacity: 0.72;
}
.share-friend-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background-size: cover;
  background-position: center;
  color: #ffffff;
  font-size: 17px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.share-friend-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.share-friend-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #111827);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
:global([data-theme="dark"]) .share-friend-name {
  color: #f9fafb;
}
.share-friend-id {
  font-size: 12px;
  color: var(--text-secondary, #8e8e93);
}
.share-friend-check {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1.8px solid rgba(15, 23, 42, 0.22);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  flex-shrink: 0;
  transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1);
}
:global([data-theme="dark"]) .share-friend-check {
  border-color: rgba(255, 255, 255, 0.28);
}
.share-friend-check.checked {
  background: var(--theme-color, #07c160);
  border-color: var(--theme-color, #07c160);
  transform: scale(1.08);
}
.xhs-share-link-card {
  background: rgba(255, 255, 255, 0.85);
  border-radius: 18px;
  padding: 14px 16px;
  border: 0.5px solid rgba(15, 23, 42, 0.08);
}
:global([data-theme="dark"]) .xhs-share-link-card {
  background: rgba(28, 28, 30, 0.9);
  border-color: rgba(255, 255, 255, 0.1);
}
.xhs-gen-link-btn {
  width: 100%;
  border: none;
  border-radius: 12px;
  padding: 11px 14px;
  background: #007aff;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.xhs-link-url {
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(0, 122, 255, 0.08);
  color: #007aff;
  font-size: 12px;
  word-break: break-all;
  margin-bottom: 10px;
}
.xhs-ext-share-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.xhs-ext-btn {
  border: none;
  border-radius: 12px;
  padding: 9px 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  background: rgba(120, 120, 128, 0.14);
  color: var(--text-primary, #111827);
}
.xhs-ext-btn.is-system { background: #007aff; color: #ffffff; }
.xhs-ext-btn.is-wechat { background: #07c160; color: #ffffff; }
.xhs-ext-btn.is-qq { background: #12b7f5; color: #ffffff; }

/* 小红书 PDF 顶部菜单按钮与下拉玻璃面板 */
.xhs-pdf-menu-anchor {
  position: relative;
  display: inline-flex;
  align-items: center;
  z-index: 90;
}
.xhs-pdf-menu-backdrop {
  position: fixed;
  inset: 0;
  z-index: 88;
  background: transparent;
}
.xhs-pdf-dropdown-menu {
  position: absolute;
  top: calc(100% + 10px);
  right: 10px;
  width: 236px;
  padding: 8px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 0.5px solid rgba(15, 23, 42, 0.1);
  box-shadow: 0 14px 36px rgba(15, 23, 42, 0.16);
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 95;
  color: #111827;
}
:global([data-theme="dark"]) .xhs-pdf-dropdown-menu {
  background: rgba(30, 34, 44, 0.94);
  border-color: rgba(255, 255, 255, 0.14);
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.5);
  color: #f3f4f6;
}
.xhs-pdf-menu-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: #6b7280;
  border-bottom: 0.5px solid rgba(15, 23, 42, 0.08);
  margin-bottom: 4px;
}
:global([data-theme="dark"]) .xhs-pdf-menu-meta {
  color: #9ca3af;
  border-bottom-color: rgba(255, 255, 255, 0.1);
}
.xhs-pdf-menu-zoom {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.xhs-pdf-menu-zoom button {
  border: none;
  background: rgba(15, 23, 42, 0.06);
  color: inherit;
  min-width: 24px;
  height: 24px;
  border-radius: 7px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  padding: 0 5px;
}
.xhs-pdf-menu-zoom button.zoom-pct {
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
:global([data-theme="dark"]) .xhs-pdf-menu-zoom button {
  background: rgba(255, 255, 255, 0.1);
}
.xhs-pdf-menu-item {
  width: 100%;
  border: none;
  background: transparent;
  color: inherit;
  padding: 10px 11px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  text-align: left;
  transition: background 0.14s ease;
}
.xhs-pdf-menu-item:hover,
.xhs-pdf-menu-item:active {
  background: rgba(15, 23, 42, 0.06);
}
:global([data-theme="dark"]) .xhs-pdf-menu-item:hover,
:global([data-theme="dark"]) .xhs-pdf-menu-item:active {
  background: rgba(255, 255, 255, 0.08);
}
.xhs-pdf-menu-sub {
  font-size: 11px;
  font-weight: 500;
  opacity: 0.58;
}
.xhs-pdf-menu-divider {
  height: 0.5px;
  background: rgba(15, 23, 42, 0.08);
  margin: 4px 6px;
}
:global([data-theme="dark"]) .xhs-pdf-menu-divider {
  background: rgba(255, 255, 255, 0.12);
}
.xhs-pdf-menu-item.is-danger {
  color: #ef4444;
}
.xhs-menu-pop-enter-active,
.xhs-menu-pop-leave-active {
  transition: opacity 0.18s ease, transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: top right;
}
.xhs-menu-pop-enter-from,
.xhs-menu-pop-leave-to {
  opacity: 0;
  transform: scale(0.9) translateY(-6px);
}
</style>