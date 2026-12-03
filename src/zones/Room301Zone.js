import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createWoodFloorTexture,
  createFrogRugTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 13：301 奶妈房间
 * - 半球形暖黄色穹顶房间（R = 5.0m）
 * - 一进东侧房门正前方即可看见奶蛙的一对大绿眼睛；近看是双开阳台门把手，可推门通往 301 阳台
 * - 室内摆放还原参考图造型的 3D 奶蛙形状大床
 */
export default class Room301Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room301Zone';
    this.colliders = [];
    this.interactables = [];

    // 半径 5.0m 穹顶，室内可行走安全边界与四角斜切碰撞体匹配圆形平面
    this.bounds = { minX: -3.72, maxX: 3.72, minZ: -3.72, maxZ: 3.72 };

    // 从 3F 走廊进门后留足第三人称后景空间，直接面向西侧（正对奶蛙绿眼睛阳台门，右侧即是奶蛙大床）
    this.spawnPoints = {
      default: { position: new THREE.Vector3(2.15, 0, 0.25), yaw: -Math.PI / 2 },
      fromHallway: { position: new THREE.Vector3(2.15, 0, 0.25), yaw: -Math.PI / 2 },
      fromBalcony: { position: new THREE.Vector3(-2.35, 0, 0), yaw: Math.PI / 2 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;

    this.balconyLeftPivot = null;
    this.balconyRightPivot = null;
    this.balconyDoorOpen = 0;
    this.balconySkyMat = null;

    this.frogBedGroup = null;
    this.bedBounce = 0;

    this.tvScreenMat = null;
    this.tvChannelIdx = 0;
    this.tvTextures = [];

    this.nightLampLight = null;
    this.nightLampBulbMat = null;
    this.nightLampOn = true;
    this.roomLight = null;
  }

  build() {
    this._buildHemisphereShell();
    this._buildExitDoorToHallway3F();
    this._buildGreenEyesBalconyDoors();
    this._buildMilkFrogShapedBed();
    this._buildBigYellowTV();
    this._buildCenterRugAndSideProps();
    this._buildDomeLighting();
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
   * 整个房间主体：半径 5.0m 的温暖奶蛋黄半球形穹顶 + 圆形暖木地板 + 圆形护墙踢脚环
   */
  _buildHemisphereShell() {
    const R = 5.0;

    // 圆形暖麦木地板
    const floorTex = createWoodFloorTexture('#efd59b', '#c29952');
    floorTex.repeat.set(4, 4);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(R + 0.06, 48),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 暖蛋黄色半球形内壁贴图（底部略暖金、穹顶清亮奶黄，立体感十足）
    const domeTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ffe88a');
      grad.addColorStop(0.55, '#fbd450');
      grad.addColorStop(0.88, '#f6c542');
      grad.addColorStop(1, '#ecc048');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // 细腻柔和的浅奶油穹顶纵肋光泽，凸显半球弧度且不杂乱
      ctx.strokeStyle = 'rgba(255, 248, 214, 0.22)';
      ctx.lineWidth = 4;
      for (let x = 0; x < w; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
    });

    // 半球体穹顶外壳（BackSide 朝向室内，彻底呈现完整半球形房间）
    const domeGeo = new THREE.SphereGeometry(R, 44, 24, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const domeMat = createToonMaterial(0xffffff, {
      map: domeTex,
      side: THREE.BackSide,
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.receiveShadow = true;
    this.group.add(dome);

    // 橄榄棕弧形圆形踢脚线环
    const baseRing = new THREE.Mesh(
      new THREE.TorusGeometry(R - 0.04, 0.095, 8, 48),
      createToonMaterial(0x7b6430)
    );
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.08;
    this.group.add(baseRing);

    // 用 4 个角落弧形隐形碰撞区收紧圆形边界，防止贴近斜角弧墙穿模
    this._addCollider(-4.4, -2.85, -4.4, -2.85);
    this._addCollider(2.85, 4.4, -4.4, -2.85);
    this._addCollider(-4.4, -2.85, 2.85, 4.4);
    this._addCollider(2.85, 4.4, 2.85, 4.4);
  }

  /**
   * 东侧弧墙：返回 3F 公寓走廊的房门（进门后玩家背靠此门、正面直视西侧绿眼睛阳台门）
   */
  _buildExitDoorToHallway3F() {
    const doorGroup = new THREE.Group();
    doorGroup.position.set(4.28, 0, 0);
    this.group.add(doorGroup);

    const frameColor = 0x7b6430;
    const p1 = createToonBox(0.24, 2.28, 0.16, frameColor);
    p1.position.set(0, 1.14, -0.66);
    const p2 = createToonBox(0.24, 2.28, 0.16, frameColor);
    p2.position.set(0, 1.14, 0.66);
    const top = createToonBox(0.28, 0.16, 1.48, frameColor);
    top.position.set(0, 2.34, 0);
    doorGroup.add(p1, p2, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 2.24),
      new THREE.MeshBasicMaterial({ color: 0xfff5d6 })
    );
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.06, 1.12, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(-0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.22, 1.14, 0xfbe29b);
    panel.position.set(0, 1.11, 0.57);
    const inset = createToonBox(0.13, 0.82, 0.74, 0xfff7df);
    inset.position.set(-0.01, 1.52, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0x88c083)
    );
    knob.position.set(-0.09, 1.04, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#fff3c4';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3c1e';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 返回 3F 走廊', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.025, 0.7),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(-0.62, 0.014, 0);
    mat.rotation.y = -Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'room301-exit-hallway3f',
      label: '返回 3F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(3.55, 1.2, 0),
      radius: 2.15,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏢', '走出 301 奶妈房间，回到 3F 公寓走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway3F', 'fromRoom301');
        }, 300);
      },
    });
  }

  /**
   * 西侧正前方：奶蛙的一对绿色大眼睛（远看是黄色穹顶上的奶蛙大眼与微笑；近看是双开阳台门把手，通往阳台！）
   */
  _buildGreenEyesBalconyDoors() {
    const portal = new THREE.Group();
    portal.position.set(-4.08, 0, 0);
    this.group.add(portal);

    // 阳台门后方的晴空阳台光晕（推开门或透过门缝可见蓝天白云）
    const skyTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#6bc0f7');
      g.addColorStop(0.62, '#c8eeff');
      g.addColorStop(1, '#dcf3ca');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(160, 150, 46, 0, Math.PI * 2);
      ctx.arc(215, 138, 56, 0, Math.PI * 2);
      ctx.arc(268, 155, 42, 0, Math.PI * 2);
      ctx.fill();
    });
    this.balconySkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const skyBack = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), this.balconySkyMat);
    skyBack.rotation.y = Math.PI / 2;
    skyBack.position.set(-0.22, 1.18, 0);
    portal.add(skyBack);

    // 柔和圆弧形阳台门外框（橄榄棕细边框）
    const frameColor = 0x7b6430;
    const postL = createToonBox(0.22, 2.26, 0.14, frameColor);
    postL.position.set(0, 1.13, -1.16);
    const postR = createToonBox(0.22, 2.26, 0.14, frameColor);
    postR.position.set(0, 1.13, 1.16);
    const topLintel = createToonBox(0.26, 0.16, 2.48, frameColor);
    topLintel.position.set(0, 2.3, 0);
    portal.add(postL, postR, topLintel);

    // 构造“奶蛙绿色大眼睛 = 阳台门把手”的辅助函数
    const createGreenEyeHandle = (localZ) => {
      const handleGroup = new THREE.Group();
      handleGroup.position.set(0.08, 1.48, localZ);

      // 近看可见的金属/橄榄棕门把手底座与拉手杆（连接门板与绿眼球）
      const mountPlate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.095, 0.04, 14),
        createToonMaterial(0x7b6430)
      );
      mountPlate.rotation.z = Math.PI / 2;
      mountPlate.position.x = -0.02;

      const neckStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.14, 10),
        createToonMaterial(0x6e5a28)
      );
      neckStem.rotation.z = Math.PI / 2;
      neckStem.position.x = 0.04;

      // 外圈奶油黄眼眶微凸边缘
      const socket = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 20, 16),
        createToonMaterial(0xf8cf48)
      );
      socket.scale.set(0.55, 1.02, 1.02);
      socket.position.x = 0.06;
      addHullOutline(socket, 1.04);

      // 标志性奶蛙豆绿大眼珠（既是奶蛙绿眼睛，也是可握持的大球形门把手！）
      const greenIris = new THREE.Mesh(
        new THREE.SphereGeometry(0.245, 20, 16),
        createToonMaterial(0x88c083)
      );
      greenIris.scale.set(0.68, 0.98, 0.98);
      greenIris.position.x = 0.13;
      addHullOutline(greenIris, 1.055);

      // 乌黑圆瞳孔 + 闪亮白色高光
      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(0.135, 16, 14),
        createToonMaterial(0x1b1711)
      );
      pupil.scale.set(0.58, 0.98, 0.98);
      pupil.position.set(0.24, 0.0, 0);

      const sparkle = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      sparkle.position.set(0.305, 0.065, -0.055);

      // 近看门把手下方的弧形辅助小拉环，强调“近看是阳台门把手”的趣味细节
      const pullGrip = new THREE.Mesh(
        new THREE.TorusGeometry(0.09, 0.02, 8, 16, Math.PI),
        createToonMaterial(0x7b6430)
      );
      pullGrip.rotation.y = Math.PI / 2;
      pullGrip.rotation.z = Math.PI;
      pullGrip.position.set(0.11, -0.22, 0);

      handleGroup.add(mountPlate, neckStem, socket, greenIris, pupil, sparkle, pullGrip);
      return handleGroup;
    };

    // 左扇阳台门（门扇为与黄色穹顶融为一体的暖黄色 + 淡透玻璃下半透光窗，右缘装左绿眼把手）
    this.balconyLeftPivot = new THREE.Group();
    this.balconyLeftPivot.position.set(0, 0, -1.08);
    portal.add(this.balconyLeftPivot);

    const leftPanel = createToonBox(0.09, 2.22, 1.06, 0xfbd450);
    leftPanel.position.set(0, 1.11, 0.53);
    const leftGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.72),
      createToonMaterial(0xdcf5ff, { transparent: true, opacity: 0.42 })
    );
    leftGlass.rotation.y = Math.PI / 2;
    leftGlass.position.set(0.055, 0.52, 0.53);
    const leftEyeHandle = createGreenEyeHandle(0.76);
    // 左半段奶蛙呆萌扁平小嘴线
    const smileL = createToonBox(0.04, 0.032, 0.36, 0x5c4720, { edges: false });
    smileL.position.set(0.06, 1.04, 0.88);
    this.balconyLeftPivot.add(leftPanel, leftGlass, leftEyeHandle, smileL);

    // 右扇阳台门（左缘装右绿眼把手，与左绿眼组成一进门就映入眼帘的一对绿色大眼睛！）
    this.balconyRightPivot = new THREE.Group();
    this.balconyRightPivot.position.set(0, 0, 1.08);
    portal.add(this.balconyRightPivot);

    const rightPanel = createToonBox(0.09, 2.22, 1.06, 0xfbd450);
    rightPanel.position.set(0, 1.11, -0.53);
    const rightGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.72),
      createToonMaterial(0xdcf5ff, { transparent: true, opacity: 0.42 })
    );
    rightGlass.rotation.y = Math.PI / 2;
    rightGlass.position.set(0.055, 0.52, -0.53);
    const rightEyeHandle = createGreenEyeHandle(-0.76);
    const smileR = createToonBox(0.04, 0.032, 0.36, 0x5c4720, { edges: false });
    smileR.position.set(0.06, 1.04, -0.88);
    this.balconyRightPivot.add(rightPanel, rightGlass, rightEyeHandle, smileR);

    // 阳台门口纯绿色地毯（无文字，呼应奶蛙豆绿眼睛）
    const doormat = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.028, 0.78),
      createToonMaterial(0x6ebd6a)
    );
    doormat.position.set(0.68, 0.014, 0);
    doormat.rotation.y = Math.PI / 2;
    doormat.receiveShadow = true;
    addCartoonEdges(doormat);
    portal.add(doormat);

    this._registerInteractable({
      id: 'room301-eye-balcony-door',
      label: '握住奶蛙绿眼睛把手推开阳台门（去 301 阳台）',
      object: portal,
      position: new THREE.Vector3(-3.3, 1.35, 0),
      radius: 2.55,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.balconyDoorOpen = 1;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('👀', '握住一对奶蛙绿眼睛把手，推开大门走上 301 阳光小阳台...');
        setTimeout(() => {
          this.context.enterZone('balcony301', 'fromRoom');
        }, 340);
      },
    });
  }

  /**
   * 北侧：还原参考图的 3D「奶蛙形状大床」
   * - 梨形奶蛋黄大床体 + 顶部圆头奶蛙床头（豆绿双眸 + 呆萌平嘴）
   * - 圆滚滚奶油麦色大肚皮 = 软乎乎床垫与被子
   * - 两侧环抱的黄色胖手臂 + 橄榄棕三指小爪扶在床边
   * - 床尾两只短胖黄腿 + 橄榄棕鸭蹼大脚丫！
   */
  _buildMilkFrogShapedBed() {
    const bed = new THREE.Group();
    bed.position.set(0.1, 0, -2.15);
    bed.rotation.y = 0.08;
    this.group.add(bed);
    this.frogBedGroup = bed;

    const yellowMat = createToonMaterial(0xfbd450);
    const warmYellowMat = createToonMaterial(0xf5bc3c);
    const bellyMat = createToonMaterial(0xedd39e);
    const brownPawMat = createToonMaterial(0x6d5928);

    // 1. 梨形圆润奶蛋黄大床座（对应奶蛙圆鼓鼓的下半身与腰腹）
    const bodyBase = new THREE.Mesh(new THREE.SphereGeometry(1.18, 24, 18), warmYellowMat);
    bodyBase.scale.set(1.12, 0.36, 1.35);
    bodyBase.position.set(0, 0.32, 0.12);
    bodyBase.castShadow = true;
    bodyBase.receiveShadow = true;
    addHullOutline(bodyBase, 1.03);
    bed.add(bodyBase);

    // 2. 奶油麦色大肚皮软床垫（睡在奶蛙胖乎乎的肚皮上！）
    const bellyMattress = new THREE.Mesh(new THREE.SphereGeometry(0.96, 24, 16), bellyMat);
    bellyMattress.scale.set(1.02, 0.2, 1.24);
    bellyMattress.position.set(0, 0.54, 0.14);
    bellyMattress.receiveShadow = true;
    addHullOutline(bellyMattress, 1.03);
    bed.add(bellyMattress);

    // 软乎乎奶白折叠小被子（平整覆在下半肚皮区上方）
    const quilt = createToonBox(1.48, 0.14, 1.08, 0xfff8df);
    quilt.position.set(0, 0.72, 0.44);
    bed.add(quilt);

    // 3. 奶蛙圆润梨形大头床头靠背（位于床头 -Z 方向）
    const headBoard = new THREE.Mesh(new THREE.SphereGeometry(0.76, 22, 18), yellowMat);
    headBoard.scale.set(1.18, 1.12, 0.72);
    headBoard.position.set(0, 1.18, -1.06);
    headBoard.castShadow = true;
    addHullOutline(headBoard, 1.04);
    bed.add(headBoard);

    // 床头奶蛙标志性一对豆绿眼睛（参考图经典侧偏圆眼 + 黑色大瞳孔 + 高光）
    const irisMat = createToonMaterial(0x88c083);
    const pupilMat = createToonMaterial(0x1c1812);
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [-0.36, 0.36].forEach((ex) => {
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), irisMat);
      iris.scale.set(1.0, 1.0, 0.68);
      iris.position.set(ex, 1.44, -0.58);
      addHullOutline(iris, 1.06);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), pupilMat);
      pupil.scale.set(1.0, 1.0, 0.6);
      pupil.position.set(ex, 1.44, -0.49);
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), whiteMat);
      sp.position.set(ex - 0.04, 1.49, -0.44);
      bed.add(iris, pupil, sp);
    });

    // 奶蛙经典微翘扁嘴（贴在床头正面）
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), yellowMat);
    snout.scale.set(1.35, 0.45, 0.7);
    snout.position.set(0, 1.16, -0.56);
    const mouthLine = createToonBox(0.36, 0.035, 0.06, 0x4c3c1b, { edges: false });
    mouthLine.position.set(0, 1.14, -0.44);
    bed.add(snout, mouthLine);

    // 两个软乎乎豆绿+奶黄小枕头靠在床头下
    [-0.42, 0.42].forEach((px, idx) => {
      const pillow = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 10),
        createToonMaterial(idx === 0 ? 0x9fd098 : 0xfff5cc)
      );
      pillow.scale.set(1.25, 0.52, 0.85);
      pillow.position.set(px, 0.78, -0.68);
      addHullOutline(pillow, 1.06);
      bed.add(pillow);
    });

    // 4. 两侧环抱床沿的黄色胖手臂 + 橄榄棕三指小爪（精准还原参考图捧肚姿势！）
    [-1, 1].forEach((dir) => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.82, 8, 12), yellowMat);
      arm.position.set(dir * 1.12, 0.64, -0.08);
      arm.rotation.x = Math.PI / 2 - 0.18;
      arm.rotation.z = dir * 0.28;
      arm.castShadow = true;
      addHullOutline(arm, 1.05);
      bed.add(arm);

      // 橄榄棕小手掌 + 三根萌萌小手指搭在被子/肚皮两侧
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), brownPawMat);
      palm.scale.set(1.15, 0.65, 1.05);
      palm.position.set(dir * 0.88, 0.68, 0.42);
      addHullOutline(palm, 1.06);
      bed.add(palm);

      [-0.08, 0, 0.08].forEach((fz) => {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.14, 5, 8), brownPawMat);
        finger.rotation.z = Math.PI / 2;
        finger.position.set(dir * 0.74, 0.68, 0.42 + fz);
        bed.add(finger);
      });
    });

    // 5. 床尾两只黄色胖小腿 + 橄榄棕三趾鸭蹼脚丫（参考图底部特征！）
    [-0.58, 0.58].forEach((fx) => {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.34, 6, 10), warmYellowMat);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(fx, 0.28, 1.62);
      addHullOutline(leg, 1.06);

      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), brownPawMat);
      foot.scale.set(1.05, 0.45, 1.38);
      foot.position.set(fx, 0.14, 1.94);
      addHullOutline(foot, 1.06);
      bed.add(leg, foot);
    });

    this._addCollider(-1.35, 1.55, -3.55, -0.15);

    this._registerInteractable({
      id: 'room301-milkfrog-bed',
      label: '在奶蛙形状大床上滚来滚去',
      object: bed,
      position: new THREE.Vector3(0.1, 0.85, -0.35),
      radius: 2.35,
      onInteract: () => {
        this.bedBounce = 1.0;
        this.context.soundFX.playPop();
        this.context.showToast('💛', '扑进软绵绵的奶蛙大肚皮床里！连两只橄榄棕小爪子都在抱紧你~');
      },
    });
  }

  /**
   * 南侧正对奶蛙大床：黄色大电视 + 暖黄矮电视柜（支持互动换台）
   */
  _buildBigYellowTV() {
    const tvGroup = new THREE.Group();
    tvGroup.position.set(0.1, 0, 3.22);
    tvGroup.rotation.y = Math.PI;
    this.group.add(tvGroup);

    // 1. 奶蛋黄低矮电视柜
    const cabinet = createToonBox(2.24, 0.44, 0.56, 0xfbd450);
    cabinet.position.set(0, 0.34, 0);
    const drawerL = createToonBox(0.96, 0.28, 0.06, 0xfff5d4);
    drawerL.position.set(-0.54, 0.34, 0.28);
    const drawerR = createToonBox(0.96, 0.28, 0.06, 0xfff5d4);
    drawerR.position.set(0.54, 0.34, 0.28);
    const knobL = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      createToonMaterial(0x88c083)
    );
    knobL.position.set(-0.54, 0.34, 0.33);
    const knobR = knobL.clone();
    knobR.position.set(0.54, 0.34, 0.33);
    tvGroup.add(cabinet, drawerL, drawerR, knobL, knobR);

    [-0.96, 0.96].forEach((lx) => {
      [-0.2, 0.2].forEach((lz) => {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.032, 0.14, 8),
          createToonMaterial(0x7b6430)
        );
        leg.position.set(lx, 0.07, lz);
        tvGroup.add(leg);
      });
    });

    // 2. 黄色大电视支架与厚实奶黄圆润外框
    const standNeck = createToonBox(0.28, 0.2, 0.14, 0xf2bf36);
    standNeck.position.set(0, 0.64, 0);
    const standFoot = createToonBox(0.86, 0.05, 0.32, 0xf2bf36);
    standFoot.position.set(0, 0.585, 0.02);

    const tvBody = createToonBox(2.08, 1.24, 0.16, 0xfbd450);
    tvBody.position.set(0, 1.32, 0);
    // 顶部俏皮小天线 + 豆绿圆球顶饰
    [-0.26, 0.26].forEach((ax, idx) => {
      const ant = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.018, 0.34, 8),
        createToonMaterial(0x7b6430)
      );
      ant.position.set(ax, 2.08, 0);
      ant.rotation.z = idx === 0 ? 0.38 : -0.38;
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.046, 10, 8),
        createToonMaterial(0x88c083)
      );
      tip.position.set(ax + (idx === 0 ? -0.12 : 0.12), 2.22, 0);
      addHullOutline(tip, 1.08);
      tvGroup.add(ant, tip);
    });
    // 电视下沿电源豆绿指示灯
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      createToonMaterial(0x7fe07a, { emissive: 0x56c950, emissiveIntensity: 0.9 })
    );
    led.position.set(0.86, 0.76, 0.09);

    // 3. 3 个可切换奶蛙电视频道画面
    const makeChannelTex = (drawFn) => createCanvasTexture(512, 300, drawFn);
    this.tvTextures = [
      makeChannelTex((ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#8ed8ff');
        g.addColorStop(0.65, '#dff6ff');
        g.addColorStop(1, '#c8eba8');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fbd450';
        ctx.beginPath();
        ctx.ellipse(w / 2, h * 0.62, 68, 82, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#edd39e';
        ctx.beginPath();
        ctx.ellipse(w / 2, h * 0.68, 44, 48, 0, 0, Math.PI * 2);
        ctx.fill();
        [-24, 24].forEach((dx) => {
          ctx.fillStyle = '#88c083';
          ctx.beginPath();
          ctx.arc(w / 2 + dx, h * 0.42, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1b1711';
          ctx.beginPath();
          ctx.arc(w / 2 + dx, h * 0.42, 8, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = 'rgba(58, 46, 22, 0.8)';
        ctx.fillRect(16, 16, 210, 34);
        ctx.fillStyle = '#fff9d6';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('📺 CH1 · 奶蛙动画剧场', 26, 40);
      }),
      makeChannelTex((ctx, w, h) => {
        ctx.fillStyle = '#fff5d4';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#88c083';
        ctx.fillRect(0, 0, w, 58);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText('☀️ CH2 · 奶蛙小区天气预报', 24, 38);
        ctx.fillStyle = '#f5a623';
        ctx.beginPath();
        ctx.arc(125, 168, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4a3c1e';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText('今日晴朗 24°C', 216, 154);
        ctx.font = 'bold 22px sans-serif';
        ctx.fillStyle = '#6c5a30';
        ctx.fillText('微风和煦，适合躺奶蛙床追剧~', 216, 202);
      }),
      makeChannelTex((ctx, w, h) => {
        ctx.fillStyle = '#262134';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ff9bb8';
        ctx.fillRect(20, 20, 232, 36);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('🎬 CH3 · 304 奶猫直播', 30, 45);
        ctx.fillStyle = '#fde05c';
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.62, 62, 0, Math.PI * 2);
        ctx.fill();
        [-26, 26].forEach((dx) => {
          ctx.fillStyle = '#9bd172';
          ctx.beginPath();
          ctx.arc(w / 2 + dx, h * 0.54, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#161412';
          ctx.beginPath();
          ctx.arc(w / 2 + dx, h * 0.54, 8, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#fff5d6';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('❤️ 弹幕：躺床看大电视太爽啦！', 96, h - 22);
      }),
    ];

    this.tvScreenMat = new THREE.MeshBasicMaterial({ map: this.tvTextures[0] });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 1.04), this.tvScreenMat);
    screen.position.set(0, 1.33, 0.088);

    tvGroup.add(standNeck, standFoot, tvBody, led, screen);
    this._addCollider(-1.12, 1.32, 2.86, 3.62);

    this._registerInteractable({
      id: 'room301-yellow-tv',
      label: '给黄色大电视换个频道看看',
      object: tvGroup,
      position: new THREE.Vector3(0.1, 1.25, 2.55),
      radius: 2.35,
      onInteract: () => {
        this.tvChannelIdx = (this.tvChannelIdx + 1) % this.tvTextures.length;
        if (this.tvScreenMat) {
          this.tvScreenMat.map = this.tvTextures[this.tvChannelIdx];
          this.tvScreenMat.needsUpdate = true;
        }
        this.context.soundFX.playSwitch();
        const chNames = ['CH1 奶蛙动画剧场', 'CH2 奶蛙小区天气预报', 'CH3 304 奶猫直播'];
        this.context.showToast('📺', `黄色大电视已切换至【${chNames[this.tvChannelIdx]}】！`);
      },
    });
  }

  /**
   * 中央奶蛙地毯、休闲圆茶几（含茶具点心）、可爱奶蛋黄床头小夜灯与两侧懒人豆袋
   */
  _buildCenterRugAndSideProps() {
    // 中央圆形奶蛙地毯（位于床与黄色大电视之间）
    const rugTex = createFrogRugTexture('sage');
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.45, 32),
      createToonMaterial(0xffffff, { map: rugTex, transparent: true })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.1, 0.015, 1.42);
    rug.receiveShadow = true;
    this.group.add(rug);

    // 房间中央偏南：暖木圆角休闲茶几（床与大电视正中，动线通透不挡绿眼视线）
    const coffeeTable = new THREE.Group();
    coffeeTable.position.set(0.1, 0, 1.48);
    this.group.add(coffeeTable);

    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.66, 0.075, 24),
      createToonMaterial(0xf5d28e)
    );
    tableTop.scale.set(1.18, 1, 0.86);
    tableTop.position.y = 0.42;
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    addHullOutline(tableTop, 1.04);

    const lowerShelf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.045, 20),
      createToonMaterial(0xfff4d4)
    );
    lowerShelf.scale.set(1.15, 1, 0.84);
    lowerShelf.position.y = 0.16;
    coffeeTable.add(tableTop, lowerShelf);

    [
      [-0.46, -0.28],
      [0.46, -0.28],
      [-0.46, 0.28],
      [0.46, 0.28],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.028, 0.4, 8),
        createToonMaterial(0x7b6430)
      );
      leg.position.set(lx, 0.2, lz);
      coffeeTable.add(leg);
    });

    // 茶几上的托盘、奶黄圆茶壶、两只豆绿小茶杯、点心盘与电视遥控器
    const tray = createToonBox(0.54, 0.026, 0.34, 0xfff8e2);
    tray.position.set(-0.14, 0.47, -0.02);
    const teapot = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 12, 10),
      createToonMaterial(0xfbd450)
    );
    teapot.scale.set(1.05, 0.9, 1.05);
    teapot.position.set(-0.24, 0.55, -0.02);
    addHullOutline(teapot, 1.08);
    const potLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 8),
      createToonMaterial(0x88c083)
    );
    potLid.position.set(-0.24, 0.64, -0.02);

    const cup1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.034, 0.075, 10),
      createToonMaterial(0x88c083)
    );
    cup1.position.set(-0.04, 0.52, -0.08);
    const cup2 = cup1.clone();
    cup2.position.set(0.04, 0.52, 0.06);

    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.11, 0.024, 14),
      createToonMaterial(0xfffdf6)
    );
    plate.position.set(0.34, 0.47, -0.04);
    const cake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.08, 0.065, 12),
      createToonMaterial(0xffb89c)
    );
    cake.position.set(0.34, 0.515, -0.04);

    const remote = createToonBox(0.16, 0.022, 0.058, 0x4b4034);
    remote.position.set(0.24, 0.47, 0.2);
    remote.rotation.y = 0.25;

    coffeeTable.add(tray, teapot, potLid, cup1, cup2, plate, cake, remote);
    this._addCollider(-0.72, 0.92, 0.88, 2.08);

    this._registerInteractable({
      id: 'room301-coffee-table',
      label: '在茶几旁喝杯蜂蜜柚子茶吃点心',
      object: coffeeTable,
      position: new THREE.Vector3(0.1, 0.55, 1.48),
      radius: 2.05,
      onInteract: () => {
        this.context.soundFX.playChime();
        this.context.showToast('🍵', '在奶妈房间的圆茶几旁喝了一口暖暖蜂蜜茶，看大电视好惬意~');
      },
    });

    // 东北侧：迷你圆木床头柜 + 可开关的小奶蛙暖光夜灯
    const sideTable = new THREE.Group();
    sideTable.position.set(2.35, 0, -2.05);
    this.group.add(sideTable);

    const stTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.38, 0.56, 16),
      createToonMaterial(0xedd39e)
    );
    stTop.position.y = 0.28;
    addHullOutline(stTop, 1.05);

    this.nightLampBulbMat = createToonMaterial(0xfff9d6, {
      emissive: 0xffd86b,
      emissiveIntensity: 0.85,
    });
    const lampEgg = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), this.nightLampBulbMat);
    lampEgg.scale.set(0.95, 1.15, 0.95);
    lampEgg.position.y = 0.78;
    addHullOutline(lampEgg, 1.06);
    sideTable.add(stTop, lampEgg);

    this.nightLampLight = new THREE.PointLight(0xffdd8e, 1.35, 6.5, 1.5);
    this.nightLampLight.position.set(2.35, 1.05, -2.05);
    this.group.add(this.nightLampLight);

    this._addCollider(1.82, 2.88, -2.58, -1.52);

    this._registerInteractable({
      id: 'room301-night-lamp',
      label: '开关奶蛙小夜灯',
      object: sideTable,
      position: new THREE.Vector3(2.05, 0.8, -1.55),
      radius: 1.95,
      onInteract: () => {
        this.nightLampOn = !this.nightLampOn;
        if (this.nightLampLight) this.nightLampLight.intensity = this.nightLampOn ? 1.35 : 0;
        if (this.nightLampBulbMat) {
          this.nightLampBulbMat.emissiveIntensity = this.nightLampOn ? 0.85 : 0.08;
        }
        this.context.soundFX.playSwitch();
        this.context.showToast('💡', this.nightLampOn ? '点亮奶蛙暖光小夜灯，黄色穹顶更治愈啦~' : '已关闭小夜灯');
      },
    });

    // 茶几左右两侧：一对软乎乎豆绿与奶油麦色懒人豆袋沙发（围合观影茶歇区）
    [
      { x: -1.72, z: 1.88, color: 0x88c083 },
      { x: 1.92, z: 1.88, color: 0xfff4d4 },
    ].forEach((b) => {
      const bean = new THREE.Mesh(
        new THREE.SphereGeometry(0.54, 16, 12),
        createToonMaterial(b.color)
      );
      bean.scale.set(1.1, 0.64, 1.04);
      bean.position.set(b.x, 0.33, b.z);
      bean.castShadow = true;
      addHullOutline(bean, 1.05);
      this.group.add(bean);
      this._addCollider(b.x - 0.58, b.x + 0.58, b.z - 0.54, b.z + 0.54);
    });
  }

  _buildDomeLighting() {
    // 穹顶正中央柔和云朵大吸顶灯
    const apexLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 12),
      createToonMaterial(0xfffbe0, { emissive: 0xffe088, emissiveIntensity: 0.9 })
    );
    apexLamp.scale.set(1.25, 0.45, 1.25);
    apexLamp.position.set(0, 4.72, 0);
    addHullOutline(apexLamp, 1.05);
    this.group.add(apexLamp);

    this.roomLight = new THREE.PointLight(0xffefc8, 2.05, 14, 1.25);
    this.roomLight.position.set(0, 3.85, 0);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.balconySkyMat) {
      if (mode === 'night') this.balconySkyMat.color.setHex(0x223052);
      else if (mode === 'dusk') this.balconySkyMat.color.setHex(0xffb48a);
      else this.balconySkyMat.color.setHex(0xffffff);
    }
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.4 : mode === 'dusk' ? 2.1 : 1.95;
    }
  }

  update(dt) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    // 绿眼睛双开阳台门向外推开动画
    const openAngle = this.balconyDoorOpen * Math.PI * 0.46;
    if (this.balconyLeftPivot) {
      this.balconyLeftPivot.rotation.y += (-openAngle - this.balconyLeftPivot.rotation.y) * Math.min(1, dt * 8);
    }
    if (this.balconyRightPivot) {
      this.balconyRightPivot.rotation.y += (openAngle - this.balconyRightPivot.rotation.y) * Math.min(1, dt * 8);
    }

    // 奶蛙大床 Q 弹互动回弹
    if (this.frogBedGroup && this.bedBounce > 0.001) {
      this.bedBounce = Math.max(0, this.bedBounce - dt * 2.3);
      const s = Math.sin(this.bedBounce * Math.PI * 3) * 0.06 * this.bedBounce;
      this.frogBedGroup.scale.set(1 + s, 1 - s * 1.2, 1 + s);
    } else if (this.frogBedGroup) {
      this.frogBedGroup.scale.set(1, 1, 1);
    }
  }

  dispose() {
    this.tvTextures.forEach((tex) => {
      if (tex && typeof tex.dispose === 'function') tex.dispose();
    });
    this.tvTextures = [];
    this.colliders = [];
    this.interactables = [];
  }
}
