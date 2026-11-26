/* ==========================================
   3D GAME PIECES - THREE.JS
   Integrated from user's piece specification:
   1. Classic Spire (classic / spire)
   2. Royal Crown (crown)
   3. Cyber Rocket (rocket)
   4. Floating Gem (crystal / gem)
   5. Castle Rook (rook)
   6. Minecraft Designer Totem (totem)
========================================== */
(function (global) {
  'use strict';

  const THREE = global.THREE;

  function mixColorHex(hexA, hexB, factor) {
    const c = new THREE.Color(hexA);
    c.lerp(new THREE.Color(hexB), factor);
    return c;
  }

  function mat(color, extra) {
    return new THREE.MeshStandardMaterial({
      color: color,
      roughness: 0.32,
      metalness: 0.22,
      ...(extra || {}),
    });
  }

  function addBox(g, x, y, z, w, h, d, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  }

  function addCylinder(g, x, y, z, rt, rb, h, material, sides) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, sides || 24), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  }

  function addSphere(g, x, y, z, r, material) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  }

  function addBase(g, playerColor, isSecondPawn) {
    const dark = mat(0x252d43);
    const glow = mat(playerColor, {
      emissive: playerColor,
      emissiveIntensity: 0.6,
    });

    addCylinder(g, 0, 0.12, 0, 0.88, 0.94, 0.24, dark, 40);
    addCylinder(g, 0, 0.27, 0, 0.80, 0.82, 0.08, glow, 40);
    addCylinder(g, 0, 0.34, 0, 0.73, 0.73, 0.07, dark, 40);

    // Subtle second rim ring for Pawn #2 so a player's two pawns are clearly distinguishable
    if (isSecondPawn) {
      const pipMat = mat(mixColorHex(playerColor, '#ffffff', 0.45), {
        emissive: playerColor,
        emissiveIntensity: 0.35,
        metalness: 0.5,
      });
      const pipRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 10, 36), pipMat);
      pipRing.rotation.x = Math.PI / 2;
      pipRing.position.y = 0.08;
      pipRing.castShadow = true;
      g.add(pipRing);
    }
  }

  // 1. CLASSIC SPIRE
  function createSpire(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const primary = mat(playerColor, { roughness: 0.26, metalness: 0.24 });
    const light = mat(mixColorHex(playerColor, '#ffffff', 0.34), { roughness: 0.24 });
    const cyan = mat(0x16eaff, { emissive: 0x00bddd, emissiveIntensity: 1 });

    addBase(g, playerColor, isSecondPawn);
    addCylinder(g, 0, 0.85, 0, 0.42, 0.48, 0.95, primary, 8);
    addCylinder(g, 0, 1.42, 0, 0.53, 0.53, 0.18, light, 8);
    addCylinder(g, 0, 1.78, 0, 0.28, 0.38, 0.62, primary, 8);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.72, 8), light);
    roof.position.y = 2.42;
    roof.castShadow = true;
    g.add(roof);

    addBox(g, 0, 0.9, 0.43, 0.12, 0.35, 0.04, cyan);
    return g;
  }

  // 2. ROYAL CROWN
  function createCrown(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const crownBody = mat(mixColorHex(playerColor, '#ffc629', 0.45), {
      metalness: 0.68,
      roughness: 0.22,
    });
    const crownDark = mat(mixColorHex(playerColor, '#854d0e', 0.45), {
      metalness: 0.55,
      roughness: 0.3,
    });
    const jewel = mat(playerColor, {
      emissive: playerColor,
      emissiveIntensity: 0.4,
      metalness: 0.4,
      roughness: 0.12,
    });

    addBase(g, playerColor, isSecondPawn);
    addCylinder(g, 0, 0.72, 0, 0.55, 0.58, 0.18, crownDark, 32);
    addCylinder(g, 0, 1.05, 0, 0.56, 0.48, 0.48, crownBody, 32);

    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const x = Math.cos(angle) * 0.48;
      const z = Math.sin(angle) * 0.4;

      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 8), crownBody);
      spike.position.set(x, 1.48 + (i % 2) * 0.12, z);
      spike.castShadow = true;
      g.add(spike);

      addSphere(g, x, 1.7 + (i % 2) * 0.12, z, 0.075, jewel);
    }

    addSphere(g, 0, 1.12, 0.47, 0.14, jewel);
    return g;
  }

  // 3. CYBER ROCKET
  function createRocket(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const white = mat(0xf0f3ff, { roughness: 0.22 });
    const accent = mat(playerColor, { roughness: 0.25, metalness: 0.25 });
    const trim = mat(mixColorHex(playerColor, '#168cff', 0.35), { roughness: 0.25 });
    const cyan = mat(0x16eaff, { emissive: 0x00bddd, emissiveIntensity: 1 });

    addBase(g, playerColor, isSecondPawn);
    addCylinder(g, 0, 1.45, 0, 0.3, 0.3, 1.25, white, 24);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 24), accent);
    nose.position.y = 2.35;
    nose.castShadow = true;
    g.add(nose);

    addSphere(g, 0, 1.72, 0.285, 0.15, trim);

    const leftFin = addBox(g, -0.34, 1.05, 0, 0.18, 0.55, 0.16, accent);
    leftFin.rotation.z = -0.28;

    const rightFin = addBox(g, 0.34, 1.05, 0, 0.18, 0.55, 0.16, accent);
    rightFin.rotation.z = 0.28;

    addCylinder(g, 0, 0.77, 0, 0.18, 0.22, 0.22, trim, 16);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 16), cyan);
    flame.position.y = 0.47;
    flame.rotation.z = Math.PI;
    g.add(flame);

    return g;
  }

  // 4. FLOATING GEM
  function createGem(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const gemMat = mat(playerColor, {
      emissive: playerColor,
      emissiveIntensity: 0.42,
      roughness: 0.12,
      metalness: 0.25,
    });
    const innerMat = mat(mixColorHex(playerColor, '#ffffff', 0.6), {
      emissive: mixColorHex(playerColor, '#ffffff', 0.4),
      emissiveIntensity: 0.85,
    });

    addBase(g, playerColor, isSecondPawn);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), gemMat);
    gem.position.y = 1.55;
    gem.scale.set(1, 1.35, 0.82);
    gem.castShadow = true;
    g.add(gem);

    const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), innerMat);
    inner.position.set(-0.16, 1.72, 0.34);
    inner.scale.set(0.55, 0.8, 0.4);
    g.add(inner);

    return g;
  }

  // 5. CASTLE ROOK
  function createRook(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const stone = mat(mixColorHex(playerColor, '#cbd5e1', 0.48), { roughness: 0.38 });
    const darkStone = mat(mixColorHex(playerColor, '#334155', 0.45), { roughness: 0.42 });
    const windowMat = mat(0xffa52e, { emissive: 0xff7b12, emissiveIntensity: 1 });

    addBase(g, playerColor, isSecondPawn);
    addBox(g, 0, 0.78, 0, 0.9, 0.62, 0.9, stone);
    addBox(g, 0, 1.43, 0, 0.62, 0.78, 0.62, darkStone);
    addBox(g, 0, 1.88, 0, 0.92, 0.22, 0.92, stone);

    for (let i = -1; i <= 1; i++) {
      addBox(g, i * 0.3, 2.12, 0, 0.18, 0.28, 0.92, stone);
      addBox(g, 0, 2.12, i * 0.3, 0.92, 0.28, 0.18, stone);
    }

    addBox(g, 0.18, 1.28, 0.316, 0.12, 0.22, 0.035, windowMat);
    addBox(g, -0.18, 1.28, 0.316, 0.12, 0.22, 0.035, windowMat);
    return g;
  }

  // 6. MINECRAFT DESIGNER TOTEM
  function createTotem(playerColor, isSecondPawn) {
    const g = new THREE.Group();
    const ivory = mat(0xe0e7f2);
    const white = mat(0xf5f7ff);
    const primary = mat(playerColor, { roughness: 0.3 });
    const cyan = mat(0x16eaff, { emissive: 0x00bddd, emissiveIntensity: 1 });
    const dark = mat(0x252d43);

    addBase(g, playerColor, isSecondPawn);

    // Feet & legs
    addBox(g, -0.22, 0.57, 0, 0.34, 0.42, 0.42, ivory);
    addBox(g, 0.22, 0.57, 0, 0.34, 0.42, 0.42, ivory);
    addBox(g, 0, 0.87, 0, 0.48, 0.22, 0.42, primary);

    // Body & chest core
    addBox(g, 0, 1.22, 0, 0.78, 0.58, 0.48, white);
    addBox(g, 0, 1.22, 0.251, 0.28, 0.3, 0.035, dark);
    addBox(g, 0, 1.22, 0.275, 0.16, 0.19, 0.025, cyan);

    // Arms & gauntlets
    addBox(g, -0.57, 1.26, 0, 0.34, 0.42, 0.42, ivory);
    addBox(g, 0.57, 1.26, 0, 0.34, 0.42, 0.42, ivory);
    addBox(g, -0.57, 1.0, 0, 0.3, 0.16, 0.34, primary);
    addBox(g, 0.57, 1.0, 0, 0.3, 0.16, 0.34, primary);

    // Neck & square head
    addBox(g, 0, 1.66, 0, 0.32, 0.2, 0.32, primary);
    addBox(g, 0, 2.05, 0, 0.78, 0.62, 0.62, ivory);
    addBox(g, 0, 2.39, 0, 0.58, 0.1, 0.54, white);

    // Glowing eyes, side blocks & forehead pixel
    addBox(g, -0.19, 2.08, 0.317, 0.13, 0.13, 0.035, cyan);
    addBox(g, 0.19, 2.08, 0.317, 0.13, 0.13, 0.035, cyan);
    addBox(g, -0.44, 2.06, 0, 0.12, 0.28, 0.28, primary);
    addBox(g, 0.44, 2.06, 0, 0.12, 0.28, 0.28, primary);
    addBox(g, 0, 2.27, 0.319, 0.09, 0.06, 0.025, cyan);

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
  };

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
    names: ['classic', 'crown', 'rocket', 'crystal', 'rook', 'totem'],
  };
})(typeof window !== 'undefined' ? window : globalThis);
