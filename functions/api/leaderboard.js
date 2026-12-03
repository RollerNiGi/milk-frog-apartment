/**
 * Cloudflare Pages Function: /api/leaderboard
 * 绑定变量：DB (Cloudflare D1 Database)
 *
 * GET  /api/leaderboard?period=all|week|day&playerId=xxx
 * POST /api/leaderboard  { playerId, nickname, score }
 */

const MAX_SCORE = 999999;
const MAX_NICKNAME_LEN = 16;
const TOP_LIMIT = 50;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

/** 获取北京时间 (UTC+8) 的日键 YYYY-MM-DD 与 ISO 周键 YYYY-Wxx */
function getBeijingPeriodKeys(nowMs = Date.now()) {
  const bj = new Date(nowMs + 8 * 3600 * 1000);
  const year = bj.getUTCFullYear();
  const month = String(bj.getUTCMonth() + 1).padStart(2, '0');
  const day = String(bj.getUTCDate()).padStart(2, '0');
  const dayKey = `${year}-${month}-${day}`;

  // 计算 ISO 周编号
  const tmp = new Date(Date.UTC(year, bj.getUTCMonth(), bj.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const weekYear = tmp.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const weekNo = Math.ceil(((tmp - yearStart) / 86400000 + 1) / 7);
  const weekKey = `${weekYear}-W${String(weekNo).padStart(2, '0')}`;

  return { dayKey, weekKey };
}

function sanitizePlayerId(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim();
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(cleaned)) return '';
  return cleaned;
}

function sanitizeNickname(raw) {
  if (typeof raw !== 'string') return '';
  // 去掉控制字符与多余空白
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return Array.from(cleaned).slice(0, MAX_NICKNAME_LEN).join('');
}

function sanitizeScore(raw) {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(MAX_SCORE, n);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env || !env.DB) {
    return jsonResponse({ ok: false, reason: 'db_not_bound' }, 503);
  }

  const url = new URL(request.url);
  const periodRaw = url.searchParams.get('period') || 'all';
  const period = periodRaw === 'week' || periodRaw === 'day' ? periodRaw : 'all';
  const playerId = sanitizePlayerId(url.searchParams.get('playerId') || '');
  const { dayKey, weekKey } = getBeijingPeriodKeys();

  try {
    let listRows = [];
    let myRank = null;

    if (period === 'week') {
      const res = await env.DB.prepare(
        `SELECT player_id, nickname, week_score AS score, updated_at
         FROM leaderboard
         WHERE week_key = ? AND week_score > 0
         ORDER BY week_score DESC, updated_at ASC
         LIMIT ?`
      )
        .bind(weekKey, TOP_LIMIT)
        .all();
      listRows = res.results || [];

      if (playerId) {
        const me = await env.DB.prepare(
          `SELECT nickname, week_key, week_score, updated_at
           FROM leaderboard
           WHERE player_id = ?`
        )
          .bind(playerId)
          .first();
        if (me && me.week_key === weekKey && me.week_score > 0) {
          const rankRow = await env.DB.prepare(
            `SELECT COUNT(*) + 1 AS rank
             FROM leaderboard
             WHERE week_key = ?
               AND (week_score > ? OR (week_score = ? AND updated_at < ?))`
          )
            .bind(weekKey, me.week_score, me.week_score, me.updated_at)
            .first();
          myRank = {
            rank: Number(rankRow?.rank) || null,
            score: Number(me.week_score) || 0,
            nickname: me.nickname,
          };
        }
      }
    } else if (period === 'day') {
      const res = await env.DB.prepare(
        `SELECT player_id, nickname, day_score AS score, updated_at
         FROM leaderboard
         WHERE day_key = ? AND day_score > 0
         ORDER BY day_score DESC, updated_at ASC
         LIMIT ?`
      )
        .bind(dayKey, TOP_LIMIT)
        .all();
      listRows = res.results || [];

      if (playerId) {
        const me = await env.DB.prepare(
          `SELECT nickname, day_key, day_score, updated_at
           FROM leaderboard
           WHERE player_id = ?`
        )
          .bind(playerId)
          .first();
        if (me && me.day_key === dayKey && me.day_score > 0) {
          const rankRow = await env.DB.prepare(
            `SELECT COUNT(*) + 1 AS rank
             FROM leaderboard
             WHERE day_key = ?
               AND (day_score > ? OR (day_score = ? AND updated_at < ?))`
          )
            .bind(dayKey, me.day_score, me.day_score, me.updated_at)
            .first();
          myRank = {
            rank: Number(rankRow?.rank) || null,
            score: Number(me.day_score) || 0,
            nickname: me.nickname,
          };
        }
      }
    } else {
      const res = await env.DB.prepare(
        `SELECT player_id, nickname, best_score AS score, updated_at
         FROM leaderboard
         WHERE best_score > 0
         ORDER BY best_score DESC, updated_at ASC
         LIMIT ?`
      )
        .bind(TOP_LIMIT)
        .all();
      listRows = res.results || [];

      if (playerId) {
        const me = await env.DB.prepare(
          `SELECT nickname, best_score, updated_at
           FROM leaderboard
           WHERE player_id = ?`
        )
          .bind(playerId)
          .first();
        if (me && me.best_score > 0) {
          const rankRow = await env.DB.prepare(
            `SELECT COUNT(*) + 1 AS rank
             FROM leaderboard
             WHERE best_score > ? OR (best_score = ? AND updated_at < ?)`
          )
            .bind(me.best_score, me.best_score, me.updated_at)
            .first();
          myRank = {
            rank: Number(rankRow?.rank) || null,
            score: Number(me.best_score) || 0,
            nickname: me.nickname,
          };
        }
      }
    }

    const list = listRows.map((row, idx) => ({
      rank: idx + 1,
      nickname: row.nickname || '奶蛙住户',
      score: Number(row.score) || 0,
      isMe: Boolean(playerId && row.player_id === playerId),
    }));

    return jsonResponse({
      ok: true,
      period,
      list,
      myRank,
    });
  } catch (err) {
    return jsonResponse(
      { ok: false, reason: 'db_error', detail: String(err?.message || err) },
      500
    );
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env || !env.DB) {
    return jsonResponse({ ok: false, reason: 'db_not_bound' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, reason: 'invalid_json' }, 400);
  }

  const playerId = sanitizePlayerId(body?.playerId);
  if (!playerId) {
    return jsonResponse({ ok: false, reason: 'invalid_player_id' }, 400);
  }

  const nickname = sanitizeNickname(body?.nickname) || '奶蛙住户';
  const score = sanitizeScore(body?.score);
  const now = Date.now();
  const { dayKey, weekKey } = getBeijingPeriodKeys(now);

  try {
    const existing = await env.DB.prepare(
      `SELECT nickname, best_score, week_key, week_score, day_key, day_score, updated_at
       FROM leaderboard
       WHERE player_id = ?`
    )
      .bind(playerId)
      .first();

    const prevBest = Number(existing?.best_score) || 0;
    const prevWeekScore = existing && existing.week_key === weekKey ? Number(existing.week_score) || 0 : 0;
    const prevDayScore = existing && existing.day_key === dayKey ? Number(existing.day_score) || 0 : 0;

    const nextBest = Math.max(prevBest, score);
    const nextWeekScore = Math.max(prevWeekScore, score);
    const nextDayScore = Math.max(prevDayScore, score);
    const prevUpdatedAt = Number(existing?.updated_at) || 0;

    // 分数和昵称均未变化且刚刚同步过，跳过无意义写入以节省 D1 写配额
    if (
      existing &&
      existing.nickname === nickname &&
      nextBest === prevBest &&
      nextWeekScore === prevWeekScore &&
      nextDayScore === prevDayScore &&
      existing.week_key === weekKey &&
      existing.day_key === dayKey
    ) {
      return jsonResponse({ ok: true, skipped: true, score: nextBest, nickname });
    }

    // 简单防刷频率限制（同玩家 1.5 秒内重复上报，且仅改分数时节流）
    if (existing && now - prevUpdatedAt < 1500 && existing.nickname === nickname) {
      return jsonResponse({ ok: true, throttled: true, score: prevBest, nickname });
    }

    // 仅当分数真正刷新时才更新 updated_at，保证同分先达到者排在前面
    const scoreImproved =
      !existing || nextBest > prevBest || nextWeekScore > prevWeekScore || nextDayScore > prevDayScore;
    const nextUpdatedAt = scoreImproved ? now : prevUpdatedAt || now;

    await env.DB.prepare(
      `INSERT INTO leaderboard
         (player_id, nickname, best_score, week_key, week_score, day_key, day_score, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(player_id) DO UPDATE SET
         nickname = excluded.nickname,
         best_score = excluded.best_score,
         week_key = excluded.week_key,
         week_score = excluded.week_score,
         day_key = excluded.day_key,
         day_score = excluded.day_score,
         updated_at = excluded.updated_at`
    )
      .bind(playerId, nickname, nextBest, weekKey, nextWeekScore, dayKey, nextDayScore, nextUpdatedAt)
      .run();

    return jsonResponse({
      ok: true,
      score: nextBest,
      nickname,
    });
  } catch (err) {
    return jsonResponse(
      { ok: false, reason: 'db_error', detail: String(err?.message || err) },
      500
    );
  }
}
