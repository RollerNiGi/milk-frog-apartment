/**
 * 202 干脆面的房间专属赚金币小游戏：「干脆面接小鱼干」
 * 纯 Canvas 2D 零外部依赖，兼容 Chrome 61、桌面键盘/鼠标及移动端触控拖拽
 */
export class CatCatchGame {
  constructor(options) {
    this.overlay = options.overlay;
    this.canvas = options.canvas;
    this.ctx = this.canvas.getContext('2d');
    this.timeEl = options.timeEl;
    this.heartsEl = options.heartsEl;
    this.roundCoinsEl = options.roundCoinsEl;
    this.resultBox = options.resultBox;
    this.resultTitle = options.resultTitle;
    this.resultSub = options.resultSub;
    this.startBtn = options.startBtn;
    this.closeBtn = options.closeBtn;
    this.soundFX = options.soundFX;
    this.onEarnCoins = options.onEarnCoins || (() => {});
    this.onClose = options.onClose || (() => {});

    this.W = 340;
    this.H = 380;
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;

    this.catX = this.W / 2;
    this.catTargetX = this.W / 2;
    this.catRadius = 32;
    this.catMood = 'normal'; // 'normal' | 'happy' | 'shock'
    this.catMoodTimer = 0;

    this.items = [];
    this.popups = [];
    this.spawnTimer = 0;
    this.timeLeft = 25;
    this.hearts = 3;
    this.roundCoins = 0;
    this.combo = 0;
    this.caughtCount = 0;
    this.keys = { left: false, right: false };
    this.pointerActive = false;

    this._setupCanvas();
    this._bindEvents();
  }

  _setupCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.W * dpr;
    this.canvas.height = this.H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _bindEvents() {
    const moveToClientX = (clientX) => {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = (clientX - rect.left) / rect.width;
      this.catTargetX = Math.max(36, Math.min(this.W - 36, ratio * this.W));
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.pointerActive = true;
      moveToClientX(e.clientX);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.pointerActive && e.pointerType !== 'mouse') return;
      if (this.running) {
        moveToClientX(e.clientX);
      }
    });

    window.addEventListener('pointerup', () => {
      this.pointerActive = false;
    });

    window.addEventListener('keydown', (e) => {
      if (!this.running) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = true;
      if (e.code === 'Escape') this.close();
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
    });

    this.startBtn.addEventListener('click', () => {
      this.startRound();
    });

    this.closeBtn.addEventListener('click', () => {
      this.close();
    });

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) {
        this.close();
      }
    });
  }

  open() {
    this.overlay.classList.remove('hidden');
    this.resultBox.classList.remove('hidden');
    this.resultTitle.textContent = '🐟 干脆面接小鱼干';
    this.resultSub.textContent = '左右拖动或按 ← → 移动干脆面：接住小鱼干、罐头、干脆面赚金币，躲开讨厌的黄瓜！';
    this.startBtn.textContent = '🎮 开始赚金币（25秒）';
    this.timeLeft = 25;
    this.hearts = 3;
    this.roundCoins = 0;
    this._syncHud();
    this._render();
  }

  isOpen() {
    return !this.overlay.classList.contains('hidden');
  }

  close() {
    this._stopLoop();
    this.running = false;
    this.keys.left = false;
    this.keys.right = false;
    this.overlay.classList.add('hidden');
    this.onClose();
  }

  pauseIfHidden() {
    if (this.running) {
      this._stopLoop();
    }
  }

  resumeIfVisible() {
    if (this.running && this.rafId === null) {
      this.lastTime = performance.now();
      this._loop(this.lastTime);
    }
  }

  startRound() {
    this.items = [];
    this.popups = [];
    this.timeLeft = 25;
    this.hearts = 3;
    this.roundCoins = 0;
    this.combo = 0;
    this.caughtCount = 0;
    this.spawnTimer = 0.2;
    this.catX = this.W / 2;
    this.catTargetX = this.W / 2;
    this.catMood = 'normal';
    this.catMoodTimer = 0;
    this.running = true;

    this.resultBox.classList.add('hidden');
    this._syncHud();
    this.soundFX.playChime();
    this.lastTime = performance.now();
    this._stopLoop();
    this._loop(this.lastTime);
  }

  _stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _finishRound(reason) {
    this.running = false;
    this._stopLoop();
    if (this.roundCoins > 0) {
      this.onEarnCoins(this.roundCoins);
      this.soundFX.playChime();
    } else {
      this.soundFX.playPop();
    }

    this.resultTitle.textContent =
      reason === 'hearts' ? '🥒 被黄瓜吓跑啦！' : '🎉 时间到！干脆面满载而归';
    this.resultSub.textContent = `共接住 ${this.caughtCount} 份零食，本局赚取 +${this.roundCoins} 金币（已自动入账）！`;
    this.startBtn.textContent = '🔁 再玩一局赚更多';
    this.resultBox.classList.remove('hidden');
  }

  _syncHud() {
    this.timeEl.textContent = `${Math.ceil(Math.max(0, this.timeLeft))}s`;
    let hStr = '';
    for (let i = 0; i < 3; i += 1) {
      hStr += i < this.hearts ? '❤️' : '🤍';
    }
    this.heartsEl.textContent = hStr;
    this.roundCoinsEl.textContent = `+${this.roundCoins}`;
  }

  _spawnItem() {
    const r = Math.random();
    let item;
    if (r < 0.24) {
      item = { kind: 'cucumber', emoji: '🥒', coins: 0, speed: 155 + Math.random() * 65, radius: 19 };
    } else if (r < 0.72) {
      item = { kind: 'fish', emoji: '🐟', coins: 2, speed: 135 + Math.random() * 60, radius: 20 };
    } else if (r < 0.91) {
      item = { kind: 'can', emoji: '🥫', coins: 5, speed: 165 + Math.random() * 55, radius: 21 };
    } else {
      item = { kind: 'noodle', emoji: '🍜', coins: 8, speed: 195 + Math.random() * 55, radius: 22 };
    }
    item.x = 30 + Math.random() * (this.W - 60);
    item.y = -24;
    item.rot = (Math.random() - 0.5) * 0.4;
    this.items.push(item);
  }

  _addPopup(x, y, text, color) {
    this.popups.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  _update(dt) {
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this._syncHud();
      this._finishRound('time');
      return;
    }

    // 键盘控制
    const keySpeed = 290;
    if (this.keys.left) this.catTargetX -= keySpeed * dt;
    if (this.keys.right) this.catTargetX += keySpeed * dt;
    this.catTargetX = Math.max(36, Math.min(this.W - 36, this.catTargetX));
    this.catX += (this.catTargetX - this.catX) * Math.min(1, dt * 16);

    if (this.catMoodTimer > 0) {
      this.catMoodTimer -= dt;
      if (this.catMoodTimer <= 0) this.catMood = 'normal';
    }

    // 随时间推移略微加快掉落节奏
    const elapsed = 25 - this.timeLeft;
    const spawnInterval = Math.max(0.36, 0.72 - elapsed * 0.012);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnItem();
      this.spawnTimer = spawnInterval;
    }

    const catY = this.H - 48;
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const it = this.items[i];
      it.y += it.speed * dt;
      const dist = Math.hypot(it.x - this.catX, it.y - catY);
      if (dist < this.catRadius + it.radius - 4) {
        this.items.splice(i, 1);
        if (it.kind === 'cucumber') {
          this.hearts -= 1;
          this.combo = 0;
          this.catMood = 'shock';
          this.catMoodTimer = 0.55;
          this.soundFX.playKnock();
          this._addPopup(this.catX, catY - 36, '哎呀黄瓜！', '#d94f4f');
          this._syncHud();
          if (this.hearts <= 0) {
            this._finishRound('hearts');
            return;
          }
        } else {
          this.combo += 1;
          this.caughtCount += 1;
          const bonus = this.combo >= 5 ? 2 : this.combo >= 3 ? 1 : 0;
          const gain = it.coins + bonus;
          this.roundCoins += gain;
          this.catMood = 'happy';
          this.catMoodTimer = 0.35;
          if (it.coins >= 5) this.soundFX.playChime();
          else this.soundFX.playPop();
          const label = bonus > 0 ? `+${gain}🪙 连击!` : `+${gain}🪙`;
          this._addPopup(this.catX, catY - 36, label, '#8a5d00');
          this._syncHud();
        }
        continue;
      }

      if (it.y > this.H + 30) {
        this.items.splice(i, 1);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const p = this.popups[i];
      p.y -= 42 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.popups.splice(i, 1);
      }
    }

    this._syncHud();
  }

  _drawTabbyCat(x, y) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    const bounceY = this.catMood === 'happy' ? -5 : this.catMood === 'shock' ? -7 : 0;
    ctx.translate(0, bounceY);

    // 底部柔和影子
    ctx.fillStyle = 'rgba(74, 60, 30, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 30, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 尖尖狸花双耳
    ctx.fillStyle = '#6c5134';
    ctx.strokeStyle = '#3d2e1b';
    ctx.lineWidth = 3;
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.moveTo(dir * 12, -16);
      ctx.lineTo(dir * 27, -34);
      ctx.lineTo(dir * 29, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // 胖圆狸花头
    ctx.fillStyle = '#a48358';
    ctx.beginPath();
    ctx.ellipse(0, 0, 32, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 额头 M 狸花条纹
    ctx.strokeStyle = '#4e3922';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -22);
    ctx.lineTo(-6, -12);
    ctx.moveTo(0, -24);
    ctx.lineTo(0, -11);
    ctx.moveTo(10, -22);
    ctx.lineTo(6, -12);
    ctx.stroke();

    // 奶油淡麦腮帮嘴套
    ctx.fillStyle = '#ead2a8';
    ctx.beginPath();
    ctx.ellipse(-9, 8, 12, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(9, 8, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 橄榄绿猫眼
    [-12, 12].forEach((ex) => {
      ctx.fillStyle = '#97b287';
      ctx.beginPath();
      ctx.arc(ex, -3, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f1b13';
      ctx.beginPath();
      ctx.ellipse(ex, -3, this.catMood === 'shock' ? 4.5 : 3, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 2, -5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });

    // 粉棕小鼻头与嘴巴
    ctx.fillStyle = '#cb7c63';
    ctx.beginPath();
    ctx.arc(0, 4, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3d2e1b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    if (this.catMood === 'happy') {
      ctx.arc(0, 8, 6, 0.1 * Math.PI, 0.9 * Math.PI);
    } else if (this.catMood === 'shock') {
      ctx.arc(0, 12, 4.5, 0, Math.PI * 2);
    } else {
      ctx.moveTo(-6, 11);
      ctx.quadraticCurveTo(0, 14, 6, 11);
    }
    ctx.stroke();

    // 白色小胡须
    ctx.strokeStyle = '#fff9eb';
    ctx.lineWidth = 1.8;
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.moveTo(dir * 16, 6);
      ctx.lineTo(dir * 34, 3);
      ctx.moveTo(dir * 16, 10);
      ctx.lineTo(dir * 34, 12);
      ctx.stroke();
    });

    ctx.restore();
  }

  _render() {
    const ctx = this.ctx;
    // 温馨卡通背景
    const grad = ctx.createLinearGradient(0, 0, 0, this.H);
    grad.addColorStop(0, '#fff7dc');
    grad.addColorStop(1, '#f6e1ad');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.W, this.H);

    // 淡条纹墙面装饰
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let x = 0; x < this.W; x += 28) {
      ctx.fillRect(x, 0, 10, this.H - 42);
    }

    // 地板条
    ctx.fillStyle = '#e0bc7a';
    ctx.fillRect(0, this.H - 42, this.W, 42);
    ctx.strokeStyle = '#6e5a28';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, this.H - 42);
    ctx.lineTo(this.W, this.H - 42);
    ctx.stroke();

    // 掉落物
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < this.items.length; i += 1) {
      const it = this.items[i];
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.rotate(it.rot);
      if (it.coins >= 5) {
        ctx.fillStyle = 'rgba(251, 212, 80, 0.38)';
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = '30px sans-serif';
      ctx.fillText(it.emoji, 0, 0);
      ctx.restore();
    }

    // 主角干脆面小狸花猫
    this._drawTabbyCat(this.catX, this.H - 46);

    // 漂浮得分气泡
    for (let i = 0; i < this.popups.length; i += 1) {
      const p = this.popups[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.font = 'bold 16px sans-serif';
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }

  _loop(now) {
    if (!this.running) return;
    this.rafId = requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this._update(dt);
    this._render();
  }
}
