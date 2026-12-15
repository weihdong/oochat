// 全能表情包与原创高清矢量贴纸引擎（零外链、永不裂图、极速秒开、全端同步）
import { getApiBase } from './endpoint';

const CUSTOM_STICKERS_KEY = 'oochat_custom_stickers_v1';
const RECENT_STICKERS_KEY = 'oochat_recent_stickers_v1';

// 将 SVG 文本安全编码为 Data URI，兼容中文字符与全端浏览器
function svgToDataUri(svgStr) {
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svgStr.replace(/\s+/g, ' ').trim());
}

// 1. 构建「耙耙柑·oo家族」立体渐变矢量表情贴纸
function buildCitrusStickerSvg({ bg1, bg2, face, blush = '#ff7b7b', badge = '', label, labelBg = '#ff6b00', accent = '#fff4e0' }) {
  const faces = {
    happy: `<circle cx="48" cy="64" r="5" fill="#2d1a0a"/><circle cx="72" cy="64" r="5" fill="#2d1a0a"/><circle cx="46.5" cy="62.5" r="1.8" fill="#fff"/><circle cx="70.5" cy="62.5" r="1.8" fill="#fff"/><path d="M52 74 Q60 82 68 74" stroke="#2d1a0a" stroke-width="3.2" stroke-linecap="round" fill="none"/>`,
    wink: `<circle cx="48" cy="64" r="5" fill="#2d1a0a"/><circle cx="46.5" cy="62.5" r="1.8" fill="#fff"/><path d="M66 64 Q72 58 78 64" stroke="#2d1a0a" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="M52 74 Q60 81 68 74" stroke="#2d1a0a" stroke-width="3.2" stroke-linecap="round" fill="none"/>`,
    love: `<path d="M48 69 C41 63 40 56 45 55 C47.5 54.5 48 57 48 57 C48 57 48.5 54.5 51 55 C56 56 55 63 48 69 Z" fill="#ff2e63"/><path d="M72 69 C65 63 64 56 69 55 C71.5 54.5 72 57 72 57 C72 57 72.5 54.5 75 55 C80 56 79 63 72 69 Z" fill="#ff2e63"/><path d="M53 75 Q60 82 67 75" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round" fill="none"/>`,
    cry: `<path d="M42 63 Q48 59 53 63" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M67 63 Q72 59 78 63" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M46 67 Q44 76 47 80 Q50 76 48 67 Z" fill="#4cc9f0"/><path d="M74 67 Q72 76 75 80 Q78 76 76 67 Z" fill="#4cc9f0"/><path d="M54 78 Q60 72 66 78" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round" fill="none"/>`,
    cool: `<rect x="37" y="57" width="21" height="12" rx="4" fill="#18181b"/><rect x="62" y="57" width="21" height="12" rx="4" fill="#18181b"/><line x1="58" y1="62" x2="62" y2="62" stroke="#18181b" stroke-width="3"/><line x1="41" y1="60" x2="47" y2="66" stroke="rgba(255,255,255,0.45)" stroke-width="2" stroke-linecap="round"/><line x1="66" y1="60" x2="72" y2="66" stroke="rgba(255,255,255,0.45)" stroke-width="2" stroke-linecap="round"/><path d="M53 76 Q61 81 69 74" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round" fill="none"/>`,
    shock: `<circle cx="48" cy="63" r="6" fill="#fff" stroke="#2d1a0a" stroke-width="2.5"/><circle cx="48" cy="63" r="2.5" fill="#2d1a0a"/><circle cx="72" cy="63" r="6" fill="#fff" stroke="#2d1a0a" stroke-width="2.5"/><circle cx="72" cy="63" r="2.5" fill="#2d1a0a"/><ellipse cx="60" cy="77" rx="5.5" ry="7" fill="#2d1a0a"/>`,
    sleep: `<path d="M42 64 Q48 69 54 64" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M66 64 Q72 69 78 64" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="60" cy="75" r="3" fill="#2d1a0a"/><text x="82" y="42" font-size="14" font-weight="900" fill="#6366f1">Z</text><text x="93" y="30" font-size="11" font-weight="900" fill="#818cf8">z</text>`,
    speechless: `<line x1="42" y1="64" x2="54" y2="64" stroke="#2d1a0a" stroke-width="3.2" stroke-linecap="round"/><line x1="66" y1="64" x2="78" y2="64" stroke="#2d1a0a" stroke-width="3.2" stroke-linecap="round"/><line x1="54" y1="76" x2="66" y2="76" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round"/><path d="M84 48 Q88 55 84 59 Q80 55 84 48 Z" fill="#38bdf8"/>`,
    peek: `<circle cx="48" cy="62" r="5.5" fill="#2d1a0a"/><circle cx="72" cy="62" r="5.5" fill="#2d1a0a"/><circle cx="50" cy="60.5" r="2" fill="#fff"/><circle cx="74" cy="60.5" r="2" fill="#fff"/><path d="M55 75 Q60 77 65 75" stroke="#2d1a0a" stroke-width="2.8" stroke-linecap="round" fill="none"/>`,
    angry: `<line x1="42" y1="57" x2="54" y2="62" stroke="#2d1a0a" stroke-width="3.2" stroke-linecap="round"/><line x1="78" y1="57" x2="66" y2="62" stroke="#2d1a0a" stroke-width="3.2" stroke-linecap="round"/><circle cx="48" cy="66" r="4.2" fill="#2d1a0a"/><circle cx="72" cy="66" r="4.2" fill="#2d1a0a"/><path d="M52 79 Q60 72 68 79" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round" fill="none"/>`,
    dizzy: `<path d="M43 59 L53 69 M53 59 L43 69" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round"/><path d="M67 59 L77 69 M77 59 L67 69" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round"/><path d="M51 77 Q55 73 60 77 T69 77" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round" fill="none"/>`,
    star: `<text x="41" y="69" font-size="16">⭐</text><text x="65" y="69" font-size="16">⭐</text><path d="M51 74 Q60 84 69 74" stroke="#2d1a0a" stroke-width="3.2" stroke-linecap="round" fill="none"/>`
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <radialGradient id="g" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </radialGradient>
      <filter id="s" x="-15%" y="-15%" width="130%" height="130%">
        <feDropShadow dx="0" dy="4" stdDeviation="3.5" flood-color="rgba(180,82,12,0.22)"/>
      </filter>
    </defs>
    <circle cx="60" cy="60" r="52" fill="${accent}" opacity="0.65"/>
    <ellipse cx="60" cy="96" rx="30" ry="7" fill="rgba(120,60,10,0.12)"/>
    <g filter="url(#s)">
      <path d="M58 27 Q62 14 78 16 Q71 29 59 29 Z" fill="#46a340"/>
      <path d="M57 27 Q49 17 38 22 Q45 31 57 29 Z" fill="#5ec24e"/>
      <path d="M60 28 C44 28 24 41 24 64 C24 85 40 94 60 94 C80 94 96 85 96 64 C96 41 76 28 60 28 Z" fill="url(#g)"/>
      <ellipse cx="44" cy="44" rx="11" ry="6" transform="rotate(-24 44 44)" fill="rgba(255,255,255,0.34)"/>
      <ellipse cx="38" cy="71" rx="6.5" ry="3.8" fill="${blush}" opacity="0.55"/>
      <ellipse cx="82" cy="71" rx="6.5" ry="3.8" fill="${blush}" opacity="0.55"/>
      ${faces[face] || faces.happy}
    </g>
    ${badge ? `<text x="92" y="34" font-size="22" text-anchor="middle">${badge}</text>` : ''}
    <rect x="14" y="93" width="92" height="23" rx="11.5" fill="${labelBg}" stroke="#ffffff" stroke-width="2.4"/>
    <text x="60" y="109" font-size="12.5" font-weight="800" fill="#ffffff" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif">${label}</text>
  </svg>`;
  return svgToDataUri(svg);
}

// 2. 构建「全网热梗 · 精神状态」高审美潮玩梗图贴纸
function buildMemeStickerSvg({ c1, c2, emoji, topTag = '', mainText, subText = '', textColor = '#ffffff', strokeColor = '#18181b' }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="mg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
    </defs>
    <rect x="8" y="10" width="104" height="100" rx="26" fill="url(#mg)" stroke="#ffffff" stroke-width="3.5"/>
    <circle cx="26" cy="26" r="14" fill="rgba(255,255,255,0.18)"/>
    <circle cx="96" cy="92" r="18" fill="rgba(255,255,255,0.14)"/>
    ${topTag ? `<rect x="28" y="15" width="64" height="16" rx="8" fill="rgba(0,0,0,0.22)"/><text x="60" y="26.5" font-size="9.5" font-weight="700" fill="#fff" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif">${topTag}</text>` : ''}
    <text x="60" y="${topTag ? 66 : 58}" font-size="38" text-anchor="middle">${emoji}</text>
    <text x="60" y="${subText ? 91 : 96}" font-size="${mainText.length > 4 ? 14 : 17}" font-weight="900" fill="${textColor}" stroke="${strokeColor}" stroke-width="3.2" paint-order="stroke" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif">${mainText}</text>
    ${subText ? `<text x="60" y="104" font-size="10" font-weight="700" fill="rgba(255,255,255,0.92)" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif">${subText}</text>` : ''}
  </svg>`;
  return svgToDataUri(svg);
}

// 3. 构建「软萌小动物 · 卡皮巴拉 / 修狗 / 猫猫 / 熊熊」矢量角色贴纸
function buildAnimalStickerSvg({ species, mood = 'happy', label, labelBg = '#18181b', bg = '#fff7ed', badge = '' }) {
  let body = '';
  if (species === 'capybara') {
    body = `
      <ellipse cx="40" cy="37" rx="8" ry="6" fill="#9c6b43"/>
      <ellipse cx="80" cy="37" rx="8" ry="6" fill="#9c6b43"/>
      <rect x="26" y="34" width="68" height="56" rx="28" fill="#b88454"/>
      <ellipse cx="60" cy="69" rx="20" ry="13" fill="#d9b084"/>
      <circle cx="54" cy="64" r="2.2" fill="#3d2412"/><circle cx="66" cy="64" r="2.2" fill="#3d2412"/>
      <path d="M55 72 Q60 76 65 72" stroke="#3d2412" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <line x1="39" y1="53" x2="49" y2="53" stroke="#3d2412" stroke-width="3" stroke-linecap="round"/>
      <line x1="71" y1="53" x2="81" y2="53" stroke="#3d2412" stroke-width="3" stroke-linecap="round"/>
      <circle cx="60" cy="27" r="9" fill="#ff8a1c"/><path d="M60 18 Q64 13 69 16" stroke="#3da340" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    `;
  } else if (species === 'cat') {
    const face = mood === 'angry'
      ? `<line x1="42" y1="53" x2="52" y2="58" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round"/><line x1="78" y1="53" x2="68" y2="58" stroke="#2d1a0a" stroke-width="3" stroke-linecap="round"/><circle cx="47" cy="62" r="4" fill="#2d1a0a"/><circle cx="73" cy="62" r="4" fill="#2d1a0a"/><path d="M54 74 Q60 68 66 74" stroke="#2d1a0a" stroke-width="2.8" fill="none" stroke-linecap="round"/>`
      : mood === 'cry'
      ? `<circle cx="47" cy="60" r="4.8" fill="#2d1a0a"/><circle cx="73" cy="60" r="4.8" fill="#2d1a0a"/><circle cx="45.5" cy="58.5" r="1.8" fill="#fff"/><circle cx="71.5" cy="58.5" r="1.8" fill="#fff"/><ellipse cx="47" cy="70" rx="2.5" ry="5" fill="#60a5fa"/><ellipse cx="73" cy="70" rx="2.5" ry="5" fill="#60a5fa"/><path d="M55 73 Q60 70 65 73" stroke="#2d1a0a" stroke-width="2.5" fill="none"/>`
      : `<circle cx="47" cy="60" r="4.8" fill="#2d1a0a"/><circle cx="73" cy="60" r="4.8" fill="#2d1a0a"/><circle cx="45.5" cy="58.5" r="1.8" fill="#fff"/><circle cx="71.5" cy="58.5" r="1.8" fill="#fff"/><path d="M53 69 Q56.5 73 60 69 Q63.5 73 67 69" stroke="#2d1a0a" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    body = `
      <polygon points="31,45 36,20 54,35" fill="#fff1f2" stroke="#f472b6" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="89,45 84,20 66,35" fill="#fff1f2" stroke="#f472b6" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="35,41 38,26 49,35" fill="#fda4af"/>
      <polygon points="85,41 82,26 71,35" fill="#fda4af"/>
      <ellipse cx="60" cy="62" rx="34" ry="29" fill="#ffffff" stroke="#fbcfe8" stroke-width="2.5"/>
      <ellipse cx="38" cy="68" rx="6" ry="3.5" fill="#fda4af" opacity="0.65"/>
      <ellipse cx="82" cy="68" rx="6" ry="3.5" fill="#fda4af" opacity="0.65"/>
      <polygon points="57,64 63,64 60,67" fill="#fb7185"/>
      ${face}
    `;
  } else if (species === 'dog') {
    body = `
      <ellipse cx="30" cy="54" rx="11" ry="22" transform="rotate(14 30 54)" fill="#d99b52"/>
      <ellipse cx="90" cy="54" rx="11" ry="22" transform="rotate(-14 90 54)" fill="#d99b52"/>
      <ellipse cx="60" cy="60" rx="33" ry="30" fill="#fde6c4"/>
      <ellipse cx="60" cy="70" rx="16" ry="12" fill="#fff7eb"/>
      <circle cx="47" cy="57" r="4.8" fill="#2d1a0a"/><circle cx="73" cy="57" r="4.8" fill="#2d1a0a"/>
      <circle cx="45.5" cy="55.5" r="1.8" fill="#fff"/><circle cx="71.5" cy="55.5" r="1.8" fill="#fff"/>
      <ellipse cx="60" cy="65" rx="5" ry="3.6" fill="#2d1a0a"/>
      <path d="M53 72 Q60 79 67 72" stroke="#2d1a0a" stroke-width="2.8" fill="none" stroke-linecap="round"/>
      <ellipse cx="60" cy="77" rx="4" ry="4.5" fill="#fb7185"/>
      <ellipse cx="38" cy="66" rx="5.5" ry="3.2" fill="#fca5a5" opacity="0.6"/>
      <ellipse cx="82" cy="66" rx="5.5" ry="3.2" fill="#fca5a5" opacity="0.6"/>
    `;
  } else {
    body = `
      <circle cx="35" cy="34" r="12" fill="#c08552"/><circle cx="35" cy="34" r="6" fill="#f3d5b5"/>
      <circle cx="85" cy="34" r="12" fill="#c08552"/><circle cx="85" cy="34" r="6" fill="#f3d5b5"/>
      <ellipse cx="60" cy="61" rx="34" ry="30" fill="#d49a6a"/>
      <ellipse cx="60" cy="69" rx="15" ry="12" fill="#fae5d3"/>
      <circle cx="47" cy="56" r="4.6" fill="#2d1a0a"/><circle cx="73" cy="56" r="4.6" fill="#2d1a0a"/>
      <circle cx="45.5" cy="54.5" r="1.7" fill="#fff"/><circle cx="71.5" cy="54.5" r="1.7" fill="#fff"/>
      <ellipse cx="60" cy="64" rx="4.8" ry="3.4" fill="#3d2412"/>
      <path d="M54 71 Q60 76 66 71" stroke="#3d2412" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <ellipse cx="38" cy="66" rx="6" ry="3.5" fill="#fb7185" opacity="0.5"/>
      <ellipse cx="82" cy="66" rx="6" ry="3.5" fill="#fb7185" opacity="0.5"/>
    `;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <circle cx="60" cy="58" r="50" fill="${bg}"/>
    ${body}
    ${badge ? `<text x="95" y="34" font-size="22" text-anchor="middle">${badge}</text>` : ''}
    <rect x="14" y="93" width="92" height="23" rx="11.5" fill="${labelBg}" stroke="#ffffff" stroke-width="2.4"/>
    <text x="60" y="109" font-size="12.5" font-weight="800" fill="#ffffff" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif">${label}</text>
  </svg>`;
  return svgToDataUri(svg);
}

// 4. 构建「心动贴贴 · 亲密关系」矢量贴纸
function buildLoveStickerSvg({ c1, c2, icon, label, badge = '✨' }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <radialGradient id="lg" cx="32%" cy="28%" r="74%">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </radialGradient>
    </defs>
    <circle cx="60" cy="56" r="46" fill="url(#lg)" stroke="#ffffff" stroke-width="3"/>
    <text x="24" y="32" font-size="16">${badge}</text>
    <text x="95" y="34" font-size="15">💕</text>
    <text x="60" y="70" font-size="44" text-anchor="middle">${icon}</text>
    <rect x="14" y="92" width="92" height="24" rx="12" fill="#ff3b7f" stroke="#ffffff" stroke-width="2.5"/>
    <text x="60" y="108.5" font-size="12.5" font-weight="800" fill="#ffffff" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif">${label}</text>
  </svg>`;
  return svgToDataUri(svg);
}

// ================= 完整贴纸包定义（76 款原创高清动态矢量大表情） =================
export const STICKER_PACKS = [
  {
    id: 'citrus',
    name: '耙耙柑',
    icon: '🍊',
    desc: 'ooChat 专属高颜值耙耙柑家族',
    items: [
      { id: 'cit_morning', label: '早安元气', keywords: '早安 早上好 元气 太阳 开心', anim: 'bounce', url: buildCitrusStickerSvg({ bg1: '#ffce67', bg2: '#ff7d1a', face: 'happy', badge: '☀️', label: '早安元气', labelBg: '#f97316' }) },
      { id: 'cit_hug', label: '贴贴抱抱', keywords: '贴贴 抱抱 喜欢 爱你 蹭蹭', anim: 'wiggle', url: buildCitrusStickerSvg({ bg1: '#ffca7a', bg2: '#ff7024', face: 'love', badge: '💗', label: '贴贴抱抱', labelBg: '#ec4899' }) },
      { id: 'cit_fish', label: '摸鱼中', keywords: '摸鱼 上班 上课 划水 偷懒', anim: 'float', url: buildCitrusStickerSvg({ bg1: '#ffd470', bg2: '#f58220', face: 'cool', badge: '🐟', label: '正在摸鱼', labelBg: '#0ea5e9' }) },
      { id: 'cit_nice', label: '赞爆了', keywords: '赞 厉害 牛 棒 优秀 666', anim: 'pop', url: buildCitrusStickerSvg({ bg1: '#ffd86b', bg2: '#ff7b14', face: 'star', badge: '👍', label: '赞爆了!', labelBg: '#16a34a' }) },
      { id: 'cit_cry', label: '委屈巴巴', keywords: '哭 委屈 难过 呜呜 惨', anim: 'wiggle', url: buildCitrusStickerSvg({ bg1: '#ffc266', bg2: '#e86815', face: 'cry', badge: '💧', label: '委屈巴巴', labelBg: '#3b82f6' }) },
      { id: 'cit_spin', label: '开心转圈', keywords: '开心 快乐 哈哈 好耶 撒花', anim: 'bounce', url: buildCitrusStickerSvg({ bg1: '#ffe07d', bg2: '#ff8a1f', face: 'wink', badge: '🎉', label: '开心转圈', labelBg: '#f59e0b' }) },
      { id: 'cit_honest', label: '已老实', keywords: '老实 认错 乖 闭嘴 放过', anim: 'float', url: buildCitrusStickerSvg({ bg1: '#ffc978', bg2: '#eb741a', face: 'speechless', badge: '🙏', label: '已老实', labelBg: '#64748b' }) },
      { id: 'cit_go', label: '冲鸭!', keywords: '冲 加油 干饭 走起 出发', anim: 'pop', url: buildCitrusStickerSvg({ bg1: '#ffd666', bg2: '#ff6600', face: 'star', badge: '🔥', label: '冲冲冲!', labelBg: '#ef4444' }) },
      { id: 'cit_night', label: '晚安好梦', keywords: '晚安 睡觉 困 休息 梦', anim: 'float', url: buildCitrusStickerSvg({ bg1: '#f5b971', bg2: '#d96b27', face: 'sleep', badge: '🌙', label: '晚安好梦', labelBg: '#6366f1', accent: '#e0e7ff' }) },
      { id: 'cit_thx', label: '谢谢老板', keywords: '谢谢 感谢 红包 老板 栓Q', anim: 'bounce', url: buildCitrusStickerSvg({ bg1: '#ffe075', bg2: '#ff7b00', face: 'love', badge: '🧧', label: '谢谢老板', labelBg: '#dc2626' }) },
      { id: 'cit_peek', label: '暗中观察', keywords: '观察 偷看 吃瓜 看看 盯', anim: 'wiggle', url: buildCitrusStickerSvg({ bg1: '#ffcf70', bg2: '#f27816', face: 'peek', badge: '👀', label: '暗中观察', labelBg: '#0f766e' }) },
      { id: 'cit_shock', label: '震惊呆住', keywords: '震惊 惊讶 啊 离谱 什么', anim: 'pop', url: buildCitrusStickerSvg({ bg1: '#ffd06e', bg2: '#ff6a1a', face: 'shock', badge: '⚡', label: '我震惊了', labelBg: '#7c3aed' }) },
      { id: 'cit_heart', label: '比心心', keywords: '比心 爱心 喜欢 爱你 么么', anim: 'pulse', url: buildCitrusStickerSvg({ bg1: '#ffd480', bg2: '#ff7b29', face: 'wink', badge: '🫶', label: '给你比心', labelBg: '#f43f5e' }) },
      { id: 'cit_angry', label: '气鼓鼓', keywords: '生气 哼 讨厌 气死 烦', anim: 'wiggle', url: buildCitrusStickerSvg({ bg1: '#ffb35c', bg2: '#e64917', face: 'angry', badge: '💢', label: '气鼓鼓!', labelBg: '#dc2626' }) },
      { id: 'cit_dizzy', label: 'CPU烧了', keywords: '晕 烧脑 崩溃 累 疯了 裂开', anim: 'wiggle', url: buildCitrusStickerSvg({ bg1: '#ffc470', bg2: '#e8681f', face: 'dizzy', badge: '💫', label: '大脑过载', labelBg: '#475569' }) },
      { id: 'cit_cheers', label: '干杯庆祝', keywords: '干杯 庆祝 奶茶 喝 约', anim: 'bounce', url: buildCitrusStickerSvg({ bg1: '#ffdc75', bg2: '#ff851b', face: 'happy', badge: '🥂', label: '干杯庆祝', labelBg: '#d97706' }) },
      { id: 'cit_ok', label: '收到收到', keywords: '收到 好的 OK 没问题 明白', anim: 'pop', url: buildCitrusStickerSvg({ bg1: '#ffd873', bg2: '#f57e16', face: 'cool', badge: '👌', label: '收到收到', labelBg: '#059669' }) },
      { id: 'cit_eat', label: '干饭去', keywords: '吃饭 干饭 饿 美食 食堂', anim: 'bounce', url: buildCitrusStickerSvg({ bg1: '#ffda78', bg2: '#ff7d14', face: 'star', badge: '🍜', label: '干饭去咯', labelBg: '#ea580c' }) },
      { id: 'cit_no', label: '拒绝内卷', keywords: '摆烂 躺平 拒绝 不干 摸鱼', anim: 'float', url: buildCitrusStickerSvg({ bg1: '#ffc973', bg2: '#eb711c', face: 'speechless', badge: '🛋️', label: '拒绝内卷', labelBg: '#4f46e5' }) },
      { id: 'cit_rich', label: '暴富好运', keywords: '暴富 发财 好运 锦鲤 考试', anim: 'pulse', url: buildCitrusStickerSvg({ bg1: '#ffe57f', bg2: '#ff8f00', face: 'star', badge: '💰', label: '好运暴富', labelBg: '#b45309' }) }
    ]
  },
  {
    id: 'memes',
    name: '热梗潮玩',
    icon: '🔥',
    desc: '小红书/抖音爆款情绪梗图',
    items: [
      { id: 'meme_zundu', label: '尊嘟假嘟', keywords: '尊嘟假嘟 真的假的 怀疑 惊讶', anim: 'wiggle', url: buildMemeStickerSvg({ c1: '#ff9a9e', c2: '#fad0c4', emoji: '🥺', topTag: '灵魂发问', mainText: '尊嘟假嘟', strokeColor: '#be185d' }) },
      { id: 'meme_sweat', label: '汗流浃背', keywords: '汗流浃背 紧张 尴尬 完了 害怕', anim: 'wiggle', url: buildMemeStickerSvg({ c1: '#60a5fa', c2: '#3b82f6', emoji: '😅', topTag: '压力山大', mainText: '汗流浃背了', strokeColor: '#1e3a8a' }) },
      { id: 'meme_good', label: '精神良好', keywords: '发疯 精神状态 疯了 哈哈 笑死', anim: 'bounce', url: buildMemeStickerSvg({ c1: '#a855f7', c2: '#ec4899', emoji: '🤪', topTag: '情绪稳定', mainText: '精神状态良好', strokeColor: '#581c87' }) },
      { id: 'meme_retreat', label: '退退退', keywords: '退退退 走开 达咩 拒绝', anim: 'pop', url: buildMemeStickerSvg({ c1: '#f97316', c2: '#ef4444', emoji: '🙅', topTag: '结界开启', mainText: '退！退！退！', strokeColor: '#7f1d1d' }) },
      { id: 'meme_worker', label: '在逃打工人', keywords: '打工 上班 早八 上课 累', anim: 'float', url: buildMemeStickerSvg({ c1: '#34d399', c2: '#059669', emoji: '🏃', topTag: '下班倒计时', mainText: '在逃打工人', strokeColor: '#064e3b' }) },
      { id: 'meme_excuse', label: '我请问呢', keywords: '我请问呢 无语 离谱 问号', anim: 'wiggle', url: buildMemeStickerSvg({ c1: '#fbbf24', c2: '#f59e0b', emoji: '🤨', topTag: '满脸问号', mainText: '我请问呢？', strokeColor: '#78350f' }) },
      { id: 'meme_noanxiety', label: '禁止蕉绿', keywords: '焦虑 放松 鼓励 安慰 开心', anim: 'float', url: buildMemeStickerSvg({ c1: '#bef264', c2: '#22c55e', emoji: '🍌', topTag: '放轻松', mainText: '禁止蕉绿', strokeColor: '#14532d' }) },
      { id: 'meme_yay', label: '好耶!!', keywords: '好耶 开心 庆祝 棒 太好了', anim: 'bounce', url: buildMemeStickerSvg({ c1: '#fb7185', c2: '#f43f5e', emoji: '🥳', topTag: '超级开心', mainText: '好耶！！', strokeColor: '#881337' }) },
      { id: 'meme_shuanq', label: '真的栓Q', keywords: '栓Q 谢谢 无语 搞笑', anim: 'wiggle', url: buildMemeStickerSvg({ c1: '#38bdf8', c2: '#6366f1', emoji: '🫡', topTag: '礼貌致谢', mainText: '真的会谢', strokeColor: '#312e81' }) },
      { id: 'meme_nanie', label: '轻松拿捏', keywords: '拿捏 自信 简单 搞定 牛', anim: 'pop', url: buildMemeStickerSvg({ c1: '#f59e0b', c2: '#ea580c', emoji: '😎', topTag: '小意思', mainText: '轻松拿捏', strokeColor: '#7c2d12' }) },
      { id: 'meme_lieflat', label: '彻底躺平', keywords: '躺平 摆烂 睡觉 累 休息', anim: 'float', url: buildMemeStickerSvg({ c1: '#94a3b8', c2: '#475569', emoji: '🛌', topTag: '电量 1%', mainText: '彻底躺平', strokeColor: '#0f172a' }) },
      { id: 'meme_laugh', label: '笑不活了', keywords: '笑死 哈哈 搞笑 爆笑 哈哈哈', anim: 'bounce', url: buildMemeStickerSvg({ c1: '#fde047', c2: '#f97316', emoji: '🤣', topTag: '功德 -1', mainText: '笑不活了', strokeColor: '#9a3412' }) },
      { id: 'meme_sos', label: '救命SOS', keywords: '救命 社死 尴尬 完蛋 帮帮', anim: 'pop', url: buildMemeStickerSvg({ c1: '#f43f5e', c2: '#be123c', emoji: '🆘', topTag: '紧急呼叫', mainText: '救命啊!!', strokeColor: '#4c0519' }) },
      { id: 'meme_kangkang', label: '让我康康', keywords: '看看 康康 吃瓜 好奇 八卦', anim: 'wiggle', url: buildMemeStickerSvg({ c1: '#2dd4bf', c2: '#0d9488', emoji: '🧐', topTag: '前排吃瓜', mainText: '让我康康', strokeColor: '#134e4a' }) },
      { id: 'meme_melon', label: '吃瓜群众', keywords: '吃瓜 八卦 看戏 瓜', anim: 'bounce', url: buildMemeStickerSvg({ c1: '#4ade80', c2: '#16a34a', emoji: '🍉', topTag: '保熟吗', mainText: '专业吃瓜', strokeColor: '#14532d' }) },
      { id: 'meme_yes', label: '火速赶来', keywords: '来了 马上 收到 出发 速度', anim: 'pop', url: buildMemeStickerSvg({ c1: '#fb923c', c2: '#db2777', emoji: '🚀', topTag: '光速响应', mainText: '火速赶来', strokeColor: '#831843' }) },
      { id: 'meme_pass', label: '逢考必过', keywords: '考试 必过 加油 锦鲤 复习', anim: 'pulse', url: buildMemeStickerSvg({ c1: '#f43f5e', c2: '#f59e0b', emoji: '💯', topTag: '好运加持', mainText: '逢考必过', strokeColor: '#7f1d1d' }) },
      { id: 'meme_tea', label: '奶茶续命', keywords: '奶茶 咖啡 喝 下午茶 续命', anim: 'float', url: buildMemeStickerSvg({ c1: '#d97706', c2: '#92400e', emoji: '🧋', topTag: '快乐源泉', mainText: '奶茶续命', strokeColor: '#451a03' }) },
      { id: 'meme_sleep', label: '先睡一步', keywords: '睡觉 晚安 熬夜 困 溜了', anim: 'float', url: buildMemeStickerSvg({ c1: '#818cf8', c2: '#4f46e5', emoji: '😴', topTag: '已关机', mainText: '先睡一步', strokeColor: '#1e1b4b' }) },
      { id: 'meme_doge', label: '狗头保命', keywords: '狗头 调侃 开玩笑 懂的都懂', anim: 'wiggle', url: buildMemeStickerSvg({ c1: '#fcd34d', c2: '#d97706', emoji: '🐶', topTag: '手动狗头', mainText: '狗头保命', strokeColor: '#78350f' }) }
    ]
  },
  {
    id: 'animals',
    name: '软萌动物',
    icon: '🐱',
    desc: '卡皮巴拉、猫猫、修狗情绪天团',
    items: [
      { id: 'ani_capy_chill', label: '情绪稳定', keywords: '卡皮巴拉 佛系 淡定 水豚 稳定', anim: 'float', url: buildAnimalStickerSvg({ species: 'capybara', label: '情绪稳定', labelBg: '#92400e', bg: '#fef3c7', badge: '🍊' }) },
      { id: 'ani_capy_ok', label: '随缘吧', keywords: '卡皮巴拉 随便 无所谓 佛系', anim: 'float', url: buildAnimalStickerSvg({ species: 'capybara', label: '都可以吧', labelBg: '#b45309', bg: '#ffedd5', badge: '🍃' }) },
      { id: 'ani_capy_spa', label: '放空发呆', keywords: '发呆 放空 卡皮巴拉 休息', anim: 'float', url: buildAnimalStickerSvg({ species: 'capybara', label: '正在放空', labelBg: '#0f766e', bg: '#ccfbf1', badge: '♨️' }) },
      { id: 'ani_cat_hi', label: '喵喵贴贴', keywords: '猫 贴贴 开心 撒娇 打招呼', anim: 'bounce', url: buildAnimalStickerSvg({ species: 'cat', mood: 'happy', label: '喵喵贴贴', labelBg: '#ec4899', bg: '#fce7f3', badge: '💕' }) },
      { id: 'ani_cat_angry', label: '猫猫炸毛', keywords: '猫 生气 炸毛 哼 讨厌', anim: 'wiggle', url: buildAnimalStickerSvg({ species: 'cat', mood: 'angry', label: '猫猫炸毛', labelBg: '#e11d48', bg: '#ffe4e6', badge: '💢' }) },
      { id: 'ani_cat_cry', label: '哭哭猫猫', keywords: '猫 哭 委屈 难过 求安慰', anim: 'wiggle', url: buildAnimalStickerSvg({ species: 'cat', mood: 'cry', label: '委屈猫猫', labelBg: '#2563eb', bg: '#dbeafe', badge: '💧' }) },
      { id: 'ani_cat_stare', label: '猫猫盯——', keywords: '猫 盯着 偷看 期待 催消息', anim: 'pulse', url: buildAnimalStickerSvg({ species: 'cat', mood: 'happy', label: '猫猫盯——', labelBg: '#7c3aed', bg: '#ede9fe', badge: '👀' }) },
      { id: 'ani_dog_happy', label: '修勾开心', keywords: '狗 修狗 开心 摇尾巴 快乐', anim: 'bounce', url: buildAnimalStickerSvg({ species: 'dog', label: '修勾开心!', labelBg: '#ea580c', bg: '#ffedd5', badge: '✨' }) },
      { id: 'ani_dog_wait', label: '等你回消息', keywords: '狗 等你 消息 期待 乖乖', anim: 'wiggle', url: buildAnimalStickerSvg({ species: 'dog', label: '乖乖等你', labelBg: '#d97706', bg: '#fef3c7', badge: '💬' }) },
      { id: 'ani_dog_praise', label: '夸夸你!', keywords: '夸 棒 厉害 狗 鼓励', anim: 'pop', url: buildAnimalStickerSvg({ species: 'dog', label: '超级棒!', labelBg: '#16a34a', bg: '#dcfce7', badge: '🌟' }) },
      { id: 'ani_bear_hug', label: '大熊抱抱', keywords: '熊 抱抱 温暖 安慰 贴贴', anim: 'pulse', url: buildAnimalStickerSvg({ species: 'bear', label: '给你抱抱', labelBg: '#b45309', bg: '#fef3c7', badge: '🤎' }) },
      { id: 'ani_bear_pat', label: '摸摸头', keywords: '摸摸头 乖 安慰 熊 哄', anim: 'bounce', url: buildAnimalStickerSvg({ species: 'bear', label: '摸摸小头', labelBg: '#ea580c', bg: '#ffedd5', badge: '🫶' }) },
      { id: 'ani_bear_eat', label: '一起干饭', keywords: '吃 干饭 熊 美食 约饭', anim: 'bounce', url: buildAnimalStickerSvg({ species: 'bear', label: '一起干饭', labelBg: '#dc2626', bg: '#fee2e2', badge: '🍔' }) },
      { id: 'ani_cat_goodnight', label: '猫猫晚安', keywords: '猫 晚安 睡觉 梦', anim: 'float', url: buildAnimalStickerSvg({ species: 'cat', mood: 'happy', label: '猫猫晚安', labelBg: '#4f46e5', bg: '#e0e7ff', badge: '🌙' }) },
      { id: 'ani_dog_sorry', label: '修勾认错', keywords: '对不起 认错 狗 委屈 道歉', anim: 'wiggle', url: buildAnimalStickerSvg({ species: 'dog', label: '对不起嘛', labelBg: '#0284c7', bg: '#e0f2fe', badge: '🙇' }) },
      { id: 'ani_bear_cheer', label: '加油打气', keywords: '加油 打气 鼓励 熊 你可以', anim: 'pop', url: buildAnimalStickerSvg({ species: 'bear', label: '你最棒啦', labelBg: '#15803d', bg: '#dcfce7', badge: '💪' }) }
    ]
  },
  {
    id: 'love',
    name: '心动贴贴',
    icon: '💖',
    desc: '恋爱心动与好友日常互动',
    items: [
      { id: 'love_miss', label: '想你啦', keywords: '想你 思念 喜欢 爱', anim: 'pulse', url: buildLoveStickerSvg({ c1: '#ffd6e7', c2: '#ff85b3', icon: '💌', label: '超级想你' }) },
      { id: 'love_hug', label: '抱紧你', keywords: '抱抱 抱紧 温暖 贴贴', anim: 'bounce', url: buildLoveStickerSvg({ c1: '#ffe0cc', c2: '#ff9466', icon: '🫂', label: '抱紧贴贴' }) },
      { id: 'love_kiss', label: '么么哒', keywords: '亲亲 么么哒 飞吻 爱', anim: 'pop', url: buildLoveStickerSvg({ c1: '#ffc2d9', c2: '#ff5c93', icon: '😘', label: '么么哒~' }) },
      { id: 'love_flower', label: '送你花花', keywords: '花 玫瑰 浪漫 感谢 喜欢', anim: 'float', url: buildLoveStickerSvg({ c1: '#ffd9e8', c2: '#f472b6', icon: '💐', label: '送你花花' }) },
      { id: 'love_sleep', label: '乖乖早睡', keywords: '早睡 晚安 关心 熬夜', anim: 'float', url: buildLoveStickerSvg({ c1: '#e0e7ff', c2: '#818cf8', icon: '🌙', label: '早点睡哦', badge: '⭐' }) },
      { id: 'love_heart', label: '爱心发射', keywords: '爱心 比心 发射 喜欢', anim: 'pulse', url: buildLoveStickerSvg({ c1: '#fecdd3', c2: '#fb7185', icon: '💘', label: '爱心发射' }) },
      { id: 'love_coax', label: '哄哄你', keywords: '哄 别生气 乖 安慰', anim: 'wiggle', url: buildLoveStickerSvg({ c1: '#fef08a', c2: '#fb923c', icon: '🍬', label: '吃颗糖哄你' }) },
      { id: 'love_celebrate', label: '为你撒花', keywords: '撒花 庆祝 恭喜 棒', anim: 'bounce', url: buildLoveStickerSvg({ c1: '#fde68a', c2: '#f472b6', icon: '🎊', label: '为你撒花' }) },
      { id: 'love_star', label: '你最好啦', keywords: '最好 夸夸 感谢 开心', anim: 'pulse', url: buildLoveStickerSvg({ c1: '#fbcfe8', c2: '#c084fc', icon: '🌟', label: '你最好啦' }) },
      { id: 'love_date', label: '出来玩呀', keywords: '约 出来玩 逛街 见面', anim: 'bounce', url: buildLoveStickerSvg({ c1: '#bae6fd', c2: '#38bdf8', icon: '🎡', label: '出来玩呀' }) },
      { id: 'love_tea', label: '请喝奶茶', keywords: '奶茶 喝 开心 奖励', anim: 'float', url: buildLoveStickerSvg({ c1: '#fed7aa', c2: '#f97316', icon: '🧋', label: '请喝奶茶' }) },
      { id: 'love_forever', label: '一直陪你', keywords: '陪伴 一直 好友 闺蜜', anim: 'pulse', url: buildLoveStickerSvg({ c1: '#e9d5ff', c2: '#a855f7', icon: '🪐', label: '一直陪你' }) }
    ]
  }
];

// 扁平化贴纸索引，方便毫秒级搜索和收发解码
export const ALL_STICKERS = STICKER_PACKS.flatMap((pack) =>
  pack.items.map((item) => ({ ...item, packId: pack.id, packName: pack.name }))
);

export const STICKER_MAP = Object.fromEntries(ALL_STICKERS.map((s) => [s.id, s]));

// ================= 全量高清 Emoji 大全（含中文关键词搜索索引） =================
export const EMOJI_GROUPS = [
  {
    id: 'hot',
    name: '热门',
    items: [
      { e: '😂', k: '笑哭 哈哈 搞笑' }, { e: '🤣', k: '爆笑 笑死 哈哈' }, { e: '🥹', k: '感动 委屈 忍泪' }, { e: '😭', k: '大哭 呜呜 难过' },
      { e: '😍', k: '花痴 喜欢 爱' }, { e: '🥰', k: '开心 爱心 幸福' }, { e: '😘', k: '飞吻 亲亲 么么' }, { e: '😊', k: '微笑 开心 温柔' },
      { e: '😎', k: '酷 墨镜 帅 拿捏' }, { e: '🤔', k: '思考 疑惑 想想' }, { e: '🙄', k: '翻白眼 无语' }, { e: '😅', k: '流汗 尴尬 汗流浃背' },
      { e: '🥺', k: '求求 委屈 可怜 尊嘟假嘟' }, { e: '🤯', k: '爆炸 震惊 烧脑' }, { e: '😡', k: '生气 愤怒 气死' }, { e: '🥳', k: '庆祝 生日 好耶' },
      { e: '😴', k: '睡觉 困 晚安' }, { e: '🤭', k: '偷笑 捂嘴 害羞' }, { e: '🫶', k: '比心 爱心 感谢' }, { e: '👍', k: '赞 厉害 好' },
      { e: '👏', k: '鼓掌 厉害 棒' }, { e: '🙏', k: '拜托 谢谢 祈祷' }, { e: '🔥', k: '火 热 爆 厉害' }, { e: '❤️', k: '红心 爱 喜欢' },
      { e: '✨', k: '闪耀 星星 亮晶晶' }, { e: '🎉', k: '庆祝 撒花 恭喜' }, { e: '🍊', k: '橘子 耙耙柑 橙子' }, { e: '🍉', k: '西瓜 吃瓜' },
      { e: '🧋', k: '奶茶 喝' }, { e: '🐶', k: '狗头 修狗 狗' }, { e: '🐱', k: '猫 猫猫' }, { e: '💯', k: '满分 必过 100' }
    ]
  },
  {
    id: 'smileys',
    name: '笑脸',
    items: [
      { e: '😀', k: '大笑 开心' }, { e: '😃', k: '开心 笑' }, { e: '😄', k: '笑眯眯 快乐' }, { e: '😁', k: '露齿笑 嘿嘿' },
      { e: '😆', k: '眯眼笑 哈哈' }, { e: '😅', k: '尬笑 汗' }, { e: '🤣', k: '笑翻 哈哈' }, { e: '😂', k: '笑哭' },
      { e: '🙂', k: '微笑 礼貌' }, { e: '🙃', k: '倒立 微笑 无语' }, { e: '😉', k: '眨眼 调皮' }, { e: '😊', k: '脸红 微笑' },
      { e: '😇', k: '天使 乖巧' }, { e: '🥰', k: '幸福 喜爱' }, { e: '😍', k: '爱心眼' }, { e: '🤩', k: '星星眼 崇拜' },
      { e: '😘', k: '亲亲' }, { e: '😗', k: '亲' }, { e: '😚', k: '害羞亲' }, { e: '😙', k: '微笑亲' },
      { e: '😋', k: '馋 好吃 美味' }, { e: '😛', k: '吐舌 调皮' }, { e: '😜', k: '鬼脸 俏皮' }, { e: '🤪', k: '发疯 搞怪' },
      { e: '😝', k: '吐舌笑' }, { e: '🤑', k: '发财 暴富 钱' }, { e: '🤗', k: '抱抱 拥抱' }, { e: '🤭', k: '捂嘴笑' },
      { e: '🫢', k: '惊讶 捂嘴' }, { e: '🤫', k: '嘘 保密 安静' }, { e: '🤨', k: '挑眉 怀疑' }, { e: '😐', k: '面无表情' },
      { e: '😑', k: '无语 呆' }, { e: '😶', k: '沉默 无言' }, { e: '🫠', k: '融化 社死 累' }, { e: '😏', k: '坏笑 得意' },
      { e: '😒', k: '不爽 嫌弃' }, { e: '😬', k: '尴尬 龇牙' }, { e: '😮‍💨', k: '叹气 累' }, { e: '😌', k: '安心 释怀' },
      { e: '😔', k: '失落 难过' }, { e: '😪', k: '犯困 睡觉' }, { e: '🤤', k: '流口水 馋' }, { e: '😴', k: '睡着 晚安' },
      { e: '😷', k: '口罩 生病' }, { e: '🤒', k: '发烧 生病' }, { e: '🤕', k: '受伤' }, { e: '🤢', k: '恶心 吐' },
      { e: '🥵', k: '热 汗' }, { e: '🥶', k: '冷 冻' }, { e: '🥴', k: '晕 喝醉' }, { e: '😵', k: '晕倒' },
      { e: '🤠', k: '牛仔' }, { e: '🥸', k: '伪装 偷看' }, { e: '🤓', k: '学霸 眼镜' }, { e: '🧐', k: '吃瓜 审视' },
      { e: '😕', k: '困惑' }, { e: '😟', k: '担心' }, { e: '😮', k: '惊讶 哦' }, { e: '😯', k: '吃惊' },
      { e: '😲', k: '震惊' }, { e: '😳', k: '脸红 害羞' }, { e: '🥺', k: '可怜 求求' }, { e: '😦', k: '惊愕' },
      { e: '😨', k: '害怕 恐慌' }, { e: '😰', k: '冷汗 紧张' }, { e: '😥', k: '失望 泪' }, { e: '😢', k: '哭 伤心' },
      { e: '😱', k: '尖叫 惊恐' }, { e: '😖', k: '纠结 崩溃' }, { e: '😣', k: '忍耐' }, { e: '😞', k: '沮丧' },
      { e: '😓', k: '汗 累' }, { e: '😩', k: '好累 崩溃' }, { e: '😫', k: '抓狂' }, { e: '🥱', k: '打哈欠 困' },
      { e: '😤', k: '傲娇 哼' }, { e: '😠', k: '生气' }, { e: '🤬', k: '暴怒' }, { e: '😈', k: '小恶魔 坏笑' },
      { e: '💀', k: '笑死 骷髅 社死' }, { e: '🤡', k: '小丑 搞笑' }, { e: '👻', k: '幽灵 搞怪' }, { e: '👽', k: '外星人' }
    ]
  },
  {
    id: 'gestures',
    name: '手势',
    items: [
      { e: '👋', k: '挥手 你好 再见' }, { e: '🤚', k: '停 举手' }, { e: '🖐️', k: '五 击掌' }, { e: '✋', k: '举手 击掌' },
      { e: '👌', k: 'OK 好的 没问题' }, { e: '🤌', k: '捏 拿捏' }, { e: '🤏', k: '一点点 拿捏' }, { e: '✌️', k: '耶 胜利 比耶' },
      { e: '🤞', k: '好运 祈祷' }, { e: '🫰', k: '比心 钱' }, { e: '🤟', k: '爱你 摇滚' }, { e: '🤙', k: '666 打电话' },
      { e: '👈', k: '左 指' }, { e: '👉', k: '右 指' }, { e: '👆', k: '上 指' }, { e: '👇', k: '下 指' },
      { e: '☝️', k: '第一 提醒' }, { e: '👍', k: '赞 好 棒' }, { e: '👎', k: '踩 不好' }, { e: '✊', k: '加油 拳头' },
      { e: '👊', k: '碰拳 干杯' }, { e: '👏', k: '鼓掌' }, { e: '🙌', k: '欢呼 好耶' }, { e: '🫶', k: '比心' },
      { e: '👐', k: '张开 拥抱' }, { e: '🤲', k: '捧 祈求' }, { e: '🤝', k: '握手 合作' }, { e: '🙏', k: '谢谢 拜托' },
      { e: '💪', k: '加油 肌肉 力量' }, { e: '🫡', k: '敬礼 收到' }, { e: '🤦', k: '捂脸 无语' }, { e: '🤷', k: '摊手 无奈' }
    ]
  },
  {
    id: 'hearts',
    name: '心意',
    items: [
      { e: '❤️', k: '红心 爱' }, { e: '🩷', k: '粉心 心动' }, { e: '🧡', k: '橙心 温暖' }, { e: '💛', k: '黄心 友谊' },
      { e: '💚', k: '绿心' }, { e: '🩵', k: '蓝心 清新' }, { e: '💙', k: '深蓝心' }, { e: '💜', k: '紫心 浪漫' },
      { e: '🤍', k: '白心 纯洁' }, { e: '🖤', k: '黑心 酷' }, { e: '❤️‍🔥', k: '热恋 火热' }, { e: '💔', k: '心碎 难过' },
      { e: '💕', k: '双心 贴贴' }, { e: '💞', k: '旋转爱心' }, { e: '💓', k: '心跳' }, { e: '💗', k: '心动' },
      { e: '💖', k: '闪亮爱心' }, { e: '💘', k: '丘比特 一箭穿心' }, { e: '💝', k: '礼物爱心' }, { e: '💌', k: '情书 想你' },
      { e: '💋', k: '唇印 吻' }, { e: '🌹', k: '玫瑰 花' }, { e: '🌷', k: '郁金香 花' }, { e: '🌸', k: '樱花 春天' },
      { e: '💐', k: '花束 送花' }, { e: '🎉', k: '庆祝 派对' }, { e: '🎊', k: '撒花' }, { e: '🎈', k: '气球' },
      { e: '🎁', k: '礼物 惊喜' }, { e: '🧧', k: '红包 发财' }, { e: '🏆', k: '冠军 奖杯' }, { e: '👑', k: '皇冠 女王' }
    ]
  },
  {
    id: 'nature_food',
    name: '萌物美食',
    items: [
      { e: '🐶', k: '狗 修狗' }, { e: '🐱', k: '猫 猫猫' }, { e: '🐰', k: '兔子 可爱' }, { e: '🐻', k: '小熊' },
      { e: '🐼', k: '熊猫' }, { e: '🦊', k: '狐狸' }, { e: '🐹', k: '仓鼠' }, { e: '🐸', k: '青蛙' },
      { e: '🐥', k: '小鸡' }, { e: '🦆', k: '鸭鸭 冲鸭' }, { e: '🦄', k: '独角兽' }, { e: '🦋', k: '蝴蝶' },
      { e: '🍊', k: '橘子 耙耙柑' }, { e: '🍓', k: '草莓' }, { e: '🍑', k: '桃子' }, { e: '🍉', k: '西瓜 吃瓜' },
      { e: '🍒', k: '樱桃' }, { e: '🍇', k: '葡萄' }, { e: '🍔', k: '汉堡 干饭' }, { e: '🍕', k: '披萨' },
      { e: '🍜', k: '面条 拉面' }, { e: '🍣', k: '寿司' }, { e: '🍰', k: '蛋糕 甜品' }, { e: '🍦', k: '冰淇淋' },
      { e: '🧋', k: '奶茶' }, { e: '☕', k: '咖啡 早八' }, { e: '🍺', k: '啤酒 干杯' }, { e: '🥂', k: '香槟 庆祝' },
      { e: '☀️', k: '太阳 早安' }, { e: '🌙', k: '月亮 晚安' }, { e: '⭐', k: '星星' }, { e: '🌈', k: '彩虹 好运' }
    ]
  },
  {
    id: 'symbols',
    name: '氛围符号',
    items: [
      { e: '✨', k: '闪光 星星' }, { e: '🔥', k: '火 热' }, { e: '⚡', k: '闪电 震撼' }, { e: '💫', k: '晕 星星' },
      { e: '💥', k: '爆炸' }, { e: '💢', k: '生气 怒' }, { e: '💦', k: '汗 紧张' }, { e: '💨', k: '溜了 跑' },
      { e: '💤', k: '睡觉 困' }, { e: '💬', k: '消息 聊天' }, { e: '👀', k: '眼睛 偷看 吃瓜' }, { e: '🧠', k: '大脑 聪明' },
      { e: '🚀', k: '火箭 起飞 冲' }, { e: '🎯', k: '精准 拿捏' }, { e: '🎵', k: '音乐 听歌' }, { e: '🎮', k: '游戏 开黑' },
      { e: '📚', k: '学习 读书' }, { e: '💻', k: '电脑 写代码' }, { e: '📸', k: '拍照 打卡' }, { e: '💰', k: '暴富 钱' },
      { e: '✅', k: '完成 收到 同意' }, { e: '❌', k: '拒绝 叉' }, { e: '❓', k: '问号 疑惑' }, { e: '❗', k: '感叹 重要' }
    ]
  }
];

export const ALL_EMOJIS_FLAT = EMOJI_GROUPS.flatMap((g) => g.items);

// ================= 颜文字艺术馆（72 款精选） =================
export const KAOMOJI_GROUPS = [
  {
    name: '开心卖萌',
    items: [
      '(｡･ω･｡)ﾉ♡', '(o´▽`o)ﾉ', '(≧▽≦)', 'ヾ(≧▽≦*)o', '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧', '(✿◠‿◠)',
      '(◍•ᴗ•◍)❤', '(*^▽^*)', '٩(ˊᗜˋ*)و', '(｡♥‿♥｡)', '(づ｡◕‿‿◕｡)づ', '(/≧▽≦)/',
      '(★ ω ★)', '(๑•̀ㅂ•́)و✧', '(｡•̀ᴗ-)✧', '(o^∀^o)', 'ヽ(✿ﾟ▽ﾟ)ノ', '(*≧ω≦*)'
    ]
  },
  {
    name: '委屈贴贴',
    items: [
      '(｡•́︿•̀｡)', '(っ´;ω;`с)', '(ಥ﹏ಥ)', '(´；ω；`)', 'o(TヘTo)', '(｡ŏ_ŏ)',
      '(；′⌒`)', '(´･_･`)', '(っ˘̩╭╮˘̩)っ', '(ノへ￣、)', 'QAQ', 'T^T',
      '(っ´ω`c)♡', '(づ￣ ³￣)づ', '(つ≧▽≦)つ', '(っ*´∀｀*)っ', '(｡･ω･)ﾉﾞ', '(´,,•ω•,,)♡'
    ]
  },
  {
    name: '震惊搞怪',
    items: [
      '(⊙_⊙;)', 'Σ(°△°|||)︴', '(°ロ°) !', 'w(ﾟДﾟ)w', 'Σ(っ °Д °;)っ', '(・_・;)',
      '(-_-;)', '(￣▽￣")', '┐(´д`)┌', '╮(╯▽╰)╭', '(눈_눈)', '(¬_¬)',
      '(╯°□°）╯︵ ┻━┻', '┬─┬ ノ( ゜-゜ノ)', 'ε=ε=ε=┏(゜ロ゜;)┛', '(=_=)', '(￣o￣) . z Z', '(〜￣▽￣)〜'
    ]
  },
  {
    name: '打招呼与猫狗',
    items: [
      '(=^･ω･^=)', '(=^･ｪ･^=)', 'ฅ^•ﻌ•^ฅ', '▼・ᴥ・▼', 'ʕ•ᴥ•ʔ', '(・∀・)ノ',
      'o(*￣▽￣*)ブ', 'ヾ(•ω•`)o', '( ^_^)／', '( •̀ ω •́ )y', '(*￣3￣)╭', 'ヽ(・∀・)ﾉ',
      '☆*: .｡. o(≧▽≦)o .｡.:*☆', '╰(*°▽°*)╯', '(*^‿^*)', '(๑˃̵ᴗ˂̵)و', '(ง •̀_•́)ง', '♪(´▽｀)'
    ]
  }
];

// ================= 输入框上方默认「一键快捷发送」爆款表情条 =================
export const DEFAULT_QUICK_ITEMS = [
  { kind: 'sticker', stickerId: 'cit_morning' },
  { kind: 'sticker', stickerId: 'cit_hug' },
  { kind: 'sticker', stickerId: 'meme_zundu' },
  { kind: 'sticker', stickerId: 'ani_capy_chill' },
  { kind: 'sticker', stickerId: 'cit_nice' },
  { kind: 'sticker', stickerId: 'meme_laugh' },
  { kind: 'sticker', stickerId: 'ani_cat_hi' },
  { kind: 'sticker', stickerId: 'cit_fish' },
  { kind: 'sticker', stickerId: 'meme_sweat' },
  { kind: 'sticker', stickerId: 'love_miss' },
  { kind: 'sticker', stickerId: 'cit_cry' },
  { kind: 'sticker', stickerId: 'ani_dog_happy' },
  { kind: 'sticker', stickerId: 'cit_ok' },
  { kind: 'sticker', stickerId: 'meme_nanie' },
  { kind: 'sticker', stickerId: 'cit_night' }
];

// ================= 本地持久化 + 3.2 云端双向同步：自定义表情包 & 最近使用 =================

function resolveStickerUsername(explicitUser) {
  if (explicitUser) return String(explicitUser).trim();
  try {
    return String(localStorage.getItem('wechat_username') || '').trim();
  } catch (_) {
    return '';
  }
}

function normalizeCustomSticker(item) {
  if (!item) return null;
  const kind = item.kind === 'svg' || (item.stickerId && STICKER_MAP[item.stickerId]) ? 'svg' : 'custom';
  if (kind === 'svg') {
    const meta = STICKER_MAP[item.stickerId];
    const url = item.url || meta?.url || '';
    if (!item.stickerId && !url) return null;
    return {
      id: item.id || ('svg_' + item.stickerId),
      label: item.label || meta?.label || '收藏表情',
      stickerId: item.stickerId || '',
      url,
      kind: 'svg',
      createdAt: Number(item.createdAt) || Date.now()
    };
  }
  const url = item.url || '';
  if (!url) return null;
  return {
    id: item.id || ('custom_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
    label: item.label || '自定义表情',
    stickerId: '',
    url,
    kind: 'custom',
    createdAt: Number(item.createdAt) || Date.now()
  };
}

function customStickerDedupeKey(item) {
  if (!item) return '';
  if (item.kind === 'svg' && item.stickerId) return `svg:${item.stickerId}`;
  return `url:${item.url || item.id}`;
}

export function loadCustomStickers() {
  try {
    const raw = localStorage.getItem(CUSTOM_STICKERS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    return list.map(normalizeCustomSticker).filter(Boolean);
  } catch (_) {
    return [];
  }
}

export function saveCustomSticker(item, username = '') {
  const normalized = normalizeCustomSticker(item);
  const list = loadCustomStickers();
  if (!normalized) return list;

  const targetKey = customStickerDedupeKey(normalized);
  const existing = list.find((x) => customStickerDedupeKey(x) === targetKey);
  const savedItem = {
    ...normalized,
    id: existing?.id || normalized.id,
    createdAt: Date.now()
  };

  const filtered = list.filter((x) => customStickerDedupeKey(x) !== targetKey);
  const next = [savedItem, ...filtered].slice(0, 80);
  try { localStorage.setItem(CUSTOM_STICKERS_KEY, JSON.stringify(next)); } catch (_) {}
  window.dispatchEvent(new Event('oochat-stickers-updated'));

  // 静默同步至后端 3.2 数据库，确保跨设备收藏持久化
  const user = resolveStickerUsername(username);
  if (user) {
    fetch(`${getApiBase()}/api/v3/stickers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: user,
        id: savedItem.id,
        kind: savedItem.kind,
        stickerId: savedItem.stickerId || '',
        url: savedItem.kind === 'svg' ? '' : savedItem.url,
        label: savedItem.label,
        createdAt: savedItem.createdAt
      })
    }).catch(() => {});
  }
  return next;
}

export function removeCustomSticker(id, username = '') {
  const list = loadCustomStickers().filter((x) => x.id !== id);
  try { localStorage.setItem(CUSTOM_STICKERS_KEY, JSON.stringify(list)); } catch (_) {}
  window.dispatchEvent(new Event('oochat-stickers-updated'));

  const user = resolveStickerUsername(username);
  if (user && id) {
    fetch(`${getApiBase()}/api/v3/stickers/${encodeURIComponent(id)}?username=${encodeURIComponent(user)}`, {
      method: 'DELETE'
    }).catch(() => {});
  }
  return list;
}

let lastCloudStickerSyncUser = '';
let lastCloudStickerSyncAt = 0;

export async function syncCustomStickersFromCloud(username = '', force = false) {
  const user = resolveStickerUsername(username);
  if (!user) return loadCustomStickers();
  const now = Date.now();
  if (!force && lastCloudStickerSyncUser === user && now - lastCloudStickerSyncAt < 8000) {
    return loadCustomStickers();
  }
  lastCloudStickerSyncUser = user;
  lastCloudStickerSyncAt = now;
  try {
    const res = await fetch(`${getApiBase()}/api/v3/stickers?username=${encodeURIComponent(user)}`);
    const json = await res.json();
    if (!json || !json.success || !Array.isArray(json.data)) return loadCustomStickers();

    const cloudItems = json.data.map(normalizeCustomSticker).filter(Boolean);
    const localItems = loadCustomStickers();
    const map = new Map();
    [...cloudItems, ...localItems].forEach((it) => {
      const k = customStickerDedupeKey(it);
      const prev = map.get(k);
      if (!prev || (it.createdAt || 0) > (prev.createdAt || 0)) {
        map.set(k, it);
      }
    });
    const merged = Array.from(map.values())
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, 80);

    try { localStorage.setItem(CUSTOM_STICKERS_KEY, JSON.stringify(merged)); } catch (_) {}
    window.dispatchEvent(new Event('oochat-stickers-updated'));
    return merged;
  } catch (_) {
    return loadCustomStickers();
  }
}

export function loadRecentStickers() {
  try {
    const raw = localStorage.getItem(RECENT_STICKERS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (_) {
    return [];
  }
}

export function recordRecentSticker(entry) {
  if (!entry) return;
  const list = loadRecentStickers();
  const key = entry.kind === 'emoji' ? `e:${entry.emoji}` : (entry.kind === 'custom' ? `c:${entry.url}` : `s:${entry.stickerId}`);
  const filtered = list.filter((x) => {
    const k = x.kind === 'emoji' ? `e:${x.emoji}` : (x.kind === 'custom' ? `c:${x.url}` : `s:${x.stickerId}`);
    return k !== key;
  });
  const next = [{ ...entry, usedAt: Date.now() }, ...filtered].slice(0, 24);
  try { localStorage.setItem(RECENT_STICKERS_KEY, JSON.stringify(next)); } catch (_) {}
  window.dispatchEvent(new Event('oochat-stickers-updated'));
}

// 解析 sticker 消息的统一工具，确保发送端、接收端、刷新后都 100% 稳定显示
export function parseStickerPayload(content) {
  if (!content) return null;
  let obj = null;
  if (typeof content === 'object') {
    obj = content;
  } else if (typeof content === 'string' && content.trim().startsWith('{')) {
    try { obj = JSON.parse(content); } catch (_) { return null; }
  }
  if (!obj) return null;

  if (obj.kind === 'svg' && obj.stickerId && STICKER_MAP[obj.stickerId]) {
    const meta = STICKER_MAP[obj.stickerId];
    return {
      kind: 'svg',
      stickerId: meta.id,
      label: obj.label || meta.label,
      url: meta.url,
      anim: obj.anim || meta.anim || 'pop'
    };
  }
  if (obj.kind === 'big_emoji' && obj.emoji) {
    return {
      kind: 'big_emoji',
      emoji: obj.emoji,
      label: obj.label || obj.emoji,
      anim: 'bounce'
    };
  }
  if (obj.url) {
    return {
      kind: 'custom',
      url: obj.url,
      label: obj.label || '表情',
      anim: 'pop'
    };
  }
  return null;
}

// 序列化贴纸发送载荷（避免把 Data URI 写入数据库，内置贴纸只传轻巧的 stickerId，消息体积 < 90 字节，极速秒发！）
export function serializeStickerPayload(payload) {
  if (payload.kind === 'svg' || (payload.stickerId && STICKER_MAP[payload.stickerId])) {
    const meta = STICKER_MAP[payload.stickerId];
    return JSON.stringify({
      kind: 'svg',
      stickerId: meta.id,
      label: meta.label,
      anim: meta.anim || 'pop'
    });
  }
  if (payload.kind === 'big_emoji') {
    return JSON.stringify({
      kind: 'big_emoji',
      emoji: payload.emoji,
      label: payload.label || payload.emoji
    });
  }
  return JSON.stringify({
    kind: 'custom',
    url: payload.url,
    label: payload.label || '表情'
  });
}
