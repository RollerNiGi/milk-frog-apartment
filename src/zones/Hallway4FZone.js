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

const ROOMS_4F = [
  {
    roomNo: '401',
    zoneId: 'room401',
    side: -1,
    z: 1.2,
    doorColor: 0xfbe29b,
    insetColor: 0xfff8e2,
    plateBg: '#faecc2',
    matBg: '#faecc2',
  },
  {
    roomNo: '402',
    zoneId: 'room402',
    side: 1,
    z: 1.2,
    doorColor: 0xffc6d0,
    insetColor: 0xfff5f7,
    plateBg: '#ffe3ea',
    matBg: '#ffe3ea',
    plateSub: '🩷🐱🍦 奶蛙三宝屋',
    matText: '🩷 402 奶蛙三宝',
    doorLabel: '进入 402 奶蛙三宝奇趣屋（桃桃 / 猫猫 / 旋风奶蛙）',
    toastEmoji: '🩷',
    toastText: '推开 402 房门，粉嫩桃桃、猫猫与旋风甜筒三宝正在屋里等你！',
  },
  {
    roomNo: '403',
    zoneId: 'room403',
    side: -1,
    z: -4.2,
    doorColor: 0xd5eccf,
    insetColor: 0xf5fbf2,
    plateBg: '#e4f4df',
    matBg: '#e4f4df',
  },
  {
    roomNo: '404',
    zoneId: 'room404',
    side: 1,
    z: -4.2,
    doorColor: 0xbfe2b4,
    insetColor: 0xf6fbf2,
    plateBg: '#e4f4df',
    matBg: '#e4f4df',
    plateSub: '🧑‍🌾 饲养员办公室',
    matText: '🐭🥚 404 饲养员办',
    doorLabel: '进入 404 饲养员办公室（满屋奶鼠 & 奶蛋）',
    toastEmoji: '🐭',
    toastText: '推开 404 饲养员办公室，满屋圆滚滚的奶鼠和奶蛋正在开会！',
  },
  {
    roomNo: '405',
    zoneId: 'room405',
    side: -1,
    z: -9.6,
    doorColor: 0xbfe2f8,
    insetColor: 0xf2f9ff,
    plateBg: '#dff1fc',
    matBg: '#dff1fc',
    plateSub: '🧹 保洁办公室',
    matText: '🧹🍊 405 保洁办',
    doorLabel: '进入 405 保洁办公室（奶蛙主管 & 橘子保洁团）',
    toastEmoji: '🧹',
    toastText: '推开 405 保洁办公室，中央奶蛙主管与橘子保洁团正在闪亮待命！',
  },
  {
    roomNo: '406',
    zoneId: 'room406',
    side: 1,
    z: -9.6,
    doorColor: 0xf9dac0,
    insetColor: 0xfff6ee,
    plateBg: '#fde8d7',
    matBg: '#fde8d7',
    plateSub: '🐭🐱 · 满屋猫咪',
    matText: '🐭🐱 406 猫咪屋',
    doorLabel: '进入 406 🐭🐱（满屋猫咪乐园）',
    toastEmoji: '🐱',
    toastText: '推开 406 🐭🐱 房门，一屋子毛茸茸小猫咪迎面而来！',
  },
];

/**
 * 区域 20：奶蛙小区 4F 公寓走廊（电梯直达 + 401~406 共 6 间空置房间）
 */
export default class Hallway4FZone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Hallway4FZone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -2.18, maxX: 2.18, minZ: -12.75, maxZ: 7.75 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(0.0, 0, 5.6), yaw: Math.PI },
      fromElevator: { position: new THREE.Vector3(0.0, 0, 6.85), yaw: Math.PI },
      fromRoom401: { position: new THREE.Vector3(-1.35, 0, 1.2), yaw: Math.PI / 2 },
      fromRoom402: { position: new THREE.Vector3(1.35, 0, 1.2), yaw: -Math.PI / 2 },
      fromRoom403: { position: new THREE.Vector3(-1.35, 0, -4.2), yaw: Math.PI / 2 },
      fromRoom404: { position: new THREE.Vector3(1.35, 0, -4.2), yaw: -Math.PI / 2 },
      fromRoom405: { position: new THREE.Vector3(-1.35, 0, -9.6), yaw: Math.PI / 2 },
      fromRoom406: { position: new THREE.Vector3(1.35, 0, -9.6), yaw: -Math.PI / 2 },
    };

    this.doorPivots = {};
    this.doorTargets = {};
    this.elevLeftDoor = null;
    this.elevRightDoor = null;
    this.elevTargetOpen = 0;
    this.clouds = [];
    this.hallLights = [];
    this.windowSkyMat = null;
  }

  build() {
    this._buildArchitecture();
    this._buildSixDoors();
    this._buildElevator4F();
    this._buildFloorGuideAndBench();
    this._buildEndWindowAndPlants();
    this._buildCeilingBeamsAndLamps();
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

  _buildArchitecture() {
    const W = 5.2;
    const zMin = -13.5;
    const zMax = 8.5;
    const L = zMax - zMin; // 22.0m
    const zMid = (zMin + zMax) / 2; // -2.5
    const H = 3.4;

    // 1. 浅暖水磨石地砖
    const floorTex = createHallwayTileTexture();
    floorTex.repeat.set(3, 12);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, L),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = zMid;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 4F 专属晴空雾蓝 × 奶黄中央长地毯
    const runnerTex = createCanvasTexture(
      256,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#e4effa';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#89b7e2';
        ctx.fillRect(10, 0, 18, h);
        ctx.fillRect(w - 28, 0, 18, h);
        ctx.fillStyle = '#fbd450';
        ctx.fillRect(32, 0, 8, h);
        ctx.fillRect(w - 40, 0, 8, h);
        ctx.strokeStyle = '#536c88';
        ctx.lineWidth = 4;
        ctx.setLineDash([16, 12]);
        ctx.beginPath();
        ctx.moveTo(48, 0);
        ctx.lineTo(48, h);
        ctx.moveTo(w - 48, 0);
        ctx.lineTo(w - 48, h);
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

    // 2. 4F 晴空云白 + 浅天蓝护墙板 + 暖胡桃木腰线
    const wallTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#fffdf8';
        ctx.fillRect(0, 0, w, h * 0.65);

        ctx.fillStyle = '#d6e7f7';
        ctx.fillRect(0, h * 0.65, w, h * 0.35);

        ctx.strokeStyle = '#b6d2ec';
        ctx.lineWidth = 4;
        for (let x = 0; x < w; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, h * 0.65);
          ctx.lineTo(x, h);
          ctx.stroke();
        }

        ctx.fillStyle = '#78622e';
        ctx.fillRect(0, h * 0.63, w, 16);
        ctx.fillStyle = '#6c5827';
        ctx.fillRect(0, h - 22, w, 22);
      },
      7,
      1
    );
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, L), wallMat);
    leftWall.position.set(-W / 2 - 0.12, H / 2, zMid);
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, L), wallMat);
    rightWall.position.set(W / 2 + 0.12, H / 2, zMid);
    rightWall.receiveShadow = true;

    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.48, H, 0.24),
      createToonMaterial(0xfffaf0)
    );
    backWall.position.set(0, H / 2, zMax + 0.12);
    backWall.receiveShadow = true;

    // 北侧尽头大窗墙面（严格分段零共面重叠）
    const frontBottom = createToonBox(W + 0.48, 1.05, 0.24, 0xd6e7f7, {
      edges: false,
      castShadow: false,
    });
    frontBottom.position.set(0, 0.525, zMin - 0.12);
    const frontTop = createToonBox(W + 0.48, 0.65, 0.24, 0xfffdf8, {
      edges: false,
      castShadow: false,
    });
    frontTop.position.set(0, H - 0.325, zMin - 0.12);
    const frontLeft = createToonBox(1.34, H - 1.7, 0.24, 0xfffdf8, {
      edges: false,
      castShadow: false,
    });
    frontLeft.position.set(-2.17, 1.05 + (H - 1.7) / 2, zMin - 0.12);
    const frontRight = createToonBox(1.34, H - 1.7, 0.24, 0xfffdf8, {
      edges: false,
      castShadow: false,
    });
    frontRight.position.set(2.17, 1.05 + (H - 1.7) / 2, zMin - 0.12);

    this.group.add(leftWall, rightWall, backWall, frontBottom, frontTop, frontLeft, frontRight);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, L + 0.2),
      createToonMaterial(0xfffdf9)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, H, zMid);
    this.group.add(ceiling);
  }

  /**
   * 401 ~ 406 六间空置房间大门（左右对称分布）
   */
  _buildSixDoors() {
    ROOMS_4F.forEach((cfg) => {
      const isLeft = cfg.side === -1;
      const x = isLeft ? -2.56 : 2.56;
      const doorGroup = new THREE.Group();
      doorGroup.position.set(x, 0, cfg.z);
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
        new THREE.MeshBasicMaterial({ color: 0xfff8e6 })
      );
      backing.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2;
      backing.position.set(isLeft ? -0.02 : 0.02, 1.14, 0);
      doorGroup.add(backing);

      const pivot = new THREE.Group();
      pivot.position.set(isLeft ? 0.02 : -0.02, 0, -0.58);
      doorGroup.add(pivot);
      this.doorPivots[cfg.roomNo] = pivot;
      this.doorTargets[cfg.roomNo] = 0;

      const panel = createToonBox(0.1, 2.24, 1.16, cfg.doorColor);
      panel.position.set(0, 1.12, 0.58);
      const upperInset = createToonBox(0.13, 0.72, 0.78, cfg.insetColor);
      upperInset.position.set(isLeft ? 0.01 : -0.01, 1.66, 0.58);
      const lowerInset = createToonBox(0.13, 0.72, 0.78, cfg.insetColor);
      lowerInset.position.set(isLeft ? 0.01 : -0.01, 0.64, 0.58);
      const knob = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 12, 10),
        createToonMaterial(0xfbd450)
      );
      knob.position.set(isLeft ? 0.1 : -0.1, 1.06, 1.02);
      addHullOutline(knob, 1.1);
      pivot.add(panel, upperInset, lowerInset, knob);

      const plateTex = createDoorplateTexture(
        cfg.roomNo,
        cfg.plateSub || '空置房间 · 待入住',
        cfg.plateBg
      );
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.3, 0.68),
        createToonMaterial(0xffffff, { map: plateTex })
      );
      plate.position.set(isLeft ? 0.06 : -0.06, 2.58, 0);
      addCartoonEdges(plate);
      doorGroup.add(plate);

      const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
        ctx.fillStyle = cfg.matBg;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#6e5a28';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.fillStyle = '#4a3c1e';
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cfg.matText || `🏡 ${cfg.roomNo} 空置房`, w / 2, h / 2);
      });
      const doormat = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.03, 0.75),
        createToonMaterial(0xffffff, { map: matTex })
      );
      doormat.position.set(isLeft ? 0.68 : -0.68, 0.015, 0);
      doormat.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2;
      doormat.receiveShadow = true;
      addCartoonEdges(doormat);
      doorGroup.add(doormat);

      this._registerInteractable({
        id: `door-${cfg.roomNo}`,
        label: cfg.doorLabel || `进入 ${cfg.roomNo} 空置房间`,
        object: doorGroup,
        position: new THREE.Vector3(isLeft ? -1.85 : 1.85, 1.2, cfg.z),
        radius: 2.35,
        onInteract: () => {
          if (this.context.isTransitioning()) return;
          this.doorTargets[cfg.roomNo] = isLeft ? -Math.PI * 0.48 : Math.PI * 0.48;
          this.context.soundFX.playDoorOpen();
          this.context.showToast(
            cfg.toastEmoji || '🏡',
            cfg.toastText || `推开 ${cfg.roomNo} 房门，参观 4F 高层空置新房...`
          );
          setTimeout(() => {
            this.context.enterZone(cfg.zoneId, 'fromHallway');
          }, 320);
        },
      });
    });
  }

  /**
   * 南墙：4F 电梯间（可乘电梯往返 3F / 2F / 1F / B1）
   */
  _buildElevator4F() {
    const elevGroup = new THREE.Group();
    elevGroup.position.set(0, 0, 8.36);
    this.group.add(elevGroup);

    const frameLeft = createToonBox(0.22, 2.36, 0.22, 0x7b6430);
    frameLeft.position.set(-1.04, 1.18, 0);
    const frameRight = createToonBox(0.22, 2.36, 0.22, 0x7b6430);
    frameRight.position.set(1.04, 1.18, 0);
    const frameTop = createToonBox(2.3, 0.2, 0.24, 0x7b6430);
    frameTop.position.set(0, 2.46, 0);
    elevGroup.add(frameLeft, frameRight, frameTop);

    const cabinBack = new THREE.Mesh(
      new THREE.PlaneGeometry(1.88, 2.36),
      new THREE.MeshBasicMaterial({ color: 0xfff0be })
    );
    cabinBack.rotation.y = Math.PI;
    cabinBack.position.set(0, 1.18, 0.04);
    elevGroup.add(cabinBack);

    this.elevLeftDoor = createToonBox(0.92, 2.32, 0.08, 0xd8e8f8);
    this.elevLeftDoor.position.set(-0.48, 1.16, -0.05);
    this.elevRightDoor = createToonBox(0.92, 2.32, 0.08, 0xd8e8f8);
    this.elevRightDoor.position.set(0.48, 1.16, -0.05);
    elevGroup.add(this.elevLeftDoor, this.elevRightDoor);

    const dispTex = createCanvasTexture(128, 64, (ctx, w, h) => {
      ctx.fillStyle = '#2c2522';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#8ad6ff';
      ctx.font = 'bold 38px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('4F ▼', w / 2, h / 2);
    });
    const disp = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.24, 0.08),
      createToonMaterial(0xffffff, { map: dispTex, emissive: 0x1e2c3a, emissiveIntensity: 0.4 })
    );
    disp.position.set(0, 2.74, -0.06);
    addCartoonEdges(disp);
    elevGroup.add(disp);

    const btnPanel = createToonBox(0.18, 0.34, 0.08, 0xf2ebe0);
    btnPanel.position.set(1.36, 1.25, -0.02);
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.06, 12),
      createToonMaterial(0x89b7e2, { emissive: 0x5c96cc, emissiveIntensity: 0.5 })
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.set(1.36, 1.25, -0.07);
    elevGroup.add(btnPanel, btn);

    this._registerInteractable({
      id: 'elevator-4f',
      label: '乘坐电梯（前往 3F / 2F / 1F / B1）',
      object: elevGroup,
      position: new THREE.Vector3(0, 1.2, 7.6),
      radius: 2.4,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.context.soundFX.playChime();
        if (typeof this.context.openElevatorModal === 'function') {
          this.context.openElevatorModal('4F', () => {
            this.elevTargetOpen = 1;
          });
        }
      },
    });
  }

  /**
   * 4F 双栏高清楼层导览板与走廊木长椅
   */
  _buildFloorGuideAndBench() {
    const board = new THREE.Group();
    board.position.set(-2.55, 1.68, 4.6);
    this.group.add(board);

    const frame = createToonBox(0.08, 1.08, 1.72, 0x7b6430);
    board.add(frame);

    const tex = createCanvasTexture(640, 384, (ctx, w, h) => {
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#7eb0df';
      ctx.fillRect(0, 0, w, 74);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 奶蛙小区 · 4F 楼层导览', w / 2, 38, w - 32);

      const drawCol = (x, title, rows) => {
        const colW = 286;
        const colY = 92;
        const colH = 268;
        ctx.fillStyle = '#f2f7fd';
        ctx.fillRect(x, colY, colW, colH);
        ctx.strokeStyle = '#b4cde6';
        ctx.lineWidth = 4;
        ctx.strokeRect(x, colY, colW, colH);

        ctx.fillStyle = '#3d5875';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, x + colW / 2, colY + 34, colW - 20);

        ctx.strokeStyle = '#cde0f2';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 16, colY + 60);
        ctx.lineTo(x + colW - 16, colY + 60);
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#35485c';
        ctx.font = 'bold 23px sans-serif';
        rows.forEach((line, idx) => {
          ctx.fillText(line, x + 18, colY + 102 + idx * 64, colW - 36);
        });
      };

      drawCol(24, '◀ 走廊左侧', [
        '🏡 401  空置房间',
        '🏡 403  空置房间',
        '🧹 405  保洁办公室',
      ]);
      drawCol(330, '走廊右侧 ▶', [
        '🩷 402  奶蛙三宝屋',
        '🐭 404  饲养员办公室',
        '🐱 406  🐭🐱 猫咪屋',
      ]);
    });
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.62, 0.98),
      createToonMaterial(0xffffff, { map: tex })
    );
    face.rotation.y = Math.PI / 2;
    face.position.x = 0.046;
    board.add(face);

    this._registerInteractable({
      id: 'guide-4f',
      label: '查看 4F 楼层导览',
      object: board,
      position: new THREE.Vector3(-1.85, 1.5, 4.6),
      radius: 2.1,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showToast(
          '🏢',
          '4F 导览：402 奶蛙三宝屋 · 404 饲养员办公室 · 405 保洁办公室 · 406 🐭🐱 猫咪屋（401 / 403 待入住）',
          3400
        );
      },
    });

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
  }

  _buildEndWindowAndPlants() {
    const z = -13.45;
    const skyTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#5fb8f5');
      grad.addColorStop(0.65, '#c2ebff');
      grad.addColorStop(1, '#fff6e0');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.2), this.windowSkyMat);
    sky.position.set(0, 2.0, z - 1.2);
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
      cg.position.set(-1.5 + i * 1.5, 2.25 + (i % 2) * 0.26, z - 0.75);
      cg.userData.baseX = cg.position.x;
      cg.userData.speed = 0.22 + i * 0.07;
      this.group.add(cg);
      this.clouds.push(cg);
    }

    const sill = createToonBox(3.4, 0.12, 0.36, 0xf0c98d);
    sill.position.set(0, 1.06, z + 0.05);
    const vBar = createToonBox(0.08, 1.72, 0.09, 0xfff8eb);
    vBar.position.set(0, 1.9, z);
    const hBar = createToonBox(3.04, 0.08, 0.06, 0xfff8eb);
    hBar.position.set(0, 1.9, z);
    this.group.add(sill, vBar, hBar);

    [-1.75, 1.75].forEach((px) => {
      const g = new THREE.Group();
      g.position.set(px, 0, -12.85);
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.2, 0.42, 12),
        createToonMaterial(0xe38b5c)
      );
      pot.position.y = 0.21;
      addHullOutline(pot, 1.06);
      g.add(pot);
      const leafMat = createToonMaterial(0x52b868);
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), leafMat);
        leaf.scale.set(0.65, 1.35, 0.32);
        leaf.position.set(Math.cos(a) * 0.2, 0.66 + (i % 2) * 0.12, Math.sin(a) * 0.2);
        leaf.rotation.set(Math.sin(a) * 0.35, a, -Math.cos(a) * 0.35);
        addHullOutline(leaf, 1.07);
        g.add(leaf);
      }
      this.group.add(g);
      this._addCollider(px - 0.38, px + 0.38, -13.3, -12.45);
    });
  }

  _buildCeilingBeamsAndLamps() {
    [-11.5, -8.0, -4.5, -1.2, 2.2, 5.8].forEach((z) => {
      const beam = createToonBox(5.16, 0.16, 0.22, 0x826a34);
      beam.position.set(0, 3.31, z);
      beam.castShadow = false;
      this.group.add(beam);

      const lampGroup = new THREE.Group();
      lampGroup.position.set(0, 3.24, z);
      const cord = createToonBox(0.03, 0.36, 0.03, 0x46381c, { edges: false });
      cord.position.y = -0.18;
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.22, 14, 1, true),
        createToonMaterial(0x89b7e2, { side: THREE.DoubleSide })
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

      const pLight = new THREE.PointLight(0xffdfb0, 1.2, 7.5, 1.6);
      pLight.position.set(0, 2.65, z);
      this.group.add(pLight);
      this.hallLights.push(pLight);
    });
  }

  applyTimeOfDay(mode) {
    const intensity = mode === 'night' ? 2.4 : mode === 'dusk' ? 1.7 : 1.05;
    this.hallLights.forEach((l) => {
      l.intensity = intensity;
    });
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x28385e);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xffb88c);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
  }

  update(dt, elapsed) {
    Object.keys(this.doorPivots).forEach((roomNo) => {
      const pivot = this.doorPivots[roomNo];
      const target = this.doorTargets[roomNo] || 0;
      pivot.rotation.y += (target - pivot.rotation.y) * Math.min(1, dt * 8);
    });

    if (this.elevLeftDoor && this.elevRightDoor) {
      const targetLeftX = this.elevTargetOpen ? -1.04 : -0.48;
      const targetRightX = this.elevTargetOpen ? 1.04 : 0.48;
      this.elevLeftDoor.position.x += (targetLeftX - this.elevLeftDoor.position.x) * Math.min(1, dt * 7);
      this.elevRightDoor.position.x += (targetRightX - this.elevRightDoor.position.x) * Math.min(1, dt * 7);
    }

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
