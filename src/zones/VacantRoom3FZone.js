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
 * 3F 参数化空置房间（复用于 301 ~ 306 六间空置房，自动适配走廊左右两侧开门与采光窗方向）
 */
export default class VacantRoom3FZone {
  constructor(context, options = {}) {
    this.context = context;
    this.opts = Object.assign(
      {
        roomNo: '301',
        floorCode: '3F',
        floorName: '三楼',
        hallwayZone: 'hallway3F',
        hallwayLabel: '',
        side: 'left', // 'left' 表示在走廊西侧（室内东墙出门、西墙采光窗）；'right' 反之
        doorColor: 0xfbe29b,
        insetColor: 0xfff7df,
        wallPrimary: '#fffdf4',
        wallStripe: '#fdf0cb',
        accentHex: '#fbd450',
        matBg: '#faecc2',
      },
      options
    );

    this.group = new THREE.Group();
    this.group.name = `VacantRoom${this.opts.roomNo}Zone`;
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -2.92, maxX: 2.92, minZ: -2.52, maxZ: 2.52 };

    const isLeftWing = this.opts.side === 'left';
    const spawnX = isLeftWing ? 2.05 : -2.05;
    const spawnYaw = isLeftWing ? -Math.PI * 0.65 : Math.PI * 0.65;

    this.spawnPoints = {
      default: { position: new THREE.Vector3(spawnX, 0, 1.25), yaw: spawnYaw },
      fromHallway: { position: new THREE.Vector3(spawnX, 0, 1.25), yaw: spawnYaw },
      fromBalcony: {
        position: new THREE.Vector3(isLeftWing ? -2.25 : 2.25, 0, -0.1),
        yaw: isLeftWing ? Math.PI / 2 : -Math.PI / 2,
      },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;
    this.roomLight = null;
    this.windowSkyMat = null;
  }

  build() {
    this._buildRoomShell();
    this._buildExitDoorToHallway3F();
    this._buildVacantSignAndBoxes();
    this._buildWindowAndCeilingLamp();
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
    const W = 6.6;
    const D = 5.8;
    const H = 3.4;
    const isLeftWing = this.opts.side === 'left';

    const floorTex = createWoodFloorTexture('#efd7a8', '#c5a46a');
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    const wallTex = createWallpaperTexture(this.opts.wallPrimary, this.opts.wallStripe);
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.11);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.11);
    southWall.receiveShadow = true;

    // 实墙一侧（装回走廊的房门）
    const doorWallX = isLeftWing ? W / 2 + 0.11 : -W / 2 - 0.11;
    const doorWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    doorWall.position.set(doorWallX, H / 2, 0);
    doorWall.receiveShadow = true;

    // 采光窗一侧（严格分段零共面重叠，窗洞 z = -1.1 ~ +0.9, y = 1.05 ~ 2.55）
    const winWallX = isLeftWing ? -W / 2 - 0.11 : W / 2 + 0.11;
    const winBot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.05, D), wallMat);
    winBot.position.set(winWallX, 0.525, 0);
    winBot.receiveShadow = true;
    const winTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 2.55, D), wallMat);
    winTop.position.set(winWallX, 2.55 + (H - 2.55) / 2, 0);
    winTop.receiveShadow = true;
    const winNorth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 1.8), wallMat);
    winNorth.position.set(winWallX, 1.8, -2.0);
    winNorth.receiveShadow = true;
    const winSouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 2.0), wallMat);
    winSouth.position.set(winWallX, 1.8, 1.9);
    winSouth.receiveShadow = true;

    this.group.add(northWall, southWall, doorWall, winBot, winTop, winNorth, winSouth);

    // 暖木踢脚线（窗墙段内缩避免转角重叠）
    const baseColor = 0x8a7242;
    const bbN = createToonBox(W, 0.16, 0.06, baseColor, { edges: false, castShadow: false });
    bbN.position.set(0, 0.08, -D / 2 + 0.03);
    const bbS = createToonBox(W, 0.16, 0.06, baseColor, { edges: false, castShadow: false });
    bbS.position.set(0, 0.08, D / 2 - 0.03);
    const bbWin = createToonBox(0.06, 0.16, D - 0.12, baseColor, { edges: false, castShadow: false });
    bbWin.position.set(isLeftWing ? -W / 2 + 0.03 : W / 2 - 0.03, 0.08, 0);
    this.group.add(bbN, bbS, bbWin);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffdf7)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  _buildExitDoorToHallway3F() {
    const z = 1.25;
    const isLeftWing = this.opts.side === 'left';
    const doorX = isLeftWing ? 3.26 : -3.26;
    const inward = isLeftWing ? -1 : 1; // 指向室内中心方向

    const doorGroup = new THREE.Group();
    doorGroup.position.set(doorX, 0, z);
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
      new THREE.MeshBasicMaterial({ color: 0xfff4d6 })
    );
    backing.rotation.y = isLeftWing ? -Math.PI / 2 : Math.PI / 2;
    backing.position.set(-inward * 0.02, 1.13, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(inward * 0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.14, this.opts.doorColor);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, this.opts.insetColor);
    inset.position.set(inward * 0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(inward * 0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const hallwayTitle = this.opts.hallwayLabel || `${this.opts.floorCode} 走廊`;
    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = this.opts.matBg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#4a3c1e';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🏢 出门去 ${hallwayTitle}`, w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.025, 0.7),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(inward * 0.62, 0.012, 0);
    mat.rotation.y = isLeftWing ? -Math.PI / 2 : Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: `room${this.opts.roomNo}-exit-hallway`,
      label: `返回 ${hallwayTitle}`,
      object: doorGroup,
      position: new THREE.Vector3(isLeftWing ? 2.55 : -2.55, 1.2, z),
      radius: 2.2,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = isLeftWing ? Math.PI * 0.45 : -Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏢', `走出 ${this.opts.roomNo} 室，回到 ${hallwayTitle}...`);
        setTimeout(() => {
          this.context.enterZone(this.opts.hallwayZone, `fromRoom${this.opts.roomNo}`);
        }, 300);
      },
    });
  }

  _buildVacantSignAndBoxes() {
    const isLeftWing = this.opts.side === 'left';
    const standX = isLeftWing ? 0.15 : -0.15;

    const stand = new THREE.Group();
    stand.position.set(standX, 0, -2.18);
    this.group.add(stand);

    const legL = createToonBox(0.06, 1.25, 0.06, 0x7b6430);
    legL.position.set(-0.46, 0.62, 0);
    legL.rotation.x = -0.1;
    const legR = createToonBox(0.06, 1.25, 0.06, 0x7b6430);
    legR.position.set(0.46, 0.62, 0);
    legR.rotation.x = -0.1;
    const backLeg = createToonBox(0.06, 1.15, 0.06, 0x7b6430);
    backLeg.position.set(0, 0.56, -0.26);
    backLeg.rotation.x = 0.25;

    const boardFrame = createToonBox(1.18, 0.78, 0.06, 0x7b6430);
    boardFrame.position.set(0, 1.05, 0.04);
    boardFrame.rotation.x = -0.1;

    const signTex = createCanvasTexture(384, 240, (ctx, w, h) => {
      ctx.fillStyle = '#fffdf6';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = this.opts.accentHex;
      ctx.fillRect(0, 0, w, 58);
      ctx.fillStyle = '#3a2f17';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🏡 ${this.opts.roomNo} 室 · 空置房间`, w / 2, 39);
      ctx.fillStyle = '#4a3c1e';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(`${this.opts.floorCode} 高层采光精装空房`, w / 2, 118);
      ctx.fillStyle = '#77633b';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('目前空置待入住 · 随时可布置新主题', w / 2, 168);
      ctx.strokeStyle = '#4a3c1e';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    });
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.7),
      createToonMaterial(0xffffff, { map: signTex })
    );
    signFace.position.set(0, 1.05, 0.08);
    signFace.rotation.x = -0.1;
    stand.add(legL, legR, backLeg, boardFrame, signFace);

    this._addCollider(standX - 0.7, standX + 0.7, -2.55, -1.75);

    this._registerInteractable({
      id: `room${this.opts.roomNo}-vacant-sign`,
      label: `查看 ${this.opts.roomNo} 房间空置说明`,
      object: stand,
      position: new THREE.Vector3(standX, 1.0, -1.65),
      radius: 2.15,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showToast('🏡', `${this.opts.roomNo} 室位于${this.opts.floorName}，视野开阔采光佳，目前空置待入住~`);
      },
    });

    const boxX = isLeftWing ? -2.55 : 2.55;
    const box1 = createToonBox(0.56, 0.44, 0.48, 0xdfb479);
    box1.position.set(boxX, 0.22, -2.25);
    box1.rotation.y = isLeftWing ? 0.12 : -0.12;
    const box2 = createToonBox(0.42, 0.34, 0.4, 0xe8c58e);
    box2.position.set(boxX + (isLeftWing ? 0.03 : -0.03), 0.61, -2.22);
    box2.rotation.y = isLeftWing ? -0.18 : 0.18;
    this.group.add(box1, box2);
    this._addCollider(boxX - 0.45, boxX + 0.45, -2.65, -1.85);
  }

  _buildWindowAndCeilingLamp() {
    const isLeftWing = this.opts.side === 'left';
    const isBeachSide = !isLeftWing; // 东侧 302、304 面向大海沙滩，复用海景沙滩窗台与沙滩阳台
    const x = isLeftWing ? -3.3 : 3.3;

    const winGroup = new THREE.Group();
    this.group.add(winGroup);

    const skyTex = isBeachSide
      ? createBeachWindowTexture()
      : createCanvasTexture(256, 256, (ctx, w, h) => {
          const g = ctx.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#6bc0f7');
          g.addColorStop(0.7, '#c7ecff');
          g.addColorStop(1, '#fff3d6');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.8), this.windowSkyMat);
    sky.rotation.y = isLeftWing ? Math.PI / 2 : -Math.PI / 2;
    sky.position.set(x + (isLeftWing ? -0.4 : 0.4), 1.8, -0.1);
    winGroup.add(sky);

    const sill = createToonBox(0.32, 0.1, 2.15, 0x8a7242);
    sill.position.set(x + (isLeftWing ? 0.1 : -0.1), 1.04, -0.1);
    const barV = createToonBox(0.09, 1.52, 0.08, 0xfff8e6);
    barV.position.set(x, 1.8, -0.1);
    const barH = createToonBox(0.06, 0.08, 2.0, 0xfff8e6);
    barH.position.set(x, 1.8, -0.1);
    winGroup.add(sill, barV, barH);

    if (isBeachSide) {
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
      beachMat.position.set(x - 0.56, 0.014, -0.1);
      beachMat.rotation.y = -Math.PI / 2;
      beachMat.receiveShadow = true;
      addCartoonEdges(beachMat);
      winGroup.add(beachMat);

      this._registerInteractable({
        id: `room${this.opts.roomNo}-beach-window`,
        label: `推开沙滩窗台走上 ${this.opts.roomNo} 沙滩海景阳台`,
        object: winGroup,
        position: new THREE.Vector3(2.55, 1.35, -0.1),
        radius: 2.35,
        onInteract: () => {
          if (this.context.isTransitioning()) return;
          this.context.soundFX.playDoorOpen();
          this.context.showToast('🏖️', `推开 ${this.opts.roomNo} 沙滩窗台，走上${this.opts.floorName}海景沙滩阳台...`);
          setTimeout(() => {
            this.context.enterZone(`balcony${this.opts.roomNo}`, 'fromRoom');
          }, 300);
        },
      });
    }

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 16, 12),
      createToonMaterial(0xfff9db, { emissive: 0xffe08a, emissiveIntensity: 0.85 })
    );
    dome.scale.set(1.2, 0.44, 1.2);
    dome.position.set(0, 3.28, 0);
    addHullOutline(dome, 1.05);
    this.group.add(dome);

    this.roomLight = new THREE.PointLight(0xffe9c2, 1.8, 11, 1.4);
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
      this.roomLight.intensity = mode === 'night' ? 2.25 : mode === 'dusk' ? 1.95 : 1.75;
    }
  }

  update(dt) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
  }
}
