import { getApiBase, isLocalDirect, probeFastestEndpoint } from './endpoint';

// 可选边缘直传地址（开源默认留空，100% 走本机后端原生直传）
const EDGE_R2_UPLOAD_BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_EDGE_R2_UPLOAD_BASE) || '';

/**
 * 计算文件极速抽样指纹（耗时 < 8ms），用于 0 字节秒传校验
 */
export async function computeFastHash(file) {
  const size = file.size || 0;
  const sliceSize = 256 * 1024;
  let sampleBuffer;

  if (size <= sliceSize * 3) {
    sampleBuffer = await file.arrayBuffer();
  } else {
    const head = await file.slice(0, sliceSize).arrayBuffer();
    const midStart = Math.floor(size / 2) - Math.floor(sliceSize / 2);
    const mid = await file.slice(midStart, midStart + sliceSize).arrayBuffer();
    const tail = await file.slice(size - sliceSize, size).arrayBuffer();

    const meta = new TextEncoder().encode(`|${size}|`);
    const combined = new Uint8Array(head.byteLength + mid.byteLength + tail.byteLength + meta.byteLength);
    combined.set(new Uint8Array(head), 0);
    combined.set(new Uint8Array(mid), head.byteLength);
    combined.set(new Uint8Array(tail), head.byteLength + mid.byteLength);
    combined.set(meta, head.byteLength + mid.byteLength + tail.byteLength);
    sampleBuffer = combined.buffer;
  }

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', sampleBuffer);
    const arr = Array.from(new Uint8Array(digest));
    return arr.map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
  }
  return `f_${size}_${file.lastModified || Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * 格式化上传速率文本
 */
export function formatSpeed(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec <= 0) return '';
  if (bytesPerSec >= 1024 * 1024) return `${(bytesPerSec / 1024 / 1024).toFixed(1)} MB/s`;
  return `${Math.round(bytesPerSec / 1024)} KB/s`;
}

function getFileExt(name) {
  const idx = String(name || '').lastIndexOf('.');
  return idx > 0 ? name.slice(idx).toLowerCase().replace(/[^a-z0-9.]/g, '') : '';
}

/**
 * 通道 A：Cloudflare R2 APAC 亚太边缘直传引擎（绕开家宽隧道瓶颈，支持单流与原生 Multipart 并发）
 */
async function uploadViaCloudflareR2Edge(file, { fileHash, fileName, totalSize, startTime, emitSafeProgress }) {
  const ext = getFileExt(fileName);
  const r2Key = `cas/${fileHash}${ext}`;

  // 1. 边缘 R2 秒传检查
  try {
    const existsRes = await fetch(`${EDGE_R2_UPLOAD_BASE}/exists?key=${encodeURIComponent(r2Key)}`);
    const existsData = await existsRes.json();
    if (existsData && existsData.exists && existsData.url) {
      emitSafeProgress(98, '边缘秒传');
      return { url: existsData.url, key: r2Key, instant: true };
    }
  } catch (_) {}

  // 2. <= 6MB：单次 HTTP/3 QUIC 流式直写 R2 桶（> 6MB 自动走 4 路并发原生 Multipart 叠加速度）
  const SINGLE_PUT_LIMIT = 6 * 1024 * 1024;
  if (totalSize <= SINGLE_PUT_LIMIT) {
    const putData = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', `${EDGE_R2_UPLOAD_BASE}/put?key=${encodeURIComponent(r2Key)}`, true);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      if (file.type) xhr.setRequestHeader('X-Content-Type', file.type);
      xhr.timeout = 90000;

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable) {
          const elapsed = Math.max((performance.now() - startTime) / 1000, 0.05);
          const speed = formatSpeed(evt.loaded / elapsed);
          const pct = Math.min(92, Math.round((evt.loaded / evt.total) * 92));
          emitSafeProgress(pct, speed);
        }
      };
      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300 && data.success && data.url) {
            resolve(data);
          } else {
            reject(new Error(data?.error || `R2状态 ${xhr.status}`));
          }
        } catch (e) {
          reject(new Error('R2 响应解析异常'));
        }
      };
      xhr.onerror = () => reject(new Error('R2 网络异常'));
      xhr.ontimeout = () => reject(new Error('R2 上传超时'));
      xhr.send(file);
    });
    return { url: putData.url, key: r2Key, instant: false };
  }

  // 3. > 20MB 大视频/大文件：原生 R2 Multipart（6MB 分片 + 4 路并发直写亚太边缘！）
  const PART_SIZE = 6 * 1024 * 1024;
  const totalParts = Math.ceil(totalSize / PART_SIZE);
  const createRes = await fetch(`${EDGE_R2_UPLOAD_BASE}/mpu/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: r2Key, contentType: file.type || '' })
  });
  const createData = await createRes.json();
  if (!createData || !createData.success || !createData.uploadId) {
    throw new Error('R2 创建分片任务失败');
  }
  const uploadId = createData.uploadId;
  const partLoaded = new Array(totalParts).fill(0);
  const uploadedParts = new Array(totalParts);
  let nextIdx = 0;

  const updateMpuProgress = () => {
    const sum = partLoaded.reduce((a, b) => a + b, 0);
    const elapsed = Math.max((performance.now() - startTime) / 1000, 0.05);
    emitSafeProgress(Math.min(94, Math.round((sum / totalSize) * 94)), formatSpeed(sum / elapsed));
  };

  const uploadPart = async (idx, attempt = 1) => {
    const start = idx * PART_SIZE;
    const end = Math.min(start + PART_SIZE, totalSize);
    const blob = file.slice(start, end);
    const partNumber = idx + 1;
    try {
      const resData = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(
          'PUT',
          `${EDGE_R2_UPLOAD_BASE}/mpu/part?key=${encodeURIComponent(r2Key)}&uploadId=${encodeURIComponent(uploadId)}&partNumber=${partNumber}`,
          true
        );
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.timeout = 90000;
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            partLoaded[idx] = Math.min(end - start, evt.loaded);
            updateMpuProgress();
          }
        };
        xhr.onload = () => {
          try {
            const d = JSON.parse(xhr.responseText);
            if (xhr.status >= 200 && xhr.status < 300 && d.success && d.etag) {
              partLoaded[idx] = end - start;
              updateMpuProgress();
              resolve({ partNumber: d.partNumber, etag: d.etag });
            } else {
              reject(new Error(`R2分片${partNumber}失败`));
            }
          } catch (_) {
            reject(new Error(`R2分片${partNumber}解析失败`));
          }
        };
        xhr.onerror = () => reject(new Error(`R2分片${partNumber}网络错`));
        xhr.ontimeout = () => reject(new Error(`R2分片${partNumber}超时`));
        xhr.send(blob);
      });
      uploadedParts[idx] = resData;
    } catch (e) {
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 350 * attempt));
        return uploadPart(idx, attempt + 1);
      }
      throw e;
    }
  };

  const workers = Array.from({ length: Math.min(4, totalParts) }, async () => {
    while (true) {
      const myIdx = nextIdx++;
      if (myIdx >= totalParts) break;
      await uploadPart(myIdx);
    }
  });
  await Promise.all(workers);

  emitSafeProgress(96, '边缘合并中...');
  const compRes = await fetch(`${EDGE_R2_UPLOAD_BASE}/mpu/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: r2Key, uploadId, parts: uploadedParts })
  });
  const compData = await compRes.json();
  if (!compData || !compData.success || !compData.url) {
    throw new Error(compData?.error || 'R2 合并失败');
  }
  return { url: compData.url, key: r2Key, instant: false };
}

/**
 * ooChat 3.0 旗舰极速上传引擎（3.2 边缘 R2 直传版）
 * 1. 秒传校验 -> 命中 0ms 返回
 * 2. 非本机直连时，默认优先直传 Cloudflare R2 APAC 亚太边缘（绕过 80KB/s 隧道，实测直冲 5~30MB/s！）
 * 3. 若处于本机直连或 R2 偶发异常，无缝回退 6 路并发高吞吐分片上传
 */
export async function fastUploadFile(file, options = {}) {
  const {
    username = localStorage.getItem('wechat_username') || 'Guest',
    target = 'chat',
    driveDir = '',
    onProgress = () => {}
  } = options;

  await probeFastestEndpoint();
  const baseUrl = getApiBase();
  const fileName = file.name || `file_${Date.now()}`;
  const totalSize = file.size || 0;
  const startTime = performance.now();

  let maxReportedPct = 0;
  const emitSafeProgress = (pct, speedText) => {
    const clamped = Math.max(maxReportedPct, Math.min(99, Math.round(pct)));
    maxReportedPct = clamped;
    onProgress(clamped, speedText);
  };

  emitSafeProgress(2, '校验秒传...');
  const fileHash = await computeFastHash(file);

  // 1. 服务端秒传检测
  try {
    const checkRes = await fetch(`${baseUrl}/api/v3/upload/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hash: fileHash, size: totalSize, fileName, username, target, driveDir })
    });
    const checkData = await checkRes.json();
    if (checkData && checkData.hit) {
      onProgress(100, '极速秒传');
      return { ...checkData, success: true, instant: true, fileName, fileSize: totalSize };
    }
  } catch (_) {}

  // 2. 公网环境优先走 Cloudflare R2 亚太边缘直传（彻底摆脱 80KB/s 隧道限制！）
  if (!isLocalDirect.value) {
    try {
      const r2Result = await uploadViaCloudflareR2Edge(file, {
        fileHash,
        fileName,
        totalSize,
        startTime,
        emitSafeProgress
      });
      emitSafeProgress(98, '同步索引...');
      // 仅发 200 字节 JSON 向 3.0 后端注册元数据（不阻塞等待回源下载）
      try {
        const regRes = await fetch(`${baseUrl}/api/v3/upload/register-r2`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            r2Url: r2Result.url,
            r2Key: r2Result.key,
            fileHash,
            fileName,
            fileSize: totalSize,
            username,
            target,
            driveDir
          })
        });
        const regData = await regRes.json();
        if (regData && regData.success) {
          onProgress(100, r2Result.instant ? '极速秒传' : '完成');
          return regData;
        }
      } catch (_) {}

      onProgress(100, '完成');
      return {
        success: true,
        url: r2Result.url,
        storedUrl: r2Result.url,
        thumbUrl: r2Result.url,
        fileName,
        fileSize: totalSize
      };
    } catch (edgeErr) {
      console.warn('[ooChat 3.0] R2 边缘直传异常，自动切换备用通道:', edgeErr?.message);
    }
  }

  // 3. 本机直连或兜底备用：小文件直传 / 大文件 6 路并发分片
  const DIRECT_THRESHOLD = 2 * 1024 * 1024;
  if (totalSize <= DIRECT_THRESHOLD) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${baseUrl}/api/v3/upload/direct`, true);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(fileName));
      xhr.setRequestHeader('X-File-Hash', fileHash);
      xhr.setRequestHeader('X-Username', encodeURIComponent(username));
      xhr.setRequestHeader('X-Target', target);
      xhr.setRequestHeader('X-Drive-Dir', encodeURIComponent(driveDir || ''));
      xhr.timeout = 60000;

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable) {
          const elapsed = Math.max((performance.now() - startTime) / 1000, 0.05);
          emitSafeProgress(Math.min(88, Math.round((evt.loaded / evt.total) * 88)), formatSpeed(evt.loaded / elapsed));
        }
      };
      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300 && data.success) {
            onProgress(100, '完成');
            resolve(data);
          } else {
            reject(new Error(data.error || `上传失败(${xhr.status})`));
          }
        } catch (err) {
          reject(new Error('服务器响应解析异常'));
        }
      };
      xhr.onerror = () => reject(new Error('网络异常，直传失败'));
      xhr.ontimeout = () => reject(new Error('上传超时，请重试'));
      xhr.send(file);
    });
  }

  const CHUNK_SIZE = 512 * 1024;
  const totalChunks = Math.ceil(totalSize / CHUNK_SIZE);
  const uploadId = `u3_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const chunkSendBytes = new Array(totalChunks).fill(0);
  const chunkAckBytes = new Array(totalChunks).fill(0);
  let nextIdx = 0;

  const updateTotalProgress = () => {
    let weightedSum = 0;
    let ackedSum = 0;
    for (let i = 0; i < totalChunks; i++) {
      weightedSum += chunkSendBytes[i] * 0.75 + chunkAckBytes[i] * 0.25;
      ackedSum += chunkAckBytes[i];
    }
    const elapsed = Math.max((performance.now() - startTime) / 1000, 0.1);
    emitSafeProgress(Math.min(96, Math.round((weightedSum / Math.max(totalSize, 1)) * 96)), formatSpeed((ackedSum || weightedSum) / elapsed));
  };

  const uploadSingleChunk = async (idx, attempt = 1) => {
    const start = idx * CHUNK_SIZE;
    const end = Math.min(start + CHUNK_SIZE, totalSize);
    const sliceLen = end - start;
    const blob = file.slice(start, end);

    try {
      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${baseUrl}/api/v3/upload/chunk`, true);
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.setRequestHeader('X-Upload-Id', uploadId);
        xhr.setRequestHeader('X-Chunk-Index', String(idx));
        xhr.timeout = 60000;

        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            chunkSendBytes[idx] = Math.min(sliceLen, evt.loaded);
            updateTotalProgress();
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            chunkSendBytes[idx] = sliceLen;
            chunkAckBytes[idx] = sliceLen;
            updateTotalProgress();
            resolve();
          } else {
            reject(new Error(`分片 ${idx} 状态 ${xhr.status}`));
          }
        };
        xhr.onerror = () => reject(new Error(`分片 ${idx} 网络错误`));
        xhr.ontimeout = () => reject(new Error(`分片 ${idx} 超时`));
        xhr.send(blob);
      });
    } catch (err) {
      if (attempt < 4) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
        return uploadSingleChunk(idx, attempt + 1);
      }
      throw err;
    }
  };

  const CONCURRENCY = Math.min(6, totalChunks);
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (true) {
      const myIdx = nextIdx++;
      if (myIdx >= totalChunks) break;
      await uploadSingleChunk(myIdx);
    }
  });
  await Promise.all(workers);

  emitSafeProgress(97, '快速合并中...');
  const mergeRes = await fetch(`${baseUrl}/api/v3/upload/merge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uploadId,
      fileName,
      totalChunks,
      fileHash,
      fileSize: totalSize,
      username,
      target,
      driveDir
    })
  });
  const mergeData = await mergeRes.json();
  if (!mergeData || !mergeData.success) {
    throw new Error(mergeData?.error || '文件合并失败');
  }
  onProgress(100, '完成');
  return mergeData;
}
