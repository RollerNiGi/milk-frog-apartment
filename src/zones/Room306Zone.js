import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createWoodFloorTexture,
  createWallpaperTexture,
  createBeachWindowTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 12：306 神的住所（满屋可爱小猫的温暖圣殿 · 11 只不同花色 3D 卡通小猫）
 */
export default class Room306Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room306Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.12, maxX: 3.12, minZ: -2.72, maxZ: 2.72 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(-2.25, 0, 1.35), yaw: Math.PI * 0.65 },
      fromHallway: { position: new THREE.Vector3(-2.25, 0, 1.35), yaw: Math.PI * 0.65 },
      fromBalcony: { position: new THREE.Vector3(2.35, 0, -0.2), yaw: -Math.PI / 2 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;

    this.kittens = []; // { pivot, baseY, tail, phase, bounce }
    this.catGod = null;
    this.godHalo = null;
    this.blessingCount = 0;
    this.bellCount = 0;

    this.roomLight = null;
    this.windowSkyMat = null;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorToHallway3F();
    this._buildSanctuaryRugAndShrine();
    this._buildCatTreeAndWallShelves();
    this._buildCozyCushionsBoxAndTreatBar();
    this._buildAllKittens();
    this._buildEastWindowAndHaloLamp();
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
    const W = 7.0;
    const D = 6.2;
    const H = 3.5;

    // 温暖蜂蜜浅木地板
    const floorTex = createWoodFloorTexture('#f2daa5', '#c8a560');
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 柔金奶白细条纹圣殿墙纸
    const wallTex = createWallpaperTexture('#fffdf2', '#fcf0c7');
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    leftWall.position.set(-W / 2 - 0.11, H / 2, 0);
    leftWall.receiveShadow = true;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.11);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.11);
    southWall.receiveShadow = true;

    // 东墙带阳光大窗（z = -1.2 ~ +0.8, y = 1.05 ~ 2.55，严格分段零共面重叠）
    const eastBot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.05, D), wallMat);
    eastBot.position.set(W / 2 + 0.11, 0.525, 0);
    eastBot.receiveShadow = true;
    const eastTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 2.55, D), wallMat);
    eastTop.position.set(W / 2 + 0.11, 2.55 + (H - 2.55) / 2, 0);
    eastTop.receiveShadow = true;
    const eastNorth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 1.9), wallMat);
    eastNorth.position.set(W / 2 + 0.11, 1.8, -2.15);
    eastNorth.receiveShadow = true;
    const eastSouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 2.3), wallMat);
    eastSouth.position.set(W / 2 + 0.11, 1.8, 1.95);
    eastSouth.receiveShadow = true;

    this.group.add(leftWall, northWall, southWall, eastBot, eastTop, eastNorth, eastSouth);

    // 暖金橄榄棕踢脚线（东墙内缩零重叠）
    const baseColor = 0x8b6e34;
    const bbN = createToonBox(W, 0.16, 0.06, baseColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.08, -D / 2 + 0.03);
    const bbS = createToonBox(W, 0.16, 0.06, baseColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.08, D / 2 - 0.03);
    const bbE = createToonBox(0.06, 0.16, D - 0.12, baseColor, { edges: false, castShadow: false });
    bbE.position.set(W / 2 - 0.03, 0.08, 0);
    this.group.add(bbN, bbS, bbE);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffdf6)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 西墙出门返回 3F 公寓走廊
   */
  _buildExitDoorToHallway3F() {
    const z = 1.35;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-3.46, 0, z);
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
      new THREE.MeshBasicMaterial({ color: 0xfff4d6 })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.13, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.14, 0xfbd450);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xfff8de);
    inset.position.set(0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0x7b6430)
    );
    knob.position.set(0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#fff0bc';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3c1e';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 出门去 3F 走廊', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.025, 0.7),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(0.62, 0.012, 0);
    mat.rotation.y = Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'room306-exit-hallway3f',
      label: '返回 3F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(-2.72, 1.2, z),
      radius: 2.25,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = -Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('✨', '告别满屋小猫，回到 3F 公寓走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway3F', 'fromRoom306');
        }, 300);
      },
    });
  }

  /**
   * 中央金色猫爪圣殿圆地毯 + 北墙「神的住所」猫神高台圣座与牌匾
   */
  _buildSanctuaryRugAndShrine() {
    // 中央金色猫爪圆形地毯
    const rugTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#fff7dd';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 240, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 18;
      ctx.strokeStyle = '#fbd450';
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#7b6430';
      ctx.stroke();

      // 中央金色大肉垫
      ctx.fillStyle = '#f5ca45';
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2 + 38, 72, 56, 0, 0, Math.PI * 2);
      ctx.fill();
      [
        [-88, -32],
        [-32, -74],
        [32, -74],
        [88, -32],
      ].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.ellipse(w / 2 + dx, h / 2 + dy, 28, 34, dx * 0.004, 0, Math.PI * 2);
        ctx.fill();
      });
    });
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.55, 32),
      createToonMaterial(0xffffff, { map: rugTex, transparent: true })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.015, 0.15);
    rug.receiveShadow = true;
    this.group.add(rug);

    // 北墙中央：猫神双层暖金丝绒圣座
    const shrine = new THREE.Group();
    shrine.position.set(0, 0, -2.25);
    this.group.add(shrine);

    const step1 = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.12, 0.18, 22),
      createToonMaterial(0xfff5d6)
    );
    step1.position.y = 0.09;
    step1.receiveShadow = true;
    addHullOutline(step1, 1.03);

    const step2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.82, 0.18, 20),
      createToonMaterial(0xfbd450)
    );
    step2.position.y = 0.27;
    step2.receiveShadow = true;
    addHullOutline(step2, 1.04);

    // 圣座软乎乎红金天鹅绒大坐垫
    const velvetPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.62, 0.16, 18),
      createToonMaterial(0xe86c66)
    );
    velvetPad.position.y = 0.44;
    addHullOutline(velvetPad, 1.05);

    // 两侧迷你装饰小立柱
    [-0.92, 0.92].forEach((px) => {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 0.95, 12),
        createToonMaterial(0xfff9ea)
      );
      col.position.set(px, 0.56, -0.32);
      addHullOutline(col, 1.06);
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        createToonMaterial(0xfbd450, { emissive: 0xf5b83d, emissiveIntensity: 0.45 })
      );
      orb.position.set(px, 1.08, -0.32);
      shrine.add(col, orb);
    });
    shrine.add(step1, step2, velvetPad);

    // 北墙金色牌匾：「✨ 神的住所 · 喵星圣殿 ✨」
    const plaqueFrame = createToonBox(2.05, 0.64, 0.06, 0x7b6430);
    plaqueFrame.position.set(0, 2.38, -3.05);
    const plaqueTex = createCanvasTexture(512, 160, (ctx, w, h) => {
      ctx.fillStyle = '#fff5cf';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d49a2a';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3818';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✨ 神 的 住 所 ✨', w / 2, 74);
      ctx.fillStyle = '#8b6a24';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('🐱 306 · 喵星小猫万岁圣殿 🐱', w / 2, 126);
    });
    const plaqueFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.94, 0.54),
      createToonMaterial(0xffffff, { map: plaqueTex })
    );
    plaqueFace.position.set(0, 2.38, -3.01);
    this.group.add(plaqueFrame, plaqueFace);

    this._addCollider(-1.15, 1.15, -3.0, -1.25);

    this._registerInteractable({
      id: 'room306-cat-god',
      label: '向白猫猫神请安并撸猫赐福（+3🪙）',
      object: shrine,
      position: new THREE.Vector3(0, 0.9, -1.25),
      radius: 2.35,
      onInteract: () => {
        this.blessingCount += 1;
        if (this.catGod) this.catGod.bounce = 1.0;
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(3);
        }
        const lines = [
          '✨ 喵呜~ 白猫猫神眯起眼睛呼噜噜：赐予你今日好运与 +3 金币！',
          '✨ 猫神轻轻抬起粉色小肉垫为你祈福：奶蛙小区平安喜乐 (+3 金币)！',
          '✨ 满屋小猫齐声喵喵附和！猫神很满意你的摸头手艺 (+3 金币)~',
        ];
        this.context.showToast('👑', lines[(this.blessingCount - 1) % lines.length]);
      },
    });
  }

  /**
   * 东北角多层豪华猫爬架 + 北墙两侧空中猫跳板
   */
  _buildCatTreeAndWallShelves() {
    // 1. 东北角三层猫爬架
    const tower = new THREE.Group();
    tower.position.set(2.45, 0, -2.15);
    this.group.add(tower);

    const base = createToonBox(1.22, 0.1, 1.22, 0xedd39e);
    base.position.y = 0.05;
    tower.add(base);

    const postMat = createToonMaterial(0xd5b47c);
    [
      [-0.34, 0.55, -0.28, 0.96],
      [0.34, 0.88, 0.24, 1.62],
    ].forEach(([px, py, pz, ph]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, ph, 12), postMat);
      post.position.set(px, py, pz);
      addHullOutline(post, 1.07);
      tower.add(post);
    });

    const midPlat = createToonBox(0.76, 0.09, 0.72, 0xfff5d6);
    midPlat.position.set(-0.26, 1.05, -0.22);
    const topPlat = createToonBox(0.72, 0.09, 0.72, 0xfbd450);
    topPlat.position.set(0.32, 1.72, 0.22);
    tower.add(midPlat, topPlat);

    this._addCollider(1.78, 3.15, -2.85, -1.48);

    // 2. 北墙左右空中猫跳板（供小猫高空俯瞰全屋）
    const shelfL = createToonBox(1.15, 0.08, 0.42, 0xedd39e);
    shelfL.position.set(-2.2, 1.75, -2.86);
    const shelfR = createToonBox(1.05, 0.08, 0.42, 0xedd39e);
    shelfR.position.set(1.55, 1.98, -2.86);
    this.group.add(shelfL, shelfR);
  }

  /**
   * 满屋软垫、神奇小猫纸箱 & 东南角猫条召猫铃铛台
   */
  _buildCozyCushionsBoxAndTreatBar() {
    // 1. 左侧云朵软垫（橘猫） & 西南软垫（蓝猫）
    [
      { x: -2.25, z: -1.45, color: 0xffe49c },
      { x: -1.85, z: 2.15, color: 0xcfe8cb },
    ].forEach((c) => {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.56, 0.14, 18),
        createToonMaterial(c.color)
      );
      pad.position.set(c.x, 0.07, c.z);
      addHullOutline(pad, 1.05);
      this.group.add(pad);
    });

    // 2. 南侧小黑猫专属瓦楞纸箱（猫最爱的纸箱！）
    const catBox = new THREE.Group();
    catBox.position.set(0.35, 0, 2.25);
    const boxBody = createToonBox(0.78, 0.44, 0.68, 0xdca96c);
    boxBody.position.y = 0.22;
    const flapL = createToonBox(0.28, 0.04, 0.66, 0xe8bc82);
    flapL.position.set(-0.48, 0.44, 0);
    flapL.rotation.z = 0.35;
    const flapR = createToonBox(0.28, 0.04, 0.66, 0xe8bc82);
    flapR.position.set(0.48, 0.44, 0);
    flapR.rotation.z = -0.35;
    catBox.add(boxBody, flapL, flapR);
    this.group.add(catBox);
    this._addCollider(-0.2, 0.9, 1.75, 2.75);

    this._registerInteractable({
      id: 'room306-box-cat',
      label: '戳一戳纸箱里的小黑猫',
      object: catBox,
      position: new THREE.Vector3(0.35, 0.5, 1.6),
      radius: 2.0,
      onInteract: () => {
        const boxCat = this.kittens.find((k) => k.tag === 'boxBlack');
        if (boxCat) boxCat.bounce = 1.0;
        this.context.soundFX.playPop();
        this.context.showToast('🐈‍⬛', '小黑猫从纸箱里探出圆滚滚的大眼睛：「喵？（这箱子已被朕征用）」');
      },
    });

    // 3. 东南角猫粮自助吧 + 黄金召猫小铃铛（一键让满屋 11 只小猫集体蹦跳！）
    const bar = new THREE.Group();
    bar.position.set(2.28, 0, 1.98);
    this.group.add(bar);

    const tray = createToonBox(1.25, 0.14, 0.72, 0xf2deb4);
    tray.position.y = 0.07;
    bar.add(tray);

    // 三个装满冻干的彩色猫碗
    [-0.38, 0, 0.38].forEach((bx, idx) => {
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.17, 0.1, 14),
        createToonMaterial(idx === 0 ? 0xfbd450 : idx === 1 ? 0x88c083 : 0xa5cbf0)
      );
      bowl.position.set(bx, 0.19, 0.08);
      const food = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        createToonMaterial(0xa86f3c)
      );
      food.scale.set(1, 0.45, 1);
      food.position.set(bx, 0.24, 0.08);
      bar.add(bowl, food);
    });

    // 黄金召猫铃铛柱
    const bellStand = createToonBox(0.34, 0.58, 0.34, 0xfff6dc);
    bellStand.position.set(0.35, 0.42, -0.18);
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
      createToonMaterial(0xfbd450, { emissive: 0xf5b83d, emissiveIntensity: 0.4 })
    );
    bell.position.set(0.35, 0.72, -0.18);
    addHullOutline(bell, 1.08);
    bar.add(bellStand, bell);

    this._addCollider(1.55, 3.05, 1.5, 2.55);

    this._registerInteractable({
      id: 'room306-cat-bell',
      label: '摇响黄金召猫铃铛（满屋小猫齐互动 +1🪙）',
      object: bar,
      position: new THREE.Vector3(1.65, 0.7, 1.55),
      radius: 2.25,
      onInteract: () => {
        this.bellCount += 1;
        // 满屋 11 只小猫一起欢快蹦跳！
        this.kittens.forEach((k, idx) => {
          k.bounce = 0.85 + (idx % 3) * 0.12;
        });
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast('🔔', `叮铃铃~ 满屋 ${this.kittens.length} 只小猫齐刷刷喵喵蹦跳起来啦！(+1 金币)`);
      },
    });
  }

  /**
   * 构造一只萌系 3D 卡通小猫（圆身、尖耳、尾巴、肉垫、可选头顶光环）
   */
  _createCartoonKitten({
    tag = 'cat',
    x = 0,
    y = 0,
    z = 0,
    yaw = 0,
    scale = 1.0,
    bodyColor = 0xffffff,
    bellyColor = 0xfff8ea,
    patchColor = null,
    earInnerColor = 0xf4a9a8,
    eyeColor = 0x2a241b,
    halo = false,
  }) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    pivot.rotation.y = yaw;
    pivot.scale.setScalar(scale);
    this.group.add(pivot);

    const bodyMat = createToonMaterial(bodyColor);
    const bellyMat = createToonMaterial(bellyColor);

    // 圆滚滚小猫身体
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), bodyMat);
    body.scale.set(0.95, 0.9, 1.18);
    body.position.set(0, 0.2, 0);
    body.castShadow = true;
    addHullOutline(body, 1.06);
    pivot.add(body);

    // 软乎乎胸口肚皮毛
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), bellyMat);
    belly.scale.set(0.9, 0.9, 0.65);
    belly.position.set(0, 0.19, 0.16);
    pivot.add(belly);

    // 可选花色斑块（三花 / 奶牛 / 狸花）
    if (patchColor !== null) {
      const patchMat = createToonMaterial(patchColor);
      const patch1 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), patchMat);
      patch1.position.set(0.1, 0.27, -0.05);
      const patch2 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), patchMat);
      patch2.position.set(-0.11, 0.24, 0.04);
      pivot.add(patch1, patch2);
    }

    // 圆圆大猫头
    const head = new THREE.Group();
    head.position.set(0, 0.44, 0.12);
    pivot.add(head);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), bodyMat);
    headMesh.scale.set(1.08, 0.94, 0.96);
    headMesh.castShadow = true;
    addHullOutline(headMesh, 1.06);
    head.add(headMesh);

    // 两只尖尖小猫耳
    [-1, 1].forEach((dir) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.14, 6), bodyMat);
      ear.position.set(dir * 0.125, 0.17, 0);
      ear.rotation.z = -dir * 0.22;
      addHullOutline(ear, 1.08);
      const inner = new THREE.Mesh(
        new THREE.ConeGeometry(0.038, 0.085, 6),
        createToonMaterial(earInnerColor)
      );
      inner.position.set(dir * 0.125, 0.165, 0.025);
      inner.rotation.z = -dir * 0.22;
      head.add(ear, inner);
    });

    // 闪亮豆豆大眼 + 高光 + 小粉鼻
    const eyeMat = createToonMaterial(eyeColor);
    const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [-0.072, 0.072].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), eyeMat);
      eye.position.set(ex, 0.015, 0.162);
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), sparkleMat);
      sp.position.set(ex - 0.008, 0.025, 0.185);
      head.add(eye, sp);
    });

    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 8),
      createToonMaterial(0xf59ba2)
    );
    nose.position.set(0, -0.022, 0.178);
    head.add(nose);

    // 可选猫神金色光环 ✨
    if (halo) {
      const haloRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.15, 0.022, 8, 20),
        createToonMaterial(0xffe066, { emissive: 0xffc83d, emissiveIntensity: 0.75 })
      );
      haloRing.rotation.x = Math.PI / 2;
      haloRing.position.set(0, 0.31, 0);
      head.add(haloRing);
      this.godHalo = haloRing;
    }

    // 两只前爪
    [-0.085, 0.085].forEach((px) => {
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bellyMat);
      paw.scale.set(0.95, 0.7, 1.25);
      paw.position.set(px, 0.05, 0.21);
      addHullOutline(paw, 1.08);
      pivot.add(paw);
    });

    // 会左右晃动的翘尾巴
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.18, -0.22);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.24, 5, 8), bodyMat);
    tail.position.set(0, 0.12, -0.06);
    tail.rotation.x = -0.45;
    addHullOutline(tail, 1.08);
    tailPivot.add(tail);
    pivot.add(tailPivot);

    const record = {
      tag,
      pivot,
      baseY: y,
      baseScale: scale,
      tail: tailPivot,
      phase: this.kittens.length * 1.15,
      bounce: 0,
    };
    this.kittens.push(record);
    return record;
  }

  /**
   * 满屋 11 只不同花色与位置的可爱小猫！
   */
  _buildAllKittens() {
    // 1. 👑 白猫猫神（中央丝绒高台圣座 + 头顶金色光环）
    this.catGod = this._createCartoonKitten({
      tag: 'catGod',
      x: 0,
      y: 0.52,
      z: -2.25,
      yaw: 0,
      scale: 1.28,
      bodyColor: 0xfffef8,
      bellyColor: 0xfff6dc,
      eyeColor: 0x5ca6e6,
      halo: true,
    });

    // 2. 🍊 胖橘猫（左侧云朵垫子）
    this._createCartoonKitten({
      tag: 'orange',
      x: -2.25,
      y: 0.14,
      z: -1.45,
      yaw: 0.7,
      scale: 1.05,
      bodyColor: 0xf4a649,
      bellyColor: 0xfff3d8,
      patchColor: 0xd97d28,
      eyeColor: 0x3a2a18,
    });

    // 3. 🐱 三花小猫（猫爬架中层）
    this._createCartoonKitten({
      tag: 'calico',
      x: 2.18,
      y: 1.1,
      z: -2.36,
      yaw: -0.7,
      scale: 0.92,
      bodyColor: 0xfffaf0,
      bellyColor: 0xffffff,
      patchColor: 0xe38a42,
      eyeColor: 0x4b7843,
    });

    // 4. 🐄 奶牛猫（猫爬架最高层俯瞰全屋）
    this._createCartoonKitten({
      tag: 'tuxedo',
      x: 2.75,
      y: 1.77,
      z: -1.92,
      yaw: -0.95,
      scale: 0.95,
      bodyColor: 0x2c2927,
      bellyColor: 0xfffdf8,
      patchColor: 0xffffff,
      eyeColor: 0xf0be3c,
    });

    // 5. 💎 布偶小猫（东墙阳光窗台晒太阳）
    this._createCartoonKitten({
      tag: 'ragdoll',
      x: 3.32,
      y: 1.1,
      z: -0.25,
      yaw: -Math.PI / 2,
      scale: 0.94,
      bodyColor: 0xfaf4eb,
      bellyColor: 0xffffff,
      patchColor: 0xbfa793,
      eyeColor: 0x62a8e5,
    });

    // 6. 🐯 小狸花猫（中央猫爪地毯左侧）
    this._createCartoonKitten({
      tag: 'tabby',
      x: -1.05,
      y: 0,
      z: 0.25,
      yaw: 0.9,
      scale: 0.96,
      bodyColor: 0xa48058,
      bellyColor: 0xf0dfbf,
      patchColor: 0x5c462d,
      eyeColor: 0x6b8e4e,
    });

    // 7. 🐈‍⬛ 小黑猫（南侧瓦楞纸箱中探头）
    this._createCartoonKitten({
      tag: 'boxBlack',
      x: 0.35,
      y: 0.2,
      z: 2.25,
      yaw: Math.PI,
      scale: 0.95,
      bodyColor: 0x2d2a2e,
      bellyColor: 0x3c383e,
      eyeColor: 0xffd04a,
    });

    // 8. 🫐 英短蓝猫（西南豆绿云朵垫子）
    this._createCartoonKitten({
      tag: 'britishBlue',
      x: -1.85,
      y: 0.14,
      z: 2.15,
      yaw: 2.3,
      scale: 1.02,
      bodyColor: 0x8e9fb3,
      bellyColor: 0xcbd5e2,
      eyeColor: 0xe69f38,
    });

    // 9. 🍮 焦糖布丁小猫（东南猫粮自助吧旁）
    this._createCartoonKitten({
      tag: 'caramel',
      x: 1.55,
      y: 0,
      z: 1.28,
      yaw: -2.2,
      scale: 0.9,
      bodyColor: 0xe8c488,
      bellyColor: 0xfff5de,
      patchColor: 0xc28a46,
      eyeColor: 0x403121,
    });

    // 10. ☁️ 奶油小白团子（西北空中猫跳板）
    this._createCartoonKitten({
      tag: 'shelfWhite',
      x: -2.18,
      y: 1.79,
      z: -2.84,
      yaw: 0.25,
      scale: 0.86,
      bodyColor: 0xfff7f2,
      bellyColor: 0xffffff,
      patchColor: 0xf4c5c5,
      eyeColor: 0x4d7cb8,
    });

    // 11. 🍯 奶黄小奶猫（东北空中猫跳板）
    this._createCartoonKitten({
      tag: 'shelfYellow',
      x: 1.52,
      y: 2.02,
      z: -2.84,
      yaw: -0.35,
      scale: 0.86,
      bodyColor: 0xfad978,
      bellyColor: 0xfff7dd,
      eyeColor: 0x453520,
    });
  }

  /**
   * 东墙海景沙滩窗台（可通往 306 沙滩海景阳台）+ 顶部金色圣环吊灯
   */
  _buildEastWindowAndHaloLamp() {
    const x = 3.5;
    const beachWindowGroup = new THREE.Group();
    this.group.add(beachWindowGroup);

    const skyTex = createBeachWindowTexture();
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.8), this.windowSkyMat);
    sky.rotation.y = -Math.PI / 2;
    sky.position.set(x + 0.4, 1.8, -0.2);
    beachWindowGroup.add(sky);

    const sill = createToonBox(0.38, 0.1, 2.15, 0x8b6e34);
    sill.position.set(x - 0.12, 1.04, -0.2);
    const barV = createToonBox(0.09, 1.52, 0.08, 0xfff8e6);
    barV.position.set(x, 1.8, -0.2);
    const barH = createToonBox(0.06, 0.08, 2.0, 0xfff8e6);
    barH.position.set(x, 1.8, -0.2);
    beachWindowGroup.add(sill, barV, barH);

    // 窗台下方海景沙滩脚垫（提示可步入 306 沙滩海景阳台）
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#d7f2fb';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#2d4c5c';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏖️ 沙滩海景窗台', w / 2, h / 2);
    });
    const beachMat = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.025, 0.66),
      createToonMaterial(0xffffff, { map: matTex })
    );
    beachMat.position.set(x - 0.56, 0.014, -0.2);
    beachMat.rotation.y = -Math.PI / 2;
    beachMat.receiveShadow = true;
    addCartoonEdges(beachMat);
    beachWindowGroup.add(beachMat);

    this._registerInteractable({
      id: 'room306-beach-window',
      label: '推开沙滩窗台走上 306 沙滩海景阳台',
      object: beachWindowGroup,
      position: new THREE.Vector3(2.68, 1.35, -0.2),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏖️', '跨过布偶小猫晒太阳的沙滩窗台，走上 306 海景沙滩阳台...');
        setTimeout(() => {
          this.context.enterZone('balcony306', 'fromRoom');
        }, 300);
      },
    });

    // 顶部金色圣环吸顶灯
    const haloLamp = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.065, 10, 26),
      createToonMaterial(0xfff0a8, { emissive: 0xffd25a, emissiveIntensity: 0.9 })
    );
    haloLamp.rotation.x = Math.PI / 2;
    haloLamp.position.set(0, 3.22, -0.2);
    addHullOutline(haloLamp, 1.06);
    this.group.add(haloLamp);

    this.roomLight = new THREE.PointLight(0xffebc2, 2.05, 12.5, 1.35);
    this.roomLight.position.set(0, 2.95, -0.2);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x223052);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xffb48a);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.45 : mode === 'dusk' ? 2.15 : 1.95;
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    // 猫神金色光环悬浮微转
    if (this.godHalo) {
      this.godHalo.position.y = 0.31 + Math.sin(elapsed * 2.8) * 0.025;
      this.godHalo.rotation.z = elapsed * 0.8;
    }

    // 满屋 11 只小猫各自悠闲摇尾巴 + 互动 Q 弹蹦跳动画
    for (let i = 0; i < this.kittens.length; i += 1) {
      const k = this.kittens[i];
      if (k.tail) {
        k.tail.rotation.y = Math.sin(elapsed * 2.4 + k.phase) * 0.38;
      }
      if (k.bounce > 0.001) {
        k.bounce = Math.max(0, k.bounce - dt * 2.1);
        const s = Math.sin(k.bounce * Math.PI * 3) * 0.16 * k.bounce;
        k.pivot.scale.set(
          k.baseScale * (1 + s),
          k.baseScale * (1 - s * 1.1),
          k.baseScale * (1 + s)
        );
        k.pivot.position.y = k.baseY + Math.abs(s) * 0.45;
      } else {
        k.pivot.scale.setScalar(k.baseScale);
        k.pivot.position.y = k.baseY;
      }
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.kittens = [];
    this.catGod = null;
    this.godHalo = null;
  }
}
