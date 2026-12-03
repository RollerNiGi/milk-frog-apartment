import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createWoodFloorTexture,
  createWallpaperTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 10：208 奶狗房（圆滚滚捧肚小黑柴 + 3D《奶蛙课本》 + 北墙连通沙滩海景阳台）
 */
export default class Room208Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room208Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.12, maxX: 3.12, minZ: -2.72, maxZ: 2.72 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(-2.15, 0, 1.35), yaw: Math.PI * 0.65 },
      fromHallway: { position: new THREE.Vector3(-2.15, 0, 1.35), yaw: Math.PI * 0.65 },
      fromBalcony: { position: new THREE.Vector3(0.1, 0, -2.08), yaw: 0 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;

    this.balconyDoorPanel = null;
    this.balconyDoorTargetX = -0.58;
    this.balconySkyMat = null;

    this.shibaGroup = null;
    this.shibaTail = null;
    this.shibaBounce = 0;
    this.petCount = 0;

    this.roomLight = null;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorToHallway();
    this._buildBalconySlidingDoor();
    this._buildBlackShibaCharacter();
    this._buildStudyDeskAndMilkFrogTextbook();
    this._buildShibaPhotoAndCozyDecor();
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
    const H = 3.4;

    // 温暖海边浅蜂蜜橡木地板
    const floorTex = createWoodFloorTexture('#f0d69f', '#c39c5d');
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 柔暖奶油曲奇条纹墙纸
    const wallTex = createWallpaperTexture('#fff9ec', '#faedd1');
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    leftWall.position.set(-W / 2 - 0.11, H / 2, 0);
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    rightWall.position.set(W / 2 + 0.11, H / 2, 0);
    rightWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.11);
    southWall.receiveShadow = true;

    // 北墙（留出沙滩海景阳台推拉门洞口 x = -1.1 ~ +1.3, y = 0 ~ 2.45，严格分段零重叠）
    const northLeft = new THREE.Mesh(new THREE.BoxGeometry(2.62, H, 0.22), wallMat);
    northLeft.position.set(-2.41, H / 2, -D / 2 - 0.11);
    northLeft.receiveShadow = true;
    const northRight = new THREE.Mesh(new THREE.BoxGeometry(2.42, H, 0.22), wallMat);
    northRight.position.set(2.51, H / 2, -D / 2 - 0.11);
    northRight.receiveShadow = true;
    const northTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, H - 2.45, 0.22), wallMat);
    northTop.position.set(0.1, 2.45 + (H - 2.45) / 2, -D / 2 - 0.11);
    northTop.receiveShadow = true;

    this.group.add(leftWall, rightWall, southWall, northLeft, northRight, northTop);

    // 暖棕踢脚线（南墙内缩零转角重叠）
    const baseColor = 0x8d6c3d;
    const bbL = createToonBox(0.06, 0.16, D, baseColor, { edges: false, castShadow: false });
    bbL.position.set(-W / 2 + 0.03, 0.08, 0);
    const bbR = createToonBox(0.06, 0.16, D, baseColor, { edges: false, castShadow: false });
    bbR.position.set(W / 2 - 0.03, 0.08, 0);
    const bbS = createToonBox(W - 0.12, 0.16, 0.06, baseColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.08, D / 2 - 0.03);
    this.group.add(bbL, bbR, bbS);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffdf6)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 西墙出门返回 2F 公寓走廊
   */
  _buildExitDoorToHallway() {
    const z = 1.35;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-3.46, 0, z);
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

    const panel = createToonBox(0.1, 2.24, 1.14, 0xf2d5a4);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xfff5e0);
    inset.position.set(0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#fae8c4';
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
    mat.position.set(0.62, 0.014, 0);
    mat.rotation.y = Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'room208-exit-hallway',
      label: '返回 2F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(-2.72, 1.2, z),
      radius: 2.2,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = -Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏢', '走出 208 奶狗房，回到 2F 公寓走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway', 'fromRoom208');
        }, 300);
      },
    });
  }

  /**
   * 北墙沙滩海景阳台推拉玻璃门（透过玻璃可看到海边沙滩预览，推门直达 balcony208）
   */
  _buildBalconySlidingDoor() {
    const group = new THREE.Group();
    group.position.set(0.1, 0, -3.08);
    this.group.add(group);

    // 窗外蓝天 + 碧海 + 金色沙滩预览画板
    const beachSkyTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const skyG = ctx.createLinearGradient(0, 0, 0, h * 0.58);
      skyG.addColorStop(0, '#5ec0f7');
      skyG.addColorStop(1, '#c8eeff');
      ctx.fillStyle = skyG;
      ctx.fillRect(0, 0, w, h * 0.58);

      // 晴朗太阳与云朵
      ctx.fillStyle = '#ffe56b';
      ctx.beginPath();
      ctx.arc(390, 95, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(130, 118, 34, 0, Math.PI * 2);
      ctx.arc(172, 110, 42, 0, Math.PI * 2);
      ctx.arc(212, 122, 32, 0, Math.PI * 2);
      ctx.fill();

      // 碧蓝海面
      ctx.fillStyle = '#3fb8de';
      ctx.fillRect(0, h * 0.58, w, h * 0.18);
      // 白色浪花边
      ctx.fillStyle = '#e8fbff';
      ctx.fillRect(0, h * 0.74, w, 12);
      // 金色沙滩
      ctx.fillStyle = '#f6dc92';
      ctx.fillRect(0, h * 0.76, w, h * 0.24);
    });
    this.balconySkyMat = new THREE.MeshBasicMaterial({ map: beachSkyTex });
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 2.7), this.balconySkyMat);
    skyPlane.position.set(0, 1.32, -0.45);
    group.add(skyPlane);

    // 橄榄棕推拉门外框（严格分段零共面重叠）
    const topF = createToonBox(2.58, 0.14, 0.24, 0x7b6430);
    topF.position.set(0, 2.42, 0);
    const leftF = createToonBox(0.14, 2.35, 0.24, 0x7b6430);
    leftF.position.set(-1.22, 1.175, 0);
    const rightF = createToonBox(0.14, 2.35, 0.24, 0x7b6430);
    rightF.position.set(1.22, 1.175, 0);
    group.add(topF, leftF, rightF);

    const glassMat = new THREE.MeshToonMaterial({
      color: 0xd9f6ff,
      transparent: true,
      opacity: 0.3,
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
    const rHandle = createToonBox(0.05, 0.32, 0.08, 0xfbd450);
    rHandle.position.set(-0.45, 1.12, 0.06);
    rightDoorPanel.add(rTop, rBot, rSide1, rSide2, rGlass, rHandle);
    group.add(rightDoorPanel);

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
    const handle = createToonBox(0.05, 0.32, 0.08, 0xfbd450);
    handle.position.set(0.45, 1.12, 0.06);
    this.balconyDoorPanel.add(lTop, lBot, lSide1, lSide2, lGlass, handle);
    group.add(this.balconyDoorPanel);

    // 沙滩风海蓝条纹门口小脚垫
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
      ctx.fillText('🏖️ 去沙滩海景阳台', w / 2, h / 2);
    });
    const doormat = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.025, 0.68),
      createToonMaterial(0xffffff, { map: matTex })
    );
    doormat.position.set(0, 0.014, 0.62);
    doormat.receiveShadow = true;
    addCartoonEdges(doormat);
    group.add(doormat);

    this._registerInteractable({
      id: 'room208-door-beach-balcony',
      label: '拉开玻璃门去 208 沙滩海景阳台',
      object: group,
      position: new THREE.Vector3(0.1, 1.2, -2.42),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.balconyDoorTargetX = 0.28;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏖️', '推开玻璃门，迎面吹来咸咸的海风与金色沙滩视野...');
        setTimeout(() => {
          this.context.enterZone('balcony208', 'fromRoom');
        }, 320);
      },
    });
  }

  /**
   * 还原图一的 3D 圆滚滚捧肚小黑柴（梨形黑毛身材、奶白大肚皮、豆豆眉、双手捧肚、蓬松卷尾）
   */
  _buildBlackShibaCharacter() {
    // 脚下软乎乎奶油麦色大圆垫
    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.94, 0.14, 24),
      createToonMaterial(0xf5e2b8)
    );
    cushion.position.set(-0.75, 0.07, -0.35);
    cushion.receiveShadow = true;
    addHullOutline(cushion, 1.04);
    this.group.add(cushion);

    const shiba = new THREE.Group();
    shiba.position.set(-0.75, 0.14, -0.35);
    shiba.rotation.y = 0.45; // 面向进门访客，露出圆滚滚大肚皮与捧肚萌姿
    this.group.add(shiba);
    this.shibaGroup = shiba;

    const blackMat = createToonMaterial(0x252322);
    const creamMat = createToonMaterial(0xf5ebd5);
    const tanMat = createToonMaterial(0xd9a667);
    const earInnerMat = createToonMaterial(0xe6be9a);

    // 1. 梨形圆润黑柴身体（用 LatheGeometry 精准塑造图一从圆头到胖肚皮的一体梨形曲线！）
    const profile = [
      new THREE.Vector2(0.0, 0.22),
      new THREE.Vector2(0.28, 0.24),
      new THREE.Vector2(0.46, 0.38),
      new THREE.Vector2(0.52, 0.62),
      new THREE.Vector2(0.47, 0.88),
      new THREE.Vector2(0.36, 1.12),
      new THREE.Vector2(0.28, 1.32),
      new THREE.Vector2(0.27, 1.48),
      new THREE.Vector2(0.2, 1.62),
      new THREE.Vector2(0.0, 1.68),
    ];
    const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), blackMat);
    bodyMesh.scale.set(0.96, 1.0, 1.06);
    bodyMesh.castShadow = true;
    addHullOutline(bodyMesh, 1.035);
    shiba.add(bodyMesh);

    // 2. 标志性奶白圆鼓鼓大肚皮（从胸口一路延伸到圆下腹）
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 18), creamMat);
    belly.scale.set(0.86, 1.02, 0.64);
    belly.position.set(0, 0.68, 0.24);
    shiba.add(belly);

    // 胸口奶白领围衔接脸颊
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), creamMat);
    chest.scale.set(0.95, 0.9, 0.62);
    chest.position.set(0, 1.12, 0.19);
    shiba.add(chest);

    // 3. 奶油黄脸颊 + 经典柴犬浅棕吻部与小黑鼻 + 微笑嘴
    [-0.14, 0.14].forEach((cx) => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), creamMat);
      cheek.scale.set(1.05, 0.85, 0.78);
      cheek.position.set(cx, 1.33, 0.2);
      shiba.add(cheek);
    });
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 10), creamMat);
    muzzle.scale.set(1.15, 0.78, 1.18);
    muzzle.position.set(0, 1.36, 0.28);
    shiba.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), blackMat);
    nose.scale.set(1.2, 0.85, 1.0);
    nose.position.set(0, 1.41, 0.41);
    shiba.add(nose);

    const smile = createToonBox(0.12, 0.015, 0.02, 0x2a221c, { edges: false });
    smile.position.set(0, 1.33, 0.39);
    shiba.add(smile);

    // 4. 乌黑闪亮圆眼 + 黑柴灵魂标志「浅棕豆豆眉」
    const eyeMat = createToonMaterial(0x1f1712);
    const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [-0.115, 0.115].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), eyeMat);
      eye.position.set(ex, 1.46, 0.26);
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), sparkleMat);
      sp.position.set(ex - 0.012, 1.475, 0.302);
      const brow = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), tanMat);
      brow.scale.set(1.1, 0.72, 0.55);
      brow.position.set(ex * 0.88, 1.54, 0.255);
      shiba.add(eye, sp, brow);
    });

    // 5. 尖尖黑柴竖耳（内耳淡肉粉奶油色）
    [-1, 1].forEach((dir) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 8), blackMat);
      ear.position.set(dir * 0.16, 1.69, -0.02);
      ear.rotation.z = -dir * 0.22;
      ear.rotation.x = 0.08;
      addHullOutline(ear, 1.06);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.15, 8), earInnerMat);
      inner.position.set(dir * 0.16, 1.68, 0.03);
      inner.rotation.z = -dir * 0.22;
      inner.rotation.x = 0.08;
      shiba.add(ear, inner);
    });

    // 6. 双手捧着圆肚皮的黑→浅棕→奶白胖手臂与小爪子（精准还原图一姿势！）
    [-1, 1].forEach((dir) => {
      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 6, 10), blackMat);
      upperArm.position.set(dir * 0.42, 0.88, 0.1);
      upperArm.rotation.z = dir * 0.45;
      upperArm.rotation.x = -0.35;
      addHullOutline(upperArm, 1.06);

      const foreArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.2, 6, 10), tanMat);
      foreArm.position.set(dir * 0.32, 0.77, 0.34);
      foreArm.rotation.z = dir * 1.15;
      foreArm.rotation.x = 0.2;
      addHullOutline(foreArm, 1.06);

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), creamMat);
      paw.scale.set(1.15, 0.78, 0.72);
      paw.position.set(dir * 0.17, 0.76, 0.48);
      addHullOutline(paw, 1.07);

      shiba.add(upperArm, foreArm, paw);
    });

    // 7. 黑色大腿 + 浅棕小腿 + 奶油大狗脚丫
    [-0.22, 0.22].forEach((lx) => {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.22, 12), blackMat);
      thigh.position.set(lx, 0.22, 0);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.18, 12), tanMat);
      shin.position.set(lx, 0.09, 0.02);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), creamMat);
      foot.scale.set(1.02, 0.52, 1.48);
      foot.position.set(lx, 0.055, 0.09);
      addHullOutline(foot, 1.07);
      shiba.add(thigh, shin, foot);
    });

    // 8. 背面蓬松黑底奶白卷尾（摇来摇去！）
    this.shibaTail = new THREE.Group();
    this.shibaTail.position.set(0, 0.38, -0.44);
    const tailOuter = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.09, 10, 18), creamMat);
    tailOuter.rotation.y = Math.PI / 2;
    tailOuter.position.set(0, 0.14, -0.1);
    addHullOutline(tailOuter, 1.06);
    const tailCore = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), blackMat);
    tailCore.position.set(0, 0.18, -0.06);
    this.shibaTail.add(tailOuter, tailCore);
    shiba.add(this.shibaTail);

    this._addCollider(-1.55, 0.05, -1.15, 0.45);

    this._registerInteractable({
      id: 'room208-black-shiba',
      label: '摸摸圆滚滚小黑柴的大肚皮（+2🪙）',
      object: shiba,
      position: new THREE.Vector3(-0.75, 0.9, 0.45),
      radius: 2.3,
      onInteract: () => {
        this.petCount += 1;
        this.shibaBounce = 1.0;
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        const remarks = [
          '🐶 汪呜~ 圆滚滚小黑柴双手捧着肚皮摇尾巴，开心送你 +2 金币！',
          '🐾 小黑柴挑起浅棕豆豆眉：「汪！今天也在认真背《奶蛙课本》哦 (+2 金币)~」',
          '🏖️ 小黑柴望向北面玻璃门：「摸完肚皮一起去阳台看海边沙滩吧！(+2 金币)」',
        ];
        this.context.showToast('🐶', remarks[(this.petCount - 1) % remarks.length]);
      },
    });
  }

  /**
   * 东侧暖木书桌 + 3D《奶蛙课本》（封面印有图二奶蛙原图，点击可翻开阅读！）
   */
  _buildStudyDeskAndMilkFrogTextbook() {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(2.15, 0, 0.85);
    this.group.add(deskGroup);

    const top = createToonBox(1.05, 0.08, 1.68, 0xedd39e);
    top.position.y = 0.78;
    const leg1 = createToonBox(0.08, 0.74, 0.08, 0x7b6430);
    leg1.position.set(-0.44, 0.37, -0.74);
    const leg2 = leg1.clone();
    leg2.position.set(0.44, 0.37, -0.74);
    const leg3 = leg1.clone();
    leg3.position.set(-0.44, 0.37, 0.74);
    const leg4 = leg1.clone();
    leg4.position.set(0.44, 0.37, 0.74);
    deskGroup.add(top, leg1, leg2, leg3, leg4);

    // 配套奶油圆凳
    const stoolTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16),
      createToonMaterial(0xfff5d6)
    );
    stoolTop.position.set(-0.78, 0.48, 0.15);
    addHullOutline(stoolTop, 1.05);
    const stoolLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.08, 0.44, 10),
      createToonMaterial(0x7b6430)
    );
    stoolLeg.position.set(-0.78, 0.22, 0.15);
    deskGroup.add(stoolTop, stoolLeg);

    // 小木书架托 + 立体精装 3D《奶蛙课本》（封面直接展示图二奶蛙！）
    const bookGroup = new THREE.Group();
    bookGroup.position.set(-0.04, 0.84, 0.05);
    bookGroup.rotation.y = -Math.PI / 2; // 封面正面朝向房间中央（-X）
    deskGroup.add(bookGroup);

    // 木质阅读书架托
    const easel = createToonBox(0.56, 0.42, 0.05, 0x8d6c3d);
    easel.position.set(0, 0.22, -0.14);
    easel.rotation.x = -0.35;
    bookGroup.add(easel);

    // 课本主体（奶蛋黄精装硬壳 + 白色书页侧边）
    const bookPivot = new THREE.Group();
    bookPivot.position.set(0, 0.27, -0.02);
    bookPivot.rotation.x = -0.35;
    bookGroup.add(bookPivot);

    const coverBack = createToonBox(0.5, 0.68, 0.08, 0xfbd450);
    const pages = createToonBox(0.47, 0.64, 0.065, 0xfffdf5, { edges: false });
    pages.position.set(0.015, 0, 0);
    bookPivot.add(coverBack, pages);

    // 书封面顶部标题条：「奶蛙课本」
    const titleTex = createCanvasTexture(256, 72, (ctx, w, h) => {
      ctx.fillStyle = '#fbd450';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#3a2f17';
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('📘 奶蛙课本', w / 2, h / 2);
    });
    const titleStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.44, 0.12),
      new THREE.MeshBasicMaterial({ map: titleTex })
    );
    titleStrip.position.set(0, 0.25, 0.046);
    bookPivot.add(titleStrip);

    // 封面核心插画：加载图二奶蛙原图（保持 402×560 原比例！）
    const coverTex = new THREE.TextureLoader().load('./posters/naiva-book-cover.jpg');
    coverTex.colorSpace = THREE.SRGBColorSpace;
    coverTex.anisotropy = 4;
    const coverH = 0.48;
    const coverW = coverH * (402 / 560);
    const coverArt = new THREE.Mesh(
      new THREE.PlaneGeometry(coverW, coverH),
      new THREE.MeshBasicMaterial({ map: coverTex })
    );
    coverArt.position.set(0, -0.05, 0.047);
    bookPivot.add(coverArt);

    // 书桌旁边一只小笔筒
    const penCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.065, 0.16, 10),
      createToonMaterial(0x88c083)
    );
    penCup.position.set(0.18, 0.9, -0.52);
    addHullOutline(penCup, 1.07);
    deskGroup.add(penCup);

    this._addCollider(1.15, 2.85, -0.1, 1.85);

    this._registerInteractable({
      id: 'room208-milkfrog-textbook',
      label: '翻开阅读《奶蛙课本》',
      object: deskGroup,
      position: new THREE.Vector3(1.25, 0.95, 0.85),
      radius: 2.35,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showModal(
          '📘 奶蛙大学必修 · 《奶蛙课本》',
          `
          <div style="text-align:center;margin-bottom:10px;">
            <img src="./posters/naiva-book-cover.jpg" alt="奶蛙课本封面" style="max-width:190px;border-radius:14px;border:3px solid #4a3c1e;display:block;margin:0 auto 8px;" />
          </div>
          <div class="notice-item">
            <strong>第一章 · 奶蛙经典体态学</strong>
            上窄下圆梨形身材，奶油麦色圆肚皮是能量核心，豆绿双眸常怀淡定与平和。
          </div>
          <div class="notice-item">
            <strong>第二章 · 双手捧肚礼仪（黑柴同步修习中）</strong>
            将两只小爪优雅地扶在圆滚滚肚皮两侧，即可瞬间获得双倍治愈气场与小区好人缘！
          </div>
          `
        );
      },
    });
  }

  /**
   * 东墙装裱图一黑柴高清萌照 + 角落狗粮水碗
   */
  _buildShibaPhotoAndCozyDecor() {
    const photoGroup = new THREE.Group();
    photoGroup.position.set(3.45, 2.02, -0.85);
    photoGroup.rotation.y = -Math.PI / 2;

    const imgH = 1.04;
    const imgW = imgH * (401 / 560);
    const frame = createToonBox(imgW + 0.1, imgH + 0.1, 0.05, 0x7b6430, { castShadow: false });
    const matBoard = createToonBox(imgW + 0.04, imgH + 0.04, 0.012, 0xfffdf6, {
      edges: false,
      castShadow: false,
    });
    matBoard.position.z = 0.03;

    const tex = new THREE.TextureLoader().load('./posters/heichai.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(imgW, imgH),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    art.position.z = 0.044;
    photoGroup.add(frame, matBoard, art);
    this.group.add(photoGroup);

    this._registerInteractable({
      id: 'room208-shiba-photo',
      label: '欣赏 208 房主小黑柴写真照',
      object: photoGroup,
      position: new THREE.Vector3(2.55, 1.85, -0.85),
      radius: 2.25,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showModal(
          '🐶 208 奶狗房 · 圆滚滚小黑柴写真',
          `<div style="text-align:center"><img src="./posters/heichai.jpg" alt="208黑柴" style="max-width:100%;max-height:58vh;border-radius:14px;border:3px solid #4a3c1e;display:block;margin:0 auto 8px;" /><p style="font-size:13px;color:#5e4d26;font-weight:700;">正在认真向奶蛙学习双手捧肚姿势的 208 房主小黑柴！</p></div>`
        );
      },
    });

    // 南侧小狗双联食盆
    const bowlTray = createToonBox(0.76, 0.06, 0.42, 0xedd39e);
    bowlTray.position.set(0.15, 0.03, 2.45);
    const b1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.1, 14),
      createToonMaterial(0xfbd450)
    );
    b1.position.set(-0.05, 0.09, 2.45);
    const b2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.1, 14),
      createToonMaterial(0x88c083)
    );
    b2.position.set(0.35, 0.09, 2.45);
    this.group.add(bowlTray, b1, b2);
  }

  _buildCeilingLamp() {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 16, 12),
      createToonMaterial(0xfff9db, { emissive: 0xffe08a, emissiveIntensity: 0.86 })
    );
    dome.scale.set(1.2, 0.44, 1.2);
    dome.position.set(0, 3.28, 0);
    addHullOutline(dome, 1.05);
    this.group.add(dome);

    this.roomLight = new THREE.PointLight(0xffe9c2, 1.9, 12, 1.35);
    this.roomLight.position.set(0, 2.9, 0);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.balconySkyMat) {
      if (mode === 'night') this.balconySkyMat.color.setHex(0x223052);
      else if (mode === 'dusk') this.balconySkyMat.color.setHex(0xffb48a);
      else this.balconySkyMat.color.setHex(0xffffff);
    }
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.3 : mode === 'dusk' ? 2.0 : 1.85;
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }
    if (this.balconyDoorPanel) {
      this.balconyDoorPanel.position.x +=
        (this.balconyDoorTargetX - this.balconyDoorPanel.position.x) * Math.min(1, dt * 7);
    }
    if (this.shibaTail) {
      this.shibaTail.rotation.y = Math.sin(elapsed * 4.2) * 0.28;
    }
    if (this.shibaGroup && this.shibaBounce > 0.001) {
      this.shibaBounce = Math.max(0, this.shibaBounce - dt * 2.3);
      const s = Math.sin(this.shibaBounce * Math.PI * 3) * 0.14 * this.shibaBounce;
      this.shibaGroup.scale.set(1 + s, 1 - s * 1.1, 1 + s);
      this.shibaGroup.position.y = 0.14 + Math.abs(s) * 0.35;
    } else if (this.shibaGroup) {
      this.shibaGroup.scale.set(1, 1, 1);
      this.shibaGroup.position.y = 0.14;
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
  }
}
