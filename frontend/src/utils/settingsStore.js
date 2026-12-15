import { reactive, watch } from 'vue';

export const LIQUID_GLASS_SCHEMA_VERSION = 3;

export const DEFAULT_LIQUID_GLASS = {
    enabled: true,
    zoom: 1.14,
    bevelRatio: 0.24,
    refract: 0.045,
    reflect: 0.06,
    disp: 0.32,
    blur: 0.0,
    smooth: 0.0
};

const defaultSettings = {
    avatarShape: 'circle',
    fontSize: 'medium',
    fontSizeScale: 1.0,
    showOnlineStatus: true,
    uiMode: 'full', // 'full' 完整版（默认） | 'simple' 简洁版
    showQuickEmojiBar: true, // 输入框上方一键快捷表情包栏开关（简洁模式下强制隐藏）
    refreshRateMode: '120', // '120' 极速高刷（默认） | '60' 标准 | '30' 省电
    highFpsScrollBoost: true, // 滑动高刷渲染加速（彻底解决安卓滚动掉帧至 30fps）
    liquidGlassVersion: LIQUID_GLASS_SCHEMA_VERSION,
    liquidGlass: { ...DEFAULT_LIQUID_GLASS }
};

let savedSettings = {};
try {
    const raw = localStorage.getItem('oochat_global_settings');
    const parsed = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === 'object') savedSettings = parsed;
} catch (_) {
    try { localStorage.removeItem('oochat_global_settings'); } catch (__) {}
}

// 若旧缓存低于最新光学参数版本，自动升级到最新推荐默认参数（保留用户开关状态）
const isLatestGlassSchema = Number(savedSettings.liquidGlassVersion) === LIQUID_GLASS_SCHEMA_VERSION;
const mergedLiquidGlass = isLatestGlassSchema
    ? {
        ...DEFAULT_LIQUID_GLASS,
        ...(savedSettings.liquidGlass && typeof savedSettings.liquidGlass === 'object' ? savedSettings.liquidGlass : {})
    }
    : {
        ...DEFAULT_LIQUID_GLASS,
        enabled: savedSettings.liquidGlass?.enabled !== undefined ? !!savedSettings.liquidGlass.enabled : true
    };

export const globalSettings = reactive({
    ...defaultSettings,
    ...savedSettings,
    liquidGlassVersion: LIQUID_GLASS_SCHEMA_VERSION,
    liquidGlass: mergedLiquidGlass
});

// 立即落盘一次迁移后的默认参数，确保刷新后保持一致
try {
    if (!isLatestGlassSchema) {
        localStorage.setItem('oochat_global_settings', JSON.stringify(globalSettings));
    }
} catch (_) {}

export const resetLiquidGlassSettings = () => {
    Object.assign(globalSettings.liquidGlass, DEFAULT_LIQUID_GLASS);
};

const applyGlobalCSS = (settings) => {
    let styleTag = document.getElementById('dynamic-global-settings');
    if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = 'dynamic-global-settings';
        document.head.appendChild(styleTag);
    }
    
    let cssText = '';
    
    // Avatar shape
    if (settings.avatarShape === 'square') {
        cssText += `
        :root { --avatar-radius: 8px; }
        .item-avatar, .c-avatar, .msg-avatar, .chat-header-avatar, .profile-avatar-large, .avatar, .sidebar .avatar, .tg-avatar-large, .s-avatar {
            border-radius: 8px !important;
        }
        `;
    } else {
        cssText += `
        :root { --avatar-radius: 50%; }
        .item-avatar, .c-avatar, .msg-avatar, .chat-header-avatar, .profile-avatar-large, .avatar, .sidebar .avatar, .tg-avatar-large, .s-avatar {
            border-radius: 50% !important;
        }
        `;
    }
    
    // Font size - 支持无极连续字号调节
    let scale = typeof settings.fontSizeScale === 'number' ? settings.fontSizeScale : 1.0;
    if (!settings.fontSizeScale && typeof settings.fontSize === 'string') {
        if (settings.fontSize === 'xsmall') scale = 0.8;
        else if (settings.fontSize === 'small') scale = 0.9;
        else if (settings.fontSize === 'medium') scale = 1.0;
        else if (settings.fontSize === 'large') scale = 1.15;
        else if (settings.fontSize === 'xlarge') scale = 1.35;
        else if (settings.fontSize === 'xxlarge') scale = 1.6;
    }
    
    cssText += `
    :root {
        --global-font-scale: ${scale};
    }
    .item-info .name, .msg-content-area, .message-row, .text-content, .msg-content-area * {
        font-size: calc(${scale}rem) !important;
    }
    `;

    // Online status
    if (!settings.showOnlineStatus) {
        cssText += `
        .online-indicator, .status-dot {
            display: none !important;
        }
        `;
    }

    // 界面模式：完整版(full) / 简洁版(simple)
    const uiMode = settings.uiMode === 'simple' ? 'simple' : 'full';
    document.documentElement.setAttribute('data-ui-mode', uiMode);

    if (uiMode === 'simple') {
        cssText += `
        /* 简洁版 - 移动端：用 ID 级超高权重彻底隐藏底栏四大切换、底栏搜索球以及全站所有页面左上角返回按钮，全局只留一个 oo 飞船 */
        @media (max-width: 768px) {
            html[data-ui-mode="simple"] body #app .ios-liquid-nav-container,
            html[data-ui-mode="simple"] body #app .ios-liquid-nav-container *,
            html[data-ui-mode="simple"] body #app .cloud-liquid-nav,
            html[data-ui-mode="simple"] body #app .liquid-circle {
                display: none !important;
                visibility: hidden !important;
                pointer-events: none !important;
            }
            /* 精准隐藏各页面左上角返回按钮（保留聊天精灵与右上角设置、换背景、新建文件夹、上传等功能按钮） */
            html[data-ui-mode="simple"] body #app .floating-header > .header-left-btn:first-child:not(.sprite-header-trigger),
            html[data-ui-mode="simple"] body #app .store-header > .header-left-btn:first-child,
            html[data-ui-mode="simple"] body #app .tg-header > .header-icon-btn:first-child,
            html[data-ui-mode="simple"] body #app .tg-header-container > .header-circle-btn:first-child:not(.sprite-header-trigger),
            html[data-ui-mode="simple"] body #app .tg-header-container > .header-left-btn:first-child:not(.sprite-header-trigger),
            html[data-ui-mode="simple"] body #app .preview-top-bar > .header-left-btn:first-child,
            html[data-ui-mode="simple"] body #app .detail-floating-header > .header-circle-btn:first-child,
            html[data-ui-mode="simple"] body #app .detail-top-bar > .header-left-btn:first-child,
            html[data-ui-mode="simple"] body #app .inline-web-topbar > .header-left-btn:first-child,
            html[data-ui-mode="simple"] body #app .loc-back,
            html[data-ui-mode="simple"] body #app .profile-back-btn,
            html[data-ui-mode="simple"] body #app .back-btn-left {
                display: none !important;
            }
            /* 简洁模式下强制隐藏聊天输入框上方的快捷表情包条 */
            html[data-ui-mode="simple"] body #app .quick-sticker-strip {
                display: none !important;
            }
            html[data-ui-mode="simple"] body #app .chat-list-panel .scroll-list-area,
            html[data-ui-mode="simple"] body #app .xhs-scroll-area {
                padding-bottom: 20px !important;
            }
        }

        /* 简洁版 - 电脑端：ID 级超高权重彻底压制 Vue scoped [data-v-xxx] 与 html.is-mac，
           彻底消除右侧与底部灰白横条，剥离我的页面/小红书/聊天/联系人全部圆角矩形框，100vw × 100vh 真满屏贴边 */
        @media (min-width: 769px) {
            :root,
            html[data-ui-mode="simple"],
            html[data-ui-mode="simple"].is-mac {
                --sidebar-width: 0px !important;
            }
            html[data-ui-mode="simple"],
            html[data-ui-mode="simple"] body,
            html[data-ui-mode="simple"] body #app,
            html[data-ui-mode="simple"] body #app .app-root-container {
                width: 100vw !important;
                height: 100vh !important;
                max-width: 100vw !important;
                max-height: 100vh !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: hidden !important;
                border-radius: 0 !important;
                border: none !important;
                box-shadow: none !important;
            }
            html[data-ui-mode="simple"] body #app .sidebar.desktop-only {
                display: none !important;
                width: 0 !important;
                min-width: 0 !important;
                max-width: 0 !important;
            }
            html[data-ui-mode="simple"] body #app .app-wrapper,
            html[data-ui-mode="simple"] body #app .layout-container {
                width: 100vw !important;
                height: 100vh !important;
                max-width: 100vw !important;
                max-height: 100vh !important;
                margin: 0 !important;
                padding: 0 !important;
                border-radius: 0 !important;
                box-shadow: none !important;
                border: none !important;
            }
            html[data-ui-mode="simple"] body #app .main-content-track {
                width: 100vw !important;
                height: 100vh !important;
                max-width: 100vw !important;
                padding: 0 !important;
                margin: 0 !important;
                border-radius: 0 !important;
            }
            html[data-ui-mode="simple"] body #app .track-pane,
            html[data-ui-mode="simple"] body #app .track-pane.pc-active {
                width: 100vw !important;
                height: 100vh !important;
                gap: 0 !important;
                padding: 0 !important;
                margin: 0 !important;
                border-radius: 0 !important;
            }
            html[data-ui-mode="simple"] body #app .chat-list-panel {
                height: 100vh !important;
                border-radius: 0 !important;
                box-shadow: none !important;
                border: none !important;
                border-right: 1px solid rgba(128, 128, 128, 0.16) !important;
            }
            html[data-ui-mode="simple"] body #app .desktop-only-chat,
            html[data-ui-mode="simple"] body #app .chat-main-panel,
            html[data-ui-mode="simple"] body #app .my-profile-desktop-card,
            html[data-ui-mode="simple"] body #app .placeholder-welcome,
            html[data-ui-mode="simple"] body #app .contacts-layout-split .desktop-only-chat,
            html[data-ui-mode="simple"] body #app .tg-profile-container,
            html[data-ui-mode="simple"] body #app .xhs-discover-container,
            html[data-ui-mode="simple"] body #app .xhs-detail-overlay {
                width: 100% !important;
                height: 100vh !important;
                border-radius: 0 !important;
                box-shadow: none !important;
                border: none !important;
                margin: 0 !important;
            }
            html[data-ui-mode="simple"] body #app .global-profile-overlay {
                top: 0 !important;
                bottom: 0 !important;
                right: 0 !important;
                left: 320px !important;
                border-radius: 0 !important;
                box-shadow: none !important;
                border: none !important;
            }
            html[data-ui-mode="simple"] body #app .sliding-overlay {
                border-radius: 0 !important;
                box-shadow: none !important;
                border: none !important;
            }
        }
        `;
    }
    
    // 小红书沉浸式视频/文档「纯净全屏播放」模式：电脑版完整版下也彻底隐藏左侧边栏并去掉圆角矩形框，全屏铺满演示
    cssText += `
    html[data-xhs-fullscreen="true"],
    html[data-xhs-fullscreen="true"].is-mac {
        --sidebar-width: 0px !important;
    }
    html[data-xhs-fullscreen="true"] body #app .sidebar.desktop-only,
    html[data-xhs-fullscreen="true"] .oo-ship-anchor,
    html[data-xhs-fullscreen="true"] .ios-liquid-nav-container {
        display: none !important;
        width: 0 !important;
        min-width: 0 !important;
    }
    html[data-xhs-fullscreen="true"] body #app .app-wrapper,
    html[data-xhs-fullscreen="true"] body #app .layout-container,
    html[data-xhs-fullscreen="true"] body #app .main-content-track,
    html[data-xhs-fullscreen="true"] body #app .track-pane,
    html[data-xhs-fullscreen="true"] body #app .xhs-discover-container {
        width: 100vw !important;
        height: 100vh !important;
        max-width: 100vw !important;
        max-height: 100vh !important;
        margin: 0 !important;
        padding: 0 !important;
        border-radius: 0 !important;
        border: none !important;
        box-shadow: none !important;
    }
    html[data-xhs-fullscreen="true"] body #app .xhs-detail-overlay {
        position: fixed !important;
        inset: 0 !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        max-width: 100vw !important;
        max-height: 100vh !important;
        margin: 0 !important;
        border-radius: 0 !important;
        border: none !important;
        box-shadow: none !important;
        z-index: 999950 !important;
    }
    `;

    // 液态玻璃总开关与刷新率流畅度引擎状态同步到根节点属性
    const lgEnabled = settings.liquidGlass?.enabled !== false;
    document.documentElement.setAttribute('data-liquid-glass', lgEnabled ? 'on' : 'off');

    const fpsMode = ['120', '60', '30'].includes(String(settings.refreshRateMode)) ? String(settings.refreshRateMode) : '120';
    const highBoost = settings.highFpsScrollBoost !== false;
    document.documentElement.setAttribute('data-fps-mode', fpsMode);
    document.documentElement.setAttribute('data-high-fps-boost', highBoost ? '1' : '0');

    const isAndroidUA = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
    if (isAndroidUA) {
        document.documentElement.classList.add('is-android');
    }

    if (highBoost) {
        cssText += `
        /* 无损滑动流畅度优化：不破坏任何液态玻璃实时渲染，仅优化滚动边界阻尼 */
        .scroll-list-area, .messages-container, .xhs-scroll-area, .oo-subpage-scroll, .oo-pdf-scroll-stage {
            -webkit-overflow-scrolling: touch;
            overscroll-behavior-y: contain;
        }
        `;
    }

    styleTag.innerHTML = cssText;
};

// Initial apply
applyGlobalCSS(globalSettings);

watch(globalSettings, (newVal) => {
    localStorage.setItem('oochat_global_settings', JSON.stringify(newVal));
    applyGlobalCSS(newVal);
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('liquid-glass-config-changed', { detail: newVal.liquidGlass }));
    }
}, { deep: true });
