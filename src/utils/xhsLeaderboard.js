/**
 * 小红书小工具排行榜封装（遵循在线文档 §3.16 排行榜规范）
 * - 最低客户端版本：9.51+（buildVersion 比较值 9510）
 * - 严格能力探测：未在容器内、版本不足或未授权（1005 / 10003）时降级，不阻塞核心功能
 * - 频率控制与缓存：提交节流防高频调用；榜单本地缓存 35 秒；2002 缓存未就绪有限次退避重试
 */

const RANK_MIN_CLIENT_VERSION = 9510;
const BOARD_ID = 1;
const CACHE_TTL_MS = 35000;
const RETRY_DELAYS_MS = [500, 1000, 2000, 4000];
const ALLOWED_PERIODS = { all: true, month: true, week: true, day: true };

function readBuildVersionFromOptions(launchOptions) {
  const env = launchOptions && launchOptions.miniToolEnv;
  const raw = Number(env && env.buildVersion) || 0;
  return Math.floor(raw / 1000);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class XhsLeaderboard {
  constructor() {
    this.cachedClientVersion = null;
    this.unauthorized = false;
    this.cacheByPeriod = {};
    this.lastSubmittedScore = -1;
    this.pendingSubmitTimer = null;
    this.pendingScoreToSubmit = null;
  }

  async getClientVersion() {
    if (this.cachedClientVersion !== null) return this.cachedClientVersion;
    const xhs = window.xhs;
    const syncVer = readBuildVersionFromOptions(xhs && xhs.launchOptions);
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
      const asyncVer = readBuildVersionFromOptions(opts);
      this.cachedClientVersion = asyncVer;
      return asyncVer;
    } catch (e) {
      this.cachedClientVersion = 0;
      return 0;
    }
  }

  async checkAvailability() {
    if (this.unauthorized) {
      return { available: false, reason: 'unauthorized' };
    }
    const miniTool = window.xhs && window.xhs.miniTool;
    if (
      !miniTool ||
      typeof miniTool.submitScore !== 'function' ||
      typeof miniTool.getRankList !== 'function' ||
      typeof miniTool.getMyRank !== 'function'
    ) {
      return { available: false, reason: 'no_container' };
    }
    const ver = await this.getClientVersion();
    if (ver < RANK_MIN_CLIENT_VERSION) {
      return { available: false, reason: 'low_version', version: ver };
    }
    return { available: true, miniTool };
  }

  /**
   * 节流提交金币成绩（避免游戏/频繁交互触发 2009 限频）
   */
  scheduleSubmitCoins(coins) {
    const clamped = Math.min(1000000, Math.max(0, Math.floor(Number(coins) || 0)));
    if (!Number.isFinite(clamped) || clamped <= 0) return;
    if (clamped <= this.lastSubmittedScore) return;

    this.pendingScoreToSubmit = clamped;
    if (this.pendingSubmitTimer) return;

    this.pendingSubmitTimer = setTimeout(() => {
      this.pendingSubmitTimer = null;
      const score = this.pendingScoreToSubmit;
      this.pendingScoreToSubmit = null;
      if (score !== null) {
        this.submitCoinsNow(score);
      }
    }, 2200);
  }

  async submitCoinsNow(coins) {
    const clamped = Math.min(1000000, Math.max(0, Math.floor(Number(coins) || 0)));
    if (!Number.isFinite(clamped) || clamped <= 0) return { ok: false, skipped: true };
    if (clamped <= this.lastSubmittedScore) return { ok: true, skipped: true };

    const env = await this.checkAvailability();
    if (!env.available) return { ok: false, reason: env.reason };

    try {
      const res = await env.miniTool.submitScore({ board: BOARD_ID, score: clamped });
      this.lastSubmittedScore = Math.max(this.lastSubmittedScore, clamped);
      // 提交成功后使本地榜单缓存失效，以便下次查看反映最新排名
      this.cacheByPeriod = {};
      return { ok: true, bestScore: res && typeof res.score === 'number' ? res.score : clamped };
    } catch (err) {
      const code = Number(err && err.errCode);
      if (code === 1005 || code === 10003) {
        this.unauthorized = true;
        return { ok: false, reason: 'unauthorized', errCode: code };
      }
      return {
        ok: false,
        reason: 'error',
        errCode: code || 0,
        errMsg: (err && err.errMsg) || '提交成绩失败',
      };
    }
  }

  /**
   * 查询指定周期的榜单与本人排名（带 35s 本地缓存 + 2002 指数退避重试）
   */
  async fetchBoard(period, options) {
    const safePeriod = ALLOWED_PERIODS[period] ? period : 'all';
    const opts = options || {};
    const forceRefresh = Boolean(opts.forceRefresh);
    const isCancelled = typeof opts.isCancelled === 'function' ? opts.isCancelled : () => false;
    const onWarming = typeof opts.onWarming === 'function' ? opts.onWarming : () => {};

    const env = await this.checkAvailability();
    if (!env.available) {
      return { ok: false, reason: env.reason, period: safePeriod };
    }

    const cached = this.cacheByPeriod[safePeriod];
    if (!forceRefresh && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return {
        ok: true,
        fromCache: true,
        period: safePeriod,
        list: cached.list,
        myRank: cached.myRank,
      };
    }

    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      if (isCancelled()) return { ok: false, reason: 'cancelled', period: safePeriod };
      try {
        const [listRes, myRes] = await Promise.all([
          env.miniTool.getRankList({ board: BOARD_ID, period: safePeriod }),
          env.miniTool.getMyRank({ board: BOARD_ID, period: safePeriod }),
        ]);
        const list = Array.isArray(listRes && listRes.data) ? listRes.data : [];
        const myRank = myRes || { status: 'NOT_PARTICIPATING', rank: null, score: null };

        this.cacheByPeriod[safePeriod] = {
          ts: Date.now(),
          list,
          myRank,
        };
        return {
          ok: true,
          fromCache: false,
          period: safePeriod,
          list,
          myRank,
        };
      } catch (err) {
        const code = Number(err && err.errCode);
        if (code === 1005 || code === 10003) {
          this.unauthorized = true;
          return { ok: false, reason: 'unauthorized', errCode: code, period: safePeriod };
        }
        if (code === 2002 && attempt < RETRY_DELAYS_MS.length) {
          onWarming(attempt + 1, RETRY_DELAYS_MS.length);
          await sleep(RETRY_DELAYS_MS[attempt]);
          continue;
        }
        if (code === 2009) {
          return { ok: false, reason: 'rate_limited', errCode: code, period: safePeriod };
        }
        return {
          ok: false,
          reason: code === 2002 ? 'not_ready' : 'error',
          errCode: code || 0,
          errMsg: (err && err.errMsg) || '榜单加载失败',
          period: safePeriod,
        };
      }
    }
    return { ok: false, reason: 'not_ready', period: safePeriod };
  }
}
