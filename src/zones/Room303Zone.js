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
 * 区域 16：303 豌豆尖的奶蛙
 * - 满屋 14 只按参考图 1:1 打造的 3D 捧肚梨形奶黄绿眼「奶蛙」
 * - 嫩绿豌豆尖盆栽、头顶豌豆尖幼苗的 C 位巨型奶蛙（拍肚皮 +2🪙）
 * - 豌豆尖召集铃台（按响让满屋 14 只奶蛙集体欢呼蹦迪 +1🪙）
 * - 阳光飘窗台奶蛙阵列 + 实木展示柜迷你手办奶蛙 + 典藏挂画
 */
export default class Room303Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room303Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.12, maxX: 3.12, minZ: -2.72, maxZ: 2.72 };

    // 303 在 3F 走廊左侧，因此出门在东墙 (+X)，进门面朝西偏北
    this.spawnPoints = {
      default: { position: new THREE.Vector3(2.25, 0, 1.35), yaw: -Math.PI * 0.65 },
      fromHallway: { position: new THREE.Vector3(2.25, 0, 1.35), yaw: -Math.PI * 0.65 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;

    this.frogs = []; // { root, pivot, baseY, leftArm, rightArm, sprout, phase, bounce }
    this.heroFrog = null;
    this.clouds = [];
    this.roomLight = null;
    this.windowSkyMat = null;
    this.patCount = 0;
    this.bellCount = 0;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorToHallway3F();
    this._buildNorthStageAndRug();
    this._buildWestSunnyWindowBench();
    this._buildSouthShelfSofaAndPortrait();
    this._buildPeaShootPlantersAndBell();
    this._buildAllMilkFrogs();
    this._buildCeilingLamp();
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
    const floorTex = createWoodFloorTexture('#f3dfb3', '#cca969');
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 豌豆尖浅嫩绿 × 奶白清新条纹壁纸
    const wallTex = createWallpaperTexture('#fcfff6', '#e4f4db');
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    eastWall.position.set(W / 2 + 0.11, H / 2, 0);
    eastWall.receiveShadow = true;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.11);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.11);
    southWall.receiveShadow = true;

    // 西墙阳光大窗（z = -1.2 ~ +0.8, y = 1.05 ~ 2.55，严格分段零共面重叠）
    const westBot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.05, D), wallMat);
    westBot.position.set(-W / 2 - 0.11, 0.525, 0);
    westBot.receiveShadow = true;
    const westTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 2.55, D), wallMat);
    westTop.position.set(-W / 2 - 0.11, 2.55 + (H - 2.55) / 2, 0);
    westTop.receiveShadow = true;
    const westNorth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 1.9), wallMat);
    westNorth.position.set(-W / 2 - 0.11, 1.8, -2.15);
    westNorth.receiveShadow = true;
    const westSouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 2.3), wallMat);
    westSouth.position.set(-W / 2 - 0.11, 1.8, 1.95);
    westSouth.receiveShadow = true;

    this.group.add(eastWall, northWall, southWall, westBot, westTop, westNorth, westSouth);

    // 橄榄绿棕踢脚线（角落内缩零重叠）
    const baseColor = 0x6f8b52;
    const bbN = createToonBox(W, 0.15, 0.06, baseColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.075, -D / 2 + 0.03);
    const bbS = createToonBox(W, 0.15, 0.06, baseColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.075, D / 2 - 0.03);
    const bbW = createToonBox(0.06, 0.15, D - 0.12, baseColor, { edges: false, castShadow: false });
    bbW.position.set(-W / 2 + 0.03, 0.075, 0);
    const bbE = createToonBox(0.06, 0.15, D - 0.12, baseColor, { edges: false, castShadow: false });
    bbE.position.set(W / 2 - 0.03, 0.075, 0);
    this.group.add(bbN, bbS, bbW, bbE);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfdfff8)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 东墙出门返回 3F 公寓走廊
   */
  _buildExitDoorToHallway3F() {
    const z = 1.35;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(3.46, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0x6e5a28;
    const p1 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p1.position.set(0, 1.18, -0.64);
    const p2 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p2.position.set(0, 1.18, 0.64);
    const top = createToonBox(0.2, 0.15, 1.44, frameColor);
    top.position.set(0, 2.34, 0);
    doorGroup.add(p1, p2, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 2.26),
      new THREE.MeshBasicMaterial({ color: 0xf4fae8 })
    );
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.02, 1.13, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(-0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.14, 0x9bd283);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xf6fceb);
    inset.position.set(-0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(-0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#e5f4d8';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#5c7a42';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#364a24';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 出门去 3F 走廊', w / 2, h / 2);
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
      id: 'room303-exit-hallway3f',
      label: '返回 3F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(2.72, 1.2, z),
      radius: 2.25,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🌱', '告别满屋豌豆尖奶蛙，回到 3F 公寓走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway3F', 'fromRoom303');
        }, 300);
      },
    });
  }

  /**
   * 中央豌豆尖奶蛙圆地毯 + 北墙阶梯木质奶蛙展示舞台与牌匾
   */
  _buildNorthStageAndRug() {
    // 1. 中央奶黄 × 豌豆绿圆形地毯
    const rugTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#fff9df';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 240, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 18;
      ctx.strokeStyle = '#8ecf72';
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#5c7a42';
      ctx.stroke();

      // 地毯中央 Q 版奶蛙大眼微笑暗纹
      ctx.fillStyle = '#f8e7a8';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 130, 0, Math.PI * 2);
      ctx.fill();
      [-52, 52].forEach((dx) => {
        ctx.fillStyle = '#8fc47a';
        ctx.beginPath();
        ctx.arc(w / 2 + dx, h / 2 - 26, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#241e16';
        ctx.beginPath();
        ctx.arc(w / 2 + dx, h / 2 - 26, 14, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.strokeStyle = '#5a4620';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 38, h / 2 + 24);
      ctx.quadraticCurveTo(w / 2, h / 2 + 46, w / 2 + 38, h / 2 + 24);
      ctx.stroke();
    });
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.58, 32),
      createToonMaterial(0xffffff, { map: rugTex, transparent: true })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.015, 0.08);
    rug.receiveShadow = true;
    this.group.add(rug);

    // 2. 北墙阶梯展示台（摆放大王奶蛙与护法奶蛙们）
    const stage = new THREE.Group();
    stage.position.set(0, 0, -2.32);
    this.group.add(stage);

    const step1 = createToonBox(3.6, 0.18, 1.32, 0xeef7df);
    step1.position.set(0, 0.09, 0);
    const step2 = createToonBox(1.85, 0.18, 0.96, 0xfbd450);
    step2.position.set(0, 0.27, -0.14);
    stage.add(step1, step2);

    // 北墙高挂「🌱 豌豆尖的奶蛙乐园」木质牌匾
    const plaqueTex = createCanvasTexture(640, 140, (ctx, w, h) => {
      ctx.fillStyle = '#5c7a42';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbd450';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#fff9de';
      ctx.font = 'bold 46px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🌱 303 · 豌豆尖的奶蛙 💛', w / 2, h / 2, w - 40);
    });
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, 0.52, 0.08),
      createToonMaterial(0xffffff, { map: plaqueTex })
    );
    plaque.position.set(0, 2.55, -0.74);
    addCartoonEdges(plaque);
    stage.add(plaque);

    this._addCollider(-1.9, 1.9, -3.02, -1.58);
  }

  /**
   * 西墙阳光大窗与实木飘窗长凳（上面摆满迷你奶蛙与豌豆尖小盆栽）
   */
  _buildWestSunnyWindowBench() {
    const x = -3.5;
    const zCenter = -0.2;

    const skyTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#72c6f7');
      grad.addColorStop(0.68, '#caefff');
      grad.addColorStop(1, '#f4fbe6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.4), this.windowSkyMat);
    sky.rotation.y = Math.PI / 2;
    sky.position.set(x - 0.85, 1.85, zCenter);
    this.group.add(sky);

    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 2; i += 1) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), cloudMat);
      s2.position.set(0, -0.05, 0.22);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), cloudMat);
      s3.position.set(0, -0.04, -0.22);
      cg.add(s1, s2, s3);
      cg.position.set(x - 0.45, 2.0 + i * 0.24, zCenter - 0.4 + i * 0.85);
      cg.userData.baseZ = cg.position.z;
      cg.userData.speed = 0.25 + i * 0.08;
      this.group.add(cg);
      this.clouds.push(cg);
    }

    // 窗框与窗格
    const sill = createToonBox(0.32, 0.1, 2.24, 0xf0ca8e);
    sill.position.set(x + 0.06, 1.05, zCenter);
    const vBar = createToonBox(0.08, 1.5, 0.08, 0xfff8eb);
    vBar.position.set(x, 1.8, zCenter);
    const hBar = createToonBox(0.06, 0.08, 2.04, 0xfff8eb);
    hBar.position.set(x, 1.8, zCenter);
    this.group.add(sill, vBar, hBar);

    // 窗下实木飘窗矮柜长凳（高度 0.56m，放 3 只晒太阳奶蛙）
    const bench = createToonBox(0.68, 0.54, 2.55, 0xe9c487);
    bench.position.set(-3.12, 0.27, zCenter);
    const pad = createToonBox(0.64, 0.06, 2.48, 0xc8e7b8);
    pad.position.set(-3.12, 0.57, zCenter);
    this.group.add(bench, pad);
    this._addCollider(-3.48, -2.68, -1.52, 1.12);
  }

  /**
   * 南墙：实木奶蛙手办展示柜 + 豌豆绿双人小沙发 + 《奶蛙本尊》典藏挂画
   */
  _buildSouthShelfSofaAndPortrait() {
    // 1. 西南角实木多层展示柜（摆放 3 只迷你奶蛙手办）
    const shelf = new THREE.Group();
    shelf.position.set(-1.35, 0, 2.68);
    this.group.add(shelf);

    const wood = 0xd9ae72;
    const back = createToonBox(1.85, 1.95, 0.06, 0xf7e7c8, { castShadow: false });
    back.position.set(0, 0.975, 0.24);
    const leftSide = createToonBox(0.08, 1.95, 0.52, wood);
    leftSide.position.set(-0.9, 0.975, 0);
    const rightSide = createToonBox(0.08, 1.95, 0.52, wood);
    rightSide.position.set(0.9, 0.975, 0);
    shelf.add(back, leftSide, rightSide);

    [0.06, 0.68, 1.32, 1.92].forEach((sy) => {
      const plank = createToonBox(1.82, 0.07, 0.5, wood);
      plank.position.set(0, sy, 0);
      shelf.add(plank);
    });
    this._addCollider(-2.35, -0.35, 2.34, 3.05);

    // 2. 东南侧嫩绿豌豆小沙发（坐着 1 只放松奶蛙）
    const sofa = new THREE.Group();
    sofa.position.set(1.38, 0, 2.35);
    this.group.add(sofa);

    const sBase = createToonBox(1.68, 0.44, 0.86, 0x8cc778);
    sBase.position.y = 0.22;
    const sBack = createToonBox(1.68, 0.64, 0.2, 0x7cb868);
    sBack.position.set(0, 0.64, 0.34);
    const armL = createToonBox(0.18, 0.56, 0.86, 0x7cb868);
    armL.position.set(-0.76, 0.36, 0);
    const armR = createToonBox(0.18, 0.56, 0.86, 0x7cb868);
    armR.position.set(0.76, 0.36, 0);
    const cushion = createToonBox(0.42, 0.36, 0.14, 0xfbd450);
    cushion.position.set(-0.42, 0.6, 0.16);
    cushion.rotation.z = 0.14;
    sofa.add(sBase, sBack, armL, armR, cushion);
    this._addCollider(0.45, 2.32, 1.85, 2.9);

    // 3. 南墙正上方装裱《奶蛙本尊》挂画（复用 public/posters/naiva-book-cover.jpg，零额外体积）
    const artGroup = new THREE.Group();
    artGroup.position.set(1.38, 1.96, 3.04);
    this.group.add(artGroup);

    const frame = createToonBox(0.96, 1.24, 0.06, 0x6e5a28);
    const matBoard = createToonBox(0.84, 1.12, 0.014, 0xfffdf6, {
      edges: false,
      castShadow: false,
    });
    matBoard.position.z = -0.036;

    const tex = new THREE.TextureLoader().load('./posters/naiva-book-cover.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 1.0),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    art.rotation.y = Math.PI;
    art.position.z = -0.048;
    artGroup.add(frame, matBoard, art);

    this._registerInteractable({
      id: 'room303-frog-portrait',
      label: '欣赏《豌豆尖的奶蛙》典藏画像',
      object: artGroup,
      position: new THREE.Vector3(1.38, 1.7, 2.2),
      radius: 2.3,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showModal(
          '🖼️ 303 典藏画像 · 豌豆尖的奶蛙',
          `<div style="text-align:center;">
             <img src="./posters/naiva-book-cover.jpg" alt="豌豆尖的奶蛙" style="width:100%;max-width:300px;border-radius:16px;border:3px solid #6f8b52;display:block;margin:0 auto 12px;" />
             <p style="font-size:13px;color:#4a5a36;">标志性梨形奶蛋黄小身板、软乎乎奶油圆肚皮、橄榄棕小爪捧肚、清澈豆绿大眼睛——303 房间里整整住着 14 只奶蛙家族成员！</p>
           </div>`
        );
      },
    });
  }

  /**
   * 鲜嫩豌豆尖盆栽 + 中央「豌豆尖召集铃」互动台
   */
  _buildPeaShootPlantersAndBell() {
    // 鲜嫩豌豆尖盆栽生成器（陶土盆 + 嫩绿豌豆茎叶 + 小白豌豆花）
    const makePeaPlanter = (px, pz, scale = 1) => {
      const g = new THREE.Group();
      g.position.set(px, 0, pz);
      g.scale.setScalar(scale);

      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.18, 0.36, 12),
        createToonMaterial(0xe08d58)
      );
      pot.position.y = 0.18;
      addHullOutline(pot, 1.06);
      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.21, 0.04, 12),
        createToonMaterial(0x5c462e)
      );
      soil.position.y = 0.35;
      g.add(pot, soil);

      const stemMat = createToonMaterial(0x5eb852);
      const leafMat = createToonMaterial(0x88dc66);
      const flowerMat = createToonMaterial(0xfffdf2);

      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const r = 0.08 + (i % 2) * 0.05;
        const h = 0.32 + (i % 3) * 0.12;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, h, 6), stemMat);
        stem.position.set(Math.cos(a) * r, 0.35 + h / 2, Math.sin(a) * r);
        stem.rotation.z = Math.cos(a) * 0.22;
        stem.rotation.x = Math.sin(a) * 0.22;

        // 对生嫩绿豌豆尖双叶
        [-1, 1].forEach((side) => {
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), leafMat);
          leaf.scale.set(1.25, 0.38, 0.85);
          leaf.position.set(
            Math.cos(a) * (r + 0.04) + side * 0.055,
            0.35 + h,
            Math.sin(a) * (r + 0.04)
          );
          leaf.rotation.z = side * -0.35;
          addHullOutline(leaf, 1.08);
          g.add(leaf);
        });

        if (i % 2 === 0) {
          const flower = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), flowerMat);
          flower.position.set(Math.cos(a) * (r + 0.05), 0.39 + h, Math.sin(a) * (r + 0.05));
          g.add(flower);
        }
        g.add(stem);
      }

      this.group.add(g);
    };

    makePeaPlanter(-2.78, -2.35, 1.15);
    makePeaPlanter(2.78, -2.35, 1.15);
    makePeaPlanter(-2.85, 2.35, 1.05);
    this._addCollider(-3.2, -2.35, -2.75, -1.95);
    this._addCollider(2.35, 3.2, -2.75, -1.95);
    this._addCollider(-3.25, -2.45, 1.95, 2.75);

    // 豌豆尖召集铃互动台（x = 0.0, z = 0.85）
    const bellStand = new THREE.Group();
    bellStand.position.set(0, 0, 0.92);
    this.group.add(bellStand);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.66, 14),
      createToonMaterial(0x88c083)
    );
    post.position.y = 0.33;
    addHullOutline(post, 1.05);

    const topPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16),
      createToonMaterial(0xfff7dc)
    );
    topPlate.position.y = 0.68;
    addHullOutline(topPlate, 1.05);

    const bellDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      createToonMaterial(0xfbd450, { emissive: 0xf5b83d, emissiveIntensity: 0.3 })
    );
    bellDome.position.y = 0.71;
    addHullOutline(bellDome, 1.08);

    const bellBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.04, 10),
      createToonMaterial(0x5eb852)
    );
    bellBtn.position.y = 0.86;
    bellStand.add(post, topPlate, bellDome, bellBtn);

    this._addCollider(-0.34, 0.34, 0.58, 1.26);

    this._registerInteractable({
      id: 'room303-frog-bell',
      label: '按响豌豆尖召集铃，让满屋 14 只奶蛙集体蹦迪 (+1🪙)',
      object: bellStand,
      position: new THREE.Vector3(0, 0.8, 0.92),
      radius: 2.1,
      onInteract: () => {
        this.bellCount += 1;
        this.frogs.forEach((f, idx) => {
          setTimeout(() => {
            f.bounce = 1;
          }, (idx % 5) * 45);
        });
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        const lines = [
          '叮铃铃！满屋 14 只奶蛙同时捧着圆肚子原地蹦起，满屋都是软萌弹跳声！+1🪙',
          '豌豆尖大奶蛙领衔齐舞，窗台和展示柜上的小奶蛙们也跟着挥动橄榄小手！+1🪙',
          '恭喜触发「满屋奶蛙大合唱」，全员豆绿大眼睛齐刷刷看向你~ +1🪙',
        ];
        this.context.showToast('🌱', lines[(this.bellCount - 1) % lines.length]);
      },
    });
  }

  /**
   * 按参考图 1:1 打造 3D 站立捧肚「奶蛙」
   * 特征：梨形奶蛋黄身躯 + 奶油麦色圆肚皮 + 豆绿大眼黑瞳 + 扁嘴 + 橄榄棕四指小手捧肚 + 橄榄棕三趾扁脚
   */
  _createMilkFrog({ x, y = 0, z, yaw = 0, scale = 1, phase = 0, hasSprout = false }) {
    const model = createMilkFrogModel({ x, y, z, yaw, scale, hasSprout });
    this.group.add(model.root);

    const record = {
      root: model.root,
      pivot: model.pivot,
      baseY: 0,
      leftArm: model.leftArm,
      rightArm: model.rightArm,
      sprout: model.sprout,
      phase,
      bounce: 0,
    };
    this.frogs.push(record);
    return record;
  }

  /**
   * 满屋摆放 14 只大小各异的 3D 奶蛙！
   */
  _buildAllMilkFrogs() {
    // 1. C位巨型「豌豆尖大奶蛙」站在北墙双层高台正中央
    this.heroFrog = this._createMilkFrog({
      x: 0,
      y: 0.36,
      z: -2.42,
      yaw: 0,
      scale: 1.22,
      phase: 0.0,
      hasSprout: true,
    });
    this._registerInteractable({
      id: 'room303-hero-milkfrog',
      label: '拍一拍 C 位「豌豆尖大奶蛙」的圆肚皮 (+2🪙)',
      object: this.heroFrog.root,
      position: new THREE.Vector3(0, 1.05, -2.1),
      radius: 2.45,
      onInteract: () => {
        this.patCount += 1;
        this.heroFrog.bounce = 1;
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        const msgs = [
          '噗叽！你轻轻拍了拍「豌豆尖大奶蛙」软乎乎的大圆肚皮，头顶嫩芽开心摇晃~ +2🪙',
          '大奶蛙瞪圆豆绿眼睛朝你点点头，用橄榄棕小爪护住肚皮发来 2 枚金币！+2🪙',
          '「豌豆尖大奶蛙」今天刚刚吃饱嫩豌豆尖，圆润度 +100%！+2🪙',
        ];
        this.context.showToast('💛', msgs[(this.patCount - 1) % msgs.length]);
      },
    });

    // 2~5. 北墙舞台两侧的 4 只护法奶蛙
    this._createMilkFrog({ x: -1.22, y: 0.18, z: -2.2, yaw: 0.28, scale: 0.86, phase: 0.8, hasSprout: true });
    this._createMilkFrog({ x: 1.22, y: 0.18, z: -2.2, yaw: -0.28, scale: 0.86, phase: 1.6, hasSprout: false });
    this._createMilkFrog({ x: -2.1, y: 0, z: -1.45, yaw: 0.62, scale: 0.78, phase: 2.3, hasSprout: false });
    this._createMilkFrog({ x: 2.1, y: 0, z: -1.45, yaw: -0.62, scale: 0.78, phase: 3.1, hasSprout: true });

    // 6~7. 中央圆地毯迎宾奶蛙（可互动撸一只）
    const greeterL = this._createMilkFrog({
      x: -1.05,
      y: 0,
      z: 0.18,
      yaw: 0.92,
      scale: 0.82,
      phase: 3.9,
      hasSprout: false,
    });
    const greeterR = this._createMilkFrog({
      x: 1.02,
      y: 0,
      z: -0.35,
      yaw: -0.78,
      scale: 0.74,
      phase: 4.5,
      hasSprout: true,
    });
    this._addCollider(-1.42, -0.68, -0.18, 0.54);
    this._addCollider(0.68, 1.36, -0.68, -0.02);

    this._registerInteractable({
      id: 'room303-greeter-frog',
      label: '和圆地毯上的奶蛙击个掌 (+1🪙)',
      object: greeterL.root,
      position: new THREE.Vector3(-1.05, 0.6, 0.18),
      radius: 2.0,
      onInteract: () => {
        greeterL.bounce = 1;
        greeterR.bounce = 1;
        this.context.soundFX.playPop();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast('🐸', '地毯上的两只小奶蛙伸出橄榄小手跟你击掌，欢迎光临 303！+1🪙');
      },
    });

    // 8~10. 西墙阳光飘窗长凳上排排站的 3 只晒太阳奶蛙
    this._createMilkFrog({ x: -3.08, y: 0.6, z: -0.95, yaw: Math.PI / 2, scale: 0.62, phase: 1.1, hasSprout: false });
    this._createMilkFrog({ x: -3.08, y: 0.6, z: -0.2, yaw: Math.PI / 2, scale: 0.66, phase: 2.0, hasSprout: true });
    this._createMilkFrog({ x: -3.08, y: 0.6, z: 0.55, yaw: Math.PI / 2, scale: 0.62, phase: 2.9, hasSprout: false });

    // 11~13. 西南实木展示柜上的 3 只迷你奶蛙手办
    this._createMilkFrog({ x: -1.85, y: 0.715, z: 2.66, yaw: Math.PI, scale: 0.42, phase: 0.5, hasSprout: false });
    this._createMilkFrog({ x: -1.35, y: 1.355, z: 2.66, yaw: Math.PI, scale: 0.44, phase: 1.8, hasSprout: true });
    this._createMilkFrog({ x: -0.85, y: 0.715, z: 2.66, yaw: Math.PI, scale: 0.42, phase: 3.2, hasSprout: false });

    // 14. 东南嫩绿沙发上躺平陪坐的悠闲奶蛙
    this._createMilkFrog({
      x: 1.62,
      y: 0.44,
      z: 2.32,
      yaw: -Math.PI * 0.88,
      scale: 0.68,
      phase: 5.1,
      hasSprout: false,
    });
  }

  _buildCeilingLamp() {
    const g = new THREE.Group();
    g.position.set(0, 3.48, 0);
    this.group.add(g);

    const cord = createToonBox(0.04, 0.36, 0.04, 0x5c7a42, { edges: false });
    cord.position.y = -0.18;
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 0.24, 16, 1, true),
      createToonMaterial(0x88c083, { side: THREE.DoubleSide })
    );
    shade.position.y = -0.4;
    addHullOutline(shade, 1.05);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      createToonMaterial(0xfffbe2, { emissive: 0xffdf88, emissiveIntensity: 0.95 })
    );
    bulb.position.y = -0.46;
    g.add(cord, shade, bulb);

    this.roomLight = new THREE.PointLight(0xfff0cc, 1.55, 12, 1.4);
    this.roomLight.position.set(0, 2.75, 0);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.5 : mode === 'dusk' ? 1.9 : 1.45;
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

    this.clouds.forEach((c) => {
      c.position.z = c.userData.baseZ + Math.sin(elapsed * c.userData.speed) * 0.35;
    });

    // 14 只奶蛙集体轻柔呼吸、小手轻拍肚皮、豌豆芽摇曳与互动弹跳
    this.frogs.forEach((f) => {
      const sway = Math.sin(elapsed * 2.2 + f.phase);
      let jumpY = 0;
      if (f.bounce > 0.01) {
        f.bounce = Math.max(0, f.bounce - dt * 2.3);
        jumpY = Math.sin(f.bounce * Math.PI) * 0.32;
      }
      f.pivot.position.y = f.baseY + jumpY;
      f.pivot.scale.set(1 - sway * 0.015, 1 + sway * 0.025, 1 - sway * 0.015);
      f.pivot.rotation.z = sway * 0.03;

      if (f.leftArm && f.rightArm) {
        const wave = jumpY > 0.01 ? Math.sin(f.bounce * Math.PI * 2) * 0.45 : sway * 0.06;
        f.leftArm.rotation.x = wave;
        f.rightArm.rotation.x = -wave;
      }
      if (f.sprout) {
        f.sprout.rotation.z = Math.sin(elapsed * 3.4 + f.phase) * 0.16;
      }
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.frogs = [];
    this.clouds = [];
  }
}
