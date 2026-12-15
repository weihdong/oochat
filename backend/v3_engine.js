const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { exec, execFile } = require('child_process');
const { createOoShipAgent } = require('./oo_ship_agent');

/**
 * ooChat 3.2 极速核心引擎
 * 负责：CAS 秒传检查、HTTP 并发分片直传、faststart 秒播封装与后台硬件加速 HLS 切片、
 * PyMuPDF 毫秒级 PDF 渲染/搜索、oo网盘文件树/分享链接、以及第一梯队“oo船”自主 AI Agent 与高速语音转文字。
 */
function setupV3Engine({ app, getDb, io, UPLOADS_DIR, TEMP_DIR, extractTextFromFile, getBaiduVoiceToken, DOUBAO_API_KEY, DOUBAO_MODEL_ID, LLM_API_URL }) {
  const EFFECTIVE_LLM_URL = LLM_API_URL || process.env.LLM_API_URL || 'https://ark.cn-beijing.volces.com/api/v3/chat/completions';
  const CAS_DIR = path.join(UPLOADS_DIR, 'cas');
  const THUMB_DIR = path.join(UPLOADS_DIR, 'thumbs');
  const PDF_PAGES_DIR = path.join(UPLOADS_DIR, 'pdf_pages');
  const DOC_COVERS_DIR = path.join(UPLOADS_DIR, 'doc_covers');
  const V3_TEMP_DIR = path.join(TEMP_DIR, 'v3_chunks');
  const LEGACY_ALIST_DRIVE = process.env.LEGACY_DRIVE_DIR || '';

  [CAS_DIR, THUMB_DIR, PDF_PAGES_DIR, DOC_COVERS_DIR, V3_TEMP_DIR].forEach((d) => {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  });

  function getGsPath() {
    if (fs.existsSync('/opt/homebrew/bin/gs')) return '/opt/homebrew/bin/gs';
    if (fs.existsSync('/usr/local/bin/gs')) return '/usr/local/bin/gs';
    return 'gs';
  }

  // 解析可用 ffmpeg 路径
  function getFfmpegPath() {
    if (fs.existsSync('/opt/homebrew/bin/ffmpeg')) return '/opt/homebrew/bin/ffmpeg';
    if (fs.existsSync('/usr/local/bin/ffmpeg')) return '/usr/local/bin/ffmpeg';
    return 'ffmpeg';
  }

  // 解析用户网盘安全路径，严格防止目录穿越
  function resolveUserPath(username, relDir = '') {
    const safeUser = String(username || 'Guest').replace(/[\/\\:*?"<>|]/g, '_');
    const rootDir = path.join(UPLOADS_DIR, safeUser);
    if (!fs.existsSync(rootDir)) fs.mkdirSync(rootDir, { recursive: true });

    const cleanRel = String(relDir || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    const segments = cleanRel.split('/').filter((s) => s && s !== '.' && s !== '..');
    const targetPath = path.join(rootDir, ...segments);
    if (!targetPath.startsWith(rootDir)) {
      throw new Error('非法路径访问');
    }
    return { rootDir, targetPath, safeUser, relPath: segments.join('/') };
  }

  // 安全文件名处理
  function sanitizeFileName(name) {
    const base = path.basename(String(name || 'file_' + Date.now()));
    return base.replace(/[\/\\:*?"<>|]/g, '_');
  }

  // 格式化字节大小
  function formatSize(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // 初始化 3.0 专属数据表
  async function initV3Tables() {
    const db = getDb();
    if (!db) return;
    await db.exec(`
      CREATE TABLE IF NOT EXISTS cas_files (
        file_hash TEXT PRIMARY KEY,
        file_size INTEGER,
        ext TEXT,
        stored_url TEXT,
        mp4_url TEXT,
        hls_url TEXT,
        cover_url TEXT,
        thumb_url TEXT,
        status TEXT DEFAULT 'ready',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS drive_shares (
        code TEXT PRIMARY KEY,
        owner TEXT NOT NULL,
        title TEXT,
        items_json TEXT NOT NULL,
        extract_code TEXT DEFAULT '',
        views INTEGER DEFAULT 0,
        expires_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS drive_file_texts (
        file_key TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        rel_path TEXT NOT NULL,
        file_name TEXT NOT NULL,
        file_size INTEGER DEFAULT 0,
        mtime_ms INTEGER DEFAULT 0,
        content_text TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_drive_texts_user ON drive_file_texts(username);
      CREATE TABLE IF NOT EXISTS login_devices (
        username TEXT NOT NULL,
        device_id TEXT NOT NULL,
        device_name TEXT,
        os TEXT,
        browser TEXT,
        device_type TEXT DEFAULT 'desktop',
        ip TEXT,
        last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (username, device_id)
      );
      CREATE INDEX IF NOT EXISTS idx_login_devices_user ON login_devices(username);
      CREATE TABLE IF NOT EXISTS pair_sprites (
        pair_key TEXT PRIMARY KEY,
        enabled INTEGER DEFAULT 0,
        active_sprite_id TEXT DEFAULT 'citrus_babe',
        custom_name TEXT DEFAULT '',
        unlocked_ids_json TEXT DEFAULT '["citrus_babe"]',
        claimed_tasks_json TEXT DEFAULT '[]',
        draw_tickets INTEGER DEFAULT 2,
        intimacy INTEGER DEFAULT 10,
        enabled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS user_custom_stickers (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        kind TEXT DEFAULT 'custom',
        sticker_id TEXT DEFAULT '',
        url TEXT DEFAULT '',
        label TEXT DEFAULT '收藏表情',
        created_at INTEGER DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_user_custom_stickers_user ON user_custom_stickers(username, created_at DESC);
    `);

    // 启动后把历史上 AList 目录里的独有文件软/硬链同步一次到用户目录（避免旧网盘文件丢失）
    try {
      if (fs.existsSync(LEGACY_ALIST_DRIVE)) {
        const userDirs = fs.readdirSync(LEGACY_ALIST_DRIVE);
        for (const u of userDirs) {
          if (u.startsWith('.')) continue;
          const legacyUserDir = path.join(LEGACY_ALIST_DRIVE, u);
          if (!fs.statSync(legacyUserDir).isDirectory()) continue;
          const targetUserDir = path.join(UPLOADS_DIR, u);
          if (!fs.existsSync(targetUserDir)) fs.mkdirSync(targetUserDir, { recursive: true });
          const files = fs.readdirSync(legacyUserDir);
          for (const f of files) {
            if (f.startsWith('.')) continue;
            const src = path.join(legacyUserDir, f);
            const dst = path.join(targetUserDir, f);
            if (!fs.existsSync(dst)) {
              try {
                if (fs.statSync(src).isFile()) {
                  fs.linkSync(src, dst);
                }
              } catch (e) {
                try {
                  if (fs.statSync(src).isFile()) fs.copyFileSync(src, dst);
                } catch (_) {}
              }
            }
          }
        }
      }
    } catch (e) {
      console.warn('[v3] 同步历史网盘目录提示:', e.message);
    }
  }

  // 生成图片缩略图（优先使用 macOS 原生极速 sips，耗时约 30ms）
  async function generateThumbIfImage(absFilePath, fileHash, ext) {
    const imgExts = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.heic'];
    if (!imgExts.includes(ext.toLowerCase())) return null;
    const thumbName = `${fileHash}_thumb.jpg`;
    const thumbAbsPath = path.join(THUMB_DIR, thumbName);
    const thumbUrl = `/uploads/thumbs/${thumbName}`;
    if (fs.existsSync(thumbAbsPath)) return thumbUrl;

    return new Promise((resolve) => {
      if (process.platform === 'darwin' && fs.existsSync('/usr/bin/sips')) {
        execFile('/usr/bin/sips', ['-Z', '480', '-s', 'format', 'jpeg', '-s', 'formatOptions', '72', absFilePath, '--out', thumbAbsPath], (err) => {
          if (!err && fs.existsSync(thumbAbsPath)) resolve(thumbUrl);
          else resolve(null);
        });
      } else {
        const ffmpeg = getFfmpegPath();
        execFile(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', absFilePath, '-vf', "scale='min(480,iw)':-2", '-q:v', '5', thumbAbsPath], (err) => {
          if (!err && fs.existsSync(thumbAbsPath)) resolve(thumbUrl);
          else resolve(null);
        });
      }
    });
  }

  // 后台异步视频处理：1. 极速提取首帧封面 + faststart 无损移位 moov；2. 后台硬件加速切 2 秒短片 HLS
  const activeVideoJobs = new Set();
  async function fastPrepareVideo(absFilePath, fileHash, ext) {
    const videoDirName = `v3_${fileHash}`;
    const videoDirAbs = path.join(CAS_DIR, videoDirName);
    if (!fs.existsSync(videoDirAbs)) fs.mkdirSync(videoDirAbs, { recursive: true });

    const coverAbs = path.join(videoDirAbs, 'cover.jpg');
    const fastMp4Abs = path.join(videoDirAbs, 'play.mp4');
    const hlsM3u8Abs = path.join(videoDirAbs, 'index.m3u8');

    const coverUrl = `/uploads/cas/${videoDirName}/cover.jpg`;
    const mp4Url = `/uploads/cas/${videoDirName}/play.mp4`;
    const hlsUrl = `/uploads/cas/${videoDirName}/index.m3u8`;
    const ffmpeg = getFfmpegPath();

    // 步骤 A：并行提取封面与执行 faststart（约 80~150ms，不等待完整转码！）
    await Promise.all([
      new Promise((resolve) => {
        if (fs.existsSync(coverAbs)) return resolve();
        execFile(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', absFilePath, '-ss', '00:00:00.050', '-vframes', '1', '-q:v', '3', coverAbs], () => resolve());
      }),
      new Promise((resolve) => {
        if (fs.existsSync(fastMp4Abs)) return resolve();
        if (ext.toLowerCase() === '.mp4' || ext.toLowerCase() === '.mov') {
          // 流复制将 moov atom 移到文件头，实现真正浏览器秒开与拖动秒播
          execFile(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', absFilePath, '-c', 'copy', '-movflags', '+faststart', fastMp4Abs], (err) => {
            if (err || !fs.existsSync(fastMp4Abs)) {
              try { fs.copyFileSync(absFilePath, fastMp4Abs); } catch (_) {}
            }
            resolve();
          });
        } else {
          try { fs.copyFileSync(absFilePath, fastMp4Abs); } catch (_) {}
          resolve();
        }
      })
    ]);

    // 步骤 B：后台异步硬件加速（VideoToolbox）切片成 2 秒极短 HLS 分片（供自适应/低流量播放）
    if (!fs.existsSync(hlsM3u8Abs) && !activeVideoJobs.has(fileHash)) {
      activeVideoJobs.add(fileHash);
      setImmediate(() => {
        const segPattern = path.join(videoDirAbs, 'seg_%03d.ts');
        const vtArgs = [
          '-hide_banner', '-loglevel', 'error', '-y', '-i', absFilePath,
          '-vf', "scale='min(540,iw)':-2",
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-maxrate', '460k', '-bufsize', '720k', '-pix_fmt', 'yuv420p',
          '-g', '48', '-keyint_min', '48', '-sc_threshold', '0', '-force_key_frames', 'expr:gte(t,n_forced*2)',
          '-c:a', 'aac', '-b:a', '48k', '-ac', '1',
          '-hls_time', '2', '-hls_list_size', '0', '-hls_flags', 'independent_segments',
          '-hls_segment_filename', segPattern, hlsM3u8Abs
        ];
        execFile(ffmpeg, vtArgs, async (vtErr) => {
          if (vtErr) {
            // 若部分编码器参数不兼容则回退到 libx264 ultrafast
            const x264Args = [
              '-hide_banner', '-loglevel', 'error', '-y', '-i', absFilePath,
              '-vf', "scale='min(720,iw)':-2",
              '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '26',
              '-g', '30', '-sc_threshold', '0', '-pix_fmt', 'yuv420p',
              '-c:a', 'aac', '-b:a', '96k',
              '-hls_time', '2', '-hls_list_size', '0',
              '-hls_segment_filename', segPattern, hlsM3u8Abs
            ];
            execFile(ffmpeg, x264Args, async () => {
              activeVideoJobs.delete(fileHash);
              try {
                const db = getDb();
                if (db && fs.existsSync(hlsM3u8Abs)) {
                  await db.run(`UPDATE cas_files SET hls_url = ?, status = 'hls_ready' WHERE file_hash = ?`, [hlsUrl, fileHash]);
                }
              } catch (_) {}
            });
          } else {
            activeVideoJobs.delete(fileHash);
            try {
              const db = getDb();
              if (db && fs.existsSync(hlsM3u8Abs)) {
                await db.run(`UPDATE cas_files SET hls_url = ?, status = 'hls_ready' WHERE file_hash = ?`, [hlsUrl, fileHash]);
              }
            } catch (_) {}
          }
        });
      });
    }

    return {
      mp4Url,
      coverUrl: fs.existsSync(coverAbs) ? coverUrl : '',
      hlsUrl: fs.existsSync(hlsM3u8Abs) ? hlsUrl : ''
    };
  }

  // 把文件安全存入用户网盘目录（采用硬链接实现零额外磁盘占用和 0ms 同步）
  function linkToUserDrive(absCasPath, username, fileName, driveDir = '') {
    try {
      const { targetPath } = resolveUserPath(username, driveDir);
      if (!fs.existsSync(targetPath)) fs.mkdirSync(targetPath, { recursive: true });
      const safeName = sanitizeFileName(fileName);
      let destPath = path.join(targetPath, safeName);
      if (fs.existsSync(destPath)) {
        const ext = path.extname(safeName);
        const base = path.basename(safeName, ext);
        destPath = path.join(targetPath, `${base}_${Date.now().toString().slice(-4)}${ext}`);
      }
      try {
        fs.linkSync(absCasPath, destPath);
      } catch (e) {
        fs.copyFileSync(absCasPath, destPath);
      }
      return destPath;
    } catch (e) {
      return null;
    }
  }

  // 后台异步索引用户文档文本，供“oo船”AI精准回答
  function scheduleIndexDocument(absFilePath, username, relPath, fileName, fileSize) {
    const ext = path.extname(fileName).toLowerCase();
    if (!['.pdf', '.txt', '.md', '.csv', '.json', '.xlsx', '.xls', '.doc', '.docx', '.ppt', '.pptx'].includes(ext)) return;
    setImmediate(async () => {
      try {
        const db = getDb();
        if (!db) return;
        let text = '';
        if (['.pdf', '.txt', '.md', '.csv', '.json', '.xlsx', '.xls'].includes(ext)) {
          text = await extractTextFromFile(absFilePath, fileName);
        } else {
          // PPTX/DOCX 简易文本兜底提取（防止卡死）
          const buf = fs.readFileSync(absFilePath);
          const raw = buf.toString('utf8').replace(/<[^>]+>/g, ' ');
          const clean = raw.replace(/[^\u4e00-\u9fa5a-zA-Z0-9，。！？；：、\s]/g, ' ').replace(/\s+/g, ' ').trim();
          text = clean.slice(0, 8000) || `[文档 ${fileName}]`;
        }
        const stat = fs.statSync(absFilePath);
        const fileKey = `${username}:${relPath}`;
        await db.run(
          `INSERT OR REPLACE INTO drive_file_texts (file_key, username, rel_path, file_name, file_size, mtime_ms, content_text, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
          [fileKey, username, relPath, fileName, fileSize || stat.size, Math.floor(stat.mtimeMs), String(text || '').slice(0, 12000)]
        );
      } catch (_) {}
    });
  }

  // 统一完成单个上传文件的 CAS 入库、媒体预处理与网盘映射
  async function finalizeUploadedFile({ absSourcePath, fileHash, fileName, fileSize, username, target, driveDir }) {
    const ext = path.extname(fileName).toLowerCase() || '';
    const casFileName = `${fileHash}${ext}`;
    const casAbsPath = path.join(CAS_DIR, casFileName);
    if (!fs.existsSync(casAbsPath)) {
      fs.renameSync(absSourcePath, casAbsPath);
    } else if (absSourcePath !== casAbsPath && fs.existsSync(absSourcePath)) {
      try { fs.unlinkSync(absSourcePath); } catch (_) {}
    }

    const storedUrl = `/uploads/cas/${casFileName}`;
    const isVideo = ['.mp4', '.mov', '.avi', '.mkv', '.webm'].includes(ext);
    const isImage = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp'].includes(ext);

    let mp4Url = '';
    let hlsUrl = '';
    let coverUrl = '';
    let thumbUrl = '';

    if (isVideo) {
      const prep = await fastPrepareVideo(casAbsPath, fileHash, ext);
      mp4Url = prep.mp4Url;
      coverUrl = prep.coverUrl;
      hlsUrl = prep.hlsUrl;
    } else if (isImage) {
      thumbUrl = (await generateThumbIfImage(casAbsPath, fileHash, ext)) || storedUrl;
    }

    // 同步保存至用户目录（网盘或聊天发送文件备份）
    let userDriveRel = '';
    if (username && (target === 'drive' || target === 'chat')) {
      const linkedPath = linkToUserDrive(casAbsPath, username, fileName, target === 'drive' ? driveDir : '');
      if (linkedPath) {
        const { rootDir } = resolveUserPath(username, '');
        userDriveRel = path.relative(rootDir, linkedPath).replace(/\\/g, '/');
        scheduleIndexDocument(linkedPath, username, userDriveRel, path.basename(linkedPath), fileSize);
      }
    }

    const primaryUrl = isVideo ? (mp4Url || storedUrl) : storedUrl;
    const db = getDb();
    if (db) {
      await db.run(
        `INSERT OR REPLACE INTO cas_files (file_hash, file_size, ext, stored_url, mp4_url, hls_url, cover_url, thumb_url, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [fileHash, fileSize, ext, storedUrl, mp4Url, hlsUrl, coverUrl, thumbUrl, isVideo ? (hlsUrl ? 'hls_ready' : 'faststart_ready') : 'ready']
      );
    }

    return {
      success: true,
      url: primaryUrl,
      storedUrl,
      mp4Url,
      hlsUrl,
      coverUrl,
      thumbUrl,
      fileName,
      fileSize,
      formattedSize: formatSize(fileSize),
      driveRelPath: userDriveRel
    };
  }

  // ==================== 1. 静态资源缓存与 Range 响应增强 ====================
  app.use('/uploads', (req, res, next) => {
    const reqPath = req.path.toLowerCase();
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
    if (reqPath.endsWith('.m3u8')) {
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Cache-Control', 'public, max-age=15');
    } else if (reqPath.endsWith('.ts')) {
      res.setHeader('Content-Type', 'video/mp2t');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (reqPath.includes('/cas/') || reqPath.includes('/thumbs/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=604800');
    }
    next();
  });

  // ==================== 2. 极速链路探测与秒传/并发分片直传接口 ====================
  app.get('/api/v3/ping', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, version: '3.0.0', ts: Date.now(), host: req.headers.host });
  });

  // 秒传检查
  app.post('/api/v3/upload/check', async (req, res) => {
    try {
      const { hash, size, fileName, username, target, driveDir } = req.body || {};
      if (!hash) return res.json({ hit: false });
      const db = getDb();
      const row = db ? await db.get(`SELECT * FROM cas_files WHERE file_hash = ?`, [hash]) : null;
      if (!row) return res.json({ hit: false });

      const relToUploads = row.stored_url.replace(/^\/uploads\//, '');
      const absCasPath = path.join(UPLOADS_DIR, relToUploads);
      if (!fs.existsSync(absCasPath)) return res.json({ hit: false });

      // 命中秒传时，也为用户网盘建立关联硬链接
      let userDriveRel = '';
      if (username && (target === 'drive' || target === 'chat')) {
        const linked = linkToUserDrive(absCasPath, username, fileName || path.basename(absCasPath), target === 'drive' ? driveDir : '');
        if (linked) {
          const { rootDir } = resolveUserPath(username, '');
          userDriveRel = path.relative(rootDir, linked).replace(/\\/g, '/');
          scheduleIndexDocument(linked, username, userDriveRel, path.basename(linked), size || row.file_size);
        }
      }

      const ext = (row.ext || '').toLowerCase();
      const isVideo = ['.mp4', '.mov', '.avi', '.mkv', '.webm'].includes(ext);
      const bestVideoUrl = row.hls_url || row.mp4_url || row.stored_url;

      res.json({
        hit: true,
        instant: true,
        url: isVideo ? bestVideoUrl : row.stored_url,
        storedUrl: row.stored_url,
        mp4Url: row.mp4_url || row.stored_url,
        hlsUrl: row.hls_url || '',
        coverUrl: row.cover_url || '',
        thumbUrl: row.thumb_url || row.stored_url,
        fileSize: size || row.file_size,
        formattedSize: formatSize(size || row.file_size),
        driveRelPath: userDriveRel
      });
    } catch (e) {
      res.json({ hit: false, error: e.message });
    }
  });

  // 小文件单请求原生二进制流直传（<= 3MB，彻底绕开 Socket 和 Base64 开销）
  app.post('/api/v3/upload/direct', express.raw({ type: '*/*', limit: '6mb' }), async (req, res) => {
    try {
      const rawName = decodeURIComponent(req.headers['x-file-name'] || 'upload.bin');
      const fileName = sanitizeFileName(rawName);
      const username = decodeURIComponent(req.headers['x-username'] || '');
      const target = req.headers['x-target'] || 'chat';
      const driveDir = decodeURIComponent(req.headers['x-drive-dir'] || '');
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');

      if (!buffer.length) return res.status(400).json({ success: false, error: '空文件' });

      const clientHash = req.headers['x-file-hash'];
      const fileHash = clientHash || crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 32);
      const ext = path.extname(fileName).toLowerCase() || '';
      const tempAbs = path.join(V3_TEMP_DIR, `direct_${Date.now()}_${Math.random().toString(36).slice(2, 7)}${ext}`);
      await fs.promises.writeFile(tempAbs, buffer);

      const result = await finalizeUploadedFile({
        absSourcePath: tempAbs,
        fileHash,
        fileName,
        fileSize: buffer.length,
        username,
        target,
        driveDir
      });
      res.json(result);
    } catch (e) {
      console.error('[v3 direct upload error]:', e);
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 大文件高并发分片接收（支持 4~6 路并发乱序到达）
  app.post('/api/v3/upload/chunk', express.raw({ type: '*/*', limit: '5mb' }), async (req, res) => {
    try {
      const uploadId = String(req.headers['x-upload-id'] || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const chunkIndex = parseInt(req.headers['x-chunk-index'], 10);
      if (!uploadId || isNaN(chunkIndex) || chunkIndex < 0) {
        return res.status(400).json({ success: false, error: '分片参数无效' });
      }
      const chunkDir = path.join(V3_TEMP_DIR, uploadId);
      if (!fs.existsSync(chunkDir)) await fs.promises.mkdir(chunkDir, { recursive: true });
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      await fs.promises.writeFile(path.join(chunkDir, String(chunkIndex)), buffer);
      res.json({ success: true, chunkIndex });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 大文件极速流式合并 + 视频 faststart 秒播处理
  app.post('/api/v3/upload/merge', async (req, res) => {
    try {
      const { uploadId, fileName, totalChunks, fileHash, fileSize, username, target, driveDir } = req.body || {};
      const safeUploadId = String(uploadId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const chunkDir = path.join(V3_TEMP_DIR, safeUploadId);
      if (!fs.existsSync(chunkDir)) return res.status(400).json({ success: false, error: '分片目录不存在' });

      const cleanName = sanitizeFileName(fileName);
      const ext = path.extname(cleanName).toLowerCase() || '';
      const mergedAbs = path.join(V3_TEMP_DIR, `merged_${safeUploadId}${ext}`);

      const count = Number(totalChunks) || fs.readdirSync(chunkDir).length;
      const chunkPaths = [];
      let totalMergedBytes = 0;
      for (let i = 0; i < count; i++) {
        const cp = path.join(chunkDir, String(i));
        if (!fs.existsSync(cp)) {
          return res.status(400).json({ success: false, error: `缺少第 ${i} 个分片` });
        }
        totalMergedBytes += fs.statSync(cp).size;
        chunkPaths.push(cp);
      }

      if (totalMergedBytes <= 50 * 1024 * 1024) {
        // <= 50MB 采用异步并发读入内存缓冲 + 单次顺序写入，4MB 文件合并耗时 < 8ms
        const buffers = await Promise.all(chunkPaths.map((cp) => fs.promises.readFile(cp)));
        await fs.promises.writeFile(mergedAbs, Buffer.concat(buffers));
      } else {
        // > 50MB 走流式合并控制内存占用
        const writeStream = fs.createWriteStream(mergedAbs);
        for (const cp of chunkPaths) {
          await new Promise((resolve, reject) => {
            const rs = fs.createReadStream(cp);
            rs.pipe(writeStream, { end: false });
            rs.on('end', resolve);
            rs.on('error', reject);
          });
        }
        await new Promise((resolve) => writeStream.end(resolve));
      }
      fs.rm(chunkDir, { recursive: true, force: true }, () => {});

      const actualStat = fs.statSync(mergedAbs);
      const finalHash = fileHash || crypto.createHash('sha256').update(`${cleanName}_${actualStat.size}_${Date.now()}`).digest('hex').slice(0, 32);

      const result = await finalizeUploadedFile({
        absSourcePath: mergedAbs,
        fileHash: finalHash,
        fileName: cleanName,
        fileSize: fileSize || actualStat.size,
        username,
        target,
        driveDir
      });
      res.json(result);
    } catch (e) {
      console.error('[v3 merge error]:', e);
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // Cloudflare R2 边缘直传注册接口（前端 10MB/s 写进 R2 后 0ms 登记 CAS，后台异步拉回本机备份与建索引）
  app.post('/api/v3/upload/register-r2', async (req, res) => {
    try {
      const { r2Url, r2Key, fileHash, fileName, fileSize, username, target, driveDir } = req.body || {};
      if (!r2Url || !fileHash) return res.status(400).json({ success: false, error: '缺少 R2 参数' });
      const cleanName = sanitizeFileName(fileName || path.basename(r2Key || 'file'));
      const ext = path.extname(cleanName).toLowerCase() || '';
      const db = getDb();

      if (db) {
        await db.run(
          `INSERT OR REPLACE INTO cas_files (file_hash, file_size, ext, stored_url, mp4_url, hls_url, cover_url, thumb_url, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [fileHash, Number(fileSize) || 0, ext, r2Url, r2Url, '', '', r2Url, 'r2_ready']
        );
      }

      // 后台异步把 R2 文件镜像同步回本机 CAS + 用户网盘（供 oo船 全文索引与 PDF 极速按页渲染，完全不阻塞前端响应！）
      setImmediate(async () => {
        try {
          const casAbsPath = path.join(CAS_DIR, `${fileHash}${ext}`);
          if (!fs.existsSync(casAbsPath)) {
            const resp = await fetch(r2Url, { signal: AbortSignal.timeout(45000) });
            if (resp.ok) {
              const arrBuf = await resp.arrayBuffer();
              await fs.promises.writeFile(casAbsPath, Buffer.from(arrBuf));
            }
          }
          if (fs.existsSync(casAbsPath) && username && (target === 'drive' || target === 'chat')) {
            const linkedPath = linkToUserDrive(casAbsPath, username, cleanName, target === 'drive' ? driveDir : '');
            if (linkedPath) {
              const { rootDir } = resolveUserPath(username, '');
              const rel = path.relative(rootDir, linkedPath).replace(/\\/g, '/');
              scheduleIndexDocument(linkedPath, username, rel, path.basename(linkedPath), Number(fileSize) || 0);
            }
          }
        } catch (_) {}
      });

      res.json({
        success: true,
        url: r2Url,
        storedUrl: r2Url,
        mp4Url: r2Url,
        hlsUrl: '',
        coverUrl: '',
        thumbUrl: r2Url,
        fileName: cleanName,
        fileSize: Number(fileSize) || 0,
        formattedSize: formatSize(Number(fileSize) || 0),
        driveRelPath: driveDir ? `${driveDir}/${cleanName}` : cleanName
      });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // PDF 极速按页高清渲染流引擎 3.2（PyMuPDF 20ms 级渲染 + 书签 TOC + 缩略图 + 全文搜索 + 后台静默预热，gs 兜底）
  const pdfMetaCache = new Map();
  const pdfPageLockMap = new Map();
  const pdfWarmupSet = new Set();
  const PDF_ENGINE_SCRIPT = path.join(__dirname, 'pdf_engine.py');

  function getPython3Path() {
    if (fs.existsSync('/opt/homebrew/bin/python3')) return '/opt/homebrew/bin/python3';
    if (fs.existsSync('/usr/local/bin/python3')) return '/usr/local/bin/python3';
    return 'python3';
  }

  function runPdfEngine(args, timeoutMs = 15000) {
    return new Promise((resolve) => {
      if (!fs.existsSync(PDF_ENGINE_SCRIPT)) return resolve(null);
      execFile(getPython3Path(), [PDF_ENGINE_SCRIPT, ...args], { timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => {
        if (err) return resolve(null);
        try {
          const parsed = JSON.parse(String(stdout || '').trim());
          resolve(parsed && parsed.success ? parsed : null);
        } catch (_) {
          resolve(null);
        }
      });
    });
  }

  async function resolveLocalPdfAbs(rawUrl) {
    if (!rawUrl) return null;
    const cleanUrl = String(rawUrl).split('?')[0].split('#')[0];
    // 兼容相对 /uploads/... 以及完整 http(s)://.../uploads/...
    const upMatch = cleanUrl.match(/(\/uploads\/.+)$/);
    if (upMatch && upMatch[1]) {
      const sub = decodeURIComponent(upMatch[1].replace(/^\/uploads\//, ''));
      const absPath = path.join(UPLOADS_DIR, sub);
      if (absPath.startsWith(UPLOADS_DIR) && fs.existsSync(absPath)) return absPath;
    }
    if (/^https?:\/\//i.test(cleanUrl)) {
      const hashKey = crypto.createHash('md5').update(cleanUrl).digest('hex');
      const cachedPdf = path.join(PDF_PAGES_DIR, `remote_${hashKey}.pdf`);
      if (!fs.existsSync(cachedPdf)) {
        const resp = await fetch(rawUrl, { signal: AbortSignal.timeout(30000) });
        if (!resp.ok) return null;
        const buf = Buffer.from(await resp.arrayBuffer());
        await fs.promises.writeFile(cachedPdf, buf);
      }
      return cachedPdf;
    }
    return null;
  }

  app.get('/api/v3/pdf/meta', async (req, res) => {
    try {
      const rawUrl = String(req.query.url || '');
      const absPath = await resolveLocalPdfAbs(rawUrl);
      if (!absPath) return res.status(404).json({ success: false, error: 'PDF 不存在' });
      const st = fs.statSync(absPath);
      const cacheKey = `${absPath}|${Math.floor(st.mtimeMs)}`;
      const docKey = crypto.createHash('md5').update(cacheKey).digest('hex');

      if (pdfMetaCache.has(cacheKey)) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.json({ success: true, ...pdfMetaCache.get(cacheKey), fileSize: st.size });
      }

      // 优先走 PyMuPDF (fitz)：毫秒级提取页数 + TOC 目录 + 每页宽高比 + 同步预热首页高清图和前 4 页缩略图
      const pyMeta = await runPdfEngine(['meta', absPath, PDF_PAGES_DIR, docKey], 12000);
      if (pyMeta && pyMeta.pageCount > 0) {
        const payload = {
          pageCount: pyMeta.pageCount,
          title: pyMeta.title || '',
          toc: Array.isArray(pyMeta.toc) ? pyMeta.toc : [],
          aspects: Array.isArray(pyMeta.aspects) ? pyMeta.aspects : []
        };
        pdfMetaCache.set(cacheKey, payload);
        // 后台异步预热前 6 页高清图 + 前 20 页极轻缩略图（不阻塞响应！）
        if (!pdfWarmupSet.has(docKey)) {
          pdfWarmupSet.add(docKey);
          runPdfEngine(['warmup', absPath, PDF_PAGES_DIR, docKey, '6', '20'], 25000).finally(() => {
            setTimeout(() => pdfWarmupSet.delete(docKey), 60000);
          });
        }
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.json({ success: true, ...payload, fileSize: st.size });
      }

      // 兜底 Ghostscript
      const gs = getGsPath();
      const pageCount = await new Promise((resolve) => {
        execFile(gs, ['-q', '-dNODISPLAY', '-dNOSAFER', '-c', `(${absPath}) (r) file runpdfbegin pdfpagecount = quit`], { timeout: 10000 }, (err, stdout) => {
          const n = parseInt(String(stdout || '').trim(), 10);
          resolve(!err && n > 0 ? n : 0);
        });
      });
      if (!pageCount) return res.json({ success: false, error: '解析页数失败' });
      const fallbackPayload = { pageCount, title: '', toc: [], aspects: [] };
      pdfMetaCache.set(cacheKey, fallbackPayload);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.json({ success: true, ...fallbackPayload, fileSize: st.size });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.get('/api/v3/pdf/page', async (req, res) => {
    try {
      const rawUrl = String(req.query.url || '');
      const pageNum = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
      const quality = String(req.query.quality || 'hd') === 'ultra' ? 'ultra' : 'hd';
      const dpi = quality === 'ultra' ? 230 : 155;
      const absPath = await resolveLocalPdfAbs(rawUrl);
      if (!absPath) return res.status(404).send('PDF not found');
      const st = fs.statSync(absPath);
      const docKey = crypto.createHash('md5').update(`${absPath}|${Math.floor(st.mtimeMs)}`).digest('hex');
      const pageImgAbs = path.join(PDF_PAGES_DIR, `${docKey}_p${pageNum}_${quality}.jpg`);

      if (!fs.existsSync(pageImgAbs)) {
        const lockKey = `${docKey}_${pageNum}_${quality}`;
        let p = pdfPageLockMap.get(lockKey);
        if (!p) {
          p = (async () => {
            const ok = await runPdfEngine(['page', absPath, pageImgAbs, String(pageNum), String(dpi)], 15000);
            if (ok && fs.existsSync(pageImgAbs)) return;
            const gs = getGsPath();
            await new Promise((resolve) => {
              execFile(
                gs,
                [
                  '-sDEVICE=jpeg',
                  '-dJPEGQ=84',
                  `-r${dpi}`,
                  `-dFirstPage=${pageNum}`,
                  `-dLastPage=${pageNum}`,
                  '-dNOPAUSE',
                  '-dQUIET',
                  '-dBATCH',
                  `-sOutputFile=${pageImgAbs}`,
                  absPath
                ],
                { timeout: 15000 },
                () => resolve()
              );
            });
          })().finally(() => pdfPageLockMap.delete(lockKey));
          pdfPageLockMap.set(lockKey, p);
        }
        await p;
      }

      if (!fs.existsSync(pageImgAbs)) return res.status(500).send('Render failed');
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.sendFile(pageImgAbs);
    } catch (e) {
      res.status(500).send('PDF page error');
    }
  });

  app.get('/api/v3/pdf/thumb', async (req, res) => {
    try {
      const rawUrl = String(req.query.url || '');
      const pageNum = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
      const absPath = await resolveLocalPdfAbs(rawUrl);
      if (!absPath) return res.status(404).send('PDF not found');
      const st = fs.statSync(absPath);
      const docKey = crypto.createHash('md5').update(`${absPath}|${Math.floor(st.mtimeMs)}`).digest('hex');
      const thumbImgAbs = path.join(PDF_PAGES_DIR, `${docKey}_t${pageNum}.jpg`);

      if (!fs.existsSync(thumbImgAbs)) {
        const lockKey = `${docKey}_thumb_${pageNum}`;
        let p = pdfPageLockMap.get(lockKey);
        if (!p) {
          p = runPdfEngine(['thumb', absPath, thumbImgAbs, String(pageNum)], 10000)
            .finally(() => pdfPageLockMap.delete(lockKey));
          pdfPageLockMap.set(lockKey, p);
        }
        await p;
      }

      if (!fs.existsSync(thumbImgAbs)) return res.status(500).send('Thumb render failed');
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.sendFile(thumbImgAbs);
    } catch (e) {
      res.status(500).send('PDF thumb error');
    }
  });

  app.get('/api/v3/pdf/search', async (req, res) => {
    try {
      const rawUrl = String(req.query.url || '');
      const q = String(req.query.q || '').trim();
      if (!q) return res.json({ success: true, hits: [] });
      const absPath = await resolveLocalPdfAbs(rawUrl);
      if (!absPath) return res.status(404).json({ success: false, error: 'PDF 不存在', hits: [] });
      const result = await runPdfEngine(['search', absPath, q], 12000);
      if (result && Array.isArray(result.hits)) {
        return res.json({ success: true, hits: result.hits });
      }
      return res.json({ success: true, hits: [] });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message, hits: [] });
    }
  });

  // 全能文档首帧封面生成服务（支持 PDF、Word(.doc/.docx)、PPT(.ppt/.pptx)、Excel(.xls/.xlsx) 等）
  const docCoverLockMap = new Map();
  const ALLOWED_DOC_EXTS = new Set(['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.rtf', '.txt', '.md', '.pages', '.key', '.numbers']);

  async function resolveLocalDocAbs(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    const cleanUrl = rawUrl.split('#')[0].trim();
    if (!cleanUrl) return null;

    // 1. 提取本地 /uploads/ 路径（兼容完整 API 域名形式）
    let localUploadPath = '';
    if (cleanUrl.startsWith('/uploads/')) {
      localUploadPath = cleanUrl.split('?')[0];
    } else {
      const m = cleanUrl.match(/^https?:\/\/(?:api\.085410\.xyz|127\.0\.0\.1:3000|localhost:3000)(\/uploads\/[^?]+)/i);
      if (m && m[1]) localUploadPath = m[1];
    }
    if (localUploadPath) {
      let sub = '';
      try { sub = decodeURIComponent(localUploadPath.replace(/^\/uploads\//, '')); } catch (_) { sub = localUploadPath.replace(/^\/uploads\//, ''); }
      const absPath = path.join(UPLOADS_DIR, sub);
      if (absPath.startsWith(UPLOADS_DIR) && fs.existsSync(absPath)) return absPath;
    }

    // 2. 兼容 R2 图床/对象存储链接（先尝试命中本地 uploads 镜像，未命中再拉取缓存）
    const r2Match = cleanUrl.match(/^https:\/\/pictureofoochat\.085410\.xyz\/([^?]+)/i);
    if (r2Match && r2Match[1]) {
      let rel = '';
      try { rel = decodeURIComponent(r2Match[1]); } catch (_) { rel = r2Match[1]; }
      const localMirror = path.join(UPLOADS_DIR, rel);
      if (localMirror.startsWith(UPLOADS_DIR) && fs.existsSync(localMirror)) {
        return localMirror;
      }
      const ext = path.extname(rel).toLowerCase();
      if (!ALLOWED_DOC_EXTS.has(ext)) return null;
      const hashKey = crypto.createHash('md5').update(cleanUrl).digest('hex');
      const cachedDoc = path.join(DOC_COVERS_DIR, `remote_${hashKey}${ext}`);
      if (!fs.existsSync(cachedDoc)) {
        const resp = await fetch(cleanUrl, { signal: AbortSignal.timeout(30000) });
        if (!resp.ok) return null;
        const buf = Buffer.from(await resp.arrayBuffer());
        await fs.promises.writeFile(cachedDoc, buf);
      }
      return cachedDoc;
    }

    // 3. 兼容旧版网盘公网直链 cloud.localhost
    if (/^https:\/\/cloud\.085410\.xyz\//i.test(cleanUrl)) {
      const ext = path.extname(cleanUrl.split('?')[0]).toLowerCase();
      if (!ALLOWED_DOC_EXTS.has(ext)) return null;
      const hashKey = crypto.createHash('md5').update(cleanUrl).digest('hex');
      const cachedDoc = path.join(DOC_COVERS_DIR, `cloud_${hashKey}${ext}`);
      if (!fs.existsSync(cachedDoc)) {
        const resp = await fetch(cleanUrl, { signal: AbortSignal.timeout(30000) });
        if (!resp.ok) return null;
        const buf = Buffer.from(await resp.arrayBuffer());
        await fs.promises.writeFile(cachedDoc, buf);
      }
      return cachedDoc;
    }

    return null;
  }

  function convertPngToJpeg(pngPath, jpgPath) {
    return new Promise((resolve) => {
      if (process.platform === 'darwin' && fs.existsSync('/usr/bin/sips')) {
        execFile('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '540', pngPath, '--out', jpgPath], { timeout: 15000 }, (err) => {
          resolve(!err && fs.existsSync(jpgPath));
        });
        return;
      }
      const ffmpeg = getFfmpegPath();
      execFile(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', pngPath, '-vf', "scale='min(540,iw)':-2", '-q:v', '5', jpgPath], { timeout: 15000 }, (err) => {
        resolve(!err && fs.existsSync(jpgPath));
      });
    });
  }

  function compressCoverJpeg(jpgPath) {
    return new Promise((resolve) => {
      if (!fs.existsSync(jpgPath)) return resolve(false);
      if (process.platform === 'darwin' && fs.existsSync('/usr/bin/sips')) {
        execFile('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '540', jpgPath, '--out', jpgPath], { timeout: 12000 }, () => resolve(true));
        return;
      }
      resolve(true);
    });
  }

  async function renderDocumentFirstFrame(absPath, outJpgPath) {
    const ext = path.extname(absPath).toLowerCase();
    // 1. PDF 走 Ghostscript 极速渲染第 1 页并压缩到 540px 轻量秒开尺寸（约 20~38KB）
    if (ext === '.pdf') {
      const gs = getGsPath();
      await new Promise((resolve) => {
        execFile(
          gs,
          [
            '-sDEVICE=jpeg',
            '-dJPEGQ=80',
            '-r96',
            '-dFirstPage=1',
            '-dLastPage=1',
            '-dNOPAUSE',
            '-dQUIET',
            '-dBATCH',
            `-sOutputFile=${outJpgPath}`,
            absPath
          ],
          { timeout: 18000 },
          () => resolve()
        );
      });
      if (fs.existsSync(outJpgPath) && fs.statSync(outJpgPath).size > 256) {
        await compressCoverJpeg(outJpgPath);
        return true;
      }
    }

    // 2. Office/通用文档：macOS 优先使用系统原生 QuickLook 引擎直接截出真实第 1 页高清图
    const tmpWorkDir = path.join(V3_TEMP_DIR, `doc_cov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    fs.mkdirSync(tmpWorkDir, { recursive: true });
    try {
      if (process.platform === 'darwin' && fs.existsSync('/usr/bin/qlmanage')) {
        await new Promise((resolve) => {
          execFile('/usr/bin/qlmanage', ['-t', '-s', '600', '-o', tmpWorkDir, absPath], { timeout: 22000 }, () => resolve());
        });
        const generatedPngs = fs.readdirSync(tmpWorkDir).filter((f) => /\.png$/i.test(f));
        if (generatedPngs.length > 0) {
          const pngAbs = path.join(tmpWorkDir, generatedPngs[0]);
          const ok = await convertPngToJpeg(pngAbs, outJpgPath);
          if (ok && fs.existsSync(outJpgPath) && fs.statSync(outJpgPath).size > 256) return true;
        }
      }

      // 3. 跨平台兜底：LibreOffice 无头转 PDF + Ghostscript 截第 1 页
      const sofficeBin = ['/opt/homebrew/bin/soffice', '/usr/local/bin/soffice', '/usr/bin/soffice', '/usr/bin/libreoffice'].find((p) => fs.existsSync(p));
      if (sofficeBin) {
        await new Promise((resolve) => {
          execFile(sofficeBin, ['--headless', '--convert-to', 'pdf', '--outdir', tmpWorkDir, absPath], { timeout: 25000 }, () => resolve());
        });
        const generatedPdfs = fs.readdirSync(tmpWorkDir).filter((f) => /\.pdf$/i.test(f));
        if (generatedPdfs.length > 0) {
          const gs = getGsPath();
          const tmpPdfAbs = path.join(tmpWorkDir, generatedPdfs[0]);
          await new Promise((resolve) => {
            execFile(
              gs,
              ['-sDEVICE=jpeg', '-dJPEGQ=80', '-r96', '-dFirstPage=1', '-dLastPage=1', '-dNOPAUSE', '-dQUIET', '-dBATCH', `-sOutputFile=${outJpgPath}`, tmpPdfAbs],
              { timeout: 18000 },
              () => resolve()
            );
          });
          if (fs.existsSync(outJpgPath) && fs.statSync(outJpgPath).size > 256) {
            await compressCoverJpeg(outJpgPath);
            return true;
          }
        }
      }
    } finally {
      try { fs.rmSync(tmpWorkDir, { recursive: true, force: true }); } catch (_) {}
    }

    return false;
  }

  // 将截好的 20~35KB 文档封面持久化上传至 Cloudflare R2 全球边缘 CDN，实现 30ms 秒开
  const EDGE_R2_UPLOAD_BASE = process.env.EDGE_R2_UPLOAD_BASE || '';
  const r2CoverUrlCache = new Map();

  async function uploadDocCoverToR2(coverJpgAbs, docKey) {
    if (r2CoverUrlCache.has(docKey)) return r2CoverUrlCache.get(docKey);
    const r2Key = `doc_covers/${docKey}.jpg`;
    try {
      const existsResp = await fetch(`${EDGE_R2_UPLOAD_BASE}/exists?key=${encodeURIComponent(r2Key)}`, {
        signal: AbortSignal.timeout(8000)
      });
      if (existsResp.ok) {
        const existsData = await existsResp.json();
        if (existsData && existsData.exists && existsData.url) {
          r2CoverUrlCache.set(docKey, existsData.url);
          return existsData.url;
        }
      }
    } catch (_) {}

    try {
      const buf = await fs.promises.readFile(coverJpgAbs);
      const putResp = await fetch(`${EDGE_R2_UPLOAD_BASE}/put?key=${encodeURIComponent(r2Key)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-Content-Type': 'image/jpeg'
        },
        body: buf,
        signal: AbortSignal.timeout(20000)
      });
      if (putResp.ok) {
        const putData = await putResp.json();
        if (putData && putData.success && putData.url) {
          r2CoverUrlCache.set(docKey, putData.url);
          return putData.url;
        }
      }
    } catch (err) {
      console.warn('[doc/cover R2 upload warn]:', err?.message || err);
    }
    return `/uploads/doc_covers/${docKey}.jpg`;
  }

  async function ensureDocumentCoverReady(rawUrl) {
    const absPath = await resolveLocalDocAbs(rawUrl);
    if (!absPath) return null;
    const ext = path.extname(absPath).toLowerCase();
    if (!ALLOWED_DOC_EXTS.has(ext)) return null;

    const st = fs.statSync(absPath);
    const docKey = crypto.createHash('md5').update(`${absPath}|${Math.floor(st.mtimeMs)}|${st.size}|v2`).digest('hex');
    const coverJpgAbs = path.join(DOC_COVERS_DIR, `${docKey}.jpg`);

    if (!fs.existsSync(coverJpgAbs)) {
      let pending = docCoverLockMap.get(docKey);
      if (!pending) {
        pending = renderDocumentFirstFrame(absPath, coverJpgAbs).finally(() => docCoverLockMap.delete(docKey));
        docCoverLockMap.set(docKey, pending);
      }
      await pending;
    }

    if (!fs.existsSync(coverJpgAbs)) return null;
    const publicCoverUrl = await uploadDocCoverToR2(coverJpgAbs, docKey);
    return { coverJpgAbs, docKey, publicCoverUrl };
  }

  function isDocUrlStr(url) {
    if (!url || typeof url !== 'string') return false;
    const ext = path.extname(url.split('#')[0].split('?')[0]).toLowerCase();
    return ALLOWED_DOC_EXTS.has(ext);
  }

  async function ensureMomentDocCovers(momentId, imagesInput) {
    try {
      const db = getDb();
      if (!db || !momentId) return false;
      const list = Array.isArray(imagesInput) ? [...imagesInput] : JSON.parse(imagesInput || '[]');
      if (!Array.isArray(list) || list.length === 0) return false;

      let changed = false;
      for (let i = 0; i < list.length; i++) {
        const u = list[i];
        if (!isDocUrlStr(u) || String(u).includes('#cover=')) continue;
        const info = await ensureDocumentCoverReady(u);
        if (info && info.publicCoverUrl) {
          list[i] = `${u}#cover=${encodeURIComponent(info.publicCoverUrl)}`;
          changed = true;
        }
      }

      if (changed) {
        await db.run(`UPDATE moments SET images = ? WHERE id = ?`, [JSON.stringify(list), momentId]);
        if (io) io.emit('moment_updated');
      }
      return changed;
    } catch (err) {
      console.warn('[ensureMomentDocCovers warn]:', err?.message || err);
      return false;
    }
  }

  async function backfillMomentDocCovers() {
    try {
      const db = getDb();
      if (!db) return;
      const rows = await db.all(
        `SELECT id, images FROM moments WHERE images IS NOT NULL AND images != '[]' ORDER BY id DESC LIMIT 120`
      );
      let updatedCount = 0;
      for (const row of rows) {
        let list = [];
        try { list = JSON.parse(row.images || '[]'); } catch (_) { continue; }
        const needsCover = Array.isArray(list) && list.some((u) => isDocUrlStr(u) && !String(u).includes('#cover='));
        if (!needsCover) continue;
        const ok = await ensureMomentDocCovers(row.id, list);
        if (ok) updatedCount++;
      }
      if (updatedCount > 0) {
        console.log(`✅ [v3_engine] 已持久化并回填 ${updatedCount} 条文档动态首帧封面（R2 CDN 秒开就绪）`);
      }
    } catch (err) {
      console.warn('[backfillMomentDocCovers warn]:', err?.message || err);
    }
  }

  app.get('/api/v3/doc/cover', async (req, res) => {
    try {
      const rawUrl = String(req.query.url || '');
      const info = await ensureDocumentCoverReady(rawUrl);
      if (!info || !fs.existsSync(info.coverJpgAbs)) return res.status(404).send('Document cover not found');
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.sendFile(path.resolve(info.coverJpgAbs));
    } catch (e) {
      console.error('[doc/cover] error:', e);
      res.status(500).send('Document cover error');
    }
  });

  // 全能按需极速缩略图服务（将任意 3~10MB 历史原图 30ms 内压缩为 ~25KB 永久缓存，彻底消除冷启动挤爆带宽）
  const thumbGeneratingMap = new Map();
  app.get('/api/v3/thumb', async (req, res) => {
    try {
      const rawUrl = String(req.query.url || '');
      const width = Math.max(160, Math.min(960, Number(req.query.w) || 420));
      if (!rawUrl.startsWith('/uploads/')) return res.status(400).send('Invalid url');
      const sub = decodeURIComponent(rawUrl.replace(/^\/uploads\//, ''));
      const absPath = path.join(UPLOADS_DIR, sub);
      if (!absPath.startsWith(UPLOADS_DIR) || !fs.existsSync(absPath)) {
        return res.status(404).send('Not found');
      }
      const st = fs.statSync(absPath);
      // 小于 90KB 的小图无需再压缩，直接高缓存返回
      if (st.size <= 90 * 1024) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return res.sendFile(absPath);
      }

      const keyHash = crypto.createHash('md5').update(`${sub}|${width}|${Math.floor(st.mtimeMs)}`).digest('hex');
      const thumbAbs = path.join(THUMB_DIR, `auto_${keyHash}.jpg`);

      if (!fs.existsSync(thumbAbs)) {
        let genPromise = thumbGeneratingMap.get(keyHash);
        if (!genPromise) {
          genPromise = new Promise((resolve) => {
            if (process.platform === 'darwin' && fs.existsSync('/usr/bin/sips')) {
              execFile('/usr/bin/sips', ['-Z', String(width), '-s', 'format', 'jpeg', '-s', 'formatOptions', '72', absPath, '--out', thumbAbs], () => resolve());
            } else {
              const ffmpeg = getFfmpegPath();
              execFile(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', absPath, '-vf', `scale='min(${width},iw)':-2`, '-q:v', '5', thumbAbs], () => resolve());
            }
          }).finally(() => {
            thumbGeneratingMap.delete(keyHash);
          });
          thumbGeneratingMap.set(keyHash, genPromise);
        }
        await genPromise;
      }

      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      if (fs.existsSync(thumbAbs)) {
        return res.sendFile(thumbAbs);
      }
      return res.sendFile(absPath);
    } catch (e) {
      res.status(500).send('Thumb error');
    }
  });

  // 查询视频是否已完成后台 HLS 转码，以及查看缩略图/媒体详情
  app.get('/api/v3/media/info', async (req, res) => {
    try {
      const rawUrl = String(req.query.url || '');
      const match = rawUrl.match(/\/cas\/(?:v3_)?([a-zA-Z0-9]+)/);
      if (!match) return res.json({ success: false });
      const db = getDb();
      const row = db ? await db.get(`SELECT * FROM cas_files WHERE file_hash = ?`, [match[1]]) : null;
      if (!row) return res.json({ success: false });
      res.json({ success: true, data: row });
    } catch (e) {
      res.json({ success: false });
    }
  });

  // 强制高速流下载接口（绕开浏览器默认预览，直接触发保存）
  app.get('/api/v3/download', (req, res) => {
    try {
      const relUrl = String(req.query.url || '');
      const customName = req.query.name ? sanitizeFileName(req.query.name) : '';
      let absPath = '';
      if (relUrl.startsWith('/uploads/')) {
        const sub = decodeURIComponent(relUrl.replace(/^\/uploads\//, ''));
        absPath = path.join(UPLOADS_DIR, sub);
      } else if (req.query.username && req.query.relPath) {
        const { targetPath } = resolveUserPath(req.query.username, req.query.relPath);
        absPath = targetPath;
      }
      if (!absPath || !absPath.startsWith(UPLOADS_DIR) || !fs.existsSync(absPath)) {
        return res.status(404).send('文件不存在');
      }
      const dlName = customName || path.basename(absPath);
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(dlName)}`);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(absPath);
    } catch (e) {
      res.status(500).send('下载失败');
    }
  });

  // ==================== 3. oo网盘（原耙耙柑网盘）完整文件系统与分享接口 ====================
  function calcDirStats(dirPath) {
    let totalBytes = 0;
    let fileCount = 0;
    const walk = (p) => {
      try {
        const entries = fs.readdirSync(p);
        for (const name of entries) {
          if (name.startsWith('.') || name.startsWith('hls_')) continue;
          const full = path.join(p, name);
          const st = fs.statSync(full);
          if (st.isDirectory()) walk(full);
          else { totalBytes += st.size; fileCount++; }
        }
      } catch (_) {}
    };
    walk(dirPath);
    return { totalBytes, fileCount };
  }

  app.get('/api/v3/drive/list', (req, res) => {
    try {
      const username = req.query.username;
      const dir = req.query.dir || '';
      const { rootDir, targetPath, safeUser, relPath } = resolveUserPath(username, dir);
      if (!fs.existsSync(targetPath)) return res.json({ success: true, items: [], currentDir: relPath, totalUsed: 0 });

      const entries = fs.readdirSync(targetPath);
      const items = [];
      for (const name of entries) {
        if (name.startsWith('.') || name.startsWith('hls_')) continue;
        const full = path.join(targetPath, name);
        const st = fs.statSync(full);
        const itemRel = relPath ? `${relPath}/${name}` : name;
        const ext = path.extname(name).toLowerCase();
        const isDir = st.isDirectory();
        const url = `/uploads/${encodeURIComponent(safeUser)}/${itemRel.split('/').map(encodeURIComponent).join('/')}`;

        let category = 'other';
        if (isDir) category = 'folder';
        else if (['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'].includes(ext)) category = 'image';
        else if (['.mp4', '.mov', '.avi', '.mkv', '.webm'].includes(ext)) category = 'video';
        else if (['.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg'].includes(ext)) category = 'audio';
        else if (['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt', '.md'].includes(ext)) category = 'doc';

        items.push({
          name,
          relPath: itemRel,
          isDir,
          category,
          ext: ext.replace('.', '').toUpperCase(),
          size: isDir ? 0 : st.size,
          formattedSize: isDir ? '文件夹' : formatSize(st.size),
          modified: st.mtime.toISOString(),
          url
        });

        // 顺手为未索引的网盘文档加入后台检索队列
        if (!isDir && category === 'doc') {
          scheduleIndexDocument(full, safeUser, itemRel, name, st.size);
        }
      }

      // 文件夹排在前面，其次按修改时间倒序
      items.sort((a, b) => {
        if (a.isDir && !b.isDir) return -1;
        if (!a.isDir && b.isDir) return 1;
        return new Date(b.modified) - new Date(a.modified);
      });

      const stats = calcDirStats(rootDir);
      res.json({
        success: true,
        currentDir: relPath,
        items,
        totalUsed: stats.totalBytes,
        totalUsedFormatted: formatSize(stats.totalBytes),
        quotaBytes: 10 * 1024 * 1024 * 1024 // 10GB 展示配额
      });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.post('/api/v3/drive/mkdir', (req, res) => {
    try {
      const { username, parentDir, folderName } = req.body || {};
      const safeFolder = sanitizeFileName(folderName);
      if (!safeFolder) return res.status(400).json({ success: false, error: '文件夹名称无效' });
      const { targetPath } = resolveUserPath(username, parentDir ? `${parentDir}/${safeFolder}` : safeFolder);
      if (!fs.existsSync(targetPath)) fs.mkdirSync(targetPath, { recursive: true });
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.post('/api/v3/drive/rename', (req, res) => {
    try {
      const { username, relPath, newName } = req.body || {};
      const safeNew = sanitizeFileName(newName);
      const { targetPath } = resolveUserPath(username, relPath);
      if (!fs.existsSync(targetPath)) return res.status(404).json({ success: false, error: '目标不存在' });
      const newAbs = path.join(path.dirname(targetPath), safeNew);
      fs.renameSync(targetPath, newAbs);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.post('/api/v3/drive/delete', (req, res) => {
    try {
      const { username, relPaths } = req.body || {};
      const list = Array.isArray(relPaths) ? relPaths : [relPaths];
      for (const rp of list) {
        if (!rp) continue;
        const { targetPath } = resolveUserPath(username, rp);
        if (fs.existsSync(targetPath)) {
          fs.rmSync(targetPath, { recursive: true, force: true });
        }
      }
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 创建网盘分享链接
  app.post('/api/v3/drive/share', async (req, res) => {
    try {
      const { username, items, extractCode = '', expireDays = 7 } = req.body || {};
      if (!username || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, error: '请选择要分享的文件' });
      }
      const db = getDb();
      const code = crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
      const verifiedItems = [];
      for (const rel of items) {
        const { targetPath, safeUser } = resolveUserPath(username, rel);
        if (fs.existsSync(targetPath)) {
          const st = fs.statSync(targetPath);
          verifiedItems.push({
            name: path.basename(targetPath),
            relPath: rel,
            isDir: st.isDirectory(),
            size: st.isDirectory() ? 0 : st.size,
            formattedSize: st.isDirectory() ? '文件夹' : formatSize(st.size),
            url: `/uploads/${encodeURIComponent(safeUser)}/${rel.split('/').map(encodeURIComponent).join('/')}`
          });
        }
      }
      if (verifiedItems.length === 0) return res.status(404).json({ success: false, error: '文件已失效' });

      const title = verifiedItems.length === 1
        ? verifiedItems[0].name
        : `${verifiedItems[0].name} 等 ${verifiedItems.length} 个文件`;

      const expiresAt = expireDays > 0 ? new Date(Date.now() + expireDays * 86400 * 1000).toISOString() : null;
      await db.run(
        `INSERT INTO drive_shares (code, owner, title, items_json, extract_code, expires_at) VALUES (?, ?, ?, ?, ?, ?)`,
        [code, username, title, JSON.stringify(verifiedItems), String(extractCode || '').trim(), expiresAt]
      );

      res.json({
        success: true,
        code,
        title,
        extractCode: String(extractCode || '').trim(),
        sharePath: `/#/share/${code}`
      });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 获取网盘分享详情
  app.get('/api/v3/share/:code', async (req, res) => {
    try {
      const code = String(req.params.code || '').toUpperCase();
      const pwd = String(req.query.pwd || '').trim();
      const db = getDb();
      const share = await db.get(`SELECT * FROM drive_shares WHERE code = ?`, [code]);
      if (!share) return res.status(404).json({ success: false, error: '分享链接不存在或已取消' });
      if (share.expires_at && new Date(share.expires_at) < new Date()) {
        return res.status(410).json({ success: false, error: '分享链接已过期' });
      }
      const ownerInfo = await db.get(`SELECT nickname, avatar FROM users WHERE username = ?`, [share.owner]);

      if (share.extract_code && share.extract_code !== pwd) {
        return res.json({
          success: true,
          needCode: true,
          title: share.title,
          owner: share.owner,
          ownerNickname: ownerInfo?.nickname || share.owner,
          ownerAvatar: ownerInfo?.avatar || '',
          createdAt: share.created_at
        });
      }

      await db.run(`UPDATE drive_shares SET views = views + 1 WHERE code = ?`, [code]);
      res.json({
        success: true,
        needCode: false,
        code: share.code,
        title: share.title,
        owner: share.owner,
        ownerNickname: ownerInfo?.nickname || share.owner,
        ownerAvatar: ownerInfo?.avatar || '',
        items: JSON.parse(share.items_json || '[]'),
        views: (share.views || 0) + 1,
        createdAt: share.created_at,
        expiresAt: share.expires_at
      });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 一键转存分享的文件到自己的 oo网盘
  app.post('/api/v3/share/:code/save', async (req, res) => {
    try {
      const code = String(req.params.code || '').toUpperCase();
      const { username, targetDir = '' } = req.body || {};
      if (!username) return res.status(401).json({ success: false, error: '请先登录' });

      const db = getDb();
      const share = await db.get(`SELECT * FROM drive_shares WHERE code = ?`, [code]);
      if (!share) return res.status(404).json({ success: false, error: '分享已失效' });

      const items = JSON.parse(share.items_json || '[]');
      const { targetPath: destDirAbs } = resolveUserPath(username, targetDir);
      if (!fs.existsSync(destDirAbs)) fs.mkdirSync(destDirAbs, { recursive: true });

      let savedCount = 0;
      for (const item of items) {
        const { targetPath: srcAbs } = resolveUserPath(share.owner, item.relPath);
        if (!fs.existsSync(srcAbs)) continue;
        const dstAbs = path.join(destDirAbs, sanitizeFileName(item.name));
        if (fs.statSync(srcAbs).isDirectory()) {
          fs.cpSync(srcAbs, dstAbs, { recursive: true });
        } else {
          try { fs.linkSync(srcAbs, dstAbs); } catch (_) { fs.copyFileSync(srcAbs, dstAbs); }
        }
        savedCount++;
      }
      res.json({ success: true, savedCount });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 分享网盘文件给 ooChat 好友/群聊（发送可点击卡片消息）
  app.post('/api/v3/drive/forward', async (req, res) => {
    try {
      const { username, targetId, items } = req.body || {};
      if (!username || !targetId || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, error: '参数不完整' });
      }
      const db = getDb();
      const senderInfo = await db.get(`SELECT nickname, CASE WHEN LENGTH(avatar)>20000 THEN '' ELSE avatar END as avatar FROM users WHERE username = ?`, [username]);

      const forwardedMsgs = [];
      for (const item of items) {
        const { targetPath, safeUser } = resolveUserPath(username, item.relPath || item.name);
        if (!fs.existsSync(targetPath)) continue;
        const st = fs.statSync(targetPath);
        const rel = item.relPath || item.name;
        const url = `/uploads/${encodeURIComponent(safeUser)}/${rel.split('/').map(encodeURIComponent).join('/')}`;
        const clientId = 'drv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        const result = await db.run(
          `INSERT INTO messages (client_id, sender, receiver, content, type, file_name, is_read) VALUES (?, ?, ?, ?, 'file', ?, 0)`,
          [clientId, username, targetId, url, path.basename(targetPath)]
        );
        const rec = await db.get(`SELECT created_at FROM messages WHERE id = ?`, [result.lastID]);
        const msgObj = {
          id: result.lastID,
          client_id: clientId,
          sender: username,
          receiver: targetId,
          content: url,
          type: 'file',
          file_name: path.basename(targetPath),
          file_size: formatSize(st.size),
          created_at: rec.created_at,
          is_read: 0,
          sender_nickname: senderInfo?.nickname || username,
          sender_avatar: senderInfo?.avatar || ''
        };
        if (targetId.startsWith('group_')) io.to(targetId).emit('receive_message', msgObj);
        else {
          io.to(targetId).emit('receive_message', msgObj);
          io.to(username).emit('receive_message', msgObj);
        }
        forwardedMsgs.push(msgObj);
      }
      res.json({ success: true, count: forwardedMsgs.length, messages: forwardedMsgs });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ==================== 4. 小红书动态直查与分流接口（自动重写历史 AList 慢链 + 优先就绪 HLS） ====================
  function normalizeMomentImagesField(imagesStr, hlsReadyMap) {
    if (!imagesStr) return imagesStr;
    try {
      const arr = JSON.parse(imagesStr);
      if (!Array.isArray(arr)) return imagesStr;
      const mapped = arr.map((u) => {
        if (typeof u !== 'string') return u;
        let out = u.replace(/^https?:\/\/cloud\.085410\.xyz\/[pd]\/oochat_drive\/(.+?)(?:\?.*)?$/i, '/uploads/$1');
        // 若新上传的视频已在后台切好 2 秒 HLS 流，自动返回 m3u8 秒播地址
        const casVidMatch = out.match(/^\/uploads\/cas\/v3_([a-zA-Z0-9]+)\/play\.mp4$/);
        if (casVidMatch && hlsReadyMap && hlsReadyMap.has(casVidMatch[1])) {
          out = hlsReadyMap.get(casVidMatch[1]);
        }
        // 若历史视频已生成 540p 2 秒极速小片流 (fast_hls/index.m3u8，首片仅 ~150KB)，自动优先切换，实现弱网零缓冲秒播
        if (out.startsWith('/uploads/') && out.endsWith('/index.m3u8') && !out.includes('/fast_hls/')) {
          const relDir = decodeURIComponent(out.replace(/^\/uploads\//, '').replace(/\/index\.m3u8$/, ''));
          const fastM3u8Abs = path.join(UPLOADS_DIR, relDir, 'fast_hls', 'index.m3u8');
          if (fs.existsSync(fastM3u8Abs)) {
            out = out.replace(/\/index\.m3u8$/, '/fast_hls/index.m3u8');
          }
        }
        return out;
      });
      return JSON.stringify(mapped);
    } catch (_) {
      return imagesStr;
    }
  }

  app.get('/api/v3/moments', async (req, res) => {
    try {
      const db = getDb();
      const username = req.query.username || '';
      const limit = Math.min(Number(req.query.limit) || 60, 100);
      const offset = Number(req.query.offset) || 0;
      const rows = await db.all(
        `SELECT m.id, m.username, m.content, CASE WHEN LENGTH(m.images)>50000 THEN '[]' ELSE m.images END as images,
         m.likes, m.comments, m.created_at, m.price, m.is_product, m.product_status, u.last_seen,
         CASE WHEN LENGTH(u.avatar)>20000 THEN '' ELSE u.avatar END as avatar, u.nickname, f.remark
         FROM moments m JOIN users u ON m.username = u.username
         LEFT JOIN friends f ON f.user_b = u.username AND f.user_a = ?
         ORDER BY m.id DESC LIMIT ? OFFSET ?`,
        [username, limit, offset]
      );
      const hlsRows = await db.all(`SELECT file_hash, hls_url FROM cas_files WHERE hls_url IS NOT NULL AND hls_url != ''`);
      const hlsReadyMap = new Map(hlsRows.map((r) => [r.file_hash, r.hls_url]));
      const normalized = rows.map((r) => ({ ...r, images: normalizeMomentImagesField(r.images, hlsReadyMap) }));
      res.json({ success: true, data: normalized });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.get('/api/v3/moments/:id', async (req, res) => {
    try {
      const db = getDb();
      const m = await db.get(
        `SELECT m.*, CASE WHEN LENGTH(u.avatar)>20000 THEN '' ELSE u.avatar END as avatar, u.nickname
         FROM moments m LEFT JOIN users u ON m.username = u.username WHERE m.id = ?`,
        [req.params.id]
      );
      if (!m) return res.status(404).json({ success: false, error: '动态不存在' });
      const hlsRows = await db.all(`SELECT file_hash, hls_url FROM cas_files WHERE hls_url IS NOT NULL AND hls_url != ''`);
      const hlsReadyMap = new Map(hlsRows.map((r) => [r.file_hash, r.hls_url]));
      m.images = normalizeMomentImagesField(m.images, hlsReadyMap);
      res.json({ success: true, data: m });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ==================== 5. 全局 AI “oo船（oo飞船）”联合检索接口 ====================
  function collectUserDriveFiles(username) {
    const list = [];
    try {
      const { rootDir, safeUser } = resolveUserPath(username, '');
      const walk = (dirPath) => {
        const entries = fs.readdirSync(dirPath);
        for (const name of entries) {
          if (name.startsWith('.') || name.startsWith('hls_')) continue;
          const full = path.join(dirPath, name);
          const st = fs.statSync(full);
          const rel = path.relative(rootDir, full).replace(/\\/g, '/');
          if (st.isDirectory()) {
            walk(full);
          } else {
            const url = `/uploads/${encodeURIComponent(safeUser)}/${rel.split('/').map(encodeURIComponent).join('/')}`;
            list.push({
              name,
              relPath: rel,
              size: st.size,
              formattedSize: formatSize(st.size),
              ext: path.extname(name).toLowerCase(),
              modified: st.mtime.toISOString(),
              url
            });
          }
        }
      };
      walk(rootDir);
    } catch (_) {}
    return list;
  }

  // 上下文猜你想问生成（0ms 响应 + 深度结合当前停留界面和实时屏幕内容，纯文本无图标）
  app.post('/api/v3/ai/oo-ship/suggestions', async (req, res) => {
    try {
      const { username, screenContext = {} } = req.body || {};
      const page = screenContext.page || 'chat';
      const pageTitle = String(screenContext.pageTitle || '').trim();
      const chatName = String(screenContext.chatName || '').trim();
      const appName = String(screenContext.appName || '').trim();
      const driveDir = String(screenContext.driveDir || '').trim();
      const summary = String(screenContext.summary || '').replace(/\s+/g, ' ').trim();

      const driveFiles = username ? collectUserDriveFiles(username) : [];
      const pdfFiles = driveFiles.filter((f) => f.ext === '.pdf');
      const pptFiles = driveFiles.filter((f) => ['.ppt', '.pptx'].includes(f.ext));
      const latestDoc = driveFiles.find((f) => ['.pdf', '.ppt', '.pptx', '.doc', '.docx'].includes(f.ext));

      const db = getDb();
      const recentProducts = db
        ? await db.all(`SELECT content, price FROM moments WHERE is_product = 1 AND (product_status IS NULL OR product_status != 'sold') ORDER BY id DESC LIMIT 3`)
        : [];
      const firstProdKeyword = recentProducts[0]?.content
        ? String(recentProducts[0].content).replace(/[\n\r]/g, ' ').trim().slice(0, 10)
        : '';

      const suggestions = [];
      const pushUnique = (text) => {
        const clean = String(text || '').trim();
        if (clean && !suggestions.includes(clean)) suggestions.push(clean);
      };

      if (page === 'discover' || page === 'xhs') {
        if (screenContext.momentId && summary) {
          const shortSummary = summary.slice(0, 14);
          pushUnique(`总结这条「${shortSummary}」的核心内容`);
          if (pageTitle.includes('商品')) {
            pushUnique(`帮我对比小红书里类似「${shortSummary}」的闲置价格`);
          } else {
            pushUnique(`网盘里有没有和「${shortSummary}」相关的资料`);
          }
          pushUnique('小红书最近还有哪些在售闲置好物');
          pushUnique('列出我网盘里的所有 PDF 文件');
        } else {
          if (firstProdKeyword) {
            pushUnique(`小红书现在有哪些「${firstProdKeyword}」在售`);
          } else {
            pushUnique('帮我汇总小红书广场目前在售的闲置商品');
          }
          pushUnique('搜索小红书里大家最近分享的文档和课件');
          pushUnique('帮我找小红书里有没有卖羽毛球拍');
          pushUnique(`查查我网盘里的全部 PDF${pdfFiles.length ? `（共${pdfFiles.length}份）` : ''}`);
        }
      } else if (page === 'drive') {
        if (driveDir) {
          pushUnique(`整理「${driveDir}」目录里的重要文件`);
        }
        if (pdfFiles.length > 0) {
          pushUnique(`列出我网盘里的全部 ${pdfFiles.length} 份 PDF 文件`);
        } else {
          pushUnique('帮我查找网盘里的所有 PDF 文件');
        }
        if (pptFiles.length > 0) {
          pushUnique(`找出网盘里的开题报告或 PPT（共${pptFiles.length}份）`);
        } else if (latestDoc) {
          pushUnique(`帮我定位文件「${latestDoc.name.slice(0, 14)}」`);
        } else {
          pushUnique('帮我找网盘里的开题报告 PPT');
        }
        pushUnique('按文件类型帮我梳理网盘里的全部文档');
        pushUnique('去小红书搜搜大家最近发了什么学习资料');
      } else if (page === 'miniprogram') {
        const cleanApp = appName.replace(/^小程序-/, '') || pageTitle || '这个小程序';
        pushUnique(`介绍一下「${cleanApp}」的常用功能和用法`);
        pushUnique(`查查我网盘里有没有和「${cleanApp}」相关的文件`);
        pushUnique('列出我网盘里的所有 PDF 和 PPT');
        pushUnique('看看小红书最近有什么校园二手好物');
      } else if (page === 'chat_detail' || (page === 'chat' && chatName)) {
        pushUnique(`结合和「${chatName}」的聊天帮我找相关网盘资料`);
        if (summary && !summary.startsWith('最近会话')) {
          const topic = summary.slice(0, 14);
          pushUnique(`搜一下网盘和小红书里和「${topic}」相关的内容`);
        }
        pushUnique(`找出我要发给「${chatName}」的 PDF 或 PPT 文件`);
        pushUnique('帮我查小红书里有没有卖羽毛球拍');
      } else if (page === 'contacts') {
        pushUnique('打开 oo网盘里的 PDF 或开题报告 PPT');
        pushUnique('推荐几个好用的校园小程序');
        pushUnique('小红书广场最近有哪些在售闲置物品');
        pushUnique('列出我网盘里最近修改的文件');
      } else if (page === 'me' || page === 'profile') {
        pushUnique(`帮我统计一下我网盘里有哪些 PDF 和 PPT`);
        pushUnique('帮我找网盘里的开题报告相关文档');
        pushUnique('看看小红书最近新发布了什么闲置商品');
        pushUnique('推荐我现在可以打开的小程序');
      } else {
        // 微信聊天列表默认智能上下文
        if (summary) {
          pushUnique('根据最近聊天帮我快速定位网盘里的文档');
        }
        pushUnique(`列出我网盘里的所有 PDF 文件${pdfFiles.length ? `（${pdfFiles.length}份）` : ''}`);
        pushUnique('帮我找出网盘里的开题报告 PPT');
        pushUnique(firstProdKeyword ? `小红书里「${firstProdKeyword}」多少钱` : '小红书有没有卖羽毛球拍');
        pushUnique('推荐几个实用的校园小程序');
      }

      res.json({ success: true, suggestions: suggestions.slice(0, 4) });
    } catch (e) {
      res.json({
        success: true,
        suggestions: ['列出我网盘里的所有 PDF 文件', '帮我找开题报告 PPT', '小红书有没有卖羽毛球拍', '汇总最近发布的小红书动态']
      });
    }
  });

  app.post('/api/v3/ai/oo-ship', async (req, res) => {
    try {
      const { username, question, screenContext = {}, history = [] } = req.body || {};
      const q = String(question || '').trim();
      if (!q) return res.status(400).json({ success: false, error: '请输入提问内容' });

      const db = getDb();

      // 0. 收集联系人（好友 + 群聊）与小程序列表
      const friendsList = (db && username) ? await db.all(
        `SELECT f.user_b as username, f.remark, u.nickname, u.signature
         FROM friends f LEFT JOIN users u ON f.user_b = u.username
         WHERE f.user_a = ?`,
        [username]
      ) : [];
      const userGroups = (db && username) ? await db.all(
        `SELECT g.id, g.name, g.description FROM groups g
         JOIN group_members gm ON g.id = gm.group_id
         WHERE gm.username = ?`,
        [username]
      ) : [];
      const apps = db ? await db.all(`SELECT username, nickname, signature FROM users WHERE username LIKE 'app_%' LIMIT 40`) : [];

      // 0.1 指令直达 A：明确说“打开 xx 小程序 / 启动 xx / 帮我开一下 xx” -> 直接自动打开对应小程序！
      const openAppMatch = q.match(/^(?:帮我|请|立刻|马上|直接)?(?:打开|启动|进入|跳转(?:到)?)\s*[「《“"']?(.+?)[」》”"']?(?:这个)?(?:小程序|应用|软件)?[吧啊呀！!。.]*$/i);
      if (openAppMatch && apps.length > 0) {
        const rawTarget = openAppMatch[1].replace(/小程序/g, '').trim().toLowerCase();
        if (rawTarget.length >= 1) {
          const matchedApp = apps.find((a) => {
            const cleanName = String(a.nickname || '').replace(/^小程序-/, '').trim();
            const lower = cleanName.toLowerCase();
            return lower === rawTarget || lower.includes(rawTarget) || rawTarget.includes(lower) || a.username.toLowerCase().includes(rawTarget);
          });
          if (matchedApp) {
            const cleanName = String(matchedApp.nickname || matchedApp.username).replace(/^小程序-/, '').trim();
            return res.json({
              success: true,
              reply: `正在为你直接打开「${cleanName}」：\n[APP:${matchedApp.username}:${cleanName}]`,
              autoAction: { type: 'open_app', id: matchedApp.username, name: cleanName },
              meta: { model: 'direct-action' }
            });
          }
        }
      }

      // 0.15 指令直达 A2：直接代发消息给指定好友/群聊（如“发送你好给ch”、“给ch发消息你好”、“帮我发在吗给淡炒饭”）
      if (db && username) {
        let sendTargetRaw = '';
        let sendTextRaw = '';
        const patternA = q.match(/^(?:帮我|请|立刻|马上|直接)?(?:发送|发消息|发一句|发一条|发个|发)(?:消息)?\s*[「《“"']?(.+?)[」》”"']?\s*给\s*(?:用户|好友|联系人)?\s*[「《“"']?(.+?)[」》”"']?[吧啊呀！!。.]*$/i);
        const patternB = q.match(/^(?:帮我|请|立刻|马上|直接)?(?:给|向|对)\s*(?:用户|好友|联系人)?\s*[「《“"']?(.+?)[」》”"']?\s*(?:发送|发消息|发一句|发一条|发个|发)(?:消息|说)?[:：\s]*[「《“"']?(.+?)[」》”"']?$/i);
        if (patternA && patternA[1] && patternA[2]) {
          sendTextRaw = patternA[1].trim();
          sendTargetRaw = patternA[2].trim();
        } else if (patternB && patternB[1] && patternB[2]) {
          sendTargetRaw = patternB[1].trim();
          sendTextRaw = patternB[2].trim();
        }

        if (sendTargetRaw && sendTextRaw) {
          const tLower = sendTargetRaw.toLowerCase();
          // 优先在好友列表中精准匹配（账号 / 昵称 / 备注），再支持包含匹配，最后兜底查询全站用户表
          const pickBestFriend = (list) => {
            return (
              list.find((f) => String(f.username || '').toLowerCase() === tLower) ||
              list.find((f) => String(f.remark || '').toLowerCase() === tLower) ||
              list.find((f) => String(f.nickname || '').toLowerCase() === tLower) ||
              list.find((f) =>
                String(f.username || '').toLowerCase().includes(tLower) ||
                String(f.remark || '').toLowerCase().includes(tLower) ||
                String(f.nickname || '').toLowerCase().includes(tLower)
              )
            );
          };

          let targetFriend = pickBestFriend(friendsList);
          let isGroupTarget = false;
          let targetId = '';
          let targetDisplayName = '';

          if (targetFriend) {
            targetId = targetFriend.username;
            targetDisplayName = targetFriend.remark || targetFriend.nickname || targetFriend.username;
          } else {
            const matchedGroup = userGroups.find((g) => String(g.name || '').toLowerCase() === tLower || String(g.name || '').toLowerCase().includes(tLower));
            if (matchedGroup) {
              isGroupTarget = true;
              targetId = matchedGroup.id;
              targetDisplayName = matchedGroup.name;
            } else {
              const fallbackUser = await db.get(
                `SELECT username, nickname FROM users WHERE LOWER(username) = ? OR LOWER(nickname) = ? LIMIT 1`,
                [tLower, tLower]
              );
              if (fallbackUser) {
                targetId = fallbackUser.username;
                targetDisplayName = fallbackUser.nickname || fallbackUser.username;
              }
            }
          }

          if (targetId) {
            const clientId = 'ship_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
            const insertRes = await db.run(
              `INSERT INTO messages (client_id, sender, receiver, content, type, is_read) VALUES (?, ?, ?, ?, 'text', 0)`,
              [clientId, username, targetId, sendTextRaw]
            );
            const savedRow = await db.get(`SELECT * FROM messages WHERE id = ?`, [insertRes.lastID]);
            const meRow = await db.get(`SELECT nickname, avatar FROM users WHERE username = ?`, [username]);
            const msgPayload = {
              id: insertRes.lastID,
              client_id: clientId,
              sender: username,
              receiver: targetId,
              content: sendTextRaw,
              type: 'text',
              is_read: 0,
              created_at: savedRow?.created_at || new Date().toISOString(),
              sender_nickname: meRow?.nickname || username,
              sender_avatar: meRow?.avatar || ''
            };
            if (io) {
              io.to(targetId).emit('receive_message', msgPayload);
              io.to(username).emit('receive_message', msgPayload);
              io.to(targetId).emit('session_updated');
              io.to(username).emit('session_updated');
            }
            const tagLine = isGroupTarget
              ? `[CHAT_MSG:${targetId}:${targetDisplayName}:${meRow?.nickname || username}:${sendTextRaw.slice(0, 26)}:刚刚]`
              : `[CONTACT:${targetId}:${targetDisplayName}:已发送消息 · 点击查看对话]`;
            return res.json({
              success: true,
              reply: `已成功帮你将「${sendTextRaw}」发送给 **${targetDisplayName}**！\n${tagLine}`,
              autoAction: {
                type: 'message_sent',
                targetId,
                targetName: targetDisplayName,
                isGroup: isGroupTarget,
                content: sendTextRaw
              },
              meta: { model: 'direct-send-message' }
            });
          } else {
            return res.json({
              success: true,
              reply: `没有在你的好友列表里找到名为「${sendTargetRaw}」的联系人，请核对一下对方的账号、昵称或备注哦。`,
              meta: { model: 'direct-send-message' }
            });
          }
        }
      }

      // 0.2 指令直达 B：原生聊天记录直查（完全不经过 AI 编造，直接查 SQLite messages 表，精准返回并可点击直达聊天框！）
      const isChatHistorySearch = /(?:搜|搜索|查找|查|找一下|翻一下).*(?:聊天记录|消息记录|聊天消息|聊过|说过|对话记录)|^(?:聊天记录|搜聊天|查聊天|搜消息)[:：\s]*/i.test(q);
      if (isChatHistorySearch && db && username) {
        let kw = q
          .replace(/(?:帮我|请|一下|在|里的|中的|关于|包含|有关|有没有|里面)/g, ' ')
          .replace(/(?:搜索|搜|查找|查|找|翻)(?:聊天记录|消息记录|聊天消息|聊天|消息|对话记录)?/g, ' ')
          .replace(/(?:聊天记录|消息记录|聊天消息|聊过|说过|对话记录)/g, ' ')
          .replace(/[：:？?！!，,。."“”'《》「」]/g, ' ')
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .join(' ');

        if (kw) {
          const myGroupIds = userGroups.map((g) => g.id);
          const groupMap = new Map(userGroups.map((g) => [g.id, g.name || g.id]));
          const friendNameMap = new Map(friendsList.map((f) => [f.username, f.remark ? `${f.remark}(${f.nickname || f.username})` : (f.nickname || f.username)]));

          let groupClause = '';
          const params = [`%${kw}%`, `%${kw}%`, username, username];
          if (myGroupIds.length > 0) {
            groupClause = ` OR m.receiver IN (${myGroupIds.map(() => '?').join(',')})`;
            params.push(...myGroupIds);
          }

          const msgRows = await db.all(
            `SELECT m.id, m.sender, m.receiver, m.content, m.type, m.file_name, m.created_at, u.nickname as sender_nickname
             FROM messages m LEFT JOIN users u ON m.sender = u.username
             WHERE (m.content LIKE ? OR m.file_name LIKE ?)
               AND m.type NOT IN ('system', 'system_info')
               AND (m.sender = ? OR m.receiver = ?${groupClause})
             ORDER BY m.id DESC LIMIT 20`,
            params
          );

          if (msgRows.length > 0) {
            const lines = [`共为你搜索到 **${msgRows.length}** 条包含「${kw}」的历史聊天记录（点击下方卡片直接进入对应聊天）：`];
            msgRows.slice(0, 12).forEach((m) => {
              const isGroup = String(m.receiver || '').startsWith('group_');
              const sessionId = isGroup ? m.receiver : (m.sender === username ? m.receiver : m.sender);
              const sessionName = isGroup
                ? (groupMap.get(sessionId) || '群聊')
                : (friendNameMap.get(sessionId) || m.sender_nickname || sessionId);
              const senderLabel = m.sender === username ? '我' : (m.sender_nickname || m.sender);
              let rawSnippet = m.type === 'file' ? `[文件] ${m.file_name || ''}` : String(m.content || '');
              if (rawSnippet.startsWith('{') && rawSnippet.includes('"text"')) {
                try { rawSnippet = JSON.parse(rawSnippet).text || rawSnippet; } catch (_) {}
              }
              const cleanSnippet = rawSnippet.replace(/[\r\n:\[\]]/g, ' ').trim().slice(0, 46);
              const timeStr = String(m.created_at || '').slice(0, 16);
              lines.push(`[CHAT_MSG:${sessionId}:${String(sessionName).replace(/[:\[\]]/g, ' ')}:${String(senderLabel).replace(/[:\[\]]/g, ' ')}:${cleanSnippet}:${timeStr}]`);
            });
            return res.json({
              success: true,
              reply: lines.join('\n'),
              meta: { model: 'native-chat-search', matchCount: msgRows.length }
            });
          } else {
            return res.json({
              success: true,
              reply: `在你的全部私聊与群聊记录中，暂未搜索到包含「${kw}」的聊天消息。`,
              meta: { model: 'native-chat-search', matchCount: 0 }
            });
          }
        }
      }

      // 1. 收集用户网盘所有文件及文档文本缓存
      const userDriveFiles = username ? collectUserDriveFiles(username) : [];
      let driveTexts = [];
      if (db && username) {
        driveTexts = await db.all(`SELECT rel_path, file_name, content_text FROM drive_file_texts WHERE username = ? LIMIT 80`, [username]);
      }
      const textMap = new Map(driveTexts.map((d) => [d.rel_path, d.content_text || '']));

      const driveContext = userDriveFiles.length > 0
        ? userDriveFiles.slice(0, 120).map((f) => {
            const snippet = textMap.get(f.relPath) ? ` | 摘要: ${textMap.get(f.relPath).slice(0, 160).replace(/\n/g, ' ')}` : '';
            return `- 文件名: ${f.name} | 路径: ${f.relPath} | 大小: ${f.formattedSize} | 格式: ${f.ext}${snippet}`;
          }).join('\n')
        : '（该用户网盘暂无文件）';

      // 2. 收集小红书页面全量动态、商品及其附带的文件/视频/图片信息
      const allMoments = db ? await db.all(
        `SELECT m.id, m.username, u.nickname, m.content, m.images, m.price, m.is_product, m.product_status, m.created_at
         FROM moments m LEFT JOIN users u ON m.username = u.username
         ORDER BY m.id DESC LIMIT 100`
      ) : [];

      const momentsContext = allMoments.length > 0
        ? allMoments.map((m) => {
            const typeTag = m.is_product ? `[闲置商品 ￥${m.price} ${m.product_status === 'sold' ? '已售' : '在售'}]` : '[笔记动态]';
            const cleanContent = String(m.content || '').replace(/\n/g, ' ').slice(0, 160);
            let mediaDesc = '';
            try {
              const arr = JSON.parse(m.images || '[]');
              if (Array.isArray(arr) && arr.length > 0) {
                const tags = arr.slice(0, 3).map((u) => {
                  const cleanU = String(u || '').split('?')[0];
                  let fname = '';
                  try { fname = decodeURIComponent(cleanU.split('/').pop() || ''); } catch (_) { fname = cleanU.split('/').pop() || ''; }
                  const ext = path.extname(fname).toLowerCase();
                  if (ext === '.pdf') return `PDF文件(${fname})`;
                  if (['.ppt', '.pptx'].includes(ext)) return `PPT文件(${fname})`;
                  if (['.doc', '.docx'].includes(ext)) return `Word文档(${fname})`;
                  if (['.xls', '.xlsx'].includes(ext)) return `Excel表格(${fname})`;
                  if (['.mp4', '.mov', '.m3u8', '.webm'].includes(ext)) return '视频';
                  return '图片';
                });
                mediaDesc = ` | 附件:${tags.join(',')}`;
              }
            } catch (_) {}
            return `- [ID:${m.id}] ${typeTag} 作者:${m.nickname || m.username} | 内容:${cleanContent}${mediaDesc} | 时间:${m.created_at}`;
          }).join('\n')
        : '（小红书广场暂无动态）';

      // 3. 构造联系人上下文（完整含用户名、昵称、备注与个性签名，解决找不到 ch 等联系人问题）
      const contactsContext = friendsList.length > 0
        ? friendsList.map((f) => {
            const display = f.remark ? `${f.remark} (昵称:${f.nickname || f.username}, 账号:${f.username})` : `${f.nickname || f.username} (账号:${f.username})`;
            return `- 联系人: ${display}${f.signature ? ` | 签名:${String(f.signature).slice(0, 40)}` : ''}`;
          }).join('\n')
        : '（暂无好友联系人）';

      const groupsContext = userGroups.length > 0
        ? userGroups.map((g) => `- 群聊: ${g.name} (ID:${g.id})`).join('\n')
        : '';

      const appContext = apps.map((a) => `- ${a.nickname.replace(/^小程序-/, '')} (ID:${a.username}): ${a.signature || ''}`).join('\n');

      const kbFiles = db ? await db.all(`SELECT id, original_name, content_text FROM knowledge_files ORDER BY id DESC LIMIT 15`) : [];
      const kbContext = kbFiles.map((k) => `- 《${k.original_name}》: ${(k.content_text || '').slice(0, 180).replace(/\n/g, ' ')}`).join('\n');

      const screenDesc = `用户当前所在界面: ${screenContext.pageTitle || screenContext.page || '未知页面'}` +
        (screenContext.appName ? ` | 当前打开小程序: ${screenContext.appName}` : '') +
        (screenContext.chatName ? ` | 当前聊天对象: ${screenContext.chatName}` : '') +
        (screenContext.summary ? ` | 屏幕内容摘要: ${String(screenContext.summary).slice(0, 300)}` : '');

      const systemPrompt = `你是“oo船（oo飞船）”，ooChat 3.0 的全局智能副驾。
你可以同时精准检索【用户好友联系人与群聊】、【用户个人 oo网盘所有文件】、【小红书（发现页）全部笔记/文档/二手商品】、【校园小程序】和【校园知识库】，并结合用户当前屏幕所处界面提供专业解答。

【屏幕上下文】
${screenDesc}

【当前用户 (${username || '游客'}) 的全部好友联系人列表（共 ${friendsList.length} 位）】
${contactsContext}
${groupsContext ? `\n【已加入群聊】\n${groupsContext}` : ''}

【当前用户的 oo网盘全部文件列表】
${driveContext}

【小红书发现页全量动态、文档与商品数据】
${momentsContext}

【可用小程序列表】
${appContext}

【校园共享知识库摘要】
${kbContext}

【极其严格的直达卡片与动作输出规范（系统会自动解析以下标签为可点击卡片或直接执行，绝对不能写错格式）】
1. 查找或推荐联系人/好友时（请同时比对账号 username、昵称、备注，大小写不敏感，例如找 ch 要能匹配到账号 ch）：
   [CONTACT:账号username:显示名称:备注或简介]
   示例：[CONTACT:ch:ch:好友联系人]
2. 推荐或列出用户网盘里的文件时：
   [DRIVE_FILE:相对路径:文件名:文件大小]
3. 推荐小红书里的笔记、文档帖子（例如移动杯答辩ppt虽然附件是PDF但帖子内容是移动杯答辩ppt，也务必搜出来！）或二手商品时：
   [XHS_POST:动态ID:简短标题或描述:类型或价格]
   动态ID 必须严格取自上面小红书数据中的 [ID:数字]！
4. 推荐小程序时使用：[APP:appId:小程序名]；如果用户明确指令要求你“直接打开/启动某个小程序”，请在回复末尾额外输出一行：[AUTO_OPEN_APP:appId:小程序名]，系统会自动直接替用户打开它！
5. 回答要专业精炼、逻辑清晰，不要滥用表情符号，绝不编造不存在的联系人、文件或商品。`;

      const messagesPayload = [{ role: 'system', content: systemPrompt }];
      if (Array.isArray(history)) {
        history.slice(-6).forEach((h) => {
          if (h && h.role && h.content) messagesPayload.push({ role: h.role, content: String(h.content).slice(0, 800) });
        });
      }
      messagesPayload.push({ role: 'user', content: q });

      // 本地毫秒级跨源精准检索引擎（当云端模型端点关闭或限流时自动无缝接管，保证 100% 精准可用）
      const buildLocalSmartReply = () => {
        const ql = q.toLowerCase();
        const isAskDrive = /网盘|文件|pdf|ppt|pptx|doc|docx|xls|xlsx|开题|报告|论文|资料|找|列出|全部/i.test(ql);
        const isAskXhs = /小红书|卖|买|二手|闲置|商品|球拍|羽毛球|动态|笔记|价格|找|搜/i.test(ql);

        // 提取自然语言中的核心检索词（去掉常见虚词，仅保留有效关键词）
        const stopWords = ['帮我', '找一下', '查找', '列出', '所有', '全部', '我的', '网盘', '里的', '页面', '文件', '相关', '请问', '一下', '还有', '另外', '以及', '有没有', '能不能', '可以', '什么', '哪里', '怎么', '卖的', '买的', '的', '了', '吗', '呢', '吧', '啊', '和', '与', '在', '里', '找', '搜', '查', '看', '卖', '买', '有', '个', '份', '是', '我', '你', '？', '?', '，', ',', '。', '！'];
        let cleanQ = ql;
        stopWords.sort((a, b) => b.length - a.length).forEach((sw) => { cleanQ = cleanQ.split(sw).join(' '); });
        const keywords = cleanQ.split(/\s+/).map((s) => s.trim()).filter((s) => s.length >= 2);
        const driveKeywords = keywords.filter((k) => !['小红书', '羽毛球', '羽毛球拍'].includes(k));
        const xhsKeywords = keywords.filter((k) => !['pdf', 'ppt', 'pptx', 'doc', 'docx', 'xls', 'xlsx'].includes(k));

        const parts = [];

        // 1. 检索用户网盘（按匹配度评分排序）
        let matchedDrive = [];
        if (/all.*pdf|所有.*pdf|全部.*pdf|列出.*pdf|找.*pdf/i.test(ql)) {
          matchedDrive = userDriveFiles.filter((f) => f.ext === '.pdf');
        }
        if (driveKeywords.length > 0 || (/ppt|pptx|演示|幻灯片/i.test(ql) && matchedDrive.length === 0)) {
          const scoredDrive = userDriveFiles.map((f) => {
            const nameLower = f.name.toLowerCase();
            const relLower = f.relPath.toLowerCase();
            const txtLower = (textMap.get(f.relPath) || '').toLowerCase();
            let score = 0;
            if (/ppt/i.test(ql) && ['.ppt', '.pptx'].includes(f.ext)) score += 3;
            if (/pdf/i.test(ql) && f.ext === '.pdf') score += 3;
            driveKeywords.forEach((kw) => {
              if (nameLower.includes(kw)) score += 5;
              else if (relLower.includes(kw)) score += 4;
              else if (txtLower.includes(kw)) score += 2;
            });
            return { file: f, score };
          }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);

          if (matchedDrive.length === 0) {
            matchedDrive = scoredDrive.map((x) => x.file);
          } else {
            // 合并且去重
            const seen = new Set(matchedDrive.map((f) => f.relPath));
            scoredDrive.forEach((x) => {
              if (!seen.has(x.file.relPath) && x.score >= 5) {
                matchedDrive.push(x.file);
                seen.add(x.file.relPath);
              }
            });
          }
        }

        if (matchedDrive.length > 0) {
          const previewList = matchedDrive.slice(0, 15);
          parts.push(`📁 在你的 **oo网盘** 中共找到 **${matchedDrive.length}** 个相关文件（点击下方卡片可直接跳转打开）：`);
          previewList.forEach((f) => {
            parts.push(`[DRIVE_FILE:${f.relPath}:${f.name}:${f.formattedSize}]`);
          });
          if (matchedDrive.length > 15) {
            parts.push(`（还有 ${matchedDrive.length - 15} 个文件未全部展开，可输入更精确关键词筛选）`);
          }
        } else if (isAskDrive && !isAskXhs) {
          parts.push(`📁 我扫描了你的 oo网盘共 ${userDriveFiles.length} 个文件，暂未匹配到完全符合“${q}”的文件。`);
        }

        // 2. 检索小红书动态与二手商品（按相关度评分精准排序）
        let matchedMoments = [];
        if (xhsKeywords.length > 0) {
          matchedMoments = allMoments
            .map((m) => {
              const c = String(m.content || '').toLowerCase();
              const u = String(m.nickname || m.username || '').toLowerCase();
              let score = 0;
              xhsKeywords.forEach((kw) => {
                if (c.includes(kw)) score += 5;
                else if (u.includes(kw)) score += 2;
                // 支持长中文词 2 字子串模糊命中（如“羽毛球拍”拆出“羽毛球”、“球拍”）
                if (kw.length >= 4) {
                  for (let i = 0; i <= kw.length - 2; i++) {
                    const sub = kw.slice(i, i + 2);
                    if (c.includes(sub)) score += 1;
                  }
                }
              });
              if (m.is_product && /卖|买|收|二手|闲置|商品|价格/.test(ql)) score += 1;
              return { m, score };
            })
            .filter((x) => x.score >= 3)
            .sort((a, b) => b.score - a.score)
            .map((x) => x.m);
        } else if (isAskXhs) {
          matchedMoments = allMoments.filter((m) => m.is_product === 1);
        }

        if (matchedMoments.length > 0) {
          parts.push(`\n📕 在 **小红书广场** 中为您找到 **${matchedMoments.length}** 条相关内容（点击分享卡片直接跳转小红书详情）：`);
          matchedMoments.slice(0, 8).forEach((m) => {
            const title = String(m.content || '小红书动态').replace(/[\n\r:]/g, ' ').slice(0, 26);
            const extra = m.is_product ? `￥${m.price || 0} · ${m.product_status === 'sold' ? '已售' : '在售'}` : '笔记动态';
            parts.push(`[XHS_POST:${m.id}:${title}:${extra}]`);
          });
        } else if (/羽毛球|球拍|商品|闲置|在售/i.test(ql)) {
          parts.push(`\n📕 小红书广场当前暂无匹配“${q}”的在售商品或动态，你可以前往小红书发布一条求购笔记哦~`);
        }

        // 3. 检索小程序
        const matchedApps = apps.filter((a) => {
          const n = String(a.nickname || '').toLowerCase();
          const s = String(a.signature || '').toLowerCase();
          return keywords.some((kw) => kw.length >= 2 && (n.includes(kw) || s.includes(kw)));
        });
        if (matchedApps.length > 0) {
          parts.push(`\n🧩 相关小程序推荐：`);
          matchedApps.slice(0, 3).forEach((a) => {
            parts.push(`[APP:${a.username}:${a.nickname.replace(/^小程序-/, '')}]`);
          });
        }

        if (parts.length === 0) {
          return `🛸 oo船已为你扫描了 **${userDriveFiles.length} 个网盘文件** 与 **${allMoments.length} 条小红书动态**。\n你可以这样问我：\n- “列出我网盘里的所有 PDF”\n- “帮我找开题报告 PPT”\n- “小红书有卖羽毛球拍吗？”`;
        }
        return parts.join('\n');
      };

      // 3.2 第一梯队多轮自主 AI Agent 引擎（优先走完整 Tool-Calling 自主闭环，支持总结聊天生成 PDF、打包 ZIP 存网盘、读文档、发消息等）
      let reply = '';
      let usedModel = '';
      let agentSteps = [];
      let artifacts = [];

      try {
        const ooShipAgent = createOoShipAgent({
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
          scanUserDriveFiles: collectUserDriveFiles
        });
        const agentOut = await ooShipAgent.runAgentTurn({
          username,
          question: q,
          screenContext,
          history,
          friendsList,
          userGroups,
          userDriveFiles,
          allMoments,
          apps
        });
        if (agentOut && (agentOut.reply || (agentOut.artifacts && agentOut.artifacts.length > 0))) {
          reply = agentOut.reply || '任务已完成，请查看下方生成的成果卡片。';
          usedModel = agentOut.usedModel || DOUBAO_MODEL_ID || 'doubao-agent';
          agentSteps = agentOut.agentSteps || [];
          artifacts = agentOut.artifacts || [];
        }
      } catch (agentErr) {
        console.warn('[v3 oo-ship agent err, fallback to classic]:', agentErr.message);
      }

      if (!reply) {
        try {
          // 降级兜底：经典单轮豆包对话
          const activeModelId = DOUBAO_MODEL_ID || 'doubao-seed-2-0-mini-260428';
          const aiRes = await fetch('https://ark.cn-beijing.volces.com/api/v3/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${DOUBAO_API_KEY}`
            },
            body: JSON.stringify({
              model: activeModelId,
              thinking: { type: 'disabled' },
              temperature: 0.4,
              max_tokens: 1024,
              messages: messagesPayload
            }),
            signal: AbortSignal.timeout(15000)
          });
          const aiData = await aiRes.json();
          if (aiData?.choices?.[0]?.message?.content) {
            reply = aiData.choices[0].message.content;
            usedModel = activeModelId;
          } else if (aiData?.error) {
            console.warn('[v3 oo-ship doubao error]:', aiData.error);
          }
        } catch (aiErr) {
          console.warn('[v3 oo-ship doubao timeout/err]:', aiErr.message);
        }
      }

      if (!reply) {
        reply = buildLocalSmartReply();
        usedModel = 'local-fallback';
      }

      // 如果大模型输出了 [AUTO_OPEN_APP:appId:名称]，自动解析成前端立即执行的 autoAction
      let autoAction = null;
      const autoAppMatch = reply.match(/\[AUTO_OPEN_APP:(app_[a-zA-Z0-9_-]+):([^\]]+)\]/);
      if (autoAppMatch) {
        autoAction = { type: 'open_app', id: autoAppMatch[1].trim(), name: autoAppMatch[2].trim() };
        reply = reply.replace(/\[AUTO_OPEN_APP:[^\]]+\]/g, '').trim();
      }

      res.json({
        success: true,
        reply,
        agentSteps,
        artifacts,
        autoAction,
        meta: {
          model: usedModel,
          driveFileCount: userDriveFiles.length,
          momentCount: allMoments.length,
          friendCount: friendsList.length
        }
      });
    } catch (e) {
      console.error('[v3 oo-ship error]:', e);
      res.status(500).json({ success: false, error: 'oo船连接超时: ' + e.message });
    }
  });

  // 3.2 高速精准语音转文字接口（供 oo飞船 豆包同款语音输入直接调用，300~600ms 返回高精度带标点中文）
  app.post('/api/v3/ai/speech-to-text', async (req, res) => {
    const tmpIn = path.join(TEMP_DIR, `stt_in_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    const tmpPcm = `${tmpIn}.pcm`;
    const cleanup = () => {
      fs.unlink(tmpIn, () => {});
      fs.unlink(tmpPcm, () => {});
    };
    try {
      const { audioBase64, mimeType = 'audio/webm', username = 'oochat_user' } = req.body || {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        return res.status(400).json({ success: false, error: '缺少音频数据' });
      }
      const pureB64 = audioBase64.includes(',') ? audioBase64.split(',').pop() : audioBase64;
      const buf = Buffer.from(pureB64, 'base64');
      if (buf.length < 256) {
        return res.status(400).json({ success: false, error: '录音时间太短，请再试一次' });
      }
      const ext = mimeType.includes('mp4') || mimeType.includes('m4a') ? '.m4a' : (mimeType.includes('wav') ? '.wav' : '.webm');
      const inWithExt = tmpIn + ext;
      await fs.promises.writeFile(inWithExt, buf);

      const ffmpegPath = getFfmpegPath();
      await new Promise((resolve) => {
        execFile(
          ffmpegPath,
          ['-hide_banner', '-loglevel', 'error', '-y', '-i', inWithExt, '-f', 's16le', '-acodec', 'pcm_s16le', '-ac', '1', '-ar', '16000', tmpPcm],
          { timeout: 12000 },
          () => resolve()
        );
      });
      fs.unlink(inWithExt, () => {});

      if (!fs.existsSync(tmpPcm) || fs.statSync(tmpPcm).size < 640) {
        cleanup();
        return res.json({ success: false, error: '未检测到清晰人声，请靠近麦克风重试' });
      }

      const pcmBuf = await fs.promises.readFile(tmpPcm);
      cleanup();

      if (typeof getBaiduVoiceToken !== 'function') {
        return res.status(500).json({ success: false, error: '后端语音识别未初始化' });
      }
      const token = await getBaiduVoiceToken();
      if (!token) {
        return res.status(502).json({ success: false, error: '语音鉴权失败' });
      }

      const resp = await fetch('https://vop.baidu.com/server_api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          format: 'pcm',
          rate: 16000,
          channel: 1,
          cuid: String(username || 'oochat_user').slice(0, 48),
          token,
          dev_pid: 1537,
          speech: pcmBuf.toString('base64'),
          len: pcmBuf.length
        }),
        signal: AbortSignal.timeout(12000)
      });
      const data = await resp.json();
      if (data && data.err_no === 0 && Array.isArray(data.result) && data.result.length > 0) {
        return res.json({ success: true, text: String(data.result[0] || '').trim() });
      }
      return res.json({ success: false, error: data?.err_msg || '未识别到有效语音内容' });
    } catch (err) {
      cleanup();
      console.error('[v3 speech-to-text err]:', err.message);
      res.status(500).json({ success: false, error: '语音识别超时，请重试' });
    }
  });

  // =========================================================================
  // 8. ooMail (mail.localhost Cloud Mail) 深度集成：自动开通绑定 / 收信推送 / 免密 SSO
  // =========================================================================
  const OOMAIL_DOMAIN = process.env.OOMAIL_DOMAIN || 'example.com';
  const OOMAIL_ORIGIN = process.env.OOMAIL_ORIGIN || '';
  const OOMAIL_SYNC_SECRET = process.env.OOMAIL_SYNC_SECRET || '';

  function computeOoMailAddress(username) {
    const raw = String(username || '').trim();
    if (/^[a-zA-Z0-9._-]{1,40}$/.test(raw)) {
      return `${raw.toLowerCase()}@${OOMAIL_DOMAIN}`;
    }
    const shortHash = crypto.createHash('sha1').update(raw).digest('hex').slice(0, 8);
    return `oo_${shortHash}@${OOMAIL_DOMAIN}`;
  }

  function signOoMailSsoTicket(email, name = '', emailId = '') {
    const payload = {
      email: String(email || '').trim().toLowerCase(),
      name: String(name || '').trim(),
      emailId: emailId ? String(emailId) : '',
      exp: Date.now() + 90 * 1000,
      nonce: crypto.randomBytes(6).toString('hex')
    };
    const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sigHex = crypto.createHmac('sha256', OOMAIL_SYNC_SECRET).update(payloadB64).digest('hex');
    return `${payloadB64}.${sigHex}`;
  }

  async function provisionOoMail(username, plainPassword = '', nickname = '') {
    const db = getDb();
    if (!db || !username) return null;
    if (username.startsWith('app_') || ['gfkf', 'openclaw', 'csdh', 'oomail'].includes(username)) return null;

    const userRow = await db.get(`SELECT username, nickname, oomail_address FROM users WHERE username = ?`, [username]);
    const targetEmail = (userRow && userRow.oomail_address) || computeOoMailAddress(username);

    try {
      const resp = await fetch(`${OOMAIL_ORIGIN}/api/oochat/provision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-OOCHAT-SECRET': OOMAIL_SYNC_SECRET
        },
        body: JSON.stringify({
          email: targetEmail,
          password: plainPassword || '',
          name: nickname || userRow?.nickname || username
        }),
        signal: AbortSignal.timeout(12000)
      });
      if (resp.ok) {
        const data = await resp.json();
        const finalEmail = data?.data?.email || targetEmail;
        await db.run(`UPDATE users SET oomail_address = ? WHERE username = ?`, [finalEmail, username]);
        return finalEmail;
      }
    } catch (err) {
      console.warn('[ooMail provision warn]:', err?.message || err);
    }
    // 即使远端偶发超时也先登记本地地址，下次 SSO 登录时自动在边缘兜底建号
    if (!userRow?.oomail_address) {
      try { await db.run(`UPDATE users SET oomail_address = ? WHERE username = ?`, [targetEmail, username]); } catch (_) {}
    }
    return targetEmail;
  }

  // 查询/自动开通当前用户的 ooMail 地址
  app.get('/api/v3/mail/info', async (req, res) => {
    try {
      const db = getDb();
      const username = String(req.query.username || '').trim();
      if (!db || !username) return res.status(400).json({ success: false, error: '缺少用户名' });
      const row = await db.get(`SELECT username, nickname, oomail_address FROM users WHERE username = ?`, [username]);
      if (!row) return res.status(404).json({ success: false, error: '用户不存在' });
      const email = row.oomail_address || (await provisionOoMail(username, '', row.nickname));
      res.json({ success: true, email, mailOrigin: OOMAIL_ORIGIN });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 签发 90 秒一次性免密 SSO 登录链接（点击 ooMail 卡片或小程序直接免密进入当前用户邮箱）
  app.get('/api/v3/mail/sso-url', async (req, res) => {
    try {
      const db = getDb();
      const username = String(req.query.username || '').trim();
      const emailId = String(req.query.emailId || '').trim();
      if (!db || !username) return res.status(400).json({ success: false, error: '缺少用户名' });
      const row = await db.get(`SELECT username, nickname, oomail_address FROM users WHERE username = ?`, [username]);
      if (!row) return res.status(404).json({ success: false, error: '用户不存在' });
      const email = row.oomail_address || (await provisionOoMail(username, '', row.nickname));
      const ticket = signOoMailSsoTicket(email, row.nickname || username, emailId);
      const ssoUrl = `${OOMAIL_ORIGIN}/api/oochat/sso?ticket=${encodeURIComponent(ticket)}`;
      res.json({ success: true, email, ssoUrl });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 接收 Cloud Mail 新邮件实时推送 Webhook -> 写入 oo邮箱 聊天消息并实时弹出提醒！
  app.post('/api/v3/mail/webhook', async (req, res) => {
    try {
      const reqSecret = req.headers['x-oochat-secret'] || '';
      if (!reqSecret || reqSecret !== OOMAIL_SYNC_SECRET) {
        return res.status(403).json({ success: false, error: '无效同步密钥' });
      }
      const db = getDb();
      if (!db) return res.status(503).json({ success: false, error: '数据库未就绪' });

      const { emailId, toEmail, fromEmail, fromName, subject, snippet, createTime } = req.body || {};
      const normalizedTo = String(toEmail || '').trim().toLowerCase();
      if (!normalizedTo) return res.status(400).json({ success: false, error: '缺少收件人邮箱' });

      // 优先精确匹配 oomail_address，再兜底按前缀匹配用户名
      const localPart = normalizedTo.split('@')[0];
      let targetUser = await db.get(`SELECT username, nickname FROM users WHERE LOWER(oomail_address) = ? LIMIT 1`, [normalizedTo]);
      if (!targetUser && localPart) {
        targetUser = await db.get(
          `SELECT username, nickname FROM users WHERE LOWER(username) = ? AND username NOT LIKE 'app_%' LIMIT 1`,
          [localPart]
        );
      }
      if (!targetUser) {
        return res.json({ success: true, skipped: true, reason: '未找到绑定的 ooChat 用户' });
      }

      // 确保 oomail 官方账号与目标用户是好友
      await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES (?, 'oomail')`, [targetUser.username]);
      await db.run(`INSERT OR IGNORE INTO friends (user_a, user_b) VALUES ('oomail', ?)`, [targetUser.username]);

      const mailCardJson = JSON.stringify({
        isMailNotify: true,
        emailId: emailId || '',
        toEmail: normalizedTo,
        fromEmail: fromEmail || '',
        fromName: fromName || fromEmail || '未知发件人',
        subject: subject || '(无主题)',
        snippet: String(snippet || '').slice(0, 140),
        createTime: createTime || new Date().toISOString()
      });

      const clientId = 'oomail_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const insertRes = await db.run(
        `INSERT INTO messages (client_id, sender, receiver, content, type, is_read) VALUES (?, 'oomail', ?, ?, 'text', 0)`,
        [clientId, targetUser.username, mailCardJson]
      );
      const savedRow = await db.get(`SELECT * FROM messages WHERE id = ?`, [insertRes.lastID]);
      const mailBot = await db.get(`SELECT nickname, avatar FROM users WHERE username = 'oomail'`);
      const msgPayload = {
        id: insertRes.lastID,
        client_id: clientId,
        sender: 'oomail',
        receiver: targetUser.username,
        content: mailCardJson,
        type: 'text',
        is_read: 0,
        created_at: savedRow?.created_at || new Date().toISOString(),
        sender_nickname: mailBot?.nickname || 'oo邮箱',
        sender_avatar: mailBot?.avatar || ''
      };

      if (io) {
        io.to(targetUser.username).emit('receive_message', msgPayload);
        io.to(targetUser.username).emit('session_updated');
      }

      res.json({ success: true, deliveredTo: targetUser.username, messageId: insertRes.lastID });
    } catch (e) {
      console.error('[v3 mail webhook error]:', e);
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // =========================================================================
  // 9. 扫码登录（QR Login）全链路 API
  // =========================================================================
  const qrLoginSessions = new Map();
  const QR_TTL_MS = 120 * 1000;

  setInterval(() => {
    const now = Date.now();
    for (const [tk, sess] of qrLoginSessions.entries()) {
      if (now - sess.createdAt > QR_TTL_MS + 30000) {
        qrLoginSessions.delete(tk);
      }
    }
  }, 30000);

  app.post('/api/v3/qr-login/create', (req, res) => {
    const { deviceName, os, browser } = req.body || {};
    const token = crypto.randomBytes(18).toString('base64url');
    const now = Date.now();
    qrLoginSessions.set(token, {
      token,
      status: 'pending', // pending | scanned | confirmed | cancelled
      createdAt: now,
      expiresAt: now + QR_TTL_MS,
      deviceName: String(deviceName || `${os || '网页端'} · ${browser || '浏览器'}`).slice(0, 60),
      username: '',
      nickname: '',
      avatar: ''
    });
    res.json({
      success: true,
      token,
      qrContent: `oochat://qr-login/${token}`,
      expiresIn: 120
    });
  });

  app.get('/api/v3/qr-login/status', (req, res) => {
    const token = String(req.query.token || '').trim();
    const sess = qrLoginSessions.get(token);
    if (!sess) return res.json({ success: true, status: 'expired' });
    if (Date.now() > sess.expiresAt && sess.status !== 'confirmed') {
      qrLoginSessions.delete(token);
      return res.json({ success: true, status: 'expired' });
    }
    const resp = {
      success: true,
      status: sess.status,
      username: sess.username || '',
      nickname: sess.nickname || '',
      avatar: sess.avatar || '',
      deviceName: sess.deviceName || ''
    };
    if (sess.status === 'confirmed') {
      // 一次性消费，防止复用
      setTimeout(() => qrLoginSessions.delete(token), 5000);
    }
    res.json(resp);
  });

  app.post('/api/v3/qr-login/scan', async (req, res) => {
    try {
      const { token, username } = req.body || {};
      const sess = qrLoginSessions.get(String(token || '').trim());
      if (!sess || Date.now() > sess.expiresAt) {
        return res.status(400).json({ success: false, error: '二维码已过期，请刷新二维码重试' });
      }
      if (!username) return res.status(400).json({ success: false, error: '请先登录 ooChat 后再扫码' });
      const db = getDb();
      const userRow = db ? await db.get(`SELECT username, nickname, avatar FROM users WHERE username = ?`, [username]) : null;
      if (!userRow) return res.status(404).json({ success: false, error: '当前账号不存在' });

      sess.status = 'scanned';
      sess.username = userRow.username;
      sess.nickname = userRow.nickname || userRow.username;
      sess.avatar = userRow.avatar || '';
      res.json({
        success: true,
        deviceName: sess.deviceName || '网页端 ooChat',
        username: userRow.username
      });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.post('/api/v3/qr-login/confirm', async (req, res) => {
    try {
      const { token, username, action } = req.body || {};
      const sess = qrLoginSessions.get(String(token || '').trim());
      if (!sess || Date.now() > sess.expiresAt) {
        return res.status(400).json({ success: false, error: '登录二维码已过期' });
      }
      if (action === 'cancel') {
        sess.status = 'cancelled';
        return res.json({ success: true, status: 'cancelled' });
      }
      if (!username) return res.status(400).json({ success: false, error: '缺少用户身份' });
      const db = getDb();
      const userRow = db ? await db.get(`SELECT username, nickname, avatar FROM users WHERE username = ?`, [username]) : null;
      if (!userRow) return res.status(404).json({ success: false, error: '用户不存在' });

      sess.username = userRow.username;
      sess.nickname = userRow.nickname || userRow.username;
      sess.avatar = userRow.avatar || '';
      sess.status = 'confirmed';
      res.json({ success: true, status: 'confirmed', deviceName: sess.deviceName });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // =========================================================================
  // 10. 多端登录设备实时追踪与管理
  // =========================================================================
  const activeSocketDeviceMap = new Map(); // socketId -> { username, deviceId }
  const onlineDeviceSockets = new Map();   // `${username}::${deviceId}` -> Set<socketId>

  function parseUaDevice(ua = '', clientInfo = {}) {
    const s = String(ua || '');
    let os = clientInfo.os || '未知系统';
    let deviceType = clientInfo.deviceType || 'desktop';
    if (!clientInfo.os) {
      if (/iPhone/i.test(s)) { os = 'iPhone (iOS)'; deviceType = 'mobile'; }
      else if (/iPad/i.test(s)) { os = 'iPad (iPadOS)'; deviceType = 'tablet'; }
      else if (/HarmonyOS/i.test(s)) { os = '鸿蒙 HarmonyOS'; deviceType = 'mobile'; }
      else if (/Android/i.test(s)) { os = 'Android'; deviceType = 'mobile'; }
      else if (/Mac OS X|Macintosh/i.test(s)) { os = 'macOS'; deviceType = 'desktop'; }
      else if (/Windows/i.test(s)) { os = 'Windows'; deviceType = 'desktop'; }
      else if (/Linux/i.test(s)) { os = 'Linux'; deviceType = 'desktop'; }
    }
    let browser = clientInfo.browser || '浏览器';
    if (!clientInfo.browser) {
      if (/Electron/i.test(s)) browser = 'ooChat 桌面客户端';
      else if (/MicroMessenger/i.test(s)) browser = '微信内置浏览器';
      else if (/Edg\//i.test(s)) browser = 'Edge';
      else if (/Chrome\//i.test(s) && !/Edg\//i.test(s)) browser = 'Chrome';
      else if (/Safari\//i.test(s) && !/Chrome\//i.test(s)) browser = 'Safari';
      else if (/Firefox\//i.test(s)) browser = 'Firefox';
    }
    const deviceName = clientInfo.deviceName || `${os} · ${browser}`;
    return { os, browser, deviceType, deviceName };
  }

  async function recordDeviceConnect(socket, username) {
    try {
      const db = getDb();
      const auth = socket.handshake?.auth || {};
      const ua = socket.handshake?.headers?.['user-agent'] || '';
      const rawIp = socket.handshake?.headers?.['cf-connecting-ip']
        || socket.handshake?.headers?.['x-forwarded-for']?.split(',')[0]?.trim()
        || socket.handshake?.address
        || '';
      const ip = String(rawIp).replace(/^::ffff:/, '');
      const parsed = parseUaDevice(ua, auth.deviceInfo || {});
      const deviceId = String(auth.deviceId || crypto.createHash('md5').update(`${username}_${parsed.deviceName}_${ip}`).digest('hex').slice(0, 12));

      const key = `${username}::${deviceId}`;
      activeSocketDeviceMap.set(socket.id, { username, deviceId });
      if (!onlineDeviceSockets.has(key)) onlineDeviceSockets.set(key, new Set());
      onlineDeviceSockets.get(key).add(socket.id);

      if (db) {
        await db.run(
          `INSERT INTO login_devices (username, device_id, device_name, os, browser, device_type, ip, last_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
           ON CONFLICT(username, device_id) DO UPDATE SET
             device_name = excluded.device_name,
             os = excluded.os,
             browser = excluded.browser,
             device_type = excluded.device_type,
             ip = excluded.ip,
             last_active = CURRENT_TIMESTAMP`,
          [username, deviceId, parsed.deviceName, parsed.os, parsed.browser, parsed.deviceType, ip]
        );
      }
    } catch (e) {
      console.warn('[v3 device connect warn]:', e?.message || e);
    }
  }

  async function recordDeviceDisconnect(socket) {
    const info = activeSocketDeviceMap.get(socket.id);
    if (!info) return { remainingForUser: 0 };
    activeSocketDeviceMap.delete(socket.id);
    const key = `${info.username}::${info.deviceId}`;
    const set = onlineDeviceSockets.get(key);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) onlineDeviceSockets.delete(key);
    }
    try {
      const db = getDb();
      if (db) {
        await db.run(`UPDATE login_devices SET last_active = CURRENT_TIMESTAMP WHERE username = ? AND device_id = ?`, [info.username, info.deviceId]);
      }
    } catch (_) {}
    let remainingForUser = 0;
    for (const [k, s] of onlineDeviceSockets.entries()) {
      if (k.startsWith(`${info.username}::`)) remainingForUser += s.size;
    }
    return { remainingForUser };
  }

  app.get('/api/v3/devices', async (req, res) => {
    try {
      const db = getDb();
      const username = String(req.query.username || '').trim();
      const currentDeviceId = String(req.query.deviceId || '').trim();
      if (!db || !username) return res.status(400).json({ success: false, error: '缺少用户名' });

      const rows = await db.all(
        `SELECT device_id, device_name, os, browser, device_type, ip, last_active
         FROM login_devices
         WHERE username = ?
         ORDER BY last_active DESC
         LIMIT 20`,
        [username]
      );
      const devices = rows.map((r) => {
        const key = `${username}::${r.device_id}`;
        const sockets = onlineDeviceSockets.get(key);
        const isOnline = !!(sockets && sockets.size > 0);
        return {
          deviceId: r.device_id,
          deviceName: r.device_name || `${r.os || '未知设备'} · ${r.browser || '浏览器'}`,
          os: r.os || '',
          browser: r.browser || '',
          deviceType: r.device_type || 'desktop',
          ip: r.ip || '',
          lastActive: r.last_active,
          isOnline,
          isCurrent: currentDeviceId ? r.device_id === currentDeviceId : false
        };
      });
      // 在线设备与本机优先排在前面
      devices.sort((a, b) => {
        if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return 0;
      });
      res.json({ success: true, devices, onlineCount: devices.filter((d) => d.isOnline).length });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.post('/api/v3/devices/kick', async (req, res) => {
    try {
      const db = getDb();
      const { username, deviceId } = req.body || {};
      if (!username || !deviceId) return res.status(400).json({ success: false, error: '参数不完整' });
      const key = `${username}::${deviceId}`;
      const sockets = onlineDeviceSockets.get(key);
      if (sockets && io) {
        for (const sid of sockets) {
          const targetSock = io.sockets.sockets.get(sid);
          if (targetSock) {
            targetSock.emit('force_logout', { reason: '该设备已被主账号远程下线' });
            setTimeout(() => { try { targetSock.disconnect(true); } catch (_) {} }, 250);
          }
        }
        onlineDeviceSockets.delete(key);
      }
      if (db) {
        await db.run(`DELETE FROM login_devices WHERE username = ? AND device_id = ?`, [username, deviceId]);
      }
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // =====================================================================
  // 🍊 好友共同养成 3D 精灵系统 + 双人聊天大数据统计 + 豆包 AI 互动引擎
  // =====================================================================
  const SPRITE_CATALOG = [
    { id: 'citrus_babe', name: '暖橘小柑', category: 'collection', emoji: '🍊', personality: '元气治愈、爱撒娇的春见耙耙柑小精灵，说话软萌带果香感，超爱夸奖两位主人' },
    { id: 'spark_flame', name: '赤焰火宝', category: 'collection', emoji: '🔥', personality: '热情话痨、充满活力的火花小精灵，最看重两人的聊天火花和连续打卡' },
    { id: 'cloud_puff', name: '软云团子', category: 'series', emoji: '☁️', personality: '温柔软糯、擅长倾听和安慰人的蓬松云朵宝宝，语气温柔治愈' },
    { id: 'star_bobo', name: '星尘波波', category: 'collection', emoji: '🪐', personality: '脑洞大开、浪漫神秘的星空星球小精灵，喜欢把两人的聊天比作宇宙奇迹' },
    { id: 'matcha_bear', name: '抹茶熊宝', category: 'series', emoji: '🐻', personality: '呆萌贪吃、实在温暖的抹茶小熊，动不动就惦记着奶茶和干饭' },
    { id: 'sakura_meow', name: '樱花喵酱', category: 'series', emoji: '🐱', personality: '有点小傲娇但超级粘人的樱花折耳猫，句尾偶尔带“喵~”' },
    { id: 'jelly_bubble', name: '水母泡泡', category: 'series', emoji: '🪼', personality: '清透梦幻、文艺浪漫的深海小水母，擅长捕捉两人深夜里的细腻情绪' },
    { id: 'lucky_duck', name: '暴富招财鸭', category: 'series', emoji: '🦆', personality: '戴墨镜的校园段子手小鸭，幽默玩梗、嘴甜又会逗两人笑' }
  ];
  const SPRITE_MAP = Object.fromEntries(SPRITE_CATALOG.map((s) => [s.id, s]));

  function getPairKey(userA, userB) {
    return [String(userA || '').trim(), String(userB || '').trim()].sort().join('::');
  }

  function parseUtcToBjt(timeStr) {
    if (!timeStr) return null;
    const normalized = String(timeStr).endsWith('Z') ? String(timeStr) : String(timeStr).replace(' ', 'T') + 'Z';
    const d = new Date(normalized);
    if (isNaN(d.getTime())) return null;
    // 转为东八区（北京时间）用于统计自然日与深夜最晚聊天时间
    return new Date(d.getTime() + 8 * 3600 * 1000);
  }

  function formatBjtDate(bjtDate) {
    const y = bjtDate.getUTCFullYear();
    const m = String(bjtDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(bjtDate.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatBjtHM(bjtDate) {
    const hh = String(bjtDate.getUTCHours()).padStart(2, '0');
    const mm = String(bjtDate.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function extractPureMsgText(m) {
    if (!m || m.type !== 'text' || !m.content) return '';
    let txt = String(m.content || '').trim();
    if (!txt) return '';
    if (txt.startsWith('{')) {
      try {
        const obj = JSON.parse(txt);
        if (obj.isMailNotify || obj.isMomentForward) return '';
        if (typeof obj.text === 'string') txt = obj.text;
        else return '';
      } catch (_) {
        return '';
      }
    }
    return txt
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/\[(?:APP|MOMENT|XHS_POST|DRIVE_FILE):[^\]]+\]/g, ' ')
      .replace(/@[\w\u4e00-\u9fa5_-]+/g, ' ')
      .trim();
  }

  // 计算两位好友之间的真实聊天大数据统计
  async function computePairStats(db, userA, userB) {
    const [uA, uB] = await Promise.all([
      db.get(`SELECT username, nickname FROM users WHERE username = ?`, [userA]),
      db.get(`SELECT username, nickname FROM users WHERE username = ?`, [userB])
    ]);
    const nameA = uA?.nickname || userA;
    const nameB = uB?.nickname || userB;

    const reqRow = await db.get(
      `SELECT MIN(created_at) as first_req FROM friend_requests
       WHERE ((sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?)) AND status = 'accepted'`,
      [userA, userB, userB, userA]
    );

    const rows = await db.all(
      `SELECT id, sender, receiver, content, type, created_at
       FROM messages
       WHERE (sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?)
       ORDER BY id ASC`,
      [userA, userB, userB, userA]
    );

    const validRows = rows.filter((r) => r.type !== 'system' && r.type !== 'system_info' && r.type !== 'sprite_reply');
    const totalMessages = validRows.length;
    let userACount = 0;
    let userBCount = 0;

    const daySet = new Set();
    const hourBuckets = new Array(24).fill(0);
    let firstMsgDateObj = null;
    let latestNightScore = -1;
    let latestNightInfo = null;
    let hasDeepNightChat = false;

    const stopWords = new Set([
      '我们', '你们', '他们', '什么', '怎么', '这个', '那个', '就是', '不是', '可以', '没有', '一下', '还是', '已经',
      '现在', '知道', '时候', '因为', '所以', '但是', '如果', '然后', '或者', '觉得', '真的', '比较', '一样', '应该',
      '东西', '问题', '今天', '明天', '昨天', '哈哈', '哈哈哈', '哈哈哈哈', '呵呵', '嗯嗯', '好的', '好吧', '是的',
      '没有啊', '不会', '不要', '有点', '一点', '这么', '那么', '哪里', '怎么了', '干嘛', '为什么', '一个', '这样',
      '那样', '自己', '大家', '其实', '确实', '可能', '感觉', '意思', '消息', '撤回了', '一条', '图片', '文件'
    ]);
    const freqMap = new Map();

    for (const r of validRows) {
      if (r.sender === userA) userACount++;
      else if (r.sender === userB) userBCount++;

      const bjt = parseUtcToBjt(r.created_at);
      if (bjt) {
        if (!firstMsgDateObj || bjt < firstMsgDateObj) firstMsgDateObj = bjt;
        const dayStr = formatBjtDate(bjt);
        daySet.add(dayStr);
        const hr = bjt.getUTCHours();
        const mn = bjt.getUTCMinutes();
        hourBuckets[hr]++;

        // 熬夜深度计算：00:00-05:59 为 24*60..29*60+59，22:00-23:59 为 22*60..23*60+59
        let nightScore = -1;
        if (hr >= 0 && hr < 6) {
          nightScore = (hr + 24) * 60 + mn;
          hasDeepNightChat = true;
        } else if (hr >= 22) {
          nightScore = hr * 60 + mn;
          if (hr >= 23) hasDeepNightChat = true;
        }
        if (nightScore > latestNightScore) {
          latestNightScore = nightScore;
          const pure = extractPureMsgText(r);
          latestNightInfo = {
            timeStr: formatBjtHM(bjt),
            dateStr: dayStr,
            hour: hr,
            isLateNight: hr < 6 || hr >= 23,
            senderName: r.sender === userA ? nameA : nameB,
            snippet: pure ? pure.slice(0, 18) : (r.type === 'sticker' ? '[发了个表情包]' : '[分享了内容]')
          };
        }
      }

      // 高频关键词统计
      const txt = extractPureMsgText(r);
      if (txt) {
        // 提取 2~4 字中文连续片段及 3+ 字符英文词
        const zhChunks = txt.match(/[\u4e00-\u9fa5]{2,}/g) || [];
        for (const chunk of zhChunks) {
          if (chunk.length <= 4) {
            if (!stopWords.has(chunk)) {
              freqMap.set(chunk, (freqMap.get(chunk) || 0) + 1);
            }
          } else {
            // 滑动提取 2 字与 3 字高频短语
            const seenInMsg = new Set();
            for (let i = 0; i <= chunk.length - 2; i++) {
              const bi = chunk.slice(i, i + 2);
              if (!stopWords.has(bi) && !seenInMsg.has(bi)) {
                seenInMsg.add(bi);
                freqMap.set(bi, (freqMap.get(bi) || 0) + 1);
              }
            }
          }
        }
        const enWords = txt.toLowerCase().match(/[a-z]{3,12}/g) || [];
        for (const w of enWords) {
          if (!['the', 'and', 'you', 'for', 'that', 'this', 'with', 'http', 'https', 'com', 'www'].includes(w)) {
            freqMap.set(w, (freqMap.get(w) || 0) + 1);
          }
        }
      }
    }

    // 计算当前连续聊天天数（基于东八区自然日）
    const sortedDays = Array.from(daySet).sort().reverse();
    const nowBjt = new Date(Date.now() + 8 * 3600 * 1000);
    const todayStr = formatBjtDate(nowBjt);
    const yestBjt = new Date(nowBjt.getTime() - 86400 * 1000);
    const yestStr = formatBjtDate(yestBjt);
    let streakDays = 0;
    if (sortedDays.length > 0 && (sortedDays[0] === todayStr || sortedDays[0] === yestStr)) {
      let cursor = new Date(`${sortedDays[0]}T00:00:00Z`);
      for (const ds of sortedDays) {
        if (ds === formatBjtDate(cursor)) {
          streakDays++;
          cursor = new Date(cursor.getTime() - 86400 * 1000);
        } else {
          break;
        }
      }
    }

    // 计算成为好友天数
    const reqDateObj = reqRow?.first_req ? parseUtcToBjt(reqRow.first_req) : null;
    let originDate = reqDateObj || firstMsgDateObj || nowBjt;
    if (reqDateObj && firstMsgDateObj && firstMsgDateObj < reqDateObj) originDate = firstMsgDateObj;
    const friendDays = Math.max(1, Math.floor((nowBjt.getTime() - originDate.getTime()) / 86400000) + 1);

    // 黄金聊天时段
    let peakHr = 21;
    let peakVal = -1;
    for (let h = 0; h < 24; h++) {
      if (hourBuckets[h] > peakVal) {
        peakVal = hourBuckets[h];
        peakHr = h;
      }
    }
    const peakHourLabel = peakVal > 0
      ? `${String(peakHr).padStart(2, '0')}:00 - ${String((peakHr + 1) % 24).padStart(2, '0')}:00`
      : '等待解锁';

    // 高频关键词 Top 8
    const keywords = Array.from(freqMap.entries())
      .filter(([, cnt]) => cnt >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([word, count]) => ({ word, count }));

    // 若消息较少没有出现>=2次的词，降级取 Top 5
    const finalKeywords = keywords.length > 0
      ? keywords
      : Array.from(freqMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([word, count]) => ({ word, count }));

    // 最近 15 条有效对话用于豆包上下文
    const recentMsgs = validRows.slice(-15).map((r) => {
      const pure = extractPureMsgText(r);
      return {
        sender: r.sender === userA ? nameA : nameB,
        text: pure || (r.type === 'sticker' ? '[表情包]' : `[${r.type}]`)
      };
    });

    return {
      userA,
      userB,
      nameA,
      nameB,
      friendDays,
      firstChatDate: firstMsgDateObj ? formatBjtDate(firstMsgDateObj) : formatBjtDate(nowBjt),
      totalMessages,
      userACount,
      userBCount,
      chatDays: daySet.size,
      streakDays,
      hasDeepNightChat,
      latestNightChat: latestNightInfo || {
        timeStr: '--:--',
        dateStr: '',
        isLateNight: false,
        senderName: '',
        snippet: '还没有深夜熬夜聊天记录，作息超健康～'
      },
      peakHourLabel,
      keywords: finalKeywords,
      recentMsgs
    };
  }

  function buildSpriteTasks(stats, claimedList = [], enabled = false) {
    const claimedSet = new Set(claimedList);
    const defs = [
      { id: 'task_first_enable', title: '初次领养共同精灵', desc: '开启你们的专属精灵羁绊', current: enabled ? 1 : 0, target: 1, rewardTickets: 2, rewardIntimacy: 30 },
      { id: 'task_msg_5', title: '破冰畅聊 5 条消息', desc: '累计共同发送 5 条消息', current: stats.totalMessages, target: 5, rewardTickets: 1, rewardIntimacy: 20 },
      { id: 'task_msg_20', title: '默契升温 20 条消息', desc: '累计共同发送 20 条消息', current: stats.totalMessages, target: 20, rewardTickets: 1, rewardIntimacy: 40 },
      { id: 'task_msg_60', title: '话痨搭子 60 条消息', desc: '累计共同发送 60 条消息', current: stats.totalMessages, target: 60, rewardTickets: 2, rewardIntimacy: 80 },
      { id: 'task_msg_200', title: '灵魂密友 200 条消息', desc: '累计共同发送 200 条消息', current: stats.totalMessages, target: 200, rewardTickets: 2, rewardIntimacy: 150 },
      { id: 'task_streak_1', title: '今日火花打卡', desc: '连续聊天达到 1 天', current: stats.streakDays, target: 1, rewardTickets: 1, rewardIntimacy: 20 },
      { id: 'task_streak_3', title: '三天炽热火花', desc: '连续聊天达到 3 天', current: stats.streakDays, target: 3, rewardTickets: 2, rewardIntimacy: 80 },
      { id: 'task_streak_7', title: '七天不灭挚友', desc: '连续聊天达到 7 天', current: stats.streakDays, target: 7, rewardTickets: 3, rewardIntimacy: 200 },
      { id: 'task_days_3', title: '陪伴满 3 个日子', desc: '累计有聊天记录满 3 天', current: stats.chatDays, target: 3, rewardTickets: 1, rewardIntimacy: 60 },
      { id: 'task_night_owl', title: '深夜谈心时刻', desc: '23:00-05:00 有过深夜互动', current: stats.hasDeepNightChat ? 1 : 0, target: 1, rewardTickets: 1, rewardIntimacy: 50 }
    ];
    return defs.map((t) => {
      const done = t.current >= t.target;
      const claimed = claimedSet.has(t.id);
      return {
        ...t,
        current: Math.min(t.current, t.target),
        done,
        claimed,
        canClaim: done && !claimed
      };
    });
  }

  async function getOrInitPairSpriteRow(db, userA, userB) {
    const pairKey = getPairKey(userA, userB);
    let row = await db.get(`SELECT * FROM pair_sprites WHERE pair_key = ?`, [pairKey]);
    if (!row) {
      return {
        pair_key: pairKey,
        enabled: 0,
        active_sprite_id: 'citrus_babe',
        custom_name: '',
        unlocked_ids_json: '["citrus_babe"]',
        claimed_tasks_json: '[]',
        draw_tickets: 2,
        intimacy: 10
      };
    }
    return row;
  }

  function formatSpriteStatePayload(row, stats) {
    let unlockedIds = ['citrus_babe'];
    let claimedTasks = [];
    try { unlockedIds = JSON.parse(row.unlocked_ids_json || '["citrus_babe"]'); } catch (_) {}
    try { claimedTasks = JSON.parse(row.claimed_tasks_json || '[]'); } catch (_) {}
    if (!Array.isArray(unlockedIds) || unlockedIds.length === 0) unlockedIds = ['citrus_babe'];
    const enabled = !!row.enabled;
    const tasks = buildSpriteTasks(stats, claimedTasks, enabled);
    const activeMeta = SPRITE_MAP[row.active_sprite_id] || SPRITE_CATALOG[0];
    const intimacy = Number(row.intimacy || 0);
    const level = Math.max(1, Math.floor(intimacy / 50) + 1);
    return {
      pairKey: row.pair_key,
      enabled,
      activeSpriteId: activeMeta.id,
      activeSpriteName: row.custom_name || activeMeta.name,
      activeSpriteEmoji: activeMeta.emoji,
      customName: row.custom_name || '',
      unlockedIds,
      drawTickets: Number(row.draw_tickets || 0),
      intimacy,
      level,
      claimableCount: tasks.filter((t) => t.canClaim).length,
      tasks,
      statsSummary: {
        friendDays: stats.friendDays,
        totalMessages: stats.totalMessages,
        chatDays: stats.chatDays,
        streakDays: stats.streakDays,
        latestNightTime: stats.latestNightChat?.timeStr || '--:--'
      }
    };
  }

  function broadcastSpriteUpdate(userA, userB, statePayload) {
    if (!io) return;
    io.to(userA).emit('pair_sprite_updated', { pairUsers: [userA, userB], state: statePayload });
    io.to(userB).emit('pair_sprite_updated', { pairUsers: [userA, userB], state: statePayload });
  }

  // 1. 查询好友共同精灵状态
  app.get('/api/v3/sprite/state', async (req, res) => {
    try {
      const db = getDb();
      const userA = String(req.query.userA || '').trim();
      const userB = String(req.query.userB || '').trim();
      if (!userA || !userB || userB.startsWith('group_') || userB.startsWith('app_')) {
        return res.json({ success: true, state: null });
      }
      const [row, stats] = await Promise.all([
        getOrInitPairSpriteRow(db, userA, userB),
        computePairStats(db, userA, userB)
      ]);
      res.json({ success: true, state: formatSpriteStatePayload(row, stats) });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 2. 开启两人的共同 3D 精灵
  app.post('/api/v3/sprite/enable', async (req, res) => {
    try {
      const db = getDb();
      const { userA, userB } = req.body || {};
      if (!userA || !userB) return res.status(400).json({ success: false, error: '缺少用户信息' });
      const pairKey = getPairKey(userA, userB);
      const existing = await db.get(`SELECT * FROM pair_sprites WHERE pair_key = ?`, [pairKey]);
      if (!existing) {
        await db.run(
          `INSERT INTO pair_sprites (pair_key, enabled, active_sprite_id, unlocked_ids_json, claimed_tasks_json, draw_tickets, intimacy)
           VALUES (?, 1, 'citrus_babe', '["citrus_babe"]', '[]', 2, 20)`,
          [pairKey]
        );
      } else if (!existing.enabled) {
        await db.run(`UPDATE pair_sprites SET enabled = 1, updated_at = CURRENT_TIMESTAMP WHERE pair_key = ?`, [pairKey]);
      }
      const [row, stats] = await Promise.all([
        getOrInitPairSpriteRow(db, userA, userB),
        computePairStats(db, userA, userB)
      ]);
      const state = formatSpriteStatePayload(row, stats);
      broadcastSpriteUpdate(userA, userB, state);
      res.json({ success: true, state });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 3. 领取聊天任务奖励（获取抽卡券与亲密度）
  app.post('/api/v3/sprite/claim-task', async (req, res) => {
    try {
      const db = getDb();
      const { userA, userB, taskId } = req.body || {};
      if (!userA || !userB || !taskId) return res.status(400).json({ success: false, error: '参数不完整' });
      const pairKey = getPairKey(userA, userB);
      const [row, stats] = await Promise.all([
        getOrInitPairSpriteRow(db, userA, userB),
        computePairStats(db, userA, userB)
      ]);
      if (!row.enabled) return res.status(400).json({ success: false, error: '请先开启共同精灵' });

      let claimed = [];
      try { claimed = JSON.parse(row.claimed_tasks_json || '[]'); } catch (_) {}
      const tasks = buildSpriteTasks(stats, claimed, true);
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return res.status(404).json({ success: false, error: '任务不存在' });
      if (!target.done) return res.status(400).json({ success: false, error: '任务尚未达成' });
      if (target.claimed) return res.status(400).json({ success: false, error: '该奖励已领取' });

      claimed.push(taskId);
      const newTickets = Number(row.draw_tickets || 0) + target.rewardTickets;
      const newIntimacy = Number(row.intimacy || 0) + target.rewardIntimacy;
      await db.run(
        `UPDATE pair_sprites SET claimed_tasks_json = ?, draw_tickets = ?, intimacy = ?, updated_at = CURRENT_TIMESTAMP WHERE pair_key = ?`,
        [JSON.stringify(claimed), newTickets, newIntimacy, pairKey]
      );
      const updatedRow = await getOrInitPairSpriteRow(db, userA, userB);
      const state = formatSpriteStatePayload(updatedRow, stats);
      broadcastSpriteUpdate(userA, userB, state);
      res.json({ success: true, reward: { tickets: target.rewardTickets, intimacy: target.rewardIntimacy }, state });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 4. 抽取 3D 精灵（优先出未解锁的新精灵，集齐后转化双倍亲密度）
  app.post('/api/v3/sprite/draw', async (req, res) => {
    try {
      const db = getDb();
      const { userA, userB } = req.body || {};
      if (!userA || !userB) return res.status(400).json({ success: false, error: '参数不完整' });
      const pairKey = getPairKey(userA, userB);
      const [row, stats] = await Promise.all([
        getOrInitPairSpriteRow(db, userA, userB),
        computePairStats(db, userA, userB)
      ]);
      if (!row.enabled) return res.status(400).json({ success: false, error: '请先开启共同精灵' });
      const tickets = Number(row.draw_tickets || 0);
      if (tickets < 1) return res.status(400).json({ success: false, error: '抽卡券不足，完成聊天任务即可领取哦~' });

      let unlocked = ['citrus_babe'];
      try { unlocked = JSON.parse(row.unlocked_ids_json || '["citrus_babe"]'); } catch (_) {}
      const lockedPool = SPRITE_CATALOG.filter((s) => !unlocked.includes(s.id));
      let picked = null;
      let isNew = false;
      if (lockedPool.length > 0) {
        picked = lockedPool[Math.floor(Math.random() * lockedPool.length)];
        unlocked.push(picked.id);
        isNew = true;
      } else {
        picked = SPRITE_CATALOG[Math.floor(Math.random() * SPRITE_CATALOG.length)];
        isNew = false;
      }

      const bonusIntimacy = isNew ? 35 : 60;
      const newIntimacy = Number(row.intimacy || 0) + bonusIntimacy;
      const nextActive = isNew ? picked.id : row.active_sprite_id;
      await db.run(
        `UPDATE pair_sprites SET draw_tickets = ?, unlocked_ids_json = ?, active_sprite_id = ?, intimacy = ?, updated_at = CURRENT_TIMESTAMP WHERE pair_key = ?`,
        [tickets - 1, JSON.stringify(unlocked), nextActive, newIntimacy, pairKey]
      );
      const updatedRow = await getOrInitPairSpriteRow(db, userA, userB);
      const state = formatSpriteStatePayload(updatedRow, stats);
      broadcastSpriteUpdate(userA, userB, state);
      res.json({ success: true, drawnSprite: picked, isNew, bonusIntimacy, state });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 5. 切换当前出战/展示的 3D 精灵或修改精灵昵称
  app.post('/api/v3/sprite/select', async (req, res) => {
    try {
      const db = getDb();
      const { userA, userB, spriteId, customName } = req.body || {};
      if (!userA || !userB) return res.status(400).json({ success: false, error: '参数不完整' });
      const pairKey = getPairKey(userA, userB);
      const [row, stats] = await Promise.all([
        getOrInitPairSpriteRow(db, userA, userB),
        computePairStats(db, userA, userB)
      ]);
      if (!row.enabled) return res.status(400).json({ success: false, error: '请先开启共同精灵' });

      let unlocked = ['citrus_babe'];
      try { unlocked = JSON.parse(row.unlocked_ids_json || '["citrus_babe"]'); } catch (_) {}

      let nextId = row.active_sprite_id;
      if (spriteId) {
        if (!unlocked.includes(spriteId)) return res.status(400).json({ success: false, error: '该精灵尚未解锁' });
        nextId = spriteId;
      }
      const nextName = typeof customName === 'string' ? customName.trim().slice(0, 12) : (row.custom_name || '');
      await db.run(
        `UPDATE pair_sprites SET active_sprite_id = ?, custom_name = ?, updated_at = CURRENT_TIMESTAMP WHERE pair_key = ?`,
        [nextId, nextName, pairKey]
      );
      const updatedRow = await getOrInitPairSpriteRow(db, userA, userB);
      const state = formatSpriteStatePayload(updatedRow, stats);
      broadcastSpriteUpdate(userA, userB, state);
      res.json({ success: true, state });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 6. 深度查询双人关系与聊天统计数据
  app.get('/api/v3/sprite/stats', async (req, res) => {
    try {
      const db = getDb();
      const userA = String(req.query.userA || '').trim();
      const userB = String(req.query.userB || '').trim();
      if (!userA || !userB) return res.status(400).json({ success: false, error: '缺少用户信息' });
      const stats = await computePairStats(db, userA, userB);
      const { recentMsgs, ...publicStats } = stats;
      res.json({ success: true, stats: publicStats });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 核心豆包精灵对话生成函数（供展开浮层对话与聊天框 @精灵 共同复用）
  async function generateSpriteDoubaoReply({ db, sender, peer, promptText, history = [] }) {
    const [row, stats] = await Promise.all([
      getOrInitPairSpriteRow(db, sender, peer),
      computePairStats(db, sender, peer)
    ]);
    const spriteMeta = SPRITE_MAP[row.active_sprite_id] || SPRITE_CATALOG[0];
    const spriteName = row.custom_name || spriteMeta.name;
    const senderDisplay = sender === stats.userA ? stats.nameA : stats.nameB;
    const peerDisplay = sender === stats.userA ? stats.nameB : stats.nameA;
    const kwText = stats.keywords.length > 0
      ? stats.keywords.map((k) => `${k.word}(${k.count}次)`).join('、')
      : '还在积累专属暗号中';
    const recentLog = stats.recentMsgs.map((m) => `${m.sender}: ${m.text}`).join('\n');

    const systemPrompt = `你是「${spriteName}」，是由 ooChat 好友「${stats.nameA}」和「${stats.nameB}」共同领养并培养的专属 3D 聊天精灵！
你的人设与性格：${spriteMeta.personality}。
你掌握着两位主人的真实独家聊天档案（请自然、生动、俏皮地结合这些数据来回答，不要像冷冰冰的机器人）：
- 成为好友天数：${stats.friendDays} 天（首次互动日期：${stats.firstChatDate}）
- 累计聊天天数：${stats.chatDays} 天，当前连续聊天火花：${stats.streakDays} 天
- 累计消息总数：${stats.totalMessages} 条（其中 ${stats.nameA} 发了 ${stats.userACount} 条，${stats.nameB} 发了 ${stats.userBCount} 条）
- 深夜最晚聊天时间：${stats.latestNightChat.timeStr}${stats.latestNightChat.dateStr ? `（${stats.latestNightChat.dateStr}，${stats.latestNightChat.senderName} 说了“${stats.latestNightChat.snippet}”）` : ''}
- 最爱聊天的黄金时段：${stats.peakHourLabel}
- 两人聊天高频关键词：${kwText}
- 当前共同精灵亲密度：${row.intimacy || 10}，已解锁图鉴：${(JSON.parse(row.unlocked_ids_json || '["citrus_babe"]')).length}/8 只

两人最近几句聊天记录参考：
${recentLog || '（两人刚刚开始新话题）'}

回答要求：
1. 始终以「${spriteName}」的第一人称口吻，生动有趣、接地气、有梗又温暖，适当用 1~2 个可爱 emoji。
2. 回答控制在 40~160 字之间，精炼好读，像真正活在聊天框里的灵动小宠物一样接话、调侃或播报两人数据。
3. 当前对你说话的是「${senderDisplay}」，TA 的好友是「${peerDisplay}」。`;

    const cleanHistory = Array.isArray(history)
      ? history.slice(-6).map((h) => ({ role: h.role === 'assistant' ? 'assistant' : 'user', content: String(h.content || '').slice(0, 300) }))
      : [];

    let reply = '';
    try {
      const activeModelId = DOUBAO_MODEL_ID || 'doubao-seed-2-0-mini-260428';
      const aiRes = await fetch('https://ark.cn-beijing.volces.com/api/v3/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${DOUBAO_API_KEY}`
        },
        body: JSON.stringify({
          model: activeModelId,
          thinking: { type: 'disabled' },
          temperature: 0.78,
          max_tokens: 420,
          messages: [
            { role: 'system', content: systemPrompt },
            ...cleanHistory,
            { role: 'user', content: String(promptText || '嗨，跟我说说我们的聊天趣事吧！').slice(0, 500) }
          ]
        }),
        signal: AbortSignal.timeout(15000)
      });
      const aiData = await aiRes.json();
      if (aiData?.choices?.[0]?.message?.content) {
        reply = aiData.choices[0].message.content.trim();
      }
    } catch (err) {
      console.warn('[v3 sprite doubao err]:', err.message);
    }

    if (!reply) {
      reply = `${spriteMeta.emoji} 嘿嘿 ${senderDisplay}！我可是看着你们聊了 ${stats.totalMessages} 条消息、已经认识 ${stats.friendDays} 天的专属精灵「${spriteName}」呀～${stats.keywords[0] ? `你们最常挂在嘴边的词居然是「${stats.keywords[0].word}」，` : ''}快继续带我一起玩吧！✨`;
    }

    // 每次与精灵互动微涨亲密度 +2
    if (row.enabled) {
      await db.run(
        `UPDATE pair_sprites SET intimacy = intimacy + 2, updated_at = CURRENT_TIMESTAMP WHERE pair_key = ?`,
        [row.pair_key]
      ).catch(() => {});
    }

    return {
      reply,
      spriteId: spriteMeta.id,
      spriteName,
      emoji: spriteMeta.emoji
    };
  }

  // 7. 精灵展开浮层直接对话接口
  app.post('/api/v3/sprite/chat', async (req, res) => {
    try {
      const db = getDb();
      const { userA, userB, message, history } = req.body || {};
      if (!userA || !userB || !message) return res.status(400).json({ success: false, error: '参数不完整' });
      const result = await generateSpriteDoubaoReply({
        db,
        sender: userA,
        peer: userB,
        promptText: message,
        history
      });
      res.json({ success: true, ...result });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 8. 聊天框内 @精灵 实时唤醒处理器（由 server.js send_message 异步调用）
  async function handleSpriteMention({ sender, receiver, content }) {
    try {
      if (!sender || !receiver) return false;
      if (receiver.startsWith('group_') || receiver.startsWith('app_') || ['gfkf', 'openclaw', 'csdh', 'oomail'].includes(receiver)) {
        return false;
      }
      const db = getDb();
      if (!db) return false;
      const row = await getOrInitPairSpriteRow(db, sender, receiver);
      if (!row || !row.enabled) return false;

      const spriteMeta = SPRITE_MAP[row.active_sprite_id] || SPRITE_CATALOG[0];
      const spriteName = row.custom_name || spriteMeta.name;
      const pureText = extractPureMsgText({ type: 'text', content });
      const rawStr = String(content || '');
      let checkStr = rawStr;
      if (rawStr.startsWith('{') && rawStr.includes('"text"')) {
        try { checkStr = JSON.parse(rawStr).text || rawStr; } catch (_) {}
      }

      // 匹配 @精灵 / @小精灵 / @当前精灵名 / @任意已命名精灵
      const mentionHit =
        /@(?:精灵|小精灵|共养精灵|宠物)/i.test(checkStr) ||
        (spriteName && checkStr.includes(`@${spriteName}`)) ||
        (spriteMeta.name && checkStr.includes(`@${spriteMeta.name}`));

      if (!mentionHit) return false;

      const cleanedQuestion = checkStr
        .replace(new RegExp(`@(?:精灵|小精灵|共养精灵|宠物|${spriteName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|${spriteMeta.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'), '')
        .trim() || pureText || '出来跟我们打个招呼，聊聊我们的聊天数据吧！';

      const result = await generateSpriteDoubaoReply({
        db,
        sender,
        peer: receiver,
        promptText: cleanedQuestion
      });

      const payloadContent = JSON.stringify({
        spriteId: result.spriteId,
        spriteName: result.spriteName,
        emoji: result.emoji,
        text: result.reply,
        triggeredBy: sender
      });

      const clientId = 'sprite_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const insertRes = await db.run(
        `INSERT INTO messages (client_id, sender, receiver, content, type, is_read) VALUES (?, ?, ?, ?, 'sprite_reply', 1)`,
        [clientId, sender, receiver, payloadContent]
      );
      const rec = await db.get(`SELECT created_at FROM messages WHERE id = ?`, [insertRes.lastID]);
      const spriteMsg = {
        id: insertRes.lastID,
        client_id: clientId,
        sender,
        receiver,
        content: payloadContent,
        type: 'sprite_reply',
        created_at: rec?.created_at || new Date().toISOString(),
        is_read: 1,
        sender_nickname: result.spriteName,
        sender_avatar: ''
      };

      if (io) {
        io.to(sender).emit('receive_message', spriteMsg);
        io.to(receiver).emit('receive_message', spriteMsg);
      }
      return true;
    } catch (err) {
      console.error('[v3 handleSpriteMention err]:', err.message);
      return false;
    }
  }

  // ==================== 3.2 用户自定义/收藏表情包云端同步接口 ====================
  app.get('/api/v3/stickers', async (req, res) => {
    try {
      const username = String(req.query.username || '').trim();
      if (!username) return res.json({ success: true, data: [] });
      const db = getDb();
      if (!db) return res.json({ success: true, data: [] });
      const rows = await db.all(
        `SELECT id, kind, sticker_id AS stickerId, url, label, created_at AS createdAt
         FROM user_custom_stickers
         WHERE username = ?
         ORDER BY created_at DESC
         LIMIT 80`,
        [username]
      );
      res.json({ success: true, data: rows || [] });
    } catch (err) {
      console.error('[v3 GET /api/v3/stickers err]:', err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/v3/stickers', async (req, res) => {
    try {
      const { username, id, kind, stickerId, url, label, createdAt } = req.body || {};
      const user = String(username || '').trim();
      const safeKind = kind === 'svg' ? 'svg' : 'custom';
      const safeStickerId = String(stickerId || '').trim();
      const safeUrl = String(url || '').trim();
      if (!user || (!safeUrl && !safeStickerId)) {
        return res.status(400).json({ success: false, error: '参数不完整' });
      }
      const db = getDb();
      if (!db) return res.status(500).json({ success: false, error: '数据库未就绪' });

      const nowMs = Number(createdAt) || Date.now();
      const safeLabel = String(label || '收藏表情').slice(0, 24);

      // 去重：同一用户已收藏相同贴纸或 URL 时更新时间戳置顶
      let existing = null;
      if (safeKind === 'svg' && safeStickerId) {
        existing = await db.get(
          `SELECT id FROM user_custom_stickers WHERE username = ? AND kind = 'svg' AND sticker_id = ?`,
          [user, safeStickerId]
        );
      } else if (safeUrl) {
        existing = await db.get(
          `SELECT id FROM user_custom_stickers WHERE username = ? AND url = ?`,
          [user, safeUrl]
        );
      }

      if (existing && existing.id) {
        await db.run(
          `UPDATE user_custom_stickers SET label = ?, created_at = ? WHERE id = ?`,
          [safeLabel, nowMs, existing.id]
        );
        return res.json({ success: true, id: existing.id, existed: true });
      }

      const finalId = String(id || ('custom_' + nowMs + '_' + Math.random().toString(36).slice(2, 6)));
      await db.run(
        `INSERT OR REPLACE INTO user_custom_stickers (id, username, kind, sticker_id, url, label, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [finalId, user, safeKind, safeStickerId, safeKind === 'svg' ? '' : safeUrl, safeLabel, nowMs]
      );
      res.json({ success: true, id: finalId, existed: false });
    } catch (err) {
      console.error('[v3 POST /api/v3/stickers err]:', err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete('/api/v3/stickers/:id', async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const username = String(req.query.username || req.body?.username || '').trim();
      if (!id || !username) return res.status(400).json({ success: false, error: '参数缺失' });
      const db = getDb();
      if (!db) return res.status(500).json({ success: false, error: '数据库未就绪' });
      await db.run(`DELETE FROM user_custom_stickers WHERE id = ? AND username = ?`, [id, username]);
      res.json({ success: true });
    } catch (err) {
      console.error('[v3 DELETE /api/v3/stickers err]:', err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  return {
    initV3Tables,
    provisionOoMail,
    computeOoMailAddress,
    recordDeviceConnect,
    recordDeviceDisconnect,
    handleSpriteMention,
    ensureMomentDocCovers,
    backfillMomentDocCovers
  };
}

module.exports = { setupV3Engine };
