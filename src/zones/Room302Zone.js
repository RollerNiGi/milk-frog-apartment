import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createWoodFloorTexture,
  createBeachWindowTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 17：302 奶蛙武馆（功夫奶蛙道馆）
 * - 按参考图 1:1 打造的 3D「功夫十字手势奶蛙」（宽马步 + 竖掌横掌十字起手式 + 互动蓄力奶蛙光线 +2🪙）
 * - 禅意榻榻米练功房：咏春木人桩（可击打 +1🪙）、书法卷轴「武」、暖光灯笼、禅茶蒲团与典藏挂画
 * - 全面升级的东墙落地双推拉海景玻璃阳台门（双门扇向两侧平滑推开，直通 302 沙滩海景阳台）
 */
export default class Room302Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room302Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.22, maxX: 3.22, minZ: -2.72, maxZ: 2.72 };

    // 302 在 3F 走廊右侧，西墙出门回 3F 走廊，东墙落地推拉门直通 302 沙滩阳台
    this.spawnPoints = {
      default: { position: new THREE.Vector3(-2.3, 0, 1.4), yaw: Math.PI * 0.62 },
      fromHallway: { position: new THREE.Vector3(-2.3, 0, 1.4), yaw: Math.PI * 0.62 },
      fromBalcony: { position: new THREE.Vector3(2.38, 0, -0.1), yaw: -Math.PI / 2 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;

    // 升级版双开落地推拉海景阳台门
    this.balconyNorthDoor = null;
    this.balconySouthDoor = null;
    this.balconyDoorOpen = 0;
    this.windowSkyMat = null;

    // 功夫奶蛙与木人桩动画状态
    this.kungFuFrogPivot = null;
    this.chiAuraGroup = null;
    this.frogPowerTimer = 0;
    this.frogSparCount = 0;

    this.dummyPivot = null;
    this.dummyHitTimer = 0;
    this.dummyHitCount = 0;

    this.roomLight = null;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorToHallway3F();
    this._buildUpgradedSlidingBalconyDoor();
    this._buildDojoTatamiAndScroll();
    this._buildKungFuMilkFrog();
    this._buildWingChunDummy();
    this._buildZenTeaCornerAndPortrait();
    this._buildDojoCeilingLamp();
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
    const W = 7.2;
    const D = 6.2;
    const H = 3.5;

    // 温润原木道馆地板
    const floorTex = createWoodFloorTexture('#e8cc98', '#be9558');
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 禅意障子木格 × 暖白米浆和纸墙面
    const wallTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#fcf8ec';
        ctx.fillRect(0, 0, w, h);
        // 底部木质护墙板
        ctx.fillStyle = '#e7d2a8';
        ctx.fillRect(0, h * 0.72, w, h * 0.28);
        ctx.fillStyle = '#7e5d34';
        ctx.fillRect(0, h * 0.7, w, 14);
        // 竖向和风木格条
        ctx.fillStyle = 'rgba(138, 104, 58, 0.22)';
        for (let x = 0; x < w; x += 128) {
          ctx.fillRect(x, 0, 8, h * 0.7);
        }
      },
      2,
      1
    );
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

    // 东墙宽敞落地阳台门洞口（z = -1.35 ~ +1.15，宽 2.5m，高 2.54m，严格分段零共面重叠）
    const eastTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 2.54, D), wallMat);
    eastTop.position.set(W / 2 + 0.11, 2.54 + (H - 2.54) / 2, 0);
    eastTop.receiveShadow = true;

    const eastNorth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.54, 1.75), wallMat);
    eastNorth.position.set(W / 2 + 0.11, 1.27, -2.225);
    eastNorth.receiveShadow = true;

    const eastSouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.54, 1.95), wallMat);
    eastSouth.position.set(W / 2 + 0.11, 1.27, 2.125);
    eastSouth.receiveShadow = true;

    this.group.add(leftWall, northWall, southWall, eastTop, eastNorth, eastSouth);

    // 深胡桃木踢脚线（角落与门洞处严格内缩零重叠）
    const baseColor = 0x6b4e2b;
    const bbN = createToonBox(W, 0.15, 0.06, baseColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.075, -D / 2 + 0.03);
    const bbS = createToonBox(W, 0.15, 0.06, baseColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.075, D / 2 - 0.03);
    const bbW = createToonBox(0.06, 0.15, D - 0.12, baseColor, { edges: false, castShadow: false });
    bbW.position.set(-W / 2 + 0.03, 0.075, 0);
    const bbEN = createToonBox(0.06, 0.15, 1.68, baseColor, { edges: false, castShadow: false });
    bbEN.position.set(W / 2 - 0.03, 0.075, -2.2);
    const bbES = createToonBox(0.06, 0.15, 1.88, baseColor, { edges: false, castShadow: false });
    bbES.position.set(W / 2 - 0.03, 0.075, 2.1);
    this.group.add(bbN, bbS, bbW, bbEN, bbES);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfefbf2)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 西墙出门返回 3F 公寓走廊
   */
  _buildExitDoorToHallway3F() {
    const z = 1.4;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-3.56, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0x6b4e2b;
    const p1 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p1.position.set(0, 1.18, -0.64);
    const p2 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p2.position.set(0, 1.18, 0.64);
    const top = createToonBox(0.2, 0.15, 1.44, frameColor);
    top.position.set(0, 2.34, 0);
    doorGroup.add(p1, p2, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 2.26),
      new THREE.MeshBasicMaterial({ color: 0xf7f2e4 })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.13, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.14, 0xe8b956);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xfff8e4);
    inset.position.set(0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0x6b4e2b)
    );
    knob.position.set(0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#efe6c8';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6b4e2b';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#3f2e18';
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
      id: 'room302-exit-hallway3f',
      label: '返回 3F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(-2.78, 1.2, z),
      radius: 2.25,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = -Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🥋', '向功夫奶蛙抱拳辞行，回到 3F 公寓走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway3F', 'fromRoom302');
        }, 300);
      },
    });
  }

  /**
   * 东墙全面升级版：2.5m 宽落地双推拉海景玻璃阳台门（双轨道 + 胡桃木竖格门扇 + 原木长把手 + 落地沙滩视野）
   */
  _buildUpgradedSlidingBalconyDoor() {
    const x = 3.6;
    const zCenter = -0.1;

    // 落地门外开阔沙滩海景预展
    const beachTex = createBeachWindowTexture();
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: beachTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.95), this.windowSkyMat);
    sky.rotation.y = -Math.PI / 2;
    sky.position.set(x + 0.55, 1.42, zCenter);
    this.group.add(sky);

    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, zCenter);
    this.group.add(doorGroup);

    // 厚实深胡桃木门框 + 底部实木防滑门槛 + 顶部双轨道暗槽
    const woodFrame = 0x6b4e2b;
    const brassTrack = 0xd2ac62;
    const topLintel = createToonBox(0.26, 0.14, 2.66, woodFrame);
    topLintel.position.set(0, 2.55, 0);
    const botStep = createToonBox(0.32, 0.055, 2.66, woodFrame);
    botStep.position.set(-0.02, 0.0275, 0);
    const railGuide = createToonBox(0.08, 0.02, 2.48, brassTrack, {
      edges: false,
      castShadow: false,
    });
    railGuide.position.set(0, 0.062, 0);
    const northPost = createToonBox(0.26, 2.54, 0.12, woodFrame);
    northPost.position.set(0, 1.27, -1.27);
    const southPost = createToonBox(0.26, 2.54, 0.12, woodFrame);
    southPost.position.set(0, 1.27, 1.27);
    doorGroup.add(topLintel, botStep, railGuide, northPost, southPost);

    // 建造通透落地玻璃推拉门扇（带原木细边框、下方和风挡踢板、竖向长把手）
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0xe3f7ff,
      transparent: true,
      opacity: 0.2,
    });
    const makeSlidingLeaf = (side) => {
      // side = -1 (北扇), +1 (南扇)
      const leaf = new THREE.Group();
      leaf.position.set(side === -1 ? 0.03 : -0.04, 0, side * 0.61);

      const frameCol = 0x8b673c;
      const wLeaf = 1.24;
      const topRail = createToonBox(0.055, 0.09, wLeaf, frameCol);
      topRail.position.set(0, 2.43, 0);
      const botKick = createToonBox(0.055, 0.24, wLeaf, frameCol);
      botKick.position.set(0, 0.17, 0);
      const outerStile = createToonBox(0.055, 2.38, 0.08, frameCol);
      outerStile.position.set(0, 1.26, side * (wLeaf / 2 - 0.04));
      const innerStile = createToonBox(0.055, 2.38, 0.08, frameCol);
      innerStile.position.set(0, 1.26, -side * (wLeaf / 2 - 0.04));

      // 上部精致日系横棂装饰条（不遮海景视线）
      const upperTransom = createToonBox(0.04, 0.04, wLeaf - 0.14, frameCol, { edges: false });
      upperTransom.position.set(0, 2.04, 0);

      const glass = new THREE.Mesh(new THREE.PlaneGeometry(wLeaf - 0.14, 2.12), glassMat);
      glass.rotation.y = -Math.PI / 2;
      glass.position.set(0, 1.35, 0);

      // 温润黄铜 × 原木竖向长推拉把手
      const handle = createToonBox(0.075, 0.42, 0.04, brassTrack);
      handle.position.set(-0.055, 1.15, -side * (wLeaf / 2 - 0.12));

      leaf.add(topRail, botKick, outerStile, innerStile, upperTransom, glass, handle);
      return leaf;
    };

    this.balconyNorthDoor = makeSlidingLeaf(-1);
    this.balconySouthDoor = makeSlidingLeaf(1);
    doorGroup.add(this.balconyNorthDoor, this.balconySouthDoor);

    // 两侧轻盈亚麻米白窗帘（贴墙优雅垂落）
    [-1.4, 1.4].forEach((cz) => {
      const curtain = createToonBox(0.14, 2.66, 0.26, 0xfaf3e3, { castShadow: false });
      curtain.position.set(-0.14, 1.38, cz);
      doorGroup.add(curtain);
    });

    // 门前自然草编阳台脚垫
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#dff5ff';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6b4e2b';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#254e66';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏖️ 去 302 沙滩阳台', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.026, 0.72),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(-0.66, 0.013, 0);
    mat.rotation.y = -Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'room302-sliding-balcony-door',
      label: '拉开双开落地海景门，前往 302 沙滩阳台',
      object: doorGroup,
      position: new THREE.Vector3(2.8, 1.25, zCenter),
      radius: 2.5,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.balconyDoorOpen = 1;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏖️', '双手拉开落地海景阳台门，海风扑面而来...');
        setTimeout(() => {
          this.context.enterZone('balcony302', 'fromRoom');
        }, 340);
      },
    });
  }

  /**
   * 中央榻榻米练功席 + 北墙「武」字书法卷轴、双红金灯笼与兵器架
   */
  _buildDojoTatamiAndScroll() {
    // 1. 中央和风编织榻榻米练功席
    const tatamiTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#dfd99e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(135, 128, 72, 0.25)';
      ctx.lineWidth = 3;
      for (let y = 0; y < h; y += 10) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = '#48663e';
      ctx.lineWidth = 28;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.strokeStyle = '#d4aa4c';
      ctx.lineWidth = 4;
      ctx.strokeRect(30, 30, w - 60, h - 60);
    });
    const tatami = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 2.55),
      createToonMaterial(0xffffff, { map: tatamiTex })
    );
    tatami.rotation.x = -Math.PI / 2;
    tatami.position.set(0.05, 0.015, -0.3);
    tatami.receiveShadow = true;
    this.group.add(tatami);

    // 2. 北墙中央「武 · 奶蛙道馆」立轴挂画 + 两侧暖红纸灯笼
    const scrollGroup = new THREE.Group();
    scrollGroup.position.set(0.15, 1.98, -3.05);
    this.group.add(scrollGroup);

    const scrollTex = createCanvasTexture(320, 480, (ctx, w, h) => {
      ctx.fillStyle = '#f9f1dc';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#8b673c';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, w - 14, h - 14);
      ctx.fillStyle = '#241e18';
      ctx.font = 'bold 170px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('武', w / 2, h * 0.44);
      ctx.fillStyle = '#c94338';
      ctx.fillRect(w / 2 + 56, h * 0.68, 42, 42);
      ctx.fillStyle = '#fff9ec';
      ctx.font = 'bold 18px serif';
      ctx.fillText('奶蛙', w / 2 + 77, h * 0.68 + 21);
      ctx.fillStyle = '#5c4628';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('302 · 奶蛙功夫道馆', w / 2, h - 42);
    });
    const scrollPaper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 1.42),
      createToonMaterial(0xffffff, { map: scrollTex })
    );
    scrollPaper.position.z = 0.03;
    const topRoller = createToonBox(1.12, 0.06, 0.06, 0x5c4223);
    topRoller.position.set(0, 0.72, 0.02);
    const botRoller = createToonBox(1.12, 0.06, 0.06, 0x5c4223);
    botRoller.position.set(0, -0.72, 0.02);
    scrollGroup.add(scrollPaper, topRoller, botRoller);

    // 两侧暖光道馆红金纸灯笼
    [-1.18, 1.18].forEach((lx) => {
      const lg = new THREE.Group();
      lg.position.set(lx, 0.48, 0.22);
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 14, 12),
        createToonMaterial(0xe35c4b, { emissive: 0xd94b38, emissiveIntensity: 0.42 })
      );
      body.scale.set(0.95, 1.18, 0.95);
      addHullOutline(body, 1.07);
      const capT = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10),
        createToonMaterial(0x3a2c1c)
      );
      capT.position.y = 0.24;
      const capB = capT.clone();
      capB.position.y = -0.24;
      lg.add(body, capT, capB);
      scrollGroup.add(lg);
    });

    // 东北侧装饰练功棍架
    const rack = new THREE.Group();
    rack.position.set(2.15, 0, -2.55);
    this.group.add(rack);
    [-0.45, 0.45].forEach((rx) => {
      const post = createToonBox(0.08, 1.15, 0.12, 0x6b4e2b);
      post.position.set(rx, 0.575, 0);
      const foot = createToonBox(0.14, 0.08, 0.42, 0x6b4e2b);
      foot.position.set(rx, 0.04, 0);
      rack.add(post, foot);
    });
    [0.45, 0.88].forEach((sy, idx) => {
      const staff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 1.48, 10),
        createToonMaterial(idx === 0 ? 0xd9aa62 : 0x88c083)
      );
      staff.rotation.z = Math.PI / 2;
      staff.position.set(0, sy, 0.04);
      addHullOutline(staff, 1.08);
      rack.add(staff);
    });
    this._addCollider(1.4, 2.9, -2.95, -2.25);
  }

  /**
   * 核心角色：按参考图 1:1 打造的 3D「功夫十字手势奶蛙」
   * 特征：梨形奶蛋黄大身板 + 奶油麦色大圆肚 + 豆绿圆眼 + 宽马步双腿 +
   *       右臂竖直举掌贴面 + 左臂横向伸直交叉构成经典十字光线/咏春起手式！
   */
  _buildKungFuMilkFrog() {
    const root = new THREE.Group();
    root.position.set(0.05, 0, -0.35);
    root.rotation.y = -0.45;
    root.scale.setScalar(1.3);
    this.group.add(root);

    this.kungFuFrogPivot = new THREE.Group();
    root.add(this.kungFuFrogPivot);
    const pivot = this.kungFuFrogPivot;

    const yellowMat = createToonMaterial(0xfbd450);
    const bellyMat = createToonMaterial(0xeed4a0);
    const oliveMat = createToonMaterial(0x665526);
    const irisMat = createToonMaterial(0x8fc47a);
    const pupilMat = createToonMaterial(0x181512);
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // 1. 梨形圆润身躯 + 顶部圆头
    const lowerBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), yellowMat);
    lowerBody.scale.set(1.06, 1.02, 1.02);
    lowerBody.position.set(0, 0.56, 0);
    lowerBody.castShadow = true;
    addHullOutline(lowerBody, 1.04);

    const upperTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.295, 0.46, 18), yellowMat);
    upperTorso.position.set(0, 0.87, 0);
    upperTorso.castShadow = true;
    addHullOutline(upperTorso, 1.045);

    // 头部独立分组：保持双眼与小嘴 100% 严格对称，再整体微微转向出掌方向
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.09, 0);
    headGroup.rotation.y = -0.24;
    pivot.add(headGroup);

    const headDome = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14), yellowMat);
    headDome.scale.set(1.03, 0.96, 1.05);
    headDome.castShadow = true;
    addHullOutline(headDome, 1.045);

    // 呆萌平直小嘴（严格居中对称）
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), yellowMat);
    snout.scale.set(1.05, 0.46, 1.02);
    snout.position.set(0, -0.05, 0.142);
    const mouthLine = createToonBox(0.098, 0.012, 0.014, 0x523f18, {
      edges: false,
      castShadow: false,
    });
    mouthLine.position.set(0, -0.06, 0.194);

    headGroup.add(headDome, snout, mouthLine);
    pivot.add(lowerBody, upperTorso);

    // 2. 奶油麦色圆肚皮
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.255, 18, 14), bellyMat);
    belly.scale.set(0.96, 1.08, 0.58);
    belly.position.set(0, 0.6, 0.195);
    pivot.add(belly);

    // 3. 标志性豆绿大眼睛 + 黑瞳 + 高光（左右完全镜像对称贴合头部曲面）
    [-1, 1].forEach((side) => {
      const eyeG = new THREE.Group();
      eyeG.position.set(side * 0.092, 0.02, 0.128);
      eyeG.rotation.y = side * 0.46;

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.054, 14, 12), irisMat);
      iris.scale.set(1.0, 1.05, 0.45);
      addHullOutline(iris, 1.08);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.031, 10, 10), pupilMat);
      pupil.scale.set(1.0, 1.05, 0.45);
      pupil.position.set(0, -0.002, 0.021);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), glintMat);
      glint.position.set(-0.012, 0.014, 0.035);
      eyeG.add(iris, pupil, glint);
      headGroup.add(eyeG);
    });

    // 4. 宽阔霸气的功夫马步双腿 + 橄榄棕三趾扁鸭蹼脚
    const buildStanceLeg = ({ hipX, kneeX, kneeZ, footX, footZ, footYaw, legTiltZ }) => {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.072, 0.25, 12), yellowMat);
      thigh.position.set((hipX + kneeX) / 2, 0.34, kneeZ * 0.5);
      thigh.rotation.z = legTiltZ;
      thigh.castShadow = true;
      addHullOutline(thigh, 1.06);

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.048, 0.24, 12), yellowMat);
      calf.position.set((kneeX + footX) / 2, 0.15, kneeZ * 0.65);
      calf.rotation.z = legTiltZ * 0.45;
      calf.castShadow = true;
      addHullOutline(calf, 1.06);

      const footG = new THREE.Group();
      footG.position.set(footX, 0.032, footZ);
      footG.rotation.y = footYaw;

      const footPad = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), oliveMat);
      footPad.scale.set(1.12, 0.46, 1.48);
      addHullOutline(footPad, 1.08);
      footG.add(footPad);

      [-0.044, 0, 0.044].forEach((tx, idx) => {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), oliveMat);
        toe.scale.set(0.95, 0.72, 1.55);
        toe.position.set(tx, -0.004, 0.095 + (idx === 1 ? 0.014 : 0));
        footG.add(toe);
      });

      pivot.add(thigh, calf, footG);
    };

    // 右腿（画面左侧弓步微屈）
    buildStanceLeg({
      hipX: -0.18,
      kneeX: -0.32,
      kneeZ: 0.06,
      footX: -0.34,
      footZ: 0.09,
      footYaw: -0.68,
      legTiltZ: -0.45,
    });
    // 左腿（画面右侧大步后蹬支撑）
    buildStanceLeg({
      hipX: 0.18,
      kneeX: 0.32,
      kneeZ: -0.02,
      footX: 0.4,
      footZ: 0.02,
      footYaw: 0.32,
      legTiltZ: 0.56,
    });

    // 5. 标志性「竖掌 + 横掌」功夫十字起手式双臂！
    // (a) 右臂（画面左侧）：上臂略下伸，小臂笔直向上举起 + 橄榄棕竖立手刀掌
    const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.16, 6, 8), yellowMat);
    rUpper.position.set(-0.22, 0.84, 0.12);
    rUpper.rotation.set(0.45, 0, -0.15);
    addHullOutline(rUpper, 1.07);

    const rFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.18, 6, 8), yellowMat);
    rFore.position.set(-0.24, 0.94, 0.22);
    addHullOutline(rFore, 1.07);

    // 橄榄棕竖直立掌（四指并拢直指苍穹！）
    const rHand = new THREE.Group();
    rHand.position.set(-0.24, 1.07, 0.23);
    const rPalm = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), oliveMat);
    rPalm.scale.set(0.55, 1.25, 1.0);
    addHullOutline(rPalm, 1.08);
    rHand.add(rPalm);
    [-0.032, -0.011, 0.011, 0.032].forEach((fz, idx) => {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.068, 4, 6), oliveMat);
      f.position.set(0, 0.068 + (idx === 1 || idx === 2 ? 0.012 : 0), fz);
      rHand.add(f);
    });
    pivot.add(rUpper, rFore, rHand);

    // (b) 左臂（画面右侧横贯胸前）：笔直水平横伸，横掌贴在右肘前构成标准十字光线手势！
    const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.44, 6, 10), yellowMat);
    lArm.rotation.z = Math.PI / 2;
    lArm.rotation.y = 0.28;
    lArm.position.set(-0.02, 0.84, 0.27);
    lArm.castShadow = true;
    addHullOutline(lArm, 1.06);

    // 橄榄棕水平横掌（五指并拢指向左侧！）
    const lHand = new THREE.Group();
    lHand.position.set(-0.28, 0.84, 0.34);
    lHand.rotation.y = 0.28;
    const lPalm = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), oliveMat);
    lPalm.scale.set(1.28, 0.42, 0.95);
    addHullOutline(lPalm, 1.08);
    lHand.add(lPalm);
    [-0.032, -0.011, 0.011, 0.032].forEach((fz, idx) => {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.072, 4, 6), oliveMat);
      f.rotation.z = Math.PI / 2;
      f.position.set(-0.068 - (idx === 1 || idx === 2 ? 0.012 : 0), 0, fz);
      lHand.add(f);
    });
    pivot.add(lArm, lHand);

    // 6. 十字光线蓄力能量环（互动时爆发金绿光芒！）
    this.chiAuraGroup = new THREE.Group();
    this.chiAuraGroup.position.set(-0.24, 0.92, 0.3);
    this.chiAuraGroup.visible = false;
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.024, 8, 22),
      createToonMaterial(0xffe866, { emissive: 0xffd23f, emissiveIntensity: 1.0 })
    );
    ring1.rotation.y = Math.PI / 3;
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.018, 8, 22),
      createToonMaterial(0x98e67e, { emissive: 0x62d952, emissiveIntensity: 1.0 })
    );
    ring2.rotation.x = Math.PI / 2;
    const beamCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfffce0 })
    );
    this.chiAuraGroup.add(ring1, ring2, beamCore);
    pivot.add(this.chiAuraGroup);

    this._addCollider(-0.55, 0.65, -0.92, 0.25);

    this._registerInteractable({
      id: 'room302-kungfu-milkfrog',
      label: '与「功夫奶蛙」过招切磋 · 发射奶蛙十字光线 (+2🪙)',
      object: root,
      position: new THREE.Vector3(0.05, 0.95, -0.35),
      radius: 2.35,
      onInteract: () => {
        this.frogSparCount += 1;
        this.frogPowerTimer = 1.4;
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        const lines = [
          '哈！功夫奶蛙扎稳宽马步，双掌十字一合射出金绿「奶蛙斯派修姆光线」！+2🪙',
          '功夫奶蛙气沉圆肚皮，一招「奶蛙咏春起手式」帅翻全场，赠你 2 枚武馆金币！+2🪙',
          '宗师级功夫奶蛙对你抱拳致意：“少侠好身手，收下这份练功奖励！” +2🪙',
        ];
        this.context.showToast('🥋', lines[(this.frogSparCount - 1) % lines.length]);
      },
    });
  }

  /**
   * 西北角：传统实木咏春木人桩（可互动击打晃动 +1🪙）
   */
  _buildWingChunDummy() {
    const baseGroup = new THREE.Group();
    baseGroup.position.set(-2.38, 0, -2.18);
    this.group.add(baseGroup);

    const woodMat = createToonMaterial(0xc89552);
    const darkWoodMat = createToonMaterial(0x6b4e2b);

    // 十字实木底座
    const footA = createToonBox(0.86, 0.08, 0.2, 0x6b4e2b);
    footA.position.y = 0.04;
    const footB = createToonBox(0.2, 0.08, 0.86, 0x6b4e2b);
    footB.position.y = 0.04;
    baseGroup.add(footA, footB);

    this.dummyPivot = new THREE.Group();
    this.dummyPivot.position.y = 0.08;
    this.dummyPivot.rotation.y = 0.65;
    baseGroup.add(this.dummyPivot);

    // 主木桩身
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 1.56, 14), woodMat);
    trunk.position.y = 0.78;
    trunk.castShadow = true;
    addHullOutline(trunk, 1.05);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), darkWoodMat);
    cap.scale.set(1, 0.55, 1);
    cap.position.y = 1.56;
    this.dummyPivot.add(trunk, cap);

    // 上二下三木桩手
    [
      { x: -0.08, y: 1.26, ry: -0.22 },
      { x: 0.08, y: 1.2, ry: 0.22 },
      { x: 0, y: 0.96, ry: 0 },
    ].forEach((a) => {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.44, 8), darkWoodMat);
      peg.rotation.x = Math.PI / 2;
      peg.rotation.z = a.ry;
      peg.position.set(a.x, a.y, 0.26);
      this.dummyPivot.add(peg);
    });

    // 折角木桩脚
    const legA = createToonBox(0.08, 0.08, 0.34, 0x6b4e2b);
    legA.position.set(0, 0.56, 0.22);
    const legB = createToonBox(0.08, 0.38, 0.08, 0x6b4e2b);
    legB.position.set(0, 0.38, 0.38);
    legB.rotation.x = 0.28;
    this.dummyPivot.add(legA, legB);

    this._addCollider(-2.88, -1.88, -2.68, -1.68);

    this._registerInteractable({
      id: 'room302-wingchun-dummy',
      label: '打一套奶蛙咏春木人桩 (+1🪙)',
      object: baseGroup,
      position: new THREE.Vector3(-2.15, 1.0, -1.95),
      radius: 2.15,
      onInteract: () => {
        this.dummyHitCount += 1;
        this.dummyHitTimer = 0.9;
        this.context.soundFX.playPop();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast('🪵', '咚咚咚！一套行云流水的奶蛙咏春打完，功力大涨！+1🪙');
      },
    });
  }

  /**
   * 南侧：禅意矮茶几与蒲团 + 竹子盆栽 + 功夫奶蛙典藏挂画（./posters/kungfu-naiva.jpg）
   */
  _buildZenTeaCornerAndPortrait() {
    // 1. 西南角矮禅茶几 + 抹茶碗 + 两张豆绿蒲团
    const teaGroup = new THREE.Group();
    teaGroup.position.set(-1.35, 0, 2.32);
    this.group.add(teaGroup);

    const tableTop = createToonBox(1.18, 0.07, 0.68, 0x9b7242);
    tableTop.position.y = 0.32;
    teaGroup.add(tableTop);
    [
      [-0.48, -0.24],
      [0.48, -0.24],
      [-0.48, 0.24],
      [0.48, 0.24],
    ].forEach(([lx, lz]) => {
      const leg = createToonBox(0.07, 0.3, 0.07, 0x6b4e2b);
      leg.position.set(lx, 0.15, lz);
      teaGroup.add(leg);
    });

    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.06, 0.09, 12),
      createToonMaterial(0x88c083)
    );
    bowl.position.set(-0.18, 0.4, 0);
    const teapot = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 12, 10),
      createToonMaterial(0x4b4238)
    );
    teapot.scale.set(1.05, 0.82, 1.05);
    teapot.position.set(0.22, 0.42, -0.04);
    teaGroup.add(bowl, teapot);

    [-0.9, 0.9].forEach((cx) => {
      const cushion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.3, 0.1, 16),
        createToonMaterial(0x7cb86c)
      );
      cushion.position.set(cx, 0.05, 0);
      addHullOutline(cushion, 1.06);
      teaGroup.add(cushion);
    });
    this._addCollider(-2.25, -0.45, 1.9, 2.8);

    // 2. 南墙装裱《功夫奶蛙》典藏画像（./posters/kungfu-naiva.jpg，支持点击放大查看）
    const artGroup = new THREE.Group();
    artGroup.position.set(1.05, 1.76, 3.04);
    this.group.add(artGroup);

    const frame = createToonBox(0.96, 1.24, 0.06, 0x6b4e2b);
    const matBoard = createToonBox(0.84, 1.12, 0.014, 0xfffdf6, {
      edges: false,
      castShadow: false,
    });
    matBoard.position.z = -0.036;

    const tex = new THREE.TextureLoader().load('./posters/kungfu-naiva.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 1.0),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    art.rotation.y = Math.PI;
    art.position.z = -0.048;
    artGroup.add(frame, matBoard, art);

    this._registerInteractable({
      id: 'room302-kungfu-portrait',
      label: '欣赏《功夫奶蛙宗师》典藏海报',
      object: artGroup,
      position: new THREE.Vector3(1.05, 1.6, 2.2),
      radius: 2.35,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showModal(
          '🖼️ 302 典藏挂画 · 功夫奶蛙宗师',
          `<div style="text-align:center;">
             <img src="./posters/kungfu-naiva.jpg" alt="功夫奶蛙" style="width:100%;max-width:300px;border-radius:16px;border:3px solid #6b4e2b;display:block;margin:0 auto 12px;" />
             <p style="font-size:13px;color:#523e24;">宽马步扎根、竖掌横掌十字合一——这就是 302 奶蛙武馆的镇馆宗师，推开东侧落地海景门还能面朝大海练功！</p>
           </div>`
        );
      },
    });

    // 3. 东南角青竹盆栽
    const bamboo = new THREE.Group();
    bamboo.position.set(2.65, 0, 2.38);
    this.group.add(bamboo);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.2, 0.38, 12),
      createToonMaterial(0x52463a)
    );
    pot.position.y = 0.19;
    addHullOutline(pot, 1.06);
    bamboo.add(pot);
    const stalkMat = createToonMaterial(0x6eb85e);
    [
      { x: -0.06, z: -0.04, h: 1.45 },
      { x: 0.06, z: 0.04, h: 1.25 },
      { x: 0.01, z: -0.07, h: 1.62 },
    ].forEach((s) => {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, s.h, 8), stalkMat);
      stalk.position.set(s.x, 0.35 + s.h / 2, s.z);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), createToonMaterial(0x8cd96f));
      leaf.scale.set(1.5, 0.35, 0.7);
      leaf.position.set(s.x + 0.1, 0.35 + s.h - 0.15, s.z);
      bamboo.add(stalk, leaf);
    });
    this._addCollider(2.25, 3.05, 1.98, 2.78);
  }

  _buildDojoCeilingLamp() {
    const g = new THREE.Group();
    g.position.set(0, 3.48, 0);
    this.group.add(g);

    const frame = createToonBox(0.95, 0.18, 0.95, 0x6b4e2b);
    frame.position.y = -0.18;
    const diffuser = createToonBox(0.84, 0.14, 0.84, 0xfffbe6);
    diffuser.position.y = -0.22;
    g.add(frame, diffuser);

    this.roomLight = new THREE.PointLight(0xffecc4, 1.6, 12, 1.4);
    this.roomLight.position.set(0, 2.75, 0);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.5 : mode === 'dusk' ? 1.9 : 1.5;
    }
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x28385e);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xffb88c);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y +=
        (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    // 东墙落地双推拉玻璃门平滑向两侧滑开
    if (this.balconyNorthDoor && this.balconySouthDoor) {
      const targetNorthZ = this.balconyDoorOpen ? -1.16 : -0.61;
      const targetSouthZ = this.balconyDoorOpen ? 1.16 : 0.61;
      this.balconyNorthDoor.position.z +=
        (targetNorthZ - this.balconyNorthDoor.position.z) * Math.min(1, dt * 7);
      this.balconySouthDoor.position.z +=
        (targetSouthZ - this.balconySouthDoor.position.z) * Math.min(1, dt * 7);
    }

    // 功夫奶蛙稳健呼吸 & 互动蓄力爆发光线动画
    if (this.kungFuFrogPivot) {
      const breath = Math.sin(elapsed * 2.6) * 0.018;
      if (this.frogPowerTimer > 0) {
        this.frogPowerTimer = Math.max(0, this.frogPowerTimer - dt);
        const t = this.frogPowerTimer / 1.4;
        const hop = Math.sin(t * Math.PI * 2) * 0.12 * t;
        this.kungFuFrogPivot.position.y = Math.max(0, hop);
        this.kungFuFrogPivot.scale.set(1 + t * 0.05, 1 + t * 0.04, 1 + t * 0.05);
        if (this.chiAuraGroup) {
          this.chiAuraGroup.visible = true;
          this.chiAuraGroup.rotation.z = elapsed * 8;
          this.chiAuraGroup.rotation.y = elapsed * 5;
          this.chiAuraGroup.scale.setScalar(0.6 + Math.sin(t * Math.PI) * 0.85);
        }
      } else {
        this.kungFuFrogPivot.position.y = 0;
        this.kungFuFrogPivot.scale.set(1 - breath * 0.4, 1 + breath, 1 - breath * 0.4);
        if (this.chiAuraGroup) this.chiAuraGroup.visible = false;
      }
    }

    // 木人桩受击回弹晃动
    if (this.dummyPivot) {
      if (this.dummyHitTimer > 0) {
        this.dummyHitTimer = Math.max(0, this.dummyHitTimer - dt);
        const w = Math.sin(this.dummyHitTimer * Math.PI * 6) * 0.14 * this.dummyHitTimer;
        this.dummyPivot.rotation.z = w;
        this.dummyPivot.rotation.x = w * 0.6;
      } else {
        this.dummyPivot.rotation.z = 0;
        this.dummyPivot.rotation.x = 0;
      }
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
  }
}
