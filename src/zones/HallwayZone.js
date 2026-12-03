import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
  createHallwayTileTexture,
  createDoorplateTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 1（默认区域）：奶蛙小区 2F 公寓走廊
 */
export default class HallwayZone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'HallwayZone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -2.18, maxX: 2.18, minZ: -12.75, maxZ: 7.75 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(0.15, 0, 5.2), yaw: Math.PI },
      fromElevator: { position: new THREE.Vector3(0.0, 0, 6.85), yaw: Math.PI },
      fromRoom201: { position: new THREE.Vector3(-1.35, 0, 1.2), yaw: Math.PI / 2 },
      fromRoom202: { position: new THREE.Vector3(1.35, 0, 1.2), yaw: -Math.PI / 2 },
      fromRoom203: { position: new THREE.Vector3(-1.35, 0, -4.2), yaw: Math.PI / 2 },
      fromRoom206: { position: new THREE.Vector3(-1.35, 0, -9.6), yaw: Math.PI / 2 },
      fromRoom208: { position: new THREE.Vector3(1.35, 0, -9.6), yaw: -Math.PI / 2 },
    };

    this.myDoorPivot = null;
    this.myDoorTargetAngle = 0;
    this.door202Pivot = null;
    this.door202TargetAngle = 0;
    this.door203Pivot = null;
    this.door203TargetAngle = 0;
    this.door206Pivot = null;
    this.door206TargetAngle = 0;
    this.door208Pivot = null;
    this.door208TargetAngle = 0;
    this.elevLeftDoor = null;
    this.elevRightDoor = null;
    this.elevTargetOpen = 0;
    this.floatingBeacon = null;
    this.floatingBeacon202 = null;
    this.floatingBeacon203 = null;
    this.clouds = [];
    this.hallLights = [];
    this.windowSkyMat = null;
  }

  build() {
    this._buildArchitecture();
    this._buildDoor201();
    this._buildNeighborDoor202();
    this._buildNeighborDoor203();
    this._buildDoor206();
    this._buildDoor208();
    this._buildElevator();
    this._buildEndWindowAndPlants();
    this._buildVendingMachine();
    this._buildHallwayBenchAndUmbrellas();
    this._buildCeilingBeamsAndLamps();
  }

  _addCollider(minX, maxX, minZ, maxZ) {
    this.colliders.push({ minX, maxX, minZ, maxZ });
  }

  _registerInteractable(item) {
    // 递归标记 userData.interactableId 方便鼠标射线拾取
    item.object.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactableId = item.id;
      }
    });
    this.interactables.push(item);
  }

  _buildArchitecture() {
    const W = 5.2;
    const zMin = -13.5;
    const zMax = 8.5;
    const L = zMax - zMin; // 22.0m（扩建北翼新增 206 与 208 房）
    const zMid = (zMin + zMax) / 2; // -2.5
    const H = 3.4;

    // 1. 走廊格纹水磨石地板
    const floorTex = createHallwayTileTexture();
    floorTex.repeat.set(3, 12);
    const floorMat = createToonMaterial(0xffffff, { map: floorTex });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = zMid;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 走廊中央奶油麦色×奶蛋黄长地毯（带豆绿滚边点缀）
    const runnerTex = createCanvasTexture(
      256,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#f2deb4';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fbd450';
        ctx.fillRect(10, 0, 18, h);
        ctx.fillRect(w - 28, 0, 18, h);
        ctx.fillStyle = '#88c083';
        ctx.fillRect(32, 0, 6, h);
        ctx.fillRect(w - 38, 0, 6, h);
        ctx.strokeStyle = '#6e5a28';
        ctx.lineWidth = 4;
        ctx.setLineDash([16, 12]);
        ctx.beginPath();
        ctx.moveTo(46, 0);
        ctx.lineTo(46, h);
        ctx.moveTo(w - 46, 0);
        ctx.lineTo(w - 46, h);
        ctx.stroke();
      },
      1,
      5
    );
    const runner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 18.8),
      createToonMaterial(0xffffff, { map: runnerTex })
    );
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.014, zMid);
    runner.receiveShadow = true;
    this.group.add(runner);

    // 2. 走廊墙壁贴图（上半奶白 + 下半奶蛋黄护墙板 + 橄榄棕木质腰线）
    const wallTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        // 上半墙温暖奶白
        ctx.fillStyle = '#fff9e6';
        ctx.fillRect(0, 0, w, h * 0.65);

        // 下半墙奶蛋黄护墙板
        ctx.fillStyle = '#f9dc7a';
        ctx.fillRect(0, h * 0.65, w, h * 0.35);

        // 护墙板竖格线（暖麦金色）
        ctx.strokeStyle = '#dfba50';
        ctx.lineWidth = 4;
        for (let x = 0; x < w; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, h * 0.65);
          ctx.lineTo(x, h);
          ctx.stroke();
        }

        // 橄榄棕木质腰线
        ctx.fillStyle = '#78622e';
        ctx.fillRect(0, h * 0.63, w, 16);
        ctx.strokeStyle = '#46381c';
        ctx.lineWidth = 3;
        ctx.strokeRect(0, h * 0.63, w, 16);

        // 橄榄棕踢脚线
        ctx.fillStyle = '#6c5827';
        ctx.fillRect(0, h - 22, w, 22);
      },
      7,
      1
    );

    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    // 左墙
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, L), wallMat);
    leftWall.position.set(-W / 2 - 0.12, H / 2, zMid);
    leftWall.receiveShadow = true;
    this.group.add(leftWall);

    // 右墙
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, L), wallMat);
    rightWall.position.set(W / 2 + 0.12, H / 2, zMid);
    rightWall.receiveShadow = true;
    this.group.add(rightWall);

    // 后墙（电梯一侧，严丝合缝包住左右墙端面）
    const endWallMat = createToonMaterial(0xfff6dc);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.48, H, 0.24), endWallMat);
    backWall.position.set(0, H / 2, zMax + 0.12);
    backWall.receiveShadow = true;
    this.group.add(backWall);

    // 前墙（大窗户框周围四块墙面：x = -1.5 ~ +1.5, y = 1.05 ~ 2.75，严格分段零共面重叠）
    const frontBottom = createToonBox(W + 0.48, 1.05, 0.24, 0xf8da74, {
      edges: false,
      castShadow: false,
    });
    frontBottom.position.set(0, 0.525, zMin - 0.12);
    const frontTop = createToonBox(W + 0.48, 0.65, 0.24, 0xfff6dc, {
      edges: false,
      castShadow: false,
    });
    frontTop.position.set(0, H - 0.325, zMin - 0.12);
    const frontLeft = createToonBox(1.34, H - 1.7, 0.24, 0xfff6dc, {
      edges: false,
      castShadow: false,
    });
    frontLeft.position.set(-2.17, 1.05 + (H - 1.7) / 2, zMin - 0.12);
    const frontRight = createToonBox(1.34, H - 1.7, 0.24, 0xfff6dc, {
      edges: false,
      castShadow: false,
    });
    frontRight.position.set(2.17, 1.05 + (H - 1.7) / 2, zMin - 0.12);
    this.group.add(frontBottom, frontTop, frontLeft, frontRight);

    // 天花板（单面朝下，方便高空查看而不遮挡）
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, L + 0.2),
      createToonMaterial(0xfff9ee)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, H, zMid);
    this.group.add(ceiling);
  }

  /**
   * 201 我的房间大门（可点击 / 按 E 开门并触发分区域动态加载进入 MyRoomZone）
   */
  _buildDoor201() {
    const z = 1.2;
    const x = -2.56;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, z);
    this.group.add(doorGroup);

    // 门框（橄榄棕）
    const frameColor = 0x7b6430;
    const leftPost = createToonBox(0.18, 2.38, 0.14, frameColor);
    leftPost.position.set(0, 1.19, -0.66);
    const rightPost = createToonBox(0.18, 2.38, 0.14, frameColor);
    rightPost.position.set(0, 1.19, 0.66);
    const topBar = createToonBox(0.22, 0.16, 1.48, frameColor);
    topBar.position.set(0, 2.36, 0);
    doorGroup.add(leftPost, rightPost, topBar);

    // 门后深色过渡背板（开门时看到柔和奶黄暖光）
    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 2.28),
      new THREE.MeshBasicMaterial({ color: 0xffe999 })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.14, 0);
    doorGroup.add(backing);

    // 门扇轴心（可旋转打开：奶蛋黄主门 + 麦色肚皮镶板）
    this.myDoorPivot = new THREE.Group();
    this.myDoorPivot.position.set(0.02, 0, -0.58);
    doorGroup.add(this.myDoorPivot);

    const doorPanel = createToonBox(0.1, 2.24, 1.16, 0xfbd450);
    doorPanel.position.set(0, 1.12, 0.58);
    this.myDoorPivot.add(doorPanel);

    // 门板装饰凹凸块（浅奶油麦色）
    const upperInset = createToonBox(0.13, 0.72, 0.78, 0xf2ddb0);
    upperInset.position.set(0.01, 1.66, 0.58);
    const lowerInset = createToonBox(0.13, 0.72, 0.78, 0xf2ddb0);
    lowerInset.position.set(0.01, 0.64, 0.58);
    this.myDoorPivot.add(upperInset, lowerInset);

    // 豆绿色眼眸呼应小花环
    const wreath = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.055, 8, 18),
      createToonMaterial(0x86bf80)
    );
    wreath.rotation.y = Math.PI / 2;
    wreath.position.set(0.08, 1.66, 0.58);
    addHullOutline(wreath, 1.08);
    this.myDoorPivot.add(wreath);

    // 橄榄棕小蝴蝶结
    const bow = createToonBox(0.06, 0.08, 0.14, 0x6e5a28);
    bow.position.set(0.11, 1.47, 0.58);
    this.myDoorPivot.add(bow);

    // 橄榄金圆门把手
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 12, 10),
      createToonMaterial(0x6e5a28)
    );
    knob.position.set(0.1, 1.06, 1.02);
    addHullOutline(knob, 1.1);
    this.myDoorPivot.add(knob);

    // 发光门牌 "201 作者的房间"
    const plateTex = createDoorplateTexture('201', '作者的房间', '#ffe16b');
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.3, 0.62),
      createToonMaterial(0xffffff, { map: plateTex })
    );
    plate.position.set(0.06, 2.58, 0);
    addCartoonEdges(plate);
    doorGroup.add(plate);

    // 门口欢迎脚垫（麦色底 + 橄榄棕框 + 豆绿点缀）
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#efd8a4';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3c1e';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💛 WELCOME', w / 2, h / 2);
    });
    const doormat = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.03, 0.75),
      createToonMaterial(0xffffff, { map: matTex })
    );
    doormat.position.set(0.68, 0.015, 0);
    doormat.rotation.y = Math.PI / 2;
    doormat.receiveShadow = true;
    addCartoonEdges(doormat);
    doorGroup.add(doormat);

    // 门口暖光壁灯
    const sconce = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      createToonMaterial(0xfff1b0, { emissive: 0xffcf6e, emissiveIntensity: 0.75 })
    );
    sconce.position.set(0.14, 2.15, 0.92);
    addHullOutline(sconce, 1.08);
    doorGroup.add(sconce);

    // 门口悬浮小菱形引导标（让玩家一眼看到自己房间）
    this.floatingBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      createToonMaterial(0xffe066, { emissive: 0xffbb33, emissiveIntensity: 0.5 })
    );
    this.floatingBeacon.position.set(0.55, 2.48, 0);
    addHullOutline(this.floatingBeacon, 1.1);
    doorGroup.add(this.floatingBeacon);

    this._registerInteractable({
      id: 'door-201',
      label: '进入 201 作者的房间',
      object: doorGroup,
      position: new THREE.Vector3(-1.85, 1.2, z),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.myDoorTargetAngle = -Math.PI * 0.48;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🚪', '打开 201 房门，正在加载作者的房间...');
        setTimeout(() => {
          this.context.enterZone('myRoom', 'fromHallway');
        }, 320);
      },
    });
  }

  /**
   * 202 干脆面的房间（小狸花猫的家，可开门进入并玩小游戏赚金币）
   */
  _buildNeighborDoor202() {
    const z = 1.2;
    const x = 2.56;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, z);
    this.group.add(doorGroup);

    // 橄榄棕门框
    const frameColor = 0x7b6430;
    const leftPost = createToonBox(0.18, 2.38, 0.14, frameColor);
    leftPost.position.set(0, 1.19, -0.66);
    const rightPost = createToonBox(0.18, 2.38, 0.14, frameColor);
    rightPost.position.set(0, 1.19, 0.66);
    const topBar = createToonBox(0.22, 0.16, 1.48, frameColor);
    topBar.position.set(0, 2.36, 0);
    doorGroup.add(leftPost, rightPost, topBar);

    // 门后暖色过渡背板
    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 2.28),
      new THREE.MeshBasicMaterial({ color: 0xf6e4c4 })
    );
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.02, 1.14, 0);
    doorGroup.add(backing);

    // 门扇轴心（可旋转打开）
    this.door202Pivot = new THREE.Group();
    this.door202Pivot.position.set(-0.02, 0, -0.58);
    doorGroup.add(this.door202Pivot);

    const doorPanel = createToonBox(0.1, 2.24, 1.16, 0xe8c794);
    doorPanel.position.set(0, 1.12, 0.58);
    this.door202Pivot.add(doorPanel);

    const upperInset = createToonBox(0.13, 0.72, 0.78, 0xf7e7c8);
    upperInset.position.set(-0.01, 1.66, 0.58);
    const lowerInset = createToonBox(0.13, 0.72, 0.78, 0xf7e7c8);
    lowerInset.position.set(-0.01, 0.64, 0.58);
    this.door202Pivot.add(upperInset, lowerInset);

    // 狸花小猫耳挂牌装饰
    const catHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 10),
      createToonMaterial(0x9b7a54)
    );
    catHead.scale.set(0.45, 0.9, 1.05);
    catHead.position.set(-0.08, 1.66, 0.58);
    addHullOutline(catHead, 1.08);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 6), createToonMaterial(0x7c5f3d));
    earL.position.set(-0.09, 1.81, 0.48);
    const earR = earL.clone();
    earR.position.set(-0.09, 1.81, 0.68);
    this.door202Pivot.add(catHead, earL, earR);

    // 门把手
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 12, 10),
      createToonMaterial(0x6e5a28)
    );
    knob.position.set(-0.1, 1.06, 1.02);
    addHullOutline(knob, 1.1);
    this.door202Pivot.add(knob);

    // 门牌 "202 干脆面的房间"
    const plateTex = createDoorplateTexture('202', '干脆面的房间', '#f3dfb6');
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.3, 0.62),
      createToonMaterial(0xffffff, { map: plateTex })
    );
    plate.position.set(-0.06, 2.58, 0);
    addCartoonEdges(plate);
    doorGroup.add(plate);

    // 门口脚垫（朝向走廊正面阅读）
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#e7cfa2';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3c1e';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🐱 干脆面 202', w / 2, h / 2);
    });
    const doormat = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.03, 0.75),
      createToonMaterial(0xffffff, { map: matTex })
    );
    doormat.position.set(-0.68, 0.015, 0);
    doormat.rotation.y = -Math.PI / 2;
    doormat.receiveShadow = true;
    addCartoonEdges(doormat);
    doorGroup.add(doormat);

    // 门口悬浮金币引导标（提示内有赚金币小游戏）
    this.floatingBeacon202 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.05, 16),
      createToonMaterial(0xfbd450, { emissive: 0xf5b83d, emissiveIntensity: 0.45 })
    );
    this.floatingBeacon202.rotation.z = Math.PI / 2;
    this.floatingBeacon202.position.set(-0.55, 2.48, 0);
    addHullOutline(this.floatingBeacon202, 1.1);
    doorGroup.add(this.floatingBeacon202);

    this._registerInteractable({
      id: 'door-202',
      label: '进入 202 干脆面的房间',
      object: doorGroup,
      position: new THREE.Vector3(1.85, 1.2, z),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.door202TargetAngle = Math.PI * 0.48;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🐱', '推开 202 房门，去干脆面的房间串门赚金币...');
        setTimeout(() => {
          this.context.enterZone('room202', 'fromHallway');
        }, 320);
      },
    });
  }

  /**
   * 203 奶蛋的房间（圆滚滚小黄蛋奶蛋的家，可开门进入）
   */
  _buildNeighborDoor203() {
    const z = -4.2;
    const x = -2.56;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, z);
    this.group.add(doorGroup);

    // 橄榄棕门框
    const frameColor = 0x7b6430;
    const leftPost = createToonBox(0.18, 2.38, 0.14, frameColor);
    leftPost.position.set(0, 1.19, -0.66);
    const rightPost = createToonBox(0.18, 2.38, 0.14, frameColor);
    rightPost.position.set(0, 1.19, 0.66);
    const topBar = createToonBox(0.22, 0.16, 1.48, frameColor);
    topBar.position.set(0, 2.36, 0);
    doorGroup.add(leftPost, rightPost, topBar);

    // 门后柔蓝奶油暖光背板
    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 2.28),
      new THREE.MeshBasicMaterial({ color: 0xe6f2ff })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.14, 0);
    doorGroup.add(backing);

    // 门扇轴心（宝宝蓝 × 奶油蛋黄配色，呼应奶蛋冬日围巾）
    this.door203Pivot = new THREE.Group();
    this.door203Pivot.position.set(0.02, 0, -0.58);
    doorGroup.add(this.door203Pivot);

    const doorPanel = createToonBox(0.1, 2.24, 1.16, 0xb8d4f0);
    doorPanel.position.set(0, 1.12, 0.58);
    this.door203Pivot.add(doorPanel);

    const upperInset = createToonBox(0.13, 0.72, 0.78, 0xfff4cf);
    upperInset.position.set(0.01, 1.66, 0.58);
    const lowerInset = createToonBox(0.13, 0.72, 0.78, 0xfff4cf);
    lowerInset.position.set(0.01, 0.64, 0.58);
    this.door203Pivot.add(upperInset, lowerInset);

    // 门上迷你圆滚滚奶蛋挂饰
    const eggBadge = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 14, 12),
      createToonMaterial(0xfcd568)
    );
    eggBadge.scale.set(0.45, 1.15, 0.92);
    eggBadge.position.set(0.09, 1.66, 0.58);
    addHullOutline(eggBadge, 1.08);
    this.door203Pivot.add(eggBadge);

    [-0.055, 0.055].forEach((ez) => {
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), createToonMaterial(0x57a436));
      iris.position.set(0.155, 1.71, 0.58 + ez);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), createToonMaterial(0x1b1711));
      pupil.position.set(0.172, 1.71, 0.58 + ez);
      this.door203Pivot.add(iris, pupil);
    });

    // 金色门把手
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 12, 10),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(0.1, 1.06, 1.02);
    addHullOutline(knob, 1.1);
    this.door203Pivot.add(knob);

    // 门牌 "203 奶蛋的房间"
    const plateTex = createDoorplateTexture('203', '奶蛋的房间', '#d7e9fc');
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.3, 0.62),
      createToonMaterial(0xffffff, { map: plateTex })
    );
    plate.position.set(0.06, 2.58, 0);
    addCartoonEdges(plate);
    doorGroup.add(plate);

    // 门口脚垫（面向走廊正面阅读）
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#dcebfa';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3c1e';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🥚 奶蛋 203', w / 2, h / 2);
    });
    const doormat = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.03, 0.75),
      createToonMaterial(0xffffff, { map: matTex })
    );
    doormat.position.set(0.68, 0.015, 0);
    doormat.rotation.y = Math.PI / 2;
    doormat.receiveShadow = true;
    addCartoonEdges(doormat);
    doorGroup.add(doormat);

    // 门口悬浮小奶蛋引导标
    this.floatingBeacon203 = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      createToonMaterial(0xfcd568, { emissive: 0xf5b83d, emissiveIntensity: 0.45 })
    );
    this.floatingBeacon203.scale.set(0.88, 1.18, 0.88);
    this.floatingBeacon203.position.set(0.55, 2.48, 0);
    addHullOutline(this.floatingBeacon203, 1.1);
    doorGroup.add(this.floatingBeacon203);

    this._registerInteractable({
      id: 'door-203',
      label: '进入 203 奶蛋的房间',
      object: doorGroup,
      position: new THREE.Vector3(-1.85, 1.2, z),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.door203TargetAngle = -Math.PI * 0.48;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🥚', '推开 203 房门，去奶蛋的小窝串门...');
        setTimeout(() => {
          this.context.enterZone('room203', 'fromHallway');
        }, 320);
      },
    });
  }

  /**
   * 扩建新翼左墙：206 juicy浴室大门（z = -9.6）
   */
  _buildDoor206() {
    const z = -9.6;
    const x = -2.56;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0x7b6430;
    const leftPost = createToonBox(0.18, 2.38, 0.14, frameColor);
    leftPost.position.set(0, 1.19, -0.66);
    const rightPost = createToonBox(0.18, 2.38, 0.14, frameColor);
    rightPost.position.set(0, 1.19, 0.66);
    const topBar = createToonBox(0.22, 0.16, 1.48, frameColor);
    topBar.position.set(0, 2.36, 0);
    doorGroup.add(leftPost, rightPost, topBar);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 2.28),
      new THREE.MeshBasicMaterial({ color: 0xe3f6f1 })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.14, 0);
    doorGroup.add(backing);

    this.door206Pivot = new THREE.Group();
    this.door206Pivot.position.set(0.02, 0, -0.58);
    doorGroup.add(this.door206Pivot);

    const doorPanel = createToonBox(0.1, 2.24, 1.16, 0xbfe6dc);
    doorPanel.position.set(0, 1.12, 0.58);
    const upperInset = createToonBox(0.13, 0.72, 0.78, 0xfff8e2);
    upperInset.position.set(0.01, 1.66, 0.58);
    const lowerInset = createToonBox(0.13, 0.72, 0.78, 0xfff8e2);
    lowerInset.position.set(0.01, 0.64, 0.58);

    // 门上三颗泡泡装饰珠
    [
      [0.09, 1.72, 0.52, 0.085, 0x9be5f2],
      [0.09, 1.58, 0.66, 0.062, 0xfbd450],
      [0.09, 1.78, 0.66, 0.048, 0xffffff],
    ].forEach(([bx, by, bz, br, col]) => {
      const bub = new THREE.Mesh(new THREE.SphereGeometry(br, 10, 8), createToonMaterial(col));
      bub.position.set(bx, by, bz);
      addHullOutline(bub, 1.08);
      this.door206Pivot.add(bub);
    });

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 12, 10),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(0.1, 1.06, 1.02);
    addHullOutline(knob, 1.1);
    this.door206Pivot.add(doorPanel, upperInset, lowerInset, knob);

    const plateTex = createDoorplateTexture('206', 'juicy浴室 🛁', '#d6f4ed');
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.3, 0.68),
      createToonMaterial(0xffffff, { map: plateTex })
    );
    plate.position.set(0.06, 2.58, 0);
    addCartoonEdges(plate);
    doorGroup.add(plate);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#dff5ef';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#384a45';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛁 206 juicy浴室', w / 2, h / 2);
    });
    const doormat = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.03, 0.75),
      createToonMaterial(0xffffff, { map: matTex })
    );
    doormat.position.set(0.68, 0.015, 0);
    doormat.rotation.y = Math.PI / 2;
    doormat.receiveShadow = true;
    addCartoonEdges(doormat);
    doorGroup.add(doormat);

    this._registerInteractable({
      id: 'door-206',
      label: '进入 206 juicy浴室',
      object: doorGroup,
      position: new THREE.Vector3(-1.85, 1.2, z),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.door206TargetAngle = -Math.PI * 0.48;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🛁', '推开 206 房门，欢迎来到 juicy浴室...');
        setTimeout(() => {
          this.context.enterZone('room206', 'fromHallway');
        }, 320);
      },
    });
  }

  /**
   * 扩建新翼右墙：208 奶狗房大门（暂空置，z = -9.6）
   */
  _buildDoor208() {
    const z = -9.6;
    const x = 2.56;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0x7b6430;
    const leftPost = createToonBox(0.18, 2.38, 0.14, frameColor);
    leftPost.position.set(0, 1.19, -0.66);
    const rightPost = createToonBox(0.18, 2.38, 0.14, frameColor);
    rightPost.position.set(0, 1.19, 0.66);
    const topBar = createToonBox(0.22, 0.16, 1.48, frameColor);
    topBar.position.set(0, 2.36, 0);
    doorGroup.add(leftPost, rightPost, topBar);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 2.28),
      new THREE.MeshBasicMaterial({ color: 0xfff3d8 })
    );
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.02, 1.14, 0);
    doorGroup.add(backing);

    this.door208Pivot = new THREE.Group();
    this.door208Pivot.position.set(-0.02, 0, -0.58);
    doorGroup.add(this.door208Pivot);

    const doorPanel = createToonBox(0.1, 2.24, 1.16, 0xf2d5a4);
    doorPanel.position.set(0, 1.12, 0.58);
    const upperInset = createToonBox(0.13, 0.72, 0.78, 0xfff5e0);
    upperInset.position.set(-0.01, 1.66, 0.58);
    const lowerInset = createToonBox(0.13, 0.72, 0.78, 0xfff5e0);
    lowerInset.position.set(-0.01, 0.64, 0.58);

    // 门上小奶狗肉垫挂饰
    const pawPad = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 8),
      createToonMaterial(0x9e7144)
    );
    pawPad.scale.set(0.42, 0.9, 1.05);
    pawPad.position.set(-0.09, 1.63, 0.58);
    this.door208Pivot.add(pawPad);
    [
      [-0.08, 0.085],
      [-0.03, 0.115],
      [0.03, 0.115],
      [0.08, 0.085],
    ].forEach(([dz, dy]) => {
      const toe = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 8, 8),
        createToonMaterial(0x9e7144)
      );
      toe.scale.set(0.45, 1, 1);
      toe.position.set(-0.09, 1.63 + dy, 0.58 + dz);
      this.door208Pivot.add(toe);
    });

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 12, 10),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(-0.1, 1.06, 1.02);
    addHullOutline(knob, 1.1);
    this.door208Pivot.add(doorPanel, upperInset, lowerInset, knob);

    const plateTex = createDoorplateTexture('208', '奶狗房 · 黑柴 🐶', '#ffe9bd');
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.3, 0.68),
      createToonMaterial(0xffffff, { map: plateTex })
    );
    plate.position.set(-0.06, 2.58, 0);
    addCartoonEdges(plate);
    doorGroup.add(plate);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#fae8c4';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3c1e';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🐶 208 奶狗房', w / 2, h / 2);
    });
    const doormat = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.03, 0.75),
      createToonMaterial(0xffffff, { map: matTex })
    );
    doormat.position.set(-0.68, 0.015, 0);
    doormat.rotation.y = -Math.PI / 2;
    doormat.receiveShadow = true;
    addCartoonEdges(doormat);
    doorGroup.add(doormat);

    this._registerInteractable({
      id: 'door-208',
      label: '进入 208 奶狗房（黑柴 & 沙滩阳台）',
      object: doorGroup,
      position: new THREE.Vector3(1.85, 1.2, z),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.door208TargetAngle = Math.PI * 0.48;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🐶', '推开 208 奶狗房门，去看看圆滚滚小黑柴和沙滩海景阳台...');
        setTimeout(() => {
          this.context.enterZone('room208', 'fromHallway');
        }, 320);
      },
    });
  }

  _createNeighborDoor({ x, z, side, doorColor, insetColor, roomNo, subtitle, plateBg }) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    // side = -1 在左墙面向 +X；side = +1 在右墙面向 -X
    if (side === 1) {
      g.rotation.y = Math.PI;
    }
    this.group.add(g);

    const frameColor = 0x7b6430;
    const lp = createToonBox(0.18, 2.38, 0.14, frameColor);
    lp.position.set(0, 1.19, -0.64);
    const rp = createToonBox(0.18, 2.38, 0.14, frameColor);
    rp.position.set(0, 1.19, 0.64);
    const tb = createToonBox(0.22, 0.16, 1.44, frameColor);
    tb.position.set(0, 2.36, 0);
    g.add(lp, rp, tb);

    const panel = createToonBox(0.1, 2.24, 1.14, doorColor);
    panel.position.set(0.02, 1.12, 0);
    const inset1 = createToonBox(0.13, 0.72, 0.76, insetColor);
    inset1.position.set(0.03, 1.64, 0);
    const inset2 = createToonBox(0.13, 0.72, 0.76, insetColor);
    inset2.position.set(0.03, 0.64, 0);
    g.add(panel, inset1, inset2);

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0xffe07d)
    );
    knob.position.set(0.12, 1.06, 0.42);
    addHullOutline(knob, 1.1);
    g.add(knob);

    const plateTex = createDoorplateTexture(roomNo, subtitle, plateBg);
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.28, 0.56),
      createToonMaterial(0xffffff, { map: plateTex })
    );
    plate.position.set(0.06, 2.56, 0);
    addCartoonEdges(plate);
    g.add(plate);

    return g;
  }

  /**
   * 电梯间（走廊后方 z = 8.4）
   */
  _buildElevator() {
    const elevGroup = new THREE.Group();
    elevGroup.position.set(0, 0, 8.36);
    this.group.add(elevGroup);

    const elevFrameLeft = createToonBox(0.22, 2.36, 0.22, 0x7b6430);
    elevFrameLeft.position.set(-1.04, 1.18, 0);
    const elevFrameRight = createToonBox(0.22, 2.36, 0.22, 0x7b6430);
    elevFrameRight.position.set(1.04, 1.18, 0);
    const elevFrameTop = createToonBox(2.3, 0.2, 0.24, 0x7b6430);
    elevFrameTop.position.set(0, 2.46, 0);
    elevGroup.add(elevFrameLeft, elevFrameRight, elevFrameTop);

    // 轿厢暖光背板（开门后可见）
    const cabinBack = new THREE.Mesh(
      new THREE.PlaneGeometry(1.88, 2.36),
      new THREE.MeshBasicMaterial({ color: 0xfff0be })
    );
    cabinBack.rotation.y = Math.PI;
    cabinBack.position.set(0, 1.18, 0.04);
    elevGroup.add(cabinBack);

    this.elevLeftDoor = createToonBox(0.92, 2.32, 0.08, 0xf2dfb5);
    this.elevLeftDoor.position.set(-0.48, 1.16, -0.05);
    this.elevRightDoor = createToonBox(0.92, 2.32, 0.08, 0xf2dfb5);
    this.elevRightDoor.position.set(0.48, 1.16, -0.05);
    elevGroup.add(this.elevLeftDoor, this.elevRightDoor);

    // 2F 显示屏
    const dispTex = createCanvasTexture(128, 64, (ctx, w, h) => {
      ctx.fillStyle = '#2c2522';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffbe55';
      ctx.font = 'bold 38px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('2F ▲', w / 2, h / 2);
    });
    const disp = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.24, 0.08),
      createToonMaterial(0xffffff, { map: dispTex, emissive: 0x332211, emissiveIntensity: 0.4 })
    );
    disp.position.set(0, 2.74, -0.06);
    addCartoonEdges(disp);
    elevGroup.add(disp);

    // 呼叫按钮
    const btnPanel = createToonBox(0.18, 0.34, 0.08, 0xf2ebe0);
    btnPanel.position.set(1.36, 1.25, -0.02);
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.06, 12),
      createToonMaterial(0xff926b, { emissive: 0xff6b3d, emissiveIntensity: 0.5 })
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.set(1.36, 1.25, -0.07);
    elevGroup.add(btnPanel, btn);

    this._registerInteractable({
      id: 'elevator-2f',
      label: '乘坐电梯（B1 / 1F / 2F / 3F / 4F）',
      object: elevGroup,
      position: new THREE.Vector3(0, 1.2, 7.6),
      radius: 2.4,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.context.soundFX.playChime();
        if (typeof this.context.openElevatorModal === 'function') {
          this.context.openElevatorModal('2F', () => {
            this.elevTargetOpen = 1;
          });
        }
      },
    });
  }

  /**
   * 走廊尽头阳光窗、卡通云朵与奶蛙吉祥物盆栽
   */
  _buildEndWindowAndPlants() {
    const z = -13.45;

    // 窗外天空背景板
    const skyTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#72c5f7');
      grad.addColorStop(0.65, '#bfe9ff');
      grad.addColorStop(1, '#fff2d6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const skyBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.2), this.windowSkyMat);
    skyBackdrop.position.set(0, 2.0, z - 1.2);
    this.group.add(skyBackdrop);

    // 窗外缓缓飘动的卡通云朵
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 3; i++) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), cloudMat);
      s2.position.set(-0.28, -0.06, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), cloudMat);
      s3.position.set(0.28, -0.05, 0);
      cg.add(s1, s2, s3);
      cg.position.set(-1.6 + i * 1.5, 2.15 + (i % 2) * 0.3, z - 0.75);
      cg.userData.baseX = cg.position.x;
      cg.userData.speed = 0.25 + i * 0.08;
      this.group.add(cg);
      this.clouds.push(cg);
    }

    // 窗格
    const sashColor = 0xfff8eb;
    const sill = createToonBox(3.4, 0.12, 0.36, 0xf0c98d);
    sill.position.set(0, 1.06, z + 0.05);
    const vBar = createToonBox(0.08, 1.72, 0.09, sashColor);
    vBar.position.set(0, 1.9, z);
    const hBar = createToonBox(3.04, 0.08, 0.06, sashColor);
    hBar.position.set(0, 1.9, z);
    this.group.add(sill, vBar, hBar);

    // 两盆卡通龟背竹盆栽
    [-1.75, 1.75].forEach((px) => {
      const plant = this._createCartoonPlant();
      plant.position.set(px, 0, -12.85);
      this.group.add(plant);
      this._addCollider(px - 0.38, px + 0.38, -13.3, -12.45);
    });

    // 窗台上的奶黄胖肚肚陶瓷小摆件（还原角色梨形体态、麦色肚皮、豆绿眼眸、橄榄棕小爪）
    const mascot = new THREE.Group();
    mascot.position.set(0, 1.12, -13.35);
    const mLower = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 14, 12),
      createToonMaterial(0xf5bb3d)
    );
    mLower.scale.set(1.05, 0.95, 0.98);
    mLower.position.y = 0.19;
    addHullOutline(mLower, 1.07);

    const mUpper = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 14, 12),
      createToonMaterial(0xfbd450)
    );
    mUpper.scale.set(0.95, 1.15, 0.95);
    mUpper.position.y = 0.36;
    addHullOutline(mUpper, 1.07);

    const mBelly = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 12, 10),
      createToonMaterial(0xedd39e)
    );
    mBelly.scale.set(0.95, 1.0, 0.55);
    mBelly.position.set(0, 0.21, 0.13);

    mascot.add(mLower, mUpper, mBelly);
    [-0.085, 0.085].forEach((ex) => {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), createToonMaterial(0x88c083));
      ew.position.set(ex, 0.42, 0.095);
      const ep = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), createToonMaterial(0x1f1b13));
      ep.position.set(ex, 0.42, 0.13);
      mascot.add(ew, ep);
    });
    // 橄榄棕小手扶着圆肚肚
    [-0.12, 0.12].forEach((hx) => {
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), createToonMaterial(0x6e5a28));
      hand.position.set(hx, 0.23, 0.14);
      mascot.add(hand);
    });
    this.group.add(mascot);
  }

  _createCartoonPlant() {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.21, 0.42, 12),
      createToonMaterial(0xe38b5c)
    );
    pot.position.y = 0.21;
    pot.castShadow = true;
    addHullOutline(pot, 1.06);
    g.add(pot);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.3, 0.08, 12),
      createToonMaterial(0xf0a173)
    );
    rim.position.y = 0.41;
    addHullOutline(rim, 1.05);
    g.add(rim);

    const leafMat = createToonMaterial(0x52b868);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), leafMat);
      leaf.scale.set(0.65, 1.35, 0.32);
      leaf.position.set(Math.cos(angle) * 0.22, 0.68 + (i % 2) * 0.14, Math.sin(angle) * 0.22);
      leaf.rotation.set(Math.sin(angle) * 0.4, angle, -Math.cos(angle) * 0.4);
      leaf.castShadow = true;
      addHullOutline(leaf, 1.07);
      g.add(leaf);
    }
    return g;
  }

  /**
   * 复古卡通自动贩卖机（可互动买饮料）
   */
  _buildVendingMachine() {
    const z = -4.6;
    const x = 2.12;
    const vm = new THREE.Group();
    vm.position.set(x, 0, z);
    this.group.add(vm);

    const body = createToonBox(0.84, 2.05, 1.15, 0xfbd450);
    body.position.y = 1.025;
    vm.add(body);

    const topCap = createToonBox(0.88, 0.16, 1.2, 0x7b6430);
    topCap.position.y = 2.1;
    vm.add(topCap);

    // 顶部醒目「🪙 金币道具贩卖机」灯箱招牌
    const vmSignTex = createCanvasTexture(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#4a3c1e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbd450';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#fff5cc';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🪙 金币道具贩卖机', w / 2, h / 2);
    });
    const vmSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.24, 1.08),
      createToonMaterial(0xffffff, { map: vmSignTex, emissive: 0x3b2d12, emissiveIntensity: 0.35 })
    );
    vmSign.position.set(-0.36, 2.3, 0);
    addCartoonEdges(vmSign);
    vm.add(vmSign);

    // 贩卖机陈列橱窗贴图
    const frontTex = createCanvasTexture(256, 384, (ctx, w, h) => {
      ctx.fillStyle = '#e8fbff';
      ctx.fillRect(0, 0, w, h);
      const colors = ['#ff8fa3', '#9be89d', '#ffe066', '#8ecae6', '#ffb703', '#c8a8ff'];
      for (let row = 0; row < 3; row++) {
        const y = 32 + row * 95;
        ctx.fillStyle = '#5c4e44';
        ctx.fillRect(10, y + 62, w - 20, 10);
        for (let col = 0; col < 4; col++) {
          ctx.fillStyle = colors[(row * 4 + col) % colors.length];
          ctx.fillRect(24 + col * 54, y + 12, 34, 48);
          ctx.strokeStyle = '#362e29';
          ctx.lineWidth = 3;
          ctx.strokeRect(24 + col * 54, y + 12, 34, 48);
        }
      }
      // 取货口
      ctx.fillStyle = '#3b332e';
      ctx.fillRect(26, h - 66, w - 52, 44);
    });

    const display = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 1.55),
      createToonMaterial(0xffffff, { map: frontTex, emissive: 0x334444, emissiveIntensity: 0.28 })
    );
    display.rotation.y = -Math.PI / 2;
    display.position.set(-0.43, 1.1, 0);
    vm.add(display);

    this._addCollider(x - 0.5, x + 0.5, z - 0.65, z + 0.65);

    this._registerInteractable({
      id: 'vending-machine',
      label: '🥤 打开 2F「金币道具贩卖机」（买 3D 道具 / 加速 / 盲盒）',
      object: vm,
      position: new THREE.Vector3(1.5, 1.1, z),
      radius: 2.1,
      onInteract: () => {
        this.context.soundFX.playPop();
        if (typeof this.context.openVendingMachine === 'function') {
          this.context.openVendingMachine();
        }
      },
    });
  }

  /**
   * 走廊木质长椅与彩色伞桶
   */
  _buildHallwayBenchAndUmbrellas() {
    // 长椅 (右侧 z = 4.6)
    const bench = new THREE.Group();
    bench.position.set(2.15, 0, 4.6);
    const seat = createToonBox(0.56, 0.08, 1.6, 0xe8b97e);
    seat.position.y = 0.46;
    const leg1 = createToonBox(0.46, 0.44, 0.1, 0xc79256);
    leg1.position.set(0, 0.22, -0.62);
    const leg2 = createToonBox(0.46, 0.44, 0.1, 0xc79256);
    leg2.position.set(0, 0.22, 0.62);
    bench.add(seat, leg1, leg2);
    this.group.add(bench);
    this._addCollider(1.78, 2.55, 3.7, 5.5);

    // 左侧小伞桶 (z = 4.2)
    const stand = new THREE.Group();
    stand.position.set(-2.18, 0, 4.2);
    const bucket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.15, 0.52, 12),
      createToonMaterial(0x88c083)
    );
    bucket.position.y = 0.26;
    bucket.castShadow = true;
    addHullOutline(bucket, 1.07);
    stand.add(bucket);

    // 两把可爱雨伞（奶蛋黄 + 橄榄棕）
    [
      { color: 0xfbd450, x: -0.05, rz: 0.12 },
      { color: 0x7b6430, x: 0.06, rz: -0.14 },
    ].forEach((u) => {
      const umb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.055, 0.78, 8),
        createToonMaterial(u.color)
      );
      umb.position.set(u.x, 0.48, 0);
      umb.rotation.z = u.rz;
      addHullOutline(umb, 1.08);
      stand.add(umb);
    });
    this.group.add(stand);
    this._addCollider(-2.5, -1.85, 3.85, 4.55);
  }

  /**
   * 顶部木横梁与卡通吊灯
   */
  _buildCeilingBeamsAndLamps() {
    const lampPositions = [-11.5, -8.0, -4.5, -1.2, 2.2, 5.8];
    lampPositions.forEach((z) => {
      // 木梁（橄榄棕木色，略微内缩避免两端与墙面共面闪烁）
      const beam = createToonBox(5.16, 0.16, 0.22, 0x826a34);
      beam.position.set(0, 3.31, z);
      beam.castShadow = false;
      this.group.add(beam);

      // 吊灯（奶蛋黄灯罩）
      const lampGroup = new THREE.Group();
      lampGroup.position.set(0, 3.24, z);
      const cord = createToonBox(0.03, 0.36, 0.03, 0x46381c, { edges: false });
      cord.position.y = -0.18;
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.22, 14, 1, true),
        createToonMaterial(0xfbd450, { side: THREE.DoubleSide })
      );
      shade.position.y = -0.4;
      addHullOutline(shade, 1.05);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        createToonMaterial(0xfff9d6, { emissive: 0xffd275, emissiveIntensity: 0.9 })
      );
      bulb.position.y = -0.48;
      lampGroup.add(cord, shade, bulb);
      this.group.add(lampGroup);

      // 局部暖光灯
      const pLight = new THREE.PointLight(0xffdfb0, 1.2, 7.5, 1.6);
      pLight.position.set(0, 2.65, z);
      this.group.add(pLight);
      this.hallLights.push(pLight);
    });
  }

  applyTimeOfDay(mode) {
    const lampIntensity = mode === 'night' ? 2.4 : mode === 'dusk' ? 1.7 : 1.0;
    this.hallLights.forEach((l) => {
      l.intensity = lampIntensity;
    });
    if (this.windowSkyMat) {
      if (mode === 'night') {
        this.windowSkyMat.color.setHex(0x28385e);
      } else if (mode === 'dusk') {
        this.windowSkyMat.color.setHex(0xffb88c);
      } else {
        this.windowSkyMat.color.setHex(0xffffff);
      }
    }
  }

  update(dt, elapsed) {
    // 201、202 & 203 房门平滑旋转动画
    if (this.myDoorPivot) {
      this.myDoorPivot.rotation.y += (this.myDoorTargetAngle - this.myDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }
    if (this.door202Pivot) {
      this.door202Pivot.rotation.y += (this.door202TargetAngle - this.door202Pivot.rotation.y) * Math.min(1, dt * 8);
    }
    if (this.door203Pivot) {
      this.door203Pivot.rotation.y += (this.door203TargetAngle - this.door203Pivot.rotation.y) * Math.min(1, dt * 8);
    }
    if (this.door206Pivot) {
      this.door206Pivot.rotation.y += (this.door206TargetAngle - this.door206Pivot.rotation.y) * Math.min(1, dt * 8);
    }
    if (this.door208Pivot) {
      this.door208Pivot.rotation.y += (this.door208TargetAngle - this.door208Pivot.rotation.y) * Math.min(1, dt * 8);
    }
    if (this.elevLeftDoor && this.elevRightDoor) {
      const targetLeftX = this.elevTargetOpen ? -1.04 : -0.48;
      const targetRightX = this.elevTargetOpen ? 1.04 : 0.48;
      this.elevLeftDoor.position.x += (targetLeftX - this.elevLeftDoor.position.x) * Math.min(1, dt * 7);
      this.elevRightDoor.position.x += (targetRightX - this.elevRightDoor.position.x) * Math.min(1, dt * 7);
    }

    // 201、202 & 203 门前悬浮引导标旋转与上下浮动
    if (this.floatingBeacon) {
      this.floatingBeacon.rotation.y = elapsed * 1.8;
      this.floatingBeacon.position.y = 2.46 + Math.sin(elapsed * 3.2) * 0.1;
    }
    if (this.floatingBeacon202) {
      this.floatingBeacon202.rotation.y = elapsed * 2.1;
      this.floatingBeacon202.position.y = 2.46 + Math.sin(elapsed * 3.2 + 1.2) * 0.1;
    }
    if (this.floatingBeacon203) {
      this.floatingBeacon203.rotation.y = elapsed * 1.9;
      this.floatingBeacon203.position.y = 2.46 + Math.sin(elapsed * 3.2 + 2.4) * 0.1;
    }

    // 窗外云朵飘动
    this.clouds.forEach((c) => {
      c.position.x = c.userData.baseX + Math.sin(elapsed * c.userData.speed) * 0.45;
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.clouds = [];
    this.hallLights = [];
  }
}
