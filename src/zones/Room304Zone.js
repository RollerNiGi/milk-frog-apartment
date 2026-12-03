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
 * 区域 14：304 女明星的家
 * - 4 只按参考图 1:1 打造的 3D 奶黄绿眼软糯「奶猫」
 * - 多层猫爬架 + 猫隧道 / 逗猫棒 / 毛线球猫玩具（互动全部奶猫欢呼 +1🪙）
 * - 女明星多屏直播剪辑工作台（3 台电脑 + 补光灯 + 麦克风）
 * - 北墙直通独立衣帽间（closet304）
 * - 东墙落地推拉玻璃门直通沙滩海景阳台（balcony304）
 */
export default class Room304Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room304Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.32, maxX: 3.32, minZ: -2.82, maxZ: 2.82 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(-2.35, 0, 1.45), yaw: Math.PI * 0.62 },
      fromHallway: { position: new THREE.Vector3(-2.35, 0, 1.45), yaw: Math.PI * 0.62 },
      fromCloset: { position: new THREE.Vector3(-0.35, 0, -2.02), yaw: 0 },
      fromBalcony: { position: new THREE.Vector3(2.45, 0, -0.1), yaw: -Math.PI / 2 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;
    this.closetDoorLeft = null;
    this.closetDoorRight = null;
    this.closetDoorOpen = 0;
    this.balconyDoorPanel = null;
    this.balconyDoorOpen = 0;

    this.milkCats = []; // { pivot, baseY, tail, phase, bounce }
    this.hangingToyPivot = null;
    this.featherWandPivot = null;
    this.roomLight = null;
    this.windowSkyMat = null;
    this.petCount = 0;
    this.toyPlayCount = 0;
    this.deskCheckCount = 0;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorToHallway3F();
    this._buildClosetDoorNorth();
    this._buildEastBeachBalconyDoor();
    this._buildCenterStarRugAndSofa();
    this._buildCatTreeAndToys();
    this._buildCelebrityComputerDesk();
    this._buildMilkCatPortraitFrame();
    this._buildAllMilkCats();
    this._buildChandelier();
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
    const W = 7.4;
    const D = 6.4;
    const H = 3.5;

    // 暖香槟浅橡木地板
    const floorTex = createWoodFloorTexture('#f6e7cf', '#d7b98c');
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 柔粉香槟奶白细条纹轻奢壁纸
    const wallTex = createWallpaperTexture('#fffaf6', '#fcebe4');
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

    // 东墙带落地海景阳台推拉门洞口（z = -1.25 ~ +1.05, y = 0 ~ 2.52，严格分段零共面重叠）
    const eastTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 2.52, D), wallMat);
    eastTop.position.set(W / 2 + 0.11, 2.52 + (H - 2.52) / 2, 0);
    eastTop.receiveShadow = true;

    const eastNorth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.52, 1.95), wallMat);
    eastNorth.position.set(W / 2 + 0.11, 1.26, -2.225);
    eastNorth.receiveShadow = true;

    const eastSouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.52, 2.15), wallMat);
    eastSouth.position.set(W / 2 + 0.11, 1.26, 2.125);
    eastSouth.receiveShadow = true;

    this.group.add(leftWall, northWall, southWall, eastTop, eastNorth, eastSouth);

    // 香槟金木踢脚线（角落严格内缩零重叠）
    const baseColor = 0xc69f64;
    const bbN = createToonBox(W, 0.15, 0.06, baseColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.075, -D / 2 + 0.03);
    const bbS = createToonBox(W, 0.15, 0.06, baseColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.075, D / 2 - 0.03);
    const bbW = createToonBox(0.06, 0.15, D - 0.12, baseColor, { edges: false, castShadow: false });
    bbW.position.set(-W / 2 + 0.03, 0.075, 0);
    const bbEN = createToonBox(0.06, 0.15, 1.88, baseColor, { edges: false, castShadow: false });
    bbEN.position.set(W / 2 - 0.03, 0.075, -2.2);
    const bbES = createToonBox(0.06, 0.15, 2.08, baseColor, { edges: false, castShadow: false });
    bbES.position.set(W / 2 - 0.03, 0.075, 2.1);
    this.group.add(bbN, bbS, bbW, bbEN, bbES);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffcf8)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 西墙出门返回 3F 公寓走廊
   */
  _buildExitDoorToHallway3F() {
    const z = 1.45;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-3.66, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0xb89055;
    const p1 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p1.position.set(0, 1.18, -0.64);
    const p2 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p2.position.set(0, 1.18, 0.64);
    const top = createToonBox(0.2, 0.15, 1.44, frameColor);
    top.position.set(0, 2.34, 0);
    doorGroup.add(p1, p2, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 2.26),
      new THREE.MeshBasicMaterial({ color: 0xfff5ec })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.13, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.14, 0xf7bfd0);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xfff7f9);
    inset.position.set(0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#fde4ec';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#b88360';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#5c3d31';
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
      id: 'room304-exit-hallway3f',
      label: '返回 3F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(-2.85, 1.2, z),
      radius: 2.25,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = -Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🌟', '告别女明星和奶猫们，回到 3F 公寓走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway3F', 'fromRoom304');
        }, 300);
      },
    });
  }

  /**
   * 北墙：直通独立衣帽间（304 奢华法式双开门）
   */
  _buildClosetDoorNorth() {
    const x = -0.35;
    const z = -3.14;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this.group.add(g);

    const frameColor = 0xd6b06b;
    const leftPost = createToonBox(0.14, 2.42, 0.16, frameColor);
    leftPost.position.set(-0.82, 1.21, 0);
    const rightPost = createToonBox(0.14, 2.42, 0.16, frameColor);
    rightPost.position.set(0.82, 1.21, 0);
    const topBar = createToonBox(1.82, 0.16, 0.2, frameColor);
    topBar.position.set(0, 2.4, 0);
    g.add(leftPost, rightPost, topBar);

    // 门后暖金灯光内景背景
    const backTex = createCanvasTexture(256, 384, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fff7e6');
      grad.addColorStop(1, '#fbe2ec');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(214, 176, 107, 0.35)';
      ctx.fillRect(24, 90, w - 48, 10);
      ['#f7a8c4', '#fde368', '#a8d5a2', '#d7b8f3', '#ff9f8c'].forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(36 + i * 38, 102, 26, 150);
      });
    });
    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 2.3),
      new THREE.MeshBasicMaterial({ map: backTex })
    );
    backing.position.set(0, 1.15, -0.02);
    g.add(backing);

    // 左右法式香槟双开门扇
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0xfff8f0,
      transparent: true,
      opacity: 0.38,
    });
    const makeLeaf = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.74, 0, 0.03);
      const leafW = 0.72;
      const offsetX = -side * (leafW / 2);

      const bottomPanel = createToonBox(leafW, 0.92, 0.08, 0xfff4f7);
      bottomPanel.position.set(offsetX, 0.46, 0);
      const topRail = createToonBox(leafW, 0.14, 0.08, 0xfff4f7);
      topRail.position.set(offsetX, 2.24, 0);
      const outerStile = createToonBox(0.1, 1.25, 0.08, 0xfff4f7);
      outerStile.position.set(offsetX + side * 0.31, 1.545, 0);
      const innerStile = createToonBox(0.1, 1.25, 0.08, 0xfff4f7);
      innerStile.position.set(offsetX - side * 0.31, 1.545, 0);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.24), glassMat);
      pane.position.set(offsetX, 1.545, 0.02);

      const handle = createToonBox(0.04, 0.24, 0.07, 0xfbd450);
      handle.position.set(offsetX - side * 0.26, 1.06, 0.06);

      pivot.add(bottomPanel, topRail, outerStile, innerStile, pane, handle);
      return pivot;
    };

    this.closetDoorLeft = makeLeaf(-1);
    this.closetDoorRight = makeLeaf(1);
    g.add(this.closetDoorLeft, this.closetDoorRight);

    // 门楣「DRESSING ROOM · 独立衣帽间」发光招牌
    const signTex = createCanvasTexture(512, 112, (ctx, w, h) => {
      ctx.fillStyle = '#3a2b28';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f3cc73';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👗 304 独立衣帽间 · CLOSET', w / 2, h / 2);
    });
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.76, 0.36, 0.08),
      createToonMaterial(0xffffff, {
        map: signTex,
        emissive: 0x3b2c12,
        emissiveIntensity: 0.35,
      })
    );
    sign.position.set(0, 2.74, 0.06);
    addCartoonEdges(sign);
    g.add(sign);

    // 衣帽间门口地垫
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#fff0f5';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d6b06b';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#6b424c';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👗 进入独立衣帽间', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.025, 0.72),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(0, 0.012, 0.56);
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    g.add(mat);

    this._registerInteractable({
      id: 'room304-enter-closet',
      label: '进入 304 独立衣帽间（换装 & 奢华礼服区）',
      object: g,
      position: new THREE.Vector3(x, 1.25, -2.35),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.closetDoorOpen = 1;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('👗', '推开法式玻璃门，步入女明星的独立衣帽间...');
        setTimeout(() => {
          this.context.enterZone('closet304', 'fromRoom304');
        }, 320);
      },
    });
  }

  /**
   * 东墙：落地推拉海景玻璃门，直通 304 沙滩阳台（balcony304）
   */
  _buildEastBeachBalconyDoor() {
    const x = 3.7;
    const zCenter = -0.1;

    // 门外 2D 沙滩海景窗景预展
    const beachTex = createBeachWindowTexture();
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: beachTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.85), this.windowSkyMat);
    sky.rotation.y = -Math.PI / 2;
    sky.position.set(x + 0.45, 1.4, zCenter);
    this.group.add(sky);

    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, zCenter);
    this.group.add(doorGroup);

    // 香槟金落地门框（严格环绕洞口 z = -1.15 ~ +1.15, y = 0 ~ 2.52）
    const goldFrame = 0xd6b06b;
    const topTrack = createToonBox(0.24, 0.1, 2.4, goldFrame);
    topTrack.position.set(0, 2.52, 0);
    const botTrack = createToonBox(0.24, 0.06, 2.4, goldFrame);
    botTrack.position.set(0, 0.03, 0);
    const northPost = createToonBox(0.24, 2.52, 0.1, goldFrame);
    northPost.position.set(0, 1.26, -1.15);
    const southPost = createToonBox(0.24, 2.52, 0.1, goldFrame);
    southPost.position.set(0, 1.26, 1.15);
    doorGroup.add(topTrack, botTrack, northPost, southPost);

    // 固定玻璃门扇（北半边：完整四边门扇框 + 对称把手）
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.22,
    });
    const fixedDoorPanel = new THREE.Group();
    fixedDoorPanel.position.set(0.02, 0, -0.56);
    const fixTop = createToonBox(0.06, 0.08, 1.14, 0xfff8eb);
    fixTop.position.set(0, 2.42, 0);
    const fixBot = createToonBox(0.06, 0.08, 1.14, 0xfff8eb);
    fixBot.position.set(0, 0.1, 0);
    const fixN = createToonBox(0.06, 2.4, 0.07, 0xfff8eb);
    fixN.position.set(0, 1.26, -0.54);
    const fixS = createToonBox(0.06, 2.4, 0.07, 0xfff8eb);
    fixS.position.set(0, 1.26, 0.54);
    const fixedPane = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 2.28), glassMat);
    fixedPane.rotation.y = -Math.PI / 2;
    fixedPane.position.set(0, 1.26, 0);
    const fixHandle = createToonBox(0.08, 0.34, 0.04, 0xfbd450);
    fixHandle.position.set(-0.06, 1.12, 0.42);
    fixedDoorPanel.add(fixTop, fixBot, fixN, fixS, fixedPane, fixHandle);
    doorGroup.add(fixedDoorPanel);

    // 可推拉玻璃门扇（南半边）
    this.balconyDoorPanel = new THREE.Group();
    this.balconyDoorPanel.position.set(-0.04, 0, 0.56);
    const slideTop = createToonBox(0.06, 0.08, 1.14, 0xfff8eb);
    slideTop.position.set(0, 2.42, 0);
    const slideBot = createToonBox(0.06, 0.08, 1.14, 0xfff8eb);
    slideBot.position.set(0, 0.1, 0);
    const slideN = createToonBox(0.06, 2.4, 0.07, 0xfff8eb);
    slideN.position.set(0, 1.26, -0.54);
    const slideS = createToonBox(0.06, 2.4, 0.07, 0xfff8eb);
    slideS.position.set(0, 1.26, 0.54);
    const slideGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 2.28), glassMat);
    slideGlass.rotation.y = -Math.PI / 2;
    slideGlass.position.set(0, 1.26, 0);
    const slideHandle = createToonBox(0.08, 0.34, 0.04, 0xfbd450);
    slideHandle.position.set(-0.06, 1.12, -0.42);
    this.balconyDoorPanel.add(slideTop, slideBot, slideN, slideS, slideGlass, slideHandle);
    doorGroup.add(this.balconyDoorPanel);

    // 两侧轻奢奶白纱帘（柔和垂坠，不遮视野）
    [-1.28, 1.28].forEach((cz) => {
      const curtain = createToonBox(0.14, 2.66, 0.3, 0xfff5f0, { castShadow: false });
      curtain.position.set(-0.14, 1.38, cz);
      doorGroup.add(curtain);
    });

    // 阳台地垫
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#dff5ff';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d6b06b';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#2d5772';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏖️ 去 304 沙滩阳台', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 0.025, 0.72),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(-0.62, 0.012, 0);
    mat.rotation.y = -Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'room304-to-balcony',
      label: '拉开海景推拉门，前往 304 沙滩阳台',
      object: doorGroup,
      position: new THREE.Vector3(2.85, 1.25, zCenter),
      radius: 2.45,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.balconyDoorOpen = 1;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏖️', '拉开海景落地门，去 304 沙滩阳台吹吹海风...');
        setTimeout(() => {
          this.context.enterZone('balcony304', 'fromRoom');
        }, 320);
      },
    });
  }

  /**
   * 中央星光圆形绒毯 + 女明星软糯奶猫圆坐垫
   */
  _buildCenterStarRugAndSofa() {
    const rugTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#fff5f8';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 240, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 18;
      ctx.strokeStyle = '#f6c1d3';
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#d6b06b';
      ctx.stroke();

      // 装饰金色小星星
      const drawStar = (cx, cy, r) => {
        ctx.fillStyle = '#fbd450';
        ctx.beginPath();
        for (let i = 0; i < 10; i += 1) {
          const rad = i % 2 === 0 ? r : r * 0.45;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const px = cx + Math.cos(a) * rad;
          const py = cy + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      };
      drawStar(w / 2, h / 2, 54);
      [
        [-130, -90, 22],
        [135, -80, 20],
        [-125, 105, 18],
        [125, 105, 22],
      ].forEach(([dx, dy, sr]) => drawStar(w / 2 + dx, h / 2 + dy, sr));
    });
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.65, 32),
      createToonMaterial(0xffffff, { map: rugTex, transparent: true })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-0.2, 0.015, 0.15);
    rug.receiveShadow = true;
    this.group.add(rug);

    // 中央大奶猫专属粉白丝绒圆垫
    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.68, 0.14, 20),
      createToonMaterial(0xf7bfd0)
    );
    cushion.position.set(-0.25, 0.07, 0.1);
    cushion.receiveShadow = true;
    addHullOutline(cushion, 1.04);
    this.group.add(cushion);

    const cushionTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.032, 8, 24),
      createToonMaterial(0xffe6a3)
    );
    cushionTrim.rotation.x = Math.PI / 2;
    cushionTrim.position.set(-0.25, 0.13, 0.1);
    this.group.add(cushionTrim);
    this._addCollider(-0.88, 0.38, -0.52, 0.72);
  }

  /**
   * 西北角多层豪华猫爬架 + 东北角猫玩具乐园（猫隧道 / 逗猫棒 / 猫抓板 / 彩色毛线球）
   */
  _buildCatTreeAndToys() {
    // 1. 多层奶油香槟豪华猫爬架（西北角 x = -2.42, z = -2.18）
    const tree = new THREE.Group();
    tree.position.set(-2.42, 0, -2.18);
    this.group.add(tree);

    const base = createToonBox(1.16, 0.08, 1.04, 0xfff0f5);
    base.position.y = 0.04;
    tree.add(base);

    const postMat = createToonMaterial(0xdcb982);
    const addPost = (px, py, pz, h, r = 0.068) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), postMat);
      post.position.set(px, py, pz);
      post.castShadow = true;
      addHullOutline(post, 1.06);
      tree.add(post);
    };

    // 左侧粉色猫窝小屋
    const condo = createToonBox(0.56, 0.48, 0.56, 0xf7bfd0);
    condo.position.set(-0.24, 0.32, -0.18);
    const condoHole = new THREE.Mesh(
      new THREE.CircleGeometry(0.15, 16),
      new THREE.MeshBasicMaterial({ color: 0x3b2c2a })
    );
    condoHole.position.set(-0.24, 0.3, 0.11);
    tree.add(condo, condoHole);

    // 剑麻抓柱
    addPost(0.32, 0.48, -0.18, 0.84);
    addPost(-0.24, 0.82, -0.18, 0.54);
    addPost(0.32, 0.48, 0.28, 0.56);

    // 二层中跳台
    const midPerch = createToonBox(0.98, 0.07, 0.54, 0xfff8eb);
    midPerch.position.set(0.05, 0.92, -0.18);
    tree.add(midPerch);

    // 右前矮跳台（方便小猫上下跳）
    const stepPerch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.07, 16),
      createToonMaterial(0xfce1eb)
    );
    stepPerch.position.set(0.32, 0.78, 0.28);
    addHullOutline(stepPerch, 1.05);
    tree.add(stepPerch);

    // 通往顶层的立柱 + 顶层大皇冠猫窝台（奶猫「奶糖」专属宝座）
    addPost(-0.18, 1.28, -0.18, 0.68);
    addPost(0.32, 1.24, -0.18, 0.6);

    const topBedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.44, 0.08, 18),
      createToonMaterial(0xfff4f8)
    );
    topBedBase.position.set(0.04, 1.62, -0.18);
    addHullOutline(topBedBase, 1.05);
    const topBedRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.055, 8, 20),
      createToonMaterial(0xf7bfd0)
    );
    topBedRim.rotation.x = Math.PI / 2;
    topBedRim.position.set(0.04, 1.68, -0.18);
    tree.add(topBedBase, topBedRim);

    // 悬垂弹性毛球玩具（在 update 中摆动）
    this.hangingToyPivot = new THREE.Group();
    this.hangingToyPivot.position.set(0.42, 1.6, 0.08);
    const string = createToonBox(0.015, 0.34, 0.015, 0x998066, { edges: false });
    string.position.y = -0.17;
    const pom = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      createToonMaterial(0xfbd450)
    );
    pom.position.y = -0.36;
    addHullOutline(pom, 1.1);
    this.hangingToyPivot.add(string, pom);
    tree.add(this.hangingToyPivot);

    this._addCollider(-3.08, -1.78, -2.76, -1.56);

    // 2. 东北角猫玩具乐园（x = 1.65, z = -2.15）
    const toysGroup = new THREE.Group();
    toysGroup.position.set(1.65, 0, -2.15);
    this.group.add(toysGroup);

    // 粉黄条纹布艺猫隧道
    const tunnelTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#ffe5ee';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fde073';
      for (let i = 0; i < w; i += 44) {
        ctx.fillRect(i, 0, 18, h);
      }
      ctx.fillStyle = '#a7d4a2';
      ctx.fillRect(0, h * 0.45, w, 12);
    });
    const tunnel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.27, 1.05, 16, 1, true),
      createToonMaterial(0xffffff, { map: tunnelTex, side: THREE.DoubleSide })
    );
    tunnel.rotation.z = Math.PI / 2;
    tunnel.rotation.y = 0.25;
    tunnel.position.set(0.05, 0.27, -0.15);
    tunnel.castShadow = true;
    toysGroup.add(tunnel);

    // 弹簧羽毛逗猫棒底座
    const wandBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 0.06, 14),
      createToonMaterial(0xf6c1d3)
    );
    wandBase.position.set(-0.62, 0.03, 0.22);
    addHullOutline(wandBase, 1.07);
    toysGroup.add(wandBase);

    this.featherWandPivot = new THREE.Group();
    this.featherWandPivot.position.set(-0.62, 0.06, 0.22);
    const wandRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.015, 0.66, 8),
      createToonMaterial(0xd6b06b)
    );
    wandRod.position.set(0.08, 0.32, 0);
    wandRod.rotation.z = -0.24;
    const feather1 = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.16, 8),
      createToonMaterial(0x95cf7a)
    );
    feather1.position.set(0.18, 0.64, 0.02);
    feather1.rotation.z = -0.5;
    const feather2 = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.14, 8),
      createToonMaterial(0xff9bb8)
    );
    feather2.position.set(0.22, 0.61, -0.03);
    feather2.rotation.z = -0.8;
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      createToonMaterial(0xfbd450)
    );
    bell.position.set(0.16, 0.56, 0);
    this.featherWandPivot.add(wandRod, feather1, feather2, bell);
    toysGroup.add(this.featherWandPivot);

    // 瓦楞纸波浪猫抓板
    const scratcher = createToonBox(0.56, 0.09, 0.28, 0xe2bc84);
    scratcher.position.set(0.45, 0.045, 0.36);
    scratcher.rotation.y = -0.2;
    toysGroup.add(scratcher);

    // 彩色滚滚毛线球 & 铃铛球
    [
      { x: -0.22, z: 0.44, r: 0.09, c: 0xfbd450 },
      { x: 0.02, z: 0.56, r: 0.075, c: 0x95cf7a },
      { x: -0.45, z: 0.54, r: 0.08, c: 0xff8fa8 },
    ].forEach((b) => {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(b.r, 12, 10),
        createToonMaterial(b.c)
      );
      ball.position.set(b.x, b.r, b.z);
      ball.castShadow = true;
      addHullOutline(ball, 1.09);
      toysGroup.add(ball);
    });

    this._addCollider(0.95, 2.38, -2.6, -1.55);

    this._registerInteractable({
      id: 'room304-cat-toys',
      label: '挥舞逗猫棒 & 猫玩具陪奶猫们玩耍 (+1🪙)',
      object: toysGroup,
      position: new THREE.Vector3(1.5, 0.5, -1.9),
      radius: 2.35,
      onInteract: () => {
        this.toyPlayCount += 1;
        this.milkCats.forEach((c) => {
          c.bounce = 1;
        });
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        const lines = [
          '铃铛一响，4 只奶黄大奶猫全都瞪圆绿眼睛蹦起来扑羽毛！+1🪙',
          '奶猫「芒果」钻进条纹猫隧道又探出脑袋，超爱这根逗猫棒！+1🪙',
          '女明星的奶猫团集体营业中，圆润小黄爪拍得毛线球满地滚~ +1🪙',
        ];
        this.context.showToast('🧶', lines[(this.toyPlayCount - 1) % lines.length]);
      },
    });
  }

  /**
   * 南墙：女明星多屏直播剪辑工作台（3 台电脑 + 补光灯 + 麦克风 + 绒面转椅）
   */
  _buildCelebrityComputerDesk() {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(0.55, 0, 2.48);
    this.group.add(deskGroup);

    // 长条白大理石 × 香槟金工作台（宽 3.1m）
    const top = createToonBox(3.1, 0.08, 0.84, 0xfffaf6);
    top.position.y = 0.74;
    deskGroup.add(top);

    // 香槟金桌腿 & 侧抽屉柜
    [-1.42, 1.42].forEach((lx) => {
      const legF = createToonBox(0.08, 0.72, 0.08, 0xd6b06b);
      legF.position.set(lx, 0.36, -0.34);
      const legB = createToonBox(0.08, 0.72, 0.08, 0xd6b06b);
      legB.position.set(lx, 0.36, 0.34);
      deskGroup.add(legF, legB);
    });
    const drawerUnit = createToonBox(0.54, 0.68, 0.72, 0xfdebf0);
    drawerUnit.position.set(-1.12, 0.34, 0);
    deskGroup.add(drawerUnit);

    // 1. 中央主电脑：超宽剪辑大屏 + 透明光效主机箱
    const mainScreenTex = createCanvasTexture(512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#241f2d';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#3a3048';
      ctx.fillRect(14, 14, w - 28, 30);
      ctx.fillStyle = '#fbd450';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('🎬 STAR VLOG CUT · 奶猫日常剪辑中...', 26, 35);
      // 预览窗
      ctx.fillStyle = '#fff4d6';
      ctx.fillRect(20, 56, 250, 118);
      ctx.fillStyle = '#fde05c';
      ctx.beginPath();
      ctx.arc(145, 118, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8ec869';
      ctx.beginPath();
      ctx.arc(128, 108, 9, 0, Math.PI * 2);
      ctx.arc(162, 108, 9, 0, Math.PI * 2);
      ctx.fill();
      // 右侧属性栏
      ctx.fillStyle = '#f7a8c4';
      ctx.fillRect(284, 56, 208, 34);
      ctx.fillStyle = '#8cd4a4';
      ctx.fillRect(284, 100, 170, 24);
      ctx.fillStyle = '#7ec8f7';
      ctx.fillRect(284, 134, 195, 24);
      // 底部时间轴
      ctx.fillStyle = '#ff9bb8';
      ctx.fillRect(20, 188, 180, 22);
      ctx.fillStyle = '#fbd450';
      ctx.fillRect(208, 188, 140, 22);
      ctx.fillStyle = '#95cf7a';
      ctx.fillRect(356, 188, 136, 22);
      ctx.fillStyle = '#84c5f4';
      ctx.fillRect(20, 218, 472, 20);
    });
    const mainMonitor = createToonBox(1.16, 0.62, 0.06, 0x352e38);
    mainMonitor.position.set(0.05, 1.24, 0.22);
    const mainDisplay = new THREE.Mesh(
      new THREE.PlaneGeometry(1.08, 0.54),
      new THREE.MeshBasicMaterial({ map: mainScreenTex })
    );
    mainDisplay.rotation.y = Math.PI;
    mainDisplay.position.set(0.05, 1.24, 0.185);
    const mainStand = createToonBox(0.12, 0.24, 0.08, 0xd6b06b);
    mainStand.position.set(0.05, 0.88, 0.24);
    const mainBase = createToonBox(0.36, 0.03, 0.22, 0xd6b06b);
    mainBase.position.set(0.05, 0.79, 0.22);
    deskGroup.add(mainMonitor, mainDisplay, mainStand, mainBase);

    // 透明侧板白粉 RGB 主机箱（桌下右侧）
    const pcTower = createToonBox(0.3, 0.56, 0.54, 0xfff4f8);
    pcTower.position.set(1.12, 0.29, 0.06);
    const pcGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.42),
      new THREE.MeshBasicMaterial({ color: 0xffb7d5 })
    );
    pcGlow.rotation.y = Math.PI;
    pcGlow.position.set(1.12, 0.29, -0.22);
    deskGroup.add(pcTower, pcGlow);

    // 2. 右侧电脑：竖屏直播弹幕副屏（面向房间略微斜角）
    const liveTex = createCanvasTexture(256, 384, (ctx, w, h) => {
      ctx.fillStyle = '#2c2233';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ff5c8d';
      ctx.fillRect(14, 14, 110, 32);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('● LIVE 9.8w', 22, 36);
      const msgs = [
        '💛 奶猫也太可爱了！',
        '🌟 姐姐今天妆造绝美',
        '🐱 后面奶猫在踩奶！',
        '👗 想看衣帽间大公开',
        '❤️ 疯狂点小红心！！',
        '🏖️ 阳台海景好治愈~',
      ];
      msgs.forEach((m, i) => {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(14, 68 + i * 48, w - 28, 36);
        ctx.fillStyle = '#fff5d6';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(m, 22, 92 + i * 48);
      });
    });
    const sidePivot = new THREE.Group();
    sidePivot.position.set(0.84, 0.78, 0.16);
    sidePivot.rotation.y = -0.36;
    const sideMon = createToonBox(0.42, 0.64, 0.05, 0x352e38);
    sideMon.position.y = 0.42;
    const sideDisp = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.58),
      new THREE.MeshBasicMaterial({ map: liveTex })
    );
    sideDisp.rotation.y = Math.PI;
    sideDisp.position.set(0, 0.42, -0.03);
    const sideStand = createToonBox(0.08, 0.18, 0.08, 0xd6b06b);
    sideStand.position.y = 0.09;
    sidePivot.add(sideMon, sideDisp, sideStand);
    deskGroup.add(sidePivot);

    // 3. 左侧电脑：玫瑰金轻薄笔记本电脑（通告单 & 剧本）
    const laptopTex = createCanvasTexture(256, 160, (ctx, w, h) => {
      ctx.fillStyle = '#fff9f0';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f7a8c4';
      ctx.fillRect(0, 0, w, 34);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('✨ 女明星今日通告单', 14, 23);
      ctx.fillStyle = '#4a3832';
      ctx.font = '15px sans-serif';
      ctx.fillText('10:00 给 4 只奶猫梳毛', 16, 62);
      ctx.fillText('14:00 304 阳台海风大片', 16, 92);
      ctx.fillText('20:00 小红书直播种草', 16, 122);
    });
    const laptopGroup = new THREE.Group();
    laptopGroup.position.set(-0.92, 0.78, 0.08);
    laptopGroup.rotation.y = 0.28;
    const lapBase = createToonBox(0.46, 0.024, 0.32, 0xf2c6d4);
    lapBase.position.y = 0.012;
    const lapLid = createToonBox(0.46, 0.3, 0.022, 0xf2c6d4);
    lapLid.position.set(0, 0.16, 0.16);
    lapLid.rotation.x = -0.18;
    const lapDisp = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.26),
      new THREE.MeshBasicMaterial({ map: laptopTex })
    );
    lapDisp.rotation.y = Math.PI;
    lapDisp.rotation.x = 0.18;
    lapDisp.position.set(0, 0.16, 0.145);
    laptopGroup.add(lapBase, lapLid, lapDisp);
    deskGroup.add(laptopGroup);

    // 粉色机械键盘 + 鼠标 + 悬臂录音麦
    const kb = createToonBox(0.56, 0.03, 0.2, 0xf9cddb);
    kb.position.set(0.05, 0.795, -0.12);
    const mouse = createToonBox(0.08, 0.03, 0.12, 0xfff5f8);
    mouse.position.set(0.46, 0.795, -0.12);
    const micArm = createToonBox(0.04, 0.34, 0.04, 0x3f3636);
    micArm.position.set(-0.46, 0.95, 0.06);
    const micHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.13, 12),
      createToonMaterial(0xfbd450)
    );
    micHead.position.set(-0.46, 1.16, 0.02);
    addHullOutline(micHead, 1.09);
    deskGroup.add(kb, mouse, micArm, micHead);

    // 桌面左侧主播环形补光灯（发光圆环）
    const ringStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.028, 1.48, 10),
      createToonMaterial(0xd6b06b)
    );
    ringStand.position.set(-1.82, 0.74, -0.16);
    const ringBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.24, 0.04, 14),
      createToonMaterial(0xd6b06b)
    );
    ringBase.position.set(-1.82, 0.02, -0.16);
    const ringHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.032, 10, 24),
      createToonMaterial(0xffffff, { emissive: 0xfff3d4, emissiveIntensity: 0.95 })
    );
    ringHalo.position.set(-1.82, 1.66, -0.16);
    ringHalo.rotation.y = 0.45;
    deskGroup.add(ringStand, ringBase, ringHalo);

    // 粉红丝绒女明星旋转办公椅
    const chair = new THREE.Group();
    chair.position.set(0.05, 0, -0.86);
    const cBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.3, 0.05, 14),
      createToonMaterial(0xd6b06b)
    );
    cBase.position.y = 0.03;
    const cStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.05, 0.42, 10),
      createToonMaterial(0xd6b06b)
    );
    cStem.position.y = 0.24;
    const cSeat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.3, 0.1, 16),
      createToonMaterial(0xf7bfd0)
    );
    cSeat.position.y = 0.48;
    addHullOutline(cSeat, 1.05);
    const cBack = createToonBox(0.56, 0.56, 0.1, 0xf7bfd0);
    cBack.position.set(0, 0.8, -0.26);
    chair.add(cBase, cStem, cSeat, cBack);
    deskGroup.add(chair);

    this._addCollider(-1.45, 2.2, 1.48, 3.05);

    this._registerInteractable({
      id: 'room304-computer-desk',
      label: '查看女明星多屏工作台（3 台电脑 · 直播间与通告）',
      object: deskGroup,
      position: new THREE.Vector3(0.55, 1.0, 1.7),
      radius: 2.55,
      onInteract: () => {
        this.deskCheckCount += 1;
        this.context.soundFX.playChime();
        if (this.deskCheckCount === 1 && typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        this.context.showModal(
          '💻 304 女明星的多屏工作台',
          `<div class="notice-item"><strong>🎬 主屏（超宽剪辑站）</strong>正在精修《女明星与 4 只奶猫的 304 海景日常》Vlog，蛋挞正趴在桌角监工！</div>
           <div class="notice-item"><strong>📱 副屏（竖屏直播弹幕）</strong>直播间在线 9.8 万人，粉丝刷屏：“奶猫好圆润！”“衣帽间什么时候开放参观！”</div>
           <div class="notice-item"><strong>💻 笔记本（今日通告单）</strong>10:00 撸奶猫 → 14:00 304 独立衣帽间试礼服 → 16:00 沙滩海景阳台拍大片！</div>
           <div class="notice-item"><strong>✨ 打卡奖励</strong>${this.deskCheckCount === 1 ? '首次查看女明星工作台获得 <strong>+2🪙</strong>！' : '已帮你保存好今天的直播排期与 Vlog 工程文件~'}</div>`
        );
      },
    });
  }

  /**
   * 西墙：装裱「奶猫」本尊艺术挂画（./posters/naimao.jpg，支持点击放大查看）
   */
  _buildMilkCatPortraitFrame() {
    const g = new THREE.Group();
    g.position.set(-3.66, 1.76, -0.45);
    this.group.add(g);

    const frame = createToonBox(0.06, 1.18, 1.18, 0xd6b06b);
    const matBoard = createToonBox(0.015, 1.04, 1.04, 0xfffcf6, {
      edges: false,
      castShadow: false,
    });
    matBoard.position.x = 0.036;

    const tex = new THREE.TextureLoader().load('./posters/naimao.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.92),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    art.rotation.y = Math.PI / 2;
    art.position.x = 0.048;

    g.add(frame, matBoard, art);

    this._registerInteractable({
      id: 'room304-naimao-portrait',
      label: '欣赏女明星珍藏《奶猫本尊》艺术肖像',
      object: g,
      position: new THREE.Vector3(-2.9, 1.65, -0.45),
      radius: 2.25,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showModal(
          '🖼️ 304 典藏挂画 · 奶猫本尊',
          `<div style="text-align:center;">
             <img src="./posters/naimao.jpg" alt="奶猫本尊" style="width:100%;max-width:340px;border-radius:16px;border:3px solid #d6b06b;display:block;margin:0 auto 12px;" />
             <p style="font-size:13px;color:#5c4a38;">圆润奶蛋黄小猫身子、软糯尖耳朵、标志性清澈豆绿大眼睛与三趾小黄爪——这就是 304 女明星最宠爱的奶猫天团原型！</p>
           </div>`
        );
      },
    });
  }

  /**
   * 按参考图 1:1 打造 3D 卡通「奶猫」
   * 特征：奶油黄圆润趴卧身体 + 尖尖黄猫耳（金黄内耳）+ 标志性大圆豆绿眼睛黑瞳 + 温柔弯弯笑嘴 + 三趾小黄爪
   */
  _createMilkCat({ x, y = 0, z, yaw = 0, scale = 1, phase = 0 }) {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.y = yaw;
    root.scale.setScalar(scale);

    const pivot = new THREE.Group();
    root.add(pivot);

    const butterMat = createToonMaterial(0xfde05c);
    const innerEarMat = createToonMaterial(0xf2b318);
    const pawToeMat = createToonMaterial(0xf7c91c);
    const irisMat = createToonMaterial(0x9bd172);
    const pupilMat = createToonMaterial(0x161412);
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = createToonMaterial(0xf9b272);
    const mouthMat = createToonMaterial(0x5c4218);

    // 1. 趴卧圆润奶猫后背身体（饱满面包团轮廓）
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), butterMat);
    body.scale.set(1.02, 0.86, 1.32);
    body.position.set(0, 0.21, -0.05);
    body.castShadow = true;
    addHullOutline(body, 1.04);
    pivot.add(body);

    // 2. 顺滑连成一体的圆鼓鼓前胸与头部穹顶
    const headChest = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 14), butterMat);
    headChest.scale.set(1.06, 1.28, 1.02);
    headChest.position.set(0, 0.34, 0.14);
    headChest.castShadow = true;
    addHullOutline(headChest, 1.04);
    pivot.add(headChest);

    // 3. 一对小尖猫耳（浅黄外耳 + 暖金内耳）
    [-1, 1].forEach((side) => {
      const earGroup = new THREE.Group();
      earGroup.position.set(side * 0.14, 0.62, 0.15);
      earGroup.rotation.z = -side * 0.26;
      earGroup.rotation.x = 0.08;

      const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.17, 4), butterMat);
      outerEar.scale.set(1.0, 1.0, 0.55);
      outerEar.rotation.y = Math.PI / 4;
      addHullOutline(outerEar, 1.09);

      const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.115, 4), innerEarMat);
      innerEar.scale.set(1.0, 1.0, 0.45);
      innerEar.rotation.y = Math.PI / 4;
      innerEar.position.set(0, -0.01, 0.026);

      earGroup.add(outerEar, innerEar);
      pivot.add(earGroup);
    });

    // 4. 标志性宽距豆绿大眼睛 + 黑瞳 + 高光
    [-1, 1].forEach((side) => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.125, 0.44, 0.345);
      eyeGroup.rotation.y = side * 0.22;

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), irisMat);
      iris.scale.set(1.0, 1.05, 0.42);
      addHullOutline(iris, 1.08);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.039, 10, 10), pupilMat);
      pupil.scale.set(1.0, 1.05, 0.42);
      pupil.position.set(0, -0.004, 0.024);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), glintMat);
      glint.position.set(-0.016, 0.018, 0.042);

      eyeGroup.add(iris, pupil, glint);
      pivot.add(eyeGroup);

      // 淡暖橘腮红
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), blushMat);
      blush.scale.set(1.2, 0.65, 0.25);
      blush.position.set(side * 0.155, 0.355, 0.34);
      pivot.add(blush);
    });

    // 5. 温柔浅弯微笑嘴线
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.011, 6, 16, Math.PI * 0.44),
      mouthMat
    );
    smile.position.set(0, 0.42, 0.375);
    smile.rotation.z = Math.PI * 1.28;
    pivot.add(smile);

    // 6. 前方两只软萌三趾小黄爪（贴合参考图细节）
    [-1, 1].forEach((side) => {
      const pawGroup = new THREE.Group();
      pawGroup.position.set(side * 0.165, 0.055, 0.33);

      const padBase = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), butterMat);
      padBase.scale.set(1.15, 0.72, 1.15);
      pawGroup.add(padBase);

      [-0.036, 0, 0.036].forEach((tx, idx) => {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), pawToeMat);
        toe.scale.set(0.95, 0.9, 1.25);
        toe.position.set(tx, -0.006, 0.055 + (idx === 1 ? 0.01 : 0));
        addHullOutline(toe, 1.09);
        pawGroup.add(toe);
      });

      pivot.add(pawGroup);

      // 后侧探出的可爱小后脚丫
      const hindFoot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), pawToeMat);
      hindFoot.scale.set(0.9, 0.72, 1.2);
      hindFoot.position.set(side * 0.23, 0.05, -0.25);
      addHullOutline(hindFoot, 1.08);
      pivot.add(hindFoot);
    });

    // 7. 软乎乎奶黄小尾巴
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.16, -0.38);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.058, 0.28, 10), butterMat);
    tail.position.set(0, 0.08, -0.1);
    tail.rotation.x = -0.92;
    addHullOutline(tail, 1.08);
    tailPivot.add(tail);
    pivot.add(tailPivot);

    this.group.add(root);

    const record = {
      root,
      pivot,
      baseY: 0,
      tail: tailPivot,
      phase,
      bounce: 0,
    };
    this.milkCats.push(record);
    return record;
  }

  /**
   * 摆放 4 只性格各异的 3D 奶猫
   */
  _buildAllMilkCats() {
    // 1. 中央丝绒大坐垫上的 C 位大奶猫「小布丁」
    const mainCat = this._createMilkCat({
      x: -0.25,
      y: 0.14,
      z: 0.1,
      yaw: -0.58,
      scale: 1.08,
      phase: 0.2,
    });
    this._registerInteractable({
      id: 'room304-milkcat-main',
      label: '撸一撸大奶猫「小布丁」(+2🪙)',
      object: mainCat.root,
      position: new THREE.Vector3(-0.25, 0.45, 0.1),
      radius: 2.2,
      onInteract: () => {
        this.petCount += 1;
        mainCat.bounce = 1;
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        const msgs = [
          '大奶猫「小布丁」眯起绿眼睛发出软糯呼噜声，三趾小黄爪轻轻踩奶！+2🪙',
          '「小布丁」把圆鼓鼓的奶黄脑袋往你手心蹭了蹭，治愈感拉满~ +2🪙',
          '女明星的头牌奶猫「小布丁」对你眨了眨豆绿大眼，送你 2 枚金币！+2🪙',
        ];
        this.context.showToast('🐱', msgs[(this.petCount - 1) % msgs.length]);
      },
    });

    // 2. 猫爬架顶层宝座上的奶猫「奶糖」
    const treeCat = this._createMilkCat({
      x: -2.38,
      y: 1.66,
      z: -2.36,
      yaw: 0.72,
      scale: 0.82,
      phase: 1.4,
    });
    this._registerInteractable({
      id: 'room304-milkcat-tree',
      label: '摸摸猫爬架顶层的奶猫「奶糖」(+1🪙)',
      object: treeCat.root,
      position: new THREE.Vector3(-2.3, 1.5, -2.1),
      radius: 2.35,
      onInteract: () => {
        treeCat.bounce = 1;
        this.context.soundFX.playPop();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast('💛', '猫爬架顶层的「奶糖」居高临下巡视全屋，还顺爪拍了拍悬垂毛球！+1🪙');
      },
    });

    // 3. 猫玩具隧道旁玩耍的奶猫「芒果」
    this._createMilkCat({
      x: 1.08,
      y: 0,
      z: -1.58,
      yaw: -0.65,
      scale: 0.84,
      phase: 2.6,
    });

    // 4. 趴在女明星多屏电脑桌右边监工的奶猫「蛋挞」
    const deskCat = this._createMilkCat({
      x: 1.82,
      y: 0.78,
      z: 2.32,
      yaw: -2.55,
      scale: 0.76,
      phase: 3.9,
    });
    this._registerInteractable({
      id: 'room304-milkcat-desk',
      label: '戳一戳在电脑旁监工的奶猫「蛋挞」(+1🪙)',
      object: deskCat.root,
      position: new THREE.Vector3(1.82, 1.0, 2.0),
      radius: 2.25,
      onInteract: () => {
        deskCat.bounce = 1;
        this.context.soundFX.playPop();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast('💻', '奶猫「蛋挞」守在 3 台电脑旁假装认真审片，其实正在偷偷打盹~ +1🪙');
      },
    });
  }

  /**
   * 顶部轻奢香槟珍珠吊灯与暖光照
   */
  _buildChandelier() {
    const g = new THREE.Group();
    g.position.set(0, 3.48, 0);
    this.group.add(g);

    const rod = createToonBox(0.05, 0.36, 0.05, 0xd6b06b, { edges: false });
    rod.position.y = -0.18;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.032, 8, 24),
      createToonMaterial(0xd6b06b)
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.4;
    g.add(rod, ring);

    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 10, 8),
        createToonMaterial(0xfffbe6, { emissive: 0xffd99c, emissiveIntensity: 0.9 })
      );
      orb.position.set(Math.cos(a) * 0.54, -0.42, Math.sin(a) * 0.54);
      g.add(orb);
    }

    this.roomLight = new THREE.PointLight(0xffe6cc, 1.55, 12, 1.4);
    this.roomLight.position.set(0, 2.8, 0);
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

    if (this.closetDoorLeft && this.closetDoorRight) {
      const targetL = this.closetDoorOpen ? Math.PI * 0.42 : 0;
      const targetR = this.closetDoorOpen ? -Math.PI * 0.42 : 0;
      this.closetDoorLeft.rotation.y +=
        (targetL - this.closetDoorLeft.rotation.y) * Math.min(1, dt * 8);
      this.closetDoorRight.rotation.y +=
        (targetR - this.closetDoorRight.rotation.y) * Math.min(1, dt * 8);
    }

    if (this.balconyDoorPanel) {
      const targetZ = this.balconyDoorOpen ? -0.35 : 0.56;
      this.balconyDoorPanel.position.z +=
        (targetZ - this.balconyDoorPanel.position.z) * Math.min(1, dt * 7);
    }

    if (this.hangingToyPivot) {
      this.hangingToyPivot.rotation.z = Math.sin(elapsed * 2.4) * 0.22;
    }

    if (this.featherWandPivot) {
      this.featherWandPivot.rotation.z = Math.sin(elapsed * 3.1) * 0.14;
    }

    // 4 只奶猫轻快呼吸、摇尾巴与互动弹跳
    this.milkCats.forEach((cat) => {
      const breath = Math.sin(elapsed * 2.5 + cat.phase) * 0.025;
      let jumpY = 0;
      if (cat.bounce > 0.01) {
        cat.bounce = Math.max(0, cat.bounce - dt * 2.4);
        jumpY = Math.sin(cat.bounce * Math.PI) * 0.28;
      }
      cat.pivot.position.y = cat.baseY + jumpY;
      cat.pivot.scale.set(1 - breath * 0.4, 1 + breath, 1 - breath * 0.4);
      if (cat.tail) {
        cat.tail.rotation.y = Math.sin(elapsed * 3.8 + cat.phase) * 0.36;
      }
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.milkCats = [];
  }
}
