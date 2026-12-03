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

const ROOMS_3F = [
  {
    roomNo: '301',
    zoneId: 'room301',
    side: -1,
    z: 1.2,
    doorColor: 0xfbd450,
    insetColor: 0xfff5cf,
    plateBg: '#ffe999',
    matBg: '#fff1bf',
    subtitle: '奶妈房间 💛',
    matText: '💛 301 奶妈房间',
    interactLabel: '进入 301 奶妈房间（奶蛙穹顶）',
    enterEmoji: '💛',
    enterToast: '推开 301 房门，欢迎来到黄色半球形奶妈房间...',
    isMilkFrogDome: true,
  },
  {
    roomNo: '302',
    zoneId: 'room302',
    side: 1,
    z: 1.2,
    doorColor: 0xe8b956,
    insetColor: 0xfff8e4,
    plateBg: '#f9e6ba',
    matBg: '#f3e5c3',
    subtitle: '奶蛙武馆 🥋',
    matText: '🥋 302 奶蛙武馆',
    interactLabel: '进入 302 奶蛙武馆（功夫奶蛙 · 落地海景阳台）',
    enterEmoji: '🥋',
    enterToast: '推开 302 武馆大门，功夫奶蛙正在榻榻米上等你切磋...',
    isKungFuDojo: true,
  },
  {
    roomNo: '303',
    zoneId: 'room303',
    side: -1,
    z: -4.2,
    doorColor: 0x9bd283,
    insetColor: 0xf6fceb,
    plateBg: '#e5f5d9',
    matBg: '#e5f5d9',
    subtitle: '豌豆尖的奶蛙 🌱',
    matText: '🌱 303 豌豆尖奶蛙',
    interactLabel: '进入 303 豌豆尖的奶蛙（满屋 14 只奶蛙）',
    enterEmoji: '🌱',
    enterToast: '推开 303 豌豆绿大门，满屋 14 只软萌奶蛙正在等你...',
    isPeaMilkFrog: true,
  },
  {
    roomNo: '304',
    zoneId: 'room304',
    side: 1,
    z: -4.2,
    doorColor: 0xf7bfd0,
    insetColor: 0xfff5f8,
    plateBg: '#fde4ec',
    matBg: '#fde4ec',
    subtitle: '女明星的家 🌟',
    matText: '🌟 304 女明星的家',
    interactLabel: '进入 304 女明星的家（奶猫 · 独立衣帽间 · 沙滩阳台）',
    enterEmoji: '🌟',
    enterToast: '推开 304 柔粉大门，4 只奶猫和女明星独立衣帽间等你参观...',
    isCelebrityHome: true,
  },
  {
    roomNo: '305',
    zoneId: 'room305',
    side: -1,
    z: -9.6,
    doorColor: 0x3b3834,
    insetColor: 0xf7f5ee,
    plateBg: '#f0ece1',
    matBg: '#e8e5dd',
    subtitle: '奶蛙大学校长室 🎓',
    matText: '🎓 305 校长室',
    interactLabel: '进入 305 奶蛙大学校长室（极简风）',
    enterEmoji: '🎓',
    enterToast: '推开 305 极简大门，拜访奶蛙大学校长室...',
    isPrincipalOffice: true,
  },
  {
    roomNo: '306',
    zoneId: 'room306',
    side: 1,
    z: -9.6,
    doorColor: 0xfbd450,
    insetColor: 0xfff8de,
    plateBg: '#ffe896',
    matBg: '#fff0bc',
    subtitle: '神的住所 ✨',
    matText: '✨ 306 神的住所',
    interactLabel: '进入 306 神的住所（满屋小猫）',
    enterEmoji: '✨',
    enterToast: '推开 306 圣殿大门，满屋可爱小猫正在迎接你...',
    isCatShrine: true,
  },
];

/**
 * 区域 11：奶蛙小区 3F 公寓走廊（电梯直达 + 301~306 共 6 间空置房间）
 */
export default class Hallway3FZone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Hallway3FZone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -2.18, maxX: 2.18, minZ: -12.75, maxZ: 7.75 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(0.0, 0, 5.6), yaw: Math.PI },
      fromElevator: { position: new THREE.Vector3(0.0, 0, 6.85), yaw: Math.PI },
      fromRoom301: { position: new THREE.Vector3(-1.35, 0, 1.2), yaw: Math.PI / 2 },
      fromRoom302: { position: new THREE.Vector3(1.35, 0, 1.2), yaw: -Math.PI / 2 },
      fromRoom303: { position: new THREE.Vector3(-1.35, 0, -4.2), yaw: Math.PI / 2 },
      fromRoom304: { position: new THREE.Vector3(1.35, 0, -4.2), yaw: -Math.PI / 2 },
      fromRoom305: { position: new THREE.Vector3(-1.35, 0, -9.6), yaw: Math.PI / 2 },
      fromRoom306: { position: new THREE.Vector3(1.35, 0, -9.6), yaw: -Math.PI / 2 },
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
    this._buildSixVacantDoors();
    this._buildElevator3F();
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

    // 3F 专属浅豆绿×奶黄中央长地毯
    const runnerTex = createCanvasTexture(
      256,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#e5f0df';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#88c083';
        ctx.fillRect(10, 0, 18, h);
        ctx.fillRect(w - 28, 0, 18, h);
        ctx.fillStyle = '#fbd450';
        ctx.fillRect(32, 0, 8, h);
        ctx.fillRect(w - 40, 0, 8, h);
        ctx.strokeStyle = '#6e5a28';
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

    // 2. 3F 清爽奶白 + 浅薄荷青护墙板 + 橄榄棕木腰线
    const wallTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#fffcf2';
        ctx.fillRect(0, 0, w, h * 0.65);

        ctx.fillStyle = '#d3e8cf';
        ctx.fillRect(0, h * 0.65, w, h * 0.35);

        ctx.strokeStyle = '#b4d4af';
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
      createToonMaterial(0xfff9ea)
    );
    backWall.position.set(0, H / 2, zMax + 0.12);
    backWall.receiveShadow = true;

    // 北侧尽头大窗墙面（严格分段零共面重叠）
    const frontBottom = createToonBox(W + 0.48, 1.05, 0.24, 0xd3e8cf, {
      edges: false,
      castShadow: false,
    });
    frontBottom.position.set(0, 0.525, zMin - 0.12);
    const frontTop = createToonBox(W + 0.48, 0.65, 0.24, 0xfffcf2, {
      edges: false,
      castShadow: false,
    });
    frontTop.position.set(0, H - 0.325, zMin - 0.12);
    const frontLeft = createToonBox(1.34, H - 1.7, 0.24, 0xfffcf2, {
      edges: false,
      castShadow: false,
    });
    frontLeft.position.set(-2.17, 1.05 + (H - 1.7) / 2, zMin - 0.12);
    const frontRight = createToonBox(1.34, H - 1.7, 0.24, 0xfffcf2, {
      edges: false,
      castShadow: false,
    });
    frontRight.position.set(2.17, 1.05 + (H - 1.7) / 2, zMin - 0.12);

    this.group.add(leftWall, rightWall, backWall, frontBottom, frontTop, frontLeft, frontRight);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, L + 0.2),
      createToonMaterial(0xfffdf6)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, H, zMid);
    this.group.add(ceiling);
  }

  /**
   * 301 ~ 306 六间空置房间大门（左右对称分布）
   */
  _buildSixVacantDoors() {
    ROOMS_3F.forEach((cfg) => {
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
        createToonMaterial(cfg.isCatShrine ? 0x7b6430 : 0xfbd450)
      );
      knob.position.set(isLeft ? 0.1 : -0.1, 1.06, 1.02);
      addHullOutline(knob, 1.1);
      pivot.add(panel, upperInset, lowerInset, knob);

      // 301 奶妈房间专属一对豆绿奶蛙眼睛门饰
      if (cfg.isMilkFrogDome) {
        [-0.14, 0.14].forEach((ez) => {
          const iris = new THREE.Mesh(
            new THREE.SphereGeometry(0.085, 12, 10),
            createToonMaterial(0x88c083)
          );
          iris.scale.set(0.45, 1, 1);
          iris.position.set(0.09, 1.7, 0.58 + ez);
          addHullOutline(iris, 1.08);
          const pupil = new THREE.Mesh(
            new THREE.SphereGeometry(0.045, 8, 8),
            createToonMaterial(0x1c1812)
          );
          pupil.scale.set(0.45, 1, 1);
          pupil.position.set(0.12, 1.7, 0.58 + ez);
          pivot.add(iris, pupil);
        });
      }

      // 302 奶蛙武馆专属红金武道徽章门饰
      if (cfg.isKungFuDojo) {
        const badge = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.05, 16),
          createToonMaterial(0xc94338)
        );
        badge.rotation.z = Math.PI / 2;
        badge.position.set(-0.09, 1.66, 0.58);
        addHullOutline(badge, 1.08);
        const crossV = createToonBox(0.04, 0.16, 0.036, 0xfbd450, { edges: false });
        crossV.position.set(-0.12, 1.66, 0.58);
        const crossH = createToonBox(0.04, 0.036, 0.16, 0xfbd450, { edges: false });
        crossH.position.set(-0.12, 1.64, 0.58);
        pivot.add(badge, crossV, crossH);
      }

      // 303 豌豆尖的奶蛙专属嫩绿豌豆芽 + 小奶蛙门饰
      if (cfg.isPeaMilkFrog) {
        const frogBadge = new THREE.Mesh(
          new THREE.SphereGeometry(0.12, 12, 10),
          createToonMaterial(0xfbd450)
        );
        frogBadge.scale.set(0.45, 1.05, 0.95);
        frogBadge.position.set(0.09, 1.65, 0.58);
        addHullOutline(frogBadge, 1.08);
        const leafL = new THREE.Mesh(
          new THREE.SphereGeometry(0.052, 8, 6),
          createToonMaterial(0x7cd45e)
        );
        leafL.scale.set(0.5, 0.6, 1.3);
        leafL.position.set(0.1, 1.81, 0.52);
        leafL.rotation.x = 0.4;
        const leafR = new THREE.Mesh(
          new THREE.SphereGeometry(0.052, 8, 6),
          createToonMaterial(0x7cd45e)
        );
        leafR.scale.set(0.5, 0.6, 1.3);
        leafR.position.set(0.1, 1.81, 0.64);
        leafR.rotation.x = -0.4;
        pivot.add(frogBadge, leafL, leafR);
      }

      // 304 女明星的家专属金色星光门饰
      if (cfg.isCelebrityHome) {
        const starRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.14, 0.022, 8, 18),
          createToonMaterial(0xfbd450, { emissive: 0xffd266, emissiveIntensity: 0.45 })
        );
        starRing.rotation.y = Math.PI / 2;
        starRing.position.set(-0.09, 1.66, 0.58);
        const starCore = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.085, 0),
          createToonMaterial(0xffe680, { emissive: 0xffcc44, emissiveIntensity: 0.55 })
        );
        starCore.position.set(-0.1, 1.66, 0.58);
        pivot.add(starRing, starCore);
      }

      // 305 奶蛙大学校长室极简黄铜学士帽装饰条
      if (cfg.isPrincipalOffice) {
        const capTop = createToonBox(0.05, 0.04, 0.3, 0xd8b86a);
        capTop.position.set(0.09, 1.72, 0.58);
        const capBase = createToonBox(0.05, 0.08, 0.18, 0x262421);
        capBase.position.set(0.085, 1.66, 0.58);
        pivot.add(capTop, capBase);
      }

      // 306 神的住所专属金色猫耳光环门饰
      if (cfg.isCatShrine) {
        const badgeHead = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 12, 10),
          createToonMaterial(0xfffdf6)
        );
        badgeHead.scale.set(0.45, 0.95, 1.05);
        badgeHead.position.set(-0.09, 1.66, 0.58);
        addHullOutline(badgeHead, 1.08);
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.11, 0.018, 6, 16),
          createToonMaterial(0xffe066, { emissive: 0xffc83d, emissiveIntensity: 0.65 })
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.set(-0.1, 1.84, 0.58);
        pivot.add(badgeHead, halo);
      }

      const plateTex = createDoorplateTexture(
        cfg.roomNo,
        cfg.subtitle || '空置房间 · 待入住',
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
        ctx.font = 'bold 28px sans-serif';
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
        label: cfg.interactLabel || `进入 ${cfg.roomNo} 空置房间`,
        object: doorGroup,
        position: new THREE.Vector3(isLeft ? -1.85 : 1.85, 1.2, cfg.z),
        radius: 2.35,
        onInteract: () => {
          if (this.context.isTransitioning()) return;
          this.doorTargets[cfg.roomNo] = isLeft ? -Math.PI * 0.48 : Math.PI * 0.48;
          this.context.soundFX.playDoorOpen();
          this.context.showToast(
            cfg.enterEmoji || '🏡',
            cfg.enterToast || `推开 ${cfg.roomNo} 房门，参观 3F 空置新房...`
          );
          setTimeout(() => {
            this.context.enterZone(cfg.zoneId, 'fromHallway');
          }, 320);
        },
      });
    });
  }

  /**
   * 南墙：3F 电梯间（可乘电梯往返 2F / 1F）
   */
  _buildElevator3F() {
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

    this.elevLeftDoor = createToonBox(0.92, 2.32, 0.08, 0xdcead6);
    this.elevLeftDoor.position.set(-0.48, 1.16, -0.05);
    this.elevRightDoor = createToonBox(0.92, 2.32, 0.08, 0xdcead6);
    this.elevRightDoor.position.set(0.48, 1.16, -0.05);
    elevGroup.add(this.elevLeftDoor, this.elevRightDoor);

    const dispTex = createCanvasTexture(128, 64, (ctx, w, h) => {
      ctx.fillStyle = '#2c2522';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#8ee4a0';
      ctx.font = 'bold 38px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('3F ▼', w / 2, h / 2);
    });
    const disp = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.24, 0.08),
      createToonMaterial(0xffffff, { map: dispTex, emissive: 0x223322, emissiveIntensity: 0.4 })
    );
    disp.position.set(0, 2.74, -0.06);
    addCartoonEdges(disp);
    elevGroup.add(disp);

    const btnPanel = createToonBox(0.18, 0.34, 0.08, 0xf2ebe0);
    btnPanel.position.set(1.36, 1.25, -0.02);
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.06, 12),
      createToonMaterial(0x88c083, { emissive: 0x5ca856, emissiveIntensity: 0.5 })
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.set(1.36, 1.25, -0.07);
    elevGroup.add(btnPanel, btn);

    this._registerInteractable({
      id: 'elevator-3f',
      label: '乘坐电梯（前往 4F / 2F / 1F / B1）',
      object: elevGroup,
      position: new THREE.Vector3(0, 1.2, 7.6),
      radius: 2.4,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.context.soundFX.playChime();
        if (typeof this.context.openElevatorModal === 'function') {
          this.context.openElevatorModal('3F', () => {
            this.elevTargetOpen = 1;
          });
        }
      },
    });
  }

  /**
   * 3F 楼层导览板与走廊休闲木长椅
   */
  _buildFloorGuideAndBench() {
    // 左墙 3F 导览板 (z = 4.6)
    const board = new THREE.Group();
    board.position.set(-2.55, 1.68, 4.6);
    this.group.add(board);

    const frame = createToonBox(0.08, 1.08, 1.72, 0x7b6430);
    board.add(frame);

    const tex = createCanvasTexture(640, 384, (ctx, w, h) => {
      ctx.fillStyle = '#fffdf6';
      ctx.fillRect(0, 0, w, h);

      // 顶部标题栏
      ctx.fillStyle = '#88c083';
      ctx.fillRect(0, 0, w, 74);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 奶蛙小区 · 3F 楼层导览', w / 2, 38, w - 32);

      // 左右分栏卡片，保证所有房号与名称完整清晰显示
      const drawCol = (x, title, rows) => {
        const colW = 286;
        const colY = 92;
        const colH = 268;
        ctx.fillStyle = '#fff6dc';
        ctx.fillRect(x, colY, colW, colH);
        ctx.strokeStyle = '#d8c28a';
        ctx.lineWidth = 4;
        ctx.strokeRect(x, colY, colW, colH);

        ctx.fillStyle = '#6c5827';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, x + colW / 2, colY + 34, colW - 20);

        ctx.strokeStyle = '#e5d4a6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 16, colY + 60);
        ctx.lineTo(x + colW - 16, colY + 60);
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#3f3218';
        ctx.font = 'bold 23px sans-serif';
        rows.forEach((line, idx) => {
          ctx.fillText(line, x + 18, colY + 102 + idx * 64, colW - 36);
        });
      };

      drawCol(24, '◀ 走廊左侧', [
        '💛 301  奶妈房间',
        '🌱 303  豌豆尖奶蛙',
        '🎓 305  奶蛙校长室',
      ]);
      drawCol(330, '走廊右侧 ▶', [
        '🥋 302  奶蛙武馆',
        '🌟 304  女明星的家',
        '✨ 306  神的住所',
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
      id: 'guide-3f',
      label: '查看 3F 楼层导览',
      object: board,
      position: new THREE.Vector3(-1.85, 1.5, 4.6),
      radius: 2.1,
      onInteract: () => {
        this.context.soundFX.playPop();
        this.context.showToast('🏢', '3F 六间主题房已全部满员：左侧 301 奶妈房 / 303 豌豆尖奶蛙 / 305 校长室，右侧 302 奶蛙武馆 / 304 女明星家 / 306 神的住所！');
      },
    });

    // 右墙木质休闲长椅 (z = 4.6)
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

  /**
   * 3F 尽头采光大窗、飘动云朵与龟背竹盆栽
   */
  _buildEndWindowAndPlants() {
    const z = -13.45;
    const skyTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#6bc0f7');
      grad.addColorStop(0.65, '#c2ebff');
      grad.addColorStop(1, '#fff4dc');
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
      cg.position.set(-1.5 + i * 1.5, 2.2 + (i % 2) * 0.28, z - 0.75);
      cg.userData.baseX = cg.position.x;
      cg.userData.speed = 0.24 + i * 0.07;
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
        createToonMaterial(0x88c083, { side: THREE.DoubleSide })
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
