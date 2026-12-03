/**
 * 奶蛙小区 · 网页版云端全服排行榜客户端（对接 Cloudflare Pages Functions + D1）
 * - 自动在 localStorage 生成持久化 playerId 与默认昵称，免登录零门槛
 * - 支持改昵称、防抖自动上报金币、总榜 / 周榜 / 日榜查询
 * - 本地开发预览或未绑定 D1 时优雅降级，不抛出未捕获异常
 */

const PLAYER_ID_KEY = 'milkfrog_web_player_id_v1';
const NICKNAME_KEY = 'milkfrog_web_nickname_v1';
const API_ENDPOINT = '/api/leaderboard';
const CACHE_TTL_MS = 12000;

function randomId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `mf_${crypto.randomUUID().replace(/-/g, '')}`;
    }
  } catch {}
  return `mf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function getOrCreatePlayerId() {
  try {
    const existing = window.localStorage.getItem(PLAYER_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = randomId();
    window.localStorage.setItem(PLAYER_ID_KEY, created);
    return created;
  } catch {
    return randomId();
  }
}

function getOrCreateNickname() {
  try {
    const existing = window.localStorage.getItem(NICKNAME_KEY);
    if (existing && existing.trim()) {
      return existing.trim().slice(0, 16);
    }
    const tag = String(Math.floor(1000 + Math.random() * 9000));
    const fallback = `奶蛙住户#${tag}`;
    window.localStorage.setItem(NICKNAME_KEY, fallback);
    return fallback;
  } catch {
    return '奶蛙住户';
  }
}

export function createWebLeaderboard() {
  const playerId = getOrCreatePlayerId();
  let nickname = getOrCreateNickname();
  let submitTimer = null;
  let lastSubmittedScore = -1;
  let lastSubmittedNick = '';
  const boardCache = new Map();

  function getNickname() {
    return nickname;
  }

  function setNickname(raw) {
    const cleaned = String(raw || '')
      .replace(/[\u0000-\u001F\u007F<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return { ok: false, nickname };
    nickname = Array.from(cleaned).slice(0, 16).join('');
    try {
      window.localStorage.setItem(NICKNAME_KEY, nickname);
    } catch {}
    boardCache.clear();
    return { ok: true, nickname };
  }

  async function submitScoreNow(score) {
    const safeScore = Math.max(0, Math.floor(Number(score) || 0));
    if (safeScore <= 0 && lastSubmittedNick === nickname) {
      return { ok: true, skipped: true };
    }
    if (safeScore <= lastSubmittedScore && lastSubmittedNick === nickname) {
      return { ok: true, skipped: true };
    }
    try {
      const resp = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          nickname,
          score: safeScore,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || !data.ok) {
        return { ok: false, reason: data?.reason || `http_${resp.status}` };
      }
      lastSubmittedScore = Math.max(lastSubmittedScore, safeScore);
      lastSubmittedNick = nickname;
      boardCache.clear();
      return { ok: true, data };
    } catch {
      return { ok: false, reason: 'network_error' };
    }
  }

  function scheduleSubmitScore(score) {
    const safeScore = Math.max(0, Math.floor(Number(score) || 0));
    if (safeScore <= 0) return;
    if (submitTimer) clearTimeout(submitTimer);
    submitTimer = setTimeout(() => {
      submitTimer = null;
      submitScoreNow(safeScore);
    }, 1800);
  }

  async function fetchBoard(period = 'all', { forceRefresh = false } = {}) {
    const safePeriod = period === 'week' || period === 'day' ? period : 'all';
    const cached = boardCache.get(safePeriod);
    if (!forceRefresh && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return cached.result;
    }

    try {
      const qs = new URLSearchParams({
        period: safePeriod,
        playerId,
      });
      const resp = await fetch(`${API_ENDPOINT}?${qs.toString()}`, {
        method: 'GET',
        cache: 'no-store',
      });
      const ct = resp.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        // 本地 Vite dev server 未运行 Pages Functions 时会返回 index.html 或 404
        return { ok: false, reason: 'local_preview' };
      }
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || !data.ok) {
        return { ok: false, reason: data?.reason || `http_${resp.status}` };
      }
      const result = {
        ok: true,
        period: data.period || safePeriod,
        list: Array.isArray(data.list) ? data.list : [],
        myRank: data.myRank || null,
      };
      boardCache.set(safePeriod, { ts: Date.now(), result });
      return result;
    } catch {
      return { ok: false, reason: 'network_error' };
    }
  }

  return {
    playerId,
    getNickname,
    setNickname,
    submitScoreNow,
    scheduleSubmitScore,
    fetchBoard,
  };
}
