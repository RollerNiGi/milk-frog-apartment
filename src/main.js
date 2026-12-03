import * as THREE from 'three';
import { installSafeTextureLoader } from './utils/safeTextureLoader.js';
import * as toonFactory from './utils/toonFactory.js';
import { ZoneManager } from './core/ZoneManager.js';
import Lobby1FZone from './zones/Lobby1FZone.js';

// 启动即安装网页版安全贴图加载器（暖色占位 + 自动重试 + 内存缓存，杜绝贴图纯黑）
installSafeTextureLoader();
import { PlayerAvatar, AVATAR_STYLE_CONFIG } from './core/PlayerAvatar.js';
import { soundFX } from './utils/soundFX.js';
import { createWebLeaderboard } from './utils/webLeaderboard.js';
import { XhsAvatarArchive } from './utils/xhsAvatarArchive.js';
import { XhsAiConcierge } from './utils/xhsAiConcierge.js';
import {
  triggerVibrateShort,
  triggerVibrateLong,
  setAppKeepScreenOn,
  checkAuthorRewardAvailability,
  triggerAuthorReward,
  setAppCloseRetentionEnabled,
  savePostcardToAlbum,
  publishPostcardNote,
  sharePostcardToComment,
  composePolaroidPostcard,
} from './utils/xhsNativeCapabilities.js';
import { CatCatchGame } from './games/CatCatchGame.js';
import { NaidanPopGame } from './games/NaidanPopGame.js';

// 暴露轻量运行时命名空间，供离线经典脚本分区域按需挂载（无 ES Module / 无 eval）
window.__MILKFROG_RUNTIME__ = { THREE, toonFactory };
window.__MILKFROG_ZONES__ = window.__MILKFROG_ZONES__ || {};

// Chrome 61 Flex gap 布局行为检测（仅在首屏前检测一次）
(function detectFlexGapSupport() {
  try {
    const flex = document.createElement('div');
    flex.style.position = 'absolute';
    flex.style.visibility = 'hidden';
    flex.style.display = 'flex';
    flex.style.flexDirection = 'column';
    flex.style.rowGap = '1px';
    flex.appendChild(document.createElement('div'));
    flex.appendChild(document.createElement('div'));
    document.body.appendChild(flex);
    const supported = flex.scrollHeight === 1;
    flex.parentNode.removeChild(flex);
    if (supported) {
      document.documentElement.classList.add('supports-flex-gap');
    }
  } catch (e) {
    // 保持基线 margin 布局
  }
})();

// 同步小红书容器安全区与顶部关闭/胶囊按钮避让（遵循 getWindowInfo §3.11 规范）
function applyHostWindowAvoidance(info) {
  if (!info) return;
  const winW = Number(info.windowWidth) || window.innerWidth || 375;
  const safeTop = info.safeArea && typeof info.safeArea.top === 'number'
    ? Math.max(0, info.safeArea.top)
    : Number(info.statusBarHeight) || 0;

  if (safeTop > 0) {
    document.documentElement.style.setProperty('--safe-area-inset-top', `${Math.ceil(safeTop)}px`);
  }

  let leftObstacleBottom = 0;
  let rightObstacleBottom = 0;
  const buttons = info.menuButtons;
  if (buttons && typeof buttons === 'object') {
    const rects = [buttons.capsule, buttons.back, buttons.me, buttons.share];
    for (let i = 0; i < rects.length; i += 1) {
      const r = rects[i];
      if (!r || !(r.width > 0 && r.height > 0)) continue;
      const bottom = typeof r.bottom === 'number' ? r.bottom : (Number(r.top) || 0) + r.height;
      const left = Number(r.left) || 0;
      if (left >= winW * 0.45) {
        rightObstacleBottom = Math.max(rightObstacleBottom, bottom);
      } else {
        leftObstacleBottom = Math.max(leftObstacleBottom, bottom);
      }
    }
  }

  // 右上角避让宿主胶囊/关闭按钮，至少保留 12px 间距；未返回矩形时在容器内仍保守留出 safeTop + 60px
  const topRightPx = Math.ceil(Math.max(rightObstacleBottom > 0 ? rightObstacleBottom + 12 : safeTop + 60, safeTop + 60));
  document.documentElement.style.setProperty('--host-top-right-offset', `${topRightPx}px`);

  if (leftObstacleBottom > 0) {
    const topLeftPx = Math.ceil(leftObstacleBottom + 10);
    document.documentElement.style.setProperty('--host-top-left-offset', `${topLeftPx}px`);
  }
}

function syncHostWindowSafeArea() {
  document.documentElement.style.setProperty('--app-height', `${window.innerHeight}px`);
  const xhs = window.xhs;
  const miniTool = xhs && xhs.miniTool;
  if (!xhs) return;

  // 在小工具容器内立即先给保守顶部避让（防止 getWindowInfo 异步返回前按钮短暂被关闭按钮遮挡）
  if (!document.documentElement.style.getPropertyValue('--host-top-right-offset')) {
    document.documentElement.style.setProperty(
      '--host-top-right-offset',
      'calc(64px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))'
    );
  }

  if (!miniTool || typeof miniTool.getWindowInfo !== 'function') return;
  try {
    const maybePromise = miniTool.getWindowInfo();
    if (maybePromise && typeof maybePromise.then === 'function') {
      maybePromise
        .then((info) => {
          applyHostWindowAvoidance(info);
        })
        .catch(() => {});
    }
  } catch (e) {
    // 忽略宿主版本差异，保留保守安全区避让
  }
}

// 经典脚本按需加载器（离线 zip 环境分区域加载，严格同源外置 script，零 type="module"）
const pendingZoneScripts = {};
function loadClassicZone(zoneId, scriptPath) {
  if (window.__MILKFROG_ZONES__ && window.__MILKFROG_ZONES__[zoneId]) {
    return Promise.resolve({ default: window.__MILKFROG_ZONES__[zoneId] });
  }
  if (pendingZoneScripts[zoneId]) {
    return pendingZoneScripts[zoneId];
  }
  const promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = scriptPath;
    script.async = false;
    script.onload = () => {
      delete pendingZoneScripts[zoneId];
      const ZoneCtor = window.__MILKFROG_ZONES__ && window.__MILKFROG_ZONES__[zoneId];
      if (!ZoneCtor) {
        reject(new Error(`区域脚本未注册: ${zoneId}`));
        return;
      }
      resolve({ default: ZoneCtor });
    };
    script.onerror = () => {
      delete pendingZoneScripts[zoneId];
      if (script.parentNode) script.parentNode.removeChild(script);
      reject(new Error(`加载区域脚本失败: ${scriptPath}`));
    };
    document.body.appendChild(script);
  });
  pendingZoneScripts[zoneId] = promise;
  return promise;
}

// ==================== DOM 引用 ====================
const canvas = document.getElementById('webgl-canvas');
const transitionEl = document.getElementById('zone-transition');
const transitionTitle = document.getElementById('transition-title');
const transitionSub = document.getElementById('transition-sub');
const loadingProgress = document.getElementById('loading-progress');

const zoneIconEl = document.getElementById('zone-icon');
const zoneNameEl = document.getElementById('zone-name');
const zoneDescEl = document.getElementById('zone-desc');
const coinPillEl = document.getElementById('coin-pill');
const coinBalanceEl = document.getElementById('coin-balance');
const memStatsEl = document.getElementById('mem-stats');
const loaderLogEl = document.getElementById('loader-log');
const zoneLoaderPanel = document.getElementById('zone-loader-panel');
const zonePanelToggle = document.getElementById('zone-panel-toggle');
const btnCollapseZone = document.getElementById('btn-collapse-zone');
const zoneChips = Array.from(document.querySelectorAll('.zone-chip'));

const mobileJoystickEl = document.getElementById('mobile-joystick');
const joystickKnobEl = document.getElementById('joystick-knob');
const btnMobileSprint = document.getElementById('btn-mobile-sprint');
const mobileSprintLabel = document.getElementById('mobile-sprint-label');
const btnMobileInteract = document.getElementById('btn-mobile-interact');
const mobileInteractIcon = document.getElementById('mobile-interact-icon');
const mobileInteractText = document.getElementById('mobile-interact-text');

const btnCameraMode = document.getElementById('btn-camera-mode');
const cameraModeLabel = document.getElementById('camera-mode-label');
const btnTimeMode = document.getElementById('btn-time-mode');
const timeModeIcon = document.getElementById('time-mode-icon');
const timeModeLabel = document.getElementById('time-mode-label');
const btnSound = document.getElementById('btn-sound');
const soundIcon = document.getElementById('sound-icon');
const topRightDrawer = document.getElementById('top-right-drawer');
const btnToggleTopActions = document.getElementById('btn-toggle-top-actions');
const topActionsCaret = document.getElementById('top-actions-caret');
const btnPhotoSnap = document.getElementById('btn-photo-snap');

function setTopRightMenuExpanded(expanded) {
  if (!topRightDrawer) return;
  const isOpen = Boolean(expanded);
  topRightDrawer.classList.toggle('collapsed', !isOpen);
  if (btnToggleTopActions) {
    btnToggleTopActions.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }
  if (topActionsCaret) {
    topActionsCaret.textContent = isOpen ? '▴' : '▾';
  }
}

if (btnToggleTopActions) {
  btnToggleTopActions.addEventListener('click', (e) => {
    e.stopPropagation();
    soundFX.playSwitch();
    const currentlyCollapsed = topRightDrawer && topRightDrawer.classList.contains('collapsed');
    setTopRightMenuExpanded(Boolean(currentlyCollapsed));
  });
}

// 点击画布或其他空白区域时自动收起右上角工具抽屉，保持画面清爽
document.addEventListener('pointerdown', (e) => {
  if (!topRightDrawer || topRightDrawer.classList.contains('collapsed')) return;
  if (topRightDrawer.contains(e.target)) return;
  setTopRightMenuExpanded(false);
});

const postcardOverlay = document.getElementById('photo-postcard-overlay');
const postcardCloseBtn = document.getElementById('postcard-close');
const postcardPreviewImg = document.getElementById('postcard-preview-img');
const postcardTitleInput = document.getElementById('postcard-title-input');
const postcardContentInput = document.getElementById('postcard-content-input');
const btnPostcardAi = document.getElementById('btn-postcard-ai');
const btnPostcardSave = document.getElementById('btn-postcard-save');
const btnPostcardNote = document.getElementById('btn-postcard-note');
const btnPostcardComment = document.getElementById('btn-postcard-comment');

let currentPostcardDataUrl = '';
let currentPostcardZoneId = 'lobby1F';

function isPostcardOpen() {
  return Boolean(postcardOverlay && !postcardOverlay.classList.contains('hidden'));
}

function closePostcardModal() {
  if (!postcardOverlay) return;
  postcardOverlay.classList.add('hidden');
}

function capturePostcardSnapshot(opts = {}) {
  if (!postcardOverlay || zoneManager.isTransitioning) return;
  keys.clear();
  if (joystickState.pointerId !== null) resetJoystick();
  hideModal();
  closeWardrobe(true);
  closeAiConcierge();
  closeRewardJar();
  closeVendingMachine();

  // 同步渲染一帧干净的 3D 画布，确保 WebGL 截屏始终清晰（无需 preserveDrawingBuffer 开销）
  renderer.render(scene, camera);

  const zId = zoneManager.currentZoneId || 'lobby1F';
  const meta = zoneManager.getZoneMeta(zId) || {
    icon: '🏠',
    name: '奶蛙小区',
    desc: '3D 卡通小区漫游',
  };
  currentPostcardZoneId = zId;

  currentPostcardDataUrl = composePolaroidPostcard({
    sourceCanvas: canvas,
    zoneIcon: meta.icon,
    zoneName: meta.name,
    zoneDesc: meta.desc,
    coins: coinBalance,
    subtitle: opts.subtitle || '',
  });

  if (postcardPreviewImg) {
    postcardPreviewImg.src = currentPostcardDataUrl;
  }
  if (postcardTitleInput) {
    const defTitle = opts.title || `打卡奶蛙小区·${meta.name}`;
    postcardTitleInput.value = String(defTitle).slice(0, 20);
  }
  if (postcardContentInput) {
    const defContent =
      opts.content ||
      `在 3D 奶蛙小区【${meta.name}】打卡留念！已攒到 ${coinBalance} 枚金币，快来一起逛房间、吸猫、飙卡丁车吧~ #奶蛙小区`;
    postcardContentInput.value = defContent;
  }

  soundFX.playChime();
  triggerVibrateShort('light');
  postcardOverlay.classList.remove('hidden');
}

if (btnPhotoSnap) {
  btnPhotoSnap.addEventListener('click', (e) => {
    e.stopPropagation();
    setTopRightMenuExpanded(false);
    capturePostcardSnapshot();
  });
}
if (postcardCloseBtn) {
  postcardCloseBtn.addEventListener('click', () => {
    soundFX.playSwitch();
    closePostcardModal();
  });
}
if (postcardOverlay) {
  postcardOverlay.addEventListener('click', (e) => {
    if (e.target === postcardOverlay) closePostcardModal();
  });
}
if (btnPostcardSave) {
  btnPostcardSave.addEventListener('click', async () => {
    if (!currentPostcardDataUrl) return;
    btnPostcardSave.disabled = true;
    triggerVibrateShort('medium');
    const res = await savePostcardToAlbum(currentPostcardDataUrl);
    btnPostcardSave.disabled = false;
    soundFX.playPop();
    showToast(res.ok ? '💾' : '💡', res.message, 3200);
  });
}
if (btnPostcardNote) {
  btnPostcardNote.addEventListener('click', async () => {
    if (!currentPostcardDataUrl) return;
    btnPostcardNote.disabled = true;
    triggerVibrateShort('medium');
    const res = await publishPostcardNote({
      dataUrl: currentPostcardDataUrl,
      title: postcardTitleInput ? postcardTitleInput.value : '',
      content: postcardContentInput ? postcardContentInput.value : '',
    });
    btnPostcardNote.disabled = false;
    soundFX.playChime();
    showToast(res.ok ? '📝' : '💡', res.message, 3400);
  });
}
if (btnPostcardComment) {
  btnPostcardComment.addEventListener('click', async () => {
    if (!currentPostcardDataUrl) return;
    btnPostcardComment.disabled = true;
    triggerVibrateShort('medium');
    const res = await sharePostcardToComment({
      dataUrl: currentPostcardDataUrl,
      content: postcardContentInput ? postcardContentInput.value : '',
      snapshotInfo: {
        zone: currentPostcardZoneId,
        coins: coinBalance,
      },
    });
    btnPostcardComment.disabled = false;
    soundFX.playChime();
    showToast(res.ok ? '💬' : '💡', res.message, 3400);
  });
}
if (btnPostcardAi) {
  btnPostcardAi.addEventListener('click', async () => {
    if (aiConcierge.isBusy) return;
    const meta = zoneManager.getZoneMeta(currentPostcardZoneId) || { name: '奶蛙小区' };
    btnPostcardAi.disabled = true;
    btnPostcardAi.textContent = '✨ 生成中...';
    triggerVibrateShort('light');
    const res = await aiConcierge.ask(
      `我正在3D奶蛙小区的「${meta.name}」拍照打卡，现有${coinBalance}枚金币，请用60字以内帮我写一段活泼种草的小红书打卡正文（不要带标题前缀，直接输出正文）`
    );
    btnPostcardAi.disabled = false;
    btnPostcardAi.textContent = '✨ AI 写文案';
    if (res.ok && res.reply && postcardContentInput) {
      postcardContentInput.value = res.reply.slice(0, 300);
      soundFX.playPop();
      showToast('✨', '已由 AI 帮你生成全新小红书打卡文案！', 2400);
    } else {
      showToast('💡', res.errorText || 'AI 文案生成暂不可用，你可以直接自由编辑哦~', 2600);
    }
  });
}

// ==================== 🫙 奶蛙作者赞赏罐（小红书 9.53.3+ rewardAuthor & 关闭挽留） ====================
const btnRewardJar = document.getElementById('btn-reward-jar');
const rewardJarOverlay = document.getElementById('reward-jar-overlay');
const rewardJarCloseBtn = document.getElementById('reward-jar-close');
const rewardJarEmblem = document.getElementById('reward-jar-emblem');
const rewardJarCheersText = document.getElementById('reward-jar-cheers-text');
const btnRewardXhs = document.getElementById('btn-reward-xhs');
const btnRewardCheer = document.getElementById('btn-reward-cheer');
const rewardJarStatus = document.getElementById('reward-jar-status');

let rewardCheerCount = 0;
let rewardAvailability = {
  isInXhsContainer: false,
  clientVersion: 0,
  supported: false,
  shouldShowEntry: false,
};

function renderRewardCheerCount() {
  if (rewardJarCheersText) {
    rewardJarCheersText.textContent = `已收到 ${rewardCheerCount} 枚加油奶蛙币`;
  }
}

async function loadRewardCheersFromContainer() {
  try {
    const raw = webStorageRead('milkfrog_reward_cheers');
    if (raw !== null && raw !== undefined) {
      const parsed = Number(JSON.parse(raw));
      if (Number.isFinite(parsed) && parsed >= 0) {
        rewardCheerCount = Math.floor(parsed);
        renderRewardCheerCount();
      }
    }
  } catch (e) {
    // 忽略未初始化缓存
  }
}

async function saveRewardCheersToContainer() {
  webStorageWrite('milkfrog_reward_cheers', JSON.stringify(rewardCheerCount));
}

async function syncAuthorRewardEntry() {
  rewardAvailability = {
    isInXhsContainer: false,
    clientVersion: 0,
    supported: false,
    shouldShowEntry: true,
  };
  if (btnRewardJar) {
    btnRewardJar.classList.remove('hidden');
  }
  if (btnRewardXhs) {
    // 网页版仅保留免费投币加油彩蛋，隐藏小红书端内官方赞赏按钮
    btnRewardXhs.classList.add('hidden');
  }
}

function isRewardJarOpen() {
  return Boolean(rewardJarOverlay && !rewardJarOverlay.classList.contains('hidden'));
}

function closeRewardJar() {
  if (!rewardJarOverlay) return;
  rewardJarOverlay.classList.add('hidden');
}

async function openRewardJar() {
  if (!rewardJarOverlay || zoneManager.isTransitioning) return;
  keys.clear();
  if (joystickState.pointerId !== null) resetJoystick();
  hideModal();
  closeWardrobe(true);
  closeAiConcierge();
  closePostcardModal();

  await syncAuthorRewardEntry();
  renderRewardCheerCount();
  if (rewardJarStatus) {
    rewardJarStatus.textContent = '点击上方按钮免费投一枚加油奶蛙币，浏览器本地会自动保存你的应援记录~';
  }
  rewardJarOverlay.classList.remove('hidden');
}

if (btnRewardJar) {
  btnRewardJar.addEventListener('click', (e) => {
    e.stopPropagation();
    setTopRightMenuExpanded(false);
    soundFX.playCoin();
    triggerVibrateShort('light');
    openRewardJar();
  });
}

if (rewardJarCloseBtn) {
  rewardJarCloseBtn.addEventListener('click', () => {
    soundFX.playSwitch();
    closeRewardJar();
  });
}

if (rewardJarOverlay) {
  rewardJarOverlay.addEventListener('click', (e) => {
    if (e.target === rewardJarOverlay) closeRewardJar();
  });
}

if (btnRewardCheer) {
  btnRewardCheer.addEventListener('click', () => {
    rewardCheerCount += 1;
    renderRewardCheerCount();
    saveRewardCheersToContainer();
    soundFX.playCoin();
    triggerVibrateShort('medium');
    if (rewardJarEmblem) {
      rewardJarEmblem.classList.remove('pop');
      // 触发一次轻量重绘让 Q 弹动效可连续播放
      void rewardJarEmblem.offsetWidth;
      rewardJarEmblem.classList.add('pop');
      setTimeout(() => rewardJarEmblem.classList.remove('pop'), 240);
    }
    if (zoneManager.currentZone && typeof zoneManager.currentZone.rewardJarBounce === 'number') {
      zoneManager.currentZone.rewardJarBounce = 1.0;
    }
    const cheers = [
      '叮当！收到你的加油奶蛙币，作者创作动力 +100%！',
      '铛啷~ 赞赏罐又沉甸甸了一点，感谢你喜欢奶蛙小区！',
      '收到暖心应援！奶蛙举起小手向你比心 🐸💛',
    ];
    const msg = cheers[(rewardCheerCount - 1) % cheers.length];
    if (rewardJarStatus) rewardJarStatus.textContent = msg;
    showToast('🪙', msg, 2400);
  });
}

if (btnRewardXhs) {
  btnRewardXhs.addEventListener('click', async () => {
    btnRewardXhs.disabled = true;
    const prevLabel = btnRewardXhs.textContent;
    btnRewardXhs.textContent = '💛 正在打开赞赏面板...';
    triggerVibrateShort('medium');
    const res = await triggerAuthorReward();
    btnRewardXhs.disabled = false;
    btnRewardXhs.textContent = prevLabel;
    if (rewardJarStatus) {
      rewardJarStatus.textContent = res.message;
    }
    if (res.ok) {
      soundFX.playChime();
      triggerVibrateLong();
      showToast('💛', res.message, 3200);
    } else {
      showToast('💡', res.message, 3000);
    }
  });
}

const roomCustomizer = document.getElementById('room-customizer');
const customizerToggle = document.getElementById('customizer-toggle');
const btnCollapseCustomizer = document.getElementById('btn-collapse-customizer');
const wallSwatches = Array.from(document.querySelectorAll('#wall-swatches .swatch'));
const rugSwatches = Array.from(document.querySelectorAll('#rug-swatches .swatch'));

const crosshairEl = document.getElementById('crosshair');
const interactPromptEl = document.getElementById('interact-prompt');
const interactLabelEl = document.getElementById('interact-label');
const toastBubbleEl = document.getElementById('toast-bubble');
const toastEmojiEl = document.getElementById('toast-emoji');
const toastTextEl = document.getElementById('toast-text');

const modalOverlay = document.getElementById('modal-overlay');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const modalClose = document.getElementById('modal-close');
const wardrobePanel = document.getElementById('wardrobe-panel');
const wardrobeTitleEl = document.getElementById('wardrobe-title');
const wardrobeSyncBar = document.getElementById('wardrobe-sync-bar');
const wardrobeSyncText = document.getElementById('wardrobe-sync-text');
const wardrobeSyncRetry = document.getElementById('wardrobe-sync-retry');
const wardrobeBody = document.getElementById('wardrobe-body');
const wardrobeClose = document.getElementById('wardrobe-close');
const wardrobeTurnBtn = document.getElementById('wardrobe-turn');
const wardrobeRandomBtn = document.getElementById('wardrobe-random');
const webglFallbackEl = document.getElementById('webgl-fallback');
const fallbackTitleEl = document.getElementById('fallback-title');
const fallbackSubEl = document.getElementById('fallback-sub');

const kartHudEl = document.getElementById('kart-hud');
const kartModeTagEl = document.getElementById('kart-mode-tag');
const kartLapTextEl = document.getElementById('kart-lap-text');
const kartTimerTextEl = document.getElementById('kart-timer-text');
const kartCoinsTextEl = document.getElementById('kart-coins-text');
const kartCountdownEl = document.getElementById('kart-countdown');
const kartSpeedValEl = document.getElementById('kart-speed-val');
const kartNitroFillEl = document.getElementById('kart-nitro-fill');
const kartDriftBadgeEl = document.getElementById('kart-drift-badge');
const btnKartItem = document.getElementById('btn-kart-item');
const kartItemLabelEl = document.getElementById('kart-item-label');
const btnKartDrift = document.getElementById('btn-kart-drift');
const btnKartRace = document.getElementById('btn-kart-race');
const kartRaceLabelEl = document.getElementById('kart-race-label');
const btnKartPaint = document.getElementById('btn-kart-paint');

const aiComputerOverlay = document.getElementById('ai-computer-overlay');
const aiPcCloseBtn = document.getElementById('ai-pc-close');
const aiPcClearBtn = document.getElementById('ai-pc-clear');
const aiPcStatusEl = document.getElementById('ai-pc-status');
const aiChatMessagesEl = document.getElementById('ai-chat-messages');
const aiChatFormEl = document.getElementById('ai-chat-form');
const aiChatInputEl = document.getElementById('ai-chat-input');
const aiChatSendBtn = document.getElementById('ai-chat-send');
const aiModelBtns = Array.from(document.querySelectorAll('#ai-model-switch .ai-model-btn'));
const aiQuickChips = Array.from(document.querySelectorAll('#ai-quick-prompts .ai-quick-chip'));

const aiConcierge = new XhsAiConcierge();
let aiHistoryLoaded = false;

function isAiComputerOpen() {
  return Boolean(aiComputerOverlay && !aiComputerOverlay.classList.contains('hidden'));
}

function appendAiBubble(role, text) {
  if (!aiChatMessagesEl) return null;
  const row = document.createElement('div');
  row.className = `ai-msg-row ${role}`;
  const bubble = document.createElement('div');
  bubble.className = 'ai-msg-bubble';
  // 按小红书 AI 文档规范：模型输出仅按纯文本渲染，禁止 innerHTML
  bubble.textContent = text;
  row.appendChild(bubble);
  aiChatMessagesEl.appendChild(row);
  aiChatMessagesEl.scrollTop = aiChatMessagesEl.scrollHeight;
  return row;
}

function updateAiStatusText(extra = '') {
  if (!aiPcStatusEl) return;
  if (extra) {
    aiPcStatusEl.textContent = extra;
    return;
  }
  aiPcStatusEl.textContent = aiConcierge.hasNativeAI()
    ? '✨ 已接入小红书 AI（内测）'
    : '💡 浏览器预览模式（App 内直连 AI）';
}

function renderAiChatMessages() {
  if (!aiChatMessagesEl) return;
  aiChatMessagesEl.textContent = '';
  if (aiConcierge.history.length === 0) {
    appendAiBubble(
      'assistant',
      '你好呀！我是奶蛙小区 1F 前台 AI 智能电脑管家 🤖\n可以问我小区各楼层房间攻略、B1 赛车秘籍，或让我帮你写小红书逛小区打卡文案~'
    );
  } else {
    aiConcierge.history.forEach((m) => {
      appendAiBubble(m.role === 'user' ? 'user' : 'assistant', m.content);
    });
  }
}

async function openAiConcierge() {
  keys.clear();
  if (joystickState.pointerId !== null) resetJoystick();
  closeWardrobe(true);
  closePostcardModal();
  closeRewardJar();
  closeVendingMachine();

  modalTitle.textContent = '💻 1F 前台 · 奶蛙小区导览电脑';
  modalBody.textContent = '';

  const intro = document.createElement('div');
  intro.className = 'notice-item';
  const introTitle = document.createElement('strong');
  introTitle.textContent = '🗺️ 欢迎使用 1F 前台导览终端（网页版）';
  intro.appendChild(introTitle);
  intro.appendChild(
    document.createTextNode('点击下方任意热门地点即可一键直达，所有金币、道具与穿搭都会自动保存在浏览器本地~')
  );
  modalBody.appendChild(intro);

  const spots = [
    { zoneId: 'basementB1', icon: '🏎️', name: 'B1 地下卡丁车大赛道', desc: '漂移小喷 · 3 圈计时赛赢金币' },
    { zoneId: 'gym1F', icon: '🏋️', name: '1F 奶蛙元气健身房', desc: '举铁卧推 · 力举地球猛男奶蛙画' },
    { zoneId: 'room101', icon: '🧊', name: '101 二奶闺房 & 蔚蓝露台', desc: '通透冰蓝美学 · 无边镜面水池' },
    { zoneId: 'myRoom', icon: '🛏️', name: '201 作者的房间', desc: '衣柜 360° 换装 · 奶蛙作者赞赏罐' },
    { zoneId: 'room202', icon: '🐱', name: '202 干脆面的房间', desc: '接小鱼干小游戏赚金币' },
    { zoneId: 'room203', icon: '🥚', name: '203 奶蛋的房间', desc: '戳戳奶蛋大作战赚金币' },
    { zoneId: 'room402', icon: '🩷', name: '402 奶蛙三宝屋', desc: '粉色奶蛙团 · 奶黄猫猫团 · 旋风奶蛙' },
    { zoneId: 'room404', icon: '🐭', name: '404 饲养员办公室', desc: '满屋 6 只奶鼠与 7 颗奶蛋开饭狂欢' },
    { zoneId: 'room405', icon: '🧹', name: '405 保洁办公室', desc: '中央奶蛙主管 & 橘子保洁团' },
    { zoneId: 'room406', icon: '🐱', name: '406 🐭🐱 猫咪乐园', desc: '满屋 14 只不同花色小猫咪' },
  ];

  const list = document.createElement('div');
  list.className = 'elevator-list';
  spots.forEach((sp) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'elevator-btn';
    const left = document.createElement('span');
    left.className = 'elev-code';
    left.textContent = sp.icon;
    const mid = document.createElement('span');
    mid.className = 'elev-info';
    const nEl = document.createElement('strong');
    nEl.textContent = sp.name;
    const dEl = document.createElement('span');
    dEl.textContent = sp.desc;
    mid.appendChild(nEl);
    mid.appendChild(dEl);
    const go = document.createElement('span');
    go.className = 'elev-tag';
    go.textContent = '直达 →';
    btn.appendChild(left);
    btn.appendChild(mid);
    btn.appendChild(go);
    btn.addEventListener('click', () => {
      hideModal();
      soundFX.playDoorOpen();
      zoneManager.loadZone(sp.zoneId, 'default', zoneContext);
    });
    list.appendChild(btn);
  });

  modalBody.appendChild(list);
  modalOverlay.classList.remove('hidden');
}

function closeAiConcierge() {
  if (!aiComputerOverlay) return;
  aiComputerOverlay.classList.add('hidden');
}

async function submitAiPrompt(rawText) {
  const text = String(rawText || '').trim();
  if (!text || aiConcierge.isBusy) return;

  if (aiChatInputEl) aiChatInputEl.value = '';
  if (aiChatSendBtn) aiChatSendBtn.disabled = true;

  appendAiBubble('user', text);
  const thinkingRow = appendAiBubble('assistant', '🤖 AI 管家正在思考中...');
  updateAiStatusText('⏳ 正在调用小红书 AI 生成...');

  const res = await aiConcierge.ask(text);
  if (thinkingRow && thinkingRow.parentNode) {
    thinkingRow.parentNode.removeChild(thinkingRow);
  }
  if (aiChatSendBtn) aiChatSendBtn.disabled = false;

  if (res.ok) {
    appendAiBubble('assistant', res.reply);
    soundFX.playPop();
    if (res.requestId) {
      console.log('AI request_id:', res.requestId);
      updateAiStatusText(`✅ 生成完成 (${res.requestId.slice(0, 8)})`);
    } else {
      updateAiStatusText();
    }
  } else {
    appendAiBubble('error', res.errorText);
    soundFX.playSwitch();
    updateAiStatusText(res.errorCode ? `⚠️ ${res.errorCode}` : '⚠️ 暂未获取到回复');
  }
}

if (aiPcCloseBtn) {
  aiPcCloseBtn.addEventListener('click', () => {
    soundFX.playSwitch();
    closeAiConcierge();
  });
}
if (aiComputerOverlay) {
  aiComputerOverlay.addEventListener('click', (e) => {
    if (e.target === aiComputerOverlay) closeAiConcierge();
  });
}
if (aiPcClearBtn) {
  aiPcClearBtn.addEventListener('click', async () => {
    if (aiConcierge.isBusy) return;
    soundFX.playSwitch();
    await aiConcierge.clearHistory();
    renderAiChatMessages();
    updateAiStatusText();
  });
}
aiModelBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (aiConcierge.isBusy) return;
    const modelId = btn.dataset.model;
    aiConcierge.setModel(modelId);
    aiModelBtns.forEach((b) => b.classList.toggle('active', b === btn));
    soundFX.playSwitch();
    updateAiStatusText(`已切换模型：${btn.textContent}`);
  });
});
aiQuickChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    if (aiConcierge.isBusy) return;
    submitAiPrompt(chip.dataset.prompt || '');
  });
});
if (aiChatFormEl) {
  aiChatFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    submitAiPrompt(aiChatInputEl ? aiChatInputEl.value : '');
  });
}

let mobileDrift = false;

function updateKartHud(state) {
  if (!kartHudEl) return;
  if (!state || !state.visible) {
    kartHudEl.classList.add('hidden');
    mobileDrift = false;
    if (btnKartDrift) btnKartDrift.classList.remove('active');
    return;
  }
  kartHudEl.classList.remove('hidden');
  if (kartModeTagEl && state.modeText !== undefined) kartModeTagEl.textContent = state.modeText;
  if (kartLapTextEl && state.lapText !== undefined) kartLapTextEl.textContent = state.lapText;
  if (kartTimerTextEl && state.timerText !== undefined) kartTimerTextEl.textContent = state.timerText;
  if (kartCoinsTextEl && state.coinsText !== undefined) kartCoinsTextEl.textContent = state.coinsText;
  if (kartSpeedValEl && state.speedKmh !== undefined) kartSpeedValEl.textContent = String(state.speedKmh);
  if (kartNitroFillEl && state.nitroPct !== undefined) {
    kartNitroFillEl.style.width = `${Math.max(0, Math.min(100, state.nitroPct)).toFixed(1)}%`;
  }
  if (kartDriftBadgeEl && state.driftText !== undefined) {
    kartDriftBadgeEl.textContent = state.driftText;
    kartDriftBadgeEl.classList.toggle('charging', Boolean(state.isDrifting));
  }
  if (kartItemLabelEl && state.itemLabel !== undefined) {
    kartItemLabelEl.textContent = state.itemLabel;
  }
  if (btnKartItem) {
    btnKartItem.classList.toggle('ready', Boolean(state.hasItem));
  }
  if (kartRaceLabelEl && state.raceBtnLabel !== undefined) {
    kartRaceLabelEl.textContent = state.raceBtnLabel;
  }
  if (kartCountdownEl) {
    if (state.countdownText) {
      kartCountdownEl.textContent = state.countdownText;
      kartCountdownEl.classList.remove('hidden');
    } else {
      kartCountdownEl.classList.add('hidden');
    }
  }
}

function showWebGLFallback(title, subtitle) {
  fallbackTitleEl.textContent = title;
  fallbackSubEl.textContent = subtitle;
  webglFallbackEl.classList.remove('hidden');
  transitionEl.classList.add('hidden');
}

// ==================== Three.js 渲染器与 WebGL 预算控制 ====================
let qualityTier = 'normal'; // 'normal' | 'low'
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'default',
  });
} catch (err) {
  showWebGLFallback('3D 渲染初始化失败', '当前设备暂不支持 WebGL，无法加载 3D 卡通房间。');
  throw err;
}

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc2e6fa);
scene.fog = new THREE.Fog(0xc2e6fa, 18, 42);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 75);

function applyRendererBudget() {
  const w = Math.max(window.innerWidth, 1);
  const h = Math.max(window.innerHeight, 1);
  const rawDpr = window.devicePixelRatio || 1;
  const maxDpr = qualityTier === 'low' ? 1.0 : 1.5;
  const maxPixels = qualityTier === 'low' ? 1000000 : 2000000;
  let dpr = Math.min(rawDpr, maxDpr);
  if (w * h * dpr * dpr > maxPixels) {
    dpr = Math.max(0.75, Math.sqrt(maxPixels / (w * h)));
  }
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h);
}

function updateCameraProjection() {
  const w = Math.max(window.innerWidth, 1);
  const h = Math.max(window.innerHeight, 1);
  const aspect = w / h;
  camera.aspect = aspect;
  // 竖屏手机自动扩大 FOV，保证走廊和房间两侧视野充足
  camera.fov = aspect < 0.85 ? 68 : 58;
  camera.updateProjectionMatrix();
  applyRendererBudget();
  syncHostWindowSafeArea();
}
updateCameraProjection();

// ==================== 卡通全局光照 ====================
const hemiLight = new THREE.HemisphereLight(0xfffdf5, 0xc7e3c5, 1.05);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff3d9, 1.25);
dirLight.position.set(5, 9, 5);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 28;
dirLight.shadow.camera.left = -10;
dirLight.shadow.camera.right = 10;
dirLight.shadow.camera.top = 10;
dirLight.shadow.camera.bottom = -10;
dirLight.shadow.bias = -0.0005;
dirLight.shadow.normalBias = 0.035;
scene.add(dirLight);

const TIME_MODES = [
  {
    key: 'day',
    icon: '☀️',
    label: '晴朗白天',
    bg: 0xc2e6fa,
    hemiSky: 0xfffdf5,
    hemiGround: 0xc7e3c5,
    hemiIntensity: 1.05,
    dirColor: 0xfff3d9,
    dirIntensity: 1.25,
    dirPos: [5, 9, 5],
  },
  {
    key: 'dusk',
    icon: '🌇',
    label: '温暖黄昏',
    bg: 0xf7be97,
    hemiSky: 0xffd7b5,
    hemiGround: 0x997968,
    hemiIntensity: 0.85,
    dirColor: 0xff9f68,
    dirIntensity: 1.1,
    dirPos: [-6, 6, 4],
  },
  {
    key: 'night',
    icon: '🌙',
    label: '静谧夜晚',
    bg: 0x263254,
    hemiSky: 0x6277a8,
    hemiGround: 0x353145,
    hemiIntensity: 0.58,
    dirColor: 0xa8c4ff,
    dirIntensity: 0.55,
    dirPos: [3, 8, -4],
  },
];
let timeModeIndex = 0;

function applyTimeOfDay(idx) {
  timeModeIndex = idx % TIME_MODES.length;
  const preset = TIME_MODES[timeModeIndex];
  scene.background.setHex(preset.bg);
  scene.fog.color.setHex(preset.bg);
  hemiLight.color.setHex(preset.hemiSky);
  hemiLight.groundColor.setHex(preset.hemiGround);
  hemiLight.intensity = preset.hemiIntensity;
  dirLight.color.setHex(preset.dirColor);
  dirLight.intensity = preset.dirIntensity;
  dirLight.position.set(...preset.dirPos);

  timeModeIcon.textContent = preset.icon;
  timeModeLabel.textContent = preset.label;
  zoneManager.applyTimeOfDay(preset.key);
}

// ==================== 角色与状态 ====================
const player = new PlayerAvatar();
scene.add(player.group);

const playerState = {
  position: new THREE.Vector3(0, 0, 5.2),
  yaw: Math.PI,
  radius: 0.34,
};

const roomState = {
  wall: 'yellow',
  rug: 'yellow',
};

// ==================== 全局金币状态（支持容器 9.46+ Storage 持久化，不碰禁用 localStorage） ====================
let coinBalance = 0;

function renderCoinBalance(animateBump) {
  if (!coinBalanceEl) return;
  coinBalanceEl.textContent = String(coinBalance);
  if (animateBump && coinPillEl) {
    coinPillEl.classList.add('bump');
    setTimeout(() => coinPillEl.classList.remove('bump'), 220);
  }
}

async function getXhsClientVersion() {
  const xhs = window.xhs;
  const syncBuild = xhs && xhs.launchOptions && xhs.launchOptions.miniToolEnv && xhs.launchOptions.miniToolEnv.buildVersion;
  if (syncBuild) return Math.floor((Number(syncBuild) || 0) / 1000);
  const miniTool = xhs && xhs.miniTool;
  if (!miniTool || typeof miniTool.getLaunchOptions !== 'function') return 0;
  try {
    const opts = await miniTool.getLaunchOptions();
    const bv = opts && opts.miniToolEnv && opts.miniToolEnv.buildVersion;
    return Math.floor((Number(bv) || 0) / 1000);
  } catch (e) {
    return 0;
  }
}

function webStorageRead(key) {
  try {
    return window.localStorage ? window.localStorage.getItem(key) : null;
  } catch (e) {
    return null;
  }
}

function webStorageWrite(key, raw) {
  try {
    if (window.localStorage) {
      window.localStorage.setItem(key, raw);
    }
  } catch (e) {
    // 忽略无痕模式或配额限制
  }
}

let bestCoinRecord = 0;

async function loadCoinsFromContainer() {
  try {
    const raw = webStorageRead('milkfrog_coins');
    if (raw !== null && raw !== undefined) {
      const parsed = Number(JSON.parse(raw));
      if (Number.isFinite(parsed) && parsed >= 0) {
        coinBalance = Math.floor(parsed);
        renderCoinBalance(false);
      }
    }
    const rawBest = webStorageRead('milkfrog_best_coins');
    if (rawBest !== null && rawBest !== undefined) {
      const parsedBest = Number(JSON.parse(rawBest));
      if (Number.isFinite(parsedBest) && parsedBest >= 0) {
        bestCoinRecord = Math.floor(parsedBest);
      }
    }
    bestCoinRecord = Math.max(bestCoinRecord, coinBalance);
  } catch (e) {
    // 忽略未初始化缓存
  }
}

async function saveCoinsToContainer() {
  bestCoinRecord = Math.max(bestCoinRecord, coinBalance);
  webStorageWrite('milkfrog_coins', JSON.stringify(coinBalance));
  webStorageWrite('milkfrog_best_coins', JSON.stringify(bestCoinRecord));
}

const webLeaderboard = createWebLeaderboard();

function addCoins(amount) {
  const delta = Math.max(0, Math.floor(Number(amount) || 0));
  if (delta <= 0) return;
  coinBalance += delta;
  renderCoinBalance(true);
  soundFX.playCoin();
  triggerVibrateShort(delta >= 5 ? 'medium' : 'light');
  saveCoinsToContainer();
  webLeaderboard.scheduleSubmitScore(Math.max(bestCoinRecord, coinBalance));
  if (isVendingOpen()) renderVendingShop();
}

function spendCoins(amount) {
  const cost = Math.max(0, Math.floor(Number(amount) || 0));
  if (cost <= 0) return true;
  if (coinBalance < cost) return false;
  coinBalance -= cost;
  renderCoinBalance(true);
  saveCoinsToContainer();
  return true;
}

// ==================== 🥤 2F 走廊金币自动贩卖机商城 ====================
const vendingOverlay = document.getElementById('vending-overlay');
const vendingCloseBtn = document.getElementById('vending-close');
const vendingCoinBalanceEl = document.getElementById('vending-coin-balance');
const vendingBuffBarEl = document.getElementById('vending-buff-bar');
const vendingBuffTextEl = document.getElementById('vending-buff-text');
const btnVendingResetSize = document.getElementById('btn-vending-reset-size');
const vendingItemsGridEl = document.getElementById('vending-items-grid');
const btnVendingFreeSip = document.getElementById('btn-vending-free-sip');

const VENDING_CATALOG = [
  {
    id: 'speed_soda',
    icon: '⚡',
    name: '闪电气泡苏打',
    price: 12,
    kind: 'buff',
    tagText: '限时 120s',
    desc: '整整 2 分钟移速 +48% 且脚底浮现荧光加速环，逛遍小区超丝滑！',
  },
  {
    id: 'size_potion',
    icon: '🧪',
    name: '奶蛙变身药水',
    price: 15,
    kind: 'buff',
    tagText: '限时 120s',
    desc: '整整 2 分钟在「迷你手办 0.65×」与「巨人奶蛙 1.38×」间趣味变身~',
  },
  {
    id: 'mystery_box',
    icon: '🎁',
    name: '奶蛙幸运盲盒',
    price: 10,
    kind: 'gacha',
    tagText: '随机惊喜',
    desc: '随机掉金币大返利（最高 +30🪙）、150s 超能加速或 2 分钟趣味变身！',
  },
  {
    id: 'boba_tea',
    icon: '🧋',
    name: '奶蛙波霸奶茶',
    price: 20,
    kind: 'perm',
    slot: 'hand',
    tagText: '永久手持',
    desc: '右手常驻 3D 奶蛋黄珍珠奶茶杯，买一次永久随时切换穿戴~',
  },
  {
    id: 'lollipop',
    icon: '🍭',
    name: '巨型彩虹棒棒糖',
    price: 30,
    kind: 'perm',
    slot: 'hand',
    tagText: '永久手持',
    desc: '右手手持 3D 巨型马卡龙旋涡棒棒糖，拍立得打卡超上镜！',
  },
  {
    id: 'frog_balloon',
    icon: '🎈',
    name: '奶蛙悬浮气球',
    price: 45,
    kind: 'perm',
    slot: 'hand',
    tagText: '永久随身',
    desc: '左手牵一只头顶飘浮摇曳的 3D 笑脸奶蛙氦气球逛小区~',
  },
  {
    id: 'star_halo',
    icon: '✨',
    name: '奶蛙幸运星光环',
    price: 80,
    kind: 'perm',
    slot: 'halo',
    tagText: '永久光环',
    desc: '头顶金色旋转星星光环，可与奶茶/气球等手持道具同时佩戴！',
  },
];

const vendingInventory = {
  owned: new Set(),
  handProp: 'none',
  halo: false,
};

const vendingBuffs = {
  speedTimer: 0,
  sizeTimer: 0,
  sizeMode: 'normal', // 'normal' | 'mini' | 'giant'
  lastSizeToggle: 'giant',
  uiTickAcc: 0,
};

function syncPlayerVendingProps(celebrate = false) {
  const scaleTarget =
    vendingBuffs.sizeTimer > 0
      ? vendingBuffs.sizeMode === 'mini'
        ? 0.65
        : vendingBuffs.sizeMode === 'giant'
          ? 1.38
          : 1.0
      : 1.0;
  player.applyVendingState(
    {
      handProp: vendingInventory.handProp,
      halo: vendingInventory.halo,
      speedAura: vendingBuffs.speedTimer > 0,
      scaleTarget,
    },
    celebrate
  );
}

async function loadVendingPropsFromContainer() {
  try {
    const raw = webStorageRead('milkfrog_vending_props');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.owned)) {
        parsed.owned.forEach((id) => vendingInventory.owned.add(String(id)));
      }
      if (parsed && typeof parsed.handProp === 'string' && vendingInventory.owned.has(parsed.handProp)) {
        vendingInventory.handProp = parsed.handProp;
      }
      if (parsed && parsed.halo === true && vendingInventory.owned.has('star_halo')) {
        vendingInventory.halo = true;
      }
      syncPlayerVendingProps(false);
    }
  } catch (e) {
    // 忽略未初始化缓存
  }
}

async function saveVendingPropsToContainer() {
  webStorageWrite(
    'milkfrog_vending_props',
    JSON.stringify({
      owned: Array.from(vendingInventory.owned),
      handProp: vendingInventory.handProp,
      halo: vendingInventory.halo,
    })
  );
}

function isVendingOpen() {
  return Boolean(vendingOverlay && !vendingOverlay.classList.contains('hidden'));
}

function closeVendingMachine() {
  if (!vendingOverlay) return;
  vendingOverlay.classList.add('hidden');
}

function renderVendingBuffBar() {
  if (!vendingBuffBarEl || !vendingBuffTextEl) return;
  const parts = [];
  if (vendingBuffs.speedTimer > 0) {
    parts.push(`⚡ 加速 ${Math.ceil(vendingBuffs.speedTimer)}s`);
  }
  if (vendingBuffs.sizeTimer > 0 && vendingBuffs.sizeMode !== 'normal') {
    const label = vendingBuffs.sizeMode === 'mini' ? '🐣 迷你手办' : '🦖 巨人奶蛙';
    parts.push(`${label} ${Math.ceil(vendingBuffs.sizeTimer)}s`);
  }
  if (parts.length === 0) {
    vendingBuffBarEl.classList.add('hidden');
  } else {
    vendingBuffBarEl.classList.remove('hidden');
    vendingBuffTextEl.textContent = `✨ 生效中：${parts.join(' · ')}`;
  }
  if (btnVendingResetSize) {
    btnVendingResetSize.classList.toggle(
      'hidden',
      !(vendingBuffs.sizeTimer > 0 && vendingBuffs.sizeMode !== 'normal')
    );
  }
}

function handleVendingItemClick(item) {
  if (item.kind === 'perm' && vendingInventory.owned.has(item.id)) {
    // 已拥有的永久道具：自由切换装备/卸下，不重复扣金币
    if (item.slot === 'halo') {
      vendingInventory.halo = !vendingInventory.halo;
      soundFX.playPop();
      triggerVibrateShort('light');
      syncPlayerVendingProps(vendingInventory.halo);
      saveVendingPropsToContainer();
      showToast(item.icon, vendingInventory.halo ? `已佩戴【${item.name}】！` : `已收起【${item.name}】`);
    } else {
      const equipNext = vendingInventory.handProp === item.id ? 'none' : item.id;
      vendingInventory.handProp = equipNext;
      soundFX.playPop();
      triggerVibrateShort('light');
      syncPlayerVendingProps(equipNext !== 'none');
      saveVendingPropsToContainer();
      showToast(
        item.icon,
        equipNext !== 'none' ? `已拿出【${item.name}】，快切第三人称拍照看看~` : `已收起【${item.name}】`
      );
    }
    renderVendingShop();
    return;
  }

  if (coinBalance < item.price) {
    soundFX.playSwitch();
    triggerVibrateShort('light');
    showToast('🪙', `金币还差 ${item.price - coinBalance} 枚！去 202 / 203 玩小游戏或 B1 飙车赚金币吧~`, 2800);
    return;
  }

  if (!spendCoins(item.price)) return;
  soundFX.playVending();
  triggerVibrateShort('medium');

  if (item.id === 'speed_soda') {
    vendingBuffs.speedTimer = 120;
    syncPlayerVendingProps(true);
    showToast('⚡', '咕嘟咕嘟！喝下【闪电气泡苏打】，2 分钟移速 +48%！', 3000);
  } else if (item.id === 'size_potion') {
    vendingBuffs.lastSizeToggle = vendingBuffs.lastSizeToggle === 'mini' ? 'giant' : 'mini';
    vendingBuffs.sizeMode = vendingBuffs.lastSizeToggle;
    vendingBuffs.sizeTimer = 120;
    syncPlayerVendingProps(true);
    const desc =
      vendingBuffs.sizeMode === 'mini'
        ? '嘭！变成超萌【0.65× 迷你手办体型】（持续 2 分钟）！'
        : '嘭！变成气场全开的【1.38× 巨人奶蛙体型】（持续 2 分钟）！';
    showToast('🧪', desc, 3000);
  } else if (item.id === 'mystery_box') {
    const roll = Math.random();
    if (roll < 0.34) {
      const bonus = 15 + Math.floor(Math.random() * 16); // 15~30 金币大奖
      addCoins(bonus);
      player.celebrateTimer = 0.55;
      showToast('🎉', `欧气爆发！盲盒爆出金币大奖 +${bonus} 🪙！`, 3200);
    } else if (roll < 0.62) {
      vendingBuffs.speedTimer = 150;
      syncPlayerVendingProps(true);
      showToast('⚡', '盲盒开出隐藏款【超能冰爽苏打】：150 秒极速冲刺！', 3000);
    } else if (roll < 0.86) {
      vendingBuffs.sizeMode = Math.random() < 0.5 ? 'mini' : 'giant';
      vendingBuffs.sizeTimer = 120;
      syncPlayerVendingProps(true);
      showToast(
        '🧪',
        vendingBuffs.sizeMode === 'mini'
          ? '盲盒开出【缩小糖果】：2 分钟迷你手办大冒险！'
          : '盲盒开出【巨大化软糖】：2 分钟巨人模式上线！',
        3000
      );
    } else {
      addCoins(12);
      showToast('🍀', '盲盒开出【奶蛙锦鲤签】：返还 12 🪙，今天逛小区必出大片！', 3000);
    }
  } else if (item.kind === 'perm') {
    vendingInventory.owned.add(item.id);
    if (item.slot === 'halo') {
      vendingInventory.halo = true;
    } else {
      vendingInventory.handProp = item.id;
    }
    syncPlayerVendingProps(true);
    saveVendingPropsToContainer();
    showToast(item.icon, `咔哒！已永久解锁并装备【${item.name}】，快切第三人称看看吧~`, 3200);
  }

  renderVendingShop();
}

function renderVendingShop() {
  if (vendingCoinBalanceEl) {
    vendingCoinBalanceEl.textContent = String(coinBalance);
  }
  renderVendingBuffBar();
  if (!vendingItemsGridEl) return;
  vendingItemsGridEl.textContent = '';

  VENDING_CATALOG.forEach((item) => {
    const owned = item.kind === 'perm' && vendingInventory.owned.has(item.id);
    const equipped =
      owned && (item.slot === 'halo' ? vendingInventory.halo : vendingInventory.handProp === item.id);

    const card = document.createElement('div');
    card.className = `vending-item-card${equipped ? ' equipped' : ''}`;

    const top = document.createElement('div');
    top.className = 'vending-item-top';

    const iconEl = document.createElement('span');
    iconEl.className = 'vending-item-icon';
    iconEl.textContent = item.icon;

    const meta = document.createElement('div');
    meta.className = 'vending-item-meta';

    const titleRow = document.createElement('div');
    titleRow.className = 'vending-item-title-row';
    const nameEl = document.createElement('span');
    nameEl.className = 'vending-item-name';
    nameEl.textContent = item.name;
    const tagEl = document.createElement('span');
    tagEl.className = `vending-item-tag ${item.kind}`;
    tagEl.textContent = item.tagText;
    titleRow.appendChild(nameEl);
    titleRow.appendChild(tagEl);

    const descEl = document.createElement('div');
    descEl.className = 'vending-item-desc';
    descEl.textContent = item.desc;

    meta.appendChild(titleRow);
    meta.appendChild(descEl);
    top.appendChild(iconEl);
    top.appendChild(meta);

    const btn = document.createElement('button');
    btn.type = 'button';
    if (equipped) {
      btn.className = 'vending-buy-btn equipped';
      btn.textContent = '✅ 穿戴中（点击收起）';
    } else if (owned) {
      btn.className = 'vending-buy-btn equip';
      btn.textContent = '🎒 已拥有（点击装备）';
    } else {
      const canAfford = coinBalance >= item.price;
      btn.className = `vending-buy-btn${canAfford ? '' : ' poor'}`;
      btn.textContent = canAfford ? `🪙 ${item.price} 购买` : `🪙 ${item.price}（金币不足）`;
    }
    btn.addEventListener('click', () => handleVendingItemClick(item));

    card.appendChild(top);
    card.appendChild(btn);
    vendingItemsGridEl.appendChild(card);
  });
}

function openVendingMachine() {
  if (!vendingOverlay || zoneManager.isTransitioning) return;
  keys.clear();
  if (joystickState.pointerId !== null) resetJoystick();
  hideModal();
  closeWardrobe(true);
  closeAiConcierge();
  closePostcardModal();
  closeRewardJar();
  renderVendingShop();
  vendingOverlay.classList.remove('hidden');
}

function tickVendingBuffs(dt) {
  let changed = false;
  if (vendingBuffs.speedTimer > 0) {
    vendingBuffs.speedTimer = Math.max(0, vendingBuffs.speedTimer - dt);
    if (vendingBuffs.speedTimer === 0) {
      changed = true;
      showToast('⚡', '闪电气泡苏打的加速效果已结束~', 2200);
    }
  }
  if (vendingBuffs.sizeTimer > 0) {
    vendingBuffs.sizeTimer = Math.max(0, vendingBuffs.sizeTimer - dt);
    if (vendingBuffs.sizeTimer === 0) {
      vendingBuffs.sizeMode = 'normal';
      changed = true;
      showToast('🧪', '奶蛙变身药水时间到，已恢复原本的体型啦~', 2200);
    }
  }
  if (changed) {
    syncPlayerVendingProps(false);
    if (isVendingOpen()) renderVendingBuffBar();
  } else if (isVendingOpen() && (vendingBuffs.speedTimer > 0 || vendingBuffs.sizeTimer > 0)) {
    vendingBuffs.uiTickAcc += dt;
    if (vendingBuffs.uiTickAcc >= 0.5) {
      vendingBuffs.uiTickAcc = 0;
      renderVendingBuffBar();
    }
  }
}

if (vendingCloseBtn) {
  vendingCloseBtn.addEventListener('click', () => {
    soundFX.playSwitch();
    closeVendingMachine();
  });
}
if (vendingOverlay) {
  vendingOverlay.addEventListener('click', (e) => {
    if (e.target === vendingOverlay) closeVendingMachine();
  });
}
if (btnVendingResetSize) {
  btnVendingResetSize.addEventListener('click', () => {
    vendingBuffs.sizeTimer = 0;
    vendingBuffs.sizeMode = 'normal';
    syncPlayerVendingProps(false);
    soundFX.playPop();
    renderVendingBuffBar();
    showToast('✨', '已提前恢复原本的体型~', 2000);
  });
}
if (btnVendingFreeSip) {
  const freeDrinks = [
    '🍈 咔哒！免费试喝一口【冰镇哈密瓜苏打】，咕嘟咕嘟超清爽！',
    '🍓 咔哒！免费试喝一口【奶蛙特调草莓牛奶】，甜度刚刚好~',
    '🍵 咔哒！免费试喝一口【热乎乎抹茶拿铁】，满满治愈感！',
    '🍑 咔哒！免费试喝一口【白桃乌龙气泡水】，桃香四溢！',
  ];
  btnVendingFreeSip.addEventListener('click', () => {
    soundFX.playVending();
    triggerVibrateShort('light');
    const pick = freeDrinks[Math.floor(Math.random() * freeDrinks.length)];
    showToast('🥤', pick, 2600);
  });
}

// ==================== 走廊公告栏 + 小红书金币排行榜弹窗 ====================
let noticeBoardOpenId = 0;
let lastManualRefreshTs = 0;

function formatMyRankSummary(myRank) {
  if (!myRank || !myRank.status) {
    return { main: '尚未参与冲榜', sub: '去 202 干脆面的房间玩小游戏赚金币即可上榜' };
  }
  if (myRank.status === 'EXACT') {
    return {
      main: `第 ${myRank.rank} 名`,
      sub: `本期最佳：${myRank.score} 🪙`,
    };
  }
  if (myRank.status === 'OVER_LIMIT') {
    return {
      main: '500+ 名',
      sub: '已有成绩（500 名外），继续赚金币冲进前 500！',
    };
  }
  if (myRank.status === 'NO_SCORE') {
    return {
      main: '本期暂无成绩',
      sub: '本周期尚未上榜，去 202 玩一局即可刷新记录',
    };
  }
  return {
    main: '未参与',
    sub: '去 202 干脆面的房间玩小游戏赚金币即可上榜',
  };
}

function createNoticesDom() {
  const wrap = document.createElement('div');
  const notices = [
    {
      title: '🏖️ 1F 大门直通室外花园与阳光沙滩！',
      body: '从 1F 大厅北侧主大门走出小区，沿石板步道与木栈道即可漫步至阳光沙滩：喝椰子水（+1🪙）、堆沙滩城堡寻宝（+2🪙）、吹海风看小帆船！',
    },
    {
      title: '🏢 4F 精彩升级！402 / 404 / 405 / 406 全部开放',
      body: '402 奶蛙三宝屋、404 饲养员办公室（奶鼠&奶蛋）、405 保洁办公室（奶蛙&橘子保洁团）、406 满屋猫咪乐园等你串门！',
    },
    {
      title: '🏎️ B1 地下卡丁车赛道开放！可驾驶奶蛙小车',
      body: '乘电梯直达 B1 地下室：坐上圆滚滚绿眼「奶蛙卡丁车」，用 WASD / 方向键 / 摇杆与 Shift 氮气在地下环形赛道飙车，每跑完一圈奖 +3🪙！',
    },
    {
      title: '🥋 302 奶蛙武馆开馆！3F 六间主题房全满员',
      body: '3F 302 迎来功夫十字手势奶蛙宗师！屋内配有咏春木人桩、禅茶蒲团与升级版落地双推拉海景阳台门，快去过两招赚金币~',
    },
    {
      title: '🌱 303 豌豆尖的奶蛙入驻！满屋 14 只奶蛙来袭',
      body: '3F 左侧 303 焕新为「豌豆尖的奶蛙」：14 只圆滚滚捧肚大眼奶蛙、鲜嫩豌豆尖盆栽与召集铃，按响摇铃即可看满屋奶蛙集体蹦迪！',
    },
    {
      title: '🌟 304 女明星的家上线！（奶猫 + 独立衣帽间 + 沙滩阳台）',
      body: '3F 304 全面升级为「女明星的家」：4 只奶黄绿眼软萌奶猫、多层猫爬架与猫玩具、3 台电脑多屏工作台，还带独立换装衣帽间和直通海景沙滩阳台！',
    },
    {
      title: '🎓 3F 主题房集结！301 / 304 / 305 / 306 全开放',
      body: '乘电梯直达 3F：301 黄色半球奶妈房间、304 女明星的家、305 极简风「奶蛙大学校长室」、306 满屋小猫「神的住所」等你探索！',
    },
    {
      title: '🐶 208 奶狗房入住啦 & 206 juicy浴室',
      body: '208 奶狗房迎来圆滚滚捧肚小黑柴与《奶蛙课本》，推开玻璃门还能直通沙滩海景阳台！对面 206 是 juicy浴室~',
    },
    {
      title: '🏋️ 1F 健身房 & 保安室开放！',
      body: '乘走廊尽头电梯下至 1F 大厅：左侧可去奶蛙元气健身房运动打卡，右侧可去小区保安室看六路监控巡逻赚金币、拉响对讲机！',
    },
    {
      title: '🏆 2F 小区金币榜上线！',
      body: '在 202 干脆面的房间撸猫、喂猫粮或玩【接小鱼干】街机赚取金币，金币总数自动参与小区排行榜！',
    },
    {
      title: '💛 欢迎参观 201 作者的房间！',
      body: '左手边挂着豆绿小花环的奶蛋黄房门就是 201 作者的房间，走进门即可按需加载参观并连通阳光小阳台。',
    },
    {
      title: '🐱 202 干脆面的房间开放串门！',
      body: '右手边 202 住着圆脸小狸花猫「干脆面」，屋里摆着金币街机，欢迎随时来玩~',
    },
    {
      title: '🥚 203 奶蛋的房间开放串门！',
      body: '走廊前方左手边 203 住着圆滚滚小黄蛋「奶蛋」，屋里挂着冬日围巾和圣诞大片海报，戳一戳奶蛋还能领金币~',
    },
    {
      title: '🥤 1F 大厅 & 2F 走廊金币贩卖机大上新！',
      body: '一楼电梯旁和二楼走廊均可购买【闪电气泡苏打】【奶蛙变身药水】【波霸奶茶】【彩虹棒棒糖】【奶蛙气球】【幸运星光环】与【幸运盲盒】！',
    },
  ];
  for (let i = 0; i < notices.length; i += 1) {
    const item = document.createElement('div');
    item.className = 'notice-item';
    const strong = document.createElement('strong');
    strong.textContent = notices[i].title;
    const text = document.createTextNode(notices[i].body);
    item.appendChild(strong);
    item.appendChild(text);
    wrap.appendChild(item);
  }
  return wrap;
}

async function openNoticeBoard() {
  noticeBoardOpenId += 1;
  const sessionId = noticeBoardOpenId;
  const isCancelled = () =>
    sessionId !== noticeBoardOpenId || modalOverlay.classList.contains('hidden');

  modalTitle.textContent = '📌 奶蛙小区 1F 公告栏 & 全服金币榜';
  modalBody.textContent = '';

  const tabsBar = document.createElement('div');
  tabsBar.className = 'board-tabs';
  const tabRank = document.createElement('button');
  tabRank.type = 'button';
  tabRank.className = 'board-tab-btn active';
  tabRank.textContent = '🏆 全服金币榜';
  const tabNotice = document.createElement('button');
  tabNotice.type = 'button';
  tabNotice.className = 'board-tab-btn';
  tabNotice.textContent = '📌 小区公告';
  tabsBar.appendChild(tabRank);
  tabsBar.appendChild(tabNotice);

  const rankPanel = document.createElement('div');
  const noticePanel = createNoticesDom();
  noticePanel.style.display = 'none';

  modalBody.appendChild(tabsBar);
  modalBody.appendChild(rankPanel);
  modalBody.appendChild(noticePanel);
  modalOverlay.classList.remove('hidden');

  function switchTab(name) {
    const showRank = name === 'rank';
    tabRank.classList.toggle('active', showRank);
    tabNotice.classList.toggle('active', !showRank);
    rankPanel.style.display = showRank ? 'block' : 'none';
    noticePanel.style.display = showRank ? 'none' : 'block';
  }

  tabRank.addEventListener('click', () => {
    soundFX.playSwitch();
    switchTab('rank');
  });
  tabNotice.addEventListener('click', () => {
    soundFX.playSwitch();
    switchTab('notice');
  });

  // 昵称设置条（免登录自定义小区昵称）
  const nickBar = document.createElement('div');
  nickBar.className = 'rank-nick-bar';
  const nickLabel = document.createElement('span');
  nickLabel.className = 'rank-nick-label';
  nickLabel.textContent = '住户昵称';
  const nickInput = document.createElement('input');
  nickInput.type = 'text';
  nickInput.className = 'rank-nick-input';
  nickInput.maxLength = 16;
  nickInput.placeholder = '输入你的小区昵称（最多16字）';
  nickInput.value = webLeaderboard.getNickname();
  const nickSaveBtn = document.createElement('button');
  nickSaveBtn.type = 'button';
  nickSaveBtn.className = 'rank-nick-save';
  nickSaveBtn.textContent = '保存';
  nickBar.appendChild(nickLabel);
  nickBar.appendChild(nickInput);
  nickBar.appendChild(nickSaveBtn);

  // 排行榜工具栏（总榜 / 周榜 / 日榜 + 刷新）
  let activePeriod = 'all';
  const toolbar = document.createElement('div');
  toolbar.className = 'rank-toolbar';
  const periodWrap = document.createElement('div');
  periodWrap.className = 'rank-periods';
  const periodDefs = [
    { key: 'all', label: '总榜' },
    { key: 'week', label: '周榜' },
    { key: 'day', label: '日榜' },
  ];
  const periodBtns = [];
  for (let i = 0; i < periodDefs.length; i += 1) {
    const def = periodDefs[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = def.key === activePeriod ? 'rank-period-btn active' : 'rank-period-btn';
    btn.textContent = def.label;
    btn.addEventListener('click', () => {
      if (activePeriod === def.key) return;
      activePeriod = def.key;
      for (let j = 0; j < periodBtns.length; j += 1) {
        periodBtns[j].el.classList.toggle('active', periodBtns[j].key === activePeriod);
      }
      soundFX.playSwitch();
      loadRankView(false);
    });
    periodWrap.appendChild(btn);
    periodBtns.push({ key: def.key, el: btn });
  }

  const refreshBtn = document.createElement('button');
  refreshBtn.type = 'button';
  refreshBtn.className = 'rank-refresh-btn';
  refreshBtn.textContent = '🔄 刷新';
  refreshBtn.addEventListener('click', () => {
    const now = Date.now();
    if (now - lastManualRefreshTs < 5000) {
      showToast('⏱️', '刚刚已刷新，请稍候几秒再试~', 1800);
      return;
    }
    lastManualRefreshTs = now;
    soundFX.playPop();
    loadRankView(true);
  });

  toolbar.appendChild(periodWrap);
  toolbar.appendChild(refreshBtn);

  // 我的排名卡片
  const permTotal = VENDING_CATALOG.filter((it) => it.kind === 'perm').length;
  const bestCoins = Math.max(bestCoinRecord, coinBalance);
  const myCard = document.createElement('div');
  myCard.className = 'my-rank-card';
  const myLeft = document.createElement('div');
  const myMain = document.createElement('div');
  myMain.textContent = '我的排名：加载中…';
  const mySub = document.createElement('div');
  mySub.className = 'my-rank-sub';
  mySub.textContent = `历史最高 ${bestCoins} 🪙 · 贩卖机道具 ${vendingInventory.owned.size}/${permTotal}`;
  myLeft.appendChild(myMain);
  myLeft.appendChild(mySub);
  const myCoinBadge = document.createElement('div');
  myCoinBadge.textContent = `🪙 ${coinBalance}`;
  myCard.appendChild(myLeft);
  myCard.appendChild(myCoinBadge);

  // 榜单列表容器
  const listBox = document.createElement('div');
  listBox.className = 'rank-list-box';

  rankPanel.appendChild(nickBar);
  rankPanel.appendChild(toolbar);
  rankPanel.appendChild(myCard);
  rankPanel.appendChild(listBox);

  function renderStateMessage(msg) {
    listBox.textContent = '';
    const box = document.createElement('div');
    box.className = 'rank-state-box';
    box.textContent = msg;
    listBox.appendChild(box);
  }

  async function saveNicknameAndSync() {
    const nextRaw = nickInput.value.trim();
    if (!nextRaw) {
      showToast('💡', '昵称不能为空哦~', 1800);
      return;
    }
    const setRes = webLeaderboard.setNickname(nextRaw);
    nickInput.value = setRes.nickname;
    nickSaveBtn.disabled = true;
    soundFX.playPop();
    const syncScore = Math.max(bestCoinRecord, coinBalance);
    if (syncScore > 0) {
      await webLeaderboard.submitScoreNow(syncScore);
    }
    if (isCancelled()) return;
    nickSaveBtn.disabled = false;
    showToast('✅', `昵称已更新为「${setRes.nickname}」`, 2000);
    loadRankView(true);
  }

  nickSaveBtn.addEventListener('click', saveNicknameAndSync);
  nickInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      saveNicknameAndSync();
    }
  });

  async function loadRankView(forceRefresh) {
    renderStateMessage('正在拉取全服金币排行榜…');
    refreshBtn.disabled = true;

    const currentBest = Math.max(bestCoinRecord, coinBalance);
    if (currentBest > 0) {
      await webLeaderboard.submitScoreNow(currentBest);
      if (isCancelled()) return;
    }

    const res = await webLeaderboard.fetchBoard(activePeriod, { forceRefresh });
    if (isCancelled()) return;
    refreshBtn.disabled = false;

    if (!res.ok) {
      myMain.textContent = `🏆 本地最高金币：${currentBest} 🪙`;
      if (res.reason === 'local_preview') {
        renderStateMessage('当前为本地预览环境（未连接 Cloudflare D1）。部署到 Cloudflare Pages 并绑定 D1 数据库「DB」后，即可开启全服多玩家实时排名！');
      } else if (res.reason === 'db_not_bound') {
        renderStateMessage('尚未在 Cloudflare Pages 绑定 D1 数据库（变量名需为 DB），完成绑定并重新部署后即可启用全服排行榜。');
      } else {
        renderStateMessage('暂时无法连接云端排行榜，请稍后点击右上角「刷新」重试。');
      }
      return;
    }

    if (res.myRank && res.myRank.rank) {
      myMain.textContent = `我的排名：第 ${res.myRank.rank} 名（${res.myRank.score} 🪙）`;
    } else if (currentBest > 0) {
      myMain.textContent = `我的排名：未进入本期榜单（最高 ${currentBest} 🪙）`;
    } else {
      myMain.textContent = '我的排名：暂未上榜（去 202 玩小游戏赚金币吧！）';
    }
    myCoinBadge.textContent = `🪙 ${coinBalance}`;

    listBox.textContent = '';
    if (!res.list.length) {
      renderStateMessage('本期还没有住户上榜，快去 202 干脆面的房间玩小游戏抢占榜首吧！');
      return;
    }

    const frag = document.createDocumentFragment();
    for (let i = 0; i < res.list.length; i += 1) {
      const entry = res.list[i];
      const row = document.createElement('div');
      row.className = entry.isMe ? 'rank-row is-me' : 'rank-row';

      const pos = document.createElement('span');
      pos.className = 'rank-pos';
      const r = Number(entry.rank) || i + 1;
      pos.textContent = r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : `#${r}`;

      const nick = document.createElement('span');
      nick.className = 'rank-nick';
      nick.textContent = entry.isMe ? `${entry.nickname}（我）` : entry.nickname || '奶蛙住户';

      const score = document.createElement('span');
      score.className = 'rank-score';
      score.textContent = `${entry.score} 🪙`;

      row.appendChild(pos);
      row.appendChild(nick);
      row.appendChild(score);
      frag.appendChild(row);
    }
    listBox.appendChild(frag);
  }

  loadRankView(false);
}

// ==================== 电梯楼层选择弹窗（支持后续无限扩展楼层） ====================
function openElevatorModal(currentFloor, onDepart) {
  modalTitle.textContent = '🛗 奶蛙小区电梯 · 请选择楼层';
  modalBody.textContent = '';

  const floors = [
    {
      code: '4F',
      zoneId: 'hallway4F',
      name: '4F 住户走廊',
      sub: '🩷 402 三宝 · 🐭 404 饲养员 · 🧹 405 保洁 · 🐱 406 猫咪',
    },
    {
      code: '3F',
      zoneId: 'hallway3F',
      name: '3F 住户走廊',
      sub: '💛 301 · 🥋 302 武馆 · 🌱 303 豌豆尖 · 🌟 304 · 🎓 305 · ✨ 306',
    },
    {
      code: '2F',
      zoneId: 'hallway',
      name: '2F 住户走廊',
      sub: '201 作者的房间 · 202 干脆面 · 203 奶蛋 · 🛁 206 juicy浴室 · 208 奶狗房',
    },
    {
      code: '1F',
      zoneId: 'lobby1F',
      name: '1F 小区大厅',
      sub: '🌳 室外主大门 · 🏋️ 健身房 · 🛡️ 保安室 · 🧊 101 二奶闺房',
    },
    {
      code: 'B1',
      zoneId: 'basementB1',
      name: 'B1 地下卡丁车赛道',
      sub: '🏎️ 可驾驶奶蛙卡丁车 · 环形简易赛道（每圈 +3🪙）',
    },
  ];

  const panel = document.createElement('div');
  panel.className = 'elevator-panel';

  for (let i = 0; i < floors.length; i += 1) {
    const fl = floors[i];
    const isCurrent = fl.code === currentFloor;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = isCurrent ? 'elevator-floor-btn current' : 'elevator-floor-btn';
    btn.disabled = isCurrent;

    const codeBadge = document.createElement('span');
    codeBadge.className = 'elevator-floor-code';
    codeBadge.textContent = fl.code;

    const info = document.createElement('span');
    info.className = 'elevator-floor-info';
    const nameEl = document.createElement('div');
    nameEl.className = 'elevator-floor-name';
    nameEl.textContent = fl.name;
    const subEl = document.createElement('div');
    subEl.className = 'elevator-floor-sub';
    subEl.textContent = fl.sub;
    info.appendChild(nameEl);
    info.appendChild(subEl);

    const tag = document.createElement('span');
    tag.className = 'elevator-floor-tag';
    tag.textContent = isCurrent ? '当前楼层' : '前往 ▶';

    btn.appendChild(codeBadge);
    btn.appendChild(info);
    btn.appendChild(tag);

    if (!isCurrent) {
      btn.addEventListener('click', () => {
        if (zoneManager.isTransitioning) return;
        hideModal();
        soundFX.playElevatorDing();
        if (typeof onDepart === 'function') onDepart();
        showToast('🛗', `叮咚！电梯门打开，正在前往 ${fl.name}...`);
        setTimeout(() => {
          zoneManager.loadZone(fl.zoneId, 'fromElevator', zoneContext);
        }, 380);
      });
    }

    panel.appendChild(btn);
  }

  modalBody.appendChild(panel);
  modalOverlay.classList.remove('hidden');
}

// 202 干脆面赚金币小游戏实例
const catCatchGame = new CatCatchGame({
  overlay: document.getElementById('minigame-overlay'),
  canvas: document.getElementById('minigame-canvas'),
  timeEl: document.getElementById('mg-time'),
  heartsEl: document.getElementById('mg-hearts'),
  roundCoinsEl: document.getElementById('mg-coins'),
  resultBox: document.getElementById('mg-result-box'),
  resultTitle: document.getElementById('mg-result-title'),
  resultSub: document.getElementById('mg-result-sub'),
  startBtn: document.getElementById('mg-start-btn'),
  closeBtn: document.getElementById('minigame-close'),
  soundFX,
  onEarnCoins: (earned) => {
    addCoins(earned);
    showToast('🪙', `干脆面为你赚到 +${earned} 金币！当前余额：${coinBalance} 金币`);
  },
  onClose: () => {
    keys.clear();
  },
});

// 203 奶蛋赚金币小游戏实例
const naidanPopGame = new NaidanPopGame({
  overlay: document.getElementById('naidan-game-overlay'),
  canvas: document.getElementById('naidan-game-canvas'),
  timeEl: document.getElementById('ng-time'),
  heartsEl: document.getElementById('ng-hearts'),
  roundCoinsEl: document.getElementById('ng-coins'),
  resultBox: document.getElementById('ng-result-box'),
  resultTitle: document.getElementById('ng-result-title'),
  resultSub: document.getElementById('ng-result-sub'),
  startBtn: document.getElementById('ng-start-btn'),
  closeBtn: document.getElementById('naidan-game-close'),
  soundFX,
  onEarnCoins: (earned) => {
    addCoins(earned);
    showToast('🪙', `奶蛋为你赚到 +${earned} 金币！当前余额：${coinBalance} 金币`);
  },
  onClose: () => {
    keys.clear();
  },
});

// ==================== 201 / 304 衣柜换装间（实时更改主角外观 + 小红书云存档） ====================
let wardrobePrevCam = null;

function renderWardrobeSyncBar(status) {
  if (!wardrobeSyncBar || !wardrobeSyncText) return;
  const st = status || avatarArchive.getStatus();
  if (!st || !st.text) {
    wardrobeSyncBar.classList.add('hidden');
    return;
  }
  wardrobeSyncText.textContent = st.text;
  wardrobeSyncBar.classList.remove('hidden');
  wardrobeSyncBar.classList.toggle('is-cloud', Boolean(st.cloudSupported && st.code === 'cloud_synced'));
  if (wardrobeSyncRetry) {
    const showRetry = Boolean(st.cloudSupported && st.code === 'cloud_retry');
    wardrobeSyncRetry.classList.toggle('hidden', !showRetry);
  }
}

const avatarArchive = new XhsAvatarArchive({
  styleConfig: AVATAR_STYLE_CONFIG,
  onStatusChange: renderWardrobeSyncBar,
});

function applyAndSaveAppearance(partial, celebrate = true) {
  player.applyAppearance(partial, celebrate);
  avatarArchive.saveAppearance(player.getAppearance());
}

if (wardrobeSyncRetry) {
  wardrobeSyncRetry.addEventListener('click', () => {
    soundFX.playPop();
    avatarArchive.flushCloudSync();
  });
}

function isWardrobeOpen() {
  return Boolean(wardrobePanel && !wardrobePanel.classList.contains('hidden'));
}

function renderWardrobeBody() {
  if (!wardrobeBody) return;
  const cur = player.getAppearance();
  wardrobeBody.textContent = '';

  // 1. 一键穿搭方案
  const presetSec = document.createElement('div');
  presetSec.className = 'wardrobe-section';
  const presetTitle = document.createElement('div');
  presetTitle.className = 'wardrobe-sec-title';
  presetTitle.textContent = '✨ 一键穿搭方案';
  const presetWrap = document.createElement('div');
  presetWrap.className = 'wardrobe-pills';
  AVATAR_STYLE_CONFIG.presets.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isMatch = Object.keys(p.style).every((k) => cur[k] === p.style[k]);
    btn.className = isMatch ? 'wardrobe-pill active' : 'wardrobe-pill';
    btn.textContent = p.label;
    btn.addEventListener('click', () => {
      applyAndSaveAppearance(p.style, true);
      soundFX.playChime();
      renderWardrobeBody();
      showToast('✨', `已换上【${p.label}】造型！`, 2200);
    });
    presetWrap.appendChild(btn);
  });
  presetSec.appendChild(presetTitle);
  presetSec.appendChild(presetWrap);
  wardrobeBody.appendChild(presetSec);

  function addPillSection(title, items, fieldKey) {
    const sec = document.createElement('div');
    sec.className = 'wardrobe-section';
    const h = document.createElement('div');
    h.className = 'wardrobe-sec-title';
    h.textContent = title;
    const row = document.createElement('div');
    row.className = 'wardrobe-pills';
    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = cur[fieldKey] === item.id ? 'wardrobe-pill active' : 'wardrobe-pill';
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        applyAndSaveAppearance({ [fieldKey]: item.id }, true);
        soundFX.playPop();
        renderWardrobeBody();
      });
      row.appendChild(btn);
    });
    sec.appendChild(h);
    sec.appendChild(row);
    wardrobeBody.appendChild(sec);
  }

  function addSwatchSection(title, items, fieldKey) {
    const sec = document.createElement('div');
    sec.className = 'wardrobe-section';
    const h = document.createElement('div');
    h.className = 'wardrobe-sec-title';
    h.textContent = title;
    const row = document.createElement('div');
    row.className = 'wardrobe-swatches';
    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isNone = item.hex === null;
      btn.className =
        'wardrobe-swatch' +
        (isNone ? ' swatch-none' : '') +
        (cur[fieldKey] === item.id ? ' active' : '');
      btn.title = item.label;
      btn.setAttribute('aria-label', item.label);
      if (isNone) {
        btn.textContent = '无';
      } else {
        btn.style.background = item.css;
      }
      btn.addEventListener('click', () => {
        applyAndSaveAppearance({ [fieldKey]: item.id }, true);
        soundFX.playPop();
        renderWardrobeBody();
      });
      row.appendChild(btn);
    });
    sec.appendChild(h);
    sec.appendChild(row);
    wardrobeBody.appendChild(sec);
  }

  addPillSection('💇 发型剪裁', AVATAR_STYLE_CONFIG.hairStyles, 'hairStyle');
  addSwatchSection('🎨 发色', AVATAR_STYLE_CONFIG.hairColors, 'hairColor');
  addSwatchSection('👕 上衣卫衣', AVATAR_STYLE_CONFIG.topColors, 'topColor');
  addSwatchSection('👖 下装裤子', AVATAR_STYLE_CONFIG.pantsColors, 'pantsColor');
  addSwatchSection('🎒 双肩包（转身可见背面）', AVATAR_STYLE_CONFIG.bagColors, 'bagColor');
  addPillSection('🧢 头饰与眼镜', AVATAR_STYLE_CONFIG.accessories, 'accessory');
}

function openWardrobe(options = {}) {
  if (!wardrobePanel) return;
  keys.clear();
  if (joystickState.pointerId !== null) resetJoystick();
  hideModal();

  if (wardrobeTitleEl) {
    wardrobeTitleEl.textContent = options.title || '👔 201 衣柜换装间';
  }

  // 记录当前镜头，临时切换第三人称并正对主角方便实时看穿搭
  if (!wardrobePrevCam) {
    wardrobePrevCam = {
      mode: cameraMode,
      yaw: cameraYaw,
      pitch: cameraPitch,
      dist: cameraDist,
    };
  }
  if (cameraMode !== 'third') {
    cameraMode = 'third';
    player.setVisible(true);
    cameraModeLabel.textContent = '第三人称';
    crosshairEl.classList.add('hidden');
  }
  const facingYaw = typeof options.facingYaw === 'number' ? options.facingYaw : -Math.PI * 0.5;
  playerState.yaw = facingYaw;
  player.group.rotation.y = playerState.yaw;
  cameraYaw = facingYaw + 0.28;
  cameraPitch = 0.08;
  cameraDist = 2.35;

  renderWardrobeBody();
  renderWardrobeSyncBar();
  wardrobePanel.classList.remove('hidden');
}

function closeWardrobe(skipCamRestore = false) {
  if (!wardrobePanel || wardrobePanel.classList.contains('hidden')) return;
  wardrobePanel.classList.add('hidden');
  avatarArchive.flushCloudSync();
  if (!skipCamRestore && wardrobePrevCam) {
    cameraMode = wardrobePrevCam.mode;
    cameraYaw = wardrobePrevCam.yaw;
    cameraPitch = wardrobePrevCam.pitch;
    cameraDist = wardrobePrevCam.dist;
    const isFirst = cameraMode === 'first';
    player.setVisible(!isFirst);
    cameraModeLabel.textContent = isFirst ? '第一人称' : '第三人称';
    crosshairEl.classList.toggle('hidden', !isFirst);
  }
  wardrobePrevCam = null;
}

if (wardrobeClose) {
  wardrobeClose.addEventListener('click', () => {
    soundFX.playSwitch();
    closeWardrobe(false);
  });
}
if (wardrobeTurnBtn) {
  wardrobeTurnBtn.addEventListener('click', () => {
    playerState.yaw += Math.PI;
    soundFX.playSwitch();
  });
}
if (wardrobeRandomBtn) {
  wardrobeRandomBtn.addEventListener('click', () => {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
    applyAndSaveAppearance(
      {
        hairStyle: pick(AVATAR_STYLE_CONFIG.hairStyles),
        hairColor: pick(AVATAR_STYLE_CONFIG.hairColors),
        topColor: pick(AVATAR_STYLE_CONFIG.topColors),
        pantsColor: pick(AVATAR_STYLE_CONFIG.pantsColors),
        bagColor: pick(AVATAR_STYLE_CONFIG.bagColors),
        accessory: pick(AVATAR_STYLE_CONFIG.accessories),
      },
      true
    );
    soundFX.playChime();
    renderWardrobeBody();
    showToast('🎲', '已生成全新随机穿搭！', 2000);
  });
}

function isAnyModalOpen() {
  return (
    !modalOverlay.classList.contains('hidden') ||
    catCatchGame.isOpen() ||
    naidanPopGame.isOpen() ||
    isWardrobeOpen() ||
    isAiComputerOpen() ||
    isPostcardOpen() ||
    isRewardJarOpen() ||
    isVendingOpen()
  );
}

let cameraMode = 'third'; // 'third' | 'first'
let cameraYaw = 0;
let cameraPitch = 0.24;
let cameraDist = 3.5;

// 输入状态（键盘 + 多指触控 + 移动端虚拟摇杆）
const keys = new Set();
const activeCanvasPointers = new Map();
let lastPinchDist = null;
let wasPinching = false;
let isDragging = false;
let dragMoved = false;

const joystickState = {
  pointerId: null,
  pointerType: '',
  x: 0, // -1 (左) ~ +1 (右)
  y: 0, // -1 (后) ~ +1 (前)
  magnitude: 0,
  centerX: 0,
  centerY: 0,
  maxRadius: 36,
};
let mobileSprint = false;

// 交互系统
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let hoveredInteractable = null;
let nearbyInteractable = null;
let toastTimeout = null;

function showToast(emoji, text, duration = 3200) {
  toastEmojiEl.textContent = emoji;
  toastTextEl.textContent = text;
  toastBubbleEl.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastBubbleEl.classList.add('hidden');
  }, duration);
}

function showModal(title, html) {
  modalTitle.textContent = title;
  modalBody.innerHTML = html;
  modalOverlay.classList.remove('hidden');
}

function hideModal() {
  modalOverlay.classList.add('hidden');
}

function isBalconyZone(id) {
  return typeof id === 'string' && id.indexOf('balcony') === 0;
}

function isOutdoorZone(id) {
  return id === 'outdoor';
}

// ==================== 分区域无缝加载管理器 ====================
let slowLoaderTimer = null;

const zoneManager = new ZoneManager({
  scene,
  renderer,
  onBeforeLoad(meta, prevId, isFastSwitch) {
    closeWardrobe(true);
    closeAiConcierge();
    closePostcardModal();
    wasDrivingVehicle = false;
    updateKartHud(null);
    soundFX.stopKartEngine();
    player.isResting = false;
    playerState.position.y = 0;
    interactPromptEl.classList.add('hidden');

    if (slowLoaderTimer) {
      clearTimeout(slowLoaderTimer);
      slowLoaderTimer = null;
    }

    if (prevId) {
      // 切房无缝模式：先用轻量暖色柔光淡入，不弹厚重加载弹窗
      transitionEl.classList.add('seamless');
      transitionEl.classList.remove('hidden');
      if (!isFastSwitch) {
        // 仅当网络较慢（超过 260ms 未完成）时再展示进度卡片提示
        slowLoaderTimer = setTimeout(() => {
          transitionTitle.textContent = `正在前往 ${meta.icon} ${meta.name}`;
          transitionSub.textContent = '加载房间资源中...';
          loadingProgress.style.width = '45%';
          transitionEl.classList.remove('seamless');
        }, 260);
      }
    } else {
      // 首屏启动：正常显示启动进度卡
      transitionEl.classList.remove('seamless');
      transitionTitle.textContent = `正在进入 ${meta.icon} ${meta.name}`;
      transitionSub.textContent = '正在准备 3D 奶蛙小区...';
      loadingProgress.style.width = '20%';
      transitionEl.classList.remove('hidden');
    }
  },
  onProgress(percent, message) {
    loadingProgress.style.width = `${percent}%`;
    transitionSub.textContent = message;
  },
  onZoneLoaded({ meta, spawn, prevId, isFastSwitch, memory }) {
    if (slowLoaderTimer) {
      clearTimeout(slowLoaderTimer);
      slowLoaderTimer = null;
    }

    // 放置玩家到目标区域出生点
    playerState.position.copy(spawn.position);
    playerState.yaw = spawn.yaw;
    player.group.position.copy(playerState.position);
    player.group.rotation.y = playerState.yaw;

    // 摄像机顺滑对齐朝向与室外远景雾效
    cameraYaw = spawn.yaw + Math.PI;
    cameraPitch =
      cameraMode === 'first'
        ? 0.04
        : isBalconyZone(meta.id)
          ? 0.09
          : isOutdoorZone(meta.id)
            ? 0.16
            : 0.22;
    if (isOutdoorZone(meta.id) || meta.id === 'balcony101' || meta.id === 'basementB1') {
      scene.fog.near = 34;
      scene.fog.far = 74;
    } else {
      scene.fog.near = 18;
      scene.fog.far = 42;
    }

    // 应用当前昼夜光照与场景环境音（海滨/露台柔波浪）
    zoneManager.applyTimeOfDay(TIME_MODES[timeModeIndex].key);
    soundFX.setZoneAmbience(meta.id);

    // 更新 HUD 信息
    zoneIconEl.textContent = meta.icon;
    zoneNameEl.textContent = meta.name;
    zoneDescEl.textContent = meta.desc;
    memStatsEl.textContent = `GEO: ${memory.geometries} | TEX: ${memory.textures}`;

    const actionText = prevId
      ? `无缝切换：[${zoneManager.getZoneMeta(prevId)?.name}] → [${meta.name}]`
      : `已进入 ${meta.name}（后台静默预加载其他楼层中）`;
    loaderLogEl.textContent = actionText;

    zoneChips.forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.zone === meta.id);
    });

    // 仅在“201 我的房间”内显示装扮面板（保持默认收起）
    roomCustomizer.classList.toggle('hidden', meta.id !== 'myRoom');
    if (meta.id !== 'myRoom') {
      roomCustomizer.classList.add('collapsed');
      btnCollapseCustomizer.textContent = '▾';
    }

    // 首屏完全就绪后，延迟 2.5 秒在后台低优先级逐个预加载其余房间，避免抢占当前房间贴图带宽
    if (!prevId) {
      setTimeout(() => {
        zoneManager.preloadAllZones([
          'hallway',
          'outdoor',
          'myRoom',
          'room202',
          'gym1F',
          'security1F',
          'room101',
          'hallway3F',
          'hallway4F',
          'basementB1',
        ]);
      }, 2500);
    }

    setTimeout(() => {
      transitionEl.classList.add('hidden');
      transitionEl.classList.remove('seamless');
    }, isFastSwitch ? 65 : 120);
  },
});

// 注册三个按需加载的独立区域模块（离线经典构建走同源 script，开发态走 ES import）
const isClassicOffline = Boolean(typeof __MINITOOL_CLASSIC__ !== 'undefined' && __MINITOOL_CLASSIC__);

zoneManager.registerZone({
  id: 'hallway',
  name: '2F 公寓走廊',
  desc: '奶蛙小区 · 左手边奶蛋黄门就是 201 作者的房间',
  icon: '🏢',
  moduleLabel: isClassicOffline ? 'zone-hallway.js' : 'HallwayZone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('hallway', './assets/zone-hallway.js')
    : () => import('./zones/HallwayZone.js'),
});

zoneManager.registerZone({
  id: 'myRoom',
  name: '201 作者的房间',
  desc: '作者的治愈小窝 · 可自由互动家具、衣柜换装与装扮风格',
  icon: '🛏️',
  moduleLabel: isClassicOffline ? 'zone-myRoom.js' : 'MyRoomZone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('myRoom', './assets/zone-myRoom.js')
    : () => import('./zones/MyRoomZone.js'),
});

zoneManager.registerZone({
  id: 'room202',
  name: '202 干脆面的房间',
  desc: '小狸花猫干脆面的温馨猫窝 · 玩小游戏赚金币 · 带沙滩窗台',
  icon: '🐱',
  moduleLabel: isClassicOffline ? 'zone-room202.js' : 'Room202Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room202', './assets/zone-room202.js')
    : () => import('./zones/Room202Zone.js'),
});

zoneManager.registerZone({
  id: 'balcony202',
  name: '202 干脆面沙滩阳台',
  desc: '202 东侧海景沙滩窗台直通 · 金色沙滩、海浪与小帆船',
  icon: '🏖️',
  moduleLabel: isClassicOffline ? 'zone-balcony.js' : 'BalconyZone.js',
  options: {
    returnZone: 'room202',
    returnLabel: '回到 202 干脆面的房间',
    returnToast: '🐱 回到 202 干脆面的温馨猫窝...',
    returnEmoji: '🐱',
    view: 'beach',
  },
  loader: isClassicOffline
    ? () => loadClassicZone('balcony', './assets/zone-balcony.js')
    : () => import('./zones/BalconyZone.js'),
});

zoneManager.registerZone({
  id: 'room203',
  name: '203 奶蛋的房间',
  desc: '圆滚滚小黄蛋「奶蛋」的软乎乎小窝',
  icon: '🥚',
  moduleLabel: isClassicOffline ? 'zone-room203.js' : 'Room203Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room203', './assets/zone-room203.js')
    : () => import('./zones/Room203Zone.js'),
});

zoneManager.registerZone({
  id: 'room206',
  name: '206 juicy浴室',
  desc: '进门左奶蛙沙发 · 右奶蛙泡泡浴缸（泡澡 +2🪙）',
  icon: '🛁',
  moduleLabel: isClassicOffline ? 'zone-room206.js' : 'Room206Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room206', './assets/zone-room206.js')
    : () => import('./zones/Room206Zone.js'),
});

zoneManager.registerZone({
  id: 'room208',
  name: '208 奶狗房',
  desc: '圆滚滚捧肚黑柴的家 · 《奶蛙课本》 · 直通沙滩海景阳台',
  icon: '🐶',
  moduleLabel: isClassicOffline ? 'zone-room208.js' : 'Room208Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room208', './assets/zone-room208.js')
    : () => import('./zones/Room208Zone.js'),
});

zoneManager.registerZone({
  id: 'balcony208',
  name: '208 沙滩海景阳台',
  desc: '金色沙滩、碧蓝海浪、摇曳椰子树与海上小帆船',
  icon: '🏖️',
  moduleLabel: isClassicOffline ? 'zone-balcony.js' : 'BalconyZone.js',
  options: {
    returnZone: 'room208',
    returnLabel: '回到 208 奶狗房',
    returnToast: '🐶 回到 208 奶狗房...',
    returnEmoji: '🐶',
    view: 'beach',
  },
  loader: isClassicOffline
    ? () => loadClassicZone('balcony', './assets/zone-balcony.js')
    : () => import('./zones/BalconyZone.js'),
});

zoneManager.registerZone({
  id: 'balcony',
  name: '201 阳光小阳台',
  desc: '微风、鲜花与奶蛙小区的晴空视野',
  icon: '🌿',
  moduleLabel: isClassicOffline ? 'zone-balcony.js' : 'BalconyZone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('balcony', './assets/zone-balcony.js')
    : () => import('./zones/BalconyZone.js'),
});

zoneManager.registerZone({
  id: 'lobby1F',
  name: '1F 小区大厅',
  desc: '北侧主大门直通室外沙滩 · 左侧健身房与 101 二奶闺房 · 右侧保安室',
  icon: '🏛️',
  moduleLabel: isClassicOffline ? 'zone-lobby1F.js' : 'Lobby1FZone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('lobby1F', './assets/zone-lobby1F.js')
    : () => Promise.resolve({ default: Lobby1FZone }),
});

zoneManager.registerZone({
  id: 'outdoor',
  name: '室外广场 · 阳光沙滩',
  desc: '走出 1F 主大门直通小区花园步道、海滨冰饮摊与金色阳光海滩',
  icon: '🏖️',
  moduleLabel: isClassicOffline ? 'zone-outdoor.js' : 'OutdoorBeachZone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('outdoor', './assets/zone-outdoor.js')
    : () => import('./zones/OutdoorBeachZone.js'),
});

zoneManager.registerZone({
  id: 'room101',
  name: '101 二奶闺房',
  desc: '冰川白 × 晴空蓝通透极简空间 · 西侧全景推拉门直通蔚蓝大露台',
  icon: '🧊',
  moduleLabel: isClassicOffline ? 'zone-room101.js' : 'Room101Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room101', './assets/zone-room101.js')
    : () => import('./zones/Room101Zone.js'),
});

zoneManager.registerZone({
  id: 'balcony101',
  name: '101 蔚蓝通透大露台',
  desc: '三面无框淡蓝玻璃护栏 · 镜面无边水景池、玻璃天幕卧榻与冰蓝茶歇吧',
  icon: '🌊',
  moduleLabel: isClassicOffline ? 'zone-balcony101.js' : 'Balcony101Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('balcony101', './assets/zone-balcony101.js')
    : () => import('./zones/Balcony101Zone.js'),
});

zoneManager.registerZone({
  id: 'gym1F',
  name: '1F 奶蛙元气健身房',
  desc: '跑步机、举铁、打沙袋与瑜伽拉伸 · 运动打卡赚金币',
  icon: '🏋️',
  moduleLabel: isClassicOffline ? 'zone-gym1F.js' : 'Gym1FZone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('gym1F', './assets/zone-gym1F.js')
    : () => import('./zones/Gym1FZone.js'),
});

zoneManager.registerZone({
  id: 'security1F',
  name: '1F 小区保安室',
  desc: '六路小区监控、道闸对讲台与值班日志',
  icon: '🛡️',
  moduleLabel: isClassicOffline ? 'zone-security1F.js' : 'Security1FZone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('security1F', './assets/zone-security1F.js')
    : () => import('./zones/Security1FZone.js'),
});

zoneManager.registerZone({
  id: 'basementB1',
  name: 'B1 地下卡丁车大赛道',
  desc: '46m×32m 扩建多弯大跑道 · 3圈计时赛 · 漂移集气 · 加速带 · 道具箱',
  icon: '🏎️',
  moduleLabel: isClassicOffline ? 'zone-basementB1.js' : 'BasementB1Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('basementB1', './assets/zone-basementB1.js')
    : () => import('./zones/BasementB1Zone.js'),
});

zoneManager.registerZone({
  id: 'hallway3F',
  name: '3F 公寓走廊',
  desc: '奶蛙小区三楼 · 301~306 六间主题房全开放',
  icon: '🏢',
  moduleLabel: isClassicOffline ? 'zone-hallway3F.js' : 'Hallway3FZone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('hallway3F', './assets/zone-hallway3F.js')
    : () => import('./zones/Hallway3FZone.js'),
});

zoneManager.registerZone({
  id: 'room301',
  name: '301 奶妈房间',
  desc: '暖黄色半球形穹顶 · 奶蛙绿眼阳台门与奶蛙形状大床',
  icon: '💛',
  moduleLabel: isClassicOffline ? 'zone-room301.js' : 'Room301Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room301', './assets/zone-room301.js')
    : () => import('./zones/Room301Zone.js'),
});

zoneManager.registerZone({
  id: 'balcony301',
  name: '301 奶妈阳光阳台',
  desc: '推开奶蛙绿眼睛门把手抵达的三楼晴空小阳台',
  icon: '🌿',
  moduleLabel: isClassicOffline ? 'zone-balcony.js' : 'BalconyZone.js',
  options: {
    returnZone: 'room301',
    returnLabel: '回到 301 奶妈房间',
    returnToast: '💛 回到 301 奶妈黄色半球小屋...',
    returnEmoji: '💛',
  },
  loader: isClassicOffline
    ? () => loadClassicZone('balcony', './assets/zone-balcony.js')
    : () => import('./zones/BalconyZone.js'),
});

zoneManager.registerZone({
  id: 'room302',
  name: '302 奶蛙武馆',
  desc: '功夫十字手势奶蛙宗师 · 咏春木人桩 · 落地双推拉海景阳台门',
  icon: '🥋',
  moduleLabel: isClassicOffline ? 'zone-room302.js' : 'Room302Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room302', './assets/zone-room302.js')
    : () => import('./zones/Room302Zone.js'),
});

zoneManager.registerZone({
  id: 'balcony302',
  name: '302 奶蛙武馆沙滩阳台',
  desc: '302 落地双推拉海景门直通 · 面朝大海金色沙滩练功吹风',
  icon: '🏖️',
  moduleLabel: isClassicOffline ? 'zone-balcony.js' : 'BalconyZone.js',
  options: {
    returnZone: 'room302',
    returnLabel: '回到 302 奶蛙武馆',
    returnToast: '🥋 回到 302 奶蛙武馆继续切磋...',
    returnEmoji: '🥋',
    view: 'beach',
  },
  loader: isClassicOffline
    ? () => loadClassicZone('balcony', './assets/zone-balcony.js')
    : () => import('./zones/BalconyZone.js'),
});

zoneManager.registerZone({
  id: 'room303',
  name: '303 豌豆尖的奶蛙',
  desc: '满屋 14 只圆滚滚捧肚大眼奶蛙 · 鲜嫩豌豆尖盆栽与召集摇铃',
  icon: '🌱',
  moduleLabel: isClassicOffline ? 'zone-room303.js' : 'Room303Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room303', './assets/zone-room303.js')
    : () => import('./zones/Room303Zone.js'),
});

zoneManager.registerZone({
  id: 'room304',
  name: '304 女明星的家',
  desc: '4 只软萌奶猫 · 猫爬架猫玩具 · 3 台电脑工作台 · 直通独立衣帽间与沙滩阳台',
  icon: '🌟',
  moduleLabel: isClassicOffline ? 'zone-room304.js' : 'Room304Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room304', './assets/zone-room304.js')
    : () => import('./zones/Room304Zone.js'),
});

zoneManager.registerZone({
  id: 'closet304',
  name: '304 独立衣帽间',
  desc: '高定礼服墙、名牌包包柜、香水珠宝岛与好莱坞星光换装镜',
  icon: '👗',
  moduleLabel: isClassicOffline ? 'zone-closet304.js' : 'Closet304Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('closet304', './assets/zone-closet304.js')
    : () => import('./zones/Closet304Zone.js'),
});

zoneManager.registerZone({
  id: 'balcony304',
  name: '304 女明星沙滩阳台',
  desc: '304 女明星的家海景落地门直通 · 金色沙滩、海浪与小帆船',
  icon: '🏖️',
  moduleLabel: isClassicOffline ? 'zone-balcony.js' : 'BalconyZone.js',
  options: {
    returnZone: 'room304',
    returnLabel: '回到 304 女明星的家',
    returnToast: '🌟 回到 304 女明星的家看奶猫...',
    returnEmoji: '🌟',
    view: 'beach',
  },
  loader: isClassicOffline
    ? () => loadClassicZone('balcony', './assets/zone-balcony.js')
    : () => import('./zones/BalconyZone.js'),
});

zoneManager.registerZone({
  id: 'room305',
  name: '305 奶蛙大学校长室',
  desc: '极简美术馆风 · 博士校长壁画、7 张典藏照 · 西侧直通奶蛙大学模型阳台',
  icon: '🎓',
  moduleLabel: isClassicOffline ? 'zone-room305.js' : 'Room305Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room305', './assets/zone-room305.js')
    : () => import('./zones/Room305Zone.js'),
});

zoneManager.registerZone({
  id: 'balcony305',
  name: '305 校长阳台 · 奶蛙大学',
  desc: '霍格沃茨风格「奶蛙大学」校园微缩模型（大礼堂 / 天文塔 / 奶蛙钟楼）',
  icon: '🏰',
  moduleLabel: isClassicOffline ? 'zone-balcony305.js' : 'Balcony305Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('balcony305', './assets/zone-balcony305.js')
    : () => import('./zones/Balcony305Zone.js'),
});

zoneManager.registerZone({
  id: 'room306',
  name: '306 神的住所',
  desc: '满屋 11 只可爱小猫的温暖圣殿 · 带沙滩海景窗台',
  icon: '✨',
  moduleLabel: isClassicOffline ? 'zone-room306.js' : 'Room306Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room306', './assets/zone-room306.js')
    : () => import('./zones/Room306Zone.js'),
});

zoneManager.registerZone({
  id: 'balcony306',
  name: '306 圣殿沙滩阳台',
  desc: '306 神的住所东侧沙滩窗台直通 · 三楼绝美金色海滩视野',
  icon: '🏖️',
  moduleLabel: isClassicOffline ? 'zone-balcony.js' : 'BalconyZone.js',
  options: {
    returnZone: 'room306',
    returnLabel: '回到 306 神的住所',
    returnToast: '✨ 回到满屋小猫的 306 神的住所...',
    returnEmoji: '✨',
    view: 'beach',
  },
  loader: isClassicOffline
    ? () => loadClassicZone('balcony', './assets/zone-balcony.js')
    : () => import('./zones/BalconyZone.js'),
});

zoneManager.registerZone({
  id: 'hallway4F',
  name: '4F 公寓走廊',
  desc: '奶蛙小区四楼 · 402 奶蛙三宝 · 404 饲养员办 · 405 保洁办 · 406 🐭🐱 猫咪屋',
  icon: '🏢',
  moduleLabel: isClassicOffline ? 'zone-hallway4F.js' : 'Hallway4FZone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('hallway4F', './assets/zone-hallway4F.js')
    : () => import('./zones/Hallway4FZone.js'),
});

const VACANT_4F_DEFS = [
  {
    roomNo: '401',
    floorCode: '4F',
    floorName: '四楼',
    hallwayZone: 'hallway4F',
    side: 'left',
    doorColor: 0xfbe29b,
    insetColor: 0xfff8e2,
    wallPrimary: '#fffdf4',
    wallStripe: '#fdf0cb',
    accentHex: '#fbd450',
    matBg: '#faecc2',
  },
  {
    roomNo: '403',
    floorCode: '4F',
    floorName: '四楼',
    hallwayZone: 'hallway4F',
    side: 'left',
    doorColor: 0xd5eccf,
    insetColor: 0xf5fbf2,
    wallPrimary: '#fffdf6',
    wallStripe: '#e8f5e4',
    accentHex: '#88c083',
    matBg: '#e4f4df',
  },
];

VACANT_4F_DEFS.forEach((opts) => {
  const isBeach = opts.side === 'right';
  zoneManager.registerZone({
    id: `room${opts.roomNo}`,
    name: `${opts.roomNo} 空置房间`,
    desc: isBeach
      ? '4F 东侧海景新房 · 带沙滩海景窗台，目前空置待入住'
      : '4F 高层新房 · 采光通透，目前空置待入住',
    icon: '🏡',
    moduleLabel: isClassicOffline ? 'zone-vacant3F.js' : 'VacantRoom3FZone.js',
    options: opts,
    loader: isClassicOffline
      ? () => loadClassicZone('vacant3F', './assets/zone-vacant3F.js')
      : () => import('./zones/VacantRoom3FZone.js'),
  });

  if (isBeach) {
    zoneManager.registerZone({
      id: `balcony${opts.roomNo}`,
      name: `${opts.roomNo} 沙滩海景阳台`,
      desc: `${opts.roomNo} 东侧海景沙滩窗台直通 · 四楼开阔海滩视野`,
      icon: '🏖️',
      moduleLabel: isClassicOffline ? 'zone-balcony.js' : 'BalconyZone.js',
      options: {
        returnZone: `room${opts.roomNo}`,
        returnLabel: `回到 ${opts.roomNo} 空置房间`,
        returnToast: `🏡 回到 ${opts.roomNo} 房间...`,
        returnEmoji: '🏡',
        view: 'beach',
      },
      loader: isClassicOffline
        ? () => loadClassicZone('balcony', './assets/zone-balcony.js')
        : () => import('./zones/BalconyZone.js'),
    });
  }
});

zoneManager.registerZone({
  id: 'room402',
  name: '402 奶蛙三宝屋',
  desc: '粉嫩桃桃奶蛙、奶黄猫猫奶蛙与旋风甜筒奶蛙齐聚一堂 · 写真画廊与草莓甜品吧',
  icon: '🩷',
  moduleLabel: isClassicOffline ? 'zone-room402.js' : 'Room402Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room402', './assets/zone-room402.js')
    : () => import('./zones/Room402Zone.js'),
});

zoneManager.registerZone({
  id: 'balcony402',
  name: '402 奶蛙三宝沙滩阳台',
  desc: '402 东侧海景沙滩推拉门直通 · 四楼开阔海滩视野',
  icon: '🏖️',
  moduleLabel: isClassicOffline ? 'zone-balcony.js' : 'BalconyZone.js',
  options: {
    returnZone: 'room402',
    returnLabel: '回到 402 奶蛙三宝屋',
    returnToast: '🩷 回到 402 找三宝玩...',
    returnEmoji: '🩷',
    view: 'beach',
  },
  loader: isClassicOffline
    ? () => loadClassicZone('balcony', './assets/zone-balcony.js')
    : () => import('./zones/BalconyZone.js'),
});

zoneManager.registerZone({
  id: 'room404',
  name: '404 饲养员办公室',
  desc: '满屋 6 只圆耳奶鼠与 7 颗不倒翁奶蛋 · 饲养员日志桌、奶酪摇铃投喂狂欢',
  icon: '🐭',
  moduleLabel: isClassicOffline ? 'zone-room404.js' : 'Room404Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room404', './assets/zone-room404.js')
    : () => import('./zones/Room404Zone.js'),
});

zoneManager.registerZone({
  id: 'balcony404',
  name: '404 饲养员海景阳台',
  desc: '404 东侧海景沙滩推拉门直通 · 四楼开阔海滩视野',
  icon: '🏖️',
  moduleLabel: isClassicOffline ? 'zone-balcony.js' : 'BalconyZone.js',
  options: {
    returnZone: 'room404',
    returnLabel: '回到 404 饲养员办公室',
    returnToast: '🐭 回到 404 看奶鼠和奶蛋...',
    returnEmoji: '🐭',
    view: 'beach',
  },
  loader: isClassicOffline
    ? () => loadClassicZone('balcony', './assets/zone-balcony.js')
    : () => import('./zones/BalconyZone.js'),
});

zoneManager.registerZone({
  id: 'room405',
  name: '405 保洁办公室',
  desc: '房间中央坐镇奶蛙保洁主管，四周环绕 6 只橘子保洁员 · 泡泡拖把桶大扫除',
  icon: '🧹',
  moduleLabel: isClassicOffline ? 'zone-room405.js' : 'Room405Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room405', './assets/zone-room405.js')
    : () => import('./zones/Room405Zone.js'),
});

zoneManager.registerZone({
  id: 'room406',
  name: '406 🐭🐱',
  desc: '满屋 14 只不同花色的可爱猫咪 · 发条小老鼠、三层猫爬架与猫罐头吧台',
  icon: '🐱',
  moduleLabel: isClassicOffline ? 'zone-room406.js' : 'Room406Zone.js',
  loader: isClassicOffline
    ? () => loadClassicZone('room406', './assets/zone-room406.js')
    : () => import('./zones/Room406Zone.js'),
});

zoneManager.registerZone({
  id: 'balcony406',
  name: '406 🐭🐱 沙滩海景阳台',
  desc: '406 东侧海景沙滩推拉门直通 · 四楼开阔海滩视野',
  icon: '🏖️',
  moduleLabel: isClassicOffline ? 'zone-balcony.js' : 'BalconyZone.js',
  options: {
    returnZone: 'room406',
    returnLabel: '回到 406 🐭🐱',
    returnToast: '🐱 回到 406 🐭🐱 撸猫...',
    returnEmoji: '🐱',
    view: 'beach',
  },
  loader: isClassicOffline
    ? () => loadClassicZone('balcony', './assets/zone-balcony.js')
    : () => import('./zones/BalconyZone.js'),
});

const zoneContext = {
  soundFX,
  roomState,
  showToast,
  showModal,
  openNoticeBoard,
  openElevatorModal,
  openWardrobe,
  openAiConcierge,
  openRewardJar,
  openVendingMachine,
  capturePostcard: capturePostcardSnapshot,
  vibrate: {
    short: triggerVibrateShort,
    long: triggerVibrateLong,
  },
  addCoins,
  updateKartHud,
  openCoinMiniGame: () => {
    keys.clear();
    if (joystickState.pointerId !== null) resetJoystick();
    catCatchGame.open();
  },
  openNaidanMiniGame: () => {
    keys.clear();
    if (joystickState.pointerId !== null) resetJoystick();
    naidanPopGame.open();
  },
  isTransitioning: () => zoneManager.isTransitioning,
  enterZone: (zoneId, spawnKey = 'default') => {
    zoneManager.loadZone(zoneId, spawnKey, zoneContext);
  },
};

// ==================== 事件绑定 ====================
window.addEventListener('resize', updateCameraProjection);
window.addEventListener('orientationchange', () => {
  setTimeout(updateCameraProjection, 120);
});

// 左上角一体化区域信息与分区域加载卡片展开/收起（默认收起）
function setZonePanelExpanded(expanded) {
  if (!zoneLoaderPanel) return;
  const isOpen = Boolean(expanded);
  zoneLoaderPanel.classList.toggle('collapsed', !isOpen);
  if (btnCollapseZone) {
    btnCollapseZone.textContent = isOpen ? '▴' : '▾';
    btnCollapseZone.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }
}

function toggleZonePanel(e) {
  if (e) e.stopPropagation();
  soundFX.playSwitch();
  const currentlyCollapsed = zoneLoaderPanel && zoneLoaderPanel.classList.contains('collapsed');
  setZonePanelExpanded(Boolean(currentlyCollapsed));
}
zonePanelToggle.addEventListener('click', toggleZonePanel);

// 点击左上角卡片外区域自动收起分区域列表
document.addEventListener('pointerdown', (e) => {
  if (!zoneLoaderPanel || zoneLoaderPanel.classList.contains('collapsed')) return;
  if (zoneLoaderPanel.contains(e.target)) return;
  setZonePanelExpanded(false);
});

function toggleCustomizerPanel() {
  const collapsed = roomCustomizer.classList.toggle('collapsed');
  btnCollapseCustomizer.textContent = collapsed ? '▾' : '▴';
}
customizerToggle.addEventListener('click', toggleCustomizerPanel);

// 点击中央交互提示条也可直接触发互动
interactPromptEl.addEventListener('click', () => {
  const target = hoveredInteractable || nearbyInteractable;
  if (target && !zoneManager.isTransitioning) {
    target.onInteract();
  }
});

// ==================== 移动端虚拟摇杆与按钮 ====================
function updateJoystickFromPoint(clientX, clientY) {
  const dx = clientX - joystickState.centerX;
  const dy = clientY - joystickState.centerY;
  const dist = Math.hypot(dx, dy);
  const clamped = Math.min(dist, joystickState.maxRadius);
  const angle = Math.atan2(dy, dx);

  const offsetX = Math.cos(angle) * clamped;
  const offsetY = Math.sin(angle) * clamped;
  joystickKnobEl.style.transform = `translate(${offsetX.toFixed(1)}px, ${offsetY.toFixed(1)}px)`;

  const norm = clamped / joystickState.maxRadius;
  if (norm < 0.12) {
    joystickState.x = 0;
    joystickState.y = 0;
    joystickState.magnitude = 0;
  } else {
    joystickState.x = offsetX / joystickState.maxRadius;
    joystickState.y = -offsetY / joystickState.maxRadius; // 向上推为前进 (+1)
    joystickState.magnitude = norm;
  }
}

function resetJoystick() {
  const prevId = joystickState.pointerId;
  joystickState.pointerId = null;
  joystickState.pointerType = '';
  joystickState.x = 0;
  joystickState.y = 0;
  joystickState.magnitude = 0;
  joystickKnobEl.style.transform = 'translate(0px, 0px)';
  if (prevId !== null && mobileJoystickEl && typeof mobileJoystickEl.releasePointerCapture === 'function') {
    try {
      if (mobileJoystickEl.hasPointerCapture && mobileJoystickEl.hasPointerCapture(prevId)) {
        mobileJoystickEl.releasePointerCapture(prevId);
      }
    } catch {
      // 忽略部分浏览器释放捕获异常
    }
  }
}

mobileJoystickEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (joystickState.pointerId !== null && joystickState.pointerId !== e.pointerId) {
    resetJoystick();
  }

  const rect = mobileJoystickEl.getBoundingClientRect();
  joystickState.pointerId = e.pointerId;
  joystickState.pointerType = e.pointerType || '';
  joystickState.centerX = rect.left + rect.width / 2;
  joystickState.centerY = rect.top + rect.height / 2;
  joystickState.maxRadius = Math.max(28, rect.width * 0.31);
  try {
    mobileJoystickEl.setPointerCapture(e.pointerId);
  } catch {
    // 忽略部分浏览器捕获异常（已由 window 级监听兜底）
  }
  updateJoystickFromPoint(e.clientX, e.clientY);
});

mobileJoystickEl.addEventListener('lostpointercapture', (e) => {
  if (e.pointerId === joystickState.pointerId) {
    resetJoystick();
  }
});

mobileJoystickEl.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (joystickState.pointerId !== null) resetJoystick();
});

// window 级全局摇杆追踪与抬手兜底：防止 iOS / Android WebView 捕获丢失或滑出摇杆区域导致卡死方向
window.addEventListener('pointermove', (e) => {
  if (joystickState.pointerId === null || e.pointerId !== joystickState.pointerId) return;
  if (e.pointerType === 'mouse' && e.buttons === 0) {
    resetJoystick();
    return;
  }
  updateJoystickFromPoint(e.clientX, e.clientY);
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerId === joystickState.pointerId) {
    resetJoystick();
  }
});

window.addEventListener('pointercancel', (e) => {
  if (e.pointerId === joystickState.pointerId) {
    resetJoystick();
  }
});

// 触屏双保险：当屏幕上已无任何手指触碰时，强制复位摇杆（防止移动端丢 pointerup）
const resetJoystickIfNoTouches = (e) => {
  if (
    joystickState.pointerId !== null &&
    joystickState.pointerType === 'touch' &&
    (!e.touches || e.touches.length === 0)
  ) {
    resetJoystick();
  }
};
window.addEventListener('touchend', resetJoystickIfNoTouches, { passive: true });
window.addEventListener('touchcancel', resetJoystickIfNoTouches, { passive: true });
window.addEventListener('blur', () => {
  keys.clear();
  if (joystickState.pointerId !== null) resetJoystick();
});
window.addEventListener('orientationchange', () => {
  if (joystickState.pointerId !== null) resetJoystick();
});

btnMobileSprint.addEventListener('click', (e) => {
  e.stopPropagation();
  mobileSprint = !mobileSprint;
  btnMobileSprint.classList.toggle('active', mobileSprint);
  mobileSprintLabel.textContent = mobileSprint ? '小跑中' : '慢走';
  soundFX.playSwitch();
});

btnMobileInteract.addEventListener('click', (e) => {
  e.stopPropagation();
  const target = hoveredInteractable || nearbyInteractable;
  if (target && !zoneManager.isTransitioning) {
    triggerVibrateShort('light');
    target.onInteract();
  }
});

if (btnKartItem) {
  btnKartItem.addEventListener('click', (e) => {
    e.stopPropagation();
    const z = zoneManager.currentZone;
    if (z && typeof z.useKartItem === 'function') z.useKartItem();
  });
}

if (btnKartRace) {
  btnKartRace.addEventListener('click', (e) => {
    e.stopPropagation();
    const z = zoneManager.currentZone;
    if (z && typeof z.startGrandPrixRace === 'function') z.startGrandPrixRace();
  });
}

if (btnKartPaint) {
  btnKartPaint.addEventListener('click', (e) => {
    e.stopPropagation();
    const z = zoneManager.currentZone;
    if (z && typeof z.cycleKartPaint === 'function') z.cycleKartPaint();
  });
}

if (btnKartDrift) {
  const startDrift = (e) => {
    e.preventDefault();
    e.stopPropagation();
    mobileDrift = true;
    btnKartDrift.classList.add('active');
  };
  const endDrift = (e) => {
    e.stopPropagation();
    mobileDrift = false;
    btnKartDrift.classList.remove('active');
  };
  btnKartDrift.addEventListener('pointerdown', startDrift);
  btnKartDrift.addEventListener('pointerup', endDrift);
  btnKartDrift.addEventListener('pointercancel', endDrift);
  btnKartDrift.addEventListener('pointerleave', endDrift);
}

window.addEventListener('keydown', (e) => {
  if (isAnyModalOpen()) {
    if (e.code === 'Escape') {
      if (!modalOverlay.classList.contains('hidden')) hideModal();
      else if (isWardrobeOpen()) closeWardrobe(false);
      else if (isAiComputerOpen()) closeAiConcierge();
      else if (isPostcardOpen()) closePostcardModal();
      else if (isRewardJarOpen()) closeRewardJar();
      else if (isVendingOpen()) closeVendingMachine();
    }
    return;
  }

  keys.add(e.code);

  const activeZ = zoneManager.currentZone;
  const drivingKart = Boolean(activeZ && activeZ.isDriving);

  if (drivingKart && e.code === 'Space') {
    e.preventDefault();
    return;
  }
  if (drivingKart && e.code === 'KeyF' && typeof activeZ.useKartItem === 'function') {
    e.preventDefault();
    activeZ.useKartItem();
    return;
  }
  if (drivingKart && e.code === 'KeyR' && typeof activeZ.startGrandPrixRace === 'function') {
    e.preventDefault();
    activeZ.startGrandPrixRace();
    return;
  }

  if (e.code === 'KeyE' || e.code === 'Space') {
    const target = hoveredInteractable || nearbyInteractable;
    if (target && !zoneManager.isTransitioning) {
      e.preventDefault();
      target.onInteract();
    }
  } else if (e.code === 'KeyV') {
    toggleCameraMode();
  } else if (e.code === 'KeyT') {
    applyTimeOfDay(timeModeIndex + 1);
    soundFX.playSwitch();
  } else if (e.code === 'KeyM') {
    toggleSound();
  } else if (e.code === 'KeyP') {
    capturePostcardSnapshot();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

// 画布多指触控：单指旋转视角 / 点击互动，双指捏合缩放视距
function getPinchDistance() {
  const pts = Array.from(activeCanvasPointers.values());
  if (pts.length < 2) return null;
  return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (e.pointerId === joystickState.pointerId) return;

  activeCanvasPointers.set(e.pointerId, {
    x: e.clientX,
    y: e.clientY,
    downX: e.clientX,
    downY: e.clientY,
    downTime: performance.now(),
  });

  if (activeCanvasPointers.size === 1) {
    isDragging = true;
    dragMoved = false;
    wasPinching = false;
    lastPinchDist = null;
  } else if (activeCanvasPointers.size === 2) {
    wasPinching = true;
    dragMoved = true;
    lastPinchDist = getPinchDistance();
  }
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerId === joystickState.pointerId) return;

  if (e.pointerType === 'mouse') {
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  }

  const tracked = activeCanvasPointers.get(e.pointerId);
  if (!tracked) return;

  const dx = e.clientX - tracked.x;
  const dy = e.clientY - tracked.y;
  tracked.x = e.clientX;
  tracked.y = e.clientY;

  if (activeCanvasPointers.size >= 2) {
    // 双指捏合缩放第三人称视距
    const dist = getPinchDistance();
    if (dist !== null && lastPinchDist !== null && cameraMode === 'third') {
      const delta = dist - lastPinchDist;
      cameraDist = THREE.MathUtils.clamp(cameraDist - delta * 0.012, 1.9, 5.4);
    }
    lastPinchDist = dist;
    wasPinching = true;
    return;
  }

  if (Math.hypot(e.clientX - tracked.downX, e.clientY - tracked.downY) > 6) {
    dragMoved = true;
  }

  const sensitivityX = e.pointerType === 'touch' ? 0.0068 : 0.0055;
  const sensitivityY = e.pointerType === 'touch' ? 0.0052 : 0.0045;
  cameraYaw -= dx * sensitivityX;
  cameraPitch = THREE.MathUtils.clamp(
    cameraPitch + dy * sensitivityY,
    cameraMode === 'first' ? -0.45 : 0.04,
    cameraMode === 'first' ? 0.55 : 0.78
  );
});

function handleCanvasPointerEnd(e) {
  const tracked = activeCanvasPointers.get(e.pointerId);
  if (!tracked) return;
  activeCanvasPointers.delete(e.pointerId);

  const isTap =
    !dragMoved &&
    !wasPinching &&
    activeCanvasPointers.size === 0 &&
    performance.now() - tracked.downTime < 380;

  if (activeCanvasPointers.size < 2) {
    lastPinchDist = null;
  }
  if (activeCanvasPointers.size === 0) {
    isDragging = false;
  }

  // 未明显拖拽且为单击/轻触时，射线拾取 3D 物体触发互动
  if (isTap && e.target === canvas && !zoneManager.isTransitioning) {
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    const hit = pickInteractableUnderPointer();
    if (hit) {
      hit.onInteract();
    }
  }
}

window.addEventListener('pointerup', handleCanvasPointerEnd);
window.addEventListener('pointercancel', handleCanvasPointerEnd);

canvas.addEventListener(
  'wheel',
  (e) => {
    if (cameraMode === 'third') {
      cameraDist = THREE.MathUtils.clamp(cameraDist + e.deltaY * 0.003, 1.9, 5.4);
    }
  },
  { passive: true }
);

// HUD 按钮事件
function toggleCameraMode() {
  cameraMode = cameraMode === 'third' ? 'first' : 'third';
  const isFirst = cameraMode === 'first';
  player.setVisible(!isFirst);
  crosshairEl.classList.toggle('hidden', !isFirst);
  cameraModeLabel.textContent = isFirst ? '第一人称' : '第三人称';
  cameraPitch = isFirst ? 0.04 : 0.22;
  soundFX.playSwitch();
  showToast('🎥', isFirst ? '已切换至【第一人称沉浸视角】' : '已切换至【第三人称卡通视角】');
}

function toggleSound() {
  const on = soundFX.toggle();
  soundIcon.textContent = on ? '🔊' : '🔇';
  showToast(on ? '🔊' : '🔇', on ? '卡通音效已开启' : '音效已静音');
}

btnCameraMode.addEventListener('click', toggleCameraMode);
btnTimeMode.addEventListener('click', () => {
  applyTimeOfDay(timeModeIndex + 1);
  soundFX.playSwitch();
});
btnSound.addEventListener('click', toggleSound);

zoneChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    const targetId = chip.dataset.zone;
    if (targetId === zoneManager.currentZoneId || zoneManager.isTransitioning) return;
    setZonePanelExpanded(false);
    soundFX.playDoorOpen();
    zoneManager.loadZone(targetId, 'default', zoneContext);
  });
});

// 房间风格装扮按钮
wallSwatches.forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.wall;
    roomState.wall = key;
    wallSwatches.forEach((b) => b.classList.toggle('active', b === btn));
    if (zoneManager.currentZone && typeof zoneManager.currentZone.setWallTheme === 'function') {
      zoneManager.currentZone.setWallTheme(key);
    }
  });
});

rugSwatches.forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.rug;
    roomState.rug = key;
    rugSwatches.forEach((b) => b.classList.toggle('active', b === btn));
    if (zoneManager.currentZone && typeof zoneManager.currentZone.setRugTheme === 'function') {
      zoneManager.currentZone.setRugTheme(key);
    }
  });
});

modalClose.addEventListener('click', hideModal);
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) hideModal();
});

// ==================== 碰撞检测与移动 ====================
function resolveCollisions(pos) {
  const bounds = zoneManager.getBounds();
  const r = playerState.radius;

  // 区域外围墙界限制
  pos.x = THREE.MathUtils.clamp(pos.x, bounds.minX, bounds.maxX);
  pos.z = THREE.MathUtils.clamp(pos.z, bounds.minZ, bounds.maxZ);

  // 家具 AABB 滑动碰撞
  const colliders = zoneManager.getColliders();
  for (const box of colliders) {
    const closestX = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
    const closestZ = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < r * r) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = r - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        // 中心落入内部时推向最近边
        const dLeft = Math.abs(pos.x - box.minX);
        const dRight = Math.abs(box.maxX - pos.x);
        const dTop = Math.abs(pos.z - box.minZ);
        const dBot = Math.abs(box.maxZ - pos.z);
        const m = Math.min(dLeft, dRight, dTop, dBot);
        if (m === dLeft) pos.x = box.minX - r;
        else if (m === dRight) pos.x = box.maxX + r;
        else if (m === dTop) pos.z = box.minZ - r;
        else pos.z = box.maxZ + r;
      }
    }
  }
}

let wasDrivingVehicle = false;

function updatePlayerMovement(dt) {
  if (zoneManager.isTransitioning || isAnyModalOpen()) {
    if (isWardrobeOpen()) {
      let diff = playerState.yaw - player.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.group.rotation.y += diff * Math.min(1, dt * 10);
    }
    player.update(dt, 0);
    return;
  }

  let inputZ = 0;
  let inputX = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) inputZ += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) inputZ -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) inputX -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) inputX += 1;

  // 合并移动端虚拟摇杆模拟量输入
  if (joystickState.magnitude > 0) {
    inputX += joystickState.x;
    inputZ += joystickState.y;
  }

  const rawLen = Math.hypot(inputX, inputZ);
  const isMoving = rawLen > 0.05;
  const isRunning =
    keys.has('ShiftLeft') ||
    keys.has('ShiftRight') ||
    mobileSprint ||
    joystickState.magnitude > 0.86;

  // 若当前处于可驾驶载具内（如 B1 奶蛙卡丁车），转交载具物理与追尾视角控制
  const activeZone = zoneManager.currentZone;
  const isDrivingNow = Boolean(
    activeZone && activeZone.isDriving && typeof activeZone.handleVehicleInput === 'function'
  );
  if (isDrivingNow) {
    const driveRes = activeZone.handleVehicleInput({
      throttle: THREE.MathUtils.clamp(inputZ, -1, 1),
      steer: THREE.MathUtils.clamp(inputX, -1, 1),
      boost: isRunning,
      drift: Boolean(keys.has('Space') || mobileDrift),
      dt,
      player,
      playerState,
      resolveCollisions,
    });
    if (driveRes && typeof driveRes.desiredCameraYaw === 'number' && !isDragging) {
      let camDiff = driveRes.desiredCameraYaw - cameraYaw;
      while (camDiff > Math.PI) camDiff -= Math.PI * 2;
      while (camDiff < -Math.PI) camDiff += Math.PI * 2;
      if (!wasDrivingVehicle) {
        cameraYaw = driveRes.desiredCameraYaw;
      } else if (driveRes.isMovingFast) {
        cameraYaw += camDiff * Math.min(1, dt * 4.5);
      }
    }
    wasDrivingVehicle = true;
    return;
  }

  // 刚刚从载具下车：稳妥落到车侧地面并恢复站立动作
  if (wasDrivingVehicle) {
    wasDrivingVehicle = false;
    player.isResting = false;
    const leftX = Math.cos(playerState.yaw);
    const leftZ = -Math.sin(playerState.yaw);
    playerState.position.x += leftX * 1.35;
    playerState.position.z += leftZ * 1.35;
    playerState.position.y = 0;
    resolveCollisions(playerState.position);
    player.group.position.copy(playerState.position);
  }

  const moveStrength = Math.min(1, rawLen);
  const speedBoostMul = vendingBuffs.speedTimer > 0 ? 1.48 : 1.0;
  const speed = (isRunning ? 4.35 : 2.85) * speedBoostMul * moveStrength;

  if (isMoving) {
    const nx = inputX / rawLen;
    const nz = inputZ / rawLen;

    // 相对摄像机水平朝向移动
    const forwardX = -Math.sin(cameraYaw);
    const forwardZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    const moveX = forwardX * nz + rightX * nx;
    const moveZ = forwardZ * nz + rightZ * nx;

    playerState.position.x += moveX * speed * dt;
    playerState.position.z += moveZ * speed * dt;
    resolveCollisions(playerState.position);

    // 角色平滑转向移动方向
    const targetYaw = Math.atan2(moveX, moveZ);
    let diff = targetYaw - playerState.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    playerState.yaw += diff * Math.min(1, dt * 12);

    const zId = zoneManager.currentZoneId;
    let stepSurface = 'wood';
    if (zId === 'outdoor') {
      stepSurface = playerState.position.z < -4.5 ? 'sand' : 'tile';
    } else if (zId === 'basementB1') {
      stepSurface = 'asphalt';
    } else if (
      zId === 'hallway' ||
      zId === 'hallway3F' ||
      zId === 'hallway4F' ||
      zId === 'lobby1F' ||
      zId === 'room101' ||
      zId === 'balcony101' ||
      zId === 'room206'
    ) {
      stepSurface = 'tile';
    }
    soundFX.playStep(isRunning, stepSurface);
    player.update(dt, isRunning ? 1.3 : 0.9);
  } else {
    player.update(dt, 0);
  }

  player.group.position.copy(playerState.position);
  player.group.rotation.y = playerState.yaw;
}

// ==================== 摄像机更新（带防穿墙限制，复用向量避免每帧 GC） ====================
const _eyePos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();

function updateCamera() {
  if (cameraMode === 'first') {
    _eyePos.set(playerState.position.x, playerState.position.y + 1.38, playerState.position.z);
    camera.position.copy(_eyePos);

    _lookTarget.set(
      _eyePos.x - Math.sin(cameraYaw) * Math.cos(cameraPitch),
      _eyePos.y - Math.sin(cameraPitch),
      _eyePos.z - Math.cos(cameraYaw) * Math.cos(cameraPitch)
    );
    camera.lookAt(_lookTarget);
    return;
  }

  _camTarget.set(playerState.position.x, playerState.position.y + 1.18, playerState.position.z);

  const isDrivingCam = Boolean(zoneManager.currentZone && zoneManager.currentZone.isDriving);
  const effDist = isDrivingCam ? Math.max(cameraDist, 4.4) : cameraDist;
  const effPitch = isDrivingCam ? Math.max(cameraPitch, 0.24) : cameraPitch;
  const horizDist = effDist * Math.cos(effPitch);
  const vertDist = effDist * Math.sin(effPitch) + (isDrivingCam ? 0.72 : 0.55);

  _desiredCamPos.set(
    _camTarget.x + Math.sin(cameraYaw) * horizDist,
    _camTarget.y + vertDist,
    _camTarget.z + Math.cos(cameraYaw) * horizDist
  );

  // 防止室内摄像机穿出墙壁或天花板，并在靠墙收缩时同步降低俯仰高度避免垂直俯视
  const bounds = zoneManager.getBounds();
  if (isOutdoorZone(zoneManager.currentZoneId)) {
    _desiredCamPos.z = Math.min(_desiredCamPos.z, bounds.maxZ + 0.6);
    _desiredCamPos.y = THREE.MathUtils.clamp(_desiredCamPos.y, 1.15, 7.2);
  } else if (isBalconyZone(zoneManager.currentZoneId)) {
    _desiredCamPos.z = Math.min(_desiredCamPos.z, bounds.maxZ + 0.22);
    const actualHoriz = Math.hypot(_desiredCamPos.x - _camTarget.x, _desiredCamPos.z - _camTarget.z);
    const shrink = horizDist > 0.01 ? THREE.MathUtils.clamp(actualHoriz / horizDist, 0.35, 1) : 1;
    _desiredCamPos.y = THREE.MathUtils.clamp(_camTarget.y + vertDist * shrink, 1.32, 3.8);
  } else {
    const wallPad = 0.2;
    const maxCamY = zoneManager.currentZoneId === 'basementB1' ? 4.25 : 3.05;
    _desiredCamPos.x = THREE.MathUtils.clamp(_desiredCamPos.x, bounds.minX - wallPad, bounds.maxX + wallPad);
    _desiredCamPos.z = THREE.MathUtils.clamp(_desiredCamPos.z, bounds.minZ - wallPad, bounds.maxZ + wallPad);
    const actualHoriz = Math.hypot(_desiredCamPos.x - _camTarget.x, _desiredCamPos.z - _camTarget.z);
    const shrink = horizDist > 0.01 ? THREE.MathUtils.clamp(actualHoriz / horizDist, 0.45, 1) : 1;
    _desiredCamPos.y = THREE.MathUtils.clamp(_camTarget.y + vertDist * shrink, 0.9, maxCamY);
  }

  camera.position.lerp(_desiredCamPos, 0.22);
  camera.lookAt(_camTarget);
}

// ==================== 交互检测（距离靠近 + 鼠标悬停射线） ====================
function pickInteractableUnderPointer() {
  const interactables = zoneManager.getInteractables();
  if (!interactables.length) return null;

  raycaster.setFromCamera(pointerNDC, camera);
  const roots = interactables.map((it) => it.object);
  const hits = raycaster.intersectObjects(roots, true);
  if (hits.length === 0) return null;

  for (const hit of hits) {
    if (hit.distance > 9.5) continue;
    const id = hit.object.userData?.interactableId;
    if (id) {
      return interactables.find((it) => it.id === id) || null;
    }
  }
  return null;
}

function updateInteractions() {
  if (zoneManager.isTransitioning || isAnyModalOpen()) {
    interactPromptEl.classList.add('hidden');
    canvas.classList.remove('pointer-hover');
    btnMobileInteract.disabled = true;
    btnMobileInteract.classList.add('disabled');
    if (joystickState.pointerId !== null) resetJoystick();
    return;
  }

  // 驾驶载具时锁定「下车」交互，防止行驶路过电梯或物体时误触
  if (zoneManager.currentZone && zoneManager.currentZone.isDriving && zoneManager.currentZone.kartInteractable) {
    nearbyInteractable = zoneManager.currentZone.kartInteractable;
    hoveredInteractable = null;
    canvas.classList.remove('pointer-hover');
  } else {
    // 1. 距离最近的附近可交互物体
    const interactables = zoneManager.getInteractables();
    let closest = null;
    let minDist = Infinity;

    for (const item of interactables) {
      const dist = Math.hypot(
        playerState.position.x - item.position.x,
        playerState.position.z - item.position.z
      );
      if (dist <= item.radius && dist < minDist) {
        minDist = dist;
        closest = item;
      }
    }
    nearbyInteractable = closest;

    // 2. 鼠标悬停的可交互物体
    hoveredInteractable = isDragging ? null : pickInteractableUnderPointer();
    canvas.classList.toggle('pointer-hover', Boolean(hoveredInteractable));
  }

  const active = hoveredInteractable || nearbyInteractable;
  if (active) {
    interactLabelEl.textContent = active.label;
    interactPromptEl.classList.remove('hidden');

    btnMobileInteract.disabled = false;
    btnMobileInteract.classList.remove('disabled');
    mobileInteractIcon.textContent = /进入|返回|阳台|回到/.test(active.label) ? '🚪' : '👆';
    mobileInteractText.textContent =
      active.label.length > 6 ? `${active.label.slice(0, 6)}…` : active.label;
  } else {
    interactPromptEl.classList.add('hidden');

    btnMobileInteract.disabled = true;
    btnMobileInteract.classList.add('disabled');
    mobileInteractIcon.textContent = '👆';
    mobileInteractText.textContent = '靠近互动';
  }
}

// ==================== 主渲染循环（含后台暂停、上下文丢失兜底与动态降档） ====================
const clock = new THREE.Clock();
let memUpdateTimer = 0;
let rafId = null;
let isPaused = false;
let isContextLost = false;
let slowFrameStreak = 0;

function degradeToLowQuality() {
  if (qualityTier === 'low') return;
  qualityTier = 'low';
  renderer.shadowMap.enabled = false;
  dirLight.castShadow = false;
  applyRendererBudget();
  showToast('⚡', '已自动切换至流畅省电档位');
}

function animate() {
  if (isPaused || isContextLost) {
    rafId = null;
    return;
  }
  rafId = requestAnimationFrame(animate);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  const elapsed = clock.getElapsedTime();

  // 运行时持续掉帧自动降档（降低 DPR 并关闭实时阴影）
  if (qualityTier === 'normal' && !zoneManager.isTransitioning) {
    if (rawDt > 0.055) {
      slowFrameStreak += 1;
      if (slowFrameStreak >= 45) {
        degradeToLowQuality();
      }
    } else if (slowFrameStreak > 0) {
      slowFrameStreak -= 1;
    }
  }

  updatePlayerMovement(dt);
  zoneManager.update(dt, elapsed);
  updateCamera();
  updateInteractions();

  renderer.render(scene, camera);

  tickVendingBuffs(dt);

  // 定期刷新显存几何与贴图统计，直观体现分区域加载效果
  memUpdateTimer += dt;
  if (memUpdateTimer > 0.6 && !zoneManager.isTransitioning) {
    memUpdateTimer = 0;
    const mem = zoneManager.getMemoryStats();
    memStatsEl.textContent = `GEO: ${mem.geometries} | TEX: ${mem.textures}`;
  }
}

function startRenderLoop() {
  if (rafId !== null || isPaused || isContextLost) return;
  clock.getDelta();
  animate();
}

function stopRenderLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    avatarArchive.flushCloudSync();
    setAppKeepScreenOn(false);
    isPaused = true;
    stopRenderLoop();
    catCatchGame.pauseIfHidden();
    naidanPopGame.pauseIfHidden();
    soundFX.stopAllContinuous();
    keys.clear();
    if (joystickState.pointerId !== null) resetJoystick();
  } else {
    isPaused = false;
    setAppKeepScreenOn(true);
    startRenderLoop();
    catCatchGame.resumeIfVisible();
    naidanPopGame.resumeIfVisible();
    if (zoneManager.currentZoneId) {
      soundFX.setZoneAmbience(zoneManager.currentZoneId);
    }
  }
});

window.addEventListener('pointerdown', () => soundFX.unlock(), { passive: true });
window.addEventListener('keydown', () => soundFX.unlock(), { passive: true });

window.addEventListener('pagehide', () => {
  avatarArchive.flushCloudSync();
  setAppKeepScreenOn(false);
});

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  isContextLost = true;
  stopRenderLoop();
  showWebGLFallback('3D 画面正在恢复', '设备图形上下文暂时中断，请稍候或重新打开页面。');
});

canvas.addEventListener('webglcontextrestored', () => {
  isContextLost = false;
  webglFallbackEl.classList.add('hidden');
  applyRendererBudget();
  startRenderLoop();
});

// ==================== 启动：默认按需加载 1F 小区大厅（大门出生点，面向电梯） ====================
async function bootstrap() {
  loadCoinsFromContainer();
  loadVendingPropsFromContainer();
  loadRewardCheersFromContainer();
  syncAuthorRewardEntry();
  avatarArchive.loadInitial((savedStyle, source) => {
    player.applyAppearance(savedStyle, false);
    if (isWardrobeOpen()) {
      renderWardrobeBody();
    }
    if (source === 'cloud') {
      showToast('☁️', '已自动恢复你的小红书云端角色穿搭~', 2800);
    }
  });
  startRenderLoop();
  setAppKeepScreenOn(true);

  // 若用户从评论区携带的 miniToolSnapshotInfo 重新打开小工具，自动直达对应房间
  let startZoneId = 'lobby1F';
  try {
    const rawSnap =
      window.xhs && window.xhs.launchOptions && window.xhs.launchOptions.miniToolSnapshotInfo;
    if (rawSnap) {
      const parsed = typeof rawSnap === 'string' ? JSON.parse(rawSnap) : rawSnap;
      if (parsed && parsed.zone && zoneManager.getZoneMeta(parsed.zone)) {
        startZoneId = parsed.zone;
      }
    }
  } catch (e) {
    // 忽略无效快照
  }

  try {
    await zoneManager.loadZone(startZoneId, 'default', zoneContext);
    showToast(
      '🏛️',
      '欢迎来到奶蛙小区 3D 网页版！正前方是电梯，右上角 ⚙️ 工具可拍照下载明信片、切换视角与昼夜氛围~',
      4500
    );
  } catch (err) {
    showWebGLFallback('场景加载失败', '未能初始化一楼大厅资源，请退出后重新打开。');
  }
}

bootstrap();
