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
 * 区域 21：奶蛙小区室外广场 · 阳光沙滩（由 1F 大厅北侧室外主大门直通）
 * - 南侧：奶蛙小区 4 层卡通公寓主楼外立面与双开玻璃主大门（可返回 1F 大厅）
 * - 中段：绿茵草坪、石板花园步道、海滨冰饮小卖部（+1🪙）与花园路灯
 * - 北侧：金色阳光沙滩、木栈道、椰子树、遮阳伞躺椅、沙滩城堡（+2🪙）、动态海浪与海上小帆船
 */
export default class OutdoorBeachZone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'OutdoorBeachZone';
    this.colliders = [];
    this.interactables = [];

    // 宽敞户外漫步边界（南侧公寓门口 z = +9.0 一路走到北侧海边浪花 z = -11.4）
    this.bounds = { minX: -12.4, maxX: 12.4, minZ: -11.4, maxZ: 9.0 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(0, 0, 7.6), yaw: Math.PI },
      fromLobby: { position: new THREE.Vector3(0, 0, 7.6), yaw: Math.PI },
    };

    this.gateLeft = null;
    this.gateRight = null;
    this.gateOpen = 0;

    this.clouds = [];
    this.palmCrowns = [];
    this.surfWave = null;
    this.sailBoat = null;
    this.sunMesh = null;
    this.lampLights = [];
    this.lampBulbMats = [];

    this.drinkCount = 0;
    this.castleCount = 0;
  }

  build() {
    this._buildTerrainAndOcean();
    this._buildApartmentFacadeAndMainGate();
    this._buildGardenPathAndShop();
    this._buildBeachPropsAndPalms();
    this._buildSkylineAndClouds();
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

  /**
   * 室外地形：公寓前绿茵草坪 + 金色阳光沙滩 + 动态碧蓝大海与白色浪花
   */
  _buildTerrainAndOcean() {
    // 1. 南侧小区绿地草坪（z = +1.5 ~ +14.5）
    const grassTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#8ad16e';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#7bc260';
        for (let i = 0; i < 42; i += 1) {
          const x = (i * 97) % w;
          const y = (i * 131) % h;
          ctx.beginPath();
          ctx.arc(x, y, 16 + (i % 3) * 8, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      4,
      2
    );
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 13.5),
      createToonMaterial(0xffffff, { map: grassTex })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0, 8.25);
    lawn.receiveShadow = true;
    this.group.add(lawn);

    // 2. 金色阳光沙滩（z = -12.5 ~ +1.5）
    const sandTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#f8e09b';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#edd07f';
        for (let i = 0; i < 60; i += 1) {
          const x = (i * 83) % w;
          const y = (i * 109) % h;
          ctx.fillRect(x, y, 8, 4);
        }
      },
      5,
      3
    );
    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 14.5),
      createToonMaterial(0xffffff, { map: sandTex })
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, 0.006, -5.6);
    sand.receiveShadow = true;
    this.group.add(sand);

    // 草地与沙滩柔和过渡原木护边
    const borderWood = createToonBox(36, 0.14, 0.24, 0xc79659, { castShadow: false });
    borderWood.position.set(0, 0.07, 1.55);
    this.group.add(borderWood);

    // 3. 辽阔碧蓝大海（z = -12.2 ~ -44）
    const seaTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#2c9ad4');
        g.addColorStop(0.55, '#4ac0ea');
        g.addColorStop(1, '#7ce0f5');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        for (let i = 0; i < 16; i += 1) {
          ctx.fillRect((i * 71) % w, 40 + i * 28, 68, 6);
        }
      },
      3,
      1
    );
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 34),
      createToonMaterial(0xffffff, { map: seaTex })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.02, -29.0);
    this.group.add(ocean);

    // 动态起伏的白色海浪泡沫带
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
    });
    this.surfWave = new THREE.Mesh(new THREE.PlaneGeometry(48, 1.15), foamMat);
    this.surfWave.rotation.x = -Math.PI / 2;
    this.surfWave.position.set(0, 0.015, -12.35);
    this.group.add(this.surfWave);

    // 海面上轻轻摇晃的红白卡通小帆船
    this.sailBoat = new THREE.Group();
    this.sailBoat.position.set(6.2, 0.05, -18.5);
    const hull = createToonBox(1.85, 0.44, 0.85, 0xe86b5c);
    hull.position.y = 0.22;
    const mast = createToonBox(0.08, 1.95, 0.08, 0x6c5426, { edges: false });
    mast.position.set(0, 1.25, 0);
    const sail = new THREE.Mesh(
      new THREE.ConeGeometry(0.86, 1.55, 3),
      createToonMaterial(0xfffdf5)
    );
    sail.scale.set(0.25, 1, 1);
    sail.rotation.y = Math.PI / 2;
    sail.position.set(0.26, 1.35, 0);
    this.sailBoat.add(hull, mast, sail);
    this.group.add(this.sailBoat);

    // 远处海平线小岛剪影
    [
      { x: -16, z: -28, r: 4.5, h: 2.2 },
      { x: 18, z: -31, r: 5.2, h: 2.6 },
    ].forEach((isl) => {
      const mound = new THREE.Mesh(
        new THREE.SphereGeometry(isl.r, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        createToonMaterial(0x88c77a)
      );
      mound.scale.set(1.4, isl.h / isl.r, 0.9);
      mound.position.set(isl.x, -0.05, isl.z);
      this.group.add(mound);
    });
  }

  /**
   * 南侧（z = +10.2）：奶蛙小区 4 层卡通公寓主楼外立面 + 1F 双开玻璃主大门
   */
  _buildApartmentFacadeAndMainGate() {
    const zFace = 10.2;
    const bldg = new THREE.Group();
    bldg.position.set(0, 0, zFace);
    this.group.add(bldg);

    // 4 层暖奶蛋黄公寓主体（宽 16m × 高 12.2m）
    const mainWall = createToonBox(16.0, 12.2, 3.2, 0xfbe394);
    mainWall.position.set(0, 6.1, 1.6);
    const roofTrim = createToonBox(16.6, 0.45, 3.6, 0x88c083);
    roofTrim.position.set(0, 12.35, 1.6);
    const baseSkirt = createToonBox(16.2, 0.65, 3.3, 0xebd08c, { edges: false });
    baseSkirt.position.set(0, 0.325, 1.6);
    bldg.add(mainWall, roofTrim, baseSkirt);

    // 2F / 3F / 4F 整齐暖光阳台与窗户剪影
    const winMat = createToonMaterial(0xfff6cf, { emissive: 0xffe08a, emissiveIntensity: 0.45 });
    const frameMat = createToonMaterial(0x7b6430);
    [4.4, 7.2, 10.0].forEach((wy) => {
      [-5.6, -2.8, 0, 2.8, 5.6].forEach((wx) => {
        const wf = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 0.14), frameMat);
        wf.position.set(wx, wy, -0.04);
        const wp = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.24), winMat);
        wp.rotation.y = Math.PI;
        wp.position.set(wx, wy, -0.12);
        const sill = createToonBox(1.9, 0.14, 0.36, 0xfff8e2);
        sill.position.set(wx, wy - 0.78, -0.14);
        bldg.add(wf, wp, sill);
      });
    });

    // 楼顶「💛 奶蛙小区」超大招牌
    const topSignTex = createCanvasTexture(512, 112, (ctx, w, h) => {
      ctx.fillStyle = '#4a3c1e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbd450';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#fff5cc';
      ctx.font = 'bold 46px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💛 奶蛙小区 · 1F 主入口', w / 2, h / 2);
    });
    const topSign = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 1.05, 0.18),
      createToonMaterial(0xffffff, { map: topSignTex })
    );
    topSign.position.set(0, 13.05, 0.02);
    addCartoonEdges(topSign);
    bldg.add(topSign);

    // 1F 门廊挑檐雨棚 + 双开自动玻璃主大门（与 1F 大厅内侧风格完全呼应）
    const porch = createToonBox(5.2, 0.24, 1.65, 0x7b6430);
    porch.position.set(0, 3.05, -0.78);
    bldg.add(porch);

    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, -0.08);
    bldg.add(gateGroup);

    const frameCol = 0x6c5426;
    const goldCol = 0xfbd450;
    const postL = createToonBox(0.24, 2.8, 0.24, frameCol);
    postL.position.set(-2.06, 1.4, 0);
    const postR = createToonBox(0.24, 2.8, 0.24, frameCol);
    postR.position.set(2.06, 1.4, 0);
    const lintel = createToonBox(4.36, 0.22, 0.26, frameCol);
    lintel.position.set(0, 2.78, 0);
    const lobbyBack = new THREE.Mesh(
      new THREE.PlaneGeometry(3.9, 2.66),
      new THREE.MeshBasicMaterial({ color: 0xfff4d6 })
    );
    lobbyBack.rotation.y = Math.PI;
    lobbyBack.position.set(0, 1.34, 0.06);
    gateGroup.add(postL, postR, lintel, lobbyBack);

    const glassMat = new THREE.MeshBasicMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.34,
    });
    const makeGateLeaf = (side) => {
      const leaf = new THREE.Group();
      leaf.position.set(side * 0.51, 0, -0.04);
      const topR = createToonBox(1.0, 0.1, 0.07, goldCol);
      topR.position.set(0, 2.58, 0);
      const botR = createToonBox(1.0, 0.24, 0.07, goldCol);
      botR.position.set(0, 0.17, 0);
      const outS = createToonBox(0.08, 2.52, 0.07, goldCol);
      outS.position.set(side * 0.46, 1.36, 0);
      const inS = createToonBox(0.08, 2.52, 0.07, goldCol);
      inS.position.set(-side * 0.46, 1.36, 0);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 2.24), glassMat);
      pane.rotation.y = Math.PI;
      pane.position.set(0, 1.42, 0);
      const handle = createToonBox(0.05, 0.52, 0.08, frameCol);
      handle.position.set(-side * 0.36, 1.18, -0.06);
      leaf.add(topR, botR, outS, inS, pane, handle);
      return leaf;
    };

    this.gateLeft = makeGateLeaf(-1);
    this.gateRight = makeGateLeaf(1);
    gateGroup.add(this.gateLeft, this.gateRight);

    // 门口地垫
    const matTex = createCanvasTexture(384, 144, (ctx, w, h) => {
      ctx.fillStyle = '#fff0bc';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6c5426';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3c1e';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏛️ 返回 1F 小区大厅', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.028, 0.9),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.rotation.y = Math.PI;
    mat.position.set(0, 0.015, -0.78);
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    gateGroup.add(mat);

    this._registerInteractable({
      id: 'outdoor-return-lobby1f',
      label: '推开小区主大门，返回 1F 小区大厅',
      object: gateGroup,
      position: new THREE.Vector3(0, 1.35, 8.75),
      radius: 2.55,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.gateOpen = 1;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏛️', '走进奶蛙小区主大门，回到 1F 小区大厅...');
        setTimeout(() => {
          this.context.enterZone('lobby1F', 'fromOutdoor');
        }, 320);
      },
    });
  }

  /**
   * 阳光石板花园步道 + 海滨木栈道 + 路标 + 奶蛙海滨冰饮小卖部 + 花园路灯与行道树
   */
  _buildGardenPathAndShop() {
    // 1. 奶白暖石板主路（从 1F 大门 z = +9.4 直通沙滩入口 z = +1.5）
    const pathTex = createCanvasTexture(
      256,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#f2e4c2';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#d4be8e';
        ctx.lineWidth = 6;
        for (let y = 0; y < h; y += 64) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        ctx.fillStyle = '#d9c496';
        ctx.fillRect(0, 0, 18, h);
        ctx.fillRect(w - 18, 0, 18, h);
      },
      1,
      2
    );
    const stonePath = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 8.1),
      createToonMaterial(0xffffff, { map: pathTex })
    );
    stonePath.rotation.x = -Math.PI / 2;
    stonePath.position.set(0, 0.012, 5.55);
    stonePath.receiveShadow = true;
    this.group.add(stonePath);

    // 延伸到沙滩上的原木栈道（z = +1.5 ~ -4.5）
    const boardTex = createWoodFloorTexture('#d9b073', '#a67b42');
    const boardwalk = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.07, 6.2),
      createToonMaterial(0xffffff, { map: boardTex })
    );
    boardwalk.position.set(0, 0.04, -1.45);
    boardwalk.receiveShadow = true;
    this.group.add(boardwalk);

    // 2. 路边可爱木质海滩方向路标（x = 2.35, z = 2.6）
    const signPost = new THREE.Group();
    signPost.position.set(2.35, 0, 2.6);
    const pole = createToonBox(0.14, 1.85, 0.14, 0x7b6430);
    pole.position.y = 0.925;
    const signTex = createCanvasTexture(256, 96, (ctx, w, h) => {
      ctx.fillStyle = '#fff5cc';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6c5426';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#2d4e66';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏖️ 阳光沙滩 ↑', w / 2, h / 2);
    });
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.42, 0.08),
      createToonMaterial(0xffffff, { map: signTex })
    );
    board.position.set(0, 1.56, 0.08);
    addCartoonEdges(board);
    signPost.add(pole, board);
    this.group.add(signPost);
    this._addCollider(1.9, 2.8, 2.2, 3.0);

    // 3. 西侧绿地：「奶蛙海滨冰饮小卖部」（x = -5.6, z = 4.2，可互动买冰镇椰子水 +1🪙）
    const shop = new THREE.Group();
    shop.position.set(-5.6, 0, 4.2);
    shop.rotation.y = 0.35;
    this.group.add(shop);

    const counter = createToonBox(2.4, 1.05, 1.25, 0xfff5d6);
    counter.position.y = 0.525;
    const counterTop = createToonBox(2.56, 0.12, 1.4, 0x88c083);
    counterTop.position.y = 1.08;
    [-1.08, 1.08].forEach((px) => {
      const p = createToonBox(0.12, 1.45, 0.12, 0x7b6430);
      p.position.set(px, 1.82, 0.52);
      const pB = p.clone();
      pB.position.z = -0.52;
      shop.add(p, pB);
    });

    const awningTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      for (let i = 0; i < 8; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? '#fbd450' : '#ffffff';
        ctx.fillRect(i * 32, 0, 32, h);
      }
    });
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.85, 0.16, 1.75),
      createToonMaterial(0xffffff, { map: awningTex })
    );
    awning.position.set(0, 2.58, 0);
    awning.rotation.x = 0.14;
    addCartoonEdges(awning);

    // 吧台上的青椰子与冰饮杯
    [-0.55, 0, 0.55].forEach((cx, idx) => {
      const coco = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 8),
        createToonMaterial(idx === 1 ? 0x62b856 : 0x7bc968)
      );
      coco.position.set(cx, 1.26, 0.18);
      addHullOutline(coco, 1.08);
      shop.add(coco);
    });
    shop.add(counter, counterTop, awning);
    this._addCollider(-7.1, -4.1, 3.2, 5.2);

    this._registerInteractable({
      id: 'outdoor-beach-shop',
      label: '在奶蛙海滨小卖部来杯冰镇椰子水 (+1🪙)',
      object: shop,
      position: new THREE.Vector3(-4.7, 1.1, 4.0),
      radius: 2.55,
      onInteract: () => {
        this.drinkCount += 1;
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast('🥥', '吸一口冰镇青椰子水，海风配冷饮超清爽！获赠海滨打卡奖 +1🪙');
      },
    });

    // 4. 步道两侧花园圆球路灯 + 卡通圆冠行道树
    const lampCoords = [
      [-2.35, 6.2],
      [2.35, 6.2],
      [-2.35, 1.9],
      [2.35, 1.9],
    ];
    lampCoords.forEach(([lx, lz]) => {
      const lg = new THREE.Group();
      lg.position.set(lx, 0, lz);
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.09, 2.35, 8),
        createToonMaterial(0x4a4238)
      );
      stem.position.y = 1.175;
      const bulbMat = createToonMaterial(0xfffbe0, {
        emissive: 0xffd980,
        emissiveIntensity: 0.7,
      });
      this.lampBulbMats.push(bulbMat);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), bulbMat);
      globe.position.y = 2.48;
      addHullOutline(globe, 1.06);
      lg.add(stem, globe);
      this.group.add(lg);
      this._addCollider(lx - 0.25, lx + 0.25, lz - 0.25, lz + 0.25);

      const pLight = new THREE.PointLight(0xffe4a8, 0.85, 8.5, 1.5);
      pLight.position.set(lx, 2.48, lz);
      this.group.add(pLight);
      this.lampLights.push(pLight);
    });

    // 几棵圆滚滚绿树装点小区花园
    [
      [-9.2, 6.5],
      [6.4, 5.8],
      [9.4, 4.2],
      [-9.8, 2.8],
    ].forEach(([tx, tz]) => {
      const tg = new THREE.Group();
      tg.position.set(tx, 0, tz);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.24, 1.4, 10),
        createToonMaterial(0x875e38)
      );
      trunk.position.y = 0.7;
      trunk.castShadow = true;
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10), createToonMaterial(0x6ebd62));
      c1.position.y = 2.05;
      c1.castShadow = true;
      addHullOutline(c1, 1.04);
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), createToonMaterial(0x82cf74));
      c2.position.set(0.45, 2.35, 0.22);
      tg.add(trunk, c1, c2);
      this.group.add(tg);
      this._addCollider(tx - 0.5, tx + 0.5, tz - 0.5, tz + 0.5);
    });
  }

  /**
   * 金色阳光沙滩布景：摇曳椰子树、沙滩遮阳伞与躺椅、沙滩城堡、沙滩球与海边小木栈桥
   */
  _buildBeachPropsAndPalms() {
    // 1. 摇曳椰子树生成器
    const addPalmTree = (px, pz, tiltZ = 0.14) => {
      const pg = new THREE.Group();
      pg.position.set(px, 0, pz);
      this.group.add(pg);

      const trunkMat = createToonMaterial(0x9e7144);
      let curX = 0;
      let curY = 0;
      for (let i = 0; i < 6; i += 1) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.17 - i * 0.015, 0.21 - i * 0.015, 0.72, 9),
          trunkMat
        );
        seg.position.set(curX, curY + 0.34, 0);
        seg.rotation.z = tiltZ * (1 + i * 0.12);
        seg.castShadow = true;
        pg.add(seg);
        curX -= Math.sin(tiltZ * (1 + i * 0.12)) * 0.62;
        curY += 0.66;
      }

      const crown = new THREE.Group();
      crown.position.set(curX, curY + 0.12, 0);
      crown.userData.phase = px * 0.7 + pz * 0.3;
      const frondMat = createToonMaterial(0x52b858);
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), frondMat);
        frond.scale.set(2.6, 0.2, 0.62);
        frond.position.set(Math.cos(a) * 0.92, -0.1, Math.sin(a) * 0.92);
        frond.rotation.y = -a;
        frond.rotation.z = -0.34;
        addHullOutline(frond, 1.05);
        crown.add(frond);
      }
      // 树冠下的小椰子
      const cocoMat = createToonMaterial(0x6e4b26);
      [0, 2.1, 4.2].forEach((a) => {
        const c = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), cocoMat);
        c.position.set(Math.cos(a) * 0.22, -0.22, Math.sin(a) * 0.22);
        crown.add(c);
      });
      pg.add(crown);
      this.palmCrowns.push(crown);
      this._addCollider(px - 0.45, px + 0.45, pz - 0.45, pz + 0.45);
    };

    addPalmTree(-8.6, -2.5, -0.12);
    addPalmTree(-10.2, -7.8, -0.16);
    addPalmTree(8.6, -2.2, 0.14);
    addPalmTree(10.0, -7.5, 0.16);

    // 2. 两组海滨遮阳伞 + 沙滩躺椅（左侧珊瑚粉白、右侧奶黄豆绿）
    const addBeachSet = (bx, bz, stripeHex, matHex, id) => {
      const g = new THREE.Group();
      g.position.set(bx, 0, bz);
      this.group.add(g);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.05, 2.45, 8),
        createToonMaterial(0xfff5dd)
      );
      pole.position.y = 1.22;
      const umbTex = createCanvasTexture(256, 128, (ctx, w, h) => {
        for (let i = 0; i < 8; i += 1) {
          ctx.fillStyle = i % 2 === 0 ? stripeHex : '#ffffff';
          ctx.fillRect(i * 32, 0, 32, h);
        }
      });
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.42, 0.62, 12),
        createToonMaterial(0xffffff, { map: umbTex })
      );
      canopy.position.y = 2.42;
      canopy.castShadow = true;
      addHullOutline(canopy, 1.03);
      g.add(pole, canopy);

      // 两张面朝大海的沙滩木躺椅
      [-0.78, 0.78].forEach((lx) => {
        const lounger = new THREE.Group();
        lounger.position.set(lx, 0, 0.35);
        const bed = createToonBox(0.72, 0.14, 1.65, matHex);
        bed.position.y = 0.24;
        const back = createToonBox(0.72, 0.56, 0.12, matHex);
        back.position.set(0, 0.48, 0.72);
        back.rotation.x = 0.42;
        lounger.add(bed, back);
        g.add(lounger);
      });

      this._addCollider(bx - 1.35, bx + 1.35, bz - 0.65, bz + 1.25);

      this._registerInteractable({
        id,
        label: '在沙滩遮阳伞下吹海风晒太阳',
        object: g,
        position: new THREE.Vector3(bx, 0.85, bz + 0.3),
        radius: 2.45,
        onInteract: () => {
          this.context.soundFX.playPop();
          this.context.showToast('🏖️', '躺在遮阳伞下的沙滩椅上听海浪拍岸，太治愈啦~');
        },
      });
    };

    addBeachSet(-5.2, -6.2, '#f26b5c', 0xffb3a7, 'outdoor-beach-set-left');
    addBeachSet(5.6, -5.2, '#fbd450', 0xa6dc9c, 'outdoor-beach-set-right');

    // 3. 中央偏东：可爱的「奶蛙沙滩城堡」（x = 2.2, z = -8.6，可互动寻宝 +2🪙）
    const castle = new THREE.Group();
    castle.position.set(2.2, 0, -8.6);
    this.group.add(castle);

    const sandCastleCol = 0xe8c574;
    const base = createToonBox(1.35, 0.46, 1.15, sandCastleCol);
    base.position.y = 0.23;
    castle.add(base);
    [
      [-0.55, -0.45, 0.66],
      [0.55, -0.45, 0.66],
      [-0.55, 0.45, 0.66],
      [0.55, 0.45, 0.66],
      [0, 0, 0.96],
    ].forEach(([tx, tz, th]) => {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, th, 10),
        createToonMaterial(sandCastleCol)
      );
      tower.position.set(tx, th / 2, tz);
      addHullOutline(tower, 1.06);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.28, 10),
        createToonMaterial(0x88c083)
      );
      roof.position.set(tx, th + 0.14, tz);
      castle.add(tower, roof);
    });
    // 彩色小沙桶 + 沙滩球
    const bucket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.11, 0.22, 10),
      createToonMaterial(0x6ec6f5)
    );
    bucket.position.set(-1.05, 0.11, 0.35);
    addHullOutline(bucket, 1.08);
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 12),
      createToonMaterial(0xff8fa8)
    );
    ball.position.set(-1.6, 0.24, -0.2);
    addHullOutline(ball, 1.07);
    castle.add(bucket, ball);
    this._addCollider(1.35, 3.05, -9.35, -7.85);

    this._registerInteractable({
      id: 'outdoor-sandcastle',
      label: '堆砌奶蛙沙滩城堡 & 挖贝壳寻宝 (+2🪙)',
      object: castle,
      position: new THREE.Vector3(2.2, 0.6, -8.6),
      radius: 2.35,
      onInteract: () => {
        this.castleCount += 1;
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        const notes = [
          '你在金黄沙滩城堡旁挖出一颗闪亮珍珠贝壳！奖励 +2🪙',
          '又给奶蛙沙滩城堡加盖了一座小尖塔，海浪都舍不得冲走它~ +2🪙',
        ];
        this.context.showToast('🐚', notes[(this.castleCount - 1) % notes.length]);
      },
    });

    // 4. 海边原木观海小栈桥（x = -1.6, z = -11.6，伸向碧蓝海面）
    const pier = new THREE.Group();
    pier.position.set(-1.6, 0, -11.6);
    const deck = createToonBox(2.2, 0.14, 3.4, 0xc79558);
    deck.position.y = 0.22;
    [-0.95, 0.95].forEach((px) => {
      [-1.4, 0, 1.4].forEach((pz) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.09, 0.68, 8),
          createToonMaterial(0x7b5630)
        );
        post.position.set(px, 0.28, pz);
        pier.add(post);
      });
    });
    pier.add(deck);
    this.group.add(pier);
  }

  _buildSkylineAndClouds() {
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff099 })
    );
    this.sunMesh.position.set(11, 10.5, -28);
    this.group.add(this.sunMesh);

    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 5; i += 1) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), cloudMat);
      s2.position.set(-0.72, -0.14, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), cloudMat);
      s3.position.set(0.74, -0.1, 0);
      cg.add(s1, s2, s3);
      cg.position.set(-14 + i * 7.2, 8.2 + (i % 2) * 1.4, -22 - (i % 3) * 3.5);
      cg.userData.baseX = cg.position.x;
      cg.userData.speed = 0.14 + i * 0.03;
      this.group.add(cg);
      this.clouds.push(cg);
    }
  }

  applyTimeOfDay(mode) {
    if (this.sunMesh) {
      if (mode === 'night') this.sunMesh.material.color.setHex(0xfffbe0);
      else if (mode === 'dusk') this.sunMesh.material.color.setHex(0xff9254);
      else this.sunMesh.material.color.setHex(0xfff099);
    }
    const lampInt = mode === 'night' ? 2.2 : mode === 'dusk' ? 1.45 : 0.45;
    this.lampLights.forEach((l) => {
      l.intensity = lampInt;
    });
    const bulbEmissive = mode === 'night' ? 1.0 : mode === 'dusk' ? 0.85 : 0.35;
    this.lampBulbMats.forEach((m) => {
      m.emissiveIntensity = bulbEmissive;
    });
  }

  update(dt, elapsed) {
    if (this.gateLeft && this.gateRight) {
      const tL = this.gateOpen ? -1.42 : -0.51;
      const tR = this.gateOpen ? 1.42 : 0.51;
      this.gateLeft.position.x += (tL - this.gateLeft.position.x) * Math.min(1, dt * 7);
      this.gateRight.position.x += (tR - this.gateRight.position.x) * Math.min(1, dt * 7);
    }

    this.clouds.forEach((c) => {
      c.position.x = c.userData.baseX + Math.sin(elapsed * c.userData.speed) * 1.4;
    });

    this.palmCrowns.forEach((crown) => {
      crown.rotation.z = Math.sin(elapsed * 1.7 + crown.userData.phase) * 0.065;
    });

    if (this.surfWave) {
      this.surfWave.position.z = -12.35 + Math.sin(elapsed * 1.9) * 0.48;
      this.surfWave.material.opacity = 0.65 + Math.sin(elapsed * 1.9) * 0.22;
    }

    if (this.sailBoat) {
      this.sailBoat.position.x = 6.2 + Math.sin(elapsed * 0.35) * 3.6;
      this.sailBoat.position.y = 0.06 + Math.sin(elapsed * 2.1) * 0.08;
      this.sailBoat.rotation.z = Math.sin(elapsed * 1.6) * 0.06;
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.clouds = [];
    this.palmCrowns = [];
    this.lampLights = [];
    this.lampBulbMats = [];
  }
}
