import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 14：305 奶蛙大学校长室（极简美术馆风 + 全部 7 张校长典藏挂画）
 */
export default class Room305Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room305Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.28, maxX: 3.28, minZ: -2.72, maxZ: 2.72 };

    // 东墙正中进门，面朝西（-X）：正前方是极简校长桌与直通阳台的落地玻璃门
    this.spawnPoints = {
      default: { position: new THREE.Vector3(2.45, 0, 0), yaw: -Math.PI / 2 },
      fromHallway: { position: new THREE.Vector3(2.45, 0, 0), yaw: -Math.PI / 2 },
      fromBalcony: { position: new THREE.Vector3(-2.78, 0, 0), yaw: Math.PI / 2 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;
    this.balconyDoorNorth = null;
    this.balconyDoorSouth = null;
    this.balconyDoorOpen = 0;

    this.steamPuffs = [];
    this.stampCount = 0;
    this.roomLight = null;
    this.windowSkyMat = null;
  }

  build() {
    this._buildMinimalistShell();
    this._buildExitDoorToHallway3F();
    this._buildPrincipalGalleryWalls();
    this._buildExecutiveDeskAndBench();
    this._buildWestWindowAndLinearLight();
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
   * 极简风建筑外壳：哑光纯白墙面 + 浅灰微水泥木纹地板 + 极细哑黑踢脚线
   */
  _buildMinimalistShell() {
    const W = 7.4;
    const D = 6.2;
    const H = 3.5;

    // 极简浅灰白微水泥拼接地板
    const floorTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#ece9e2';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(120, 114, 104, 0.16)';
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

    // 纯净美术馆哑光白墙
    const wallMat = createToonMaterial(0xfaf9f5);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    rightWall.position.set(W / 2 + 0.11, H / 2, 0);
    rightWall.receiveShadow = true;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.11);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.11);
    southWall.receiveShadow = true;

    // 西墙极简落地阳台门洞口（z = -1.35 ~ +1.35, y = 0 ~ 2.65，严格分段零共面重叠）
    const westTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 2.65, D), wallMat);
    westTop.position.set(-W / 2 - 0.11, 2.65 + (H - 2.65) / 2, 0);
    westTop.receiveShadow = true;
    const westNorth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.65, 1.75), wallMat);
    westNorth.position.set(-W / 2 - 0.11, 1.325, -2.225);
    westNorth.receiveShadow = true;
    const westSouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.65, 1.75), wallMat);
    westSouth.position.set(-W / 2 - 0.11, 1.325, 2.225);
    westSouth.receiveShadow = true;

    this.group.add(rightWall, northWall, southWall, westTop, westNorth, westSouth);

    // 极简哑光炭黑细踢脚线（西墙门洞两端内缩零转角重叠）
    const baseColor = 0x2f2d2a;
    const bbN = createToonBox(W, 0.1, 0.04, baseColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.05, -D / 2 + 0.02);
    const bbS = createToonBox(W, 0.1, 0.04, baseColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.05, D / 2 - 0.02);
    const bbWN = createToonBox(0.04, 0.1, 1.68, baseColor, { edges: false, castShadow: false });
    bbWN.position.set(-W / 2 + 0.02, 0.05, -2.22);
    const bbWS = createToonBox(0.04, 0.1, 1.68, baseColor, { edges: false, castShadow: false });
    bbWS.position.set(-W / 2 + 0.02, 0.05, 2.22);
    this.group.add(bbN, bbS, bbWN, bbWS);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfdfcf9)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 东墙正中：极简炭黑×哑白回 3F 走廊出口门 + 极简校名铭牌
   */
  _buildExitDoorToHallway3F() {
    const doorGroup = new THREE.Group();
    doorGroup.position.set(3.66, 0, 0);
    this.group.add(doorGroup);

    const frameColor = 0x2f2d2a;
    const p1 = createToonBox(0.14, 2.38, 0.1, frameColor);
    p1.position.set(0, 1.19, -0.62);
    const p2 = createToonBox(0.14, 2.38, 0.1, frameColor);
    p2.position.set(0, 1.19, 0.62);
    const top = createToonBox(0.18, 0.12, 1.36, frameColor);
    top.position.set(0, 2.38, 0);
    doorGroup.add(p1, p2, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.16, 2.28),
      new THREE.MeshBasicMaterial({ color: 0xf4f2ec })
    );
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.02, 1.14, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(-0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.08, 2.26, 1.14, 0x3b3834);
    panel.position.set(0, 1.13, 0.57);
    const handle = createToonBox(0.06, 0.26, 0.03, 0xd8b86a);
    handle.position.set(-0.06, 1.06, 1.0);
    this.exitDoorPivot.add(panel, handle);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#e5e2db';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2f2d2a';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#2f2d2a';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 返回 3F 走廊', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.02, 0.68),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(-0.62, 0.012, 0);
    mat.rotation.y = -Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    // 东墙北侧极简校名铭牌：「奶蛙大学 · 校长室」
    const signTex = createCanvasTexture(384, 140, (ctx, w, h) => {
      ctx.fillStyle = '#faf9f5';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2f2d2a';
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#262421';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('奶蛙大学 · 校长室', w / 2, 62);
      ctx.fillStyle = '#7e786c';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('MILK FROG UNIVERSITY · OFFICE OF THE PRESIDENT', w / 2, 104);
    });
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.42),
      createToonMaterial(0xffffff, { map: signTex })
    );
    plaque.rotation.y = -Math.PI / 2;
    plaque.position.set(-0.02, 1.85, -1.65);
    doorGroup.add(plaque);

    this._registerInteractable({
      id: 'room305-exit-hallway3f',
      label: '返回 3F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(2.92, 1.2, 0),
      radius: 2.25,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🎓', '离开奶蛙大学校长室，回到 3F 公寓走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway3F', 'fromRoom305');
        }, 300);
      },
    });
  }

  /**
   * 南北两面极简画廊展墙：按原比例以细黑框装裱全部 7 张校长大片（每张可点击查看大图）
   */
  _buildPrincipalGalleryWalls() {
    const loader = new THREE.TextureLoader();

    const gallery = [
      // 北墙 4 幅（进门右侧一整排极简展墙，z = -3.06，面向 +Z）
      {
        id: 'principal-photo-2',
        wall: 'north',
        x: -2.28,
        w: 1.18 * (402 / 560),
        h: 1.18,
        url: './posters/principal-2.jpg',
        label: '欣赏「奶蛙校长·枸杞茶标准像」',
        title: '🎓 奶蛙大学校长 · 枸杞养生标准像',
      },
      {
        id: 'principal-photo-1',
        wall: 'north',
        x: -0.76,
        w: 1.18 * (401 / 560),
        h: 1.18,
        url: './posters/principal-1.jpg',
        label: '欣赏「奶蛙校长·尚书大人像」',
        title: '📜 奶蛙大学校长 · 古风尚书大人典藏照',
      },
      {
        id: 'principal-photo-3',
        wall: 'north',
        x: 0.76,
        w: 1.18 * (401 / 560),
        h: 1.18,
        url: './posters/principal-3.jpg',
        label: '欣赏「奶蛙校长·优雅礼服像」',
        title: '🎩 奶蛙大学校长 · 晚宴礼服典藏照',
      },
      {
        id: 'principal-photo-6',
        wall: 'north',
        x: 2.28,
        w: 1.18 * (401 / 560),
        h: 1.18,
        url: './posters/principal-6.jpg',
        label: '欣赏「奶蛙校长·夹克特工像」',
        title: '🧥 奶蛙大学校长 · 飞行员夹克特工照',
      },
      // 南墙 3 幅（进门左侧三联极简展墙，z = +3.06，面向 -Z）
      {
        id: 'principal-photo-4',
        wall: 'south',
        x: -1.9,
        w: 1.18 * (401 / 560),
        h: 1.18,
        url: './posters/principal-4.jpg',
        label: '欣赏「奶蛙校长·星刃战衣照」',
        title: '⚡ 奶蛙大学校长 · 未来机能战衣典藏照',
      },
      {
        id: 'principal-photo-5',
        wall: 'south',
        x: 0.0,
        w: 1.18 * (402 / 560),
        h: 1.18,
        url: './posters/principal-5.jpg',
        label: '欣赏「奶蛙校长·金色艺术雕塑照」',
        title: '🌟 奶蛙大学校长 · 当代金色螺旋艺术照',
      },
      {
        id: 'principal-photo-7',
        wall: 'south',
        x: 1.9,
        w: 1.12,
        h: 1.12 * (511 / 560),
        url: './posters/principal-7.jpg',
        label: '欣赏「奶蛙大学·限定拉花马克杯」',
        title: '☕ 奶蛙大学校长室 · 限定奶蛙拿铁杯',
      },
    ];

    gallery.forEach((p) => {
      const isNorth = p.wall === 'north';
      const frameGroup = new THREE.Group();
      frameGroup.position.set(p.x, 1.92, isNorth ? -3.06 : 3.06);
      if (!isNorth) {
        frameGroup.rotation.y = Math.PI;
      }

      // 极简哑光细黑画框 + 留白卡纸 + 高清原图（留足深度间距杜绝闪烁）
      const frame = createToonBox(p.w + 0.1, p.h + 0.1, 0.045, 0x262421, { castShadow: false });
      const matBoard = createToonBox(p.w + 0.04, p.h + 0.04, 0.012, 0xffffff, {
        edges: false,
        castShadow: false,
      });
      matBoard.position.z = 0.028;

      const tex = loader.load(p.url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;

      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(p.w, p.h),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      art.position.z = 0.042;

      frameGroup.add(frame, matBoard, art);
      this.group.add(frameGroup);

      this._registerInteractable({
        id: p.id,
        label: p.label,
        object: frameGroup,
        position: new THREE.Vector3(p.x, 1.85, isNorth ? -2.2 : 2.2),
        radius: 2.35,
        onInteract: () => {
          this.context.soundFX.playPop();
          this.context.showModal(
            p.title,
            `<div style="text-align:center"><img src="${p.url}" alt="${p.title}" style="max-width:100%;max-height:60vh;border-radius:12px;border:3px solid #2f2d2a;display:block;margin:0 auto;" /></div>`
          );
        },
      });
    });

    // 西墙南侧主展位：大幅「奶蛙博士校长」官方肖像壁画（进门即直视，带极简金边内衬与画廊射灯条）
    const muralH = 1.56;
    const muralW = muralH * (453 / 680); // 约 1.04m，严格保持 453×680 原比例
    const muralGroup = new THREE.Group();
    muralGroup.position.set(-3.66, 1.84, 2.34);
    muralGroup.rotation.y = Math.PI / 2;

    const muralOuterFrame = createToonBox(muralW + 0.14, muralH + 0.14, 0.05, 0x262421, {
      castShadow: false,
    });
    const muralGoldTrim = createToonBox(muralW + 0.05, muralH + 0.05, 0.012, 0xd8b86a, {
      edges: false,
      castShadow: false,
    });
    muralGoldTrim.position.z = 0.03;

    const muralTex = loader.load('./posters/principal-phd.jpg');
    muralTex.colorSpace = THREE.SRGBColorSpace;
    muralTex.anisotropy = 4;
    const muralArt = new THREE.Mesh(
      new THREE.PlaneGeometry(muralW, muralH),
      new THREE.MeshBasicMaterial({ map: muralTex })
    );
    muralArt.position.z = 0.044;

    // 顶部极简黄铜画廊壁灯条
    const picLightBar = createToonBox(0.62, 0.035, 0.12, 0xd8b86a, {
      edges: false,
      castShadow: false,
      matOptions: { emissive: 0xffe49c, emissiveIntensity: 0.45 },
    });
    picLightBar.position.set(0, muralH / 2 + 0.16, 0.12);

    muralGroup.add(muralOuterFrame, muralGoldTrim, muralArt, picLightBar);
    this.group.add(muralGroup);

    this._registerInteractable({
      id: 'principal-phd-mural',
      label: '瞻仰「奶蛙博士校长」官方壁画',
      object: muralGroup,
      position: new THREE.Vector3(-2.65, 1.8, 2.34),
      radius: 2.55,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showModal(
          '🎓 奶蛙大学校长室 · 博士学位官方壁画',
          `<div style="text-align:center"><img src="./posters/principal-phd.jpg" alt="奶蛙博士校长官方壁画" style="max-width:100%;max-height:62vh;border-radius:12px;border:3px solid #2f2d2a;display:block;margin:0 auto 8px;" /><p style="font-size:13px;color:#5a4a2c;font-weight:700;">奶蛙大学创校博士校长官方肖像壁画 ✨</p></div>`
        );
      },
    });
  }

  /**
   * 极简风胡桃木校长办公桌（枸杞茶杯 + 校印打卡） + 中央极简观展长凳 + 角落极简绿植
   */
  _buildExecutiveDeskAndBench() {
    // 1. 极简胡桃木校长桌（略微东移，为西侧阳台推拉门留出 1.5m 宽敞通道）
    const desk = new THREE.Group();
    desk.position.set(-0.95, 0, 0);
    this.group.add(desk);

    const topSlab = createToonBox(1.02, 0.07, 2.28, 0x5c4632);
    topSlab.position.y = 0.78;
    const legN = createToonBox(0.92, 0.75, 0.06, 0x2b2926);
    legN.position.set(0, 0.375, -1.04);
    const legS = createToonBox(0.92, 0.75, 0.06, 0x2b2926);
    legS.position.set(0, 0.375, 1.04);
    const modesty = createToonBox(0.04, 0.44, 2.02, 0x3b3630, { edges: false });
    modesty.position.set(0.32, 0.52, 0);
    desk.add(topSlab, legN, legS, modesty);

    // 桌上极简黄铜桌牌「奶蛙大学 · 校长」
    const plateTex = createCanvasTexture(256, 72, (ctx, w, h) => {
      ctx.fillStyle = '#262421';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d8b86a';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#f3d88c';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('奶蛙大学 · 校长', w / 2, h / 2);
    });
    const nameBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 0.56),
      createToonMaterial(0xffffff, { map: plateTex })
    );
    nameBlock.position.set(0.32, 0.875, 0);
    addCartoonEdges(nameBlock);
    desk.add(nameBlock);

    // 校长同款热气腾腾枸杞玻璃茶杯（呼应图二！）
    const mugGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.064, 0.15, 12),
      createToonMaterial(0xdba246, { transparent: true, opacity: 0.88 })
    );
    mugGlass.position.set(0.08, 0.89, 0.68);
    addHullOutline(mugGlass, 1.07);
    const gojiTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10),
      createToonMaterial(0xd94b2b)
    );
    gojiTop.position.set(0.08, 0.945, 0.68);
    desk.add(mugGlass, gojiTop);

    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
    });
    for (let i = 0; i < 3; i += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), steamMat);
      puff.position.set(0.08, 1.0 + i * 0.08, 0.68);
      puff.userData.phase = i * 2.0;
      desk.add(puff);
      this.steamPuffs.push(puff);
    }

    // 极简银灰笔记本 + 黄铜校印章
    const laptopBase = createToonBox(0.32, 0.02, 0.44, 0xd4d2cc);
    laptopBase.position.set(-0.08, 0.825, -0.35);
    const laptopScreen = createToonBox(0.02, 0.28, 0.44, 0x2b2926);
    laptopScreen.position.set(0.06, 0.96, -0.35);
    laptopScreen.rotation.z = -0.18;
    const seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 0.1, 10),
      createToonMaterial(0xd8b86a)
    );
    seal.position.set(0.16, 0.865, -0.78);
    addHullOutline(seal, 1.08);
    desk.add(laptopBase, laptopScreen, seal);

    // 极简哑黑校长椅（位于桌后 -X）
    const chair = new THREE.Group();
    chair.position.set(-1.72, 0, 0);
    const cBase = createToonBox(0.46, 0.06, 0.46, 0x262421);
    cBase.position.y = 0.04;
    const cStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 0.42, 10),
      createToonMaterial(0x262421)
    );
    cStem.position.y = 0.25;
    const cSeat = createToonBox(0.56, 0.09, 0.56, 0x3b3834);
    cSeat.position.y = 0.48;
    const cBack = createToonBox(0.09, 0.62, 0.54, 0x3b3834);
    cBack.position.set(-0.24, 0.82, 0);
    chair.add(cBase, cStem, cSeat, cBack);
    this.group.add(chair);

    this._addCollider(-2.12, -0.38, -1.22, 1.22);

    this._registerInteractable({
      id: 'principal-desk-seal',
      label: '在奶蛙大学校长桌加盖校印打卡（+2🪙）',
      object: desk,
      position: new THREE.Vector3(-0.2, 0.9, 0),
      radius: 2.25,
      onInteract: () => {
        this.stampCount += 1;
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        const remarks = [
          '🎓 咚！已盖上【奶蛙大学】校长钢印，授予你「奶蛙荣誉学位」并奖励 +2 金币！',
          '🍵 奶蛙校长端起枸杞杯欣慰点头：同学表现极简而优秀，发放勤学奖学金 +2 金币！',
          '📜 校印落章！你的论文《论奶蛙圆肚皮的流体力学》已获全票通过 (+2 金币)~',
        ];
        this.context.showToast('🎓', remarks[(this.stampCount - 1) % remarks.length]);
      },
    });

    // 2. 东侧极简原石风观展长凳（与校长桌和入门通道均留足宽敞空间）
    const bench = new THREE.Group();
    bench.position.set(1.12, 0, 0);
    const bTop = createToonBox(0.48, 0.08, 1.52, 0xe2ddd2);
    bTop.position.y = 0.42;
    const bLeg1 = createToonBox(0.4, 0.38, 0.08, 0x2f2d2a);
    bLeg1.position.set(0, 0.19, -0.58);
    const bLeg2 = createToonBox(0.4, 0.38, 0.08, 0x2f2d2a);
    bLeg2.position.set(0, 0.19, 0.58);
    bench.add(bTop, bLeg1, bLeg2);
    this.group.add(bench);
    this._addCollider(0.78, 1.44, -0.84, 0.84);

    // 3. 西北角一盆极简造型盆栽（唯一点缀，保持极简克制）
    const plant = new THREE.Group();
    plant.position.set(-3.05, 0, -2.35);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.24, 0.52, 16),
      createToonMaterial(0xf2f0ea)
    );
    pot.position.y = 0.26;
    addHullOutline(pot, 1.05);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.04, 0.95, 8),
      createToonMaterial(0x5a4c38)
    );
    stem.position.y = 0.85;
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.38, 1),
      createToonMaterial(0x7ca376)
    );
    crown.position.y = 1.42;
    addHullOutline(crown, 1.05);
    plant.add(pot, stem, crown);
    this.group.add(plant);
    this._addCollider(-3.45, -2.65, -2.75, -1.95);
  }

  /**
   * 西墙极简炭黑细框双推拉落地阳台门（直通 305 校长阳台 · 霍格沃茨风奶蛙大学模型） + 顶部线性灯带
   */
  _buildWestWindowAndLinearLight() {
    const x = -3.7;

    // 门外晴空与霍格沃茨风城堡剪影预展
    const skyTex = createCanvasTexture(512, 384, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#8ecbf5');
      g.addColorStop(0.65, '#dcefff');
      g.addColorStop(1, '#e8efe2');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // 远处群山
      ctx.fillStyle = '#97bba4';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(120, h * 0.62);
      ctx.lineTo(260, h * 0.72);
      ctx.lineTo(400, h * 0.56);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      // 城堡微缩尖塔剪影预告
      ctx.fillStyle = '#d9c59e';
      ctx.fillRect(190, h * 0.68, 130, 82);
      ctx.fillStyle = '#3c4d66';
      [
        [205, h * 0.68, 22, 48],
        [255, h * 0.62, 32, 68],
        [302, h * 0.68, 20, 44],
      ].forEach(([cx, cy, rw, rh]) => {
        ctx.beginPath();
        ctx.moveTo(cx - rw / 2, cy);
        ctx.lineTo(cx, cy - rh);
        ctx.lineTo(cx + rw / 2, cy);
        ctx.closePath();
        ctx.fill();
      });
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.95), this.windowSkyMat);
    sky.rotation.y = Math.PI / 2;
    sky.position.set(x - 0.48, 1.4, 0);
    this.group.add(sky);

    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, 0);
    this.group.add(doorGroup);

    const frameCol = 0x262421;
    const brassCol = 0xd8b86a;
    const topLintel = createToonBox(0.24, 0.12, 2.82, frameCol);
    topLintel.position.set(0, 2.64, 0);
    const botTrack = createToonBox(0.24, 0.05, 2.82, frameCol);
    botTrack.position.set(0, 0.025, 0);
    const northPost = createToonBox(0.24, 2.65, 0.1, frameCol);
    northPost.position.set(0, 1.325, -1.35);
    const southPost = createToonBox(0.24, 2.65, 0.1, frameCol);
    southPost.position.set(0, 1.325, 1.35);
    doorGroup.add(topLintel, botTrack, northPost, southPost);

    const glassMat = new THREE.MeshBasicMaterial({
      color: 0xdff5ff,
      transparent: true,
      opacity: 0.22,
    });
    const makeSlidingLeaf = (side) => {
      const leaf = new THREE.Group();
      leaf.position.set(side === -1 ? -0.03 : 0.03, 0, side * 0.65);
      const wLeaf = 1.32;
      const topR = createToonBox(0.05, 0.08, wLeaf, frameCol);
      topR.position.set(0, 2.54, 0);
      const botR = createToonBox(0.05, 0.16, wLeaf, frameCol);
      botR.position.set(0, 0.12, 0);
      const outS = createToonBox(0.05, 2.52, 0.07, frameCol);
      outS.position.set(0, 1.32, side * (wLeaf / 2 - 0.035));
      const inS = createToonBox(0.05, 2.52, 0.07, frameCol);
      inS.position.set(0, 1.32, -side * (wLeaf / 2 - 0.035));
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(wLeaf - 0.12, 2.34), glassMat);
      pane.rotation.y = Math.PI / 2;
      pane.position.set(0, 1.34, 0);
      const handle = createToonBox(0.06, 0.42, 0.035, brassCol);
      handle.position.set(0.055, 1.16, -side * (wLeaf / 2 - 0.12));
      leaf.add(topR, botR, outS, inS, pane, handle);
      return leaf;
    };

    this.balconyDoorNorth = makeSlidingLeaf(-1);
    this.balconyDoorSouth = makeSlidingLeaf(1);
    doorGroup.add(this.balconyDoorNorth, this.balconyDoorSouth);

    // 极简地垫
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#e5e2db';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2f2d2a';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#262421';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏰 校长阳台 · 大学模型', w / 2, h / 2);
    });
    const doormat = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.02, 0.68),
      createToonMaterial(0xffffff, { map: matTex })
    );
    doormat.position.set(0.58, 0.012, 0);
    doormat.rotation.y = Math.PI / 2;
    doormat.receiveShadow = true;
    addCartoonEdges(doormat);
    doorGroup.add(doormat);

    this._registerInteractable({
      id: 'room305-to-balcony',
      label: '拉开极简落地门，前往 305 校长阳台（霍格沃茨风奶蛙大学模型）',
      object: doorGroup,
      position: new THREE.Vector3(-2.95, 1.25, 0),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.balconyDoorOpen = 1;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏰', '拉开校长室落地阳台门，参观霍格沃茨风奶蛙大学模型...');
        setTimeout(() => {
          this.context.enterZone('balcony305', 'fromRoom');
        }, 320);
      },
    });

    // 顶部两道极简嵌入式线性吸顶灯条
    [-1.15, 1.15].forEach((lz) => {
      const bar = createToonBox(4.4, 0.05, 0.14, 0xfffef8, {
        edges: false,
        castShadow: false,
        matOptions: { emissive: 0xfff5d6, emissiveIntensity: 0.92 },
      });
      bar.position.set(0, 3.46, lz);
      this.group.add(bar);
    });

    this.roomLight = new THREE.PointLight(0xfff7e6, 1.95, 13, 1.3);
    this.roomLight.position.set(0, 3.05, 0);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x223052);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xffb48a);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.35 : mode === 'dusk' ? 2.05 : 1.9;
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    if (this.balconyDoorNorth && this.balconyDoorSouth) {
      const targetN = this.balconyDoorOpen ? -1.24 : -0.65;
      const targetS = this.balconyDoorOpen ? 1.24 : 0.65;
      this.balconyDoorNorth.position.z += (targetN - this.balconyDoorNorth.position.z) * Math.min(1, dt * 7);
      this.balconyDoorSouth.position.z += (targetS - this.balconyDoorSouth.position.z) * Math.min(1, dt * 7);
    }

    // 校长枸杞茶热气袅袅上升
    for (let i = 0; i < this.steamPuffs.length; i += 1) {
      const p = this.steamPuffs[i];
      const t = (elapsed * 0.8 + p.userData.phase) % 3;
      const frac = t / 3;
      p.position.y = 0.99 + frac * 0.34;
      p.position.x = 0.08 + Math.sin(elapsed * 2.0 + p.userData.phase) * 0.025;
      p.scale.setScalar(0.6 + frac * 0.85);
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.steamPuffs = [];
  }
}
