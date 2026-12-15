import { ref, computed } from 'vue';
import { fastUploadFile } from '../utils/fastUpload';
import { getApiBase } from '../utils/endpoint';

export function useMediaUpload(socket, ALIST_BASE_PATH, currentUser, showToast) {
  const uploadTasks = ref([]);

  const isMediaProcessing = computed(() => {
    return uploadTasks.value.some((t) => !t.finalUrl && !t.failed);
  });

  const uploadStatusText = computed(() => {
    if (!isMediaProcessing.value) return '发布';
    const processingTasks = uploadTasks.value.filter((t) => !t.finalUrl && !t.failed);
    if (processingTasks.length === 0) return '发布';
    const minProgress = Math.min(...processingTasks.map((t) => t.progress));
    const activeSpeed = processingTasks.find((t) => t.speedText)?.speedText || '';
    return minProgress < 96
      ? `极速上传 ${minProgress}%${activeSpeed ? ' · ' + activeSpeed : ''}`
      : '封装完成中...';
  });

  // 为上传的视频自动抽取清晰首帧（跳过开头 0.25s 黑帧）并生成 JPEG 封面图
  const extractVideoCoverBlob = (videoFile, maxWidth = 720) => {
    return new Promise((resolve) => {
      try {
        const video = document.createElement('video');
        const objUrl = URL.createObjectURL(videoFile);
        let settled = false;
        const finish = (blob) => {
          if (settled) return;
          settled = true;
          try { video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(objUrl); } catch (_) {}
          resolve(blob || null);
        };
        const timer = setTimeout(() => finish(null), 5000);
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.crossOrigin = 'anonymous';
        video.src = objUrl;

        const captureFrame = () => {
          try {
            const vw = video.videoWidth || 0;
            const vh = video.videoHeight || 0;
            if (!vw || !vh) return finish(null);
            let w = vw;
            let h = vh;
            if (w > maxWidth) {
              h = Math.round((h * maxWidth) / w);
              w = maxWidth;
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, w, h);
            canvas.toBlob((blob) => {
              clearTimeout(timer);
              finish(blob);
            }, 'image/jpeg', 0.82);
          } catch (_) {
            clearTimeout(timer);
            finish(null);
          }
        };

        video.addEventListener('loadeddata', () => {
          const targetTime = video.duration && isFinite(video.duration) ? Math.min(0.25, Math.max(0, video.duration * 0.1)) : 0;
          if (targetTime > 0.02) {
            video.addEventListener('seeked', captureFrame, { once: true });
            try { video.currentTime = targetTime; } catch (_) { captureFrame(); }
          } else {
            captureFrame();
          }
        }, { once: true });
        video.addEventListener('error', () => { clearTimeout(timer); finish(null); }, { once: true });
      } catch (_) {
        resolve(null);
      }
    });
  };

  // 为上传的 PDF 自动在浏览器本地渲染第 1 页作为高清封面图
  const extractPdfCoverBlob = async (pdfFile, maxWidth = 720) => {
    try {
      const [arrayBuffer, pdfjsLib, workerMod] = await Promise.all([
        pdfFile.arrayBuffer(),
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url')
      ]);
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default || workerMod;
      const loadingTask = pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/cmaps/',
        cMapPacked: true
      });
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);
      const unscaled = page.getViewport({ scale: 1 });
      const scale = Math.min(2, maxWidth / Math.max(unscaled.width, 1));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      try { pdf.destroy(); } catch (_) {}
      return await new Promise((resolve) => canvas.toBlob((blob) => resolve(blob || null), 'image/jpeg', 0.84));
    } catch (_) {
      return null;
    }
  };

  const uploadToBackend = async (task) => {
    try {
      const userVal = typeof currentUser === 'string' ? currentUser : (currentUser?.value || localStorage.getItem('wechat_username') || 'Guest');
      // 如果是视频或 PDF，并行抽取清晰首帧并快速上传作为自动封面
      let coverPromise = Promise.resolve('');
      if (task.isVideo) {
        coverPromise = (async () => {
          try {
            const coverBlob = await extractVideoCoverBlob(task.file);
            if (!coverBlob) return '';
            const coverFile = new File([coverBlob], `cover_${Date.now()}.jpg`, { type: 'image/jpeg' });
            const coverRes = await fastUploadFile(coverFile, { username: userVal, target: 'discover' });
            return (coverRes && coverRes.success && coverRes.url) ? coverRes.url : '';
          } catch (_) {
            return '';
          }
        })();
      } else if (task.isDoc && task.ext === 'PDF') {
        coverPromise = (async () => {
          try {
            const coverBlob = await extractPdfCoverBlob(task.file);
            if (!coverBlob) return '';
            try { task.coverPreviewUrl = URL.createObjectURL(coverBlob); } catch (_) {}
            const coverFile = new File([coverBlob], `doc_cover_${Date.now()}.jpg`, { type: 'image/jpeg' });
            const coverRes = await fastUploadFile(coverFile, { username: userVal, target: 'discover' });
            return (coverRes && coverRes.success && coverRes.url) ? coverRes.url : '';
          } catch (_) {
            return '';
          }
        })();
      }

      const [res, extractedCoverUrl] = await Promise.all([
        fastUploadFile(task.file, {
          username: userVal,
          target: 'discover',
          onProgress: (pct, speedText) => {
            task.progress = pct;
            task.speedText = speedText;
          }
        }),
        coverPromise
      ]);

      if (res && res.success && res.url) {
        task.progress = 100;
        const bestCover = extractedCoverUrl || res.coverUrl || '';
        task.coverUrl = bestCover;
        task.hlsUrl = res.hlsUrl || '';
        task.instant = !!res.instant;
        // 对于 Word / PPT / Excel 等文档，如果客户端未预生成封面，直接绑定服务端首帧封面预览图
        if (task.isDoc && !task.coverPreviewUrl) {
          task.coverPreviewUrl = bestCover
            ? bestCover
            : `${getApiBase()}/api/v3/doc/cover?url=${encodeURIComponent(res.url)}`;
        }
        // 将自动抽取的封面图通过 #cover= 无损挂载到视频或文档 URL（HTTP 请求自动忽略 hash，不影响播放与扩展名）
        if ((task.isVideo || task.isDoc) && bestCover && !res.url.includes('#cover=')) {
          task.finalUrl = `${res.url}#cover=${encodeURIComponent(bestCover)}`;
        } else {
          task.finalUrl = res.url;
        }
      } else {
        throw new Error(res?.error || '上传失败');
      }
    } catch (err) {
      task.progress = 0;
      task.failed = true;
      showToast('上传失败: ' + (err?.message || '网络异常'));
    }
  };

  const handleMediaSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      if (uploadTasks.value.length >= 9) break;
      const fileId = 'mom_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
      const isImg = file.type.startsWith('image/');
      const isVid = file.type.startsWith('video/');
      const isDocFile = /\.(pdf|ppt|pptx|doc|docx|xls|xlsx|txt|md)$/i.test(file.name);
      const ext = (file.name.split('.').pop() || 'FILE').toUpperCase();

      let processedFile = file;
      // 仅对 > 300KB 的普通图片做轻量压缩（GIF 保留动效不压缩），小图直接秒传
      if (isImg && file.type !== 'image/gif' && file.size > 300 * 1024) {
        const compressedBlob = await compressImageToBlob(file);
        if (compressedBlob && compressedBlob.size < file.size) {
          processedFile = new File([compressedBlob], file.name, { type: compressedBlob.type || 'image/jpeg' });
        }
      }

      const rawTask = {
        id: fileId,
        name: file.name,
        url: (isImg || isVid) ? URL.createObjectURL(processedFile) : '',
        coverPreviewUrl: '',
        isVideo: isVid,
        isDoc: isDocFile,
        ext,
        progress: 0,
        speedText: '',
        failed: false,
        file: processedFile
      };

      uploadTasks.value.push(rawTask);
      const reactiveTask = uploadTasks.value[uploadTasks.value.length - 1];
      uploadToBackend(reactiveTask);
    }
    if (e.target) e.target.value = '';
  };

  const removeUploadTask = (idx) => {
    uploadTasks.value.splice(idx, 1);
  };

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

  return {
    uploadTasks,
    isMediaProcessing,
    uploadStatusText,
    handleMediaSelect,
    removeUploadTask
  };
}
