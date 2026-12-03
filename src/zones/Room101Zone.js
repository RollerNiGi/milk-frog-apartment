import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 22：101 蓝色通透极简房
 * - 全屋冰川白 × 晴空浅蓝极简配色，西墙整面通透落地全景窗 + 北墙冰晶玻璃砖采光墙
 * - 极简悬浮冰蓝榻、半透亚克力玻璃茶几、冰蓝雕塑单椅、水波蓝极简装置画与三档冰蓝氛围呼吸灯
 */
export default class Room101Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room101Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.28, maxX: 3.28, minZ: -2.82, maxZ: 2.82 };

    // 101 位于 1F 大厅西墙，因此室内东墙 (+X) 出门返回 1F 大厅，西墙 (-X) 全景推拉门直通大露台
    this.spawnPoints = {
      default: { position: new THREE.Vector3(2.45, 0, 1.4), yaw: -Math.PI * 0.65 },
      fromHallway: { position: new THREE.Vector3(2.45, 0, 1.4), yaw: -Math.PI * 0.65 },
      fromBalcony: { position: new THREE.Vector3(-2.45, 0, 0), yaw: Math.PI / 2 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;
    this.terraceDoorN = null;
    this.terraceDoorS = null;
    this.terraceDoorSlide = 0;

    this.clouds = [];
    this.roomLight = null;
    this.ambientOrbLight = null;
    this.ambientOrbMat = null;
    this.bedGlowMat = null;
    this.glassBlockMat = null;
    this.windowSkyMat = null;

    this.moodIdx = 0; // 0: 晴空蓝 | 1: 冰川白 | 2: 深海蓝
    this.kleinArtCount = 0;
    this.oceanArtCount = 0;
  }

  build() {
    this._buildAiryBlueShell();
    this._buildExitDoorToLobby1F();
    this._buildWestPanoramicGlassAndNorthBlocks();
    this._buildMinimalistBlueFurniture();
    this._buildAmbientDeskAndArt();
    this._buildRecessedLinearLights();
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
   * 冰川白 × 浅天蓝通透极简外壳（西墙大落地全景窗 + 北墙玻璃砖采光洞口，严格分段零共面重叠）
   */
  _buildAiryBlueShell() {
    const W = 7.4;
    const D = 6.4;
    const H = 3.5;

    // 浅冰白微水泥极简地板（带极淡冷蓝方格缝）
    const floorTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#eef5fc';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(130, 174, 214, 0.2)';
        ctx.lineWidth = 2;
        for (let i = 0; i <= 4; i += 1) {
          const p = i * 128;
          ctx.beginPath();
          ctx.moveTo(p, 0);
          ctx.lineTo(p, h);
          ctx.moveTo(0, p);
          ctx.lineTo(w, p);
          ctx.stroke();
        }
      },
      3,
      3
    );
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 清透浅雾蓝哑光墙面
    const wallMat = createToonMaterial(0xeaf4fc);
    const accentWallMat = createToonMaterial(0xf5faff);

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), accentWallMat);
    eastWall.position.set(W / 2 + 0.11, H / 2, 0);
    eastWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.11);
    southWall.receiveShadow = true;

    // 西墙通透全景落地玻璃露台门洞口（z = -2.2 ~ +2.2, y = 0 ~ 3.02，严格分段零重叠）
    const westTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 3.02, D), accentWallMat);
    westTop.position.set(-W / 2 - 0.11, 3.02 + (H - 3.02) / 2, 0);
    westTop.receiveShadow = true;
    const westN = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.02, 1.0), accentWallMat);
    westN.position.set(-W / 2 - 0.11, 1.51, -2.7);
    westN.receiveShadow = true;
    const westS = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.02, 1.0), accentWallMat);
    westS.position.set(-W / 2 - 0.11, 1.51, 2.7);
    westS.receiveShadow = true;

    // 北墙通透冰晶玻璃砖墙洞口（x = -2.2 ~ +2.2, y = 0.72 ~ 2.78，严格分段零重叠）
    const northBot = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, 0.72, 0.22), wallMat);
    northBot.position.set(0, 0.36, -D / 2 - 0.11);
    northBot.receiveShadow = true;
    const northTop = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H - 2.78, 0.22), wallMat);
    northTop.position.set(0, 2.78 + (H - 2.78) / 2, -D / 2 - 0.11);
    northTop.receiveShadow = true;
    const northW = new THREE.Mesh(new THREE.BoxGeometry(1.72, 2.06, 0.22), wallMat);
    northW.position.set(-3.06, 1.75, -D / 2 - 0.11);
    northW.receiveShadow = true;
    const northE = new THREE.Mesh(new THREE.BoxGeometry(1.72, 2.06, 0.22), wallMat);
    northE.position.set(3.06, 1.75, -D / 2 - 0.11);
    northE.receiveShadow = true;

    this.group.add(
      eastWall,
      southWall,
      westTop,
      westN,
      westS,
      northBot,
      northTop,
      northW,
      northE
    );

    // 极细浅雾蓝踢脚线（角落内缩且避让西墙全景露台门，零重叠）
    const baseCol = 0x9ec5e6;
    const bbN = createToonBox(W, 0.09, 0.04, baseCol, { edges: false, castShadow: false });
    bbN.position.set(0, 0.045, -D / 2 + 0.02);
    const bbS = createToonBox(W, 0.09, 0.04, baseCol, { edges: false, castShadow: false });
    bbS.position.set(0, 0.045, D / 2 - 0.02);
    const bbWN = createToonBox(0.04, 0.09, 0.96, baseCol, { edges: false, castShadow: false });
    bbWN.position.set(-W / 2 + 0.02, 0.045, -2.68);
    const bbWS = createToonBox(0.04, 0.09, 0.96, baseCol, { edges: false, castShadow: false });
    bbWS.position.set(-W / 2 + 0.02, 0.045, 2.68);
    const bbE = createToonBox(0.04, 0.09, D - 0.08, baseCol, { edges: false, castShadow: false });
    bbE.position.set(W / 2 - 0.02, 0.045, 0);
    this.group.add(bbN, bbS, bbWN, bbWS, bbE);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xf7fbff)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 东墙：极简雾蓝白框玻璃门，返回 1F 小区大厅
   */
  _buildExitDoorToLobby1F() {
    const z = 1.4;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(3.66, 0, z);
    this.group.add(doorGroup);

    const frameCol = 0x6fa6d6;
    const p1 = createToonBox(0.14, 2.38, 0.1, frameCol);
    p1.position.set(0, 1.19, -0.62);
    const p2 = createToonBox(0.14, 2.38, 0.1, frameCol);
    p2.position.set(0, 1.19, 0.62);
    const top = createToonBox(0.18, 0.12, 1.36, frameCol);
    top.position.set(0, 2.38, 0);
    doorGroup.add(p1, p2, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.16, 2.28),
      new THREE.MeshBasicMaterial({ color: 0xedf6ff })
    );
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.02, 1.14, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(-0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.08, 2.26, 1.14, 0x9acaf0);
    panel.position.set(0, 1.13, 0.57);
    const frostedPane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 1.45),
      new THREE.MeshBasicMaterial({ color: 0xe6f5ff, transparent: true, opacity: 0.72 })
    );
    frostedPane.rotation.y = -Math.PI / 2;
    frostedPane.position.set(-0.048, 1.36, 0.57);
    const handle = createToonBox(0.06, 0.3, 0.03, 0xf8fbff);
    handle.position.set(-0.06, 1.08, 1.0);
    this.exitDoorPivot.add(panel, frostedPane, handle);

    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.02, 0.68),
      createToonMaterial(0x2f88eb)
    );
    mat.position.set(-0.62, 0.012, 0);
    mat.rotation.y = -Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'room101-exit-lobby1f',
      label: '返回 1F 小区大厅',
      object: doorGroup,
      position: new THREE.Vector3(2.9, 1.2, z),
      radius: 2.25,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🧊', '离开 101 二奶闺房，回到 1F 小区大厅...');
        setTimeout(() => {
          this.context.enterZone('lobby1F', 'fromRoom101');
        }, 300);
      },
    });
  }

  /**
   * 西墙 4.4m 通透落地全景蓝天窗 + 北墙 4.4m 冰晶透光玻璃砖墙
   */
  _buildWestPanoramicGlassAndNorthBlocks() {
    // 1. 西墙 4.4m 全景落地双开推拉玻璃露台门（门外透出蓝色大露台水景、晴空与流云）
    const xW = -3.7;
    const skyTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#50aef5');
      g.addColorStop(0.55, '#a8deff');
      g.addColorStop(0.76, '#6cd4fa');
      g.addColorStop(1, '#e6f5ff');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.6), this.windowSkyMat);
    sky.rotation.y = Math.PI / 2;
    sky.position.set(xW - 1.35, 1.65, 0);
    this.group.add(sky);

    // 窗外延伸的冰白露台甲板与一抹果冻蓝水池预览，增强内外通透延伸感
    const outerDeck = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 4.8),
      createToonMaterial(0xf0f7fe)
    );
    outerDeck.rotation.x = -Math.PI / 2;
    outerDeck.position.set(xW - 0.65, 0.005, 0);
    const outerPoolHint = new THREE.Mesh(
      new THREE.PlaneGeometry(0.45, 4.2),
      new THREE.MeshBasicMaterial({ color: 0x6cd8ff })
    );
    outerPoolHint.rotation.x = -Math.PI / 2;
    outerPoolHint.position.set(xW - 1.05, 0.015, 0);
    this.group.add(outerDeck, outerPoolHint);

    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 3; i += 1) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), cloudMat);
      s2.position.set(0, -0.05, 0.26);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), cloudMat);
      s3.position.set(0, -0.04, -0.26);
      cg.add(s1, s2, s3);
      cg.position.set(xW - 0.82, 2.08 + (i % 2) * 0.34, -1.4 + i * 1.45);
      cg.userData.baseZ = cg.position.z;
      cg.userData.speed = 0.2 + i * 0.06;
      this.group.add(cg);
      this.clouds.push(cg);
    }

    // 极细冰白金属门轨 + 两侧固定大玻璃 + 中央双开推拉玻璃门扇
    const terraceDoorGroup = new THREE.Group();
    terraceDoorGroup.position.set(xW, 0, 0);
    this.group.add(terraceDoorGroup);

    const frameCol = 0xf4f9ff;
    const floorTrack = createToonBox(0.18, 0.035, 4.44, 0xcbe3f8, { edges: false });
    floorTrack.position.set(0.02, 0.018, 0);
    const topBar = createToonBox(0.2, 0.08, 4.46, frameCol, { edges: false });
    topBar.position.set(0.02, 3.0, 0);
    const sidePostN = createToonBox(0.14, 3.02, 0.07, frameCol, { edges: false });
    sidePostN.position.set(0.02, 1.51, -2.18);
    const sidePostS = sidePostN.clone();
    sidePostS.position.z = 2.18;
    terraceDoorGroup.add(floorTrack, topBar, sidePostN, sidePostS);

    const fixedGlassMat = new THREE.MeshBasicMaterial({
      color: 0xc4e7ff,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
    });
    [-1.62, 1.62].forEach((fz) => {
      const fixedPane = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 2.94), fixedGlassMat);
      fixedPane.rotation.y = Math.PI / 2;
      fixedPane.position.set(-0.02, 1.5, fz);
      const mullion = createToonBox(0.06, 2.96, 0.05, frameCol, { edges: false });
      mullion.position.set(-0.02, 1.5, fz > 0 ? 1.07 : -1.07);
      terraceDoorGroup.add(fixedPane, mullion);
    });

    const makeTerraceLeaf = (zPos, handleZ) => {
      const leaf = new THREE.Group();
      leaf.position.set(0.03, 0, zPos);
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 2.92, 1.08),
        new THREE.MeshBasicMaterial({ color: 0xbce6ff, transparent: true, opacity: 0.24 })
      );
      glass.position.y = 1.5;
      addCartoonEdges(glass);
      const stN = createToonBox(0.05, 2.94, 0.05, frameCol, { edges: false });
      stN.position.set(0, 1.5, -0.53);
      const stS = createToonBox(0.05, 2.94, 0.05, frameCol, { edges: false });
      stS.position.set(0, 1.5, 0.53);
      const handle = createToonBox(0.08, 0.44, 0.04, 0x7cb9e8);
      handle.position.set(0.04, 1.24, handleZ);
      leaf.add(glass, stN, stS, handle);
      return leaf;
    };

    this.terraceDoorN = makeTerraceLeaf(-0.54, 0.42);
    this.terraceDoorS = makeTerraceLeaf(0.54, -0.42);
    terraceDoorGroup.add(this.terraceDoorN, this.terraceDoorS);

    // 西墙露台门内侧纯蓝极简地毯
    const terraceMat = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.022, 0.68),
      createToonMaterial(0x2f88eb)
    );
    terraceMat.position.set(0.58, 0.012, 0);
    terraceMat.rotation.y = Math.PI / 2;
    terraceMat.receiveShadow = true;
    addCartoonEdges(terraceMat);
    terraceDoorGroup.add(terraceMat);

    this._registerInteractable({
      id: 'room101-terrace-door',
      label: '滑开全景玻璃门，前往 101 蓝色通透大露台',
      object: terraceDoorGroup,
      position: new THREE.Vector3(-2.75, 1.25, 0),
      radius: 2.55,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.terraceDoorSlide = 0.88;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🌊', '滑开西墙全景落地玻璃门，步入 101 蓝色通透大露台...');
        setTimeout(() => {
          this.context.enterZone('balcony101', 'fromRoom');
        }, 320);
      },
    });

    // 2. 北墙冰晶透光玻璃砖采光墙（经典通透极简设计！）
    const blockTex = createCanvasTexture(
      512,
      256,
      (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#c2e6ff');
        g.addColorStop(0.5, '#dff3ff');
        g.addColorStop(1, '#c9e8ff');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // 冰块玻璃砖高光与晶格线
        const cols = 12;
        const rows = 6;
        const cw = w / cols;
        const ch = h / rows;
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.fillRect(c * cw + 4, r * ch + 4, cw - 12, ch * 0.42);
            ctx.strokeStyle = 'rgba(135, 185, 226, 0.55)';
            ctx.lineWidth = 3;
            ctx.strokeRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
          }
        }
      },
      1,
      1
    );
    this.glassBlockMat = new THREE.MeshBasicMaterial({ map: blockTex });
    const glassWall = new THREE.Mesh(new THREE.PlaneGeometry(4.42, 2.06), this.glassBlockMat);
    glassWall.position.set(0, 1.75, -3.14);
    const nSill = createToonBox(4.48, 0.06, 0.16, frameCol, { edges: false });
    nSill.position.set(0, 0.73, -3.14);
    const nTop = createToonBox(4.48, 0.06, 0.16, frameCol, { edges: false });
    nTop.position.set(0, 2.77, -3.14);
    this.group.add(glassWall, nSill, nTop);
  }

  /**
   * 室内极简蓝白家具：冰蓝悬浮榻 + 中央半透亚克力玻璃茶几 + 冰蓝雕塑单椅 + 极简圆形雾蓝地毯
   */
  _buildMinimalistBlueFurniture() {
    // 1. 中央纯蓝极简圆形绒毯
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.55, 36),
      createToonMaterial(0x2f88eb)
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.2, 0.015, -0.25);
    rug.receiveShadow = true;
    this.group.add(rug);

    // 2. 中央半透明冰蓝亚克力玻璃茶几（通透核心单品！）
    const tableGroup = new THREE.Group();
    tableGroup.position.set(0.1, 0, -0.35);
    this.group.add(tableGroup);

    const acrylicMat = new THREE.MeshToonMaterial({
      color: 0xaad8fb,
      transparent: true,
      opacity: 0.52,
    });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.06, 0.78), acrylicMat);
    tableTop.position.y = 0.42;
    addCartoonEdges(tableTop, 0x6ea8d8);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.72), acrylicMat);
    legL.position.set(-0.56, 0.2, 0);
    addCartoonEdges(legL, 0x6ea8d8);
    const legR = legL.clone();
    legR.position.x = 0.56;
    tableGroup.add(tableTop, legL, legR);

    // 茶几上的透明冰蓝花瓶与一枝纯白极简马蹄莲 + 玻璃水壶
    const vase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.095, 0.26, 14),
      new THREE.MeshToonMaterial({ color: 0x76bdf5, transparent: true, opacity: 0.65 })
    );
    vase.position.set(-0.28, 0.58, -0.05);
    addHullOutline(vase, 1.06);
    const flowerStem = createToonBox(0.015, 0.28, 0.015, 0x7bc28f, { edges: false });
    flowerStem.position.set(-0.28, 0.72, -0.05);
    const lily = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.14, 10), createToonMaterial(0xffffff));
    lily.rotation.x = Math.PI + 0.25;
    lily.position.set(-0.28, 0.87, -0.03);
    const carafe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.072, 0.22, 12),
      new THREE.MeshToonMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.7 })
    );
    carafe.position.set(0.26, 0.56, 0.08);
    tableGroup.add(vase, flowerStem, lily, carafe);
    this._addCollider(-0.65, 0.85, -0.82, 0.12);

    // 3. 东北偏中：雕塑感冰蓝半透单人极简休闲椅
    const chair = new THREE.Group();
    chair.position.set(1.25, 0, -1.25);
    chair.rotation.y = -0.65;
    const cSeat = createToonBox(0.76, 0.14, 0.72, 0x8cc3f0);
    cSeat.position.y = 0.4;
    const cBack = createToonBox(0.76, 0.56, 0.12, 0x8cc3f0);
    cBack.position.set(0, 0.7, -0.32);
    cBack.rotation.x = -0.14;
    [-0.32, 0.32].forEach((lx) => {
      [-0.28, 0.28].forEach((lz) => {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.02, 0.36, 8),
          createToonMaterial(0xdde8f2)
        );
        leg.position.set(lx, 0.18, lz);
        chair.add(leg);
      });
    });
    chair.add(cSeat, cBack);
    this.group.add(chair);
    this._addCollider(0.72, 1.78, -1.78, -0.72);

    // 4. 西南角：冰川白×晴空蓝极简悬浮榻（底部带蓝光悬浮灯带）
    const bed = new THREE.Group();
    bed.position.set(-1.72, 0, 2.02);
    this.group.add(bed);

    const hiddenBase = createToonBox(1.56, 0.16, 1.82, 0xc2ddf2, { edges: false });
    hiddenBase.position.y = 0.08;
    this.bedGlowMat = new THREE.MeshBasicMaterial({ color: 0x73c5ff });
    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.04, 2.16), this.bedGlowMat);
    glowStrip.position.y = 0.17;
    const platform = createToonBox(2.04, 0.16, 2.24, 0xf8fbff);
    platform.position.y = 0.26;
    const mattress = createToonBox(1.88, 0.22, 2.08, 0xffffff);
    mattress.position.y = 0.45;
    const duvet = createToonBox(1.92, 0.12, 1.38, 0xa8d4f7);
    duvet.position.set(0, 0.58, -0.32);
    const headboard = createToonBox(2.12, 0.92, 0.12, 0xd8ecfc);
    headboard.position.set(0, 0.72, 1.06);
    [-0.46, 0.46].forEach((px) => {
      const pillow = createToonBox(0.68, 0.16, 0.42, 0xf7fbff);
      pillow.position.set(px, 0.64, 0.68);
      bed.add(pillow);
    });
    bed.add(hiddenBase, glowStrip, platform, mattress, duvet, headboard);
    this._addCollider(-2.82, -0.62, 0.85, 3.16);

    this._registerInteractable({
      id: 'room101-floating-bed',
      label: '在冰蓝极简悬浮榻上小憩放空',
      object: bed,
      position: new THREE.Vector3(-1.55, 0.65, 1.25),
      radius: 2.35,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showToast('🧊', '窝在清凉柔软的冰蓝悬浮榻上，看着西窗流云发呆太治愈啦~');
      },
    });
  }

  /**
   * 东南极简悬浮书桌（三档冰蓝氛围球灯）+ 东墙北侧极简水波蓝艺术画
   */
  _buildAmbientDeskAndArt() {
    // 1. 东南墙极简悬浮长桌 + 冰蓝氛围呼吸灯球（可点击切换 3 种蓝色光效氛围！）
    const desk = new THREE.Group();
    desk.position.set(1.28, 0, 2.66);
    this.group.add(desk);

    const slab = createToonBox(1.92, 0.06, 0.68, 0xf7fbff);
    slab.position.y = 0.76;
    const legL = createToonBox(0.05, 0.74, 0.6, 0xc8dff2);
    legL.position.set(-0.92, 0.37, 0);
    const legR = legL.clone();
    legR.position.x = 0.92;

    this.ambientOrbMat = createToonMaterial(0xa8dcff, {
      emissive: 0x5ab4ff,
      emissiveIntensity: 0.9,
    });
    const orbBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.06, 14),
      createToonMaterial(0xdbeaf7)
    );
    orbBase.position.set(-0.56, 0.82, 0);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), this.ambientOrbMat);
    orb.position.set(-0.56, 1.0, 0);
    addHullOutline(orb, 1.05);

    this.ambientOrbLight = new THREE.PointLight(0x7cc8ff, 1.35, 8.5, 1.45);
    this.ambientOrbLight.position.set(0.72, 1.25, 2.5);
    this.group.add(this.ambientOrbLight);

    // 极简银白蓝牙音箱 + 透明蓝色几何摆件
    const speaker = createToonBox(0.36, 0.14, 0.14, 0xdbeaf7);
    speaker.position.set(0.35, 0.86, 0);
    const prism = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshToonMaterial({ color: 0x62b4f6, transparent: true, opacity: 0.72 })
    );
    prism.position.set(0.72, 0.9, 0.04);
    desk.add(slab, legL, legR, orbBase, orb, speaker, prism);
    this._addCollider(0.25, 2.32, 2.24, 3.05);

    this._registerInteractable({
      id: 'room101-blue-mood-lamp',
      label: '切换二奶闺房冰蓝氛围灯（晴空蓝 / 冰川白 / 深海蓝）',
      object: desk,
      position: new THREE.Vector3(1.15, 0.95, 2.15),
      radius: 2.25,
      onInteract: () => {
        this.moodIdx = (this.moodIdx + 1) % 3;
        const moods = [
          { name: '晴空通透蓝', orb: 0x5ab4ff, light: 0x7cc8ff, strip: 0x73c5ff, intensity: 1.35 },
          { name: '极简冰川白', orb: 0xdff4ff, light: 0xeef8ff, strip: 0xcbe9ff, intensity: 1.5 },
          { name: '静谧深海蓝', orb: 0x2f7be0, light: 0x4592f5, strip: 0x3b86eb, intensity: 1.65 },
        ];
        const m = moods[this.moodIdx];
        if (this.ambientOrbMat) this.ambientOrbMat.emissive.setHex(m.orb);
        if (this.ambientOrbLight) {
          this.ambientOrbLight.color.setHex(m.light);
          this.ambientOrbLight.intensity = m.intensity;
        }
        if (this.bedGlowMat) this.bedGlowMat.color.setHex(m.strip);
        this.context.soundFX.playSwitch();
        this.context.showToast('🧊', `二奶闺房蓝色氛围已切换为【${m.name}】~`);
      },
    });

    // 2. 东墙北侧：竖幅《克莱因蓝奶蛙》极简壁画（571×1024 原比例）
    const texLoader = new THREE.TextureLoader();

    const kleinArtG = new THREE.Group();
    kleinArtG.position.set(3.65, 1.88, -1.2);
    kleinArtG.rotation.y = -Math.PI / 2;
    this.group.add(kleinArtG);

    const kleinFrame = createToonBox(1.16, 2.0, 0.045, 0xf6fbff, { castShadow: false });
    const kleinTex = texLoader.load('./posters/naiva-klein-blue.jpg');
    kleinTex.colorSpace = THREE.SRGBColorSpace;
    const kleinPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.04, 1.86),
      new THREE.MeshBasicMaterial({ map: kleinTex })
    );
    kleinPlane.position.z = 0.032;
    kleinArtG.add(kleinFrame, kleinPlane);

    this._registerInteractable({
      id: 'room101-klein-art',
      label: '欣赏《克莱因蓝奶蛙》极简壁画 (+1🪙)',
      object: kleinArtG,
      position: new THREE.Vector3(2.85, 1.8, -1.2),
      radius: 2.4,
      onInteract: () => {
        this.kleinArtCount += 1;
        this.context.soundFX.playChime();
        const firstBonus = this.kleinArtCount === 1;
        if (firstBonus && typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showModal(
          '🖼️ 101 极简壁画 · 克莱因蓝奶蛙',
          `<div style="text-align:center;">
            <img src="./posters/naiva-klein-blue.jpg" alt="克莱因蓝奶蛙" style="max-width:100%;max-height:320px;border-radius:12px;border:3px solid #6fa6d6;box-shadow:0 8px 24px rgba(37,86,133,0.18);" />
            <p style="margin-top:10px;color:#2d4e6b;font-weight:700;">纯净克莱因蓝中的呆萌奶蛙，极简留白拉满高级感！${firstBonus ? '（首次赏画 +1🪙）' : ''}</p>
          </div>`
        );
      },
    });

    // 3. 南墙床头上方：横幅《碧海浮蛙》通透海洋壁画（1024×571 原比例）
    const oceanArtG = new THREE.Group();
    oceanArtG.position.set(-1.72, 2.18, 3.16);
    oceanArtG.rotation.y = Math.PI;
    this.group.add(oceanArtG);

    const oceanFrame = createToonBox(2.28, 1.32, 0.045, 0xf6fbff, { castShadow: false });
    const oceanTex = texLoader.load('./posters/naiva-ocean-float.jpg');
    oceanTex.colorSpace = THREE.SRGBColorSpace;
    const oceanPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.16, 1.2),
      new THREE.MeshBasicMaterial({ map: oceanTex })
    );
    oceanPlane.position.z = 0.032;
    oceanArtG.add(oceanFrame, oceanPlane);

    this._registerInteractable({
      id: 'room101-ocean-art',
      label: '欣赏《碧海浮蛙》极简海洋壁画 (+1🪙)',
      object: oceanArtG,
      position: new THREE.Vector3(-1.35, 1.85, 1.55),
      radius: 2.65,
      onInteract: () => {
        this.oceanArtCount += 1;
        this.context.soundFX.playChime();
        const firstBonus = this.oceanArtCount === 1;
        if (firstBonus && typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showModal(
          '🖼️ 101 极简壁画 · 碧海浮蛙',
          `<div style="text-align:center;">
            <img src="./posters/naiva-ocean-float.jpg" alt="碧海浮蛙" style="max-width:100%;max-height:300px;border-radius:12px;border:3px solid #6fa6d6;box-shadow:0 8px 24px rgba(37,86,133,0.18);" />
            <p style="margin-top:10px;color:#2d4e6b;font-weight:700;">一只仰漂晒太阳、一只淡定站水底，果冻海与蓝天太通透啦！${firstBonus ? '（首次赏画 +1🪙）' : ''}</p>
          </div>`
        );
      },
    });
  }

  _buildRecessedLinearLights() {
    [-1.2, 1.2].forEach((lz) => {
      const bar = createToonBox(4.2, 0.04, 0.12, 0xf8fcff, {
        edges: false,
        castShadow: false,
        matOptions: { emissive: 0xdff2ff, emissiveIntensity: 0.95 },
      });
      bar.position.set(0, 3.47, lz);
      this.group.add(bar);
    });

    this.roomLight = new THREE.PointLight(0xeef7ff, 1.9, 13, 1.3);
    this.roomLight.position.set(0, 3.05, 0);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x22385e);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xc9b4e8);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
    if (this.glassBlockMat) {
      if (mode === 'night') this.glassBlockMat.color.setHex(0x527cb3);
      else if (mode === 'dusk') this.glassBlockMat.color.setHex(0xd4d0f5);
      else this.glassBlockMat.color.setHex(0xffffff);
    }
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.1 : mode === 'dusk' ? 1.95 : 1.85;
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y +=
        (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    if (this.terraceDoorN && this.terraceDoorS) {
      const targetN = -0.54 - this.terraceDoorSlide;
      const targetS = 0.54 + this.terraceDoorSlide;
      this.terraceDoorN.position.z += (targetN - this.terraceDoorN.position.z) * Math.min(1, dt * 7);
      this.terraceDoorS.position.z += (targetS - this.terraceDoorS.position.z) * Math.min(1, dt * 7);
    }

    this.clouds.forEach((c) => {
      c.position.z = c.userData.baseZ + Math.sin(elapsed * c.userData.speed) * 0.45;
    });

    if (this.ambientOrbMat) {
      this.ambientOrbMat.emissiveIntensity = 0.78 + Math.sin(elapsed * 2.2) * 0.16;
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.clouds = [];
  }
}
