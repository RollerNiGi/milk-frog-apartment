/**
 * 203 奶蛋的房间专属赚金币小游戏：「戳戳奶蛋大作战」
 * 3×3 蛋托戳戳乐（纯 Canvas 2D，兼容 Chrome 61、触屏点击与鼠标点击）
 */
export class NaidanPopGame {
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
    this.H = 360;
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;

    this.timeLeft = 25;
    this.hearts = 3;
    this.roundCoins = 0;
    this.combo = 0;
    this.hitCount = 0;
    this.spawnTimer = 0;
    this.popups = [];

    // 9 个蛋窝槽位状态
    this.holes = [];
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        this.holes.push({
          cx: 68 + c * 102,
          cy: 78 + r * 104,
          active: false,
          kind: 'normal', // 'normal' | 'winter' | 'santa' | 'alarm'
          coins: 2,
          age: 0,
          duration: 1.2,
          hitFlash: 0,
        });
      }
    }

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
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.running) return;
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((e.clientX - rect.left) / rect.width) * this.W;
      const y = ((e.clientY - rect.top) / rect.height) * this.H;
      this._handleTap(x, y);
    });

    window.addEventListener('keydown', (e) => {
      if (!this.isOpen()) return;
      if (e.code === 'Escape') {
        this.close();
        return;
      }
      if (!this.running) return;
      const map = {
        Digit1: 0, Digit2: 1, Digit3: 2,
        Digit4: 3, Digit5: 4, Digit6: 5,
        Digit7: 6, Digit8: 7, Digit9: 8,
      };
      if (typeof map[e.code] === 'number') {
        const h = this.holes[map[e.code]];
        this._hitHole(h);
      }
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
    this.resultTitle.textContent = '🥚 戳戳奶蛋大作战';
    this.resultSub.textContent = '快速点中冒头的奶蛋赚金币：普通奶蛋 +2、围巾奶蛋 +5、圣诞奶蛋 +8，别点到坏闹钟 ⏰！';
    this.startBtn.textContent = '🎮 开始戳奶蛋（25秒）';
    this.timeLeft = 25;
    this.hearts = 3;
    this.roundCoins = 0;
    this._resetHoles();
    this._syncHud();
    this._render();
  }

  isOpen() {
    return !this.overlay.classList.contains('hidden');
  }

  close() {
    this._stopLoop();
    this.running = false;
    this.overlay.classList.add('hidden');
    this.onClose();
  }

  pauseIfHidden() {
    if (this.running) this._stopLoop();
  }

  resumeIfVisible() {
    if (this.running && this.rafId === null) {
      this.lastTime = performance.now();
      this._loop(this.lastTime);
    }
  }

  _resetHoles() {
    for (let i = 0; i < this.holes.length; i += 1) {
      this.holes[i].active = false;
      this.holes[i].age = 0;
      this.holes[i].hitFlash = 0;
    }
  }

  startRound() {
    this._resetHoles();
    this.popups = [];
    this.timeLeft = 25;
    this.hearts = 3;
    this.roundCoins = 0;
    this.combo = 0;
    this.hitCount = 0;
    this.spawnTimer = 0.12;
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
      reason === 'hearts' ? '⏰ 闹钟响啦！奶蛋躲回窝了' : '🎉 时间到！戳奶蛋大丰收';
    this.resultSub.textContent = `共戳中 ${this.hitCount} 只奶蛋，本局赚取 +${this.roundCoins} 金币（已自动入账）！`;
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

  _addPopup(x, y, text, color) {
    this.popups.push({ x, y, text, color, life: 0.78, maxLife: 0.78 });
  }

  _spawnOne() {
    const empty = [];
    for (let i = 0; i < this.holes.length; i += 1) {
      if (!this.holes[i].active) empty.push(this.holes[i]);
    }
    if (!empty.length) return;
    const hole = empty[Math.floor(Math.random() * empty.length)];
    const r = Math.random();
    const speedFactor = 1 - Math.min(0.28, (25 - this.timeLeft) * 0.01);

    hole.active = true;
    hole.age = 0;
    hole.hitFlash = 0;

    if (r < 0.2) {
      hole.kind = 'alarm';
      hole.coins = 0;
      hole.duration = 1.25 * speedFactor;
    } else if (r < 0.7) {
      hole.kind = 'normal';
      hole.coins = 2;
      hole.duration = 1.35 * speedFactor;
    } else if (r < 0.9) {
      hole.kind = 'winter';
      hole.coins = 5;
      hole.duration = 1.15 * speedFactor;
    } else {
      hole.kind = 'santa';
      hole.coins = 8;
      hole.duration = 0.98 * speedFactor;
    }
  }

  _handleTap(x, y) {
    for (let i = 0; i < this.holes.length; i += 1) {
      const h = this.holes[i];
      if (!h.active) continue;
      if (Math.hypot(x - h.cx, y - (h.cy - 8)) <= 44) {
        this._hitHole(h);
        return;
      }
    }
  }

  _hitHole(hole) {
    if (!hole.active) return;
    hole.active = false;
    hole.hitFlash = 0.24;

    if (hole.kind === 'alarm') {
      this.hearts -= 1;
      this.combo = 0;
      this.soundFX.playKnock();
      this._addPopup(hole.cx, hole.cy - 26, '⏰ 哎呀闹钟！', '#d94f4f');
      this._syncHud();
      if (this.hearts <= 0) {
        this._finishRound('hearts');
      }
      return;
    }

    this.combo += 1;
    this.hitCount += 1;
    const bonus = this.combo >= 6 ? 2 : this.combo >= 3 ? 1 : 0;
    const gain = hole.coins + bonus;
    this.roundCoins += gain;
    if (hole.coins >= 5) this.soundFX.playChime();
    else this.soundFX.playPop();

    const label = bonus > 0 ? `+${gain}🪙 连击!` : `+${gain}🪙`;
    this._addPopup(hole.cx, hole.cy - 26, label, '#7c5300');
    this._syncHud();
  }

  _update(dt) {
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this._syncHud();
      this._finishRound('time');
      return;
    }

    const elapsed = 25 - this.timeLeft;
    const interval = Math.max(0.32, 0.66 - elapsed * 0.012);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnOne();
      if (elapsed > 10 && Math.random() < 0.32) {
        this._spawnOne();
      }
      this.spawnTimer = interval;
    }

    for (let i = 0; i < this.holes.length; i += 1) {
      const h = this.holes[i];
      if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
      if (h.active) {
        h.age += dt;
        if (h.age >= h.duration) {
          h.active = false;
        }
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const p = this.popups[i];
      p.y -= 38 * dt;
      p.life -= dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }

    this._syncHud();
  }

  _drawNaidanSprite(x, y, kind, popScale) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(popScale, popScale);

    if (kind === 'alarm') {
      ctx.font = '38px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⏰', 0, -6);
      ctx.restore();
      return;
    }

    // 稀有光晕
    if (kind === 'winter' || kind === 'santa') {
      ctx.fillStyle = kind === 'santa' ? 'rgba(255, 110, 110, 0.25)' : 'rgba(155, 200, 245, 0.35)';
      ctx.beginPath();
      ctx.arc(0, -8, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // 蛋形奶蛋主体
    ctx.fillStyle = '#fcd568';
    ctx.strokeStyle = '#4a3c1e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.bezierCurveTo(22, -34, 28, -4, 24, 14);
    ctx.bezierCurveTo(20, 24, -20, 24, -24, 14);
    ctx.bezierCurveTo(-28, -4, -22, -34, 0, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 翠绿大眼睛
    [-9.5, 9.5].forEach((ex) => {
      ctx.fillStyle = '#55a535';
      ctx.beginPath();
      ctx.arc(ex, -12, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#141414';
      ctx.beginPath();
      ctx.arc(ex, -12, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.5, -13.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    });

    // 微笑小嘴
    ctx.strokeStyle = '#7c5024';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -5, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // 围巾奶蛋装扮（宝宝蓝围巾 + 小白帽）
    if (kind === 'winter') {
      ctx.fillStyle = '#a8c9ec';
      ctx.fillRect(-23, 2, 46, 10);
      ctx.strokeRect(-23, 2, 46, 10);
      ctx.fillStyle = '#fff7e4';
      ctx.beginPath();
      ctx.ellipse(2, -31, 18, 8, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 圣诞奶蛋装扮（红圣诞帽 + 小白毛球）
    if (kind === 'santa') {
      ctx.fillStyle = '#d93636';
      ctx.beginPath();
      ctx.moveTo(-18, -26);
      ctx.lineTo(4, -46);
      ctx.lineTo(20, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffdf7';
      ctx.beginPath();
      ctx.ellipse(0, -26, 20, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6, -45, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _render() {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, this.H);
    grad.addColorStop(0, '#eef6ff');
    grad.addColorStop(1, '#fff4cf');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.W, this.H);

    // 9 个卡通蛋托窝
    for (let i = 0; i < this.holes.length; i += 1) {
      const h = this.holes[i];

      // 蛋托底座阴影
      ctx.fillStyle = h.hitFlash > 0 ? '#ffe570' : '#d5e5f7';
      ctx.strokeStyle = '#4a3c1e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(h.cx, h.cy + 16, 38, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 蛋窝内凹
      ctx.fillStyle = '#8fa8c2';
      ctx.beginPath();
      ctx.ellipse(h.cx, h.cy + 14, 28, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      if (h.active) {
        const progress = h.age / h.duration;
        const popScale =
          progress < 0.16
            ? 0.35 + (progress / 0.16) * 0.65
            : progress > 0.85
              ? Math.max(0.25, (1 - progress) / 0.15)
              : 1.0;
        this._drawNaidanSprite(h.cx, h.cy + 2, h.kind, popScale);
      }
    }

    // 漂浮金币文字
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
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
