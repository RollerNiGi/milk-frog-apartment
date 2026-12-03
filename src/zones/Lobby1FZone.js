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
 * 区域 6：1F 奶蛙小区一楼大厅（连通电梯前往 2F，西侧直通 1F 奶蛙健身房）
 */
export default class Lobby1FZone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Lobby1FZone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -4.58, maxX: 4.58, minZ: -4.95, maxZ: 4.8 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(0, 0, -3.55), yaw: 0 },
      fromElevator: { position: new THREE.Vector3(0, 0, 3.65), yaw: Math.PI },
      fromGym: { position: new THREE.Vector3(-3.55, 0, 0), yaw: Math.PI / 2 },
      fromSecurity: { position: new THREE.Vector3(3.55, 0, 0), yaw: -Math.PI / 2 },
      fromRoom101: { position: new THREE.Vector3(-3.55, 0, 2.85), yaw: Math.PI / 2 },
      fromOutdoor: { position: new THREE.Vector3(0, 0, -3.75), yaw: 0 },
    };

    this.elevLeftDoor = null;
    this.elevRightDoor = null;
    this.elevTargetOpen = 0;

    this.gymDoorPivot = null;
    this.gymDoorTargetAngle = 0;
    this.gymBeacon = null;

    this.securityDoorPivot = null;
    this.securityDoorTargetAngle = 0;
    this.securityBeacon = null;

    this.room101DoorPivot = null;
    this.room101DoorTargetAngle = 0;

    this.mainGateLeft = null;
    this.mainGateRight = null;
    this.mainGateOpen = 0;

    this.clouds = [];
    this.lobbyLights = [];
    this.windowSkyMat = null;
    this.aiPcBeacon = null;
    this.bellCount = 0;
  }

  build() {
    this._buildLobbyShell();
    this._buildElevator1F();
    this._buildGymEntranceDoor();
    this._buildRoom101EntranceDoor();
    this._buildSecurityEntranceDoor();
    this._buildConciergeAndMailboxes();
    this._buildVendingMachine1F();
    this._buildNoticeBoard1F();
    this._buildLobbyLoungeAndPlants();
    this._buildNorthOutdoorMainGate();
    this._buildCeilingLights();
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

  _buildLobbyShell() {
    const W = 10.0;
    const D = 10.8;
    const H = 3.6;

    // 一楼大气奶黄×麦色格纹水磨石地板
    const floorTex = createHallwayTileTexture();
    floorTex.repeat.set(5, 5);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 大厅中央迎宾地毯（分层留距避免与地面共面闪烁）
    const centerRug = createToonBox(3.4, 0.012, 3.4, 0xf2deb4, {
      edges: true,
      castShadow: false,
    });
    centerRug.position.set(0, 0.01, 0.2);
    centerRug.receiveShadow = true;
    const innerRug = createToonBox(2.8, 0.008, 2.8, 0xfbd450, {
      edges: false,
      castShadow: false,
    });
    innerRug.position.set(0, 0.02, 0.2);
    innerRug.receiveShadow = true;
    this.group.add(centerRug, innerRug);

    // 大厅护墙板墙壁贴图
    const wallTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#fff9e8';
        ctx.fillRect(0, 0, w, h * 0.65);
        ctx.fillStyle = '#f6dc88';
        ctx.fillRect(0, h * 0.65, w, h * 0.35);
        ctx.strokeStyle = '#dfbd58';
        ctx.lineWidth = 4;
        for (let x = 0; x < w; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, h * 0.65);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        ctx.fillStyle = '#7b6430';
        ctx.fillRect(0, h * 0.63, w, 16);
        ctx.fillRect(0, h - 22, w, 22);
      },
      4,
      1
    );
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, D), wallMat);
    leftWall.position.set(-W / 2 - 0.12, H / 2, 0);
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, D), wallMat);
    rightWall.position.set(W / 2 + 0.12, H / 2, 0);
    rightWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.48, H, 0.24), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.12);
    southWall.receiveShadow = true;

    // 北墙（落地双开室外主大门洞口 x = -2.0 ~ +2.0, y = 0 ~ 2.75，严格分段零共面重叠）
    const nTop = createToonBox(W + 0.48, H - 2.75, 0.24, 0xfff8e6, {
      edges: false,
      castShadow: false,
    });
    nTop.position.set(0, 2.75 + (H - 2.75) / 2, -D / 2 - 0.12);
    const nLeft = createToonBox(3.24, 2.75, 0.24, 0xfff8e6, {
      edges: false,
      castShadow: false,
    });
    nLeft.position.set(-3.62, 2.75 / 2, -D / 2 - 0.12);
    const nRight = createToonBox(3.24, 2.75, 0.24, 0xfff8e6, {
      edges: false,
      castShadow: false,
    });
    nRight.position.set(3.62, 2.75 / 2, -D / 2 - 0.12);

    this.group.add(leftWall, rightWall, southWall, nTop, nLeft, nRight);

    // 天花板（单面朝下）
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffbf0)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 南墙：1F 电梯间（可乘坐返回 2F 公寓走廊）
   */
  _buildElevator1F() {
    const elevGroup = new THREE.Group();
    elevGroup.position.set(0, 0, 5.26);
    this.group.add(elevGroup);

    const frameLeft = createToonBox(0.22, 2.38, 0.22, 0x7b6430);
    frameLeft.position.set(-1.06, 1.19, 0);
    const frameRight = createToonBox(0.22, 2.38, 0.22, 0x7b6430);
    frameRight.position.set(1.06, 1.19, 0);
    const frameTop = createToonBox(2.34, 0.2, 0.24, 0x7b6430);
    frameTop.position.set(0, 2.48, 0);
    elevGroup.add(frameLeft, frameRight, frameTop);

    const cabinBack = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 2.38),
      new THREE.MeshBasicMaterial({ color: 0xfff0be })
    );
    cabinBack.rotation.y = Math.PI;
    cabinBack.position.set(0, 1.19, 0.04);
    elevGroup.add(cabinBack);

    this.elevLeftDoor = createToonBox(0.92, 2.34, 0.08, 0xf2dfb5);
    this.elevLeftDoor.position.set(-0.48, 1.17, -0.05);
    this.elevRightDoor = createToonBox(0.92, 2.34, 0.08, 0xf2dfb5);
    this.elevRightDoor.position.set(0.48, 1.17, -0.05);
    elevGroup.add(this.elevLeftDoor, this.elevRightDoor);

    const dispTex = createCanvasTexture(128, 64, (ctx, w, h) => {
      ctx.fillStyle = '#2c2522';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#9ce3a0';
      ctx.font = 'bold 38px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1F ▲', w / 2, h / 2);
    });
    const disp = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.25, 0.08),
      createToonMaterial(0xffffff, { map: dispTex, emissive: 0x223322, emissiveIntensity: 0.4 })
    );
    disp.position.set(0, 2.78, -0.06);
    addCartoonEdges(disp);
    elevGroup.add(disp);

    const btnPanel = createToonBox(0.18, 0.34, 0.08, 0xf2ebe0);
    btnPanel.position.set(1.38, 1.25, -0.02);
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.06, 12),
      createToonMaterial(0x88c083, { emissive: 0x5ca856, emissiveIntensity: 0.5 })
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.set(1.38, 1.25, -0.07);
    elevGroup.add(btnPanel, btn);

    this._registerInteractable({
      id: 'elevator-1f',
      label: '乘坐电梯（B1 / 1F / 2F / 3F / 4F）',
      object: elevGroup,
      position: new THREE.Vector3(0, 1.2, 4.45),
      radius: 2.4,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.context.soundFX.playChime();
        if (typeof this.context.openElevatorModal === 'function') {
          this.context.openElevatorModal('1F', () => {
            this.elevTargetOpen = 1;
          });
        }
      },
    });
  }

  /**
   * 西墙：🏋️ 1F 奶蛙元气健身房入口大门
   */
  _buildGymEntranceDoor() {
    const z = 0.0;
    const x = -4.94;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, z);
    this.group.add(doorGroup);

    // 活力橄榄棕+豆绿门框
    const frameColor = 0x7b6430;
    const lp = createToonBox(0.2, 2.52, 0.16, frameColor);
    lp.position.set(0, 1.26, -0.82);
    const rp = createToonBox(0.2, 2.52, 0.16, frameColor);
    rp.position.set(0, 1.26, 0.82);
    const top = createToonBox(0.24, 0.18, 1.82, frameColor);
    top.position.set(0, 2.52, 0);
    doorGroup.add(lp, rp, top);

    // 门内明亮元气背板
    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 2.42),
      new THREE.MeshBasicMaterial({ color: 0xdcf4d8 })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.21, 0);
    doorGroup.add(backing);

    // 可开启健身房玻璃大门
    this.gymDoorPivot = new THREE.Group();
    this.gymDoorPivot.position.set(0.03, 0, -0.74);
    doorGroup.add(this.gymDoorPivot);

    const doorFrame = createToonBox(0.1, 2.38, 1.48, 0x88c083);
    doorFrame.position.set(0, 1.19, 0.74);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 1.45),
      new THREE.MeshToonMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.55 })
    );
    glass.rotation.y = Math.PI / 2;
    glass.position.set(0.06, 1.42, 0.74);
    const handle = createToonBox(0.08, 0.42, 0.06, 0xfbd450);
    handle.position.set(0.08, 1.12, 1.32);
    this.gymDoorPivot.add(doorFrame, glass, handle);

    // 醒目大招牌："1F 奶蛙元气健身房 · GYM"
    const signTex = createDoorplateTexture('GYM', '1F 奶蛙元气健身房', '#9ae096');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.42, 1.56),
      createToonMaterial(0xffffff, { map: signTex })
    );
    sign.position.set(0.08, 2.84, 0);
    addCartoonEdges(sign);
    doorGroup.add(sign);

    // 门口脚垫（朝向大厅正面阅读）
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#cdeac9';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4a3c1e';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#2d3f2b';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏋️ 奶蛙健身房', w / 2, h / 2);
    });
    const doormat = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.03, 0.8),
      createToonMaterial(0xffffff, { map: matTex })
    );
    doormat.position.set(0.76, 0.015, 0);
    doormat.rotation.y = Math.PI / 2;
    doormat.receiveShadow = true;
    addCartoonEdges(doormat);
    doorGroup.add(doormat);

    // 门口悬浮旋转金色哑铃引导标（与东墙保安室指示标镜像对齐：同高 y=2.84、同距墙 0.36m、同北侧 z=-1.02）
    this.gymBeacon = new THREE.Group();
    this.gymBeacon.position.set(0.36, 2.84, -1.02);
    const bar = createToonBox(0.05, 0.05, 0.28, 0x4a3c1e, { edges: false });
    const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), createToonMaterial(0xfbd450));
    w1.rotation.x = Math.PI / 2;
    w1.position.z = -0.14;
    const w2 = w1.clone();
    w2.position.z = 0.14;
    this.gymBeacon.add(bar, w1, w2);
    doorGroup.add(this.gymBeacon);

    this._registerInteractable({
      id: 'door-gym-1f',
      label: '进入 1F 奶蛙元气健身房',
      object: doorGroup,
      position: new THREE.Vector3(-4.15, 1.2, z),
      radius: 2.5,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.gymDoorTargetAngle = -Math.PI * 0.48;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏋️', '推开健身房大门，准备元气打卡！');
        setTimeout(() => {
          this.context.enterZone('gym1F', 'fromLobby');
        }, 320);
      },
    });
  }

  /**
   * 西墙南侧：🧊 101 蓝色通透极简房入口大门
   */
  _buildRoom101EntranceDoor() {
    const z = 2.85;
    const x = -4.94;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0x6fa6d6;
    const lp = createToonBox(0.18, 2.38, 0.14, frameColor);
    lp.position.set(0, 1.19, -0.66);
    const rp = createToonBox(0.18, 2.38, 0.14, frameColor);
    rp.position.set(0, 1.19, 0.66);
    const top = createToonBox(0.22, 0.16, 1.48, frameColor);
    top.position.set(0, 2.36, 0);
    doorGroup.add(lp, rp, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 2.28),
      new THREE.MeshBasicMaterial({ color: 0xdff2ff })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.14, 0);
    doorGroup.add(backing);

    this.room101DoorPivot = new THREE.Group();
    this.room101DoorPivot.position.set(0.02, 0, -0.58);
    doorGroup.add(this.room101DoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.16, 0x9acaf0);
    panel.position.set(0, 1.12, 0.58);
    const glassPane = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 1.56, 0.72),
      new THREE.MeshBasicMaterial({
        color: 0xe6f5ff,
        transparent: true,
        opacity: 0.72,
      })
    );
    glassPane.position.set(0.01, 1.24, 0.58);
    addCartoonEdges(glassPane);
    const handle = createToonBox(0.08, 0.42, 0.05, 0xf2f8fe);
    handle.position.set(0.09, 1.08, 1.03);
    this.room101DoorPivot.add(panel, glassPane, handle);

    const plateTex = createDoorplateTexture('101', '二奶闺房 🧊', '#dceefa');
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.3, 0.68),
      createToonMaterial(0xffffff, { map: plateTex })
    );
    plate.position.set(0.06, 2.58, 0);
    addCartoonEdges(plate);
    doorGroup.add(plate);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#dceefa';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#5a97cc';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#255685';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🧊 101 二奶闺房', w / 2, h / 2);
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
      id: 'door-101',
      label: '进入 101 二奶闺房（蔚蓝通透空间）',
      object: doorGroup,
      position: new THREE.Vector3(-4.15, 1.2, z),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.room101DoorTargetAngle = -Math.PI * 0.48;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🧊', '推开 101 雾蓝玻璃门，步入二奶闺房...');
        setTimeout(() => {
          this.context.enterZone('room101', 'fromHallway');
        }, 320);
      },
    });
  }

  /**
   * 东墙：🛡️ 1F 小区保安室入口大门（与西墙健身房遥相呼应）
   */
  _buildSecurityEntranceDoor() {
    const z = 0.0;
    const x = 4.94;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0x7b6430;
    const lp = createToonBox(0.2, 2.48, 0.16, frameColor);
    lp.position.set(0, 1.24, -0.76);
    const rp = createToonBox(0.2, 2.48, 0.16, frameColor);
    rp.position.set(0, 1.24, 0.76);
    const top = createToonBox(0.24, 0.18, 1.7, frameColor);
    top.position.set(0, 2.48, 0);
    doorGroup.add(lp, rp, top);

    // 门内暖光背板
    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 2.38),
      new THREE.MeshBasicMaterial({ color: 0xe6f0fa })
    );
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.02, 1.19, 0);
    doorGroup.add(backing);

    // 蓝黄卡通执勤门（带半透明值班小窗）
    this.securityDoorPivot = new THREE.Group();
    this.securityDoorPivot.position.set(-0.03, 0, -0.68);
    doorGroup.add(this.securityDoorPivot);

    const panel = createToonBox(0.1, 2.34, 1.36, 0x6f95bd);
    panel.position.set(0, 1.17, 0.68);
    const winGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.78),
      new THREE.MeshToonMaterial({ color: 0xe4f5ff, transparent: true, opacity: 0.6 })
    );
    winGlass.rotation.y = -Math.PI / 2;
    winGlass.position.set(-0.06, 1.62, 0.68);
    const stripe = createToonBox(0.11, 0.16, 1.34, 0xfbd450, { edges: false });
    stripe.position.set(0, 0.96, 0.68);
    const handle = createToonBox(0.08, 0.34, 0.06, 0xfbd450);
    handle.position.set(-0.08, 1.08, 1.18);
    this.securityDoorPivot.add(panel, winGlass, stripe, handle);

    // 醒目保安室门牌
    const signTex = createDoorplateTexture('保安室', '1F 奶蛙小区值班室', '#b8d4f0');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.42, 1.48),
      createToonMaterial(0xffffff, { map: signTex })
    );
    sign.position.set(-0.08, 2.84, 0);
    addCartoonEdges(sign);
    doorGroup.add(sign);

    // 门口脚垫（朝向大厅正面阅读）
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#dcebfa';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4a3c1e';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#2d3b4d';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛡️ 小区保安室', w / 2, h / 2);
    });
    const doormat = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.03, 0.78),
      createToonMaterial(0xffffff, { map: matTex })
    );
    doormat.position.set(-0.74, 0.015, 0);
    doormat.rotation.y = -Math.PI / 2;
    doormat.receiveShadow = true;
    addCartoonEdges(doormat);
    doorGroup.add(doormat);

    // 门牌旁悬浮旋转金色小星星徽章（与西墙健身房指示标镜像对齐：同高 y=2.84、同距墙 0.36m、同北侧 z=-1.02）
    this.securityBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      createToonMaterial(0xfbd450, { emissive: 0xf5b83d, emissiveIntensity: 0.45 })
    );
    this.securityBeacon.position.set(-0.36, 2.84, -1.02);
    addHullOutline(this.securityBeacon, 1.1);
    doorGroup.add(this.securityBeacon);

    this._registerInteractable({
      id: 'door-security-1f',
      label: '进入 1F 小区保安室',
      object: doorGroup,
      position: new THREE.Vector3(4.15, 1.2, z),
      radius: 2.5,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.securityDoorTargetAngle = Math.PI * 0.48;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🛡️', '推开保安室大门，去巡查小区监控与值班台...');
        setTimeout(() => {
          this.context.enterZone('security1F', 'fromLobby');
        }, 320);
      },
    });
  }

  /**
   * 东北侧：奶蛙小区一楼物业前台 & 住户信箱快递角（避让东墙中央保安室入口）
   */
  _buildConciergeAndMailboxes() {
    const desk = new THREE.Group();
    desk.position.set(2.95, 0, -3.55);
    desk.rotation.y = Math.PI / 2;
    this.group.add(desk);

    const counter = createToonBox(1.05, 1.02, 2.35, 0xedd39e);
    counter.position.y = 0.51;
    const top = createToonBox(1.16, 0.1, 2.46, 0x7b6430);
    top.position.y = 1.05;
    desk.add(counter, top);

    // 金色服务按铃（置于前台左侧，给右侧 AI 智能电脑留出醒目 C 位）
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
      createToonMaterial(0xfbd450)
    );
    bell.position.set(-0.32, 1.11, -0.22);
    addHullOutline(bell, 1.08);
    desk.add(bell);

    // 几只快递纸箱（西侧）
    const box1 = createToonBox(0.42, 0.34, 0.42, 0xd9a86c);
    box1.position.set(0.08, 1.28, -0.78);
    const box2 = createToonBox(0.32, 0.26, 0.32, 0xe8bc82);
    box2.position.set(0.12, 1.58, -0.74);
    box2.rotation.y = 0.25;
    desk.add(box1, box2);

    // 💻 前台东侧：奶蛙小区 AI 智能电脑终端（接入小红书 AI 文本生成能力）
    const aiPc = new THREE.Group();
    aiPc.position.set(-0.04, 1.1, 0.48);
    aiPc.rotation.y = -Math.PI / 2; // 屏幕朝向南侧 (+Z) 正对一楼大厅访客！
    desk.add(aiPc);

    const standBase = createToonBox(0.36, 0.04, 0.24, 0xe6f2fc);
    standBase.position.set(0, 0.02, -0.06);
    const standNeck = createToonBox(0.1, 0.22, 0.08, 0xc3ddf5);
    standNeck.position.set(0, 0.14, -0.09);
    const monitorBody = createToonBox(0.84, 0.54, 0.08, 0xf6fbff);
    monitorBody.position.set(0, 0.44, -0.06);
    monitorBody.rotation.x = -0.08;

    const screenTex = createCanvasTexture(320, 200, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#102542');
      g.addColorStop(1, '#1e4d7b');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#62d8ff';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, w - 16, h - 16);

      ctx.fillStyle = '#7ce8ff';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🤖 奶蛙 AI 智能电脑', w / 2, 58);

      ctx.fillStyle = '#fbd450';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('✨ 小红书 AI 文本驱动', w / 2, 108);

      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('点击对话 · 导览 / 写文案 / 闲聊', w / 2, 154);
    });
    const screenPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 0.44),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screenPlane.position.set(0, 0.44, -0.014);
    screenPlane.rotation.x = -0.08;

    const keyboard = createToonBox(0.56, 0.035, 0.2, 0xf6fbff);
    keyboard.position.set(-0.06, 0.02, 0.2);
    const mouse = createToonBox(0.09, 0.035, 0.13, 0x86d0ff);
    mouse.position.set(0.32, 0.02, 0.2);

    this.aiPcBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      createToonMaterial(0x62d8ff, { emissive: 0x3eb8ff, emissiveIntensity: 0.9 })
    );
    this.aiPcBeacon.position.set(0, 0.88, -0.04);
    addHullOutline(this.aiPcBeacon, 1.07);

    aiPc.add(standBase, standNeck, monitorBody, screenPlane, keyboard, mouse, this.aiPcBeacon);

    // 东墙北侧住户信箱（201 / 202 / 203）
    const mailTex = createCanvasTexture(256, 160, (ctx, w, h) => {
      ctx.fillStyle = '#7b6430';
      ctx.fillRect(0, 0, w, h);
      const boxes = ['201 奶蛙', '202 干脆面', '203 奶蛋'];
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = '#fff5d6';
        ctx.fillRect(14 + i * 78, 22, 68, 116);
        ctx.fillStyle = '#4a3c1e';
        ctx.fillRect(24 + i * 78, 42, 48, 8);
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(boxes[i], 48 + i * 78, 96);
      }
    });
    const mailboxes = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.72, 1.4),
      createToonMaterial(0xffffff, { map: mailTex })
    );
    mailboxes.position.set(4.88, 1.65, -2.25);
    addCartoonEdges(mailboxes);
    this.group.add(mailboxes);

    this._addCollider(1.65, 4.25, -4.2, -2.9);

    const msgs = [
      '🛎️ 叮！一楼物业小管家：「前台右侧那台智能电脑已接入小红书 AI，快去和它聊天、写打卡文案吧~」',
      '🛎️ 「叮咚！201、202、203 的快递都已签收放好啦，今天也要元气满满！」',
    ];

    this._registerInteractable({
      id: 'lobby-concierge',
      label: '按一楼物业前台服务铃',
      object: bell,
      position: new THREE.Vector3(2.45, 1.1, -2.55),
      radius: 1.9,
      onInteract: () => {
        this.context.soundFX.playChime();
        const msg = msgs[this.bellCount % msgs.length];
        this.bellCount += 1;
        this.context.showToast('🛎️', msg);
      },
    });

    this._registerInteractable({
      id: 'lobby-ai-computer',
      label: '💻 使用一楼前台「奶蛙 AI 智能电脑」（小红书 AI 文本生成）',
      object: aiPc,
      position: new THREE.Vector3(3.45, 1.35, -2.55),
      radius: 2.45,
      onInteract: () => {
        this.context.soundFX.playChime();
        if (typeof this.context.openAiConcierge === 'function') {
          this.context.openAiConcierge();
        }
      },
    });
  }

  /**
   * 南墙东侧（1F 电梯右手边）：🥤 1F 金币道具自动贩卖机（进门正前方可见）
   */
  _buildVendingMachine1F() {
    const x = 2.55;
    const z = 4.92;
    const vm = new THREE.Group();
    vm.position.set(x, 0, z);
    vm.rotation.y = -Math.PI / 2; // 正面橱窗 (-X) 旋转后朝向北侧 (-Z) 迎接大厅访客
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
      for (let row = 0; row < 3; row += 1) {
        const y = 32 + row * 95;
        ctx.fillStyle = '#5c4e44';
        ctx.fillRect(10, y + 62, w - 20, 10);
        for (let col = 0; col < 4; col += 1) {
          ctx.fillStyle = colors[(row * 4 + col) % colors.length];
          ctx.fillRect(24 + col * 54, y + 12, 34, 48);
          ctx.strokeStyle = '#362e29';
          ctx.lineWidth = 3;
          ctx.strokeRect(24 + col * 54, y + 12, 34, 48);
        }
      }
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

    this._addCollider(x - 0.63, x + 0.63, z - 0.48, z + 0.48);

    this._registerInteractable({
      id: 'vending-machine-1f',
      label: '🥤 打开 1F 大厅「金币道具贩卖机」（买 3D 道具 / 加速 / 盲盒）',
      object: vm,
      position: new THREE.Vector3(x, 1.1, z - 0.85),
      radius: 2.2,
      onInteract: () => {
        this.context.soundFX.playPop();
        if (typeof this.context.openVendingMachine === 'function') {
          this.context.openVendingMachine();
        }
      },
    });
  }

  /**
   * 西墙北侧：📌 奶蛙小区 1F 公告栏 & 小红书金币排行榜（与东侧前台遥相呼应，进门即见）
   */
  _buildNoticeBoard1F() {
    const z = -2.65;
    const boardGroup = new THREE.Group();
    boardGroup.position.set(-4.94, 1.66, z);
    this.group.add(boardGroup);

    const frame = createToonBox(0.09, 1.18, 1.78, 0x7b6430, { castShadow: false });
    boardGroup.add(frame);

    const headerTex = createCanvasTexture(384, 64, (ctx, w, h) => {
      ctx.fillStyle = '#4a3c1e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbd450';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#fff5cc';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('📌 奶蛙小区 1F 公告栏 · 金币榜', w / 2, h / 2);
    });
    const headerBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.24, 1.62),
      createToonMaterial(0xffffff, { map: headerTex })
    );
    headerBar.position.set(0.02, 0.72, 0);
    addCartoonEdges(headerBar);
    boardGroup.add(headerBar);

    const corkTex = createCanvasTexture(512, 340, (ctx, w, h) => {
      ctx.fillStyle = '#e7bd84';
      ctx.fillRect(0, 0, w, h);

      const notes = [
        { x: 24, y: 26, w: 148, h: 132, bg: '#ffe378', title: '🏆 金币排行榜' },
        { x: 186, y: 26, w: 148, h: 132, bg: '#dcf0ff', title: '💻 前台AI电脑' },
        { x: 348, y: 26, w: 140, h: 132, bg: '#d8edd4', title: '🏎️ B1大赛道' },
        { x: 64, y: 182, w: 384, h: 130, bg: '#fff5cc', title: '📌 小区最新公告 · 点击查看与冲榜!' },
      ];
      notes.forEach((n) => {
        ctx.fillStyle = n.bg;
        ctx.fillRect(n.x, n.y, n.w, n.h);
        ctx.strokeStyle = '#3c322c';
        ctx.lineWidth = 4;
        ctx.strokeRect(n.x, n.y, n.w, n.h);
        ctx.fillStyle = '#362c26';
        ctx.font = 'bold 19px sans-serif';
        ctx.fillText(n.title, n.x + 12, n.y + 38, n.w - 24);
        ctx.fillStyle = '#706054';
        ctx.fillRect(n.x + 14, n.y + 62, n.w - 28, 8);
        ctx.fillRect(n.x + 14, n.y + 84, n.w - 46, 8);
      });
    });

    const cork = new THREE.Mesh(
      new THREE.PlaneGeometry(1.64, 1.04),
      createToonMaterial(0xffffff, { map: corkTex })
    );
    cork.rotation.y = Math.PI / 2;
    cork.position.x = 0.052;
    boardGroup.add(cork);

    this._registerInteractable({
      id: 'notice-board-1f',
      label: '📌 查看 1F 奶蛙小区公告栏 & 金币榜',
      object: boardGroup,
      position: new THREE.Vector3(-4.15, 1.55, z),
      radius: 2.35,
      onInteract: () => {
        this.context.soundFX.playPop();
        if (typeof this.context.openNoticeBoard === 'function') {
          this.context.openNoticeBoard();
        }
      },
    });
  }

  /**
   * 一楼休闲等待沙发 & 大盆绿植
   */
  _buildLobbyLoungeAndPlants() {
    // 东侧靠南休闲沙发
    const sofa = new THREE.Group();
    sofa.position.set(3.65, 0, 3.25);
    sofa.rotation.y = -Math.PI / 2;
    const base = createToonBox(1.85, 0.36, 0.82, 0xf8d25a);
    base.position.y = 0.22;
    const back = createToonBox(1.85, 0.56, 0.22, 0xf8d25a);
    back.position.set(0, 0.62, -0.3);
    sofa.add(base, back);
    this.group.add(sofa);
    this._addCollider(3.05, 4.35, 2.2, 4.3);

    // 角落大型卡通龟背竹盆栽（西南角盆栽内收至南墙侧，为 101 房门让出宽敞动线）
    [
      [-4.1, -4.3],
      [4.1, -4.3],
      [-2.55, 4.55],
    ].forEach(([px, pz]) => {
      const plant = new THREE.Group();
      plant.position.set(px, 0, pz);
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.24, 0.48, 12),
        createToonMaterial(0xd98a5b)
      );
      pot.position.y = 0.24;
      pot.castShadow = true;
      addHullOutline(pot, 1.06);
      plant.add(pot);
      const leafMat = createToonMaterial(0x78b874);
      for (let i = 0; i < 6; i += 1) {
        const ang = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), leafMat);
        leaf.scale.set(0.65, 1.45, 0.34);
        leaf.position.set(Math.cos(ang) * 0.24, 0.78 + (i % 2) * 0.14, Math.sin(ang) * 0.24);
        leaf.rotation.set(Math.sin(ang) * 0.35, ang, -Math.cos(ang) * 0.35);
        addHullOutline(leaf, 1.07);
        plant.add(leaf);
      }
      this.group.add(plant);
      this._addCollider(px - 0.45, px + 0.45, pz - 0.45, pz + 0.45);
    });
  }

  /**
   * 北墙正中：🌳 奶蛙小区 1F 室外主大门（双开落地自动玻璃门，用于连接后续室外场景）
   */
  _buildNorthOutdoorMainGate() {
    const z = -5.42;

    // 门外晴空庭院与草坪步道远景预展
    const skyTex = createCanvasTexture(512, 320, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#6bc0f7');
      grad.addColorStop(0.56, '#c7ecff');
      grad.addColorStop(0.56, '#96d478');
      grad.addColorStop(1, '#79bd62');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // 远处绿化灌木与太阳
      ctx.fillStyle = '#fff099';
      ctx.beginPath();
      ctx.arc(w * 0.82, h * 0.22, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5da354';
      [40, 120, 390, 465].forEach((bx) => {
        ctx.beginPath();
        ctx.arc(bx, h * 0.57, 36, 0, Math.PI * 2);
        ctx.fill();
      });

      // 通向远方的米黄小区石板主路
      ctx.fillStyle = '#efe2c0';
      ctx.beginPath();
      ctx.moveTo(w * 0.36, h);
      ctx.lineTo(w * 0.46, h * 0.56);
      ctx.lineTo(w * 0.54, h * 0.56);
      ctx.lineTo(w * 0.64, h);
      ctx.closePath();
      ctx.fill();
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.6), this.windowSkyMat);
    sky.position.set(0, 1.65, z - 1.1);
    this.group.add(sky);

    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 3; i += 1) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), cloudMat);
      s2.position.set(-0.28, -0.06, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), cloudMat);
      s3.position.set(0.28, -0.05, 0);
      cg.add(s1, s2, s3);
      cg.position.set(-1.6 + i * 1.6, 2.25 + (i % 2) * 0.2, z - 0.72);
      cg.userData.baseX = cg.position.x;
      cg.userData.speed = 0.22 + i * 0.06;
      this.group.add(cg);
      this.clouds.push(cg);
    }

    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, z);
    this.group.add(gateGroup);

    // 宏伟小区主大门外框（橄榄深棕 × 暖金门楣）
    const frameCol = 0x6c5426;
    const goldCol = 0xfbd450;
    const postL = createToonBox(0.24, 2.78, 0.28, frameCol);
    postL.position.set(-2.06, 1.39, 0);
    const postR = createToonBox(0.24, 2.78, 0.28, frameCol);
    postR.position.set(2.06, 1.39, 0);
    const lintel = createToonBox(4.36, 0.22, 0.32, frameCol);
    lintel.position.set(0, 2.76, 0);
    const threshold = createToonBox(4.12, 0.05, 0.36, frameCol);
    threshold.position.set(0, 0.025, 0);
    gateGroup.add(postL, postR, lintel, threshold);

    // 两侧固定玻璃侧窗（x = -1.94 ~ -1.04 和 +1.04 ~ +1.94）
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.26,
    });
    [-1.48, 1.48].forEach((sx) => {
      const sidePane = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 2.52), glassMat);
      sidePane.position.set(sx, 1.38, 0.02);
      const mullion = createToonBox(0.08, 2.66, 0.14, frameCol);
      mullion.position.set(sx > 0 ? 1.04 : -1.04, 1.38, 0);
      gateGroup.add(sidePane, mullion);
    });

    // 中央双开自动滑移玻璃大门（left: -0.51, right: +0.51，互动时平滑向两侧滑开）
    const makeGateLeaf = (side) => {
      const leaf = new THREE.Group();
      leaf.position.set(side * 0.51, 0, 0.06);
      const wLeaf = 1.0;
      const topR = createToonBox(wLeaf, 0.1, 0.07, goldCol);
      topR.position.set(0, 2.58, 0);
      const botR = createToonBox(wLeaf, 0.24, 0.07, goldCol);
      botR.position.set(0, 0.17, 0);
      const outS = createToonBox(0.08, 2.52, 0.07, goldCol);
      outS.position.set(side * 0.46, 1.36, 0);
      const inS = createToonBox(0.08, 2.52, 0.07, goldCol);
      inS.position.set(-side * 0.46, 1.36, 0);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 2.24), glassMat);
      pane.position.set(0, 1.42, 0);
      const handle = createToonBox(0.05, 0.54, 0.08, frameCol);
      handle.position.set(-side * 0.36, 1.18, 0.06);
      leaf.add(topR, botR, outS, inS, pane, handle);
      return leaf;
    };

    this.mainGateLeft = makeGateLeaf(-1);
    this.mainGateRight = makeGateLeaf(1);
    gateGroup.add(this.mainGateLeft, this.mainGateRight);

    // 门楣大型发光牌匾「🌳 奶蛙小区 · 室外主大门」
    const signTex = createCanvasTexture(640, 128, (ctx, w, h) => {
      ctx.fillStyle = '#4a3c1e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbd450';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#fff5cc';
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🌳 奶蛙小区 · 室外主大门', w / 2, h / 2, w - 36);
    });
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.54, 0.12),
      createToonMaterial(0xffffff, { map: signTex })
    );
    sign.position.set(0, 3.16, 0.12);
    addCartoonEdges(sign);
    gateGroup.add(sign);

    // 大门前宽幅迎宾地毯
    const matTex = createCanvasTexture(384, 144, (ctx, w, h) => {
      ctx.fillStyle = '#d9efd2';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6c5426';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#2d4528';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏖️ 室外广场 · 通往沙滩', w / 2, h / 2);
    });
    const gateMat = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.028, 0.92),
      createToonMaterial(0xffffff, { map: matTex })
    );
    gateMat.position.set(0, 0.015, 0.72);
    gateMat.receiveShadow = true;
    addCartoonEdges(gateMat);
    gateGroup.add(gateMat);

    this._registerInteractable({
      id: 'lobby-outdoor-main-gate',
      label: '走出 1F 主大门，前往室外广场与阳光沙滩',
      object: gateGroup,
      position: new THREE.Vector3(0, 1.35, -4.55),
      radius: 2.55,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.mainGateOpen = 1;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏖️', '走出奶蛙小区主大门，顺着花园步道前往阳光沙滩...');
        setTimeout(() => {
          this.context.enterZone('outdoor', 'fromLobby');
        }, 340);
      },
    });
  }

  _buildCeilingLights() {
    [
      [-2.2, -2.0],
      [2.2, -2.0],
      [0, 2.4],
    ].forEach(([lx, lz]) => {
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.38, 0.24, 14, 1, true),
        createToonMaterial(0xfbd450, { side: THREE.DoubleSide })
      );
      shade.position.set(lx, 3.16, lz);
      addHullOutline(shade, 1.05);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 8),
        createToonMaterial(0xfff9d6, { emissive: 0xffd275, emissiveIntensity: 0.9 })
      );
      bulb.position.set(lx, 3.08, lz);
      this.group.add(shade, bulb);

      const light = new THREE.PointLight(0xffe4b8, 1.45, 9.5, 1.5);
      light.position.set(lx, 2.85, lz);
      this.group.add(light);
      this.lobbyLights.push(light);
    });
  }

  applyTimeOfDay(mode) {
    const intensity = mode === 'night' ? 2.2 : mode === 'dusk' ? 1.8 : 1.3;
    this.lobbyLights.forEach((l) => {
      l.intensity = intensity;
    });
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x28385e);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xffb88c);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
  }

  update(dt, elapsed) {
    if (this.elevLeftDoor && this.elevRightDoor) {
      const targetLeftX = this.elevTargetOpen ? -1.04 : -0.48;
      const targetRightX = this.elevTargetOpen ? 1.04 : 0.48;
      this.elevLeftDoor.position.x += (targetLeftX - this.elevLeftDoor.position.x) * Math.min(1, dt * 7);
      this.elevRightDoor.position.x += (targetRightX - this.elevRightDoor.position.x) * Math.min(1, dt * 7);
    }

    if (this.gymDoorPivot) {
      this.gymDoorPivot.rotation.y += (this.gymDoorTargetAngle - this.gymDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    if (this.securityDoorPivot) {
      this.securityDoorPivot.rotation.y +=
        (this.securityDoorTargetAngle - this.securityDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    if (this.room101DoorPivot) {
      this.room101DoorPivot.rotation.y +=
        (this.room101DoorTargetAngle - this.room101DoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    if (this.mainGateLeft && this.mainGateRight) {
      const targetL = this.mainGateOpen ? -1.42 : -0.51;
      const targetR = this.mainGateOpen ? 1.42 : 0.51;
      this.mainGateLeft.position.x += (targetL - this.mainGateLeft.position.x) * Math.min(1, dt * 7);
      this.mainGateRight.position.x += (targetR - this.mainGateRight.position.x) * Math.min(1, dt * 7);
    }

    if (this.gymBeacon) {
      this.gymBeacon.rotation.y = elapsed * 2.0;
      this.gymBeacon.position.y = 2.84 + Math.sin(elapsed * 3.1) * 0.08;
    }

    if (this.securityBeacon) {
      this.securityBeacon.rotation.y = elapsed * 2.0;
      this.securityBeacon.position.y = 2.84 + Math.sin(elapsed * 3.1) * 0.08;
    }

    if (this.aiPcBeacon) {
      this.aiPcBeacon.rotation.y = elapsed * 2.2;
      this.aiPcBeacon.position.y = 0.88 + Math.sin(elapsed * 3.2) * 0.06;
    }

    this.clouds.forEach((c) => {
      c.position.x = c.userData.baseX + Math.sin(elapsed * c.userData.speed) * 0.55;
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.clouds = [];
    this.lobbyLights = [];
  }
}
