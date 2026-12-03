import * as THREE from 'three';
import { createToonMaterial, addHullOutline } from '../utils/toonFactory.js';

export const AVATAR_STYLE_CONFIG = {
  hairStyles: [
    { id: 'short', label: '清爽短发' },
    { id: 'medium', label: '中性中长' },
    { id: 'long', label: '温柔长发' },
  ],
  hairColors: [
    { id: 'brown', label: '深咖棕', hex: 0x473a28, css: '#473a28' },
    { id: 'black', label: '曜石黑', hex: 0x26221e, css: '#26221e' },
    { id: 'chestnut', label: '焦糖栗', hex: 0x8d5a34, css: '#8d5a34' },
    { id: 'honey', label: '蜂蜜金', hex: 0xdfb25d, css: '#dfb25d' },
    { id: 'mistBlue', label: '雾霾蓝', hex: 0x5c7ca3, css: '#5c7ca3' },
    { id: 'sakura', label: '樱花粉', hex: 0xd98fa6, css: '#d98fa6' },
  ],
  topColors: [
    { id: 'cream', label: '奶白卫衣', hex: 0xfff7e3, collarHex: 0xead4a2, css: '#fff7e3' },
    { id: 'yellow', label: '奶蛋黄', hex: 0xfbd450, collarHex: 0xfff4c6, css: '#fbd450' },
    { id: 'sage', label: '豆绿薄荷', hex: 0x88c083, collarHex: 0xe6f4df, css: '#88c083' },
    { id: 'babyBlue', label: '宝宝蓝', hex: 0x9fc6eb, collarHex: 0xeaf4ff, css: '#9fc6eb' },
    { id: 'berry', label: '番茄红', hex: 0xe27268, collarHex: 0xffe4dd, css: '#e27268' },
    { id: 'charcoal', label: '炭灰酷黑', hex: 0x444246, collarHex: 0xd9d2c3, css: '#444246' },
  ],
  pantsColors: [
    { id: 'khaki', label: '卡其棕', hex: 0x6c5d3f, css: '#6c5d3f' },
    { id: 'denim', label: '牛仔蓝', hex: 0x4f6e96, css: '#4f6e96' },
    { id: 'oat', label: '燕麦米', hex: 0xdccaa4, css: '#dccaa4' },
    { id: 'olive', label: '橄榄绿', hex: 0x5d7252, css: '#5d7252' },
    { id: 'black', label: '经典黑', hex: 0x33302d, css: '#33302d' },
  ],
  bagColors: [
    { id: 'sage', label: '豆绿包', hex: 0x88b884, css: '#88b884' },
    { id: 'yellow', label: '奶黄包', hex: 0xfbd450, css: '#fbd450' },
    { id: 'caramel', label: '焦糖包', hex: 0xb07c45, css: '#b07c45' },
    { id: 'sky', label: '天空蓝', hex: 0x82b6e6, css: '#82b6e6' },
    { id: 'none', label: '无背包', hex: null, css: 'transparent' },
  ],
  accessories: [
    { id: 'none', label: '无配饰' },
    { id: 'beret', label: '奶油贝雷帽' },
    { id: 'frogCap', label: '奶蛙棒球帽' },
    { id: 'glasses', label: '复古圆眼镜' },
  ],
  presets: [
    {
      id: 'default',
      label: '💛 奶蛙日常',
      style: {
        hairStyle: 'medium',
        hairColor: 'brown',
        topColor: 'cream',
        pantsColor: 'khaki',
        bagColor: 'sage',
        accessory: 'none',
      },
    },
    {
      id: 'naidanWinter',
      label: '🧣 奶蛋冬日',
      style: {
        hairStyle: 'long',
        hairColor: 'chestnut',
        topColor: 'babyBlue',
        pantsColor: 'oat',
        bagColor: 'yellow',
        accessory: 'beret',
      },
    },
    {
      id: 'sportyFrog',
      label: '🏋️ 元气运动',
      style: {
        hairStyle: 'short',
        hairColor: 'black',
        topColor: 'yellow',
        pantsColor: 'denim',
        bagColor: 'sage',
        accessory: 'frogCap',
      },
    },
    {
      id: 'coolCity',
      label: '🕶️ 酷感街拍',
      style: {
        hairStyle: 'medium',
        hairColor: 'mistBlue',
        topColor: 'charcoal',
        pantsColor: 'black',
        bagColor: 'caramel',
        accessory: 'glasses',
      },
    },
  ],
};

/**
 * 3D 卡通主角：简约中性（去性化特征）的普通人类住户，支持衣柜实时换装
 */
export class PlayerAvatar {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'PlayerAvatar';
    this.walkPhase = 0;
    this.isResting = false;
    this.celebrateTimer = 0;

    this.appearance = {
      hairStyle: 'medium',
      hairColor: 'brown',
      topColor: 'cream',
      pantsColor: 'khaki',
      bagColor: 'sage',
      accessory: 'none',
    };

    this.hairStyleGroups = {};
    this.accessoryGroups = {};
    this.handPropGroups = {};
    this.haloGroup = null;
    this.balloonPivot = null;
    this.speedAuraRing = null;
    this.vendingState = {
      handProp: 'none', // 'none' | 'boba_tea' | 'lollipop' | 'frog_balloon'
      halo: false,
      speedAura: false,
      scaleTarget: 1.0,
    };
    this.propAnimTime = 0;

    this._buildMesh();
    this._buildVendingProps();
    this.applyAppearance(this.appearance, false);
    this.applyVendingState(this.vendingState, false);
  }

  _buildMesh() {
    this.bodyPivot = new THREE.Group();
    this.group.add(this.bodyPivot);

    // 脚底卡通投影圆环
    const shadowGeo = new THREE.CircleGeometry(0.35, 20);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x46381c,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    this.group.add(shadow);

    // 双腿（简约宽松直筒裤 + 休闲圆头鞋）
    const legGeo = new THREE.CapsuleGeometry(0.082, 0.24, 6, 10);
    this.pantsMat = createToonMaterial(0x6c5d3f);
    const shoeGeo = new THREE.SphereGeometry(0.1, 10, 8);
    const shoeMat = createToonMaterial(0xf2e2bc);

    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.125, 0.44, 0);
    const leftLegMesh = new THREE.Mesh(legGeo, this.pantsMat);
    leftLegMesh.position.y = -0.19;
    leftLegMesh.castShadow = true;
    addHullOutline(leftLegMesh, 1.07);
    const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
    leftShoe.scale.set(0.95, 0.68, 1.32);
    leftShoe.position.set(0, -0.36, 0.04);
    addHullOutline(leftShoe, 1.07);
    this.leftLeg.add(leftLegMesh, leftShoe);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.125, 0.44, 0);
    const rightLegMesh = new THREE.Mesh(legGeo, this.pantsMat);
    rightLegMesh.position.y = -0.19;
    rightLegMesh.castShadow = true;
    addHullOutline(rightLegMesh, 1.07);
    const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rightShoe.scale.set(0.95, 0.68, 1.32);
    rightShoe.position.set(0, -0.36, 0.04);
    addHullOutline(rightShoe, 1.07);
    this.rightLeg.add(rightLegMesh, rightShoe);

    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // 上身（简约中性落肩卫衣，线条柔和中性）
    const torsoGeo = new THREE.CapsuleGeometry(0.22, 0.3, 8, 14);
    this.topMat = createToonMaterial(0xfff7e3);
    const torso = new THREE.Mesh(torsoGeo, this.topMat);
    torso.position.y = 0.74;
    torso.castShadow = true;
    addHullOutline(torso, 1.055);
    this.bodyPivot.add(torso);

    // 简约小圆领滚边
    this.collarMat = createToonMaterial(0xead4a2);
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.028, 8, 16),
      this.collarMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.99;
    this.bodyPivot.add(collar);

    // 简约中性帆布双肩包（背影清晰耐看，支持换色或隐藏）
    const bagGeo = new THREE.BoxGeometry(0.28, 0.32, 0.14);
    this.bagMat = createToonMaterial(0x88b884);
    this.bagMesh = new THREE.Mesh(bagGeo, this.bagMat);
    this.bagMesh.position.set(0, 0.76, -0.22);
    this.bagMesh.castShadow = true;
    addHullOutline(this.bagMesh, 1.06);
    this.bodyPivot.add(this.bagMesh);

    // 双手（自然肤色）
    const armGeo = new THREE.CapsuleGeometry(0.068, 0.23, 6, 10);
    const handGeo = new THREE.SphereGeometry(0.072, 10, 8);
    const skinMat = createToonMaterial(0xffe1c2);

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.27, 0.9, 0);
    const lArmMesh = new THREE.Mesh(armGeo, this.topMat);
    lArmMesh.position.y = -0.15;
    lArmMesh.castShadow = true;
    addHullOutline(lArmMesh, 1.07);
    const lHand = new THREE.Mesh(handGeo, skinMat);
    lHand.position.y = -0.31;
    addHullOutline(lHand, 1.07);
    this.leftArm.add(lArmMesh, lHand);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.27, 0.9, 0);
    const rArmMesh = new THREE.Mesh(armGeo, this.topMat);
    rArmMesh.position.y = -0.15;
    rArmMesh.castShadow = true;
    addHullOutline(rArmMesh, 1.07);
    const rHand = new THREE.Mesh(handGeo, skinMat);
    rHand.position.y = -0.31;
    addHullOutline(rHand, 1.07);
    this.rightArm.add(rArmMesh, rHand);

    this.bodyPivot.add(this.leftArm, this.rightArm);

    // 脖子（自然衔接头部与衣领）
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.095, 0.16, 12),
      skinMat
    );
    neck.position.set(0, 1.02, 0);
    this.bodyPivot.add(neck);

    // 头部（清爽圆润卡通人头 + 自然包覆中性短发）
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.28, 0);
    this.bodyPivot.add(this.headGroup);

    const headGeo = new THREE.SphereGeometry(0.265, 22, 18);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.scale.set(1.0, 0.96, 0.98);
    head.castShadow = true;
    addHullOutline(head, 1.045);
    this.headGroup.add(head);

    // 小耳朵（贴合两侧）
    const earGeo = new THREE.SphereGeometry(0.05, 10, 8);
    [-0.258, 0.258].forEach((ex) => {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.scale.set(0.68, 0.95, 0.78);
      ear.position.set(ex, -0.02, -0.01);
      addHullOutline(ear, 1.08);
      this.headGroup.add(ear);
    });

    // 可切换发色材质（所有发型共用）
    this.hairMat = createToonMaterial(0x473a28);
    const hairMat = this.hairMat;

    // 共享主发冠（蓬松圆润包覆头顶与后上方，不遮挡面部）
    const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 18), hairMat);
    hairCrown.scale.set(1.06, 0.99, 1.04);
    hairCrown.position.set(0, 0.056, -0.05);
    hairCrown.castShadow = true;
    addHullOutline(hairCrown, 1.04);
    this.headGroup.add(hairCrown);

    // 共享自然微蓬松中性碎刘海
    const fringePieces = [
      { x: -0.142, y: 0.135, z: 0.168, sx: 0.088, sy: 0.072, sz: 0.064, ry: -0.45, rz: 0.26 },
      { x: -0.052, y: 0.158, z: 0.204, sx: 0.086, sy: 0.062, sz: 0.064, ry: -0.14, rz: 0.12 },
      { x: 0.052, y: 0.158, z: 0.204, sx: 0.086, sy: 0.062, sz: 0.064, ry: 0.14, rz: -0.12 },
      { x: 0.142, y: 0.135, z: 0.168, sx: 0.088, sy: 0.072, sz: 0.064, ry: 0.45, rz: -0.26 },
    ];
    const fringeGeo = new THREE.SphereGeometry(1, 12, 10);
    fringePieces.forEach((f) => {
      const tuft = new THREE.Mesh(fringeGeo, hairMat);
      tuft.scale.set(f.sx, f.sy, f.sz);
      tuft.position.set(f.x, f.y, f.z);
      tuft.rotation.set(0.24, f.ry, f.rz);
      this.headGroup.add(tuft);
    });

    // 发型 1：清爽短发 (short)
    const shortHairGroup = new THREE.Group();
    const shortBackFill = new THREE.Mesh(new THREE.SphereGeometry(0.242, 16, 12), hairMat);
    shortBackFill.scale.set(1.04, 0.82, 0.74);
    shortBackFill.position.set(0, -0.02, -0.1);
    shortBackFill.castShadow = true;
    addHullOutline(shortBackFill, 1.045);
    shortHairGroup.add(shortBackFill);
    const shortSideGeo = new THREE.CapsuleGeometry(0.044, 0.11, 6, 8);
    [-1, 1].forEach((dir) => {
      const side = new THREE.Mesh(shortSideGeo, hairMat);
      side.position.set(dir * 0.242, 0.02, 0.04);
      side.rotation.z = dir * -0.08;
      shortHairGroup.add(side);
    });
    this.headGroup.add(shortHairGroup);
    this.hairStyleGroups.short = shortHairGroup;

    // 发型 2：默认中性及颈中长发 (medium)
    const mediumHairGroup = new THREE.Group();
    const backLockGeo = new THREE.CapsuleGeometry(0.072, 0.23, 6, 10);
    const backLockAngles = [-1.45, -0.95, -0.45, 0, 0.45, 0.95, 1.45];
    backLockAngles.forEach((ang, idx) => {
      const lock = new THREE.Mesh(backLockGeo, hairMat);
      const radius = 0.228;
      const lx = Math.sin(ang) * radius;
      const lz = -Math.cos(ang) * radius - 0.025;
      const ly = -0.115 - (1 - Math.abs(ang) / 1.55) * 0.045;
      lock.position.set(lx, ly, lz);
      lock.rotation.x = -0.14 * Math.cos(ang);
      lock.rotation.z = Math.sin(ang) * 0.14;
      lock.castShadow = true;
      if (idx % 2 === 0) addHullOutline(lock, 1.055);
      mediumHairGroup.add(lock);
    });
    const hairBackFill = new THREE.Mesh(new THREE.SphereGeometry(0.248, 18, 14), hairMat);
    hairBackFill.scale.set(1.06, 0.96, 0.78);
    hairBackFill.position.set(0, -0.075, -0.11);
    hairBackFill.castShadow = true;
    addHullOutline(hairBackFill, 1.045);
    mediumHairGroup.add(hairBackFill);
    const sideMainGeo = new THREE.CapsuleGeometry(0.054, 0.23, 6, 10);
    const sideInnerGeo = new THREE.CapsuleGeometry(0.042, 0.17, 6, 10);
    [-1, 1].forEach((dir) => {
      const outerSide = new THREE.Mesh(sideMainGeo, hairMat);
      outerSide.position.set(dir * 0.246, -0.048, 0.032);
      outerSide.rotation.z = dir * -0.07;
      outerSide.rotation.x = 0.06;
      outerSide.castShadow = true;
      addHullOutline(outerSide, 1.06);
      mediumHairGroup.add(outerSide);

      const innerSide = new THREE.Mesh(sideInnerGeo, hairMat);
      innerSide.position.set(dir * 0.222, -0.015, 0.105);
      innerSide.rotation.z = dir * -0.12;
      innerSide.rotation.x = 0.09;
      mediumHairGroup.add(innerSide);
    });
    this.headGroup.add(mediumHairGroup);
    this.hairStyleGroups.medium = mediumHairGroup;

    // 发型 3：温柔披肩长发 (long)
    const longHairGroup = new THREE.Group();
    const longLockGeo = new THREE.CapsuleGeometry(0.074, 0.42, 6, 10);
    backLockAngles.forEach((ang, idx) => {
      const lock = new THREE.Mesh(longLockGeo, hairMat);
      const radius = 0.232;
      const lx = Math.sin(ang) * radius;
      const lz = -Math.cos(ang) * radius - 0.03;
      const ly = -0.215 - (1 - Math.abs(ang) / 1.55) * 0.05;
      lock.position.set(lx, ly, lz);
      lock.rotation.x = -0.16 * Math.cos(ang);
      lock.rotation.z = Math.sin(ang) * 0.1;
      lock.castShadow = true;
      if (idx % 2 === 0) addHullOutline(lock, 1.05);
      longHairGroup.add(lock);
    });
    const longBackFill = new THREE.Mesh(new THREE.SphereGeometry(0.252, 18, 14), hairMat);
    longBackFill.scale.set(1.06, 1.24, 0.78);
    longBackFill.position.set(0, -0.145, -0.115);
    longBackFill.castShadow = true;
    addHullOutline(longBackFill, 1.045);
    longHairGroup.add(longBackFill);
    const longSideGeo = new THREE.CapsuleGeometry(0.056, 0.38, 6, 10);
    [-1, 1].forEach((dir) => {
      const outerSide = new THREE.Mesh(longSideGeo, hairMat);
      outerSide.position.set(dir * 0.248, -0.125, 0.035);
      outerSide.rotation.z = dir * -0.05;
      outerSide.rotation.x = 0.05;
      outerSide.castShadow = true;
      addHullOutline(outerSide, 1.055);
      longHairGroup.add(outerSide);

      const innerSide = new THREE.Mesh(sideInnerGeo, hairMat);
      innerSide.position.set(dir * 0.222, -0.02, 0.105);
      innerSide.rotation.z = dir * -0.12;
      innerSide.rotation.x = 0.09;
      longHairGroup.add(innerSide);
    });
    this.headGroup.add(longHairGroup);
    this.hairStyleGroups.long = longHairGroup;

    // 头部配饰：奶油贝雷帽 (beret)
    const beretGroup = new THREE.Group();
    const beretDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.295, 18, 14),
      createToonMaterial(0xfff3d4)
    );
    beretDome.scale.set(1.12, 0.44, 1.12);
    beretDome.position.set(0.03, 0.27, -0.03);
    beretDome.rotation.z = -0.16;
    beretDome.rotation.x = -0.08;
    addHullOutline(beretDome, 1.05);
    const beretPom = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 10, 8),
      createToonMaterial(0x9fc6eb)
    );
    beretPom.position.set(0.08, 0.39, -0.05);
    addHullOutline(beretPom, 1.08);
    beretGroup.add(beretDome, beretPom);
    this.headGroup.add(beretGroup);
    this.accessoryGroups.beret = beretGroup;

    // 头部配饰：奶蛙元气棒球帽 (frogCap)
    const capGroup = new THREE.Group();
    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.292, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      createToonMaterial(0xfbd450)
    );
    capCrown.position.set(0, 0.095, -0.02);
    addHullOutline(capCrown, 1.045);
    const capVisor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.28, 0.035, 16, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
      createToonMaterial(0x88c083)
    );
    capVisor.position.set(0, 0.165, 0.155);
    capVisor.rotation.x = 0.18;
    addHullOutline(capVisor, 1.05);
    const capBtn = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 8, 8),
      createToonMaterial(0x88c083)
    );
    capBtn.position.set(0, 0.385, -0.02);
    capGroup.add(capCrown, capVisor, capBtn);
    this.headGroup.add(capGroup);
    this.accessoryGroups.frogCap = capGroup;

    // 头部配饰：复古圆框眼镜 (glasses)
    const glassesGroup = new THREE.Group();
    const frameMat = createToonMaterial(0x524124);
    const lensMat = new THREE.MeshBasicMaterial({
      color: 0xdcf4ff,
      transparent: true,
      opacity: 0.28,
    });
    [-0.088, 0.088].forEach((gx) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.0085, 8, 18), frameMat);
      rim.position.set(gx, -0.004, 0.27);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), lensMat);
      lens.position.set(gx, -0.004, 0.268);
      glassesGroup.add(rim, lens);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.012, 0.012), frameMat);
    bridge.position.set(0, -0.002, 0.27);
    glassesGroup.add(bridge);
    this.headGroup.add(glassesGroup);
    this.accessoryGroups.glasses = glassesGroup;

    // 清爽中性五官（精准贴合面部曲面）
    const eyeMat = createToonMaterial(0x282118);
    const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeGeo = new THREE.SphereGeometry(1, 12, 10);
    const browGeo = new THREE.CapsuleGeometry(0.008, 0.036, 4, 8);
    const cheekMat = createToonMaterial(0xf8b29b);

    [-1, 1].forEach((dir) => {
      // 椭圆豆豆眼
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.scale.set(0.028, 0.036, 0.016);
      eye.position.set(dir * 0.088, -0.006, 0.24);
      eye.rotation.y = dir * 0.32;
      this.headGroup.add(eye);

      // 眼内微高光点
      const sparkle = new THREE.Mesh(eyeGeo, sparkleMat);
      sparkle.scale.setScalar(0.0085);
      sparkle.position.set(dir * 0.088 - 0.008, 0.007, 0.254);
      this.headGroup.add(sparkle);

      // 柔和中性眉毛
      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.rotation.z = Math.PI / 2 - dir * 0.08;
      brow.rotation.y = dir * 0.32;
      brow.position.set(dir * 0.088, 0.056, 0.238);
      this.headGroup.add(brow);

      // 极淡暖色颊晕
      const cheek = new THREE.Mesh(eyeGeo, cheekMat);
      cheek.scale.set(0.036, 0.02, 0.008);
      cheek.position.set(dir * 0.145, -0.056, 0.208);
      cheek.rotation.y = dir * 0.56;
      this.headGroup.add(cheek);
    });

    // 小巧立体鼻尖
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), createToonMaterial(0xf7cda8));
    nose.scale.set(1.0, 0.85, 1.0);
    nose.position.set(0, -0.04, 0.258);
    this.headGroup.add(nose);

    // 柔和中性微笑小嘴
    const mouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.0075, 6, 14, Math.PI * 0.72),
      createToonMaterial(0x7c533c)
    );
    mouth.position.set(0, -0.072, 0.237);
    mouth.rotation.z = Math.PI + Math.PI * 0.14;
    mouth.rotation.x = 0.28;
    this.headGroup.add(mouth);
  }

  /**
   * 贩卖机金币可购 3D 随身道具与特效（波霸奶茶 / 彩虹棒棒糖 / 奶蛙气球 / 星光环 / 加速光圈）
   */
  _buildVendingProps() {
    // 1. 🧋 奶蛙波霸奶茶（右手持）
    const bobaGroup = new THREE.Group();
    bobaGroup.position.set(0.02, -0.32, 0.1);
    bobaGroup.rotation.x = 0.35;
    const cupBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.052, 0.16, 14),
      createToonMaterial(0xffe194)
    );
    addHullOutline(cupBody, 1.08);
    const teaTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.028, 14),
      createToonMaterial(0xfffdf5)
    );
    teaTop.position.y = 0.088;
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.14, 8),
      createToonMaterial(0x78c87e)
    );
    straw.position.set(0.01, 0.135, 0);
    straw.rotation.z = -0.15;
    const bobaGeo = new THREE.SphereGeometry(0.013, 6, 6);
    const bobaMat = createToonMaterial(0x3a2b1c);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const pearl = new THREE.Mesh(bobaGeo, bobaMat);
      pearl.position.set(Math.cos(a) * 0.036, -0.052, Math.sin(a) * 0.036);
      bobaGroup.add(pearl);
    }
    bobaGroup.add(cupBody, teaTop, straw);
    this.rightArm.add(bobaGroup);
    this.handPropGroups.boba_tea = bobaGroup;

    // 2. 🍭 巨型彩虹棒棒糖（右手持）
    const lolliGroup = new THREE.Group();
    lolliGroup.position.set(0.03, -0.3, 0.1);
    lolliGroup.rotation.x = 0.42;
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8),
      createToonMaterial(0xfffdf5)
    );
    stick.position.y = 0.14;
    const candyOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.044, 18),
      createToonMaterial(0xff8fab)
    );
    candyOuter.rotation.x = Math.PI / 2;
    candyOuter.position.y = 0.36;
    addHullOutline(candyOuter, 1.07);
    const candyMid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.088, 0.05, 16),
      createToonMaterial(0xfbd450)
    );
    candyMid.rotation.x = Math.PI / 2;
    candyMid.position.y = 0.36;
    const candyCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.056, 14),
      createToonMaterial(0x7fd8ff)
    );
    candyCore.rotation.x = Math.PI / 2;
    candyCore.position.y = 0.36;
    lolliGroup.add(stick, candyOuter, candyMid, candyCore);
    this.rightArm.add(lolliGroup);
    this.handPropGroups.lollipop = lolliGroup;

    // 3. 🎈 奶蛙悬浮氦气球（系于左手上方，柔和摇曳）
    const balloonGroup = new THREE.Group();
    balloonGroup.position.set(-0.04, -0.3, 0.06);
    const stringMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.88, 6),
      createToonMaterial(0xfff8e6)
    );
    stringMesh.position.y = 0.44;
    const balloonPivot = new THREE.Group();
    balloonPivot.position.set(0, 0.96, 0);
    const bBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 16, 14),
      createToonMaterial(0xfbd450, { emissive: 0xf5b83d, emissiveIntensity: 0.18 })
    );
    bBody.scale.set(1.04, 1.12, 0.98);
    addHullOutline(bBody, 1.06);
    const bKnot = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.045, 8),
      createToonMaterial(0xf5b83d)
    );
    bKnot.position.y = -0.19;
    const bEyeMat = createToonMaterial(0x78c87e);
    const bPupilMat = createToonMaterial(0x282118);
    [-0.06, 0.06].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), bEyeMat);
      eye.position.set(ex, 0.06, 0.145);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), bPupilMat);
      pupil.position.set(ex, 0.06, 0.176);
      balloonPivot.add(eye, pupil);
    });
    balloonPivot.add(bBody, bKnot);
    balloonGroup.add(stringMesh, balloonPivot);
    this.leftArm.add(balloonGroup);
    this.balloonPivot = balloonPivot;
    this.handPropGroups.frog_balloon = balloonGroup;

    // 4. ✨ 奶蛙幸运星光环（头顶旋转星环）
    this.haloGroup = new THREE.Group();
    this.haloGroup.position.set(0, 0.47, 0);
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.022, 8, 24),
      createToonMaterial(0xffe066, { emissive: 0xffb830, emissiveIntensity: 0.72 })
    );
    haloRing.rotation.x = Math.PI / 2;
    this.haloGroup.add(haloRing);
    const starGeo = new THREE.OctahedronGeometry(0.044, 0);
    const starMat = createToonMaterial(0xfff5a8, { emissive: 0xffd24c, emissiveIntensity: 0.9 });
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      const star = new THREE.Mesh(starGeo, starMat);
      star.position.set(Math.cos(a) * 0.27, 0.02, Math.sin(a) * 0.27);
      this.haloGroup.add(star);
    }
    this.headGroup.add(this.haloGroup);

    // 5. ⚡ 闪电气泡苏打脚底加速光圈
    this.speedAuraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.024, 8, 24),
      createToonMaterial(0x5ce8ff, { emissive: 0x3ad6ff, emissiveIntensity: 0.85 })
    );
    this.speedAuraRing.rotation.x = Math.PI / 2;
    this.speedAuraRing.position.y = 0.07;
    this.group.add(this.speedAuraRing);
  }

  applyVendingState(partial, celebrate = false) {
    if (partial) {
      Object.assign(this.vendingState, partial);
    }
    Object.keys(this.handPropGroups).forEach((key) => {
      this.handPropGroups[key].visible = key === this.vendingState.handProp;
    });
    if (this.haloGroup) {
      this.haloGroup.visible = Boolean(this.vendingState.halo);
    }
    if (this.speedAuraRing) {
      this.speedAuraRing.visible = Boolean(this.vendingState.speedAura);
    }
    if (celebrate) {
      this.celebrateTimer = 0.55;
    }
  }

  setVisible(visible) {
    this.group.visible = visible;
  }

  getAppearance() {
    return Object.assign({}, this.appearance);
  }

  applyAppearance(partial, celebrate = true) {
    if (!partial) return;
    Object.assign(this.appearance, partial);

    // 1. 切换发型
    Object.keys(this.hairStyleGroups).forEach((key) => {
      this.hairStyleGroups[key].visible = key === this.appearance.hairStyle;
    });

    // 2. 切换发色
    const hairOpt =
      AVATAR_STYLE_CONFIG.hairColors.find((c) => c.id === this.appearance.hairColor) ||
      AVATAR_STYLE_CONFIG.hairColors[0];
    if (this.hairMat && hairOpt) {
      this.hairMat.color.setHex(hairOpt.hex);
    }

    // 3. 切换上衣颜色与领口滚边
    const topOpt =
      AVATAR_STYLE_CONFIG.topColors.find((c) => c.id === this.appearance.topColor) ||
      AVATAR_STYLE_CONFIG.topColors[0];
    if (this.topMat && topOpt) {
      this.topMat.color.setHex(topOpt.hex);
    }
    if (this.collarMat && topOpt) {
      this.collarMat.color.setHex(topOpt.collarHex);
    }

    // 4. 切换下装颜色
    const pantsOpt =
      AVATAR_STYLE_CONFIG.pantsColors.find((c) => c.id === this.appearance.pantsColor) ||
      AVATAR_STYLE_CONFIG.pantsColors[0];
    if (this.pantsMat && pantsOpt) {
      this.pantsMat.color.setHex(pantsOpt.hex);
    }

    // 5. 切换双肩包颜色或隐藏
    const bagOpt =
      AVATAR_STYLE_CONFIG.bagColors.find((c) => c.id === this.appearance.bagColor) ||
      AVATAR_STYLE_CONFIG.bagColors[0];
    if (this.bagMesh) {
      if (bagOpt && bagOpt.hex !== null) {
        this.bagMesh.visible = true;
        this.bagMat.color.setHex(bagOpt.hex);
      } else {
        this.bagMesh.visible = false;
      }
    }

    // 6. 切换头饰 / 眼镜
    Object.keys(this.accessoryGroups).forEach((key) => {
      this.accessoryGroups[key].visible = key === this.appearance.accessory;
    });

    if (celebrate) {
      this.celebrateTimer = 0.55;
    }
  }

  update(dt, speedRatio) {
    this.propAnimTime += dt;

    // 变身药水体型平滑缩放过渡
    const targetScale = this.vendingState.scaleTarget || 1.0;
    const curScale = this.group.scale.x || 1.0;
    if (Math.abs(targetScale - curScale) > 0.003) {
      const nextScale = curScale + (targetScale - curScale) * Math.min(1, dt * 7);
      this.group.scale.setScalar(nextScale);
    }

    // 随身光环 / 气球 / 加速光圈动态效果
    if (this.haloGroup && this.haloGroup.visible) {
      this.haloGroup.rotation.y = this.propAnimTime * 1.9;
      this.haloGroup.position.y = 0.47 + Math.sin(this.propAnimTime * 3.2) * 0.035;
    }
    if (this.balloonPivot && this.handPropGroups.frog_balloon && this.handPropGroups.frog_balloon.visible) {
      this.balloonPivot.position.y = 0.96 + Math.sin(this.propAnimTime * 2.8) * 0.05;
      this.balloonPivot.rotation.z = Math.sin(this.propAnimTime * 2.1) * 0.12;
      this.balloonPivot.rotation.y = Math.sin(this.propAnimTime * 1.4) * 0.25;
    }
    if (this.speedAuraRing && this.speedAuraRing.visible) {
      this.speedAuraRing.rotation.z = this.propAnimTime * 4.5;
      const pulse = 1 + Math.sin(this.propAnimTime * 6.5) * 0.08;
      this.speedAuraRing.scale.set(pulse, pulse, 1);
    }

    if (this.celebrateTimer > 0) {
      this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
      const t = 1 - this.celebrateTimer / 0.55;
      const hop = Math.sin(t * Math.PI) * 0.16;
      this.bodyPivot.position.y = hop;
      this.leftArm.rotation.x = -Math.sin(t * Math.PI) * 0.55;
      this.rightArm.rotation.x = -Math.sin(t * Math.PI) * 0.55;
      this.headGroup.rotation.z = Math.sin(t * Math.PI * 2) * 0.08;
      return;
    }

    if (this.isResting) {
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
      this.leftArm.rotation.x = -0.25;
      this.rightArm.rotation.x = -0.25;
      this.bodyPivot.position.y = 0;
      return;
    }

    if (speedRatio > 0.05) {
      this.walkPhase += dt * (7.5 + speedRatio * 4.5);
      const swing = Math.sin(this.walkPhase) * 0.62 * Math.min(speedRatio, 1.3);
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.85;
      this.rightArm.rotation.x = swing * 0.85;
      this.bodyPivot.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.07;
      this.headGroup.rotation.z = Math.sin(this.walkPhase) * 0.04;
    } else {
      this.walkPhase += dt * 2.2;
      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
      this.leftArm.rotation.x *= 0.82;
      this.rightArm.rotation.x *= 0.82;
      this.bodyPivot.position.y = Math.sin(this.walkPhase) * 0.014;
      this.headGroup.rotation.z = Math.sin(this.walkPhase * 0.7) * 0.015;
    }
  }
}
