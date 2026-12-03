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
 * 区域 23：404 饲养员办公室（满屋 6 只 3D 奶鼠 + 7 颗 3D 奶蛋）
 * - 严格按上传原图雕塑 3D 奶鼠：大圆招风鼠耳 + 淡黄绿眼圈大黑眼 + 开心张嘴微笑 + 奶黄圆润豆形身躯 + 弯翘小尾巴
 * - 还原 203 同款 3D 奶蛋：上圆下胖蛋形曲线 + 鲜翠绿大圆眼 + 微笑小嘴 + 不倒翁摇摆物理
 * - 饲养员实木办公桌、工作白板、奶鼠档案挂画、奶酪补给投喂柜（一键派发零食引爆全屋奶鼠奶蛋狂欢！）
 */
export default class Room404Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room404Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.72, maxX: 3.72, minZ: -3.12, maxZ: 3.12 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(-2.75, 0, 0.25), yaw: Math.PI / 2 },
      fromHallway: { position: new THREE.Vector3(-2.75, 0, 0.25), yaw: Math.PI / 2 },
      fromBalcony: { position: new THREE.Vector3(2.85, 0, 0.0), yaw: -Math.PI / 2 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;
    this.balconyDoorPanel = null;
    this.balconyDoorTargetZ = -0.58;
    this.balconySkyMat = null;
    this.ceilingLight = null;

    this.sharedMouseBodyGeo = null;
    this.sharedMouseTailGeo = null;
    this.sharedNaidanEggGeo = null;
    this.sharedNaidanEggMat = null;

    this.mice = []; // { group, tail, baseY, phase, bounce }
    this.naidans = []; // { pivot, phase, wobble }
    this.partyTimer = 0;
    this.deskLogged = false;
    this.feedCooldown = 0;
  }

  build() {
    this._initSharedGeometries();
    this._buildRoomShell();
    this._buildExitDoorTo4F();
    this._buildEastBeachBalconyDoor();
    this._buildOfficeRug();
    this._buildKeeperDeskAndChair();
    this._buildNorthOfficeWallDecor();
    this._buildSupplyRackAndCheeseBar();
    this._buildNestAndAllCritters();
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

  _initSharedGeometries() {
    // 1. 奶鼠平滑梨/豆形身体 LatheGeometry（从底部到圆圆头顶零接缝）
    const mouseProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.02),
      new THREE.Vector2(0.35, 0.12),
      new THREE.Vector2(0.39, 0.27),
      new THREE.Vector2(0.37, 0.44),
      new THREE.Vector2(0.31, 0.62),
      new THREE.Vector2(0.295, 0.78),
      new THREE.Vector2(0.26, 0.91),
      new THREE.Vector2(0.16, 1.0),
      new THREE.Vector2(0.0, 1.03),
    ];
    this.sharedMouseBodyGeo = new THREE.LatheGeometry(mouseProfile, 26);

    // 奶鼠俏皮上翘弯尾巴 TubeGeometry
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.14, -0.32),
      new THREE.Vector3(0.08, 0.1, -0.52),
      new THREE.Vector3(0.18, 0.16, -0.64),
      new THREE.Vector3(0.22, 0.34, -0.66),
    ]);
    this.sharedMouseTailGeo = new THREE.TubeGeometry(tailCurve, 14, 0.028, 8, false);

    // 2. 203 同款奶蛋圆滚滚蛋形曲线与渐变贴图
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
    this.sharedNaidanEggGeo = new THREE.LatheGeometry(eggProfile, 24);
    const eggTex = createCanvasTexture(64, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ffe384');
      grad.addColorStop(0.55, '#fcd15d');
      grad.addColorStop(1, '#eea838');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });
    this.sharedNaidanEggMat = createToonMaterial(0xffffff, { map: eggTex });
  }

  /**
   * 创建 1 只高还原度 3D「奶鼠」（复用共享几何体）
   */
  _createMilkMouse(scale = 1.0) {
    const g = new THREE.Group();
    g.scale.setScalar(scale);

    const yellowMat = createToonMaterial(0xffd842);
    const innerEarMat = createToonMaterial(0xf5b32e);
    const eyeRimMat = createToonMaterial(0xdbe37c);
    const pupilMat = createToonMaterial(0x161412);
    const mouthBgMat = createToonMaterial(0x7c2a1c);
    const tongueMat = createToonMaterial(0xea6f36);

    // 圆润奶黄豆形身躯
    const body = new THREE.Mesh(this.sharedMouseBodyGeo, yellowMat);
    body.position.y = 0.09;
    body.castShadow = true;
    body.receiveShadow = true;
    addHullOutline(body, 1.04);
    g.add(body);

    // 两只标志性大圆招风鼠耳（外鹅黄 + 内暖金凹面）
    [-1, 1].forEach((side) => {
      const ear = new THREE.Group();
      ear.position.set(side * 0.27, 0.97, -0.02);
      ear.rotation.z = side * -0.42;
      ear.rotation.y = side * -0.22;

      const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.068, 18), yellowMat);
      outer.rotation.x = Math.PI / 2;
      outer.castShadow = true;
      addHullOutline(outer, 1.06);

      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.072, 16), innerEarMat);
      inner.rotation.x = Math.PI / 2;
      inner.position.z = 0.008;

      ear.add(outer, inner);
      g.add(ear);
    });

    // 淡黄绿眼圈大圆眼 + 亮黑瞳仁 + 白色高光点
    [-0.125, 0.125].forEach((ex) => {
      const rim = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), eyeRimMat);
      rim.scale.set(0.95, 1.08, 0.55);
      rim.position.set(ex, 0.85, 0.255);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), pupilMat);
      pupil.scale.set(0.92, 1.05, 0.52);
      pupil.position.set(ex, 0.85, 0.285);

      const hl = new THREE.Mesh(
        new THREE.SphereGeometry(0.015, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      hl.position.set(ex - 0.018, 0.875, 0.312);

      g.add(rim, pupil, hl);
    });

    // 开心张嘴大微笑 + 橘粉小舌头
    const mouth = new THREE.Mesh(
      new THREE.CircleGeometry(0.092, 16, Math.PI, Math.PI),
      mouthBgMat
    );
    mouth.position.set(0, 0.75, 0.305);
    const tongue = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 10, 8),
      tongueMat
    );
    tongue.scale.set(1.25, 0.52, 0.4);
    tongue.position.set(0, 0.705, 0.304);
    g.add(mouth, tongue);

    // 两侧短萌小手
    [-1, 1].forEach((side) => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.14, 6, 10), yellowMat);
      arm.position.set(side * 0.36, 0.44, 0.05);
      arm.rotation.z = side * -0.58;
      arm.rotation.x = -0.18;
      addHullOutline(arm, 1.06);
      g.add(arm);
    });

    // 两只圆润短小脚丫
    [-0.14, 0.14].forEach((fx) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.1, 0.12, 12), yellowMat);
      foot.position.set(fx, 0.06, 0.04);
      addHullOutline(foot, 1.06);
      g.add(foot);
    });

    // 俏皮翘起的奶黄小尾巴
    const tail = new THREE.Mesh(this.sharedMouseTailGeo, yellowMat);
    addHullOutline(tail, 1.08);
    g.add(tail);

    return { group: g, tail };
  }

  /**
   * 创建 1 颗 203 同款 3D「奶蛋」（带不倒翁摇摆支点）
   */
  _createNaidan(scale = 1.0) {
    const pivot = new THREE.Group();
    pivot.scale.setScalar(scale);

    const eggBody = new THREE.Mesh(this.sharedNaidanEggGeo, this.sharedNaidanEggMat);
    eggBody.castShadow = true;
    eggBody.receiveShadow = true;
    addHullOutline(eggBody, 1.038);
    pivot.add(eggBody);

    const irisMat = createToonMaterial(0x55a535);
    const pupilMat = createToonMaterial(0x141414);
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [-0.135, 0.135].forEach((ex) => {
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), irisMat);
      iris.scale.set(1.0, 1.04, 0.56);
      iris.position.set(ex, 0.61, 0.375);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), pupilMat);
      pupil.scale.set(1.0, 1.04, 0.5);
      pupil.position.set(ex, 0.61, 0.405);

      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), hlMat);
      hl.position.set(ex - 0.016, 0.635, 0.428);

      pivot.add(iris, pupil, hl);
    });

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.011, 6, 14, Math.PI * 0.66),
      createToonMaterial(0x6c4c1f)
    );
    smile.position.set(0, 0.505, 0.42);
    smile.rotation.z = Math.PI + Math.PI * 0.17;
    smile.rotation.x = 0.24;
    pivot.add(smile);

    return pivot;
  }

  _buildRoomShell() {
    const W = 8.4;
    const D = 7.2;
    const H = 3.5;

    // 温暖橡木办公室地板
    const woodTex = createWoodFloorTexture('#ecd29e', '#c6a264');
    woodTex.repeat.set(3, 3);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: woodTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 清新森林浅豆绿 × 奶油白办公室条纹壁纸
    const wallTex = createWallpaperTexture('#f7fbf3', '#e5f2dc');
    wallTex.repeat.set(4, 1);
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, D), wallMat);
    leftWall.position.set(-W / 2 - 0.12, H / 2, 0);
    leftWall.receiveShadow = true;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.48, H, 0.24), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.12);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.48, H, 0.24), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.12);
    southWall.receiveShadow = true;

    // 东墙（海景阳台推拉门洞口 z = -1.2 ~ +1.2, y = 0 ~ 2.48）
    const eastTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, H - 2.48, D), wallMat);
    eastTop.position.set(W / 2 + 0.12, 2.48 + (H - 2.48) / 2, 0);
    const eastNorth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.48, 2.4), wallMat);
    eastNorth.position.set(W / 2 + 0.12, 1.24, -2.4);
    const eastSouth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.48, 2.4), wallMat);
    eastSouth.position.set(W / 2 + 0.12, 1.24, 2.4);

    this.group.add(leftWall, northWall, southWall, eastTop, eastNorth, eastSouth);

    // 暖木色踢脚线
    const bbColor = 0x8a6d3b;
    const bbN = createToonBox(W, 0.16, 0.06, bbColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.08, -D / 2 + 0.03);
    const bbS = createToonBox(W, 0.16, 0.06, bbColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.08, D / 2 - 0.03);
    const bbW = createToonBox(0.06, 0.16, D - 0.12, bbColor, { edges: false, castShadow: false });
    bbW.position.set(-W / 2 + 0.03, 0.08, 0);
    this.group.add(bbN, bbS, bbW);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffdf6)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);

    // 办公室暖光圆吸顶灯
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.5, 0.14, 18),
      createToonMaterial(0xfff5d4, { emissive: 0xffd780, emissiveIntensity: 0.85 })
    );
    lampShade.position.set(0, H - 0.1, 0);
    addHullOutline(lampShade, 1.05);
    this.group.add(lampShade);

    this.ceilingLight = new THREE.PointLight(0xfff1d6, 1.85, 13.5, 1.4);
    this.ceilingLight.position.set(0, H - 0.5, 0);
    this.group.add(this.ceilingLight);
  }

  _buildExitDoorTo4F() {
    const z = 0.25;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-4.16, 0, z);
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
      new THREE.MeshBasicMaterial({ color: 0xe6f1fc })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.13, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.14, 0xbfe2b4);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xf6fbf2);
    inset.position.set(0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#e3f3dc';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4a3c1e';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#3b4a2b';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 出门去 4F 走廊', w / 2, h / 2);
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
      id: 'exit-404-to-hallway',
      label: '返回 4F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(-3.35, 1.2, z),
      radius: 2.2,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = -Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏢', '离开 404 饲养员办公室，回到 4F 走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway4F', 'fromRoom404');
        }, 300);
      },
    });
  }

  _buildEastBeachBalconyDoor() {
    const group = new THREE.Group();
    group.position.set(4.18, 0, 0);
    this.group.add(group);

    const skyTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#62bbf5');
      g.addColorStop(0.55, '#bde8ff');
      g.addColorStop(0.75, '#4eb9e6');
      g.addColorStop(1, '#f7e1ad');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this.balconySkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.6), this.balconySkyMat);
    skyPlane.rotation.y = -Math.PI / 2;
    skyPlane.position.set(0.35, 1.28, 0);
    group.add(skyPlane);

    const topF = createToonBox(0.24, 0.14, 2.52, 0x7b6430);
    topF.position.set(0, 2.44, 0);
    const leftF = createToonBox(0.24, 2.38, 0.14, 0x7b6430);
    leftF.position.set(0, 1.19, -1.2);
    const rightF = createToonBox(0.24, 2.38, 0.14, 0x7b6430);
    rightF.position.set(0, 1.19, 1.2);
    group.add(topF, leftF, rightF);

    const glassMat = new THREE.MeshToonMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.34,
    });
    // 固定南半扇门（完整四边门框 + 对称把手）
    const fixedDoorPanel = new THREE.Group();
    fixedDoorPanel.position.set(0.03, 0, 0.58);
    const fTop = createToonBox(0.07, 0.1, 1.16, 0xfff7ec);
    fTop.position.set(0, 2.32, 0);
    const fBot = createToonBox(0.07, 0.14, 1.16, 0xfff7ec);
    fBot.position.set(0, 0.08, 0);
    const fSideN = createToonBox(0.07, 2.14, 0.08, 0xfff7ec);
    fSideN.position.set(0, 1.2, -0.54);
    const fSideS = createToonBox(0.07, 2.14, 0.08, 0xfff7ec);
    fSideS.position.set(0, 1.2, 0.54);
    const fixedGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 2.12), glassMat);
    fixedGlass.rotation.y = -Math.PI / 2;
    fixedGlass.position.set(0, 1.2, 0);
    const fHandle = createToonBox(0.08, 0.32, 0.05, 0xfbd450);
    fHandle.position.set(-0.06, 1.12, -0.44);
    fixedDoorPanel.add(fTop, fBot, fSideN, fSideS, fixedGlass, fHandle);
    group.add(fixedDoorPanel);

    // 可推拉北半扇门（完整四边门框 + 把手）
    this.balconyDoorPanel = new THREE.Group();
    this.balconyDoorPanel.position.set(-0.04, 0, -0.58);
    const dTop = createToonBox(0.07, 0.1, 1.16, 0xfff7ec);
    dTop.position.set(0, 2.32, 0);
    const dBot = createToonBox(0.07, 0.14, 1.16, 0xfff7ec);
    dBot.position.set(0, 0.08, 0);
    const dSideN = createToonBox(0.07, 2.14, 0.08, 0xfff7ec);
    dSideN.position.set(0, 1.2, -0.54);
    const dSideS = createToonBox(0.07, 2.14, 0.08, 0xfff7ec);
    dSideS.position.set(0, 1.2, 0.54);
    const dGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 2.12), glassMat);
    dGlass.rotation.y = -Math.PI / 2;
    dGlass.position.set(0, 1.2, 0);
    const handle = createToonBox(0.08, 0.32, 0.05, 0xfbd450);
    handle.position.set(-0.06, 1.12, 0.44);
    this.balconyDoorPanel.add(dTop, dBot, dSideN, dSideS, dGlass, handle);
    group.add(this.balconyDoorPanel);

    [-1.4, 1.4].forEach((cz) => {
      const curtain = createToonBox(0.14, 2.55, 0.38, 0xa8d49c);
      curtain.position.set(-0.16, 1.35, cz);
      group.add(curtain);
    });

    this._registerInteractable({
      id: 'door-404-to-balcony',
      label: '🏖️ 推开玻璃门去 404 饲养员海景阳台',
      object: group,
      position: new THREE.Vector3(3.45, 1.2, 0),
      radius: 2.25,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.balconyDoorTargetZ = 0.28;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏖️', '拉开海景推拉门，前往 404 沙滩海景阳台...');
        setTimeout(() => {
          this.context.enterZone('balcony404', 'fromRoom');
        }, 320);
      },
    });
  }

  _buildOfficeRug() {
    const rugTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.47, 0, Math.PI * 2);
      ctx.fillStyle = '#e7f4dc';
      ctx.fill();
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#88c083';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.37, 0, Math.PI * 2);
      ctx.fillStyle = '#fff6d8';
      ctx.fill();
    });
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(2.05, 36),
      createToonMaterial(0xffffff, { map: rugTex, transparent: true })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.35, 0.015, 0.4);
    rug.receiveShadow = true;
    this.group.add(rug);
  }

  /**
   * 北侧中央：🧑‍🌾 饲养员实木办公桌、旋转老板椅、电脑日志与桌牌
   */
  _buildKeeperDeskAndChair() {
    const desk = new THREE.Group();
    desk.position.set(0.0, 0, -2.35);
    this.group.add(desk);

    // 实木办公桌主桌体
    const top = createToonBox(2.25, 0.1, 1.0, 0x8f6b38);
    top.position.y = 0.82;
    const leftPed = createToonBox(0.55, 0.78, 0.86, 0xedd39e);
    leftPed.position.set(-0.76, 0.39, 0);
    const rightPed = createToonBox(0.55, 0.78, 0.86, 0xedd39e);
    rightPed.position.set(0.76, 0.39, 0);
    const frontModesty = createToonBox(1.1, 0.56, 0.08, 0x7b5c30);
    frontModesty.position.set(0, 0.48, 0.38);
    desk.add(top, leftPed, rightPed, frontModesty);

    // 桌上醒目金属桌牌：「🧑‍🌾 404 饲养员办公室」
    const plateTex = createCanvasTexture(320, 96, (ctx, w, h) => {
      ctx.fillStyle = '#4a3c1e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbd450';
      ctx.lineWidth = 6;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#fff5cc';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🧑‍🌾 404 饲养员办公室', w / 2, h / 2);
    });
    const nameplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.2, 0.07),
      createToonMaterial(0xffffff, { map: plateTex })
    );
    nameplate.position.set(0.0, 0.96, 0.38);
    nameplate.rotation.x = -0.18;
    addCartoonEdges(nameplate);
    desk.add(nameplate);

    // 饲养员笔记本电脑（朝向房间内略斜，屏幕显示饲养日志）
    const laptop = new THREE.Group();
    laptop.position.set(-0.55, 0.88, -0.05);
    laptop.rotation.y = 0.25;
    const lpBase = createToonBox(0.52, 0.03, 0.36, 0xe8eef5);
    const lpScreen = createToonBox(0.52, 0.36, 0.03, 0xe8eef5);
    lpScreen.position.set(0, 0.18, -0.17);
    lpScreen.rotation.x = -0.18;
    const lpTex = createCanvasTexture(256, 160, (ctx, w, h) => {
      ctx.fillStyle = '#1d362a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#a8f09c';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('📋 404 饲养日志', 18, 36);
      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('🐭 奶鼠：6 只（活力满格）', 18, 76);
      ctx.fillText('🥚 奶蛋：7 颗（摇摆正常）', 18, 108);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('🧀 今日芝士投喂：待加餐', 18, 140);
    });
    const lpDisp = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.3),
      new THREE.MeshBasicMaterial({ map: lpTex })
    );
    lpDisp.position.set(0, 0.18, -0.15);
    lpDisp.rotation.x = -0.18;
    laptop.add(lpBase, lpScreen, lpDisp);
    desk.add(laptop);

    // 桌上饲养员夹板档案 & 小台灯
    const clipBoard = createToonBox(0.26, 0.025, 0.34, 0xd8a86a);
    clipBoard.position.set(0.68, 0.88, 0.14);
    clipBoard.rotation.y = -0.22;
    const paper = createToonBox(0.21, 0.028, 0.27, 0xfffdf5, { edges: false });
    paper.position.set(0.68, 0.884, 0.14);
    paper.rotation.y = -0.22;
    desk.add(clipBoard, paper);

    // 桌后饲养员大转椅（上面正坐着一只当老板的「班长奶鼠」！）
    const chair = new THREE.Group();
    chair.position.set(0.0, 0, -0.78);
    const seat = createToonBox(0.66, 0.12, 0.62, 0x88c083);
    seat.position.y = 0.52;
    const back = createToonBox(0.64, 0.72, 0.12, 0x88c083);
    back.position.set(0, 0.88, -0.26);
    const pole = createToonBox(0.09, 0.48, 0.09, 0x5c4a26, { edges: false });
    pole.position.y = 0.24;
    const base = createToonBox(0.56, 0.07, 0.56, 0x5c4a26);
    base.position.y = 0.04;
    chair.add(seat, back, pole, base);
    desk.add(chair);

    // 1) 坐在老板椅上的「班长奶鼠」
    const bossMouse = this._createMilkMouse(0.72);
    bossMouse.group.position.set(0.0, 0.58, -0.74);
    desk.add(bossMouse.group);
    this.mice.push({
      group: bossMouse.group,
      tail: bossMouse.tail,
      baseY: 0.58,
      phase: 0.2,
      bounce: 0,
    });

    // 2) 蹲在办公桌右上角盯梢的「迷你桌宠奶蛋」（面朝房间中心）
    const deskNaidan = this._createNaidan(0.36);
    deskNaidan.position.set(0.72, 0.87, -0.22);
    deskNaidan.rotation.y = Math.atan2(-0.72, 2.87);
    desk.add(deskNaidan);
    this.naidans.push({ pivot: deskNaidan, phase: 0.5, wobble: 0 });

    this._addCollider(-1.25, 1.25, -3.48, -1.75);

    this._registerInteractable({
      id: 'keeper-office-desk',
      label: '🧑‍🌾 翻看 404「饲养员办公日志」',
      object: desk,
      position: new THREE.Vector3(0.0, 1.05, -1.45),
      radius: 2.3,
      onInteract: () => {
        this.context.soundFX.playChime();
        if (this.context.vibrate) this.context.vibrate.short('light');
        if (!this.deskLogged) {
          this.deskLogged = true;
          if (typeof this.context.addCoins === 'function') this.context.addCoins(2);
          this.context.showToast(
            '📋',
            '饲养员日志：「班长奶鼠又霸占了老板椅！签收今日巡查补贴 +2🪙~」',
            3200
          );
        } else {
          this.context.showToast(
            '📋',
            '饲养员备忘：「6 只奶鼠爱吃芝士块，7 颗奶蛋喜欢被轻轻戳着摇摆~」',
            2800
          );
        }
      },
    });
  }

  /**
   * 北墙左右：📋 饲养员工作白板 & 🐭 奶鼠高清档案照（点击放大）
   */
  _buildNorthOfficeWallDecor() {
    // 左侧：饲养员工作白板
    const wbGroup = new THREE.Group();
    wbGroup.position.set(-2.4, 2.02, -3.55);
    const wbFrame = createToonBox(1.56, 1.06, 0.06, 0x7b6430);
    const wbTex = createCanvasTexture(384, 256, (ctx, w, h) => {
      ctx.fillStyle = '#fffef8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#88c083';
      ctx.fillRect(0, 0, w, 46);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('📋 404 饲养员每日排班表', w / 2, 31);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#3c3224';
      ctx.font = 'bold 19px sans-serif';
      const lines = [
        '08:00  给 7 颗奶蛋擦亮蛋壳 🥚',
        '12:00  给 6 只奶鼠派发大芝士 🧀',
        '15:30  防止奶蛋滚到电梯门口 🚫',
        '20:00  全体奶鼠奶蛋点名晚安 🌙',
      ];
      lines.forEach((t, idx) => {
        ctx.fillText(t, 20, 88 + idx * 42);
      });
    });
    const wbFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.44, 0.94),
      new THREE.MeshBasicMaterial({ map: wbTex })
    );
    wbFace.position.z = 0.036;
    wbGroup.add(wbFrame, wbFace);
    this.group.add(wbGroup);

    // 右侧：🐭 奶鼠官方高清档案挂画
    const posterGroup = new THREE.Group();
    posterGroup.position.set(2.35, 2.02, -3.55);
    const pFrame = createToonBox(1.12, 1.12, 0.06, 0x7b6430);
    const pMat = createToonBox(1.02, 1.02, 0.02, 0xfffcf5, { edges: false, castShadow: false });
    pMat.position.z = 0.034;

    const loader = new THREE.TextureLoader();
    const tex = loader.load('./posters/naishu-404.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.96),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    art.position.z = 0.048;
    posterGroup.add(pFrame, pMat, art);
    this.group.add(posterGroup);

    this._registerInteractable({
      id: 'poster-404-naishu',
      label: '🖼️ 放大查看「🐭 奶鼠」官方档案照',
      object: posterGroup,
      position: new THREE.Vector3(2.35, 1.85, -2.85),
      radius: 2.35,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showModal(
          '🐭 404 饲养员档案 · 奶鼠标准照',
          `<div style="text-align:center"><img src="./posters/naishu-404.jpg" alt="奶鼠标准照" style="max-width:100%;max-height:60vh;border-radius:14px;border:3px solid #4a3c1e;display:block;margin:0 auto;" /></div>`
        );
      },
    });
  }

  /**
   * 南墙：🧀 饲养员奶酪与蛋粮补给柜（点击摇铃派发零食，触发全屋奶鼠奶蛋狂欢！）
   */
  _buildSupplyRackAndCheeseBar() {
    const rack = new THREE.Group();
    rack.position.set(1.25, 0, 2.95);
    this.group.add(rack);

    const cabinet = createToonBox(2.35, 0.92, 0.78, 0xedd39e);
    cabinet.position.y = 0.46;
    const top = createToonBox(2.46, 0.09, 0.88, 0x8c6734);
    top.position.y = 0.95;
    rack.add(cabinet, top);

    // 三块诱人的大金黄三角芝士块 🧀
    [-0.75, -0.35, 0.05].forEach((cx, i) => {
      const cheese = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.14, 3),
        createToonMaterial(0xffcf33)
      );
      cheese.position.set(cx, 1.07, (i % 2 === 0 ? 0.05 : -0.06));
      cheese.rotation.y = i * 0.9;
      addHullOutline(cheese, 1.06);
      rack.add(cheese);
    });

    // 两个奶瓶罐 & 金色摇铃
    [0.52, 0.78].forEach((bx) => {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.072, 0.24, 12),
        createToonMaterial(0xfffdf5)
      );
      bottle.position.set(bx, 1.12, -0.04);
      addHullOutline(bottle, 1.06);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10),
        createToonMaterial(0x88c083)
      );
      cap.position.set(bx, 1.26, -0.04);
      rack.add(bottle, cap);
    });

    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
      createToonMaterial(0xfbd450, { emissive: 0xf5b83d, emissiveIntensity: 0.4 })
    );
    bell.position.set(0.98, 1.0, 0.16);
    addHullOutline(bell, 1.08);
    rack.add(bell);

    this._addCollider(-0.05, 2.55, 2.42, 3.45);

    this._registerInteractable({
      id: 'keeper-cheese-bar',
      label: '🧀 摇铃派发奶酪零食（全屋奶鼠 & 奶蛋开饭狂欢！）',
      object: rack,
      position: new THREE.Vector3(1.25, 1.05, 2.15),
      radius: 2.35,
      onInteract: () => {
        this.partyTimer = 3.2;
        this.mice.forEach((m) => {
          m.bounce = 1.0;
        });
        this.naidans.forEach((n) => {
          n.wobble = 1.0;
        });
        this.context.soundFX.playChime();
        if (this.context.vibrate) this.context.vibrate.short('medium');
        if (this.feedCooldown <= 0) {
          this.feedCooldown = 14;
          if (typeof this.context.addCoins === 'function') this.context.addCoins(2);
          this.context.showToast('🧀', '叮叮叮！开饭啦！6 只奶鼠狂摇尾巴，7 颗奶蛋齐刷刷不倒翁摇摆！+2🪙', 3200);
        } else {
          this.context.showToast('🧀', '全屋奶鼠和奶蛋吃得圆滚滚，欢呼着围着你转圈圈~', 2600);
        }
      },
    });
  }

  /**
   * 布置其余 5 只 3D 奶鼠 + 6 颗 3D 奶蛋 + 西南角大草编蛋窝
   * 全部环绕房间四周摆放，留出宽敞无阻的中央主通道，且所有角色统一面朝房间中心 (0, 0.3)
   */
  _buildNestAndAllCritters() {
    const centerX = 0.0;
    const centerZ = 0.3;
    const faceCenter = (wx, wz) => Math.atan2(centerX - wx, centerZ - wz);

    // 1. 西南角温暖草编大蛋窝（住着 1 颗大奶蛋 + 2 颗小奶蛋，全员面朝中心）
    const nestX = -2.45;
    const nestZ = 2.35;
    const nest = new THREE.Group();
    nest.position.set(nestX, 0, nestZ);
    this.group.add(nest);

    const nestBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.9, 0.18, 24),
      createToonMaterial(0xf5dfad)
    );
    nestBase.position.y = 0.09;
    nestBase.receiveShadow = true;
    addCartoonEdges(nestBase);

    const nestRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.83, 0.12, 10, 26),
      createToonMaterial(0xdcb46e)
    );
    nestRim.rotation.x = Math.PI / 2;
    nestRim.position.y = 0.2;
    addHullOutline(nestRim, 1.04);
    nest.add(nestBase, nestRim);

    const bigNaidan = this._createNaidan(0.88);
    bigNaidan.position.set(-0.06, 0.16, -0.04);
    bigNaidan.rotation.y = faceCenter(nestX - 0.06, nestZ - 0.04);
    nest.add(bigNaidan);
    this.naidans.push({ pivot: bigNaidan, phase: 0.0, wobble: 0 });

    const nestEgg2 = this._createNaidan(0.44);
    nestEgg2.position.set(0.42, 0.16, 0.28);
    nestEgg2.rotation.y = faceCenter(nestX + 0.42, nestZ + 0.28);
    nest.add(nestEgg2);
    this.naidans.push({ pivot: nestEgg2, phase: 1.4, wobble: 0 });

    const nestEgg3 = this._createNaidan(0.4);
    nestEgg3.position.set(-0.44, 0.16, 0.3);
    nestEgg3.rotation.y = faceCenter(nestX - 0.44, nestZ + 0.3);
    nest.add(nestEgg3);
    this.naidans.push({ pivot: nestEgg3, phase: 2.5, wobble: 0 });

    this._addCollider(-3.38, -1.52, 1.42, 3.28);

    this._registerInteractable({
      id: 'room404-egg-nest',
      label: '🥚 轻轻戳一戳窝里的「奶蛋家族」',
      object: nest,
      position: new THREE.Vector3(-1.75, 0.85, 1.85),
      radius: 2.2,
      onInteract: () => {
        this.naidans.forEach((n) => {
          n.wobble = 1.0;
        });
        this.context.soundFX.playPop();
        if (this.context.vibrate) this.context.vibrate.short('light');
        this.context.showToast('🥚', 'duang~ 窝里的奶蛋们像不倒翁一样齐刷刷摇晃起来，软萌到犯规！');
      },
    });

    // 2. 其余 5 只 3D 奶鼠（环绕四角摆放，零堵路，全部面朝房间中心）
    const mouseSpecs = [
      {
        id: 'hero-cheese-mouse',
        name: '芝士大奶鼠',
        x: -2.45,
        z: -1.85,
        scale: 1.05,
        interactive: true,
        line: '🐭 芝士大奶鼠张大嘴巴笑眯眯：「吱吱！我是 404 的头号大奶鼠，有没有带芝士来呀？」',
      },
      {
        x: -1.72,
        z: -2.48,
        scale: 0.56, // 西北角迷你奶鼠宝宝
      },
      {
        x: 2.25,
        z: -2.05,
        scale: 0.82, // 东北角好奇奶鼠
      },
      {
        x: -0.62,
        z: 2.58,
        scale: 0.78, // 南侧补给柜旁干饭奶鼠
      },
      {
        x: 3.05,
        z: 2.15,
        scale: 0.76, // 东南角晒太阳奶鼠
      },
    ];

    mouseSpecs.forEach((sp, idx) => {
      const m = this._createMilkMouse(sp.scale);
      m.group.position.set(sp.x, 0, sp.z);
      m.group.rotation.y = faceCenter(sp.x, sp.z);
      this.group.add(m.group);

      const entry = {
        group: m.group,
        tail: m.tail,
        baseY: 0,
        phase: idx * 1.35 + 0.6,
        bounce: 0,
      };
      this.mice.push(entry);

      const half = 0.36 * sp.scale;
      this._addCollider(sp.x - half, sp.x + half, sp.z - half, sp.z + half);

      if (sp.interactive) {
        this._registerInteractable({
          id: sp.id,
          label: `🐭 和「${sp.name}」击掌互动`,
          object: m.group,
          position: new THREE.Vector3(sp.x, 0.75, sp.z),
          radius: 2.25,
          onInteract: () => {
            entry.bounce = 1.0;
            this.context.soundFX.playChime();
            if (this.context.vibrate) this.context.vibrate.short('light');
            this.context.showToast('🐭', sp.line, 2800);
          },
        });
      }
    });

    // 3. 其余 3 颗在四周角落卖萌的 3D 奶蛋（全员面朝房间中心，完全不挡路）
    const roamingEggs = [
      { x: 2.95, z: -1.45, scale: 0.58 },
      { x: 2.38, z: 1.72, scale: 0.56 },
      { x: -3.15, z: -1.25, scale: 0.52 },
    ];
    roamingEggs.forEach((ep, idx) => {
      const egg = this._createNaidan(ep.scale);
      egg.position.set(ep.x, 0, ep.z);
      egg.rotation.y = faceCenter(ep.x, ep.z);
      this.group.add(egg);
      this.naidans.push({ pivot: egg, phase: 3.1 + idx * 1.4, wobble: 0 });

      const half = 0.32 * ep.scale;
      this._addCollider(ep.x - half, ep.x + half, ep.z - half, ep.z + half);
    });
  }

  applyTimeOfDay(mode) {
    if (this.balconySkyMat) {
      if (mode === 'night') this.balconySkyMat.color.setHex(0x223052);
      else if (mode === 'dusk') this.balconySkyMat.color.setHex(0xffb48a);
      else this.balconySkyMat.color.setHex(0xffffff);
    }
    if (this.ceilingLight) {
      this.ceilingLight.intensity = mode === 'night' ? 2.2 : mode === 'dusk' ? 1.95 : 1.8;
    }
  }

  update(dt, elapsed) {
    if (this.feedCooldown > 0) this.feedCooldown = Math.max(0, this.feedCooldown - dt);
    if (this.partyTimer > 0) this.partyTimer = Math.max(0, this.partyTimer - dt);

    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }
    if (this.balconyDoorPanel) {
      this.balconyDoorPanel.position.z +=
        (this.balconyDoorTargetZ - this.balconyDoorPanel.position.z) * Math.min(1, dt * 7);
    }

    const partyBoost = this.partyTimer > 0 ? 1.0 : 0.0;

    // 6 只奶鼠：活泼呼吸 + 翘尾摆动 + 开心蹦跳
    this.mice.forEach((m) => {
      if (m.bounce > 0.001) {
        m.bounce = Math.max(0, m.bounce - dt * 1.8);
      }
      const hopAmp = Math.max(m.bounce, partyBoost * 0.75);
      if (hopAmp > 0.01) {
        const hop = Math.abs(Math.sin(elapsed * 8.5 + m.phase)) * 0.2 * hopAmp;
        m.group.position.y = m.baseY + hop;
        m.tail.rotation.y = Math.sin(elapsed * 14 + m.phase) * 0.35;
      } else {
        m.group.position.y = m.baseY + Math.abs(Math.sin(elapsed * 2.6 + m.phase)) * 0.025;
        m.tail.rotation.y = Math.sin(elapsed * 4.0 + m.phase) * 0.14;
      }
    });

    // 7 颗奶蛋：经典不倒翁左右摇摆动画
    this.naidans.forEach((n) => {
      if (n.wobble > 0.001) {
        n.wobble = Math.max(0, n.wobble - dt * 1.4);
      }
      const amp = 0.055 + Math.max(n.wobble, partyBoost * 0.8) * 0.22;
      const spd = 2.6 + Math.max(n.wobble, partyBoost) * 6.5;
      n.pivot.rotation.z = Math.sin(elapsed * spd + n.phase) * amp;
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.mice = [];
    this.naidans = [];
  }
}
