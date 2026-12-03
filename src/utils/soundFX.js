/**
 * 奶蛙小区 · 升级版纯 WebAudio 程序化卡通音效引擎（零外部音频文件，兼容 Chrome 61+）
 * - 主混音总线 + 柔和动态压缩器，多音效叠加不破音
 * - 预生成复用噪波缓冲，支持木板/瓷砖/沙滩/沥青差异脚步声、木门咔哒、敲门共振与海浪白噪音
 * - 新增：金币叮咚、电梯双音铃、猫咪喵呜、赛车引擎动态声浪、3-2-1-GO 倒计时、氮气涡轮、漂移火花与暖调 Lo-Fi
 */
class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;

    this.lastStepTime = 0;
    this.stepFoot = 0;
    this.lastCoinSoundTime = 0;

    // 暖调 Lo-Fi 音乐循环
    this.lofiTimer = null;
    this.lofiPlaying = false;

    // B1 卡丁车动态引擎与漂移声浪节点
    this.engineNodes = null;

    // 海滨/露台微风海浪轻环境音节点
    this.ambienceNodes = null;
    this.currentAmbience = 'none'; // 'none' | 'ocean'
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;

      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.005;
        this.compressor.release.value = 0.16;
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);
      } else {
        this.masterGain.connect(this.ctx.destination);
      }

      // 预生成 1.5s 粉红偏暖噪波缓冲（供脚步、滑门、漂移、加速、海浪复用）
      const sr = this.ctx.sampleRate || 44100;
      const len = Math.floor(sr * 1.5);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.5));
      }
      this.noiseBuffer = buf;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * 首次交互时静默唤醒 AudioContext（兼容 iOS / 移动端 WebView 自动播放限制）
   */
  unlock() {
    if (!this.enabled) return;
    const ctx = this._ensureCtx();
    if (ctx && this.currentAmbience === 'ocean' && !this.ambienceNodes) {
      this._startOceanAmbience();
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stopAllContinuous();
    } else if (this.currentAmbience === 'ocean') {
      this._startOceanAmbience();
    }
    return this.enabled;
  }

  stopAllContinuous() {
    this.stopLofi();
    this.stopKartEngine();
    this._stopOceanAmbience();
  }

  /**
   * 基础音调合成器（支持 WebAudio 精确延迟调度与柔和滤波，告别生硬刺耳波）
   */
  _playTone(
    freq,
    duration = 0.12,
    type = 'sine',
    volume = 0.08,
    slideTo = null,
    delay = 0,
    lowpassHz = null
  ) {
    const ctx = this._ensureCtx();
    if (!ctx || !this.masterGain) return;
    const start = ctx.currentTime + Math.max(0, delay);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    }

    gain.gain.setValueAtTime(0.0008, start);
    gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.014, duration * 0.28));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    if (lowpassHz && typeof ctx.createBiquadFilter === 'function') {
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(lowpassHz, start);
      osc.connect(flt);
      flt.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.masterGain);
    osc.start(start);
    osc.stop(start + duration + 0.025);
  }

  /**
   * 过滤噪波瞬态合成器（脚步摩擦、木门、加速气流、击打质感）
   */
  _playNoise(duration = 0.08, filterType = 'bandpass', freq = 1000, q = 1.2, volume = 0.06, delay = 0, slideTo = null) {
    const ctx = this._ensureCtx();
    if (!ctx || !this.noiseBuffer || !this.masterGain) return;
    const start = ctx.currentTime + Math.max(0, delay);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * 0.8;

    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(Math.max(40, freq), start);
    if (slideTo) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), start + duration);
    }
    flt.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, start);
    gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(flt);
    flt.connect(gain);
    gain.connect(this.masterGain);
    src.start(start, offset, duration + 0.02);
  }

  // ==================== 升级版核心基础音效 ====================

  /**
   * 材质差异化脚步声：'wood' | 'tile' | 'sand' | 'asphalt'
   */
  playStep(running = false, surface = 'wood') {
    const now = performance.now();
    const interval = running ? 235 : 355;
    if (now - this.lastStepTime < interval) return;
    this.lastStepTime = now;
    this.stepFoot = 1 - this.stepFoot;
    const footPitch = this.stepFoot === 0 ? 1.0 : 1.08;
    const volScale = running ? 1.22 : 0.92;

    if (surface === 'sand') {
      // 柔和细沙沙沙声
      this._playNoise(0.095, 'bandpass', 1550 * footPitch, 0.9, 0.055 * volScale, 0, 950);
      this._playTone(105 * footPitch, 0.05, 'sine', 0.025 * volScale, 68);
    } else if (surface === 'tile') {
      // 走廊/大厅轻脆瓷砖鞋跟声
      this._playTone(270 * footPitch, 0.042, 'triangle', 0.032 * volScale, 155, 0, 1400);
      this._playNoise(0.035, 'highpass', 1800, 1.0, 0.024 * volScale);
    } else if (surface === 'asphalt') {
      // B1 车库橡胶鞋底轻踏
      this._playTone(135 * footPitch, 0.055, 'triangle', 0.038 * volScale, 82, 0, 750);
      this._playNoise(0.045, 'bandpass', 780, 1.1, 0.028 * volScale);
    } else {
      // 室内温暖木地板轻步
      const base = (152 + Math.random() * 18) * footPitch;
      this._playTone(base, 0.055, 'triangle', 0.038 * volScale, base * 0.65, 0, 900);
      this._playNoise(0.04, 'bandpass', 920, 1.4, 0.022 * volScale);
    }
  }

  /**
   * 门把手咔哒 + 温暖木琴开门音
   */
  playDoorOpen() {
    this._playNoise(0.035, 'bandpass', 1650, 2.2, 0.045, 0);
    this._playTone(392, 0.13, 'triangle', 0.075, 493.88, 0.02, 2200);
    this._playTone(587.33, 0.2, 'sine', 0.07, 659.25, 0.11);
    this._playTone(1174.66, 0.16, 'sine', 0.022, null, 0.12);
  }

  /**
   * 立体共鸣感木门敲门声 / 击打沙袋闷响
   */
  playKnock() {
    [0, 0.135, 0.275].forEach((d, idx) => {
      const f = 148 + (idx === 1 ? 10 : 0);
      this._playTone(f, 0.075, 'triangle', 0.095, f * 0.56, d, 680);
      this._playNoise(0.032, 'bandpass', 620, 2.5, 0.06, d);
    });
  }

  /**
   * 清脆治愈的机械轻开关咔哒声
   */
  playSwitch() {
    this._playNoise(0.022, 'bandpass', 2400, 1.8, 0.04, 0);
    this._playTone(640, 0.048, 'triangle', 0.058, 430, 0.005, 2400);
  }

  /**
   * 动森风软萌气泡弹跳声（带微和声泛音）
   */
  playPop() {
    const base = 320 + Math.random() * 45;
    this._playTone(base, 0.095, 'sine', 0.075, base * 1.92, 0);
    this._playTone(base * 1.5, 0.065, 'triangle', 0.024, base * 2.4, 0.015, 2600);
  }

  /**
   * 温暖明亮的钢片琴 / 卡林巴大九和弦琶音
   */
  playChime() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1174.66];
    notes.forEach((n, idx) => {
      const d = idx * 0.058;
      this._playTone(n, 0.28, 'sine', 0.055, null, d);
      this._playTone(n * 2, 0.14, 'triangle', 0.016, null, d + 0.005, 3600);
    });
  }

  /**
   * 贩卖机 / 饮品吧台出货叮咚音效
   */
  playVending() {
    this._playNoise(0.06, 'bandpass', 520, 1.5, 0.05, 0);
    this._playTone(190, 0.08, 'triangle', 0.065, 130, 0, 800);
    this._playTone(523.25, 0.12, 'triangle', 0.065, 659.25, 0.12, 2400);
    this._playTone(880, 0.22, 'sine', 0.068, null, 0.23);
  }

  // ==================== 新增场景专属特色音效 ====================

  /**
   * 🪙 经典清脆金币入账双音（带防连刷限流，音色晶莹悦耳）
   */
  playCoin() {
    const now = performance.now();
    if (now - this.lastCoinSoundTime < 75) return;
    this.lastCoinSoundTime = now;
    this._playTone(987.77, 0.09, 'sine', 0.065, null, 0);
    this._playTone(1975.53, 0.06, 'triangle', 0.018, null, 0, 4200);
    this._playTone(1318.51, 0.24, 'sine', 0.072, null, 0.065);
    this._playTone(2637.02, 0.14, 'sine', 0.018, null, 0.07);
  }

  /**
   * 🛗 高级公寓电梯双音到站铃「叮—咚—」
   */
  playElevatorDing() {
    this._playTone(659.25, 0.42, 'sine', 0.075, null, 0);
    this._playTone(1318.51, 0.22, 'sine', 0.022, null, 0);
    this._playTone(523.25, 0.56, 'sine', 0.075, null, 0.24);
    this._playTone(1046.5, 0.28, 'sine', 0.022, null, 0.24);
  }

  /**
   * 🐱 软萌卡通猫咪「喵呜~」合成音效
   */
  playMeow() {
    const pitch = 0.92 + Math.random() * 0.22;
    this._playTone(540 * pitch, 0.14, 'triangle', 0.058, 860 * pitch, 0, 2100);
    this._playTone(860 * pitch, 0.2, 'sine', 0.055, 620 * pitch, 0.12);
    this._playTone(1080 * pitch, 0.16, 'sine', 0.018, 1240 * pitch, 0.06);
  }

  /**
   * 🚦 B1 赛车 3-2-1-GO 倒计时发车提示音
   */
  playCountdown(step) {
    if (step > 0) {
      this._playTone(440, 0.14, 'sine', 0.052, 430, 0, 1400);
      this._playTone(880, 0.1, 'sine', 0.016, null, 0);
    } else {
      // GO! 柔和明亮三和弦冲刺号角
      [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
        this._playTone(f, 0.34, 'sine', 0.042, null, i * 0.02);
      });
    }
  }

  /**
   * ⚡ 赛车涡轮 / 加速带轻盈风声与升调提示（柔和不刺耳）
   */
  playBoost(mega = false) {
    const dur = mega ? 0.34 : 0.22;
    this._playNoise(dur, 'bandpass', 520, 1.0, mega ? 0.032 : 0.022, 0, mega ? 1450 : 1150);
    this._playTone(300, dur, 'triangle', 0.022, mega ? 680 : 520, 0, 1200);
    this._playTone(520, dur * 0.8, 'sine', 0.026, mega ? 920 : 720, 0.025);
  }

  /**
   * 🔥 漂移充能升级轻叮（1 级蓝火 / 2 级橙火）
   */
  playDriftSpark(tier = 1) {
    const base = tier >= 2 ? 987.77 : 740;
    this._playTone(base, 0.1, 'sine', 0.032, base * 1.2, 0);
  }

  /**
   * 🏆 赛车 3 圈完赛胜利小号角
   */
  playRaceFinish(gold = true) {
    const melody = gold
      ? [
          [523.25, 0, 0.14],
          [659.25, 0.11, 0.14],
          [783.99, 0.22, 0.14],
          [1046.5, 0.34, 0.44],
          [1318.51, 0.36, 0.4],
        ]
      : [
          [440, 0, 0.14],
          [554.37, 0.12, 0.14],
          [659.25, 0.24, 0.36],
        ];
    melody.forEach(([f, d, dur]) => {
      this._playTone(f, dur, 'sine', 0.048, null, d);
      this._playTone(f * 2, dur * 0.55, 'sine', 0.012, null, d);
    });
  }

  // ==================== B1 卡丁车轻柔电动声浪（无刺耳锯齿波，停稳自动静音） ====================

  updateKartEngine(speedAbs, boosting = false, drifting = false) {
    if (!this.enabled) {
      this.stopKartEngine();
      return;
    }
    const ctx = this._ensureCtx();
    if (!ctx || !this.masterGain) return;

    if (!this.engineNodes) {
      const oscMain = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      oscMain.type = 'triangle';
      oscSub.type = 'sine';
      flt.type = 'lowpass';
      flt.frequency.value = 180;
      flt.Q.value = 0.7;
      gain.gain.value = 0.0001;

      oscMain.connect(flt);
      oscSub.connect(flt);
      flt.connect(gain);
      gain.connect(this.masterGain);

      oscMain.start();
      oscSub.start();

      // 极轻柔的漂移轮胎摩擦风声
      let driftSrc = null;
      let driftGain = null;
      if (this.noiseBuffer) {
        driftSrc = ctx.createBufferSource();
        driftSrc.buffer = this.noiseBuffer;
        driftSrc.loop = true;
        const driftFlt = ctx.createBiquadFilter();
        driftFlt.type = 'bandpass';
        driftFlt.frequency.value = 1050;
        driftFlt.Q.value = 1.2;
        driftGain = ctx.createGain();
        driftGain.gain.value = 0.0001;
        driftSrc.connect(driftFlt);
        driftFlt.connect(driftGain);
        driftGain.connect(this.masterGain);
        driftSrc.start();
      }

      this.engineNodes = { oscMain, oscSub, flt, gain, driftSrc, driftGain };
    }

    const now = ctx.currentTime;
    const moving = speedAbs > 0.35;
    const norm = Math.min(1, speedAbs / 18.0);
    const targetFreq = 68 + norm * 96 + (boosting ? 22 : 0);
    const targetCut = 155 + norm * 195 + (boosting ? 95 : 0);
    const targetVol = moving ? 0.004 + norm * 0.011 + (boosting ? 0.004 : 0) : 0.0001;

    this.engineNodes.oscMain.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.engineNodes.oscSub.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.08);
    this.engineNodes.flt.frequency.setTargetAtTime(targetCut, now, 0.09);
    this.engineNodes.gain.gain.setTargetAtTime(targetVol, now, 0.1);

    if (this.engineNodes.driftGain) {
      this.engineNodes.driftGain.gain.setTargetAtTime(drifting && moving ? 0.01 : 0.0001, now, 0.06);
    }
  }

  stopKartEngine() {
    if (!this.engineNodes) return;
    const nodes = this.engineNodes;
    this.engineNodes = null;
    try {
      nodes.oscMain.stop();
      nodes.oscSub.stop();
      if (nodes.driftSrc) nodes.driftSrc.stop();
      nodes.gain.disconnect();
      if (nodes.driftGain) nodes.driftGain.disconnect();
    } catch {
      // 忽略已停止节点异常
    }
  }

  // ==================== 海滨 / 露台轻柔海浪环境音 ====================

  setZoneAmbience(zoneId) {
    const wantOcean =
      zoneId === 'outdoor' ||
      zoneId === 'balcony101' ||
      zoneId === 'balcony208' ||
      zoneId === 'balcony202' ||
      zoneId === 'balcony302' ||
      zoneId === 'balcony304' ||
      zoneId === 'balcony306' ||
      zoneId === 'balcony402' ||
      zoneId === 'balcony404' ||
      zoneId === 'balcony406';

    const nextMode = wantOcean ? 'ocean' : 'none';
    if (nextMode === this.currentAmbience) return;
    this.currentAmbience = nextMode;

    if (nextMode === 'ocean') {
      this._startOceanAmbience();
    } else {
      this._stopOceanAmbience();
    }
  }

  _startOceanAmbience() {
    if (!this.enabled || this.ambienceNodes) return;
    // 若 AudioContext 尚未通过用户手势创建，等待 unlock() 时再启动
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) return;

    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 420;
    flt.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.value = 0.018;

    // 极柔和的 0.14Hz 海浪涨落 LFO
    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.14;
    lfoDepth.gain.value = 180;
    lfo.connect(lfoDepth);
    lfoDepth.connect(flt.frequency);

    src.connect(flt);
    flt.connect(gain);
    gain.connect(this.masterGain);
    src.start();
    lfo.start();

    this.ambienceNodes = { src, lfo, gain };
  }

  _stopOceanAmbience() {
    if (!this.ambienceNodes) return;
    const nodes = this.ambienceNodes;
    this.ambienceNodes = null;
    try {
      nodes.src.stop();
      nodes.lfo.stop();
      nodes.gain.disconnect();
    } catch {
      // 忽略已停止节点异常
    }
  }

  // ==================== 升级版暖调 Rhodes Lo-Fi 背景音乐 ====================

  toggleLofi() {
    if (this.lofiPlaying) {
      this.stopLofi();
      return false;
    }
    if (!this.enabled) return false;
    this.lofiPlaying = true;
    const chords = [
      { bass: 174.61, notes: [261.63, 329.63, 349.23, 440.0] }, // Fmaj7
      { bass: 164.81, notes: [246.94, 293.66, 329.63, 392.0] }, // Em7
      { bass: 146.83, notes: [220.0, 261.63, 293.66, 349.23] }, // Dm7
      { bass: 130.81, notes: [246.94, 261.63, 329.63, 392.0] }, // Cmaj7
    ];
    let step = 0;
    const playBar = () => {
      if (!this.lofiPlaying || !this.enabled) return;
      const bar = chords[step % chords.length];
      // 温暖低音贝斯
      this._playTone(bar.bass, 1.35, 'triangle', 0.042, null, 0, 520);
      // 柔和电钢琶音和弦
      bar.notes.forEach((freq, i) => {
        this._playTone(freq, 0.95, 'sine', 0.028, null, i * 0.095);
        this._playTone(freq * 2, 0.38, 'triangle', 0.008, null, i * 0.095, 2000);
      });
      // 轻柔 Lo-Fi 沙锤节拍
      this._playNoise(0.045, 'highpass', 4200, 0.8, 0.012, 0.42);
      this._playNoise(0.055, 'highpass', 3800, 0.8, 0.015, 1.15);
      step += 1;
    };
    playBar();
    this.lofiTimer = setInterval(playBar, 1650);
    return true;
  }

  stopLofi() {
    this.lofiPlaying = false;
    if (this.lofiTimer) {
      clearInterval(this.lofiTimer);
      this.lofiTimer = null;
    }
  }
}

export const soundFX = new SoundFX();
