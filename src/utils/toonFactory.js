import * as THREE from 'three';

let sharedGradientMap4 = null;
let sharedGradientMap3 = null;
let sharedOutlineLineMat = null;

/**
 * 创建卡通分层渐变纹理 (Cel-Shading Toon GradientMap)
 */
export function getToonGradientMap(steps = 4) {
  if (steps === 3 && sharedGradientMap3) return sharedGradientMap3;
  if (steps !== 3 && sharedGradientMap4) return sharedGradientMap4;

  const colors =
    steps === 3
      ? new Uint8Array([108, 108, 108, 255, 192, 192, 192, 255, 255, 255, 255, 255])
      : new Uint8Array([
          92, 92, 92, 255,
          156, 156, 156, 255,
          216, 216, 216, 255,
          255, 255, 255, 255,
        ]);

  const width = steps === 3 ? 3 : 4;
  const texture = new THREE.DataTexture(colors, width, 1, THREE.RGBAFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  texture.userData.shared = true;

  if (steps === 3) {
    sharedGradientMap3 = texture;
  } else {
    sharedGradientMap4 = texture;
  }
  return texture;
}

/**
 * 创建统一风格的卡通 Toon 材质
 */
export function createToonMaterial(color = 0xffffff, options = {}) {
  const {
    steps = 4,
    map = null,
    emissive = 0x000000,
    emissiveIntensity = 0,
    transparent = false,
    opacity = 1,
    side = THREE.FrontSide,
  } = options;

  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradientMap(steps),
    map,
    emissive,
    emissiveIntensity,
    transparent,
    opacity,
    side,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

/**
 * 为立方体/建筑/家具网格添加细致的深橄榄棕卡通勾边
 */
export function addCartoonEdges(mesh, thresholdAngle = 32, opacity = 0.55) {
  if (!sharedOutlineLineMat) {
    sharedOutlineLineMat = new THREE.LineBasicMaterial({
      color: 0x46381c,
      transparent: true,
      opacity: 0.55,
    });
    sharedOutlineLineMat.userData.shared = true;
  }
  const mat =
    opacity === 0.55
      ? sharedOutlineLineMat
      : new THREE.LineBasicMaterial({
          color: 0x46381c,
          transparent: true,
          opacity,
        });

  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const line = new THREE.LineSegments(edges, mat);
  line.raycast = () => {}; // 勾边不阻挡射线拾取
  mesh.add(line);
  return line;
}

/**
 * 为圆润物体/角色添加反面扩张式卡通外描边
 */
export function addHullOutline(mesh, scale = 1.045, color = 0x46381c) {
  const outlineMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(scale);
  outline.raycast = () => {};
  mesh.add(outline);
  return outline;
}

/**
 * 便捷创建带阴影和可选卡通勾边的 Box 网格
 */
export function createToonBox(w, h, d, color, options = {}) {
  const {
    edges = true,
    edgeThreshold = 32,
    castShadow = true,
    receiveShadow = true,
    matOptions = {},
  } = options;

  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = createToonMaterial(color, matOptions);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  if (edges) {
    addCartoonEdges(mesh, edgeThreshold);
  }
  return mesh;
}

/**
 * 使用 2D Canvas 绘制程序化卡通贴图（无需外部图片资源）
 */
export function createCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 常用卡通贴图：木地板
 */
export function createWoodFloorTexture(baseColor = '#e9c38d', lineColor = '#c5975c') {
  return createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, w, h);

      const plankH = 64;
      for (let row = 0; row < h / plankH; row++) {
        const y = row * plankH;
        // 每块木板略有色差，呈现温馨手绘感
        ctx.fillStyle = row % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(160,100,45,0.07)';
        ctx.fillRect(0, y, w, plankH);

        // 木纹
        ctx.strokeStyle = 'rgba(155, 102, 52, 0.14)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          const gy = y + 14 + i * 18;
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(w * 0.3, gy - 4, w * 0.7, gy + 4, w, gy);
          ctx.stroke();
        }

        // 拼接竖线
        const offset = (row % 2) * 180 + 90;
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.moveTo(offset, y);
        ctx.lineTo(offset, y + plankH);
        if (offset + 256 < w) {
          ctx.moveTo(offset + 256, y);
          ctx.lineTo(offset + 256, y + plankH);
        }
        ctx.stroke();
      }
    },
    3,
    3
  );
}

/**
 * 常用卡通贴图：走廊奶黄×奶油麦色水磨石地砖
 */
export function createHallwayTileTexture() {
  return createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const tile = 128;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#fff7df' : '#f1dfb6';
          ctx.fillRect(c * tile, r * tile, tile, tile);

          // 橄榄棕与豆绿点缀斑点
          for (let i = 0; i < 6; i++) {
            ctx.fillStyle = i % 3 === 0 ? 'rgba(130, 186, 126, 0.22)' : 'rgba(110, 90, 40, 0.14)';
            const sx = c * tile + ((i * 37 + r * 19) % (tile - 16)) + 8;
            const sy = r * tile + ((i * 53 + c * 29) % (tile - 16)) + 8;
            ctx.beginPath();
            ctx.arc(sx, sy, 3 + (i % 3), 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.strokeStyle = '#dec794';
          ctx.lineWidth = 3;
          ctx.strokeRect(c * tile, r * tile, tile, tile);
        }
      }
    },
    3,
    9
  );
}

/**
 * 创建房间墙纸贴图（带细条纹与点缀）
 */
export function createWallpaperTexture(primary = '#fff3c4', stripe = '#fbe49b') {
  return createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = stripe;
      for (let x = 0; x < w; x += 32) {
        ctx.fillRect(x, 0, 12, h);
      }

      // 柔和奶油波点点缀
      ctx.fillStyle = 'rgba(255,253,242,0.58)';
      for (let y = 32; y < h; y += 96) {
        for (let x = 24; x < w; x += 96) {
          ctx.beginPath();
          ctx.arc(x + ((y / 96) % 2) * 32, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    3,
    1.5
  );
}

/**
 * 绘制卡通门牌
 */
export function createDoorplateTexture(roomNo, subtitle, bgColor = '#fbd450') {
  return createCanvasTexture(
    256,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#4a3c1e';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);

      ctx.fillStyle = '#3a2f17';
      ctx.font = 'bold 48px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(roomNo, w / 2, h * 0.4);

      ctx.font = 'bold 24px "PingFang SC", sans-serif';
      ctx.fillStyle = '#5e4d26';
      ctx.fillText(subtitle, w / 2, h * 0.76);
    },
    1,
    1
  );
}

/**
 * 绘制角色配色圆形地毯（奶蛋黄 + 奶油麦色肚皮 + 标志性豆绿眼眸 + 橄榄棕镶边）
 */
export function createFrogRugTexture(theme = 'yellow') {
  const palette = {
    yellow: { outer: '#fbd450', inner: '#eed5a1', iris: '#87c182', rim: '#6e5a28', mouth: '#4a3c1e' },
    oat: { outer: '#ebd29d', inner: '#fff7e0', iris: '#87c182', rim: '#7b6430', mouth: '#4a3c1e' },
    sage: { outer: '#8fc48a', inner: '#f3e1b6', iris: '#fbd450', rim: '#564722', mouth: '#4a3c1e' },
  }[theme] || { outer: '#fbd450', inner: '#eed5a1', iris: '#87c182', rim: '#6e5a28', mouth: '#4a3c1e' };

  return createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      // 外圈（奶蛋黄主色）
      ctx.fillStyle = palette.outer;
      ctx.beginPath();
      ctx.arc(cx, cy, 240, 0, Math.PI * 2);
      ctx.fill();

      // 橄榄棕包边
      ctx.strokeStyle = palette.rim;
      ctx.lineWidth = 16;
      ctx.stroke();

      // 内圈（软糯麦色肚皮）
      ctx.fillStyle = palette.inner;
      ctx.beginPath();
      ctx.arc(cx, cy, 192, 0, Math.PI * 2);
      ctx.fill();

      // 标志性豆绿虹膜大眼睛
      ctx.fillStyle = palette.iris;
      ctx.beginPath();
      ctx.arc(cx - 72, cy - 58, 36, 0, Math.PI * 2);
      ctx.arc(cx + 72, cy - 58, 36, 0, Math.PI * 2);
      ctx.fill();

      // 深黑圆瞳孔
      ctx.fillStyle = '#1f1b13';
      ctx.beginPath();
      ctx.arc(cx - 72, cy - 58, 20, 0, Math.PI * 2);
      ctx.arc(cx + 72, cy - 58, 20, 0, Math.PI * 2);
      ctx.fill();

      // 眼神高光
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 80, cy - 66, 6, 0, Math.PI * 2);
      ctx.arc(cx + 64, cy - 66, 6, 0, Math.PI * 2);
      ctx.fill();

      // 淡暖橘腮红
      ctx.fillStyle = 'rgba(235, 160, 72, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx - 102, cy + 8, 24, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 102, cy + 8, 24, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // 呆萌小平嘴微笑
      ctx.strokeStyle = palette.mouth;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 38, cy + 12);
      ctx.quadraticCurveTo(cx, cy + 28, cx + 38, cy + 12);
      ctx.stroke();
    },
    1,
    1
  );
}

/**
 * 东侧海景房间共享：晴空碧海 + 浪花 + 金色沙滩 + 椰子树窗景贴图
 */
export function createBeachWindowTexture() {
  return createCanvasTexture(512, 384, (ctx, w, h) => {
    // 晴朗海边蓝天
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
    sky.addColorStop(0, '#5ec0f7');
    sky.addColorStop(1, '#cdefff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.56);

    // 暖阳与卡通云朵
    ctx.fillStyle = '#ffe56b';
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.2, 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(110, 84, 28, 0, Math.PI * 2);
    ctx.arc(144, 76, 36, 0, Math.PI * 2);
    ctx.arc(180, 86, 26, 0, Math.PI * 2);
    ctx.fill();

    // 碧蓝海面 + 白色浪花边
    ctx.fillStyle = '#3bb8df';
    ctx.fillRect(0, h * 0.56, w, h * 0.18);
    ctx.fillStyle = '#ebfcff';
    ctx.fillRect(0, h * 0.72, w, 10);

    // 金色阳光沙滩
    ctx.fillStyle = '#f6dc92';
    ctx.fillRect(0, h * 0.74, w, h * 0.26);

    // 沙滩上的双色小遮阳伞与左侧椰子树剪影
    ctx.fillStyle = '#fbd450';
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.74, 34, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#8b683b';
    ctx.fillRect(w * 0.72 - 3, h * 0.74, 6, 30);

    ctx.strokeStyle = '#996c40';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(46, h);
    ctx.quadraticCurveTo(62, h * 0.65, 86, h * 0.36);
    ctx.stroke();
    ctx.fillStyle = '#6dbd70';
    [
      [-34, -4, -0.3],
      [-22, -22, 0.2],
      [26, -18, -0.2],
      [38, 2, 0.35],
    ].forEach(([dx, dy, rot]) => {
      ctx.save();
      ctx.translate(86 + dx, h * 0.36 + dy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 34, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  });
}

/**
 * 递归释放区域中所有 GPU 资源，保证分区域卸载无内存泄漏
 */
export function disposeObject3D(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse((obj) => {
    if (obj.geometry) {
      geometries.add(obj.geometry);
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || m.userData?.shared) continue;
        materials.add(m);
        for (const key of Object.keys(m)) {
          const val = m[key];
          if (val && val.isTexture && !val.userData?.shared) {
            textures.add(val);
          }
        }
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}

/**
 * 复用 303 同款精雕 3D 奶蛙角色模型（支持自定义主色/肚皮色/腮红色与头顶豌豆芽）
 */
export function createMilkFrogModel({
  x = 0,
  y = 0,
  z = 0,
  yaw = 0,
  scale = 1,
  bodyColor = 0xfbd450,
  bellyColor = 0xeed4a0,
  oliveColor = 0x665526,
  irisColor = 0x8fc47a,
  blushColor = 0xf5aa6c,
  hasSprout = false,
} = {}) {
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = yaw;
  root.scale.setScalar(scale);

  const pivot = new THREE.Group();
  root.add(pivot);

  const bodyMat = createToonMaterial(bodyColor);
  const bellyMat = createToonMaterial(bellyColor);
  const oliveMat = createToonMaterial(oliveColor);
  const irisMat = createToonMaterial(irisColor);
  const pupilMat = createToonMaterial(0x181512);
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = createToonMaterial(blushColor);

  // 1. 梨形丰满下腹 + 上窄下宽无缝连体躯干 + 圆头顶
  const lowerBody = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), bodyMat);
  lowerBody.scale.set(1.02, 1.04, 1.05);
  lowerBody.position.set(0, 0.56, 0);
  lowerBody.castShadow = true;
  addHullOutline(lowerBody, 1.04);

  const upperTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.275, 0.44, 16), bodyMat);
  upperTorso.position.set(0, 0.86, 0);
  upperTorso.castShadow = true;
  addHullOutline(upperTorso, 1.045);

  const headDome = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12), bodyMat);
  headDome.scale.set(1.02, 0.96, 1.06);
  headDome.position.set(0, 1.07, 0);
  headDome.castShadow = true;
  addHullOutline(headDome, 1.045);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), bodyMat);
  snout.scale.set(1.06, 0.46, 1.02);
  snout.position.set(0, 1.025, 0.14);
  const mouthLine = createToonBox(0.095, 0.011, 0.014, 0x523f18, {
    edges: false,
    castShadow: false,
  });
  mouthLine.position.set(0, 1.015, 0.19);
  pivot.add(lowerBody, upperTorso, headDome, snout, mouthLine);

  // 2. 奶油麦色圆鼓鼓肚皮贴片
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.242, 16, 12), bellyMat);
  belly.scale.set(0.94, 1.08, 0.58);
  belly.position.set(0, 0.62, 0.185);
  pivot.add(belly);

  // 3. 标志性豆绿大眼 + 黑瞳 + 高光 + 淡腮红
  [-1, 1].forEach((side) => {
    const eyeG = new THREE.Group();
    eyeG.position.set(side * 0.09, 1.095, 0.118);
    eyeG.rotation.y = side * 0.42;

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), irisMat);
    iris.scale.set(1.0, 1.05, 0.45);
    addHullOutline(iris, 1.08);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), pupilMat);
    pupil.scale.set(1.0, 1.05, 0.45);
    pupil.position.set(0, -0.002, 0.02);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), glintMat);
    glint.position.set(-0.012, 0.014, 0.034);
    eyeG.add(iris, pupil, glint);
    pivot.add(eyeG);

    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), blushMat);
    blush.scale.set(1.2, 0.6, 0.25);
    blush.position.set(side * 0.11, 1.035, 0.125);
    pivot.add(blush);
  });

  // 4. 弯曲捧着肚皮的双臂 + 橄榄棕四指小手
  const makeArm = (side) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.23, 0.78, 0.02);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.16, 6, 8), bodyMat);
    upper.position.set(side * 0.03, -0.1, 0.06);
    upper.rotation.set(-0.45, 0, side * 0.28);
    addHullOutline(upper, 1.07);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 6, 8), bodyMat);
    fore.position.set(-side * 0.02, -0.17, 0.18);
    fore.rotation.set(Math.PI / 2, 0, side * 0.92);
    addHullOutline(fore, 1.07);

    const hand = new THREE.Group();
    hand.position.set(-side * 0.1, -0.17, 0.265);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), oliveMat);
    palm.scale.set(1.15, 0.85, 0.65);
    addHullOutline(palm, 1.08);
    hand.add(palm);

    [-0.028, -0.008, 0.012, 0.03].forEach((fy) => {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.036, 4, 6), oliveMat);
      finger.rotation.z = Math.PI / 2;
      finger.position.set(-side * 0.042, fy, 0.01);
      hand.add(finger);
    });

    armPivot.add(upper, fore, hand);
    return armPivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  pivot.add(leftArm, rightArm);

  // 5. 上粗下细双腿 + 橄榄棕三趾扁鸭蹼脚
  [-1, 1].forEach((side) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.046, 0.34, 12), bodyMat);
    leg.position.set(side * 0.125, 0.21, 0);
    leg.castShadow = true;
    addHullOutline(leg, 1.06);
    pivot.add(leg);

    const footG = new THREE.Group();
    footG.position.set(side * 0.135, 0.03, 0.05);
    footG.rotation.y = side * 0.18;

    const footPad = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), oliveMat);
    footPad.scale.set(1.1, 0.48, 1.45);
    addHullOutline(footPad, 1.08);
    footG.add(footPad);

    [-0.04, 0, 0.04].forEach((tx, idx) => {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), oliveMat);
      toe.scale.set(0.95, 0.72, 1.55);
      toe.position.set(tx, -0.004, 0.088 + (idx === 1 ? 0.014 : 0));
      footG.add(toe);
    });

    pivot.add(footG);
  });

  // 6. 可选：头顶一株嫩绿「豌豆尖」双叶小苗
  let sprout = null;
  if (hasSprout) {
    sprout = new THREE.Group();
    sprout.position.set(0, 1.22, 0);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.016, 0.18, 8),
      createToonMaterial(0x52b046)
    );
    stem.position.y = 0.09;
    const leafMat = createToonMaterial(0x88dc66);
    const leafL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), leafMat);
    leafL.scale.set(1.35, 0.36, 0.85);
    leafL.position.set(-0.075, 0.18, 0);
    leafL.rotation.z = 0.42;
    addHullOutline(leafL, 1.08);
    const leafR = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), leafMat);
    leafR.scale.set(1.35, 0.36, 0.85);
    leafR.position.set(0.075, 0.19, 0);
    leafR.rotation.z = -0.38;
    addHullOutline(leafR, 1.08);
    sprout.add(stem, leafL, leafR);
    pivot.add(sprout);
  }

  return { root, pivot, leftArm, rightArm, sprout };
}
