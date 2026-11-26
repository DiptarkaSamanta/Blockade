(function (root) {
  'use strict';

  const E = root.BlockadeEngine;
  const P = root.BlockadePresets;

  const CELL_SIZE = 1.0;
  const GAP = 0.18;
  const STEP = CELL_SIZE + GAP;
  const TILE_HEIGHT = 0.16;
  const WALL_HEIGHT = 0.64;
  const WALL_THICKNESS = GAP * 0.74;
  const WALL_LENGTH = CELL_SIZE * 2 + GAP * 0.9;

  function createRoundedBoxGeometry(width, height, depth, radius, smoothness) {
    const r = Math.min(radius, width * 0.25, height * 0.25, depth * 0.25);
    const w = Math.max(0.01, width - r * 2);
    const d = Math.max(0.01, depth - r * 2);
    const h = Math.max(0.01, height - r * 2);

    const shape = new THREE.Shape();
    const hw = w / 2;
    const hd = d / 2;

    shape.moveTo(-hw, -hd - r);
    shape.lineTo(hw, -hd - r);
    shape.quadraticCurveTo(hw + r, -hd - r, hw + r, -hd);
    shape.lineTo(hw + r, hd);
    shape.quadraticCurveTo(hw + r, hd + r, hw, hd + r);
    shape.lineTo(-hw, hd + r);
    shape.quadraticCurveTo(-hw - r, hd + r, -hw - r, hd);
    shape.lineTo(-hw - r, -hd);
    shape.quadraticCurveTo(-hw - r, -hd - r, -hw, -hd - r);

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: true,
      bevelSegments: smoothness || 3,
      steps: 1,
      bevelSize: r,
      bevelThickness: r,
    });

    geom.rotateX(-Math.PI / 2);
    geom.center();
    return geom;
  }

  function makeCoordBadgeTexture(label, fgColor, bgColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 96, 96);

    ctx.fillStyle = bgColor || 'rgba(15, 23, 42, 0.62)';
    ctx.beginPath();
    ctx.arc(48, 48, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fgColor || '#e2e8f0';
    ctx.font = '700 36px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 48, 50);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  }

  function createSoftSmokeTexture(pixelMode) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    if (pixelMode) {
      const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 58);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(46, 46, 36, 36);
    } else {
      const puffs = [
        [64, 64, 54, 0.9],
        [50, 56, 38, 0.45],
        [78, 60, 36, 0.45],
        [62, 76, 38, 0.4],
      ];
      for (const [cx, cy, r, alpha] of puffs) {
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
        grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
        grad.addColorStop(0.45, `rgba(255, 255, 255, ${alpha * 0.45})`);
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.userData = { shared: true };
    return tex;
  }

  function hexToThreeColor(hex) {
    return new THREE.Color(hex);
  }

  function mixColor(hexA, hexB, factor) {
    const a = new THREE.Color(hexA);
    const b = new THREE.Color(hexB);
    return a.lerp(b, factor);
  }

  function lightenHex(hex, amount) {
    return '#' + mixColor(hex, '#ffffff', amount).getHexString();
  }

  class BlockadeScene3D {
    constructor(container, callbacks) {
      this.container = container;
      this.callbacks = callbacks || {};

      this.state = null;
      this.wallOrientation = 'H';
      this.hoveredWallSlot = null;
      this.hoveredMoveDest = null;
      this.hoveredPawnId = null;
      this.activeHint = null;
      this.isInteractive = true;

      this.tileMeshes = new Map();
      this.destMarkerMeshes = new Map();
      this.pawnGroups = new Map();
      this.pawnEffects = new Map();
      this.wallMeshes = new Map();
      this.rackHitTargets = [];

      this.smokeTexture = createSoftSmokeTexture(false);
      this.pixelSmokeTexture = createSoftSmokeTexture(true);

      this.pawnAnimations = new Map();
      this.wallAnimations = new Map();
      this.cameraTween = null;

      this.pointerDownPos = null;
      this.pointerNDC = new THREE.Vector2(-99, -99);
      this.raycaster = new THREE.Raycaster();
      this.boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.09);

      this._initThree();
      this._bindEvents();
      this._animate();
    }

    _initThree() {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x0f172a);

      this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 220);
      this.camera.position.set(0, 17.5, 15.5);

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.container.appendChild(this.renderer.domElement);

      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.minDistance = 5;
      this.controls.maxDistance = 56;
      this.controls.maxPolarAngle = Math.PI * 0.47;
      this.controls.minPolarAngle = 0.04;
      this.controls.addEventListener('start', () => {
        this.cameraTween = null;
      });

      const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.88);
      this.scene.add(hemi);

      const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.05);
      dirLight.position.set(11, 22, 13);
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.width = 2048;
      dirLight.shadow.mapSize.height = 2048;
      dirLight.shadow.camera.near = 2;
      dirLight.shadow.camera.far = 70;
      const sBounds = 18;
      dirLight.shadow.camera.left = -sBounds;
      dirLight.shadow.camera.right = sBounds;
      dirLight.shadow.camera.top = sBounds;
      dirLight.shadow.camera.bottom = -sBounds;
      dirLight.shadow.bias = -0.0005;
      this.scene.add(dirLight);
      this.mainLight = dirLight;

      const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.42);
      fillLight.position.set(-12, 10, -10);
      this.scene.add(fillLight);

      const rimLight = new THREE.PointLight(0xfda4af, 0.32, 42);
      rimLight.position.set(0, 6, 15);
      this.scene.add(rimLight);

      this.boardGroup = new THREE.Group();
      this.tilesGroup = new THREE.Group();
      this.markersGroup = new THREE.Group();
      this.pathPreviewGroup = new THREE.Group();
      this.pawnsGroup = new THREE.Group();
      this.wallsGroup = new THREE.Group();
      this.racksGroup = new THREE.Group();
      this.hintGroup = new THREE.Group();

      this.scene.add(this.boardGroup);
      this.scene.add(this.tilesGroup);
      this.scene.add(this.markersGroup);
      this.scene.add(this.pathPreviewGroup);
      this.scene.add(this.pawnsGroup);
      this.scene.add(this.wallsGroup);
      this.scene.add(this.racksGroup);
      this.scene.add(this.hintGroup);

      this.ghostWallGroup = this._createGhostWall();
      this.ghostWallGroup.visible = false;
      this.scene.add(this.ghostWallGroup);

      const haloGeom = new THREE.RingGeometry(0.36, 0.47, 40);
      haloGeom.rotateX(-Math.PI / 2);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      });
      this.selectionHalo = new THREE.Mesh(haloGeom, haloMat);
      this.selectionHalo.visible = false;
      this.scene.add(this.selectionHalo);

      this.clock = new THREE.Clock();
    }

    _createGhostWall() {
      const group = new THREE.Group();
      const geomH = createRoundedBoxGeometry(WALL_LENGTH, WALL_HEIGHT, WALL_THICKNESS, 0.04, 2);
      const geomV = createRoundedBoxGeometry(WALL_THICKNESS, WALL_HEIGHT, WALL_LENGTH, 0.04, 2);
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.62,
        roughness: 0.2,
      });

      const meshH = new THREE.Mesh(geomH, mat);
      const meshV = new THREE.Mesh(geomV, mat);
      meshH.name = 'ghostH';
      meshV.name = 'ghostV';
      meshV.visible = false;
      group.add(meshH);
      group.add(meshV);
      group.userData.mat = mat;
      return group;
    }

    _getActivePalette(state) {
      const theme = P.THEMES[state.config.themeId] || P.THEMES['candy-pop'];
      const custom = state.config.customColors || {};
      return {
        ...theme,
        hWallColor: custom.hWallColor || theme.hWallColor,
        vWallColor: custom.vWallColor || theme.vWallColor,
      };
    }

    _getPlayerConfig(state, playerId) {
      const list = state.config.players || [];
      return (
        list[playerId - 1] || {
          id: playerId,
          color: P.DEFAULT_PLAYER_COLORS[(playerId - 1) % P.DEFAULT_PLAYER_COLORS.length],
          shape: 'classic',
        }
      );
    }

    cellToWorld(col, row, cols, rows) {
      return {
        x: (col - (cols - 1) / 2) * STEP,
        z: ((rows - 1) / 2 - row) * STEP,
      };
    }

    wallToWorld(col, row, cols, rows) {
      return {
        x: (col + 0.5 - (cols - 1) / 2) * STEP,
        z: ((rows - 1) / 2 - (row + 0.5)) * STEP,
      };
    }

    worldToWallSlot(x, z, cols, rows) {
      const c = Math.round(x / STEP + (cols - 1) / 2 - 0.5);
      const r = Math.round((rows - 1) / 2 - z / STEP - 0.5);
      return {
        col: Math.max(0, Math.min(cols - 2, c)),
        row: Math.max(0, Math.min(rows - 2, r)),
      };
    }

    _clearGroup(group) {
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        child.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m) => {
                if (m.map && (!m.map.userData || !m.map.userData.shared)) m.map.dispose();
                m.dispose();
              });
            } else {
              if (obj.material.map && (!obj.material.map.userData || !obj.material.map.userData.shared)) {
                obj.material.map.dispose();
              }
              obj.material.dispose();
            }
          }
        });
      }
    }

    rebuildBoard(state, resetCamera) {
      this.state = state;
      const pal = this._getActivePalette(state);
      const { cols, rows } = state.config;

      this.scene.background = new THREE.Color(pal.sceneBg);

      this._clearGroup(this.boardGroup);
      this._clearGroup(this.tilesGroup);
      this._clearGroup(this.markersGroup);
      this._clearGroup(this.pathPreviewGroup);
      this._clearGroup(this.pawnsGroup);
      this._clearGroup(this.wallsGroup);
      this._clearGroup(this.racksGroup);
      this._clearGroup(this.hintGroup);

      this.tileMeshes.clear();
      this.destMarkerMeshes.clear();
      this.pawnGroups.clear();
      this.pawnEffects.clear();
      this.wallMeshes.clear();
      this.pawnAnimations.clear();
      this.wallAnimations.clear();
      this.rackHitTargets = [];

      const boardW = cols * STEP - GAP;
      const boardH = rows * STEP - GAP;

      const maxDim = Math.max(boardW, boardH);
      const shadowPad = Math.max(18, maxDim * 1.15);
      this.mainLight.shadow.camera.left = -shadowPad;
      this.mainLight.shadow.camera.right = shadowPad;
      this.mainLight.shadow.camera.top = shadowPad;
      this.mainLight.shadow.camera.bottom = -shadowPad;
      this.mainLight.shadow.camera.updateProjectionMatrix();

      // Tabletop shadow catcher disc
      const tableGeom = new THREE.CylinderGeometry(maxDim * 1.68, maxDim * 1.72, 0.2, 64);
      const tableMat = new THREE.MeshStandardMaterial({
        color: mixColor('#' + pal.sceneBg.toString(16).padStart(6, '0'), '#000000', 0.35),
        roughness: 0.92,
        metalness: 0.05,
      });
      const tableMesh = new THREE.Mesh(tableGeom, tableMat);
      tableMesh.position.y = -0.58;
      tableMesh.receiveShadow = true;
      this.boardGroup.add(tableMesh);

      // Outer Frame Plinth (with generous rim margin so coordinate letters sit cleanly)
      const plinthGeom = createRoundedBoxGeometry(boardW + 1.56, 0.44, boardH + 1.56, 0.09, 3);
      const plinthMat = new THREE.MeshStandardMaterial({
        color: pal.frameColor,
        roughness: 0.45,
        metalness: 0.12,
      });
      const plinth = new THREE.Mesh(plinthGeom, plinthMat);
      plinth.position.y = -0.26;
      plinth.receiveShadow = true;
      plinth.castShadow = true;
      this.boardGroup.add(plinth);

      // Inner dark groove bed
      const bedGeom = createRoundedBoxGeometry(boardW + 0.24, 0.22, boardH + 0.24, 0.04, 2);
      const bedMat = new THREE.MeshStandardMaterial({
        color: pal.grooveColor,
        roughness: 0.7,
        metalness: 0.08,
      });
      const bed = new THREE.Mesh(bedGeom, bedMat);
      bed.position.y = -0.09;
      bed.receiveShadow = true;
      this.boardGroup.add(bed);

      // Clean unobstructed coordinate rim labels (no strips covering letters!)
      const badgeGeom = new THREE.PlaneGeometry(0.46, 0.46);
      for (let c = 0; c < cols; c++) {
        const wPos = this.cellToWorld(c, 0, cols, rows);
        const letter = String.fromCharCode(65 + c);
        const tex = makeCoordBadgeTexture(letter, '#f1f5f9', 'rgba(15,23,42,0.68)');
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
        const plane = new THREE.Mesh(badgeGeom, mat);
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(wPos.x, -0.032, boardH / 2 + 0.44);
        this.boardGroup.add(plane);
      }
      for (let r = 0; r < rows; r++) {
        const wPos = this.cellToWorld(0, r, cols, rows);
        const tex = makeCoordBadgeTexture(String(r + 1), '#f1f5f9', 'rgba(15,23,42,0.68)');
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
        const plane = new THREE.Mesh(badgeGeom, mat);
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(-boardW / 2 - 0.44, -0.032, wPos.z);
        this.boardGroup.add(plane);
      }

      // Base ownership lookup across all players (1..N)
      const baseOwner = new Map();
      for (let pid = 1; pid <= state.config.playerCount; pid++) {
        (state.bases[pid] || []).forEach((b) => baseOwner.set(E.posKey(b), pid));
      }

      const tileGeom = createRoundedBoxGeometry(CELL_SIZE, TILE_HEIGHT, CELL_SIZE, 0.06, 3);
      const ringGeom = new THREE.RingGeometry(0.28, 0.39, 32);
      ringGeom.rotateX(-Math.PI / 2);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const pos = { col: c, row: r };
          const key = E.posKey(pos);
          const owner = baseOwner.get(key);

          const tileHex = pal.rainbowRows
            ? pal.tilePalette[(r + (c % 2)) % pal.tilePalette.length]
            : pal.tilePalette[(c + r) % pal.tilePalette.length];

          let tileColor = hexToThreeColor(tileHex);
          let emissive = new THREE.Color(0x000000);
          let emissiveIntensity = 0;

          if (owner) {
            const ownerHex = this._getPlayerConfig(state, owner).color;
            tileColor = mixColor(tileHex, ownerHex, 0.44);
            emissive = hexToThreeColor(ownerHex);
            emissiveIntensity = 0.16;
          }

          const mat = new THREE.MeshPhysicalMaterial({
            color: tileColor,
            emissive,
            emissiveIntensity,
            roughness: 0.32,
            metalness: 0.04,
            clearcoat: 0.45,
            clearcoatRoughness: 0.25,
          });

          const tile = new THREE.Mesh(tileGeom, mat);
          const wPos = this.cellToWorld(c, r, cols, rows);
          tile.position.set(wPos.x, 0, wPos.z);
          tile.receiveShadow = true;
          tile.castShadow = true;
          tile.userData = { type: 'tile', col: c, row: r, baseOwner: owner || null };
          this.tilesGroup.add(tile);
          this.tileMeshes.set(key, tile);

          if (owner) {
            const ringColor = this._getPlayerConfig(state, owner).color;
            const ringMat = new THREE.MeshBasicMaterial({
              color: hexToThreeColor(ringColor),
              transparent: true,
              opacity: 0.88,
              side: THREE.DoubleSide,
            });
            const ring = new THREE.Mesh(ringGeom, ringMat);
            ring.position.set(wPos.x, 0.086, wPos.z);
            ring.userData = { isBaseRing: true, owner };
            this.tilesGroup.add(ring);
          }
        }
      }

      // Build sculpted pawns using each player's color & chosen pawn shape
      for (const pawn of state.pawns) {
        const pCfg = this._getPlayerConfig(state, pawn.player);
        const group = this._createPawnMesh(pawn, pCfg);
        const wPos = this.cellToWorld(pawn.pos.col, pawn.pos.row, cols, rows);
        group.position.set(wPos.x, 0.08, wPos.z);
        this.pawnsGroup.add(group);
        this.pawnGroups.set(pawn.id, group);
      }

      // Build existing placed walls
      for (const wall of state.walls) {
        this._addWallMesh(wall, state, pal, false);
      }

      // Build exact synchronized 3D side wall racks
      this._rebuildWallRacks(state, pal);

      this.syncState(state);

      if (resetCamera) {
        this.setCameraPreset('iso', true);
      }
    }

    _createPawnMesh(pawn, pCfg) {
      const shape = pCfg.shape || 'classic';
      const wrapperGroup = new THREE.Group();
      const pieceMesh = root.GamePieces.createPiece(shape, {
        color: pCfg.color,
        isSecondPawn: pawn.index === 1,
        scale: 0.42,
      });

      pieceMesh.rotation.y = (pawn.player * 1.3 + pawn.index * 2.1) % (Math.PI * 2);
      wrapperGroup.add(pieceMesh);
      wrapperGroup.traverse((obj) => {
        obj.userData = { type: 'pawn', pawnId: pawn.id, player: pawn.player };
      });
      wrapperGroup.userData = { type: 'pawn', pawnId: pawn.id, player: pawn.player };

      // Build themed glowing smoke emitter attached to wrapperGroup (not click-pickable)
      const smokeProfile = root.GamePieces.getPieceSmokeProfile(shape, pCfg.color);
      const tex = smokeProfile.mode === 'pixel' ? this.pixelSmokeTexture : this.smokeTexture;
      const smokeGroup = new THREE.Group();
      const particles = [];
      const particleCount = 12;

      for (let i = 0; i < particleCount; i++) {
        const cHex = smokeProfile.colors[i % smokeProfile.colors.length];
        const spriteMat = new THREE.SpriteMaterial({
          map: tex,
          color: hexToThreeColor(cHex),
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.raycast = function () {};
        smokeGroup.add(sprite);

        particles.push({
          sprite,
          life: i / particleCount,
          angle: (i / particleCount) * Math.PI * 2 + Math.random() * 0.8,
          radius: smokeProfile.spread * (0.35 + Math.random() * 0.75),
          swirl: (i % 2 === 0 ? 1 : -1) * (0.9 + Math.random() * 0.8),
          speed: smokeProfile.speed * (0.85 + Math.random() * 0.35),
          baseScale: smokeProfile.scale * (0.55 + Math.random() * 0.25),
          maxScale: smokeProfile.scale * (1.25 + Math.random() * 0.45),
        });
      }

      wrapperGroup.add(smokeGroup);
      this.pawnEffects.set(pawn.id, {
        pieceMesh,
        profile: smokeProfile,
        particles,
      });

      return wrapperGroup;
    }

    _addWallMesh(wall, state, pal, animateDrop) {
      const { cols, rows } = state.config;
      const isH = wall.orientation === 'H';
      const colorHex = isH ? pal.hWallColor : pal.vWallColor;

      const geom = isH
        ? createRoundedBoxGeometry(WALL_LENGTH, WALL_HEIGHT, WALL_THICKNESS, 0.04, 2)
        : createRoundedBoxGeometry(WALL_THICKNESS, WALL_HEIGHT, WALL_LENGTH, 0.04, 2);

      const mat = new THREE.MeshPhysicalMaterial({
        color: hexToThreeColor(colorHex),
        emissive: hexToThreeColor(colorHex),
        emissiveIntensity: 0.08,
        roughness: 0.18,
        metalness: 0.1,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      });

      const group = new THREE.Group();
      const block = new THREE.Mesh(geom, mat);
      block.castShadow = true;
      block.receiveShadow = true;
      group.add(block);

      const capGeom = isH
        ? createRoundedBoxGeometry(WALL_LENGTH * 0.88, 0.06, WALL_THICKNESS * 0.55, 0.02, 2)
        : createRoundedBoxGeometry(WALL_THICKNESS * 0.55, 0.06, WALL_LENGTH * 0.88, 0.02, 2);
      const capMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: hexToThreeColor(colorHex),
        emissiveIntensity: 0.2,
        roughness: 0.2,
        metalness: 0.5,
      });
      const cap = new THREE.Mesh(capGeom, capMat);
      cap.position.y = WALL_HEIGHT / 2 + 0.01;
      group.add(cap);

      const wPos = this.wallToWorld(wall.col, wall.row, cols, rows);
      const targetY = 0.24;
      group.position.set(wPos.x, animateDrop ? targetY + 1.05 : targetY, wPos.z);

      this.wallsGroup.add(group);
      this.wallMeshes.set(wall.id, group);

      if (animateDrop) {
        this.wallAnimations.set(wall.id, {
          startTime: performance.now(),
          duration: 240,
          fromY: targetY + 1.05,
          toY: targetY,
        });
      }
    }

    /**
     * Renders an exact physical rack per player using REAL 1:1 board wall dimensions
     * (WALL_LENGTH x WALL_HEIGHT x WALL_THICKNESS) and true board-aligned H/V orientations,
     * omitting used blocks 1-by-1 so remaining vs empty slots stay 100% synced.
     */
    _rebuildWallRacks(state, pal) {
      this._clearGroup(this.racksGroup);
      this.rackHitTargets = [];

      const { cols, rows, playerCount } = state.config;
      const maxH = state.config.horizontalWallsPerPlayer;
      const maxV = state.config.verticalWallsPerPlayer;
      if (maxH === 0 && maxV === 0) return;

      const boardW = cols * STEP - GAP;
      const boardH = rows * STEP - GAP;

      // Exact 1:1 board wall geometries & metallic top caps
      const hSocketGeom = createRoundedBoxGeometry(WALL_LENGTH + 0.06, 0.05, WALL_THICKNESS + 0.06, 0.02, 1);
      const vSocketGeom = createRoundedBoxGeometry(WALL_THICKNESS + 0.06, 0.05, WALL_LENGTH + 0.06, 0.02, 1);
      const hBlockGeom = createRoundedBoxGeometry(WALL_LENGTH, WALL_HEIGHT, WALL_THICKNESS, 0.04, 2);
      const vBlockGeom = createRoundedBoxGeometry(WALL_THICKNESS, WALL_HEIGHT, WALL_LENGTH, 0.04, 2);
      const hCapGeom = createRoundedBoxGeometry(WALL_LENGTH * 0.88, 0.06, WALL_THICKNESS * 0.55, 0.02, 2);
      const vCapGeom = createRoundedBoxGeometry(WALL_THICKNESS * 0.55, 0.06, WALL_LENGTH * 0.88, 0.02, 2);

      const socketMat = new THREE.MeshStandardMaterial({
        color: pal.grooveColor,
        roughness: 0.85,
      });
      const hMat = new THREE.MeshPhysicalMaterial({
        color: hexToThreeColor(pal.hWallColor),
        emissive: hexToThreeColor(pal.hWallColor),
        emissiveIntensity: 0.08,
        roughness: 0.18,
        metalness: 0.1,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      });
      const vMat = new THREE.MeshPhysicalMaterial({
        color: hexToThreeColor(pal.vWallColor),
        emissive: hexToThreeColor(pal.vWallColor),
        emissiveIntensity: 0.08,
        roughness: 0.18,
        metalness: 0.1,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      });
      const hCapMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: hexToThreeColor(pal.hWallColor),
        emissiveIntensity: 0.2,
        roughness: 0.2,
        metalness: 0.5,
      });
      const vCapMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: hexToThreeColor(pal.vWallColor),
        emissiveIntensity: 0.2,
        roughness: 0.2,
        metalness: 0.5,
      });
      const trayMat = new THREE.MeshStandardMaterial({
        color: pal.frameColor,
        roughness: 0.5,
        metalness: 0.15,
      });

      const hDx = WALL_LENGTH + 0.26;
      const hDz = WALL_THICKNESS + 0.2;
      const vDx = WALL_THICKNESS + 0.2;
      const vDz = WALL_LENGTH + 0.26;

      // Build either a tall vertical tray (for West/East) or wide horizontal tray (for North/South/Ring)
      // WITHOUT rotating wall pieces, so H always aligns with World X and V always aligns with World Z!
      const buildPlayerTray = (pid, wideLayout) => {
        const pCfg = this._getPlayerConfig(state, pid);
        const rackGroup = new THREE.Group();

        const hCols = maxH <= 10 ? 1 : 2;
        const hRows = Math.max(1, Math.ceil(maxH / hCols));
        const hSectionW = maxH > 0 ? hCols * hDx : 0;
        const hSectionD = maxH > 0 ? hRows * hDz : 0;

        const vCols = Math.min(Math.max(1, maxV), wideLayout ? 8 : 10);
        const vRows = Math.max(1, Math.ceil(maxV / vCols));
        const vSectionW = maxV > 0 ? vCols * vDx : 0;
        const vSectionD = maxV > 0 ? vRows * vDz : 0;

        const gapBetween = maxH > 0 && maxV > 0 ? 0.42 : 0;
        const rackW = wideLayout
          ? Math.max(2.6, hSectionW + vSectionW + gapBetween + 0.65)
          : Math.max(2.7, Math.max(hSectionW, vSectionW) + 0.65);
        const rackD = wideLayout
          ? Math.max(2.7, Math.max(hSectionD, vSectionD) + 0.72)
          : Math.max(2.6, hSectionD + vSectionD + gapBetween + 0.72);

        const trayGeom = createRoundedBoxGeometry(rackW, 0.22, rackD, 0.08, 2);
        const tray = new THREE.Mesh(trayGeom, trayMat);
        tray.receiveShadow = true;
        tray.castShadow = true;
        rackGroup.add(tray);

        // Player colored identification strip along edge of tray
        const badgeBarGeom = createRoundedBoxGeometry(rackW * 0.78, 0.07, 0.14, 0.025, 2);
        const badgeBarMat = new THREE.MeshStandardMaterial({
          color: hexToThreeColor(pCfg.color),
          emissive: hexToThreeColor(pCfg.color),
          emissiveIntensity: 0.35,
          roughness: 0.25,
        });
        const badgeBar = new THREE.Mesh(badgeBarGeom, badgeBarMat);
        badgeBar.position.set(0, 0.12, -rackD / 2 + 0.15);
        rackGroup.add(badgeBar);

        const remH = state.supply[pid] ? state.supply[pid].H : 0;
        const remV = state.supply[pid] ? state.supply[pid].V : 0;

        const addSlotAndBlock = (isH, sx, sz, hasBlock) => {
          const socket = new THREE.Mesh(isH ? hSocketGeom : vSocketGeom, socketMat);
          socket.position.set(sx, 0.1, sz);
          socket.userData = { type: 'rackWall', player: pid, orientation: isH ? 'H' : 'V' };
          rackGroup.add(socket);
          this.rackHitTargets.push(socket);

          if (hasBlock) {
            const wallY = 0.11 + WALL_HEIGHT / 2;
            const block = new THREE.Mesh(isH ? hBlockGeom : vBlockGeom, isH ? hMat : vMat);
            block.position.set(sx, wallY, sz);
            block.castShadow = true;
            block.receiveShadow = true;
            block.userData = { type: 'rackWall', player: pid, orientation: isH ? 'H' : 'V' };
            rackGroup.add(block);
            this.rackHitTargets.push(block);

            const cap = new THREE.Mesh(isH ? hCapGeom : vCapGeom, isH ? hCapMat : vCapMat);
            cap.position.set(sx, wallY + WALL_HEIGHT / 2 + 0.01, sz);
            cap.userData = { type: 'rackWall', player: pid, orientation: isH ? 'H' : 'V' };
            rackGroup.add(cap);
            this.rackHitTargets.push(cap);
          }
        };

        if (wideLayout) {
          const contentTopZ = 0.12;
          const leftStartX = -rackW / 2 + 0.32 + hSectionW / 2;
          for (let i = 0; i < maxH; i++) {
            const cIdx = i % hCols;
            const rIdx = Math.floor(i / hCols);
            const sx = leftStartX + (cIdx - (hCols - 1) / 2) * hDx;
            const sz = contentTopZ + (rIdx - (hRows - 1) / 2) * hDz;
            addSlotAndBlock(true, sx, sz, i < remH);
          }

          const rightStartX = -rackW / 2 + 0.32 + hSectionW + gapBetween + vSectionW / 2;
          for (let i = 0; i < maxV; i++) {
            const cIdx = i % vCols;
            const rIdx = Math.floor(i / vCols);
            const sx = rightStartX + (cIdx - (vCols - 1) / 2) * vDx;
            const sz = contentTopZ + (rIdx - (vRows - 1) / 2) * vDz;
            addSlotAndBlock(false, sx, sz, i < remV);
          }
        } else {
          const topStartZ = -rackD / 2 + 0.44;
          for (let i = 0; i < maxH; i++) {
            const cIdx = i % hCols;
            const rIdx = Math.floor(i / hCols);
            const sx = (cIdx - (hCols - 1) / 2) * hDx;
            const sz = topStartZ + (rIdx + 0.5) * hDz;
            addSlotAndBlock(true, sx, sz, i < remH);
          }

          const vStartZ = topStartZ + hSectionD + gapBetween;
          for (let i = 0; i < maxV; i++) {
            const cIdx = i % vCols;
            const rIdx = Math.floor(i / vCols);
            const sx = (cIdx - (vCols - 1) / 2) * vDx;
            const sz = vStartZ + (rIdx + 0.5) * vDz;
            addSlotAndBlock(false, sx, sz, i < remV);
          }
        }

        return { rackGroup, rackW, rackD };
      };

      for (let pid = 1; pid <= playerCount; pid++) {
        if (playerCount === 2) {
          const { rackGroup, rackW } = buildPlayerTray(pid, false);
          const sign = pid === 1 ? -1 : 1;
          rackGroup.position.set(sign * (boardW / 2 + 1.45 + rackW / 2), -0.34, 0);
          this.racksGroup.add(rackGroup);
        } else if (playerCount <= 4) {
          if (pid === 1) {
            const { rackGroup, rackD } = buildPlayerTray(pid, true);
            rackGroup.position.set(0, -0.34, boardH / 2 + 1.55 + rackD / 2);
            this.racksGroup.add(rackGroup);
          } else if (pid === 2) {
            const { rackGroup, rackD } = buildPlayerTray(pid, true);
            rackGroup.position.set(0, -0.34, -(boardH / 2 + 1.55 + rackD / 2));
            this.racksGroup.add(rackGroup);
          } else if (pid === 3) {
            const { rackGroup, rackW } = buildPlayerTray(pid, false);
            rackGroup.position.set(-(boardW / 2 + 1.55 + rackW / 2), -0.34, 0);
            this.racksGroup.add(rackGroup);
          } else {
            const { rackGroup, rackW } = buildPlayerTray(pid, false);
            rackGroup.position.set(boardW / 2 + 1.55 + rackW / 2, -0.34, 0);
            this.racksGroup.add(rackGroup);
          }
        } else {
          const { rackGroup, rackW, rackD } = buildPlayerTray(pid, true);
          const angle = -Math.PI / 2 + ((pid - 1) * 2 * Math.PI) / playerCount;
          const radius = Math.max(boardW, boardH) * 0.58 + Math.max(rackW, rackD) * 0.65 + 1.85;
          rackGroup.position.set(Math.cos(angle) * radius, -0.34, -Math.sin(angle) * radius);
          this.racksGroup.add(rackGroup);
        }
      }
    }

    syncState(state, animateLastMove) {
      if (!state) return;
      const needsRebuild =
        !this.state ||
        this.state.config.cols !== state.config.cols ||
        this.state.config.rows !== state.config.rows ||
        this.state.config.playerCount !== state.config.playerCount ||
        this.state.config.pawnsPerPlayer !== state.config.pawnsPerPlayer ||
        this.state.config.horizontalWallsPerPlayer !== state.config.horizontalWallsPerPlayer ||
        this.state.config.verticalWallsPerPlayer !== state.config.verticalWallsPerPlayer ||
        this.state.config.themeId !== state.config.themeId ||
        JSON.stringify(this.state.config.players) !== JSON.stringify(state.config.players) ||
        JSON.stringify(this.state.config.customColors) !==
          JSON.stringify(state.config.customColors);

      if (needsRebuild) {
        this.rebuildBoard(state, true);
        return;
      }

      const prevState = this.state;
      this.state = state;
      const pal = this._getActivePalette(state);
      const { cols, rows } = state.config;

      for (const pawn of state.pawns) {
        const group = this.pawnGroups.get(pawn.id);
        if (!group) continue;
        const prevPawn = prevState.pawns.find((p) => p.id === pawn.id);
        const wDest = this.cellToWorld(pawn.pos.col, pawn.pos.row, cols, rows);

        if (
          animateLastMove &&
          prevPawn &&
          !E.posEq(prevPawn.pos, pawn.pos) &&
          state.history.length > 0
        ) {
          const lastRec = state.history[state.history.length - 1];
          const waypoints =
            lastRec && lastRec.pawnId === pawn.id && lastRec.path
              ? [prevPawn.pos].concat(lastRec.path)
              : [prevPawn.pos, pawn.pos];
          this.pawnAnimations.set(pawn.id, {
            startTime: performance.now(),
            stepDuration: 190,
            waypoints: waypoints.map((pt) => this.cellToWorld(pt.col, pt.row, cols, rows)),
            jumped: Boolean(lastRec && lastRec.jumped),
          });
        } else if (!this.pawnAnimations.has(pawn.id)) {
          group.position.set(wDest.x, 0.08, wDest.z);
        }
      }

      const currentWallIds = new Set(state.walls.map((w) => w.id));
      for (const [id, mesh] of this.wallMeshes.entries()) {
        if (!currentWallIds.has(id)) {
          this.wallsGroup.remove(mesh);
          this.wallMeshes.delete(id);
        }
      }
      for (const wall of state.walls) {
        if (!this.wallMeshes.has(wall.id)) {
          this._addWallMesh(wall, state, pal, true);
        }
      }

      // Synchronize 3D side wall racks whenever any player's supply changes
      let supplyChanged = false;
      for (let pid = 1; pid <= state.config.playerCount; pid++) {
        if (
          !prevState.supply[pid] ||
          prevState.supply[pid].H !== state.supply[pid].H ||
          prevState.supply[pid].V !== state.supply[pid].V
        ) {
          supplyChanged = true;
          break;
        }
      }
      if (supplyChanged) {
        this._rebuildWallRacks(state, pal);
      }

      this._rebuildValidMoveMarkers();
      this.clearHint();
    }

    setWallOrientation(orientation) {
      this.wallOrientation = orientation;
      this._updateGhostWall();
    }

    setInteractive(interactive) {
      this.isInteractive = interactive;
      if (!interactive) {
        this.ghostWallGroup.visible = false;
        this.hoveredMoveDest = null;
        this._clearGroup(this.pathPreviewGroup);
      }
    }

    showHint(hint) {
      this.clearHint();
      this.activeHint = hint;
      if (!hint || !this.state) return;

      const pal = this._getActivePalette(this.state);
      const { cols, rows } = this.state.config;

      if (hint.type === 'move') {
        const wPos = this.cellToWorld(hint.move.dest.col, hint.move.dest.row, cols, rows);
        const ringGeom = new THREE.RingGeometry(0.32, 0.44, 36);
        ringGeom.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: hexToThreeColor(pal.hintColor),
          transparent: true,
          opacity: 0.95,
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(ringGeom, ringMat);
        ring.position.set(wPos.x, 0.13, wPos.z);
        ring.userData.pulse = true;
        this.hintGroup.add(ring);
      } else if (hint.type === 'wall') {
        const isH = hint.orientation === 'H';
        const geom = isH
          ? createRoundedBoxGeometry(WALL_LENGTH, WALL_HEIGHT, WALL_THICKNESS, 0.04, 2)
          : createRoundedBoxGeometry(WALL_THICKNESS, WALL_HEIGHT, WALL_LENGTH, 0.04, 2);
        const mat = new THREE.MeshBasicMaterial({
          color: hexToThreeColor(pal.hintColor),
          transparent: true,
          opacity: 0.65,
        });
        const mesh = new THREE.Mesh(geom, mat);
        const wPos = this.wallToWorld(hint.col, hint.row, cols, rows);
        mesh.position.set(wPos.x, 0.34, wPos.z);
        mesh.userData.pulse = true;
        this.hintGroup.add(mesh);
      }
    }

    clearHint() {
      this.activeHint = null;
      this._clearGroup(this.hintGroup);
    }

    _rebuildValidMoveMarkers() {
      this._clearGroup(this.markersGroup);
      this.destMarkerMeshes.clear();
      this._clearGroup(this.pathPreviewGroup);

      if (!this.state || this.state.phase !== 'move' || !this.state.selectedPawnId) return;
      if (!E.isPlayerHuman(this.state, this.state.turn)) return;

      const pal = this._getActivePalette(this.state);
      const { cols, rows } = this.state.config;
      const moves = E.getValidPawnMoves(this.state, this.state.selectedPawnId);

      const discGeom = new THREE.CylinderGeometry(0.32, 0.32, 0.035, 32);
      const ringGeom = new THREE.RingGeometry(0.35, 0.42, 32);
      ringGeom.rotateX(-Math.PI / 2);

      for (const move of moves) {
        const wPos = this.cellToWorld(move.dest.col, move.dest.row, cols, rows);
        const colorHex = move.jumped ? pal.highlightJump : pal.highlightValid;

        const group = new THREE.Group();
        const discMat = new THREE.MeshBasicMaterial({
          color: hexToThreeColor(colorHex),
          transparent: true,
          opacity: 0.48,
        });
        const disc = new THREE.Mesh(discGeom, discMat);
        disc.position.y = 0.02;
        group.add(disc);

        const ringMat = new THREE.MeshBasicMaterial({
          color: hexToThreeColor(colorHex),
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(ringGeom, ringMat);
        ring.position.y = 0.03;
        group.add(ring);

        group.position.set(wPos.x, 0.088, wPos.z);
        group.userData = { type: 'moveMarker', move };
        disc.userData = { type: 'moveMarker', move };
        ring.userData = { type: 'moveMarker', move };

        this.markersGroup.add(group);
        this.destMarkerMeshes.set(E.posKey(move.dest), group);
      }
    }

    _updatePathPreview(move) {
      this._clearGroup(this.pathPreviewGroup);
      if (!move || !this.state) return;

      const pawn = this.state.pawns.find((p) => p.id === this.state.selectedPawnId);
      if (!pawn) return;

      const pal = this._getActivePalette(this.state);
      const { cols, rows } = this.state.config;
      const colorHex = move.jumped ? pal.highlightJump : pal.highlightValid;
      const fullPts = [pawn.pos].concat(move.path);

      const dotMat = new THREE.MeshBasicMaterial({
        color: hexToThreeColor(colorHex),
        transparent: true,
        opacity: 0.85,
      });

      for (let i = 0; i < fullPts.length - 1; i++) {
        const a = this.cellToWorld(fullPts[i].col, fullPts[i].row, cols, rows);
        const b = this.cellToWorld(fullPts[i + 1].col, fullPts[i + 1].row, cols, rows);
        const steps = 4;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const x = a.x + (b.x - a.x) * t;
          const z = a.z + (b.z - a.z) * t;
          const arc = Math.sin(t * Math.PI) * (move.jumped && i === 0 ? 0.55 : 0.22);
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), dotMat);
          dot.position.set(x, 0.16 + arc, z);
          this.pathPreviewGroup.add(dot);
        }
      }
    }

    _updateGhostWall() {
      if (
        !this.state ||
        !this.isInteractive ||
        this.state.phase !== 'wall' ||
        !this.hoveredWallSlot
      ) {
        this.ghostWallGroup.visible = false;
        if (this.callbacks.onWallHoverInfo) {
          this.callbacks.onWallHoverInfo(null);
        }
        return;
      }

      const { cols, rows } = this.state.config;
      const { col, row } = this.hoveredWallSlot;
      const validation = E.validateWallPlacement(
        this.state,
        col,
        row,
        this.wallOrientation,
        this.state.turn
      );

      const pal = this._getActivePalette(this.state);
      const meshH = this.ghostWallGroup.getObjectByName('ghostH');
      const meshV = this.ghostWallGroup.getObjectByName('ghostV');
      meshH.visible = this.wallOrientation === 'H';
      meshV.visible = this.wallOrientation === 'V';

      const mat = this.ghostWallGroup.userData.mat;
      if (validation.valid) {
        const cHex = this.wallOrientation === 'H' ? pal.hWallColor : pal.vWallColor;
        mat.color.set(cHex);
        mat.emissive.set(cHex);
        mat.emissiveIntensity = 0.5;
        mat.opacity = 0.68;
      } else {
        mat.color.set('#ef4444');
        mat.emissive.set('#dc2626');
        mat.emissiveIntensity = 0.65;
        mat.opacity = 0.6;
      }

      const wPos = this.wallToWorld(col, row, cols, rows);
      this.ghostWallGroup.position.set(wPos.x, 0.34, wPos.z);
      this.ghostWallGroup.visible = true;

      if (this.callbacks.onWallHoverInfo) {
        this.callbacks.onWallHoverInfo({
          col,
          row,
          orientation: this.wallOrientation,
          ...validation,
        });
      }
    }

    setCameraPreset(preset, instant) {
      if (!this.state) return;
      const { cols, rows, playerCount } = this.state.config;
      const span = Math.max(cols * STEP, rows * STEP);
      const extraPad = playerCount >= 5 ? 11.5 : playerCount >= 3 ? 7.8 : 4.8;
      const dist = Math.max(13.5, (span + extraPad) * 1.15);

      let targetPos;
      if (preset === 'top') {
        targetPos = new THREE.Vector3(0, dist * 1.18, dist * 0.06);
      } else {
        targetPos = new THREE.Vector3(dist * 0.4, dist * 0.84, dist * 0.78);
      }

      const targetLook = new THREE.Vector3(0, 0, 0);

      if (instant) {
        this.camera.position.copy(targetPos);
        this.controls.target.copy(targetLook);
        this.controls.update();
        this.cameraTween = null;
      } else {
        this.cameraTween = {
          startPos: this.camera.position.clone(),
          endPos: targetPos,
          startTarget: this.controls.target.clone(),
          endTarget: targetLook,
          startTime: performance.now(),
          duration: 520,
        };
      }
    }

    _bindEvents() {
      const dom = this.renderer.domElement;

      this._onResize = () => {
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
      };
      window.addEventListener('resize', this._onResize);

      this._onPointerMove = (ev) => {
        const rect = dom.getBoundingClientRect();
        this.pointerNDC.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNDC.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        this._handleHover();
      };

      this._onPointerDown = (ev) => {
        this.pointerDownPos = { x: ev.clientX, y: ev.clientY, button: ev.button };
      };

      this._onPointerUp = (ev) => {
        if (!this.pointerDownPos) return;
        const dx = ev.clientX - this.pointerDownPos.x;
        const dy = ev.clientY - this.pointerDownPos.y;
        const dist = Math.hypot(dx, dy);
        const btn = this.pointerDownPos.button;
        this.pointerDownPos = null;

        if (dist > 6) return;

        const rect = dom.getBoundingClientRect();
        this.pointerNDC.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNDC.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

        if (btn === 2) {
          if (this.state && this.state.phase === 'wall' && this.isInteractive) {
            if (this.callbacks.onFlipWallOrientation) {
              this.callbacks.onFlipWallOrientation();
            }
          }
          return;
        }

        if (btn === 0) {
          this._handleClick();
        }
      };

      this._onContextMenu = (ev) => {
        ev.preventDefault();
      };

      dom.addEventListener('pointermove', this._onPointerMove);
      dom.addEventListener('pointerdown', this._onPointerDown);
      dom.addEventListener('pointerup', this._onPointerUp);
      dom.addEventListener('contextmenu', this._onContextMenu);
    }

    _handleHover() {
      if (!this.state || !this.isInteractive) {
        this.renderer.domElement.style.cursor = 'grab';
        return;
      }

      this.raycaster.setFromCamera(this.pointerNDC, this.camera);

      if (this.state.phase === 'wall' && this.rackHitTargets.length > 0) {
        const rackHits = this.raycaster.intersectObjects(this.rackHitTargets, false);
        if (rackHits.length > 0) {
          const hitData = rackHits[0].object.userData;
          if (hitData.player === this.state.turn) {
            this.renderer.domElement.style.cursor = 'pointer';
            this.hoveredWallSlot = null;
            this._updateGhostWall();
            return;
          }
        }
      }

      if (this.state.phase === 'move') {
        this.hoveredWallSlot = null;
        this._updateGhostWall();

        const markerList = Array.from(this.destMarkerMeshes.values());
        const markerHits = this.raycaster.intersectObjects(markerList, true);
        if (markerHits.length > 0) {
          const move = markerHits[0].object.userData.move;
          if (move) {
            this.hoveredMoveDest = E.posKey(move.dest);
            this._updatePathPreview(move);
            this.renderer.domElement.style.cursor = 'pointer';
            return;
          }
        }

        const tileHits = this.raycaster.intersectObjects(this.tilesGroup.children, false);
        if (tileHits.length > 0) {
          const ud = tileHits[0].object.userData;
          if (ud && ud.type === 'tile') {
            const key = ud.col + ',' + ud.row;
            const marker = this.destMarkerMeshes.get(key);
            if (marker) {
              this.hoveredMoveDest = key;
              this._updatePathPreview(marker.userData.move);
              this.renderer.domElement.style.cursor = 'pointer';
              return;
            }
          }
        }

        const pawnHits = this.raycaster.intersectObjects(this.pawnsGroup.children, true);
        if (pawnHits.length > 0) {
          const ud = pawnHits[0].object.userData;
          if (ud && ud.type === 'pawn' && ud.player === this.state.turn) {
            this.hoveredPawnId = ud.pawnId;
            this.hoveredMoveDest = null;
            this._clearGroup(this.pathPreviewGroup);
            this.renderer.domElement.style.cursor = 'pointer';
            return;
          }
        }

        this.hoveredPawnId = null;
        this.hoveredMoveDest = null;
        this._clearGroup(this.pathPreviewGroup);
        this.renderer.domElement.style.cursor = 'grab';
      } else if (this.state.phase === 'wall') {
        const hitPt = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(this.boardPlane, hitPt)) {
          const { cols, rows } = this.state.config;
          const boardW = cols * STEP;
          const boardH = rows * STEP;
          if (
            Math.abs(hitPt.x) <= boardW / 2 + 0.35 &&
            Math.abs(hitPt.z) <= boardH / 2 + 0.35
          ) {
            this.hoveredWallSlot = this.worldToWallSlot(hitPt.x, hitPt.z, cols, rows);
            this._updateGhostWall();
            this.renderer.domElement.style.cursor = 'crosshair';
            return;
          }
        }
        this.hoveredWallSlot = null;
        this._updateGhostWall();
        this.renderer.domElement.style.cursor = 'grab';
      }
    }

    _handleClick() {
      if (!this.state || !this.isInteractive) return;
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);

      if (this.state.phase === 'move') {
        const pawnHits = this.raycaster.intersectObjects(this.pawnsGroup.children, true);
        if (pawnHits.length > 0) {
          const ud = pawnHits[0].object.userData;
          if (ud && ud.type === 'pawn' && ud.player === this.state.turn) {
            if (this.callbacks.onSelectPawn) {
              this.callbacks.onSelectPawn(ud.pawnId);
            }
            return;
          }
        }

        const markerHits = this.raycaster.intersectObjects(
          Array.from(this.destMarkerMeshes.values()),
          true
        );
        if (markerHits.length > 0 && markerHits[0].object.userData.move) {
          if (this.callbacks.onMovePawn) {
            this.callbacks.onMovePawn(markerHits[0].object.userData.move);
          }
          return;
        }

        const tileHits = this.raycaster.intersectObjects(this.tilesGroup.children, false);
        if (tileHits.length > 0) {
          const ud = tileHits[0].object.userData;
          if (ud && ud.type === 'tile') {
            const key = ud.col + ',' + ud.row;
            const marker = this.destMarkerMeshes.get(key);
            if (marker && this.callbacks.onMovePawn) {
              this.callbacks.onMovePawn(marker.userData.move);
            }
          }
        }
      } else if (this.state.phase === 'wall') {
        const rackHits = this.raycaster.intersectObjects(this.rackHitTargets, false);
        if (rackHits.length > 0) {
          const ud = rackHits[0].object.userData;
          if (ud.player === this.state.turn && this.callbacks.onSelectWallOrientation) {
            this.callbacks.onSelectWallOrientation(ud.orientation);
            return;
          }
        }

        const hitPt = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(this.boardPlane, hitPt)) {
          const { cols, rows } = this.state.config;
          const boardW = cols * STEP;
          const boardH = rows * STEP;
          if (
            Math.abs(hitPt.x) <= boardW / 2 + 0.35 &&
            Math.abs(hitPt.z) <= boardH / 2 + 0.35
          ) {
            const slot = this.worldToWallSlot(hitPt.x, hitPt.z, cols, rows);
            if (this.callbacks.onPlaceWall) {
              this.callbacks.onPlaceWall(slot.col, slot.row, this.wallOrientation);
            }
          }
        }
      }
    }

    _animate() {
      this._rafId = requestAnimationFrame(() => this._animate());
      const now = performance.now();
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      if (this.cameraTween) {
        const t = Math.min(1, (now - this.cameraTween.startTime) / this.cameraTween.duration);
        const ease = 1 - Math.pow(1 - t, 3);
        this.camera.position.lerpVectors(
          this.cameraTween.startPos,
          this.cameraTween.endPos,
          ease
        );
        this.controls.target.lerpVectors(
          this.cameraTween.startTarget,
          this.cameraTween.endTarget,
          ease
        );
        if (t >= 1) this.cameraTween = null;
      }

      if (this.state) {
        const humanTurn = E.isPlayerHuman(this.state, this.state.turn);

        for (const pawn of this.state.pawns) {
          const group = this.pawnGroups.get(pawn.id);
          if (!group) continue;

          const anim = this.pawnAnimations.get(pawn.id);
          if (anim) {
            const numSteps = anim.waypoints.length - 1;
            const totalDur = numSteps * anim.stepDuration;
            const rawT = Math.min(1, (now - anim.startTime) / totalDur);
            const scaled = rawT * numSteps;
            const stepIdx = Math.min(numSteps - 1, Math.floor(scaled));
            const localT = scaled - stepIdx;
            const smooth = localT * localT * (3 - 2 * localT);

            const from = anim.waypoints[stepIdx];
            const to = anim.waypoints[stepIdx + 1];
            const arcHeight = anim.jumped && stepIdx === 0 ? 0.92 : 0.45;
            const y = 0.08 + Math.sin(localT * Math.PI) * arcHeight;

            group.position.set(
              from.x + (to.x - from.x) * smooth,
              y,
              from.z + (to.z - from.z) * smooth
            );

            if (rawT >= 1) {
              this.pawnAnimations.delete(pawn.id);
              group.position.set(to.x, 0.08, to.z);
              group.scale.set(1, 1, 1);
            }
          } else {
            const isSelected =
              this.state.phase === 'move' &&
              this.state.selectedPawnId === pawn.id &&
              humanTurn;
            const isHovered = this.hoveredPawnId === pawn.id;
            const targetY = isSelected
              ? 0.24 + Math.sin(elapsed * 4.2) * 0.045
              : isHovered
              ? 0.16
              : 0.08;
            group.position.y += (targetY - group.position.y) * 0.22;
            const targetScale = isHovered ? 1.07 : isSelected ? 1.04 : 1.0;
            const s = group.scale.x + (targetScale - group.scale.x) * 0.2;
            group.scale.set(s, s, s);
          }

          // Slow continuous in-place piece rotation + themed glowing smoke update
          const fx = this.pawnEffects.get(pawn.id);
          if (fx) {
            fx.pieceMesh.rotation.y += dt * fx.profile.spin;

            const isActiveGlow =
              (this.state.phase === 'move' &&
                this.state.selectedPawnId === pawn.id &&
                humanTurn) ||
              this.hoveredPawnId === pawn.id;
            const peakOpacity = isActiveGlow ? 0.56 : 0.4;
            const riseHeight = fx.profile.yMax - fx.profile.yMin;

            for (const p of fx.particles) {
              p.life += dt * p.speed;
              if (p.life >= 1) {
                p.life -= 1;
                p.angle = Math.random() * Math.PI * 2;
                p.radius = fx.profile.spread * (0.35 + Math.random() * 0.75);
              }

              const t = p.life;
              const curAngle = p.angle + t * p.swirl * 2.2;
              const radialSpread = p.radius * (0.55 + t * 0.9);
              const px = Math.cos(curAngle) * radialSpread;
              const pz = Math.sin(curAngle) * radialSpread;
              const py = fx.profile.yMin + t * riseHeight;

              p.sprite.position.set(px, py, pz);
              const curScale = p.baseScale + (p.maxScale - p.baseScale) * t;
              p.sprite.scale.set(curScale, curScale, 1);

              const fadeIn = Math.min(1, t / 0.22);
              const fadeOut = Math.pow(1 - t, 1.35);
              p.sprite.material.opacity = peakOpacity * fadeIn * fadeOut;
            }
          }
        }

        if (this.state.phase === 'move' && this.state.selectedPawnId && humanTurn) {
          const selGroup = this.pawnGroups.get(this.state.selectedPawnId);
          if (selGroup) {
            this.selectionHalo.visible = true;
            this.selectionHalo.position.set(selGroup.position.x, 0.092, selGroup.position.z);
            const pulse = 1 + Math.sin(elapsed * 5) * 0.07;
            this.selectionHalo.scale.set(pulse, pulse, 1);
          }
        } else {
          this.selectionHalo.visible = false;
        }
      }

      for (const [id, anim] of this.wallAnimations.entries()) {
        const mesh = this.wallMeshes.get(id);
        if (!mesh) {
          this.wallAnimations.delete(id);
          continue;
        }
        const t = Math.min(1, (now - anim.startTime) / anim.duration);
        const easeOut = 1 - Math.pow(1 - t, 3);
        mesh.position.y = anim.fromY + (anim.toY - anim.fromY) * easeOut;
        if (t >= 1) {
          mesh.position.y = anim.toY;
          this.wallAnimations.delete(id);
        }
      }

      for (const [key, marker] of this.destMarkerMeshes.entries()) {
        const isHovered = this.hoveredMoveDest === key;
        const baseScale = isHovered ? 1.18 : 1 + Math.sin(elapsed * 4.5) * 0.05;
        marker.scale.set(baseScale, 1, baseScale);
        marker.position.y = isHovered ? 0.13 : 0.088;
      }

      for (const child of this.hintGroup.children) {
        if (child.userData.pulse) {
          const p = 1 + Math.sin(elapsed * 6) * 0.1;
          child.scale.set(p, p, p);
        }
      }

      if (this.ghostWallGroup.visible) {
        this.ghostWallGroup.position.y = 0.34 + Math.sin(elapsed * 5) * 0.035;
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }

    dispose() {
      cancelAnimationFrame(this._rafId);
      window.removeEventListener('resize', this._onResize);
      const dom = this.renderer.domElement;
      dom.removeEventListener('pointermove', this._onPointerMove);
      dom.removeEventListener('pointerdown', this._onPointerDown);
      dom.removeEventListener('pointerup', this._onPointerUp);
      dom.removeEventListener('contextmenu', this._onContextMenu);
      if (this.smokeTexture) this.smokeTexture.dispose();
      if (this.pixelSmokeTexture) this.pixelSmokeTexture.dispose();
      this.controls.dispose();
      this.renderer.dispose();
    }
  }

  root.BlockadeScene3D = BlockadeScene3D;
})(typeof window !== 'undefined' ? window : globalThis);
