import * as THREE from 'three';

/**
 * 网页版 3D 图片贴图可靠性增强：
 * 1. 开启 THREE.Cache，避免重复切房时重复请求网络图片
 * 2. 在图片加载完成前使用暖奶油色占位图（彻底消除 WebGL 默认 1x1 纯黑纹理）
 * 3. 网络抖动/超时自动重试最多 3 次，加载成功后自动刷新纹理
 * 4. 内存级复用已解码完成的 Image，再次进房 0ms 秒出图
 */

let installed = false;
const decodedImageCache = new Map();
let placeholderCanvas = null;

function getPlaceholderCanvas() {
  if (placeholderCanvas) return placeholderCanvas;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f6ebd2';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#e2cfa3';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 56, 56);
    ctx.fillStyle = '#c8b07b';
    ctx.beginPath();
    ctx.arc(32, 32, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  placeholderCanvas = c;
  return c;
}

function normalizeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  try {
    return new URL(rawUrl, window.location.href).href;
  } catch {
    return rawUrl;
  }
}

export function installSafeTextureLoader() {
  if (installed) return;
  installed = true;

  THREE.Cache.enabled = true;

  THREE.TextureLoader.prototype.load = function safeLoad(url, onLoad, onProgress, onError) {
    const tex = new THREE.Texture();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;

    const absUrl = normalizeUrl(url);
    const cachedImg = decodedImageCache.get(absUrl);

    if (cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0) {
      tex.image = cachedImg;
      tex.needsUpdate = true;
      if (typeof onLoad === 'function') {
        queueMicrotask(() => onLoad(tex));
      }
      return tex;
    }

    // 未加载完前先给暖奶油色占位画布，绝不显示纯黑
    tex.image = getPlaceholderCanvas();
    tex.needsUpdate = true;

    let attempt = 0;
    const maxRetries = 3;

    const tryFetchImage = () => {
      const img = new Image();
      img.decoding = 'async';
      if (this.crossOrigin) {
        img.crossOrigin = this.crossOrigin;
      }

      img.onload = () => {
        if (img.naturalWidth > 0) {
          decodedImageCache.set(absUrl, img);
          tex.image = img;
          tex.needsUpdate = true;
          if (typeof onLoad === 'function') onLoad(tex);
        } else {
          handleFailure(new Error('Empty image'));
        }
      };

      const handleFailure = (err) => {
        attempt += 1;
        if (attempt <= maxRetries) {
          const delay = attempt * 900;
          setTimeout(tryFetchImage, delay);
        } else if (typeof onError === 'function') {
          onError(err);
        }
      };

      img.onerror = handleFailure;

      // 重试时附加轻量 query 绕过可能卡死的半截连接
      const sep = absUrl.includes('?') ? '&' : '?';
      img.src = attempt === 0 ? absUrl : `${absUrl}${sep}r=${attempt}`;
    };

    tryFetchImage();
    return tex;
  };
}
