import * as THREE from 'three';
import { disposeObject3D } from '../utils/toonFactory.js';

/**
 * 分区域动态加载管理器 (Zone-Based Lazy Loader)
 * - 每个区域作为独立 ES 模块按需 import()
 * - 切换区域时自动卸载并释放旧区域的几何体/材质/贴图资源
 * - 统一管理区域碰撞体、可交互物体、出生点与更新循环
 */
export class ZoneManager {
  constructor(options) {
    this.scene = options.scene;
    this.renderer = options.renderer;
    this.onBeforeLoad = options.onBeforeLoad || (() => {});
    this.onProgress = options.onProgress || (() => {});
    this.onZoneLoaded = options.onZoneLoaded || (() => {});

    this.registry = new Map();
    this.currentZoneId = null;
    this.currentZone = null;
    this.zoneRoot = new THREE.Group();
    this.zoneRoot.name = 'ActiveZoneRoot';
    this.scene.add(this.zoneRoot);

    this.loadedModulesHistory = new Set();
    this.moduleCache = new Map();
    this.isTransitioning = false;
    this._preloadStarted = false;
  }

  registerZone(meta) {
    this.registry.set(meta.id, meta);
  }

  getZoneMeta(id) {
    return this.registry.get(id);
  }

  _getModuleCacheKey(meta) {
    return meta.moduleLabel || meta.id;
  }

  isModuleReady(zoneId) {
    const meta = this.registry.get(zoneId);
    if (!meta) return false;
    const entry = this.moduleCache.get(this._getModuleCacheKey(meta));
    return Boolean(entry && entry.exports);
  }

  _loadModuleCached(meta) {
    const key = this._getModuleCacheKey(meta);
    const existing = this.moduleCache.get(key);
    if (existing) {
      return existing.exports ? Promise.resolve(existing.exports) : existing.promise;
    }
    const promise = Promise.resolve()
      .then(() => meta.loader())
      .then((exports) => {
        this.moduleCache.set(key, { exports, promise: null });
        return exports;
      })
      .catch((err) => {
        this.moduleCache.delete(key);
        throw err;
      });
    this.moduleCache.set(key, { exports: null, promise });
    return promise;
  }

  /**
   * 后台静默预加载所有已注册区域模块（空闲分批拉取，不阻塞首屏与主线程）
   * @param {string[]} priorityIds 优先预加载的区域 ID 列表
   */
  preloadAllZones(priorityIds = []) {
    if (this._preloadStarted) return;
    this._preloadStarted = true;

    const seenKeys = new Set();
    const queue = [];

    const enqueue = (zoneId) => {
      const meta = this.registry.get(zoneId);
      if (!meta) return;
      const key = this._getModuleCacheKey(meta);
      if (seenKeys.has(key) || this.isModuleReady(zoneId)) return;
      seenKeys.add(key);
      queue.push(meta);
    };

    for (let i = 0; i < priorityIds.length; i += 1) {
      enqueue(priorityIds[i]);
    }
    for (const zoneId of this.registry.keys()) {
      enqueue(zoneId);
    }

    const scheduleIdle =
      typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function'
        ? (cb) => window.requestIdleCallback(cb, { timeout: 1200 })
        : (cb) => setTimeout(cb, 120);

    const pump = () => {
      if (queue.length === 0) return;
      // 每次仅低优先级预载 1 个区域模块，并留出间隔，避免抢占当前房间海报图片带宽
      const nextMeta = queue.shift();
      this._loadModuleCached(nextMeta).catch(() => {}).finally(() => {
        if (queue.length > 0) {
          setTimeout(() => scheduleIdle(pump), 220);
        }
      });
    };

    scheduleIdle(pump);
  }

  /**
   * 动态切换并无缝加载目标区域
   * @param {string} zoneId 目标区域 ID
   * @param {string} spawnKey 出生点名称（例如 'fromHallway', 'fromRoom201', 'default'）
   * @param {object} context 传给区域构建器的上下文（音效、弹窗、回调等）
   */
  async loadZone(zoneId, spawnKey = 'default', context = {}) {
    if (this.isTransitioning) return null;
    const meta = this.registry.get(zoneId);
    if (!meta) {
      throw new Error(`Unknown zone: ${zoneId}`);
    }

    this.isTransitioning = true;
    const prevId = this.currentZoneId;
    const isFastSwitch = Boolean(prevId && this.isModuleReady(zoneId));

    this.onBeforeLoad(meta, prevId, isFastSwitch);
    if (!isFastSwitch) {
      this.onProgress(20, prevId ? `正在加载 [${meta.name}]...` : '初始化 3D 渲染管线...');
    }

    // 1. 若尚未预载完成，先异步拉取目标模块（此时仍保留旧画面，不闪黑屏）
    const moduleExports = await this._loadModuleCached(meta);
    this.loadedModulesHistory.add(zoneId);
    const ZoneClass = moduleExports.default;

    if (!isFastSwitch) {
      this.onProgress(70, `构建 [${meta.name}] 3D 场景...`);
    }

    // 让出一帧确保轻量淡入幕布生效后再切换 3D 节点
    await this._nextFrame();

    // 2. 卸载并彻底释放旧区域资源
    if (this.currentZone) {
      if (typeof this.currentZone.dispose === 'function') {
        this.currentZone.dispose();
      }
      this.zoneRoot.remove(this.currentZone.group);
      disposeObject3D(this.currentZone.group);
      this.currentZone = null;
    }

    // 3. 实例化并构建新区域（支持通过 meta.options 复用参数化空房模块）
    const zoneInstance = new ZoneClass(context, meta.options);
    zoneInstance.build();
    this.zoneRoot.add(zoneInstance.group);

    this.currentZone = zoneInstance;
    this.currentZoneId = zoneId;

    if (!isFastSwitch) {
      this.onProgress(100, `已就绪！欢迎来到 ${meta.name}`);
    }

    const spawn =
      (zoneInstance.spawnPoints && zoneInstance.spawnPoints[spawnKey]) ||
      (zoneInstance.spawnPoints && zoneInstance.spawnPoints.default) || {
        position: new THREE.Vector3(0, 0, 0),
        yaw: 0,
      };

    this.isTransitioning = false;
    this.onZoneLoaded({
      meta,
      zone: zoneInstance,
      spawn,
      prevId,
      isFastSwitch,
      memory: this.getMemoryStats(),
    });

    return { zone: zoneInstance, spawn };
  }

  getMemoryStats() {
    return {
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      calls: this.renderer.info.render.calls,
    };
  }

  getColliders() {
    return this.currentZone?.colliders || [];
  }

  getInteractables() {
    return this.currentZone?.interactables || [];
  }

  getBounds() {
    return this.currentZone?.bounds || { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  }

  update(dt, elapsed) {
    if (this.currentZone && typeof this.currentZone.update === 'function') {
      this.currentZone.update(dt, elapsed);
    }
  }

  applyTimeOfDay(mode) {
    if (this.currentZone && typeof this.currentZone.applyTimeOfDay === 'function') {
      this.currentZone.applyTimeOfDay(mode);
    }
  }

  _nextFrame() {
    if (typeof requestAnimationFrame === 'function') {
      return new Promise((resolve) => requestAnimationFrame(() => resolve()));
    }
    return new Promise((resolve) => setTimeout(resolve, 16));
  }

  _sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
