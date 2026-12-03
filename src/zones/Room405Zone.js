import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createHallwayTileTexture,
  createWallpaperTexture,
  createMilkFrogModel,
} from '../utils/toonFactory.js';

/**
 * 区域 24：405 保洁办公室
 * - 房间正中央：🐸 经典奶蛙保洁主管（圆润奶蛋黄梨形身躯 + 奶油肚皮 + 豆绿大眼 + 橄榄棕小手脚）
 * - 四周环绕：6 只严格按上传原图雕塑的 3D 🍊「橘子保洁员」（头顶带绿蒂小橘子 + 鹅黄大头小尖耳 + 宽胖暖橘大嘴鼻 + 蓝眼圈大黑眼 + 橘色短裤）
 * - 配套：保洁主管办公桌、每日排班白板、橘子保洁员档案挂画、泡泡拖把桶与「小心地滑」警示牌
 */
export default class Room405Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room405Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.72, maxX: 3.72, minZ: -3.12, maxZ: 3.12 };

    // 405 在 4F 走廊西侧，因此房门位于东墙 (+X)，进门面朝西 (-X) 正对房间中央奶蛙
    this.spawnPoints = {
      default: { position: new THREE.Vector3(2.85, 0, 0.25), yaw: -Math.PI / 2 },
      fromHallway: { position: new THREE.Vector3(2.85, 0, 0.25), yaw: -Math.PI / 2 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;
    this.windowSkyMat = null;
    this.ceilingLight = null;

    this.centerFrog = null;
    this.centerFrogBounce = 0;
    this.cleaners = []; // { group, orangeTop, baseY, phase, bounce }
    this.soapBubbles = [];
    this.cleanPartyTimer = 0;
    this.frogGreeted = false;
    this.cleanCooldown = 0;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorTo4F();
    this._buildWestSunnyWindow();
    this._buildCenterRugAndMilkFrog();
    this._buildOrangeCleanersRing();
    this._buildOfficeDeskAndBoards();
    this._buildCleaningSupplyCorner();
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
   * 雕塑 1 只高还原度 3D 🍊「橘子保洁员」（头顶小橘子 + 鹅黄大脸小尖耳 + 暖橘宽嘴 + 蓝眼圈 + 橘色短裤）
   */
  _createOrangeCleaner(scale = 1.0) {
    const g = new THREE.Group();
    g.scale.setScalar(scale);

    const yellowMat = createToonMaterial(0xffea5e);
    const snoutMat = createToonMaterial(0xff9c1a);
    const orangeFruitMat = createToonMaterial(0xff9f14);
    const stemMat = createToonMaterial(0x78b83a);
    const shortsMat = createToonMaterial(0xe88135);
    const whiteMat = createToonMaterial(0xffffff);
    const irisBlueMat = createToonMaterial(0x5b9ce6);
    const pupilMat = createToonMaterial(0x161412);

    // 1. 双脚与橘色短裤
    [-0.145, 0.145].forEach((fx) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.095, 0.14, 12), yellowMat);
      foot.position.set(fx, 0.07, 0.02);
      addHullOutline(foot, 1.06);

      const pantLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.18, 14), shortsMat);
      pantLeg.position.set(fx, 0.21, 0);
      addHullOutline(pantLeg, 1.05);
      g.add(foot, pantLeg);
    });

    const shortsWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.22, 20), shortsMat);
    shortsWaist.scale.set(1.06, 1.0, 0.88);
    shortsWaist.position.set(0, 0.35, 0);
    shortsWaist.castShadow = true;
    addHullOutline(shortsWaist, 1.045);
    g.add(shortsWaist);

    // 2. 鹅黄圆润上身 + 自然垂放小短臂
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.36, 20), yellowMat);
    torso.scale.set(1.06, 1.0, 0.88);
    torso.position.set(0, 0.62, 0);
    torso.castShadow = true;
    addHullOutline(torso, 1.045);
    g.add(torso);

    [-1, 1].forEach((side) => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.22, 6, 10), yellowMat);
      arm.position.set(side * 0.35, 0.56, 0.02);
      arm.rotation.z = side * -0.14;
      arm.castShadow = true;
      addHullOutline(arm, 1.06);
      g.add(arm);
    });

    // 3. 标志性宽大鹅黄头部 + 两侧翘起小尖耳
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 18), yellowMat);
    head.scale.set(1.16, 0.96, 0.92);
    head.position.set(0, 1.08, 0);
    head.castShadow = true;
    addHullOutline(head, 1.04);
    g.add(head);

    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 10), yellowMat);
      ear.scale.set(1.0, 1.0, 0.58);
      ear.position.set(side * 0.36, 1.35, -0.02);
      ear.rotation.z = side * -0.78;
      addHullOutline(ear, 1.07);
      g.add(ear);
    });

    // 4. 宽胖暖橘色大嘴鼻 + 细弯微笑弧线
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 16), snoutMat);
    snout.scale.set(1.36, 0.72, 0.66);
    snout.position.set(0, 0.98, 0.23);
    g.add(snout);

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.115, 0.009, 6, 16, Math.PI * 0.62),
      createToonMaterial(0x3a2510)
    );
    smile.position.set(0, 0.955, 0.415);
    smile.rotation.z = Math.PI + Math.PI * 0.19;
    smile.rotation.x = 0.18;
    g.add(smile);

    // 5. 清澈大眼（白眼白 + 天蓝虹膜 + 亮黑瞳仁 + 白色高光点）
    [-0.17, 0.17].forEach((ex) => {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), whiteMat);
      sclera.scale.set(1.04, 0.92, 0.48);
      sclera.position.set(ex, 1.24, 0.31);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), irisBlueMat);
      iris.scale.set(1.0, 0.96, 0.45);
      iris.position.set(ex, 1.24, 0.335);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), pupilMat);
      pupil.scale.set(1.0, 0.96, 0.45);
      pupil.position.set(ex, 1.24, 0.352);

      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), whiteMat);
      hl.position.set(ex - 0.015, 1.26, 0.368);

      g.add(sclera, iris, pupil, hl);
    });

    // 6. 头顶标志性圆润小橘子 + 绿色小果蒂
    const orangeTop = new THREE.Group();
    orangeTop.position.set(0, 1.49, 0.01);
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), orangeFruitMat);
    fruit.scale.set(1.12, 0.84, 1.12);
    fruit.castShadow = true;
    addHullOutline(fruit, 1.06);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.07, 8), stemMat);
    stem.position.set(0, 0.11, 0);
    stem.rotation.z = -0.15;
    orangeTop.add(fruit, stem);
    g.add(orangeTop);

    return { group: g, orangeTop };
  }

  _buildRoomShell() {
    const W = 8.4;
    const D = 7.2;
    const H = 3.5;

    // 洁净明亮的水磨石地砖（一尘不染的保洁办公室质感）
    const floorTex = createHallwayTileTexture();
    floorTex.repeat.set(4, 4);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 清爽气泡蓝 × 奶油白条纹壁纸
    const wallTex = createWallpaperTexture('#f4fbff', '#e2f2fc');
    wallTex.repeat.set(4, 1);
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, D), wallMat);
    rightWall.position.set(W / 2 + 0.12, H / 2, 0);
    rightWall.receiveShadow = true;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.48, H, 0.24), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.12);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.48, H, 0.24), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.12);
    southWall.receiveShadow = true;

    // 西墙（带采光大窗洞口 z = -1.2 ~ +1.2, y = 1.0 ~ 2.55）
    const westBot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.0, D), wallMat);
    westBot.position.set(-W / 2 - 0.12, 0.5, 0);
    const westTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, H - 2.55, D), wallMat);
    westTop.position.set(-W / 2 - 0.12, 2.55 + (H - 2.55) / 2, 0);
    const westNorth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.55, 2.4), wallMat);
    westNorth.position.set(-W / 2 - 0.12, 1.775, -2.4);
    const westSouth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.55, 2.4), wallMat);
    westSouth.position.set(-W / 2 - 0.12, 1.775, 2.4);

    this.group.add(rightWall, northWall, southWall, westBot, westTop, westNorth, westSouth);

    // 清爽海蓝踢脚线
    const bbColor = 0x7cb0d8;
    const bbN = createToonBox(W, 0.16, 0.06, bbColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.08, -D / 2 + 0.03);
    const bbS = createToonBox(W, 0.16, 0.06, bbColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.08, D / 2 - 0.03);
    const bbE = createToonBox(0.06, 0.16, D - 0.12, bbColor, { edges: false, castShadow: false });
    bbE.position.set(W / 2 - 0.03, 0.08, 0);
    this.group.add(bbN, bbS, bbE);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfbfdff)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);

    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.52, 0.14, 18),
      createToonMaterial(0xfff7dc, { emissive: 0xffe094, emissiveIntensity: 0.88 })
    );
    lampShade.position.set(0, H - 0.1, 0);
    addHullOutline(lampShade, 1.05);
    this.group.add(lampShade);

    this.ceilingLight = new THREE.PointLight(0xfff5e2, 1.9, 13.5, 1.4);
    this.ceilingLight.position.set(0, H - 0.5, 0);
    this.group.add(this.ceilingLight);
  }

  /**
   * 东墙出口门（返回 4F 走廊）
   */
  _buildExitDoorTo4F() {
    const z = 0.25;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(4.16, 0, z);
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
      new THREE.MeshBasicMaterial({ color: 0xe6f1fc })
    );
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.02, 1.13, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(-0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.14, 0xbfe2f8);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xf2f9ff);
    inset.position.set(-0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(-0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#dff1fc';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4a3c1e';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#2d465c';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 出门去 4F 走廊', w / 2, h / 2);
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
      id: 'exit-405-to-hallway',
      label: '返回 4F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(3.35, 1.2, z),
      radius: 2.2,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏢', '走出 405 保洁办公室，回到 4F 走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway4F', 'fromRoom405');
        }, 300);
      },
    });
  }

  _buildWestSunnyWindow() {
    const winGroup = new THREE.Group();
    winGroup.position.set(-4.18, 1.775, 0);
    this.group.add(winGroup);

    const skyTex = createCanvasTexture(512, 320, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#62bbf5');
      g.addColorStop(0.68, '#cbeeff');
      g.addColorStop(1, '#dff4d6');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(135, 110, 38, 0, Math.PI * 2);
      ctx.arc(178, 102, 46, 0, Math.PI * 2);
      ctx.arc(220, 114, 34, 0, Math.PI * 2);
      ctx.fill();
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.65), this.windowSkyMat);
    sky.rotation.y = Math.PI / 2;
    sky.position.set(-0.28, 0, 0);
    winGroup.add(sky);

    const sill = createToonBox(0.28, 0.1, 2.54, 0xfffaf0);
    sill.position.set(0.04, -0.78, 0);
    const topF = createToonBox(0.24, 0.1, 2.54, 0xfffaf0);
    topF.position.set(0.02, 0.78, 0);
    const midBar = createToonBox(0.08, 1.5, 0.08, 0xfffaf0);
    winGroup.add(sill, topF, midBar);
  }

  /**
   * 房间正中央：干净圆地毯 + 🐸 奶蛙保洁主管（站在正中迎接访客，四周留出宽敞环绕走道）
   */
  _buildCenterRugAndMilkFrog() {
    const rugTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.47, 0, Math.PI * 2);
      ctx.fillStyle = '#e0f4ff';
      ctx.fill();
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#7bbce8';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = '#fff9df';
      ctx.fill();
    });
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.95, 36),
      createToonMaterial(0xffffff, { map: rugTex, transparent: true })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.015, 0);
    rug.receiveShadow = true;
    this.group.add(rug);

    // 🐸 复用 303 同款精雕奶蛙作为保洁主管（立于房间正中央 (0, 0, 0)，面向东门迎接访客）
    const frogModel = createMilkFrogModel({
      x: 0,
      y: 0,
      z: 0,
      yaw: Math.PI / 2,
      scale: 1.24,
      hasSprout: false,
    });
    this.group.add(frogModel.root);
    this.centerFrog = frogModel.pivot;
    this.centerFrogArms = [frogModel.leftArm, frogModel.rightArm];

    this._addCollider(-0.48, 0.48, -0.48, 0.48);

    this._registerInteractable({
      id: 'room405-center-frog',
      label: '🐸 和中央「奶蛙保洁主管」打招呼',
      object: frogModel.root,
      position: new THREE.Vector3(0, 1.0, 0),
      radius: 2.15,
      onInteract: () => {
        this.centerFrogBounce = 1.0;
        this.context.soundFX.playChime();
        if (this.context.vibrate) this.context.vibrate.short('light');
        if (!this.frogGreeted) {
          this.frogGreeted = true;
          if (typeof this.context.addCoins === 'function') this.context.addCoins(2);
          this.context.showToast(
            '🐸',
            '奶蛙保洁主管拍拍胸脯：「整个奶蛙小区亮晶晶全靠我们！奖励你文明卫生金币 +2🪙！」',
            3200
          );
        } else {
          this.context.showToast('🐸', '奶蛙主管：「橘子保洁团随时待命！去南边摇一摇拖把桶就能召唤全员大扫除~」');
        }
      },
    });
  }

  /**
   * 四周环绕布置 6 只 3D 🍊 橘子保洁员（全部面朝中央奶蛙，四周通道宽敞不堵路）
   */
  _buildOrangeCleanersRing() {
    const faceCenter = (wx, wz) => Math.atan2(-wx, -wz);
    const specs = [
      {
        id: 'cleaner-captain',
        name: '橘子保洁队长',
        x: -2.45,
        z: -1.95,
        scale: 1.0,
        interactive: true,
        line: '🍊 橘子保洁队长稳住头顶小橘子：「地板擦得能照镜子啦，走路小心滑倒哦~」',
      },
      { x: -3.05, z: 0.25, scale: 0.86 }, // 西窗旁擦窗员
      { x: -2.4, z: 2.25, scale: 0.88 }, // 西南角拖地员
      { x: 2.3, z: -2.05, scale: 0.86 }, // 东北角值班员
      { x: 2.35, z: 2.2, scale: 0.86 }, // 东南角补给员
      { x: -1.05, z: 2.55, scale: 0.64 }, // 南侧迷你橘子实习生
    ];

    specs.forEach((sp, idx) => {
      const c = this._createOrangeCleaner(sp.scale);
      c.group.position.set(sp.x, 0, sp.z);
      c.group.rotation.y = faceCenter(sp.x, sp.z);
      this.group.add(c.group);

      const entry = {
        group: c.group,
        orangeTop: c.orangeTop,
        baseY: 0,
        phase: idx * 1.15 + 0.4,
        bounce: 0,
      };
      this.cleaners.push(entry);

      const half = 0.36 * sp.scale;
      this._addCollider(sp.x - half, sp.x + half, sp.z - half, sp.z + half);

      if (sp.interactive) {
        this._registerInteractable({
          id: sp.id,
          label: `🍊 和「${sp.name}」互动`,
          object: c.group,
          position: new THREE.Vector3(sp.x, 0.9, sp.z),
          radius: 2.2,
          onInteract: () => {
            entry.bounce = 1.0;
            this.context.soundFX.playPop();
            if (this.context.vibrate) this.context.vibrate.short('light');
            this.context.showToast('🍊', sp.line, 2800);
          },
        });
      }
    });
  }

  /**
   * 北墙：保洁办公桌、排班白板 & 橘子保洁员官方档案照
   */
  _buildOfficeDeskAndBoards() {
    // 1. 北侧保洁办公桌
    const desk = new THREE.Group();
    desk.position.set(0, 0, -2.85);
    this.group.add(desk);

    const top = createToonBox(2.05, 0.09, 0.85, 0xf2f7fc);
    top.position.y = 0.82;
    const legL = createToonBox(0.42, 0.78, 0.72, 0xa8d4f0);
    legL.position.set(-0.72, 0.39, 0);
    const legR = createToonBox(0.42, 0.78, 0.72, 0xa8d4f0);
    legR.position.set(0.72, 0.39, 0);
    desk.add(top, legL, legR);

    const signTex = createCanvasTexture(320, 96, (ctx, w, h) => {
      ctx.fillStyle = '#2c5578';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbd450';
      ctx.lineWidth = 6;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🧹 405 保洁办公室', w / 2, h / 2);
    });
    const nameplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.2, 0.07),
      createToonMaterial(0xffffff, { map: signTex })
    );
    nameplate.position.set(0, 0.96, 0.32);
    nameplate.rotation.x = -0.18;
    addCartoonEdges(nameplate);
    desk.add(nameplate);

    // 桌上两瓶蓝色/柠檬清洁喷雾
    [-0.55, 0.55].forEach((bx, i) => {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.068, 0.22, 12),
        createToonMaterial(i === 0 ? 0x6ec8ff : 0xffd24c)
      );
      bottle.position.set(bx, 0.98, 0);
      addHullOutline(bottle, 1.07);
      desk.add(bottle);
    });

    this._addCollider(-1.12, 1.12, -3.45, -2.35);

    // 2. 北墙左侧：📋 保洁排班白板
    const wbGroup = new THREE.Group();
    wbGroup.position.set(-2.4, 2.02, -3.55);
    const wbFrame = createToonBox(1.56, 1.06, 0.06, 0x7b6430);
    const wbTex = createCanvasTexture(384, 256, (ctx, w, h) => {
      ctx.fillStyle = '#fffef8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#5da4de';
      ctx.fillRect(0, 0, w, 46);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🧹 405 保洁今日排班表', w / 2, 31);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#2d3f4f';
      ctx.font = 'bold 19px sans-serif';
      [
        '1F 大厅：拖地打蜡 & 擦亮贩卖机 ✨',
        'B1 赛道：清扫卡丁车漂移胎印 🏎️',
        '406 房间：超强力吸走全屋猫毛 🐱',
        '今日洁净度评分：100 分（满分）🍊',
      ].forEach((line, idx) => {
        ctx.fillText(line, 20, 88 + idx * 42);
      });
    });
    const wbFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.44, 0.94),
      new THREE.MeshBasicMaterial({ map: wbTex })
    );
    wbFace.position.z = 0.036;
    wbGroup.add(wbFrame, wbFace);
    this.group.add(wbGroup);

    // 3. 北墙右侧：🍊 橘子保洁员官方高清档案照
    const posterGroup = new THREE.Group();
    posterGroup.position.set(2.35, 2.02, -3.55);
    const pFrame = createToonBox(0.96, 1.18, 0.06, 0x7b6430);
    const pMat = createToonBox(0.86, 1.08, 0.02, 0xfffcf5, { edges: false, castShadow: false });
    pMat.position.z = 0.034;

    const loader = new THREE.TextureLoader();
    const tex = loader.load('./posters/orange-cleaner-405.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 1.02),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    art.position.z = 0.048;
    posterGroup.add(pFrame, pMat, art);
    this.group.add(posterGroup);

    this._registerInteractable({
      id: 'poster-405-cleaner',
      label: '🖼️ 放大查看「🍊 橘子保洁员」标准照',
      object: posterGroup,
      position: new THREE.Vector3(2.35, 1.85, -2.85),
      radius: 2.35,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showModal(
          '🍊 405 保洁办公室 · 明星保洁员档案照',
          `<div style="text-align:center"><img src="./posters/orange-cleaner-405.jpg" alt="橘子保洁员" style="max-width:100%;max-height:60vh;border-radius:14px;border:3px solid #4a3c1e;display:block;margin:0 auto;" /></div>`
        );
      },
    });
  }

  /**
   * 南侧：🪣 泡泡拖把桶、扫把架与「⚠️ 小心地滑」警示牌（点击触发全员大扫除狂欢）
   */
  _buildCleaningSupplyCorner() {
    const corner = new THREE.Group();
    corner.position.set(0.65, 0, 2.85);
    this.group.add(corner);

    // 亮黄色大拖把水桶 + 肥皂泡泡
    const bucket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.22, 0.44, 16),
      createToonMaterial(0xfbd450)
    );
    bucket.position.set(-0.4, 0.22, 0);
    bucket.castShadow = true;
    addCartoonEdges(bucket);

    const water = new THREE.Mesh(
      new THREE.CircleGeometry(0.25, 16),
      createToonMaterial(0x9be6ff)
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(-0.4, 0.41, 0);

    // 靠在桶里的拖把杆
    const mopStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.35, 8),
      createToonMaterial(0xd6a662)
    );
    mopStick.position.set(-0.32, 0.78, -0.05);
    mopStick.rotation.z = -0.18;

    // 漂浮肥皂小泡泡
    const bubbleMat = new THREE.MeshToonMaterial({
      color: 0xdff8ff,
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < 6; i += 1) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.045 + (i % 3) * 0.018, 10, 8), bubbleMat);
      b.position.set(-0.4 + Math.cos(i * 1.1) * 0.18, 0.55 + i * 0.14, Math.sin(i * 1.1) * 0.15);
      b.userData = { baseX: b.position.x, baseZ: b.position.z, phase: i * 1.1 };
      corner.add(b);
      this.soapBubbles.push(b);
    }

    // 经典黄色「⚠️ 小心地滑」A 字牌
    const signGroup = new THREE.Group();
    signGroup.position.set(0.42, 0, 0.05);
    const wetTex = createCanvasTexture(128, 192, (ctx, w, h) => {
      ctx.fillStyle = '#fbd450';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4a3c1e';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#d94c3d';
      ctx.font = 'bold 46px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠️', w / 2, 74);
      ctx.fillStyle = '#3a2f17';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('小心地滑', w / 2, 140);
    });
    const signFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.62, 0.04),
      createToonMaterial(0xffffff, { map: wetTex })
    );
    signFront.position.set(0, 0.3, -0.09);
    signFront.rotation.x = 0.24;
    addCartoonEdges(signFront);
    const signBack = createToonBox(0.36, 0.62, 0.04, 0xfbd450);
    signBack.position.set(0, 0.3, 0.09);
    signBack.rotation.x = -0.24;
    signGroup.add(signFront, signBack);

    corner.add(bucket, water, mopStick, signGroup);

    this._addCollider(-0.1, 1.4, 2.35, 3.35);

    this._registerInteractable({
      id: 'room405-mop-bucket',
      label: '🫧 启动 405「泡泡大扫除狂欢」（全员欢呼！）',
      object: corner,
      position: new THREE.Vector3(0.65, 0.85, 2.15),
      radius: 2.25,
      onInteract: () => {
        this.cleanPartyTimer = 3.2;
        this.centerFrogBounce = 1.0;
        this.cleaners.forEach((c) => {
          c.bounce = 1.0;
        });
        this.context.soundFX.playChime();
        if (this.context.vibrate) this.context.vibrate.short('medium');
        if (this.cleanCooldown <= 0) {
          this.cleanCooldown = 14;
          if (typeof this.context.addCoins === 'function') this.context.addCoins(2);
          this.context.showToast(
            '🫧',
            '泡泡大扫除启动！奶蛙主管领衔，6 只橘子保洁员顶着小橘子齐声欢呼！+2🪙',
            3200
          );
        } else {
          this.context.showToast('🫧', '满屋飘起香喷喷的橘子肥皂泡泡，地板闪闪发光！', 2500);
        }
      },
    });
  }

  applyTimeOfDay(mode) {
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x223052);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xffb48a);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
    if (this.ceilingLight) {
      this.ceilingLight.intensity = mode === 'night' ? 2.25 : mode === 'dusk' ? 1.95 : 1.85;
    }
  }

  update(dt, elapsed) {
    if (this.cleanCooldown > 0) this.cleanCooldown = Math.max(0, this.cleanCooldown - dt);
    if (this.cleanPartyTimer > 0) this.cleanPartyTimer = Math.max(0, this.cleanPartyTimer - dt);

    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    const partyBoost = this.cleanPartyTimer > 0 ? 1.0 : 0.0;

    // 中央奶蛙主管呼吸与开心蹦跳
    if (this.centerFrog) {
      if (this.centerFrogBounce > 0.001) {
        this.centerFrogBounce = Math.max(0, this.centerFrogBounce - dt * 2.0);
      }
      const hopAmp = Math.max(this.centerFrogBounce, partyBoost * 0.7);
      if (hopAmp > 0.01) {
        const hop = Math.abs(Math.sin(elapsed * 7.5)) * 0.22 * hopAmp;
        this.centerFrog.position.y = hop;
      } else {
        const b = 1 + Math.sin(elapsed * 2.5) * 0.02;
        this.centerFrog.position.y = 0;
        this.centerFrog.scale.set(b, 1 / b, b);
      }
    }

    // 6 只橘子保洁员：稳稳顶着小橘子微微晃动 + 狂欢蹦跳
    this.cleaners.forEach((c) => {
      if (c.bounce > 0.001) {
        c.bounce = Math.max(0, c.bounce - dt * 1.9);
      }
      const amp = Math.max(c.bounce, partyBoost * 0.75);
      if (amp > 0.01) {
        c.group.position.y = c.baseY + Math.abs(Math.sin(elapsed * 8.2 + c.phase)) * 0.2 * amp;
        c.orangeTop.position.y = 1.49 + Math.abs(Math.sin(elapsed * 8.2 + c.phase - 0.35)) * 0.08 * amp;
      } else {
        c.group.position.y = c.baseY + Math.abs(Math.sin(elapsed * 2.4 + c.phase)) * 0.02;
        c.orangeTop.position.y = 1.49 + Math.sin(elapsed * 3.0 + c.phase) * 0.012;
      }
    });

    // 拖把桶肥皂泡泡缓缓上升
    this.soapBubbles.forEach((b) => {
      const cycle = (elapsed * (partyBoost > 0 ? 1.4 : 0.55) + b.userData.phase) % 2.4;
      const frac = cycle / 2.4;
      b.position.y = 0.45 + frac * 1.15;
      b.position.x = b.userData.baseX + Math.sin(elapsed * 2.2 + b.userData.phase) * 0.08;
      b.scale.setScalar(0.65 + Math.sin(frac * Math.PI) * 0.55);
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.cleaners = [];
    this.soapBubbles = [];
  }
}
