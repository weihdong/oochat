// 客户端设备唯一标识与平台/浏览器信息识别工具

const DEVICE_ID_STORAGE_KEY = 'oochat_device_id';

export function getOrCreateDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (!id || id.length < 8) {
      const rand =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().replace(/-/g, '')
          : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      id = `dev_${rand.slice(0, 24)}`;
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
    }
    return id;
  } catch (_) {
    return `dev_temp_${Date.now().toString(36)}`;
  }
}

export function detectClientDeviceInfo() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const platform = typeof navigator !== 'undefined' ? navigator.platform || '' : '';
  const isElectron = /Electron/i.test(ua) || (typeof window !== 'undefined' && !!window.electronAPI);
  const isPlusApp = typeof window !== 'undefined' && typeof window.plus !== 'undefined';

  let os = '未知系统';
  let deviceType = 'desktop';

  if (/iPhone/i.test(ua)) {
    os = 'iOS';
    deviceType = 'mobile';
  } else if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)) {
    os = 'iPadOS';
    deviceType = 'tablet';
  } else if (/HarmonyOS|OpenHarmony/i.test(ua)) {
    os = 'HarmonyOS';
    deviceType = 'mobile';
  } else if (/Android/i.test(ua)) {
    os = 'Android';
    deviceType = 'mobile';
  } else if (/Mac OS X|Macintosh/i.test(ua) || /Mac/i.test(platform)) {
    os = 'macOS';
    deviceType = 'desktop';
  } else if (/Windows/i.test(ua)) {
    os = 'Windows';
    deviceType = 'desktop';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
    deviceType = 'desktop';
  }

  let browser = '浏览器';
  if (isElectron) browser = 'ooChat 桌面端';
  else if (isPlusApp) browser = 'ooChat App';
  else if (/MicroMessenger/i.test(ua)) browser = '微信内置浏览器';
  else if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let deviceName = `${os} · ${browser}`;
  if (isPlusApp) deviceName = `${os} 客户端`;
  else if (isElectron) deviceName = `${os} 桌面客户端`;
  else if (/iPhone/i.test(ua)) deviceName = `iPhone (${browser})`;
  else if (os === 'iPadOS') deviceName = `iPad (${browser})`;
  else if (/Mac OS X|Macintosh/i.test(ua)) deviceName = `Mac (${browser})`;
  else if (/Windows/i.test(ua)) deviceName = `Windows 电脑 (${browser})`;
  else if (os === 'Android') deviceName = `Android 手机 (${browser})`;

  return {
    deviceId: getOrCreateDeviceId(),
    deviceName,
    os,
    browser,
    deviceType
  };
}
