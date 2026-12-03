import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
} from '../utils/toonFactory.js';

const KART_PAINTS = [
  { name: '经典奶蛋黄', primary: 0xfbd450, accent: 0xeed4a0, lip: 0xf7c63a },
  { name: '冰川通透蓝', primary: 0x62beff, accent: 0xd9f2ff, lip: 0x4aa8f0 },
  { name: '抹茶豌豆绿', primary: 0x84c97a, accent: 0xdef4ce, lip: 0x6db563 },
  { name: '草莓马卡龙粉', primary: 0xffa1c5, accent: 0xffe0ec, lip: 0xf285b0 },
];

const RACING_ITEMS = [
  { id: 'super_nitro', label: '⚡ 超级氮气 [F]', name: '超级氮气罐' },
  { id: 'shield', label: '🛡️ 极速护盾 [F]', name: '彩虹极速盾' },
  { id: 'magnet', label: '🧲 金币磁铁 [F]', name: '金币磁铁' },
  { id: 'lucky_star', label: '🌟 幸运涡轮 [F]', name: '幸运星冲刺' },
];

/**
 * 区域 18：B1 地下室扩建大赛道（46m × 32m 超宽敞 F1 弯道电路，仅保留原版奶蛙卡丁车）
 * - 扩建后的 S 型错位多弯大跑道：长直道 + 东侧发卡弯 + 北侧高速 S 弯 + 西侧双弯心大弯
 * - 仅保留玩家专属的 3D「奶蛙卡丁车」（奶黄车体 + 绿眼大鼻子 + 橄榄棕桶椅/方向盘 + 防滚架 + 尾翼 + 四大肥胎）
 * - 玩法：🏆 3 圈极限计时挑战（3-2-1-GO 发车 · 金/银/铜牌奖金）· 🔥 漂移集气迷你涡轮 ·
 *         ⚡ 5 处霓虹加速带 · 🪙 16 枚赛道金币 · ❓ 5 个彩虹道具箱 · 🎨 4 套车漆改装
 */
export default class BasementB1Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'BasementB1Zone';
    this.colliders = [];
    this.interactables = [];

    // B1 扩建地下赛车馆：46m × 32m 超大空间
    this.bounds = { minX: -22.0, maxX: 22.0, minZ: -15.0, maxZ: 15.0 };

    this.spawnPoints = {
      default: { position: new THREE.Vector3(-10.5, 0, 13.6), yaw: Math.PI * 0.72 },
      fromElevator: { position: new THREE.Vector3(-10.5, 0, 13.6), yaw: Math.PI * 0.72 },
    };

    // 电梯门动画
    this.elevLeftDoor = null;
    this.elevRightDoor = null;
    this.elevTargetOpen = 0;

    // 唯一原版奶蛙卡丁车引用
    this.kartGroup = null;
    this.kartBodyBounce = null;
    this.kartSteeringWheel = null;
    this.frontWheelSteerPivots = [];
    this.wheelSpinMeshes = [];
    this.boostFlameL = null;
    this.boostFlameR = null;
    this.driftSparkL = null;
    this.driftSparkR = null;
    this.shieldBubble = null;
    this.magnetRing = null;
    this.kartPrimaryMat = null;
    this.kartAccentMat = null;
    this.kartLipMat = null;
    this.paintIdx = 0;

    // 车辆物理状态（停放于南直道起终点线前，车头朝东 +X）
    this.kartPos = new THREE.Vector3(-3.2, 0, 9.8);
    this.kartYaw = Math.PI / 2;
    this.kartSpeed = 0;
    this.kartSteerAngle = 0;
    this.isDriving = false;

    // 氮气 / 漂移 / 道具 / Buff 状态
    this.nitro = 80;
    this.boostPadTimer = 0;
    this.miniTurboTimer = 0;
    this.isDrifting = false;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.shieldTimer = 0;
    this.magnetTimer = 0;
    this.heldItem = null;
    this.trackCoinsCollected = 0;
    this.coinRewardProgress = 0;

    // 赛事与圈数状态（'free' | 'countdown' | 'racing' | 'finished'）
    this.raceMode = 'free';
    this.raceTotalLaps = 3;
    this.countdownTimer = 0;
    this.lastCountdownStep = 4;
    this.raceElapsedSec = 0;
    this.lapCount = 0;
    this.lapStartTime = 0;
    this.bestLapSec = null;
    this.cpEast = false;
    this.cpNorth = false;
    this.cpWest = false;
    this.wasBeforeFinish = true;

    // 赛道动态玩法对象
    this.boostPads = [];
    this.trackCoins = [];
    this.itemBoxes = [];

    this.kartInteractable = null;
    this.lights = [];
    this.startLightMats = [];
    this.hudSyncAccum = 0;
  }

  build() {
    this._buildBasementShell();
    this._buildExpandedRaceTrack();
    this._buildStartFinishGantryAndInfield();
    this._buildBoostPadsCoinsAndItemBoxes();
    this._buildElevatorB1();
    this._buildGarageDecorAndPaintBooth();
    this._buildDrivableMilkFrogKart();
    this._buildOverheadLighting();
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

  _buildBasementShell() {
    const W = 46.0;
    const D = 32.0;
    const H = 4.8;

    const floorTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#cfd5db';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(130, 142, 154, 0.2)';
        ctx.lineWidth = 3;
        for (let i = 0; i <= w; i += 64) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, h);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(w, i);
          ctx.stroke();
        }
      },
      10,
      7
    );
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      createToonMaterial(0xffffff, { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    const wallTex = createCanvasTexture(
      512,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#eef1f3';
        ctx.fillRect(0, 0, w, h * 0.56);
        ctx.fillStyle = '#fbd450';
        ctx.fillRect(0, h * 0.56, w, h * 0.08);
        ctx.fillStyle = '#88c083';
        ctx.fillRect(0, h * 0.64, w, h * 0.05);
        ctx.fillStyle = '#adb6bf';
        ctx.fillRect(0, h * 0.69, w, h * 0.31);
        ctx.fillStyle = '#4a4332';
        for (let x = -32; x < w + 32; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, h);
          ctx.lineTo(x + 22, h);
          ctx.lineTo(x + 36, h - 22);
          ctx.lineTo(x + 14, h - 22);
          ctx.closePath();
          ctx.fill();
        }
      },
      10,
      1
    );
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, H, D), wallMat);
    leftWall.position.set(-W / 2 - 0.16, H / 2, 0);
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, H, D), wallMat);
    rightWall.position.set(W / 2 + 0.16, H / 2, 0);
    rightWall.receiveShadow = true;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.64, H, 0.32), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.16);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.64, H, 0.32), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.16);
    southWall.receiveShadow = true;

    this.group.add(leftWall, rightWall, northWall, southWall);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.4, D + 0.4),
      createToonMaterial(0xe3e7eb)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 42m × 28m 扩建 S 型错位多弯大跑道（高分辨率 Canvas 绘制：宽阔沥青路面、红白路肩、中线虚线与多弯心箭头）
   */
  _buildExpandedRaceTrack() {
    const trackW = 42.0;
    const trackD = 28.0;

    const trackTex = createCanvasTexture(1536, 1024, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);

      // 将世界坐标 (wx, wz) 映射到纹理坐标 (u, v)
      const toX = (wx) => ((wx + trackW / 2) / trackW) * w;
      const toY = (wz) => ((wz + trackD / 2) / trackD) * h;

      // 流畅闭合的 6 弯大跑道中心线（逆时针：南长直道 → 东大弯 → 东北发卡弯 → 北高速 S 弯 → 西大弯）
      const pts = [
        [-11.0, 9.8],
        [0.0, 9.8],
        [9.5, 9.8],
        [15.8, 8.2],
        [17.8, 3.2],
        [17.8, -4.5],
        [15.4, -9.8],
        [9.2, -10.8],
        [2.2, -10.6],
        [-3.5, -8.8],
        [-10.2, -8.8],
        [-16.2, -7.2],
        [-17.8, -1.2],
        [-17.6, 5.6],
      ];

      const traceCenterline = () => {
        const n = pts.length;
        ctx.beginPath();
        for (let i = 0; i < n; i += 1) {
          const prev = pts[(i - 1 + n) % n];
          const curr = pts[i];
          const next = pts[(i + 1) % n];
          const mx1 = (prev[0] + curr[0]) * 0.5;
          const my1 = (prev[1] + curr[1]) * 0.5;
          const mx2 = (curr[0] + next[0]) * 0.5;
          const my2 = (curr[1] + next[1]) * 0.5;
          if (i === 0) ctx.moveTo(toX(mx1), toY(my1));
          ctx.quadraticCurveTo(toX(curr[0]), toY(curr[1]), toX(mx2), toY(my2));
        }
        ctx.closePath();
      };

      // 内圈大片绿茵草地安全岛底色（兼容 Chrome 61 的手绘圆角路径）
      const gx = toX(-14.6);
      const gy = toY(-7.2);
      const gw = toX(14.6) - gx;
      const gh = toY(6.4) - gy;
      const gr = 70;
      ctx.fillStyle = '#8ecf72';
      ctx.beginPath();
      ctx.moveTo(gx + gr, gy);
      ctx.lineTo(gx + gw - gr, gy);
      ctx.quadraticCurveTo(gx + gw, gy, gx + gw, gy + gr);
      ctx.lineTo(gx + gw, gy + gh - gr);
      ctx.quadraticCurveTo(gx + gw, gy + gh, gx + gw - gr, gy + gh);
      ctx.lineTo(gx + gr, gy + gh);
      ctx.quadraticCurveTo(gx, gy + gh, gx, gy + gh - gr);
      ctx.lineTo(gx, gy + gr);
      ctx.quadraticCurveTo(gx, gy, gx + gr, gy);
      ctx.closePath();
      ctx.fill();

      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // 1. 最外红白路肩底层（宽 236px ≈ 6.45m 总赛道宽）
      traceCenterline();
      ctx.lineWidth = 236;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.setLineDash([34, 34]);
      ctx.strokeStyle = '#e55c4e';
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. 黑色沥青宽阔路面（宽 200px ≈ 5.5m 净跑道宽，极适合漂移超车！）
      traceCenterline();
      ctx.lineWidth = 200;
      ctx.strokeStyle = '#4a515a';
      ctx.stroke();

      // 3. 赛道中央亮黄色引导虚线
      traceCenterline();
      ctx.lineWidth = 8;
      ctx.setLineDash([32, 26]);
      ctx.strokeStyle = '#fbd450';
      ctx.stroke();
      ctx.setLineDash([]);

      // 4. 南直道起终点黑白方格线（x = 0, z = 9.8）
      const sfCx = toX(0);
      const sfTop = toY(7.05);
      const cell = 24;
      for (let r = 0; r < 8; r += 1) {
        for (let c = 0; c < 2; c += 1) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#23262b';
          ctx.fillRect(sfCx - cell + c * cell, sfTop + r * cell, cell, cell);
        }
      }

      // 5. 赛道行驶方向指示箭头
      ctx.fillStyle = 'rgba(255, 245, 200, 0.72)';
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▶  ▶  ▶', toX(6.2), toY(9.8));
      ctx.fillText('◀  ◀  ◀', toX(3.5), toY(-10.5));
      ctx.fillText('◀  ◀', toX(-8.5), toY(-8.8));
      ctx.fillText('▲', toX(17.8), toY(0.0));
      ctx.fillText('▼', toX(-17.8), toY(0.8));

      // 6. 中央草坪大标语
      ctx.fillStyle = '#2d4e26';
      ctx.font = 'bold 54px sans-serif';
      ctx.fillText('🏁 奶蛙小区 B1 国际大赛道', toX(-2.0), toY(0.2));
      ctx.fillStyle = '#fff9d6';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText('MILK-FROG GRAND CIRCUIT · 46M × 32M', toX(-2.0), toY(2.2));
    });

    const trackPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(trackW, trackD),
      createToonMaterial(0xffffff, { map: trackTex, transparent: true })
    );
    trackPlane.rotation.x = -Math.PI / 2;
    trackPlane.position.set(0, 0.016, 0);
    trackPlane.receiveShadow = true;
    this.group.add(trackPlane);
  }

  /**
   * 起终点赛车拱门 + 双错位内圈防撞护栏岛、轮胎墙、奖杯领奖台与弯道雪糕筒
   */
  _buildStartFinishGantryAndInfield() {
    // 1. 起终点赛车龙门架（横跨南直道 x = 0, z = 6.3 ~ 13.3）
    const gantry = new THREE.Group();
    gantry.position.set(0, 0, 9.8);
    this.group.add(gantry);

    const pN = createToonBox(0.36, 3.6, 0.36, 0xe55c4e);
    pN.position.set(0, 1.8, -3.35);
    const pS = createToonBox(0.36, 3.6, 0.36, 0xe55c4e);
    pS.position.set(0, 1.8, 3.35);
    gantry.add(pN, pS);
    this._addCollider(-0.3, 0.3, 6.2, 6.7);
    this._addCollider(-0.3, 0.3, 12.9, 13.4);

    const bannerTex = createCanvasTexture(512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#2c2f36';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fbd450';
      ctx.fillRect(0, 0, w, 16);
      ctx.fillRect(0, h - 16, w, 16);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 38px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏁 START / FINISH · B1 大赛道', w / 2, h / 2);
    });
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.78, 7.1),
      createToonMaterial(0xffffff, { map: bannerTex })
    );
    beam.position.set(0, 3.45, 0);
    addCartoonEdges(beam);
    gantry.add(beam);

    const lightColors = [0xff5c5c, 0xfbd450, 0x6ce068];
    lightColors.forEach((hex, idx) => {
      const mat = createToonMaterial(hex, { emissive: hex, emissiveIntensity: 0.35 });
      this.startLightMats.push(mat);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat);
      bulb.position.set(-0.28, 2.96, -0.65 + idx * 0.65);
      gantry.add(bulb);
    });

    // 2. 双错位内圈安全岛防撞护栏（西岛靠南、东岛靠北，形成动感 S 弯道走廊！）
    const islandH = 0.6;
    const addBarrierSeg = (bx, bz, sw, sd, color) => {
      const b = createToonBox(sw, islandH, sd, color);
      b.position.set(bx, islandH / 2, bz);
      this.group.add(b);
    };

    const buildIslandBarriers = (minX, maxX, minZ, maxZ) => {
      const lenX = maxX - minX;
      const lenZ = maxZ - minZ;
      const segsX = Math.max(2, Math.round(lenX / 2.2));
      const segsZ = Math.max(2, Math.round(lenZ / 2.2));
      const stepX = lenX / segsX;
      const stepZ = lenZ / segsZ;

      for (let i = 0; i < segsX; i += 1) {
        const bx = minX + (i + 0.5) * stepX;
        const c = i % 2 === 0 ? 0xfbd450 : 0xffffff;
        addBarrierSeg(bx, minZ, stepX - 0.14, 0.36, c);
        addBarrierSeg(bx, maxZ, stepX - 0.14, 0.36, c);
      }
      for (let i = 0; i < segsZ; i += 1) {
        const bz = minZ + (i + 0.5) * stepZ;
        const c = i % 2 === 0 ? 0xe55c4e : 0xffffff;
        addBarrierSeg(minX, bz, 0.36, stepZ - 0.14, c);
        addBarrierSeg(maxX, bz, 0.36, stepZ - 0.14, c);
      }
      this._addCollider(minX - 0.2, maxX + 0.2, minZ - 0.2, maxZ + 0.2);
    };

    // 西岛：x ∈ [-13.2, -0.4], z ∈ [-4.4, +5.4]
    buildIslandBarriers(-13.2, -0.4, -4.4, 5.4);
    // 东岛：x ∈ [-0.4, +13.2], z ∈ [-6.2, +4.4]（向北错位 1.8m，营造北直道高速 S 弯！）
    buildIslandBarriers(-0.4, 13.2, -6.2, 4.4);

    // 轮胎防撞堆点缀
    const addTireStack = (tx, tz, count = 3) => {
      const tireMat = createToonMaterial(0x36393f);
      for (let i = 0; i < count; i += 1) {
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 16), tireMat);
        tire.rotation.x = Math.PI / 2;
        tire.position.set(tx, 0.13 + i * 0.23, tz);
        addHullOutline(tire, 1.05);
        this.group.add(tire);
      }
    };
    addTireStack(-10.5, 0.5, 3);
    addTireStack(10.5, -1.0, 3);
    addTireStack(-21.0, -13.8, 3);
    addTireStack(21.0, -13.8, 3);
    addTireStack(21.0, 13.8, 3);
    addTireStack(-21.0, 13.8, 3);

    // 中央冠军大金杯展台
    const podium = createToonBox(2.2, 0.72, 1.5, 0xfff8e2);
    podium.position.set(0, 0.36, -0.5);
    const cupBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.38, 0.18, 14),
      createToonMaterial(0x6e5a28)
    );
    cupBase.position.set(0, 0.81, -0.5);
    const cupBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.22, 0.62, 16),
      createToonMaterial(0xfbd450, { emissive: 0xf5b83d, emissiveIntensity: 0.35 })
    );
    cupBody.position.set(0, 1.22, -0.5);
    addHullOutline(cupBody, 1.06);
    this.group.add(podium, cupBase, cupBody);

    // 弯道外侧导流雪糕筒
    [
      [-20.4, -12.4],
      [20.4, -12.4],
      [20.4, 12.4],
      [-20.4, 12.4],
      [14.2, -13.2],
      [-14.2, -12.4],
    ].forEach(([cx, cz]) => {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 0.66, 10),
        createToonMaterial(0xf26b3a)
      );
      cone.position.set(cx, 0.33, cz);
      addHullOutline(cone, 1.07);
      this.group.add(cone);
    });
  }

  /**
   * 16 枚赛道漂浮金币 + 5 个彩虹问号道具箱
   */
  _buildBoostPadsCoinsAndItemBoxes() {
    // 16 枚沿理想漂移路线分布的悬浮赛道金币
    const coinCoords = [
      [2.6, 9.8],
      [9.8, 9.6],
      [15.6, 7.6],
      [17.8, 3.2],
      [17.8, -5.2],
      [14.8, -9.8],
      [10.2, -10.8],
      [2.2, -10.6],
      [-3.5, -8.8],
      [-11.2, -8.8],
      [-16.2, -6.5],
      [-17.8, -1.8],
      [-17.6, 5.4],
      [-13.5, 9.2],
      [-8.5, 9.8],
      [13.0, 9.2],
    ];
    const coinMat = createToonMaterial(0xffd740, {
      emissive: 0xffb300,
      emissiveIntensity: 0.45,
    });
    const coinRimMat = createToonMaterial(0xfff3b0);
    coinCoords.forEach(([cx, cz], idx) => {
      const g = new THREE.Group();
      g.position.set(cx, 0.68, cz);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 16), coinMat);
      disc.rotation.z = Math.PI / 2;
      addHullOutline(disc, 1.07);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.12, 12), coinRimMat);
      inner.rotation.z = Math.PI / 2;
      g.add(disc, inner);
      this.group.add(g);
      this.trackCoins.push({
        baseX: cx,
        baseZ: cz,
        mesh: g,
        collected: false,
        respawnTimer: 0,
        phase: idx * 0.52,
      });
    });

    // 5 个彩虹问号道具箱
    const qTex = createCanvasTexture(128, 128, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#ff85b3');
      grad.addColorStop(0.35, '#fbd450');
      grad.addColorStop(0.7, '#6ce5ff');
      grad.addColorStop(1, '#a78bfa');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 78px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', w / 2, h / 2 + 4);
    });
    const boxMat = new THREE.MeshBasicMaterial({
      map: qTex,
      transparent: true,
      opacity: 0.9,
    });
    const boxCoords = [
      [17.6, 1.2],
      [11.8, -10.6],
      [-1.0, -9.6],
      [-17.6, -3.5],
      [-6.5, 9.8],
    ];
    boxCoords.forEach(([bx, bz], idx) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.76), boxMat);
      box.position.set(bx, 0.92, bz);
      addCartoonEdges(box);
      this.group.add(box);
      this.itemBoxes.push({
        x: bx,
        z: bz,
        mesh: box,
        active: true,
        respawnTimer: 0,
        phase: idx * 1.3,
      });
    });
  }

  _buildElevatorB1() {
    const elevGroup = new THREE.Group();
    elevGroup.position.set(-10.5, 0, 15.86);
    this.group.add(elevGroup);

    const frameLeft = createToonBox(0.22, 2.36, 0.22, 0x5c636e);
    frameLeft.position.set(-1.04, 1.18, 0);
    const frameRight = createToonBox(0.22, 2.36, 0.22, 0x5c636e);
    frameRight.position.set(1.04, 1.18, 0);
    const frameTop = createToonBox(2.3, 0.2, 0.24, 0x5c636e);
    frameTop.position.set(0, 2.46, 0);
    elevGroup.add(frameLeft, frameRight, frameTop);

    const cabinBack = new THREE.Mesh(
      new THREE.PlaneGeometry(1.88, 2.36),
      new THREE.MeshBasicMaterial({ color: 0xfff0be })
    );
    cabinBack.rotation.y = Math.PI;
    cabinBack.position.set(0, 1.18, 0.04);
    elevGroup.add(cabinBack);

    this.elevLeftDoor = createToonBox(0.92, 2.32, 0.08, 0xfbd450);
    this.elevLeftDoor.position.set(-0.48, 1.16, -0.05);
    this.elevRightDoor = createToonBox(0.92, 2.32, 0.08, 0xfbd450);
    this.elevRightDoor.position.set(0.48, 1.16, -0.05);
    elevGroup.add(this.elevLeftDoor, this.elevRightDoor);

    const dispTex = createCanvasTexture(128, 64, (ctx, w, h) => {
      ctx.fillStyle = '#23262b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fbd450';
      ctx.font = 'bold 36px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('B1 ▲', w / 2, h / 2);
    });
    const disp = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.26, 0.08),
      createToonMaterial(0xffffff, { map: dispTex })
    );
    disp.position.set(0, 2.74, -0.06);
    addCartoonEdges(disp);
    elevGroup.add(disp);

    const signTex = createCanvasTexture(384, 96, (ctx, w, h) => {
      ctx.fillStyle = '#31363d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbd450';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#fff5cc';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛗 B1 地下室电梯厅', w / 2, h / 2);
    });
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.42, 0.08),
      createToonMaterial(0xffffff, { map: signTex })
    );
    sign.position.set(0, 3.22, -0.04);
    addCartoonEdges(sign);
    elevGroup.add(sign);

    this._registerInteractable({
      id: 'elevator-b1',
      label: '乘坐电梯（前往 1F / 2F / 3F / 4F）',
      object: elevGroup,
      position: new THREE.Vector3(-10.5, 1.2, 14.85),
      radius: 2.5,
      onInteract: () => {
        if (this.isDriving) {
          this.context.showToast('🏎️', '请先按 E 下车后再乘坐电梯哦~');
          return;
        }
        if (this.context.isTransitioning()) return;
        this.context.soundFX.playChime();
        if (typeof this.context.openElevatorModal === 'function') {
          this.context.openElevatorModal('B1', () => {
            this.elevTargetOpen = 1;
          });
        }
      },
    });
  }

  /**
   * 北墙海报 & 赛道指示灯牌 + 南墙 3 圈计时赛发车台 & 涂装改装架
   */
  _buildGarageDecorAndPaintBooth() {
    const posterGroup = new THREE.Group();
    posterGroup.position.set(0, 2.45, -15.92);
    this.group.add(posterGroup);

    const frame = createToonBox(2.2, 2.6, 0.08, 0x3b4048);
    const matBoard = createToonBox(2.0, 2.38, 0.016, 0xfffef8, {
      edges: false,
      castShadow: false,
    });
    matBoard.position.z = 0.046;
    const tex = new THREE.TextureLoader().load('./posters/naiva-kart.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(1.84, 2.2),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    art.position.z = 0.06;
    posterGroup.add(frame, matBoard, art);

    [-9.5, 9.5].forEach((sx, idx) => {
      const signTex = createCanvasTexture(460, 116, (ctx, w, h) => {
        ctx.fillStyle = '#2d323a';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = idx === 0 ? '#fbd450' : '#5ce1ff';
        ctx.fillRect(0, 0, 22, h);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          idx === 0 ? '🏆 3 圈计时挑战 · 金牌 +12🪙' : '🔥 Space 漂移集气 · F 放道具',
          w / 2 + 8,
          h / 2
        );
      });
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.84, 0.08),
        createToonMaterial(0xffffff, { map: signTex })
      );
      sign.position.set(sx, 3.15, -15.9);
      addCartoonEdges(sign);
      this.group.add(sign);
    });

    // 南墙：🏁 3 圈极限计时赛发车台（位于电梯东侧 x = -6.8, z = 15.42）
    const raceKiosk = new THREE.Group();
    raceKiosk.position.set(-6.8, 0, 15.42);
    this.group.add(raceKiosk);

    const kBase = createToonBox(1.15, 1.05, 0.52, 0x3b4048);
    kBase.position.y = 0.525;
    const kScreenTex = createCanvasTexture(256, 160, (ctx, w, h) => {
      ctx.fillStyle = '#1b2838';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbd450';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#fbd450';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏆 3 圈计时赛', w / 2, h * 0.38);
      ctx.fillStyle = '#8ef0ff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('点击直接冲刺刷纪录', w / 2, h * 0.72);
    });
    const kScreen = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.64, 0.1),
      createToonMaterial(0xffffff, { map: kScreenTex })
    );
    kScreen.position.set(0, 1.38, 0);
    addCartoonEdges(kScreen);
    raceKiosk.add(kBase, kScreen);
    this._addCollider(-7.45, -6.15, 15.05, 15.8);

    this._registerInteractable({
      id: 'b1-race-kiosk',
      label: '🏆 开启「B1 3 圈极限计时赛」（金牌奖 +12🪙）',
      object: raceKiosk,
      position: new THREE.Vector3(-6.8, 1.2, 14.55),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.startGrandPrixRace();
      },
    });

    // 南墙：🎨 奶蛙卡丁车喷漆改装架（x = -4.4, z = 15.42）
    const paintBooth = new THREE.Group();
    paintBooth.position.set(-4.4, 0, 15.42);
    this.group.add(paintBooth);

    const pRack = createToonBox(1.05, 0.92, 0.48, 0xf6efe0);
    pRack.position.y = 0.46;
    paintBooth.add(pRack);
    KART_PAINTS.forEach((p, i) => {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.28, 12),
        createToonMaterial(p.primary)
      );
      can.position.set(-0.33 + i * 0.22, 1.06, 0);
      addHullOutline(can, 1.06);
      paintBooth.add(can);
    });
    this._addCollider(-5.0, -3.8, 15.05, 15.8);

    this._registerInteractable({
      id: 'b1-paint-booth',
      label: '🎨 切换奶蛙卡丁车涂装（奶黄 / 冰蓝 / 抹茶 / 草莓粉）',
      object: paintBooth,
      position: new THREE.Vector3(-4.4, 1.05, 14.55),
      radius: 2.25,
      onInteract: () => {
        this.cycleKartPaint();
      },
    });
  }

  /**
   * 仅保留原版 3D「奶蛙卡丁车」（奶黄圆润车体 + 绿眼大鼻子 + 橄榄棕桶椅/方向盘 + 防滚架 + 尾翼 + 四大肥胎）
   */
  _buildDrivableMilkFrogKart() {
    const p = KART_PAINTS[this.paintIdx];
    this.kartGroup = new THREE.Group();
    this.kartGroup.position.copy(this.kartPos);
    this.kartGroup.rotation.y = this.kartYaw;
    this.group.add(this.kartGroup);

    this.kartBodyBounce = new THREE.Group();
    this.kartGroup.add(this.kartBodyBounce);
    const body = this.kartBodyBounce;

    const yellowMat = createToonMaterial(p.primary);
    const creamMat = createToonMaterial(p.accent);
    const lipMat = createToonMaterial(p.lip);
    this.kartPrimaryMat = yellowMat;
    this.kartAccentMat = creamMat;
    this.kartLipMat = lipMat;

    const brownSeatMat = createToonMaterial(0x594825);
    const darkWheelMat = createToonMaterial(0x3a352c);
    const irisMat = createToonMaterial(0x8fc47a);
    const pupilMat = createToonMaterial(0x181512);
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const mainChassis = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.3, 1.98), yellowMat);
    mainChassis.position.set(0, 0.3, -0.02);
    mainChassis.castShadow = true;
    addCartoonEdges(mainChassis);
    body.add(mainChassis);

    [-0.58, 0.58].forEach((sx) => {
      const sidePod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.06), yellowMat);
      sidePod.position.set(sx, 0.28, -0.05);
      addCartoonEdges(sidePod);
      body.add(sidePod);
    });

    const noseDome = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 14), yellowMat);
    noseDome.scale.set(1.06, 0.62, 1.32);
    noseDome.position.set(0, 0.44, 0.66);
    noseDome.castShadow = true;
    addHullOutline(noseDome, 1.035);
    body.add(noseDome);

    const chinLip = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12), creamMat);
    chinLip.scale.set(0.96, 0.26, 0.56);
    chinLip.position.set(0, 0.27, 1.13);
    addHullOutline(chinLip, 1.035);
    body.add(chinLip);

    const frontLip = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 12), lipMat);
    frontLip.scale.set(1.06, 0.16, 0.54);
    frontLip.position.set(0, 0.18, 1.12);
    addHullOutline(frontLip, 1.035);
    body.add(frontLip);

    const mouthSlot = createToonBox(0.42, 0.044, 0.05, 0x3d2c12, { edges: false });
    mouthSlot.position.set(0, 0.37, 1.38);
    body.add(mouthSlot);

    [-1, 1].forEach((side) => {
      const ex = side * 0.26;
      const ey = 0.595;
      const ez = 1.245;
      const eyeG = new THREE.Group();
      eyeG.position.set(ex, ey, ez);
      eyeG.lookAt(ex + side * 0.58, ey + 0.45, ez + 1.2);

      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), yellowMat);
      socket.scale.set(1.0, 1.0, 0.44);
      socket.position.z = -0.012;
      addHullOutline(socket, 1.05);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.138, 16, 14), irisMat);
      iris.scale.set(1.0, 1.0, 0.48);
      iris.position.z = 0.025;
      addHullOutline(iris, 1.06);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), pupilMat);
      pupil.scale.set(1.0, 1.0, 0.46);
      pupil.position.set(0, -0.004, 0.068);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), glintMat);
      glint.position.set(-0.028, 0.032, 0.1);

      eyeG.add(socket, iris, pupil, glint);
      body.add(eyeG);
    });

    const cockpitFloor = createToonBox(0.76, 0.08, 0.88, 0x45381d, { edges: false });
    cockpitFloor.position.set(0, 0.22, -0.05);
    const seatCushion = createToonBox(0.68, 0.14, 0.58, 0x594825);
    seatCushion.position.set(0, 0.34, -0.18);
    const seatBack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.64, 14), brownSeatMat);
    seatBack.scale.set(1.05, 1.0, 0.36);
    seatBack.position.set(0, 0.66, -0.44);
    seatBack.rotation.x = -0.18;
    addHullOutline(seatBack, 1.05);
    body.add(cockpitFloor, seatCushion, seatBack);

    const rollHoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.068, 10, 20, Math.PI),
      yellowMat
    );
    rollHoop.position.set(0, 0.74, -0.54);
    rollHoop.rotation.x = -0.1;
    addHullOutline(rollHoop, 1.06);
    body.add(rollHoop);

    const steerCol = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.05, 0.34, 8),
      darkWheelMat
    );
    steerCol.position.set(0, 0.64, 0.36);
    steerCol.rotation.x = 0.72;
    body.add(steerCol);

    this.kartSteeringWheel = new THREE.Group();
    this.kartSteeringWheel.position.set(0, 0.74, 0.24);
    this.kartSteeringWheel.rotation.x = -0.52;
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.042, 10, 20), darkWheelMat);
    addHullOutline(wheelRim, 1.08);
    const wheelHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.05, 10),
      darkWheelMat
    );
    wheelHub.rotation.x = Math.PI / 2;
    const spokeH = createToonBox(0.38, 0.04, 0.036, 0x3a352c, { edges: false });
    const spokeV = createToonBox(0.04, 0.2, 0.036, 0x3a352c, { edges: false });
    spokeV.position.y = -0.1;
    this.kartSteeringWheel.add(wheelRim, wheelHub, spokeH, spokeV);
    body.add(this.kartSteeringWheel);

    const rearCowl = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), yellowMat);
    rearCowl.scale.set(1.12, 0.65, 0.92);
    rearCowl.position.set(0, 0.46, -0.78);
    addHullOutline(rearCowl, 1.04);
    body.add(rearCowl);

    [-0.24, 0.24].forEach((sx) => {
      const strut = createToonBox(0.08, 0.44, 0.14, 0x594825);
      strut.position.set(sx, 0.76, -1.04);
      strut.rotation.x = -0.22;
      body.add(strut);
    });
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.09, 0.38), creamMat);
    wingBlade.position.set(0, 0.98, -1.12);
    wingBlade.rotation.x = 0.12;
    addCartoonEdges(wingBlade);
    const wingFrontBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.12), yellowMat);
    wingFrontBar.position.set(0, 1.0, -0.94);
    addCartoonEdges(wingFrontBar);
    const endPlateL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.46), yellowMat);
    endPlateL.position.set(-0.62, 0.98, -1.08);
    addCartoonEdges(endPlateL);
    const endPlateR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.46), yellowMat);
    endPlateR.position.set(0.62, 0.98, -1.08);
    addCartoonEdges(endPlateR);
    body.add(wingBlade, wingFrontBar, endPlateL, endPlateR);

    // 氮气喷射双尾焰
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x5ce1ff });
    this.boostFlameL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 8), flameMat);
    this.boostFlameL.rotation.x = -Math.PI / 2;
    this.boostFlameL.position.set(-0.24, 0.28, -1.36);
    this.boostFlameL.visible = false;
    this.boostFlameR = this.boostFlameL.clone();
    this.boostFlameR.position.x = 0.24;
    body.add(this.boostFlameL, this.boostFlameR);

    // 后轮漂移火花（蓝火 → 黄火 → 橙火）
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0x62d8ff });
    this.driftSparkL = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), sparkMat);
    this.driftSparkL.position.set(-0.82, 0.16, -0.96);
    this.driftSparkL.visible = false;
    this.driftSparkR = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), sparkMat);
    this.driftSparkR.position.set(0.82, 0.16, -0.96);
    this.driftSparkR.visible = false;
    this.kartGroup.add(this.driftSparkL, this.driftSparkR);

    // 彩虹极速护盾罩 & 金币磁铁光环
    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.38, 20, 14),
      new THREE.MeshBasicMaterial({
        color: 0x6ce8ff,
        transparent: true,
        opacity: 0.28,
      })
    );
    this.shieldBubble.position.set(0, 0.68, 0.05);
    this.shieldBubble.visible = false;
    this.kartGroup.add(this.shieldBubble);

    this.magnetRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.05, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd740, transparent: true, opacity: 0.72 })
    );
    this.magnetRing.rotation.x = Math.PI / 2;
    this.magnetRing.position.set(0, 0.28, 0);
    this.magnetRing.visible = false;
    this.kartGroup.add(this.magnetRing);

    // 四只超肥卡通轮胎
    const makeWheel = (wx, wz, radius, width, isFront) => {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, radius, wz);

      const spinGroup = new THREE.Group();
      steerPivot.add(spinGroup);

      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, width, 18),
        darkWheelMat
      );
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      addHullOutline(tire, 1.045);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.025, 16),
        yellowMat
      );
      rim.rotation.z = Math.PI / 2;

      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.26, radius * 0.26, width + 0.055, 12),
        lipMat
      );
      hub.rotation.z = Math.PI / 2;

      const bolt = createToonBox(width + 0.06, 0.05, 0.05, 0x594825, { edges: false });
      bolt.position.set(0, radius * 0.36, 0);

      spinGroup.add(tire, rim, hub, bolt);
      this.kartGroup.add(steerPivot);
      this.wheelSpinMeshes.push(spinGroup);
      if (isFront) this.frontWheelSteerPivots.push(steerPivot);
    };

    makeWheel(-0.74, 0.72, 0.28, 0.26, true);
    makeWheel(0.74, 0.72, 0.28, 0.26, true);
    makeWheel(-0.82, -0.66, 0.34, 0.32, false);
    makeWheel(0.82, -0.66, 0.34, 0.32, false);

    this.kartInteractable = {
      id: 'b1-milkfrog-kart',
      label: '🏎️ 上车驾驶「奶蛙卡丁车」（WASD 驾驶 · Space 漂移 · Shift 氮气）',
      object: this.kartGroup,
      position: this.kartPos.clone().add(new THREE.Vector3(0, 0.8, 0)),
      radius: 2.65,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        if (!this.isDriving) {
          this.enterKart();
        } else {
          this.exitKart();
        }
      },
    };
    this._registerInteractable(this.kartInteractable);
  }

  cycleKartPaint() {
    this.paintIdx = (this.paintIdx + 1) % KART_PAINTS.length;
    const p = KART_PAINTS[this.paintIdx];
    if (this.kartPrimaryMat) this.kartPrimaryMat.color.setHex(p.primary);
    if (this.kartAccentMat) this.kartAccentMat.color.setHex(p.accent);
    if (this.kartLipMat) this.kartLipMat.color.setHex(p.lip);
    this.context.soundFX.playSwitch();
    this.context.showToast('🎨', `奶蛙卡丁车已更换涂装：【${p.name}】！`);
  }

  enterKart(silent = false) {
    this.isDriving = true;
    this.kartSpeed = 0;
    this.lapStartTime = performance.now();
    this.cpEast = false;
    this.cpNorth = false;
    this.cpWest = false;
    this.wasBeforeFinish = this.kartPos.x < 0;

    if (this.kartInteractable) {
      this.kartInteractable.label = '🚪 按 E 下车（离开奶蛙卡丁车）';
      this.kartInteractable.radius = 6.0;
    }
    this._syncKartHud();
    if (!silent) {
      this.context.soundFX.playChime();
      this.context.showToast(
        '🏎️',
        'WASD 驾驶 · Space 漂移集气 · Shift 氮气 · F 放道具 · 点击 🏆3圈赛 冲击金牌纪录！',
        4500
      );
    }
  }

  exitKart() {
    this.isDriving = false;
    this.kartSpeed = 0;
    this.kartSteerAngle = 0;
    this.isDrifting = false;
    this.driftCharge = 0;
    if (this.boostFlameL) this.boostFlameL.visible = false;
    if (this.boostFlameR) this.boostFlameR.visible = false;
    if (this.driftSparkL) this.driftSparkL.visible = false;
    if (this.driftSparkR) this.driftSparkR.visible = false;

    if (this.raceMode === 'countdown' || this.raceMode === 'racing') {
      this.raceMode = 'free';
    }
    if (this.kartInteractable) {
      this.kartInteractable.label = '🏎️ 上车驾驶「奶蛙卡丁车」（WASD 驾驶 · Space 漂移 · Shift 氮气）';
      this.kartInteractable.radius = 2.65;
    }
    if (typeof this.context.updateKartHud === 'function') {
      this.context.updateKartHud(null);
    }
    this.context.soundFX.stopKartEngine();
    this.context.soundFX.playSwitch();
    this.context.showToast('🚶', '已停稳奶蛙卡丁车并下车~');
  }

  /**
   * 开启「3 圈极限计时赛」（3-2-1-GO 倒计时起跑，单车竞速冲金/银/铜牌！）
   */
  startGrandPrixRace() {
    if (!this.isDriving) {
      this.enterKart(true);
    }

    this.kartPos.set(-3.2, 0, 9.8);
    this.kartYaw = Math.PI / 2;
    this.kartSpeed = 0;
    this.kartSteerAngle = 0;
    this.nitro = 90;
    this.boostPadTimer = 0;
    this.miniTurboTimer = 0;
    this.isDrifting = false;
    this.driftCharge = 0;
    this.shieldTimer = 0;
    this.magnetTimer = 0;
    this.heldItem = null;
    this.trackCoinsCollected = 0;

    this.lapCount = 0;
    this.cpEast = false;
    this.cpNorth = false;
    this.cpWest = false;
    this.wasBeforeFinish = true;
    this.raceElapsedSec = 0;
    this.raceMode = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownStep = 4;

    this._respawnTrackCoins();
    this.itemBoxes.forEach((b) => {
      b.active = true;
      b.respawnTimer = 0;
      b.mesh.visible = true;
    });

    this.kartGroup.position.copy(this.kartPos);
    this.kartGroup.rotation.y = this.kartYaw;

    this.context.soundFX.playChime();
    this.context.showToast('🏆', 'B1 扩建大赛道 3 圈计时赛启动！42 秒内完赛夺金牌 +12🪙！', 2800);
    this._syncKartHud();
  }

  _respawnTrackCoins() {
    this.trackCoins.forEach((c) => {
      c.collected = false;
      c.respawnTimer = 0;
      c.mesh.visible = true;
      c.mesh.position.set(c.baseX, 0.68, c.baseZ);
    });
  }

  /**
   * 激活当前持有的道具（F 键或点击 HUD 道具按钮）
   */
  useKartItem() {
    if (!this.isDriving || this.raceMode === 'countdown') return;
    if (!this.heldItem) {
      this.context.showToast('❓', '还没有道具哦，撞击赛道上的彩色问号箱获取道具！', 1800);
      return;
    }

    const item = this.heldItem;
    this.heldItem = null;

    if (item.id === 'super_nitro') {
      this.nitro = 100;
      this.boostPadTimer = Math.max(this.boostPadTimer, 2.4);
      this.context.soundFX.playBoost(true);
      if (this.context.vibrate) this.context.vibrate.short('heavy');
      this.context.showToast('⚡', '超级氮气罐全开！极速喷射冲刺！', 2000);
    } else if (item.id === 'shield') {
      this.shieldTimer = 6.0;
      this.context.soundFX.playChime();
      this.context.showToast('🛡️', '彩虹极速护盾展开！6 秒全程极速加成！', 2200);
    } else if (item.id === 'magnet') {
      this.magnetTimer = 6.5;
      this.context.soundFX.playChime();
      this.context.showToast('🧲', '金币磁铁开启！自动吸附周围 6 米内赛道金币！', 2200);
    } else if (item.id === 'lucky_star') {
      this.nitro = Math.min(100, this.nitro + 50);
      this.miniTurboTimer = Math.max(this.miniTurboTimer, 1.8);
      if (typeof this.context.addCoins === 'function') {
        this.context.addCoins(2);
      }
      this.context.soundFX.playBoost(false);
      this.context.showToast('🌟', '幸运星冲刺触发！涡轮加速并直接掉落 +2🪙！', 2200);
    }

    this._syncKartHud();
  }

  handleVehicleInput({ throttle, steer, boost, drift, dt, player, playerState, resolveCollisions }) {
    if (this.raceMode === 'countdown') {
      this._placePlayerInSeat(player, playerState, dt);
      return {
        desiredCameraYaw: this.kartYaw + Math.PI,
        isMovingFast: false,
      };
    }

    if (this.boostPadTimer > 0) this.boostPadTimer = Math.max(0, this.boostPadTimer - dt);
    if (this.miniTurboTimer > 0) this.miniTurboTimer = Math.max(0, this.miniTurboTimer - dt);
    if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);

    const usingNitro = Boolean(boost && this.nitro > 1 && throttle > 0.05);
    if (usingNitro) {
      this.nitro = Math.max(0, this.nitro - 26 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 6.0 * dt);
    }

    // 扩建大跑道调高极速上限，畅享长直道狂飙与飘移过弯！
    const turboActive = this.boostPadTimer > 0 || this.miniTurboTimer > 0;
    const shieldSpeedBonus = this.shieldTimer > 0 ? 2.2 : 0;
    let maxForward = 11.2 + shieldSpeedBonus;
    if (usingNitro) maxForward = 15.8 + shieldSpeedBonus;
    if (turboActive) maxForward = 18.6 + shieldSpeedBonus;
    const maxReverse = -5.0;
    const accelRate = turboActive ? 24.0 : usingNitro ? 17.5 : 12.6;
    const brakeRate = 17.0;
    const dragRate = 4.2;

    if (turboActive) {
      this.kartSpeed = Math.min(maxForward, this.kartSpeed + accelRate * dt);
    } else if (throttle > 0.08) {
      this.kartSpeed = Math.min(maxForward, this.kartSpeed + throttle * accelRate * dt);
    } else if (throttle < -0.08) {
      if (this.kartSpeed > 0.5) {
        this.kartSpeed = Math.max(0, this.kartSpeed + throttle * brakeRate * dt);
      } else {
        this.kartSpeed = Math.max(maxReverse, this.kartSpeed + throttle * 8.8 * dt);
      }
    } else if (Math.abs(this.kartSpeed) < 0.08) {
      this.kartSpeed = 0;
    } else {
      this.kartSpeed -= Math.sign(this.kartSpeed) * dragRate * dt;
    }

    // 漂移集气 & 两段迷你涡轮（跨段位触发清脆火花音效）
    const canDrift = drift && this.kartSpeed > 5.5 && (Math.abs(steer) > 0.2 || this.isDrifting);
    if (canDrift) {
      if (!this.isDrifting) {
        this.isDrifting = true;
        this.driftDir = Math.abs(steer) > 0.15 ? Math.sign(steer) : 1;
        this.driftCharge = 0;
      }
      const prevCharge = this.driftCharge;
      this.driftCharge = Math.min(1.6, this.driftCharge + dt);
      if (prevCharge < 0.45 && this.driftCharge >= 0.45) {
        this.context.soundFX.playDriftSpark(1);
        if (this.context.vibrate) this.context.vibrate.short('light');
      } else if (prevCharge < 1.05 && this.driftCharge >= 1.05) {
        this.context.soundFX.playDriftSpark(2);
        if (this.context.vibrate) this.context.vibrate.short('medium');
      }
      this.nitro = Math.min(100, this.nitro + 24 * dt);
    } else if (this.isDrifting) {
      if (this.driftCharge >= 1.05) {
        this.miniTurboTimer = Math.max(this.miniTurboTimer, 1.55);
        this.nitro = Math.min(100, this.nitro + 20);
        this.context.soundFX.playBoost(true);
        if (this.context.vibrate) this.context.vibrate.short('heavy');
        this.context.showToast('🔥', '超级橙火漂移涡轮爆发！', 1400);
      } else if (this.driftCharge >= 0.45) {
        this.miniTurboTimer = Math.max(this.miniTurboTimer, 0.9);
        this.nitro = Math.min(100, this.nitro + 12);
        this.context.soundFX.playBoost(false);
        if (this.context.vibrate) this.context.vibrate.short('medium');
      }
      this.isDrifting = false;
      this.driftDir = 0;
      this.driftCharge = 0;
    }

    const effectiveSteer = this.isDrifting
      ? THREE.MathUtils.clamp(this.driftDir * 0.65 + steer * 0.6, -1.25, 1.25)
      : steer;

    const targetVisualSteer = THREE.MathUtils.clamp(-effectiveSteer, -1, 1) * 0.44;
    this.kartSteerAngle += (targetVisualSteer - this.kartSteerAngle) * Math.min(1, dt * 10);

    const speedFactor = Math.min(1, Math.abs(this.kartSpeed) / 2.2);
    const reverseSign = this.kartSpeed >= -0.05 ? 1 : -1;
    const turnSpeed = (this.isDrifting ? 2.75 : 2.38) * (0.28 + 0.72 * speedFactor);
    if (Math.abs(effectiveSteer) > 0.05 && Math.abs(this.kartSpeed) > 0.12) {
      this.kartYaw -= effectiveSteer * turnSpeed * reverseSign * dt;
    }

    const forwardX = Math.sin(this.kartYaw);
    const forwardZ = Math.cos(this.kartYaw);
    const prevX = this.kartPos.x;
    const prevZ = this.kartPos.z;

    this.kartPos.x += forwardX * this.kartSpeed * dt;
    this.kartPos.z += forwardZ * this.kartSpeed * dt;

    const origRadius = playerState.radius;
    playerState.radius = 0.88;
    const beforeColX = this.kartPos.x;
    const beforeColZ = this.kartPos.z;
    resolveCollisions(this.kartPos);
    playerState.radius = origRadius;

    if (Math.hypot(this.kartPos.x - beforeColX, this.kartPos.z - beforeColZ) > 0.015) {
      if (Math.abs(this.kartSpeed) > 5.0 && this.context.vibrate) {
        this.context.vibrate.short('medium');
      }
      this.kartSpeed *= 0.84;
    }

    this.kartGroup.position.copy(this.kartPos);
    this.kartGroup.rotation.y = this.kartYaw;
    const targetDriftVisual = this.isDrifting ? -this.driftDir * 0.26 : 0;
    this.kartBodyBounce.rotation.y +=
      (targetDriftVisual - this.kartBodyBounce.rotation.y) * Math.min(1, dt * 10);

    this.frontWheelSteerPivots.forEach((p) => {
      p.rotation.y = this.kartSteerAngle;
    });
    if (this.kartSteeringWheel) {
      this.kartSteeringWheel.rotation.z = this.kartSteerAngle * 1.45;
    }
    const moveDist =
      Math.hypot(this.kartPos.x - prevX, this.kartPos.z - prevZ) * Math.sign(this.kartSpeed || 1);
    this.wheelSpinMeshes.forEach((w) => {
      w.rotation.x += moveDist * 3.1;
    });

    const showBoost = Boolean((usingNitro || turboActive) && this.kartSpeed > 6.5);
    if (this.boostFlameL && this.boostFlameR) {
      this.boostFlameL.visible = showBoost;
      this.boostFlameR.visible = showBoost;
      if (showBoost) {
        const s = 0.9 + Math.random() * 0.55;
        this.boostFlameL.scale.set(1, s, 1);
        this.boostFlameR.scale.set(1, s, 1);
        this.boostFlameL.material.color.setHex(turboActive ? 0xff8a3d : 0x5ce1ff);
      }
    }

    if (this.driftSparkL && this.driftSparkR) {
      const showSparks = this.isDrifting && this.driftCharge > 0.22;
      this.driftSparkL.visible = showSparks;
      this.driftSparkR.visible = showSparks;
      if (showSparks) {
        const sparkHex =
          this.driftCharge >= 1.05 ? 0xff7a2f : this.driftCharge >= 0.45 ? 0xffd740 : 0x5ce1ff;
        this.driftSparkL.material.color.setHex(sparkHex);
        const sc = 0.75 + Math.random() * 0.65;
        this.driftSparkL.scale.setScalar(sc);
        this.driftSparkR.scale.setScalar(sc);
      }
    }

    if (this.shieldBubble) {
      this.shieldBubble.visible = this.shieldTimer > 0;
      if (this.shieldTimer > 0) this.shieldBubble.rotation.y += dt * 2.2;
    }
    if (this.magnetRing) {
      this.magnetRing.visible = this.magnetTimer > 0;
      if (this.magnetTimer > 0) this.magnetRing.rotation.z += dt * 3.0;
    }

    this._placePlayerInSeat(player, playerState, dt);

    if (this.kartInteractable) {
      this.kartInteractable.position.set(this.kartPos.x, 0.85, this.kartPos.z);
    }

    this._checkTrackPickups(dt);
    this._checkTrackLap();
    this.context.soundFX.updateKartEngine(
      Math.abs(this.kartSpeed),
      usingNitro || turboActive,
      this.isDrifting
    );

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.06) {
      this.hudSyncAccum = 0;
      this._syncKartHud();
    }

    return {
      desiredCameraYaw: this.kartYaw + Math.PI,
      isMovingFast: Math.abs(this.kartSpeed) > 0.4,
    };
  }

  _placePlayerInSeat(player, playerState, dt) {
    const forwardX = Math.sin(this.kartYaw);
    const forwardZ = Math.cos(this.kartYaw);
    playerState.position.set(
      this.kartPos.x - forwardX * 0.18,
      0.24,
      this.kartPos.z - forwardZ * 0.18
    );
    playerState.yaw = this.kartYaw;
    player.isResting = true;
    player.group.position.copy(playerState.position);
    player.group.rotation.y = playerState.yaw;
    player.update(dt, 0);
  }

  _checkTrackPickups(dt) {
    const px = this.kartPos.x;
    const pz = this.kartPos.z;

    // 1. 赛道漂浮金币（磁铁状态下 6 米自动吸附）
    const pickupRadius = this.magnetTimer > 0 ? 6.0 : 1.45;
    this.trackCoins.forEach((c) => {
      if (c.collected) return;
      const dist = Math.hypot(px - c.mesh.position.x, pz - c.mesh.position.z);
      if (this.magnetTimer > 0 && dist < pickupRadius && dist > 1.05) {
        c.mesh.position.x += ((px - c.mesh.position.x) / dist) * Math.min(dist, 18 * dt);
        c.mesh.position.z += ((pz - c.mesh.position.z) / dist) * Math.min(dist, 18 * dt);
      }
      if (Math.hypot(px - c.mesh.position.x, pz - c.mesh.position.z) < 1.45) {
        c.collected = true;
        c.respawnTimer = 14.0;
        c.mesh.visible = false;
        this.trackCoinsCollected += 1;
        this.coinRewardProgress += 1;
        this.nitro = Math.min(100, this.nitro + 12);
        this.context.soundFX.playCoin();
        if (this.coinRewardProgress >= 2) {
          this.coinRewardProgress = 0;
          if (typeof this.context.addCoins === 'function') {
            this.context.addCoins(1);
          }
        }
      }
    });

    // 3. 彩虹问号道具箱
    this.itemBoxes.forEach((box) => {
      if (!box.active) return;
      if (Math.hypot(px - box.x, pz - box.z) < 1.5) {
        box.active = false;
        box.respawnTimer = 6.0;
        box.mesh.visible = false;
        const pick = RACING_ITEMS[Math.floor(Math.random() * RACING_ITEMS.length)];
        this.heldItem = pick;
        this.context.soundFX.playChime();
        this.context.showToast('🎁', `获得道具【${pick.name}】！按 F 或点击道具键释放~`, 2400);
        this._syncKartHud();
      }
    });
  }

  _checkTrackLap() {
    const x = this.kartPos.x;
    const z = this.kartPos.z;

    if (x > 13.5) this.cpEast = true;
    if (z < -6.5) this.cpNorth = true;
    if (x < -13.5) this.cpWest = true;

    const inFinishBand = z > 5.8 && z < 14.2;
    if (inFinishBand && this.cpEast && this.cpNorth && this.cpWest) {
      const crossedForward = this.wasBeforeFinish && x >= 0;
      const crossedReverse = !this.wasBeforeFinish && x <= 0;
      if (crossedForward || crossedReverse) {
        this.lapCount += 1;
        const now = performance.now();
        const lapSec = ((now - this.lapStartTime) / 1000).toFixed(1);
        this.lapStartTime = now;
        const numSec = Number(lapSec);
        if (this.bestLapSec === null || numSec < this.bestLapSec) {
          this.bestLapSec = numSec;
        }
        this.cpEast = false;
        this.cpNorth = false;
        this.cpWest = false;
        this._respawnTrackCoins();

        if (this.raceMode === 'racing') {
          if (this.lapCount >= this.raceTotalLaps) {
            this._finishGrandPrixRace();
          } else {
            this.context.soundFX.playChime();
            this.context.showToast(
              '🏁',
              `第 ${this.lapCount}/${this.raceTotalLaps} 圈完成（${lapSec}s）！全力冲刺下一圈！`,
              2400
            );
          }
        } else {
          this.context.soundFX.playChime();
          if (typeof this.context.addCoins === 'function') {
            this.context.addCoins(3);
          }
          this.context.showToast(
            '🏁',
            `第 ${this.lapCount} 圈完成！用时 ${lapSec}s（最快 ${this.bestLapSec}s）奖励 +3🪙！`,
            3600
          );
        }
      }
    }
    this.wasBeforeFinish = x < 0;
  }

  _finishGrandPrixRace() {
    this.raceMode = 'finished';
    const total = this.raceElapsedSec;
    let medal = '🥉 铜牌完赛';
    let emoji = '🥉🏎️✨';
    let prize = 5;
    if (total <= 42.0) {
      medal = '🥇 金牌车神';
      emoji = '🏆🏎️🔥';
      prize = 12;
    } else if (total <= 54.0) {
      medal = '🥈 银牌车手';
      emoji = '🥈🏎️🎉';
      prize = 8;
    }

    if (typeof this.context.addCoins === 'function') {
      this.context.addCoins(prize);
    }
    this.context.soundFX.playRaceFinish(total <= 54.0);
    if (this.context.vibrate) this.context.vibrate.long();
    this._syncKartHud();
    this.context.showModal(
      `🏁 B1 扩建大赛道 3 圈计时赛 · ${medal}`,
      `<div style="text-align:center;line-height:1.7;">
        <div style="font-size:44px;">${emoji}</div>
        <h3 style="margin:6px 0;color:#4a3c1e;">恭喜达成【${medal}】！</h3>
        <p style="margin:4px 0;">3 圈总用时：<strong>${total.toFixed(1)}s</strong> ｜ 最快单圈：<strong>${this.bestLapSec ? `${this.bestLapSec}s` : '-'}</strong></p>
        <p style="margin:4px 0;">本局收集赛道金币：<strong>${this.trackCoinsCollected} 枚</strong></p>
        <p style="margin:4px 0;font-size:12px;color:#7a6740;">金牌目标 ≤ 42s ｜ 银牌目标 ≤ 54s</p>
        <p style="margin:10px 0 0;font-size:16px;font-weight:900;color:#b45309;">计时赛奖金发放：+${prize} 🪙</p>
        <button id="btn-b1-share-finish" type="button" style="margin-top:12px;padding:8px 16px;border-radius:999px;border:2.5px solid #4a3c1e;background:#fbd450;color:#3a2f17;font-size:13px;font-weight:900;cursor:pointer;box-shadow:0 3px 0 #4a3c1e;">📸 拍立得晒战绩（发笔记 / 评论区 PK）</button>
      </div>`
    );
    const shareBtn = document.getElementById('btn-b1-share-finish');
    if (shareBtn && typeof this.context.capturePostcard === 'function') {
      shareBtn.addEventListener('click', () => {
        this.context.capturePostcard({
          title: `B1赛车${total.toFixed(1)}s${medal.slice(0, 4)}`,
          subtitle: `B1 3 圈计时赛 ${total.toFixed(1)}s · ${medal}`,
          content: `我在奶蛙小区 B1 扩建卡丁车大赛道跑出 ${total.toFixed(1)}s（${medal}）！最快单圈 ${this.bestLapSec ? `${this.bestLapSec}s` : '-'}，快来和我 PK！🏎️🏁 #奶蛙小区`,
        });
      });
    }
  }

  _syncKartHud() {
    if (typeof this.context.updateKartHud !== 'function') return;
    if (!this.isDriving) {
      this.context.updateKartHud(null);
      return;
    }

    let modeText = '🏎️ 自由练车';
    let lapText = `LAP ${this.lapCount}`;
    let timerText = `⏱️ ${((performance.now() - this.lapStartTime) / 1000).toFixed(1)}s`;
    let countdownText = '';
    let raceBtnLabel = '🏆 3圈赛';

    if (this.raceMode === 'countdown') {
      modeText = '🏁 计时赛准备';
      lapText = `LAP 1/${this.raceTotalLaps}`;
      timerText = '⏱️ 0.0s';
      const step = Math.ceil(this.countdownTimer);
      countdownText = step > 0 ? String(step) : 'GO!';
      raceBtnLabel = '🔄 重开';
    } else if (this.raceMode === 'racing') {
      modeText = this.bestLapSec ? `🏆 计时赛 · 最快 ${this.bestLapSec}s` : '🏆 3圈计时赛';
      lapText = `LAP ${Math.min(this.lapCount + 1, this.raceTotalLaps)}/${this.raceTotalLaps}`;
      timerText = `⏱️ ${this.raceElapsedSec.toFixed(1)}s`;
      raceBtnLabel = '🔄 重开';
    } else if (this.raceMode === 'finished') {
      modeText = '🏁 已完赛';
      lapText = `LAP ${this.raceTotalLaps}/${this.raceTotalLaps}`;
      timerText = `⏱️ ${this.raceElapsedSec.toFixed(1)}s`;
      raceBtnLabel = '🏆 再来一局';
    }

    let driftText = 'Space 漂移集气';
    if (this.isDrifting) {
      driftText =
        this.driftCharge >= 1.05
          ? '🔥 超级涡轮就绪!'
          : this.driftCharge >= 0.45
            ? '⚡ 迷你涡轮就绪!'
            : '🌀 漂移集气中...';
    } else if (this.shieldTimer > 0) {
      driftText = `🛡️ 护盾 ${this.shieldTimer.toFixed(1)}s`;
    } else if (this.magnetTimer > 0) {
      driftText = `🧲 磁铁 ${this.magnetTimer.toFixed(1)}s`;
    }

    this.context.updateKartHud({
      visible: true,
      modeText,
      lapText,
      timerText,
      coinsText: `🪙 ${this.trackCoinsCollected}`,
      speedKmh: Math.round(Math.abs(this.kartSpeed) * 9.5),
      nitroPct: this.nitro,
      driftText,
      isDrifting: this.isDrifting,
      hasItem: Boolean(this.heldItem),
      itemLabel: this.heldItem ? this.heldItem.label : '❓ 空道具 [F]',
      raceBtnLabel,
      countdownText,
    });
  }

  _buildOverheadLighting() {
    const xs = [-15, -5, 5, 15];
    const zs = [-10, 0, 10];
    xs.forEach((lx) => {
      zs.forEach((lz) => {
        const fixture = createToonBox(3.0, 0.14, 0.36, 0x4b515a, {
          edges: false,
          castShadow: false,
        });
        fixture.position.set(lx, 4.7, lz);
        const tube = createToonBox(2.75, 0.06, 0.24, 0xfffef4, {
          edges: false,
          castShadow: false,
        });
        tube.position.set(lx, 4.63, lz);
        this.group.add(fixture, tube);
      });
    });

    const lightCoords = [
      [-14, -9],
      [0, -9],
      [14, -9],
      [-14, 9],
      [0, 9],
      [14, 9],
    ];
    lightCoords.forEach(([lx, lz]) => {
      const pLight = new THREE.PointLight(0xfff4dd, 2.0, 32, 1.2);
      pLight.position.set(lx, 4.3, lz);
      this.group.add(pLight);
      this.lights.push(pLight);
    });
  }

  applyTimeOfDay(mode) {
    const intensity = mode === 'night' ? 2.2 : 2.0;
    this.lights.forEach((l) => {
      l.intensity = intensity;
    });
  }

  update(dt, elapsed) {
    if (this.elevLeftDoor && this.elevRightDoor) {
      const tL = this.elevTargetOpen ? -1.04 : -0.48;
      const tR = this.elevTargetOpen ? 1.04 : 0.48;
      this.elevLeftDoor.position.x += (tL - this.elevLeftDoor.position.x) * Math.min(1, dt * 7);
      this.elevRightDoor.position.x += (tR - this.elevRightDoor.position.x) * Math.min(1, dt * 7);
    }

    if (this.raceMode === 'countdown') {
      this.countdownTimer -= dt;
      const step = Math.ceil(this.countdownTimer);
      if (step !== this.lastCountdownStep && step >= 1 && step <= 3) {
        this.lastCountdownStep = step;
        this.context.soundFX.playCountdown(step);
      }
      if (this.startLightMats.length === 3) {
        this.startLightMats[0].emissiveIntensity = step === 3 ? 1.5 : 0.2;
        this.startLightMats[1].emissiveIntensity = step === 2 || step === 1 ? 1.5 : 0.2;
        this.startLightMats[2].emissiveIntensity = step <= 0 ? 1.8 : 0.15;
      }
      this._syncKartHud();
      if (this.countdownTimer <= 0) {
        this.raceMode = 'racing';
        this.lapStartTime = performance.now();
        this.raceElapsedSec = 0;
        this.context.soundFX.playCountdown(0);
        this.context.showToast('🚀', 'GO! 全速冲刺，向金牌纪录进发！', 1600);
        this._syncKartHud();
      }
    } else if (this.raceMode === 'racing') {
      this.raceElapsedSec += dt;
      if (this.startLightMats.length === 3) {
        this.startLightMats[0].emissiveIntensity = 0.18;
        this.startLightMats[1].emissiveIntensity = 0.18;
        this.startLightMats[2].emissiveIntensity = 1.25;
      }
    } else if (this.startLightMats.length === 3) {
      const pulse = 0.55 + Math.sin(elapsed * 3.5) * 0.3;
      this.startLightMats[2].emissiveIntensity = pulse;
    }

    if (this.kartBodyBounce) {
      const vibFreq = this.isDriving ? 18 + Math.abs(this.kartSpeed) * 2.5 : 5;
      const vibAmp = this.isDriving ? 0.012 : 0.005;
      this.kartBodyBounce.position.y = Math.sin(elapsed * vibFreq) * vibAmp;
    }

    this.trackCoins.forEach((c) => {
      if (c.collected) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.collected = false;
          c.mesh.visible = true;
          c.mesh.position.set(c.baseX, 0.68, c.baseZ);
        }
      } else {
        c.mesh.rotation.y += dt * 2.6;
        c.mesh.position.y = 0.68 + Math.sin(elapsed * 3.2 + c.phase) * 0.1;
      }
    });

    this.itemBoxes.forEach((b) => {
      if (!b.active) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.active = true;
          b.mesh.visible = true;
        }
      } else {
        b.mesh.rotation.y += dt * 1.9;
        b.mesh.rotation.x = Math.sin(elapsed * 2.2 + b.phase) * 0.25;
        b.mesh.position.y = 0.92 + Math.sin(elapsed * 2.8 + b.phase) * 0.12;
      }
    });
  }

  dispose() {
    this.isDriving = false;
    this.context.soundFX.stopKartEngine();
    if (typeof this.context.updateKartHud === 'function') {
      this.context.updateKartHud(null);
    }
    this.colliders = [];
    this.interactables = [];
    this.lights = [];
    this.startLightMats = [];
    this.frontWheelSteerPivots = [];
    this.wheelSpinMeshes = [];
    this.boostPads = [];
    this.trackCoins = [];
    this.itemBoxes = [];
  }
}
