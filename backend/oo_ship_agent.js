const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

/**
 * ooChat 3.2 第一梯队 oo船多步自主 AI Agent 引擎
 * 支持多轮 OpenAI Function-Calling 规划与工具调用：
 * - 模糊匹配联系人/群聊（如 ch、ccc）
 * - 按时间范围/关键词提取聊天记录与文件附件
 * - 检索并读取网盘文件与聊天 PDF 正文
 * - 自动排版生成中文高清 PDF 并存入网盘 / 推送至文件助手
 * - 自动将多个聊天或网盘文件打包为 ZIP 压缩包存入网盘 / 推送至文件助手
 * - 保存文档笔记、代发消息、全站小红书与小程序检索
 */
function createOoShipAgent({
  getDb,
  io,
  UPLOADS_DIR,
  TEMP_DIR,
  extractTextFromFile,
  DOUBAO_API_KEY,
  DOUBAO_MODEL_ID,
  resolveUserPath,
  sanitizeFileName,
  formatSize,
  scanUserDriveFiles
}) {
  const AGENT_TOOLS_SCRIPT = path.join(__dirname, 'agent_tools.py');

  function getPython3Path() {
    if (fs.existsSync('/opt/homebrew/bin/python3')) return '/opt/homebrew/bin/python3';
    if (fs.existsSync('/usr/local/bin/python3')) return '/usr/local/bin/python3';
    return 'python3';
  }

  function runAgentPythonTool(mode, payloadObj, timeoutMs = 25000) {
    return new Promise((resolve) => {
      const child = spawn(getPython3Path(), [AGENT_TOOLS_SCRIPT, mode], {
        stdio: ['pipe', 'pipe', 'pipe']
      });
      let stdout = '';
      let stderr = '';
      let finished = false;
      const timer = setTimeout(() => {
        if (!finished) {
          finished = true;
          try { child.kill('SIGKILL'); } catch (_) {}
          resolve({ success: false, error: '工具执行超时' });
        }
      }, timeoutMs);

      child.stdout.on('data', (d) => { stdout += d.toString(); });
      child.stderr.on('data', (d) => { stderr += d.toString(); });
      child.on('close', () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        try {
          const parsed = JSON.parse(stdout.trim());
          resolve(parsed);
        } catch (_) {
          resolve({ success: false, error: stderr.trim() || stdout.trim() || '工具返回解析失败' });
        }
      });
      child.on('error', (err) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        resolve({ success: false, error: err.message });
      });

      try {
        child.stdin.write(JSON.stringify(payloadObj));
        child.stdin.end();
      } catch (e) {
        if (!finished) {
          finished = true;
          clearTimeout(timer);
          resolve({ success: false, error: e.message });
        }
      }
    });
  }

  // 解析任意聊天附件 URL / 网盘 relPath / 远程 R2 链接为本机真实绝对路径
  async function resolveAnyFileToAbs(username, rawRef) {
    const refStr = String(rawRef || '').trim();
    if (!refStr) return null;
    const clean = refStr.split('?')[0].split('#')[0];

    // 1. /uploads/... 或含 /uploads/ 的完整 URL
    const upMatch = clean.match(/(\/uploads\/.+)$/);
    if (upMatch && upMatch[1]) {
      const sub = decodeURIComponent(upMatch[1].replace(/^\/uploads\//, ''));
      const absPath = path.join(UPLOADS_DIR, sub);
      if (absPath.startsWith(UPLOADS_DIR) && fs.existsSync(absPath) && fs.statSync(absPath).isFile()) {
        return absPath;
      }
    }

    // 2. 用户网盘相对路径
    try {
      const { targetPath } = resolveUserPath(username, clean);
      if (fs.existsSync(targetPath) && fs.statSync(targetPath).isFile()) {
        return targetPath;
      }
    } catch (_) {}

    // 3. 纯文件名匹配用户网盘或根目录 uploads
    const directRoot = path.join(UPLOADS_DIR, path.basename(clean));
    if (directRoot.startsWith(UPLOADS_DIR) && fs.existsSync(directRoot) && fs.statSync(directRoot).isFile()) {
      return directRoot;
    }

    // 4. 远端 HTTP(S) 链接（如 R2 存储的 PDF）先缓存到临时目录
    if (/^https?:\/\//i.test(refStr)) {
      try {
        const hash = crypto.createHash('md5').update(refStr).digest('hex');
        const ext = path.extname(clean) || '.bin';
        const tmpFile = path.join(TEMP_DIR, `agent_dl_${hash}${ext}`);
        if (!fs.existsSync(tmpFile)) {
          const resp = await fetch(refStr, { signal: AbortSignal.timeout(25000) });
          if (resp.ok) {
            const buf = Buffer.from(await resp.arrayBuffer());
            await fs.promises.writeFile(tmpFile, buf);
          }
        }
        if (fs.existsSync(tmpFile)) return tmpFile;
      } catch (_) {}
    }

    return null;
  }

  // 把生成的文件作为一条消息推送给用户（通过文件助手 filehelper，实时到达聊天列表与窗口）
  async function pushFileToUserChat(db, username, fileUrl, fileName, fileSizeBytes) {
    if (!db || !username) return false;
    try {
      const clientId = 'agent_file_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const insertRes = await db.run(
        `INSERT INTO messages (client_id, sender, receiver, content, type, file_name, is_read)
         VALUES (?, 'filehelper', ?, ?, 'file', ?, 0)`,
        [clientId, username, fileUrl, fileName]
      );
      const row = await db.get(`SELECT created_at FROM messages WHERE id = ?`, [insertRes.lastID]);
      const msgObj = {
        id: insertRes.lastID,
        client_id: clientId,
        sender: 'filehelper',
        receiver: username,
        content: fileUrl,
        type: 'file',
        file_name: fileName,
        file_size: formatSize(fileSizeBytes),
        created_at: row?.created_at || new Date().toISOString(),
        is_read: 0,
        sender_nickname: '文件助手 · oo船Agent',
        sender_avatar: ''
      };
      if (io) {
        io.to(username).emit('receive_message', msgObj);
      }
      return true;
    } catch (e) {
      console.warn('[Agent pushFileToUserChat err]:', e.message);
      return false;
    }
  }

  function parseMsgReadableText(row) {
    const t = row.type || 'text';
    const raw = String(row.content || '').trim();
    if (t === 'file' || t === 'image') {
      const fname = row.file_name || path.basename(raw.split('?')[0]) || '附件';
      return `[文件: ${fname}] (url: ${raw})`;
    }
    if (t === 'video') return `[视频: ${row.file_name || '视频'}]`;
    if (t === 'audio') {
      return row.voice_text ? `[语音转文字]: ${row.voice_text}` : `[语音消息 ${row.file_name || ''}]`;
    }
    if (t === 'sticker') {
      try {
        const st = JSON.parse(raw);
        return `[表情包: ${st.label || st.emoji || '表情'}]`;
      } catch (_) {
        return '[表情包]';
      }
    }
    if (t === 'location') return `[位置共享]`;
    if (t === 'redpacket') return `[红包]`;
    if (raw.startsWith('{') && raw.includes('"quote"')) {
      try {
        const obj = JSON.parse(raw);
        return `${obj.text || ''} (引用 ${obj.quote?.sender || ''}: ${String(obj.quote?.content || '').slice(0, 40)})`;
      } catch (_) {}
    }
    if (raw.startsWith('{') && raw.includes('"isMomentForward"')) {
      try {
        const obj = JSON.parse(raw);
        return `[转发动态] ${obj.author || ''}: ${String(obj.text || '').slice(0, 80)}`;
      } catch (_) {}
    }
    return raw;
  }

  function parseSqliteTimeMs(str) {
    if (!str) return 0;
    const s = String(str).trim();
    const iso = s.includes('T') ? (s.endsWith('Z') ? s : s + 'Z') : s.replace(' ', 'T') + 'Z';
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? Date.parse(s) || 0 : ms;
  }

  // OpenAI Function Calling 工具规范定义
  const AGENT_TOOLS_SPEC = [
    {
      type: 'function',
      function: {
        name: 'find_contact_or_group',
        description: '按关键词/昵称/备注/账号模糊查找好友、群聊或历史聊天对象（例如用户说“ch”、“ccc”、“文件助手”时，先用此工具拿到准确的 target_id）。',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: '联系人昵称、备注、账号或群聊名称关键词' }
          },
          required: ['query']
        }
      }
    },
    {
      type: 'function',
      function: {
        name: 'get_chat_history',
        description: '查询当前用户与指定好友或群聊的聊天记录（支持按近几天 days、关键词过滤），包含文本、文件附件、语音转写与时间。',
        parameters: {
          type: 'object',
          properties: {
            target_id: { type: 'string', description: '目标好友用户名或群聊 ID（如 ch、group_xxx）' },
            days: { type: 'number', description: '查询最近多少天内的记录（例如近两天填 2，近一周填 7，0 表示不限时间取最新记录）' },
            limit: { type: 'number', description: '最多返回多少条消息，默认 120，最大 250' },
            keyword: { type: 'string', description: '可选过滤关键词' }
          },
          required: ['target_id']
        }
      }
    },
    {
      type: 'function',
      function: {
        name: 'list_chat_files',
        description: '专门查找当前用户与指定好友/群聊之间发送或接收过的文件列表（如查找 ccc 聊天的两个 PDF、文档或图片），返回文件名、URL 与时间。',
        parameters: {
          type: 'object',
          properties: {
            target_id: { type: 'string', description: '目标好友用户名或群聊 ID' },
            file_ext: { type: 'string', description: '可选文件扩展名过滤，如 pdf、docx、pptx、zip、png，留空返回全部文件' },
            days: { type: 'number', description: '可选天数过滤，0 或不传表示不限时间按最新倒序返回' },
            limit: { type: 'number', description: '最多返回数量，默认 20' }
          },
          required: ['target_id']
        }
      }
    },
    {
      type: 'function',
      function: {
        name: 'search_drive_files',
        description: '搜索当前用户 oo网盘 中的文件（支持按关键词、文件扩展名筛选），返回路径、URL、大小与修改时间。',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: '文件名或内容关键词，留空可列出最近文件' },
            ext: { type: 'string', description: '可选扩展名如 pdf、zip、pptx' },
            limit: { type: 'number', description: '返回数量上限，默认 20' }
          }
        }
      }
    },
    {
      type: 'function',
      function: {
        name: 'read_file_text',
        description: '提取并读取指定 PDF、TXT、Markdown、DOCX、XLSX 文件的文本内容，用于深度研读或总结文档。',
        parameters: {
          type: 'object',
          properties: {
            file_ref: { type: 'string', description: '文件 URL（如 /uploads/...）或网盘相对路径 relPath' },
            max_chars: { type: 'number', description: '最大提取字符数，默认 6000' }
          },
          required: ['file_ref']
        }
      }
    },
    {
      type: 'function',
      function: {
        name: 'create_pdf_report',
        description: '将整理/总结好的内容排版生成一份精美的中文 PDF 文档，自动存入用户 oo网盘，并可一键自动发送到用户聊天窗口（文件助手）供立即预览与下载。',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'PDF 报告主标题' },
            subtitle: { type: 'string', description: '副标题（如时间区间、对象说明）' },
            summary: { type: 'string', description: '核心要点摘要（将展示在顶部淡蓝高亮卡片中）' },
            markdown_content: { type: 'string', description: '完整 Markdown 正文（支持 ## 标题、### 小节、- 列表、**加粗**、> 引用、| 表格 |）' },
            filename: { type: 'string', description: '期望保存的文件名（如 与ch近两天聊天总结.pdf）' },
            target_drive_dir: { type: 'string', description: '存入网盘的子目录名，默认 AI整理文档' },
            send_to_user: { type: 'boolean', description: '是否同时将生成的 PDF 发送给用户（发到文件助手聊天，用户要求“发我”时设为 true）' }
          },
          required: ['title', 'markdown_content']
        }
      }
    },
    {
      type: 'function',
      function: {
        name: 'pack_files_to_zip',
        description: '将指定的一组聊天文件或网盘文件打包压缩为一个 .zip 压缩包，存入用户 oo网盘指定目录，并可选推送给用户。',
        parameters: {
          type: 'object',
          properties: {
            files: {
              type: 'array',
              description: '要打包的文件列表',
              items: {
                type: 'object',
                properties: {
                  file_ref: { type: 'string', description: '文件 URL（如 /uploads/...）或网盘 relPath' },
                  name: { type: 'string', description: '在压缩包内展示的文件名（如 报告1.pdf）' }
                },
                required: ['file_ref']
              }
            },
            zip_name: { type: 'string', description: '压缩包文件名（如 ccc聊天PDF打包.zip）' },
            target_drive_dir: { type: 'string', description: '存入网盘的目录名，默认 AI整理文档（若用户说直接存网盘根目录可填空字符串）' },
            send_to_user: { type: 'boolean', description: '是否同时发送压缩包到用户文件助手聊天' }
          },
          required: ['files', 'zip_name']
        }
      }
    },
    {
      type: 'function',
      function: {
        name: 'save_text_to_drive',
        description: '将整理的 Markdown、TXT、CSV 等文本内容保存为文件存入用户 oo网盘。',
        parameters: {
          type: 'object',
          properties: {
            filename: { type: 'string', description: '文件名（带后缀如 纪要.md 或 数据.csv）' },
            content: { type: 'string', description: '文件正文内容' },
            target_drive_dir: { type: 'string', description: '网盘目录名，默认 AI整理文档' },
            send_to_user: { type: 'boolean', description: '是否同时发到用户文件助手聊天' }
          },
          required: ['filename', 'content']
        }
      }
    },
    {
      type: 'function',
      function: {
        name: 'send_message_to_contact',
        description: '向指定好友或群聊发送一条文字消息（仅在用户明确要求代发消息时调用）。',
        parameters: {
          type: 'object',
          properties: {
            target_id: { type: 'string', description: '目标好友用户名或群聊 ID' },
            text: { type: 'string', description: '要发送的文本内容' }
          },
          required: ['target_id', 'text']
        }
      }
    }
  ];

  // 判断当前请求是否值得启用 Agent 工具调用能力（几乎所有涉及任务/查询/整理/打包/发消息/聊天/网盘的都启用）
  function shouldEnableAgentTools(q) {
    if (!q) return false;
    return true;
  }

  async function runAgentTurn({ username, question, screenContext = {}, history = [], friendsList = [], userGroups = [], userDriveFiles = [], allMoments = [], apps = [] }) {
    const db = getDb();
    const agentSteps = [];
    const artifacts = [];

    // 帮助函数：安全查找联系人/群聊
    async function toolFindContactOrGroup({ query }) {
      const qRaw = String(query || '').trim();
      const ql = qRaw.toLowerCase();
      const matches = [];
      const seen = new Set();

      const addMatch = (item) => {
        if (!item || !item.id || seen.has(item.id)) return;
        seen.add(item.id);
        matches.push(item);
      };

      // 1. 好友精准/模糊匹配
      friendsList.forEach((f) => {
        const u = String(f.username || '');
        const r = String(f.remark || '');
        const n = String(f.nickname || '');
        const ul = u.toLowerCase();
        const rl = r.toLowerCase();
        const nl = n.toLowerCase();
        let score = 0;
        if (ul === ql || rl === ql || nl === ql) score = 100;
        else if (ul.includes(ql) || rl.includes(ql) || nl.includes(ql) || (ql.length >= 2 && (ql.includes(ul) || (rl && ql.includes(rl)) || (nl && ql.includes(nl))))) score = 70;
        if (score > 0) {
          addMatch({ id: u, name: r || n || u, username: u, nickname: n, remark: r, isGroup: false, score });
        }
      });

      // 2. 群聊匹配
      userGroups.forEach((g) => {
        const id = String(g.id || '');
        const name = String(g.name || '');
        const nl = name.toLowerCase();
        let score = 0;
        if (nl === ql || id.toLowerCase() === ql) score = 95;
        else if (nl.includes(ql) || id.toLowerCase().includes(ql)) score = 65;
        if (score > 0) {
          addMatch({ id, name, isGroup: true, score });
        }
      });

      // 3. 兜底查全站 users 表 + 历史聊天对手（避免未加好友但聊过天找不到）
      if (db && qRaw) {
        try {
          const likePattern = `%${qRaw}%`;
          const uRows = await db.all(
            `SELECT username, nickname FROM users WHERE username NOT LIKE 'app_%' AND (LOWER(username) LIKE LOWER(?) OR LOWER(nickname) LIKE LOWER(?)) LIMIT 10`,
            [likePattern, likePattern]
          );
          (uRows || []).forEach((u) => {
            if (u.username === username) return;
            const exact = u.username.toLowerCase() === ql || String(u.nickname || '').toLowerCase() === ql;
            addMatch({ id: u.username, name: u.nickname || u.username, username: u.username, nickname: u.nickname || '', isGroup: false, score: exact ? 90 : 50 });
          });
        } catch (_) {}
      }

      matches.sort((a, b) => b.score - a.score);
      agentSteps.push({
        icon: '🔍',
        title: `查找联系人/群聊「${qRaw}」`,
        detail: matches.length ? `匹配到 ${matches[0].name} (${matches[0].id})` : '未找到精确匹配'
      });
      return { success: true, matches: matches.slice(0, 8) };
    }

    // 工具 2：按时间范围与关键词提取聊天记录
    async function toolGetChatHistory({ target_id, days = 0, limit = 120, keyword = '' }) {
      if (!db || !username || !target_id) return { success: false, error: '参数缺失' };
      const tid = String(target_id).trim();
      const safeLimit = Math.max(1, Math.min(250, Number(limit) || 120));
      const daysNum = Number(days) || 0;
      const kw = String(keyword || '').trim().toLowerCase();
      const isGroup = tid.startsWith('group_');

      let rows = [];
      if (isGroup) {
        rows = await db.all(
          `SELECT id, sender, receiver, content, type, file_name, voice_text, created_at
           FROM messages WHERE receiver = ? ORDER BY id DESC LIMIT 400`,
          [tid]
        );
      } else {
        rows = await db.all(
          `SELECT id, sender, receiver, content, type, file_name, voice_text, created_at
           FROM messages
           WHERE (sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?)
           ORDER BY id DESC LIMIT 400`,
          [username, tid, tid, username]
        );
      }

      const cutoffMs = daysNum > 0 ? (Date.now() - daysNum * 24 * 3600 * 1000) : 0;
      let filtered = (rows || []).filter((r) => {
        if (cutoffMs > 0) {
          const ms = parseSqliteTimeMs(r.created_at);
          if (ms > 0 && ms < cutoffMs) return false;
        }
        if (kw) {
          const txt = `${parseMsgReadableText(r)} ${r.file_name || ''}`.toLowerCase();
          if (!txt.includes(kw)) return false;
        }
        return true;
      });

      const fellBackAll = false;
      filtered = filtered.slice(0, safeLimit).reverse();

      const formatted = filtered.map((r) => ({
        id: r.id,
        time: r.created_at,
        sender: r.sender === username ? `我(${username})` : r.sender,
        type: r.type,
        file_name: r.file_name || '',
        content: parseMsgReadableText(r).slice(0, 500)
      }));

      agentSteps.push({
        icon: '💬',
        title: `提取「${tid}」${daysNum > 0 ? `近 ${daysNum} 天` : ''}聊天记录`,
        detail: `共获取 ${formatted.length} 条消息`
      });

      return {
        success: true,
        target_id: tid,
        days: daysNum,
        total_returned: formatted.length,
        fell_back: fellBackAll,
        messages: formatted
      };
    }

    // 工具 3：查找聊天里的文件附件
    async function toolListChatFiles({ target_id, file_ext = '', days = 0, limit = 20 }) {
      if (!db || !username || !target_id) return { success: false, error: '参数缺失' };
      const tid = String(target_id).trim();
      const safeLimit = Math.max(1, Math.min(50, Number(limit) || 20));
      const daysNum = Number(days) || 0;
      const extClean = String(file_ext || '').trim().toLowerCase().replace(/^\./, '');
      const isGroup = tid.startsWith('group_');

      let rows = [];
      if (isGroup) {
        rows = await db.all(
          `SELECT id, sender, receiver, content, type, file_name, created_at
           FROM messages WHERE receiver = ? AND type IN ('file', 'image', 'video') ORDER BY id DESC LIMIT 200`,
          [tid]
        );
      } else {
        rows = await db.all(
          `SELECT id, sender, receiver, content, type, file_name, created_at
           FROM messages
           WHERE ((sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?))
             AND type IN ('file', 'image', 'video')
           ORDER BY id DESC LIMIT 200`,
          [username, tid, tid, username]
        );
      }

      const cutoffMs = daysNum > 0 ? (Date.now() - daysNum * 24 * 3600 * 1000) : 0;
      const files = [];
      for (const r of rows || []) {
        if (cutoffMs > 0) {
          const ms = parseSqliteTimeMs(r.created_at);
          if (ms > 0 && ms < cutoffMs) continue;
        }
        const url = String(r.content || '').trim();
        const fname = r.file_name || path.basename(url.split('?')[0]) || '未命名文件';
        const fExt = path.extname(fname).toLowerCase().replace(/^\./, '') || path.extname(url.split('?')[0]).toLowerCase().replace(/^\./, '');
        if (extClean && fExt !== extClean) continue;
        const abs = await resolveAnyFileToAbs(username, url);
        files.push({
          id: r.id,
          name: fname,
          ext: fExt,
          url,
          sender: r.sender === username ? `我(${username})` : r.sender,
          created_at: r.created_at,
          available: !!abs,
          size: abs ? formatSize(fs.statSync(abs).size) : '未知'
        });
        if (files.length >= safeLimit) break;
      }

      agentSteps.push({
        icon: '📎',
        title: `检索「${tid}」聊天${extClean ? ` ${extClean.toUpperCase()} ` : ''}文件`,
        detail: `找到 ${files.length} 个文件`
      });
      return { success: true, target_id: tid, count: files.length, files };
    }

    // 工具 4：搜索网盘文件
    async function toolSearchDriveFiles({ query = '', ext = '', limit = 20 }) {
      const q = String(query || '').trim().toLowerCase();
      const extClean = String(ext || '').trim().toLowerCase().replace(/^\./, '');
      const safeLimit = Math.max(1, Math.min(40, Number(limit) || 20));
      let list = scanUserDriveFiles(username);
      if (extClean) {
        list = list.filter((f) => String(f.ext || '').replace(/^\./, '').toLowerCase() === extClean);
      }
      if (q) {
        list = list.filter((f) => f.name.toLowerCase().includes(q) || f.relPath.toLowerCase().includes(q));
      }
      const resFiles = list.slice(0, safeLimit).map((f) => ({
        name: f.name,
        relPath: f.relPath,
        url: f.url,
        size: f.formattedSize,
        ext: f.ext
      }));
      agentSteps.push({
        icon: '☁️',
        title: `搜索 oo网盘${q ? `「${q}」` : ''}`,
        detail: `匹配 ${resFiles.length} 个文件`
      });
      return { success: true, count: resFiles.length, files: resFiles };
    }

    // 工具 5：读取文件内容
    async function toolReadFileText({ file_ref, max_chars = 6000 }) {
      const absPath = await resolveAnyFileToAbs(username, file_ref);
      if (!absPath) return { success: false, error: '找不到该文件或文件不可访问' };
      const text = await extractTextFromFile(absPath, path.basename(absPath));
      const trimmed = String(text || '').slice(0, Math.min(12000, Number(max_chars) || 6000));
      agentSteps.push({
        icon: '📖',
        title: `深度阅读「${path.basename(absPath)}」`,
        detail: `提取 ${trimmed.length} 字正文`
      });
      return { success: true, name: path.basename(absPath), text: trimmed };
    }

    // 工具 6：排版生成高清中文 PDF 并存网盘 + 可选推送聊天
    async function toolCreatePdfReport({ title, subtitle = '', summary = '', markdown_content = '', filename = '', target_drive_dir = 'AI整理文档', send_to_user = true }) {
      const safeTitle = String(title || 'oo船AI总结报告').trim();
      const rawName = String(filename || `${safeTitle}_${new Date().toISOString().slice(0, 10)}.pdf`).trim();
      let cleanName = sanitizeFileName(rawName);
      if (!cleanName.toLowerCase().endsWith('.pdf')) cleanName += '.pdf';

      const dirName = String(target_drive_dir || 'AI整理文档').trim();
      const { targetPath: dirAbs, safeUser, relPath: dirRel } = resolveUserPath(username, dirName);
      if (!fs.existsSync(dirAbs)) fs.mkdirSync(dirAbs, { recursive: true });

      // 避免覆盖同名文件
      let finalName = cleanName;
      let outAbs = path.join(dirAbs, finalName);
      if (fs.existsSync(outAbs)) {
        const stem = cleanName.replace(/\.pdf$/i, '');
        finalName = `${stem}_${Date.now().toString().slice(-4)}.pdf`;
        outAbs = path.join(dirAbs, finalName);
      }

      const pyRes = await runAgentPythonTool('pdf', {
        output_path: outAbs,
        title: safeTitle,
        subtitle,
        summary,
        markdown_content
      });

      if (!pyRes || !pyRes.success || !fs.existsSync(outAbs)) {
        return { success: false, error: pyRes?.error || 'PDF 生成失败' };
      }

      const relPath = dirRel ? `${dirRel}/${finalName}` : finalName;
      const encodedRel = relPath.split('/').map(encodeURIComponent).join('/');
      const fileUrl = `/uploads/${encodeURIComponent(safeUser)}/${encodedRel}`;
      const sizeText = formatSize(pyRes.file_size);

      let sent = false;
      if (send_to_user !== false) {
        sent = await pushFileToUserChat(db, username, fileUrl, finalName, pyRes.file_size);
      }

      const artifact = {
        kind: 'pdf',
        name: finalName,
        title: safeTitle,
        url: fileUrl,
        relPath,
        size: sizeText,
        pageCount: pyRes.page_count || 1,
        sentToChat: sent
      };
      artifacts.push(artifact);

      agentSteps.push({
        icon: '📄',
        title: `生成精美 PDF「${finalName}」`,
        detail: `${artifact.pageCount} 页 · ${sizeText} · 已存入网盘${sent ? '并推送到文件助手' : ''}`
      });

      return { success: true, ...artifact };
    }

    // 工具 7：多文件打包成 ZIP 压缩包存入网盘
    async function toolPackFilesToZip({ files = [], zip_name = '', target_drive_dir = 'AI整理文档', send_to_user = false }) {
      if (!Array.isArray(files) || files.length === 0) {
        return { success: false, error: '待打包文件列表为空' };
      }
      const resolvedList = [];
      for (const item of files) {
        const ref = typeof item === 'string' ? item : item?.file_ref;
        const arc = typeof item === 'string' ? '' : (item?.name || '');
        const abs = await resolveAnyFileToAbs(username, ref);
        if (abs) {
          resolvedList.push({ abs_path: abs, arcname: arc || path.basename(abs) });
        }
      }
      if (resolvedList.length === 0) {
        return { success: false, error: '所选文件在服务器上均无法读取，无法打包' };
      }

      let cleanZip = sanitizeFileName(String(zip_name || `打包文件_${Date.now().toString().slice(-4)}.zip`).trim());
      if (!cleanZip.toLowerCase().endsWith('.zip')) cleanZip += '.zip';

      const dirName = target_drive_dir === undefined || target_drive_dir === null ? 'AI整理文档' : String(target_drive_dir).trim();
      const { targetPath: dirAbs, safeUser, relPath: dirRel } = resolveUserPath(username, dirName);
      if (!fs.existsSync(dirAbs)) fs.mkdirSync(dirAbs, { recursive: true });

      let finalZipName = cleanZip;
      let outAbs = path.join(dirAbs, finalZipName);
      if (fs.existsSync(outAbs)) {
        const stem = cleanZip.replace(/\.zip$/i, '');
        finalZipName = `${stem}_${Date.now().toString().slice(-4)}.zip`;
        outAbs = path.join(dirAbs, finalZipName);
      }

      const pyRes = await runAgentPythonTool('zip', {
        output_path: outAbs,
        files: resolvedList
      });

      if (!pyRes || !pyRes.success || !fs.existsSync(outAbs)) {
        return { success: false, error: pyRes?.error || 'ZIP 打包失败' };
      }

      const relPath = dirRel ? `${dirRel}/${finalZipName}` : finalZipName;
      const encodedRel = relPath.split('/').map(encodeURIComponent).join('/');
      const fileUrl = `/uploads/${encodeURIComponent(safeUser)}/${encodedRel}`;
      const sizeText = formatSize(pyRes.file_size);

      let sent = false;
      if (send_to_user) {
        sent = await pushFileToUserChat(db, username, fileUrl, finalZipName, pyRes.file_size);
      }

      const artifact = {
        kind: 'zip',
        name: finalZipName,
        url: fileUrl,
        relPath,
        size: sizeText,
        count: pyRes.count || resolvedList.length,
        included: (pyRes.included || []).map((x) => x.name),
        sentToChat: sent
      };
      artifacts.push(artifact);

      agentSteps.push({
        icon: '🗜️',
        title: `打包 ZIP「${finalZipName}」`,
        detail: `已打包 ${artifact.count} 个文件 (${sizeText}) · 存入网盘「${dirRel || '根目录'}」`
      });

      return { success: true, ...artifact };
    }

    // 工具 8：保存文本/Markdown/CSV 到网盘
    async function toolSaveTextToDrive({ filename, content, target_drive_dir = 'AI整理文档', send_to_user = false }) {
      const cleanName = sanitizeFileName(String(filename || `AI笔记_${Date.now().toString().slice(-4)}.md`).trim());
      const dirName = String(target_drive_dir || 'AI整理文档').trim();
      const { targetPath: dirAbs, safeUser, relPath: dirRel } = resolveUserPath(username, dirName);
      if (!fs.existsSync(dirAbs)) fs.mkdirSync(dirAbs, { recursive: true });
      const outAbs = path.join(dirAbs, cleanName);
      await fs.promises.writeFile(outAbs, String(content || ''), 'utf-8');
      const st = fs.statSync(outAbs);
      const relPath = dirRel ? `${dirRel}/${cleanName}` : cleanName;
      const encodedRel = relPath.split('/').map(encodeURIComponent).join('/');
      const fileUrl = `/uploads/${encodeURIComponent(safeUser)}/${encodedRel}`;

      let sent = false;
      if (send_to_user) {
        sent = await pushFileToUserChat(db, username, fileUrl, cleanName, st.size);
      }
      const artifact = {
        kind: 'file',
        name: cleanName,
        url: fileUrl,
        relPath,
        size: formatSize(st.size),
        sentToChat: sent
      };
      artifacts.push(artifact);
      agentSteps.push({
        icon: '📝',
        title: `保存文档「${cleanName}」至网盘`,
        detail: `${artifact.size} · ${relPath}`
      });
      return { success: true, ...artifact };
    }

    // 工具 9：代发文字消息
    async function toolSendMessageToContact({ target_id, text }) {
      if (!db || !username || !target_id || !text) return { success: false, error: '参数不完整' };
      const tid = String(target_id).trim();
      const txt = String(text).trim();
      const senderProfile = await db.get(`SELECT nickname, avatar FROM users WHERE username = ?`, [username]);
      const clientId = 'agent_msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const insertRes = await db.run(
        `INSERT INTO messages (client_id, sender, receiver, content, type, is_read) VALUES (?, ?, ?, ?, 'text', 0)`,
        [clientId, username, tid, txt]
      );
      const row = await db.get(`SELECT created_at FROM messages WHERE id = ?`, [insertRes.lastID]);
      const msgObj = {
        id: insertRes.lastID,
        client_id: clientId,
        sender: username,
        receiver: tid,
        content: txt,
        type: 'text',
        created_at: row?.created_at || new Date().toISOString(),
        is_read: 0,
        sender_nickname: senderProfile?.nickname || username,
        sender_avatar: senderProfile?.avatar || ''
      };
      if (io) {
        io.to(tid).emit('receive_message', msgObj);
        io.to(username).emit('receive_message', msgObj);
      }
      agentSteps.push({
        icon: '📨',
        title: `已发送消息给「${tid}」`,
        detail: txt.slice(0, 36)
      });
      return { success: true, target_id: tid, text: txt };
    }

    async function executeToolCall(name, args) {
      try {
        if (name === 'find_contact_or_group') return await toolFindContactOrGroup(args || {});
        if (name === 'get_chat_history') return await toolGetChatHistory(args || {});
        if (name === 'list_chat_files') return await toolListChatFiles(args || {});
        if (name === 'search_drive_files') return await toolSearchDriveFiles(args || {});
        if (name === 'read_file_text') return await toolReadFileText(args || {});
        if (name === 'create_pdf_report') return await toolCreatePdfReport(args || {});
        if (name === 'pack_files_to_zip') return await toolPackFilesToZip(args || {});
        if (name === 'save_text_to_drive') return await toolSaveTextToDrive(args || {});
        if (name === 'send_message_to_contact') return await toolSendMessageToContact(args || {});
        return { success: false, error: `未知工具: ${name}` };
      } catch (err) {
        return { success: false, error: err.message || '工具执行异常' };
      }
    }

    // 构建简洁精炼的上下文摘要，避免 Prompt 过长干扰工具规划
    const friendsSummary = friendsList.slice(0, 35).map((f) => `${f.remark || f.nickname || f.username}(id:${f.username})`).join('、') || '暂无';
    const groupsSummary = userGroups.slice(0, 20).map((g) => `${g.name}(id:${g.id})`).join('、') || '暂无';
    const appsSummary = apps.slice(0, 20).map((a) => `${String(a.nickname || a.username).replace(/^小程序-/, '')}(id:${a.username})`).join('、') || '暂无';
    const xhsSummary = allMoments.slice(0, 15).map((m) => `[id:${m.id}] ${m.is_product ? `(闲置￥${m.price || 0})` : '(动态)'} ${String(m.content || '').replace(/\s+/g, ' ').slice(0, 40)}`).join('\n');

    const nowStr = new Date().toLocaleString('zh-CN', { hour12: false });
    const systemPrompt = `你是「oo船」——ooChat 的超级个人 AI Agent（第一梯队自主执行助手）。
当前用户：${username || '访客'}，当前时间：${nowStr}。
当前页面：${screenContext.pageTitle || screenContext.page || '主界面'}${screenContext.chatName ? `（当前聊天对象: ${screenContext.chatName}）` : ''}。

【你拥有的真实执行能力（必须优先通过调用工具完成，不要空口说无法操作！）】：
1. 当用户要总结/分析与某人的聊天记录（例如“把与ch的近两天聊天记录总结为pdf发我”）：
   - 第一步：调用 find_contact_or_group 找到准确 target_id；
   - 第二步：调用 get_chat_history 拉取近 N 天的真实聊天记录（若近 N 天为 0 条，可礼貌告知用户或再尝试 days=0 查看最近记录）；
   - 第三步：深度提炼关键议题、结论、待办事项、时间线与附件清单，调用 create_pdf_report 生成排版精美的中文 PDF（send_to_user=true 自动发到文件助手并存网盘）；
   - 第四步：用简洁清晰的中文回复用户，概括核心结论并告知已生成 PDF（前端会自动附带可秒开预览的 PDF 卡片，无需重复输出冗长路径）。
2. 当用户要查找并打包聊天或网盘中的文件（例如“把ccc聊天的两个pdf打包成压缩文件存入网盘”）：
   - 第一步：调用 find_contact_or_group 找到 ccc 的 target_id；
   - 第二步：调用 list_chat_files(target_id, file_ext="pdf") 找到最新相关的 PDF 文件列表；
   - 第三步：调用 pack_files_to_zip 将对应文件打包成 .zip 并存入 oo网盘（若用户说发我也设为 send_to_user=true）；
   - 第四步：清晰汇报已打包的文件清单、压缩包名称与存放目录。
3. 当用户要找网盘文件/读文档：调用 search_drive_files / read_file_text。
4. 当用户明确要求直接打开某小程序，在回复末尾附加 [AUTO_OPEN_APP:app_id:小程序名]。
5. 如引用小红书动态，可附加 [XHS_POST:动态ID:标题:补充]；如引用网盘已有文件可附加 [DRIVE_FILE:relPath:文件名:大小]。

【当前用户概览】：
- 好友列表：${friendsSummary}
- 群聊列表：${groupsSummary}
- 可用小程序：${appsSummary}
- 网盘文件总数：${userDriveFiles.length} 个
- 近期小红书精选：\n${xhsSummary || '暂无'}

请始终高效、精准、自主闭环完成用户交付的任务！`;

    const messages = [
      { role: 'system', content: systemPrompt },
      ...(Array.isArray(history) ? history.slice(-6).map((h) => ({
        role: h.role === 'assistant' ? 'assistant' : 'user',
        content: String(h.content || '').slice(0, 800)
      })) : []),
      { role: 'user', content: question }
    ];

    const activeModelId = DOUBAO_MODEL_ID || 'doubao-seed-2-0-mini-260428';
    const maxRounds = 6;
    let finalReply = '';
    let usedModel = activeModelId;

    for (let round = 0; round < maxRounds; round++) {
      const reqBody = {
        model: activeModelId,
        thinking: { type: 'disabled' },
        temperature: 0.3,
        max_tokens: 2048,
        messages
      };
      if (shouldEnableAgentTools(question) && round < maxRounds - 1) {
        reqBody.tools = AGENT_TOOLS_SPEC;
        reqBody.tool_choice = 'auto';
      }

      if (!DOUBAO_API_KEY) {
        return {
          success: true,
          reply: '尚未配置大模型 API 密钥。请在项目根目录 `.env` 中填入 `LLM_API_KEY`（支持豆包、DeepSeek、OpenAI 等兼容接口）并重启服务，即可解锁 oo 飞船多步自主 AI Agent 能力！',
          agentSteps: [],
          artifacts: [],
          autoAction: null
        };
      }
      const aiRes = await fetch(process.env.LLM_API_URL || 'https://ark.cn-beijing.volces.com/api/v3/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${DOUBAO_API_KEY}`
        },
        body: JSON.stringify(reqBody),
        signal: AbortSignal.timeout(40000)
      });
      const aiData = await aiRes.json();
      if (aiData?.error) {
        throw new Error(aiData.error.message || JSON.stringify(aiData.error));
      }
      const msg = aiData?.choices?.[0]?.message;
      if (!msg) break;

      const toolCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];
      if (toolCalls.length === 0) {
        finalReply = String(msg.content || '').trim();
        break;
      }

      // 将本轮 assistant 的 tool_calls 写入上下文
      messages.push({
        role: 'assistant',
        content: msg.content || '',
        tool_calls: toolCalls
      });

      // 依次执行工具并回填结果
      for (const tc of toolCalls) {
        const fnName = tc?.function?.name || '';
        let parsedArgs = {};
        try {
          parsedArgs = tc?.function?.arguments ? JSON.parse(tc.function.arguments) : {};
        } catch (_) {
          parsedArgs = {};
        }
        const toolOut = await executeToolCall(fnName, parsedArgs);
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(toolOut).slice(0, 14000)
        });
      }
    }

    return {
      reply: finalReply,
      usedModel,
      agentSteps,
      artifacts
    };
  }

  return { runAgentTurn };
}

module.exports = { createOoShipAgent };
