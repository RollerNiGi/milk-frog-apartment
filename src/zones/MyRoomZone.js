import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createWoodFloorTexture,
  createWallpaperTexture,
  createFrogRugTexture,
} from '../utils/toonFactory.js';

const WALL_THEMES = {
  yellow: { primary: '#fff4c8', stripe: '#fce69e', label: '奶蛋黄' },
  oat: { primary: '#f5e4bc', stripe: '#ebd4a2', label: '奶油麦色' },
  sage: { primary: '#dff0da', stripe: '#cce5c5', label: '豆绿眼眸' },
  amber: { primary: '#ffe3a8', stripe: '#fad27d', label: '暖阳金黄' },
};

/**
 * 区域 2：201 我的房间（可互动家具、装扮墙纸与地毯、连通走廊与阳台）
 */
export default class MyRoomZone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'MyRoomZone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.22, maxX: 3.22, minZ: -2.82, maxZ: 2.82 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(2.45, 0, 1.55), yaw: -Math.PI * 0.65 },
      fromHallway: { position: new THREE.Vector3(2.45, 0, 1.55), yaw: -Math.PI * 0.65 },
      fromBalcony: { position: new THREE.Vector3(0.25, 0, -2.18), yaw: 0 },
    };

    this.wallMeshes = [];
    this.rugMesh = null;
    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;
    this.balconyDoorPanel = null;
    this.balconyDoorTargetX = -0.58;

    this.ceilingLight = null;
    this.ceilingBulbMat = null;
    this.ceilingLightOn = true;

    this.deskLight = null;
    this.deskBulbMat = null;
    this.deskLightOn = true;

    this.floorLampLight = null;
    this.floorLampShadeMat = null;
    this.floorLampOn = true;

    this.plushieGroup = null;
    this.plushieBounce = 0;

    this.pcScreenMesh = null;
    this.pcMode = 0;

    this.vinylDisc = null;
    this.musicPlaying = false;

    this.steamPuffs = [];
    this.clockHourHand = null;
    this.clockMinHand = null;
    this.clockSecHand = null;
    this.balconySkyMat = null;

    this.rewardJarGroup = null;
    this.rewardJarBeacon = null;
    this.rewardJarBounce = 0;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorToHallway();
    this._buildBalconySlidingDoor();
    this._buildFrogRug();
    this._buildCozyBed();
    this._buildStudyDesk();
    this._buildSofaAndTeaTable();
    this._buildAuthorRewardJarStand();
    this._buildBookshelfAndWardrobe();
    this._buildFloorLampAndCeilingLight();
    this._buildWallDecorAndClock();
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
    const W = 7.2;
    const D = 6.4;
    const H = 3.4;

    // 温暖原木地板（麦金色）
    const woodTex = createWoodFloorTexture('#e8c682', '#b98f46');
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: woodTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 墙纸材质（默认奶蛋黄，可通过装扮面板实时切换）
    const savedWall = this.context.roomState?.wall || 'yellow';
    const theme = WALL_THEMES[savedWall] || WALL_THEMES.yellow;
    const wallTex = createWallpaperTexture(theme.primary, theme.stripe);
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    // 左墙 (x = -W/2，长度精确对齐 D 避免墙角交错闪烁)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    leftWall.position.set(-W / 2 - 0.11, H / 2, 0);
    leftWall.receiveShadow = true;
    this.group.add(leftWall);
    this.wallMeshes.push(leftWall);

    // 右墙 (x = +W/2)
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    rightWall.position.set(W / 2 + 0.11, H / 2, 0);
    rightWall.receiveShadow = true;
    this.group.add(rightWall);
    this.wallMeshes.push(rightWall);

    // 南墙 (z = +D/2，包住左右墙端面)
    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.11);
    southWall.receiveShadow = true;
    this.group.add(southWall);
    this.wallMeshes.push(southWall);

    // 北墙（中间留出阳台推拉门洞口 x = -0.95 到 +1.45, y = 0 到 2.45，严格分段零共面重叠）
    const northLeft = new THREE.Mesh(new THREE.BoxGeometry(2.87, H, 0.22), wallMat);
    northLeft.position.set(-2.385, H / 2, -D / 2 - 0.11);
    northLeft.receiveShadow = true;
    const northRight = new THREE.Mesh(new THREE.BoxGeometry(2.37, H, 0.22), wallMat);
    northRight.position.set(2.635, H / 2, -D / 2 - 0.11);
    northRight.receiveShadow = true;
    const northTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, H - 2.45, 0.22), wallMat);
    northTop.position.set(0.25, 2.45 + (H - 2.45) / 2, -D / 2 - 0.11);
    northTop.receiveShadow = true;
    this.group.add(northLeft, northRight, northTop);
    this.wallMeshes.push(northLeft, northRight, northTop);

    // 橄榄棕木质踢脚线（南墙段内缩避让左右墙踢脚线转角，零重叠）
    const baseColor = 0x7b6430;
    const bbL = createToonBox(0.06, 0.16, D, baseColor, { edges: false, castShadow: false });
    bbL.position.set(-W / 2 + 0.03, 0.08, 0);
    const bbR = createToonBox(0.06, 0.16, D, baseColor, { edges: false, castShadow: false });
    bbR.position.set(W / 2 - 0.03, 0.08, 0);
    const bbS = createToonBox(W - 0.12, 0.16, 0.06, baseColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.08, D / 2 - 0.03);
    this.group.add(bbL, bbR, bbS);

    // 天花板（单面朝下）
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffcf5)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 实时切换墙纸主题
   */
  setWallTheme(key) {
    const theme = WALL_THEMES[key];
    if (!theme) return;
    const newTex = createWallpaperTexture(theme.primary, theme.stripe);
    const mat = this.wallMeshes[0]?.material;
    if (mat) {
      if (mat.map) mat.map.dispose();
      mat.map = newTex;
      mat.needsUpdate = true;
    }
    this.context.soundFX.playPop();
    this.context.showToast('🎨', `房间墙纸已更换为【${theme.label}】！`);
  }

  /**
   * 实时切换奶蛙地毯颜色
   */
  setRugTheme(key) {
    if (!this.rugMesh) return;
    const newTex = createFrogRugTexture(key);
    const mat = this.rugMesh.material;
    if (mat.map) mat.map.dispose();
    mat.map = newTex;
    mat.needsUpdate = true;
    const names = { yellow: '奶蛋黄', oat: '奶油麦色', sage: '豆绿眼眸' };
    this.context.soundFX.playPop();
    this.context.showToast('🧶', `地毯款式已切换为【${names[key] || key}】！`);
  }

  /**
   * 右墙回廊房门（返回公寓走廊）+ 墙壁主灯开关
   */
  _buildExitDoorToHallway() {
    const z = 1.55;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(3.56, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0x7b6430;
    const p1 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p1.position.set(0, 1.18, -0.64);
    const p2 = createToonBox(0.16, 2.36, 0.14, frameColor);
    p2.position.set(0, 1.18, 0.64);
    const top = createToonBox(0.2, 0.15, 1.44, frameColor);
    top.position.set(0, 2.34, 0);
    doorGroup.add(p1, p2, top);

    // 门后暖走廊亮色背板
    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 2.26),
      new THREE.MeshBasicMaterial({ color: 0xfff0be })
    );
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.02, 1.13, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(-0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.14, 0xfbd450);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xf2ddb0);
    inset.position.set(-0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0x6e5a28)
    );
    knob.position.set(-0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    // 室内脚垫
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
    mat.position.set(-0.62, 0.012, 0);
    mat.rotation.y = -Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'exit-to-hallway',
      label: '返回 2F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(2.85, 1.2, z),
      radius: 2.2,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏢', '打开房门，正在加载 2F 公寓走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway', 'fromRoom201');
        }, 300);
      },
    });

    // 门边灯光开关
    const swGroup = new THREE.Group();
    swGroup.position.set(3.56, 1.32, 0.62);
    const swPlate = createToonBox(0.06, 0.2, 0.14, 0xfff9ee);
    const swToggle = createToonBox(0.08, 0.07, 0.06, 0xffd25a);
    swToggle.position.set(-0.02, 0, 0);
    swGroup.add(swPlate, swToggle);
    this.group.add(swGroup);

    this._registerInteractable({
      id: 'wall-switch',
      label: '开关房间主顶灯',
      object: swGroup,
      position: new THREE.Vector3(3.15, 1.32, 0.62),
      radius: 1.75,
      onInteract: () => {
        this.ceilingLightOn = !this.ceilingLightOn;
        this._syncRoomLights();
        this.context.soundFX.playSwitch();
        this.context.showToast('💡', this.ceilingLightOn ? '已打开房间主顶灯~' : '已关闭房间主顶灯，氛围更柔和了~');
      },
    });
  }

  /**
   * 北墙阳光阳台推拉玻璃门（连通区域 3：BalconyZone）
   */
  _buildBalconySlidingDoor() {
    const group = new THREE.Group();
    group.position.set(0.25, 0, -3.18);
    this.group.add(group);

    // 窗外晴空背景预览
    const skyTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#6ec2f7');
      g.addColorStop(0.65, '#c4ebff');
      g.addColorStop(1, '#d7f3c8');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // 远处小白云
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(140, 140, 42, 0, Math.PI * 2);
      ctx.arc(185, 132, 50, 0, Math.PI * 2);
      ctx.arc(230, 145, 38, 0, Math.PI * 2);
      ctx.fill();
    });
    this.balconySkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.8), this.balconySkyMat);
    skyPlane.position.set(0, 1.3, -0.45);
    group.add(skyPlane);

    // 推拉门木框（橄榄棕，立柱止于横梁下方避免共面重叠）
    const topF = createToonBox(2.58, 0.14, 0.24, 0x7b6430);
    topF.position.set(0, 2.42, 0);
    const leftF = createToonBox(0.14, 2.35, 0.24, 0x7b6430);
    leftF.position.set(-1.22, 1.175, 0);
    const rightF = createToonBox(0.14, 2.35, 0.24, 0x7b6430);
    rightF.position.set(1.22, 1.175, 0);
    group.add(topF, leftF, rightF);

    // 固定右玻璃门（完整四边实木框 + 对称把手，与左推拉门双扇齐整）
    const glassMat = new THREE.MeshToonMaterial({
      color: 0xd9f5ff,
      transparent: true,
      opacity: 0.34,
    });
    const rightDoorPanel = new THREE.Group();
    rightDoorPanel.position.set(0.58, 0, -0.04);
    const rTop = createToonBox(1.18, 0.1, 0.07, 0xfff7e6);
    rTop.position.set(0, 2.3, 0);
    const rBot = createToonBox(1.18, 0.14, 0.07, 0xfff7e6);
    rBot.position.set(0, 0.08, 0);
    const rSide1 = createToonBox(0.08, 2.1, 0.07, 0xfff7e6);
    rSide1.position.set(-0.55, 1.2, 0);
    const rSide2 = createToonBox(0.08, 2.1, 0.07, 0xfff7e6);
    rSide2.position.set(0.55, 1.2, 0);
    const rGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 2.1), glassMat);
    rGlass.position.set(0, 1.18, 0);
    const rHandle = createToonBox(0.05, 0.32, 0.08, 0xffd25a);
    rHandle.position.set(-0.45, 1.12, 0.06);
    rightDoorPanel.add(rTop, rBot, rSide1, rSide2, rGlass, rHandle);
    group.add(rightDoorPanel);

    // 可滑动左玻璃门（边框四段严格拼接，无角落重叠）
    this.balconyDoorPanel = new THREE.Group();
    this.balconyDoorPanel.position.set(-0.58, 0, 0.04);
    const lTop = createToonBox(1.18, 0.1, 0.07, 0xfff7e6);
    lTop.position.set(0, 2.3, 0);
    const lBot = createToonBox(1.18, 0.14, 0.07, 0xfff7e6);
    lBot.position.set(0, 0.08, 0);
    const lSide1 = createToonBox(0.08, 2.1, 0.07, 0xfff7e6);
    lSide1.position.set(-0.55, 1.2, 0);
    const lSide2 = createToonBox(0.08, 2.1, 0.07, 0xfff7e6);
    lSide2.position.set(0.55, 1.2, 0);
    const lGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 2.1), glassMat);
    lGlass.position.set(0, 1.18, 0);
    const handle = createToonBox(0.05, 0.32, 0.08, 0xffd25a);
    handle.position.set(0.45, 1.12, 0.06);
    this.balconyDoorPanel.add(lTop, lBot, lSide1, lSide2, lGlass, handle);
    group.add(this.balconyDoorPanel);

    // 飘逸浅豆绿窗帘（呼应角色眼眸色）
    [-1.4, 1.4].forEach((cx) => {
      const curtain = createToonBox(0.42, 2.52, 0.14, 0xa8cfa3);
      curtain.position.set(cx, 1.35, 0.16);
      group.add(curtain);
    });

    this._registerInteractable({
      id: 'door-to-balcony',
      label: '推开玻璃门去阳光小阳台',
      object: group,
      position: new THREE.Vector3(0.25, 1.2, -2.55),
      radius: 2.3,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.balconyDoorTargetX = 0.28;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🌿', '拉开玻璃门，正在加载阳光小阳台...');
        setTimeout(() => {
          this.context.enterZone('balcony', 'fromRoom');
        }, 320);
      },
    });
  }

  /**
   * 房间中央圆形奶蛙地毯
   */
  _buildFrogRug() {
    const savedRug = this.context.roomState?.rug || 'yellow';
    const rugTex = createFrogRugTexture(savedRug);
    const mat = createToonMaterial(0xffffff, {
      map: rugTex,
      transparent: true,
    });
    this.rugMesh = new THREE.Mesh(new THREE.CircleGeometry(1.42, 32), mat);
    this.rugMesh.rotation.x = -Math.PI / 2;
    this.rugMesh.position.set(0.15, 0.015, 0.15);
    this.rugMesh.receiveShadow = true;
    this.group.add(this.rugMesh);
  }

  /**
   * 西北角：奶蛋黄×麦色软乎乎大床与同款梨形圆肚肚玩偶
   */
  _buildCozyBed() {
    const bed = new THREE.Group();
    bed.position.set(-2.35, 0, -1.75);
    this.group.add(bed);

    // 橄榄棕木质床架
    const frame = createToonBox(1.85, 0.34, 2.35, 0x876e38);
    frame.position.y = 0.24;
    bed.add(frame);

    // 床头板
    const headboard = createToonBox(1.92, 1.05, 0.16, 0x735d2d);
    headboard.position.set(0, 0.65, -1.16);
    bed.add(headboard);

    // 软床垫（温润奶白）
    const mattress = createToonBox(1.74, 0.24, 2.22, 0xfffaf0);
    mattress.position.y = 0.48;
    bed.add(mattress);

    // 蓬松奶蛋黄棉被
    const duvet = createToonBox(1.8, 0.24, 1.52, 0xfbd450);
    duvet.position.set(0, 0.56, 0.34);
    bed.add(duvet);

    // 折被边（浅麦奶油肚皮色）
    const fold = createToonBox(1.82, 0.16, 0.28, 0xedd39e);
    fold.position.set(0, 0.63, -0.34);
    bed.add(fold);

    // 两个胖乎乎的枕头（豆绿点缀 + 奶油麦色）
    [-0.42, 0.42].forEach((px, idx) => {
      const pillow = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 14, 12),
        createToonMaterial(idx === 0 ? 0x8ec489 : 0xf2dfb5)
      );
      pillow.scale.set(1.25, 0.45, 0.88);
      pillow.position.set(px, 0.68, -0.78);
      pillow.castShadow = true;
      addHullOutline(pillow, 1.05);
      bed.add(pillow);
    });

    // 床头同款胖肚肚奶黄大玩偶（梨形渐变黄身体 + 麦色圆肚皮 + 豆绿眼眸 + 橄榄棕小爪）
    this.plushieGroup = new THREE.Group();
    this.plushieGroup.position.set(-0.22, 0.78, -0.62);

    const pLower = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 12),
      createToonMaterial(0xf5ba3c)
    );
    pLower.scale.set(1.08, 0.96, 0.96);
    pLower.castShadow = true;
    addHullOutline(pLower, 1.07);

    const pUpper = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 14, 12),
      createToonMaterial(0xfbd450)
    );
    pUpper.scale.set(0.95, 1.12, 0.94);
    pUpper.position.set(0, 0.22, 0);
    pUpper.castShadow = true;
    addHullOutline(pUpper, 1.07);

    const pBelly = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 10),
      createToonMaterial(0xedd39e)
    );
    pBelly.scale.set(0.96, 1.0, 0.52);
    pBelly.position.set(0, 0.02, 0.17);
    this.plushieGroup.add(pLower, pUpper, pBelly);

    // 标志性豆绿眼眸
    [-0.1, 0.1].forEach((ex) => {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), createToonMaterial(0x88c083));
      ew.position.set(ex, 0.29, 0.11);
      const ep = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), createToonMaterial(0x1f1b13));
      ep.position.set(ex, 0.29, 0.155);
      this.plushieGroup.add(ew, ep);
    });

    // 橄榄棕小手扶着圆肚肚
    [-0.14, 0.14].forEach((hx) => {
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), createToonMaterial(0x6e5a28));
      hand.position.set(hx, 0.04, 0.19);
      this.plushieGroup.add(hand);
    });
    bed.add(this.plushieGroup);

    this._addCollider(-3.45, -1.35, -3.05, -0.45);

    this._registerInteractable({
      id: 'cozy-bed',
      label: '捏一捏奶蛙玩偶 / 在床上小憩',
      object: bed,
      position: new THREE.Vector3(-1.35, 0.8, -1.6),
      radius: 2.35,
      onInteract: () => {
        this.plushieBounce = 1.0;
        this.context.soundFX.playChime();
        this.context.showToast('🐸', '呱叽~ 奶蛙玩偶软乎乎的！床上晒过太阳好香呀~');
      },
    });
  }

  /**
   * 左侧书桌、复古像素电脑、可控台灯、冒热气马克杯与旋转椅
   */
  _buildStudyDesk() {
    const desk = new THREE.Group();
    desk.position.set(-2.95, 0, 1.35);
    this.group.add(desk);

    // 桌面与橄榄棕桌腿
    const top = createToonBox(1.05, 0.09, 1.95, 0xedd39e);
    top.position.y = 0.78;
    desk.add(top);

    [
      [-0.42, -0.84],
      [0.42, -0.84],
      [-0.42, 0.84],
      [0.42, 0.84],
    ].forEach(([lx, lz]) => {
      const leg = createToonBox(0.09, 0.76, 0.09, 0x735d2d);
      leg.position.set(lx, 0.38, lz);
      desk.add(leg);
    });

    // 抽屉柜（奶蛋黄）
    const drawer = createToonBox(0.84, 0.56, 0.54, 0xf9db7a);
    drawer.position.set(-0.04, 0.42, 0.58);
    desk.add(drawer);

    // 复古卡通显示器（面向房间内 +X）
    const pcGroup = new THREE.Group();
    pcGroup.position.set(-0.15, 0.83, -0.1);
    desk.add(pcGroup);

    const stand = createToonBox(0.18, 0.16, 0.24, 0xd4cfc7);
    stand.position.y = 0.08;
    const monitor = createToonBox(0.14, 0.56, 0.74, 0xf2ece1);
    monitor.position.set(0, 0.42, 0);
    pcGroup.add(stand, monitor);

    const screenBezel = createToonBox(0.01, 0.49, 0.65, 0x3b311d, { edges: false });
    screenBezel.position.set(0.071, 0.42, 0);
    pcGroup.add(screenBezel);

    const pcTex = new THREE.TextureLoader().load('./posters/pc-screen.png');
    pcTex.colorSpace = THREE.SRGBColorSpace;
    pcTex.anisotropy = 4;

    this.pcScreenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.46),
      new THREE.MeshBasicMaterial({ map: pcTex })
    );
    this.pcScreenMesh.rotation.y = Math.PI / 2;
    this.pcScreenMesh.position.set(0.078, 0.42, 0);
    pcGroup.add(this.pcScreenMesh);

    // 彩色机械键盘与鼠标
    const kb = createToonBox(0.24, 0.04, 0.54, 0xfff8ec);
    kb.position.set(0.22, 0.84, -0.1);
    const mouse = createToonBox(0.12, 0.04, 0.08, 0x9ce3a0);
    mouse.position.set(0.22, 0.84, 0.32);
    desk.add(kb, mouse);

    // 书桌卡通台灯（独立可互动开关）
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-0.12, 0.83, -0.76);
    desk.add(lampGroup);

    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 0.06, 12),
      createToonMaterial(0x6e5a28)
    );
    lampBase.position.y = 0.03;
    const lampStem = createToonBox(0.04, 0.42, 0.04, 0x876e38, { edges: false });
    lampStem.position.y = 0.24;
    const lampHead = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.18, 12),
      createToonMaterial(0xfbd450)
    );
    lampHead.position.set(0.08, 0.44, 0);
    lampHead.rotation.z = -0.35;
    addHullOutline(lampHead, 1.07);

    this.deskBulbMat = createToonMaterial(0xfff5c0, {
      emissive: 0xffd269,
      emissiveIntensity: 0.9,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), this.deskBulbMat);
    bulb.position.set(0.11, 0.36, 0);
    lampGroup.add(lampBase, lampStem, lampHead, bulb);

    this.deskLight = new THREE.PointLight(0xffd699, 1.35, 4.2, 1.8);
    this.deskLight.position.set(0.2, 0.35, 0.1);
    lampGroup.add(this.deskLight);

    // 冒热气的奶黄马克杯
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.055, 0.12, 10),
      createToonMaterial(0xfbd450)
    );
    mug.position.set(0.22, 0.89, -0.58);
    addHullOutline(mug, 1.08);
    desk.add(mug);

    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
    });
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), steamMat);
      puff.position.set(0.22, 1.0 + i * 0.09, -0.58);
      puff.userData.phase = i * 2.1;
      desk.add(puff);
      this.steamPuffs.push(puff);
    }

    // 书桌前的小转椅（豆绿软垫 + 橄榄棕底座）
    const chair = new THREE.Group();
    chair.position.set(0.82, 0, -0.05);
    const seat = createToonBox(0.54, 0.1, 0.54, 0x88c083);
    seat.position.y = 0.46;
    const back = createToonBox(0.1, 0.56, 0.52, 0x88c083);
    back.position.set(0.24, 0.74, 0);
    const pole = createToonBox(0.08, 0.42, 0.08, 0x6e5a28, { edges: false });
    pole.position.y = 0.22;
    const base = createToonBox(0.46, 0.06, 0.46, 0x6e5a28);
    base.position.y = 0.04;
    chair.add(seat, back, pole, base);
    desk.add(chair);

    this._addCollider(-3.55, -1.85, 0.3, 2.4);

    // 电脑互动（点击可放大查看电脑屏幕画面）
    this._registerInteractable({
      id: 'retro-pc',
      label: '查看电脑屏幕画面',
      object: pcGroup,
      position: new THREE.Vector3(-2.1, 1.15, 1.25),
      radius: 2.1,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showModal(
          '🖥️ 201 复古电脑屏幕',
          `<div style="text-align:center"><img src="./posters/pc-screen.png" alt="电脑屏幕画面" style="max-width:100%;max-height:58vh;border-radius:14px;border:3px solid #4a3c1e;display:block;margin:0 auto;" /></div>`
        );
      },
    });

    // 台灯互动
    this._registerInteractable({
      id: 'desk-lamp',
      label: '开关书桌暖光台灯',
      object: lampGroup,
      position: new THREE.Vector3(-2.2, 1.1, 0.6),
      radius: 1.9,
      onInteract: () => {
        this.deskLightOn = !this.deskLightOn;
        this._syncRoomLights();
        this.context.soundFX.playSwitch();
        this.context.showToast('🛋️', this.deskLightOn ? '书桌小台灯亮起来啦~' : '已关闭书桌小台灯');
      },
    });
  }

  _createPcScreenTexture(mode) {
    return createCanvasTexture(256, 170, (ctx, w, h) => {
      if (mode === 0) {
        // 像素风奶蛙游戏
        ctx.fillStyle = '#2d4c3e';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#7de882';
        ctx.fillRect(24, 118, w - 48, 22);
        ctx.fillStyle = '#ffe066';
        ctx.font = 'bold 22px monospace';
        ctx.fillText('FROG QUEST 201', 36, 42);
        ctx.font = '44px sans-serif';
        ctx.fillText('🐸  ⭐  🍄', 34, 102);
      } else if (mode === 1) {
        // 代码屏幕
        ctx.fillStyle = '#232736';
        ctx.fillRect(0, 0, w, h);
        const lines = [
          { c: '#ff8fa3', t: 'import * as THREE' },
          { c: '#9be89d', t: 'loadZone("myRoom")' },
          { c: '#8ecae6', t: 'toonShader = true;' },
          { c: '#ffe066', t: '// 奶蛙小区运转正常' },
        ];
        ctx.font = 'bold 16px monospace';
        lines.forEach((l, i) => {
          ctx.fillStyle = l.c;
          ctx.fillText(l.t, 18, 36 + i * 32);
        });
      } else {
        // 音乐播放器
        ctx.fillStyle = '#3d2c4e';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ffcfd9';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('🎵 Lo-Fi Chill 201', 30, 44);
        for (let i = 0; i < 10; i++) {
          const bh = 24 + ((i * 23) % 58);
          ctx.fillStyle = i % 2 === 0 ? '#9be89d' : '#ffe066';
          ctx.fillRect(26 + i * 21, 138 - bh, 14, bh);
        }
      }
    });
  }

  /**
   * 南部休闲沙发、茶几、草莓蛋糕 & 可播放 Lo-Fi 的黑胶小音响
   */
  _buildSofaAndTeaTable() {
    const sofaGroup = new THREE.Group();
    sofaGroup.position.set(0.35, 0, 2.38);
    this.group.add(sofaGroup);

    // 奶蛋黄×麦色卡通双人沙发
    const sofaColor = 0xf8d25a;
    const base = createToonBox(2.05, 0.36, 0.88, sofaColor);
    base.position.y = 0.24;
    const back = createToonBox(2.05, 0.62, 0.24, sofaColor);
    back.position.set(0, 0.68, 0.32);
    const armL = createToonBox(0.22, 0.48, 0.88, 0xedd39e);
    armL.position.set(-0.96, 0.46, 0);
    const armR = createToonBox(0.22, 0.48, 0.88, 0xedd39e);
    armR.position.set(0.96, 0.46, 0);
    sofaGroup.add(base, back, armL, armR);

    // 两个可爱抱枕（豆绿眼眸 + 橄榄棕）
    [-0.5, 0.48].forEach((cx, i) => {
      const c = createToonBox(0.38, 0.36, 0.16, i === 0 ? 0x88c083 : 0x7b6430);
      c.position.set(cx, 0.6, 0.1);
      c.rotation.z = i === 0 ? 0.14 : -0.12;
      sofaGroup.add(c);
    });

    // 小茶几 (x = 0.35, z = 1.25)
    const table = new THREE.Group();
    table.position.set(0.35, 0, 1.25);
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 0.08, 18),
      createToonMaterial(0xf1dbb0)
    );
    tableTop.position.y = 0.4;
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    addHullOutline(tableTop, 1.04);
    table.add(tableTop);

    [
      [-0.28, -0.22],
      [0.28, -0.22],
      [-0.28, 0.22],
      [0.28, 0.22],
    ].forEach(([lx, lz]) => {
      const leg = createToonBox(0.07, 0.38, 0.07, 0x735d2d, { edges: false });
      leg.position.set(lx, 0.19, lz);
      table.add(leg);
    });

    // 茶几上的芒果布丁小蛋糕
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.13, 0.03, 14),
      createToonMaterial(0xfffdf5)
    );
    plate.position.set(-0.14, 0.455, 0);
    const cake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.11, 14),
      createToonMaterial(0xfbd450)
    );
    cake.position.set(-0.14, 0.52, 0);
    const berry = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 8),
      createToonMaterial(0x88c083)
    );
    berry.position.set(-0.14, 0.6, 0);
    table.add(plate, cake, berry);

    // 迷你黑胶唱机（豆绿机身 + 橄榄棕唱盘）
    const playerGroup = new THREE.Group();
    playerGroup.position.set(0.22, 0.44, -0.02);
    const box = createToonBox(0.32, 0.1, 0.28, 0x88c083);
    box.position.y = 0.05;
    this.vinylDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16),
      createToonMaterial(0x3a2f17)
    );
    this.vinylDisc.position.set(-0.02, 0.11, 0);
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.025, 12),
      createToonMaterial(0xfbd450)
    );
    this.vinylDisc.add(label);
    playerGroup.add(box, this.vinylDisc);
    table.add(playerGroup);

    this.group.add(table);

    this._addCollider(-0.78, 1.48, 1.85, 2.95);
    this._addCollider(-0.28, 0.98, 0.65, 1.85);

    this._registerInteractable({
      id: 'vinyl-player',
      label: '播放 / 暂停治愈 Lo-Fi 黑胶音乐',
      object: playerGroup,
      position: new THREE.Vector3(0.55, 0.6, 1.25),
      radius: 2.0,
      onInteract: () => {
        this.musicPlaying = this.context.soundFX.toggleLofi();
        this.context.showToast(
          '🎵',
          this.musicPlaying ? '黑胶唱片转动中~ 正在播放奶蛙小屋 Lo-Fi 和弦' : '已暂停黑胶唱片音乐'
        );
      },
    });
  }

  /**
   * 东南角沙发旁专属实木圆几：🫙 201 奶蛙作者赞赏罐（进门右前方即可看到，独立宽敞零遮挡）
   */
  _buildAuthorRewardJarStand() {
    const stand = new THREE.Group();
    stand.position.set(2.08, 0, 2.58);
    stand.rotation.y = -Math.PI * 0.78; // 面向房间中央与入口处
    this.group.add(stand);

    // 专属暖麦色卡通双层小圆边几（高 0.74m）
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.34, 0.06, 18),
      createToonMaterial(0xf2ddb0)
    );
    tableTop.position.y = 0.71;
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    addCartoonEdges(tableTop);

    const midShelf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.04, 16),
      createToonMaterial(0xedd39e)
    );
    midShelf.position.y = 0.28;
    addCartoonEdges(midShelf);

    const legAngles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
    legAngles.forEach((a) => {
      const leg = createToonBox(0.065, 0.68, 0.065, 0x7b6430);
      leg.position.set(Math.cos(a) * 0.22, 0.34, Math.sin(a) * 0.22);
      stand.add(leg);
    });
    stand.add(tableTop, midShelf);

    // 🫙 奶蛙作者赞赏罐主体（放在边几台面 y = 0.74 上）
    const rewardJar = new THREE.Group();
    rewardJar.position.set(0, 0.74, 0);
    stand.add(rewardJar);
    this.rewardJarGroup = rewardJar;

    // 木质杯垫底座
    const jarCoaster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.23, 0.03, 16),
      createToonMaterial(0x8c6734)
    );
    jarCoaster.position.y = 0.015;
    addCartoonEdges(jarCoaster);
    rewardJar.add(jarCoaster);

    // 罐内闪亮金币堆
    const coinOffsets = [
      [0, 0.05, 0, 0.1, 0],
      [-0.06, 0.055, 0.04, 0.2, 0.25],
      [0.065, 0.055, -0.03, -0.18, 0.15],
      [-0.04, 0.075, -0.05, 0.15, -0.2],
      [0.05, 0.08, 0.05, -0.22, -0.12],
      [0, 0.1, 0.01, 0.08, 0.18],
      [-0.055, 0.115, 0.02, -0.25, 0.3],
      [0.05, 0.125, -0.02, 0.24, -0.22],
      [0.005, 0.15, 0, 0.05, 0.1],
    ];
    const coinGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.016, 12);
    const coinMat = createToonMaterial(0xfbd450, {
      emissive: 0xf5a81c,
      emissiveIntensity: 0.35,
    });
    coinOffsets.forEach(([cx, cy, cz, rx, rz]) => {
      const c = new THREE.Mesh(coinGeo, coinMat);
      c.position.set(cx, cy, cz);
      c.rotation.set(rx, 0, rz);
      rewardJar.add(c);
    });

    // 透明卡通玻璃罐身 + 罐口玻璃颈圈
    const jarBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.19, 0.36, 18),
      new THREE.MeshToonMaterial({
        color: 0xf7fdff,
        transparent: true,
        opacity: 0.48,
      })
    );
    jarBody.position.y = 0.21;
    addCartoonEdges(jarBody);
    const jarNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.16, 0.055, 16),
      new THREE.MeshToonMaterial({
        color: 0xeaf7ff,
        transparent: true,
        opacity: 0.62,
      })
    );
    jarNeck.position.y = 0.415;
    rewardJar.add(jarBody, jarNeck);

    // 蜂蜜金罐盖 + 投币口
    const jarLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.158, 0.162, 0.055, 16),
      createToonMaterial(0xf5b83d)
    );
    jarLid.position.y = 0.465;
    addCartoonEdges(jarLid);
    const coinSlot = createToonBox(0.115, 0.014, 0.024, 0x3b2c12, { edges: false });
    coinSlot.position.set(0, 0.495, 0);
    rewardJar.add(jarLid, coinSlot);

    // 罐盖旁迷你奶蛙趴趴公仔
    const miniFrog = new THREE.Group();
    miniFrog.position.set(0.088, 0.525, 0.04);
    const mfHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 12, 10),
      createToonMaterial(0xfbd450)
    );
    addHullOutline(mfHead, 1.1);
    const mfEyeGeo = new THREE.SphereGeometry(0.014, 8, 8);
    const mfEyeMat = createToonMaterial(0x78c87e);
    const mfEyeL = new THREE.Mesh(mfEyeGeo, mfEyeMat);
    mfEyeL.position.set(-0.019, 0.019, 0.037);
    const mfEyeR = new THREE.Mesh(mfEyeGeo, mfEyeMat);
    mfEyeR.position.set(0.019, 0.019, 0.037);
    miniFrog.add(mfHead, mfEyeL, mfEyeR);
    rewardJar.add(miniFrog);

    // 正面暖心手绘标签牌
    const jarLabelTex = createCanvasTexture(256, 160, (ctx, w, h) => {
      ctx.fillStyle = '#fff9e0';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4a3c1e';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#e0604c';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💛 作者赞赏罐', w / 2, 56);
      ctx.fillStyle = '#6f5629';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('请奶蛙喝杯奶茶', w / 2, 112);
    });
    const jarLabel = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.17, 0.018),
      createToonMaterial(0xffffff, { map: jarLabelTex })
    );
    jarLabel.position.set(0, 0.215, 0.188);
    addCartoonEdges(jarLabel);
    rewardJar.add(jarLabel);

    // 罐顶悬浮旋转的金色投币星标
    this.rewardJarBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      createToonMaterial(0xffd24c, { emissive: 0xff8c5a, emissiveIntensity: 0.72 })
    );
    this.rewardJarBeacon.position.set(0, 0.69, 0);
    addHullOutline(this.rewardJarBeacon, 1.09);
    rewardJar.add(this.rewardJarBeacon);

    this._addCollider(1.68, 2.48, 2.18, 2.98);

    this._registerInteractable({
      id: 'room201-reward-jar',
      label: '🫙 打开 201「奶蛙作者赞赏罐」（赞赏支持 / 投币加油）',
      object: stand,
      position: new THREE.Vector3(1.96, 1.05, 2.26),
      radius: 2.05,
      onInteract: () => {
        this.rewardJarBounce = 1.0;
        this.context.soundFX.playCoin();
        if (this.context.vibrate && typeof this.context.vibrate.short === 'function') {
          this.context.vibrate.short('light');
        }
        if (typeof this.context.openRewardJar === 'function') {
          this.context.openRewardJar();
        }
      },
    });
  }

  /**
   * 东北角书架与东侧衣柜
   */
  _buildBookshelfAndWardrobe() {
    // 彩色书架 (x = 2.45, z = -2.8)
    const shelf = new THREE.Group();
    shelf.position.set(2.45, 0, -2.78);
    this.group.add(shelf);

    const cabinet = createToonBox(1.35, 1.95, 0.46, 0x876e38);
    cabinet.position.y = 0.975;
    shelf.add(cabinet);

    // 书本（统一为奶黄、麦色、橄榄棕、豆绿系）
    const bookColors = [0xfbd450, 0xedd39e, 0x88c083, 0xf2b53c, 0xfff5d6, 0x6e5a28];
    [0.52, 1.05, 1.56].forEach((sy, row) => {
      for (let i = 0; i < 6; i++) {
        const bh = 0.24 + ((i + row) % 3) * 0.05;
        const book = createToonBox(0.14, bh, 0.34, bookColors[(i + row * 2) % bookColors.length]);
        book.position.set(-0.46 + i * 0.17, sy + bh / 2 - 0.1, 0.09);
        shelf.add(book);
      }
    });

    // 顶层小多肉盆栽
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.09, 0.16, 10),
      createToonMaterial(0x7b6430)
    );
    pot.position.set(-0.35, 2.03, 0);
    const succ = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.13, 0),
      createToonMaterial(0x88c083)
    );
    succ.position.set(-0.35, 2.18, 0);
    addHullOutline(succ, 1.08);
    shelf.add(pot, succ);

    this._addCollider(1.68, 3.25, -3.15, -2.4);

    // 右墙卡通双门衣柜 (x = 3.12, z = -1.05)
    const wardrobe = new THREE.Group();
    wardrobe.position.set(3.12, 0, -1.05);
    const wBody = createToonBox(0.76, 2.15, 1.38, 0xf6e6be);
    wBody.position.y = 1.075;
    const wTrim = createToonBox(0.82, 0.12, 1.44, 0x7b6430);
    wTrim.position.y = 2.16;
    const handle1 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), createToonMaterial(0xfbd450));
    handle1.position.set(-0.4, 1.08, -0.1);
    const handle2 = handle1.clone();
    handle2.position.set(-0.4, 1.08, 0.1);
    wardrobe.add(wBody, wTrim, handle1, handle2);
    this.group.add(wardrobe);

    this._addCollider(2.62, 3.55, -1.85, -0.25);

    this._registerInteractable({
      id: 'wardrobe',
      label: '打开衣柜换装间（更改主角外观）',
      object: wardrobe,
      position: new THREE.Vector3(2.45, 1.1, -1.05),
      radius: 2.25,
      onInteract: () => {
        this.context.soundFX.playPop();
        if (typeof this.context.openWardrobe === 'function') {
          this.context.openWardrobe();
        } else {
          this.context.showToast('👕', '衣柜里挂着整整齐齐的奶蛋黄卫衣！');
        }
      },
    });
  }

  /**
   * 暖光落地灯 + 房间主顶灯
   */
  _buildFloorLampAndCeilingLight() {
    // 1. 房间中央卡通云朵吸顶灯
    const ceilGroup = new THREE.Group();
    ceilGroup.position.set(0, 3.28, 0.1);
    this.ceilingBulbMat = createToonMaterial(0xfff8d6, {
      emissive: 0xffdc82,
      emissiveIntensity: 0.9,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), this.ceilingBulbMat);
    dome.scale.set(1.2, 0.45, 1.2);
    addHullOutline(dome, 1.05);
    ceilGroup.add(dome);
    this.group.add(ceilGroup);

    this.ceilingLight = new THREE.PointLight(0xffe7bd, 1.9, 12, 1.4);
    this.ceilingLight.position.set(0, 2.95, 0.1);
    this.group.add(this.ceilingLight);

    // 2. 落地灯 (x = -1.18, z = -2.65)
    const lamp = new THREE.Group();
    lamp.position.set(-1.18, 0, -2.65);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.22, 0.08, 14),
      createToonMaterial(0xdba971)
    );
    base.position.y = 0.04;
    const pole = createToonBox(0.06, 1.55, 0.06, 0xdba971, { edges: false });
    pole.position.y = 0.82;
    this.floorLampShadeMat = createToonMaterial(0xffe8a3, {
      emissive: 0xffc864,
      emissiveIntensity: 0.65,
      side: THREE.DoubleSide,
    });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.38, 16), this.floorLampShadeMat);
    shade.position.y = 1.65;
    addHullOutline(shade, 1.05);
    lamp.add(base, pole, shade);
    this.group.add(lamp);

    this.floorLampLight = new THREE.PointLight(0xffcf87, 1.4, 6.2, 1.6);
    this.floorLampLight.position.set(-1.18, 1.58, -2.55);
    this.group.add(this.floorLampLight);

    this._addCollider(-1.45, -0.9, -2.95, -2.35);

    this._registerInteractable({
      id: 'floor-lamp',
      label: '开关床边暖光落地灯',
      object: lamp,
      position: new THREE.Vector3(-1.18, 1.2, -2.25),
      radius: 1.9,
      onInteract: () => {
        this.floorLampOn = !this.floorLampOn;
        this._syncRoomLights();
        this.context.soundFX.playSwitch();
        this.context.showToast('🪔', this.floorLampOn ? '已打开温暖落地灯~' : '已关闭落地灯');
      },
    });
  }

  /**
   * 墙面可爱海报 & 实时走动卡通挂钟
   */
  _buildWallDecorAndClock() {
    // 挂钟（北墙右侧 x = 2.4, y = 2.45, z = -3.14）
    const clock = new THREE.Group();
    clock.position.set(2.4, 2.48, -3.12);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.07, 20),
      createToonMaterial(0xffe066)
    );
    body.rotation.x = Math.PI / 2;
    addHullOutline(body, 1.07);
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.26, 20),
      createToonMaterial(0xfffdf5)
    );
    face.position.z = 0.04;
    clock.add(body, face);

    this.clockHourHand = createToonBox(0.025, 0.14, 0.02, 0x3b2f28, { edges: false });
    this.clockHourHand.geometry.translate(0, 0.05, 0);
    this.clockHourHand.position.z = 0.055;
    this.clockMinHand = createToonBox(0.018, 0.2, 0.02, 0x3b2f28, { edges: false });
    this.clockMinHand.geometry.translate(0, 0.08, 0);
    this.clockMinHand.position.z = 0.06;
    this.clockSecHand = createToonBox(0.01, 0.22, 0.015, 0xff5c77, { edges: false });
    this.clockSecHand.geometry.translate(0, 0.09, 0);
    this.clockSecHand.position.z = 0.065;
    clock.add(this.clockHourHand, this.clockMinHand, this.clockSecHand);
    this.group.add(clock);

    // 左墙两幅自定义海报挂画（按 734×1024 原比例装裱于橄榄棕木框中）
    const textureLoader = new THREE.TextureLoader();
    const posters = [
      {
        id: 'poster-bunny',
        z: -0.25,
        url: './posters/poster-bunny.jpg',
        label: '欣赏兔耳围裙海报',
        title: '🐰 房间海报 · 兔耳围裙限定版',
      },
      {
        id: 'poster-bodysuit',
        z: 1.25,
        url: './posters/poster-bodysuit.jpg',
        label: '欣赏薄荷绿秋衣海报',
        title: '💚 房间海报 · 薄荷绿连体衣版',
      },
    ];

    const imgH = 1.06;
    const imgW = imgH * (734 / 1024); // ~0.76m，保持原图比例不拉伸

    posters.forEach((p) => {
      const posterGroup = new THREE.Group();
      posterGroup.position.set(-3.56, 1.98, p.z);

      // 橄榄棕木质画框背板
      const frame = createToonBox(0.05, imgH + 0.1, imgW + 0.1, 0x7b6430);
      posterGroup.add(frame);

      // 内衬奶油白卡纸边（留足厚度差防止远距闪烁）
      const matBoard = createToonBox(0.012, imgH + 0.035, imgW + 0.035, 0xfffaf0, {
        edges: false,
        castShadow: false,
      });
      matBoard.position.x = 0.031;
      posterGroup.add(matBoard);

      // 原图纹理
      const tex = textureLoader.load(p.url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;

      const artPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(imgW, imgH),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      artPlane.rotation.y = Math.PI / 2;
      artPlane.position.x = 0.045;
      posterGroup.add(artPlane);

      this.group.add(posterGroup);

      this._registerInteractable({
        id: p.id,
        label: p.label,
        object: posterGroup,
        position: new THREE.Vector3(-2.65, 1.85, p.z),
        radius: 2.3,
        onInteract: () => {
          this.context.soundFX.playPop();
          this.context.showModal(
            p.title,
            `<div style="text-align:center"><img src="${p.url}" alt="${p.title}" style="max-width:100%;max-height:60vh;border-radius:14px;border:3px solid #4a3c1e;display:block;margin:0 auto;" /></div>`
          );
        },
      });
    });
  }

  _syncRoomLights() {
    if (this.ceilingLight) {
      this.ceilingLight.intensity = this.ceilingLightOn ? 1.9 : 0;
    }
    if (this.ceilingBulbMat) {
      this.ceilingBulbMat.emissiveIntensity = this.ceilingLightOn ? 0.9 : 0.05;
    }
    if (this.deskLight) {
      this.deskLight.intensity = this.deskLightOn ? 1.45 : 0;
    }
    if (this.deskBulbMat) {
      this.deskBulbMat.emissiveIntensity = this.deskLightOn ? 0.9 : 0.05;
    }
    if (this.floorLampLight) {
      this.floorLampLight.intensity = this.floorLampOn ? 1.5 : 0;
    }
    if (this.floorLampShadeMat) {
      this.floorLampShadeMat.emissiveIntensity = this.floorLampOn ? 0.65 : 0.05;
    }
  }

  applyTimeOfDay(mode) {
    if (this.balconySkyMat) {
      if (mode === 'night') {
        this.balconySkyMat.color.setHex(0x223052);
      } else if (mode === 'dusk') {
        this.balconySkyMat.color.setHex(0xffb48a);
      } else {
        this.balconySkyMat.color.setHex(0xffffff);
      }
    }
    this._syncRoomLights();
  }

  update(dt, elapsed) {
    // 门动画
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }
    if (this.balconyDoorPanel) {
      this.balconyDoorPanel.position.x +=
        (this.balconyDoorTargetX - this.balconyDoorPanel.position.x) * Math.min(1, dt * 7);
    }

    // 奶蛙玩偶弹性 Q 弹动画
    if (this.plushieGroup && this.plushieBounce > 0.001) {
      this.plushieBounce = Math.max(0, this.plushieBounce - dt * 2.4);
      const s = Math.sin(this.plushieBounce * Math.PI * 3) * 0.22 * this.plushieBounce;
      this.plushieGroup.scale.set(1 + s, 1 - s * 1.2, 1 + s);
      this.plushieGroup.position.y = 0.78 + Math.abs(s) * 0.45;
    }

    // 201 作者赞赏罐旋转星标 & 投币 Q 弹动画
    if (this.rewardJarBeacon) {
      this.rewardJarBeacon.rotation.y = elapsed * 2.6;
      this.rewardJarBeacon.position.y = 0.69 + Math.sin(elapsed * 3.8 + 0.8) * 0.055;
    }
    if (this.rewardJarGroup && this.rewardJarBounce > 0.001) {
      this.rewardJarBounce = Math.max(0, this.rewardJarBounce - dt * 3.2);
      const bump = Math.sin(this.rewardJarBounce * Math.PI);
      this.rewardJarGroup.scale.set(1 + bump * 0.09, 1 + bump * 0.14, 1 + bump * 0.09);
      this.rewardJarGroup.position.y = 0.74 + bump * 0.06;
    } else if (this.rewardJarGroup) {
      this.rewardJarGroup.scale.set(1, 1, 1);
      this.rewardJarGroup.position.y = 0.74;
    }

    // 马克杯热气上升动画
    this.steamPuffs.forEach((p) => {
      const t = (elapsed * 0.9 + p.userData.phase) % 3;
      const frac = t / 3;
      p.position.y = 0.98 + frac * 0.34;
      p.position.x = 0.22 + Math.sin(elapsed * 2.2 + p.userData.phase) * 0.03;
      p.scale.setScalar(0.6 + frac * 0.9);
    });

    // 黑胶旋转
    if (this.vinylDisc && this.musicPlaying) {
      this.vinylDisc.rotation.y += dt * 2.6;
    }

    // 实时挂钟指针
    const now = new Date();
    const sec = now.getSeconds() + now.getMilliseconds() / 1000;
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    if (this.clockSecHand) this.clockSecHand.rotation.z = -(sec / 60) * Math.PI * 2;
    if (this.clockMinHand) this.clockMinHand.rotation.z = -(min / 60) * Math.PI * 2;
    if (this.clockHourHand) this.clockHourHand.rotation.z = -(hr / 12) * Math.PI * 2;
  }

  dispose() {
    this.context.soundFX.stopLofi();
    this.colliders = [];
    this.interactables = [];
    this.wallMeshes = [];
    this.steamPuffs = [];
  }
}
