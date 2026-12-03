import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addHullOutline,
  createWoodFloorTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 3：201 阳光小阳台（从我的房间推拉门按需加载进入）
 */
export default class BalconyZone {
  constructor(context, options = {}) {
    this.context = context;
    this.opts = Object.assign(
      {
        returnZone: 'myRoom',
        returnLabel: '回到 201 作者的房间',
        returnToast: '🛏️ 回到 201 作者的房间...',
        returnEmoji: '🛏️',
        view: 'town', // 'town' | 'beach'
      },
      options
    );
    this.group = new THREE.Group();
    this.group.name = 'BalconyZone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -2.62, maxX: 2.62, minZ: -1.15, maxZ: 1.15 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(0, 0, -0.2), yaw: Math.PI },
      fromRoom: { position: new THREE.Vector3(0, 0, -0.2), yaw: Math.PI },
    };

    this.clouds = [];
    this.laundryItems = [];
    this.flowerHeads = [];
    this.flowerGrowth = 1.0;
    this.sunMesh = null;
    this.balconyLampLight = null;
    this.surfWave = null;
    this.sailBoat = null;
    this.palmCrowns = [];
  }

  build() {
    this._buildDeckAndRailing();
    this._buildBackWallAndRoomDoor();
    this._buildFlowerPlanters();
    this._buildCafeSet();
    this._buildClothesline();
    this._buildOutdoorSkyline();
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

  _buildDeckAndRailing() {
    // 户外暖麦木地板
    const deckTex = createWoodFloorTexture('#e0be78', '#9c7c3e');
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 0.2, 3.2),
      createToonMaterial(0xffffff, { map: deckTex })
    );
    deck.position.set(0, -0.1, 0);
    deck.receiveShadow = true;
    this.group.add(deck);

    // 三面卡通栏杆（奶白横梁 + 奶蛋黄立柱）
    const railColor = 0xfff8e2;
    const topRailN = createToonBox(6.0, 0.09, 0.12, railColor);
    topRailN.position.set(0, 1.06, -1.52);
    const botRailN = createToonBox(6.0, 0.08, 0.1, railColor);
    botRailN.position.set(0, 0.18, -1.52);
    this.group.add(topRailN, botRailN);

    for (let x = -2.85; x <= 2.9; x += 0.38) {
      const post = createToonBox(0.055, 0.92, 0.055, 0xf7cf52, { edges: false });
      post.position.set(x, 0.62, -1.52);
      this.group.add(post);
    }

    // 侧墙（奶油麦色，止于后墙前缘避免墙角重叠）
    [-2.96, 2.96].forEach((wx) => {
      const sideWall = createToonBox(0.16, 1.2, 2.94, 0xf4e2b8, { castShadow: false });
      sideWall.position.set(wx, 0.6, 0);
      this.group.add(sideWall);
    });
  }

  _buildBackWallAndRoomDoor() {
    // 南侧公寓外墙（奶蛋黄，门洞 x = -1.2 ~ +1.2 严格分段零重叠）
    const leftW = createToonBox(1.84, 3.2, 0.22, 0xfbe599, { edges: false, castShadow: false });
    leftW.position.set(-2.12, 1.6, 1.58);
    const rightW = createToonBox(1.84, 3.2, 0.22, 0xfbe599, { edges: false, castShadow: false });
    rightW.position.set(2.12, 1.6, 1.58);
    const topW = createToonBox(2.4, 0.8, 0.22, 0xfbe599, { edges: false, castShadow: false });
    topW.position.set(0, 2.8, 1.58);
    this.group.add(leftW, rightW, topW);

    // 遮雨棚（奶蛋黄）
    const awning = createToonBox(6.1, 0.12, 1.45, 0xfbd450);
    awning.position.set(0, 3.12, 0.95);
    awning.rotation.x = 0.14;
    this.group.add(awning);

    // 阳台暖光壁灯
    const wallLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 10),
      createToonMaterial(0xfff3b0, { emissive: 0xffcf6e, emissiveIntensity: 0.7 })
    );
    wallLamp.position.set(1.52, 2.15, 1.42);
    addHullOutline(wallLamp, 1.08);
    this.group.add(wallLamp);
    this.balconyLampLight = new THREE.PointLight(0xffd79a, 1.1, 7, 1.5);
    this.balconyLampLight.position.set(1.52, 2.0, 1.15);
    this.group.add(this.balconyLampLight);

    // 返回室内的升级版落地双推拉玻璃门（带室内暖光背板、上下轨道、门扇边框与双拉手）
    const doorGroup = new THREE.Group();
    doorGroup.position.set(0, 0, 1.52);

    const frameL = createToonBox(0.12, 2.42, 0.18, 0x8b673c);
    frameL.position.set(-1.18, 1.21, 0);
    const frameR = createToonBox(0.12, 2.42, 0.18, 0x8b673c);
    frameR.position.set(1.18, 1.21, 0);
    const frameTop = createToonBox(2.48, 0.12, 0.18, 0x8b673c);
    frameTop.position.set(0, 2.4, 0);
    const threshold = createToonBox(2.44, 0.06, 0.24, 0x8b673c);
    threshold.position.set(0, 0.03, -0.02);

    // 室内暖光背板（防止透过半透明玻璃看到后方天空穿帮）
    const roomBack = new THREE.Mesh(
      new THREE.PlaneGeometry(2.24, 2.32),
      new THREE.MeshBasicMaterial({ color: 0xfff3d4 })
    );
    roomBack.rotation.y = Math.PI;
    roomBack.position.set(0, 1.2, 0.04);

    // 半透玻璃门面 + 干净双扇中竖框 + 底部踢脚框 + 双黄铜竖把手
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.22, 2.26),
      new THREE.MeshBasicMaterial({ color: 0xdff5ff, transparent: true, opacity: 0.34 })
    );
    glass.rotation.y = Math.PI;
    glass.position.set(0, 1.2, -0.02);

    const midBar = createToonBox(0.08, 2.34, 0.08, 0xfff8eb);
    midBar.position.set(0, 1.2, -0.03);
    const botRail = createToonBox(2.26, 0.16, 0.07, 0xfff8eb);
    botRail.position.set(0, 0.12, -0.03);
    const topRail = createToonBox(2.26, 0.08, 0.07, 0xfff8eb);
    topRail.position.set(0, 2.3, -0.03);

    const handleL = createToonBox(0.04, 0.36, 0.06, 0xd9b264);
    handleL.position.set(-0.14, 1.12, -0.07);
    const handleR = createToonBox(0.04, 0.36, 0.06, 0xd9b264);
    handleR.position.set(0.14, 1.12, -0.07);

    doorGroup.add(
      frameL,
      frameR,
      frameTop,
      threshold,
      roomBack,
      glass,
      midBar,
      botRail,
      topRail,
      handleL,
      handleR
    );
    this.group.add(doorGroup);

    this._registerInteractable({
      id: 'balcony-back-room',
      label: this.opts.returnLabel,
      object: doorGroup,
      position: new THREE.Vector3(0, 1.2, 1.05),
      radius: 2.1,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.context.soundFX.playDoorOpen();
        this.context.showToast(this.opts.returnEmoji, this.opts.returnToast);
        setTimeout(() => {
          this.context.enterZone(this.opts.returnZone, 'fromBalcony');
        }, 280);
      },
    });
  }

  /**
   * 可浇水的阳台卡通花箱
   */
  _buildFlowerPlanters() {
    const planterGroup = new THREE.Group();
    planterGroup.position.set(-1.55, 0, -1.12);
    this.group.add(planterGroup);

    const box = createToonBox(1.85, 0.42, 0.52, 0x7b6430);
    box.position.y = 0.21;
    const soil = createToonBox(1.75, 0.08, 0.44, 0x54441f, { edges: false });
    soil.position.y = 0.41;
    planterGroup.add(box, soil);

    const flowerColors = [0xfbd450, 0xfff5cc, 0x88c083, 0xf3b83f, 0xedd39e];
    for (let i = 0; i < 5; i++) {
      const fx = -0.68 + i * 0.34;
      const stem = createToonBox(0.05, 0.42, 0.05, 0x52b868, { edges: false });
      stem.position.set(fx, 0.62, 0);
      planterGroup.add(stem);

      const head = new THREE.Group();
      head.position.set(fx, 0.86, 0);
      const center = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        createToonMaterial(flowerColors[i])
      );
      addHullOutline(center, 1.08);
      head.add(center);

      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(
          new THREE.SphereGeometry(0.075, 8, 8),
          createToonMaterial(flowerColors[(i + 1) % flowerColors.length])
        );
        petal.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.05, Math.sin(a) * 0.11);
        head.add(petal);
      }
      head.userData.baseY = 0.86;
      head.userData.offset = i * 1.1;
      planterGroup.add(head);
      this.flowerHeads.push(head);
    }

    // 旁边可爱小洒水壶
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.24, 10),
      createToonMaterial(0x7cc8f5)
    );
    can.position.set(1.15, 0.12, 0.12);
    addHullOutline(can, 1.07);
    planterGroup.add(can);

    this._addCollider(-2.55, -0.55, -1.5, -0.78);

    this._registerInteractable({
      id: 'balcony-flowers',
      label: '给阳台花盆浇水',
      object: planterGroup,
      position: new THREE.Vector3(-1.55, 0.8, -0.75),
      radius: 2.1,
      onInteract: () => {
        this.flowerGrowth = Math.min(1.42, this.flowerGrowth + 0.14);
        this.context.soundFX.playChime();
        this.context.showToast('💧', '哗啦啦~ 给小花浇了水，花朵开得更茂盛啦！🌸');
      },
    });
  }

  /**
   * 阳台下午茶小桌椅
   */
  _buildCafeSet() {
    const set = new THREE.Group();
    set.position.set(1.75, 0, -0.35);
    this.group.add(set);

    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.07, 16),
      createToonMaterial(0xfff5e0)
    );
    top.position.y = 0.72;
    top.castShadow = true;
    addHullOutline(top, 1.05);
    const pole = createToonBox(0.08, 0.7, 0.08, 0x89c79b, { edges: false });
    pole.position.y = 0.36;
    set.add(top, pole);

    // 柠檬茶壶
    const pitcher = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 0.24, 12),
      createToonMaterial(0xffe066)
    );
    pitcher.position.set(0, 0.88, 0);
    addHullOutline(pitcher, 1.08);
    set.add(pitcher);

    // 折叠小椅子（豆绿点缀）
    const chair = createToonBox(0.44, 0.44, 0.44, 0x88c083);
    chair.position.set(0.65, 0.22, 0.25);
    set.add(chair);

    this._addCollider(1.2, 2.55, -0.9, 0.45);

    this._registerInteractable({
      id: 'balcony-tea',
      label: '喝一口冰镇蜂蜜柠檬茶',
      object: set,
      position: new THREE.Vector3(1.55, 0.9, -0.3),
      radius: 1.9,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showToast('🍋', '吹着微风喝一口冰柠檬茶，这就是奶蛙小区的慢生活呀~');
      },
    });
  }

  /**
   * 随风轻轻摇曳的晾衣绳
   */
  _buildClothesline() {
    const line = createToonBox(5.6, 0.025, 0.025, 0x4f433b, { edges: false });
    line.position.set(0, 2.55, -0.45);
    this.group.add(line);

    const items = [
      { x: -1.7, w: 0.45, h: 0.56, color: 0xfbd450 },
      { x: -0.85, w: 0.36, h: 0.48, color: 0xedd39e },
      { x: 1.55, w: 0.42, h: 0.52, color: 0x88c083 },
    ];
    items.forEach((it, idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(it.x, 2.55, -0.45);
      const cloth = createToonBox(it.w, it.h, 0.05, it.color);
      cloth.position.y = -it.h / 2 - 0.04;
      pivot.add(cloth);
      pivot.userData.phase = idx * 1.4;
      this.group.add(pivot);
      this.laundryItems.push(pivot);
    });
  }

  /**
   * 远处卡通小镇剪影、飘浮云朵与太阳
   */
  _buildOutdoorSkyline() {
    // 太阳 / 月亮
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 16, 14),
      new THREE.MeshBasicMaterial({ color: 0xffe478 })
    );
    this.sunMesh.position.set(4.5, 5.2, -16);
    this.group.add(this.sunMesh);

    // 蓬松卡通云朵
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 5; i++) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 8), cloudMat);
      s2.position.set(-0.82, -0.14, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.76, 10, 8), cloudMat);
      s3.position.set(0.84, -0.12, 0);
      cg.add(s1, s2, s3);
      cg.position.set(-8 + i * 4.2, 3.6 + (i % 2) * 1.1, -13 - (i % 3) * 2.2);
      cg.userData.baseX = cg.position.x;
      cg.userData.speed = 0.22 + i * 0.05;
      this.group.add(cg);
      this.clouds.push(cg);
    }

    if (this.opts.view === 'beach') {
      this._buildBeachVista();
      return;
    }

    // 远处马卡龙色奶蛙小区邻居楼房
    const bColors = [0xffd8be, 0xc9ebd0, 0xd4ecff, 0xffe0e9, 0xfff1b8];
    for (let i = 0; i < 7; i++) {
      const bh = 4.2 + (i % 3) * 1.8;
      const bldg = createToonBox(2.4, bh, 2.2, bColors[i % bColors.length], { castShadow: false });
      bldg.position.set(-9.5 + i * 3.1, bh / 2 - 4.2, -11.5 - (i % 2) * 2.5);
      this.group.add(bldg);
    }
  }

  /**
   * 208 专属海景视野：金色沙滩、动态白浪海面、椰子树、遮阳伞与海上小帆船
   */
  _buildBeachVista() {
    // 1. 宽广金色沙滩
    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 14),
      createToonMaterial(0xf7df99)
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, -2.35, -8.5);
    this.group.add(sand);

    // 2. 碧蓝清透海面 + 动态起伏白色海浪边
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(58, 34),
      createToonMaterial(0x42bae0)
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -2.42, -26.5);
    this.group.add(ocean);

    this.surfWave = new THREE.Mesh(
      new THREE.PlaneGeometry(48, 1.5),
      new THREE.MeshBasicMaterial({ color: 0xeafcff, transparent: true, opacity: 0.88 })
    );
    this.surfWave.rotation.x = -Math.PI / 2;
    this.surfWave.position.set(0, -2.3, -14.8);
    this.group.add(this.surfWave);

    // 3. 沙滩两棵摇曳卡通椰子树
    [
      { x: -5.4, z: -7.8, rot: 0.14 },
      { x: 5.8, z: -9.0, rot: -0.16 },
    ].forEach((p, idx) => {
      const palm = new THREE.Group();
      palm.position.set(p.x, -2.35, p.z);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.3, 4.6, 10),
        createToonMaterial(0xa47449)
      );
      trunk.position.y = 2.2;
      trunk.rotation.z = p.rot;
      addHullOutline(trunk, 1.05);
      palm.add(trunk);

      const crown = new THREE.Group();
      crown.position.set(-Math.sin(p.rot) * 4.3, 4.35, 0);
      crown.userData.phase = idx * 1.6;
      const leafMat = createToonMaterial(0x6ebd72);
      for (let i = 0; i < 6; i += 1) {
        const ang = (i / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), leafMat);
        frond.scale.set(2.3, 0.25, 0.72);
        frond.position.set(Math.cos(ang) * 0.95, 0.05, Math.sin(ang) * 0.95);
        frond.rotation.y = -ang;
        frond.rotation.z = -0.32;
        crown.add(frond);
      }
      // 三颗小椰子
      const cocoMat = createToonMaterial(0x6b4a26);
      [-0.18, 0, 0.18].forEach((cx) => {
        const coco = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), cocoMat);
        coco.position.set(cx, -0.18, 0.14);
        crown.add(coco);
      });
      palm.add(crown);
      this.palmCrowns.push(crown);
      this.group.add(palm);
    });

    // 4. 沙滩遮阳伞、沙滩巾与彩色沙滩球
    [
      { x: -1.8, z: -8.6, color: 0xfbd450, towel: 0x88c083 },
      { x: 2.6, z: -9.8, color: 0xff8c78, towel: 0x9cd8f5 },
    ].forEach((u) => {
      const umb = new THREE.Group();
      umb.position.set(u.x, -2.35, u.z);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8),
        createToonMaterial(0xfff5d6)
      );
      pole.position.y = 1.1;
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.35, 0.58, 12),
        createToonMaterial(u.color)
      );
      canopy.position.y = 2.25;
      addHullOutline(canopy, 1.04);
      const towel = createToonBox(1.5, 0.04, 0.85, u.towel, { edges: false, castShadow: false });
      towel.position.set(0.35, 0.03, 0.45);
      umb.add(pole, canopy, towel);
      this.group.add(umb);
    });

    // 沙滩上的圆圆小沙滩球 + 迷你沙堡
    const beachBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      createToonMaterial(0xff7d6b)
    );
    beachBall.position.set(0.55, -2.02, -7.8);
    addHullOutline(beachBall, 1.06);
    this.group.add(beachBall);

    // 5. 远处海面悠闲漂浮的小白帆船
    const boat = new THREE.Group();
    boat.position.set(-1.5, -2.2, -19.5);
    const hull = createToonBox(1.8, 0.42, 0.72, 0xe89c5a, { castShadow: false });
    const mast = createToonBox(0.08, 2.0, 0.08, 0x6e5a28, { edges: false, castShadow: false });
    mast.position.y = 1.05;
    const sail = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 1.65, 3),
      createToonMaterial(0xfffdf6)
    );
    sail.scale.set(0.95, 1, 0.16);
    sail.position.set(0.28, 1.18, 0);
    boat.add(hull, mast, sail);
    this.group.add(boat);
    this.sailBoat = boat;
  }

  applyTimeOfDay(mode) {
    if (this.sunMesh) {
      if (mode === 'night') {
        this.sunMesh.material.color.setHex(0xfff6c2);
      } else if (mode === 'dusk') {
        this.sunMesh.material.color.setHex(0xff7f50);
      } else {
        this.sunMesh.material.color.setHex(0xffe478);
      }
    }
    if (this.balconyLampLight) {
      this.balconyLampLight.intensity = mode === 'night' ? 2.4 : mode === 'dusk' ? 1.5 : 0.7;
    }
  }

  update(dt, elapsed) {
    this.clouds.forEach((c) => {
      c.position.x = c.userData.baseX + Math.sin(elapsed * c.userData.speed) * 1.2;
    });

    this.laundryItems.forEach((l) => {
      l.rotation.x = Math.sin(elapsed * 2.0 + l.userData.phase) * 0.14;
      l.rotation.z = Math.cos(elapsed * 1.5 + l.userData.phase) * 0.05;
    });

    this.flowerHeads.forEach((h) => {
      const targetScale = this.flowerGrowth;
      h.scale.x += (targetScale - h.scale.x) * Math.min(1, dt * 6);
      h.scale.y += (targetScale - h.scale.y) * Math.min(1, dt * 6);
      h.scale.z += (targetScale - h.scale.z) * Math.min(1, dt * 6);
      h.rotation.z = Math.sin(elapsed * 2.2 + h.userData.offset) * 0.08;
    });
    if (this.surfWave) {
      this.surfWave.position.z = -14.8 + Math.sin(elapsed * 1.5) * 0.55;
    }
    if (this.sailBoat) {
      this.sailBoat.position.x = -1.5 + Math.sin(elapsed * 0.25) * 2.2;
      this.sailBoat.rotation.z = Math.sin(elapsed * 1.4) * 0.06;
    }
    this.palmCrowns.forEach((c) => {
      c.rotation.z = Math.sin(elapsed * 1.3 + c.userData.phase) * 0.06;
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.clouds = [];
    this.laundryItems = [];
    this.flowerHeads = [];
    this.palmCrowns = [];
  }
}
