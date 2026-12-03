/**
 * 奶蛙小区 · 小红书小工具原生端能力统一封装（严格对齐在线文档 §3.3 ~ §3.20）
 * - Top 1: 拍立得 3D 打卡照合成 + writeTempFile + saveImageToPhotosAlbum + postNote
 * - Top 2: interactionOpenApi（9.49+，带图与快照一键晒到笔记评论区）
 * - Top 3: vibrateShort / vibrateLong（9.50+，轻/中/重触感震动，自带防高频限流）
 * - Top 4: setKeepScreenOn（9.55+，游玩自动防息屏，切后台自动撤销）
 * - Bonus: rewardAuthor / setCloseRetentionEnabled（9.53.3+，作者赞赏罐与关闭容器赞赏挽留）
 */

const COMMENT_MIN_VERSION = 9490; // 9.49+
const VIBRATE_MIN_VERSION = 9500; // 9.50+
const REWARD_MIN_VERSION = 9533; // 9.53.3+
const KEEP_SCREEN_MIN_VERSION = 9550; // 9.55+

let cachedClientVersion = null;
let versionPromise = null;
let lastShortVibrateTs = 0;
let lastLongVibrateTs = 0;
let keepScreenState = false;
let rewardInFlight = false;

function parseBuildVersionToClient(rawValue) {
  if (typeof rawValue !== 'number' && typeof rawValue !== 'string') return 0;
  const str = String(rawValue).trim();
  if (!/^[1-9]\d{6,}$/.test(str)) return 0;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? Math.floor(num / 1000) : 0;
}

function readSyncBuildVersion() {
  const xhs = window.xhs;
  const bv =
    xhs &&
    xhs.launchOptions &&
    xhs.launchOptions.miniToolEnv &&
    xhs.launchOptions.miniToolEnv.buildVersion;
  return parseBuildVersionToClient(bv);
}

export function resetNativeCapabilityCache() {
  cachedClientVersion = null;
  versionPromise = null;
  lastShortVibrateTs = 0;
  lastLongVibrateTs = 0;
  keepScreenState = false;
  rewardInFlight = false;
}

export async function getXhsClientVersionCached() {
  if (cachedClientVersion !== null && cachedClientVersion > 0) {
    return cachedClientVersion;
  }
  const syncVer = readSyncBuildVersion();
  if (syncVer > 0) {
    cachedClientVersion = syncVer;
    return syncVer;
  }
  const miniTool = window.xhs && window.xhs.miniTool;
  if (!miniTool || typeof miniTool.getLaunchOptions !== 'function') {
    return 0;
  }
  if (!versionPromise) {
    versionPromise = miniTool
      .getLaunchOptions()
      .then((opts) => {
        const bv = opts && opts.miniToolEnv && opts.miniToolEnv.buildVersion;
        const ver = parseBuildVersionToClient(bv);
        if (ver > 0) cachedClientVersion = ver;
        return ver;
      })
      .catch(() => 0)
      .finally(() => {
        versionPromise = null;
      });
  }
  return versionPromise;
}

/**
 * 📳 触感短震动（9.50+，type: 'light' | 'medium' | 'heavy'，带限流避免马达过载）
 */
export async function triggerVibrateShort(type = 'light') {
  const now = performance.now();
  const cooldown = type === 'heavy' ? 180 : 95;
  if (now - lastShortVibrateTs < cooldown) return false;
  lastShortVibrateTs = now;

  const miniTool = window.xhs && window.xhs.miniTool;
  if (!miniTool || typeof miniTool.vibrateShort !== 'function') return false;
  const ver = await getXhsClientVersionCached();
  if (ver > 0 && ver < VIBRATE_MIN_VERSION) return false;
  if (ver === 0) return false;

  const safeType = type === 'heavy' || type === 'medium' ? type : 'light';
  try {
    await miniTool.vibrateShort({ type: safeType });
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * 📳 触感长震动（9.50+，用于完赛庆祝 / 重大彩蛋反馈）
 */
export async function triggerVibrateLong() {
  const now = performance.now();
  if (now - lastLongVibrateTs < 400) return false;
  lastLongVibrateTs = now;

  const miniTool = window.xhs && window.xhs.miniTool;
  if (!miniTool || typeof miniTool.vibrateLong !== 'function') return false;
  const ver = await getXhsClientVersionCached();
  if (ver < VIBRATE_MIN_VERSION) return false;

  try {
    await miniTool.vibrateLong();
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * 🔆 设置屏幕常亮（9.55+，必须传真实 boolean）
 */
export async function setAppKeepScreenOn(enabled) {
  const nextVal = Boolean(enabled);
  if (keepScreenState === nextVal) return false;

  const miniTool = window.xhs && window.xhs.miniTool;
  if (!miniTool || typeof miniTool.setKeepScreenOn !== 'function') return false;
  const ver = await getXhsClientVersionCached();
  if (ver < KEEP_SCREEN_MIN_VERSION) return false;

  try {
    await miniTool.setKeepScreenOn({ keepScreenOn: nextVal });
    keepScreenState = nextVal;
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * 🫙 检测「作者赞赏罐」入口可用性（严格遵循 §3.18：小红书 App 9.53.3+ 即 9533 以上展示，低于此版本隐藏）
 */
export async function checkAuthorRewardAvailability() {
  const miniTool = window.xhs && window.xhs.miniTool;
  const isInXhsContainer = Boolean(miniTool);
  if (!isInXhsContainer) {
    // 非小红书容器（桌面预览）保留预览入口，便于调试 UI 与免费投币互动
    return {
      isInXhsContainer: false,
      clientVersion: 0,
      supported: false,
      shouldShowEntry: true,
    };
  }
  const clientVersion = await getXhsClientVersionCached();
  const hasMethod = typeof miniTool.rewardAuthor === 'function';
  const supported = hasMethod && clientVersion >= REWARD_MIN_VERSION;
  return {
    isInXhsContainer: true,
    clientVersion,
    supported,
    shouldShowEntry: supported,
  };
}

/**
 * 💛 调起小红书官方赞赏流程（§3.18 rewardAuthor，9.53.3+，防重复触发与超时挂起）
 */
export async function triggerAuthorReward() {
  if (rewardInFlight) {
    return { ok: false, busy: true, message: '赞赏窗口正在打开，请稍候~' };
  }

  const miniTool = window.xhs && window.xhs.miniTool;
  if (!miniTool || typeof miniTool.rewardAuthor !== 'function') {
    return {
      ok: false,
      mode: 'browser_preview',
      message: '当前为浏览器预览环境，请在小红书 App（9.53.3+）内打开以拉起官方赞赏面板~',
    };
  }

  const ver = await getXhsClientVersionCached();
  if (ver < REWARD_MIN_VERSION) {
    return {
      ok: false,
      mode: 'version_too_low',
      message: '当前小红书 App 版本暂不支持赞赏功能，请升级至 9.53.3+ 后体验~',
    };
  }

  rewardInFlight = true;
  let timerId = null;
  try {
    await Promise.race([
      miniTool.rewardAuthor(),
      new Promise((_, reject) => {
        timerId = setTimeout(() => {
          reject(new Error('REWARD_TIMEOUT'));
        }, 15000);
      }),
    ]);
    return {
      ok: true,
      mode: 'xhs_reward',
      message: '💛 感谢打开赞赏罐支持奶蛙小区作者！愿你每天都像奶蛙一样快乐~',
    };
  } catch (err) {
    if (err && err.message === 'REWARD_TIMEOUT') {
      return {
        ok: false,
        mode: 'timeout',
        message: '暂未收到客户端响应，请确认小红书版本或稍后再试~',
      };
    }
    const errMsg = (err && err.errMsg) || '';
    if (errMsg.indexOf('cancel') >= 0) {
      return { ok: false, mode: 'cancelled', message: '心意已收到！欢迎随时回来奶蛙小区玩~' };
    }
    return {
      ok: false,
      mode: 'failed',
      message: '当前暂未能拉起赞赏流程（需作者已在平台开通赞赏能力）~',
    };
  } finally {
    if (timerId !== null) clearTimeout(timerId);
    rewardInFlight = false;
  }
}

/**
 * 💛 设置关闭容器时是否允许拉起赞赏挽留（§3.19 setCloseRetentionEnabled，9.53.3+，必须显式布尔值）
 */
export async function setAppCloseRetentionEnabled(enabled) {
  const miniTool = window.xhs && window.xhs.miniTool;
  if (!miniTool || typeof miniTool.setCloseRetentionEnabled !== 'function') return false;
  const ver = await getXhsClientVersionCached();
  if (ver < REWARD_MIN_VERSION) return false;

  const safeBool = Boolean(enabled);
  try {
    await miniTool.setCloseRetentionEnabled({ enabled: safeBool });
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * 将 data URL 落成容器临时文件路径（供存相册、发笔记、晒评论区共用）
 */
async function ensureTempImagePath(dataUrl) {
  const miniTool = window.xhs && window.xhs.miniTool;
  if (!miniTool || typeof miniTool.writeTempFile !== 'function') {
    return { ok: false, filePath: '', reason: 'NO_CONTAINER' };
  }
  try {
    const res = await miniTool.writeTempFile({ data: dataUrl });
    const filePath = (res && res.filePath) || '';
    if (!filePath) {
      return { ok: false, filePath: '', reason: 'EMPTY_PATH' };
    }
    return { ok: true, filePath };
  } catch (err) {
    return {
      ok: false,
      filePath: '',
      reason: (err && (err.errMsg || err.message)) || 'WRITE_TEMP_FAILED',
    };
  }
}

/**
 * 📸 保存打卡照到系统相册（容器内走 writeTempFile + saveImageToPhotosAlbum；浏览器走本地下载）
 */
export async function savePostcardToAlbum(dataUrl) {
  const miniTool = window.xhs && window.xhs.miniTool;
  if (!miniTool || typeof miniTool.saveImageToPhotosAlbum !== 'function') {
    // 普通浏览器预览态兜底：触发浏览器图片下载
    try {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `milk-frog-apartment-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return { ok: true, mode: 'browser_download', message: '已在浏览器下载奶蛙小区拍立得打卡照~' };
    } catch (e) {
      return { ok: false, message: '请在小红书 App 内打开以保存到系统相册~' };
    }
  }

  let targetPath = dataUrl;
  const tempRes = await ensureTempImagePath(dataUrl);
  if (tempRes.ok && tempRes.filePath) {
    targetPath = tempRes.filePath;
  }

  try {
    await miniTool.saveImageToPhotosAlbum({ filePath: targetPath });
    return { ok: true, mode: 'xhs_album', message: '已保存高清打卡照到手机相册！' };
  } catch (err) {
    const msg = (err && err.errMsg) || '';
    if (msg.indexOf('auth') >= 0 || msg.indexOf('deny') >= 0 || msg.indexOf('cancel') >= 0) {
      return { ok: false, message: '未授予相册写入权限，无法保存图片~' };
    }
    return { ok: false, message: '保存相册失败，请稍后重试~' };
  }
}

/**
 * 📝 一键带图打开小红书笔记发布页（postNote，标题 <=20 字，正文 <=1000 字）
 */
export async function publishPostcardNote({ dataUrl, title, content }) {
  const miniTool = window.xhs && window.xhs.miniTool;
  if (!miniTool || typeof miniTool.postNote !== 'function') {
    return {
      ok: false,
      message: '当前为浏览器预览环境，请在小红书 App 内打开以一键带图发笔记~',
    };
  }

  const safeTitle = String(title || '打卡3D奶蛙小区').trim().slice(0, 20);
  const safeContent = String(content || '我在3D奶蛙小区逛了好久，快来一起玩！').trim().slice(0, 1000);

  let imageUrl = dataUrl;
  const tempRes = await ensureTempImagePath(dataUrl);
  if (tempRes.ok && tempRes.filePath) {
    imageUrl = tempRes.filePath;
  }

  try {
    await miniTool.postNote({
      title: safeTitle,
      content: safeContent,
      pageType: 'photo_publish',
      mediaInfo: {
        image_resources: [{ url: imageUrl }],
      },
    });
    return { ok: true, message: '已唤起小红书笔记发布页！' };
  } catch (err) {
    return {
      ok: false,
      message: '未能拉起笔记发布页，请确认小红书 App 版本后重试~',
    };
  }
}

/**
 * 💬 一键带图与快照晒到笔记评论区（interactionOpenApi，客户端 9.49+，媒体路径必须为临时文件句柄）
 */
export async function sharePostcardToComment({ dataUrl, content, snapshotInfo }) {
  const miniTool = window.xhs && window.xhs.miniTool;
  if (!miniTool || typeof miniTool.interactionOpenApi !== 'function') {
    return {
      ok: false,
      message: '当前为浏览器预览环境，请在小红书 App（9.49+）内打开以晒图到评论区~',
    };
  }

  const ver = await getXhsClientVersionCached();
  if (ver > 0 && ver < COMMENT_MIN_VERSION) {
    return {
      ok: false,
      message: '当前小红书版本低于 9.49，升级后即可一键带图晒到评论区~',
    };
  }

  const tempRes = await ensureTempImagePath(dataUrl);
  if (!tempRes.ok || !tempRes.filePath) {
    return {
      ok: false,
      message: '生成临时图片文件失败，暂无法附带图片评论~',
    };
  }

  let snapStr = '';
  try {
    const rawSnap = JSON.stringify(snapshotInfo || {});
    if (rawSnap.length <= 1800) {
      snapStr = rawSnap;
    }
  } catch (e) {
    snapStr = '';
  }

  const payload = {
    action: 'post_comment',
    content: String(content || '来奶蛙小区一起逛逛吧！').trim().slice(0, 300),
    media_bean: [
      {
        media_type: 'image',
        cover_image_url: tempRes.filePath,
      },
    ],
  };
  if (snapStr) {
    payload.miniToolSnapshotInfo = snapStr;
  }

  try {
    const res = await miniTool.interactionOpenApi({
      payload,
      saveToAlbum: true,
    });
    if (res && res.routed === false) {
      return { ok: false, message: '当前入口暂不支持直接跳转评论区~' };
    }
    return { ok: true, message: '已为你拉起评论区并附上打卡照！' };
  } catch (err) {
    return { ok: false, message: '未能唤起评论区，请稍后重试~' };
  }
}

/**
 * 离线 2D Canvas 合成精美「奶蛙小区」拍立得打卡明信片（兼容 Chrome 61，零 roundRect 依赖）
 */
export function composePolaroidPostcard({
  sourceCanvas,
  zoneIcon,
  zoneName,
  zoneDesc,
  coins,
  subtitle,
}) {
  const outW = 900;
  const outH = 1100;
  const off = document.createElement('canvas');
  off.width = outW;
  off.height = outH;
  const ctx = off.getContext('2d');

  const fillRoundedRect = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  // 1. 暖奶黄拍立得外框背景
  const bgGrad = ctx.createLinearGradient(0, 0, outW, outH);
  bgGrad.addColorStop(0, '#fff9e6');
  bgGrad.addColorStop(1, '#ffefd0');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, outW, outH);

  // 2. 卡通深棕外描边装饰框
  fillRoundedRect(24, 24, outW - 48, outH - 48, 36);
  ctx.fillStyle = '#fffdf6';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#4a3c1e';
  ctx.stroke();

  // 3. 3D 截图裁切居中绘制（804 × 740 居中画幅）
  const photoX = 48;
  const photoY = 52;
  const photoW = outW - 96;
  const photoH = 740;

  ctx.save();
  fillRoundedRect(photoX, photoY, photoW, photoH, 24);
  ctx.clip();

  const sw = sourceCanvas.width || 1;
  const sh = sourceCanvas.height || 1;
  const srcRatio = sw / sh;
  const dstRatio = photoW / photoH;
  let sx = 0;
  let sy = 0;
  let sCropW = sw;
  let sCropH = sh;
  if (srcRatio > dstRatio) {
    sCropW = sh * dstRatio;
    sx = (sw - sCropW) * 0.5;
  } else {
    sCropH = sw / dstRatio;
    sy = (sh - sCropH) * 0.5;
  }
  ctx.drawImage(sourceCanvas, sx, sy, sCropW, sCropH, photoX, photoY, photoW, photoH);
  ctx.restore();

  // 照片边框
  fillRoundedRect(photoX, photoY, photoW, photoH, 24);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#4a3c1e';
  ctx.stroke();

  // 左上角房间打卡水印胶囊
  fillRoundedRect(photoX + 20, photoY + 20, 340, 56, 28);
  ctx.fillStyle = 'rgba(255, 250, 232, 0.92)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#4a3c1e';
  ctx.stroke();
  ctx.fillStyle = '#3a2f17';
  ctx.font = 'bold 26px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${zoneIcon || '🏠'} ${zoneName || '奶蛙小区'}`, photoX + 42, photoY + 49, 296);

  // 右上角金币胶囊
  fillRoundedRect(photoX + photoW - 188, photoY + 20, 168, 56, 28);
  ctx.fillStyle = 'rgba(251, 212, 80, 0.94)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#4a3c1e';
  ctx.stroke();
  ctx.fillStyle = '#3a2f17';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`🪙 ${Number(coins) || 0}`, photoX + photoW - 104, photoY + 49);

  // 4. 底部拍立得留白文案区
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3a2f17';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`奶蛙小区 · ${zoneName || '奇趣探索'}`, 56, 858, outW - 112);

  ctx.fillStyle = '#6f5c39';
  ctx.font = 'bold 24px sans-serif';
  const descLine = subtitle || zoneDesc || '3D 卡通小区漫游 · 换装 / 飙车 / 吸猫 / 阳光沙滩';
  ctx.fillText(descLine, 56, 916, outW - 112);

  // 底部分割虚线 & 落款标签
  ctx.strokeStyle = 'rgba(74, 60, 30, 0.25)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(56, 966);
  ctx.lineTo(outW - 56, 966);
  ctx.stroke();
  ctx.setLineDash([]);

  const now = new Date();
  const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  ctx.fillStyle = '#8d7548';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`📸 打卡留念  |  ${dateStr}`, 56, 1018);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#c26d1f';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('小红书小工具 · 奶蛙小区 3D', outW - 56, 1018);

  return off.toDataURL('image/png');
}
