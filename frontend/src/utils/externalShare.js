// 统一外部链接分享与微信/QQ/系统原生分享面板唤起工具

export async function copyToClipboard(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {}
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    return true;
  } catch (_) {
    return false;
  }
}

export function canUseNativeSystemShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

/**
 * 调用系统原生分享面板（iOS / Android 可直接选择微信、QQ、隔空投送、短信等所有已安装应用）
 * 若当前环境不支持 Web Share API，则自动复制分享文案并回调提示
 */
export async function invokeSystemShare({ title, text, url }, onToast) {
  const shareText = [text, url].filter(Boolean).join('\n');
  if (canUseNativeSystemShare()) {
    try {
      await navigator.share({ title: title || 'ooChat 分享', text: text || title || '', url });
      return true;
    } catch (err) {
      // 用户主动取消系统分享面板不报错
      if (err && (err.name === 'AbortError' || String(err).includes('cancel'))) {
        return false;
      }
    }
  }
  await copyToClipboard(shareText);
  if (onToast) onToast('分享链接已复制，可直接粘贴到微信 / QQ 发送');
  return true;
}

/**
 * 复制分享口令并尝试拉起指定外部应用（微信 / QQ）
 */
export async function launchAppWithShare(appType, shareText, onToast) {
  await copyToClipboard(shareText);
  const isMobileDevice =
    typeof navigator !== 'undefined' &&
    /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent || '');

  if (appType === 'wechat') {
    if (onToast) onToast('已复制分享链接，正在打开微信...');
    if (isMobileDevice) {
      setTimeout(() => {
        try { window.location.href = 'weixin://'; } catch (_) {}
      }, 160);
    } else if (onToast) {
      onToast('已复制分享链接，请打开微信粘贴发送');
    }
    return;
  }

  if (appType === 'qq') {
    if (onToast) onToast('已复制分享链接，正在打开 QQ...');
    if (isMobileDevice) {
      setTimeout(() => {
        try { window.location.href = 'mqq://'; } catch (_) {}
      }, 160);
    } else if (onToast) {
      onToast('已复制分享链接，请打开 QQ 粘贴发送');
    }
  }
}
