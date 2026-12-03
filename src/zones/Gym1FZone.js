import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 7：1F 奶蛙元气健身房（跑步机、卧推举铁、哑铃架、拳击沙袋、瑜伽拉伸与能量补给吧）
 */
export default class Gym1FZone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Gym1FZone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.78, maxX: 3.78, minZ: -3.18, maxZ: 3.18 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(2.85, 0, 0.8), yaw: -Math.PI * 0.6 },
      fromLobby: { position: new THREE.Vector3(2.85, 0, 0.8), yaw: -Math.PI * 0.6 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;

    this.treadmillActive = false;
    this.treadmillBeltTex = null;

    this.barbellGroup = null;
    this.barbellLiftPhase = 0;

    this.punchBagPivot = null;
    this.punchSwing = 0;

    this.yogaBall = null;
    this.yogaBounce = 0;

    this.clouds = [];
    this.gymLights = [];
    this.windowSkyMat = null;
    this.atlasPosterClicks = 0;
  }

  build() {
    this._buildGymShell();
    this._buildExitDoorToLobby();
    this._buildTreadmills();
    this._buildBenchPressAndDumbbells();
    this._buildPunchingBag();
    this._buildYogaArea();
    this._buildLockersAndShakeBar();
    this._buildNorthWindowAndPosters();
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

  _buildGymShell() {
    const W = 8.4;
    const D = 7.2;
    const H = 3.5;

    // 活力运动橡胶地垫（暖麦底 + 豆绿拼块与跑道标线）
    const floorTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        const s = 128;
        for (let r = 0; r < 4; r += 1) {
          for (let c = 0; c < 4; c += 1) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#f4e4be' : '#e5f0dd';
            ctx.fillRect(c * s, r * s, s, s);
            ctx.strokeStyle = '#d3c5a3';
            ctx.lineWidth = 3;
            ctx.strokeRect(c * s, r * s, s, s);
          }
        }
      },
      3,
      3
    );
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 活力浅奶黄 + 豆绿腰线墙面
    const wallTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#fff9e6';
        ctx.fillRect(0, 0, w, h * 0.72);
        ctx.fillStyle = '#cde6c8';
        ctx.fillRect(0, h * 0.72, w, h * 0.28);
        ctx.fillStyle = '#fbd450';
        ctx.fillRect(0, h * 0.7, w, 14);
        ctx.fillStyle = '#6e5a28';
        ctx.fillRect(0, h - 18, w, 18);
      },
      3,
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

    // 北墙带落地采光窗（x = -2.6 ~ +1.6, y = 0.9 ~ 2.85，严格分段零共面重叠）
    const nBot = createToonBox(W + 0.48, 0.9, 0.24, 0xcde6c8, { edges: false, castShadow: false });
    nBot.position.set(0, 0.45, -D / 2 - 0.12);
    const nTop = createToonBox(W + 0.48, H - 2.85, 0.24, 0xfff9e6, {
      edges: false,
      castShadow: false,
    });
    nTop.position.set(0, 2.85 + (H - 2.85) / 2, -D / 2 - 0.12);
    const nLeft = createToonBox(1.84, 2.85 - 0.9, 0.24, 0xfff9e6, {
      edges: false,
      castShadow: false,
    });
    nLeft.position.set(-3.52, 0.9 + (2.85 - 0.9) / 2, -D / 2 - 0.12);
    const nRight = createToonBox(2.84, 2.85 - 0.9, 0.24, 0xfff9e6, {
      edges: false,
      castShadow: false,
    });
    nRight.position.set(3.02, 0.9 + (2.85 - 0.9) / 2, -D / 2 - 0.12);

    this.group.add(leftWall, rightWall, southWall, nBot, nTop, nLeft, nRight);

    // 健身房大落地镜（西墙局部装饰，留足镜面与框体深度差避免闪烁）
    const mirrorFrame = createToonBox(0.06, 2.1, 3.2, 0x7b6430, { castShadow: false });
    mirrorFrame.position.set(-W / 2 + 0.03, 1.45, -0.35);
    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(3.04, 1.94),
      createToonMaterial(0xdcf3ff, { emissive: 0x88b8d4, emissiveIntensity: 0.22 })
    );
    mirrorGlass.rotation.y = Math.PI / 2;
    mirrorGlass.position.set(-W / 2 + 0.072, 1.45, -0.35);
    this.group.add(mirrorFrame, mirrorGlass);

    // 天花板（单面朝下）
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffdf6)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 东墙：返回 1F 小区大厅大门
   */
  _buildExitDoorToLobby() {
    const z = 0.8;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(4.16, 0, z);
    this.group.add(doorGroup);

    const frameColor = 0x7b6430;
    const p1 = createToonBox(0.18, 2.46, 0.16, frameColor);
    p1.position.set(0, 1.23, -0.78);
    const p2 = createToonBox(0.18, 2.46, 0.16, frameColor);
    p2.position.set(0, 1.23, 0.78);
    const top = createToonBox(0.22, 0.16, 1.72, frameColor);
    top.position.set(0, 2.46, 0);
    doorGroup.add(p1, p2, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 2.36),
      new THREE.MeshBasicMaterial({ color: 0xfff0be })
    );
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.02, 1.18, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(-0.02, 0, -0.7);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.32, 1.4, 0x88c083);
    panel.position.set(0, 1.16, 0.7);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.06, 1.38),
      new THREE.MeshToonMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.5 })
    );
    glass.rotation.y = -Math.PI / 2;
    glass.position.set(-0.06, 1.38, 0.7);
    const handle = createToonBox(0.08, 0.38, 0.06, 0xfbd450);
    handle.position.set(-0.08, 1.1, 1.24);
    this.exitDoorPivot.add(panel, glass, handle);

    // 门口脚垫（面朝右门正面阅读）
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
      ctx.fillText('🏛️ 返回1F大厅', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 0.025, 0.74),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(-0.68, 0.012, 0);
    mat.rotation.y = -Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'gym-exit-lobby',
      label: '返回 1F 小区大厅',
      object: doorGroup,
      position: new THREE.Vector3(3.35, 1.2, z),
      radius: 2.3,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏛️', '走出健身房，回到 1F 小区大厅...');
        setTimeout(() => {
          this.context.enterZone('lobby1F', 'fromGym');
        }, 300);
      },
    });
  }

  /**
   * 🏃 两台电动卡通跑步机（可互动启停跑带并打卡赚金币）
   */
  _buildTreadmills() {
    this.treadmillBeltTex = createCanvasTexture(
      128,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#4a4339';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#6b6254';
        for (let y = 0; y < h; y += 32) {
          ctx.fillRect(8, y, w - 16, 10);
        }
        ctx.fillStyle = '#fbd450';
        ctx.fillRect(w / 2 - 4, 0, 8, h);
      },
      1,
      2
    );

    const group = new THREE.Group();
    this.group.add(group);

    [-1.45, 0.35].forEach((tx) => {
      const tm = new THREE.Group();
      tm.position.set(tx, 0, -2.35);

      // 跑台底座
      const deck = createToonBox(1.06, 0.16, 1.92, 0xfbd450);
      deck.position.y = 0.12;
      const belt = new THREE.Mesh(
        new THREE.PlaneGeometry(0.84, 1.68),
        createToonMaterial(0xffffff, { map: this.treadmillBeltTex })
      );
      belt.rotation.x = -Math.PI / 2;
      belt.position.set(0, 0.205, 0.05);
      tm.add(deck, belt);

      // 扶手立柱与仪表盘
      [-0.46, 0.46].forEach((px) => {
        const post = createToonBox(0.08, 1.15, 0.1, 0x6e5a28);
        post.position.set(px, 0.68, -0.78);
        const rail = createToonBox(0.07, 0.07, 0.62, 0x88c083);
        rail.position.set(px, 1.1, -0.5);
        tm.add(post, rail);
      });

      const consoleBox = createToonBox(1.04, 0.28, 0.26, 0xfff5d6);
      consoleBox.position.set(0, 1.24, -0.76);
      consoleBox.rotation.x = -0.35;
      const screen = createToonBox(0.56, 0.16, 0.04, 0x2b3e34, { edges: false });
      screen.position.set(0, 1.28, -0.64);
      screen.rotation.x = -0.35;
      tm.add(consoleBox, screen);

      group.add(tm);
      this._addCollider(tx - 0.62, tx + 0.62, -3.4, -1.3);
    });

    this._registerInteractable({
      id: 'gym-treadmills',
      label: '在跑步机上慢跑打卡（+2🪙）',
      object: group,
      position: new THREE.Vector3(-0.55, 0.9, -1.35),
      radius: 2.35,
      onInteract: () => {
        this.treadmillActive = !this.treadmillActive;
        this.context.soundFX.playChime();
        if (this.treadmillActive && typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
          this.context.showToast('🏃', '滴滴！跑步机启动 6.5km/h，完成元气慢跑打卡 +2 金币！');
        } else {
          this.context.showToast('🏃', '已暂停跑步机，记得补充水分哦~');
        }
      },
    });
  }

  /**
   * 🏋️ 卧推举铁架 & 彩色哑铃架
   */
  _buildBenchPressAndDumbbells() {
    // 1. 卧推架 (x = -3.05, z = 0.3)
    const bp = new THREE.Group();
    bp.position.set(-3.05, 0, 0.3);
    this.group.add(bp);

    const benchPad = createToonBox(1.38, 0.14, 0.48, 0x88c083);
    benchPad.position.set(0.15, 0.48, 0);
    const benchLeg1 = createToonBox(0.1, 0.44, 0.38, 0x6e5a28);
    benchLeg1.position.set(-0.35, 0.22, 0);
    const benchLeg2 = createToonBox(0.1, 0.44, 0.38, 0x6e5a28);
    benchLeg2.position.set(0.62, 0.22, 0);
    bp.add(benchPad, benchLeg1, benchLeg2);

    // 杠铃支架
    [-0.45, 0.45].forEach((rz) => {
      const stand = createToonBox(0.1, 1.15, 0.1, 0x6e5a28);
      stand.position.set(-0.42, 0.58, rz);
      bp.add(stand);
    });

    // 可动画抬举的卡通大杠铃
    this.barbellGroup = new THREE.Group();
    this.barbellGroup.position.set(-0.42, 1.12, 0);
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 1.72, 10),
      createToonMaterial(0xd9d2c5)
    );
    bar.rotation.x = Math.PI / 2;
    this.barbellGroup.add(bar);

    [-0.68, -0.58, 0.58, 0.68].forEach((pz, idx) => {
      const r = idx === 1 || idx === 2 ? 0.22 : 0.17;
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.07, 16),
        createToonMaterial(idx === 1 || idx === 2 ? 0xfbd450 : 0x7b6430)
      );
      plate.rotation.x = Math.PI / 2;
      plate.position.z = pz;
      addHullOutline(plate, 1.07);
      this.barbellGroup.add(plate);
    });
    bp.add(this.barbellGroup);

    this._addCollider(-3.8, -2.1, -0.65, 1.25);

    this._registerInteractable({
      id: 'gym-bench-press',
      label: '卧推举铁锻炼（+2🪙）',
      object: bp,
      position: new THREE.Vector3(-2.15, 0.9, 0.3),
      radius: 2.25,
      onInteract: () => {
        this.barbellLiftPhase = 1.0;
        this.context.soundFX.playChime();
        if (this.context.vibrate) this.context.vibrate.short('medium');
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        this.context.showToast('🏋️', '嘿咻！漂亮完成一组奶蛙卧推，力量满满 +2 金币！');
      },
    });

    // 2. 彩色哑铃架 (x = -3.45, z = -1.75)
    const rack = new THREE.Group();
    rack.position.set(-3.45, 0, -1.75);
    const frame = createToonBox(0.55, 0.85, 1.35, 0x6e5a28);
    frame.position.y = 0.425;
    rack.add(frame);

    const dbColors = [0xfbd450, 0x88c083, 0xff9f68];
    for (let i = 0; i < 3; i += 1) {
      const db = createToonBox(0.32, 0.12, 0.28, dbColors[i]);
      db.position.set(0.06, 0.92, -0.4 + i * 0.4);
      rack.add(db);
    }
    this.group.add(rack);
    this._addCollider(-3.9, -3.0, -2.55, -0.95);

    this._registerInteractable({
      id: 'gym-dumbbells',
      label: '举两下彩色哑铃热身（+1🪙）',
      object: rack,
      position: new THREE.Vector3(-2.75, 0.85, -1.75),
      radius: 1.9,
      onInteract: () => {
        this.context.soundFX.playPop();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast('💪', '左右各举 10 下哑铃，手臂热身完毕 +1 金币！');
      },
    });
  }

  /**
   * 🥊 吊挂卡通拳击沙袋（打击后会物理摆动！）
   */
  _buildPunchingBag() {
    const corner = new THREE.Group();
    corner.position.set(-2.1, 0, 2.35);
    this.group.add(corner);

    const standBase = createToonBox(0.95, 0.12, 0.95, 0x6e5a28);
    standBase.position.y = 0.06;
    const pole = createToonBox(0.1, 2.35, 0.1, 0x6e5a28);
    pole.position.set(-0.36, 1.24, 0);
    const arm = createToonBox(0.68, 0.1, 0.1, 0x6e5a28);
    arm.position.set(-0.08, 2.36, 0);
    corner.add(standBase, pole, arm);

    this.punchBagPivot = new THREE.Group();
    this.punchBagPivot.position.set(0.22, 2.32, 0);
    const chain = createToonBox(0.03, 0.32, 0.03, 0x4a3c1e, { edges: false });
    chain.position.y = -0.16;
    const bag = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22, 0.85, 8, 14),
      createToonMaterial(0xfbd450)
    );
    bag.position.y = -0.82;
    bag.castShadow = true;
    addHullOutline(bag, 1.055);
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.226, 0.226, 0.18, 14),
      createToonMaterial(0x7b6430)
    );
    stripe.position.y = -0.78;
    this.punchBagPivot.add(chain, bag, stripe);
    corner.add(this.punchBagPivot);

    this._addCollider(-2.65, -1.45, 1.75, 2.95);

    this._registerInteractable({
      id: 'gym-punch-bag',
      label: '打几拳沙袋解压（+1🪙）',
      object: corner,
      position: new THREE.Vector3(-1.45, 1.15, 2.1),
      radius: 2.05,
      onInteract: () => {
        this.punchSwing = 1.0;
        this.context.soundFX.playKnock();
        if (this.context.vibrate) this.context.vibrate.short('heavy');
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast('🥊', '砰砰砰！一套奶蛙组合拳超解压 +1 金币！');
      },
    });
  }

  /**
   * 🧘 瑜伽垫与大号健身弹力球
   */
  _buildYogaArea() {
    const area = new THREE.Group();
    area.position.set(1.35, 0, 2.15);
    this.group.add(area);

    const mat1 = createToonBox(1.75, 0.025, 0.72, 0x88c083);
    mat1.position.set(0, 0.014, -0.45);
    const mat2 = createToonBox(1.75, 0.025, 0.72, 0xfbd450);
    mat2.position.set(0, 0.014, 0.45);
    area.add(mat1, mat2);

    // 弹力大健身球
    this.yogaBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 18, 16),
      createToonMaterial(0xb8d4f0)
    );
    this.yogaBall.position.set(1.22, 0.36, 0.15);
    this.yogaBall.castShadow = true;
    addHullOutline(this.yogaBall, 1.05);
    area.add(this.yogaBall);

    this._addCollider(2.15, 3.0, 1.85, 2.75);

    this._registerInteractable({
      id: 'gym-yoga',
      label: '在瑜伽垫与健身球区拉伸放松',
      object: area,
      position: new THREE.Vector3(1.5, 0.6, 2.0),
      radius: 2.1,
      onInteract: () => {
        this.yogaBounce = 1.0;
        this.context.soundFX.playPop();
        this.context.showToast('🧘', '深呼吸伸个大懒腰~ 运动完记得好好拉伸哦！');
      },
    });
  }

  /**
   * 🥤 储物柜与冰镇能量奶昔吧台
   */
  _buildLockersAndShakeBar() {
    const corner = new THREE.Group();
    corner.position.set(2.65, 0, -2.85);
    this.group.add(corner);

    // 运动储物柜
    const locker = createToonBox(1.45, 2.05, 0.56, 0x88c083);
    locker.position.set(0.45, 1.025, 0);
    corner.add(locker);

    // 能量奶昔冰柜吧台
    const bar = createToonBox(1.05, 1.05, 0.72, 0xedd39e);
    bar.position.set(-0.95, 0.525, 0.12);
    const cup1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.05, 0.18, 10),
      createToonMaterial(0xfbd450)
    );
    cup1.position.set(-1.12, 1.14, 0.12);
    const cup2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.05, 0.18, 10),
      createToonMaterial(0x9ce3a0)
    );
    cup2.position.set(-0.84, 1.14, 0.12);
    corner.add(bar, cup1, cup2);

    this._addCollider(1.1, 3.9, -3.35, -2.35);

    this._registerInteractable({
      id: 'gym-shake-bar',
      label: '喝一杯冰镇能量蛋白奶昔',
      object: corner,
      position: new THREE.Vector3(1.85, 1.0, -2.1),
      radius: 2.1,
      onInteract: () => {
        this.context.soundFX.playVending();
        this.context.showToast('🥤', '吨吨吨！喝完一杯【奶黄香蕉蛋白奶昔】，元气值拉满！');
      },
    });
  }

  /**
   * 北墙采光大窗 + 健身房激励海报
   */
  _buildNorthWindowAndPosters() {
    const z = -3.6;
    const skyTex = createCanvasTexture(512, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#72c5f7');
      grad.addColorStop(0.68, '#c7ecff');
      grad.addColorStop(1, '#d9f0c7');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), this.windowSkyMat);
    sky.position.set(-0.5, 1.9, z - 0.9);
    this.group.add(sky);

    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 2; i += 1) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), cloudMat);
      s2.position.set(0.28, -0.05, 0);
      cg.add(s1, s2);
      cg.position.set(-1.5 + i * 2.1, 2.2, z - 0.5);
      cg.userData.baseX = cg.position.x;
      cg.userData.speed = 0.24 + i * 0.08;
      this.group.add(cg);
      this.clouds.push(cg);
    }

    const bar = createToonBox(0.08, 1.98, 0.08, 0xfff8eb);
    bar.position.set(-0.5, 1.88, z);
    const sill = createToonBox(4.4, 0.1, 0.26, 0x7b6430);
    sill.position.set(-0.5, 0.92, z + 0.04);
    this.group.add(bar, sill);

    // 南墙视觉中心：巨幅装裱挂画《托举地球的猛男奶蛙》（573×800 原比例）
    const artGroup = new THREE.Group();
    artGroup.position.set(0.0, 1.88, 3.55);
    artGroup.rotation.y = Math.PI;
    this.group.add(artGroup);

    const frame = createToonBox(1.56, 2.1, 0.07, 0x6e5a28, { castShadow: false });
    const matBoard = createToonBox(1.44, 1.98, 0.016, 0xfffef8, {
      edges: false,
      castShadow: false,
    });
    matBoard.position.z = 0.04;

    const atlasTex = new THREE.TextureLoader().load('./posters/naiva-atlas-gym.jpg');
    atlasTex.colorSpace = THREE.SRGBColorSpace;
    const atlasArt = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 1.9),
      new THREE.MeshBasicMaterial({ map: atlasTex })
    );
    atlasArt.position.z = 0.052;
    artGroup.add(frame, matBoard, atlasArt);

    this._registerInteractable({
      id: 'gym-atlas-poster',
      label: '瞻仰健身房镇馆巨画《力举地球 · 猛男奶蛙》(+1🪙)',
      object: artGroup,
      position: new THREE.Vector3(0.0, 1.75, 2.55),
      radius: 2.55,
      onInteract: () => {
        this.atlasPosterClicks += 1;
        this.context.soundFX.playChime();
        const first = this.atlasPosterClicks === 1;
        if (first && typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showModal(
          '💪 1F 健身房镇馆海报 · 力举地球奶蛙',
          `<div style="text-align:center;">
            <img src="./posters/naiva-atlas-gym.jpg" alt="力举地球猛男奶蛙" style="max-width:100%;max-height:330px;border-radius:12px;border:3px solid #6e5a28;box-shadow:0 8px 24px rgba(74,60,30,0.2);" />
            <p style="margin-top:10px;color:#4a3c1e;font-weight:800;">「今天多做一组卧推，明天就能徒手举地球！」${first ? '（元气激励 +1🪙）' : ''}</p>
          </div>`
        );
      },
    });
  }

  _buildCeilingLights() {
    [
      [-1.8, -0.8],
      [1.8, -0.8],
      [0, 1.8],
    ].forEach(([lx, lz]) => {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 14, 10),
        createToonMaterial(0xfff9db, { emissive: 0xffdf88, emissiveIntensity: 0.88 })
      );
      dome.scale.set(1.25, 0.42, 1.25);
      dome.position.set(lx, 3.38, lz);
      addHullOutline(dome, 1.05);
      this.group.add(dome);

      const light = new THREE.PointLight(0xffe8c2, 1.5, 9.5, 1.4);
      light.position.set(lx, 3.05, lz);
      this.group.add(light);
      this.gymLights.push(light);
    });
  }

  applyTimeOfDay(mode) {
    const intensity = mode === 'night' ? 2.1 : mode === 'dusk' ? 1.8 : 1.4;
    this.gymLights.forEach((l) => {
      l.intensity = intensity;
    });
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x28385e);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xffb88c);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    // 跑步机跑带滚动
    if (this.treadmillActive && this.treadmillBeltTex) {
      this.treadmillBeltTex.offset.y -= dt * 2.2;
    }

    // 卧推杠铃推举动画
    if (this.barbellGroup && this.barbellLiftPhase > 0.001) {
      this.barbellLiftPhase = Math.max(0, this.barbellLiftPhase - dt * 1.1);
      const lift = Math.sin(this.barbellLiftPhase * Math.PI * 2) * 0.28;
      this.barbellGroup.position.y = 1.12 + Math.max(0, lift);
    }

    // 拳击沙袋阻尼摆动
    if (this.punchBagPivot && this.punchSwing > 0.001) {
      this.punchSwing = Math.max(0, this.punchSwing - dt * 0.85);
      this.punchBagPivot.rotation.z = Math.sin(this.punchSwing * Math.PI * 5) * 0.36 * this.punchSwing;
      this.punchBagPivot.rotation.x = Math.cos(this.punchSwing * Math.PI * 4) * 0.14 * this.punchSwing;
    }

    // 健身球弹性回弹
    if (this.yogaBall && this.yogaBounce > 0.001) {
      this.yogaBounce = Math.max(0, this.yogaBounce - dt * 2.2);
      const s = Math.sin(this.yogaBounce * Math.PI * 3) * 0.18 * this.yogaBounce;
      this.yogaBall.scale.set(1 + s, 1 - s * 1.1, 1 + s);
      this.yogaBall.position.y = 0.36 + Math.abs(s) * 0.4;
    }

    this.clouds.forEach((c) => {
      c.position.x = c.userData.baseX + Math.sin(elapsed * c.userData.speed) * 0.5;
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.clouds = [];
    this.gymLights = [];
  }
}
