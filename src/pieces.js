/* =====================================================
   PREMIUM 3D GAME PIECES 1-18 (THREE.JS)
   Integrated from user's detailed models:
   1. Classic Spire        7. Mystic Book       13. Treasure Chest
   2. Royal Crown          8. Time Hourglass    14. Knight Helmet
   3. Cyber Rocket         9. Dragon Egg        15. Wizard Hat
   4. Floating Gem        10. Energy Core       16. Crystal Obelisk
   5. Castle Rook         11. Star Beacon       17. Tech Cube
   6. Minecraft Totem     12. Magic Potion      18. Forest Tree
===================================================== */
(function (global) {
  'use strict';

  const THREE = global.THREE;

  function mixColorHex(hexA, hexB, factor) {
    const c = new THREE.Color(hexA);
    c.lerp(new THREE.Color(hexB), factor);
    return c;
  }

  function material(color, extra) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.32,
      metalness: 0.3,
      ...(extra || {}),
    });
  }

  function glowMat(color, intensity) {
    return material(color, {
      emissive: color,
      emissiveIntensity: intensity !== undefined ? intensity : 1.15,
      metalness: 0.25,
    });
  }

  function add(g, geo, mat, x, y, z) {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x || 0, y || 0, z || 0);
    o.castShadow = true;
    o.receiveShadow = true;
    g.add(o);
    return o;
  }

  function B(g, x, y, z, w, h, d, m) {
    return add(g, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  }

  function C(g, x, y, z, rt, rb, h, m, s) {
    return add(g, new THREE.CylinderGeometry(rt, rb, h, s || 24), m, x, y, z);
  }

  function S(g, x, y, z, r, m, detail) {
    const d = detail || 20;
    return add(g, new THREE.SphereGeometry(r, d, d), m, x, y, z);
  }

  function K(g, x, y, z, r, h, m, s) {
    return add(g, new THREE.ConeGeometry(r, h, s || 12), m, x, y, z);
  }

  function T(g, x, y, z, r, t, m) {
    const o = add(g, new THREE.TorusGeometry(r, t, 12, 40), m, x, y, z);
    o.rotation.x = Math.PI / 2;
    return o;
  }

  function octa(g, x, y, z, r, m) {
    return add(g, new THREE.OctahedronGeometry(r, 0), m, x, y, z);
  }

  // Premium pedestal with glowing ring, torus collar, 8 golden studs, and Pawn #2 marker ring
  function addBase(g, playerColor, isSecondPawn) {
    const dark = material(0x20283c);
    const gold = material(0xffc52e, { metalness: 0.8, roughness: 0.2 });
    const light = glowMat(playerColor, 0.75);

    C(g, 0, 0.12, 0, 0.90, 0.95, 0.24, dark, 48);
    C(g, 0, 0.27, 0, 0.82, 0.82, 0.08, light, 48);
    C(g, 0, 0.34, 0, 0.75, 0.75, 0.08, dark, 48);
    T(g, 0, 0.32, 0, 0.75, 0.025, light);

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      S(g, Math.cos(a) * 0.68, 0.39, Math.sin(a) * 0.68, 0.035, gold, 8);
    }

    if (isSecondPawn) {
      const pipMat = material(mixColorHex(playerColor, '#ffffff', 0.45), {
        emissive: playerColor,
        emissiveIntensity: 0.45,
        metalness: 0.55,
      });
      T(g, 0, 0.08, 0, 0.94, 0.052, pipMat);
    }
  }

  // 1. CLASSIC SPIRE
  function createSpire(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const primary = material(playerColor, { roughness: 0.26, metalness: 0.24 });
    const light = material(mixColorHex(playerColor, '#ffffff', 0.34), { roughness: 0.24 });
    const cyan = glowMat(0x18eaff, 1.15);

    addBase(g, playerColor, isSecondPawn);
    C(g, 0, 0.85, 0, 0.42, 0.48, 0.95, primary, 8);
    C(g, 0, 1.42, 0, 0.53, 0.53, 0.18, light, 8);
    C(g, 0, 1.78, 0, 0.28, 0.38, 0.62, primary, 8);
    K(g, 0, 2.42, 0, 0.34, 0.72, light, 8);
    B(g, 0, 0.9, 0.43, 0.12, 0.35, 0.04, cyan);
    return g;
  }

  // 2. ROYAL CROWN
  function createCrown(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const crownBody = material(mixColorHex(playerColor, '#ffc629', 0.48), {
      metalness: 0.75,
      roughness: 0.2,
    });
    const crownDark = material(mixColorHex(playerColor, '#9e641b', 0.48), {
      metalness: 0.7,
      roughness: 0.28,
    });
    const jewel = glowMat(playerColor, 0.5);

    addBase(g, playerColor, isSecondPawn);
    C(g, 0, 0.72, 0, 0.55, 0.58, 0.18, crownDark, 32);
    C(g, 0, 1.05, 0, 0.56, 0.48, 0.48, crownBody, 32);

    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const x = Math.cos(angle) * 0.48;
      const z = Math.sin(angle) * 0.4;
      K(g, x, 1.48 + (i % 2) * 0.12, z, 0.12, 0.42, crownBody, 8);
      S(g, x, 1.7 + (i % 2) * 0.12, z, 0.075, jewel);
    }

    S(g, 0, 1.12, 0.47, 0.14, jewel);
    return g;
  }

  // 3. CYBER ROCKET
  function createRocket(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const white = material(0xf4f0ff, { roughness: 0.22 });
    const accent = material(playerColor, { roughness: 0.25, metalness: 0.28 });
    const trim = material(mixColorHex(playerColor, '#126bdb', 0.35), { roughness: 0.25 });
    const cyan = glowMat(0x18eaff, 1.15);

    addBase(g, playerColor, isSecondPawn);
    C(g, 0, 1.45, 0, 0.3, 0.3, 1.25, white, 24);
    K(g, 0, 2.35, 0, 0.3, 0.55, accent, 24);
    S(g, 0, 1.72, 0.285, 0.15, trim);

    const leftFin = B(g, -0.34, 1.05, 0, 0.18, 0.55, 0.16, accent);
    leftFin.rotation.z = -0.28;

    const rightFin = B(g, 0.34, 1.05, 0, 0.18, 0.55, 0.16, accent);
    rightFin.rotation.z = 0.28;

    C(g, 0, 0.77, 0, 0.18, 0.22, 0.22, trim, 16);

    const flame = K(g, 0, 0.47, 0, 0.18, 0.48, cyan, 16);
    flame.rotation.z = Math.PI;
    return g;
  }

  // 4. FLOATING GEM
  function createGem(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const gemMat = glowMat(playerColor, 0.55);
    gemMat.roughness = 0.12;
    const innerMat = glowMat(mixColorHex(playerColor, '#ffffff', 0.6), 0.95);

    addBase(g, playerColor, isSecondPawn);

    const gem = octa(g, 0, 1.55, 0, 0.62, gemMat);
    gem.scale.set(1, 1.35, 0.82);

    const inner = octa(g, -0.16, 1.72, 0.34, 0.24, innerMat);
    inner.scale.set(0.55, 0.8, 0.4);
    return g;
  }

  // 5. CASTLE ROOK
  function createRook(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const stone = material(mixColorHex(playerColor, '#cbd5e1', 0.48), { roughness: 0.38 });
    const darkStone = material(mixColorHex(playerColor, '#334155', 0.45), { roughness: 0.42 });
    const windowMat = glowMat(0xff741e, 1.0);

    addBase(g, playerColor, isSecondPawn);
    B(g, 0, 0.78, 0, 0.9, 0.62, 0.9, stone);
    B(g, 0, 1.43, 0, 0.62, 0.78, 0.62, darkStone);
    B(g, 0, 1.88, 0, 0.92, 0.22, 0.92, stone);

    for (let i = -1; i <= 1; i++) {
      B(g, i * 0.3, 2.12, 0, 0.18, 0.28, 0.92, stone);
      B(g, 0, 2.12, i * 0.3, 0.92, 0.28, 0.18, stone);
    }

    B(g, 0.18, 1.28, 0.316, 0.12, 0.22, 0.035, windowMat);
    B(g, -0.18, 1.28, 0.316, 0.12, 0.22, 0.035, windowMat);
    return g;
  }

  // 6. MINECRAFT DESIGNER TOTEM
  function createTotem(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const ivory = material(0xe0e7f2);
    const white = material(0xf4f0ff);
    const primary = material(playerColor, { roughness: 0.3 });
    const cyan = glowMat(0x18eaff, 1.15);
    const dark = material(0x20283c);

    addBase(g, playerColor, isSecondPawn);

    B(g, -0.22, 0.57, 0, 0.34, 0.42, 0.42, ivory);
    B(g, 0.22, 0.57, 0, 0.34, 0.42, 0.42, ivory);
    B(g, 0, 0.87, 0, 0.48, 0.22, 0.42, primary);

    B(g, 0, 1.22, 0, 0.78, 0.58, 0.48, white);
    B(g, 0, 1.22, 0.251, 0.28, 0.3, 0.035, dark);
    B(g, 0, 1.22, 0.275, 0.16, 0.19, 0.025, cyan);

    B(g, -0.57, 1.26, 0, 0.34, 0.42, 0.42, ivory);
    B(g, 0.57, 1.26, 0, 0.34, 0.42, 0.42, ivory);
    B(g, -0.57, 1.0, 0, 0.3, 0.16, 0.34, primary);
    B(g, 0.57, 1.0, 0, 0.3, 0.16, 0.34, primary);

    B(g, 0, 1.66, 0, 0.32, 0.2, 0.32, primary);
    B(g, 0, 2.05, 0, 0.78, 0.62, 0.62, ivory);
    B(g, 0, 2.39, 0, 0.58, 0.1, 0.54, white);

    B(g, -0.19, 2.08, 0.317, 0.13, 0.13, 0.035, cyan);
    B(g, 0.19, 2.08, 0.317, 0.13, 0.13, 0.035, cyan);
    B(g, -0.44, 2.06, 0, 0.12, 0.28, 0.28, primary);
    B(g, 0.44, 2.06, 0, 0.12, 0.28, 0.28, primary);
    B(g, 0, 2.27, 0.319, 0.09, 0.06, 0.025, cyan);
    return g;
  }

  // 7. MYSTIC BOOK (Premium)
  function createMysticBook(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const leather = material(mixColorHex(playerColor, '#462078', 0.28));
    const leather2 = material(mixColorHex(playerColor, '#ffffff', 0.18));
    const page = material(0xffe6ae, { roughness: 0.9 });
    const gold = material(0xffc52e, { metalness: 0.8, roughness: 0.2 });
    const goldDark = material(0x9e641b, { metalness: 0.75 });
    const cyan = glowMat(0x18eaff, 1.15);
    const orbLight = material(mixColorHex(playerColor, '#c59aff', 0.45));

    addBase(g, playerColor, isSecondPawn);

    // Layered pages
    for (let i = 0; i < 5; i++) {
      B(g, 0, 0.96 + i * 0.025, 0, 0.94, 0.018, 0.67, page);
    }

    // Main cover and spine
    B(g, 0, 0.9, 0, 1.08, 0.12, 0.78, leather);
    B(g, 0, 1.11, 0, 1.08, 0.1, 0.78, leather2);
    B(g, 0, 1.0, -0.37, 1.08, 0.27, 0.08, goldDark);

    // Golden corner protectors
    for (const x of [-0.48, 0.48]) {
      for (const z of [-0.32, 0.32]) {
        B(g, x, 1.17, z, 0.17, 0.035, 0.15, gold);
      }
    }

    // Cover border
    B(g, 0, 1.17, 0.0, 0.8, 0.035, 0.045, gold);
    B(g, 0, 1.17, 0.3, 0.8, 0.035, 0.045, gold);
    B(g, -0.4, 1.17, 0, 0.04, 0.035, 0.6, gold);
    B(g, 0.4, 1.17, 0, 0.04, 0.035, 0.6, gold);

    // Central magical emblem
    octa(g, 0, 1.24, 0, 0.19, cyan);
    S(g, 0, 1.25, 0, 0.09, orbLight);

    // Floating rune-like ornaments
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      S(g, Math.cos(a) * 0.27, 1.25, Math.sin(a) * 0.22, 0.045, gold);
    }

    // Page lines
    for (let i = 0; i < 5; i++) {
      B(g, -0.22, 1.035, -0.2 + i * 0.09, 0.35, 0.008, 0.012, goldDark);
    }

    return g;
  }

  // 8. TIME HOURGLASS (Premium)
  function createTimeHourglass(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const gold = material(mixColorHex(playerColor, '#ffc52e', 0.65), {
      metalness: 0.8,
      roughness: 0.2,
    });
    const goldDark = material(0x9e641b, { metalness: 0.75 });
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0x8deaff,
      transparent: true,
      opacity: 0.35,
      roughness: 0.05,
      metalness: 0.1,
    });
    const sand = glowMat(playerColor, 0.85);
    const cyan = glowMat(0x18eaff, 1.15);

    addBase(g, playerColor, isSecondPawn);

    // Four support pillars
    for (const x of [-0.32, 0.32]) {
      for (const z of [-0.25, 0.25]) {
        C(g, x, 1.43, z, 0.045, 0.045, 1.15, gold, 12);
        S(g, x, 0.87, z, 0.07, gold);
        S(g, x, 2.0, z, 0.07, gold);
      }
    }

    // Top and bottom caps
    C(g, 0, 2.08, 0, 0.44, 0.4, 0.14, gold, 32);
    C(g, 0, 0.82, 0, 0.4, 0.44, 0.14, gold, 32);
    T(g, 0, 2.16, 0, 0.32, 0.035, goldDark);
    T(g, 0, 0.74, 0, 0.32, 0.035, goldDark);

    // Glass chambers
    add(g, new THREE.ConeGeometry(0.38, 0.62, 32), glass, 0, 1.66, 0);
    const lower = add(g, new THREE.ConeGeometry(0.38, 0.62, 32), glass, 0, 1.24, 0);
    lower.rotation.z = Math.PI;

    // Golden neck & sand
    C(g, 0, 1.45, 0, 0.06, 0.06, 0.18, gold, 20);
    K(g, 0, 1.78, 0, 0.26, 0.2, sand, 20);
    K(g, 0, 1.05, 0, 0.29, 0.32, sand, 20);
    S(g, 0, 1.02, 0, 0.16, sand);

    // Decorative clock markings
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      S(g, Math.cos(a) * 0.34, 2.17, Math.sin(a) * 0.34, 0.025, cyan, 8);
    }

    return g;
  }

  // 9. DRAGON EGG (Premium)
  function createDragonEgg(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const shell = material(mixColorHex(playerColor, '#35283f', 0.42), {
      roughness: 0.48,
      metalness: 0.35,
    });
    const goldDark = material(0x9e641b, { metalness: 0.75 });
    const crack = glowMat(mixColorHex(playerColor, '#ff4c12', 0.48), 1.2);

    addBase(g, playerColor, isSecondPawn);

    // Main shell
    const egg = S(g, 0, 1.43, 0, 0.52, shell, 24);
    egg.scale.set(0.86, 1.25, 0.86);

    // Layered shell plates
    for (let i = 0; i < 3; i++) {
      const ring = T(g, 0, 1.15 + i * 0.25, 0, 0.42 - i * 0.035, 0.025, goldDark);
      ring.scale.set(1, 1, 0.82);
    }

    // Raised scales around the egg
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 8; col++) {
        const a = (col * Math.PI) / 4 + row * 0.2;
        const y = 1.05 + row * 0.31;
        const r = 0.4 - row * 0.025;
        const scale = octa(
          g,
          Math.cos(a) * r,
          y,
          Math.sin(a) * r,
          0.075,
          row % 2 ? goldDark : shell
        );
        scale.scale.set(1, 0.75, 0.5);
      }
    }

    // Glowing cracks on the front
    const crackLines = [
      [-0.2, 1.7, 0.39, 0.12, 0.22],
      [-0.08, 1.48, 0.45, 0.15, 0.2],
      [0.08, 1.28, 0.44, 0.15, 0.22],
      [0.2, 1.55, 0.39, 0.12, 0.18],
      [-0.12, 1.12, 0.4, 0.1, 0.15],
    ];
    crackLines.forEach(([x, y, z, w, h], i) => {
      const o = B(g, x, y, z, w, h, 0.035, crack);
      o.rotation.z = i % 2 ? 0.45 : -0.45;
    });

    // Top spikes
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const spike = K(g, Math.cos(a) * 0.22, 2.02, Math.sin(a) * 0.22, 0.09, 0.25, goldDark, 6);
      spike.rotation.z = Math.cos(a) * 0.35;
    }

    return g;
  }

  // 10. ENERGY CORE (Premium)
  function createEnergyCore(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const steel = material(0x58677f, { metalness: 0.8 });
    const dark = material(0x20283c);
    const gold = material(0xffc52e, { metalness: 0.8, roughness: 0.2 });
    const goldDark = material(0x9e641b, { metalness: 0.75 });
    const blue = material(mixColorHex(playerColor, '#126bdb', 0.35));
    const coreGlow = glowMat(playerColor, 1.1);
    const cyan = glowMat(0x18eaff, 1.2);

    addBase(g, playerColor, isSecondPawn);

    C(g, 0, 1.38, 0, 0.47, 0.47, 0.95, steel, 12);
    C(g, 0, 1.38, 0, 0.36, 0.36, 0.78, dark, 12);

    const core = octa(g, 0, 1.4, 0, 0.39, coreGlow);
    core.scale.set(0.8, 1.3, 0.8);

    C(g, 0, 1.88, 0, 0.51, 0.51, 0.1, gold, 16);
    C(g, 0, 0.88, 0, 0.51, 0.51, 0.1, gold, 16);

    T(g, 0, 1.94, 0, 0.43, 0.035, cyan);
    T(g, 0, 0.82, 0, 0.43, 0.035, cyan);

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const x = Math.cos(a) * 0.47;
      const z = Math.sin(a) * 0.47;
      B(g, x, 1.38, z, 0.12, 0.76, 0.12, goldDark);
      B(g, x, 1.38, z, 0.07, 0.55, 0.07, cyan);
    }

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      C(g, Math.cos(a) * 0.5, 1.38, Math.sin(a) * 0.5, 0.09, 0.09, 0.16, blue, 8);
    }

    octa(g, 0, 2.12, 0, 0.17, coreGlow);
    return g;
  }

  // 11. STAR BEACON (Premium)
  function createStarBeacon(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const primary = material(playerColor, { roughness: 0.26 });
    const gold = material(mixColorHex(playerColor, '#ffc52e', 0.6), {
      metalness: 0.8,
      roughness: 0.2,
    });
    const cyan = glowMat(0x18eaff, 1.2);

    addBase(g, playerColor, isSecondPawn);

    octa(g, 0, 1.55, 0, 0.38, primary);
    octa(g, 0, 1.55, 0, 0.21, cyan);

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const ray = K(g, Math.cos(a) * 0.49, 1.55, Math.sin(a) * 0.49, 0.13, 0.48, gold, 4);
      ray.rotation.z = Math.cos(a) * 0.85;
      ray.rotation.x = Math.sin(a) * 0.85;
    }

    const r1 = T(g, 0, 1.55, 0, 0.72, 0.025, gold);
    r1.rotation.set(0.8, 0.3, 0.2);

    const r2 = T(g, 0, 1.55, 0, 0.82, 0.018, cyan);
    r2.rotation.set(1.2, 0.4, 0.5);

    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      octa(g, Math.cos(a) * 0.76, 1.55 + Math.sin(a * 2) * 0.2, Math.sin(a) * 0.76, 0.075, gold);
    }

    return g;
  }

  // 12. MAGIC POTION (Premium)
  function createMagicPotion(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0xc8efff,
      transparent: true,
      opacity: 0.35,
      roughness: 0.08,
      metalness: 0.05,
    });
    const liquid = glowMat(playerColor, 1.0);
    const gold = material(0xffc52e, { metalness: 0.8, roughness: 0.2 });
    const goldDark = material(0x9e641b, { metalness: 0.75 });
    const cyan = glowMat(0x18eaff, 1.15);
    const white = material(0xf4f0ff);

    addBase(g, playerColor, isSecondPawn);

    S(g, 0, 1.2, 0, 0.44, glass, 32);

    const fluid = S(g, 0, 1.08, 0, 0.37, liquid, 24);
    fluid.scale.set(1, 0.7, 1);

    C(g, 0, 1.56, 0, 0.19, 0.23, 0.25, glass, 24);
    C(g, 0, 1.72, 0, 0.23, 0.23, 0.09, gold, 24);
    C(g, 0, 1.83, 0, 0.15, 0.15, 0.17, goldDark, 16);

    T(g, 0, 1.57, 0, 0.22, 0.035, gold);
    T(g, 0, 1.48, 0, 0.23, 0.025, cyan);

    octa(g, 0, 1.19, 0.415, 0.13, gold);
    S(g, 0, 1.19, 0.49, 0.055, cyan);

    S(g, -0.15, 1.02, 0.25, 0.055, white);
    S(g, 0.16, 1.16, 0.28, 0.045, cyan);
    S(g, 0.03, 0.91, 0.34, 0.035, white);
    return g;
  }

  // 13. TREASURE CHEST (Premium)
  function createTreasureChest(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const wood = material(mixColorHex(playerColor, '#704126', 0.62));
    const woodLight = material(mixColorHex(playerColor, '#a86b39', 0.62));
    const gold = material(0xffc52e, { metalness: 0.8, roughness: 0.2 });
    const dark = material(0x20283c);
    const jewel = glowMat(playerColor, 1.1);

    addBase(g, playerColor, isSecondPawn);

    B(g, 0, 1.03, 0, 0.98, 0.48, 0.72, wood);

    for (let i = 0; i < 4; i++) {
      B(g, -0.35 + i * 0.23, 1.04, 0.371, 0.2, 0.39, 0.025, woodLight);
    }

    B(g, 0, 1.34, 0, 1.02, 0.16, 0.76, woodLight);

    const lid = add(
      g,
      new THREE.CylinderGeometry(0.37, 0.37, 0.98, 4, 1, false, -Math.PI / 4, Math.PI / 2),
      wood,
      0,
      1.47,
      0
    );
    lid.rotation.z = Math.PI / 2;
    lid.scale.set(1, 1, 0.8);

    B(g, 0, 1.05, 0.39, 0.12, 0.52, 0.06, gold);
    B(g, -0.46, 1.05, 0, 0.07, 0.52, 0.74, gold);
    B(g, 0.46, 1.05, 0, 0.07, 0.52, 0.74, gold);

    for (const x of [-0.3, 0.3]) {
      B(g, x, 1.48, -0.36, 0.1, 0.23, 0.07, gold);
    }

    B(g, 0, 1.12, 0.45, 0.23, 0.27, 0.08, gold);
    B(g, 0, 1.13, 0.5, 0.1, 0.13, 0.025, dark);
    S(g, 0, 1.08, 0.52, 0.045, jewel);

    octa(g, 0, 1.58, 0.08, 0.12, jewel);
    return g;
  }

  // 14. KNIGHT HELMET (Premium)
  function createKnightHelmet(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const steel = material(mixColorHex(playerColor, '#cbd5e8', 0.72), {
      metalness: 0.85,
      roughness: 0.2,
    });
    const darkSteel = material(0x45536a, { metalness: 0.75 });
    const black = material(0x111827);
    const gold = material(0xffc52e, { metalness: 0.8, roughness: 0.2 });
    const plumeMat = material(playerColor, { roughness: 0.28 });

    addBase(g, playerColor, isSecondPawn);

    const dome = S(g, 0, 1.52, 0, 0.51, steel, 24);
    dome.scale.set(1, 1.12, 0.95);

    B(g, 0, 1.22, 0.28, 0.73, 0.44, 0.32, steel);

    for (const x of [-0.4, 0.4]) {
      B(g, x, 1.24, 0.15, 0.17, 0.48, 0.28, darkSteel);
      B(g, x, 1.15, 0.28, 0.1, 0.23, 0.12, steel);
    }

    B(g, 0, 1.49, 0.49, 0.49, 0.09, 0.035, black);

    for (let i = -2; i <= 2; i++) {
      B(g, i * 0.09, 1.48, 0.515, 0.025, 0.13, 0.025, gold);
    }

    B(g, 0, 1.83, 0.37, 0.2, 0.16, 0.09, gold);
    octa(g, 0, 1.87, 0.43, 0.1, plumeMat);

    const plume = K(g, 0, 2.1, -0.03, 0.22, 0.55, plumeMat, 8);
    plume.rotation.z = -0.2;

    for (const x of [-0.43, 0.43]) {
      S(g, x, 1.58, 0.3, 0.045, gold, 10);
      S(g, x, 1.1, 0.3, 0.045, gold, 10);
    }

    return g;
  }

  // 15. WIZARD HAT (Premium)
  function createWizardHat(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const cloth = material(mixColorHex(playerColor, '#49218b', 0.25));
    const cloth2 = material(mixColorHex(playerColor, '#ffffff', 0.22));
    const gold = material(0xffc52e, { metalness: 0.8, roughness: 0.2 });
    const cyan = glowMat(0x18eaff, 1.15);

    addBase(g, playerColor, isSecondPawn);

    C(g, 0, 1.02, 0, 0.68, 0.68, 0.12, cloth, 40);
    T(g, 0, 1.09, 0, 0.61, 0.035, gold);

    const crown = K(g, 0, 1.52, 0, 0.43, 0.98, cloth, 16);
    crown.rotation.z = -0.15;

    C(g, 0, 1.25, 0, 0.45, 0.45, 0.13, gold, 32);
    C(g, 0, 1.27, 0, 0.44, 0.44, 0.045, cloth2, 32);

    S(g, -0.13, 1.45, 0.34, 0.15, gold);
    S(g, -0.07, 1.49, 0.37, 0.13, cloth);

    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      octa(g, Math.cos(a) * 0.25, 1.55 + Math.sin(a) * 0.25, 0.31, 0.045, gold);
    }

    octa(g, 0, 1.28, 0.45, 0.1, cyan);
    C(g, 0.43, 1.17, 0.12, 0.025, 0.025, 0.17, gold, 8);
    S(g, 0.43, 1.07, 0.12, 0.065, cyan);

    return g;
  }

  // 16. CRYSTAL OBELISK (Premium)
  function createCrystalObelisk(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const crystal = material(playerColor, {
      emissive: playerColor,
      emissiveIntensity: 0.45,
      metalness: 0.25,
      roughness: 0.12,
    });
    const lightShard = material(mixColorHex(playerColor, '#ffffff', 0.42));
    const gold = material(0xffc52e, { metalness: 0.8, roughness: 0.2 });
    const cyan = glowMat(0x18eaff, 1.15);

    addBase(g, playerColor, isSecondPawn);

    const main = K(g, 0, 1.56, 0, 0.43, 1.6, crystal, 6);
    main.scale.set(0.8, 1, 0.8);

    C(g, 0, 0.84, 0, 0.43, 0.48, 0.15, gold, 8);
    T(g, 0, 1.35, 0, 0.48, 0.025, cyan);
    T(g, 0, 1.68, 0, 0.4, 0.025, gold);

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const shard = K(
        g,
        Math.cos(a) * 0.53,
        1.12,
        Math.sin(a) * 0.53,
        0.15,
        0.65,
        i % 2 ? cyan : lightShard,
        5
      );
      shard.rotation.z = Math.cos(a) * 0.25;
    }

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      octa(g, Math.cos(a) * 0.7, 1.55 + Math.sin(a) * 0.18, Math.sin(a) * 0.7, 0.055, cyan);
    }

    octa(g, 0, 2.42, 0, 0.14, cyan);
    return g;
  }

  // 17. TECH CUBE (Premium)
  function createTechCube(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const casing = material(mixColorHex(playerColor, '#172e55', 0.58), {
      metalness: 0.75,
      roughness: 0.23,
    });
    const edge = material(0x516b91, { metalness: 0.8 });
    const steel = material(0x58677f, { metalness: 0.8 });
    const black = material(0x111827);
    const gold = material(0xffc52e, { metalness: 0.8, roughness: 0.2 });
    const panel = material(playerColor, { emissive: playerColor, emissiveIntensity: 0.35 });
    const cyan = glowMat(0x18eaff, 1.2);

    addBase(g, playerColor, isSecondPawn);

    B(g, 0, 1.42, 0, 0.94, 0.94, 0.94, casing);
    B(g, 0, 1.42, 0.48, 0.63, 0.63, 0.045, edge);
    B(g, 0, 1.42, 0.51, 0.49, 0.49, 0.035, black);
    B(g, 0, 1.42, 0.54, 0.3, 0.3, 0.035, panel);

    octa(g, 0, 1.42, 0.58, 0.15, cyan);

    for (const x of [-0.34, 0.34]) {
      B(g, x, 1.42, 0.51, 0.035, 0.45, 0.025, cyan);
    }
    for (const y of [1.1, 1.74]) {
      B(g, 0, y, 0.51, 0.55, 0.035, 0.025, cyan);
    }

    for (const x of [-0.4, 0.4]) {
      for (const y of [1.02, 1.82]) {
        S(g, x, y, 0.51, 0.045, gold, 8);
      }
    }

    B(g, 0, 1.91, 0, 0.55, 0.035, 0.55, steel);
    B(g, 0, 1.94, 0, 0.36, 0.025, 0.36, cyan);

    for (const x of [-0.49, 0.49]) {
      for (let i = 0; i < 4; i++) {
        B(g, x, 1.18 + i * 0.15, 0, 0.025, 0.045, 0.42, cyan);
      }
    }

    C(g, 0, 2.02, 0, 0.045, 0.045, 0.17, gold, 8);
    S(g, 0, 2.13, 0, 0.075, cyan);
    return g;
  }

  // 18. FOREST TREE - MINECRAFT VOXEL STYLE (Premium)
  function createForestTree(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const bark = material(0x79502f);
    const barkLight = material(0xa16a3b);
    const leaves = material(mixColorHex(playerColor, '#318e35', 0.65));
    const leaves2 = material(mixColorHex(playerColor, '#4cbd3e', 0.65));
    const leaves3 = material(mixColorHex(playerColor, '#82dd4b', 0.65));
    const gold = material(0xffc52e, { metalness: 0.8, roughness: 0.2 });
    const fruit = glowMat(playerColor, 0.7);
    const cyan = glowMat(0x18eaff, 1.15);

    addBase(g, playerColor, isSecondPawn);

    B(g, 0, 1.04, 0, 0.3, 1.05, 0.3, bark);
    B(g, 0.08, 0.95, 0.16, 0.09, 0.42, 0.025, barkLight);
    B(g, -0.08, 1.2, 0.16, 0.07, 0.24, 0.025, barkLight);

    B(g, -0.28, 1.52, 0, 0.35, 0.18, 0.18, bark);
    B(g, 0.28, 1.52, 0, 0.35, 0.18, 0.18, bark);

    B(g, 0, 1.8, 0, 0.88, 0.65, 0.88, leaves);
    B(g, 0, 2.2, 0, 0.62, 0.28, 0.62, leaves2);
    B(g, 0, 1.48, 0, 0.7, 0.3, 0.7, leaves);

    B(g, -0.49, 1.72, 0, 0.25, 0.4, 0.45, leaves2);
    B(g, 0.49, 1.72, 0, 0.25, 0.4, 0.45, leaves3);
    B(g, 0, 1.72, 0.49, 0.45, 0.4, 0.25, leaves2);
    B(g, 0, 1.72, -0.49, 0.45, 0.4, 0.25, leaves3);

    S(g, -0.35, 1.75, 0.4, 0.075, gold, 10);
    S(g, 0.37, 1.95, 0.32, 0.075, fruit, 10);
    S(g, 0.15, 2.2, -0.28, 0.065, cyan, 10);

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const rootMesh = B(g, Math.cos(a) * 0.22, 0.57, Math.sin(a) * 0.22, 0.17, 0.3, 0.17, bark);
      rootMesh.rotation.z = Math.cos(a) * 0.25;
    }

    return g;
  }

  const builders = {
    classic: createSpire,
    spire: createSpire,
    crown: createCrown,
    rocket: createRocket,
    crystal: createGem,
    gem: createGem,
    rook: createRook,
    totem: createTotem,
    mysticbook: createMysticBook,
    timehourglass: createTimeHourglass,
    dragonegg: createDragonEgg,
    energycore: createEnergyCore,
    starbeacon: createStarBeacon,
    magicpotion: createMagicPotion,
    treasurechest: createTreasureChest,
    knighthelmet: createKnightHelmet,
    wizardhat: createWizardHat,
    crystalobelisk: createCrystalObelisk,
    techcube: createTechCube,
    foresttree: createForestTree,
  };

  const SMOKE_THEMES = {
    classic: { colors: ['#18eaff', null], yMin: 0.42, yMax: 0.96, spread: 0.14, speed: 0.42, scale: 0.26, spin: 0.55, mode: 'mist' },
    spire: { colors: ['#18eaff', null], yMin: 0.42, yMax: 0.96, spread: 0.14, speed: 0.42, scale: 0.26, spin: 0.55, mode: 'mist' },
    crown: { colors: ['#ffd700', '#ffb703'], yMin: 0.52, yMax: 0.92, spread: 0.18, speed: 0.36, scale: 0.24, spin: 0.5, mode: 'mist' },
    rocket: { colors: ['#38bdf8', '#fb923c'], yMin: 0.16, yMax: 0.58, spread: 0.19, speed: 0.62, scale: 0.32, spin: 0.72, mode: 'plume' },
    crystal: { colors: [null, '#e0f2fe'], yMin: 0.46, yMax: 1.05, spread: 0.17, speed: 0.34, scale: 0.27, spin: 0.65, mode: 'mist' },
    gem: { colors: [null, '#e0f2fe'], yMin: 0.46, yMax: 1.05, spread: 0.17, speed: 0.34, scale: 0.27, spin: 0.65, mode: 'mist' },
    rook: { colors: ['#ff8c24', '#cbd5e1'], yMin: 0.74, yMax: 1.18, spread: 0.18, speed: 0.4, scale: 0.3, spin: 0.42, mode: 'mist' },
    totem: { colors: ['#22d3ee', null], yMin: 0.48, yMax: 1.12, spread: 0.2, speed: 0.44, scale: 0.22, spin: 0.48, mode: 'pixel' },
    mysticbook: { colors: ['#a855f7', '#22d3ee'], yMin: 0.44, yMax: 0.98, spread: 0.22, speed: 0.38, scale: 0.28, spin: 0.46, mode: 'mist' },
    timehourglass: { colors: ['#38bdf8', '#fbbf24'], yMin: 0.45, yMax: 1.02, spread: 0.16, speed: 0.32, scale: 0.24, spin: 0.6, mode: 'mist' },
    dragonegg: { colors: ['#ff5a1f', '#fbbf24'], yMin: 0.42, yMax: 1.08, spread: 0.2, speed: 0.5, scale: 0.32, spin: 0.48, mode: 'plume' },
    energycore: { colors: ['#20eaff', '#8b5cf6'], yMin: 0.4, yMax: 1.04, spread: 0.19, speed: 0.48, scale: 0.27, spin: 0.68, mode: 'pixel' },
    starbeacon: { colors: ['#fde047', '#38bdf8'], yMin: 0.48, yMax: 1.06, spread: 0.24, speed: 0.36, scale: 0.27, spin: 0.62, mode: 'mist' },
    magicpotion: { colors: [null, '#c04cff'], yMin: 0.68, yMax: 1.16, spread: 0.14, speed: 0.44, scale: 0.28, spin: 0.52, mode: 'mist' },
    treasurechest: { colors: ['#fbbf24', '#38bdf8'], yMin: 0.56, yMax: 1.0, spread: 0.22, speed: 0.34, scale: 0.26, spin: 0.44, mode: 'mist' },
    knighthelmet: { colors: ['#cbd5e1', '#ef4444'], yMin: 0.55, yMax: 1.08, spread: 0.17, speed: 0.42, scale: 0.27, spin: 0.5, mode: 'mist' },
    wizardhat: { colors: ['#a855f7', '#fde047'], yMin: 0.58, yMax: 1.14, spread: 0.2, speed: 0.4, scale: 0.29, spin: 0.56, mode: 'mist' },
    crystalobelisk: { colors: ['#18eaff', null], yMin: 0.46, yMax: 1.18, spread: 0.18, speed: 0.44, scale: 0.28, spin: 0.6, mode: 'mist' },
    techcube: { colors: ['#0ea5e9', '#22d3ee'], yMin: 0.46, yMax: 1.06, spread: 0.21, speed: 0.46, scale: 0.22, spin: 0.58, mode: 'pixel' },
    foresttree: { colors: ['#4ade80', '#fde047'], yMin: 0.66, yMax: 1.18, spread: 0.24, speed: 0.32, scale: 0.25, spin: 0.42, mode: 'pixel' },
  };

  function getPieceSmokeProfile(name, playerColor) {
    const key = String(name || 'classic').toLowerCase();
    const base = SMOKE_THEMES[key] || SMOKE_THEMES.classic;
    const pColor = playerColor || '#7654e8';
    return {
      ...base,
      colors: base.colors.map((c) => c || pColor),
    };
  }

  function createPiece(name, options) {
    const key = String(name || 'classic').toLowerCase();
    const builder = builders[key] || createSpire;
    const opts = options || {};
    const playerColor = opts.color || '#7654e8';
    const isSecondPawn = Boolean(opts.isSecondPawn);

    const piece = builder(playerColor, isSecondPawn);
    if (opts.scale && opts.scale !== 1) {
      piece.scale.set(opts.scale, opts.scale, opts.scale);
    }
    piece.name = key;
    piece.userData.pieceType = key;
    return piece;
  }

  global.GamePieces = {
    createPiece,
    getPieceSmokeProfile,
    names: [
      'classic',
      'crown',
      'rocket',
      'crystal',
      'rook',
      'totem',
      'mysticbook',
      'timehourglass',
      'dragonegg',
      'energycore',
      'starbeacon',
      'magicpotion',
      'treasurechest',
      'knighthelmet',
      'wizardhat',
      'crystalobelisk',
      'techcube',
      'foresttree',
    ],
  };
})(typeof window !== 'undefined' ? window : globalThis);
