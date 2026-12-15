// 好友共同养成 3D 精灵全量图鉴目录（8 款精致原创 3D 角色 + 迷你徽章高清 SVG）

function encodeSvg(svg) {
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg.replace(/\s+/g, ' ').trim());
}

export const SPRITE_CATALOG = [
  {
    id: 'citrus_babe',
    name: '暖橘小柑',
    category: 'collection',
    categoryLabel: '典藏',
    seriesName: '耙耙柑物语',
    emoji: '🍊',
    rarity: 'SSR',
    accent: '#ff8a1c',
    bgGrad: 'linear-gradient(135deg, #fff3d6 0%, #ffd8a8 100%)',
    desc: '春见耙耙柑化身而成的元气小精灵，头顶双叶嫩芽会随心情轻轻晃动，最爱夸奖两位主人。',
    quips: [
      '我把你们的聊天秘密都记在小本本上啦，点我看看聊天数据吧~',
      '今天有没有好好聊天呀？摸摸我的小橘叶会有好运哦🍊'
    ],
    badgeSvg: encodeSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <defs><radialGradient id="c1" cx="35%" cy="28%" r="72%"><stop offset="0%" stop-color="#ffd56b"/><stop offset="100%" stop-color="#ff6f0f"/></radialGradient></defs>
      <path d="M40 18 Q44 6 58 9 Q51 20 41 20 Z" fill="#43a047"/>
      <path d="M39 18 Q31 9 22 14 Q29 22 39 20 Z" fill="#66bb6a"/>
      <ellipse cx="40" cy="48" rx="26" ry="23" fill="url(#c1)"/>
      <ellipse cx="30" cy="36" rx="7" ry="4" transform="rotate(-24 30 36)" fill="rgba(255,255,255,0.4)"/>
      <circle cx="31" cy="48" r="3.4" fill="#2d1a0a"/><circle cx="49" cy="48" r="3.4" fill="#2d1a0a"/>
      <circle cx="30" cy="46.8" r="1.2" fill="#fff"/><circle cx="48" cy="46.8" r="1.2" fill="#fff"/>
      <ellipse cx="24" cy="53" rx="4.5" ry="2.6" fill="#ff5e7e" opacity="0.55"/>
      <ellipse cx="56" cy="53" rx="4.5" ry="2.6" fill="#ff5e7e" opacity="0.55"/>
      <path d="M35 55 Q40 60 45 55" stroke="#2d1a0a" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    </svg>`)
  },
  {
    id: 'spark_flame',
    name: '赤焰火宝',
    category: 'collection',
    categoryLabel: '典藏',
    seriesName: '火花奇遇',
    emoji: '🔥',
    rarity: 'SSR',
    accent: '#ff512f',
    bgGrad: 'linear-gradient(135deg, #ffe4cc 0%, #ffb38a 100%)',
    desc: '由连续聊天火花凝聚而生的呆萌小火苗，最在意你们的聊天热度与连续打卡天数。',
    quips: [
      '呼呼！你们的聊天火花烧得超旺，要不要查看聊天数据呀🔥',
      '在聊天里 @赤焰火宝，我随时跳出来帮你们活跃气氛！'
    ],
    badgeSvg: encodeSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <defs><linearGradient id="f1" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stop-color="#ffd54f"/><stop offset="55%" stop-color="#ff8a1c"/><stop offset="100%" stop-color="#ff4d1a"/></linearGradient></defs>
      <path d="M40 8 C46 22 66 34 65 54 C64 68 53 74 40 74 C27 74 16 68 15 54 C14 34 34 22 40 8 Z" fill="url(#f1)"/>
      <circle cx="32" cy="50" r="3.4" fill="#2d1206"/><circle cx="31" cy="48.8" r="1.2" fill="#fff"/>
      <path d="M44 50 Q48 45 52 50" stroke="#2d1206" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <ellipse cx="25" cy="55" rx="4.2" ry="2.4" fill="#ff2e63" opacity="0.48"/>
      <ellipse cx="55" cy="55" rx="4.2" ry="2.4" fill="#ff2e63" opacity="0.48"/>
      <path d="M36 57 Q40 62 44 57" stroke="#2d1206" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    </svg>`)
  },
  {
    id: 'cloud_puff',
    name: '软云团子',
    category: 'series',
    categoryLabel: '系列',
    seriesName: '治愈天空',
    emoji: '☁️',
    rarity: 'SR',
    accent: '#38bdf8',
    bgGrad: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)',
    desc: '软乎乎、像棉花糖一样的云朵精灵，头顶戴着小金星发卡，默默守护你们的每次深夜倾诉。',
    quips: [
      '飘呀飘～点我看一下你们深夜聊到最晚是几点钟呀☁️',
      '累了就戳戳我聊两句，软云团子永远站在你们这边～'
    ],
    badgeSvg: encodeSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <circle cx="27" cy="49" r="16" fill="#ffffff" stroke="#bae6fd" stroke-width="2"/>
      <circle cx="53" cy="49" r="16" fill="#ffffff" stroke="#bae6fd" stroke-width="2"/>
      <circle cx="40" cy="39" r="19" fill="#ffffff" stroke="#bae6fd" stroke-width="2"/>
      <rect x="24" y="42" width="32" height="22" rx="11" fill="#ffffff"/>
      <text x="53" y="25" font-size="14">⭐</text>
      <path d="M29 49 Q33 44 37 49" stroke="#334155" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <path d="M43 49 Q47 44 51 49" stroke="#334155" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <ellipse cx="25" cy="54" rx="4.2" ry="2.4" fill="#f9a8d4" opacity="0.75"/>
      <ellipse cx="55" cy="54" rx="4.2" ry="2.4" fill="#f9a8d4" opacity="0.75"/>
      <path d="M36 55 Q40 59 44 55" stroke="#334155" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    </svg>`)
  },
  {
    id: 'star_bobo',
    name: '星尘波波',
    category: 'collection',
    categoryLabel: '典藏',
    seriesName: '星际漫游',
    emoji: '🪐',
    rarity: 'SSR',
    accent: '#8b5cf6',
    bgGrad: 'linear-gradient(135deg, #ede9fe 0%, #c4b5fd 100%)',
    desc: '自带金色土星光环的宇宙小萌星，把你们每一次聊天都收集成了闪烁的星尘记忆。',
    quips: [
      '报告指挥官！已测算出你们的高频聊天关键词，点击查看数据🪐',
      '浩瀚星海里相遇不容易，快在群外 @星尘波波 一起玩！'
    ],
    badgeSvg: encodeSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <defs><linearGradient id="s1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#818cf8"/><stop offset="100%" stop-color="#a855f7"/></linearGradient></defs>
      <ellipse cx="40" cy="44" rx="34" ry="10" transform="rotate(-16 40 44)" fill="none" stroke="#fbbf24" stroke-width="4.5"/>
      <circle cx="40" cy="43" r="22" fill="url(#s1)"/>
      <circle cx="32" cy="42" r="3.4" fill="#fff"/><circle cx="48" cy="42" r="3.4" fill="#fff"/>
      <circle cx="32" cy="42" r="1.5" fill="#1e1b4b"/><circle cx="48" cy="42" r="1.5" fill="#1e1b4b"/>
      <ellipse cx="26" cy="48" rx="4" ry="2.2" fill="#f472b6" opacity="0.7"/>
      <ellipse cx="54" cy="48" rx="4" ry="2.2" fill="#f472b6" opacity="0.7"/>
      <path d="M36 49 Q40 53 44 49" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <path d="M12 52 Q40 60 68 38" fill="none" stroke="#fde047" stroke-width="3.2" stroke-linecap="round"/>
    </svg>`)
  },
  {
    id: 'matcha_bear',
    name: '抹茶熊宝',
    category: 'series',
    categoryLabel: '系列',
    seriesName: '森林甜品屋',
    emoji: '🐻',
    rarity: 'SR',
    accent: '#22c55e',
    bgGrad: 'linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)',
    desc: '软萌抹茶奶绿小熊，系着橙色小领结，最关心两位主人今天吃饱没、有没有约干饭。',
    quips: [
      '熊宝饿了～顺便提醒你们可以点击「查看聊天数据」看默契报告🐻',
      '猜猜你们俩谁更爱发消息？点我揭晓答案！'
    ],
    badgeSvg: encodeSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <circle cx="22" cy="26" r="10" fill="#65a30d"/><circle cx="22" cy="26" r="5" fill="#ecfccb"/>
      <circle cx="58" cy="26" r="10" fill="#65a30d"/><circle cx="58" cy="26" r="5" fill="#ecfccb"/>
      <ellipse cx="40" cy="46" rx="25" ry="23" fill="#84cc16"/>
      <ellipse cx="40" cy="53" rx="12" ry="9" fill="#fef9c3"/>
      <circle cx="31" cy="43" r="3.3" fill="#1a2e05"/><circle cx="49" cy="43" r="3.3" fill="#1a2e05"/>
      <ellipse cx="40" cy="49" rx="3.8" ry="2.6" fill="#365314"/>
      <path d="M35 55 Q40 59 45 55" stroke="#365314" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <ellipse cx="24" cy="50" rx="4.2" ry="2.4" fill="#fb7185" opacity="0.55"/>
      <ellipse cx="56" cy="50" rx="4.2" ry="2.4" fill="#fb7185" opacity="0.55"/>
    </svg>`)
  },
  {
    id: 'sakura_meow',
    name: '樱花喵酱',
    category: 'series',
    categoryLabel: '系列',
    seriesName: '甜心萌宠',
    emoji: '🐱',
    rarity: 'SR',
    accent: '#ec4899',
    bgGrad: 'linear-gradient(135deg, #fce7f3 0%, #fbcfe8 100%)',
    desc: '戴着金色小铃铛的樱花粉折耳小猫，嘴上傲娇心里却最粘两位主人，句尾爱带“喵~”。',
    quips: [
      '才、才不是想你们了呢喵～快点开看看你们的聊天数据吧🐱',
      '本喵已经把你们俩的高频口头禅全背下来了，不信来问我喵！'
    ],
    badgeSvg: encodeSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <polygon points="18,38 22,14 38,28" fill="#fbcfe8"/><polygon points="22,34 24,20 34,29" fill="#f472b6"/>
      <polygon points="62,38 58,14 42,28" fill="#fbcfe8"/><polygon points="58,34 56,20 46,29" fill="#f472b6"/>
      <ellipse cx="40" cy="47" rx="25" ry="22" fill="#fff1f2" stroke="#f9a8d4" stroke-width="2"/>
      <circle cx="31" cy="45" r="3.4" fill="#3b0764"/><circle cx="49" cy="45" r="3.4" fill="#3b0764"/>
      <circle cx="30" cy="43.8" r="1.2" fill="#fff"/><circle cx="48" cy="43.8" r="1.2" fill="#fff"/>
      <polygon points="38,50 42,50 40,53" fill="#fb7185"/>
      <path d="M34 55 Q37 58 40 54 Q43 58 46 55" stroke="#3b0764" stroke-width="2.1" fill="none" stroke-linecap="round"/>
      <circle cx="40" cy="68" r="4.5" fill="#fbbf24"/>
    </svg>`)
  },
  {
    id: 'jelly_bubble',
    name: '水母泡泡',
    category: 'series',
    categoryLabel: '系列',
    seriesName: '深海梦境',
    emoji: '🪼',
    rarity: 'SR',
    accent: '#06b6d4',
    bgGrad: 'linear-gradient(135deg, #cffafe 0%, #e0e7ff 100%)',
    desc: '半透明果冻质感的发光小水母，会吐出晶莹泡泡，擅长记住你们温柔的深夜心事。',
    quips: [
      '咕噜咕噜～海底悄悄藏着你们每一次晚安记录，点我查看数据🪼',
      '拖动我可以 360° 看看我晶莹剔透的小伞盖哦✨'
    ],
    badgeSvg: encodeSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <defs><linearGradient id="j1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#67e8f9"/><stop offset="100%" stop-color="#a78bfa"/></linearGradient></defs>
      <path d="M18 44 C18 22 62 22 62 44 C62 50 54 52 40 52 C26 52 18 50 18 44 Z" fill="url(#j1)" opacity="0.92"/>
      <path d="M27 52 Q24 62 28 70 M36 53 Q39 63 35 72 M45 53 Q42 63 46 72 M54 52 Q57 62 53 70" stroke="#818cf8" stroke-width="3.2" stroke-linecap="round" fill="none"/>
      <circle cx="32" cy="39" r="3" fill="#1e1b4b"/><circle cx="48" cy="39" r="3" fill="#1e1b4b"/>
      <circle cx="31" cy="38" r="1.1" fill="#fff"/><circle cx="47" cy="38" r="1.1" fill="#fff"/>
      <path d="M37 44 Q40 47 43 44" stroke="#1e1b4b" stroke-width="2.1" fill="none" stroke-linecap="round"/>
    </svg>`)
  },
  {
    id: 'lucky_duck',
    name: '暴富招财鸭',
    category: 'series',
    categoryLabel: '系列',
    seriesName: '校园整活',
    emoji: '🦆',
    rarity: 'SR',
    accent: '#eab308',
    bgGrad: 'linear-gradient(135deg, #fef9c3 0%, #fde047 100%)',
    desc: '戴墨镜顶皇冠的校园段子手鸭鸭，嘴甜又会整活，自带好运和欢声笑语。',
    quips: [
      '嘎嘎！本鸭宣布你们俩默契满分，快点「查看聊天数据」领报告🦆',
      '聊天冷场？直接在输入框 @暴富招财鸭 让我来整活！'
    ],
    badgeSvg: encodeSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <polygon points="31,20 35,10 40,17 45,10 49,20" fill="#f59e0b"/>
      <circle cx="40" cy="46" r="24" fill="#fde047"/>
      <rect x="22" y="37" width="16" height="9" rx="3" fill="#18181b"/>
      <rect x="42" y="37" width="16" height="9" rx="3" fill="#18181b"/>
      <line x1="38" y1="41" x2="42" y2="41" stroke="#18181b" stroke-width="2.5"/>
      <ellipse cx="40" cy="54" rx="11" ry="6" fill="#f97316"/>
      <path d="M33 54 Q40 58 47 54" stroke="#9a3412" stroke-width="2" fill="none" stroke-linecap="round"/>
    </svg>`)
  }
];

export const SPRITE_CATALOG_MAP = Object.fromEntries(SPRITE_CATALOG.map((s) => [s.id, s]));

export function getSpriteMeta(id) {
  return SPRITE_CATALOG_MAP[id] || SPRITE_CATALOG[0];
}
