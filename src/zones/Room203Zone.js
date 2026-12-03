import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createWoodFloorTexture,
  createWallpaperTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 5：203 奶蛋的房间（圆滚滚小黄蛋奶蛋的小窝 + 冬日/圣诞双海报）
 */
export default class Room203Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room203Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.02, maxX: 3.02, minZ: -2.62, maxZ: 2.62 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(2.15, 0, 1.4), yaw: -Math.PI * 0.65 },
      fromHallway: { position: new THREE.Vector3(2.15, 0, 1.4), yaw: -Math.PI * 0.65 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;

    this.naidanPivot = null;
    this.naidanWobble = 0;
    this.pokeCount = 0;
    this.arcadeBeacon = null;
    this.roomLight = null;
    this.windowSkyMat = null;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorToHallway();
    this._buildNaidanEggRug();
    this._buildNaidanNestAndCharacter();
    this._buildNaidanPosters();
    this._buildNaidanGameTable();
    this._buildBlueKnitSofaAndPuddingTable();
    this._buildWardrobeRackAndDecor();
    this._buildRoundWindowAndLamp();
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
    const W = 6.8;
    const D = 6.0;
    const H = 3.4;

    // 奶油浅橡木地板
    const floorTex = createWoodFloorTexture('#f0d7a6', '#c5a468');
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 柔奶白×浅宝宝蓝条纹墙纸（呼应奶蛋的冬日毛绒穿搭）
    const wallTex = createWallpaperTexture('#fff9ec', '#e9f2fc');
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    rightWall.position.set(W / 2 + 0.11, H / 2, 0);
    rightWall.receiveShadow = true;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.11);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.11);
    southWall.receiveShadow = true;

    // 左墙（带阳光窗洞口 z = -1.2 ~ +0.8, y = 1.05 ~ 2.55，精确对齐 D 避免墙角重叠）
    const westBot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.05, D), wallMat);
    westBot.position.set(-W / 2 - 0.11, 0.525, 0);
    westBot.receiveShadow = true;
    const westTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 2.55, D), wallMat);
    westTop.position.set(-W / 2 - 0.11, 2.55 + (H - 2.55) / 2, 0);
    westTop.receiveShadow = true;
    const westNorth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 1.8), wallMat);
    westNorth.position.set(-W / 2 - 0.11, 1.8, -2.1);
    westNorth.receiveShadow = true;
    const westSouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 2.2), wallMat);
    westSouth.position.set(-W / 2 - 0.11, 1.8, 1.9);
    westSouth.receiveShadow = true;

    this.group.add(rightWall, northWall, southWall, westBot, westTop, westNorth, westSouth);

    // 暖木踢脚线（西墙段内缩避免转角重叠）
    const baseColor = 0xb89660;
    const bbN = createToonBox(W, 0.16, 0.06, baseColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.08, -D / 2 + 0.03);
    const bbS = createToonBox(W, 0.16, 0.06, baseColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.08, D / 2 - 0.03);
    const bbW = createToonBox(0.06, 0.16, D - 0.12, baseColor, { edges: false, castShadow: false });
    bbW.position.set(-W / 2 + 0.03, 0.08, 0);
    this.group.add(bbN, bbS, bbW);

    // 天花板（单面朝下）
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffdf7)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 右墙出门返回 2F 公寓走廊
   */
  _buildExitDoorToHallway() {
    const z = 1.4;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(3.36, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0x7b6430;
    const p1 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p1.position.set(0, 1.18, -0.64);
    const p2 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p2.position.set(0, 1.18, 0.64);
    const top = createToonBox(0.2, 0.15, 1.44, frameColor);
    top.position.set(0, 2.34, 0);
    doorGroup.add(p1, p2, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 2.26),
      new THREE.MeshBasicMaterial({ color: 0xfff0be })
    );
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.02, 1.13, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(-0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.14, 0xb8d4f0);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xfff4cf);
    inset.position.set(-0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(-0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    // 室内脚垫（面朝右门正面阅读）
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#dcebfa';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3c1e';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 出门去走廊', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.025, 0.7),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(-0.62, 0.012, 0);
    mat.rotation.y = -Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'room203-exit-hallway',
      label: '返回 2F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(2.65, 1.2, z),
      radius: 2.2,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏢', '和奶蛋道别，返回 2F 公寓走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway', 'fromRoom203');
        }, 300);
      },
    });
  }

  /**
   * 房间中央：奶蛋荷包蛋造型圆地毯
   */
  _buildNaidanEggRug() {
    const rugTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      // 宝宝蓝花边外圈
      ctx.fillStyle = '#bcd7f2';
      ctx.beginPath();
      ctx.arc(cx, cy, 238, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6f8fb0';
      ctx.lineWidth = 14;
      ctx.stroke();

      // 奶油蛋白中圈
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.arc(cx, cy, 198, 0, Math.PI * 2);
      ctx.fill();

      // 奶蛋金黄圆心
      ctx.fillStyle = '#fcd668';
      ctx.beginPath();
      ctx.arc(cx, cy, 128, 0, Math.PI * 2);
      ctx.fill();

      // 鲜绿双眸与小微笑
      [-44, 44].forEach((ox) => {
        ctx.fillStyle = '#55a636';
        ctx.beginPath();
        ctx.arc(cx + ox, cy - 22, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#141414';
        ctx.beginPath();
        ctx.arc(cx + ox, cy - 22, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + ox - 5, cy - 27, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.strokeStyle = '#6e4e1f';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 24, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    });

    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.42, 32),
      createToonMaterial(0xffffff, { map: rugTex, transparent: true })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.05, 0.015, 0.28);
    rug.receiveShadow = true;
    this.group.add(rug);
  }

  /**
   * 3D 卡通「奶蛋」本尊（严格按图一圆滚滚下胖蛋形体态 + 鲜绿大眼 + 呆萌微笑小嘴唇雕塑）
   */
  _buildNaidanNestAndCharacter() {
    const nestGroup = new THREE.Group();
    nestGroup.position.set(0.0, 0, -1.42);
    this.group.add(nestGroup);

    // 奶油羊羔绒云朵大坐垫窝
    const cushionBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.98, 0.24, 24),
      createToonMaterial(0xfff6e3)
    );
    cushionBase.position.y = 0.12;
    cushionBase.receiveShadow = true;
    cushionBase.castShadow = true;
    addHullOutline(cushionBase, 1.035);
    nestGroup.add(cushionBase);

    // 坐垫外圈宝宝蓝毛绒滚边
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.13, 10, 28),
      createToonMaterial(0xbad5f2)
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.24;
    addHullOutline(rim, 1.05);
    nestGroup.add(rim);

    // 奶蛋本尊旋转支点（可像不倒翁一样轻轻摇摆！）
    this.naidanPivot = new THREE.Group();
    this.naidanPivot.position.set(0, 0.22, 0);
    nestGroup.add(this.naidanPivot);

    // 用 LatheGeometry 精确勾勒图一同款“上圆润、下胖嘟嘟”的蛋形曲线
    const eggProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.01),
      new THREE.Vector2(0.36, 0.08),
      new THREE.Vector2(0.43, 0.2),
      new THREE.Vector2(0.455, 0.36),
      new THREE.Vector2(0.435, 0.54),
      new THREE.Vector2(0.375, 0.71),
      new THREE.Vector2(0.285, 0.86),
      new THREE.Vector2(0.165, 0.96),
      new THREE.Vector2(0.0, 1.01),
    ];
    const eggGeo = new THREE.LatheGeometry(eggProfile, 28);

    // 奶蛋温润奶蛋黄渐变贴图（上浅鹅黄、下暖金黄）
    const eggTex = createCanvasTexture(64, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ffe384');
      grad.addColorStop(0.55, '#fcd15d');
      grad.addColorStop(1, '#eea838');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });

    const eggBody = new THREE.Mesh(eggGeo, createToonMaterial(0xffffff, { map: eggTex }));
    eggBody.castShadow = true;
    eggBody.receiveShadow = true;
    addHullOutline(eggBody, 1.038);
    this.naidanPivot.add(eggBody);

    // 标志性鲜翠绿大圆眼 + 黑瞳孔 + 闪亮高光（还原图一灵魂！）
    const irisMat = createToonMaterial(0x55a535);
    const pupilMat = createToonMaterial(0x111111);
    const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const ringMat = createToonMaterial(0xdca03c);

    [-1, 1].forEach((dir) => {
      // 柔和眼眶微阴影圈
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), ringMat);
      socket.scale.set(1.0, 1.0, 0.5);
      socket.position.set(dir * 0.165, 0.72, 0.285);
      socket.rotation.y = dir * 0.42;

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.084, 14, 12), irisMat);
      iris.scale.set(1.0, 1.0, 0.62);
      iris.position.set(dir * 0.168, 0.72, 0.302);
      iris.rotation.y = dir * 0.42;

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), pupilMat);
      pupil.scale.set(1.0, 1.0, 0.6);
      pupil.position.set(dir * 0.175, 0.72, 0.338);
      pupil.rotation.y = dir * 0.42;

      const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), sparkleMat);
      sparkle.position.set(dir * 0.175 - 0.022, 0.742, 0.362);

      this.naidanPivot.add(socket, iris, pupil, sparkle);
    });

    // 奶蛋标志性微微凸起的小鸭/蛋宝宝微笑嘴唇
    const beakLip = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 14, 10),
      createToonMaterial(0xf2c66d)
    );
    beakLip.scale.set(1.22, 0.3, 0.68);
    beakLip.position.set(0, 0.648, 0.365);
    this.naidanPivot.add(beakLip);

    const smileLine = new THREE.Mesh(
      new THREE.TorusGeometry(0.072, 0.008, 6, 16, Math.PI * 0.65),
      createToonMaterial(0x7c5024)
    );
    smileLine.position.set(0, 0.652, 0.382);
    smileLine.rotation.z = Math.PI + Math.PI * 0.175;
    smileLine.rotation.x = 0.25;
    this.naidanPivot.add(smileLine);

    this._addCollider(-1.05, 1.05, -2.45, -0.42);

    const dialogues = [
      '🥚 奶蛋像不倒翁一样晃了晃：「啵叽~ 欢迎来 203！我刚拍了冬日围巾和圣诞大片，挂墙上啦！」',
      '🥚 奶蛋眨巴翠绿大眼：「戳我圆肚肚会带来好运哦~ 送你 1 枚小金币！」',
      '🥚 奶蛋得意地摇摆：「嘿嘿，冬天戴蓝围巾、圣诞戴红帽子，我是不是奶蛙小区最圆的崽？」',
    ];

    this._registerInteractable({
      id: 'poke-naidan',
      label: '戳一戳圆滚滚的「奶蛋」',
      object: nestGroup,
      position: new THREE.Vector3(0.0, 0.85, -0.55),
      radius: 2.35,
      onInteract: () => {
        this.naidanWobble = 1.0;
        this.context.soundFX.playChime();
        const msg = dialogues[this.pokeCount % dialogues.length];
        this.pokeCount += 1;
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast('🥚', msg);
      },
    });
  }

  /**
   * 北墙：装裱图二（冬日围巾贝雷帽奶蛋）与图三（圣诞装奶蛋）高清海报
   */
  _buildNaidanPosters() {
    const loader = new THREE.TextureLoader();
    const posters = [
      {
        id: 'naidan-poster-winter',
        x: -0.92,
        w: 1.04,
        h: 1.04 * (658 / 680), // 保持 680×658 原比例
        url: './posters/naidan-winter.jpg',
        label: '欣赏「冬日围巾奶蛋」海报',
        title: '🧣 203 海报 · 冬日蓝白围巾贝雷帽奶蛋',
      },
      {
        id: 'naidan-poster-santa',
        x: 0.92,
        w: 1.04,
        h: 1.04, // 保持 680×680 1:1 原比例
        url: './posters/naidan-santa.jpg',
        label: '欣赏「圣诞帽奶蛋」海报',
        title: '🎄 203 海报 · 圣诞帽铃铛限定奶蛋',
      },
    ];

    posters.forEach((p) => {
      const group = new THREE.Group();
      group.position.set(p.x, 2.02, -2.96);

      const frame = createToonBox(p.w + 0.12, p.h + 0.12, 0.06, 0x7b6430);
      const matBoard = createToonBox(p.w + 0.04, p.h + 0.04, 0.012, 0xfffdf6, {
        edges: false,
        castShadow: false,
      });
      matBoard.position.z = 0.036;
      group.add(frame, matBoard);

      const tex = loader.load(p.url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;

      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(p.w, p.h),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      art.position.z = 0.048;
      group.add(art);

      this.group.add(group);

      this._registerInteractable({
        id: p.id,
        label: p.label,
        object: group,
        position: new THREE.Vector3(p.x, 1.85, -2.1),
        radius: 2.35,
        onInteract: () => {
          this.context.soundFX.playPop();
          this.context.showModal(
            p.title,
            `<div style="text-align:center"><img src="${p.url}" alt="${p.title}" style="max-width:100%;max-height:60vh;border-radius:14px;border:3px solid #4a3c1e;display:block;margin:0 auto;" /></div>`
          );
        },
      });
    });
  }

  /**
   * 东北角：🥚 奶蛋戳戳赚金币游戏机（3×3 蛋托小游戏台 + 悬浮旋转金币）
   */
  _buildNaidanGameTable() {
    const machine = new THREE.Group();
    machine.position.set(2.25, 0, -1.85);
    machine.rotation.y = -Math.PI * 0.24;
    this.group.add(machine);

    // 宝宝蓝 × 奶油黄蛋托游戏机身
    const base = createToonBox(0.94, 0.92, 0.84, 0xb8d4f0);
    base.position.y = 0.46;
    const tray = createToonBox(0.98, 0.12, 0.88, 0xfff5d6);
    tray.position.y = 0.96;
    const backBoard = createToonBox(0.94, 0.9, 0.16, 0xfcd568);
    backBoard.position.set(0, 1.46, -0.34);
    const topBar = createToonBox(0.98, 0.22, 0.24, 0x7b6430);
    topBar.position.set(0, 1.98, -0.32);
    machine.add(base, tray, backBoard, topBar);

    // 顶部招牌
    const signTex = createCanvasTexture(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#4a3c1e';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffe570';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🪙 戳戳奶蛋赚金币', w / 2, h / 2);
    });
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.18),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(0, 1.98, -0.195);
    machine.add(sign);

    // 背板发光玩法画面
    const screenTex = createCanvasTexture(256, 190, (ctx, w, h) => {
      ctx.fillStyle = '#2b3e52';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fcd568';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#ffe570';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🥚 戳戳奶蛋', w / 2, 48);
      ctx.font = '44px sans-serif';
      ctx.fillText('🥚  🪙  🎄', w / 2, 110);
      ctx.fillStyle = '#bfe0ff';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('点击 / 按 E 开始赚金币!', w / 2, 158);
    });
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.78, 0.58),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screen.position.set(0, 1.46, -0.255);
    machine.add(screen);

    // 台面上 3×3 迷你 3D 蛋托小奶蛋按钮
    const holeMat = createToonMaterial(0x7c98b6);
    const miniEggMat = createToonMaterial(0xfcd568);
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        const hx = -0.24 + c * 0.24;
        const hz = -0.12 + r * 0.22;
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.04, 10), holeMat);
        cup.position.set(hx, 1.03, hz);
        machine.add(cup);
        if ((r + c) % 2 === 0) {
          const egg = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), miniEggMat);
          egg.scale.set(0.92, 1.2, 0.92);
          egg.position.set(hx, 1.08, hz);
          machine.add(egg);
        }
      }
    }

    // 悬浮旋转大金币提示标
    this.arcadeBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.05, 18),
      createToonMaterial(0xffe055, { emissive: 0xf5b83d, emissiveIntensity: 0.55 })
    );
    this.arcadeBeacon.rotation.z = Math.PI / 2;
    this.arcadeBeacon.position.set(0, 2.45, -0.1);
    addHullOutline(this.arcadeBeacon, 1.1);
    machine.add(this.arcadeBeacon);

    this._addCollider(1.58, 2.92, -2.5, -1.2);

    this._registerInteractable({
      id: 'naidan-pop-arcade',
      label: '玩「戳戳奶蛋大作战」赚金币',
      object: machine,
      position: new THREE.Vector3(1.75, 1.15, -1.3),
      radius: 2.35,
      onInteract: () => {
        this.context.soundFX.playPop();
        if (typeof this.context.openNaidanMiniGame === 'function') {
          this.context.openNaidanMiniGame();
        }
      },
    });
  }

  /**
   * 西南角：宝宝蓝毛绒沙发 & 焦糖奶蛋布丁茶几
   */
  _buildBlueKnitSofaAndPuddingTable() {
    const sofa = new THREE.Group();
    sofa.position.set(-2.38, 0, 1.45);
    sofa.rotation.y = Math.PI / 2;
    this.group.add(sofa);

    const sofaColor = 0xb8d4f0;
    const base = createToonBox(1.85, 0.36, 0.85, sofaColor);
    base.position.y = 0.22;
    const back = createToonBox(1.85, 0.58, 0.24, sofaColor);
    back.position.set(0, 0.64, -0.3);
    const armL = createToonBox(0.22, 0.46, 0.85, 0x9fc2e6);
    armL.position.set(-0.85, 0.44, 0);
    const armR = createToonBox(0.22, 0.46, 0.85, 0x9fc2e6);
    armR.position.set(0.85, 0.44, 0);
    sofa.add(base, back, armL, armR);

    // 奶油云朵小抱枕 + 奶黄抱枕
    [-0.4, 0.42].forEach((cx, idx) => {
      const c = createToonBox(0.36, 0.34, 0.16, idx === 0 ? 0xfff5d6 : 0xfcd568);
      c.position.set(cx, 0.56, -0.1);
      c.rotation.z = idx === 0 ? 0.14 : -0.12;
      sofa.add(c);
    });

    // 云朵小茶几 + 焦糖布丁
    const table = new THREE.Group();
    table.position.set(-1.28, 0, 1.45);
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.08, 18),
      createToonMaterial(0xfff7e4)
    );
    top.position.y = 0.4;
    top.castShadow = true;
    addHullOutline(top, 1.04);
    table.add(top);

    [
      [-0.22, -0.2],
      [0.22, -0.2],
      [-0.22, 0.2],
      [0.22, 0.2],
    ].forEach(([lx, lz]) => {
      const leg = createToonBox(0.065, 0.38, 0.065, 0xc9a870, { edges: false });
      leg.position.set(lx, 0.19, lz);
      table.add(leg);
    });

    // 焦糖奶蛋布丁
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.14, 0.03, 14),
      createToonMaterial(0xffffff)
    );
    plate.position.set(0, 0.455, 0);
    const pudding = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.13, 0.12, 14),
      createToonMaterial(0xfcd568)
    );
    pudding.position.set(0, 0.525, 0);
    const caramel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.095, 0.035, 14),
      createToonMaterial(0x8c5321)
    );
    caramel.position.set(0, 0.59, 0);
    table.add(plate, pudding, caramel);
    this.group.add(table);

    this._addCollider(-3.0, -0.75, 0.45, 2.45);

    this._registerInteractable({
      id: 'naidan-pudding',
      label: '品尝焦糖奶蛋布丁',
      object: table,
      position: new THREE.Vector3(-1.0, 0.65, 1.45),
      radius: 1.9,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showToast('🍮', 'duang~ 焦糖奶蛋布丁入口即化，甜滋滋的超治愈！');
      },
    });
  }

  /**
   * 西北角：奶蛋换装衣帽架（呼应图二蓝围巾与图三圣诞帽！）
   */
  _buildWardrobeRackAndDecor() {
    const rack = new THREE.Group();
    rack.position.set(-2.55, 0, -2.05);
    this.group.add(rack);

    // 原木衣帽架
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.28, 0.08, 14),
      createToonMaterial(0x8a6f3c)
    );
    base.position.y = 0.04;
    const pole = createToonBox(0.07, 1.65, 0.07, 0xb89660, { edges: false });
    pole.position.y = 0.86;
    const cross = createToonBox(0.56, 0.06, 0.06, 0xb89660);
    cross.position.y = 1.52;
    rack.add(base, pole, cross);

    // 挂着的迷你红圣诞帽（呼应图三）
    const santaCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.28, 12),
      createToonMaterial(0xd93636)
    );
    santaCone.position.set(0, 1.8, 0);
    santaCone.rotation.z = -0.22;
    addHullOutline(santaCone, 1.07);
    const santaRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.04, 8, 14),
      createToonMaterial(0xfffaf0)
    );
    santaRim.rotation.x = Math.PI / 2;
    santaRim.position.set(0, 1.67, 0);
    const santaPom = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      createToonMaterial(0xfffaf0)
    );
    santaPom.position.set(0.07, 1.94, 0);
    rack.add(santaCone, santaRim, santaPom);

    // 搭在横杆上的宝宝蓝针织围巾（呼应图二）
    const scarf = createToonBox(0.14, 0.44, 0.08, 0xa8c9ec);
    scarf.position.set(0.2, 1.32, 0.02);
    rack.add(scarf);

    this._addCollider(-2.95, -2.1, -2.45, -1.65);

    this._registerInteractable({
      id: 'naidan-wardrobe-rack',
      label: '看看奶蛋的围巾与圣诞帽',
      object: rack,
      position: new THREE.Vector3(-2.15, 1.15, -1.85),
      radius: 1.95,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showToast('🧣', '衣帽架上挂着奶蛋最喜欢的宝宝蓝围巾和圣诞小红帽，软乎乎的！');
      },
    });
  }

  /**
   * 西墙阳光窗与顶部云朵暖光灯
   */
  _buildRoundWindowAndLamp() {
    const x = -3.4;
    const skyTex = createCanvasTexture(256, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#72c5f7');
      g.addColorStop(0.7, '#c7ecff');
      g.addColorStop(1, '#fff3d6');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.8), this.windowSkyMat);
    sky.rotation.y = Math.PI / 2;
    sky.position.set(x - 0.4, 1.8, -0.2);
    this.group.add(sky);

    const sill = createToonBox(0.32, 0.1, 2.15, 0xb89660);
    sill.position.set(x + 0.1, 1.04, -0.2);
    const barV = createToonBox(0.09, 1.52, 0.08, 0xfff8e6);
    barV.position.set(x, 1.8, -0.2);
    const barH = createToonBox(0.06, 0.08, 2.0, 0xfff8e6);
    barH.position.set(x, 1.8, -0.2);
    this.group.add(sill, barV, barH);

    // 窗台小雏菊盆栽
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.08, 0.16, 10),
      createToonMaterial(0xb8d4f0)
    );
    pot.position.set(x + 0.1, 1.16, -0.75);
    const daisy = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      createToonMaterial(0xffe066)
    );
    daisy.position.set(x + 0.1, 1.32, -0.75);
    addHullOutline(daisy, 1.08);
    this.group.add(pot, daisy);

    // 顶部暖光灯
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 16, 12),
      createToonMaterial(0xfff8d6, { emissive: 0xffdc82, emissiveIntensity: 0.85 })
    );
    dome.scale.set(1.2, 0.45, 1.2);
    dome.position.set(0, 3.28, 0);
    addHullOutline(dome, 1.05);
    this.group.add(dome);

    this.roomLight = new THREE.PointLight(0xffe6bd, 1.85, 11.5, 1.4);
    this.roomLight.position.set(0, 2.9, 0);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x223052);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xffb48a);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.3 : mode === 'dusk' ? 2.0 : 1.75;
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    // 戳戳奶蛋游戏台上方金币自转浮动
    if (this.arcadeBeacon) {
      this.arcadeBeacon.rotation.y = elapsed * 2.5;
      this.arcadeBeacon.position.y = 2.45 + Math.sin(elapsed * 3.4) * 0.1;
    }

    // 奶蛋像圆滚滚不倒翁一样轻微摇摆 + 被戳时 Q 弹回弹
    if (this.naidanPivot) {
      const idleSway = Math.sin(elapsed * 2.0) * 0.045;
      if (this.naidanWobble > 0.001) {
        this.naidanWobble = Math.max(0, this.naidanWobble - dt * 1.9);
        const w = Math.sin(this.naidanWobble * Math.PI * 4) * 0.24 * this.naidanWobble;
        const sq = Math.sin(this.naidanWobble * Math.PI * 3) * 0.12 * this.naidanWobble;
        this.naidanPivot.rotation.z = idleSway + w;
        this.naidanPivot.scale.set(1 + sq, 1 - sq * 1.1, 1 + sq);
      } else {
        this.naidanPivot.rotation.z = idleSway;
        this.naidanPivot.scale.set(1, 1, 1);
      }
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
  }
}
