<template>
  <div class="tg-profile-container"
       ref="profileRootRef"
       :style="[{ transform: isTab ? 'none' : swipeTransform, transition: swipeTransition }, glassThemeStyle]"
       @touchstart="onSwipeStart" @touchmove="onSwipeMove" @touchend="onSwipeEnd">
       
    <div class="tg-hero-bg" :style="heroBgStyle"></div>

    <div class="tg-header">
      <div style="flex: 1;"></div>
      
      <template v-if="isMe">
         <div v-if="isEditing" style="margin-right: 10px; pointer-events: auto;">
            <NativeGlassButton size="md" label="换背景" @click="triggerUpload('bg_image')" />
            <input type="file" ref="bgInput" accept="image/*" style="display:none" @change="e => handleImgUpload(e, 'bg_image')" />
         </div>
         <div style="pointer-events: auto;">
            <NativeGlassButton size="md" icon-name="settings" label="设置" @click="showSettingsModal = true" />
         </div>
      </template>
    </div>

    <div class="tg-scroll-body" v-if="userInfo" @scroll.passive="handleScrollEffect">
      
      <div class="tg-hero-section anim-item">
        <div class="tg-avatar-wrapper">
           <div class="tg-avatar-large bounce-active" @click="handleAvatarLike" :style="{ backgroundImage: `url(${getFileUrl(isEditing ? editForm.avatar : userInfo.avatar)})` }">
             <span v-if="!(isEditing ? editForm.avatar : userInfo.avatar)">{{ (userInfo.nickname||username)?.charAt(0)?.toUpperCase() || 'U' }}</span>
           </div>
           <div class="avatar-edit-badge bounce-active" v-if="isMe && isEditing" @click="triggerUpload('avatar')">
             <svg viewBox="0 0 24 24" width="16" height="16" stroke="white" stroke-width="2" fill="none"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
           </div>
           <input type="file" ref="avatarInput" accept="image/*" style="display:none" @change="e => handleImgUpload(e, 'avatar')" />
        </div>

        <template v-if="!isEditing">
           <h1 class="tg-nickname">{{ userInfo.remark ? `${userInfo.remark}(${userInfo.nickname || username})` : (userInfo.nickname || username) }}</h1>
        </template>
        <template v-else>
           <input type="text" v-model="editForm.nickname" class="edit-input-hero" placeholder="输入昵称" />
        </template>

        <p class="tg-username">@{{ username }}</p>
        <p class="tg-oomail" v-if="displayOoMail" @click.stop="copyOoMail" title="点击复制 oo邮箱地址">
          <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"></rect><polyline points="22,6 12,13 2,6"></polyline></svg>
          <span>{{ displayOoMail }}</span>
        </p>
        <p class="tg-status" :class="{ 'is-online': isOnline }">{{ isOnline ? '在线' : formatLastSeen(userInfo.last_seen) }}</p>
        
        <div v-if="isMe && !isEditing" style="margin-top: 10px;">
            <NativeGlassButton size="md" icon-name="edit" label="编辑个人资料" @click="handleEditBtn" />
        </div>
      </div>

      <div class="tg-action-row anim-item" v-if="!isMe">
         <template v-if="userInfo.isFriend">
            <div class="tg-action-btn glass-element bounce-active" @click="$emit('send-message', username)">
              <div class="action-icon"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.5" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg></div>
              <span>发消息</span>
            </div>
            <div class="tg-action-btn glass-element bounce-active" @click="initiateCall('trtc')">
              <div class="action-icon"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.5" fill="none"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg></div>
              <span>音视频</span>
            </div>
            <div class="tg-action-btn glass-element bounce-active" @click="openSearch">
              <div class="action-icon"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.5" fill="none"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg></div>
              <span>查找</span>
            </div>
            <div class="tg-action-btn glass-element bounce-active" @click="showGiftShop = true">
              <div class="action-icon">
                 <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round" style="color:#ffcc00;"><polyline points="20 12 20 22 4 22 4 12"></polyline><rect x="2" y="7" width="20" height="5"></rect><line x1="12" y1="22" x2="12" y2="7"></line><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"></path><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"></path></svg>
              </div>
              <span style="color:#ffcc00; font-weight: bold;">礼物</span>
            </div>
            <div class="tg-action-btn glass-element bounce-active" @click="showRemarkModal = true">
              <div class="action-icon"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.5" fill="none"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></div>
              <span>备注</span>
            </div>
            <div class="tg-action-btn glass-element bounce-active" @click="toggleDnd">
              <div class="action-icon">
                <svg v-if="userInfo.dnd" viewBox="0 0 24 24" width="22" height="22" stroke="#ffcc00" stroke-width="2.5" fill="none"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                <svg v-else viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.5" fill="none"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              </div>
              <span :style="{color: userInfo.dnd ? '#ffcc00' : 'inherit'}">勿扰</span>
            </div>
            <div class="tg-action-btn glass-element bounce-active" @click="deleteFriend">
              <div class="action-icon text-red"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.5" fill="none"><path d="M3 6h18"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></div>
              <span class="text-red">删除</span>
            </div>
         </template>
         <template v-else-if="isMiniProgramApp">
            <div class="tg-action-btn glass-element bounce-active big-action" @click="handleToggleCollectApp">
              <div class="action-icon" :style="{ color: isAppCollected ? '#ff9500' : 'var(--text-primary)' }">
                <svg viewBox="0 0 24 24" width="23" height="23" :fill="isAppCollected ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><polygon points="12 2.5 14.9 8.4 21.4 9.3 16.7 13.9 17.8 20.4 12 17.3 6.2 20.4 7.3 13.9 2.6 9.3 9.1 8.4 12 2.5"></polygon></svg>
              </div>
              <span style="font-size: 15px;">{{ isAppCollected ? '取消收藏' : '收藏' }}</span>
            </div>
            <div class="tg-action-btn glass-element bounce-active big-action" @click="handleOpenMiniApp">
              <div class="action-icon" style="color: #007aff;">
                <svg viewBox="0 0 24 24" width="23" height="23" stroke="currentColor" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
              </div>
              <span style="font-size: 15px; color: #007aff;">进入</span>
            </div>
         </template>
         <template v-else>
            <div class="tg-action-btn glass-element bounce-active big-action" @click="$emit('add-friend', username)">
              <div class="action-icon text-green"><svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2.5" fill="none"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><line x1="20" y1="8" x2="20" y2="14"></line><line x1="23" y1="11" x2="17" y2="11"></line></svg></div>
              <span class="text-green" style="font-size: 15px;">添加为好友</span>
            </div>
         </template>
      </div>
      
      <div class="tg-action-row anim-item" v-if="isMe && isEditing" style="gap: 12px; justify-content: center;">
         <NativeGlassButton size="md" label="取消" @click="cancelEdit" />
         <NativeGlassButton size="md" label="保存修改" @click="saveProfile" />
      </div>

      <div class="tg-info-card glass-element no-webgl-glass card-bounce-active anim-item">
        <div class="info-item">
          <span class="info-label">个性签名</span>
          <p class="info-value bio-text" v-if="!isEditing">{{ userInfo.signature || '这个人很懒，什么都没写' }}</p>
          <textarea v-else v-model="editForm.signature" class="edit-input-area" placeholder="介绍一下自己吧" @click.stop></textarea>
        </div>
      </div>

      <div class="tg-info-card glass-element no-webgl-glass card-bounce-active anim-item">
        <div class="info-row-group">
          <div class="info-item-mini">
            <span class="info-label">地区</span>
            <p class="info-value" v-if="!isEditing">{{ userInfo.location || '未知' }}</p>
            <div v-else class="loc-edit-wrapper" @click.stop>
               <input type="text" v-model="editForm.location" class="edit-input-line" placeholder="所在地区" />
               <span class="auto-loc-btn bounce-active" @click="autoDetectLocation" title="自动定位">📍</span>
            </div>
          </div>
          <div class="info-item-mini">
            <span class="info-label">性别</span>
            <p class="info-value" v-if="!isEditing">{{ userInfo.gender || '未知' }}</p>
            <select v-else v-model="editForm.gender" class="edit-input-line select-line" @click.stop>
              <option value="男">男</option><option value="女">女</option><option value="保密">保密</option>
            </select>
          </div>
          <div class="info-item-mini">
            <span class="info-label">年龄</span>
            <p class="info-value" v-if="!isEditing">{{ userInfo.age ? userInfo.age + ' 岁' : '未知' }}</p>
            <input v-else type="number" v-model="editForm.age" class="edit-input-line" placeholder="输入年龄" @click.stop />
          </div>
          <div class="info-item-mini">
            <span class="info-label">获赞</span>
            <p class="info-value" style="color: #ff9800; font-weight: bold;">
              {{ userInfo.pat_count || 0 }}
            </p>
          </div>
        </div>
      </div>

      <div class="tg-gift-wall tg-info-card glass-element no-webgl-glass card-bounce-active anim-item" v-if="groupedGifts.length > 0" @click="hasMoreGifts ? showFullGiftWall = true : null">
         <div class="tg-section-title-full" style="padding:0 0 12px 0;">
            <span>收到的礼物墙</span>
            <span class="view-all" v-if="hasMoreGifts">更多 ></span>
         </div>
         <div class="gift-wall-grid">
            <div class="g-wall-item" v-for="g in displayGifts" :key="g.id">
               <span class="g-icon">{{ g.icon }}</span>
               <span class="g-count" v-if="g.count > 1">x{{ g.count }}</span>
            </div>
         </div>
      </div>

      <div class="tg-media-section-full" v-if="recentMediaPhotos.length > 0">
        <div class="tg-section-title-full anim-item">
           <span>近期照片</span>
        </div>
        <div class="tg-media-grid">
          <div class="media-thumb bounce-active anim-item" v-for="(img, idx) in recentMediaPhotos" :key="idx"
               :style="{ backgroundImage: `url(${getFileUrl(img)})` }"
               @click.stop="previewImage = getFileUrl(img)">
          </div>
        </div>
      </div>
      
      <div class="tg-media-section-full" v-if="userMoments.length > 0" style="margin-top: 20px;">
        <div class="tg-section-title-full anim-item" style="padding-bottom: 15px;">
           <span>{{ isMe ? '我的发布' : 'Ta的发布' }}</span>
        </div>
        
        <div class="waterfall-grid">
            <div class="xhs-card bounce-active anim-item" v-for="moment in userMoments" :key="moment.id" @click="openMomentDetail(moment)">
              <div class="card-cover">
                 <img v-if="isImage(getFirstMedia(moment))" :src="getFileUrl(getFirstMedia(moment))" class="cover-media" loading="lazy" />
                 <div v-else-if="hasVideo(moment)" class="fake-cover video-cover" :style="getFakeGradient(moment.id)">
                    <div class="video-badge-center">
                       <svg viewBox="0 0 24 24" fill="white" width="32" height="32"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                    </div>
                    <span class="fake-text">{{ moment.content ? moment.content.substring(0, 24) : '视频动态' }}</span>
                 </div>
                 <div v-else-if="isDoc(getFirstMedia(moment))" class="doc-cover" :style="getFakeGradient(moment.id)">
                    <svg viewBox="0 0 24 24" fill="white" width="40" height="40"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    <span class="doc-name">{{ getFileName(getFirstMedia(moment)) }}</span>
                 </div>
                 <div v-else class="fake-cover" :style="getFakeGradient(moment.id)">
                    <span class="fake-text">{{ moment.content.substring(0, 30) }}...</span>
                 </div>
                 <div class="video-badge" v-if="hasVideo(moment)">
                    <svg viewBox="0 0 24 24" fill="white" width="16" height="16"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                 </div>
              </div>
              <div class="card-body">
                 <div class="card-title">{{ moment.content || (isDoc(getFirstMedia(moment)) ? '分享文档' : '分享动态') }}</div>
                 <div class="card-footer">
                    <div class="card-like">
                       <svg viewBox="0 0 24 24" :fill="hasLiked(moment) ? '#ff2442' : 'none'" :stroke="hasLiked(moment) ? '#ff2442' : 'currentColor'" stroke-width="2.5" width="14" height="14"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                       <span>{{ moment.likes.length || '赞' }}</span>
                    </div>
                 </div>
              </div>
            </div>
        </div>
      </div>

      <div style="height: 120px; width: 100%;"></div>
    </div>

    <Transition name="slide-left">
      <div class="xhs-detail-overlay custom-theme-bg" :class="{'immersive-bg': isImmersive}"
           v-if="activeMoment" 
           :style="{ transform: momentDetailTransform, transition: momentDetailTransition }"
           @touchstart="onMomentSwipeStart" @touchmove="onMomentSwipeMove" @touchend="onMomentSwipeEnd">
        
        <div class="tg-header-container" v-show="!isImmersive || !showCommentSheet">
          <div class="header-circle-btn glass-element bounce-active" @click="closeMomentDetail" :class="{'dark-glass': isImmersive}">
            <svg viewBox="0 0 24 24" :stroke="isImmersive ? '#fff' : 'currentColor'" stroke-width="2.5" fill="none" width="22" height="22"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </div>
        </div>

        <div class="immersive-wrapper" v-if="isImmersive">
             <div class="immersive-media-box">
                 <video v-if="hasVideo(activeMoment)" :src="getFileUrl(getFirstMedia(activeMoment))" loop autoplay playsinline></video>
                 <iframe v-else-if="isDoc(getFirstMedia(activeMoment))" :src="getDocPreviewUrl(getFirstMedia(activeMoment))" frameborder="0"></iframe>
             </div>
             
             <div class="immersive-sidebar" v-show="!showCommentSheet">
                 <div class="side-action bounce-active" @click.stop="toggleLike(activeMoment)">
                     <svg viewBox="0 0 24 24" :fill="hasLiked(activeMoment) ? '#ff2442' : 'none'" :stroke="hasLiked(activeMoment) ? '#ff2442' : '#fff'" stroke-width="2.5" width="28" height="28"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                     <span :style="{color: hasLiked(activeMoment) ? '#ff2442' : '#fff'}">{{ activeMoment.likes.length || '赞' }}</span>
                 </div>
                 <div class="side-action bounce-active" @click.stop="showCommentSheet = true">
                     <svg viewBox="0 0 24 24" stroke="#fff" stroke-width="2.5" fill="none" width="28" height="28"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                     <span>{{ getRealComments(activeMoment).length || '评论' }}</span>
                 </div>
             </div>

             <div class="immersive-bottom-info" v-show="!showCommentSheet">
                 <div class="i-name">@{{ activeMoment.nickname || activeMoment.username }}</div>
                 <div class="i-content">{{ activeMoment.content || '分享了文件' }}</div>
                 <div class="i-time">{{ formatTime(activeMoment.created_at) }}</div>
             </div>
        </div>

        <div class="detail-scroll-body" @click="replyTarget = null;" v-else>
           <div class="snap-carousel" v-if="getMedias(activeMoment).length > 0">
              <div class="snap-slide" v-for="(media, idx) in getMedias(activeMoment)" :key="idx">
                 <img :src="getFileUrl(media)" class="carousel-media" />
              </div>
           </div>
           <div class="snap-carousel" v-else>
              <div class="snap-slide fake-cover-large" :style="getFakeGradient(activeMoment.id)">
                 <span class="fake-text-large">{{ activeMoment.content }}</span>
              </div>
           </div>

           <div class="detail-content-box">
              <div class="d-text">{{ activeMoment.content }}</div>
              <div class="d-time-loc">{{ formatTime(activeMoment.created_at) }} · <span>{{ activeMoment.location || '未知属地' }}</span></div>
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
                    <div class="c-row-avatar bounce-active" :style="{ backgroundImage: `url(${getFileUrl(comment.avatar)})` }">
                       <span v-if="!comment.avatar">{{ comment.nickname?.charAt(0) || comment.username?.charAt(0) || 'U' }}</span>
                    </div>
                    <div class="c-row-main">
                       <div class="c-row-name">{{ comment.nickname || comment.username }}</div>
                       <div class="c-row-text">
                          <span v-if="comment.replyTo" style="color: #007aff;">回复 @{{ comment.replyToName }}：</span>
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
           </div>
           <div style="height: 50px;"></div>
        </div>

        <Transition name="slide-up">
            <div class="comment-sheet-overlay" v-if="showCommentSheet && isImmersive" @click.self="showCommentSheet = false">
                <div class="comment-sheet custom-theme-bg">
                    <div class="sheet-drag-bar"><div class="bar-line"></div></div>
                    <div class="sheet-title">共 {{ getRealComments(activeMoment).length }} 条评论</div>
                    <div class="sheet-comments-list">
                         <div class="c-row" v-for="comment in getRealComments(activeMoment)" :key="comment.id">
                            <div class="c-row-avatar bounce-active" :style="{ backgroundImage: `url(${getFileUrl(comment.avatar)})` }">
                               <span v-if="!comment.avatar">{{ comment.nickname?.charAt(0) || comment.username?.charAt(0) || 'U' }}</span>
                            </div>
                            <div class="c-row-main">
                               <div class="c-row-name">{{ comment.nickname || comment.username }}</div>
                               <div class="c-row-text">
                                  <span v-if="comment.replyTo" style="color: #007aff;">回复 @{{ comment.replyToName }}：</span>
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
                    <div class="sheet-input-box custom-theme-bg">
                        <div class="bottom-input-pill glass-element custom-input-bounce" style="width: 100%;">
                           <input type="text" v-model="commentText" :placeholder="replyTarget ? `回复 @${replyTarget.nickname || replyTarget.username}...` : '说点什么...'" 
                                  @keydown.enter.prevent="submitComment" ref="commentInputRef" />
                           <div class="send-btn bounce-active" v-if="commentText.trim()" @click.stop="submitComment">
                               <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" style="transform: rotate(45deg); margin-left:-2px; margin-top:2px;"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                           </div>
                       </div>
                    </div>
                </div>
            </div>
        </Transition>

      </div>
    </Transition>

    <Transition name="fade-up">
      <div class="search-overlay" v-if="showSearchModal" @click.self="closeSearchModal">
        <div class="floating-header" style="pointer-events: auto;">
           <LiquidSearchBar
             v-model="searchKeyword"
             placeholder="搜索聊天记录..."
             ref="searchInputRef"
             :autofocus="true"
             :closable="true"
             @input="handleChatSearch"
             @close="closeSearchModal"
           />
        </div>
        <div class="search-body custom-theme-bg" style="padding-top: 80px;" @click.self="closeSearchModal">
           <div v-if="!searchKeyword" class="empty-search">输入关键词快速查找与 {{ userInfo?.nickname }} 的聊天</div>
           <div v-else-if="searchResults.length === 0" class="empty-search">未找到包含“{{ searchKeyword }}”的消息</div>
           <div v-else class="search-results-list">
              <div class="s-msg-item bounce-active" v-for="msg in searchResults" :key="msg.id" @click="jumpToMsg(msg)">
                 <div class="s-msg-avatar" :style="{ backgroundImage: `url(${getFileUrl(msg.sender === currentUser ? currentUserInfo?.avatar : userInfo?.avatar)})` }"></div>
                 <div class="s-msg-info">
                    <div class="s-msg-top"><span class="s-msg-name">{{ msg.sender === currentUser ? '我' : (userInfo?.nickname || username) }}</span><span class="s-msg-time">{{ formatTime(msg.created_at) }}</span></div>
                    <div class="s-msg-content" v-html="highlightKeyword(msg.content)"></div>
                 </div>
              </div>
           </div>
        </div>
      </div>
    </Transition>

    <div class="sliding-overlay" :style="getOverlayStyle(showFullGiftWall, fullGiftTransform, fullGiftTransition)">
      <div class="floating-header" style="justify-content: center;">
        <NativeGlassButton size="md" :label="`${userInfo?.nickname || username} 的礼物墙`" />
      </div>
      <div class="overlay-scroll-area custom-theme-bg" style="padding-top: 80px;">
         <div class="gift-wall-grid" style="padding: 20px;">
            <div class="g-wall-item glass-element bounce-active" style="width:calc(25% - 8px); height:80px; font-size:36px; border-radius:16px;" v-for="g in groupedGifts" :key="g.id">
               <span class="g-icon">{{ g.icon }}</span>
               <span class="g-count" style="font-size:14px; bottom:2px; right:4px;" v-if="g.count > 1">x{{ g.count }}</span>
            </div>
         </div>
      </div>
    </div>

    <GiftShop :show="showGiftShop" :targetId="username" @close="showGiftShop = false" @send-gift="handleSendGift" />

    <SettingsPanel 
      :show="showSettingsModal" :settingsData="settingsForm" :userInfo="userInfo"
      :bgUploading="bgUploading" :bgUploadProgress="bgUploadProgress" :bgUploadSpeed="bgUploadSpeed"
      @close="showSettingsModal = false" @update-settings="saveSettings"
      @show-qr="showMyQrCode = true" @logout="$emit('logout')"
      @upload-bg="handleSettingsBgUpload" @restore-bg="restoreDefaultChatBg"
    />

    <Transition name="fade-up">
      <div class="qr-overlay" v-if="showMyQrCode" @click.self="showMyQrCode = false">
        <div class="qr-card bounce-in glass-element">
          <div class="qr-header-info">
            <div class="qr-avatar" :style="{ backgroundImage: `url(${getFileUrl(userInfo?.avatar)})` }"></div>
            <div class="qr-text-info">
              <span class="qr-name">{{ userInfo?.nickname || currentUser }}</span>
              <span class="qr-desc">{{ userInfo?.location || 'ooChat 用户' }}</span>
            </div>
          </div>
          <div class="qr-image-box">
             <qrcode-vue :value="`/invite?id=${currentUser}`" :size="220" level="H" class="qr-code-img" foreground="#111" background="#fff" />
             <div class="qr-center-logo" :style="{ backgroundImage: `url(${getFileUrl(userInfo?.avatar)})` }"></div>
          </div>
          <p class="qr-tip">扫一扫上面的二维码图案，加我为朋友</p>
        </div>
      </div>
    </Transition>

    <Transition name="fade-up">
      <div class="qr-overlay" v-if="showRemarkModal" @click.self="showRemarkModal = false" style="background: rgba(0,0,0,0.5);">
        <div class="remark-pill-bar bounce-in glass-element">
          <input type="text" v-model="remarkInput" placeholder="输入备注名" class="remark-pill-input" @keydown.enter="saveRemark" />
          <div class="remark-pill-btn bounce-active" @click="saveRemark">
            <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="3" fill="none" width="20" height="20"><polyline points="20 6 9 17 4 12"></polyline></svg>
          </div>
        </div>
      </div>
    </Transition>

    <div class="image-preview-overlay" v-if="previewImage" @click="previewImage = null">
      <img :src="previewImage" class="zoomed-image" @click.stop />
    </div>

    <!-- 头像与封面选图预览及原地 8 向自由裁剪弹窗 -->
    <ImageCropperModal
      :visible="cropperState.visible"
      :file="cropperState.file"
      :mode="cropperState.mode"
      :title="cropperState.title"
      :allowMultiple="false"
      @confirm="onCropConfirm"
      @cancel="onCropCancel"
    />

    <div class="toast-message" v-if="toastMsg">{{ toastMsg }}</div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch, computed, inject, nextTick } from 'vue';
import { registerBackHandler, unregisterBackHandler, isElementVisible } from '../utils/screenContext';
import { useRouter } from 'vue-router';
import { socket } from '../utils/socket';
import SettingsPanel from './SettingsPanel.vue';
import GiftShop from './GiftShop.vue';
import QrcodeVue from 'qrcode.vue';
import LiquidSearchBar from './LiquidSearchBar.vue';
import NativeGlassButton from './NativeGlassButton.vue';
import ImageCropperModal from './ImageCropperModal.vue';
import { fastUploadFile } from '../utils/fastUpload';
import { resolveMediaUrl } from '../utils/endpoint';

const props = defineProps({
  username: String,
  onlineUsersList: { type: Array, default: () => [] },
  isTab: { type: Boolean, default: false },
  collectedApps: { type: Array, default: () => [] }
});
const emit = defineEmits(['close', 'send-message', 'add-friend', 'logout', 'toggle-collect-app', 'open-chat']);

const isMiniProgramApp = computed(() => String(props.username || '').startsWith('app_'));
const isAppCollected = computed(() => Array.isArray(props.collectedApps) && props.collectedApps.includes(props.username));

const handleToggleCollectApp = () => {
  emit('toggle-collect-app', {
    username: props.username,
    nickname: userInfo.value?.nickname || props.username,
    avatar: userInfo.value?.avatar || ''
  });
};

const handleOpenMiniApp = () => {
  emit('open-chat', {
    id: props.username,
    name: userInfo.value?.nickname || props.username,
    isGroup: false
  });
  emit('close');
};

const router = useRouter();
const startVideoCall = inject('startVideoCall', null);

const profileRootRef = ref(null);
const displayOoMail = computed(() => {
  if (userInfo.value?.oomail_address) return userInfo.value.oomail_address;
  const u = String(props.username || '').trim();
  if (!u || u.startsWith('app_') || ['gfkf', 'openclaw', 'csdh', 'oomail'].includes(u)) return '';
  if (/^[a-zA-Z0-9._-]{1,40}$/.test(u)) return `${u.toLowerCase()}@example.com`;
  return '';
});
const copyOoMail = () => {
  if (!displayOoMail.value) return;
  try {
    navigator.clipboard?.writeText(displayOoMail.value);
    showToast(`已复制邮箱：${displayOoMail.value}`);
  } catch (_) {
    showToast(displayOoMail.value);
  }
};

const currentUser = localStorage.getItem('wechat_username');
const isMe = computed(() => props.username === currentUser);
const userInfo = ref(null);
const currentUserInfo = computed(() => JSON.parse(localStorage.getItem(`profile_cache_${currentUser}`) || '{}'));

const showSettingsModal = ref(false);
const showSearchModal = ref(false);
const previewImage = ref(null);
const showMyQrCode = ref(false);
const showGiftShop = ref(false);
const showRemarkModal = ref(false);
const remarkInput = ref('');

const isEditing = ref(false);
const editForm = ref({});
const isUploading = ref(false);
const avatarInput = ref(null);
const bgInput = ref(null);

const settingsForm = ref({ pat_text: '', email: '', bind_email_notify: '', wechat_openid: '', bind_qq: '' });
const isOnline = computed(() => props.onlineUsersList.includes(props.username));

const toastMsg = ref('');
const showToast = (msg) => { toastMsg.value = msg; setTimeout(() => toastMsg.value = '', 2000); };
function getFileUrl(url) { return resolveMediaUrl(url); }

const isDarkMode = ref(document.documentElement.getAttribute('data-theme') === 'dark');
const currentColor = ref(localStorage.getItem('wechat_color_theme') || 'default');

const hexToRgb = (hex) => {
    if (!hex || !hex.startsWith('#')) return '24, 144, 255';
    let r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return `${r}, ${g}, ${b}`;
};

const glassThemeStyle = computed(() => {
    let rgb = '255, 255, 255'; 
    if (isDarkMode.value) rgb = '40, 40, 40'; 
    else {
        if (currentColor.value === 'pink') rgb = '255, 180, 208';
        else if (currentColor.value === 'yellow') rgb = '255, 225, 100';
        else if (currentColor.value === 'blue') rgb = '150, 210, 255';
        else if (currentColor.value.startsWith('#')) rgb = hexToRgb(currentColor.value);
    }
    return { '--theme-rgb': rgb };
});

const stringToHash = (str) => { let hash = 0; for(let i=0;i<str.length;i++) hash = str.charCodeAt(i) + ((hash<<5)-hash); return hash; };
const heroBgStyle = computed(() => {
    const bgImg = isEditing.value ? editForm.value.bg_image : (userInfo.value?.bg_image || null);
    if (bgImg) return { backgroundImage: `url(${getFileUrl(bgImg)})`, opacity: 0.85 };
    if (isDarkMode.value) {
        const hash = stringToHash(props.username); const hue1 = Math.abs(hash) % 360; const hue2 = (hue1 + 40) % 360;
        return { background: `linear-gradient(135deg, hsl(${hue1}, 40%, 15%) 0%, hsl(${hue2}, 40%, 10%) 100%)`, opacity: 1 };
    }
    const hue1 = Math.abs(stringToHash(props.username)) % 360; const hue2 = (hue1 + 40) % 360;
    return { background: `linear-gradient(135deg, hsl(${hue1}, 80%, 80%) 0%, hsl(${hue2}, 80%, 85%) 100%)`, opacity: 0.8 };
});

// 100% 还原 2.8 版本主页上下滑动 + 矩形 Q 弹回弹动画，并用缓存静态偏移 + 单帧 rAF 消除强制同步回流，帧率更高更丝滑
let scrollAnimRaf = 0;
let scrollAnimContainer = null;
let animItemCache = [];
let animCacheMeta = '';

const rebuildAnimItemCache = (container) => {
    const children = container.querySelectorAll('.anim-item');
    const cache = [];
    for (let i = 0; i < children.length; i++) {
        const child = children[i];
        let top = 0;
        let el = child;
        while (el && el !== container && !el.classList.contains('tg-scroll-body')) {
            top += el.offsetTop;
            el = el.offsetParent;
        }
        cache.push({ el: child, top, lastProgress: -1 });
    }
    animItemCache = cache;
    animCacheMeta = `${children.length}|${container.clientWidth}|${container.scrollHeight}`;
};

const flushScrollEffect = () => {
    scrollAnimRaf = 0;
    const container = scrollAnimContainer;
    if (!container || !container.isConnected) return;

    const currentMeta = `${container.querySelectorAll('.anim-item').length}|${container.clientWidth}|${container.scrollHeight}`;
    if (animCacheMeta !== currentMeta || animItemCache.length === 0) {
        rebuildAnimItemCache(container);
    }

    const scrollTop = container.scrollTop;
    const winW = window.innerWidth || 390;
    const threshold = (window.innerHeight || 844) * 0.15;

    for (let i = 0; i < animItemCache.length; i++) {
        const item = animItemCache[i];
        const triggerScrollTop = item.top > threshold ? item.top - threshold : 0;
        const penetration = scrollTop - triggerScrollTop;
        const progress = penetration > 0 ? Math.min(1, penetration / 250) : 0;
        const quantized = Math.round(progress * 200);
        if (quantized === item.lastProgress) continue;
        item.lastProgress = quantized;

        const s = item.el.style;
        if (progress > 0) {
            const scale = 1 - (progress * 0.4);
            const translateX = progress * (winW * 0.8);
            const translateY = -(progress * 150);
            const rotate = progress * 35;
            const opacity = 1 - Math.min(1, progress * 1.2);

            s.setProperty('--s-tx', `${translateX.toFixed(1)}px`);
            s.setProperty('--s-ty', `${translateY.toFixed(1)}px`);
            s.setProperty('--s-rot', `${rotate.toFixed(2)}deg`);
            s.setProperty('--s-sc', `${scale.toFixed(3)}`);
            s.setProperty('--s-op', `${opacity.toFixed(3)}`);
        } else {
            s.setProperty('--s-tx', '0px');
            s.setProperty('--s-ty', '0px');
            s.setProperty('--s-rot', '0deg');
            s.setProperty('--s-sc', '1');
            s.setProperty('--s-op', '1');
        }
    }
};

const handleScrollEffect = (e) => {
    scrollAnimContainer = e.currentTarget || e.target;
    if (!scrollAnimRaf) {
        scrollAnimRaf = requestAnimationFrame(flushScrollEffect);
    }
};

const recentMediaPhotos = computed(() => {
    if (!userInfo.value || !userInfo.value.recentMoments) return [];
    let photos = [];
    for (const moment of userInfo.value.recentMoments) {
        try { const imgs = JSON.parse(moment.images || '[]'); photos.push(...imgs); if (photos.length >= 9) break; } catch(e) {}
    }
    return photos.slice(0, 9);
});

// ==== 动态功能专属逻辑 ====
const userMoments = ref([]);
const activeMoment = ref(null);
const showCommentSheet = ref(false);
const replyTarget = ref(null);
const commentText = ref('');
const commentInputRef = ref(null);
const inputPillActive = ref(false);

const isImmersive = computed(() => { return activeMoment.value && (hasVideo(activeMoment.value) || isDoc(getFirstMedia(activeMoment.value))); });

const isVideo = (url) => { if (!url) return false; return /\.(mp4|mov|avi|mkv|webm)$/i.test(url.split('?')[0]); };
const isDoc = (url) => { if (!url) return false; return /\.(pdf|ppt|pptx|doc|docx|xls|xlsx)$/i.test(url.split('?')[0]); };
const isImage = (url) => { if (!url) return false; return /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(url.split('?')[0]); };

const getMedias = (moment) => { return moment?.images || []; };
const getFirstMedia = (moment) => { const m = getMedias(moment); return m.length > 0 ? m[0] : null; };
const hasVideo = (moment) => { const first = getFirstMedia(moment); return isVideo(first); };
const getFileName = (url) => { if(!url) return ''; try { return decodeURIComponent(url.split('/').pop().split('?')[0]); }catch(e){return '文档文件';}};

const getDocPreviewUrl = (url) => { 
    const fullUrl = getFileUrl(url);
    const ext = fullUrl.split('.').pop().toLowerCase().split('?')[0];
    if (['ppt', 'pptx', 'doc', 'docx', 'xls', 'xlsx'].includes(ext)) return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fullUrl)}`;
    if (ext === 'pdf') return fullUrl; 
    return `https://view.xdocin.com/view?src=${encodeURIComponent(fullUrl)}`; 
};

const getFakeGradient = (id) => {
    let hash = 0; const strId = String(id || '');
    for (let i = 0; i < strId.length; i++) { hash = strId.charCodeAt(i) + ((hash << 5) - hash); }
    hash = Math.abs(hash) % 360;
    return { background: `linear-gradient(135deg, hsl(${hash}, 70%, 75%), hsl(${(hash+40)%360}, 70%, 65%))` };
};

const parseCommentsField = (commentsStr) => { try { return JSON.parse(commentsStr || '[]'); } catch(e) { return []; } };
const getRealComments = (moment) => {
    if(!moment) return [];
    const all = parseCommentsField(moment.comments_raw);
    return all.filter(c => c.type !== 'emoji_reaction').map(c => {
        if (!c.id) c.id = 'cmt_' + Math.random().toString(36).substr(2, 9);
        if (!c.likes) c.likes = []; return c;
    });
};
const getEmojiCount = (moment, emojiId) => { const all = parseCommentsField(moment.comments_raw); const count = all.filter(c => c.type === 'emoji_reaction' && c.emoji_id === emojiId).length; return count > 0 ? count : ''; };

const walineEmojis = [
    { id: 'agree', url: 'https://unpkg.com/@waline/emojis@1.2.0/tieba/tieba_agree.png' },
    { id: 'look_down', url: 'https://unpkg.com/@waline/emojis@1.2.0/tieba/tieba_look_down.png' },
    { id: 'desire', url: 'https://unpkg.com/@waline/emojis@1.2.0/weibo/weibo_desire.png' },
    { id: 'sunglasses', url: 'https://unpkg.com/@waline/emojis@1.2.0/tieba/tieba_sunglasses.png' },
    { id: 'awkward', url: 'https://unpkg.com/@waline/emojis@1.2.0/tieba/tieba_awkward.png' },
    { id: 'sleep', url: 'https://unpkg.com/@waline/emojis@1.2.0/tieba/tieba_sleep.png' }
];

const reactEmoji = (moment, emojiId) => {
    const all = parseCommentsField(moment.comments_raw);
    const existingIdx = all.findIndex(c => c.type === 'emoji_reaction' && c.emoji_id === emojiId && c.username === currentUser);
    if (existingIdx > -1) { all.splice(existingIdx, 1); } 
    else { all.push({ type: 'emoji_reaction', emoji_id: emojiId, username: currentUser, created_at: new Date().toISOString() }); }
    moment.comments_raw = JSON.stringify(all);
    socket.emit('update_moment_comments_hack', { momentId: moment.id, comments: moment.comments_raw });
};

const hasLiked = (moment) => { return moment.likes.includes(currentUser); };
const toggleLike = (moment) => { 
    const idx = moment.likes.indexOf(currentUser);
    if (idx > -1) moment.likes.splice(idx, 1); else moment.likes.push(currentUser);
    socket.emit('like_moment', moment.id, () => {}); 
};

const likeComment = (moment, commentId) => {
    const all = parseCommentsField(moment.comments_raw); const target = all.find(c => c.id === commentId);
    if (target) {
        if (!target.likes) target.likes = [];
        const idx = target.likes.indexOf(currentUser);
        if (idx > -1) target.likes.splice(idx, 1); else target.likes.push(currentUser);
        moment.comments_raw = JSON.stringify(all);
        socket.emit('update_moment_comments_hack', { momentId: moment.id, comments: moment.comments_raw });
    }
};

const prepareReply = (comment) => { replyTarget.value = comment; nextTick(() => { if (commentInputRef.value) commentInputRef.value.focus(); }); };

const submitComment = async () => {
  if(!commentText.value.trim() || !activeMoment.value) return;
  const all = parseCommentsField(activeMoment.value.comments_raw);
  const newComment = {
      id: 'cmt_' + Date.now(), type: 'text', username: currentUser, nickname: currentUserInfo.value?.nickname,
      avatar: currentUserInfo.value?.avatar, content: commentText.value, created_at: new Date().toISOString(),
      location: '未知', likes: [], replyTo: replyTarget.value ? replyTarget.value.username : null,
      replyToName: replyTarget.value ? (replyTarget.value.nickname || replyTarget.value.username) : null
  };
  all.push(newComment); activeMoment.value.comments_raw = JSON.stringify(all);
  socket.emit('update_moment_comments_hack', { momentId: activeMoment.value.id, comments: activeMoment.value.comments_raw }, () => {
      commentText.value = ''; replyTarget.value = null; 
  });
};

const toggleTabBar = (show) => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent(show ? 'show-tab-bar' : 'hide-tab-bar'));
    const tabs = document.querySelectorAll('.bottom-tab-bar, .nav-bar, .tabbar, .van-tabbar');
    tabs.forEach(tab => {
        if (!tab.classList.contains('xhs-discover-container') && !tab.classList.contains('tg-profile-container')) {
            tab.style.transition = 'transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)';
            tab.style.transform = show ? 'translateY(0)' : 'translateY(120%)';
        }
    });
};

const momentDetailTransform = ref(''); const momentDetailTransition = ref('');
const openMomentDetail = (moment) => {
    if (!moment || !moment.id) return;
    // 直接跳转至原生小红书对应动态页面，不重复渲染第二套详情页
    emit('close');
    window.dispatchEvent(new CustomEvent('oo-ship-open-xhs', {
        detail: { momentId: moment.id, fallbackMoment: moment }
    }));
};
const closeMomentDetail = () => {
    momentDetailTransition.value = 'transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)';
    momentDetailTransform.value = 'translateX(100%)'; toggleTabBar(true);
    setTimeout(() => { activeMoment.value = null; momentDetailTransform.value = ''; momentDetailTransition.value = ''; showCommentSheet.value = false; }, 350);
};

let mSwipeStartX = 0; let mSwipeStartY = 0; let mIsSwiping = false; let mSwipeDir = null;
const onMomentSwipeStart = (e) => {
    if (typeof window !== 'undefined' && window.innerWidth > 768) return;
    if (e.target.closest('.snap-carousel') || e.target.closest('.emoji-reactions-box') || e.target.closest('.comment-sheet')) return; 
    mSwipeStartX = e.touches[0].clientX; mSwipeStartY = e.touches[0].clientY;
    mIsSwiping = true; mSwipeDir = null; momentDetailTransition.value = 'none';
};
const onMomentSwipeMove = (e) => {
    if (!mIsSwiping) return; 
    const dx = e.touches[0].clientX - mSwipeStartX; const dy = e.touches[0].clientY - mSwipeStartY;
    if (mSwipeDir === null) {
        if (Math.abs(dy) > Math.abs(dx) * 0.8 && Math.abs(dy) > 10) { mSwipeDir = 'vertical'; mIsSwiping = isImmersive.value; return; }
        else if (Math.abs(dx) > 10) mSwipeDir = 'horizontal';
    }
    if (mSwipeDir === 'horizontal' && dx > 0) { 
        if(e.cancelable) e.preventDefault(); momentDetailTransform.value = `translateX(${dx}px)`; 
    } else if (mSwipeDir === 'vertical' && isImmersive.value) {
        if(e.cancelable) e.preventDefault(); momentDetailTransform.value = `translateY(${dy * 0.3}px)`; 
    }
};
const onMomentSwipeEnd = (e) => {
    if (!mIsSwiping || !mSwipeDir) return; 
    mIsSwiping = false; 
    const dx = e.changedTouches[0].clientX - mSwipeStartX; const dy = e.changedTouches[0].clientY - mSwipeStartY;
    
    if (mSwipeDir === 'horizontal') {
        if (dx > window.innerWidth * 0.15) closeMomentDetail();
        else { momentDetailTransition.value = 'transform 0.2s cubic-bezier(0.25, 1, 0.5, 1)'; momentDetailTransform.value = 'translate(0, 0)'; }
    } else if (mSwipeDir === 'vertical' && isImmersive.value) {
        momentDetailTransition.value = 'transform 0.2s cubic-bezier(0.25, 1, 0.5, 1)'; momentDetailTransform.value = 'translate(0, 0)'; 
        if (Math.abs(dy) > 50) {
            let immersiveMoments = userMoments.value.filter(m => hasVideo(m) || isDoc(getFirstMedia(m)));
            if (immersiveMoments.length === 0) return;
            let currentIndex = immersiveMoments.findIndex(m => m.id === activeMoment.value.id);
            if (dy < -50 && currentIndex < immersiveMoments.length - 1) { activeMoment.value = immersiveMoments[currentIndex + 1]; } 
            else if (dy > 50 && currentIndex > 0) { activeMoment.value = immersiveMoments[currentIndex - 1]; } 
            else { showToast(dy < -50 ? '到底啦' : '已经是第一个'); }
        }
    }
};

// ==== 基础资料逻辑 ====
const receivedGifts = ref([]);
const groupedGifts = computed(() => {
    if (!userInfo.value || !userInfo.value.received_gifts) return [];
    const gifts = typeof userInfo.value.received_gifts === 'string' ? JSON.parse(userInfo.value.received_gifts) : userInfo.value.received_gifts;
    const map = {}; gifts.forEach(g => { if(!map[g.id]) map[g.id] = { ...g, count: 0 }; map[g.id].count++; });
    return Object.values(map).sort((a,b) => b.time - a.time);
});
const displayGifts = computed(() => groupedGifts.value.slice(0, 8)); 
const hasMoreGifts = computed(() => groupedGifts.value.length > 8);

const showFullGiftWall = ref(false);
const fullGiftTransform = ref('translate3d(100vw, 0, 0)'); const fullGiftTransition = ref('transform 0.3s cubic-bezier(0.25, 1, 0.5, 1)');
const closeFullGiftWall = () => { fullGiftTransition.value = 'transform 0.3s cubic-bezier(0.25, 1, 0.5, 1)'; fullGiftTransform.value = 'translate3d(100vw, 0, 0)'; setTimeout(() => { showFullGiftWall.value = false; fullGiftTransform.value = ''; }, 300); };

let currentProfileRequestId = 0;

const parseMomentsList = (list) => {
  if (!Array.isArray(list)) return [];
  return list.map(m => {
    try {
      return {
        ...m,
        images: typeof m.images === 'string' ? JSON.parse(m.images || '[]') : (m.images || []),
        likes: typeof m.likes === 'string' ? JSON.parse(m.likes || '[]') : (m.likes || []),
        comments_raw: m.comments
      };
    } catch(e) {
      return { ...m, images: [], likes: [], comments_raw: m.comments };
    }
  });
};

const loadUserData = (targetUser) => {
  if (!targetUser) return;
  const reqId = ++currentProfileRequestId;
  
  // 1. 本地缓存 0ms 即刻呈现基础信息与动态
  const cacheKey = `profile_cache_${targetUser}`;
  const cachedData = localStorage.getItem(cacheKey);
  if (cachedData) { 
    try { 
      const data = JSON.parse(cachedData); 
      userInfo.value = data; 
      settingsForm.value = { pat_text: data.pat_text, email: data.email, bind_email_notify: data.bind_email_notify, wechat_openid: data.wechat_openid, bind_qq: data.bind_qq }; 
      if (data.recentMoments && Array.isArray(data.recentMoments)) {
        userMoments.value = parseMomentsList(data.recentMoments);
      }
    } catch(e) {} 
  } else {
    userInfo.value = { username: targetUser, nickname: targetUser };
    userMoments.value = [];
  }
  
  // 2. 单次轻量请求精准获取目标用户资料与动态，丢弃陈旧竞态响应
  socket.emit('get_profile', targetUser, (data) => { 
      if (reqId !== currentProfileRequestId || props.username !== targetUser) return;
      if (data) { 
        userInfo.value = data; 
        settingsForm.value = { pat_text: data.pat_text, email: data.email, bind_email_notify: data.bind_email_notify, wechat_openid: data.wechat_openid, bind_qq: data.bind_qq }; 
        if (data.recentMoments && Array.isArray(data.recentMoments)) {
          userMoments.value = parseMomentsList(data.recentMoments);
        }
        localStorage.setItem(`profile_cache_${targetUser}`, JSON.stringify(data)); 
      }
  });
};

watch(() => props.username, (newVal) => {
  if (newVal) loadUserData(newVal);
}, { immediate: true });

const onColorChanged = (e) => currentColor.value = e.detail;
const onThemeChanged = (e) => isDarkMode.value = (e.detail === 'dark');
const onProfileUpdated = (id) => { 
  if (id === props.username) { 
    socket.emit('get_profile', props.username, (data) => { 
      if (data) {
        userInfo.value = data;
        if (data.recentMoments && Array.isArray(data.recentMoments)) {
          userMoments.value = parseMomentsList(data.recentMoments);
        }
      } 
    }); 
  } 
};
const onMomentUpdated = () => { 
  if (props.username) {
    socket.emit('get_profile', props.username, (data) => {
      if (data && data.recentMoments && Array.isArray(data.recentMoments)) {
        userMoments.value = parseMomentsList(data.recentMoments);
      }
    });
  }
};

onMounted(() => {
  window.addEventListener('color-changed', onColorChanged);
  window.addEventListener('theme-changed', onThemeChanged);
  socket.on('profile_updated', onProfileUpdated);
  socket.on('moment_updated', onMomentUpdated);
  // 统一接入全局返回球栈：无论是“我的”Tab 还是好友主页弹层，所有子界面（设置/二维码/礼物/搜聊天/动态详情）都能精准逐级返回！
  const profileBackId = `profile_page_${props.username}_${props.isTab ? 'tab' : 'modal'}`;
  registerBackHandler(profileBackId, () => {
    if (profileRootRef.value && !isElementVisible(profileRootRef.value)) return false;
    if (previewImage.value) { previewImage.value = null; return true; }
    if (showMyQrCode.value) { showMyQrCode.value = false; return true; }
    if (showGiftShop.value) { showGiftShop.value = false; return true; }
    if (showSearchModal.value) { showSearchModal.value = false; return true; }
    if (activeMoment.value) { closeMomentDetail(); return true; }
    if (showRemarkModal.value) { showRemarkModal.value = false; return true; }
    if (showSettingsModal.value) { showSettingsModal.value = false; return true; }
    if (isEditing.value) { isEditing.value = false; return true; }
    if (!props.isTab) {
      emit('close');
      return true;
    }
    return false;
  });
});

onBeforeUnmount(() => {
  if (scrollAnimRaf) {
    cancelAnimationFrame(scrollAnimRaf);
    scrollAnimRaf = 0;
  }
  scrollAnimContainer = null;
  animItemCache = [];
  animCacheMeta = '';
  window.removeEventListener('color-changed', onColorChanged);
  window.removeEventListener('theme-changed', onThemeChanged);
  socket.off('profile_updated', onProfileUpdated);
  socket.off('moment_updated', onMomentUpdated);
  unregisterBackHandler(`profile_page_${props.username}_${props.isTab ? 'tab' : 'modal'}`);
});
const handleAvatarLike = () => { socket.emit('pat_user', { targetId: props.username }); if (userInfo.value) { userInfo.value.pat_count = (userInfo.value.pat_count || 0) + 1; showToast('点赞成功 👍'); } };
const handleEditBtn = () => { editForm.value = { ...userInfo.value }; isEditing.value = true; };
const cancelEdit = () => { isEditing.value = false; };

const saveRemark = () => {
    socket.emit('set_friend_remark', { targetUser: props.username, remark: remarkInput.value }, (res) => {
        if (res.success) {
            userInfo.value.remark = remarkInput.value;
            showRemarkModal.value = false;
        }
    });
};

const toggleDnd = () => {
    const newDnd = userInfo.value.dnd ? 0 : 1;
    socket.emit('set_friend_dnd', { targetUser: props.username, dnd: newDnd }, (res) => {
        if (res.success) {
            userInfo.value.dnd = newDnd;
        }
    });
};

const handleSendGift = (gift) => { showGiftShop.value = false; showToast('赠送成功！礼物已上墙'); };
const saveProfile = () => { 
  showToast('保存中...');
  socket.emit('update_profile', editForm.value, (res) => { 
    if(res && res.success) { userInfo.value = { ...userInfo.value, ...editForm.value }; isEditing.value = false; localStorage.setItem(`profile_cache_${props.username}`, JSON.stringify(userInfo.value)); showToast('修改已保存'); } 
    else { showToast('保存失败'); }
  }); 
};

const autoDetectLocation = async () => { try { editForm.value.location = '定位中...'; const res = await fetch('https://ipapi.co/json/'); const data = await res.json(); if (data.city && data.region) { editForm.value.location = `${data.region} ${data.city}`; } else { editForm.value.location = '定位失败'; } } catch(e) { editForm.value.location = ''; showToast('自动定位失败，请手动输入'); } };

const bgUploading = ref(false);
const bgUploadProgress = ref(0);
const bgUploadSpeed = ref('');

const cropperState = ref({
  visible: false,
  file: null,
  field: 'avatar',
  mode: 'avatar',
  title: '预览头像'
});

const triggerUpload = (field) => { if(isUploading.value) return; if(field === 'avatar') avatarInput.value.click(); if(field === 'bg_image') bgInput.value.click(); };
const handleSettingsBgUpload = ({ file, field }) => { processImageUpload(file, field, true); };
const handleImgUpload = (e, field) => {
  const file = e.target.files?.[0];
  if (!file) return;
  e.target.value = '';
  if (field === 'avatar') {
    cropperState.value = {
      visible: true,
      file,
      field: 'avatar',
      mode: 'avatar',
      title: '预览头像'
    };
    return;
  }
  if (field === 'bg_image') {
    cropperState.value = {
      visible: true,
      file,
      field: 'bg_image',
      mode: 'cover',
      title: '预览主页封面'
    };
    return;
  }
  processImageUpload(file, field, false);
};

const onCropConfirm = (finalFile) => {
  const field = cropperState.value.field;
  cropperState.value.visible = false;
  cropperState.value.file = null;
  processImageUpload(finalFile, field, false);
};

const onCropCancel = () => {
  cropperState.value.visible = false;
  cropperState.value.file = null;
};

// 与小红书发布动态完全同款的轻量图片压缩（>300KB 才压缩至 1440px / 0.78，小图直接秒传）
const compressImageToBlob = (file, maxWidth = 1440) => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.78);
      };
      img.onerror = () => resolve(null);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
};

// 采用小红书同款 fastUploadFile 并发极速直传 + 实时进度与网速反馈
const processImageUpload = async (file, field, directSave) => {
  if (!file) return;
  const isChatBg = field === 'chat_bg_image';
  isUploading.value = true;
  if (isChatBg) {
    bgUploading.value = true;
    bgUploadProgress.value = 1;
    bgUploadSpeed.value = '';
  } else {
    showToast('极速上传中...');
  }

  try {
    let processedFile = file;
    if (file.type.startsWith('image/') && file.type !== 'image/gif' && file.size > 300 * 1024) {
      const compressedBlob = await compressImageToBlob(file);
      if (compressedBlob && compressedBlob.size < file.size) {
        processedFile = new File([compressedBlob], file.name || `bg_${Date.now()}.jpg`, { type: compressedBlob.type || 'image/jpeg' });
      }
    }

    const res = await fastUploadFile(processedFile, {
      username: currentUser.value || props.username || 'user',
      target: 'discover',
      onProgress: (pct, speedText) => {
        if (isChatBg) {
          bgUploadProgress.value = Math.max(1, Math.min(99, pct));
          bgUploadSpeed.value = speedText || '';
        }
      }
    });

    if (res && res.success && res.url) {
      if (isChatBg) bgUploadProgress.value = 100;
      if (directSave) {
        userInfo.value[field] = res.url;
        socket.emit('update_profile', { [field]: res.url }, (updateRes) => {
          if (updateRes && updateRes.success) {
            showToast('聊天背景设置成功');
            localStorage.setItem(`profile_cache_${props.username}`, JSON.stringify(userInfo.value));
          } else {
            showToast('保存背景失败');
          }
        });
      } else {
        editForm.value[field] = res.url;
        showToast('上传成功');
      }
    } else {
      throw new Error(res?.error || '上传失败');
    }
  } catch (err) {
    showToast('上传失败: ' + (err?.message || '网络异常'));
  } finally {
    isUploading.value = false;
    if (isChatBg) {
      setTimeout(() => {
        bgUploading.value = false;
        bgUploadProgress.value = 0;
        bgUploadSpeed.value = '';
      }, 450);
    }
  }
};
const restoreDefaultChatBg = () => { userInfo.value.chat_bg_image = ''; socket.emit('update_profile', { chat_bg_image: '' }, (res) => { if(res && res.success) { showToast('已恢复默认背景'); localStorage.setItem(`profile_cache_${props.username}`, JSON.stringify(userInfo.value)); } }); };
const saveSettings = (newData) => { socket.emit('update_profile', newData, (res) => { if(res && res.success) { userInfo.value = { ...userInfo.value, ...newData }; localStorage.setItem(`profile_cache_${props.username}`, JSON.stringify(userInfo.value)); showToast('设置已保存'); } }); };
const deleteFriend = () => { if(confirm(`确定要删除与 ${props.username} 的好友关系吗？`)) { socket.emit('delete_friend', props.username, () => triggerBack()); } };

const initiateCall = (callType = 'webrtc') => { if (startVideoCall) { startVideoCall(props.username, userInfo.value?.nickname || props.username, callType); } else { const callRoomId = `call_${Date.now()}`; socket.emit('call_request', { targetId: props.username, roomId: callRoomId, callType }); router.push(`/call?roomId=${callRoomId}&type=${callType}`); } };

const formatLastSeen = (timestamp) => { if (!timestamp) return '离线'; let dateStr = timestamp.endsWith('Z') ? timestamp : timestamp.replace(' ', 'T') + 'Z'; const date = new Date(dateStr); if (isNaN(date.getTime())) return '离线'; const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000); if (diffSeconds < 180) return '刚刚在线'; if (diffSeconds < 3600) return `${Math.floor(diffSeconds/60)} 分钟前在线`; if (diffSeconds < 86400) return `${Math.floor(diffSeconds/3600)} 小时前在线`; return `${Math.floor(diffSeconds/86400)} 天前在线`; };
const formatTime = (timeStr) => { if (!timeStr) return ''; try { let dStr = String(timeStr); if(!dStr.endsWith('Z') && !dStr.includes('+')) { dStr = dStr.replace(' ', 'T') + 'Z'; } const date = new Date(dStr); const diff = Math.floor((Date.now() - date.getTime()) / 1000); if(diff < 60) return '刚刚'; if(diff < 3600) return `${Math.floor(diff/60)}分钟前`; if(diff < 86400) return `${Math.floor(diff/3600)}小时前`; const pad = n => n.toString().padStart(2, '0'); return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`; } catch (e) { return '刚刚'; } };

const searchTransform = ref('translate3d(100vw, 0, 0)'); const searchTransition = ref('transform 0.3s cubic-bezier(0.25, 1, 0.5, 1)');
const searchKeyword = ref(''); const searchResults = ref([]); const searchInputRef = ref(null);
const openSearch = () => { showSearchModal.value = true; searchTransform.value = 'translate3d(0, 0, 0)'; nextTick(() => { if(searchInputRef.value) searchInputRef.value.focus(); }); };
const closeSearchModal = () => { searchTransition.value = 'transform 0.3s cubic-bezier(0.25, 1, 0.5, 1)'; searchTransform.value = 'translate3d(100vw, 0, 0)'; setTimeout(() => { showSearchModal.value = false; searchResults.value = []; searchKeyword.value = ''; }, 300); };
const handleChatSearch = () => { if (!searchKeyword.value.trim()) { searchResults.value = []; return; } socket.emit('search_global', searchKeyword.value, (res) => { if (res && res.messages) searchResults.value = res.messages.filter(m => (m.sender === props.username && m.receiver === currentUser) || (m.sender === currentUser && m.receiver === props.username)); }); };
const highlightKeyword = (text) => { if (!searchKeyword.value) return text; const regex = new RegExp(`(${searchKeyword.value})`, 'gi'); return text.replace(regex, `<span style="color:#007aff; font-weight:bold;">$1</span>`); };
const jumpToMsg = (msg) => { closeSearchModal(); emit('send-message', props.username); setTimeout(() => { showToast('正在定位消息...'); }, 500); };

const getOverlayStyle = (isOpen, transStr, trStr) => { if (!isOpen) return { transform: 'translate3d(100vw, 0, 0)', transition: trStr || 'transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)' }; return { transform: transStr || 'translate3d(0, 0, 0)', transition: trStr || 'none' }; };

const swipeTransform = ref(''); const swipeTransition = ref('');
let swipeStartX = 0; let swipeStartY = 0; let isSwiping = false; let swipeDirection = null;

const onSwipeStart = (e) => { 
  if (isMe.value || window.innerWidth > 768 || showSettingsModal.value || previewImage.value || showSearchModal.value || showGiftShop.value || showFullGiftWall.value) return; 
  swipeStartX = e.touches[0].clientX; 
  swipeStartY = e.touches[0].clientY; 
  isSwiping = true; 
  swipeDirection = null; 
  swipeTransition.value = 'none'; 
};

const onSwipeMove = (e) => { 
  if (!isSwiping) return; 
  const dx = e.touches[0].clientX - swipeStartX; 
  const dy = e.touches[0].clientY - swipeStartY; 
  if (swipeDirection === null) {
      if (Math.abs(dy) > Math.abs(dx) * 0.8 && dx < 30) { 
        swipeDirection = 'vertical'; 
        isSwiping = false; 
        swipeTransition.value = 'transform 0.2s';
        swipeTransform.value = 'translateX(0)';
        return; 
      }
      else if (Math.abs(dx) > 10) swipeDirection = 'horizontal';
  }
  if (swipeDirection === 'horizontal' && dx > 0) { 
      if (e.cancelable) e.preventDefault(); 
      swipeTransform.value = `translateX(${dx}px)`; 
  }
};

const onSwipeEnd = (e) => { 
  if (!isSwiping || swipeDirection !== 'horizontal') return; 
  isSwiping = false; 
  const dx = e.changedTouches[0].clientX - swipeStartX; 
  if (dx > window.innerWidth * 0.15) {
    triggerBack(); 
  } else { 
    swipeTransition.value = 'transform 0.2s cubic-bezier(0.25, 1, 0.5, 1)'; 
    swipeTransform.value = 'translateX(0)'; 
  } 
};

const triggerBack = () => { 
  swipeTransition.value = 'transform 0.3s cubic-bezier(0.25, 1, 0.5, 1)'; 
  swipeTransform.value = 'translateX(100vw)'; 
  setTimeout(() => { 
    emit('close'); 
    setTimeout(() => { 
      swipeTransform.value = ''; 
    }, 100); 
  }, 280); 
};
</script>

<style scoped>
*, *::before, *::after { box-sizing: border-box !important; -webkit-tap-highlight-color: transparent; }

.tg-profile-container { position: absolute; inset: 0; z-index: 50; height: 100%; width: 100%; margin: 0; padding: 0; display: flex; flex-direction: column; overflow-x: hidden; overflow-y: hidden; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", Arial, sans-serif; background-color: var(--app-bg, #0f0f0f); color: var(--text-primary, white); }

@media (min-width: 769px) {
  .tg-profile-container {
    border-radius: 0 !important;
    border: none !important;
    box-shadow: none !important;
    background-color: #f2f3f6 !important;
    color: var(--text-primary, #333);
  }
  :global([data-theme="dark"]) .tg-profile-container {
    background-color: #18181a !important;
    color: #fff !important;
  }
}

.tg-hero-bg { position: absolute; inset: -30px; z-index: 0; background-size: cover; background-position: center; filter: blur(25px) brightness(0.65); transform: translateZ(0); contain: strict; will-change: transform; pointer-events: none; }

.tg-header { position: absolute; top: calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 10px); left: 15px; right: 15px; display: flex; align-items: center; z-index: 1000; pointer-events: none;}
.glass-element { pointer-events: auto; }

/* =========== 防 SVG 爆炸的容器及 SVG 强制约束 =========== */
.header-icon-btn, .header-circle-btn, .mini-action, .side-action { display: flex; align-items: center; justify-content: center; flex-shrink: 0;}
.header-icon-btn, .header-circle-btn { width: 44px; height: 44px; border-radius: 50%; }
.text-btn { width: auto; padding: 0 16px; border-radius: 22px; font-weight: 600; font-size: 15px; }

/* 必须给 SVG 锁定体积，彻底杜绝被全局 CSS 污染变大 */
.header-icon-btn svg, .header-circle-btn svg { width: 22px; height: 22px; flex-shrink: 0; }
.side-action { flex-direction: column; gap: 5px; color: white; font-size: 13px; font-weight: bold; text-shadow: 0 1px 2px rgba(0,0,0,0.5);}
.side-action svg { width: 28px; height: 28px; flex-shrink: 0; }
.mini-action { width: 44px; height: 44px; }
.mini-action svg { width: 20px; height: 20px; flex-shrink: 0; }
.send-btn svg { width: 18px; height: 18px; flex-shrink: 0; }
.c-row-like svg { width: 14px; height: 14px; flex-shrink: 0; }
.video-badge svg { width: 16px; height: 16px; flex-shrink: 0; }
/* ======================================================= */

.bounce-active { transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1); cursor: pointer; }
.bounce-active:active { transform: scale(1.15) !important; }
.card-bounce-active { transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1); cursor: pointer; }
.card-bounce-active:active { transform: scale(1.05) !important; }

.anim-item {
    transform: translate3d(var(--s-tx, 0px), var(--s-ty, 0px), 0) scale(var(--s-sc, 1)) rotateZ(var(--s-rot, 0deg));
    opacity: var(--s-op, 1);
    transform-origin: right center; 
    will-change: transform, opacity;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s ease;
}

.tg-scroll-body { flex: 1; z-index: 10; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; padding-top: 100px; width: 100%; display: block; position: relative;}
.tg-scroll-body > * { margin-left: auto; margin-right: auto; }

.tg-hero-section { display: flex; flex-direction: column; align-items: center; text-align: center; margin-bottom: 50px; max-width: 500px; padding: 0 20px; }
.tg-avatar-wrapper { position: relative; margin-bottom: 20px;}
.tg-avatar-large { width: 120px; height: 120px; border-radius: 50%; background-color: #1890ff; background-size: cover; background-position: center; display: flex; align-items: center; justify-content: center; font-size: 50px; font-weight: bold; color: white; border: 3px solid rgba(255,255,255,0.2); box-shadow: 0 10px 30px rgba(0,0,0,0.3); }
.avatar-edit-badge { position: absolute; bottom: 0; right: 0; width: 36px; height: 36px; background: #07c160; border-radius: 50%; border: 3px solid #111; display: flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,0.3); }

.tg-nickname { margin: 0; font-size: 26px; font-weight: 700; letter-spacing: 0.5px; color: white;}
.tg-username { margin: 4px 0 6px 0; font-size: 15px; color: rgba(255,255,255,0.7); }
.tg-oomail {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.86);
  margin: 0 0 8px 0;
  padding: 4px 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  cursor: pointer;
  transition: background 0.18s ease, transform 0.18s ease;
}
.tg-oomail:active {
  transform: scale(0.96);
  background: rgba(255, 255, 255, 0.24);
}
.tg-status { font-size: 14px; color: rgba(255,255,255,0.5); }
.tg-status.is-online { color: #34c759; }

/* 🌟 下放的精美编辑按钮 */
.edit-profile-btn { margin-top: 15px; padding: 8px 24px; border-radius: 20px; font-size: 13px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; border: 1px solid rgba(255,255,255,0.3) !important; }

.tg-action-row { display: flex; flex-wrap: wrap; gap: 26px 20px; justify-content: center; width: 100%; max-width: 440px; padding: 0 20px; margin-bottom: 30px; }
.tg-action-btn { flex: none; width: 56px; height: 56px; border-radius: 50%; padding: 0; display: flex; align-items: center; justify-content: center; position: relative; }
.big-action { width: auto; height: 56px; padding: 0 24px; border-radius: 28px; }

.tg-info-card { border-radius: 60px; padding: 20px 30px; margin-bottom: 20px; width: calc(100% - 40px); max-width: 500px; display: flex; flex-direction: column;}
.info-item { display: flex; flex-direction: column;}
.info-label { font-size: 13px; color: rgba(0,0,0,0.6); margin-bottom: 6px; font-weight: bold;}
.info-value { font-size: 16px; margin: 0; word-break: break-word; line-height: 1.4; color: var(--text-primary, #333);}
.info-divider { width: 100%; height: 1px; background: rgba(0,0,0,0.06); margin: 15px 0; }

.remark-pill-bar { display: flex; align-items: center; background: rgba(255,255,255,0.85); border-radius: 9999px; padding: 6px 6px 6px 20px; width: 80%; max-width: 360px; box-shadow: 0 10px 30px rgba(0,0,0,0.2); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); }
.remark-pill-input { flex: 1; border: none; background: transparent; outline: none; font-size: 16px; color: #333; min-width: 0; }
.remark-pill-btn { width: 42px; height: 42px; border-radius: 50%; background: #34c759; color: white; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
.dark-theme .remark-pill-bar { background: rgba(30,30,30,0.85); }
.dark-theme .remark-pill-input { color: #fff; }

.action-icon { color: white; display: flex; align-items: center; justify-content: center; }
.tg-action-btn span { position: absolute; bottom: -24px; left: 50%; transform: translateX(-50%); font-size: 12px; font-weight: 500; color: var(--text-primary); white-space: nowrap; }
.big-action span { position: static; transform: none; bottom: auto; left: auto; font-size: 15px; margin-left: 8px; }
.text-red { color: #ff3b30 !important; }
.text-green { color: #34c759 !important; }

.info-item { display: flex; flex-direction: column;}
.info-label { font-size: 13px; color: rgba(0,0,0,0.6); margin-bottom: 6px; font-weight: bold;}
.info-value { font-size: 16px; margin: 0; word-break: break-word; line-height: 1.4; color: var(--text-primary, #333);}
.bio-text { white-space: pre-wrap; }

.info-row-group { display: flex; gap: 20px; flex-wrap: wrap; }
.info-item-mini { flex: 1; min-width: 60px; display: flex; flex-direction: column; gap: 4px;}

.tg-gift-wall { margin-bottom: 20px; }
.gift-wall-grid { display: flex; flex-wrap: wrap; gap: 10px; }
.g-wall-item { width: 44px; height: 44px; background: rgba(255,255,255,0.15); border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 24px; box-shadow: inset 0 2px 4px rgba(255,255,255,0.2); position: relative; border: 1px solid rgba(255,255,255,0.3);}
.g-count { position: absolute; bottom: -4px; right: -4px; background: #ff9800; color: white; font-size: 10px; font-weight: bold; padding: 2px 4px; border-radius: 6px; border: 2px solid #222; }

.edit-input-hero { font-size: 26px; font-weight: 700; color: white; background: transparent; border: none; border-bottom: 2px solid rgba(255,255,255,0.3); text-align: center; outline: none; width: 80%; margin-bottom: 4px; position: relative; z-index: 150;}
.edit-input-area { width: 100%; background: rgba(0,0,0,0.05); border: 1px solid rgba(0,0,0,0.1); color: var(--text-primary); border-radius: 8px; padding: 8px; font-size: 15px; outline: none; resize: none; min-height: 60px; font-family: inherit; }
.edit-input-line { width: 100%; background: transparent; border: none; border-bottom: 1px solid rgba(0,0,0,0.2); color: var(--text-primary); font-size: 16px; outline: none; padding: 4px 0; }
.select-line { appearance: none; background: transparent; }
.loc-edit-wrapper { display: flex; align-items: center; border-bottom: 1px solid rgba(0,0,0,0.2); }
.loc-edit-wrapper input { border: none; flex: 1; }
.auto-loc-btn { cursor: pointer; padding: 4px; border-radius: 4px; background: rgba(0,0,0,0.1); margin-left: 6px; font-size: 14px;}

.tg-media-section-full { width: 100%; max-width: 100%; background: transparent; margin-bottom: 40px;}
.tg-section-title-full { display: flex; justify-content: space-between; align-items: center; font-size: 16px; font-weight: 600; padding: 0 20px 10px 20px; color: var(--text-primary); }
.view-all { font-size: 14px; color: #007aff; font-weight: normal; cursor: pointer;}
.tg-media-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; width: 100%; }
.media-thumb { width: 100%; aspect-ratio: 1; background-size: cover; background-position: center; transition: filter 0.2s, transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s ease; }
.empty-media { padding: 30px; text-align: center; display: flex; flex-direction: column; align-items: center; }

/* ================= 动态瀑布流专属 CSS ================= */
.waterfall-grid { column-count: 2; column-gap: 12px; padding: 0 12px; }
.xhs-card { break-inside: avoid; margin-bottom: 12px; background: var(--card-bg, #fff); border-radius: 16px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.04); display: flex; flex-direction: column; border: 1px solid rgba(0,0,0,0.05); transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s ease; }
.card-cover { position: relative; width: 100%; background: #f0f0f0; }
.cover-media { width: 100%; max-height: 250px; object-fit: cover; display: block; }
.fake-cover, .doc-cover { width: 100%; height: 180px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px; text-align: center; }
.doc-name { font-size: 14px; font-weight: bold; color: white; margin-top: 10px; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;}
.fake-text { font-size: 18px; font-weight: bold; color: white; text-shadow: 0 2px 4px rgba(0,0,0,0.3); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 4; overflow: hidden; }
.video-badge { position: absolute; top: 10px; right: 10px; background: rgba(0,0,0,0.5); border-radius: 50%; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; }

.card-body { padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.card-title { font-size: 14px; font-weight: 600; line-height: 1.4; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.card-footer { display: flex; justify-content: flex-end; align-items: center; }
.card-like { display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--text-secondary, #666); font-weight: 500;}

/* ================= 动态详情 / 全屏覆盖层 CSS ================= */
.slide-left-enter-active, .slide-left-leave-active { transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); }
.slide-left-enter-from, .slide-left-leave-to { transform: translateX(100%); }

.xhs-detail-overlay { position: fixed; inset: 0; z-index: 200000; display: flex; flex-direction: column; background: var(--app-bg, #f5f5f5); overflow: hidden; will-change: transform;}
.immersive-bg { background-color: #000 !important; }

.tg-header-container { position: absolute; top: calc(env(safe-area-inset-top, 20px) + 12px); left: 15px; right: 15px; display: flex; gap: 10px; z-index: 200001; pointer-events: none; }
.dark-glass { background: rgba(0,0,0,0.4) !important; border-color: rgba(255,255,255,0.15) !important; color: white !important; box-shadow: none !important;}

/* ======== 全屏沉浸视图 ======== */
.immersive-wrapper { height: 100%; width: 100%; position: relative; display: flex; align-items: center; justify-content: center; }
.immersive-media-box { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; overflow: hidden;}
.immersive-media-box video, .immersive-media-box iframe { max-width: 100%; max-height: 100%; width: 100%; height: 100%; object-fit: contain; border: none; }
.immersive-sidebar { position: absolute; right: 15px; bottom: 80px; display: flex; flex-direction: column; gap: 20px; align-items: center; z-index: 10; padding-bottom: env(safe-area-inset-bottom, 20px);}
.immersive-bottom-info { position: absolute; left: 15px; bottom: 30px; width: calc(100% - 80px); color: #fff; z-index: 10; text-shadow: 0 1px 2px rgba(0,0,0,0.5); padding-bottom: env(safe-area-inset-bottom, 20px);}
.i-name { font-size: 16px; font-weight: bold; margin-bottom: 8px;}
.i-content { font-size: 14px; line-height: 1.5; margin-bottom: 8px; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden;}
.i-time { font-size: 12px; opacity: 0.8;}

/* ======== 沉浸模式评论区面板 ======== */
.comment-sheet-overlay { position: absolute; inset: 0; z-index: 200005; display: flex; align-items: flex-end; background: rgba(0,0,0,0.1); }
.comment-sheet { width: 100%; height: 65vh; border-radius: 20px 20px 0 0; display: flex; flex-direction: column; background: var(--app-bg); position: relative;}
.sheet-drag-bar { width: 100%; display: flex; justify-content: center; padding: 12px 0; }
.bar-line { width: 40px; height: 5px; background: #ccc; border-radius: 3px; }
.sheet-title { text-align: center; font-size: 14px; font-weight: bold; padding-bottom: 15px; border-bottom: 0.5px solid rgba(0,0,0,0.05); color: var(--text-primary); }
.sheet-comments-list { flex: 1; overflow-y: auto; padding: 20px; padding-bottom: 100px; -webkit-overflow-scrolling: touch; }
.sheet-input-box { position: absolute; bottom: 0; left: 0; width: 100%; padding: 10px 15px; padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px)); border-top: 0.5px solid rgba(0,0,0,0.05); z-index: 10;}

/* ======== 普通图文视图 ======== */
.detail-scroll-body { flex: 1; overflow-y: auto; overflow-x: hidden; height: 100%; -webkit-overflow-scrolling: touch; padding-bottom: 120px;}
.snap-carousel { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scroll-behavior: smooth; width: 100%; background: #000; }
.snap-carousel::-webkit-scrollbar { display: none; }
.snap-slide { flex: 0 0 100%; width: 100%; scroll-snap-align: start; display: flex; justify-content: center; align-items: center; background: #000;}
.carousel-media { max-width: 100%; max-height: 70vh; object-fit: contain; }
.fake-cover-large { width: 100%; height: 60vh; display: flex; align-items: center; justify-content: center; padding: 40px; text-align: center; }
.fake-text-large { font-size: 28px; font-weight: bold; color: white; text-shadow: 0 4px 8px rgba(0,0,0,0.3); }

.detail-content-box { padding: 20px; }
.d-text { font-size: 16px; line-height: 1.6; margin-bottom: 12px; white-space: pre-wrap;}
.d-time-loc { font-size: 12px; color: var(--text-secondary, #999); }
.emoji-reactions-box { display: flex; justify-content: center; gap: 25px; overflow-x: auto; padding: 15px 20px; margin-bottom: 10px; scrollbar-width: none; width: 100%; }
.emoji-reactions-box::-webkit-scrollbar { display: none; }
.reaction-btn { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 0; flex-shrink: 0; background: transparent !important; border: none;}
.reaction-btn img { width: 44px; height: 44px; }
.r-count { font-size: 12px; font-weight: bold; color: var(--text-secondary, #666); }

/* 🌟 输入框物理挤压动画 */
.detail-interaction-row { display: flex; align-items: center; gap: 10px; padding: 0 20px 20px 20px; width: 100%; overflow: hidden;}
.custom-input-bounce { flex: 1; height: 44px; border-radius: 22px; padding: 0 16px; display: flex; align-items: center; justify-content: space-between; transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1); }
.custom-input-bounce input { width: 100%; border: none; background: transparent; outline: none; font-size: 15px; color: var(--text-primary); }
.send-btn { background: #ff2442; color: white; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0;}
.custom-input-bounce:active { transform: scale(1.02); background: rgba(var(--theme-rgb, 255,255,255), 0.8) !important; }
.custom-input-bounce:active ~ .row-tools { transform: translateX(6px); opacity: 0.8; }
.focused-mode { background: rgba(var(--theme-rgb, 255,255,255), 0.8) !important; }

.row-tools { display: flex; gap: 10px; transition: all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); width: 44px; transform-origin: right center; overflow: visible;}
.hide-tools { width: 0; opacity: 0; transform: scale(0.5); pointer-events: none; }

.comments-section { padding: 20px; }
.c-section-header { display: flex; align-items: center; margin-bottom: 20px; }
.c-section-title { font-size: 14px; font-weight: 600; color: var(--text-secondary, #666); margin: 0; display: flex; align-items: center;}
.c-row { display: flex; gap: 12px; margin-bottom: 20px; }
.c-row-avatar { width: 36px; height: 36px; border-radius: 50%; background: #1890ff; background-size: cover; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold;}
.c-row-main { flex: 1; border-bottom: 0.5px solid rgba(0,0,0,0.05); padding-bottom: 15px; }
.c-row-name { font-size: 13px; color: var(--text-secondary, #666); font-weight: bold; margin-bottom: 4px; }
.c-row-text { font-size: 15px; line-height: 1.5; margin-bottom: 8px; word-break: break-all;}
.c-row-meta { font-size: 12px; color: #999; display: flex; gap: 10px; align-items: center;}
.c-reply-btn { font-weight: bold; color: var(--text-primary, #333); padding: 4px 10px; background: rgba(0,0,0,0.05); border-radius: 12px;}
.c-row-like { display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 12px; font-weight: bold; color: #999; padding-top: 5px;}

/* 搜索页浮层 */
.search-overlay { position: fixed; inset: 0; background: var(--app-bg, #f5f5f5); z-index: 200000; display: flex; flex-direction: column; will-change: transform;}
.search-input-box { flex: 1; display: flex; align-items: center; padding: 0 16px; border-radius: 22px; height: 44px; gap: 8px; pointer-events: auto;}
.search-input-box input { flex: 1; border: none; background: transparent; font-size: 16px; outline: none; height: 100%; color: var(--text-primary);}
.search-body { flex: 1; display: flex; flex-direction: column; overflow-y: auto; -webkit-overflow-scrolling: touch;}
.empty-search { text-align: center; color: #999; font-size: 14px; line-height: 1.6; margin-top: 50px;}
.search-results-list { display: flex; flex-direction: column; }
.s-msg-item { display: flex; gap: 12px; padding: 15px 20px; border-bottom: 0.5px solid rgba(0,0,0,0.05); cursor: pointer;}
.s-msg-item:active { background: rgba(0,0,0,0.02); }
.s-msg-avatar { width: 44px; height: 44px; border-radius: 10px; background-color: #1890ff; background-size: cover; flex-shrink: 0;}
.s-msg-info { flex: 1; display: flex; flex-direction: column; gap: 4px; overflow: hidden;}
.s-msg-top { display: flex; justify-content: space-between; align-items: center;}
.s-msg-name { font-size: 15px; font-weight: bold; color: var(--text-primary);}
.s-msg-time { font-size: 12px; color: #999;}
.s-msg-content { font-size: 14px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;}

.sliding-overlay { position: fixed; inset: 0; background: var(--app-bg); z-index: 100000; display: flex; flex-direction: column; will-change: transform;}
.header-center-info { padding: 0 20px; border-radius: 22px; display: flex; align-items: center; justify-content: center; height: 44px; font-weight: bold; font-size: 16px;}
.overlay-scroll-area { flex: 1; overflow-y: auto; padding-bottom: 40px; -webkit-overflow-scrolling: touch; }
.tg-section-title-card { font-size: 16px; font-weight: 600; padding-bottom: 10px; display: flex; justify-content: space-between; align-items: center;}

.image-preview-overlay { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100dvh !important; background: #000 !important; z-index: 999999 !important; display: flex; justify-content: center; align-items: center; touch-action: none; }
.zoomed-image { max-width: 95vw; max-height: 90vh; object-fit: contain; border-radius: 12px;}

.toast-message { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(0,0,0,0.8); padding: 10px 20px; border-radius: 8px; z-index: 4000; font-size: 14px; color: white; white-space: nowrap; }
.fade-up-enter-active, .fade-up-leave-active { transition: opacity 0.3s, transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1); }
.fade-up-enter-from, .fade-up-leave-to { opacity: 0; transform: translateY(20px); }

/* QR 卡片 */
.qr-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 200000; display: flex; align-items: center; justify-content: center; padding: 20px; }
.qr-card { width: 100%; max-width: 320px; background: white; border-radius: 20px; padding: 30px 25px; box-shadow: 0 15px 50px rgba(0,0,0,0.3); position: relative; overflow: hidden; text-align: center; }
.qr-header-info { display: flex; align-items: center; gap: 15px; margin-bottom: 30px; text-align: left; }
.qr-avatar { width: 64px; height: 64px; border-radius: 16px; background: #07c160; display: flex; align-items: center; justify-content: center; font-size: 26px; background-size: cover; border: 3px solid white; box-shadow: 0 4px 15px rgba(0,0,0,0.1); }
.qr-text-info { display: flex; flex-direction: column; gap: 4px; }
.qr-name { font-size: 20px; font-weight: bold; color: #333; }
.qr-desc { font-size: 13px; color: #888; }
.qr-image-box { position: relative; display: flex; justify-content: center; align-items: center; background: #f9f9fa; padding: 25px; border-radius: 16px; margin: 0 auto; box-shadow: inset 0 2px 10px rgba(0,0,0,0.02); }
.qr-center-logo { position: absolute; width: 48px; height: 48px; background: white; border-radius: 10px; background-size: cover; padding: 4px; background-clip: content-box; border: 4px solid white; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
.qr-tip { font-size: 13px; color: #999; margin-top: 25px; }

:global([data-theme="dark"]) .xhs-card { background: rgba(40,40,40,0.8); border-color: rgba(255,255,255,0.05); }
:global([data-theme="dark"]) .search-card { background: #1c1c1e; }
:global([data-theme="dark"]) .search-input-box { background: #3a3a3c; }
:global([data-theme="dark"]) .search-input-box input { color: #fff; }
:global([data-theme="dark"]) .s-msg-item { border-bottom-color: rgba(0,0,0,0.2); }
:global([data-theme="dark"]) .s-msg-name { color: #fff; }
:global([data-theme="dark"]) .info-label { color: rgba(255,255,255,0.5) !important;}
:global([data-theme="dark"]) .info-value, :global([data-theme="dark"]) .bio-text { color: #fff !important;}
:global([data-theme="dark"]) .qr-card { background: #2c2c2c; }
:global([data-theme="dark"]) .qr-name { color: #fff; }
:global([data-theme="dark"]) .qr-image-box { background: #fff; }
:global([data-theme="dark"]) .tg-section-title-full, :global([data-theme="dark"]) .tg-section-title-card { color: #fff; }
:global([data-theme="dark"]) .custom-input-bounce { background: rgba(255,255,255,0.1); }
:global([data-theme="dark"]) .custom-input-bounce input { color: #fff; }
:global([data-theme="dark"]) .c-reply-btn { background: rgba(255,255,255,0.1); color: #fff;}
:global([data-theme="dark"]) .r-count { color: #ccc; }
:global([data-theme="dark"]) .c-row-main { border-bottom-color: rgba(255,255,255,0.05); }
:global([data-theme="dark"]) .sheet-title { color: #fff; border-bottom-color: rgba(255,255,255,0.1); }
:global([data-theme="dark"]) .sheet-input-box { border-top-color: rgba(255,255,255,0.1); }
</style>