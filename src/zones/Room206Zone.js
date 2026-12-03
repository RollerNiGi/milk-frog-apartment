import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 9：206 juicy浴室
 * - 进门（东门面朝西 -X）左手边（南侧 +Z）：3D 奶蛙沙发
 * - 进门右手边（北侧 -Z）：3D 奶蛙泡泡浴缸（含动态泡泡与热气）
 * - 正前方（西侧 -X）：洗漱台、圆镜、阳光浴窗与 juicy 浴室霓虹挂牌
 */
export default class Room206Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room206Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.02, maxX: 3.02, minZ: -2.62, maxZ: 2.62 };

    // 东墙正中进门，面朝西（-X）：左(+Z)=奶蛙沙发，右(-Z)=奶蛙浴缸
    this.spawnPoints = {
      default: { position: new THREE.Vector3(2.18, 0, 0), yaw: -Math.PI / 2 },
      fromHallway: { position: new THREE.Vector3(2.18, 0, 0), yaw: -Math.PI / 2 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;

    this.frogSofaGroup = null;
    this.sofaBounce = 0;

    this.frogTubGroup = null;
    this.tubBounce = 0;
    this.floatingBubbles = [];
    this.steamPuffs = [];
    this.bathCount = 0;

    this.roomLight = null;
    this.windowSkyMat = null;
  }

  build() {
    this._buildBathroomShell();
    this._buildExitDoorToHallway();
    this._buildMilkFrogSofaLeft();
    this._buildMilkFrogBathtubRight();
    this._buildVanityMirrorAndSign();
    this._buildWestWindowAndLamp();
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

  _buildBathroomShell() {
    const W = 6.8;
    const D = 6.0;
    const H = 3.4;

    // 1. 清爽 juicy 马赛克防滑浴室地砖（奶白 × 浅薄荷水蓝 × 奶黄点缀）
    const floorTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        const s = 64;
        for (let r = 0; r < 8; r += 1) {
          for (let c = 0; c < 8; c += 1) {
            const pick = (r + c) % 4;
            ctx.fillStyle =
              pick === 0 ? '#fffdf4' : pick === 1 ? '#e2f4ef' : pick === 2 ? '#fdf6df' : '#edf8f4';
            ctx.fillRect(c * s, r * s, s, s);
            ctx.strokeStyle = '#d0e2dc';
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

    // 2. 浴室小方格瓷砖墙（上半柔奶白 + 下半清透薄荷水绿瓷砖 + 奶蛋黄腰线）
    const wallTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#fffdf5';
        ctx.fillRect(0, 0, w, h * 0.56);
        ctx.fillStyle = '#d9f0e8';
        ctx.fillRect(0, h * 0.56, w, h * 0.44);

        // 细腻瓷砖缝
        ctx.strokeStyle = 'rgba(130, 170, 158, 0.35)';
        ctx.lineWidth = 3;
        for (let y = Math.floor(h * 0.56); y < h; y += 44) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        for (let x = 0; x < w; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, h * 0.56);
          ctx.lineTo(x, h);
          ctx.stroke();
        }

        // 奶蛋黄瓷砖腰线 + 橄榄棕底边
        ctx.fillStyle = '#fbd450';
        ctx.fillRect(0, h * 0.54, w, 16);
        ctx.fillStyle = '#7b6430';
        ctx.fillRect(0, h - 18, w, 18);
      },
      3,
      1
    );
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    rightWall.position.set(W / 2 + 0.11, H / 2, 0);
    rightWall.receiveShadow = true;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.11);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.11);
    southWall.receiveShadow = true;

    // 西墙（浴室高窗洞口 z = -1.0 ~ +1.0, y = 2.02 ~ 2.98，给下方梳妆圆镜留足完整墙面杜绝穿模）
    const westLowerTex = createCanvasTexture(
      256,
      512,
      (ctx, w, h) => {
        // westBot 高度 2.02m，南北墙薄荷瓷砖腰线在 y = 1.50m，故顶部 25.7% 为奶白墙，下方为薄荷瓷砖
        const splitY = Math.round(h * 0.257);
        ctx.fillStyle = '#fffdf5';
        ctx.fillRect(0, 0, w, splitY);
        ctx.fillStyle = '#d9f0e8';
        ctx.fillRect(0, splitY, w, h - splitY);
        ctx.strokeStyle = 'rgba(130, 170, 158, 0.35)';
        ctx.lineWidth = 3;
        for (let y = splitY; y < h; y += 68) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        for (let x = 0; x < w; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, splitY);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        ctx.fillStyle = '#fbd450';
        ctx.fillRect(0, splitY - 12, w, 24);
        ctx.fillStyle = '#7b6430';
        ctx.fillRect(0, h - 22, w, 22);
      },
      3,
      1
    );
    const westLowerMat = createToonMaterial(0xffffff, { map: westLowerTex });
    const westUpperMat = createToonMaterial(0xfffdf5);

    const westBot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.02, D), westLowerMat);
    westBot.position.set(-W / 2 - 0.11, 1.01, 0);
    westBot.receiveShadow = true;
    const westTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 2.98, D), westUpperMat);
    westTop.position.set(-W / 2 - 0.11, 2.98 + (H - 2.98) / 2, 0);
    westTop.receiveShadow = true;
    const westNorth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.96, 2.0), westUpperMat);
    westNorth.position.set(-W / 2 - 0.11, 2.5, -2.0);
    westNorth.receiveShadow = true;
    const westSouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.96, 2.0), westUpperMat);
    westSouth.position.set(-W / 2 - 0.11, 2.5, 2.0);
    westSouth.receiveShadow = true;

    this.group.add(rightWall, northWall, southWall, westBot, westTop, westNorth, westSouth);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffef8)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 东墙正中（z = 0）：返回 2F 公寓走廊房门
   */
  _buildExitDoorToHallway() {
    const doorGroup = new THREE.Group();
    doorGroup.position.set(3.36, 0, 0);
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
    backing.rotation.y = -Math.PI / 2;
    backing.position.set(0.02, 1.13, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(-0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.1, 2.24, 1.14, 0xbfe6dc);
    panel.position.set(0, 1.12, 0.57);
    const inset = createToonBox(0.13, 0.85, 0.76, 0xfff8e2);
    inset.position.set(-0.01, 1.55, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(-0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#dff5ef';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e5a28';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#384a45';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 出门去走廊', w / 2, h / 2);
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
      id: 'room206-exit-hallway',
      label: '返回 2F 公寓走廊',
      object: doorGroup,
      position: new THREE.Vector3(2.65, 1.2, 0),
      radius: 2.2,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🛁', '走出 juicy浴室，回到 2F 公寓走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway', 'fromRoom206');
        }, 300);
      },
    });
  }

  /**
   * 进门左手边（南侧 +Z）：🛋️ 还原参考图的 3D 奶蛙沙发
   */
  _buildMilkFrogSofaLeft() {
    const sofa = new THREE.Group();
    // 面向室内北侧（-Z）
    sofa.position.set(-0.15, 0, 2.02);
    sofa.rotation.y = Math.PI;
    this.group.add(sofa);
    this.frogSofaGroup = sofa;

    const yellowMat = createToonMaterial(0xfbd450);
    const warmYellowMat = createToonMaterial(0xf4ba3b);
    const bellyMat = createToonMaterial(0xedd39e);
    const brownPawMat = createToonMaterial(0x6d5928);

    // 1. 圆鼓鼓梨形奶蛋黄大沙发底座
    const seatBase = new THREE.Mesh(new THREE.SphereGeometry(1.02, 22, 16), warmYellowMat);
    seatBase.scale.set(1.22, 0.36, 0.76);
    seatBase.position.set(0, 0.3, 0.04);
    seatBase.castShadow = true;
    seatBase.receiveShadow = true;
    addHullOutline(seatBase, 1.03);
    sofa.add(seatBase);

    // 2. 奶油麦色奶蛙大肚皮软坐垫（坐上去软乎乎！）
    const bellyCushion = new THREE.Mesh(new THREE.SphereGeometry(0.86, 22, 16), bellyMat);
    bellyCushion.scale.set(1.16, 0.24, 0.72);
    bellyCushion.position.set(0, 0.56, 0.1);
    bellyCushion.receiveShadow = true;
    addHullOutline(bellyCushion, 1.035);
    sofa.add(bellyCushion);

    // 3. 奶蛙梨形大头靠背（位于沙发后侧 -Z）
    const backHead = new THREE.Mesh(new THREE.SphereGeometry(0.76, 22, 18), yellowMat);
    backHead.scale.set(1.28, 1.12, 0.62);
    backHead.position.set(0, 1.08, -0.46);
    backHead.castShadow = true;
    addHullOutline(backHead, 1.04);
    sofa.add(backHead);

    // 靠背正面标志性奶蛙豆绿大眼睛 + 黑瞳孔 + 高光 + 呆萌平嘴
    const irisMat = createToonMaterial(0x88c083);
    const pupilMat = createToonMaterial(0x1b1711);
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [-0.38, 0.38].forEach((ex) => {
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), irisMat);
      iris.scale.set(1.0, 1.0, 0.65);
      iris.position.set(ex, 1.38, -0.08);
      addHullOutline(iris, 1.06);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), pupilMat);
      pupil.scale.set(1.0, 1.0, 0.58);
      pupil.position.set(ex, 1.38, 0.01);
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), whiteMat);
      sp.position.set(ex - 0.04, 1.43, 0.055);
      sofa.add(iris, pupil, sp);
    });

    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), yellowMat);
    snout.scale.set(1.35, 0.44, 0.65);
    snout.position.set(0, 1.12, -0.06);
    const mouth = createToonBox(0.34, 0.032, 0.05, 0x4c3c1b, { edges: false });
    mouth.position.set(0, 1.1, 0.05);
    sofa.add(snout, mouth);

    // 4. 两侧环抱的黄色胖手臂扶手 + 橄榄棕三指小爪搭在肚皮坐垫两侧
    [-1, 1].forEach((dir) => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.72, 8, 12), yellowMat);
      arm.position.set(dir * 1.12, 0.66, 0.04);
      arm.rotation.x = Math.PI / 2 - 0.16;
      arm.rotation.z = dir * 0.22;
      arm.castShadow = true;
      addHullOutline(arm, 1.05);
      sofa.add(arm);

      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), brownPawMat);
      palm.scale.set(1.15, 0.65, 1.05);
      palm.position.set(dir * 0.94, 0.68, 0.44);
      addHullOutline(palm, 1.06);
      sofa.add(palm);

      [-0.07, 0, 0.07].forEach((fz) => {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.12, 5, 8), brownPawMat);
        finger.rotation.z = Math.PI / 2;
        finger.position.set(dir * 0.82, 0.68, 0.44 + fz);
        sofa.add(finger);
      });
    });

    // 5. 前底两只黄色短胖腿 + 橄榄棕鸭蹼沙发脚
    [-0.56, 0.56].forEach((fx) => {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), brownPawMat);
      foot.scale.set(1.08, 0.44, 1.35);
      foot.position.set(fx, 0.12, 0.74);
      addHullOutline(foot, 1.06);
      sofa.add(foot);
    });

    // 沙发前一块清爽豆绿浴巾脚垫
    const bathMat = createToonBox(1.55, 0.025, 0.72, 0x9fd098, { edges: true, castShadow: false });
    bathMat.position.set(-0.15, 0.014, 0.85);
    this.group.add(bathMat);

    this._addCollider(-1.55, 1.25, 1.15, 2.88);

    this._registerInteractable({
      id: 'juicy-frog-sofa',
      label: '窝进软乎乎的奶蛙沙发小憩',
      object: sofa,
      position: new THREE.Vector3(-0.15, 0.85, 0.95),
      radius: 2.25,
      onInteract: () => {
        this.sofaBounce = 1.0;
        this.context.soundFX.playPop();
        this.context.showToast('🛋️', '一头陷进奶蛙大肚皮沙发里！洗完澡敷着面膜吹微风超惬意~');
      },
    });
  }

  /**
   * 进门右手边（北侧 -Z）：🛁 还原参考图的 3D 奶蛙泡泡浴缸
   */
  _buildMilkFrogBathtubRight() {
    const tub = new THREE.Group();
    tub.position.set(-0.2, 0, -1.96);
    this.group.add(tub);
    this.frogTubGroup = tub;

    const yellowMat = createToonMaterial(0xfbd450);
    const warmYellowMat = createToonMaterial(0xf4ba3b);
    const bellyRimMat = createToonMaterial(0xedd39e);
    const brownPawMat = createToonMaterial(0x6d5928);

    // 1. 圆润奶蛋黄浴缸主体（外缸体 + 顶部奶油麦色宽浴缸沿，避免中空挖洞 z-fighting）
    const outerTub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.78, 0.74, 24),
      warmYellowMat
    );
    outerTub.scale.set(1.38, 1, 0.78);
    outerTub.position.set(0, 0.5, 0);
    outerTub.castShadow = true;
    outerTub.receiveShadow = true;
    addHullOutline(outerTub, 1.035);
    tub.add(outerTub);

    // 奶油麦色平滑浴缸边缘圈
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.88, 0.095, 10, 28),
      bellyRimMat
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.scale.set(1.38, 0.78, 1);
    rimRing.position.set(0, 0.87, 0);
    addHullOutline(rimRing, 1.04);
    tub.add(rimRing);

    // 2. 冒着泡泡的 juicy 清透水蓝泡泡浴水面
    const waterMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.84, 24),
      createToonMaterial(0x9be5f2, { emissive: 0x5bc8dc, emissiveIntensity: 0.22 })
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.scale.set(1.34, 0.74, 1);
    waterMesh.position.set(0, 0.85, 0);
    tub.add(waterMesh);

    // 浴缸里一簇簇软绵绵白色泡泡 + 漂浮柑橘小切片（呼应 juicy 主题！）
    const foamMat = createToonMaterial(0xffffff);
    const foamCoords = [
      [-0.75, 0.89, -0.12, 0.14],
      [-0.52, 0.91, 0.18, 0.16],
      [-0.22, 0.9, -0.22, 0.15],
      [0.08, 0.92, 0.08, 0.18],
      [0.42, 0.9, -0.15, 0.15],
      [0.72, 0.91, 0.12, 0.14],
      [0.25, 0.92, 0.25, 0.13],
      [-0.36, 0.92, 0.02, 0.13],
    ];
    foamCoords.forEach(([bx, by, bz, br], idx) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(br, 10, 8), foamMat);
      b.position.set(bx, by, bz);
      b.userData.baseY = by;
      b.userData.phase = idx * 0.9;
      tub.add(b);
      this.floatingBubbles.push(b);
    });

    // 漂浮的亮橙色 juicy 柑橘小香片 + 小黄鸭
    const citrus = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14),
      createToonMaterial(0xff9f38)
    );
    citrus.position.set(0.5, 0.87, -0.05);
    citrus.rotation.z = 0.12;
    tub.add(citrus);

    // 袅袅上升的温热水汽热气团
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
    });
    for (let i = 0; i < 5; i += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), steamMat);
      puff.position.set(-0.55 + i * 0.28, 1.05 + (i % 3) * 0.18, (i % 2 === 0 ? 1 : -1) * 0.14);
      puff.userData.baseX = puff.position.x;
      puff.userData.phase = i * 1.3;
      tub.add(puff);
      this.steamPuffs.push(puff);
    }

    // 3. 浴缸左端（西端 -X）：从缸沿探出来的奶蛙圆头（标志性豆绿大眼 + 扁平嘴！）
    const frogHead = new THREE.Group();
    frogHead.position.set(-1.18, 1.06, 0);
    frogHead.rotation.y = Math.PI * 0.36; // 微微侧头看向进门与浴缸方向
    tub.add(frogHead);

    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), yellowMat);
    headSphere.scale.set(0.96, 1.08, 0.96);
    headSphere.castShadow = true;
    addHullOutline(headSphere, 1.05);
    frogHead.add(headSphere);

    const irisMat = createToonMaterial(0x88c083);
    const pupilMat = createToonMaterial(0x1b1711);
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [-0.2, 0.2].forEach((ex) => {
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), irisMat);
      iris.scale.set(1, 1, 0.72);
      iris.position.set(ex, 0.14, 0.32);
      addHullOutline(iris, 1.06);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), pupilMat);
      pupil.scale.set(1, 1, 0.62);
      pupil.position.set(ex, 0.14, 0.38);
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), whiteMat);
      sp.position.set(ex - 0.025, 0.17, 0.42);
      frogHead.add(iris, pupil, sp);
    });
    const fMouth = createToonBox(0.24, 0.026, 0.04, 0x4c3c1b, { edges: false });
    fMouth.position.set(0, -0.02, 0.39);
    frogHead.add(fMouth);

    // 4. 浴缸正面（朝室内 +Z）：奶油麦色圆肚皮饰面 + 两侧环抱的黄色小手臂与橄榄棕三指小爪！
    const bellyPatch = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), bellyRimMat);
    bellyPatch.scale.set(1.18, 0.66, 0.32);
    bellyPatch.position.set(0, 0.48, 0.54);
    tub.add(bellyPatch);

    [-1, 1].forEach((dir) => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.42, 6, 10), yellowMat);
      arm.position.set(dir * 0.74, 0.52, 0.56);
      arm.rotation.z = dir * 1.18;
      addHullOutline(arm, 1.06);
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), brownPawMat);
      palm.scale.set(1.15, 0.75, 0.65);
      palm.position.set(dir * 0.46, 0.48, 0.68);
      addHullOutline(palm, 1.07);
      tub.add(arm, palm);
    });

    // 5. 四只橄榄棕奶蛙鸭蹼浴缸脚
    [
      [-0.82, -0.45],
      [0.82, -0.45],
      [-0.82, 0.45],
      [0.82, 0.45],
    ].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), brownPawMat);
      foot.scale.set(1.15, 0.48, 1.25);
      foot.position.set(fx, 0.11, fz);
      addHullOutline(foot, 1.07);
      tub.add(foot);
    });

    // 6. 浴缸右端（东端 +X）：复古金色天鹅颈花洒水龙头
    const faucetPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.042, 0.68, 10),
      createToonMaterial(0xf5c84c)
    );
    faucetPole.position.set(1.26, 0.92, 0);
    const faucetArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.032, 8, 14, Math.PI),
      createToonMaterial(0xf5c84c)
    );
    faucetArc.position.set(1.12, 1.24, 0);
    tub.add(faucetPole, faucetArc);

    this._addCollider(-1.68, 1.38, -2.75, -1.12);

    this._registerInteractable({
      id: 'juicy-frog-bathtub',
      label: '享受奶蛙泡泡浴缸 juicy 泡泡浴（+2🪙）',
      object: tub,
      position: new THREE.Vector3(-0.2, 0.9, -0.95),
      radius: 2.35,
      onInteract: () => {
        this.bathCount += 1;
        this.tubBounce = 1.0;
        this.context.soundFX.playChime();
        if (typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        const lines = [
          '🫧 噗通！泡进暖呼呼的奶蛙柑橘泡泡浴缸，juicy 幸福感爆棚！(+2 金币)',
          '🍊 温热水汽伴着清新果香，连浴缸上的小奶蛙都在替你开心！(+2 金币)',
          '✨ 泡泡越冒越多，疲惫瞬间清空！juicy 浴室五星好评 (+2 金币)~',
        ];
        this.context.showToast('🛁', lines[(this.bathCount - 1) % lines.length]);
      },
    });
  }

  /**
   * 西墙（进门正前方）：juicy 浴室洗手台、圆镜、彩色洗护瓶 & 「🛁 juicy 浴室」壁挂牌
   */
  _buildVanityMirrorAndSign() {
    const vanity = new THREE.Group();
    vanity.position.set(-2.95, 0, 0);
    this.group.add(vanity);

    // 原木×奶白洗漱柜
    const cab = createToonBox(0.74, 0.82, 1.65, 0xfff6dc);
    cab.position.y = 0.41;
    const counter = createToonBox(0.8, 0.08, 1.72, 0xedd39e);
    counter.position.y = 0.85;
    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.28, 0.14, 16),
      createToonMaterial(0xffffff)
    );
    basin.position.set(0.04, 0.94, 0);
    addHullOutline(basin, 1.05);
    const tap = createToonBox(0.14, 0.18, 0.05, 0xf5c84c);
    tap.position.set(-0.24, 0.99, 0);
    vanity.add(cab, counter, basin, tap);

    // 三瓶 juicy 果味沐浴露 & 香薰瓶（柑橘橙 / 草莓粉 / 薄荷绿）
    [
      { z: -0.58, h: 0.24, color: 0xffa64d },
      { z: -0.4, h: 0.19, color: 0x88c083 },
      { z: 0.56, h: 0.22, color: 0xf4929c },
    ].forEach((b) => {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.06, b.h, 10),
        createToonMaterial(b.color)
      );
      bottle.position.set(0.06, 0.89 + b.h / 2, b.z);
      addHullOutline(bottle, 1.08);
      vanity.add(bottle);
    });

    // 洗漱台上方大圆镜（贴合西墙挂于 y = 1.50m，与下方水龙头及上方 y = 2.0m 高窗台均留足空隙零穿模）
    const mirrorRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.036, 10, 24),
      createToonMaterial(0xfbd450)
    );
    mirrorRim.rotation.y = Math.PI / 2;
    mirrorRim.position.set(-0.415, 1.5, 0);
    const mirrorGlass = new THREE.Mesh(
      new THREE.CircleGeometry(0.31, 24),
      createToonMaterial(0xdcf5ff, { emissive: 0x9cd4eb, emissiveIntensity: 0.25 })
    );
    mirrorGlass.rotation.y = Math.PI / 2;
    mirrorGlass.position.set(-0.402, 1.5, 0);
    vanity.add(mirrorRim, mirrorGlass);

    this._addCollider(-3.4, -2.48, -0.92, 0.92);

    // 北墙上方（奶蛙浴缸上方）：「🛁 juicy 浴室」可爱壁挂牌
    const signFrame = createToonBox(1.85, 0.56, 0.06, 0x7b6430);
    signFrame.position.set(-0.2, 2.38, -2.95);
    const signTex = createCanvasTexture(480, 148, (ctx, w, h) => {
      ctx.fillStyle = '#fff9df';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#88c083';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#3c4a2e';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🛁 juicy 浴室 🫧', w / 2, 70);
      ctx.fillStyle = '#8a6b28';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('206 · 奶蛙泡泡 SPA 治愈空间', w / 2, 118);
    });
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.74, 0.46),
      createToonMaterial(0xffffff, { map: signTex })
    );
    signFace.position.set(-0.2, 2.38, -2.91);
    this.group.add(signFrame, signFace);
  }

  /**
   * 西墙高窗与顶部暖白防雾吸顶灯
   */
  _buildWestWindowAndLamp() {
    const x = -3.4;
    const skyTex = createCanvasTexture(256, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#72c5f7');
      g.addColorStop(0.68, '#d4f3ff');
      g.addColorStop(1, '#fff6de');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.2), this.windowSkyMat);
    sky.rotation.y = Math.PI / 2;
    sky.position.set(x - 0.38, 2.5, 0);
    this.group.add(sky);

    const sill = createToonBox(0.26, 0.08, 2.12, 0x8a7242);
    sill.position.set(x + 0.06, 2.0, 0);
    const barV = createToonBox(0.08, 0.98, 0.07, 0xfff8eb);
    barV.position.set(x, 2.5, 0);
    this.group.add(sill, barV);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 16, 12),
      createToonMaterial(0xfffbe2, { emissive: 0xffe28f, emissiveIntensity: 0.88 })
    );
    dome.scale.set(1.22, 0.44, 1.22);
    dome.position.set(0, 3.28, 0);
    addHullOutline(dome, 1.05);
    this.group.add(dome);

    this.roomLight = new THREE.PointLight(0xfff0cc, 1.95, 12, 1.35);
    this.roomLight.position.set(0, 2.92, 0);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x223052);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xffb48a);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.35 : mode === 'dusk' ? 2.05 : 1.9;
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y += (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    // 泡泡浴泡沫轻轻起伏
    for (let i = 0; i < this.floatingBubbles.length; i += 1) {
      const b = this.floatingBubbles[i];
      b.position.y = b.userData.baseY + Math.sin(elapsed * 2.4 + b.userData.phase) * 0.025;
    }

    // 温热水汽袅袅上升
    for (let i = 0; i < this.steamPuffs.length; i += 1) {
      const p = this.steamPuffs[i];
      const t = (elapsed * 0.75 + p.userData.phase) % 3;
      const frac = t / 3;
      p.position.y = 0.96 + frac * 0.65;
      p.position.x = p.userData.baseX + Math.sin(elapsed * 1.8 + p.userData.phase) * 0.06;
      p.scale.setScalar(0.65 + frac * 0.85);
    }

    // 奶蛙沙发 Q 弹回弹
    if (this.frogSofaGroup && this.sofaBounce > 0.001) {
      this.sofaBounce = Math.max(0, this.sofaBounce - dt * 2.3);
      const s = Math.sin(this.sofaBounce * Math.PI * 3) * 0.06 * this.sofaBounce;
      this.frogSofaGroup.scale.set(1 + s, 1 - s * 1.2, 1 + s);
    } else if (this.frogSofaGroup) {
      this.frogSofaGroup.scale.set(1, 1, 1);
    }

    // 奶蛙浴缸泡泡欢快律动
    if (this.frogTubGroup && this.tubBounce > 0.001) {
      this.tubBounce = Math.max(0, this.tubBounce - dt * 2.1);
      const s = Math.sin(this.tubBounce * Math.PI * 3) * 0.045 * this.tubBounce;
      this.frogTubGroup.scale.set(1 + s, 1 - s * 0.9, 1 + s);
    } else if (this.frogTubGroup) {
      this.frogTubGroup.scale.set(1, 1, 1);
    }
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.floatingBubbles = [];
    this.steamPuffs = [];
  }
}
