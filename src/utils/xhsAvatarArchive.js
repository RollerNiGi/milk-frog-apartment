/**
 * 角色外观双层存档（小红书云存储 9.51+ + 本地 Storage 9.46+）
 * - 遵循小红书小工具 JS API 规范：
 *   1. 本地缓存优先（setStorage / getStorage，9.46+），绝不把内测云存储作为唯一依赖，且不触碰禁用浏览器存储
 *   2. 云存储跨设备同步（addCloudStorage / updateCloudStorage / queryCloudStorage，9.51+，按「用户 × 小工具」隔离）
 *   3. 严格版本与方法探测；1006 未授权 / 10003 白名单未开通 / 低版本时静默降级为本地缓存
 *   4. 写入防抖合并 + 最小间隔冷却，防止频繁点选穿搭触发 150 QPS 限频（2009）
 *   5. 严格逐项判 status（SUCCESS / FAILED / UNKNOWN），读失败不伪装空库，2004/UNKNOWN 走 query 对账不盲目重发
 */

const STORAGE_MIN_CLIENT_VERSION = 9460;
const CLOUD_MIN_CLIENT_VERSION = 9510;
const LOCAL_STORAGE_KEY = 'milkfrog_avatar_style_v1';
const CLOUD_COLLECTION = 'avatar_profile';
const RECORD_SLOT = 'main';
const SCHEMA_VERSION = 1;
const CLOUD_DEBOUNCE_MS = 2500;
const CLOUD_MIN_INTERVAL_MS = 2000;

function readBuildVersion(launchOptions) {
  const env = launchOptions && launchOptions.miniToolEnv;
  const raw = Number(env && env.buildVersion) || 0;
  return Math.floor(raw / 1000);
}

function buildValidIdMaps(styleConfig) {
  const makeSet = (arr) => {
    const map = {};
    if (Array.isArray(arr)) {
      for (let i = 0; i < arr.length; i += 1) {
        map[arr[i].id] = true;
      }
    }
    return map;
  };
  return {
    hairStyle: makeSet(styleConfig.hairStyles),
    hairColor: makeSet(styleConfig.hairColors),
    topColor: makeSet(styleConfig.topColors),
    pantsColor: makeSet(styleConfig.pantsColors),
    bagColor: makeSet(styleConfig.bagColors),
    accessory: makeSet(styleConfig.accessories),
  };
}

export class XhsAvatarArchive {
  constructor(options) {
    const opts = options || {};
    this.validMaps = buildValidIdMaps(opts.styleConfig || {});
    this.onStatusChange = typeof opts.onStatusChange === 'function' ? opts.onStatusChange : () => {};

    this.cachedClientVersion = null;
    this.cloudUnauthorized = false;
    this.cloudHydrated = false;
    this.cloudRecordId = null;

    this.localUpdatedAt = 0;
    this.hasLocalDirtyEdit = false;
    this.latestPayload = null;

    this.debounceTimer = null;
    this.reconcileTimer = null;
    this.isSyncingCloud = false;
    this.pendingSyncAfterCurrent = false;
    this.nextAllowedCloudWriteTs = 0;

    // status: 'idle' | 'preview' | 'local_saved' | 'cloud_loading' | 'cloud_pending' | 'cloud_syncing' | 'cloud_synced' | 'cloud_retry'
    this.status = {
      code: 'idle',
      text: '',
      cloudSupported: false,
    };
  }

  _emitStatus(code, text, cloudSupported) {
    this.status = {
      code,
      text,
      cloudSupported: Boolean(cloudSupported),
    };
    this.onStatusChange(this.status);
  }

  getStatus() {
    return this.status;
  }

  sanitizeStyle(rawStyle) {
    if (!rawStyle || typeof rawStyle !== 'object') return null;
    const fields = ['hairStyle', 'hairColor', 'topColor', 'pantsColor', 'bagColor', 'accessory'];
    const clean = {};
    let validCount = 0;
    for (let i = 0; i < fields.length; i += 1) {
      const key = fields[i];
      const val = rawStyle[key];
      if (typeof val === 'string' && this.validMaps[key] && this.validMaps[key][val]) {
        clean[key] = val;
        validCount += 1;
      }
    }
    return validCount > 0 ? clean : null;
  }

  async getClientVersion() {
    if (this.cachedClientVersion !== null) return this.cachedClientVersion;
    const xhs = window.xhs;
    const syncVer = readBuildVersion(xhs && xhs.launchOptions);
    if (syncVer > 0) {
      this.cachedClientVersion = syncVer;
      return syncVer;
    }
    const miniTool = xhs && xhs.miniTool;
    if (!miniTool || typeof miniTool.getLaunchOptions !== 'function') {
      this.cachedClientVersion = 0;
      return 0;
    }
    try {
      const opts = await miniTool.getLaunchOptions();
      const asyncVer = readBuildVersion(opts);
      this.cachedClientVersion = asyncVer;
      return asyncVer;
    } catch (e) {
      this.cachedClientVersion = 0;
      return 0;
    }
  }

  async _getLocalApi() {
    const miniTool = window.xhs && window.xhs.miniTool;
    if (
      !miniTool ||
      typeof miniTool.getStorage !== 'function' ||
      typeof miniTool.setStorage !== 'function'
    ) {
      return null;
    }
    const ver = await this.getClientVersion();
    if (ver < STORAGE_MIN_CLIENT_VERSION) return null;
    return miniTool;
  }

  async _getCloudApi() {
    if (this.cloudUnauthorized) return null;
    const miniTool = window.xhs && window.xhs.miniTool;
    if (
      !miniTool ||
      typeof miniTool.queryCloudStorage !== 'function' ||
      typeof miniTool.addCloudStorage !== 'function' ||
      typeof miniTool.updateCloudStorage !== 'function'
    ) {
      return null;
    }
    const ver = await this.getClientVersion();
    if (ver < CLOUD_MIN_CLIENT_VERSION) return null;
    return miniTool;
  }

  async _readLocal() {
    try {
      if (!window.localStorage) return null;
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      const cleanStyle = this.sanitizeStyle(parsed.style || parsed);
      if (!cleanStyle) return null;
      const updatedAt = Number(parsed.updatedAt) || 0;
      return { style: cleanStyle, updatedAt };
    } catch (e) {
      return null;
    }
  }

  async _writeLocal(payload) {
    try {
      if (!window.localStorage) return false;
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * 查询云端角色外观记录（失败时不伪装为空库）
   */
  async _queryCloudProfile() {
    const miniTool = await this._getCloudApi();
    if (!miniTool) return { ok: false, reason: 'unavailable' };

    try {
      const page = await miniTool.queryCloudStorage({
        collection: CLOUD_COLLECTION,
        limit: 20,
      });
      const items = Array.isArray(page && page.items) ? page.items : [];
      let bestItem = null;
      let bestTs = -1;

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const content = item && item.content;
        if (!item || !item.id || !content || typeof content !== 'object') continue;
        if (content.slot !== RECORD_SLOT) continue;
        const cleanStyle = this.sanitizeStyle(content.style);
        if (!cleanStyle) continue;
        const ts = Number(content.updatedAt) || 0;
        if (ts >= bestTs) {
          bestTs = ts;
          bestItem = { id: String(item.id), style: cleanStyle, updatedAt: ts };
        }
      }

      this.cloudHydrated = true;
      this.cloudRecordId = bestItem ? bestItem.id : null;
      return { ok: true, record: bestItem };
    } catch (err) {
      const code = Number(err && err.errCode);
      if (code === 1006 || code === 10003) {
        this.cloudUnauthorized = true;
        return { ok: false, reason: 'unauthorized', errCode: code };
      }
      if (code === 2009) {
        this.nextAllowedCloudWriteTs = Date.now() + 8000;
        return { ok: false, reason: 'rate_limited', errCode: code };
      }
      return { ok: false, reason: 'error', errCode: code || 0 };
    }
  }

  /**
   * 网页版启动加载：直接从浏览器 localStorage 即时恢复角色穿搭
   */
  async loadInitial(onApplyStyle) {
    const apply = typeof onApplyStyle === 'function' ? onApplyStyle : () => {};
    const localRec = await this._readLocal();
    if (localRec && !this.hasLocalDirtyEdit) {
      this.localUpdatedAt = localRec.updatedAt;
      this.latestPayload = {
        slot: RECORD_SLOT,
        v: SCHEMA_VERSION,
        style: localRec.style,
        updatedAt: localRec.updatedAt,
      };
      apply(localRec.style, 'local');
    }
    this._emitStatus('local_saved', '💾 穿搭已自动保存在浏览器本地', false);
  }

  /**
   * 玩家修改外观时调用：立即写入浏览器 localStorage
   */
  saveAppearance(style) {
    const cleanStyle = this.sanitizeStyle(style);
    if (!cleanStyle) return;

    const now = Date.now();
    this.hasLocalDirtyEdit = true;
    this.localUpdatedAt = now;
    this.latestPayload = {
      slot: RECORD_SLOT,
      v: SCHEMA_VERSION,
      style: cleanStyle,
      updatedAt: now,
    };

    this._writeLocal(this.latestPayload).then((savedLocal) => {
      if (savedLocal) {
        this._emitStatus('local_saved', '💾 穿搭已自动保存在浏览器本地', false);
      }
    });
  }

  flushCloudSync() {
    // 网页版仅使用浏览器本地存档，无需云同步
  }

  _scheduleCloudSync(immediate) {
    if (this.cloudUnauthorized) return;
    if (!this.latestPayload) return;

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    const now = Date.now();
    const cooldownWait = Math.max(0, this.nextAllowedCloudWriteTs - now);
    const delay = immediate ? cooldownWait : Math.max(CLOUD_DEBOUNCE_MS, cooldownWait);

    if (this.status.cloudSupported) {
      this._emitStatus('cloud_pending', '☁️ 穿搭待同步至云端...', true);
    }

    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      this._syncCloudNow();
    }, delay);
  }

  _scheduleReconcileAfterUnknown() {
    if (this.reconcileTimer) return;
    this.reconcileTimer = setTimeout(async () => {
      this.reconcileTimer = null;
      const res = await this._queryCloudProfile();
      if (res.ok && res.record) {
        this._emitStatus('cloud_synced', '☁️ 穿搭已同步至云存档', true);
      }
    }, 3000);
  }

  async _syncCloudNow() {
    const miniTool = await this._getCloudApi();
    if (!miniTool) {
      if (this.cloudUnauthorized) {
        this._emitStatus('local_saved', '💾 穿搭已保存在本机', false);
      }
      return;
    }

    if (!this.latestPayload) return;

    if (this.isSyncingCloud) {
      this.pendingSyncAfterCurrent = true;
      return;
    }

    this.isSyncingCloud = true;
    const payloadToWrite = {
      slot: RECORD_SLOT,
      v: SCHEMA_VERSION,
      style: Object.assign({}, this.latestPayload.style),
      updatedAt: this.latestPayload.updatedAt,
    };
    this._emitStatus('cloud_syncing', '☁️ 正在同步穿搭到云端...', true);

    try {
      // 若尚未完成过首次查询（或上次对账失败），先 query 确认已有 id，避免重复新增记录
      if (!this.cloudHydrated) {
        const qRes = await this._queryCloudProfile();
        if (!qRes.ok) {
          if (qRes.reason === 'unauthorized') {
            this._emitStatus('local_saved', '💾 穿搭已保存在本机', false);
          } else {
            this._emitStatus('cloud_retry', '💾 已存本机，云端稍后重试', true);
          }
          return;
        }
      }

      this.nextAllowedCloudWriteTs = Date.now() + CLOUD_MIN_INTERVAL_MS;

      if (this.cloudRecordId) {
        const res = await miniTool.updateCloudStorage({
          collection: CLOUD_COLLECTION,
          items: [{ id: this.cloudRecordId, content: payloadToWrite }],
        });
        const entry = Array.isArray(res && res.data) ? res.data[0] : null;
        const st = entry && entry.status;
        if (st === 'SUCCESS') {
          this._emitStatus('cloud_synced', '☁️ 穿搭已云端存档（跨设备生效）', true);
        } else if (st === 'UNKNOWN') {
          // 写入结果未知：禁止盲目重发，走 query 对账
          this.cloudHydrated = false;
          this._emitStatus('cloud_retry', '☁️ 云端确认中（本机已保存）', true);
          this._scheduleReconcileAfterUnknown();
        } else {
          this._emitStatus('cloud_retry', '💾 本机已保存，云端同步失败', true);
        }
      } else {
        const res = await miniTool.addCloudStorage({
          collection: CLOUD_COLLECTION,
          items: [{ content: payloadToWrite }],
        });
        const entry = Array.isArray(res && res.data) ? res.data[0] : null;
        const st = entry && entry.status;
        if (entry && typeof entry.id === 'string' && entry.id.length > 0) {
          this.cloudRecordId = entry.id;
        }
        if (st === 'SUCCESS') {
          if (!this.cloudRecordId) this.cloudHydrated = false;
          this._emitStatus('cloud_synced', '☁️ 穿搭已云端存档（跨设备生效）', true);
        } else if (st === 'UNKNOWN') {
          this.cloudHydrated = false;
          this._emitStatus('cloud_retry', '☁️ 云端确认中（本机已保存）', true);
          this._scheduleReconcileAfterUnknown();
        } else {
          this._emitStatus('cloud_retry', '💾 本机已保存，云端同步失败', true);
        }
      }
    } catch (err) {
      const code = Number(err && err.errCode);
      if (code === 1006 || code === 10003) {
        this.cloudUnauthorized = true;
        this._emitStatus('local_saved', '💾 穿搭已保存在本机', false);
      } else if (code === 2004) {
        // 写入结果未知：禁止重发，延迟 query 对账
        this.cloudHydrated = false;
        this._emitStatus('cloud_retry', '☁️ 云端确认中（本机已保存）', true);
        this._scheduleReconcileAfterUnknown();
      } else if (code === 2009) {
        this.nextAllowedCloudWriteTs = Date.now() + 8000;
        this._emitStatus('cloud_retry', '💾 本机已保存，云端稍后同步', true);
      } else {
        this._emitStatus('cloud_retry', '💾 本机已保存，云端暂不可用', true);
      }
    } finally {
      this.isSyncingCloud = false;
      if (this.pendingSyncAfterCurrent) {
        this.pendingSyncAfterCurrent = false;
        this._scheduleCloudSync(false);
      }
    }
  }
}
