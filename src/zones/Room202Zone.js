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
 * 区域 4：202 干脆面的房间（小狸花猫的家 + 赚金币街机小游戏）
 */
export default class Room202Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room202Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.02, maxX: 3.02, minZ: -2.62, maxZ: 2.62 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(-2.15, 0, 1.4), yaw: Math.PI * 0.65 },
      fromHallway: { position: new THREE.Vector3(-2.15, 0, 1.4), yaw: Math.PI * 0.65 },
      fromBalcony: { position: new THREE.Vector3(2.25, 0, 0.12), yaw: -Math.PI / 2 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;

    this.catGroup = null;
    this.catTail = null;
    this.catBounce = 0;
    this.petCount = 0;

    this.arcadeBeacon = null;
    this.danglingToy = null;
    this.kibblePile = null;
    this.roomLight = null;
    this.windowSkyMat = null;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorToHallway();
    this._buildCatPawRug();
    this._buildStripedBedAndGancuimian();
    this._buildArcadeMachine();
    this._buildGancuimianPhotoFrame();
    this._buildCatTreeTower();
    this._buildCatFoodStation();
    this._buildSunnyWindowAndCeilingLamp();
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
    const W = 6.8;
    const D = 6.0;
    const H = 3.4;

    // 焦糖橡木地板（温暖狸花系）
    const floorTex = createWoodFloorTexture('#e6c289', '#b58a4c');
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 奶油燕麦细条纹墙纸
    const wallTex = createWallpaperTexture('#fdf3dc', '#f5e4be');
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

    // 右墙（带阳光猫窗洞口 z = -1.2 ~ +0.8, y = 1.05 ~ 2.55，精确对齐 D 避免墙角重叠）
    const eastBot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.05, D), wallMat);
    eastBot.position.set(W / 2 + 0.11, 0.525, 0);
    eastBot.receiveShadow = true;
    const eastTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 2.55, D), wallMat);
    eastTop.position.set(W / 2 + 0.11, 2.55 + (H - 2.55) / 2, 0);
    eastTop.receiveShadow = true;
    const eastNorth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 1.8), wallMat);
    eastNorth.position.set(W / 2 + 0.11, 1.8, -2.1);
    eastNorth.receiveShadow = true;
    const eastSouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 2.2), wallMat);
    eastSouth.position.set(W / 2 + 0.11, 1.8, 1.9);
    eastSouth.receiveShadow = true;

    this.group.add(leftWall, northWall, southWall, eastBot, eastTop, eastNorth, eastSouth);

    // 橄榄棕踢脚线（东墙段内缩避免转角重叠）
    const baseColor = 0x7b6430;
    const bbN = createToonBox(W, 0.16, 0.06, baseColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.08, -D / 2 + 0.03);
    const bbS = createToonBox(W, 0.16, 0.06, baseColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.08, D / 2 - 0.03);
    const bbE = createToonBox(0.06, 0.16, D - 0.12, baseColor, { edges: false, castShadow: false });
    bbE.position.set(W / 2 - 0.03, 0.08, 0);
    this.group.add(bbN, bbS, bbE);

    // 天花板（单面朝下）
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffcf4)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 左墙出门返回 2F 公寓走廊
   */
  _buildExitDoorToHallway() {
    const z = 1.4;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-3.36, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0x7b6430;
    const p1 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p1.position.set(0, 1.18, -0.64);
    const p2 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p2.position.set(0, 1.18, 0.64);
    const top = createToonBox(0.2, 0.15, 1.44, frameColor);
    top.position.set(0, 2.34, 0);
    doorGroup.add(p1, p2, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 2.26),
      new THREE.MeshBasicMaterial({ color: 0xfff0be })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.13, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.14, 0xe8c794);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xf7e7c8);
    inset.position.set(0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0x6e5a28)
    );
    knob.position.set(0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    // 室内脚垫（面向房间内部，面朝左门正面阅读）
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#f1dbb0';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3c1e';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 出门去走廊', w / 2, h / 2);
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
      id: 'room202-exit-hallway',
      label: '返回 2F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(-2.65, 1.2, z),
      radius: 2.2,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = -Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏢', '挥手告别干脆面，返回 2F 公寓走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway', 'fromRoom202');
        }, 300);
      },
    });
  }

  /**
   * 房间中央猫爪地毯
   */
  _buildCatPawRug() {
    const rugTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = '#e7cfa2';
      ctx.beginPath();
      ctx.arc(cx, cy, 236, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7c5f3d';
      ctx.lineWidth = 16;
      ctx.stroke();

      ctx.fillStyle = '#fff8e8';
      ctx.beginPath();
      ctx.arc(cx, cy, 196, 0, Math.PI * 2);
      ctx.fill();

      // 可爱肉垫（焦糖狸花棕）
      ctx.fillStyle = '#9c7852';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 48, 72, 58, 0, 0, Math.PI * 2);
      ctx.fill();

      const toes = [
        { x: cx - 86, y: cy - 32, r: 30 },
        { x: cx - 30, y: cy - 78, r: 32 },
        { x: cx + 30, y: cy - 78, r: 32 },
        { x: cx + 86, y: cy - 32, r: 30 },
      ];
      toes.forEach((t) => {
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.38, 32),
      createToonMaterial(0xffffff, { map: rugTex, transparent: true })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.05, 0.015, 0.2);
    rug.receiveShadow = true;
    this.group.add(rug);
  }

  /**
   * 还原照片同款蓝白条纹床 + 3D 卡通小狸花猫「干脆面」本尊！
   */
  _buildStripedBedAndGancuimian() {
    const bed = new THREE.Group();
    bed.position.set(1.9, 0, -1.55);
    this.group.add(bed);

    // 原木床架
    const frame = createToonBox(2.05, 0.34, 2.25, 0x82683b);
    frame.position.y = 0.22;
    const headboard = createToonBox(2.12, 1.0, 0.16, 0x6f572f);
    headboard.position.set(0, 0.62, -1.1);
    bed.add(frame, headboard);

    // 还原照片里干脆面躺着的蓝白条纹床单！
    const stripeTex = createCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#f8fbff';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#3f5069';
        for (let y = 0; y < h; y += 26) {
          ctx.fillRect(0, y, w, 10);
        }
      },
      2,
      2
    );
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(1.94, 0.24, 2.12),
      createToonMaterial(0xffffff, { map: stripeTex })
    );
    mattress.position.y = 0.46;
    mattress.receiveShadow = true;
    addCartoonEdges(mattress);
    bed.add(mattress);

    // 薄荷绿格子枕头（还原照片右上角同款浅薄荷枕头！）
    const pillow = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 14, 12),
      createToonMaterial(0xc6e9d5)
    );
    pillow.scale.set(1.45, 0.45, 0.9);
    pillow.position.set(0.35, 0.67, -0.72);
    pillow.castShadow = true;
    addHullOutline(pillow, 1.05);
    bed.add(pillow);

    // 3D 卡通小狸花猫「干脆面」本尊（圆脸颊 + 棕黑狸花虎斑 + 橄榄绿大眼 + 粉棕小鼻）
    this.catGroup = new THREE.Group();
    this.catGroup.position.set(-0.22, 0.6, 0.18);
    this.catGroup.rotation.y = -Math.PI * 0.32;
    bed.add(this.catGroup);

    // 狸花虎斑条纹贴图
    const tabbyTex = createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#9c7c54';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#533e26';
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(0, i * 32 + 6, w, 11);
      }
      ctx.fillStyle = '#b99668';
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(0, i * 32 + 20, w, 6);
      }
    });
    const tabbyMat = createToonMaterial(0xffffff, { map: tabbyTex });
    const darkTabbyMat = createToonMaterial(0x574129);
    const muzzleMat = createToonMaterial(0xdfc49b);
    const noseMat = createToonMaterial(0xc97b62);
    const eyeIrisMat = createToonMaterial(0x98b08a);
    const pupilMat = createToonMaterial(0x1e1a14);

    // 圆滚滚趴卧身体
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), tabbyMat);
    body.scale.set(0.95, 0.72, 1.32);
    body.position.set(0, 0.22, -0.05);
    body.castShadow = true;
    addHullOutline(body, 1.055);
    this.catGroup.add(body);

    // 两只交叠向前伸出的毛绒前爪
    const pawGeo = new THREE.CapsuleGeometry(0.075, 0.2, 6, 10);
    [-0.12, 0.14].forEach((px, idx) => {
      const paw = new THREE.Mesh(pawGeo, tabbyMat);
      paw.rotation.x = Math.PI / 2;
      paw.rotation.z = idx === 0 ? -0.35 : 0.22;
      paw.position.set(px, 0.08, idx === 0 ? 0.34 : 0.42);
      addHullOutline(paw, 1.07);
      this.catGroup.add(paw);
    });

    // 胖嘟嘟大圆脸头部（干脆面灵魂大腮帮！）
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 16), tabbyMat);
    head.scale.set(1.16, 0.94, 0.98);
    head.position.set(0, 0.44, 0.26);
    head.castShadow = true;
    addHullOutline(head, 1.05);
    this.catGroup.add(head);

    // 饱满淡麦色胡须嘴套（嘟嘟嘴）
    [-0.075, 0.075].forEach((mx) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), muzzleMat);
      puff.scale.set(1.1, 0.85, 0.9);
      puff.position.set(mx, 0.385, 0.465);
      this.catGroup.add(puff);
    });

    // 粉棕色三角形小鼻头
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), noseMat);
    nose.scale.set(1.1, 0.85, 0.8);
    nose.position.set(0, 0.425, 0.525);
    this.catGroup.add(nose);

    // 标志性橄榄灰绿大猫眼 + 竖瞳
    [-0.1, 0.1].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), eyeIrisMat);
      eye.scale.set(1.05, 0.92, 0.65);
      eye.position.set(ex, 0.475, 0.47);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), pupilMat);
      pupil.scale.set(0.65, 1.15, 0.6);
      pupil.position.set(ex, 0.475, 0.502);
      this.catGroup.add(eye, pupil);
    });

    // 尖尖狸花大猫耳
    const earGeo = new THREE.ConeGeometry(0.095, 0.2, 6);
    [-0.16, 0.16].forEach((ex) => {
      const ear = new THREE.Mesh(earGeo, darkTabbyMat);
      ear.position.set(ex, 0.66, 0.22);
      ear.rotation.z = ex < 0 ? 0.28 : -0.28;
      ear.rotation.x = 0.15;
      addHullOutline(ear, 1.07);
      this.catGroup.add(ear);
    });

    // 会悠闲摇摆的条纹大尾巴
    this.catTail = new THREE.Group();
    this.catTail.position.set(0, 0.18, -0.44);
    const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.38, 6, 10), darkTabbyMat);
    tailMesh.rotation.x = Math.PI / 2.4;
    tailMesh.position.set(0, 0.08, -0.2);
    addHullOutline(tailMesh, 1.07);
    this.catTail.add(tailMesh);
    this.catGroup.add(this.catTail);

    this._addCollider(0.75, 3.05, -2.75, -0.35);

    const replies = [
      '干脆面眯起橄榄绿大眼：「呼噜呼噜~ 看在你手法不错，赏你 2 枚金币！」',
      '干脆面晃了晃毛绒尾巴：「喵~ 旁边那台街机能赚更多金币，快去试试！」',
      '干脆面翻了个肚皮：「摸头可以，摸肚皮要加小鱼干哦~ (+2 金币)」',
    ];

    this._registerInteractable({
      id: 'pet-gancuimian',
      label: '撸一撸小狸花猫「干脆面」',
      object: bed,
      position: new THREE.Vector3(0.9, 0.9, -1.2),
      radius: 2.35,
      onInteract: () => {
        this.catBounce = 1.0;
        this.context.soundFX.playChime();
        const msg = replies[this.petCount % replies.length];
        this.petCount += 1;
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        this.context.showToast('🐱', msg);
      },
    });
  }

  /**
   * 🎮 干脆面金币街机小游戏机（核心玩法：玩「干脆面接小鱼干」赚取金币！）
   */
  _buildArcadeMachine() {
    const arcade = new THREE.Group();
    arcade.position.set(-1.95, 0, -2.15);
    arcade.rotation.y = Math.PI * 0.2;
    this.group.add(arcade);

    // 机身底座（奶蛋黄 + 橄榄棕侧板）
    const lowerBody = createToonBox(0.92, 1.05, 0.8, 0xfbd450);
    lowerBody.position.y = 0.525;
    const upperBody = createToonBox(0.92, 0.88, 0.64, 0xf6c542);
    upperBody.position.set(0, 1.48, -0.06);
    const marquee = createToonBox(0.96, 0.24, 0.72, 0x7b6430);
    marquee.position.set(0, 2.02, -0.02);
    arcade.add(lowerBody, upperBody, marquee);

    // 顶部灯箱招牌
    const signTex = createCanvasTexture(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#4a3c1e';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffe570';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🪙 干脆面赚金币机', w / 2, h / 2);
    });
    const signPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.19),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signPlane.position.set(0, 2.02, 0.345);
    arcade.add(signPlane);

    // 街机发光屏幕
    const screenTex = createCanvasTexture(256, 200, (ctx, w, h) => {
      ctx.fillStyle = '#25352c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbd450';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#ffe570';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🐟 接小鱼干', w / 2, 52);
      ctx.font = '46px sans-serif';
      ctx.fillText('🐱   🪙', w / 2, 118);
      ctx.fillStyle = '#9ce3a0';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('点击 / 按 E 开始赚金币!', w / 2, 168);
    });
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 0.58),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screen.position.set(0, 1.48, 0.265);
    arcade.add(screen);

    // 操纵台、摇杆与街机按钮
    const deck = createToonBox(0.92, 0.12, 0.34, 0xedd39e);
    deck.position.set(0, 1.06, 0.36);
    arcade.add(deck);

    const stickPole = createToonBox(0.03, 0.14, 0.03, 0x4a3c1e, { edges: false });
    stickPole.position.set(-0.22, 1.17, 0.38);
    const stickBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      createToonMaterial(0xff786b)
    );
    stickBall.position.set(-0.22, 1.24, 0.38);
    arcade.add(stickPole, stickBall);

    [0.08, 0.22].forEach((bx, idx) => {
      const btn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.035, 12),
        createToonMaterial(idx === 0 ? 0x88c083 : 0xfbd450)
      );
      btn.position.set(bx, 1.13, 0.39);
      arcade.add(btn);
    });

    // 悬浮旋转大金币提示（让玩家一眼看到小游戏机）
    this.arcadeBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.05, 18),
      createToonMaterial(0xffe055, { emissive: 0xf5b83d, emissiveIntensity: 0.55 })
    );
    this.arcadeBeacon.rotation.z = Math.PI / 2;
    this.arcadeBeacon.position.set(0, 2.48, 0.1);
    addHullOutline(this.arcadeBeacon, 1.1);
    arcade.add(this.arcadeBeacon);

    this._addCollider(-2.55, -1.25, -2.75, -1.5);

    this._registerInteractable({
      id: 'gancuimian-arcade',
      label: '玩「干脆面接小鱼干」赚金币',
      object: arcade,
      position: new THREE.Vector3(-1.55, 1.2, -1.55),
      radius: 2.35,
      onInteract: () => {
        this.context.soundFX.playPop();
        if (typeof this.context.openCoinMiniGame === 'function') {
          this.context.openCoinMiniGame();
        }
      },
    });
  }

  /**
   * 北墙：干脆面真猫高清艺术照相框（800×600 4:3 原比例）
   */
  _buildGancuimianPhotoFrame() {
    const group = new THREE.Group();
    group.position.set(-0.18, 2.02, -2.96);

    const imgW = 1.24;
    const imgH = imgW * (600 / 800); // 0.93m 严格 4:3

    const frame = createToonBox(imgW + 0.12, imgH + 0.12, 0.06, 0x7b6430);
    const matBoard = createToonBox(imgW + 0.04, imgH + 0.04, 0.012, 0xfffaf0, {
      edges: false,
      castShadow: false,
    });
    matBoard.position.z = 0.036;
    group.add(frame, matBoard);

    const tex = new THREE.TextureLoader().load('./posters/gancuimian.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;

    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(imgW, imgH),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    art.position.z = 0.048;
    group.add(art);
    this.group.add(group);

    this._registerInteractable({
      id: 'gancuimian-photo',
      label: '欣赏干脆面帅照',
      object: group,
      position: new THREE.Vector3(-0.18, 1.85, -2.2),
      radius: 2.3,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showModal(
          '🐱 202 房主 · 小狸花猫「干脆面」',
          `<div style="text-align:center"><img src="./posters/gancuimian.jpg" alt="干脆面" style="max-width:100%;max-height:56vh;border-radius:14px;border:3px solid #4a3c1e;display:block;margin:0 auto 10px;" /><p style="font-size:13px;color:#5e4d26;font-weight:700;">圆脸颊、橄榄绿大眼的 202 号房主！最爱烤小鱼干和晒太阳~</p></div>`
        );
      },
    });
  }

  /**
   * 东南角：多层卡通猫爬架与摇晃毛绒球
   */
  _buildCatTreeTower() {
    const tower = new THREE.Group();
    tower.position.set(2.45, 0, 1.85);
    this.group.add(tower);

    const base = createToonBox(1.15, 0.1, 1.15, 0xedd39e);
    base.position.y = 0.05;
    tower.add(base);

    // 剑麻抓柱
    const postMat = createToonMaterial(0xd5b47c);
    [
      [-0.32, 0.55, -0.28, 0.95],
      [0.32, 0.85, 0.25, 1.55],
    ].forEach(([px, py, pz, ph]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, ph, 12), postMat);
      post.position.set(px, py, pz);
      post.castShadow = true;
      addHullOutline(post, 1.07);
      tower.add(post);
    });

    // 猫窝小房子
    const cubby = createToonBox(0.66, 0.54, 0.62, 0xfbd450);
    cubby.position.set(-0.22, 0.95, -0.2);
    const hole = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 16),
      createToonMaterial(0x4a3c1e)
    );
    hole.position.set(-0.22, 0.92, 0.12);
    tower.add(cubby, hole);

    // 顶层观景猫窝台
    const topPerch = createToonBox(0.68, 0.1, 0.64, 0x88c083);
    topPerch.position.set(0.3, 1.66, 0.22);
    tower.add(topPerch);

    // 垂吊晃动小毛球
    this.danglingToy = new THREE.Group();
    this.danglingToy.position.set(0.05, 1.62, 0.42);
    const string = createToonBox(0.015, 0.28, 0.015, 0x6e5a28, { edges: false });
    string.position.y = -0.14;
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      createToonMaterial(0xff9b71)
    );
    ball.position.y = -0.3;
    addHullOutline(ball, 1.08);
    this.danglingToy.add(string, ball);
    tower.add(this.danglingToy);

    this._addCollider(1.78, 3.12, 1.18, 2.52);

    this._registerInteractable({
      id: 'cat-tree',
      label: '逗一逗猫爬架毛绒球',
      object: tower,
      position: new THREE.Vector3(1.8, 1.0, 1.5),
      radius: 2.0,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showToast('🧶', '毛绒球晃来晃去，床上的干脆面盯得眼睛都直了！');
      },
    });
  }

  /**
   * 南部：小鱼干猫碗与猫粮罐
   */
  _buildCatFoodStation() {
    const station = new THREE.Group();
    station.position.set(0.15, 0, 2.48);
    this.group.add(station);

    const mat = createToonBox(1.15, 0.025, 0.58, 0x88c083);
    mat.position.y = 0.012;
    station.add(mat);

    // 两个卡通猫碗
    [-0.28, 0.24].forEach((bx, idx) => {
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.12, 16),
        createToonMaterial(idx === 0 ? 0xfbd450 : 0xfff5d6)
      );
      bowl.position.set(bx, 0.07, 0);
      addHullOutline(bowl, 1.06);
      station.add(bowl);
    });

    // 猫粮小堆
    this.kibblePile = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.09, 10),
      createToonMaterial(0x7c5f3d)
    );
    this.kibblePile.position.set(-0.28, 0.15, 0);
    station.add(this.kibblePile);

    // 旁边浅水碗水面
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(0.15, 16),
      createToonMaterial(0x9bd7f7)
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0.24, 0.12, 0);
    station.add(water);

    this._addCollider(-0.5, 0.8, 2.1, 2.85);

    this._registerInteractable({
      id: 'cat-food-bowl',
      label: '给干脆面添满酥脆猫粮',
      object: station,
      position: new THREE.Vector3(0.15, 0.4, 2.15),
      radius: 1.9,
      onInteract: () => {
        if (this.kibblePile) {
          this.kibblePile.scale.set(1.25, 1.35, 1.25);
        }
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast('🐟', '哗啦啦~ 猫碗装满冻干猫粮啦！干脆面开心奖励 +1 金币~');
      },
    });
  }

  /**
   * 东墙海景沙滩窗台（可通往 202 沙滩海景阳台）与顶部暖光吸顶灯
   */
  _buildSunnyWindowAndCeilingLamp() {
    const x = 3.4;
    const beachWindowGroup = new THREE.Group();
    this.group.add(beachWindowGroup);

    const skyTex = createBeachWindowTexture();
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.8), this.windowSkyMat);
    sky.rotation.y = -Math.PI / 2;
    sky.position.set(x + 0.4, 1.8, -0.2);
    beachWindowGroup.add(sky);

    // 窗框与窗台
    const sill = createToonBox(0.32, 0.1, 2.15, 0x876e38);
    sill.position.set(x - 0.1, 1.04, -0.2);
    const barV = createToonBox(0.09, 1.52, 0.08, 0xfff8e6);
    barV.position.set(x, 1.8, -0.2);
    const barH = createToonBox(0.06, 0.08, 2.0, 0xfff8e6);
    barH.position.set(x, 1.8, -0.2);
    beachWindowGroup.add(sill, barV, barH);

    // 窗台下方海景沙滩脚垫（提示可步入沙滩阳台）
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#d7f2fb';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#2d4c5c';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏖️ 沙滩海景窗台', w / 2, h / 2);
    });
    const beachMat = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.025, 0.66),
      createToonMaterial(0xffffff, { map: matTex })
    );
    beachMat.position.set(x - 0.56, 0.014, 0.08);
    beachMat.rotation.y = -Math.PI / 2;
    beachMat.receiveShadow = true;
    addCartoonEdges(beachMat);
    beachWindowGroup.add(beachMat);

    this._registerInteractable({
      id: 'room202-beach-window',
      label: '推开沙滩窗台走上 202 沙滩海景阳台',
      object: beachWindowGroup,
      position: new THREE.Vector3(2.6, 1.35, 0.05),
      radius: 2.3,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏖️', '推开 202 沙滩窗台，迎面是金色沙滩与碧蓝海浪...');
        setTimeout(() => {
          this.context.enterZone('balcony202', 'fromRoom');
        }, 300);
      },
    });

    // 窗台小猫草盆栽
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.08, 0.16, 10),
      createToonMaterial(0xd68557)
    );
    pot.position.set(x - 0.1, 1.16, -0.75);
    const grass = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.14, 0),
      createToonMaterial(0x88c083)
    );
    grass.position.set(x - 0.1, 1.3, -0.75);
    addHullOutline(grass, 1.07);
    this.group.add(pot, grass);

    // 暖光顶灯
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 16, 12),
      createToonMaterial(0xfff8d6, { emissive: 0xffdc82, emissiveIntensity: 0.85 })
    );
    dome.scale.set(1.2, 0.45, 1.2);
    dome.position.set(0, 3.28, 0);
    addHullOutline(dome, 1.05);
    this.group.add(dome);

    this.roomLight = new THREE.PointLight(0xffe5b8, 1.85, 11.5, 1.4);
    this.roomLight.position.set(0, 2.9, 0);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x223052);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xffb48a);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.3 : mode === 'dusk' ? 2.0 : 1.7;
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    // 干脆面悠闲摇尾巴 + 被撸时 Q 弹开心动画
    if (this.catTail) {
      this.catTail.rotation.y = Math.sin(elapsed * 2.4) * 0.35;
    }
    if (this.catGroup && this.catBounce > 0.001) {
      this.catBounce = Math.max(0, this.catBounce - dt * 2.4);
      const s = Math.sin(this.catBounce * Math.PI * 3) * 0.16 * this.catBounce;
      this.catGroup.scale.set(1 + s, 1 - s * 1.1, 1 + s);
      this.catGroup.position.y = 0.6 + Math.abs(s) * 0.3;
    }

    // 街机上方金币自转浮动
    if (this.arcadeBeacon) {
      this.arcadeBeacon.rotation.y = elapsed * 2.5;
      this.arcadeBeacon.position.y = 2.48 + Math.sin(elapsed * 3.4) * 0.1;
    }

    // 猫爬架小毛球随风摇晃
    if (this.danglingToy) {
      this.danglingToy.rotation.z = Math.sin(elapsed * 2.2) * 0.22;
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
  }
}
