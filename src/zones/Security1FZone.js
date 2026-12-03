import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createHallwayTileTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 8：1F 奶蛙小区保安室（六路监控大屏、道闸对讲台、大茶缸暖水瓶、钥匙柜、值班日志与折叠小床）
 */
export default class Security1FZone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Security1FZone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -2.72, maxX: 2.72, minZ: -2.42, maxZ: 2.42 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(-1.95, 0, 0.9), yaw: Math.PI * 0.65 },
      fromLobby: { position: new THREE.Vector3(-1.95, 0, 0.9), yaw: Math.PI * 0.65 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;

    this.recDots = [];
    this.patrolCount = 0;
    this.radioCount = 0;
    this.gateOpen = false;
    this.gateLightMat = null;
    this.steamPuffs = [];
    this.roomLight = null;
    this.windowSkyMat = null;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorToLobby();
    this._buildCctvMonitorConsole();
    this._buildTeaStationAndGuardCot();
    this._buildKeyCabinetAndDutyBoard();
    this._buildGuardWindowAndLamp();
  }

  _addCollider(minX, maxX, minZ, maxZ) {
    this.colliders.push({ minX, maxX, minZ, maxZ });
  }

  _registerInteractable(item) {
    item.object.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactableId = item.id;
      }
    });
    this.interactables.push(item);
  }

  _buildRoomShell() {
    const W = 6.2;
    const D = 5.6;
    const H = 3.3;

    // 简洁实用浅灰米色防滑地砖
    const floorTex = createHallwayTileTexture();
    floorTex.repeat.set(3, 3);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xf7f2e4, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 经典值班室墙面：上半奶白 + 下半复古蓝灰墙裙 + 奶蛋黄饰条
    const wallTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#fff9ec';
        ctx.fillRect(0, 0, w, h * 0.64);
        ctx.fillStyle = '#b9cde0';
        ctx.fillRect(0, h * 0.64, w, h * 0.36);
        ctx.fillStyle = '#fbd450';
        ctx.fillRect(0, h * 0.62, w, 14);
        ctx.fillStyle = '#5c4b28';
        ctx.fillRect(0, h - 20, w, 20);
      },
      3,
      1
    );
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    leftWall.position.set(-W / 2 - 0.11, H / 2, 0);
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    rightWall.position.set(W / 2 + 0.11, H / 2, 0);
    rightWall.receiveShadow = true;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.11);
    northWall.receiveShadow = true;

    // 南墙留出对外执勤观察大窗（x = -1.5 ~ +1.1, y = 1.05 ~ 2.45），严格分段避免共面 z-fighting
    const sBot = createToonBox(W + 0.44, 1.05, 0.22, 0xb9cde0, {
      edges: false,
      castShadow: false,
    });
    sBot.position.set(0, 0.525, D / 2 + 0.11);
    const sTop = createToonBox(W + 0.44, H - 2.45, 0.22, 0xfff9ec, {
      edges: false,
      castShadow: false,
    });
    sTop.position.set(0, 2.45 + (H - 2.45) / 2, D / 2 + 0.11);
    const sLeft = createToonBox(1.82, 1.4, 0.22, 0xfff9ec, {
      edges: false,
      castShadow: false,
    });
    sLeft.position.set(-2.41, 1.75, D / 2 + 0.11);
    const sRight = createToonBox(2.22, 1.4, 0.22, 0xfff9ec, {
      edges: false,
      castShadow: false,
    });
    sRight.position.set(2.21, 1.75, D / 2 + 0.11);

    this.group.add(leftWall, rightWall, northWall, sBot, sTop, sLeft, sRight);

    // 天花板（单面朝下）
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffdf6)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 西墙：出门返回 1F 小区大厅
   */
  _buildExitDoorToLobby() {
    const z = 0.9;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-3.06, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0x7b6430;
    const p1 = createToonBox(0.18, 2.4, 0.14, frameColor);
    p1.position.set(0, 1.2, -0.68);
    const p2 = createToonBox(0.18, 2.4, 0.14, frameColor);
    p2.position.set(0, 1.2, 0.68);
    const top = createToonBox(0.22, 0.16, 1.52, frameColor);
    top.position.set(0, 2.4, 0);
    doorGroup.add(p1, p2, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.24, 2.3),
      new THREE.MeshBasicMaterial({ color: 0xfff0be })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.15, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(0.02, 0, -0.6);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.28, 1.2, 0x6f95bd);
    panel.position.set(0, 1.14, 0.6);
    const winGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.72),
      new THREE.MeshToonMaterial({ color: 0xe4f5ff, transparent: true, opacity: 0.55 })
    );
    winGlass.rotation.y = Math.PI / 2;
    winGlass.position.set(0.06, 1.56, 0.6);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(0.09, 1.06, 1.04);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, winGlass, knob);

    // 门口脚垫（面朝左门正面阅读）
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#dcebfa';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#362e29';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏛️ 返回1F大厅', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.025, 0.72),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(0.64, 0.012, 0);
    mat.rotation.y = Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'security-exit-lobby',
      label: '返回 1F 小区大厅',
      object: doorGroup,
      position: new THREE.Vector3(-2.35, 1.2, z),
      radius: 2.2,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = -Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏛️', '走出保安室，返回 1F 小区大厅...');
        setTimeout(() => {
          this.context.enterZone('lobby1F', 'fromSecurity');
        }, 300);
      },
    });
  }

  /**
   * 北墙：📺 6 路小区监控大屏监控台 + 道闸对讲机操作台
   */
  _buildCctvMonitorConsole() {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(-0.35, 0, -2.05);
    this.group.add(deskGroup);

    // 宽大监控值班台
    const tableTop = createToonBox(3.15, 0.1, 1.05, 0xe8c78c);
    tableTop.position.y = 0.8;
    const leftCab = createToonBox(0.7, 0.76, 0.94, 0x7b6430);
    leftCab.position.set(-1.16, 0.38, 0);
    const rightCab = createToonBox(0.7, 0.76, 0.94, 0x7b6430);
    rightCab.position.set(1.16, 0.38, 0);
    deskGroup.add(tableTop, leftCab, rightCab);

    // 保安旋转座椅
    const chair = new THREE.Group();
    chair.position.set(0.05, 0, 0.82);
    const cSeat = createToonBox(0.56, 0.1, 0.56, 0x5c7c9e);
    cSeat.position.y = 0.46;
    const cBack = createToonBox(0.54, 0.58, 0.1, 0x5c7c9e);
    cBack.position.set(0, 0.76, 0.24);
    const cPole = createToonBox(0.08, 0.42, 0.08, 0x4a3c1e, { edges: false });
    cPole.position.y = 0.22;
    const cBase = createToonBox(0.46, 0.06, 0.46, 0x4a3c1e);
    cBase.position.y = 0.04;
    chair.add(cSeat, cBack, cPole, cBase);
    deskGroup.add(chair);

    // 6 路小区监控大屏墙（主控台 + 2×3 卡通监控画面）
    const monitorGroup = new THREE.Group();
    monitorGroup.position.set(0.15, 1.52, -0.35);
    deskGroup.add(monitorGroup);

    const screenFrame = createToonBox(2.35, 1.24, 0.14, 0x3b444f);
    monitorGroup.add(screenFrame);

    const cctvTex = createCanvasTexture(512, 280, (ctx, w, h) => {
      ctx.fillStyle = '#182428';
      ctx.fillRect(0, 0, w, h);
      const feeds = [
        { cam: 'CAM-01 2F走廊', bg: '#2c3d38', icon: '🏢' },
        { cam: 'CAM-02 201门口', bg: '#324234', icon: '💛' },
        { cam: 'CAM-03 202干脆面', bg: '#3d392c', icon: '🐱' },
        { cam: 'CAM-04 203奶蛋', bg: '#2c3947', icon: '🥚' },
        { cam: 'CAM-05 1F大厅', bg: '#3a352c', icon: '🏛️' },
        { cam: 'CAM-06 1F健身房', bg: '#2a4035', icon: '🏋️' },
      ];
      const cw = 158;
      const ch = 122;
      feeds.forEach((f, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const x = 14 + col * 164;
        const y = 14 + row * 130;
        ctx.fillStyle = f.bg;
        ctx.fillRect(x, y, cw, ch);
        ctx.strokeStyle = '#73b393';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, cw, ch);
        ctx.font = '34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(f.icon, x + cw / 2, y + 66);
        ctx.fillStyle = '#a8f0c6';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(f.cam, x + 8, y + 20);
        ctx.fillStyle = '#ff6b6b';
        ctx.fillText('● REC', x + cw - 48, y + ch - 10);
      });
    });

    const screenPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 1.12),
      new THREE.MeshBasicMaterial({ map: cctvTex })
    );
    screenPlane.position.z = 0.075;
    monitorGroup.add(screenPlane);

    // 顶部闪烁红绿状态指示灯
    [-0.85, 0.85].forEach((lx) => {
      const ledMat = new THREE.MeshBasicMaterial({ color: 0xff5a5a });
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), ledMat);
      led.position.set(lx, 0.66, 0.05);
      monitorGroup.add(led);
      this.recDots.push(ledMat);
    });

    // 左侧道闸遥控器 & 复古保安对讲机
    const radioGroup = new THREE.Group();
    radioGroup.position.set(-1.12, 0.85, 0.12);
    deskGroup.add(radioGroup);

    const gateBox = createToonBox(0.42, 0.1, 0.34, 0xd9d2c5);
    gateBox.position.y = 0.05;
    this.gateLightMat = createToonMaterial(0x52c46a, { emissive: 0x3ba852, emissiveIntensity: 0.7 });
    const gateBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), this.gateLightMat);
    gateBtn.position.set(-0.08, 0.12, 0);

    const walkie = createToonBox(0.12, 0.24, 0.09, 0x3b444f);
    walkie.position.set(0.14, 0.16, -0.02);
    const antenna = createToonBox(0.018, 0.22, 0.018, 0x2b2b2b, { edges: false });
    antenna.position.set(0.17, 0.36, -0.02);
    radioGroup.add(gateBox, gateBtn, walkie, antenna);

    this._addCollider(-2.05, 1.35, -2.65, -0.95);

    // 监控巡查互动
    const patrolReports = [
      '📹 巡查完毕！CAM-03 显示 202 干脆面正四仰八叉晒太阳，小区一切安好！(+2 金币)',
      '📹 巡查完毕！CAM-04 显示 203 奶蛋正在云朵窝里左右摇摆，萌度超标！(+2 金币)',
      '📹 巡查完毕！CAM-06 显示 1F 健身房器材整齐，跑步机状态满分！(+2 金币)',
      '📹 巡查完毕！CAM-01 显示 2F 走廊干净明亮，无异常访客！(+2 金币)',
    ];
    this._registerInteractable({
      id: 'security-cctv',
      label: '巡查小区 6 路监控画面（+2🪙）',
      object: monitorGroup,
      position: new THREE.Vector3(-0.2, 1.4, -1.2),
      radius: 2.35,
      onInteract: () => {
        this.context.soundFX.playChime();
        const report = patrolReports[this.patrolCount % patrolReports.length];
        this.patrolCount += 1;
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        this.context.showToast('📹', report);
      },
    });

    // 对讲机与道闸遥控互动
    this._registerInteractable({
      id: 'security-radio',
      label: '按响对讲机 / 开关小区道闸',
      object: radioGroup,
      position: new THREE.Vector3(-1.4, 1.0, -1.35),
      radius: 1.95,
      onInteract: () => {
        this.gateOpen = !this.gateOpen;
        this.gateLightMat.color.setHex(this.gateOpen ? 0xfbd450 : 0x52c46a);
        this.gateLightMat.emissive.setHex(this.gateOpen ? 0xf5b83d : 0x3ba852);
        this.context.soundFX.playSwitch();
        this.radioCount += 1;
        const msg = this.gateOpen
          ? '📻 滋滋——「收到！小区北门道闸已抬杆放行快递车，Over！」'
          : '📻 滋滋——「道闸已安全落杆，奶蛙小区执勤平安无事，Over！」';
        this.context.showToast('📻', msg);
      },
    });
  }

  /**
   * 东侧：🍵 经典保安大茶缸 + 搪瓷暖水瓶 + 折叠值班小床
   */
  _buildTeaStationAndGuardCot() {
    // 1. 东北角茶水边柜（经典“为奶蛙服务”搪瓷茶缸 + 暖水瓶）
    const sideDesk = new THREE.Group();
    sideDesk.position.set(2.35, 0, -2.05);
    this.group.add(sideDesk);

    const cabinet = createToonBox(1.05, 0.85, 0.8, 0xedd39e);
    cabinet.position.y = 0.425;
    sideDesk.add(cabinet);

    // 红色老式暖水瓶
    const thermos = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.42, 12),
      createToonMaterial(0xd9534f)
    );
    thermos.position.set(0.2, 1.06, -0.08);
    addHullOutline(thermos, 1.06);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.09, 0.1, 10),
      createToonMaterial(0xfff5d6)
    );
    cap.position.set(0.2, 1.31, -0.08);
    sideDesk.add(thermos, cap);

    // 经典白色搪瓷大茶缸 + 飘升茶香热气
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.16, 12),
      createToonMaterial(0xfffdf5)
    );
    mug.position.set(-0.2, 0.93, 0.08);
    addHullOutline(mug, 1.08);
    const mugRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.084, 0.012, 6, 14),
      createToonMaterial(0x4a6fa5)
    );
    mugRim.rotation.x = Math.PI / 2;
    mugRim.position.set(-0.2, 1.01, 0.08);
    sideDesk.add(mug, mugRim);

    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
    });
    for (let i = 0; i < 3; i += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), steamMat);
      puff.position.set(-0.2, 1.08 + i * 0.09, 0.08);
      puff.userData.phase = i * 2.1;
      sideDesk.add(puff);
      this.steamPuffs.push(puff);
    }

    this._addCollider(1.75, 2.95, -2.55, -1.55);

    this._registerInteractable({
      id: 'security-tea',
      label: '喝一口保安大茶缸茉莉花茶',
      object: sideDesk,
      position: new THREE.Vector3(1.9, 1.0, -1.4),
      radius: 1.95,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showToast('🍵', '哈~ 热乎乎的茉莉花茶配大茶缸，这就是值班室的灵魂！');
      },
    });

    // 2. 东南角折叠值班小床
    const cot = new THREE.Group();
    cot.position.set(2.05, 0, 1.65);
    this.group.add(cot);

    const frame = createToonBox(1.55, 0.28, 1.05, 0x6e5a28);
    frame.position.y = 0.22;
    const mattress = createToonBox(1.48, 0.14, 0.96, 0xfff8e6);
    mattress.position.y = 0.42;
    const blanket = createToonBox(1.02, 0.16, 0.98, 0x5c7c9e);
    blanket.position.set(0.22, 0.47, 0);
    const pillow = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 10),
      createToonMaterial(0xfbd450)
    );
    pillow.scale.set(0.85, 0.48, 1.35);
    pillow.position.set(-0.48, 0.54, 0);
    addHullOutline(pillow, 1.06);
    cot.add(frame, mattress, blanket, pillow);

    this._addCollider(1.18, 2.92, 1.02, 2.28);
  }

  /**
   * 东墙：🔑 备用钥匙箱 + 执勤排班表（点击可阅读今日值班巡逻日志！）
   */
  _buildKeyCabinetAndDutyBoard() {
    const wallBoard = new THREE.Group();
    wallBoard.position.set(3.04, 1.68, -0.2);
    this.group.add(wallBoard);

    const boardFrame = createToonBox(0.08, 1.05, 1.48, 0x7b6430);
    wallBoard.add(boardFrame);

    const boardTex = createCanvasTexture(384, 260, (ctx, w, h) => {
      ctx.fillStyle = '#fffdf5';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#5c7c9e';
      ctx.fillRect(0, 0, w, 46);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🛡️ 奶蛙小区值班表 & 钥匙板', w / 2, 31);

      // 左侧钥匙挂钩
      const keys = ['201', '202', '203', 'GYM'];
      keys.forEach((k, i) => {
        const y = 78 + i * 44;
        ctx.fillStyle = '#fbd450';
        ctx.beginPath();
        ctx.arc(46, y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4a3c1e';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#3a2f17';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${k} 备用钥匙`, 72, y + 6);
      });

      // 右侧值班状态
      ctx.fillStyle = '#e8f5e6';
      ctx.fillRect(216, 66, 152, 174);
      ctx.strokeStyle = '#6ba867';
      ctx.strokeRect(216, 66, 152, 174);
      ctx.fillStyle = '#2d4f2b';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('今日执勤状态', 292, 102);
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('平安无事', 292, 156);
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('点击翻看巡逻日志', 292, 206);
    });

    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 0.95),
      createToonMaterial(0xffffff, { map: boardTex })
    );
    face.rotation.y = -Math.PI / 2;
    face.position.x = -0.045;
    wallBoard.add(face);

    this._registerInteractable({
      id: 'security-duty-log',
      label: '翻看奶蛙小区值班巡逻日志',
      object: wallBoard,
      position: new THREE.Vector3(2.35, 1.5, -0.2),
      radius: 2.15,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showModal(
          '📋 奶蛙小区 1F 保安室 · 今日巡逻日志',
          `
          <div class="notice-item">
            <strong>08:30 · 2F 走廊巡检</strong>
            202 小狸花猫「干脆面」试图偷溜下楼抓蝴蝶，已用一根烤小鱼干温和劝回房间。
          </div>
          <div class="notice-item">
            <strong>14:15 · 一楼快递签收</strong>
            203「奶蛋」的新款圣诞红帽与宝宝蓝针织围巾已到达 1F 前台，包装圆滚滚的非常完好。
          </div>
          <div class="notice-item">
            <strong>19:00 · 1F 健身房安全检查</strong>
            跑步机、卧推架与沙袋全部状态正常，住户打卡氛围热烈，平安无事！
          </div>
          `
        );
      },
    });
  }

  /**
   * 南墙观察大窗与吸顶灯
   */
  _buildGuardWindowAndLamp() {
    const z = 2.8;
    const skyTex = createCanvasTexture(256, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#72c5f7');
      grad.addColorStop(0.7, '#c7ecff');
      grad.addColorStop(1, '#cde6c5');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.0), this.windowSkyMat);
    sky.rotation.y = Math.PI;
    sky.position.set(-0.2, 1.75, z + 0.45);
    this.group.add(sky);

    const sill = createToonBox(2.75, 0.1, 0.28, 0x7b6430);
    sill.position.set(-0.2, 1.04, z - 0.05);
    const barV = createToonBox(0.08, 1.44, 0.08, 0xfff8eb);
    barV.position.set(-0.2, 1.75, z);
    this.group.add(sill, barV);

    // 顶部暖白执勤吸顶灯
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 14, 10),
      createToonMaterial(0xfff9db, { emissive: 0xffe49c, emissiveIntensity: 0.9 })
    );
    dome.scale.set(1.25, 0.42, 1.25);
    dome.position.set(0, 3.18, 0);
    addHullOutline(dome, 1.05);
    this.group.add(dome);

    this.roomLight = new THREE.PointLight(0xffe9c2, 1.75, 11, 1.4);
    this.roomLight.position.set(0, 2.85, 0);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x223052);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xffb48a);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.25 : mode === 'dusk' ? 1.95 : 1.65;
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    // 监控屏 REC 红灯闪烁
    const blinkOn = Math.floor(elapsed * 2) % 2 === 0;
    this.recDots.forEach((m) => {
      m.color.setHex(blinkOn ? 0xff4d4d : 0x552222);
    });

    // 搪瓷大茶缸热气袅袅上升
    this.steamPuffs.forEach((p) => {
      const t = (elapsed * 0.85 + p.userData.phase) % 3;
      const frac = t / 3;
      p.position.y = 1.06 + frac * 0.36;
      p.position.x = -0.2 + Math.sin(elapsed * 2.1 + p.userData.phase) * 0.03;
      p.scale.setScalar(0.6 + frac * 0.9);
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.recDots = [];
    this.steamPuffs = [];
  }
}
