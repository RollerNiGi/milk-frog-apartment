import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createWoodFloorTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 19：305 奶蛙大学校长阳台（极简观景露台 + 霍格沃茨风格「奶蛙大学」校园微缩模型）
 */
export default class Balcony305Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Balcony305Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.22, maxX: 3.22, minZ: -1.62, maxZ: 1.52 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(0, 0, 1.05), yaw: Math.PI },
      fromRoom: { position: new THREE.Vector3(0, 0, 1.05), yaw: Math.PI },
    };

    this.clouds = [];
    this.pennants = [];
    this.magicSparks = [];
    this.windowMats = [];
    this.castleMagicLight = null;
    this.magicLit = true;
    this.inspectCount = 0;

    this.sunMesh = null;
    this.balconyLampLight = null;
  }

  build() {
    this._buildTerraceDeckAndRailing();
    this._buildBackWallAndReturnDoor();
    this._buildHogwartsMilkFrogModel();
    this._buildTelescopeAndBench();
    this._buildHighlandSkyline();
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

  _buildTerraceDeckAndRailing() {
    const W = 7.4;
    const D = 4.0;

    // 极简胡桃木 × 浅灰石砖露台地面
    const deckTex = createWoodFloorTexture('#d7c7ae', '#a69378');
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(W, 0.2, D),
      createToonMaterial(0xffffff, { map: deckTex })
    );
    deck.position.set(0, -0.1, 0);
    deck.receiveShadow = true;
    this.group.add(deck);

    // 北侧哑光炭黑细框栏杆 + 淡透安全玻璃护栏
    const ironCol = 0x2f2d2a;
    const topRail = createToonBox(W, 0.08, 0.1, ironCol);
    topRail.position.set(0, 1.08, -D / 2 + 0.08);
    const botRail = createToonBox(W, 0.08, 0.08, ironCol);
    botRail.position.set(0, 0.16, -D / 2 + 0.08);
    this.group.add(topRail, botRail);

    for (let x = -3.45; x <= 3.5; x += 0.69) {
      const post = createToonBox(0.05, 0.96, 0.05, ironCol, { edges: false });
      post.position.set(x, 0.62, -D / 2 + 0.08);
      this.group.add(post);
    }

    const railGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.2, 0.84),
      new THREE.MeshBasicMaterial({ color: 0xe2f3ff, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
    );
    railGlass.position.set(0, 0.62, -D / 2 + 0.08);
    this.group.add(railGlass);

    // 东西两侧极简哑白低矮侧墙（止于南外墙前缘，零墙角重叠）
    [-W / 2 + 0.08, W / 2 - 0.08].forEach((wx) => {
      const sideW = createToonBox(0.16, 1.24, D - 0.24, 0xf4f2ec, { castShadow: false });
      sideW.position.set(wx, 0.62, -0.06);
      this.group.add(sideW);
    });
  }

  _buildBackWallAndReturnDoor() {
    const zBack = 1.98;
    // 南侧校长室极简白外墙（门洞 x = -1.3 ~ +1.3 严格分段零重叠）
    const leftW = createToonBox(2.4, 3.3, 0.22, 0xfaf9f5, { edges: false, castShadow: false });
    leftW.position.set(-2.5, 1.65, zBack);
    const rightW = createToonBox(2.4, 3.3, 0.22, 0xfaf9f5, { edges: false, castShadow: false });
    rightW.position.set(2.5, 1.65, zBack);
    const topW = createToonBox(2.6, 0.82, 0.22, 0xfaf9f5, { edges: false, castShadow: false });
    topW.position.set(0, 2.89, zBack);
    this.group.add(leftW, rightW, topW);

    // 极简炭黑挑檐雨棚
    const canopy = createToonBox(7.5, 0.1, 1.5, 0x2f2d2a);
    canopy.position.set(0, 3.24, 1.32);
    canopy.rotation.x = 0.08;
    this.group.add(canopy);

    // 极简黄铜壁灯
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      createToonMaterial(0xfff5d6, { emissive: 0xffdf88, emissiveIntensity: 0.8 })
    );
    lamp.position.set(1.72, 2.2, 1.82);
    addHullOutline(lamp, 1.08);
    this.group.add(lamp);
    this.balconyLampLight = new THREE.PointLight(0xffe6b8, 1.25, 9, 1.4);
    this.balconyLampLight.position.set(1.72, 2.1, 1.45);
    this.group.add(this.balconyLampLight);

    // 极简细黑框双推拉返回门（带室内暖白背板 + 黄铜长拉手）
    const doorGroup = new THREE.Group();
    doorGroup.position.set(0, 0, 1.9);

    const frameL = createToonBox(0.1, 2.48, 0.16, 0x262421);
    frameL.position.set(-1.26, 1.24, 0);
    const frameR = createToonBox(0.1, 2.48, 0.16, 0x262421);
    frameR.position.set(1.26, 1.24, 0);
    const frameTop = createToonBox(2.62, 0.1, 0.16, 0x262421);
    frameTop.position.set(0, 2.48, 0);
    const threshold = createToonBox(2.6, 0.05, 0.22, 0x262421);
    threshold.position.set(0, 0.025, -0.02);

    const roomBack = new THREE.Mesh(
      new THREE.PlaneGeometry(2.42, 2.38),
      new THREE.MeshBasicMaterial({ color: 0xf7f5ee })
    );
    roomBack.rotation.y = Math.PI;
    roomBack.position.set(0, 1.22, 0.04);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 2.34),
      new THREE.MeshBasicMaterial({ color: 0xdcf4ff, transparent: true, opacity: 0.3 })
    );
    glass.rotation.y = Math.PI;
    glass.position.set(0, 1.22, -0.02);

    const midBar = createToonBox(0.06, 2.4, 0.06, 0x262421);
    midBar.position.set(0, 1.22, -0.03);
    const handleL = createToonBox(0.035, 0.38, 0.055, 0xd8b86a);
    handleL.position.set(-0.14, 1.12, -0.07);
    const handleR = createToonBox(0.035, 0.38, 0.055, 0xd8b86a);
    handleR.position.set(0.14, 1.12, -0.07);

    doorGroup.add(frameL, frameR, frameTop, threshold, roomBack, glass, midBar, handleL, handleR);
    this.group.add(doorGroup);

    this._registerInteractable({
      id: 'balcony305-return-room305',
      label: '回到 305 奶蛙大学校长室',
      object: doorGroup,
      position: new THREE.Vector3(0, 1.2, 1.38),
      radius: 2.25,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🎓', '回到 305 奶蛙大学校长室...');
        setTimeout(() => {
          this.context.enterZone('room305', 'fromBalcony');
        }, 280);
      },
    });
  }

  /**
   * 阳台 C 位：霍格沃茨风格「奶蛙大学」微缩建筑模型沙盘！
   * 包含：苏格兰高地岩崖与黑湖微缩基座 + 哥特大礼堂 + 主天文尖塔群 + 魔法拱桥与奶蛙钟楼 + 漂浮星光
   */
  _buildHogwartsMilkFrogModel() {
    const diorama = new THREE.Group();
    diorama.position.set(0, 0, -0.58);
    this.group.add(diorama);

    // 1. 极简美术馆风展台底座（宽 3.1m × 高 0.72m × 深 1.72m）
    const plinth = createToonBox(3.12, 0.7, 1.72, 0xfaf9f5);
    plinth.position.y = 0.35;
    const plinthBase = createToonBox(3.2, 0.08, 1.8, 0x2f2d2a);
    plinthBase.position.y = 0.04;
    const brassTrim = createToonBox(3.16, 0.045, 1.76, 0xd8b86a);
    brassTrim.position.y = 0.715;
    diorama.add(plinth, plinthBase, brassTrim);

    // 展台正面黄铜铭牌
    const plateTex = createCanvasTexture(512, 108, (ctx, w, h) => {
      ctx.fillStyle = '#262421';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d8b86a';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#f8df94';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏰 奶蛙大学 · 霍格沃茨风校园模型', w / 2, 38);
      ctx.fillStyle = '#d4ccb8';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('MILK FROG UNIVERSITY · SCHOOL OF RIBBITRY', w / 2, 78);
    });
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 0.32, 0.04),
      createToonMaterial(0xffffff, { map: plateTex })
    );
    plaque.position.set(0, 0.36, 0.875);
    addCartoonEdges(plaque);
    diorama.add(plaque);

    // 2. 沙盘地形：迷你黑湖 + 高地草坪 + 城堡悬崖岩基（y 基准 = 0.74）
    const baseY = 0.74;
    const terrain = new THREE.Group();
    terrain.position.y = baseY;
    diorama.add(terrain);

    // 蓝碧迷你黑湖水面底层
    const lake = createToonBox(2.96, 0.04, 1.56, 0x5aaad6, { edges: false });
    lake.position.y = 0.02;
    terrain.add(lake);

    // 高地绿茵山坡与悬崖岩石（撑起城堡主体）
    const rockMat = createToonMaterial(0x7c848c);
    const grassMat = createToonMaterial(0x76b368);
    const cliffMain = createToonBox(1.88, 0.24, 1.16, 0x7c848c);
    cliffMain.position.set(-0.32, 0.14, -0.08);
    const lawnMain = createToonBox(1.82, 0.06, 1.1, 0x76b368, { edges: false });
    lawnMain.position.set(-0.32, 0.28, -0.08);

    const cliffEast = createToonBox(0.84, 0.2, 0.96, 0x7c848c);
    cliffEast.position.set(0.98, 0.12, -0.06);
    const lawnEast = createToonBox(0.78, 0.05, 0.9, 0x76b368, { edges: false });
    lawnEast.position.set(0.98, 0.24, -0.06);
    terrain.add(cliffMain, lawnMain, cliffEast, lawnEast);

    // 几块自然点缀岩块与迷你黑湖小船
    [
      [-1.18, 0.12, 0.48, 0.18],
      [-0.65, 0.14, 0.56, 0.14],
      [0.42, 0.1, 0.46, 0.15],
    ].forEach(([rx, ry, rz, rr]) => {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 0), rockMat);
      r.scale.set(1.2, 0.75, 1.0);
      r.position.set(rx, ry, rz);
      terrain.add(r);
    });
    const tinyBoat = createToonBox(0.16, 0.04, 0.07, 0x6b4e2b, { edges: false });
    tinyBoat.position.set(0.1, 0.05, 0.62);
    tinyBoat.rotation.y = 0.25;
    terrain.add(tinyBoat);

    // 3. 霍格沃茨风「奶蛙大学」城堡建筑群！
    const stoneColor = 0xe8d5b0; // 经典暖沙岩古堡石色
    const stoneDarkColor = 0xd2be96;
    const roofMat = createToonMaterial(0x3a4a63); // 霍格沃茨经典深灰蓝尖顶瓦片
    const stoneMat = createToonMaterial(stoneColor);
    const goldMat = createToonMaterial(0xfbd450);

    // 发光城堡小窗材质（支持魔法夜景开关！）
    const glowWinMat = createToonMaterial(0xffe785, {
      emissive: 0xffc94d,
      emissiveIntensity: 0.95,
    });
    this.windowMats.push(glowWinMat);

    // 辅助函数：构建霍格沃茨标志性圆柱尖顶塔楼
    const addTower = ({ x, y, z, r, h, roofH, hasFlag = false, flagColor = 0xfbd450 }) => {
      const tg = new THREE.Group();
      tg.position.set(x, y, z);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, h, 14), stoneMat);
      shaft.position.y = h / 2;
      shaft.castShadow = true;
      addHullOutline(shaft, 1.045);

      // 塔顶石质檐口环
      const cornice = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 1.14, r * 1.06, 0.05, 14),
        createToonMaterial(stoneDarkColor)
      );
      cornice.position.y = h + 0.01;

      // 标志性高耸圆锥女巫帽尖顶
      const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.24, roofH, 14), roofMat);
      roof.position.y = h + roofH / 2 + 0.02;
      roof.castShadow = true;
      addHullOutline(roof, 1.045);

      // 塔身发光窄哥特小窗
      for (let k = 0; k < 3; k += 1) {
        const wy = h * (0.35 + k * 0.25);
        const wFront = new THREE.Mesh(new THREE.BoxGeometry(r * 0.34, 0.09, 0.04), glowWinMat);
        wFront.position.set(0, wy, r * 0.96);
        tg.add(wFront);
      }

      // 塔尖小旗帜（随风轻摆）
      if (hasFlag) {
        const mast = createToonBox(0.014, 0.18, 0.014, 0x3b352c, { edges: false });
        mast.position.y = h + roofH + 0.09;
        const flagPivot = new THREE.Group();
        flagPivot.position.set(0, h + roofH + 0.14, 0);
        const flag = createToonBox(0.14, 0.065, 0.012, flagColor, { edges: false });
        flag.position.x = 0.07;
        flagPivot.add(flag);
        flagPivot.userData.phase = x * 2 + z;
        this.pennants.push(flagPivot);
        tg.add(mast, flagPivot);
      }

      tg.add(shaft, cornice, roof);
      terrain.add(tg);
    };

    // (A) 左侧宏伟「奶蛙大礼堂」（The Great Hall：哥特尖顶屋脊 + 一排金色大落地窗 + 屋顶中央小尖塔）
    const hallY = 0.3;
    const greatHall = createToonBox(0.86, 0.44, 0.46, stoneColor);
    greatHall.position.set(-0.76, hallY + 0.22, 0.16);
    terrain.add(greatHall);

    // 礼堂人字陡坡深蓝屋顶（用三棱柱 CylinderGeometry(3) 构建）
    const hallRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 3), roofMat);
    hallRoof.rotation.z = Math.PI / 2;
    hallRoof.rotation.x = Math.PI / 6;
    hallRoof.scale.set(1.05, 1, 0.9);
    hallRoof.position.set(-0.76, hallY + 0.56, 0.16);
    addHullOutline(hallRoof, 1.04);
    terrain.add(hallRoof);

    // 大礼堂屋顶中央细尖塔（Fleche Spire）
    addTower({ x: -0.76, y: hallY + 0.64, z: 0.16, r: 0.045, h: 0.16, roofH: 0.22, hasFlag: true, flagColor: 0x88c083 });

    // 大礼堂正面 5 扇金色高窗
    for (let i = 0; i < 5; i += 1) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.03), glowWinMat);
      win.position.set(-1.06 + i * 0.15, hallY + 0.23, 0.395);
      terrain.add(win);
    }

    // (B) 中央最高主城堡：旋转楼梯大主塔 + 3 座簇拥附塔（霍格沃茨最具辨识度的经典天际线！）
    addTower({ x: -0.14, y: hallY, z: -0.12, r: 0.24, h: 0.92, roofH: 0.56, hasFlag: true, flagColor: 0xfbd450 });
    addTower({ x: -0.38, y: hallY + 0.18, z: -0.26, r: 0.11, h: 0.68, roofH: 0.36, hasFlag: false });
    addTower({ x: 0.12, y: hallY + 0.14, z: -0.24, r: 0.12, h: 0.72, roofH: 0.4, hasFlag: true, flagColor: 0x88c083 });
    addTower({ x: -0.26, y: hallY + 0.32, z: 0.12, r: 0.085, h: 0.48, roofH: 0.28, hasFlag: false });

    // 主城堡中庭石墙翼楼
    const mainWing = createToonBox(0.68, 0.52, 0.56, stoneDarkColor);
    mainWing.position.set(-0.22, hallY + 0.26, -0.14);
    terrain.add(mainWing);

    // (C) 最西端高耸「天文塔」与「猫头鹰塔」
    addTower({ x: -1.12, y: hallY, z: -0.24, r: 0.14, h: 0.86, roofH: 0.46, hasFlag: true, flagColor: 0xfbd450 });
    addTower({ x: -0.84, y: hallY, z: -0.44, r: 0.11, h: 0.58, roofH: 0.32, hasFlag: false });

    // (D) 横跨黑湖峡谷的「霍格沃茨石拱桥」（连接主楼与东侧钟楼学院）
    const bridgeDeck = createToonBox(0.62, 0.07, 0.2, stoneColor);
    bridgeDeck.position.set(0.46, 0.44, -0.05);
    terrain.add(bridgeDeck);
    [0.24, 0.46, 0.68].forEach((px) => {
      const pier = createToonBox(0.08, 0.38, 0.18, stoneDarkColor);
      pier.position.set(px, 0.24, -0.05);
      terrain.add(pier);
    });

    // (E) 东侧「奶蛙钟楼与四方中庭」（方塔 + 金色钟盘 + 四角尖顶）
    const clockY = 0.26;
    const clockBase = createToonBox(0.46, 0.56, 0.46, stoneColor);
    clockBase.position.set(0.96, clockY + 0.28, -0.06);
    const clockRoof = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.42, 4), roofMat);
    clockRoof.rotation.y = Math.PI / 4;
    clockRoof.position.set(0.96, clockY + 0.77, -0.06);
    addHullOutline(clockRoof, 1.045);

    // 金色钟面（带绿点呼应奶蛙大学！）
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14), goldMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0.96, clockY + 0.42, 0.18);
    const dialCenter = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 8),
      createToonMaterial(0x88c083)
    );
    dialCenter.position.set(0.96, clockY + 0.42, 0.2);
    terrain.add(clockBase, clockRoof, dial, dialCenter);

    addTower({ x: 1.24, y: clockY, z: -0.26, r: 0.09, h: 0.48, roofH: 0.28, hasFlag: true, flagColor: 0x88c083 });
    addTower({ x: 0.74, y: clockY, z: 0.22, r: 0.08, h: 0.38, roofH: 0.24, hasFlag: false });

    // (F) 城堡庭院入口的「迷你金色奶蛙校徽雕像」
    const frogStat = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), goldMat);
    frogStat.scale.set(0.9, 1.25, 0.9);
    frogStat.position.set(-0.22, hallY + 0.09, 0.32);
    addHullOutline(frogStat, 1.08);
    terrain.add(frogStat);

    // (G) 几棵高地迷你松树点缀城堡四周
    const pineMat = createToonMaterial(0x4b7f48);
    [
      [-1.15, 0.3, 0.08],
      [-0.52, 0.3, -0.52],
      [0.86, 0.26, -0.42],
      [1.24, 0.26, 0.24],
    ].forEach(([tx, ty, tz]) => {
      const pine = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 7), pineMat);
      pine.position.set(tx, ty + 0.12, tz);
      terrain.add(pine);
    });

    // (H) 环绕尖塔轻轻漂浮的 6 颗魔法金色微光粒子（呼应霍格沃茨魔幻感！）
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfff3a8 });
    for (let i = 0; i < 6; i += 1) {
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), sparkMat);
      spark.userData.angle = (i / 6) * Math.PI * 2;
      spark.userData.radius = 0.45 + (i % 3) * 0.34;
      spark.userData.baseY = 1.15 + (i % 2) * 0.38;
      spark.userData.speed = 0.55 + (i % 3) * 0.18;
      terrain.add(spark);
      this.magicSparks.push(spark);
    }

    this.castleMagicLight = new THREE.PointLight(0xffd875, 1.15, 4.5, 1.6);
    this.castleMagicLight.position.set(0, 1.85, -0.3);
    diorama.add(this.castleMagicLight);

    this._addCollider(-1.66, 1.66, -1.5, 0.36);

    this._registerInteractable({
      id: 'balcony305-hogwarts-model',
      label: '欣赏「奶蛙大学·霍格沃茨风校园模型」（切换魔法灯光 +2🪙）',
      object: diorama,
      position: new THREE.Vector3(0, 1.25, -0.1),
      radius: 2.55,
      onInteract: () => {
        this.inspectCount += 1;
        this.magicLit = !this.magicLit;
        this.windowMats.forEach((m) => {
          m.emissiveIntensity = this.magicLit ? 0.95 : 0.08;
        });
        if (this.castleMagicLight) {
          this.castleMagicLight.intensity = this.magicLit ? 1.15 : 0;
        }
        this.magicSparks.forEach((s) => {
          s.visible = this.magicLit;
        });
        this.context.soundFX.playChime();
        if (this.inspectCount === 1 && typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        const msg = this.magicLit
          ? this.inspectCount === 1
            ? '点亮奶蛙大学霍格沃茨城堡魔法烛光！大礼堂、天文塔与奶蛙钟楼熠熠生辉~ +2🪙'
            : '点亮奶蛙大学城堡魔法灯光，四大学院尖塔星光闪耀~ ✨'
          : '已切换为白日建筑沙盘模式，细品奶蛙大学哥特尖顶与石拱桥结构~';
        this.context.showToast('🏰', msg);
      },
    });
  }

  /**
   * 东侧黄铜天文望远镜 + 西侧极简石木观景凳
   */
  _buildTelescopeAndBench() {
    // 东侧天文望远镜
    const scope = new THREE.Group();
    scope.position.set(2.58, 0, -0.95);
    this.group.add(scope);

    const tripodMat = createToonMaterial(0x2f2d2a);
    [0, 2.1, 4.2].forEach((a) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 1.12, 6), tripodMat);
      leg.position.set(Math.cos(a) * 0.18, 0.54, Math.sin(a) * 0.18);
      leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
      scope.add(leg);
    });
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.048, 0.82, 12),
      createToonMaterial(0xd8b86a)
    );
    tube.rotation.x = Math.PI / 2 + 0.28;
    tube.position.set(0, 1.16, -0.06);
    addHullOutline(tube, 1.07);
    scope.add(tube);
    this._addCollider(2.15, 3.0, -1.4, -0.52);

    this._registerInteractable({
      id: 'balcony305-telescope',
      label: '透过校长天文望远镜眺望远山与星海',
      object: scope,
      position: new THREE.Vector3(2.4, 1.1, -0.75),
      radius: 1.95,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showToast('🔭', '望远镜里隐约可见远山云雾中的奶蛙大学主校区尖顶，猫头鹰正叼着录取通知书飞来~');
      },
    });

    // 西侧极简观景木凳
    const bench = new THREE.Group();
    bench.position.set(-2.55, 0, -0.45);
    const seat = createToonBox(0.56, 0.08, 1.38, 0x5c4632);
    seat.position.y = 0.44;
    const l1 = createToonBox(0.46, 0.42, 0.07, 0x2f2d2a);
    l1.position.set(0, 0.21, -0.52);
    const l2 = createToonBox(0.46, 0.42, 0.07, 0x2f2d2a);
    l2.position.set(0, 0.21, 0.52);
    bench.add(seat, l1, l2);
    this.group.add(bench);
    this._addCollider(-2.95, -2.15, -1.2, 0.3);
  }

  /**
   * 远景高地群山剪影、太阳与飘浮云朵（呼应霍格沃茨高地氛围）
   */
  _buildHighlandSkyline() {
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff0a8 })
    );
    this.sunMesh.position.set(7.5, 7.2, -16);
    this.group.add(this.sunMesh);

    // 远景苏格兰高地层峦山峰
    const hills = [
      { x: -11, r: 5.5, h: 6.2, z: -15, c: 0x8eb89b },
      { x: -3.5, r: 6.5, h: 7.4, z: -17, c: 0x7da692 },
      { x: 5.2, r: 6.0, h: 6.6, z: -16, c: 0x86b29a },
      { x: 12.5, r: 5.2, h: 5.8, z: -15, c: 0x95bfa4 },
    ];
    hills.forEach((m) => {
      const peak = new THREE.Mesh(
        new THREE.ConeGeometry(m.r, m.h, 7),
        createToonMaterial(m.c)
      );
      peak.position.set(m.x, m.h / 2 - 2.6, m.z);
      this.group.add(peak);
    });

    // 飘浮卡通白云
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 4; i += 1) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), cloudMat);
      s2.position.set(-0.52, -0.1, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), cloudMat);
      s3.position.set(0.54, -0.08, 0);
      cg.add(s1, s2, s3);
      cg.position.set(-8.5 + i * 5.6, 5.2 + (i % 2) * 1.1, -12.5 - (i % 2) * 2.2);
      cg.userData.baseX = cg.position.x;
      cg.userData.speed = 0.16 + i * 0.04;
      this.group.add(cg);
      this.clouds.push(cg);
    }
  }

  applyTimeOfDay(mode) {
    if (this.sunMesh) {
      if (mode === 'night') this.sunMesh.material.color.setHex(0xfff8d6);
      else if (mode === 'dusk') this.sunMesh.material.color.setHex(0xff9b63);
      else this.sunMesh.material.color.setHex(0xfff0a8);
    }
    if (this.balconyLampLight) {
      this.balconyLampLight.intensity = mode === 'night' ? 2.2 : mode === 'dusk' ? 1.55 : 0.85;
    }
  }

  update(dt, elapsed) {
    this.clouds.forEach((c) => {
      c.position.x = c.userData.baseX + Math.sin(elapsed * c.userData.speed) * 1.1;
    });

    this.pennants.forEach((p) => {
      p.rotation.y = Math.sin(elapsed * 3.2 + p.userData.phase) * 0.28;
    });

    if (this.magicLit) {
      this.magicSparks.forEach((s) => {
        const a = s.userData.angle + elapsed * s.userData.speed;
        s.position.set(
          Math.cos(a) * s.userData.radius - 0.1,
          s.userData.baseY + Math.sin(elapsed * 2.4 + s.userData.angle) * 0.1,
          Math.sin(a) * s.userData.radius * 0.55 - 0.06
        );
        s.rotation.y = elapsed * 2.5;
      });
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.clouds = [];
    this.pennants = [];
    this.magicSparks = [];
    this.windowMats = [];
  }
}
