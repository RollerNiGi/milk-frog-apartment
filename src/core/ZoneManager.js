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
    this.isTransitioning = false;
  }

  registerZone(meta) {
    this.registry.set(meta.id, meta);
  }

  getZoneMeta(id) {
    return this.registry.get(id);
  }

  /**
   * 动态切换并按需加载目标区域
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

    this.onBeforeLoad(meta, prevId);
    this.onProgress(15, prevId ? `卸载旧区域 [${this.registry.get(prevId)?.name}] GPU 资源...` : '初始化渲染管线...');

    // 短暂让出主线程以播放过渡动画
    await this._sleep(160);

    // 1. 卸载并彻底释放旧区域资源
    if (this.currentZone) {
      if (typeof this.currentZone.dispose === 'function') {
        this.currentZone.dispose();
      }
      this.zoneRoot.remove(this.currentZone.group);
      disposeObject3D(this.currentZone.group);
      this.currentZone = null;
    }

    this.onProgress(48, `动态按需加载模块: ${meta.moduleLabel}...`);
    await this._sleep(160);

    // 2. 动态 ES Module 按需加载区域代码
    const moduleExports = await meta.loader();
    this.loadedModulesHistory.add(zoneId);
    const ZoneClass = moduleExports.default;

    this.onProgress(78, `构建 [${meta.name}] 3D 卡通几何与碰撞体...`);
    await this._sleep(140);

    // 3. 实例化并构建新区域（支持通过 meta.options 复用参数化空房模块）
    const zoneInstance = new ZoneClass(context, meta.options);
    zoneInstance.build();
    this.zoneRoot.add(zoneInstance.group);

    this.currentZone = zoneInstance;
    this.currentZoneId = zoneId;

    this.onProgress(100, `已就绪！欢迎来到 ${meta.name}`);
    await this._sleep(140);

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

  _sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
