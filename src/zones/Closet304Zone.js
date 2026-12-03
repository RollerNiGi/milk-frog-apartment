import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createWallpaperTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 15：304 女明星独立衣帽间（Walk-in Closet）
 * - 左墙：高定礼服与外套双层挂衣柜
 * - 右墙：名牌包包与高跟鞋灯带展示墙
 * - 中央：香槟金玻璃珠宝香水岛台（互动 +2🪙）
 * - 北墙：好莱坞星光灯泡全身试衣镜（互动直接打开主角实时换装间！）
 * - 南墙：返回 304 女明星的家客厅
 */
export default class Closet304Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Closet304Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -2.72, maxX: 2.72, minZ: -2.32, maxZ: 2.32 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(0, 0, 1.65), yaw: Math.PI },
      fromRoom304: { position: new THREE.Vector3(0, 0, 1.65), yaw: Math.PI },
    };

    this.exitDoorLeft = null;
    this.exitDoorRight = null;
    this.exitDoorOpen = 0;

    this.closetCatPivot = null;
    this.closetCatTail = null;
    this.closetCatBounce = 0;
    this.islandLight = null;
    this.perfumeCount = 0;
  }

  build() {
    this._buildRoomShell();
    this._buildReturnDoorSouth();
    this._buildWestCoutureRacks();
    this._buildEastHandbagAndShoeWall();
    this._buildNorthHollywoodMirror();
    this._buildCenterJewelryIsland();
    this._buildClosetMilkCat();
    this._buildCeilingLighting();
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
    const W = 6.2;
    const D = 5.4;
    const H = 3.4;

    // 奶油浅大理石拼花地板
    const marbleTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#fffaf4';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#ead9c6';
        ctx.lineWidth = 4;
        for (let i = 0; i <= w; i += 128) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, h);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(w, i);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(218, 192, 160, 0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(20, 40);
        ctx.bezierCurveTo(140, 110, 260, 30, 460, 180);
        ctx.moveTo(60, 340);
        ctx.bezierCurveTo(200, 280, 340, 420, 490, 360);
        ctx.stroke();
      },
      2,
      2
    );
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: marbleTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 中央柔粉丝绒长地毯
    const runner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 3.85),
      createToonMaterial(0xfce6ee)
    );
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.012, -0.05);
    runner.receiveShadow = true;
    this.group.add(runner);

    // 轻奢香槟奶白条纹墙面（严格零共面重叠）
    const wallTex = createWallpaperTexture('#fffbf7', '#f9ece2');
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    leftWall.position.set(-W / 2 - 0.11, H / 2, 0);
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    rightWall.position.set(W / 2 + 0.11, H / 2, 0);
    rightWall.receiveShadow = true;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.11);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.11);
    southWall.receiveShadow = true;

    this.group.add(leftWall, rightWall, northWall, southWall);

    // 香槟金踢脚线（角落内缩零重叠）
    const baseColor = 0xd6b06b;
    const bbN = createToonBox(W, 0.14, 0.06, baseColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.07, -D / 2 + 0.03);
    const bbS = createToonBox(W, 0.14, 0.06, baseColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.07, D / 2 - 0.03);
    const bbW = createToonBox(0.06, 0.14, D - 0.12, baseColor, { edges: false, castShadow: false });
    bbW.position.set(-W / 2 + 0.03, 0.07, 0);
    const bbE = createToonBox(0.06, 0.14, D - 0.12, baseColor, { edges: false, castShadow: false });
    bbE.position.set(W / 2 - 0.03, 0.07, 0);
    this.group.add(bbN, bbS, bbW, bbE);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffdf9)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 南墙：法式玻璃双开门返回 304 客厅
   */
  _buildReturnDoorSouth() {
    const g = new THREE.Group();
    g.position.set(0, 0, 2.64);
    this.group.add(g);

    const frameColor = 0xd6b06b;
    const lp = createToonBox(0.14, 2.38, 0.16, frameColor);
    lp.position.set(-0.78, 1.19, 0);
    const rp = createToonBox(0.14, 2.38, 0.16, frameColor);
    rp.position.set(0.78, 1.19, 0);
    const top = createToonBox(1.74, 0.16, 0.2, frameColor);
    top.position.set(0, 2.38, 0);
    g.add(lp, rp, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.44, 2.28),
      new THREE.MeshBasicMaterial({ color: 0xfff5ec })
    );
    backing.rotation.y = Math.PI;
    backing.position.set(0, 1.14, 0.02);
    g.add(backing);

    const makeLeaf = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.7, 0, -0.03);
      const leafW = 0.68;
      const offsetX = -side * (leafW / 2);
      const panel = createToonBox(leafW, 2.24, 0.08, 0xfff4f7);
      panel.position.set(offsetX, 1.12, 0);
      const trim = createToonBox(0.46, 0.96, 0.1, 0xfce1eb);
      trim.position.set(offsetX, 1.56, -0.01);
      const handle = createToonBox(0.04, 0.22, 0.07, 0xfbd450);
      handle.position.set(offsetX - side * 0.24, 1.06, -0.06);
      pivot.add(panel, trim, handle);
      return pivot;
    };

    this.exitDoorLeft = makeLeaf(-1);
    this.exitDoorRight = makeLeaf(1);
    g.add(this.exitDoorLeft, this.exitDoorRight);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#fff0f5';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d6b06b';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#5c3d31';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🌟 返回 304 客厅', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.26, 0.025, 0.72),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(0, 0.012, -0.56);
    mat.rotation.y = Math.PI;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    g.add(mat);

    this._registerInteractable({
      id: 'closet304-return-room304',
      label: '返回 304 女明星的家（客厅）',
      object: g,
      position: new THREE.Vector3(0, 1.2, 2.0),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorOpen = 1;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🌟', '回到 304 女明星客厅看看奶猫们...');
        setTimeout(() => {
          this.context.enterZone('room304', 'fromCloset');
        }, 300);
      },
    });
  }

  /**
   * 西墙：通顶高定礼服挂衣柜（挂满各色礼服、小香风外套与帽盒）
   */
  _buildWestCoutureRacks() {
    const rack = new THREE.Group();
    rack.position.set(-2.68, 0, -0.05);
    this.group.add(rack);

    const woodColor = 0xfff6ee;
    const goldColor = 0xd6b06b;

    // 开放式定制衣柜框架（背板 + 4 块立板 + 顶底板）
    const back = createToonBox(0.08, 2.75, 4.35, 0xfcf0e6, { castShadow: false });
    back.position.set(-0.34, 1.375, 0);
    const botShelf = createToonBox(0.72, 0.14, 4.35, woodColor);
    botShelf.position.set(0, 0.07, 0);
    const midTopShelf = createToonBox(0.72, 0.07, 4.35, woodColor);
    midTopShelf.position.set(0, 2.22, 0);
    const topCap = createToonBox(0.76, 0.1, 4.4, goldColor);
    topCap.position.set(0, 2.75, 0);
    rack.add(back, botShelf, midTopShelf, topCap);

    [-2.14, -0.72, 0.72, 2.14].forEach((dz) => {
      const divider = createToonBox(0.7, 2.66, 0.07, woodColor);
      divider.position.set(0, 1.38, dz);
      rack.add(divider);
    });

    // 黄铜挂衣杆
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 4.2, 10),
      createToonMaterial(goldColor)
    );
    rod.rotation.x = Math.PI / 2;
    rod.position.set(0.02, 2.04, 0);
    rack.add(rod);

    // 挂满 11 件高定礼服 & 明星战袍
    const dressPalette = [
      { z: -1.86, h: 1.48, c: 0xff8fab, w: 0.44 },
      { z: -1.52, h: 1.32, c: 0xfde068, w: 0.4 },
      { z: -1.16, h: 1.56, c: 0xd94b64, w: 0.48 },
      { z: -0.44, h: 1.15, c: 0xfff8f2, w: 0.42 },
      { z: -0.1, h: 1.44, c: 0xa6d8a2, w: 0.45 },
      { z: 0.24, h: 1.25, c: 0xb8d9f8, w: 0.42 },
      { z: 0.5, h: 1.5, c: 0xd6b5f5, w: 0.46 },
      { z: 1.0, h: 1.38, c: 0xf7b9ce, w: 0.44 },
      { z: 1.34, h: 1.18, c: 0x2e2a33, w: 0.42 },
      { z: 1.66, h: 1.52, c: 0xf8c88c, w: 0.46 },
      { z: 1.94, h: 1.22, c: 0xfde28c, w: 0.4 },
    ];
    dressPalette.forEach((d) => {
      const hanger = createToonBox(0.36, 0.03, 0.03, goldColor, { edges: false });
      hanger.position.set(0.02, 1.97, d.z);
      const gown = createToonBox(d.w, d.h, 0.14, d.c);
      gown.position.set(0.02, 1.95 - d.h / 2, d.z);
      rack.add(hanger, gown);
    });

    // 顶层精致礼帽盒
    [
      { z: -1.45, c: 0xf7bfd0 },
      { z: -0.15, c: 0xfde28c },
      { z: 0.3, c: 0xd8f0d4 },
      { z: 1.45, c: 0xfce0eb },
    ].forEach((hb) => {
      const box = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.28, 16),
        createToonMaterial(hb.c)
      );
      box.position.set(0, 2.4, hb.z);
      addHullOutline(box, 1.06);
      rack.add(box);
    });

    this._addCollider(-3.12, -2.18, -2.35, 2.28);
  }

  /**
   * 东墙：女明星名牌包包与高跟鞋陈列展示墙
   */
  _buildEastHandbagAndShoeWall() {
    const shelf = new THREE.Group();
    shelf.position.set(2.7, 0, -0.05);
    this.group.add(shelf);

    const woodColor = 0xfff6ee;
    const goldColor = 0xd6b06b;

    const back = createToonBox(0.08, 2.75, 4.35, 0xfcf0e6, { castShadow: false });
    back.position.set(0.34, 1.375, 0);
    const topCap = createToonBox(0.74, 0.1, 4.4, goldColor);
    topCap.position.set(0, 2.75, 0);
    shelf.add(back, topCap);

    [-2.14, 0, 2.14].forEach((dz) => {
      const pillar = createToonBox(0.68, 2.7, 0.08, woodColor);
      pillar.position.set(0, 1.35, dz);
      shelf.add(pillar);
    });

    // 5 层展示隔板（下两层摆鞋，上三层摆包包）
    const shelfHeights = [0.1, 0.56, 1.06, 1.62, 2.18];
    shelfHeights.forEach((sy) => {
      const plank = createToonBox(0.66, 0.06, 4.24, woodColor);
      plank.position.set(0, sy, 0);
      shelf.add(plank);
    });

    // 10 只精致 3D 名牌包包（上三层）
    const bagColors = [
      0xff8fa8, 0xfbd450, 0x2f2b30, 0xfff5e4, 0x99d19c,
      0xc792ea, 0xe86b68, 0x8cc9f0, 0xf6b88e, 0xf9cbd8,
    ];
    let bagIdx = 0;
    [1.09, 1.65, 2.21].forEach((by) => {
      [-1.58, -0.68, 0.68, 1.58].forEach((bz) => {
        if (bagIdx >= bagColors.length) return;
        const col = bagColors[bagIdx];
        bagIdx += 1;
        const bg = new THREE.Group();
        bg.position.set(-0.04, by, bz);

        const body = createToonBox(0.2, 0.24, 0.32, col);
        body.position.y = 0.12;
        const handle = new THREE.Mesh(
          new THREE.TorusGeometry(0.085, 0.018, 6, 14, Math.PI),
          createToonMaterial(goldColor)
        );
        handle.rotation.y = Math.PI / 2;
        handle.position.set(0, 0.24, 0);
        const clasp = createToonBox(0.04, 0.05, 0.06, goldColor, { edges: false });
        clasp.position.set(-0.11, 0.14, 0);
        bg.add(body, handle, clasp);
        shelf.add(bg);
      });
    });

    // 下两层高跟鞋 & 小靴子陈列
    const shoeColors = [0xff6b8b, 0xfbd450, 0xffffff, 0x2c282e, 0xf4a6c0, 0x8ecae6];
    [0.13, 0.59].forEach((sy, rowIdx) => {
      [-1.62, -0.82, 0.62, 1.48].forEach((sz, colIdx) => {
        const sc = shoeColors[(rowIdx * 4 + colIdx) % shoeColors.length];
        [-0.08, 0.08].forEach((pairOffset) => {
          const shoe = createToonBox(0.26, 0.12, 0.1, sc);
          shoe.position.set(-0.04, sy + 0.06, sz + pairOffset);
          const heel = createToonBox(0.04, 0.1, 0.04, goldColor, { edges: false });
          heel.position.set(0.07, sy + 0.05, sz + pairOffset);
          shelf.add(shoe, heel);
        });
      });
    });

    this._addCollider(2.2, 3.12, -2.35, 2.28);
  }

  /**
   * 北墙：好莱坞星光灯泡全身试衣镜（点击/按E直接打开实时换装间！）
   */
  _buildNorthHollywoodMirror() {
    const g = new THREE.Group();
    g.position.set(0, 0, -2.56);
    this.group.add(g);

    // 粉色丝绒地台踏步
    const stage = createToonBox(2.25, 0.08, 0.85, 0xf7bfd0);
    stage.position.set(0, 0.04, 0.32);
    g.add(stage);

    // 香槟金边框全身镜
    const frame = createToonBox(1.56, 2.38, 0.1, 0xd6b06b);
    frame.position.set(0, 1.28, 0);

    const mirrorTex = createCanvasTexture(256, 384, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#eef7ff');
      grad.addColorStop(0.5, '#fff8fc');
      grad.addColorStop(1, '#dceeff');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(100, 0);
      ctx.lineTo(0, 160);
      ctx.lineTo(0, 60);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w, 120);
      ctx.lineTo(w, 220);
      ctx.lineTo(80, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(214, 176, 107, 0.85)';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✨ STAR MIRROR ✨', w / 2, 54);
      ctx.fillStyle = 'rgba(130, 92, 102, 0.78)';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('点击换装试穿', w / 2, h - 42);
    });
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.32, 2.14),
      new THREE.MeshBasicMaterial({ map: mirrorTex })
    );
    glass.position.set(0, 1.28, 0.056);
    g.add(frame, glass);

    // 14 颗好莱坞星光暖灯泡
    const bulbMat = createToonMaterial(0xfffbe6, {
      emissive: 0xffe296,
      emissiveIntensity: 1.0,
    });
    for (let i = 0; i < 5; i += 1) {
      const by = 0.38 + i * 0.45;
      [-0.71, 0.71].forEach((bx) => {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), bulbMat);
        bulb.position.set(bx, by, 0.08);
        g.add(bulb);
      });
    }
    [-0.44, -0.15, 0.15, 0.44].forEach((bx) => {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), bulbMat);
      bulb.position.set(bx, 2.4, 0.08);
      g.add(bulb);
    });

    // 顶部 STAR CLOSET 灯牌
    const signTex = createCanvasTexture(384, 88, (ctx, w, h) => {
      ctx.fillStyle = '#3b2b2c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f3cc73';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🌟 STAR DRESSING ROOM', w / 2, h / 2);
    });
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.58, 0.34, 0.08),
      createToonMaterial(0xffffff, { map: signTex })
    );
    sign.position.set(0, 2.74, 0.04);
    addCartoonEdges(sign);
    g.add(sign);

    this._addCollider(-1.15, 1.15, -2.72, -2.18);

    this._registerInteractable({
      id: 'closet304-dressing-mirror',
      label: '👗 在女明星独立衣帽间换装（实时更改主角外观）',
      object: g,
      position: new THREE.Vector3(0, 1.35, -1.75),
      radius: 2.35,
      onInteract: () => {
        this.context.soundFX.playChime();
        if (typeof this.context.openWardrobe === 'function') {
          this.context.openWardrobe({
            title: '👗 304 女明星独立衣帽间',
            facingYaw: 0,
          });
        }
      },
    });
  }

  /**
   * 中央香槟金玻璃珠宝与香水岛台
   */
  _buildCenterJewelryIsland() {
    const island = new THREE.Group();
    island.position.set(0, 0, 0.02);
    this.group.add(island);

    const body = createToonBox(1.48, 0.78, 0.86, 0xfff6f8);
    body.position.y = 0.39;
    const goldBase = createToonBox(1.52, 0.1, 0.9, 0xd6b06b);
    goldBase.position.y = 0.05;
    const glassTop = createToonBox(1.54, 0.06, 0.92, 0xe8f6ff);
    glassTop.position.y = 0.81;
    island.add(body, goldBase, glassTop);

    // 丝绒首饰托盘 + 香水瓶 + 墨镜
    const tray = createToonBox(0.56, 0.04, 0.42, 0xf7bfd0);
    tray.position.set(-0.34, 0.86, 0);
    island.add(tray);

    [
      { x: -0.44, z: -0.06, c: 0xfbd450 },
      { x: -0.24, z: 0.06, c: 0x95cf7a },
      { x: -0.34, z: 0.08, c: 0xff8fa8 },
    ].forEach((g) => {
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.055, 0),
        createToonMaterial(g.c, { emissive: g.c, emissiveIntensity: 0.35 })
      );
      gem.position.set(g.x, 0.92, g.z);
      island.add(gem);
    });

    // 3 瓶限定款香水
    [
      { x: 0.22, z: -0.1, c: 0xffb3c8, h: 0.16 },
      { x: 0.42, z: 0.08, c: 0xfde28c, h: 0.2 },
      { x: 0.56, z: -0.08, c: 0xbfe7ff, h: 0.15 },
    ].forEach((p) => {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.06, p.h, 12),
        createToonMaterial(p.c)
      );
      bottle.position.set(p.x, 0.84 + p.h / 2, p.z);
      addHullOutline(bottle, 1.09);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 8, 8),
        createToonMaterial(0xd6b06b)
      );
      cap.position.set(p.x, 0.84 + p.h + 0.03, p.z);
      island.add(bottle, cap);
    });

    this._addCollider(-0.88, 0.88, -0.52, 0.56);

    this._registerInteractable({
      id: 'closet304-jewelry-island',
      label: '试喷女明星限定香水 & 欣赏珠宝台 (+2🪙)',
      object: island,
      position: new THREE.Vector3(0, 0.9, 0.02),
      radius: 2.1,
      onInteract: () => {
        this.perfumeCount += 1;
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        const notes = [
          '轻轻一喷【白桃奶猫限定香水】，整间衣帽间都飘着甜暖香气！+2🪙',
          '试戴了一副复古猫眼墨镜，星味瞬间拉满！+2🪙',
          '发现珠宝台里藏着一枚纯金奶猫胸针，打卡成功！+2🪙',
        ];
        this.context.showToast('💎', notes[(this.perfumeCount - 1) % notes.length]);
      },
    });
  }

  /**
   * 东南角丝绒圆凳上守着包包的小奶猫「泡芙」
   */
  _buildClosetMilkCat() {
    const g = new THREE.Group();
    g.position.set(1.52, 0, 1.48);
    this.group.add(g);

    const stool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.38, 0.36, 18),
      createToonMaterial(0xf7bfd0)
    );
    stool.position.y = 0.18;
    addHullOutline(stool, 1.05);
    const stoolRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.026, 8, 20),
      createToonMaterial(0xd6b06b)
    );
    stoolRing.rotation.x = Math.PI / 2;
    stoolRing.position.y = 0.04;
    g.add(stool, stoolRing);

    const catRoot = new THREE.Group();
    catRoot.position.set(0, 0.36, 0);
    catRoot.rotation.y = -2.35;
    catRoot.scale.setScalar(0.76);
    g.add(catRoot);

    this.closetCatPivot = new THREE.Group();
    catRoot.add(this.closetCatPivot);

    const butterMat = createToonMaterial(0xfde05c);
    const innerEarMat = createToonMaterial(0xf2b318);
    const pawToeMat = createToonMaterial(0xf7c91c);
    const irisMat = createToonMaterial(0x9bd172);
    const pupilMat = createToonMaterial(0x161412);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), butterMat);
    body.scale.set(1.02, 0.86, 1.28);
    body.position.set(0, 0.2, -0.04);
    addHullOutline(body, 1.05);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), butterMat);
    head.scale.set(1.06, 1.26, 1.0);
    head.position.set(0, 0.33, 0.13);
    addHullOutline(head, 1.05);
    this.closetCatPivot.add(body, head);

    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 4), butterMat);
      ear.scale.set(1, 1, 0.55);
      ear.position.set(side * 0.135, 0.6, 0.14);
      ear.rotation.set(0.08, Math.PI / 4, -side * 0.26);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.11, 4), innerEarMat);
      inner.scale.set(1, 1, 0.45);
      inner.position.set(side * 0.135, 0.59, 0.165);
      inner.rotation.set(0.08, Math.PI / 4, -side * 0.26);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), irisMat);
      iris.scale.set(1, 1.05, 0.42);
      iris.position.set(side * 0.12, 0.43, 0.33);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.037, 8, 8), pupilMat);
      pupil.scale.set(1, 1.05, 0.42);
      pupil.position.set(side * 0.12, 0.426, 0.354);

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), pawToeMat);
      paw.scale.set(1.2, 0.72, 1.15);
      paw.position.set(side * 0.155, 0.05, 0.31);
      addHullOutline(paw, 1.09);

      this.closetCatPivot.add(ear, inner, iris, pupil, paw);
    });

    this.closetCatTail = new THREE.Group();
    this.closetCatTail.position.set(0, 0.15, -0.35);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.055, 0.26, 10), butterMat);
    tail.position.set(0, 0.07, -0.09);
    tail.rotation.x = -0.9;
    this.closetCatTail.add(tail);
    this.closetCatPivot.add(this.closetCatTail);

    this._addCollider(1.1, 1.94, 1.06, 1.9);

    this._registerInteractable({
      id: 'closet304-milkcat-puff',
      label: '撸一撸衣帽间守护奶猫「泡芙」(+1🪙)',
      object: g,
      position: new THREE.Vector3(1.52, 0.58, 1.48),
      radius: 2.0,
      onInteract: () => {
        this.closetCatBounce = 1;
        this.context.soundFX.playPop();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast('🐱', '衣帽间小管家奶猫「泡芙」帮你挑中了今天最显白的穿搭！+1🪙');
      },
    });
  }

  _buildCeilingLighting() {
    const g = new THREE.Group();
    g.position.set(0, 3.38, 0);
    this.group.add(g);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.03, 8, 22),
      createToonMaterial(0xd6b06b)
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.22;
    g.add(ring);

    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 10, 8),
        createToonMaterial(0xfffbe6, { emissive: 0xffe0a6, emissiveIntensity: 0.95 })
      );
      orb.position.set(Math.cos(a) * 0.45, -0.24, Math.sin(a) * 0.45);
      g.add(orb);
    }

    this.islandLight = new THREE.PointLight(0xffe8d2, 1.7, 11, 1.4);
    this.islandLight.position.set(0, 2.75, 0);
    this.group.add(this.islandLight);
  }

  applyTimeOfDay(mode) {
    if (this.islandLight) {
      this.islandLight.intensity = mode === 'night' ? 2.4 : mode === 'dusk' ? 1.95 : 1.65;
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorLeft && this.exitDoorRight) {
      const tL = this.exitDoorOpen ? -Math.PI * 0.42 : 0;
      const tR = this.exitDoorOpen ? Math.PI * 0.42 : 0;
      this.exitDoorLeft.rotation.y += (tL - this.exitDoorLeft.rotation.y) * Math.min(1, dt * 8);
      this.exitDoorRight.rotation.y += (tR - this.exitDoorRight.rotation.y) * Math.min(1, dt * 8);
    }

    if (this.closetCatPivot) {
      const breath = Math.sin(elapsed * 2.6 + 0.8) * 0.025;
      let jumpY = 0;
      if (this.closetCatBounce > 0.01) {
        this.closetCatBounce = Math.max(0, this.closetCatBounce - dt * 2.5);
        jumpY = Math.sin(this.closetCatBounce * Math.PI) * 0.25;
      }
      this.closetCatPivot.position.y = jumpY;
      this.closetCatPivot.scale.set(1 - breath * 0.4, 1 + breath, 1 - breath * 0.4);
    }
    if (this.closetCatTail) {
      this.closetCatTail.rotation.y = Math.sin(elapsed * 3.6) * 0.35;
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
  }
}
