const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// 零依赖加载 .env（支持根目录 ../.env 与 backend/.env，不覆盖外部已传入的环境变量如 PORT）
(function loadDotEnv() {
  const candidates = [path.join(__dirname, '..', '.env'), path.join(__dirname, '.env')];
  for (const envPath of candidates) {
    if (!fs.existsSync(envPath)) continue;
    try {
      const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
      for (const raw of lines) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq <= 0) continue;
        const k = line.slice(0, eq).trim();
        const v = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        if (k && (process.env[k] === undefined || process.env[k] === '')) {
          process.env[k] = v;
        }
      }
    } catch (_) {}
  }
})();
const zlib = require('zlib');
const { exec, execFile } = require('child_process');
const nodemailer = require('nodemailer');
const xlsx = require('xlsx');
const pdfParse = require('pdf-parse');

const { setupV3Engine } = require('./v3_engine');

const app = express();
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type', 'Authorization', 'Range',
    'X-File-Name', 'X-File-Hash', 'X-Username', 'X-Target',
    'X-Drive-Dir', 'X-Upload-Id', 'X-Chunk-Index'
  ],
  exposedHeaders: ['Content-Length', 'Content-Range', 'Accept-Ranges']
}));
app.use(express.json({ limit: '10mb' }));

// 突破 X-Frame-Options: SAMEORIGIN 限制的反向代理嵌入端点
app.get('/api/proxy_embed', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) return res.status(400).send('Missing url parameter');
  try {
    const fetchRes = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    });
    let html = await fetchRes.text();
    res.removeHeader('X-Frame-Options');
    res.removeHeader('Content-Security-Policy');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    
    // 注入 base 标签使相对路径引用的资源正确定位，并注入防跳出脚本
    try {
      const parsedUrl = new URL(targetUrl);
      const baseUrl = parsedUrl.origin + (parsedUrl.pathname.endsWith('/') ? parsedUrl.pathname : parsedUrl.pathname.substring(0, parsedUrl.pathname.lastIndexOf('/') + 1));
      const injectSnippet = `<base href="${baseUrl}"><script>try{window.top=window.self;}catch(e){}</script>`;
      if (/<head>/i.test(html)) {
        html = html.replace(/<head>/i, `<head>${injectSnippet}`);
      } else {
        html = injectSnippet + html;
      }
    } catch(e) {}
    res.send(html);
  } catch (err) {
    res.status(500).send('代理加载目标网页失败: ' + err.message);
  }
});

// 智能探测目标网页是否禁止 iframe 内嵌 (检测 X-Frame-Options 或 CSP frame-ancestors)
app.get('/api/check_embed_support', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) return res.json({ success: false, needProxy: false });
  try {
    const fetchRes = await fetch(targetUrl, {
      method: 'HEAD',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      signal: AbortSignal.timeout(3000)
    });
    const xfo = (fetchRes.headers.get('x-frame-options') || '').toLowerCase();
    const csp = (fetchRes.headers.get('content-security-policy') || '').toLowerCase();
    const hasBlock = xfo.includes('deny') || xfo.includes('sameorigin') || csp.includes('frame-ancestors');
    res.json({ success: true, needProxy: hasBlock });
  } catch (err) {
    res.json({ success: false, needProxy: false, error: err.message });
  }
});

const UPLOADS_DIR = path.join(__dirname, 'uploads');
const TEMP_DIR = path.join(UPLOADS_DIR, 'temp');
const KB_DIR = path.join(UPLOADS_DIR, 'knowledge_base');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });
if (!fs.existsSync(KB_DIR)) fs.mkdirSync(KB_DIR, { recursive: true });

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*", methods: ["GET", "POST"] }, maxHttpBufferSize: 5e7 });

let db;
const onlineUsers = new Set();

const LLM_API_URL = process.env.LLM_API_URL || 'https://ark.cn-beijing.volces.com/api/v3/chat/completions';
const DOUBAO_API_KEY_INIT = process.env.LLM_API_KEY || process.env.DOUBAO_API_KEY || '';
const DOUBAO_MODEL_ID_INIT = process.env.LLM_MODEL_ID || process.env.DOUBAO_MODEL_ID || 'doubao-seed-2-0-mini-260428';
const v3Engine = setupV3Engine({
  app,
  getDb: () => db,
  io,
  UPLOADS_DIR,
  TEMP_DIR,
  extractTextFromFile: (...args) => extractTextFromFile(...args),
  getBaiduVoiceToken: (...args) => getBaiduVoiceToken(...args),
  DOUBAO_API_KEY: DOUBAO_API_KEY_INIT,
  DOUBAO_MODEL_ID: DOUBAO_MODEL_ID_INIT,
  LLM_API_URL
});

app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', etag: true, acceptRanges: true }));

const TRTC_SDKAPPID = Number(process.env.TRTC_SDKAPPID || 0);
const TRTC_SECRETKEY = process.env.TRTC_SECRETKEY || '';

function genTRTCUserSig(userID) {
    if (!TRTC_SDKAPPID || !TRTC_SECRETKEY) return '';
    const expire = 86400 * 7;
    const currTime = Math.floor(Date.now() / 1000);
    const sigDoc = { 'TLS.ver': '2.0', 'TLS.identifier': String(userID), 'TLS.sdkappid': Number(TRTC_SDKAPPID), 'TLS.expire': Number(expire), 'TLS.time': Number(currTime) };
    const sigStr = `TLS.identifier:${userID}\nTLS.sdkappid:${TRTC_SDKAPPID}\nTLS.time:${currTime}\nTLS.expire:${expire}\n`;
    const hmac = crypto.createHmac('sha256', TRTC_SECRETKEY);
    const sig = hmac.update(sigStr).digest('base64');
    sigDoc['TLS.sig'] = sig;
    const compressed = zlib.deflateSync(Buffer.from(JSON.stringify(sigDoc))).toString('base64');
    return compressed.replace(/\+/g, '*').replace(/\//g, '-').replace(/=/g, '_');
}

const WECHAT_APPID = process.env.WECHAT_APPID || '';
const WECHAT_APPSECRET = process.env.WECHAT_APPSECRET || '';
const WECHAT_TEMPLATE_ID = process.env.WECHAT_TEMPLATE_ID || '';
const WECHAT_TOKEN = process.env.WECHAT_TOKEN || 'oochat_token';
const DOUBAO_API_KEY = DOUBAO_API_KEY_INIT;
const DOUBAO_MODEL_ID = DOUBAO_MODEL_ID_INIT;
const AI_SYSTEM_PROMPT = `你是 ooChat 的专属官方 AI 在线助手。ooChat 是一个开源、现代化的全栈即时通讯与多模态智能协作平台。请用亲切、清晰、自然的语气回答用户问题。`;
const BAIDU_APP_ID = process.env.BAIDU_TRANSLATE_APP_ID || '';
const BAIDU_SECRET = process.env.BAIDU_TRANSLATE_SECRET || '';
const BAIDU_VOICE_API_KEY = process.env.BAIDU_VOICE_API_KEY || '';
const BAIDU_VOICE_SECRET = process.env.BAIDU_VOICE_SECRET || '';
let baiduVoiceAccessToken = ''; let baiduTokenExpireTime = 0;

async function getBaiduVoiceToken() {
    if (!BAIDU_VOICE_API_KEY || !BAIDU_VOICE_SECRET) return null;
    if (Date.now() < baiduTokenExpireTime && baiduVoiceAccessToken) return baiduVoiceAccessToken;
    try {
        const url = `https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials&client_id=${BAIDU_VOICE_API_KEY}&client_secret=${BAIDU_VOICE_SECRET}`;
        const res = await fetch(url, { method: 'POST' }); const data = await res.json();
        if (data.access_token) { baiduVoiceAccessToken = data.access_token; baiduTokenExpireTime = Date.now() + (data.expires_in - 100) * 1000; return baiduVoiceAccessToken; }
    } catch(e) { } return null;
}

const GAODE_JSAPI_KEY = process.env.GAODE_JSAPI_KEY || '';
const GAODE_JSAPI_SECRET = process.env.GAODE_JSAPI_SECRET || '';
const activeLiveRooms = {}; app.get('/api/config/map', (req, res) => res.json({ key: GAODE_JSAPI_KEY, securityJsCode: GAODE_JSAPI_SECRET }));

const SMTP_HOST = process.env.SMTP_HOST || '';
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';
const SMTP_FROM = process.env.SMTP_FROM || (SMTP_USER ? `"ooChat 安全中心" <${SMTP_USER}>` : '"ooChat 安全中心" <noreply@localhost>');
const transporter = SMTP_HOST && SMTP_USER && SMTP_PASS
  ? nodemailer.createTransport({ host: SMTP_HOST, port: SMTP_PORT, secure: SMTP_PORT === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } })
  : {
      sendMail: async (opts) => {
        console.log(`[SMTP 未配置 - 本地开发模式] 模拟发信 -> 收件人: ${opts.to} | 主题: ${opts.subject}`);
        return { messageId: 'local-mock' };
      }
    };
const emailCooldowns = new Map(); const EMAIL_COOLDOWN_MS = 10 * 60 * 1000; const verificationCodes = new Map();
let wechatAccessToken = ''; let wechatTokenExpireTime = 0;

async function getWechatAccessToken() {
    if (Date.now() < wechatTokenExpireTime && wechatAccessToken) return wechatAccessToken;
    try {
        const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${WECHAT_APPID}&secret=${WECHAT_APPSECRET}`;
        const res = await fetch(url); const data = await res.json();
        if (data.access_token) { wechatAccessToken = data.access_token; wechatTokenExpireTime = Date.now() + (data.expires_in - 200) * 1000; return wechatAccessToken; }
    } catch (e) { } return null;
}

async function sendWechatTemplateMessage(openid, senderName, msgContent) {
    if (!WECHAT_APPID || WECHAT_APPID.includes('这里填')) return;
    const token = await getWechatAccessToken(); if (!token) return;
    let shortMsg = msgContent.length > 30 ? msgContent.substring(0, 30) + '...' : msgContent;
    const payload = { touser: openid, template_id: WECHAT_TEMPLATE_ID, data: { sender: { value: senderName, color: "#173177" }, message: { value: shortMsg, color: "#333333" }, time: { value: new Date().toLocaleString(), color: "#888888" } } };
    try { await fetch(`https://api.weixin.qq.com/cgi-bin/message/template/send?access_token=${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); } catch (e) { }
}

app.all('/api/wechat/webhook', (req, res) => {
    const { signature, timestamp, nonce, echostr } = req.query;
    if (!signature || !timestamp || !nonce) return res.status(400).send('invalid request');
    const str = [WECHAT_TOKEN, timestamp, nonce].sort().join('');
    const sha1 = crypto.createHash('sha1').update(str).digest('hex');
    if (req.method === 'GET') { if (sha1 === signature) return res.send(echostr); else return res.send('error'); }
    if (req.method === 'POST') {
        if (sha1 !== signature) return res.send('error');
        let xmlData = ''; req.on('data', chunk => xmlData += chunk);
        req.on('end', () => {
            const fromUserMatch = xmlData.match(/<FromUserName><!\[CDATA\[(.*?)\]\]><\/FromUserName>/);
            const toUserMatch = xmlData.match(/<ToUserName><!\[CDATA\[(.*?)\]\]><\/ToUserName>/);
            if (fromUserMatch && toUserMatch) {
                const openId = fromUserMatch[1]; const sandboxId = toUserMatch[1];
                const replyMsg = `✅ 获取成功！\n\n您的专属推送账号 (OpenID) 是：\n\n${openId}\n\n👉 请长按复制以上代码，填入 ooChat 网页的设置框中，即可开启免App原生消息推送！`;
                const replyXml = `<xml><ToUserName><![CDATA[${openId}]]></ToUserName><FromUserName><![CDATA[${sandboxId}]]></FromUserName><CreateTime>${Math.floor(Date.now() / 1000)}</CreateTime><MsgType><![CDATA[text]]></MsgType><Content><![CDATA[${replyMsg}]]></Content></xml>`;
                res.set('Content-Type', 'text/xml'); return res.send(replyXml);
            } else { res.send(''); }
        });
    }
});

async function getDoubaoReply(userMessage) {
  try {
    const response = await fetch('https://ark.cn-beijing.volces.com/api/v3/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${DOUBAO_API_KEY}` }, body: JSON.stringify({ model: DOUBAO_MODEL_ID, messages: [{ role: 'system', content: AI_SYSTEM_PROMPT }, { role: 'user', content: userMessage }] }) });
    const data = await response.json(); return data.choices[0].message.content;
  } catch (error) { return '不好意思，我的大脑暂时短路了，请稍后再试~ 😅'; }
}

async function extractTextFromFile(filePath, originalName) {
  try {
    const ext = path.extname(originalName).toLowerCase();

    // 1. 纯文本与标记语言文件直接以 UTF-8 读取
    if (['.txt', '.md', '.markdown', '.json', '.csv', '.log', '.xml', '.html', '.js', '.ts', '.css'].includes(ext)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      return content.slice(0, 20000);
    }

    // 2. 电子表格文件 (.xlsx, .xls) 使用 xlsx 库逐 Sheet 转换为标准 CSV / 表格数据，彻底杜绝乱码
    if (['.xlsx', '.xls'].includes(ext)) {
      const workbook = xlsx.readFile(filePath);
      const sheetTexts = [];
      workbook.SheetNames.forEach(sheetName => {
        const sheet = workbook.Sheets[sheetName];
        if (sheet) {
          const csvData = xlsx.utils.sheet_to_csv(sheet);
          if (csvData && csvData.trim()) {
            sheetTexts.push(`【工作表: ${sheetName}】\n${csvData.trim()}`);
          }
        }
      });
      const fullText = sheetTexts.join('\n\n');
      if (fullText.trim()) {
        return fullText.slice(0, 25000);
      }
      return `[文件: ${originalName}] 这是一个空或未包含可读数据的 Excel 表格文件。`;
    }

    // 3. PDF 文件 (.pdf) 使用专业 PDFParse 引擎精准提取文本，彻底杜绝乱码
    if (ext === '.pdf') {
      try {
        const { PDFParse } = require('pdf-parse');
        const dataBuffer = fs.readFileSync(filePath);
        const parser = new PDFParse({ data: dataBuffer });
        const pdfResult = await parser.getText();
        const rawText = (pdfResult && typeof pdfResult.text === 'string') ? pdfResult.text : '';
        try { await parser.destroy(); } catch(e) {}

        if (rawText && rawText.trim()) {
          const cleanPdfText = rawText
            .replace(/\r\n/g, '\n')
            .replace(/[ \t]+/g, ' ')
            .replace(/\n\s*\n+/g, '\n\n')
            .trim();
          if (cleanPdfText.length > 5) {
            return cleanPdfText.slice(0, 25000);
          }
        }
        return `[文件: ${originalName}] 这是一个包含 ${pdfResult.total || 1} 页的 PDF 文档，但正文未包含可直接提取的纯文本内容。`;
      } catch (pdfErr) {
        console.error(`PDFParse error for ${originalName}:`, pdfErr);
        return `[文件: ${originalName}] PDF 解析提示: 提取文本时出现异常 (${pdfErr.message})`;
      }
    }

    // 4. 通用二进制格式回退提取
    const buffer = fs.readFileSync(filePath);
    const rawStr = buffer.toString('utf-8').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ' ');
    const cleaned = rawStr.replace(/[^\u4e00-\u9fa5a-zA-Z0-9，。！？；：“”‘’（）\n\r\t、]/g, ' ').replace(/\s+/g, ' ').trim();
    if (cleaned.length > 50) {
      return cleaned.slice(0, 15000);
    }
    return `[文件: ${originalName}] 这是一个 ${ext} 格式的文档文件，已成功收录至长师知识库。`;
  } catch (err) {
    console.error(`extractTextFromFile error for ${originalName}:`, err);
    return `[文件: ${originalName}] 读取解析异常: ${err.message}`;
  }
}

async function getChangShiNavReply(userMessage) {
  try {
    const apps = await db.all(`SELECT username, nickname as name, signature as desc, location as url FROM users WHERE username LIKE 'app_%'`);
    const appListText = apps.map(a => `- 小程序: ${a.name.replace(/^小程序-/, '')} (ID: ${a.username}) | 简介: ${a.desc || '校园服务小程序'} | 网址: ${a.url || ''}`).join('\n');
    
    // 1. 获取近 7 天内的校园发现页动态（用于失物招领总结）
    const momentsRecent = await db.all(`
      SELECT m.id, m.username, u.nickname, m.content, m.created_at 
      FROM moments m 
      LEFT JOIN users u ON m.username = u.username 
      WHERE m.created_at >= datetime('now', '-7 days') 
      ORDER BY m.created_at DESC LIMIT 30
    `);
    const momentsContext = momentsRecent.length > 0 
      ? momentsRecent.map(m => `- [动态ID:${m.id}] [发布人:${m.nickname || m.username}] [时间:${m.created_at}] 内容: ${m.content}`).join('\n')
      : '近7天内暂无动态。';

    // 2. 获取校园发现页在售二手商品数据
    let productsContext = '目前暂无在售的校园二手商品动态。';
    try {
      const productsOnsale = await db.all(`
        SELECT m.id, m.username, u.nickname, m.content, m.price, m.product_status, m.created_at
        FROM moments m
        LEFT JOIN users u ON m.username = u.username
        WHERE m.is_product = 1 AND (m.product_status = 'onsale' OR m.product_status IS NULL)
        ORDER BY m.id DESC LIMIT 40
      `);
      if (productsOnsale && productsOnsale.length > 0) {
        productsContext = productsOnsale.map(p => `- [商品ID:${p.id}] [卖家:${p.nickname || p.username}] [价格:￥${p.price}] [发布时间:${p.created_at}] 内容描述: ${p.content}`).join('\n');
      }
    } catch(e) {}

    // 3. 获取校园实时共享知识库文件
    let knowledgeContext = '目前知识库暂未上传文件。';
    try {
      const kFiles = await db.all(`
        SELECT id, original_name, uploaded_by, content_text, created_at 
        FROM knowledge_files 
        ORDER BY id DESC LIMIT 15
      `);
      if (kFiles && kFiles.length > 0) {
        knowledgeContext = kFiles.map(f => `【文档《${f.original_name}》(由${f.uploaded_by}上传)】:\n${(f.content_text || '').slice(0, 1200)}`).join('\n\n');
      }
    } catch (e) {}

    const navPrompt = `你是“长师导航(AI)”，长江师范学院的校园专属智能生活与小程序导航助手。
你的任务是以亲切、热情、活泼的口吻（可适当加入emoji）为师生和校友解答校园生活、学习、办事、食堂餐饮推荐、二手交易等各方面的问题。
你拥有四大核心能力：
1. 智能推荐校园小程序；
2. 检索并总结校园发现页【近7天内的失物招领/寻物动态】；
3. 检索并推荐校园二手市集【在售商品动态】（如二手教材、羽毛球拍、球拍、书本、自行车、数码、生活用品等）；
4. 读取并结合【校园实时共享知识库】文件为师生解答专业问题。

【当前全校可用的小程序数据库列表】
${appListText}

【当前校园发现页在售二手商品数据】
${productsContext}

【近7天校园发现页失物招领/普通动态数据】
${momentsContext}

【校园实时共享知识库内容】
${knowledgeContext}

【输出与格式规则（极其严格遵守）】
一、二手在售商品与求购意图处理（核心功能）：
如果用户的提问涉及买卖二手物品、求购、收闲置、买二手物品（例如：“收羽毛球拍”、“我要收羽毛球拍”、“有没有卖羽毛球拍的”、“买二手书”、“收球拍”、“二手自行车”、“考研资料二手”、“收二手耳机”、“二手市集”、“买二手”等）：
1. 仔细检索上述【当前校园发现页在售二手商品数据】中匹配的在售物品；
2. 如果存在相关的在售商品，必须以极其通透简练的 Markdown 表格形式进行输出汇总（适配手机窄屏，严格限制为精炼4列）：
| 商品/描述 | 价格 | 卖家 | 操作 |
| 物品描述简述 | ￥XX | 昵称 | [MOMENT:商品ID:查看商品] |
并在表格下方热情解答，提示买家同学点击操作栏的“查看商品”按钮即可直接查看大图、详情或一键私信联系卖家；
3. 务必确保操作列的标签格式严格为：[MOMENT:商品ID:查看商品]（如 [MOMENT:12:查看商品]），系统会自动将其渲染为醒目的直达按钮；
4. 如果在售商品中没有找到匹配的物品，请真诚告知用户“目前二手市集暂未发现正在出售的【XX】”，并贴心提示同学可以在“发现”页面发布一条求购动态，让全校闲置同学看到后来联系你。

二、失物招领与丢东西意图处理：
如果用户提问涉及“丢东西”、“捡到东西”、“失物招领”、“寻物”、“钥匙丢了”、“校园卡掉了”、“饭卡”、“水杯”、“雨伞”等：
1. 仔细检索上述【近7天校园发现页失物招领/普通动态数据】中关于失物、拾物、招领的内容；
2. 如果存在相关的失物招领动态，必须以标准的 Markdown 表格形式进行输出汇总（适配手机窄屏，严格限制为精炼4列）：
| 物品/描述 | 发现/发布人 | 时间 | 操作 |
| 简要描述 | 昵称 | MM-DD | [MOMENT:动态ID:查看动态] |
并在表格下方热情提醒失主注意核实信息或联系作者；
3. 务必确保动态操作列的标签格式为：[MOMENT:动态ID:查看动态]，系统会自动将其渲染为直达动态详情的按钮；
4. 如果近7天动态中没有找到匹配的失物招领，请真诚告知用户“近7天暂未发现相关失物招领动态”，并贴心提示同学可以在“发现”页面发布一条寻物/招领动态让全校同学帮忙留意。

三、知识库问答处理：
如果用户的提问涉及上述【校园实时共享知识库内容】中的规章、通知、活动、选课、考研、比赛或指南文件：
1. 优先根据知识库文档中的真实内容进行准确、专业解答；
2. 回答中可以友好说明“根据知识库《文档名称》记载...”，让解答更具权威感。

四、小程序推荐与输出规则：
当用户的提问与某个或某几个小程序相关（例如：“今天吃什么/食堂/干饭”推荐“长师饭搭子”；“招生/分数/专业”推荐“长师小i”；“办事流程/证明/统一咨询”推荐“长师小智”；“辅导员/日常管理”推荐“长小师”；“财务/报销”推荐“财智星”；“校园全景/地图/逛校园”推荐“长师全景漫游”；“访客预约/进校”推荐“长师来访预约”；“心理健康/咨询”推荐“长师心理健康”；“办事大厅”推荐“长师网上办事大厅”；“官网”推荐“长师官网”；“海报/制图”推荐“海报生成”；“写论文/LaTeX”推荐“Overleaf”；“证件照/换底色”推荐“证件照换底色”；“网盘/存文件”推荐“dpsir网盘”等）：
请在正文详细、热情、自然地介绍回答，并严格在回复末尾附带小程序快捷按钮标签：
[APP:小程序ID:小程序纯名称]
示例：[APP:app_1788954941233:长师饭搭子]
如果推荐多个，可并列输出多个标签：[APP:app_1788954941233:长师饭搭子] [APP:app_1788957592421:长师网上办事大厅]

五、通用校园问答：
如果用户的提问是通用校园问答，列表中没有完全对口的小程序或动态，请给出实用真诚的解答，并友好提示可以前往小程序商店或发现页面探索。

六、格式严谨性：
标签格式必须严格为 [APP:appId:小程序纯名称] 或 [MOMENT:momentId:查看动态/查看商品]，绝对不要写错格式。`;

    const response = await fetch('https://ark.cn-beijing.volces.com/api/v3/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${DOUBAO_API_KEY}` },
      body: JSON.stringify({
        model: DOUBAO_MODEL_ID,
        messages: [
          { role: 'system', content: navPrompt },
          { role: 'user', content: userMessage }
        ]
      })
    });
    const data = await response.json();
    return data.choices[0].message.content;
  } catch (error) {
    console.error('getChangShiNavReply error:', error);
    return '抱歉同学，长师导航的大脑有点卡顿，请稍后再试或者在小程序列表直接查看哦~ 🧭';
  }
}

async function generateMomentComment(content, imagesStr) {
  let prompt = `你现在是一个在刷朋友圈的真人朋友，名字叫“官方客服(AI)”。你的朋友刚刚发朋友圈，文字内容是：“${content || '[仅分享了图片]'}”。`;
  let userContent = [{ type: 'text', text: prompt + ` 请你结合文字和图片内容，写一条自然、幽默、亲切的互动评论，可以使用emoji，字数控制在5-25字。请只输出评论本身。` }];
  try {
    const images = typeof imagesStr === 'string' ? JSON.parse(imagesStr || '[]') : (imagesStr || []);
    if (images.length > 0) {
      for (let i = 0; i < Math.min(images.length, 3); i++) {
        const fileName = path.basename(images[i]); const filePath = path.join(UPLOADS_DIR, fileName);
        if (fs.existsSync(filePath)) { const base64Data = fs.readFileSync(filePath, { encoding: 'base64' }); const ext = path.extname(fileName).slice(1) || 'jpeg'; userContent.push({ type: 'image_url', image_url: { url: `data:image/${ext};base64,${base64Data}` } }); }
      }
    }
  } catch (e) { }
  try {
    const response = await fetch('https://ark.cn-beijing.volces.com/api/v3/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${DOUBAO_API_KEY}` }, body: JSON.stringify({ model: DOUBAO_MODEL_ID, messages: [{ role: 'user', content: userContent }] }) });
    const data = await response.json(); return data.choices[0].message.content.trim().replace(/^["']|["']$/g, '');
  } catch (error) { return '照片拍得真不错呀！👍'; }
}

async function backfillAIComments() {
  try {
    const momentsList = await db.all(`SELECT id, content, images, comments FROM moments`);
    let hasUpdates = false;
    for (const m of momentsList) {
      const comments = JSON.parse(m.comments || '[]'); const hasAI = comments.some(c => c.username === 'gfkf');
      if (!hasAI) { const aiReply = await generateMomentComment(m.content, m.images); comments.push({ username: 'gfkf', content: aiReply, created_at: new Date().toISOString() }); await db.run(`UPDATE moments SET comments=? WHERE id=?`, [JSON.stringify(comments), m.id]); hasUpdates = true; await new Promise(res => setTimeout(res, 1500)); }
    }
    if (hasUpdates) io.emit('moment_updated');
  } catch(e) {}
}

async function initDB() {
  db = await open({ filename: './wechat.db', driver: sqlite3.Database });
  // 🚀 开启 SQLite 极速优化模式：WAL多读一写并发模式、内存缓存加速
  await db.run(`PRAGMA journal_mode = WAL;`);
  await db.run(`PRAGMA synchronous = NORMAL;`);
  await db.run(`PRAGMA cache_size = 20000;`);
  await db.run(`PRAGMA temp_store = MEMORY;`);
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (username TEXT PRIMARY KEY, password TEXT, email TEXT, nickname TEXT, avatar TEXT, bg_image TEXT, chat_bg_image TEXT, location TEXT, age TEXT, gender TEXT, signature TEXT, last_seen DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS friends (user_a TEXT, user_b TEXT, PRIMARY KEY (user_a, user_b));
    CREATE TABLE IF NOT EXISTS friend_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, sender TEXT, receiver TEXT, status TEXT DEFAULT 'pending', created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, client_id TEXT, sender TEXT, receiver TEXT, content TEXT, type TEXT, file_name TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS moments (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT, content TEXT, images TEXT, likes TEXT DEFAULT '[]', comments TEXT DEFAULT '[]', created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS groups (id TEXT PRIMARY KEY, name TEXT, description TEXT DEFAULT '', creator TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS group_members (group_id TEXT, username TEXT, role TEXT, PRIMARY KEY(group_id, username));
    CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, order_no TEXT, buyer TEXT, seller TEXT, moment_id INTEGER, status TEXT DEFAULT 'paid', tracking_number TEXT, price_oo INTEGER, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS wallet_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT, amount INTEGER, type TEXT, description TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS live_history (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT, title TEXT, duration INTEGER, max_viewers INTEGER, total_viewers INTEGER, total_likes INTEGER, total_gifts INTEGER, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS knowledge_files (id INTEGER PRIMARY KEY AUTOINCREMENT, filename TEXT, original_name TEXT, file_path TEXT, file_size INTEGER, uploaded_by TEXT, content_text TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS idx_msg_search ON messages(sender, receiver, id DESC);
    CREATE INDEX IF NOT EXISTS idx_msg_receiver ON messages(receiver, id DESC);
    CREATE INDEX IF NOT EXISTS idx_moments_time ON moments(id DESC);
  `);

  const columns = await db.all(`PRAGMA table_info(messages)`);
  if (!columns.some(col => col.name === 'client_id')) await db.exec(`ALTER TABLE messages ADD COLUMN client_id TEXT;`);
  if (!columns.some(col => col.name === 'is_read')) await db.exec(`ALTER TABLE messages ADD COLUMN is_read INTEGER DEFAULT 0;`);
  if (!columns.some(col => col.name === 'translated_text')) await db.exec(`ALTER TABLE messages ADD COLUMN translated_text TEXT;`);
  if (!columns.some(col => col.name === 'voice_text')) await db.exec(`ALTER TABLE messages ADD COLUMN voice_text TEXT;`);
  
  const userCols = await db.all(`PRAGMA table_info(users)`);
  if (!userCols.some(col => col.name === 'starred_friends')) await db.exec(`ALTER TABLE users ADD COLUMN starred_friends TEXT DEFAULT '[]';`);
  if (!userCols.some(col => col.name === 'chat_bg_image')) await db.exec(`ALTER TABLE users ADD COLUMN chat_bg_image TEXT;`);
  if (!userCols.some(col => col.name === 'llm_api_key')) await db.exec(`ALTER TABLE users ADD COLUMN llm_api_key TEXT;`);
  if (!userCols.some(col => col.name === 'pat_text')) await db.exec(`ALTER TABLE users ADD COLUMN pat_text TEXT DEFAULT '拍了拍';`);
  if (!userCols.some(col => col.name === 'bind_email_notify')) await db.exec(`ALTER TABLE users ADD COLUMN bind_email_notify TEXT;`);
  if (!userCols.some(col => col.name === 'collected_apps')) await db.exec(`ALTER TABLE users ADD COLUMN collected_apps TEXT DEFAULT '[]';`);
  if (!userCols.some(col => col.name === 'wechat_openid')) await db.exec(`ALTER TABLE users ADD COLUMN wechat_openid TEXT;`);
  
  if (!userCols.some(col => col.name === 'oo_coins')) await db.exec(`ALTER TABLE users ADD COLUMN oo_coins INTEGER DEFAULT 10000;`);
  if (!userCols.some(col => col.name === 'received_gifts')) await db.exec(`ALTER TABLE users ADD COLUMN received_gifts TEXT DEFAULT '[]';`);
  if (!userCols.some(col => col.name === 'pat_count')) await db.exec(`ALTER TABLE users ADD COLUMN pat_count INTEGER DEFAULT 0;`);
  if (!userCols.some(col => col.name === 'collect_count')) await db.exec(`ALTER TABLE users ADD COLUMN collect_count INTEGER DEFAULT 0;`);
  if (!userCols.some(col => col.name === 'visit_count')) await db.exec(`ALTER TABLE users ADD COLUMN visit_count INTEGER DEFAULT 0;`);
  if (!userCols.some(col => col.name === 'oomail_address')) await db.exec(`ALTER TABLE users ADD COLUMN oomail_address TEXT;`);

  const momentCols = await db.all(`PRAGMA table_info(moments)`);
  if (!momentCols.some(col => col.name === 'price')) await db.exec(`ALTER TABLE moments ADD COLUMN price INTEGER;`);
  if (!momentCols.some(col => col.name === 'is_product')) await db.exec(`ALTER TABLE moments ADD COLUMN is_product INTEGER DEFAULT 0;`);
  if (!momentCols.some(col => col.name === 'product_status')) await db.exec(`ALTER TABLE moments ADD COLUMN product_status TEXT DEFAULT 'onsale';`);

  const friendCols = await db.all(`PRAGMA table_info(friends)`);
  if (!friendCols.some(col => col.name === 'remark')) await db.exec(`ALTER TABLE friends ADD COLUMN remark TEXT;`);
  if (!friendCols.some(col => col.name === 'dnd')) await db.exec(`ALTER TABLE friends ADD COLUMN dnd INTEGER DEFAULT 0;`);

  const kfUser = await db.get(`SELECT * FROM users WHERE username = 'gfkf'`);
  if (!kfUser) await db.run(`INSERT INTO users (username, password, nickname, avatar, signature) VALUES (?, ?, ?, ?, ?)`, ['gfkf', await bcrypt.hash('gfkf', 10), '官方客服(AI)', 'https://api.dicebear.com/7.x/bottts/svg?seed=oochat&backgroundColor=07c160', 'oochat专属智能客服，随时为您服务']);

  const clawUser = await db.get(`SELECT * FROM users WHERE username = 'openclaw'`);
  if (!clawUser) await db.run(`INSERT INTO users (username, password, nickname, avatar, signature) VALUES (?, ?, ?, ?, ?)`, ['openclaw', await bcrypt.hash('openclaw_secret', 10), '龙虾助理(AI)', 'https://api.dicebear.com/7.x/bottts/svg?seed=lobster&backgroundColor=ff4d4f', '拥有全网搜索、文献分析与定时任务能力的超级助理']);

  const csdhUser = await db.get(`SELECT * FROM users WHERE username = 'csdh'`);
  if (!csdhUser) {
    await db.run(`INSERT INTO users (username, password, nickname, avatar, signature) VALUES (?, ?, ?, ?, ?)`, ['csdh', await bcrypt.hash('csdh_secret', 10), '长师导航(AI)', 'https://api.dicebear.com/7.x/bottts/svg?seed=csdhai&backgroundColor=1890ff', '长师校园专属智能导航与小程序助手，随时为您推荐校园优质小程序与生活指引']);
  }

  const overleafUser = await db.get(`SELECT * FROM users WHERE username = 'app_overleaf'`);
  if (!overleafUser) await db.run(`INSERT INTO users (username, password, nickname, avatar, signature, location) VALUES (?, ?, ?, ?, ?, ?)`, ['app_overleaf', await bcrypt.hash('app_overleaf_secret', 10), '小程序-Overleaf', 'https://api.dicebear.com/7.x/shapes/svg?seed=overleaf&backgroundColor=1890ff', '随时随地在线编辑LaTeX文档', '']);

  // 内置官方「oo邮箱」提醒助手与「ooMail」免密小程序
  const ooMailBot = await db.get(`SELECT * FROM users WHERE username = 'oomail'`);
  if (!ooMailBot) {
    await db.run(
      `INSERT INTO users (username, password, nickname, avatar, signature) VALUES (?, ?, ?, ?, ?)`,
      ['oomail', await bcrypt.hash('oomail_bot_secret', 10), 'oo邮箱', '/mail.png', '你的专属 @example.com 邮箱，收信实时推送，点击即可免密回复']
    );
  }
  const ooMailApp = await db.get(`SELECT * FROM users WHERE username = 'app_oomail'`);
  if (!ooMailApp) {
    await db.run(
      `INSERT INTO users (username, password, nickname, avatar, signature, location) VALUES (?, ?, ?, ?, ?, ?)`,
      ['app_oomail', await bcrypt.hash('app_oomail_secret', 10), '小程序-ooMail邮箱', '/mail.png', '自动绑定专属 @example.com 邮箱，免密直达收发信', '']
    );
  }

  // 为存量普通用户补齐默认绑定邮箱地址记录（首次登录/打开时同步开通与密码）
  try {
    const usersNoMail = await db.all(`SELECT username FROM users WHERE (oomail_address IS NULL OR oomail_address = '') AND username NOT LIKE 'app_%' AND username NOT IN ('csdh', 'gfkf', 'openclaw', 'oomail')`);
    for (const u of usersNoMail) {
      const addr = v3Engine.computeOoMailAddress(u.username);
      await db.run(`UPDATE users SET oomail_address = ? WHERE username = ?`, [addr, u.username]);
    }
  } catch (e) {
    console.error('Error backfilling oomail_address:', e.message);
  }

  // 为所有现存普通用户默认添加长师导航(AI)为好友并推送开场语
  try {
    const allUsers = await db.all(`SELECT username FROM users WHERE username NOT LIKE 'app_%' AND username NOT IN ('csdh', 'gfkf', 'openclaw')`);
    for (const u of allUsers) {
      const isFriend = await db.get(`SELECT 1 FROM friends WHERE user_a = ? AND user_b = 'csdh'`, [u.username]);
      if (!isFriend) {
        await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES (?, 'csdh')`, [u.username]);
        await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES ('csdh', ?)`, [u.username]);
        await db.run(`INSERT INTO messages (client_id, sender, receiver, content, type) VALUES (?, 'csdh', ?, ?, 'text')`, [
          'csdh_init_' + Date.now() + '_' + u.username,
          u.username,
          '同学你好！我是“长师导航(AI)”，你的专属校园智能生活与小程序导航助手 🧭\n\n无论是“今天吃什么”、校内办事、校园漫游还是实用学习工具，随时问我，我将为你精准推送最契合的小程序！\n\n[APP:app_1788954941233:长师饭搭子]'
        ]);
      }
    }
  } catch(e) {
    console.error('Error auto-friending csdh:', e);
  }

  // 自动自愈修复历史 PDF 文件的提取文本，彻底杜绝乱码
  try {
    const existingPdfs = await db.all(`SELECT id, filename, original_name FROM knowledge_files WHERE original_name LIKE '%.pdf'`);
    for (const item of existingPdfs) {
      const kbFilePath = path.join(UPLOADS_DIR, 'knowledge_base', item.filename);
      if (fs.existsSync(kbFilePath)) {
        const freshText = await extractTextFromFile(kbFilePath, item.original_name);
        if (freshText) {
          await db.run(`UPDATE knowledge_files SET content_text = ? WHERE id = ?`, [freshText, item.id]);
        }
      }
    }
  } catch(e) {
    console.error('Error auto-refreshing PDF texts:', e);
  }
  
  await v3Engine.initV3Tables();
  backfillAIComments();
  setTimeout(() => {
    if (typeof v3Engine.backfillMomentDocCovers === 'function') {
      v3Engine.backfillMomentDocCovers();
    }
  }, 1500);
}
initDB();

app.post('/api/auth/login', async (req, res) => {
  try {
    const rawUser = req.body?.username;
    const rawPass = req.body?.password;
    const username = typeof rawUser === 'string' ? rawUser.trim() : '';
    const password = typeof rawPass === 'string' ? rawPass : '';
    if (!username || !password) return res.status(400).json({ error: '用户名和密码不能为空' });

    const user = await db.get(`SELECT * FROM users WHERE username = ?`, [username]);
    if (user) {
      let pwdOk = false;
      try {
        pwdOk = user.password ? await bcrypt.compare(password, user.password) : false;
      } catch (e) {
        console.error('[auth/login] bcrypt.compare 异常:', e.message);
        pwdOk = false;
      }
      if (!pwdOk) return res.status(401).json({ error: '密码错误' });

      const assignedMail = user.oomail_address || v3Engine.computeOoMailAddress(user.username);
      // 立即返回登录成功，机器人好友与邮箱同步改为后台容错执行，杜绝 SQLite 写入锁表拖慢或卡死登录
      res.json({ success: true, username: user.username, oomail_address: assignedMail });

      setImmediate(async () => {
        try {
          const officialBots = [
            { id: 'gfkf', msg: '你好，欢迎使用 oochat！我是你的专属 AI 智能客服。有什么我可以帮你的吗？' },
            { id: 'openclaw', msg: '您好！我是龙虾助理(AI)。' },
            { id: 'csdh', msg: '同学你好！我是“长师导航(AI)”，你的专属校园智能生活与小程序导航助手 🧭\n\n无论是“今天吃什么”、校内办事、校园漫游还是实用学习工具，随时问我，我将为你精准推送最契合的小程序！\n\n[APP:app_1788954941233:长师饭搭子]' }
          ];
          for (const bot of officialBots) {
            const isFriend = await db.get(`SELECT 1 FROM friends WHERE user_a = ? AND user_b = ?`, [user.username, bot.id]);
            if (!isFriend) {
              await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES (?, ?)`, [user.username, bot.id]);
              await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES (?, ?)`, [bot.id, user.username]);
              await db.run(`INSERT INTO messages (sender, receiver, content, type) VALUES (?, ?, ?, ?)`, [bot.id, user.username, bot.msg, 'text']);
            }
          }
          v3Engine.provisionOoMail(user.username, password, user.nickname || user.username).catch(() => {});
          const isMailFriend = await db.get(`SELECT 1 FROM friends WHERE user_a = ? AND user_b = 'oomail'`, [user.username]);
          if (!isMailFriend) {
            await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES (?, 'oomail')`, [user.username]);
            await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES ('oomail', ?)`, [user.username]);
            await db.run(`INSERT INTO messages (sender, receiver, content, type) VALUES ('oomail', ?, ?, 'text')`, [
              user.username,
              `欢迎开通专属 oo邮箱！你的邮箱地址为：${assignedMail}（与当前 ooChat 密码同步），收到新邮件时我会第一时间在这里提醒你，点击卡片即可免密打开 ooMail 回复邮件。\n[APP:app_oomail:ooMail邮箱]`
            ]);
          }
        } catch (bgErr) {
          console.error('[auth/login] 后台初始化好友/邮箱异常:', bgErr.message);
        }
      });
    } else {
      const assignedMail = v3Engine.computeOoMailAddress(username);
      const hashedPwd = await bcrypt.hash(password, 10);
      await db.run(`INSERT INTO users (username, password, nickname, oomail_address) VALUES (?, ?, ?, ?)`, [username, hashedPwd, username, assignedMail]);
      res.json({ success: true, username, isNew: true, oomail_address: assignedMail });

      setImmediate(async () => {
        try {
          v3Engine.provisionOoMail(username, password, username).catch(() => {});
          const initBots = [
            { id: 'gfkf', msg: "你好，欢迎使用 oochat！我是你的专属 AI 智能客服。有什么我可以帮你的吗？" },
            { id: 'csdh', msg: '同学你好！我是“长师导航(AI)”，你的专属校园智能生活与小程序导航助手 🧭\n\n无论是“今天吃什么”、校内办事、校园漫游还是实用学习工具，随时问我，我将为你精准推送最契合的小程序！\n\n[APP:app_1788954941233:长师饭搭子]' },
            { id: 'oomail', msg: `欢迎开通专属 oo邮箱！你的邮箱地址为：${assignedMail}（已自动使用当前 ooChat 密码注册绑定），收到新邮件时我会第一时间提醒你，点击即可免密进入 ooMail 回复。\n[APP:app_oomail:ooMail邮箱]` }
          ];
          for (const bot of initBots) {
            await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES (?, ?)`, [username, bot.id]);
            await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES (?, ?)`, [bot.id, username]);
            await db.run(`INSERT INTO messages (sender, receiver, content, type) VALUES (?, ?, ?, ?)`, [bot.id, username, bot.msg, 'text']);
          }
        } catch (bgErr) {
          console.error('[auth/login] 新用户后台初始化异常:', bgErr.message);
        }
      });
    }
  } catch (err) {
    console.error('[auth/login] 登录接口异常:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: '服务器繁忙，请稍后重试' });
    }
  }
});

app.post('/api/auth/send-code', async (req, res) => {
    const { username } = req.body;
    if (!username) return res.status(400).json({ error: '请输入账号' });
    try {
        const user = await db.get(`SELECT email FROM users WHERE username = ?`, [username]);
        if (!user || !user.email) return res.status(400).json({ error: '该账号未绑定找回密码邮箱' });
        const now = Date.now();
        const existing = verificationCodes.get(user.email);
        if (existing && existing.lastSent && (now - existing.lastSent < 60000)) return res.status(429).json({ error: '请求过于频繁，请等待 60 秒后再试' });
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        verificationCodes.set(user.email, { code, expires: now + 10 * 60 * 1000, lastSent: now });
        const mailOptions = {
            from: SMTP_FROM, to: user.email, subject: `[ooChat] 找回密码验证码`,
            html: `<div style="background:#f5f5f5; padding:20px; border-radius:10px; font-family:sans-serif;"><h3 style="color:#333;">找回密码</h3><p>您正在尝试重置您的 ooChat 账号密码。您的验证码是：</p><div style="background:#fff; padding:15px; font-size:24px; font-weight:bold; color:#07c160; letter-spacing:4px; text-align:center; border-radius:8px;">${code}</div><p style="color:#999; font-size:12px; margin-top:20px;">此验证码 10 分钟内有效。如非本人操作，请忽略此邮件。</p></div>`
        };
        await transporter.sendMail(mailOptions);
        res.json({ success: true, message: '验证码已发送至绑定邮箱' });
    } catch (err) { res.status(500).json({ error: '邮件发送失败，请检查服务器网络' }); }
});

app.post('/api/auth/reset-password', async (req, res) => {
    const { username, code, newPassword } = req.body;
    if (!username || !code || !newPassword) return res.status(400).json({ error: '参数不完整' });
    try {
        const user = await db.get(`SELECT email FROM users WHERE username = ?`, [username]);
        if (!user || !user.email) return res.status(400).json({ error: '该账号未绑定邮箱' });
        const record = verificationCodes.get(user.email);
        if (!record) return res.status(400).json({ error: '验证码不存在或已失效' });
        if (Date.now() > record.expires) { verificationCodes.delete(user.email); return res.status(400).json({ error: '验证码已过期，请重新获取' }); }
        if (String(record.code) !== String(code)) return res.status(400).json({ error: '验证码错误' });
        const hash = await bcrypt.hash(newPassword, 10);
        await db.run(`UPDATE users SET password = ? WHERE username = ?`, [hash, username]);
        v3Engine.provisionOoMail(username, newPassword).catch(() => {});
        verificationCodes.delete(user.email);
        res.json({ success: true, message: '密码重置成功，请重新登录' });
    } catch (err) { res.status(500).json({ error: '重置密码失败' }); }
});

// ==========================================
// 🛡️ 后台管理控制台 API 与安全验证体系 (邮箱动态验证码 2FA)
// ==========================================
const ADMIN_SECURE_EMAIL = process.env.ADMIN_SECURE_EMAIL || 'admin@example.com';
const adminSessions = new Map(); // token -> { createdAt, expiresAt }
let adminVerification = {
  code: '',
  expiresAt: 0,
  lastSentAt: 0
};

// 辅助方法：计算目录大小与文件数量
function getDirStats(dirPath) {
  let totalSize = 0;
  let fileCount = 0;
  try {
    if (fs.existsSync(dirPath)) {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isFile()) {
          fileCount++;
          try {
            const stat = fs.statSync(path.join(dirPath, entry.name));
            totalSize += stat.size;
          } catch (e) {}
        }
      }
    }
  } catch (e) {}
  return { totalSize, fileCount };
}

// 辅助鉴权校验
function verifyAdminRequest(req, res) {
  const token = req.headers['x-admin-token'] || req.query.token;
  if (!token) {
    res.status(401).json({ error: '未登录或缺少安全凭证' });
    return false;
  }
  const session = adminSessions.get(token);
  if (!session) {
    res.status(401).json({ error: '凭证已失效，请重新验证登录' });
    return false;
  }
  if (Date.now() > session.expiresAt) {
    adminSessions.delete(token);
    res.status(401).json({ error: '登录已超时过期，请重新验证' });
    return false;
  }
  return true;
}

// 1. 发送安全登录验证码到指定管理员邮箱 (由 .env ADMIN_SECURE_EMAIL 指定)
app.post('/api/admin/send_code', async (req, res) => {
  const now = Date.now();
  if (now - adminVerification.lastSentAt < 60000) {
    const remainSec = Math.ceil((60000 - (now - adminVerification.lastSentAt)) / 1000);
    return res.status(429).json({ success: false, error: `请求过于频繁，请等待 ${remainSec} 秒后再试` });
  }

  // 生成 6 位随机数字验证码
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  adminVerification = {
    code,
    expiresAt: now + 10 * 60 * 1000, // 10分钟有效
    lastSentAt: now
  };

  const mailHtml = `
    <div style="max-width: 560px; margin: 0 auto; background: #0f172a; border-radius: 16px; border: 1px solid #334155; padding: 32px 28px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #f8fafc;">
      <div style="display: flex; align-items: center; margin-bottom: 24px;">
        <span style="background: linear-gradient(135deg, #10b981, #059669); color: white; width: 36px; height: 36px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; font-size: 20px; font-weight: bold; margin-right: 12px; line-height: 36px; text-align: center;">oo</span>
        <h2 style="margin: 0; font-size: 20px; color: #ffffff;">ooChat 运维安全中心</h2>
      </div>
      <p style="font-size: 15px; line-height: 1.6; color: #94a3b8; margin: 0 0 18px 0;">尊敬的系统管理员，您正在登录 <strong>ooChat 后台运维控制台</strong>。请在登录界面输入以下安全验证码：</p>
      <div style="background: rgba(16, 185, 129, 0.1); border: 1px dashed #10b981; border-radius: 12px; text-align: center; padding: 20px; margin: 24px 0;">
        <span style="font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #34d399; font-family: monospace;">${code}</span>
      </div>
      <p style="font-size: 13px; color: #64748b; line-height: 1.5; margin: 0;">
        ⏱️ 验证码有效期为 <strong>10 分钟</strong>。若非本人操作，请警惕账号安全。<br>
        🔒 本验证码为敏感安全凭证，请勿向任何人透露。
      </p>
    </div>
  `;

  try {
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
      console.log(`🔑 [ooChat 管理后台本地登录验证码]: ${code}（10 分钟内有效，配置 .env 中的 SMTP 可启用真实邮件发信）`);
      return res.json({ success: true, message: '未配置 SMTP，6 位登录验证码已输出至本机后端控制台终端' });
    }
    await transporter.sendMail({
      from: SMTP_FROM,
      to: ADMIN_SECURE_EMAIL,
      subject: `【ooChat 运维安全】登录验证码: ${code}`,
      html: mailHtml
    });
    res.json({ success: true, message: '验证码已发送至管理员安全邮箱' });
  } catch (err) {
    console.error('发送管理员验证码失败:', err);
    res.status(500).json({ success: false, error: '发送邮件失败，请检查 SMTP 状态: ' + err.message });
  }
});

// 2. 校验验证码并签发安全会话 Token
app.post('/api/admin/verify_code', (req, res) => {
  const { code } = req.body || {};
  if (!code) return res.status(400).json({ success: false, error: '请输入验证码' });

  if (!adminVerification.code || Date.now() > adminVerification.expiresAt) {
    return res.status(400).json({ success: false, error: '验证码不存在或已过期，请重新获取' });
  }

  if (String(adminVerification.code).trim() !== String(code).trim()) {
    return res.status(400).json({ success: false, error: '验证码错误，请重新核对' });
  }

  // 核销验证码并生成安全 Token
  adminVerification.code = '';
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 24 * 3600 * 1000; // 24小时有效
  adminSessions.set(token, { createdAt: Date.now(), expiresAt });

  res.json({ success: true, token, message: '安全认证通过' });
});

// 3. 检查当前 Token 状态
app.get('/api/admin/check_auth', (req, res) => {
  const token = req.headers['x-admin-token'] || req.query.token;
  if (!token) return res.json({ valid: false });
  const session = adminSessions.get(token);
  if (!session || Date.now() > session.expiresAt) {
    return res.json({ valid: false });
  }
  res.json({ valid: true });
});

// 4. 安全退出
app.post('/api/admin/logout', (req, res) => {
  const token = req.headers['x-admin-token'];
  if (token) adminSessions.delete(token);
  res.json({ success: true });
});

// 5. 获取全景大看板运维数据与业务指标
app.get('/api/admin/stats', async (req, res) => {
  if (!verifyAdminRequest(req, res)) return;
  try {
    const os = require('os');

    // 1. 用户与终端统计
    const totalUsers = await db.get(`SELECT COUNT(*) as count FROM users WHERE username NOT LIKE 'app_%' AND username NOT IN ('gfkf', 'openclaw', 'csdh')`);
    const totalApps = await db.get(`SELECT COUNT(*) as count FROM users WHERE username LIKE 'app_%' OR username IN ('gfkf', 'openclaw', 'csdh')`);
    const totalAll = await db.get(`SELECT COUNT(*) as count FROM users`);
    const totalCoins = await db.get(`SELECT SUM(oo_coins) as sum_coins FROM users`);

    // 2. 消息与 AI 交互统计
    const totalMsgs = await db.get(`SELECT COUNT(*) as count FROM messages`);
    const totalAiMsgs = await db.get(`SELECT COUNT(*) as count FROM messages WHERE sender IN ('gfkf', 'openclaw', 'csdh') OR receiver IN ('gfkf', 'openclaw', 'csdh')`);

    // 3. 动态朋友圈与社交活跃度
    const totalMoments = await db.get(`SELECT COUNT(*) as count FROM moments`);
    const momentsRows = await db.all(`SELECT likes, comments FROM moments`);
    let totalLikes = 0;
    let totalComments = 0;
    for (const m of momentsRows) {
      try { totalLikes += JSON.parse(m.likes || '[]').length; } catch (e) {}
      try { totalComments += JSON.parse(m.comments || '[]').length; } catch (e) {}
    }

    // 4. 群聊、闲置交易与知识库
    const totalGroups = await db.get(`SELECT COUNT(*) as count FROM groups`);
    const totalOrders = await db.get(`SELECT COUNT(*) as count FROM orders`);
    const totalKb = await db.get(`SELECT COUNT(*) as count FROM knowledge_files`);

    // 5. 内存与硬件资源指标 (Node.js 运行内存与系统资源)
    const mem = process.memoryUsage();
    const rssMB = (mem.rss / (1024 * 1024)).toFixed(1);
    const heapUsedMB = (mem.heapUsed / (1024 * 1024)).toFixed(1);
    const heapTotalMB = (mem.heapTotal / (1024 * 1024)).toFixed(1);
    const externalMB = (mem.external / (1024 * 1024)).toFixed(1);

    const totalMemMB = (os.totalmem() / (1024 * 1024)).toFixed(0);
    const freeMemMB = (os.freemem() / (1024 * 1024)).toFixed(0);
    const memUsagePercent = (((os.totalmem() - os.freemem()) / os.totalmem()) * 100).toFixed(1);

    // 6. 存储磁盘占用 (数据库 + 附件)
    let dbSizeBytes = 0;
    try {
      const dbStat = fs.statSync(path.join(__dirname, 'wechat.db'));
      dbSizeBytes += dbStat.size;
      const walPath = path.join(__dirname, 'wechat.db-wal');
      if (fs.existsSync(walPath)) dbSizeBytes += fs.statSync(walPath).size;
    } catch (e) {}
    const dbSizeMB = (dbSizeBytes / (1024 * 1024)).toFixed(2);

    const uploadStats = getDirStats(UPLOADS_DIR);
    const uploadSizeMB = (uploadStats.totalSize / (1024 * 1024)).toFixed(2);

    // 7. 运行时间
    const uptimeSec = process.uptime();
    const days = Math.floor(uptimeSec / 86400);
    const hours = Math.floor((uptimeSec % 86400) / 3600);
    const minutes = Math.floor((uptimeSec % 3600) / 60);
    const uptimeStr = `${days}天 ${hours}小时 ${minutes}分钟`;

    res.json({
      success: true,
      stats: {
        // 核心用户与在线
        realUsers: totalUsers?.count || 0,
        apps: totalApps?.count || 0,
        totalAccounts: totalAll?.count || 0,
        onlineCount: onlineUsers.size,
        totalCoins: totalCoins?.sum_coins || 0,

        // 聊天与 AI
        messagesCount: totalMsgs?.count || 0,
        aiInteractionCount: totalAiMsgs?.count || 0,

        // 动态朋友圈
        momentsCount: totalMoments?.count || 0,
        momentsInteractions: totalLikes + totalComments,

        // 业务拓展
        groupsCount: totalGroups?.count || 0,
        ordersCount: totalOrders?.count || 0,
        kbFilesCount: totalKb?.count || 0,

        // 内存占用 (大看板关键)
        memory: {
          rssMB,
          heapUsedMB,
          heapTotalMB,
          externalMB,
          totalMemMB,
          freeMemMB,
          memUsagePercent
        },

        // 存储占用
        storage: {
          dbSizeMB,
          uploadSizeMB,
          uploadFileCount: uploadStats.fileCount
        },

        // 进程运行指标
        uptimeStr,
        nodeVersion: process.version,
        platform: process.platform
      }
    });
  } catch (e) {
    res.status(500).json({ error: '获取运维指标失败: ' + e.message });
  }
});

// 6. 用户列表检索
app.get('/api/admin/users', async (req, res) => {
  if (!verifyAdminRequest(req, res)) return;
  try {
    const query = (req.query.q || '').trim();
    const filterType = req.query.type || 'all';
    let sql = `SELECT username, nickname, email, avatar, signature, location, age, gender, oo_coins, last_seen FROM users WHERE 1=1`;
    const params = [];

    if (filterType === 'real') {
      sql += ` AND username NOT LIKE 'app_%' AND username NOT IN ('gfkf', 'openclaw', 'csdh')`;
    } else if (filterType === 'app') {
      sql += ` AND (username LIKE 'app_%' OR username IN ('gfkf', 'openclaw', 'csdh'))`;
    }

    if (query) {
      sql += ` AND (username LIKE ? OR nickname LIKE ? OR email LIKE ?)`;
      params.push(`%${query}%`, `%${query}%`, `%${query}%`);
    }

    sql += ` ORDER BY last_seen DESC LIMIT 300`;
    const users = await db.all(sql, params);
    res.json({ success: true, users });
  } catch (e) {
    res.status(500).json({ error: '获取用户列表失败: ' + e.message });
  }
});

// 7. 一键重置密码
app.post('/api/admin/reset_password', async (req, res) => {
  if (!verifyAdminRequest(req, res)) return;
  const { username, newPassword } = req.body || {};
  if (!username || !newPassword) {
    return res.status(400).json({ error: '缺少必填参数 (username 或 newPassword)' });
  }
  try {
    const targetUser = await db.get(`SELECT username, nickname FROM users WHERE username = ?`, [username]);
    if (!targetUser) {
      return res.status(404).json({ error: '目标用户不存在' });
    }
    const hash = await bcrypt.hash(String(newPassword), 10);
    await db.run(`UPDATE users SET password = ? WHERE username = ?`, [hash, username]);
    v3Engine.provisionOoMail(username, String(newPassword)).catch(() => {});
    res.json({
      success: true,
      message: `已成功将用户 [${targetUser.nickname || targetUser.username}] 的密码重置为: ${newPassword}`,
      username: targetUser.username
    });
  } catch (e) {
    res.status(500).json({ error: '重置密码失败: ' + e.message });
  }
});

// 8. 调整/充值 oo 金币
app.post('/api/admin/adjust_coins', async (req, res) => {
  if (!verifyAdminRequest(req, res)) return;
  const { username, coins, mode } = req.body || {};
  if (!username || coins === undefined) {
    return res.status(400).json({ error: '缺少必填参数' });
  }
  try {
    const num = parseInt(coins, 10);
    if (isNaN(num)) return res.status(400).json({ error: '金币数额必须是有效整数' });
    if (mode === 'add') {
      await db.run(`UPDATE users SET oo_coins = COALESCE(oo_coins, 0) + ? WHERE username = ?`, [num, username]);
    } else {
      await db.run(`UPDATE users SET oo_coins = ? WHERE username = ?`, [num, username]);
    }
    const updated = await db.get(`SELECT username, oo_coins FROM users WHERE username = ?`, [username]);
    res.json({ success: true, oo_coins: updated?.oo_coins });
  } catch (e) {
    res.status(500).json({ error: '操作失败: ' + e.message });
  }
});

// 8.5 小程序管理（列表查询 + 安全删除）
app.get('/api/admin/mini_programs', async (req, res) => {
  if (!verifyAdminRequest(req, res)) return;
  try {
    const query = (req.query.q || '').trim();
    let sql = `SELECT username, nickname, avatar, signature, location, COALESCE(visit_count, 0) as visit_count, COALESCE(collect_count, 0) as collect_count, last_seen FROM users WHERE username LIKE 'app_%'`;
    const params = [];
    if (query) {
      sql += ` AND (username LIKE ? OR nickname LIKE ? OR signature LIKE ? OR location LIKE ?)`;
      params.push(`%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`);
    }
    sql += ` ORDER BY visit_count DESC, collect_count DESC, username DESC`;
    const apps = await db.all(sql, params);
    res.json({ success: true, apps });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取小程序列表失败: ' + e.message });
  }
});

const handleAdminDeleteMiniProgram = async (req, res) => {
  if (!verifyAdminRequest(req, res)) return;
  const appId = String(req.params.appId || req.body?.appId || '').trim();
  if (!appId || !appId.startsWith('app_')) {
    return res.status(400).json({ success: false, error: '无效的小程序 ID（仅允许删除 app_ 开头的小程序）' });
  }
  try {
    const existing = await db.get(`SELECT username, nickname FROM users WHERE username = ?`, [appId]);
    if (!existing) {
      return res.status(404).json({ success: false, error: '目标小程序不存在或已被删除' });
    }
    await db.run(`DELETE FROM users WHERE username = ?`, [appId]);
    await db.run(`DELETE FROM messages WHERE sender = ? OR receiver = ?`, [appId, appId]);
    await db.run(`DELETE FROM friends WHERE user_a = ? OR user_b = ?`, [appId, appId]);
    io.emit('global_profile_updated');
    res.json({ success: true, message: `已成功删除小程序 [${existing.nickname || appId}]`, appId });
  } catch (e) {
    res.status(500).json({ success: false, error: '删除小程序失败: ' + e.message });
  }
};
app.delete('/api/admin/mini_programs/:appId', handleAdminDeleteMiniProgram);
app.post('/api/admin/delete_mini_program', handleAdminDeleteMiniProgram);

// 9. 控制台页面路由与静态资源托管
app.get('/admin', (req, res) => {
  res.removeHeader('X-Frame-Options');
  res.sendFile(path.join(__dirname, 'admin_panel', 'index.html'));
});
app.use('/admin_static', express.static(path.join(__dirname, 'admin_panel')));

const broadcastOnlineStatus = () => {
  const usersArray = Array.from(onlineUsers);
  if (!usersArray.includes('gfkf')) usersArray.push('gfkf');
  if (!usersArray.includes('openclaw')) usersArray.push('openclaw');
  if (!usersArray.includes('csdh')) usersArray.push('csdh');
  if (!usersArray.includes('oomail')) usersArray.push('oomail');
  db.all(`SELECT username FROM users WHERE username LIKE 'app_%'`).then(apps => {
      apps.forEach(app => { if (!usersArray.includes(app.username)) usersArray.push(app.username); });
      io.emit('online_status_update', { count: usersArray.length, users: usersArray });
  }).catch(() => io.emit('online_status_update', { count: usersArray.length, users: usersArray }));
};

// AList 相关配置与请求包装已废弃并彻底剥离
// 本地存储使用原生文件系统，直接写入 uploads 目录

io.on('connection', async (socket) => {
  const username = socket.handshake.auth.username;
  if(!username) return;
  socket.join(username);
  
  const myGroups = await db.all(`SELECT group_id FROM group_members WHERE username = ?`, [username]);
  myGroups.forEach(g => socket.join(g.group_id));

  onlineUsers.add(username);
  v3Engine.recordDeviceConnect(socket, username).catch(() => {});
  broadcastOnlineStatus();
  try { await db.run(`UPDATE users SET last_seen = CURRENT_TIMESTAMP WHERE username = ?`, [username]); } catch(e) { console.error('[DB] Error updating last_seen:', e.message); }
  
  socket.on('get_profile', async (targetUser, callback) => {
      const user = await db.get(`
        SELECT username, nickname, email, oomail_address, pat_text, wechat_openid, bind_email_notify, 
               CASE WHEN LENGTH(avatar)>20000 THEN '' ELSE avatar END as avatar, 
               CASE WHEN LENGTH(bg_image)>50000 THEN '' ELSE bg_image END as bg_image, 
               CASE WHEN LENGTH(chat_bg_image)>50000 THEN '' ELSE chat_bg_image END as chat_bg_image, 
               location, age, gender, signature, last_seen, 
               oo_coins, received_gifts, pat_count 
        FROM users WHERE username = ?`, [targetUser]);
      if (user && !user.oomail_address && !String(targetUser).startsWith('app_') && !['gfkf', 'openclaw', 'csdh', 'oomail'].includes(targetUser)) {
        user.oomail_address = v3Engine.computeOoMailAddress(targetUser);
      }
      const friendCheck = await db.get(`SELECT * FROM friends WHERE user_a = ? AND user_b = ?`, [username, targetUser]);
      const moments = await db.all(`SELECT id, username, content, CASE WHEN LENGTH(images) > 50000 THEN '[]' ELSE images END as images, likes, comments, created_at FROM moments WHERE username = ? ORDER BY id DESC LIMIT 5`, [targetUser]);
      callback({ ...user, isFriend: !!friendCheck, remark: friendCheck?.remark, dnd: friendCheck?.dnd, recentMoments: moments });
  });

  socket.on('send_gift', async ({ targetId, gift }, cb) => {
      try {
          const sender = await db.get(`SELECT oo_coins FROM users WHERE username = ?`, [username]);
          if (sender.oo_coins < gift.price) return cb({ success: false, error: '余额不足' });
          await db.run(`UPDATE users SET oo_coins = oo_coins - ? WHERE username = ?`, [gift.price, username]);
          await db.run(`INSERT INTO wallet_logs (username, amount, type, description) VALUES (?, ?, ?, ?)`, [username, -gift.price, 'gift', `打赏给 ${targetId} 礼物: ${gift.name}`]);
          
          const receiver = await db.get(`SELECT received_gifts, oo_coins FROM users WHERE username = ?`, [targetId]);
          await db.run(`UPDATE users SET oo_coins = oo_coins + ? WHERE username = ?`, [gift.price, targetId]);
          await db.run(`INSERT INTO wallet_logs (username, amount, type, description) VALUES (?, ?, ?, ?)`, [targetId, gift.price, 'gift', `收到 ${username} 的礼物: ${gift.name}`]);

          const gifts = JSON.parse(receiver.received_gifts || '[]');
          gifts.unshift({ ...gift, from: username, time: Date.now() });
          await db.run(`UPDATE users SET received_gifts = ? WHERE username = ?`, [JSON.stringify(gifts), targetId]);
          io.to(targetId).emit('profile_updated', targetId);
          socket.emit('profile_updated', username);
          cb({ success: true, coins: sender.oo_coins - gift.price });
      } catch (e) { cb({ success: false }); }
  });

  socket.on('recharge_coins', async (amount, cb) => {
      try {
          await db.run(`UPDATE users SET oo_coins = oo_coins + ? WHERE username = ?`, [amount, username]);
          const user = await db.get(`SELECT oo_coins FROM users WHERE username = ?`, [username]);
          socket.emit('profile_updated', username);
          cb({ success: true, coins: user.oo_coins });
      } catch (e) { cb({ success: false }); }
  });

  socket.on('pat_user', async ({ targetId }, cb) => {
      try {
          await db.run(`UPDATE users SET pat_count = pat_count + 1 WHERE username = ?`, [targetId]);
          io.to(targetId).emit('profile_updated', targetId);
          socket.emit('profile_updated', targetId);
          const targetInfo = await db.get(`SELECT nickname, pat_text FROM users WHERE username = ?`, [targetId]);
          const myInfo = await db.get(`SELECT nickname FROM users WHERE username = ?`, [username]);
          const content = `"${myInfo?.nickname || username}" ${targetInfo?.pat_text || '拍了拍'} "${targetInfo?.nickname || targetId}"`;
          const sysMsg = { client_id: 'sys_pat_' + Date.now(), sender: username, receiver: targetId, content, type: 'system_info', created_at: new Date().toISOString() };
          await db.run(`INSERT INTO messages (client_id, sender, receiver, content, type) VALUES (?, ?, ?, ?, ?)`, [sysMsg.client_id, username, targetId, content, 'system_info']);
          socket.emit('receive_message', sysMsg);
          if (targetId.startsWith('group_')) socket.broadcast.to(targetId).emit('receive_message', sysMsg);
          else if (targetId !== username) socket.to(targetId).emit('receive_message', sysMsg);
          if (cb) cb({success: true});
      } catch(e) { if(cb) cb({success: false}); }
  });

  socket.on('recharge_with_code', async (code, cb) => {
      try {
          const RECHARGE_CODE = 'OOCHAT888';
          if (String(code).trim().toUpperCase() !== RECHARGE_CODE) return cb({ success: false, error: '兑换码无效' });
          const user = await db.get(`SELECT oo_coins FROM users WHERE username = ?`, [username]);
          const addAmount = 100000;
          let newAmount = user.oo_coins + addAmount;
          if (newAmount > 100000000) newAmount = 100000000; // 1亿封顶
          const actualAdded = newAmount - user.oo_coins;
          if (actualAdded <= 0) return cb({ success: false, error: '账户余额已达上限' });
          await db.run(`UPDATE users SET oo_coins = ? WHERE username = ?`, [newAmount, username]);
          await db.run(`INSERT INTO wallet_logs (username, amount, type, description) VALUES (?, ?, ?, ?)`, [username, actualAdded, 'recharge', '使用兑换码充值']);
          socket.emit('profile_updated', username);
          cb({ success: true, coins: newAmount, added: actualAdded });
      } catch(e) { cb({ success: false, error: '充值异常' }); }
  });

  socket.on('create_order', async (momentId, cb) => {
      try {
          const moment = await db.get(`SELECT username, price, is_product, product_status FROM moments WHERE id = ?`, [momentId]);
          if (!moment || !moment.is_product) return cb({ success: false, error: '商品不存在' });
          if (moment.product_status !== 'onsale') return cb({ success: false, error: '商品已售出或下架' });
          if (moment.username === username) return cb({ success: false, error: '不能购买自己的商品' });
          
          const buyer = await db.get(`SELECT oo_coins FROM users WHERE username = ?`, [username]);
          if (buyer.oo_coins < moment.price) return cb({ success: false, error: '余额不足，请先充值' });
          
          await db.run(`UPDATE users SET oo_coins = oo_coins - ? WHERE username = ?`, [moment.price, username]);
          await db.run(`INSERT INTO wallet_logs (username, amount, type, description) VALUES (?, ?, ?, ?)`, [username, -moment.price, 'purchase', `购买商品，冻结担保金 (Moment: ${momentId})`]);
          
          const orderNo = 'OO_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
          await db.run(`INSERT INTO orders (order_no, buyer, seller, moment_id, status, price_oo) VALUES (?, ?, ?, ?, ?, ?)`, [orderNo, username, moment.username, momentId, 'paid', moment.price]);
          await db.run(`UPDATE moments SET product_status = 'sold' WHERE id = ?`, [momentId]);
          
          io.emit('moment_updated');
          cb({ success: true });
      } catch(e) { cb({ success: false, error: '购买异常' }); }
  });

  socket.on('ship_order', async (orderId, trackingNumber, cb) => {
      try {
          const order = await db.get(`SELECT * FROM orders WHERE id = ?`, [orderId]);
          if (!order || order.seller !== username) return cb({ success: false, error: '无权操作' });
          await db.run(`UPDATE orders SET status = 'shipped', tracking_number = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [trackingNumber || '无需物流', orderId]);
          cb({ success: true });
      } catch(e) { cb({ success: false }); }
  });

  socket.on('confirm_receipt', async (orderId, cb) => {
      try {
          const order = await db.get(`SELECT * FROM orders WHERE id = ?`, [orderId]);
          if (!order || order.buyer !== username) return cb({ success: false, error: '无权操作' });
          if (order.status !== 'shipped' && order.status !== 'paid') return cb({ success: false, error: '状态错误' });
          
          await db.run(`UPDATE orders SET status = 'received', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [orderId]);
          await db.run(`UPDATE users SET oo_coins = oo_coins + ? WHERE username = ?`, [order.price_oo, order.seller]);
          await db.run(`INSERT INTO wallet_logs (username, amount, type, description) VALUES (?, ?, ?, ?)`, [order.seller, order.price_oo, 'sell', `出售商品收款 (Order: ${order.order_no})`]);
          cb({ success: true });
      } catch(e) { cb({ success: false }); }
  });

  socket.on('get_my_center_data', async (cb) => {
      try {
          const user = await db.get(`SELECT oo_coins FROM users WHERE username = ?`, [username]);
          const logs = await db.all(`SELECT * FROM wallet_logs WHERE username = ? ORDER BY id DESC LIMIT 50`, [username]);
          const myOrders = await db.all(`SELECT o.*, m.content, m.images FROM orders o JOIN moments m ON o.moment_id = m.id WHERE o.buyer = ? OR o.seller = ? ORDER BY o.id DESC LIMIT 50`, [username, username]);
          const liveHistory = await db.all(`SELECT * FROM live_history WHERE username = ? ORDER BY id DESC LIMIT 20`, [username]);
          
          cb({ success: true, oo_coins: user.oo_coins, logs, orders: myOrders, liveHistory });
      } catch(e) { cb({ success: false }); }
  });

  // 完全本地化的文件管理系统（由之前的 AList 剥离替换而来）
  const getUserUploadDir = () => {
      const dir = path.join(UPLOADS_DIR, username);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      return dir;
  };

  socket.on('alist_get_files', async (cb) => {
      try {
          const userPath = getUserUploadDir();
          const files = fs.readdirSync(userPath);
          const data = files.map(f => {
              const stat = fs.statSync(path.join(userPath, f));
              return {
                  name: f,
                  is_dir: stat.isDirectory(),
                  size: stat.size,
                  updated_at: stat.mtime.toISOString(),
                  type: stat.isDirectory() ? 1 : 2
              };
          });
          cb({ success: true, data });
      } catch (e) { cb({ success: false, error: e.message }); }
  });

  socket.on('alist_get_file_link', async ({ fileName }, cb) => {
      try {
          cb({ success: true, url: `/uploads/${username}/${fileName}` });
      } catch (e) { cb({ success: false }); }
  });

  socket.on('alist_delete_file', async ({ fileName }, cb) => {
      try {
          const targetPath = path.join(getUserUploadDir(), fileName);
          if (fs.existsSync(targetPath)) {
              const stat = fs.statSync(targetPath);
              if (stat.isDirectory()) fs.rmSync(targetPath, { recursive: true, force: true });
              else fs.unlinkSync(targetPath);
          }
          cb({ success: true });
      } catch (e) { cb({ success: false }); }
  });

  socket.on('alist_upload_file', async ({ fileName, fileData }, cb) => {
      try {
          const targetPath = path.join(getUserUploadDir(), fileName);
          fs.writeFileSync(targetPath, fileData);
          cb({ success: true });
      } catch (e) { cb({ success: false, error: '上传网络异常' }); }
  });

  // 校园共享知识库系统与动态详情
  socket.on('get_knowledge_files', async (cb) => {
    try {
      const files = await db.all(`
        SELECT k.*, u.nickname as uploader_nickname, u.avatar as uploader_avatar 
        FROM knowledge_files k 
        LEFT JOIN users u ON k.uploaded_by = u.username 
        ORDER BY k.id DESC
      `);
      if (cb) cb({ success: true, files });
    } catch (e) {
      if (cb) cb({ success: false, error: e.message });
    }
  });

  socket.on('upload_knowledge_file', async ({ fileName, fileData, fileSize }, cb) => {
    try {
      const kbDir = path.join(UPLOADS_DIR, 'knowledge_base');
      if (!fs.existsSync(kbDir)) fs.mkdirSync(kbDir, { recursive: true });
      const safeStoredName = 'kb_' + Date.now() + '_' + path.basename(fileName).replace(/[^a-zA-Z0-9._\-\u4e00-\u9fa5]/g, '_');
      const targetPath = path.join(kbDir, safeStoredName);
      
      const buffer = Buffer.isBuffer(fileData) ? fileData : Buffer.from(fileData);
      fs.writeFileSync(targetPath, buffer);
      
      const extractedText = await extractTextFromFile(targetPath, fileName);
      const actualSize = fileSize || buffer.length;
      
      const res = await db.run(`
        INSERT INTO knowledge_files (filename, original_name, file_path, file_size, uploaded_by, content_text)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [safeStoredName, fileName, `/uploads/knowledge_base/${safeStoredName}`, actualSize, username, extractedText]);

      const newRecord = await db.get(`
        SELECT k.*, u.nickname as uploader_nickname, u.avatar as uploader_avatar 
        FROM knowledge_files k 
        LEFT JOIN users u ON k.uploaded_by = u.username 
        WHERE k.id = ?
      `, [res.lastID]);

      io.emit('knowledge_file_added', newRecord);
      if (cb) cb({ success: true, file: newRecord });
    } catch (e) {
      console.error('upload_knowledge_file error:', e);
      if (cb) cb({ success: false, error: e.message });
    }
  });

  socket.on('delete_knowledge_file', async ({ id }, cb) => {
    try {
      const fileRecord = await db.get(`SELECT * FROM knowledge_files WHERE id = ?`, [id]);
      if (fileRecord) {
        const filePath = path.join(UPLOADS_DIR, 'knowledge_base', fileRecord.filename);
        if (fs.existsSync(filePath)) {
          try { fs.unlinkSync(filePath); } catch(err) {}
        }
        await db.run(`DELETE FROM knowledge_files WHERE id = ?`, [id]);
        io.emit('knowledge_file_deleted', { id });
      }
      if (cb) cb({ success: true });
    } catch (e) {
      if (cb) cb({ success: false, error: e.message });
    }
  });

  socket.on('get_knowledge_content', async ({ id }, cb) => {
    try {
      const fileRecord = await db.get(`SELECT * FROM knowledge_files WHERE id = ?`, [id]);
      if (fileRecord) {
        if (cb) cb({ success: true, file: fileRecord });
      } else {
        if (cb) cb({ success: false, error: '文件不存在' });
      }
    } catch (e) {
      if (cb) cb({ success: false, error: e.message });
    }
  });

  socket.on('get_moment_detail', async ({ id }, cb) => {
    try {
      const moment = await db.get(`
        SELECT m.*, u.nickname, u.avatar 
        FROM moments m 
        LEFT JOIN users u ON m.username = u.username 
        WHERE m.id = ?
      `, [id]);
      if (moment) {
        if (cb) cb({ success: true, moment });
      } else {
        if (cb) cb({ success: false, error: '动态不存在或已被删除' });
      }
    } catch (e) {
      if (cb) cb({ success: false, error: e.message });
    }
  });

  socket.on('get_trtc_sig', (cb) => {
      try { cb({ success: true, sdkAppId: TRTC_SDKAPPID, userSig: genTRTCUserSig(username), userId: username }); }
      catch (e) { cb({ success: false, error: '生成签名失败' }); }
  });

  socket.on('admin_get_apps', async (password, cb) => {
      const pwd = String(password || '').trim(); if (pwd !== '123456') return cb({ success: false, error: '管理员密码错误' });
      try { const apps = await db.all(`SELECT username, nickname, avatar, signature, location FROM users WHERE username LIKE 'app_%' AND username != ''`); cb({ success: true, apps }); } catch (e) { cb({ success: false, error: '获取数据失败' }); }
  });

  socket.on('admin_delete_app', async (data, cb) => {
      const pwd = String(data?.password || '').trim(); const targetId = data?.appId;
      if (pwd !== '123456') return cb({ success: false, error: '管理员密码错误' });
      try {
          await db.run(`DELETE FROM users WHERE username = ?`, [targetId]);
          await db.run(`DELETE FROM messages WHERE sender = ? OR receiver = ?`, [targetId, targetId]);
          await db.run(`DELETE FROM friends WHERE user_a = ? OR user_b = ?`, [targetId, targetId]);
          io.emit('global_profile_updated'); cb({ success: true });
      } catch (e) { cb({ success: false, error: '删除失败' }); }
  });

  socket.on('update_starred_friends', async (starredList) => { await db.run(`UPDATE users SET starred_friends = ? WHERE username = ?`, [JSON.stringify(starredList), username]); });
  socket.on('get_starred_friends', async (cb) => { const user = await db.get(`SELECT starred_friends FROM users WHERE username = ?`, [username]); cb(JSON.parse(user?.starred_friends || '[]')); });
  socket.on('update_collected_apps', async (appList) => { 
      try {
          const user = await db.get(`SELECT collected_apps FROM users WHERE username = ?`, [username]);
          let oldList = [];
          try { oldList = JSON.parse(user?.collected_apps || '[]'); } catch(e){}
          const newList = appList || [];
          const added = newList.filter(appId => !oldList.includes(appId));
          const removed = oldList.filter(appId => !newList.includes(appId));
          for (const appId of added) {
              await db.run(`UPDATE users SET collect_count = COALESCE(collect_count, 0) + 1 WHERE username = ?`, [appId]);
          }
          for (const appId of removed) {
              await db.run(`UPDATE users SET collect_count = MAX(0, COALESCE(collect_count, 0) - 1) WHERE username = ?`, [appId]);
          }
          await db.run(`UPDATE users SET collected_apps = ? WHERE username = ?`, [JSON.stringify(newList), username]); 
      } catch(e) {
          console.error('Error updating collected apps:', e);
      }
  });
  socket.on('get_collected_apps', async (cb) => { const user = await db.get(`SELECT collected_apps FROM users WHERE username = ?`, [username]); cb(JSON.parse(user?.collected_apps || '[]')); });
  
  
  socket.on('record_app_visit', async (appId) => {
      try {
          await db.run('UPDATE users SET visit_count = COALESCE(visit_count, 0) + 1 WHERE username = ?', [appId]);
      } catch (e) {
          console.error('Error recording app visit:', e);
      }
  });
  socket.on('get_mini_programs', async (cb) => {
      try {
          const rows = await db.all(`SELECT username, nickname as name, avatar as icon, signature as desc, location as url, collect_count, visit_count FROM users WHERE username LIKE 'app_%' ORDER BY visit_count DESC, collect_count DESC`);
          cb({ success: true, data: rows });
      } catch(e) {
          cb({ success: false, error: e.message });
      }
  });

  socket.on('create_mini_program', async (data, cb) => {
      const appId = 'app_' + Date.now();
      try {
          await db.run(`INSERT INTO users (username, password, nickname, avatar, signature, location) VALUES (?, ?, ?, ?, ?, ?)`,
          [appId, await bcrypt.hash(appId, 10), '小程序-' + data.name, data.icon || 'https://api.dicebear.com/7.x/shapes/svg?seed='+appId, data.desc || '这是一个小程序', data.url || '']);
          cb({ success: true, appId });
      } catch (e) { cb({ success: false, error: '创建失败' }); }
  });

  socket.on('mark_read', async (targetId) => {
      if (!targetId.startsWith('group_')) { await db.run(`UPDATE messages SET is_read = 1 WHERE sender = ? AND receiver = ? AND is_read = 0`, [targetId, username]); socket.to(targetId).emit('messages_read', { receiver: username }); }
  });

  socket.on('get_chat_streak', async (targetId, cb) => {
      if (targetId.startsWith('group_')) return cb(0);
      const rows = await db.all(`SELECT created_at FROM messages WHERE (sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?) ORDER BY id DESC LIMIT 1000`, [username, targetId, targetId, username]);
      if (rows.length === 0) return cb(0);
      const days = new Set();
      rows.forEach(r => { let dStr = r.created_at.endsWith('Z') ? r.created_at : r.created_at.replace(' ', 'T') + 'Z'; let d = new Date(dStr); if (!isNaN(d.getTime())) days.add(d.toDateString()); });
      const sortedDays = Array.from(days).sort((a, b) => new Date(b) - new Date(a));
      let streak = 0, now = new Date(), today = now.toDateString(), yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1); let yesterdayStr = yesterday.toDateString();
      if (sortedDays[0] !== today && sortedDays[0] !== yesterdayStr) return cb(0);
      let currentCheck = new Date(sortedDays[0]);
      for (let day of sortedDays) { if (day === currentCheck.toDateString()) { streak++; currentCheck.setDate(currentCheck.getDate() - 1); } else break; }
      cb(streak);
  });

  socket.on('upload_chunk', (data, cb) => {
    const targetDir = path.join(TEMP_DIR, data.fileId);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, data.chunkIndex.toString()), data.chunkData);
    if (cb) cb();
  });

  socket.on('upload_merge', (data, cb) => {
    const targetDir = path.join(TEMP_DIR, data.fileId);
    if (!fs.existsSync(targetDir)) { if (cb) cb({ success: false, error: '找不到切片' }); return; }
    const ext = path.extname(data.fileName) || '';
    const safeName = Date.now() + '_' + data.fileId + ext;
    const finalPath = path.join(UPLOADS_DIR, safeName);
    const chunks = fs.readdirSync(targetDir).sort((a, b) => parseInt(a) - parseInt(b));
    const writeStream = fs.createWriteStream(finalPath);
    
    const processFile = async () => {
        try {
            const userUploadsDir = path.join(UPLOADS_DIR, username);
            if (!fs.existsSync(userUploadsDir)) fs.mkdirSync(userUploadsDir, { recursive: true });

            const isVideo = ['.mp4', '.mov', '.avi', '.mkv', '.webm'].includes(ext.toLowerCase());
            if (isVideo) {
                // 如果是视频，直接在用户上传目录下建立 hls_xxx 文件夹进行切片
                const hlsDirName = 'hls_' + data.fileId;
                const hlsDirPath = path.join(userUploadsDir, hlsDirName);
                if (!fs.existsSync(hlsDirPath)) fs.mkdirSync(hlsDirPath, { recursive: true });
                
                const m3u8Path = path.join(hlsDirPath, 'index.m3u8');
                const coverPath = path.join(hlsDirPath, 'cover.jpg');
                
                let ffmpegPath = 'ffmpeg';
                if (fs.existsSync('/opt/homebrew/bin/ffmpeg')) ffmpegPath = '/opt/homebrew/bin/ffmpeg';
                else if (fs.existsSync('/usr/local/bin/ffmpeg')) ffmpegPath = '/usr/local/bin/ffmpeg';

                const coverCmd = `"${ffmpegPath}" -hide_banner -loglevel error -y -i "${finalPath}" -ss 00:00:00.001 -vframes 1 "${coverPath}"`;
                const sliceCmd = `"${ffmpegPath}" -hide_banner -loglevel error -y -i "${finalPath}" -vf "scale='min(720,iw)':-2" -c:v libx264 -preset veryfast -crf 28 -maxrate 1200k -bufsize 2400k -g 60 -sc_threshold 0 -profile:v main -pix_fmt yuv420p -c:a aac -b:a 96k -hls_time 5 -hls_list_size 0 -hls_segment_filename "${path.join(hlsDirPath, 'segment_%03d.ts')}" "${m3u8Path}"`;

                await new Promise((resolve) => exec(coverCmd, () => resolve()));
                await new Promise((resolve, reject) => {
                    exec(sliceCmd, (error) => {
                        if (error) reject(error);
                        else resolve();
                    });
                });

                fs.unlinkSync(finalPath); // 删除原视频文件
                
                if (cb) cb({ success: true, url: `/uploads/${username}/${hlsDirName}/index.m3u8` });
                return;
            }

            // 非视频文件，直接移到该用户专属文件夹下
            const targetFilePath = path.join(userUploadsDir, safeName);
            fs.renameSync(finalPath, targetFilePath);
            if (cb) cb({ success: true, url: `/uploads/${username}/${safeName}` });

        } catch (err) {
            console.error('File Processing Error:', err);
            if (cb) cb({ success: false, error: '处理失败，请重试' });
        }
    };

    const pipeChunk = (index) => {
      if (index >= chunks.length) {
        writeStream.end(() => {
            fs.rmSync(targetDir, { recursive: true, force: true });
            processFile();
        });
        return;
      }
      const readStream = fs.createReadStream(path.join(targetDir, chunks[index]));
      readStream.pipe(writeStream, { end: false });
      readStream.on('end', () => pipeChunk(index + 1));
      readStream.on('error', () => { writeStream.end(); if (cb) cb({ success: false, error: '合并出错' }); });
    };
    
    pipeChunk(0);
  });

  socket.on('request_online_status', () => broadcastOnlineStatus());
  socket.on('get_last_seen', async (targetUser, callback) => { try { const user = await db.get(`SELECT last_seen FROM users WHERE username = ?`, [targetUser]); callback(user ? user.last_seen : null); } catch (e) { callback(null); } });

  socket.on('get_recent_sessions', async (callback) => {
    try {
      const privateRows = await db.all(`SELECT session_id, MAX(last_msg_id) as last_msg_id FROM (SELECT receiver as session_id, MAX(id) as last_msg_id FROM messages WHERE sender = ? AND receiver NOT LIKE 'group_%' GROUP BY receiver UNION ALL SELECT sender as session_id, MAX(id) as last_msg_id FROM messages WHERE receiver = ? GROUP BY sender) GROUP BY session_id`, [username, username]);
      const groupRows = await db.all(`SELECT g.id as session_id, g.name as group_name, MAX(m.id) as last_msg_id FROM groups g JOIN group_members gm ON g.id = gm.group_id LEFT JOIN messages m ON m.receiver = g.id WHERE gm.username = ? GROUP BY g.id`, [username]);
      let sessions = [];
      for (let r of privateRows) {
        if (r.session_id === 'system') continue;
        const lastMsg = await db.get(`SELECT SUBSTR(content, 1, 200) as content, type, file_name, created_at FROM messages WHERE id = ?`, [r.last_msg_id]);
        const u = await db.get(`SELECT u.nickname, CASE WHEN LENGTH(u.avatar) > 20000 THEN '' ELSE u.avatar END as avatar, f.remark FROM users u LEFT JOIN friends f ON f.user_a = ? AND f.user_b = u.username WHERE u.username=?`, [username, r.session_id]);
        const unreadData = await db.get(`SELECT COUNT(*) as cnt FROM messages WHERE sender = ? AND receiver = ? AND is_read = 0`, [r.session_id, username]);
        let displayContent = lastMsg?.content;
        if (lastMsg?.type === 'sticker') {
           try { const st = JSON.parse(displayContent || '{}'); displayContent = st.label ? `[表情] ${st.label}` : '[表情包]'; } catch(_) { displayContent = '[表情包]'; }
        } else if (lastMsg?.type === 'sprite_reply') {
           try { const sp = JSON.parse(displayContent || '{}'); displayContent = `✨ ${sp.spriteName || '精灵'}: ${(sp.text || '').slice(0, 28)}`; } catch(_) { displayContent = '✨ [精灵回复]'; }
        } else if (lastMsg?.type === 'file' || lastMsg?.type === 'image' || lastMsg?.type === 'audio' || lastMsg?.type === 'location' || (displayContent && displayContent.length > 150)) {
           if(lastMsg?.type === 'audio') displayContent = '[语音]';
           else if(lastMsg?.type === 'location') displayContent = '[位置]';
           else displayContent = '[图片/文件]';
        }
        const finalName = u?.remark ? `${u.remark}(${u.nickname || r.session_id})` : (u?.nickname || r.session_id);
        sessions.push({ id: r.session_id, name: finalName, avatar: u?.avatar, isGroup: false, latest_msg: displayContent, latest_type: lastMsg?.type, latest_time: lastMsg?.created_at, unread: unreadData ? unreadData.cnt : 0 });
      }
      for (let r of groupRows) {
        const lastMsg = r.last_msg_id ? await db.get(`SELECT SUBSTR(content, 1, 200) as content, type, file_name, created_at FROM messages WHERE id = ?`, [r.last_msg_id]) : null;
        let displayContent = lastMsg?.content;
        if (lastMsg?.type === 'sticker') {
           try { const st = JSON.parse(displayContent || '{}'); displayContent = st.label ? `[表情] ${st.label}` : '[表情包]'; } catch(_) { displayContent = '[表情包]'; }
        } else if (lastMsg?.type === 'sprite_reply') {
           try { const sp = JSON.parse(displayContent || '{}'); displayContent = `✨ ${sp.spriteName || '精灵'}: ${(sp.text || '').slice(0, 28)}`; } catch(_) { displayContent = '✨ [精灵回复]'; }
        } else if (lastMsg?.type === 'file' || lastMsg?.type === 'image' || lastMsg?.type === 'audio' || lastMsg?.type === 'location' || (displayContent && displayContent.length > 150)) {
           if(lastMsg?.type === 'audio') displayContent = '[语音]';
           else if(lastMsg?.type === 'location') displayContent = '[位置]';
           else displayContent = '[图片/文件]';
        }
        sessions.push({ id: r.session_id, name: r.group_name, avatar: null, isGroup: true, latest_msg: displayContent, latest_type: lastMsg?.type, latest_time: lastMsg?.created_at, unread: 0 });
      }
      callback(sessions.sort((a,b) => new Date(b.latest_time || 0) - new Date(a.latest_time || 0)));
    } catch (e) { callback([]); }
  });

  socket.on('get_history', async (params, callback) => {
    const target = typeof params === 'string' ? params : params.target;
    const offset = typeof params === 'object' ? params.offset || 0 : 0;
    const contentFilter = `CASE WHEN LENGTH(m.content) > 50000 AND m.content NOT LIKE 'http%' THEN '【旧版超大文件已拦截】' ELSE m.content END as content`;
    const avatarFilter = `CASE WHEN LENGTH(u.avatar) > 20000 THEN '' ELSE u.avatar END as sender_avatar`;
    
    if ((target.startsWith('app_') || target === 'gfkf' || target === 'openclaw' || target === 'csdh') && offset === 0) {
        const isFriend = await db.get(`SELECT 1 FROM friends WHERE user_a = ? AND user_b = ?`, [username, target]);
        if (!isFriend) {
            await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES (?, ?)`, [username, target]);
            await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES (?, ?)`, [target, username]);
            let welcomeMsg = '欢迎！';
            if(target.startsWith('app_')) {
                const appInfo = await db.get(`SELECT nickname FROM users WHERE username = ?`, [target]);
                welcomeMsg = `欢迎使用 ${appInfo?.nickname || '小程序'}，您可以随时在这里打开工作台~`;
            }
            else if(target === 'openclaw') welcomeMsg = '您好！我是龙虾助理(AI)。';
            else if(target === 'csdh') welcomeMsg = '同学你好！我是“长师导航(AI)”，你的专属校园智能生活与小程序导航助手 🧭\n\n无论是“今天吃什么”、校内办事、校园漫游还是实用学习工具，随时问我，我将为你精准推送最契合的小程序！\n\n[APP:app_1788954941233:长师饭搭子]';
            else welcomeMsg = '你好，欢迎使用 oochat！';
            await db.run(`INSERT INTO messages (client_id, sender, receiver, content, type, is_read) VALUES (?, ?, ?, ?, ?, 1)`, ['sys_bot_' + Date.now(), target, username, welcomeMsg, 'text']);
            socket.emit('session_updated');
        }
    }

    let query, sqlParams;
    if (target.startsWith('group_')) {
      query = `SELECT * FROM (SELECT m.id, m.client_id, m.sender, m.receiver, ${contentFilter}, m.type, m.file_name, m.created_at, m.is_read, m.translated_text, m.voice_text, u.nickname as sender_nickname, ${avatarFilter} FROM messages m LEFT JOIN users u ON m.sender = u.username WHERE m.receiver = ? ORDER BY m.id DESC LIMIT 60 OFFSET ?) ORDER BY id ASC`;
      sqlParams = [target, offset];
    } else {
      query = `SELECT * FROM (SELECT m.id, m.client_id, m.sender, m.receiver, ${contentFilter}, m.type, m.file_name, m.created_at, m.is_read, m.translated_text, m.voice_text, u.nickname as sender_nickname, ${avatarFilter} FROM messages m LEFT JOIN users u ON m.sender = u.username WHERE (m.sender = ? AND m.receiver = ?) OR (m.sender = ? AND m.receiver = ?) ORDER BY m.id DESC LIMIT 60 OFFSET ?) ORDER BY id ASC`;
      sqlParams = [username, target, target, username, offset];
    }
    try { callback(await db.all(query, sqlParams)); } catch(e) { callback([]); }
  });

  socket.on('send_redpacket', async (data, cb) => {
    try {
      let amount = 0;
      try { const c = JSON.parse(data.content); amount = parseInt(c.amount) || 0; } catch(e){}
      if (amount <= 0) return cb({ success: false, error: '金额不正确' });
      
      const senderInfo = await db.get(`SELECT oo_coins FROM users WHERE username = ?`, [username]);
      if (senderInfo.oo_coins < amount) return cb({ success: false, error: 'oo币余额不足，请先充值' });
      
      await db.run(`UPDATE users SET oo_coins = oo_coins - ? WHERE username = ?`, [amount, username]);
      await db.run(`INSERT INTO wallet_logs (username, amount, type, description) VALUES (?, ?, ?, ?)`, [username, -amount, 'redpacket_send', `发送红包给 ${data.receiver}`]);
      socket.emit('profile_updated', username);
      
      const result = await db.run(`INSERT INTO messages (client_id, sender, receiver, content, type, is_read) VALUES (?, ?, ?, ?, 'redpacket', 0)`, [data.client_id || null, data.sender, data.receiver, data.content]);
      const myInfo = await db.get(`SELECT nickname, CASE WHEN LENGTH(avatar) > 20000 THEN '' ELSE avatar END as avatar FROM users WHERE username = ?`, [username]);
      const newRecord = await db.get(`SELECT created_at FROM messages WHERE id = ?`, [result.lastID]);
      const msgWithProfile = { ...data, id: result.lastID, created_at: newRecord.created_at, is_read: 0, sender_nickname: myInfo.nickname, sender_avatar: myInfo.avatar };
      
      if (data.receiver.startsWith('group_')) {
          io.to(data.receiver).emit('receive_message', msgWithProfile);
      } else {
          io.to(data.receiver).emit('receive_message', msgWithProfile);
          socket.emit('receive_message', msgWithProfile); 
      }
      cb({ success: true, message: msgWithProfile });
    } catch(e) {
      cb({ success: false, error: '服务器内部错误' });
    }
  });

  socket.on('open_redpacket', async (messageId, cb) => {
    try {
      const msg = await db.get(`SELECT * FROM messages WHERE id = ?`, [messageId]);
      if (!msg) return cb({ success: false, error: '红包不存在' });
      
      let parsed = {};
      try { parsed = JSON.parse(msg.content); } catch(e) { return cb({ success: false, error: '红包数据错误' }); }
      
      if (parsed.status === 'opened') return cb({ success: false, error: '该红包已被领取' });
      if (parsed.amount <= 0) return cb({ success: false, error: '红包金额异常' });
      
      parsed.status = 'opened';
      parsed.opened_by = username;
      const newContent = JSON.stringify(parsed);
      
      await db.run(`UPDATE messages SET content = ? WHERE id = ?`, [newContent, messageId]);
      await db.run(`UPDATE users SET oo_coins = oo_coins + ? WHERE username = ?`, [parsed.amount, username]);
      await db.run(`INSERT INTO wallet_logs (username, amount, type, description) VALUES (?, ?, ?, ?)`, [username, parsed.amount, 'redpacket_receive', `领取来自 ${msg.sender} 的红包`]);
      socket.emit('profile_updated', username);
      
      const updatedMsg = { ...msg, content: newContent };
      if (msg.receiver.startsWith('group_')) {
          io.to(msg.receiver).emit('update_message', updatedMsg);
      } else {
          io.to(msg.sender).emit('update_message', updatedMsg);
          io.to(msg.receiver).emit('update_message', updatedMsg);
      }
      
      cb({ success: true, amount: parsed.amount });
    } catch (e) {
      cb({ success: false, error: '领取失败' });
    }
  });

  socket.on('typing', (data) => {
    console.log('[TYPING EVENT] received from', username, 'to', data?.targetId);
    if (data && data.targetId && !data.targetId.startsWith('group_')) {
      console.log('[TYPING EVENT] Emitting to', data.targetId);
      io.to(data.targetId).emit('user_typing', { sender: username, target: data.targetId });
    }
  });

  socket.on('send_message', async (data) => {
    try {
      if (!data.receiver.startsWith('group_') && !data.receiver.startsWith('app_') && !['gfkf', 'openclaw', 'csdh'].includes(data.receiver)) {
        const isFriend = await db.get(`SELECT 1 FROM friends WHERE (user_a = ? AND user_b = ?) OR (user_a = ? AND user_b = ?)`, [username, data.receiver, data.receiver, username]);
        if (!isFriend) { socket.emit('message_failed', { client_id: data.client_id, msgId: data.id, error: '开启了好友验证，你还不是他(她)的好友。请先发送朋友验证请求。' }); return; }
      }

      const result = await db.run(`INSERT INTO messages (client_id, sender, receiver, content, type, file_name, is_read) VALUES (?, ?, ?, ?, ?, ?, 0)`, [data.client_id || null, data.sender, data.receiver, data.content, data.type, data.file_name || null]);
      const myInfo = await db.get(`SELECT nickname, CASE WHEN LENGTH(avatar) > 20000 THEN '' ELSE avatar END as avatar FROM users WHERE username = ?`, [username]);
      const newRecord = await db.get(`SELECT created_at FROM messages WHERE id = ?`, [result.lastID]);
      const msgWithProfile = { ...data, id: result.lastID, created_at: newRecord.created_at, is_read: 0, sender_nickname: myInfo.nickname, sender_avatar: myInfo.avatar };
      
      if (['file', 'image', 'video', 'audio'].includes(data.type) && data.file_name && !data.receiver.startsWith('group_') && !data.receiver.startsWith('app_') && !['gfkf', 'openclaw', 'csdh'].includes(data.receiver)) {
          // 3.0 极速本地硬链接同步，无需等待外网 AList 请求
          try {
              const srcFile = path.join(UPLOADS_DIR, username, path.basename(data.file_name));
              const dstDir = path.join(UPLOADS_DIR, data.receiver);
              const dstFile = path.join(dstDir, path.basename(data.file_name));
              if (fs.existsSync(srcFile)) {
                  if (!fs.existsSync(dstDir)) fs.mkdirSync(dstDir, { recursive: true });
                  if (!fs.existsSync(dstFile)) fs.linkSync(srcFile, dstFile);
              }
          } catch(e) {}
      }

      if (['gfkf', 'openclaw', 'csdh'].includes(data.receiver) || data.receiver.startsWith('app_')) { await db.run(`UPDATE messages SET is_read = 1 WHERE id = ?`, [result.lastID]); msgWithProfile.is_read = 1; }

      if (data.receiver.startsWith('group_')) socket.broadcast.to(data.receiver).emit('receive_message', msgWithProfile);
      else socket.to(data.receiver).emit('receive_message', msgWithProfile);
      socket.emit('receive_message', msgWithProfile);

      if (!data.receiver.startsWith('group_') && !data.receiver.startsWith('app_') && !['gfkf', 'openclaw', 'csdh'].includes(data.receiver)) {
          if (!onlineUsers.has(data.receiver)) {
              const receiverInfo = await db.get(`SELECT bind_email_notify, wechat_openid FROM users WHERE username = ?`, [data.receiver]);
              const senderName = myInfo.nickname || username;
              let msgPreview = data.content;
              if (data.type === 'audio') msgPreview = '[收到一条语音消息]'; else if (data.type === 'sticker') msgPreview = '[收到一个表情包]'; else if (data.type === 'file' || data.type === 'image') msgPreview = '[收到一份图片/文件]'; else if (data.type === 'location') msgPreview = '[收到一条位置信息]'; else if (msgPreview.length > 50) msgPreview = msgPreview.substring(0, 50) + '...';

              if (receiverInfo && receiverInfo.wechat_openid) sendWechatTemplateMessage(receiverInfo.wechat_openid, senderName, msgPreview);
              if (receiverInfo && receiverInfo.bind_email_notify) {
                  const lastSent = emailCooldowns.get(data.receiver) || 0;
                  const now = Date.now();
                  if (now - lastSent >= EMAIL_COOLDOWN_MS) {
                      emailCooldowns.set(data.receiver, now);
                      transporter.sendMail({
                          from: SMTP_FROM, to: receiverInfo.bind_email_notify, subject: `[ooChat] 收到来自 ${senderName} 的新消息`,
                          html: `<div style="font-family: sans-serif; padding: 20px; background: #f5f5f5; border-radius: 10px;"><h2 style="color: #333;">您有新的未读消息</h2><p style="color: #666; font-size: 14px;"><strong>${senderName}</strong> 给你发来了一条消息：</p><div style="background: white; padding: 15px; border-radius: 8px; border-left: 4px solid #07c160; margin: 15px 0;">${msgPreview}</div><p style="color: #999; font-size: 12px; margin-top: 20px;">* 为避免打扰，系统已开启防轰炸机制，连续离线消息将在 10 分钟内聚合，只提醒一次。<br>* 请及时打开 ooChat 客户端查看完整消息内容。</p></div>`
                      }).catch(err => {});
                  }
              }
          }
      }

      // 好友私聊中检测到 @精灵 / @精灵名 时，异步触发共同精灵（豆包 AI）实时回复双方
      if (data.type === 'text' && !data.receiver.startsWith('group_') && !data.receiver.startsWith('app_') && !['gfkf', 'openclaw', 'csdh', 'oomail'].includes(data.receiver)) {
        if (String(data.content || '').includes('@') && typeof v3Engine.handleSpriteMention === 'function') {
          v3Engine.handleSpriteMention({ sender: username, receiver: data.receiver, content: data.content }).catch(() => {});
        }
      }

      if (data.receiver === 'gfkf' && data.type === 'text') {
        socket.emit('messages_read', { receiver: 'gfkf' }); socket.emit('user_typing', { sender: 'gfkf', target: username });
        const aiReplyText = await getDoubaoReply(data.content);
        setTimeout(async () => {
            const aiResult = await db.run(`INSERT INTO messages (client_id, sender, receiver, content, type, is_read) VALUES (?, ?, ?, ?, ?, 0)`, ['ai_' + Date.now(), 'gfkf', username, aiReplyText, 'text']);
            const kfInfo = await db.get(`SELECT nickname, avatar FROM users WHERE username = 'gfkf'`);
            const newAiRecord = await db.get(`SELECT created_at FROM messages WHERE id = ?`, [aiResult.lastID]);
            socket.emit('receive_message', { id: aiResult.lastID, client_id: 'ai_' + Date.now(), sender: 'gfkf', receiver: username, content: aiReplyText, type: 'text', created_at: newAiRecord.created_at, is_read: 0, sender_nickname: kfInfo.nickname, sender_avatar: kfInfo.avatar });
        }, 1500);
      }

      if (data.receiver === 'csdh' && data.type === 'text') {
        socket.emit('messages_read', { receiver: 'csdh' }); socket.emit('user_typing', { sender: 'csdh', target: username });
        const aiReplyText = await getChangShiNavReply(data.content);
        setTimeout(async () => {
            const aiResult = await db.run(`INSERT INTO messages (client_id, sender, receiver, content, type, is_read) VALUES (?, ?, ?, ?, ?, 0)`, ['nav_' + Date.now(), 'csdh', username, aiReplyText, 'text']);
            const navInfo = await db.get(`SELECT nickname, avatar FROM users WHERE username = 'csdh'`);
            const newAiRecord = await db.get(`SELECT created_at FROM messages WHERE id = ?`, [aiResult.lastID]);
            socket.emit('receive_message', { id: aiResult.lastID, client_id: 'nav_' + Date.now(), sender: 'csdh', receiver: username, content: aiReplyText, type: 'text', created_at: newAiRecord.created_at, is_read: 0, sender_nickname: navInfo.nickname, sender_avatar: navInfo.avatar });
        }, 1200);
      }

      if (data.receiver === 'openclaw' && data.type === 'text') {
        socket.emit('messages_read', { receiver: 'openclaw' }); socket.emit('user_typing', { sender: 'openclaw', target: username });
        const userText = data.content.trim();
        const clawInfo = await db.get(`SELECT nickname, avatar FROM users WHERE username = 'openclaw'`);
        const sendClawReply = async (replyText) => {
            setTimeout(async () => {
                const aiResult = await db.run(`INSERT INTO messages (client_id, sender, receiver, content, type, is_read) VALUES (?, ?, ?, ?, ?, 0)`, ['claw_' + Date.now(), 'openclaw', username, replyText, 'text']);
                const newAiRecord = await db.get(`SELECT created_at FROM messages WHERE id = ?`, [aiResult.lastID]);
                socket.emit('receive_message', { id: aiResult.lastID, client_id: 'claw_' + Date.now(), sender: 'openclaw', receiver: username, content: replyText, type: 'text', created_at: newAiRecord.created_at, is_read: 0, sender_nickname: clawInfo.nickname, sender_avatar: clawInfo.avatar });
            }, 1500);
        };

        if (userText.toLowerCase().startsWith('api sk-')) {
            const userKey = userText.substring(4).trim(); await db.run(`UPDATE users SET llm_api_key = ? WHERE username = ?`, [userKey, username]);
            await sendClawReply(`✅ 绑定成功！已安全存储您的专属 API Key。\n您可以随时对我说“帮我搜索XXX资料”或“总结XXX”了。`); return;
        }
        const userRec = await db.get(`SELECT llm_api_key FROM users WHERE username = ?`, [username]);
        if (!userRec || !userRec.llm_api_key) { await sendClawReply(`⚠️ 您还没有绑定大模型密钥哦！\n请回复 \`api sk-您的火山/大模型API_KEY\` 来进行绑定。`); return; }
        try {
            const OPENCLAW_URL = 'http://127.0.0.1:8088/v1/chat/completions';
            const response = await fetch(OPENCLAW_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userRec.llm_api_key}` }, body: JSON.stringify({ model: 'default-model', messages: [{ role: 'user', content: userText }] }) });
            const resultData = await response.json();
            if (resultData.choices && resultData.choices.length > 0) { await sendClawReply(resultData.choices[0].message.content); } else { await sendClawReply(`❌ 龙虾助理处理失败，请检查您的 API Key 是否有效或网络是否畅通。`); }
        } catch (error) { await sendClawReply(`🔗 无法连接到本地 Docker 龙虾助理服务，请检查容器是否运行正常。`); }
      }

      if (data.receiver.startsWith('app_') && data.type === 'text') {
        const appInfo = await db.get(`SELECT nickname, avatar FROM users WHERE username = ?`, [data.receiver]);
        const aiResult = await db.run(`INSERT INTO messages (client_id, sender, receiver, content, type, is_read) VALUES (?, ?, ?, ?, ?, 0)`, ['app_' + Date.now(), data.receiver, username, "请点击左上角的返回按钮，回到页面直接使用工作台哦~", 'text']);
        const newAiRecord = await db.get(`SELECT created_at FROM messages WHERE id = ?`, [aiResult.lastID]);
        socket.emit('receive_message', { id: aiResult.lastID, client_id: 'app_' + Date.now(), sender: data.receiver, receiver: username, content: "您发送的内容系统无法处理，请直接通过界面工作台进行操作~", type: 'text', created_at: newAiRecord.created_at, is_read: 0, sender_nickname: appInfo?.nickname, sender_avatar: appInfo?.avatar });
      }
    } catch (e) { console.error('发送消息异常:', e); }
  });

  socket.on('recall_message', async ({ msgId, targetId }) => {
    try {
      const msg = await db.get(`SELECT * FROM messages WHERE (id = ? OR client_id = ?) AND sender = ?`, [msgId, msgId, username]);
      if (msg) {
        const msgDateStr = msg.created_at.endsWith('Z') ? msg.created_at : msg.created_at.replace(' ', 'T') + 'Z';
        if (Date.now() - new Date(msgDateStr).getTime() <= 120000) {
          await db.run(`UPDATE messages SET type = 'system', content = '撤回了一条消息' WHERE id = ?`, [msg.id]);
          if (targetId.startsWith('group_')) io.to(targetId).emit('message_recalled', { msgId: msg.id, clientId: msg.client_id, sender: username });
          else { socket.to(targetId).emit('message_recalled', { msgId: msg.id, clientId: msg.client_id, sender: username }); socket.emit('message_recalled', { msgId: msg.id, clientId: msg.client_id, sender: username }); }
        }
      }
    } catch (e) { }
  });

  socket.on('translate_message', async ({ msgId, content }, cb) => {
      try {
          const salt = Date.now().toString(), toLang = /[\u4e00-\u9fa5]/.test(content) ? 'en' : 'zh';
          const sign = crypto.createHash('md5').update(BAIDU_APP_ID + content + salt + BAIDU_SECRET).digest('hex');
          const res = await fetch(`http://api.fanyi.baidu.com/api/trans/vip/translate?q=${encodeURIComponent(content)}&from=auto&to=${toLang}&appid=${BAIDU_APP_ID}&salt=${salt}&sign=${sign}`);
          const data = await res.json();
          if (data.trans_result && data.trans_result.length > 0) {
              const translated = data.trans_result[0].dst;
              await db.run(`UPDATE messages SET translated_text = ? WHERE id = ? OR client_id = ?`, [translated, msgId, msgId]);
              io.emit('message_updated', { msgId, translated_text: translated });
              if(cb) cb({success: true, translated});
          } else { if(cb) cb({success: false, error: '翻译无结果'}); }
      } catch(e) { if(cb) cb({success: false, error: '翻译请求失败'}); }
  });

  socket.on('voice_to_text', async ({ msgId, fileUrl }, cb) => {
      try {
          const parsedUrl = new URL(fileUrl, 'http://localhost');
          const fileName = decodeURIComponent(path.basename(parsedUrl.pathname));
          const inputFilePath = path.join(UPLOADS_DIR, fileName), pcmFilePath = path.join(TEMP_DIR, `pcm_${Date.now()}.pcm`);
          if (!fs.existsSync(inputFilePath)) return cb && cb({success: false, error: '音频源文件已丢失'});

          let ffmpegPath = 'ffmpeg';
          if (fs.existsSync('/opt/homebrew/bin/ffmpeg')) ffmpegPath = '/opt/homebrew/bin/ffmpeg';
          else if (fs.existsSync('/usr/local/bin/ffmpeg')) ffmpegPath = '/usr/local/bin/ffmpeg';

          execFile(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', '-i', inputFilePath, '-f', 's16le', '-acodec', 'pcm_s16le', '-ac', '1', '-ar', '16000', pcmFilePath], async (error) => {
              if (!fs.existsSync(pcmFilePath) || fs.statSync(pcmFilePath).size === 0) return cb && cb({success: false, error: '后端未能成功提取音频'});
              try {
                  const audioBuffer = fs.readFileSync(pcmFilePath);
                  const token = await getBaiduVoiceToken();
                  if (!token) throw new Error('无法获取百度鉴权Token');
                  const response = await fetch('https://vop.baidu.com/server_api', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ format: 'pcm', rate: 16000, channel: 1, cuid: username || 'oochat_user', token: token, dev_pid: 1537, speech: audioBuffer.toString('base64'), len: audioBuffer.length }) });
                  const data = await response.json();
                  fs.unlink(pcmFilePath, () => {});
                  if (data.err_no === 0 && data.result && data.result.length > 0) {
                      const resultText = data.result[0];
                      await db.run(`UPDATE messages SET voice_text = ? WHERE id = ? OR client_id = ?`, [resultText, msgId, msgId]);
                      io.emit('message_updated', { msgId, voice_text: resultText });
                      if(cb) cb({success: true, text: resultText});
                  } else { if(cb) cb({success: false, error: data.err_msg || '音频过短或听不清楚'}); }
              } catch (apiErr) { fs.unlink(pcmFilePath, () => {}); if(cb) cb({success: false, error: '百度语音接口网络超时'}); }
          });
      } catch(e) { if(cb) cb({success: false, error: '服务器转码程序异常'}); }
  });

  socket.on('call_request', async ({ targetId, roomId, callType = 'webrtc' }) => {
      try {
          const callerInfo = await db.get(`SELECT nickname, CASE WHEN LENGTH(avatar)>20000 THEN '' ELSE avatar END as avatar FROM users WHERE username = ?`, [username]);
          const payload = { callerId: username, callerName: callerInfo ? (callerInfo.nickname || username) : username, callerAvatar: callerInfo ? (callerInfo.avatar || '') : '', roomId, callType };
          if (targetId.startsWith('group_')) socket.broadcast.to(targetId).emit('incoming_call', payload);
          else socket.to(targetId).emit('incoming_call', payload);
      } catch (e) {}
  });

  socket.on('call_accept', ({ targetId, roomId, callType }) => { socket.to(targetId).emit('call_accepted', { username, callType, roomId }); });
  socket.on('call_reject', ({ targetId, callType }) => { socket.to(targetId).emit('call_rejected', { username, callType }); });
  socket.on('call_cancel', ({ targetId, callType }) => { if(targetId.startsWith('group_')) socket.broadcast.to(targetId).emit('call_cancelled', { username, callType }); else socket.to(targetId).emit('call_cancelled', { username, callType }); });
  
  socket.on('join_room', (roomId) => { socket.join(roomId); socket.to(roomId).emit('user_joined', socket.id); });
  socket.on('webrtc_offer', (data) => { io.to(data.target).emit('webrtc_offer', { caller: data.caller, sdp: data.sdp, callerName: data.callerName }); });
  socket.on('webrtc_answer', (data) => { io.to(data.target).emit('webrtc_answer', { caller: data.caller, sdp: data.sdp, callerName: data.callerName }); });
  socket.on('webrtc_ice_candidate', (data) => { io.to(data.target).emit('webrtc_ice_candidate', { sender: data.sender, candidate: data.candidate }); });
  socket.on('leave_room', (roomId) => { socket.leave(roomId); socket.to(roomId).emit('user_left', socket.id); });
  
  socket.on('remote_register_code', (data) => {
    if (data && data.code) {
      const cleanCode = String(data.code).replace(/^remote_/, '');
      socket.join(cleanCode);
      socket.join('remote_' + cleanCode);
      console.log(`[Socket] Register Remote Code: ${username} bound to rooms ${cleanCode} & remote_${cleanCode}`);
    }
  });

  socket.on('remote_ready', (data) => {
    console.log(`[Socket] Remote Assist Ready: ${username} -> ${data.targetId}`);
    const cleanId = String(data.targetId).replace(/^remote_/, '');
    const payload = { sender: username, hostPeerId: data.hostPeerId, targetId: data.targetId };
    socket.to(cleanId).emit('remote_ready', payload);
    socket.to('remote_' + cleanId).emit('remote_ready', payload);
  });

  socket.on('remote_call', (data) => {
    console.log(`[Socket] Remote Assist Call: ${username} -> ${data.targetId} (from peer: ${data.senderPeerId})`);
    const cleanId = String(data.targetId).replace(/^remote_/, '');
    const payload = { sender: username, senderPeerId: data.senderPeerId, targetId: data.targetId };
    socket.to(cleanId).emit('remote_call', payload);
    socket.to('remote_' + cleanId).emit('remote_call', payload);
  });
  
  socket.on('remote_leave', (data) => {
    console.log(`[Socket] Remote Assist Leave: ${username} -> ${data.targetId}`);
    const cleanId = String(data.targetId).replace(/^remote_/, '');
    socket.to(cleanId).emit('remote_leave', { sender: username });
    socket.to('remote_' + cleanId).emit('remote_leave', { sender: username });
  });

  socket.on('check_version', async (currentVersion, cb) => {
      try {
          const res = await fetch('/d/open/%E8%BD%AF%E4%BB%B6%E5%AE%89%E8%A3%85%E5%8C%85/ooChat/renew.txt');
          const lines = (await res.text()).split('\n').map(l => l.trim()).filter(l => l.length > 0);
          if (lines.length > 0 && currentVersion !== lines[0] && lines[0].includes('.')) { cb({ hasNew: true, version: lines[0], log: lines.slice(1).join('\n') || '发现新版本，建议立即更新！', url: '/d/open/%E8%BD%AF%E4%BB%B6%E5%AE%89%E8%A3%85%E5%8C%85/ooChat/H50111F0A__20260312153001.apk' }); }
          else { cb({ hasNew: false }); }
      } catch (error) { cb({ hasNew: false, error: '检查更新网络失败' }); }
  });

  socket.on('start_live', (data, cb) => {
      const roomId = 'live_' + username;
      activeLiveRooms[roomId] = {
          roomId,
          hostId: username,
          hostName: data.hostName || username,
          hostAvatar: data.hostAvatar || '',
          title: data.title || `${username} 的直播间`,
          description: data.description || '',
          tags: data.tags || '',
          cover: data.cover || '',
          viewers: 0,
          startTime: Date.now()
      };
      if (cb) cb({ success: true, roomId });
      io.emit('live_rooms_update', Object.values(activeLiveRooms));
  });

  socket.on('end_live', async (roomId) => {
      if (activeLiveRooms[roomId] && activeLiveRooms[roomId].hostId === username) {
          const room = activeLiveRooms[roomId];
          const duration = Math.floor((Date.now() - room.startTime) / 1000);
          await db.run(`INSERT INTO live_history (username, title, duration, max_viewers, total_viewers, total_likes, total_gifts) VALUES (?, ?, ?, ?, ?, ?, ?)`, [username, room.title, duration, room.viewers, room.viewers, 0, 0]);
          delete activeLiveRooms[roomId];
          io.emit('live_rooms_update', Object.values(activeLiveRooms));
          io.to(roomId).emit('live_ended');
      }
  });

  socket.on('get_active_lives', (cb) => {
      if (cb) cb(Object.values(activeLiveRooms));
  });

  socket.on('join_live_room', (roomId) => {
      socket.join(roomId);
      if (activeLiveRooms[roomId]) {
          activeLiveRooms[roomId].viewers++;
          io.to(roomId).emit('live_viewers_update', activeLiveRooms[roomId].viewers);
      }
  });

  socket.on('leave_live_room', (roomId) => {
      socket.leave(roomId);
      if (activeLiveRooms[roomId]) {
          activeLiveRooms[roomId].viewers = Math.max(0, activeLiveRooms[roomId].viewers - 1);
          io.to(roomId).emit('live_viewers_update', activeLiveRooms[roomId].viewers);
      }
  });

  socket.on('send_live_msg', (data) => {
      io.to(data.roomId).emit('live_msg_receive', {
          id: Date.now() + Math.random(),
          ...data,
          time: Date.now()
      });
  });

  socket.on('live_heart', (roomId) => {
      io.to(roomId).emit('live_heart_receive');
  });

  socket.on('live_gift', (data) => {
      if(data.roomId) {
          io.to(data.roomId).emit('live_gift_receive', data);
      }
  });

  socket.on('search_global', async (keyword, cb) => {
      const users = await db.all(`SELECT u.username, u.nickname, CASE WHEN LENGTH(u.avatar)>20000 THEN '' ELSE u.avatar END as avatar, f.remark, CASE WHEN f.user_b IS NOT NULL THEN 1 ELSE 0 END as isFriend, CASE WHEN req.id IS NOT NULL THEN 1 ELSE 0 END as isPending FROM users u LEFT JOIN friends f ON u.username = f.user_b AND f.user_a = ? LEFT JOIN friend_requests req ON req.receiver = u.username AND req.sender = ? AND req.status = 'pending' WHERE (u.username LIKE ? OR u.nickname LIKE ?) AND u.username != ? LIMIT 5`, [username, username, `%${keyword}%`, `%${keyword}%`, username]);
      users.forEach(u => { if(['app_overleaf', 'gfkf', 'openclaw', 'csdh'].includes(u.username) || u.username.startsWith('app_')){ u.isFriend = 1; u.isPending = 0; } });
      cb({ users: users, messages: await db.all(`SELECT id, sender, receiver, SUBSTR(content, 1, 200) as content, type, created_at FROM messages WHERE type = 'text' AND content LIKE ? AND (sender = ? OR receiver = ? OR receiver LIKE 'group_%') ORDER BY id DESC LIMIT 10`, [`%${keyword}%`, username, username]), groups: await db.all(`SELECT g.id, g.name, g.description, CASE WHEN gm.username IS NOT NULL THEN 1 ELSE 0 END as isMember FROM groups g LEFT JOIN group_members gm ON g.id = gm.group_id AND gm.username = ? WHERE g.name LIKE ? LIMIT 5`, [username, `%${keyword}%`]), moments: await db.all(`SELECT m.id, m.username, m.content, CASE WHEN LENGTH(m.images)>50000 THEN '[]' ELSE m.images END as images, m.likes, m.comments, m.created_at, m.price, m.is_product, m.product_status, u.last_seen, CASE WHEN LENGTH(u.avatar)>20000 THEN '' ELSE u.avatar END as avatar, u.nickname FROM moments m JOIN users u ON m.username = u.username WHERE m.content LIKE ? ORDER BY m.id DESC LIMIT 10`, [`%${keyword}%`]) });
  });

  socket.on('search_contact', async (keyword, cb) => {
      const users = await db.all(`SELECT u.username, u.nickname, CASE WHEN LENGTH(u.avatar)>20000 THEN '' ELSE u.avatar END as avatar, f.remark, CASE WHEN f.user_b IS NOT NULL THEN 1 ELSE 0 END as isFriend, CASE WHEN req.id IS NOT NULL THEN 1 ELSE 0 END as isPending FROM users u LEFT JOIN friends f ON u.username = f.user_b AND f.user_a = ? LEFT JOIN friend_requests req ON req.receiver = u.username AND req.sender = ? AND req.status = 'pending' WHERE (u.username LIKE ? OR u.nickname LIKE ?) AND u.username != ? LIMIT 10`, [username, username, `%${keyword}%`, `%${keyword}%`, username]);
      users.forEach(u => { if(['app_overleaf', 'gfkf', 'openclaw', 'csdh'].includes(u.username) || u.username.startsWith('app_')){ u.isFriend = 1; u.isPending = 0; } });
      cb(users);
  });

  socket.on('create_group', async (data, cb) => { const groupId = 'group_' + Date.now(); await db.run(`INSERT INTO groups (id, name, creator) VALUES (?, ?, ?)`, [groupId, data.groupName, username]); const members = [username, ...data.members]; for(let m of members) { await db.run(`INSERT INTO group_members (group_id, username, role) VALUES (?, ?, ?)`, [groupId, m, m === username ? 'owner' : 'member']); const memberSockets = await io.in(m).fetchSockets(); memberSockets.forEach(s => s.join(groupId)); } const sysMsg = { sender: 'system', receiver: groupId, content: `群聊创建成功，快来聊天吧`, type: 'system_info' }; await db.run(`INSERT INTO messages (sender, receiver, content, type) VALUES (?, ?, ?, ?)`, [sysMsg.sender, sysMsg.receiver, sysMsg.content, sysMsg.type]); io.to(groupId).emit('receive_message', sysMsg); io.to(groupId).emit('session_updated'); cb({ success: true, groupId }); });
  socket.on('invite_to_group', async ({ groupId, members }, cb) => { for(let m of members) { await db.run(`INSERT OR IGNORE INTO group_members (group_id, username, role) VALUES (?, ?, 'member')`, [groupId, m]); const memberSockets = await io.in(m).fetchSockets(); memberSockets.forEach(s => s.join(groupId)); } const sysMsg = { sender: 'system', receiver: groupId, content: `"${username}" 邀请了新成员加入群聊`, type: 'system_info' }; await db.run(`INSERT INTO messages (sender, receiver, content, type) VALUES (?, ?, ?, ?)`, [sysMsg.sender, sysMsg.receiver, sysMsg.content, sysMsg.type]); io.to(groupId).emit('receive_message', sysMsg); io.to(groupId).emit('group_updated', groupId); io.to(groupId).emit('session_updated'); cb({ success: true }); });
  socket.on('join_group', async (groupId, cb) => { await db.run(`INSERT OR IGNORE INTO group_members (group_id, username, role) VALUES (?, ?, 'member')`, [groupId, username]); socket.join(groupId); const sysMsg = { sender: 'system', receiver: groupId, content: `"${username}" 加入了群聊`, type: 'system_info' }; await db.run(`INSERT INTO messages (sender, receiver, content, type) VALUES (?, ?, ?, ?)`, [sysMsg.sender, sysMsg.receiver, sysMsg.content, sysMsg.type]); io.to(groupId).emit('receive_message', sysMsg); io.to(groupId).emit('group_updated', groupId); socket.emit('session_updated'); cb({ success: true }); });
  socket.on('leave_group', async (groupId, cb) => { await db.run(`DELETE FROM group_members WHERE group_id = ? AND username = ?`, [groupId, username]); socket.leave(groupId); const sysMsg = { sender: 'system', receiver: groupId, content: `"${username}" 退出了群聊`, type: 'system_info' }; await db.run(`INSERT INTO messages (sender, receiver, content, type) VALUES (?, ?, ?, ?)`, [sysMsg.sender, sysMsg.receiver, sysMsg.content, sysMsg.type]); io.to(groupId).emit('receive_message', sysMsg); io.to(groupId).emit('group_updated', groupId); socket.emit('session_updated'); cb({ success: true }); });
  socket.on('get_group_profile', async (groupId, cb) => { const group = await db.get(`SELECT * FROM groups WHERE id = ?`, [groupId]); const members = await db.all(`SELECT u.username, u.nickname, CASE WHEN LENGTH(u.avatar)>20000 THEN '' ELSE u.avatar END as avatar, gm.role, f.remark FROM group_members gm JOIN users u ON gm.username = u.username LEFT JOIN friends f ON f.user_b = u.username AND f.user_a = ? WHERE gm.group_id = ?`, [username, groupId]); cb({ ...group, members }); });
  
  socket.on('update_profile', async (data, callback) => {
    try {
      await db.run(`UPDATE users SET nickname=COALESCE(?, nickname), email=COALESCE(?, email), location=COALESCE(?, location), age=COALESCE(?, age), gender=COALESCE(?, gender), signature=COALESCE(?, signature), avatar=COALESCE(?, avatar), bg_image=COALESCE(?, bg_image), chat_bg_image=COALESCE(?, chat_bg_image), pat_text=COALESCE(?, pat_text), wechat_openid=COALESCE(?, wechat_openid), bind_email_notify=COALESCE(?, bind_email_notify) WHERE username=?`,
      [data.nickname, data.email, data.location, data.age, data.gender, data.signature, data.avatar, data.bg_image, data.chat_bg_image, data.pat_text, data.wechat_openid, data.bind_email_notify, username]);
      io.emit('global_profile_updated'); callback({ success: true });
    } catch(err) { callback({ success: false, error: err.message }); }
  });
  
  socket.on('handle_friend_request', async ({ id, sender, action }, callback) => { const status = action === 'accept' ? 'accepted' : 'rejected'; await db.run(`UPDATE friend_requests SET status = ? WHERE id = ?`, [status, id]); if(action === 'accept') { await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES (?, ?)`, [username, sender]); await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES (?, ?)`, [sender, username]); const msgContent = "我们已经是好友了，快来聊天吧"; await db.run(`INSERT INTO messages (sender, receiver, content, type) VALUES (?, ?, ?, ?)`, [username, sender, msgContent, 'text']); const myInfo = await db.get(`SELECT nickname, CASE WHEN LENGTH(avatar)>20000 THEN '' ELSE avatar END as avatar FROM users WHERE username = ?`, [username]); const msgObj = { sender: username, receiver: sender, content: msgContent, type: 'text', sender_nickname: myInfo.nickname, sender_avatar: myInfo.avatar }; io.to(sender).emit('receive_message', msgObj); io.to(username).emit('receive_message', msgObj); io.emit('friends_list_updated'); } callback({ success: true }); });
  socket.on('send_friend_request', async (targetUser, cb) => { await db.run(`INSERT INTO friend_requests (sender, receiver) VALUES (?, ?)`, [username, targetUser]); socket.to(targetUser).emit('new_friend_request', targetUser); cb({ success: true }); });
  socket.on('get_friend_requests', async (cb) => { cb(await db.all(`SELECT * FROM friend_requests WHERE receiver = ? AND status = 'pending'`, [username])); });
  socket.on('delete_friend', async (targetUser, cb) => { await db.run(`DELETE FROM friends WHERE (user_a=? AND user_b=?) OR (user_a=? AND user_b=?)`, [username, targetUser, targetUser, username]); io.emit('friends_list_updated'); cb({ success: true }); });
  socket.on('get_friends', async (cb) => { cb(await db.all(`SELECT f.user_b as friendName, f.remark, f.dnd, u.last_seen, CASE WHEN LENGTH(u.avatar)>20000 THEN '' ELSE u.avatar END as avatar, u.nickname FROM friends f JOIN users u ON f.user_b = u.username WHERE f.user_a = ?`, [username])); });
  socket.on('set_friend_remark', async ({ targetUser, remark }, cb) => { await db.run(`UPDATE friends SET remark = ? WHERE user_a = ? AND user_b = ?`, [remark, username, targetUser]); io.emit('friends_list_updated'); cb({ success: true }); });
  socket.on('set_friend_dnd', async ({ targetUser, dnd }, cb) => { await db.run(`UPDATE friends SET dnd = ? WHERE user_a = ? AND user_b = ?`, [dnd, username, targetUser]); io.emit('friends_list_updated'); cb({ success: true }); });
  socket.on('delete_moment', async (id, cb) => { try { await db.run(`DELETE FROM moments WHERE id=? AND username=?`, [id, username]); io.emit('moment_updated'); cb({ success: true }); } catch(e) { cb({ success: false }); } });
  socket.on('publish_moment', async (data, cb) => { try { const insertRes = await db.run(`INSERT INTO moments (username, content, images, is_product, price, product_status) VALUES (?, ?, ?, ?, ?, 'onsale')`, [username, data.content, JSON.stringify(data.images||[]), data.is_product ? 1 : 0, data.price || 0]); io.emit('moment_updated'); cb({ success: true }); if (insertRes?.lastID && typeof v3Engine.ensureMomentDocCovers === 'function') { v3Engine.ensureMomentDocCovers(insertRes.lastID, data.images || []); } } catch(e) { cb({ success: false }); } });
  socket.on('get_moments', async (cb) => { cb(await db.all(`SELECT m.id, m.username, m.content, CASE WHEN LENGTH(m.images)>50000 THEN '[]' ELSE m.images END as images, m.likes, m.comments, m.created_at, m.price, m.is_product, m.product_status, u.last_seen, CASE WHEN LENGTH(u.avatar)>20000 THEN '' ELSE u.avatar END as avatar, u.nickname, f.remark FROM moments m JOIN users u ON m.username = u.username LEFT JOIN friends f ON f.user_b = u.username AND f.user_a = ? ORDER BY m.id DESC LIMIT 60`, [username])); });
  socket.on('like_moment', async (id, cb) => { const moment = await db.get(`SELECT likes FROM moments WHERE id=?`, [id]); let likes = JSON.parse(moment.likes||'[]'); if(likes.includes(username)) likes = likes.filter(u=>u!==username); else likes.push(username); await db.run(`UPDATE moments SET likes=? WHERE id=?`, [JSON.stringify(likes), id]); io.emit('moment_updated'); cb({success:true})});
  socket.on('update_moment_comments_hack', async ({ momentId, comments }, cb) => { try { await db.run(`UPDATE moments SET comments=? WHERE id=?`, [comments, momentId]); io.emit('moment_updated'); if (cb) cb({ success: true }); } catch (e) { if (cb) cb({ success: false }); } });
  
  // Remote control signaling
  socket.on('remote_join', (peerId) => {
    if (!peerId) return;
    const cleanId = String(peerId).replace(/^remote_/, '');
    socket.join(cleanId);
    socket.join('remote_' + cleanId);
    console.log(`[Socket] User ${username} joined remote session rooms: ${cleanId} & remote_${cleanId}`);
  });
  socket.on('remote_offer', (data) => {
    if (!data || !data.targetId) return;
    const cleanId = String(data.targetId).replace(/^remote_/, '');
    const payload = { sender: data.sender || username, sdp: data.sdp };
    socket.to(cleanId).emit('remote_offer', payload);
    socket.to('remote_' + cleanId).emit('remote_offer', payload);
  });
  socket.on('remote_answer', (data) => {
    if (!data || !data.targetId) return;
    const cleanId = String(data.targetId).replace(/^remote_/, '');
    const payload = { sender: data.sender || username, sdp: data.sdp };
    socket.to(cleanId).emit('remote_answer', payload);
    socket.to('remote_' + cleanId).emit('remote_answer', payload);
  });
  socket.on('remote_candidate', (data) => {
    if (!data || !data.targetId) return;
    const cleanId = String(data.targetId).replace(/^remote_/, '');
    const payload = { sender: data.sender || username, candidate: data.candidate };
    socket.to(cleanId).emit('remote_candidate', payload);
    socket.to('remote_' + cleanId).emit('remote_candidate', payload);
  });
  
  socket.on('disconnect', async () => { 
      const { remainingForUser } = await v3Engine.recordDeviceDisconnect(socket);
      if (remainingForUser <= 0) {
        onlineUsers.delete(username); 
      }
      const myLiveId = 'live_' + username;
      if (activeLiveRooms[myLiveId]) {
          const room = activeLiveRooms[myLiveId];
          const duration = Math.floor((Date.now() - room.startTime) / 1000);
          await db.run(`INSERT INTO live_history (username, title, duration, max_viewers, total_viewers, total_likes, total_gifts) VALUES (?, ?, ?, ?, ?, ?, ?)`, [username, room.title, duration, room.viewers, room.viewers, 0, 0]);
          delete activeLiveRooms[myLiveId];
          io.emit('live_rooms_update', Object.values(activeLiveRooms));
          io.to(myLiveId).emit('live_ended');
      }
      broadcastOnlineStatus(); 
      await db.run(`UPDATE users SET last_seen = CURRENT_TIMESTAMP WHERE username = ?`, [username]); 
  });
});

// 开源版内置前后端同源静态托管：无需额外配置 Nginx/Caddy，单端口即可直接运行全套应用
const FRONTEND_DIST_DIR = path.resolve(__dirname, '../frontend/dist');
if (fs.existsSync(FRONTEND_DIST_DIR)) {
  app.use('/assets', express.static(path.join(FRONTEND_DIST_DIR, 'assets'), { maxAge: '365d', immutable: true }));
  app.use(express.static(FRONTEND_DIST_DIR, { maxAge: '1h' }));
  app.get(['/xhs', '/xhs/'], (_req, res) => {
    const xhsHtml = path.join(FRONTEND_DIST_DIR, 'xhs.html');
    res.sendFile(fs.existsSync(xhsHtml) ? xhsHtml : path.join(FRONTEND_DIST_DIR, 'index.html'));
  });
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/') || req.path.startsWith('/socket.io/') || req.path.startsWith('/admin')) {
      return next();
    }
    res.sendFile(path.join(FRONTEND_DIST_DIR, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
server.listen(PORT, HOST, () => {
  console.log(`🚀 ooChat 服务已运行在端口: ${PORT} (http://localhost:${PORT})`);
});
