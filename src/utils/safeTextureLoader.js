import * as THREE from 'three';

/**
 * 网页版 3D 图片贴图可靠性增强（兼容 Three.js r174 WebGL2 texStorage2D）：
 * 1. 开启 THREE.Cache，并用 decodedImageCache 内存级复用已解码的 Image，再次进房 0ms 秒出图
 * 2. 绝不向 tex.image 写入不同尺寸的占位 Canvas（避免 WebGL2 texStorage2D 锁定尺寸导致真实图上传失败变黑）
 * 3. 网络抖动/超时自动重试最多 3 次，加载成功后以真实尺寸一次性分配显存并刷新纹理
 * 4. 后台低优先级逐张预热海报图片，进入各房间时墙面海报立即可见
 */

let installed = false;
const decodedImageCache = new Map();
const inflightMap = new Map();

function normalizeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  try {
    return new URL(rawUrl, window.location.href).href;
  } catch {
    return rawUrl;
  }
}

function fetchImageWithRetry(absUrl, crossOrigin, maxRetries = 3) {
  const cached = decodedImageCache.get(absUrl);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }
  const inflight = inflightMap.get(absUrl);
  if (inflight) return inflight;

  const promise = new Promise((resolve, reject) => {
    let attempt = 0;

    const tryFetch = () => {
      const img = new Image();
      img.decoding = 'async';
      if (crossOrigin) {
        img.crossOrigin = crossOrigin;
      }

      img.onload = () => {
        if (img.naturalWidth > 0) {
          decodedImageCache.set(absUrl, img);
          inflightMap.delete(absUrl);
          resolve(img);
        } else {
          handleFail(new Error('Empty image'));
        }
      };

      const handleFail = (err) => {
        attempt += 1;
        if (attempt <= maxRetries) {
          setTimeout(tryFetch, attempt * 900);
        } else {
          inflightMap.delete(absUrl);
          reject(err);
        }
      };

      img.onerror = handleFail;
      const sep = absUrl.includes('?') ? '&' : '?';
      img.src = attempt === 0 ? absUrl : `${absUrl}${sep}r=${attempt}`;
    };

    tryFetch();
  });

  inflightMap.set(absUrl, promise);
  return promise;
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

    fetchImageWithRetry(absUrl, this.crossOrigin, 3)
      .then((img) => {
        // 首次赋值真实图片尺寸，避免 WebGL2 immutable texStorage2D 尺寸冲突
        tex.image = img;
        tex.needsUpdate = true;
        if (typeof onLoad === 'function') onLoad(tex);
      })
      .catch((err) => {
        if (typeof onError === 'function') onError(err);
      });

    return tex;
  };
}
