import * as THREE from 'three';
import {
  createToonMaterial,
  createToonBox,
  addCartoonEdges,
  addHullOutline,
  createCanvasTexture,
} from '../utils/toonFactory.js';

/**
 * 区域 24：406 🐭🐱（满屋都是猫的温馨猫咖乐园）
 * - 14 只不同花色与姿态的 3D 卡通猫咪遍布猫爬架、空中猫桥、沙发、纸箱、猫窝、落地窗与逗猫地毯
 * - 互动亮点：发条逗猫小老鼠（启动绕圈狂奔，全场 14 只猫欢呼跳跃 +2🪙）、猫罐头自助吧 (+1🪙)、
 *   豪华猫爬架撸猫 (+1🪙)、东墙全景推拉门直通 406 沙滩海景阳台
 */
export default class Room406Zone {
  constructor(context) {
    this.context = context;
    this.group = new THREE.Group();
    this.group.name = 'Room406Zone';
    this.colliders = [];
    this.interactables = [];
    this.bounds = { minX: -3.28, maxX: 3.28, minZ: -2.82, maxZ: 2.82 };

    // 406 位于 4F 走廊右侧（东侧），因此西墙 (-X) 进出走廊，东墙 (+X) 直通海景沙滩阳台
    this.spawnPoints = {
      default: { position: new THREE.Vector3(-2.45, 0, 1.35), yaw: Math.PI * 0.35 },
      fromHallway: { position: new THREE.Vector3(-2.45, 0, 1.35), yaw: Math.PI * 0.35 },
      fromBalcony: { position: new THREE.Vector3(2.45, 0, 0), yaw: -Math.PI / 2 },
    };

    this.exitDoorPivot = null;
    this.exitDoorTarget = 0;
    this.balconyDoorN = null;
    this.balconyDoorS = null;
    this.balconyDoorSlide = 0;

    this.cats = []; // { root, tail, baseY, phase }
    this.mouseToy = null;
    this.mouseKey = null;
    this.mouseSpinTimer = 0;
    this.mouseAngle = 0;
    this.catPartyTimer = 0;

    this.mouseClicks = 0;
    this.treatClicks = 0;
    this.towerClicks = 0;

    this.clouds = [];
    this.windowSkyMat = null;
    this.roomLight = null;
  }

  build() {
    this._buildWarmCatShell();
    this._buildWestExitDoorToHallway4F();
    this._buildEastBeachBalconyDoor();
    this._buildCatFurnitureAndZones();
    this._buildFourteenCatsAndMouseToy();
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

  /**
   * 暖蜜桃奶油色猫咪乐园外壳（东墙宽幅海景推拉门洞口，严格分段零共面重叠）
   */
  _buildWarmCatShell() {
    const W = 7.4;
    const D = 6.4;
    const H = 3.5;

    // 暖蜂蜜原木地板
    const floorTex = createCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#f2d9b6';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(155, 112, 68, 0.24)';
        ctx.lineWidth = 3;
        for (let y = 0; y < h; y += 64) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        for (let x = 0; x < w; x += 128) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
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

    // 奶油浅蜜桃猫爪暗纹墙纸
    const wallTex = createCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#fff8ee';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fdebd8';
        for (let x = 0; x < w; x += 64) {
          ctx.fillRect(x, 0, 28, h);
        }
        // 淡淡的卡通小猫爪印暗纹
        ctx.fillStyle = 'rgba(232, 168, 124, 0.22)';
        const drawPaw = (px, py) => {
          ctx.beginPath();
          ctx.arc(px, py, 10, 0, Math.PI * 2);
          ctx.fill();
          [
            [-10, -12],
            [-3, -16],
            [4, -16],
            [11, -12],
          ].forEach(([dx, dy]) => {
            ctx.beginPath();
            ctx.arc(px + dx, py + dy, 4.2, 0, Math.PI * 2);
            ctx.fill();
          });
        };
        drawPaw(64, 72);
        drawPaw(192, 192);
      },
      4,
      2
    );
    const wallMat = createToonMaterial(0xffffff, { map: wallTex });

    const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, D), wallMat);
    westWall.position.set(-W / 2 - 0.11, H / 2, 0);
    westWall.receiveShadow = true;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    northWall.position.set(0, H / 2, -D / 2 - 0.11);
    northWall.receiveShadow = true;

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, H, 0.22), wallMat);
    southWall.position.set(0, H / 2, D / 2 + 0.11);
    southWall.receiveShadow = true;

    // 东墙宽幅海景推拉门洞口（z = -1.35 ~ +1.35, y = 0 ~ 2.52，零重叠分段）
    const eastTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, H - 2.52, D), wallMat);
    eastTop.position.set(W / 2 + 0.11, 2.52 + (H - 2.52) / 2, 0);
    eastTop.receiveShadow = true;
    const eastN = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.52, 1.85), wallMat);
    eastN.position.set(W / 2 + 0.11, 1.26, -2.275);
    eastN.receiveShadow = true;
    const eastS = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.52, 1.85), wallMat);
    eastS.position.set(W / 2 + 0.11, 1.26, 2.275);
    eastS.receiveShadow = true;

    this.group.add(westWall, northWall, southWall, eastTop, eastN, eastS);

    // 暖焦糖踢脚线（角落内缩并避让东墙阳台门，零重叠）
    const bbCol = 0xc99666;
    const bbN = createToonBox(W, 0.1, 0.04, bbCol, { edges: false, castShadow: false });
    bbN.position.set(0, 0.05, -D / 2 + 0.02);
    const bbS = createToonBox(W, 0.1, 0.04, bbCol, { edges: false, castShadow: false });
    bbS.position.set(0, 0.05, D / 2 - 0.02);
    const bbW = createToonBox(0.04, 0.1, D - 0.08, bbCol, { edges: false, castShadow: false });
    bbW.position.set(-W / 2 + 0.02, 0.05, 0);
    const bbEN = createToonBox(0.04, 0.1, 1.81, bbCol, { edges: false, castShadow: false });
    bbEN.position.set(W / 2 - 0.02, 0.05, -2.255);
    const bbES = createToonBox(0.04, 0.1, 1.81, bbCol, { edges: false, castShadow: false });
    bbES.position.set(W / 2 - 0.02, 0.05, 2.255);
    this.group.add(bbN, bbS, bbW, bbEN, bbES);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.2, D + 0.2),
      createToonMaterial(0xfffcf6)
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.group.add(ceiling);
  }

  /**
   * 西墙：返回 4F 走廊大门
   */
  _buildWestExitDoorToHallway4F() {
    const z = 1.35;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-3.66, 0, z);
    this.group.add(doorGroup);

    const frameCol = 0x7b6430;
    const p1 = createToonBox(0.16, 2.38, 0.12, frameCol);
    p1.position.set(0, 1.19, -0.62);
    const p2 = createToonBox(0.16, 2.38, 0.12, frameCol);
    p2.position.set(0, 1.19, 0.62);
    const top = createToonBox(0.2, 0.14, 1.38, frameCol);
    top.position.set(0, 2.38, 0);
    doorGroup.add(p1, p2, top);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.16, 2.28),
      new THREE.MeshBasicMaterial({ color: 0xfff6ea })
    );
    backing.rotation.y = Math.PI / 2;
    backing.position.set(-0.02, 1.14, 0);
    doorGroup.add(backing);

    this.exitDoorPivot = new THREE.Group();
    this.exitDoorPivot.position.set(0.02, 0, -0.57);
    doorGroup.add(this.exitDoorPivot);

    const panel = createToonBox(0.09, 2.26, 1.14, 0xf9dac0);
    panel.position.set(0, 1.13, 0.57);
    const inset = createToonBox(0.12, 1.28, 0.72, 0xfff6ee);
    inset.position.set(0.01, 1.24, 0.57);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 12, 10),
      createToonMaterial(0xfbd450)
    );
    knob.position.set(0.09, 1.06, 1.0);
    addHullOutline(knob, 1.1);
    this.exitDoorPivot.add(panel, inset, knob);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#fde8d7';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#9c6b43';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#5a3b20';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 返回 4F 走廊', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.022, 0.68),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(0.62, 0.012, 0);
    mat.rotation.y = Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'room406-exit-hallway4f',
      label: '离开 406 🐭🐱，返回 4F 走廊',
      object: doorGroup,
      position: new THREE.Vector3(-2.9, 1.2, z),
      radius: 2.25,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.exitDoorTarget = -Math.PI * 0.45;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🐱', '和满屋小猫咪挥挥手，回到 4F 走廊...');
        setTimeout(() => {
          this.context.enterZone('hallway4F', 'fromRoom406');
        }, 300);
      },
    });
  }

  /**
   * 东墙：2.7m 宽双开海景沙滩阳台推拉玻璃门（直通 balcony406）
   */
  _buildEastBeachBalconyDoor() {
    const xE = 3.7;
    const skyTex = createCanvasTexture(512, 384, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#5dbcf5');
      g.addColorStop(0.55, '#bce9ff');
      g.addColorStop(0.56, '#48c6e0');
      g.addColorStop(0.78, '#7de0eb');
      g.addColorStop(0.8, '#f6dca0');
      g.addColorStop(1, '#efd08a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this.windowSkyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.2), this.windowSkyMat);
    sky.rotation.y = -Math.PI / 2;
    sky.position.set(xE + 0.95, 1.45, 0);
    this.group.add(sky);

    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 2; i += 1) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), cloudMat);
      s2.position.set(0, -0.04, 0.22);
      cg.add(s1, s2);
      cg.position.set(xE + 0.55, 2.05 + i * 0.22, -0.75 + i * 1.5);
      cg.userData.baseZ = cg.position.z;
      cg.userData.speed = 0.22 + i * 0.08;
      this.group.add(cg);
      this.clouds.push(cg);
    }

    const doorGroup = new THREE.Group();
    doorGroup.position.set(xE, 0, 0);
    this.group.add(doorGroup);

    const frameCol = 0xfff6ea;
    const topTrack = createToonBox(0.18, 0.08, 2.74, frameCol, { edges: false });
    topTrack.position.set(-0.02, 2.5, 0);
    const botTrack = createToonBox(0.16, 0.035, 2.74, 0xd9c2a8, { edges: false });
    botTrack.position.set(-0.02, 0.018, 0);
    const postN = createToonBox(0.14, 2.52, 0.07, frameCol, { edges: false });
    postN.position.set(-0.02, 1.26, -1.34);
    const postS = postN.clone();
    postS.position.z = 1.34;
    doorGroup.add(topTrack, botTrack, postN, postS);

    const makeLeaf = (zPos, handleZ) => {
      const leaf = new THREE.Group();
      leaf.position.set(-0.03, 0, zPos);
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 2.42, 1.3),
        new THREE.MeshBasicMaterial({ color: 0xdff5ff, transparent: true, opacity: 0.26 })
      );
      glass.position.y = 1.25;
      addCartoonEdges(glass);
      const handle = createToonBox(0.08, 0.36, 0.04, 0xd49b6a);
      handle.position.set(-0.04, 1.16, handleZ);
      leaf.add(glass, handle);
      return leaf;
    };

    this.balconyDoorN = makeLeaf(-0.65, 0.52);
    this.balconyDoorS = makeLeaf(0.65, -0.52);
    doorGroup.add(this.balconyDoorN, this.balconyDoorS);

    const matTex = createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#fff0d6';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e8a87c';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#5a3b20';
      ctx.font = 'bold 25px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏖️ 406 沙滩阳台', w / 2, h / 2);
    });
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.022, 0.66),
      createToonMaterial(0xffffff, { map: matTex })
    );
    mat.position.set(-0.56, 0.012, 0);
    mat.rotation.y = -Math.PI / 2;
    mat.receiveShadow = true;
    addCartoonEdges(mat);
    doorGroup.add(mat);

    this._registerInteractable({
      id: 'room406-balcony-door',
      label: '滑开玻璃门，前往 406 沙滩海景阳台',
      object: doorGroup,
      position: new THREE.Vector3(2.8, 1.2, 0),
      radius: 2.35,
      onInteract: () => {
        if (this.context.isTransitioning()) return;
        this.balconyDoorSlide = 0.62;
        this.context.soundFX.playDoorOpen();
        this.context.showToast('🏖️', '推开 406 玻璃门，吹吹四楼海风看沙滩~');
        setTimeout(() => {
          this.context.enterZone('balcony406', 'fromRoom');
        }, 320);
      },
    });
  }

  /**
   * 满屋猫咪主题家具：豪华三层猫爬架、北墙空中猫桥、暖橙猫爪沙发、猫罐头自助吧、圆甜甜圈猫窝、喵星纸箱、墙面主题画
   */
  _buildCatFurnitureAndZones() {
    // 1. 中央巨型暖奶黄猫爪造型绒毯
    const rugTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#ffe5c4';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 238, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e8a87c';
      ctx.lineWidth = 12;
      ctx.stroke();

      // 中央大猫爪图案
      ctx.fillStyle = '#f8c39b';
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.58, 72, 56, 0, 0, Math.PI * 2);
      ctx.fill();
      [
        [w * 0.34, h * 0.4],
        [w * 0.45, h * 0.33],
        [w * 0.56, h * 0.33],
        [w * 0.67, h * 0.4],
      ].forEach(([tx, ty]) => {
        ctx.beginPath();
        ctx.arc(tx, ty, 24, 0, Math.PI * 2);
        ctx.fill();
      });
    });
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 36),
      createToonMaterial(0xffffff, { map: rugTex, transparent: true })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.05, 0.015, 0.05);
    rug.receiveShadow = true;
    this.group.add(rug);

    // 2. 西北角：🏰 豪华三层剑麻猫爬架城堡
    const tower = new THREE.Group();
    tower.position.set(-2.35, 0, -2.05);
    this.group.add(tower);

    const tBase = createToonBox(1.55, 0.12, 1.35, 0xf6e2c6);
    tBase.position.y = 0.06;
    const postMat = createToonMaterial(0xd9b382);
    [
      [-0.5, -0.4, 0.95],
      [0.45, -0.35, 1.55],
      [-0.25, 0.35, 2.05],
    ].forEach(([px, pz, ph]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, ph, 12), postMat);
      post.position.set(px, ph / 2 + 0.08, pz);
      addHullOutline(post, 1.05);
      tower.add(post);
    });

    const tier1 = createToonBox(0.95, 0.09, 0.78, 0xffeed8);
    tier1.position.set(-0.35, 0.98, -0.32);
    // 二层猫屋盒
    const cubby = createToonBox(0.76, 0.58, 0.72, 0xf7caa2);
    cubby.position.set(0.35, 1.38, -0.25);
    const cubbyHole = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 16),
      new THREE.MeshBasicMaterial({ color: 0x543922 })
    );
    cubbyHole.position.set(0.35, 1.34, 0.12);
    // 顶层王者观景台
    const topDeck = createToonBox(0.84, 0.1, 0.84, 0xffd7b0);
    topDeck.position.set(-0.22, 2.12, 0.25);
    tower.add(tBase, tier1, cubby, cubbyHole, topDeck);
    this._addCollider(-3.2, -1.5, -2.8, -1.25);

    this._registerInteractable({
      id: 'room406-cat-tower',
      label: '撸一撸三层猫爬架上的猫主子 (+1🪙)',
      object: tower,
      position: new THREE.Vector3(-1.4, 1.2, -1.35),
      radius: 2.4,
      onInteract: () => {
        this.towerClicks += 1;
        this.catPartyTimer = Math.max(this.catPartyTimer, 2.4);
        this.context.soundFX.playMeow();
        const first = this.towerClicks === 1;
        if (first && typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast(
          '🐱',
          first
            ? '银渐层猫王和奶牛猫舒服地发出了呼噜呼噜声~ +1🪙'
            : '猫爬架上的三只主子全都把肚皮翻给你撸啦！'
        );
      },
    });

    // 3. 北墙高空：两层原木空中猫跳板 + 《🐭🐱 喵鼠欢乐屋》挂画
    [
      [-0.45, 2.28],
      [1.25, 2.46],
    ].forEach(([sx, sy]) => {
      const shelf = createToonBox(1.18, 0.09, 0.44, 0xe8b982);
      shelf.position.set(sx, sy, -2.96);
      this.group.add(shelf);
    });

    const artG = new THREE.Group();
    artG.position.set(0.35, 1.38, -3.14);
    this.group.add(artG);
    const artFrame = createToonBox(1.72, 1.12, 0.06, 0x7b5632, { castShadow: false });
    const artTex = createCanvasTexture(480, 300, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#fff3de');
      g.addColorStop(1, '#ffd9b3');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e0955a';
      ctx.lineWidth = 10;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = '#5a3a1e';
      ctx.font = 'bold 64px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🐭  ❤️  🐱', w / 2, h * 0.42);
      ctx.fillStyle = '#9c5a2a';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText('406 喵星大本营 · 吸猫胜地', w / 2, h * 0.76);
    });
    const artPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 0.96),
      new THREE.MeshBasicMaterial({ map: artTex })
    );
    artPlane.position.z = 0.036;
    artG.add(artFrame, artPlane);

    // 4. 东北角：🥫 猫罐头 & 冻干自助投喂吧台
    const bar = new THREE.Group();
    bar.position.set(2.35, 0, -2.35);
    this.group.add(bar);

    const counter = createToonBox(1.55, 0.82, 0.76, 0xfff1dc);
    counter.position.y = 0.41;
    const topSlab = createToonBox(1.64, 0.08, 0.84, 0xe8a87c);
    topSlab.position.y = 0.85;
    bar.add(counter, topSlab);

    // 猫罐头罐子 + 三个装满猫粮/牛奶的彩色猫碗
    [
      [-0.5, 0xff9f68],
      [-0.28, 0x7bc9ff],
      [-0.06, 0xffb3c6],
    ].forEach(([cx, col]) => {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12),
        createToonMaterial(col)
      );
      can.position.set(cx, 0.96, -0.14);
      addHullOutline(can, 1.07);
      bar.add(can);
    });
    [-0.45, 0, 0.45].forEach((bx, i) => {
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.17, 0.08, 14),
        createToonMaterial(i === 1 ? 0x89c4f4 : 0xffb784)
      );
      bowl.position.set(bx, 0.04, 0.62);
      const food = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12),
        createToonMaterial(i === 1 ? 0xffffff : 0x8f5b34)
      );
      food.position.set(bx, 0.07, 0.62);
      bar.add(bowl, food);
    });
    this._addCollider(1.48, 3.22, -2.85, -1.65);

    this._registerInteractable({
      id: 'room406-treat-bar',
      label: '摇晃猫条罐头投喂全屋猫咪 (+1🪙)',
      object: bar,
      position: new THREE.Vector3(2.1, 0.95, -1.55),
      radius: 2.35,
      onInteract: () => {
        this.treatClicks += 1;
        this.catPartyTimer = Math.max(this.catPartyTimer, 3.2);
        this.context.soundFX.playMeow();
        const first = this.treatClicks === 1;
        if (first && typeof this.context.addCoins === 'function') {
          this.context.addCoins(1);
        }
        this.context.showToast(
          '🥫',
          first
            ? '咔哒一声开罐头！全屋 14 只小猫咪齐刷刷喵喵叫着蹦起来啦！+1🪙'
            : '吨吨吨炫猫条，全屋猫咪好感度拉满~'
        );
      },
    });

    // 5. 南墙中央偏东：软绵绵奶橘双人沙发（给大橘和三花睡觉）
    const sofa = new THREE.Group();
    sofa.position.set(0.65, 0, 2.38);
    this.group.add(sofa);
    const sBase = createToonBox(2.25, 0.44, 0.96, 0xf7b988);
    sBase.position.y = 0.22;
    const sBack = createToonBox(2.25, 0.62, 0.22, 0xf2a972);
    sBack.position.set(0, 0.68, 0.37);
    const armL = createToonBox(0.24, 0.62, 0.96, 0xf2a972);
    armL.position.set(-1.02, 0.34, 0);
    const armR = armL.clone();
    armR.position.x = 1.02;
    sofa.add(sBase, sBack, armL, armR);
    this._addCollider(-0.55, 1.85, 1.82, 2.95);

    // 6. 西南偏中：📦 喵星人最爱大纸箱 + 🍩 甜甜圈毛绒大猫窝
    const boxG = new THREE.Group();
    boxG.position.set(-1.75, 0, 2.35);
    boxG.rotation.y = 0.22;
    const cardMat = createToonMaterial(0xd7a872);
    const bBot = createToonBox(0.84, 0.46, 0.72, 0xd7a872);
    bBot.position.y = 0.23;
    const bFlapL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.72), cardMat);
    bFlapL.position.set(-0.46, 0.52, 0);
    bFlapL.rotation.z = 0.52;
    const bFlapR = bFlapL.clone();
    bFlapR.position.x = 0.46;
    bFlapR.rotation.z = -0.52;
    boxG.add(bBot, bFlapL, bFlapR);
    this.group.add(boxG);
    this._addCollider(-2.25, -1.25, 1.9, 2.8);

    const donutBed = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.16, 12, 24),
      createToonMaterial(0xffd2b8)
    );
    donutBed.rotation.x = Math.PI / 2;
    donutBed.position.set(2.55, 0.15, 2.25);
    addHullOutline(donutBed, 1.05);
    const donutCenter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.1, 16),
      createToonMaterial(0xfff4e6)
    );
    donutCenter.position.set(2.55, 0.06, 2.25);
    this.group.add(donutBed, donutCenter);
  }

  /**
   * 3D 卡通小猫生成器（对称双眸、双尖耳、粉鼻、胡须、小肉爪与摇摆弯尾）
   */
  _createCat({
    coatHex,
    bellyHex = 0xfffaf2,
    earInnerHex = 0xffb3c1,
    patchHex = null,
    eyeHex = 0x221b14,
    collarHex = null,
    scale = 1.0,
    pose = 'sit', // 'sit' | 'loaf' | 'stand'
  }) {
    const root = new THREE.Group();
    root.scale.setScalar(scale);

    const coatMat = createToonMaterial(coatHex);
    const bellyMat = createToonMaterial(bellyHex);
    const earInMat = createToonMaterial(earInnerHex);
    const noseMat = createToonMaterial(0xff8fa3);
    const eyeMat = createToonMaterial(eyeHex);
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const whiskerMat = createToonMaterial(0x5c4b3b);

    // 1. 圆滚滚身体
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), coatMat);
    if (pose === 'loaf') {
      body.scale.set(1.02, 0.72, 1.38);
      body.position.set(0, 0.16, 0);
    } else if (pose === 'stand') {
      body.scale.set(0.86, 0.82, 1.35);
      body.position.set(0, 0.28, 0);
    } else {
      body.scale.set(0.95, 1.08, 0.95);
      body.position.set(0, 0.25, 0);
    }
    body.castShadow = true;
    addHullOutline(body, 1.045);
    root.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), bellyMat);
    belly.scale.set(0.9, 0.95, 0.65);
    belly.position.set(0, pose === 'loaf' ? 0.14 : 0.24, pose === 'sit' ? 0.14 : 0.16);
    root.add(belly);

    if (patchHex !== null) {
      const patch = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 10),
        createToonMaterial(patchHex)
      );
      patch.position.set(0.13, pose === 'loaf' ? 0.2 : 0.29, -0.05);
      root.add(patch);
    }

    // 四只小爪子
    if (pose === 'stand') {
      [
        [-0.12, 0.18],
        [0.12, 0.18],
        [-0.12, -0.18],
        [0.12, -0.18],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.22, 8), coatMat);
        leg.position.set(lx, 0.11, lz);
        root.add(leg);
      });
    } else {
      [-0.11, 0.11].forEach((px) => {
        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), bellyMat);
        paw.scale.set(1.0, 0.68, 1.25);
        paw.position.set(px, 0.05, pose === 'loaf' ? 0.28 : 0.2);
        root.add(paw);
      });
    }

    // 2. 头部组件（严格对称双耳、双眼、粉鼻与胡须）
    const headG = new THREE.Group();
    headG.position.set(0, pose === 'loaf' ? 0.34 : pose === 'stand' ? 0.44 : 0.54, pose === 'sit' ? 0.06 : 0.26);
    root.add(headG);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), coatMat);
    head.scale.set(1.08, 0.94, 0.96);
    head.castShadow = true;
    addHullOutline(head, 1.05);
    headG.add(head);

    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.15, 4), coatMat);
      ear.position.set(s * 0.13, 0.19, 0.01);
      ear.rotation.z = -s * 0.28;
      ear.rotation.y = Math.PI / 4;
      addHullOutline(ear, 1.07);
      const earIn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.095, 4), earInMat);
      earIn.position.set(s * 0.13, 0.18, 0.036);
      earIn.rotation.z = -s * 0.28;
      earIn.rotation.y = Math.PI / 4;
      headG.add(ear, earIn);

      // 严格左右对称双眼 + 高光
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), eyeMat);
      eye.position.set(s * 0.078, 0.025, 0.175);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), glintMat);
      glint.position.set(s * 0.068, 0.038, 0.203);
      headG.add(eye, glint);

      // 可爱小胡须
      [-0.02, 0.02].forEach((wy) => {
        const wMesh = createToonBox(0.11, 0.008, 0.008, 0x5c4b3b, { edges: false });
        wMesh.position.set(s * 0.17, -0.025 + wy, 0.155);
        wMesh.rotation.z = s * wy * 4;
        headG.add(wMesh);
      });
    });

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), noseMat);
    nose.position.set(0, -0.02, 0.198);
    headG.add(nose);

    if (collarHex !== null) {
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.145, 0.024, 8, 16),
        createToonMaterial(collarHex)
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, -0.15, 0);
      const bell = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 8, 8),
        createToonMaterial(0xfbd450)
      );
      bell.position.set(0, -0.17, 0.155);
      headG.add(collar, bell);
    }

    // 3. 灵动弯翘小尾巴
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, pose === 'loaf' ? 0.16 : 0.22, -0.2);
    const tailSeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.28, 8), coatMat);
    tailSeg1.position.set(0, 0.12, -0.06);
    tailSeg1.rotation.x = -0.52;
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), bellyMat);
    tailTip.position.set(0, 0.25, -0.14);
    tailPivot.add(tailSeg1, tailTip);
    root.add(tailPivot);

    return { root, tail: tailPivot };
  }

  /**
   * 布置 14 只不同品种与姿态的卡通小猫 + 中央发条逗猫小老鼠（🐭🐱）
   */
  _buildFourteenCatsAndMouseToy() {
    const specs = [
      // 沙发两只：大橘 + 三花
      { x: 0.25, y: 0.44, z: 2.3, ry: Math.PI, coatHex: 0xf59d42, bellyHex: 0xfff1dc, collarHex: 0xe55c4e, scale: 1.08, pose: 'loaf' },
      { x: 1.1, y: 0.44, z: 2.32, ry: Math.PI * 0.92, coatHex: 0xfffaf2, patchHex: 0xe88d42, earInnerHex: 0xffa6b8, collarHex: 0x62b4f6, scale: 0.96, pose: 'sit' },
      // 猫爬架三只：银渐层王者 + 奶牛猫 + 暹罗猫
      { x: -2.57, y: 2.17, z: -1.8, ry: 0.55, coatHex: 0xbac4cf, bellyHex: 0xf4f7fa, eyeHex: 0x3b8a6b, collarHex: 0xfbd450, scale: 1.02, pose: 'sit' },
      { x: -2.0, y: 1.67, z: -2.3, ry: 0.35, coatHex: 0x2f3136, bellyHex: 0xffffff, patchHex: 0xffffff, scale: 0.9, pose: 'loaf' },
      { x: -2.7, y: 1.03, z: -2.35, ry: 0.78, coatHex: 0xede0cc, patchHex: 0x5c4636, eyeHex: 0x3b82f6, scale: 0.92, pose: 'sit' },
      // 北墙空中猫桥两只：布偶猫 + 狸花猫
      { x: -0.45, y: 2.33, z: -2.96, ry: 0.08, coatHex: 0xfffdf9, patchHex: 0xc9b49a, eyeHex: 0x4ea8de, collarHex: 0xff9ebb, scale: 0.94, pose: 'stand' },
      { x: 1.25, y: 2.51, z: -2.96, ry: -0.22, coatHex: 0xa68562, patchHex: 0x5c4328, bellyHex: 0xf5e8d5, scale: 0.94, pose: 'loaf' },
      // 纸箱探头黑猫警长
      { x: -1.75, y: 0.25, z: 2.35, ry: 2.85, coatHex: 0x26262b, bellyHex: 0x36363d, eyeHex: 0xfbd450, collarHex: 0xe55c4e, scale: 0.96, pose: 'sit' },
      // 中央地毯围观发条小老鼠的两只活力奶猫
      { x: -0.78, y: 0, z: -0.15, ry: Math.PI * 0.44, coatHex: 0xfbe08c, bellyHex: 0xfff8e2, collarHex: 0x88c083, scale: 0.95, pose: 'stand' },
      { x: 0.92, y: 0, z: 0.22, ry: -Math.PI * 0.56, coatHex: 0x8da0b5, bellyHex: 0xffffff, collarHex: 0xfbd450, scale: 0.95, pose: 'stand' },
      // 罐头自助吧守卫橘白胖猫
      { x: 2.62, y: 0.89, z: -2.35, ry: -0.65, coatHex: 0xffae57, bellyHex: 0xffffff, patchHex: 0xffffff, scale: 1.0, pose: 'sit' },
      // 甜甜圈猫窝打盹灰虎斑
      { x: 2.55, y: 0.11, z: 2.25, ry: -2.2, coatHex: 0x9fa8b2, patchHex: 0x626b75, bellyHex: 0xedf1f5, scale: 0.96, pose: 'loaf' },
      // 东墙沙滩玻璃门看海双猫：纯白小仙女 + 焦糖拿铁猫
      { x: 2.82, y: 0, z: -0.95, ry: Math.PI * 0.5, coatHex: 0xffffff, bellyHex: 0xffffff, eyeHex: 0x4ea8de, collarHex: 0xff8fab, scale: 0.92, pose: 'sit' },
      { x: 2.82, y: 0, z: 0.95, ry: Math.PI * 0.46, coatHex: 0xd99b66, bellyHex: 0xfff3e2, collarHex: 0x7bc9ff, scale: 0.94, pose: 'sit' },
    ];

    specs.forEach((s, idx) => {
      const cat = this._createCat(s);
      cat.root.position.set(s.x, s.y, s.z);
      cat.root.rotation.y = s.ry;
      this.group.add(cat.root);
      this.cats.push({
        root: cat.root,
        tail: cat.tail,
        baseY: s.y,
        phase: idx * 0.72,
      });
    });

    // 中央发条逗猫小老鼠 🐭（点击可绕地毯转圈奔跑，引爆全屋 14 只猫欢呼！）
    this.mouseToy = new THREE.Group();
    this.mouseToy.position.set(0.05, 0, 0.05);
    this.group.add(this.mouseToy);

    const mouseMat = createToonMaterial(0xb4bcc4);
    const pinkMat = createToonMaterial(0xff9eb5);
    const mBody = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), mouseMat);
    mBody.scale.set(0.9, 0.72, 1.35);
    mBody.position.set(0, 0.095, 0);
    addHullOutline(mBody, 1.07);

    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.022, 12), mouseMat);
      ear.rotation.x = Math.PI / 2;
      ear.position.set(side * 0.085, 0.19, 0.08);
      const earIn = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.026, 10), pinkMat);
      earIn.rotation.x = Math.PI / 2;
      earIn.position.set(side * 0.085, 0.19, 0.083);
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 8, 8),
        createToonMaterial(0x1f1a16)
      );
      eye.position.set(side * 0.045, 0.12, 0.145);
      this.mouseToy.add(ear, earIn, eye);
    });
    const mNose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), pinkMat);
    mNose.position.set(0, 0.1, 0.18);
    const mTail = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.24, 6), pinkMat);
    mTail.rotation.x = Math.PI / 2 - 0.15;
    mTail.position.set(0, 0.07, -0.24);

    // 背部金色发条钥匙
    this.mouseKey = new THREE.Group();
    this.mouseKey.position.set(0, 0.2, -0.02);
    const keyStem = createToonBox(0.022, 0.08, 0.022, 0xfbd450, { edges: false });
    const keyRingL = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.012, 6, 12),
      createToonMaterial(0xfbd450)
    );
    keyRingL.position.set(-0.045, 0.05, 0);
    const keyRingR = keyRingL.clone();
    keyRingR.position.x = 0.045;
    this.mouseKey.add(keyStem, keyRingL, keyRingR);

    this.mouseToy.add(mBody, mNose, mTail, this.mouseKey);

    this._registerInteractable({
      id: 'room406-mouse-toy',
      label: '拧动发条逗猫小老鼠 🐭，逗全屋 14 只猫玩 (+2🪙)',
      object: this.mouseToy,
      position: new THREE.Vector3(0.05, 0.45, 0.05),
      radius: 2.3,
      onInteract: () => {
        this.mouseClicks += 1;
        this.mouseSpinTimer = 5.0;
        this.catPartyTimer = 5.0;
        this.context.soundFX.playMeow();
        if (this.context.vibrate) this.context.vibrate.short('medium');
        const first = this.mouseClicks === 1;
        if (first && typeof this.context.addCoins === 'function') {
          this.context.addCoins(2);
        }
        this.context.showToast(
          '🐭',
          first
            ? '发条小老鼠哒哒哒绕毯狂奔！全屋 14 只猫咪兴奋得直蹦哒！+2🪙'
            : '🐭 滋滋滋！发条小老鼠又带着满屋猫咪开派对啦！'
        );
      },
    });
  }

  _buildCeilingLights() {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 12),
      createToonMaterial(0xfff7df, { emissive: 0xffe8b0, emissiveIntensity: 0.9 })
    );
    lamp.scale.set(1.2, 0.65, 1.2);
    lamp.position.set(0, 3.36, 0);
    addHullOutline(lamp, 1.05);
    this.group.add(lamp);

    this.roomLight = new THREE.PointLight(0xfff1d6, 1.95, 14, 1.25);
    this.roomLight.position.set(0, 3.0, 0);
    this.group.add(this.roomLight);
  }

  applyTimeOfDay(mode) {
    if (this.windowSkyMat) {
      if (mode === 'night') this.windowSkyMat.color.setHex(0x284068);
      else if (mode === 'dusk') this.windowSkyMat.color.setHex(0xdcb8d4);
      else this.windowSkyMat.color.setHex(0xffffff);
    }
    if (this.roomLight) {
      this.roomLight.intensity = mode === 'night' ? 2.15 : mode === 'dusk' ? 2.0 : 1.9;
    }
  }

  update(dt, elapsed) {
    if (this.exitDoorPivot) {
      this.exitDoorPivot.rotation.y +=
        (this.exitDoorTarget - this.exitDoorPivot.rotation.y) * Math.min(1, dt * 8);
    }

    if (this.balconyDoorN && this.balconyDoorS) {
      const tN = -0.65 - this.balconyDoorSlide;
      const tS = 0.65 + this.balconyDoorSlide;
      this.balconyDoorN.position.z += (tN - this.balconyDoorN.position.z) * Math.min(1, dt * 7);
      this.balconyDoorS.position.z += (tS - this.balconyDoorS.position.z) * Math.min(1, dt * 7);
    }

    if (this.catPartyTimer > 0) {
      this.catPartyTimer = Math.max(0, this.catPartyTimer - dt);
    }

    // 14 只小猫咪尾巴轻摇 + 开心跳跃动画
    const party = this.catPartyTimer > 0;
    this.cats.forEach((c) => {
      c.tail.rotation.z = Math.sin(elapsed * (party ? 9.0 : 3.2) + c.phase) * (party ? 0.42 : 0.2);
      if (party) {
        c.root.position.y = c.baseY + Math.abs(Math.sin(elapsed * 8.5 + c.phase)) * 0.16;
      } else {
        c.root.position.y = c.baseY + Math.sin(elapsed * 2.2 + c.phase) * 0.012;
      }
    });

    // 发条小老鼠绕中央地毯狂奔动画
    if (this.mouseSpinTimer > 0 && this.mouseToy) {
      this.mouseSpinTimer = Math.max(0, this.mouseSpinTimer - dt);
      this.mouseAngle += dt * 4.4;
      const r = 0.48;
      this.mouseToy.position.set(
        0.05 + Math.cos(this.mouseAngle) * r,
        0,
        0.05 + Math.sin(this.mouseAngle) * r
      );
      this.mouseToy.rotation.y = -this.mouseAngle;
      if (this.mouseKey) this.mouseKey.rotation.y += dt * 16;
    }

    this.clouds.forEach((cl) => {
      cl.position.z = cl.userData.baseZ + Math.sin(elapsed * cl.userData.speed) * 0.35;
    });
  }

  dispose() {
    this.colliders = [];
    this.interactables = [];
    this.cats = [];
    this.clouds = [];
  }
}
