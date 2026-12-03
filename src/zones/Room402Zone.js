import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createWoodFloorTexture,
  createWallpaperTexture,
  createMilkFrogModel,
} from '../utils/toonFactory.js';

/**
 * 区域 22：402 奶蛙三宝奇趣屋
 * - 三位专属 3D 卡通角色：🩷 粉嫩桃桃奶蛙 / 🐱 奶黄猫猫奶蛙 / 🍦 旋风甜筒奶蛙
 * - 北墙三宝写真木框画廊 + 南侧草莓甜品茶歇吧台 + 梦幻云朵落地灯 + 东侧沙滩海景阳台门
 */
export default class Room402Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room402Zone';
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

    this.pinkFrogs = [];
    this.catLoafFrogs = [];
    this.swirlFrog = null;
    this.swirlSpin = 0;

    this.cloudLampLight = null;
    this.cloudLampMat = null;
    this.cloudLampOn = true;
    this.ceilingLight = null;
    this.floatingStars = [];
    this.greetedFlags = { pink: false, cat: false, swirl: false };
    this.dessertCount = 0;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorTo4F();
    this._buildEastBeachBalconyDoor();
    this._buildCenterRugAndStars();
    this._buildPinkMilkFrog();
    this._buildCatLoafMilkFrog();
    this._buildSwirlCreamMilkFrog();
    this._buildPortraitGallery();
    this._buildDessertBar();
    this._buildCozyCornerAndCloudLamp();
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
    const W = 8.4;
    const D = 7.2;
    const H = 3.5;

    // 奶油浅原木地板
    const woodTex = createWoodFloorTexture('#f5e0b8', '#d5b27a');
    woodTex.repeat.set(3, 3);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: woodTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 草莓奶昔粉 × 奶油白条纹壁纸
    const wallTex = createWallpaperTexture('#fff3f5', '#ffe2e8');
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

    // 东墙（海景阳台推拉门洞口 z = -1.2 ~ +1.2, y = 0 ~ 2.48，严格分段零共面重叠）
    const eastTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, H - 2.48, D), wallMat);
    eastTop.position.set(W / 2 + 0.12, 2.48 + (H - 2.48) / 2, 0);
    const eastNorth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.48, 2.4), wallMat);
    eastNorth.position.set(W / 2 + 0.12, 1.24, -2.4);
    const eastSouth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.48, 2.4), wallMat);
    eastSouth.position.set(W / 2 + 0.12, 1.24, 2.4);

    this.group.add(leftWall, northWall, southWall, eastTop, eastNorth, eastSouth);

    // 暖奶油粉踢脚线
    const bbMatColor = 0xe8b5be;
    const bbN = createToonBox(W, 0.16, 0.06, bbMatColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.08, -D / 2 + 0.03);
    const bbS = createToonBox(W, 0.16, 0.06, bbMatColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.08, D / 2 - 0.03);
    const bbW = createToonBox(0.06, 0.16, D - 0.12, bbMatColor, { edges: false, castShadow: false });
    bbW.position.set(-W / 2 + 0.03, 0.08, 0);
    this.group.add(bbN, bbS, bbW);

    // 天花板与中央柔和主灯
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffbf7)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);

    const ceilShade = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 12),
      createToonMaterial(0xfff5d6, { emissive: 0xffd785, emissiveIntensity: 0.85 })
    );
    ceilShade.scale.set(1.25, 0.42, 1.25);
    ceilShade.position.set(0, H - 0.16, 0);
    addHullOutline(ceilShade, 1.05);
    this.group.add(ceilShade);

    this.ceilingLight = new THREE.PointLight(0xfff0d4, 1.85, 13.5, 1.4);
    this.ceilingLight.position.set(0, H - 0.55, 0);
    this.group.add(this.ceilingLight);
  }

  /**
   * 西墙出口门（返回 4F 公寓走廊）
   */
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

    const panel = createToonBox(0.1, 2.24, 1.14, 0xffc6d0);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xfff5f7);
    inset.position.set(0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#ffe5ea';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4a3c1e';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3c1e';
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
      id: 'exit-402-to-hallway',
      label: '返回 4F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(-3.35, 1.2, z),
      radius: 2.2,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = -Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏢', '打开 402 房门，回到 4F 走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway4F', 'fromRoom402');
        }, 300);
      },
    });
  }

  /**
   * 东墙海景推拉玻璃门（直通 402 沙滩海景阳台）
   */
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

    // 淡粉窗帘
    [-1.4, 1.4].forEach((cz) => {
      const curtain = createToonBox(0.14, 2.55, 0.38, 0xffbac6);
      curtain.position.set(-0.16, 1.35, cz);
      group.add(curtain);
    });

    this._registerInteractable({
      id: 'door-402-to-balcony',
      label: '🏖️ 推开玻璃门去 402 沙滩海景阳台',
      object: group,
      position: new THREE.Vector3(3.45, 1.2, 0),
      radius: 2.25,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.balconyDoorTargetZ = 0.28;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏖️', '拉开海景推拉门，前往 402 沙滩海景阳台...');
        setTimeout(() => {
          this.context.enterZone('balcony402', 'fromRoom');
        }, 320);
      },
    });
  }

  /**
   * 中央马卡龙波点圆形大地毯 + 天花板悬浮彩色星星挂饰
   */
  _buildCenterRugAndStars() {
    const rugTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.47, 0, Math.PI * 2);
      ctx.fillStyle = '#fff3d4';
      ctx.fill();
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#ff9ea8';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.38, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe6ec';
      ctx.fill();

      const dots = [
        [155, 175, '#fbd450'],
        [355, 170, '#9be096'],
        [145, 335, '#9be096'],
        [365, 340, '#fbd450'],
        [256, 118, '#ff9ea8'],
        [256, 396, '#ff9ea8'],
      ];
      dots.forEach(([dx, dy, c]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, 16, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
      });
    });

    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(2.15, 36),
      createToonMaterial(0xffffff, { map: rugTex, transparent: true })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.35, 0.015, -0.3);
    rug.receiveShadow = true;
    this.group.add(rug);

    // 3 颗温柔旋转的马卡龙星星挂饰
    const starSpecs = [
      { x: -1.8, y: 2.92, z: -1.6, color: 0xffa6b4 },
      { x: 0.4, y: 2.98, z: -0.2, color: 0xffe066 },
      { x: 2.1, y: 2.9, z: -1.4, color: 0x9ce3a0 },
    ];
    starSpecs.forEach((s, idx) => {
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        createToonMaterial(s.color, { emissive: s.color, emissiveIntensity: 0.35 })
      );
      star.position.set(s.x, s.y, s.z);
      star.userData = { baseY: s.y, phase: idx * 1.9 };
      addHullOutline(star, 1.08);
      this.group.add(star);
      this.floatingStars.push(star);
    });
  }

  /**
   * 角色 1：🩷 4 只粉嫩桃桃奶蛙（复用 303 同款精雕奶蛙模型，环绕四周摆放零挡路，全员面朝中心！）
   */
  _buildPinkMilkFrog() {
    const faceCenter = (wx, wz) => Math.atan2(-wx, 0.2 - wz);
    const pinkSpecs = [
      { x: -2.25, z: -2.1, scale: 1.2, hero: true },
      { x: -0.95, z: -2.5, scale: 0.86, hero: false },
      { x: 2.95, z: 2.1, scale: 0.78, hero: false },
      { x: -1.35, z: 2.55, scale: 0.62, hero: false },
    ];

    pinkSpecs.forEach((sp, idx) => {
      const model = createMilkFrogModel({
        x: sp.x,
        y: 0,
        z: sp.z,
        yaw: faceCenter(sp.x, sp.z),
        scale: sp.scale,
        bodyColor: 0xff9ea8,
        bellyColor: 0xf7e1c4,
        oliveColor: 0x7c6239,
        irisColor: 0x8ec484,
        blushColor: 0xff7e92,
        hasSprout: false,
      });
      this.group.add(model.root);

      const rec = {
        pivot: model.pivot,
        leftArm: model.leftArm,
        rightArm: model.rightArm,
        phase: idx * 1.35,
        bounce: 0,
      };
      this.pinkFrogs.push(rec);

      const half = 0.34 * sp.scale;
      this._addCollider(sp.x - half, sp.x + half, sp.z - half, sp.z + half);

      if (sp.hero) {
        this._registerInteractable({
          id: 'char-pink-frog',
          label: '🩷 和「粉嫩桃桃奶蛙家族」打招呼拍肚肚',
          object: model.root,
          position: new THREE.Vector3(sp.x, 1.0, sp.z),
          radius: 2.25,
          onInteract: () => {
            this.pinkFrogs.forEach((f) => {
              f.bounce = 1.0;
            });
            this.context.soundFX.playChime();
            if (this.context.vibrate) this.context.vibrate.short('light');
            if (!this.greetedFlags.pink) {
              this.greetedFlags.pink = true;
              if (typeof this.context.addCoins === 'function') this.context.addCoins(2);
              this.context.showToast('🩷', '4 只粉嫩桃桃奶蛙齐刷刷拍圆肚肚：「欢迎来 402 做客！送你 +2🪙~」');
            } else {
              this.context.showToast('🩷', '桃桃奶蛙们摇着小手：「今天也要甜甜蜜蜜、圆圆满满哦~」');
            }
          },
        });
      }
    });
  }

  /**
   * 构造单只 🐱 奶黄猫猫奶蛙（趴卧奶黄猫猫面包体型 + 尖尖双猫耳 + 豆绿大眼微笑 + 四只三趾小黄爪）
   */
  _createCatLoafModel(scale = 1.0, withCushion = false) {
    const holder = new THREE.Group();
    holder.scale.setScalar(scale);

    let baseY = 0;
    if (withCushion) {
      const cushion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.66, 0.72, 0.12, 22),
        createToonMaterial(0xffd0da)
      );
      cushion.position.y = 0.06;
      cushion.receiveShadow = true;
      addCartoonEdges(cushion);
      holder.add(cushion);
      baseY = 0.12;
    }

    const catFrog = new THREE.Group();
    catFrog.position.set(0, baseY, 0);
    holder.add(catFrog);

    const yellowMat = createToonMaterial(0xffe14d);
    const earInnerMat = createToonMaterial(0xf5b116);
    const pawTipMat = createToonMaterial(0xffcc1a);
    const eyeGreenMat = createToonMaterial(0xa3d485);
    const pupilMat = createToonMaterial(0x1f1b14);

    const loafBody = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 18), yellowMat);
    loafBody.scale.set(1.06, 0.82, 1.42);
    loafBody.position.set(0, 0.3, -0.08);
    loafBody.castShadow = true;
    addHullOutline(loafBody, 1.045);

    const frontHead = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 18), yellowMat);
    frontHead.scale.set(1.04, 1.08, 0.96);
    frontHead.position.set(0, 0.48, 0.24);
    frontHead.castShadow = true;
    addHullOutline(frontHead, 1.045);

    const ears = [];
    [-0.22, 0.22].forEach((ex) => {
      const earPivot = new THREE.Group();
      earPivot.position.set(ex, 0.78, 0.24);
      earPivot.rotation.z = ex < 0 ? 0.28 : -0.28;

      const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 10), yellowMat);
      outerEar.scale.set(1.0, 1.0, 0.55);
      outerEar.position.y = 0.09;
      addHullOutline(outerEar, 1.07);

      const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.15, 8), earInnerMat);
      innerEar.scale.set(1.0, 1.0, 0.38);
      innerEar.position.set(0, 0.075, 0.036);

      earPivot.add(outerEar, innerEar);
      catFrog.add(earPivot);
      ears.push(earPivot);
    });

    [-0.145, 0.145].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), eyeGreenMat);
      eye.position.set(ex, 0.56, 0.54);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), pupilMat);
      pupil.position.set(ex, 0.56, 0.602);
      catFrog.add(eye, pupil);
    });

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.011, 6, 14, Math.PI * 0.62),
      createToonMaterial(0x4a3918)
    );
    smile.position.set(0, 0.45, 0.56);
    smile.rotation.z = Math.PI + Math.PI * 0.19;
    smile.rotation.x = 0.25;

    [
      [-0.24, 0.07, 0.48],
      [0.24, 0.07, 0.48],
      [-0.36, 0.07, -0.34],
      [0.36, 0.07, -0.34],
    ].forEach(([px, py, pz]) => {
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), yellowMat);
      paw.scale.set(1.12, 0.66, 1.18);
      paw.position.set(px, py, pz);
      addHullOutline(paw, 1.06);
      catFrog.add(paw);

      [-0.048, 0, 0.048].forEach((tx) => {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), pawTipMat);
        toe.position.set(px + tx, py - 0.015, pz + (pz > 0 ? 0.085 : -0.075));
        catFrog.add(toe);
      });
    });

    catFrog.add(loafBody, frontHead, smile);
    return { holder, catFrog, ears, baseY };
  }

  /**
   * 角色 2：🐱 4 只奶黄猫猫奶蛙（环绕靠边趴卧，完全留空中央走道，全员面朝房间中心）
   */
  _buildCatLoafMilkFrog() {
    const faceCenter = (wx, wz) => Math.atan2(-wx, 0.2 - wz);
    const catSpecs = [
      { x: 0.52, z: -2.28, scale: 0.96, withCushion: true, hero: true },
      { x: -3.05, z: -1.35, scale: 0.74, withCushion: false, hero: false },
      { x: 3.05, z: -1.45, scale: 0.74, withCushion: false, hero: false },
      { x: -0.42, z: 2.58, scale: 0.64, withCushion: false, hero: false },
    ];

    catSpecs.forEach((sp, idx) => {
      const built = this._createCatLoafModel(sp.scale, sp.withCushion);
      built.holder.position.set(sp.x, 0, sp.z);
      built.holder.rotation.y = faceCenter(sp.x, sp.z);
      this.group.add(built.holder);

      this.catLoafFrogs.push({
        catFrog: built.catFrog,
        ears: built.ears,
        baseY: built.baseY,
        phase: idx * 1.45 + 0.8,
        bounce: 0,
      });

      const half = (sp.withCushion ? 0.68 : 0.5) * sp.scale;
      this._addCollider(sp.x - half, sp.x + half, sp.z - half, sp.z + half);

      if (sp.hero) {
        this._registerInteractable({
          id: 'char-catloaf-frog',
          label: '🐱 摸摸趴趴的「奶黄猫猫奶蛙团」',
          object: built.holder,
          position: new THREE.Vector3(sp.x, 0.65, sp.z),
          radius: 2.25,
          onInteract: () => {
            this.catLoafFrogs.forEach((c) => {
              c.bounce = 1.0;
            });
            this.context.soundFX.playMeow();
            if (this.context.vibrate) this.context.vibrate.short('light');
            if (!this.greetedFlags.cat) {
              this.greetedFlags.cat = true;
              if (typeof this.context.addCoins === 'function') this.context.addCoins(2);
              this.context.showToast('🐱', '4 只奶黄猫猫奶蛙一起呼噜翘耳：「喵呱~ 摸得好舒服，送你 +2🪙！」');
            } else {
              this.context.showToast('🐱', '猫猫奶蛙们踩着小黄爪齐声撒娇：「喵呱~ 我们都是最软乎的奶黄吐司！」');
            }
          },
        });
      }
    });
  }

  /**
   * 角色 3：🍦 旋风甜筒奶蛙（明亮高光金黄三层螺旋甜筒身躯 + 头顶翘起小尖尖 + 豆绿眼 + 橄榄棕小手脚）
   */
  _buildSwirlCreamMilkFrog() {
    const sx = 2.05;
    const sz = -2.25;
    const pedestal = new THREE.Group();
    pedestal.position.set(sx, 0, sz);
    pedestal.rotation.y = Math.atan2(-sx, 0.2 - sz);
    this.group.add(pedestal);

    // 淡薄荷奶油双层展示小圆台
    const stageBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.74, 0.14, 22),
      createToonMaterial(0xdcf5da)
    );
    stageBase.position.y = 0.07;
    stageBase.receiveShadow = true;
    addCartoonEdges(stageBase);
    pedestal.add(stageBase);

    const swirlFrog = new THREE.Group();
    swirlFrog.position.set(0, 0.14, 0);
    pedestal.add(swirlFrog);
    this.swirlFrog = swirlFrog;

    const goldMat = createToonMaterial(0xffcf24, {
      emissive: 0xf5a60a,
      emissiveIntensity: 0.12,
    });
    const brownMat = createToonMaterial(0x785e32);
    const eyeGreenMat = createToonMaterial(0x8ec484);
    const pupilMat = createToonMaterial(0x1f1b14);

    // 双腿与三趾橄榄棕大脚丫
    [-0.19, 0.19].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.075, 0.42, 12), goldMat);
      leg.position.set(lx, 0.25, 0);
      leg.castShadow = true;
      addHullOutline(leg, 1.05);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), brownMat);
      foot.scale.set(1.05, 0.4, 1.48);
      foot.position.set(lx, 0.05, 0.08);
      addHullOutline(foot, 1.05);
      swirlFrog.add(leg, foot);

      [-0.068, 0, 0.068].forEach((tx) => {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), brownMat);
        toe.scale.set(0.95, 0.65, 1.3);
        toe.position.set(lx + tx, 0.035, 0.23);
        swirlFrog.add(toe);
      });
    });

    // 三层饱满的螺旋冰激凌甜筒身躯（下大 -> 中润 -> 上巧）
    const tier1 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.2, 14, 24), goldMat);
    tier1.rotation.x = Math.PI / 2;
    tier1.position.y = 0.62;
    tier1.castShadow = true;
    addHullOutline(tier1, 1.045);

    const tier1Core = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), goldMat);
    tier1Core.scale.set(1.05, 0.72, 1.05);
    tier1Core.position.y = 0.62;

    const tier2 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.165, 14, 24), goldMat);
    tier2.rotation.x = Math.PI / 2;
    tier2.position.y = 0.92;
    tier2.castShadow = true;
    addHullOutline(tier2, 1.045);

    const tier2Core = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 14), goldMat);
    tier2Core.scale.set(1.02, 0.8, 1.02);
    tier2Core.position.y = 0.92;

    const tier3 = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.125, 14, 24), goldMat);
    tier3.rotation.x = Math.PI / 2;
    tier3.position.y = 1.18;
    tier3.castShadow = true;
    addHullOutline(tier3, 1.045);

    // 顶层圆润头颈 + 标志性俏皮弯曲甜筒小尖尖
    const headBase = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), goldMat);
    headBase.scale.set(1.04, 0.88, 1.04);
    headBase.position.y = 1.38;
    addHullOutline(headBase, 1.05);

    const swirlTip = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.34, 14), goldMat);
    swirlTip.position.set(0.03, 1.62, -0.02);
    swirlTip.rotation.z = -0.32;
    swirlTip.rotation.x = -0.15;
    addHullOutline(swirlTip, 1.06);

    // 豆绿大眼 + 一字小嘴
    [-0.105, 0.105].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), eyeGreenMat);
      eye.position.set(ex, 1.43, 0.175);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), pupilMat);
      pupil.position.set(ex, 1.43, 0.222);
      swirlFrog.add(eye, pupil);
    });
    const mouth = createToonBox(0.1, 0.014, 0.02, 0x3b2c1a, { edges: false });
    mouth.position.set(0, 1.35, 0.225);

    // 弯曲金黄双臂 + 橄榄棕小手扶在中层螺旋肚肚上
    [-1, 1].forEach((side) => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.28, 8, 12), goldMat);
      arm.position.set(side * 0.34, 0.96, 0.14);
      arm.rotation.z = side * 0.48;
      arm.rotation.x = -0.72;
      arm.castShadow = true;
      addHullOutline(arm, 1.06);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.076, 10, 8), brownMat);
      hand.scale.set(1.15, 0.76, 0.92);
      hand.position.set(side * 0.19, 0.88, 0.38);
      addHullOutline(hand, 1.06);
      swirlFrog.add(arm, hand);
    });

    swirlFrog.add(tier1, tier1Core, tier2, tier2Core, tier3, headBase, swirlTip, mouth);

    this._addCollider(1.38, 2.72, -2.92, -1.58);

    this._registerInteractable({
      id: 'char-swirl-frog',
      label: '🍦 戳一戳「旋风甜筒奶蛙」转圈圈',
      object: pedestal,
      position: new THREE.Vector3(2.05, 1.05, -2.25),
      radius: 2.25,
      onInteract: () => {
        this.swirlSpin = 1.0;
        this.context.soundFX.playPop();
        if (this.context.vibrate) this.context.vibrate.short('medium');
        if (!this.greetedFlags.swirl) {
          this.greetedFlags.swirl = true;
          if (typeof this.context.addCoins === 'function') this.context.addCoins(2);
          this.context.showToast('🍦', '旋风奶蛙华丽旋转 360°：「我可是芒果味旋风甜筒，才不是便便！送你 +2🪙！」');
        } else {
          this.context.showToast('🍦', '旋风奶蛙抖了抖头顶小尖尖：「再来转一圈！好运旋风刮向你~」');
        }
      },
    });
  }

  /**
   * 北墙：三宝原图木框写真画廊（点击可放大高清浏览）
   */
  _buildPortraitGallery() {
    const loader = new THREE.TextureLoader();
    const gallery = [
      {
        id: 'poster-402-pink',
        x: -2.05,
        url: './posters/naiva-pink-402.jpg',
        label: '🖼️ 欣赏「粉嫩桃桃奶蛙」原画',
        title: '🩷 402 写真 · 粉嫩桃桃奶蛙',
        w: 0.78,
        h: 1.04,
      },
      {
        id: 'poster-402-catloaf',
        x: 0.0,
        url: './posters/naiva-catloaf-402.jpg',
        label: '🖼️ 欣赏「奶黄猫猫奶蛙」原画',
        title: '🐱 402 写真 · 奶黄猫猫奶蛙',
        w: 0.94,
        h: 0.94,
      },
      {
        id: 'poster-402-swirl',
        x: 2.05,
        url: './posters/naiva-swirl-402.jpg',
        label: '🖼️ 欣赏「旋风甜筒奶蛙」原画',
        title: '🍦 402 写真 · 旋风甜筒奶蛙',
        w: 0.76,
        h: 1.04,
      },
    ];

    gallery.forEach((p) => {
      const frameGroup = new THREE.Group();
      frameGroup.position.set(p.x, 1.98, -3.55);

      const frame = createToonBox(p.w + 0.14, p.h + 0.14, 0.06, 0x7b6430);
      const matBoard = createToonBox(p.w + 0.05, p.h + 0.05, 0.02, 0xfffcf5, {
        edges: false,
        castShadow: false,
      });
      matBoard.position.z = 0.035;

      const tex = loader.load(p.url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(p.w, p.h),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      art.position.z = 0.05;

      frameGroup.add(frame, matBoard, art);
      this.group.add(frameGroup);

      this._registerInteractable({
        id: p.id,
        label: p.label,
        object: frameGroup,
        position: new THREE.Vector3(p.x, 1.85, -2.85),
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
   * 南侧：🍓 奶蛙甜品茶歇吧台（草莓双层蛋糕 + 马卡龙塔 + 珍珠奶茶）
   */
  _buildDessertBar() {
    const bar = new THREE.Group();
    bar.position.set(1.2, 0, 2.88);
    this.group.add(bar);

    const counter = createToonBox(2.4, 0.88, 0.78, 0xffd7df);
    counter.position.y = 0.44;
    const top = createToonBox(2.52, 0.09, 0.88, 0xfffaf0);
    top.position.y = 0.91;
    bar.add(counter, top);

    // 草莓双层奶油蛋糕
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.2, 0.03, 16),
      createToonMaterial(0xffffff)
    );
    plate.position.set(-0.62, 0.97, 0);
    const cake1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.14, 16),
      createToonMaterial(0xfff4d6)
    );
    cake1.position.set(-0.62, 1.05, 0);
    addHullOutline(cake1, 1.05);
    const cake2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.12, 16),
      createToonMaterial(0xff9ea8)
    );
    cake2.position.set(-0.62, 1.18, 0);
    addHullOutline(cake2, 1.06);
    const berry = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 8),
      createToonMaterial(0xe84855)
    );
    berry.position.set(-0.62, 1.27, 0);
    bar.add(plate, cake1, cake2, berry);

    // 三色马卡龙小塔
    const macColors = [0xffa6b4, 0xffe066, 0x9ce3a0];
    macColors.forEach((c, idx) => {
      const mac = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09 - idx * 0.012, 0.09 - idx * 0.012, 0.055, 14),
        createToonMaterial(c)
      );
      mac.position.set(0.08, 0.99 + idx * 0.06, 0.04);
      addHullOutline(mac, 1.06);
      bar.add(mac);
    });

    // 两杯波霸奶茶
    [0.58, 0.88].forEach((mx, i) => {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.05, 0.18, 12),
        createToonMaterial(i === 0 ? 0xffe194 : 0xffb8c4)
      );
      cup.position.set(mx, 1.05, -0.02);
      addHullOutline(cup, 1.07);
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8),
        createToonMaterial(0x78c87e)
      );
      straw.position.set(mx + 0.01, 1.18, -0.02);
      bar.add(cup, straw);
    });

    this._addCollider(-0.1, 2.5, 2.38, 3.38);

    const snacks = [
      '🍓 咬了一口草莓双层蛋糕，奶油软绵绵超治愈！',
      '🧁 品尝了三色马卡龙，桃桃奶蛙在旁边馋得直咽口水~',
      '🧋 吸了一大口冰冰凉奶蛙波霸奶茶，幸福感拉满！',
    ];
    this._registerInteractable({
      id: 'room402-dessert-bar',
      label: '🍓 品尝 402 草莓甜品茶歇吧台',
      object: bar,
      position: new THREE.Vector3(1.2, 1.05, 2.15),
      radius: 2.25,
      onInteract: () => {
        this.context.soundFX.playVending();
        const msg = snacks[this.dessertCount % snacks.length];
        this.dessertCount += 1;
        this.context.showToast('🍓', msg);
      },
    });
  }

  /**
   * 西南角：懒人草莓豆袋沙发 + 梦幻云朵落地灯（可开关）
   */
  _buildCozyCornerAndCloudLamp() {
    // 软萌豆袋沙发
    const pouf = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 18, 14),
      createToonMaterial(0xffb5c2)
    );
    pouf.scale.set(1.12, 0.65, 1.08);
    pouf.position.set(-2.35, 0.34, 2.35);
    pouf.castShadow = true;
    addHullOutline(pouf, 1.045);
    this.group.add(pouf);
    this._addCollider(-3.0, -1.7, 1.72, 2.98);

    // 梦幻云朵落地灯
    const lamp = new THREE.Group();
    lamp.position.set(-3.35, 0, 2.75);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.22, 0.07, 14),
      createToonMaterial(0x7b6430)
    );
    base.position.y = 0.035;
    const pole = createToonBox(0.055, 1.55, 0.055, 0x9c7c3e, { edges: false });
    pole.position.y = 0.82;
    this.cloudLampMat = createToonMaterial(0xfff5d4, {
      emissive: 0xffcf70,
      emissiveIntensity: 0.78,
    });
    const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), this.cloudLampMat);
    c1.position.set(0, 1.68, 0);
    const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), this.cloudLampMat);
    c2.position.set(-0.18, 1.62, 0.04);
    const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), this.cloudLampMat);
    c3.position.set(0.19, 1.63, -0.03);
    addHullOutline(c1, 1.06);
    lamp.add(base, pole, c1, c2, c3);
    this.group.add(lamp);

    this.cloudLampLight = new THREE.PointLight(0xffd79a, 1.35, 6.5, 1.6);
    this.cloudLampLight.position.set(-3.15, 1.65, 2.55);
    this.group.add(this.cloudLampLight);
    this._addCollider(-3.65, -3.05, 2.45, 3.05);

    this._registerInteractable({
      id: 'room402-cloud-lamp',
      label: '☁️ 开关 402 梦幻云朵落地灯',
      object: lamp,
      position: new THREE.Vector3(-2.95, 1.2, 2.35),
      radius: 2.0,
      onInteract: () => {
        this.cloudLampOn = !this.cloudLampOn;
        if (this.cloudLampLight) this.cloudLampLight.intensity = this.cloudLampOn ? 1.35 : 0;
        if (this.cloudLampMat) this.cloudLampMat.emissiveIntensity = this.cloudLampOn ? 0.78 : 0.08;
        this.context.soundFX.playSwitch();
        this.context.showToast('☁️', this.cloudLampOn ? '云朵落地灯暖暖地亮起来啦~' : '已关闭云朵落地灯');
      },
    });
  }

  applyTimeOfDay(mode) {
    if (this.balconySkyMat) {
      if (mode === 'night') this.balconySkyMat.color.setHex(0x223052);
      else if (mode === 'dusk') this.balconySkyMat.color.setHex(0xffb48a);
      else this.balconySkyMat.color.setHex(0xffffff);
    }
    if (this.ceilingLight) {
      this.ceilingLight.intensity = mode === 'night' ? 2.2 : mode === 'dusk' ? 1.95 : 1.75;
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }
    if (this.balconyDoorPanel) {
      this.balconyDoorPanel.position.z +=
        (this.balconyDoorTargetZ - this.balconyDoorPanel.position.z) * Math.min(1, dt * 7);
    }

    // 1. 4 只粉嫩桃桃奶蛙集体呼吸、挥手 & 开心蹦跳
    this.pinkFrogs.forEach((f) => {
      const sway = Math.sin(elapsed * 2.3 + f.phase);
      let jumpY = 0;
      if (f.bounce > 0.001) {
        f.bounce = Math.max(0, f.bounce - dt * 2.2);
        jumpY = Math.sin(f.bounce * Math.PI) * 0.28;
      }
      f.pivot.position.y = jumpY;
      f.pivot.scale.set(1 - sway * 0.015, 1 + sway * 0.025, 1 - sway * 0.015);
      f.pivot.rotation.z = sway * 0.03;
      if (f.leftArm && f.rightArm) {
        const wave = jumpY > 0.01 ? Math.sin(f.bounce * Math.PI * 2) * 0.45 : sway * 0.06;
        f.leftArm.rotation.x = wave;
        f.rightArm.rotation.x = -wave;
      }
    });

    // 2. 4 只奶黄猫猫奶蛙慵懒呼吸 + 耳朵俏皮抖动 + 互动扭扭
    this.catLoafFrogs.forEach((c) => {
      const b = 1 + Math.sin(elapsed * 2.8 + c.phase) * 0.025;
      if (c.bounce > 0.001) {
        c.bounce = Math.max(0, c.bounce - dt * 2.4);
        const wig = Math.sin(c.bounce * Math.PI * 4) * 0.14;
        c.catFrog.rotation.z = wig;
        c.catFrog.position.y = c.baseY + Math.abs(Math.sin(c.bounce * Math.PI * 2)) * 0.14;
      } else {
        c.catFrog.rotation.z = 0;
        c.catFrog.position.y = c.baseY;
        c.catFrog.scale.set(b, 1 / b, b);
      }
      c.ears.forEach((ear, i) => {
        const baseZ = i === 0 ? 0.28 : -0.28;
        ear.rotation.z = baseZ + Math.sin(elapsed * 4.2 + c.phase + i * 2.2) * 0.07;
      });
    });

    // 3. 旋风甜筒奶蛙 Q 弹微晃 & 360° 旋风自转
    if (this.swirlFrog) {
      if (this.swirlSpin > 0.001) {
        this.swirlSpin = Math.max(0, this.swirlSpin - dt * 1.45);
        const p = 1 - this.swirlSpin;
        this.swirlFrog.rotation.y = p * Math.PI * 2;
        this.swirlFrog.position.y = 0.14 + Math.sin(p * Math.PI) * 0.22;
      } else {
        this.swirlFrog.rotation.y = Math.sin(elapsed * 1.8) * 0.08;
        this.swirlFrog.position.y = 0.14;
        const sq = 1 + Math.sin(elapsed * 3.0 + 0.5) * 0.022;
        this.swirlFrog.scale.set(sq, 1 / sq, sq);
      }
    }

    // 4. 悬浮彩色星星挂饰
    this.floatingStars.forEach((s) => {
      s.rotation.y = elapsed * 1.6 + s.userData.phase;
      s.position.y = s.userData.baseY + Math.sin(elapsed * 2.4 + s.userData.phase) * 0.06;
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.pinkFrogs = [];
    this.catLoafFrogs = [];
    this.floatingStars = [];
  }
}
