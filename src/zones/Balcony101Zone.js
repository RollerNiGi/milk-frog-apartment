import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 23：101 二奶闺房 · 蔚蓝通透大露台
 * - 10.0m × 7.2m 超大开放式露台，三面无框淡蓝通透玻璃护栏，直面晴空与远海
 * - 北缘整排镜面无边水景池 + 漂浮蓝晶光球雕塑（支持三档冰蓝水光氛围切换）
 * - 西侧透光蓝玻璃格栅凉亭 + 飘逸薄纱悬浮蓝榻，东侧半透亚克力冰蓝茶歇吧台
 * - 南墙极简白蓝双开全景推拉玻璃门直连 101 二奶闺房
 */
export default class Balcony101Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Balcony101Zone';
    this.colliders = [];
    this.interactables = [];

    // 10.0m × 7.2m 宽敞大露台（北侧水景池可踩踏步汀步，主体活动区宽阔通透）
    this.bounds = { minX: -4.55, maxX: 4.55, minZ: -1.52, maxZ: 3.12 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(0, 0, 2.25), yaw: Math.PI },
      fromRoom: { position: new THREE.Vector3(0, 0, 2.25), yaw: Math.PI },
    };

    this.doorLeft = null;
    this.doorRight = null;
    this.doorSlideTarget = 0;

    this.clouds = [];
    this.curtains = [];
    this.ripples = [];
    this.waterSurface = null;
    this.waterMat = null;
    this.seaMat = null;
    this.waveBands = [];
    this.floatingOrb = null;
    this.floatingOrbMat = null;
    this.poolRimMat = null;
    this.poolLight = null;
    this.terraceLight = null;
    this.canopyLight = null;

    this.moodIdx = 0; // 0: 晴空果冻蓝 | 1: 冰川纯白光 | 2: 极光深海蓝
    this.drinkCount = 0;
    this.daybedCount = 0;
  }

  build() {
    this._buildTerraceDeckAndPool();
    this._buildFramelessGlassRailings();
    this._buildSouthFacadeAndSlidingDoor();
    this._buildWestGlassPergolaAndDaybed();
    this._buildEastAcrylicLounge();
    this._buildOpenBlueSeaAndClouds();
    this._buildTerraceLighting();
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
   * 冰川白微水泥大露台甲板 + 北缘 8.8m 宽镜面无边水景池 & 漂浮蓝晶球雕塑
   */
  _buildTerraceDeckAndPool() {
    const W = 10.0;
    const D = 7.2;

    // 大尺度冰白微水泥露台地面（带极细晴空蓝分缝）
    const deckTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#f0f7fe';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(122, 176, 224, 0.24)';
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
      4,
      3
    );
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(W, 0.24, D),
      createToonMaterial(0xffffff, { map: deckTex })
    );
    deck.position.set(0, -0.12, 0);
    deck.receiveShadow = true;
    addCartoonEdges(deck);
    this.group.add(deck);

    // 露台底缘白色建筑悬挑封边
    const slabTrim = createToonBox(W + 0.16, 0.14, D + 0.16, 0xdbeeff, {
      edges: false,
      castShadow: false,
    });
    slabTrim.position.set(0, -0.26, 0);
    this.group.add(slabTrim);

    // 北缘 8.8m × 1.65m 镜面果冻蓝无边水景池（z = -3.38 ~ -1.73）
    const poolW = 8.8;
    const poolD = 1.65;
    const poolZ = -2.55;

    const poolFloorTex = createCanvasTexture(
      512,
      256,
      (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#4bc5f2');
        g.addColorStop(0.55, '#7de0ff');
        g.addColorStop(1, '#a9ebff');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // 柔和焦散波纹网格
        ctx.strokeStyle = 'rgba(255,255,255,0.42)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 16; i += 1) {
          ctx.beginPath();
          ctx.arc((i * 73) % w, ((i * 59) % h), 18 + (i % 4) * 9, 0, Math.PI * 2);
          ctx.stroke();
        }
      },
      2,
      1
    );
    const poolBase = new THREE.Mesh(
      new THREE.PlaneGeometry(poolW, poolD),
      new THREE.MeshBasicMaterial({ map: poolFloorTex })
    );
    poolBase.rotation.x = -Math.PI / 2;
    poolBase.position.set(0, 0.015, poolZ);
    this.group.add(poolBase);

    // 半透果冻蓝水面层（轻微起伏与光泽通透感）
    this.waterMat = new THREE.MeshToonMaterial({
      color: 0x6cd8ff,
      transparent: true,
      opacity: 0.44,
    });
    this.waterSurface = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD), this.waterMat);
    this.waterSurface.rotation.x = -Math.PI / 2;
    this.waterSurface.position.set(0, 0.095, poolZ);
    this.group.add(this.waterSurface);

    // 水池极简白玉石围边 + 内嵌蓝色荧光灯带
    const curbMatColor = 0xf7fbff;
    const curbS = createToonBox(poolW + 0.24, 0.14, 0.14, curbMatColor, { castShadow: false });
    curbS.position.set(0, 0.07, poolZ + poolD / 2 + 0.07);
    const curbN = createToonBox(poolW + 0.24, 0.12, 0.12, curbMatColor, { castShadow: false });
    curbN.position.set(0, 0.06, poolZ - poolD / 2 - 0.06);
    const curbW = createToonBox(0.14, 0.14, poolD, curbMatColor, { castShadow: false });
    curbW.position.set(-poolW / 2 - 0.07, 0.07, poolZ);
    const curbE = createToonBox(0.14, 0.14, poolD, curbMatColor, { castShadow: false });
    curbE.position.set(poolW / 2 + 0.07, 0.07, poolZ);
    this.group.add(curbS, curbN, curbW, curbE);

    this.poolRimMat = new THREE.MeshBasicMaterial({ color: 0x62d0ff });
    const rimStrip = new THREE.Mesh(new THREE.BoxGeometry(poolW, 0.032, 0.035), this.poolRimMat);
    rimStrip.position.set(0, 0.115, poolZ + poolD / 2 - 0.01);
    this.group.add(rimStrip);

    // 水面三块悬浮磨砂冰蓝玻璃汀步（视觉通透层次）
    [-2.4, 0, 2.4].forEach((px) => {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(1.02, 0.06, 0.72),
        new THREE.MeshToonMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.78 })
      );
      pad.position.set(px, 0.11, poolZ);
      addCartoonEdges(pad);
      this.group.add(pad);
    });

    // 中央漂浮透明蓝晶球雕塑 + 水面同心光环（可互动切换三档水光氛围！）
    const sculptureG = new THREE.Group();
    sculptureG.position.set(0, 0, poolZ);
    this.group.add(sculptureG);

    this.floatingOrbMat = new THREE.MeshToonMaterial({
      color: 0x9be2ff,
      emissive: 0x4dbfff,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.78,
    });
    this.floatingOrb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 16), this.floatingOrbMat);
    this.floatingOrb.position.set(0, 0.96, 0);
    addHullOutline(this.floatingOrb, 1.05);
    sculptureG.add(this.floatingOrb);

    // 围绕主球悬浮的两颗小水滴蓝晶
    [-0.56, 0.56].forEach((dx, idx) => {
      const mini = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshToonMaterial({
          color: 0xbdeaff,
          emissive: 0x66cfff,
          emissiveIntensity: 0.7,
          transparent: true,
          opacity: 0.74,
        })
      );
      mini.position.set(dx, 0.64 + idx * 0.14, idx === 0 ? 0.18 : -0.18);
      sculptureG.add(mini);
    });

    // 动态水面波纹环
    for (let i = 0; i < 3; i += 1) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.32 + i * 0.24, 0.36 + i * 0.24, 32),
        new THREE.MeshBasicMaterial({
          color: 0xe6f8ff,
          transparent: true,
          opacity: 0.55 - i * 0.12,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.125, 0);
      ring.userData.phase = i * 2.1;
      sculptureG.add(ring);
      this.ripples.push(ring);
    }

    this.poolLight = new THREE.PointLight(0x66d4ff, 1.5, 11, 1.35);
    this.poolLight.position.set(0, 1.25, poolZ + 0.4);
    this.group.add(this.poolLight);

    this._registerInteractable({
      id: 'balcony101-pool-mood',
      label: '切换露台镜面水池氛围光（果冻蓝 / 冰川白 / 极光蓝）',
      object: sculptureG,
      position: new THREE.Vector3(0, 0.95, -1.35),
      radius: 2.6,
      onInteract: () => {
        this.moodIdx = (this.moodIdx + 1) % 3;
        const moods = [
          {
            name: '晴空果冻蓝',
            orb: 0x4dbfff,
            light: 0x66d4ff,
            rim: 0x62d0ff,
            water: 0x6cd8ff,
            intensity: 1.5,
          },
          {
            name: '冰川纯白光',
            orb: 0xdff6ff,
            light: 0xeef9ff,
            rim: 0xd0efff,
            water: 0xaee6ff,
            intensity: 1.65,
          },
          {
            name: '极光深海蓝',
            orb: 0x2674eb,
            light: 0x3b8bf7,
            rim: 0x2f7ef5,
            water: 0x3ba0f5,
            intensity: 1.85,
          },
        ];
        const m = moods[this.moodIdx];
        if (this.floatingOrbMat) this.floatingOrbMat.emissive.setHex(m.orb);
        if (this.poolLight) {
          this.poolLight.color.setHex(m.light);
          this.poolLight.intensity = m.intensity;
        }
        if (this.poolRimMat) this.poolRimMat.color.setHex(m.rim);
        if (this.waterMat) this.waterMat.color.setHex(m.water);
        this.context.soundFX.playSwitch();
        this.context.showToast('💎', `101 大露台水光氛围已切换为【${m.name}】~`);
      },
    });
  }

  /**
   * 三面无框淡蓝通透安全玻璃护栏（北、西、东三面全开阔视野）
   */
  _buildFramelessGlassRailings() {
    const railH = 1.06;
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0x99dcff,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const postCol = 0xf4f9ff;

    // 北侧整排无框玻璃栏杆（z = -3.55）
    const northGlass = new THREE.Mesh(new THREE.PlaneGeometry(9.92, railH - 0.08), glassMat);
    northGlass.position.set(0, railH / 2, -3.55);
    const northCap = createToonBox(9.98, 0.045, 0.06, postCol, { edges: false, castShadow: false });
    northCap.position.set(0, railH, -3.55);
    this.group.add(northGlass, northCap);

    [-4.96, -2.5, 0, 2.5, 4.96].forEach((px) => {
      const post = createToonBox(0.045, railH, 0.045, postCol, { edges: false, castShadow: false });
      post.position.set(px, railH / 2, -3.55);
      this.group.add(post);
    });

    // 西侧 & 东侧无框玻璃栏杆（x = ±4.96, z = -3.55 ~ +3.55）
    [-4.96, 4.96].forEach((sx) => {
      const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(7.1, railH - 0.08), glassMat);
      sideGlass.rotation.y = Math.PI / 2;
      sideGlass.position.set(sx, railH / 2, 0);
      const sideCap = createToonBox(0.06, 0.045, 7.14, postCol, {
        edges: false,
        castShadow: false,
      });
      sideCap.position.set(sx, railH, 0);
      this.group.add(sideGlass, sideCap);

      [-1.2, 1.2, 3.5].forEach((pz) => {
        const post = createToonBox(0.045, railH, 0.045, postCol, {
          edges: false,
          castShadow: false,
        });
        post.position.set(sx, railH / 2, pz);
        this.group.add(post);
      });
    });
  }

  /**
   * 南侧外立面 + 4.0m 极简白蓝双开全景推拉玻璃门（返回 101 二奶闺房）
   */
  _buildSouthFacadeAndSlidingDoor() {
    const W = 10.2;
    const H = 3.55;
    const zS = 3.6;

    const wallMat = createToonMaterial(0xf3f9ff);
    const blueAccentMat = createToonMaterial(0xdbeeff);

    // 严格分段零重叠立面（中央门洞 x = -2.0 ~ +2.0, y = 0 ~ 2.65）
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(3.1, H, 0.24), wallMat);
    leftWall.position.set(-3.55, H / 2, zS + 0.12);
    leftWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(3.1, H, 0.24), wallMat);
    rightWall.position.set(3.55, H / 2, zS + 0.12);
    rightWall.receiveShadow = true;
    const topWall = new THREE.Mesh(new THREE.BoxGeometry(4.0, H - 2.65, 0.24), blueAccentMat);
    topWall.position.set(0, 2.65 + (H - 2.65) / 2, zS + 0.12);
    topWall.receiveShadow = true;

    // 顶部极简挑檐与隐藏蓝色洗墙灯带
    const eave = createToonBox(W + 0.2, 0.16, 0.65, 0xf7fbff, { castShadow: false });
    eave.position.set(0, H + 0.08, zS - 0.18);
    const washStrip = createToonBox(9.2, 0.035, 0.06, 0x99d9ff, {
      edges: false,
      castShadow: false,
      matOptions: { emissive: 0x76ccff, emissiveIntensity: 0.9 },
    });
    washStrip.position.set(0, H - 0.04, zS - 0.04);

    this.group.add(leftWall, rightWall, topWall, eave, washStrip);

    // 室内背景透视板（隔着透明玻璃能看到 101 冰蓝柔和室内光感）
    const roomBackdropTex = createCanvasTexture(512, 320, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#eaf5ff');
      g.addColorStop(0.65, '#d5ecff');
      g.addColorStop(1, '#c3e2fb');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(w * 0.16, h * 0.18, w * 0.68, h * 0.12);
    });
    const roomBack = new THREE.Mesh(
      new THREE.PlaneGeometry(3.96, 2.64),
      new THREE.MeshBasicMaterial({ map: roomBackdropTex })
    );
    roomBack.rotation.y = Math.PI;
    roomBack.position.set(0, 1.32, zS + 0.14);
    this.group.add(roomBack);

    // 双开推拉玻璃门框架与门扇
    const doorGroup = new THREE.Group();
    doorGroup.position.set(0, 0, zS);
    this.group.add(doorGroup);

    const frameCol = 0xf4f9ff;
    const topTrack = createToonBox(4.12, 0.09, 0.16, frameCol, { edges: false });
    topTrack.position.set(0, 2.65, 0);
    const botTrack = createToonBox(4.12, 0.04, 0.16, 0xc9e2f7, { edges: false });
    botTrack.position.set(0, 0.02, 0);
    const sideL = createToonBox(0.08, 2.65, 0.16, frameCol, { edges: false });
    sideL.position.set(-2.02, 1.325, 0);
    const sideR = sideL.clone();
    sideR.position.x = 2.02;
    doorGroup.add(topTrack, botTrack, sideL, sideR);

    const makeSlideLeaf = (xPos, handleX) => {
      const leaf = new THREE.Group();
      leaf.position.set(xPos, 0, 0);
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(1.94, 2.54, 0.04),
        new THREE.MeshBasicMaterial({ color: 0xbce6ff, transparent: true, opacity: 0.34 })
      );
      glass.position.y = 1.32;
      addCartoonEdges(glass);
      const barTop = createToonBox(1.98, 0.06, 0.06, frameCol, { edges: false });
      barTop.position.y = 2.57;
      const barBot = createToonBox(1.98, 0.06, 0.06, frameCol, { edges: false });
      barBot.position.y = 0.06;
      const barL = createToonBox(0.06, 2.56, 0.06, frameCol, { edges: false });
      barL.position.set(-0.96, 1.32, 0);
      const barR = createToonBox(0.06, 2.56, 0.06, frameCol, { edges: false });
      barR.position.set(0.96, 1.32, 0);
      const handle = createToonBox(0.04, 0.42, 0.09, 0x7cb9e8);
      handle.position.set(handleX, 1.24, -0.04);
      leaf.add(glass, barTop, barBot, barL, barR, handle);
      return leaf;
    };

    this.doorLeft = makeSlideLeaf(-0.99, 0.84);
    this.doorRight = makeSlideLeaf(0.99, -0.84);
    doorGroup.add(this.doorLeft, this.doorRight);

    // 纯蓝极简门毯
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.025, 0.72),
      createToonMaterial(0x2f88eb)
    );
    mat.position.set(0, 0.014, -0.62);
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'balcony101-return-room101',
      label: '滑开全景玻璃门，回到 101 二奶闺房',
      object: doorGroup,
      position: new THREE.Vector3(0, 1.25, 2.75),
      radius: 2.5,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.doorSlideTarget = 0.86;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🧊', '滑开全景玻璃门，回到 101 二奶闺房...');
        setTimeout(() => {
          this.context.enterZone('room101', 'fromBalcony');
        }, 320);
      },
    });
  }

  /**
   * 西侧：极简白铝透光蓝玻璃天幕凉亭 + 飘逸薄纱冰蓝悬浮卧榻
   */
  _buildWestGlassPergolaAndDaybed() {
    const pg = new THREE.Group();
    pg.position.set(-2.95, 0, 0.92);
    this.group.add(pg);

    const pW = 3.1;
    const pD = 2.65;
    const pH = 2.68;
    const frameCol = 0xf7fbff;

    // 4 根极简纯白方柱
    [-pW / 2, pW / 2].forEach((px) => {
      [-pD / 2, pD / 2].forEach((pz) => {
        const col = createToonBox(0.11, pH, 0.11, frameCol);
        col.position.set(px, pH / 2, pz);
        pg.add(col);
      });
    });

    // 顶部外框横梁
    const beamN = createToonBox(pW + 0.12, 0.11, 0.11, frameCol);
    beamN.position.set(0, pH, -pD / 2);
    const beamS = beamN.clone();
    beamS.position.z = pD / 2;
    const beamW = createToonBox(0.11, 0.11, pD, frameCol);
    beamW.position.set(-pW / 2, pH, 0);
    const beamE = beamW.clone();
    beamE.position.x = pW / 2;
    pg.add(beamN, beamS, beamW, beamE);

    // 顶部透光天蓝玻璃格栅天幕（通透感灵魂！）
    const louverMat = new THREE.MeshBasicMaterial({
      color: 0x8ed4ff,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
    });
    for (let i = -3; i <= 3; i += 1) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, pD - 0.12), louverMat);
      slat.position.set(i * 0.41, pH + 0.04, 0);
      pg.add(slat);
    }

    // 轻盈飘动的淡蓝半透雪纺纱幔（4 根柱旁垂坠）
    const sheerMat = new THREE.MeshBasicMaterial({
      color: 0xe3f4ff,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });
    [
      [-pW / 2 + 0.16, -pD / 2 + 0.06],
      [pW / 2 - 0.16, -pD / 2 + 0.06],
      [-pW / 2 + 0.16, pD / 2 - 0.06],
      [pW / 2 - 0.16, pD / 2 - 0.06],
    ].forEach(([cx, cz], idx) => {
      const curtain = new THREE.Mesh(new THREE.PlaneGeometry(0.42, pH - 0.18), sheerMat);
      curtain.position.set(cx, pH / 2, cz);
      curtain.userData.baseX = cx;
      curtain.userData.phase = idx * 1.4;
      pg.add(curtain);
      this.curtains.push(curtain);
    });

    // 凉亭中央：悬浮白蓝软垫卧榻
    const bedBase = createToonBox(2.2, 0.18, 1.78, 0xf8fcff);
    bedBase.position.y = 0.2;
    const bedStrip = createToonBox(2.02, 0.06, 1.6, 0x76caff, {
      edges: false,
      matOptions: { emissive: 0x6ac3ff, emissiveIntensity: 0.7 },
    });
    bedStrip.position.y = 0.08;
    const cushion = createToonBox(2.08, 0.18, 1.66, 0xb2dcfa);
    cushion.position.y = 0.38;
    [-0.62, 0, 0.62].forEach((px) => {
      const pillow = createToonBox(0.52, 0.16, 0.34, 0xffffff);
      pillow.position.set(px, 0.54, 0.56);
      pillow.rotation.x = -0.22;
      pg.add(pillow);
    });
    pg.add(bedBase, bedStrip, cushion);

    this._addCollider(-4.48, -1.42, -0.38, 2.22);

    this._registerInteractable({
      id: 'balcony101-daybed',
      label: '躺进透光蓝天幕悬浮卧榻看云 (+1🪙)',
      object: pg,
      position: new THREE.Vector3(-1.35, 0.8, 0.92),
      radius: 2.6,
      onInteract: () => {
        this.daybedCount += 1;
        this.context.soundFX.playChime();
        const firstBonus = this.daybedCount === 1;
        if (firstBonus && typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast(
          '☁️',
          firstBonus
            ? '海风吹起冰蓝薄纱，仰看玻璃天幕下的蓝天白云太治愈啦！+1🪙'
            : '在 101 蓝色露台卧榻里吹风放空，烦恼全部清零~'
        );
      },
    });
  }

  /**
   * 东侧：半透明亚克力冰蓝茶歇圆桌 + 双人极简躺椅 + 蓝柑冰气泡饮
   */
  _buildEastAcrylicLounge() {
    const lg = new THREE.Group();
    lg.position.set(2.85, 0, 0.72);
    this.group.add(lg);

    // 纯蓝极简圆形露台地毯
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.55, 36),
      createToonMaterial(0x2f88eb)
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.015;
    rug.receiveShadow = true;
    lg.add(rug);

    // 透明冰蓝亚克力圆茶几
    const acrylicMat = new THREE.MeshToonMaterial({
      color: 0x80ccff,
      transparent: true,
      opacity: 0.56,
    });
    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.06, 24), acrylicMat);
    tableTop.position.y = 0.56;
    addCartoonEdges(tableTop);
    const tableStem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.54, 16), acrylicMat);
    tableStem.position.y = 0.27;
    lg.add(tableTop, tableStem);

    // 两杯冰块蓝柑气泡水 + 透明冰蓝果盘
    [-0.22, 0.22].forEach((gx) => {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.048, 0.16, 12),
        new THREE.MeshToonMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.7 })
      );
      cup.position.set(gx, 0.67, 0.06);
      const drink = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.042, 0.11, 12),
        createToonMaterial(0x3eb8ff, { emissive: 0x2ba4f0, emissiveIntensity: 0.35 })
      );
      drink.position.set(gx, 0.65, 0.06);
      const straw = createToonBox(0.012, 0.2, 0.012, 0xffffff, { edges: false });
      straw.position.set(gx + 0.02, 0.74, 0.06);
      straw.rotation.z = -0.22;
      lg.add(cup, drink, straw);
    });

    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.1, 0.07, 14),
      new THREE.MeshToonMaterial({ color: 0xbce6ff, transparent: true, opacity: 0.65 })
    );
    bowl.position.set(0, 0.625, -0.22);
    lg.add(bowl);

    // 两把极简白蓝休闲椅（相对斜摆）
    const makeChair = (cx, cz, ry) => {
      const ch = new THREE.Group();
      ch.position.set(cx, 0, cz);
      ch.rotation.y = ry;
      const seat = createToonBox(0.72, 0.12, 0.68, 0x99cef7);
      seat.position.y = 0.38;
      const back = createToonBox(0.72, 0.54, 0.1, 0xf7fbff);
      back.position.set(0, 0.68, -0.3);
      back.rotation.x = -0.18;
      [-0.3, 0.3].forEach((lx) => {
        [-0.26, 0.26].forEach((lz) => {
          const leg = new THREE.Mesh(
            new THREE.CylinderGeometry(0.024, 0.02, 0.36, 8),
            createToonMaterial(0xe6f2fc)
          );
          leg.position.set(lx, 0.18, lz);
          ch.add(leg);
        });
      });
      ch.add(seat, back);
      return ch;
    };

    lg.add(makeChair(-0.98, 0.15, Math.PI * 0.42), makeChair(0.98, -0.12, -Math.PI * 0.58));

    // 透明蓝玻璃花缸 + 清新蓝雪花绿植
    const planter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.2, 0.44, 16),
      new THREE.MeshToonMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.6 })
    );
    planter.position.set(1.25, 0.22, 1.35);
    addHullOutline(planter, 1.05);
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32, 0),
      createToonMaterial(0x7dd4a8)
    );
    bush.position.set(1.25, 0.64, 1.35);
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      createToonMaterial(0x88ccff)
    );
    bloom.position.set(1.36, 0.82, 1.28);
    lg.add(planter, bush, bloom);

    this._addCollider(1.65, 4.18, -0.45, 2.05);

    this._registerInteractable({
      id: 'balcony101-blue-drinks',
      label: '畅饮冰蓝海洋气泡水 (+1🪙)',
      object: lg,
      position: new THREE.Vector3(1.55, 0.72, 0.72),
      radius: 2.5,
      onInteract: () => {
        this.drinkCount += 1;
        this.context.soundFX.playPop();
        const firstBonus = this.drinkCount === 1;
        if (firstBonus && typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast(
          '🧊',
          firstBonus
            ? '咕嘟咕嘟喝下一口海盐蓝柑冰气泡水，清爽透心凉！+1🪙'
            : '冰块撞击透明玻璃杯的声音好解压，再来一口~'
        );
      },
    });
  }

  /**
   * 露台外围开阔果冻碧海、晴空白云与远处白帆
   */
  _buildOpenBlueSeaAndClouds() {
    // 远景果冻海平面（低于露台甲板 1.8m，营造临海大露台的通透高空视角）
    const seaTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#44b4f2');
        g.addColorStop(0.5, '#66d3fa');
        g.addColorStop(1, '#9be8ff');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      },
      1,
      1
    );
    this.seaMat = new THREE.MeshBasicMaterial({ map: seaTex });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(76, 54), this.seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -1.85, -24);
    this.group.add(sea);

    // 动态白色日光海浪带
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.45,
    });
    for (let i = 0; i < 4; i += 1) {
      const band = new THREE.Mesh(new THREE.PlaneGeometry(46, 0.35), waveMat);
      band.rotation.x = -Math.PI / 2;
      band.position.set(0, -1.8, -8 - i * 6.5);
      band.userData.baseZ = band.position.z;
      band.userData.phase = i * 1.6;
      this.group.add(band);
      this.waveBands.push(band);
    }

    // 远处两艘极简纯白帆船点缀海平线
    [
      [-9.5, -18.5, 0.25],
      [11.0, -23.0, -0.3],
    ].forEach(([bx, bz, ry]) => {
      const boat = new THREE.Group();
      boat.position.set(bx, -1.72, bz);
      boat.rotation.y = ry;
      const hull = createToonBox(1.5, 0.32, 0.52, 0xffffff, { castShadow: false });
      const sail = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 1.55, 3),
        createToonMaterial(0xeaf7ff)
      );
      sail.position.set(0, 0.95, 0);
      boat.add(hull, sail);
      this.group.add(boat);
    });

    // 蓝天中缓慢飘浮的洁白云朵
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [
      [-12, 6.2, -17],
      [-3.5, 7.6, -22],
      [6.5, 6.5, -18],
      [14, 7.2, -24],
    ].forEach(([cx, cy, cz], idx) => {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.78, 10, 8), cloudMat);
      s2.position.set(0.88, -0.14, 0.15);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.82, 10, 8), cloudMat);
      s3.position.set(-0.85, -0.12, -0.1);
      cg.add(s1, s2, s3);
      cg.position.set(cx, cy, cz);
      cg.userData.baseX = cx;
      cg.userData.speed = 0.14 + idx * 0.03;
      this.group.add(cg);
      this.clouds.push(cg);
    });
  }

  _buildTerraceLighting() {
    this.terraceLight = new THREE.PointLight(0xeef8ff, 1.8, 18, 1.1);
    this.terraceLight.position.set(0, 4.2, 0.6);
    this.group.add(this.terraceLight);

    this.canopyLight = new THREE.PointLight(0x8fd4ff, 1.1, 9, 1.3);
    this.canopyLight.position.set(-2.95, 2.3, 0.92);
    this.group.add(this.canopyLight);
  }

  applyTimeOfDay(mode) {
    if (this.seaMat) {
      if (mode === 'night') this.seaMat.color.setHex(0x284e82);
      else if (mode === 'dusk') this.seaMat.color.setHex(0xc8bae8);
      else this.seaMat.color.setHex(0xffffff);
    }
    if (this.terraceLight) {
      this.terraceLight.intensity = mode === 'night' ? 1.55 : mode === 'dusk' ? 1.65 : 1.85;
      this.terraceLight.color.setHex(
        mode === 'night' ? 0x8ac4ff : mode === 'dusk' ? 0xd9d8ff : 0xeef8ff
      );
    }
    if (this.canopyLight) {
      this.canopyLight.intensity = mode === 'night' ? 1.65 : 1.05;
    }
  }

  update(dt, elapsed) {
    if (this.doorLeft && this.doorRight) {
      const targetL = -0.99 - this.doorSlideTarget;
      const targetR = 0.99 + this.doorSlideTarget;
      this.doorLeft.position.x += (targetL - this.doorLeft.position.x) * Math.min(1, dt * 7);
      this.doorRight.position.x += (targetR - this.doorRight.position.x) * Math.min(1, dt * 7);
    }

    if (this.floatingOrb) {
      this.floatingOrb.position.y = 0.96 + Math.sin(elapsed * 2.0) * 0.08;
      this.floatingOrb.rotation.y += dt * 0.45;
    }

    if (this.waterSurface) {
      this.waterSurface.position.y = 0.095 + Math.sin(elapsed * 2.4) * 0.012;
    }

    this.ripples.forEach((ring) => {
      const pulse = 1 + Math.sin(elapsed * 2.1 + ring.userData.phase) * 0.08;
      ring.scale.set(pulse, pulse, 1);
    });

    this.curtains.forEach((c) => {
      c.rotation.z = Math.sin(elapsed * 1.8 + c.userData.phase) * 0.06;
    });

    this.clouds.forEach((cl) => {
      cl.position.x = cl.userData.baseX + Math.sin(elapsed * cl.userData.speed) * 1.4;
    });

    this.waveBands.forEach((band) => {
      band.position.z = band.userData.baseZ + Math.sin(elapsed * 1.2 + band.userData.phase) * 0.7;
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.clouds = [];
    this.curtains = [];
    this.ripples = [];
    this.waveBands = [];
  }
}
