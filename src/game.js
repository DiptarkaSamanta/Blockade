(function (root) {
  'use strict';

  const P = root.BlockadePresets;
  const E = root.BlockadeEngine;
  const AI = root.BlockadeAI;
  const SFX = root.BlockadeAudio;

  let config = P.createDefaultConfig();
  let state = E.createInitialGameState(config);
  let wallOrientation = 'H';
  let elapsedSeconds = 0;
  let timerInterval = null;
  let aiTimeout = null;
  let toastTimeout = null;
  let studioDraft = null;
  let scene3d = null;

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => el.classList.remove('show'), 2300);
  }

  function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function startTimer() {
    clearInterval(timerInterval);
    elapsedSeconds = 0;
    $('stat-timer').textContent = '00:00';
    timerInterval = setInterval(() => {
      if (state.phase !== 'finished') {
        elapsedSeconds++;
        $('stat-timer').textContent = formatTime(elapsedSeconds);
      }
    }, 1000);
  }

  function getActiveWallColors() {
    const theme = P.THEMES[state.config.themeId] || P.THEMES['candy-pop'];
    const c = state.config.customColors || {};
    return {
      theme,
      hWallColor: c.hWallColor || theme.hWallColor,
      vWallColor: c.vWallColor || theme.vWallColor,
    };
  }

  function getPlayerInfo(pid) {
    const cfg = (state.config.players && state.config.players[pid - 1]) || {
      id: pid,
      name: `Player ${pid}`,
      isAI: false,
      color: P.DEFAULT_PLAYER_COLORS[(pid - 1) % P.DEFAULT_PLAYER_COLORS.length],
      shape: 'classic',
    };
    const shapeMeta = P.PAWN_SHAPES.find((s) => s.id === cfg.shape) || P.PAWN_SHAPES[0];
    const displayName = cfg.isAI ? `P${pid} · AI` : `Player ${pid}`;
    return { ...cfg, shapeIcon: shapeMeta.icon, displayName };
  }

  function ensureAvailableWallOrientation() {
    const supply = state.supply[state.turn];
    if (supply[wallOrientation] <= 0) {
      wallOrientation = supply.H > 0 ? 'H' : 'V';
      scene3d.setWallOrientation(wallOrientation);
    }
  }

  function getPlayerGoalLabel(pid) {
    const targetList = state.targets[pid];
    const pawns = state.pawns.filter((p) => p.player === pid);
    const dists = pawns.map((p) =>
      E.shortestCellDistance(state.config.cols, state.config.rows, p.pos, targetList, state.walls)
    );
    if (state.config.winCondition === 'all') {
      const atBaseCount = dists.filter((d) => d === 0).length;
      if (atBaseCount === pawns.length) return 'All at Goal!';
      const rem = Math.max(...dists);
      return `${atBaseCount}/${pawns.length} at Goal • ${rem} steps`;
    }
    const minDist = Math.min(...dists);
    return minDist === 0 ? 'Reached Goal!' : `Goal: ${minDist} ${minDist === 1 ? 'step' : 'steps'}`;
  }

  function updateUI() {
    const { theme, hWallColor, vWallColor } = getActiveWallColors();
    document.getElementById('app').style.background = theme.cssBg;

    const currentPlayerInfo = getPlayerInfo(state.turn);
    const isAITurn = currentPlayerInfo.isAI && state.phase !== 'finished';
    scene3d.setInteractive(!isAITurn && state.phase !== 'finished');

    // Header stats & labels
    $('header-size-label').textContent = `${state.config.cols}×${state.config.rows} • ${state.config.playerCount}P`;
    $('stat-turn').textContent = `T${state.turnNumber}`;
    $('stat-walls').textContent = String(state.walls.length);

    const hasAI = state.config.players.some((p) => p.isAI);
    $('btn-mode-ai').classList.toggle('active', hasAI);
    $('btn-mode-pvp').classList.toggle('active', !hasAI);

    const matchedPreset = P.BOARD_PRESETS.find(
      (bp) =>
        bp.cols === state.config.cols &&
        bp.rows === state.config.rows &&
        bp.playerCount === state.config.playerCount &&
        bp.pawnsPerPlayer === state.config.pawnsPerPlayer
    );
    $('preset-select').value = matchedPreset ? matchedPreset.id : 'custom';

    // Turn banner
    const turnDot = $('turn-dot');
    turnDot.style.background = currentPlayerInfo.color;

    if (state.phase === 'finished') {
      const winInfo = getPlayerInfo(state.winner);
      $('turn-text').textContent = `🏆 ${winInfo.displayName} Wins!`;
    } else if (isAITurn) {
      $('turn-text').textContent = `🤖 ${currentPlayerInfo.displayName} is thinking...`;
    } else if (state.phase === 'move') {
      $('turn-text').textContent = `${currentPlayerInfo.displayName} • Step 1: Move a Pawn`;
    } else {
      $('turn-text').textContent = `${currentPlayerInfo.displayName} • Step 2: Place a Wall`;
    }

    // Synchronized H & V wall counts for active player
    const maxH = state.config.horizontalWallsPerPlayer;
    const maxV = state.config.verticalWallsPerPlayer;
    const curSupply = state.supply[state.turn] || { H: 0, V: 0 };
    const curUsedH = maxH - curSupply.H;
    const curUsedV = maxV - curSupply.V;

    $('sync-swatch-h').style.background = hWallColor;
    $('sync-swatch-v').style.background = vWallColor;
    $('sync-h-rem').textContent = String(curSupply.H);
    $('sync-h-used').textContent = String(curUsedH);
    $('sync-v-rem').textContent = String(curSupply.V);
    $('sync-v-used').textContent = String(curUsedV);

    // Action HUD
    const phaseBadge = $('hud-phase-badge');
    const moveControls = $('hud-move-controls');
    const wallControls = $('hud-wall-controls');

    if (isAITurn) {
      phaseBadge.className = 'phase-badge ai';
      phaseBadge.textContent = `${currentPlayerInfo.displayName.toUpperCase()} TURN`;
      $('hud-subhint').textContent = 'Calculating optimal tactic...';
      moveControls.classList.add('hidden');
      wallControls.classList.add('hidden');
    } else if (state.phase === 'move') {
      phaseBadge.className = 'phase-badge move';
      phaseBadge.textContent = 'STEP 1: MOVE PAWN';
      $('hud-subhint').textContent = '1–2 steps • Jump adjacent pawns';
      moveControls.classList.remove('hidden');
      wallControls.classList.add('hidden');

      const pawnBtns = $('hud-pawn-buttons');
      pawnBtns.innerHTML = '';
      const activePawns = state.pawns.filter((p) => p.player === state.turn);
      activePawns.forEach((p, idx) => {
        const btn = document.createElement('button');
        btn.className = `pawn-select-pill ${state.selectedPawnId === p.id ? 'active' : ''}`;
        btn.innerHTML = `<span style="width:10px;height:10px;border-radius:50%;background:${
          currentPlayerInfo.color
        };display:inline-block;"></span> Pawn ${idx + 1} (${E.formatCoord(p.pos)})`;
        btn.onclick = () => handleSelectPawn(p.id);
        pawnBtns.appendChild(btn);
      });
    } else if (state.phase === 'wall') {
      ensureAvailableWallOrientation();
      phaseBadge.className = 'phase-badge wall';
      phaseBadge.textContent = 'STEP 2: PLACE WALL';
      $('hud-subhint').textContent = 'Press R or Right-Click to flip';
      moveControls.classList.add('hidden');
      wallControls.classList.remove('hidden');

      $('swatch-h').style.background = hWallColor;
      $('swatch-v').style.background = vWallColor;
      $('hud-h-count').textContent = `${curSupply.H}/${maxH}`;
      $('hud-v-count').textContent = `${curSupply.V}/${maxV}`;
      $('btn-wall-h').disabled = curSupply.H <= 0;
      $('btn-wall-v').disabled = curSupply.V <= 0;
      $('btn-wall-h').classList.toggle('active', wallOrientation === 'H');
      $('btn-wall-v').classList.toggle('active', wallOrientation === 'V');
    } else {
      phaseBadge.className = 'phase-badge move';
      phaseBadge.textContent = 'MATCH COMPLETE';
      $('hud-subhint').textContent = 'Play again or customize board!';
      moveControls.classList.add('hidden');
      wallControls.classList.add('hidden');
    }

    // Bottom Adaptive Multi-Player Cards (2 to 8 players, synchronized H/V remaining & used!)
    const dockList = $('players-dock-list');
    dockList.innerHTML = '';

    for (let pid = 1; pid <= state.config.playerCount; pid++) {
      const pInfo = getPlayerInfo(pid);
      const pawns = state.pawns.filter((p) => p.player === pid);
      const sup = state.supply[pid] || { H: 0, V: 0 };
      const usedH = maxH - sup.H;
      const usedV = maxV - sup.V;
      const isTurn = state.turn === pid && state.phase !== 'finished';

      const card = document.createElement('div');
      card.className = `player-card ${isTurn ? 'active' : ''}`;
      card.id = `card-p${pid}`;

      const topRow = document.createElement('div');
      topRow.className = 'player-top-row';

      const head = document.createElement('div');
      head.className = 'player-head';

      const avatar = document.createElement('span');
      avatar.className = 'player-avatar';
      avatar.style.background = pInfo.color;
      avatar.textContent = pInfo.shapeIcon;

      const meta = document.createElement('div');
      const nameDiv = document.createElement('div');
      nameDiv.className = 'player-name';
      nameDiv.textContent = pInfo.displayName;
      const goalDiv = document.createElement('div');
      goalDiv.className = 'player-goal';
      goalDiv.textContent = getPlayerGoalLabel(pid);
      meta.appendChild(nameDiv);
      meta.appendChild(goalDiv);

      head.appendChild(avatar);
      head.appendChild(meta);
      topRow.appendChild(head);

      const pawnsRow = document.createElement('div');
      pawnsRow.className = 'player-pawns-row';
      pawns.forEach((p, idx) => {
        const chip = document.createElement('button');
        chip.className = `dock-pawn-chip ${state.selectedPawnId === p.id && isTurn ? 'selected' : ''}`;
        chip.textContent = `P${idx + 1}: ${E.formatCoord(p.pos)}`;
        chip.disabled = !isTurn || state.phase !== 'move' || isAITurn;
        chip.onclick = () => handleSelectPawn(p.id);
        pawnsRow.appendChild(chip);
      });
      topRow.appendChild(pawnsRow);

      const wallsRow = document.createElement('div');
      wallsRow.className = 'player-walls-row';
      wallsRow.innerHTML = `
        <span class="wall-chip" title="Horizontal Walls: ${sup.H} remaining, ${usedH} used">
          <i class="chip-dot h" style="background:${hWallColor}"></i>
          <strong>${sup.H}</strong> left <span class="used-tag">(${usedH} used)</span>
        </span>
        <span class="wall-chip" title="Vertical Walls: ${sup.V} remaining, ${usedV} used">
          <i class="chip-dot v" style="background:${vWallColor}"></i>
          <strong>${sup.V}</strong> left <span class="used-tag">(${usedV} used)</span>
        </span>
      `;

      card.appendChild(topRow);
      card.appendChild(wallsRow);
      dockList.appendChild(card);
    }

    $('btn-undo').disabled = state.undoStack.length === 0 || isAITurn;
    $('btn-flip-wall').disabled = state.phase !== 'wall' || isAITurn;
    $('btn-hint').disabled = isAITurn || state.phase === 'finished';
  }

  function handleSelectPawn(pawnId) {
    if (state.phase !== 'move') return;
    if (!E.isPlayerHuman(state, state.turn)) return;
    state = E.selectPawn(state, pawnId);
    SFX.playSelect();
    scene3d.syncState(state, false);
    updateUI();
  }

  function handleMovePawn(move) {
    if (state.phase !== 'move' || !state.selectedPawnId) return;
    if (!E.isPlayerHuman(state, state.turn)) return;

    const prevTurn = state.turn;
    const nextState = E.applyPawnMove(state, state.selectedPawnId, move.dest);
    if (nextState === state) return;

    state = nextState;
    SFX.playStep(move.jumped);
    scene3d.syncState(state, true);
    updateUI();

    if (state.phase === 'finished') {
      handleVictory();
      return;
    }

    if (state.turn !== prevTurn) {
      showToast('No walls left — turn passed!');
      maybeAutoFlipOrAI();
    } else {
      ensureAvailableWallOrientation();
    }
  }

  function handlePlaceWall(col, row, orientation) {
    if (state.phase !== 'wall') return;
    if (!E.isPlayerHuman(state, state.turn)) return;

    const validation = E.validateWallPlacement(state, col, row, orientation, state.turn);
    if (!validation.valid) {
      SFX.playInvalid();
      showToast(`Blocked: ${validation.reason}`);
      return;
    }

    state = E.applyWallPlacement(state, col, row, orientation);
    SFX.playWallPlace();
    scene3d.syncState(state, false);
    updateUI();
    maybeAutoFlipOrAI();
  }

  function maybeAutoFlipOrAI() {
    if (state.phase === 'finished') return;

    if (state.config.autoFlipCamera && E.isPlayerHuman(state, state.turn)) {
      scene3d.setCameraPreset(state.turn === 2 ? 'p2' : 'p1', false);
    }

    if (!E.isPlayerHuman(state, state.turn)) {
      scheduleAITurn();
    }
  }

  function scheduleAITurn() {
    clearTimeout(aiTimeout);
    aiTimeout = setTimeout(() => {
      if (state.phase !== 'move' || E.isPlayerHuman(state, state.turn)) return;
      const aiTurnPlayer = state.turn;

      const pawnDecision = AI.chooseAIPawnMove(state);
      if (!pawnDecision) return;

      state = E.applyPawnMove(state, pawnDecision.pawnId, pawnDecision.move.dest);
      SFX.playStep(pawnDecision.move.jumped);
      scene3d.syncState(state, true);
      updateUI();

      if (state.phase === 'finished') {
        handleVictory();
        return;
      }

      if (state.phase === 'wall' && state.turn === aiTurnPlayer) {
        aiTimeout = setTimeout(() => {
          if (state.phase !== 'wall' || state.turn !== aiTurnPlayer) return;
          const wallDecision = AI.chooseAIWallPlacement(state);
          if (wallDecision) {
            state = E.applyWallPlacement(
              state,
              wallDecision.col,
              wallDecision.row,
              wallDecision.orientation
            );
            SFX.playWallPlace();
            scene3d.syncState(state, false);
            updateUI();
            maybeAutoFlipOrAI();
          }
        }, 380);
      } else {
        maybeAutoFlipOrAI();
      }
    }, 420);
  }

  function handleVictory() {
    clearTimeout(aiTimeout);
    SFX.playWin();

    const winInfo = getPlayerInfo(state.winner);
    $('victory-title').textContent = `${winInfo.displayName.toUpperCase()} WINS!`;
    $('victory-subtitle').textContent = winInfo.isAI
      ? 'An AI opponent navigated the labyrinth first. Tweak your setup or try again!'
      : 'Masterful strategy! You captured the target home base first.';
    $('victory-time').textContent = formatTime(elapsedSeconds);
    $('victory-turns').textContent = String(state.turnNumber);
    $('victory-walls').textContent = String(state.walls.length);

    const { hWallColor, vWallColor } = getActiveWallColors();
    const confettiColors = state.config.players
      .map((p) => p.color)
      .concat([hWallColor, vWallColor, '#ffffff']);
    if (typeof root.confetti === 'function') {
      root.confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.58 },
        colors: confettiColors,
      });
    }

    setTimeout(() => {
      $('victory-modal').classList.add('open');
    }, 450);
  }

  function resetMatch(newConfig) {
    clearTimeout(aiTimeout);
    if (newConfig) {
      config = {
        ...newConfig,
        players: newConfig.players ? newConfig.players.map((p) => ({ ...p })) : undefined,
        customColors: newConfig.customColors ? { ...newConfig.customColors } : undefined,
      };
    }
    state = E.createInitialGameState(config);
    config = state.config;
    wallOrientation = 'H';
    scene3d.setWallOrientation('H');
    scene3d.rebuildBoard(state, true);
    $('victory-modal').classList.remove('open');
    startTimer();
    updateUI();
    showToast(
      `Started ${state.config.cols}×${state.config.rows} match for ${state.config.playerCount} players!`
    );
    maybeAutoFlipOrAI();
  }

  function populateHeaderPresets() {
    const sel = $('preset-select');
    sel.innerHTML = '';
    for (const bp of P.BOARD_PRESETS) {
      const opt = document.createElement('option');
      opt.value = bp.id;
      opt.textContent = bp.name;
      sel.appendChild(opt);
    }
    const customOpt = document.createElement('option');
    customOpt.value = 'custom';
    customOpt.textContent = 'Custom Studio...';
    sel.appendChild(customOpt);
  }

  /* ======================== CUSTOM STUDIO MODAL ======================== */
  function openStudioModal() {
    const wallCols = getActiveWallColors();
    studioDraft = {
      ...state.config,
      players: state.config.players.map((p) => ({ ...p })),
      customColors: {
        hWallColor: wallCols.hWallColor,
        vWallColor: wallCols.vWallColor,
      },
    };
    renderStudioModal();
    $('studio-modal').classList.add('open');
  }

  function renderStudioModal() {
    if (!studioDraft) return;

    // Presets
    const presetsGrid = $('studio-presets-grid');
    presetsGrid.innerHTML = '';
    for (const bp of P.BOARD_PRESETS) {
      const active =
        studioDraft.cols === bp.cols &&
        studioDraft.rows === bp.rows &&
        studioDraft.playerCount === bp.playerCount &&
        studioDraft.pawnsPerPlayer === bp.pawnsPerPlayer;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `studio-preset-card ${active ? 'active' : ''}`;
      btn.innerHTML = `<div class="preset-card-title">${bp.name}</div><div class="preset-card-sub">${bp.subtitle}</div>`;
      btn.onclick = () => {
        studioDraft.cols = bp.cols;
        studioDraft.rows = bp.rows;
        studioDraft.playerCount = bp.playerCount;
        studioDraft.pawnsPerPlayer = bp.pawnsPerPlayer;
        studioDraft.horizontalWallsPerPlayer = bp.horizontalWalls;
        studioDraft.verticalWallsPerPlayer = bp.verticalWalls;
        const theme = P.THEMES[studioDraft.themeId] || P.THEMES['candy-pop'];
        studioDraft.players = P.buildPlayersList(
          bp.playerCount,
          studioDraft.mode,
          studioDraft.players,
          theme
        );
        renderStudioModal();
      };
      presetsGrid.appendChild(btn);
    }

    // Player count pills (2 to 8)
    const pCountWrap = $('studio-player-count-pills');
    pCountWrap.innerHTML = '';
    for (let n = 2; n <= 8; n++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pcount-btn ${studioDraft.playerCount === n ? 'active' : ''}`;
      btn.textContent = `${n}P`;
      btn.onclick = () => {
        studioDraft.playerCount = n;
        const minDim = n >= 5 ? 11 : n >= 3 ? 9 : 5;
        if (studioDraft.cols < minDim) studioDraft.cols = minDim;
        if (studioDraft.rows < minDim) studioDraft.rows = minDim;
        const rec = P.recommendedWallsForBoard(studioDraft.cols, studioDraft.rows, n);
        studioDraft.horizontalWallsPerPlayer = rec;
        studioDraft.verticalWallsPerPlayer = rec;
        const theme = P.THEMES[studioDraft.themeId] || P.THEMES['candy-pop'];
        studioDraft.players = P.buildPlayersList(n, studioDraft.mode, studioDraft.players, theme);
        renderStudioModal();
      };
      pCountWrap.appendChild(btn);
    }

    const minDim = studioDraft.playerCount >= 5 ? 9 : studioDraft.playerCount >= 3 ? 7 : 5;
    $('studio-cols').min = String(minDim);
    $('studio-rows').min = String(Math.max(6, minDim));
    if (studioDraft.cols < minDim) studioDraft.cols = minDim;
    if (studioDraft.rows < Math.max(6, minDim)) studioDraft.rows = Math.max(6, minDim);

    $('studio-cols').value = studioDraft.cols;
    $('studio-cols-val').textContent = studioDraft.cols;
    $('studio-rows').value = studioDraft.rows;
    $('studio-rows-val').textContent = studioDraft.rows;
    $('studio-hwalls').value = studioDraft.horizontalWallsPerPlayer;
    $('studio-hwalls-val').textContent = studioDraft.horizontalWallsPerPlayer;
    $('studio-vwalls').value = studioDraft.verticalWallsPerPlayer;
    $('studio-vwalls-val').textContent = studioDraft.verticalWallsPerPlayer;

    document.querySelectorAll('.pill-opt[data-pawns]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.pawns) === studioDraft.pawnsPerPlayer);
    });

    // Per-player Pawn Customizer rows (color, shape, Human/AI)
    const playersListEl = $('studio-players-list');
    playersListEl.innerHTML = '';
    studioDraft.players.forEach((pl, idx) => {
      const row = document.createElement('div');
      row.className = 'studio-player-row';

      const colorInput = document.createElement('input');
      colorInput.type = 'color';
      colorInput.value = pl.color;
      colorInput.title = `Player ${pl.id} Pawn Color`;
      colorInput.addEventListener('input', (ev) => {
        studioDraft.players[idx].color = ev.target.value;
        renderStudioBoardPreview();
      });

      const label = document.createElement('span');
      label.className = 'studio-player-label';
      label.textContent = `Player ${pl.id}`;

      const shapeSel = document.createElement('select');
      shapeSel.className = 'studio-shape-select';
      P.PAWN_SHAPES.forEach((sh) => {
        const opt = document.createElement('option');
        opt.value = sh.id;
        opt.textContent = `${sh.icon} ${sh.name}`;
        shapeSel.appendChild(opt);
      });
      shapeSel.value = pl.shape;
      shapeSel.addEventListener('change', (ev) => {
        studioDraft.players[idx].shape = ev.target.value;
      });

      const aiToggle = document.createElement('button');
      aiToggle.type = 'button';
      aiToggle.className = `studio-ai-toggle ${pl.isAI ? 'is-ai' : ''}`;
      aiToggle.textContent = pl.isAI ? '🤖 AI' : '👤 Human';
      aiToggle.onclick = () => {
        studioDraft.players[idx].isAI = !studioDraft.players[idx].isAI;
        renderStudioModal();
      };

      row.appendChild(colorInput);
      row.appendChild(label);
      row.appendChild(shapeSel);
      row.appendChild(aiToggle);
      playersListEl.appendChild(row);
    });

    // Themes
    const themesRow = $('studio-themes-row');
    themesRow.innerHTML = '';
    Object.values(P.THEMES).forEach((t) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `theme-chip ${studioDraft.themeId === t.id ? 'active' : ''}`;
      chip.innerHTML = `
        <span class="theme-dots">
          <i style="background:${t.p1Color}"></i>
          <i style="background:${t.p2Color}"></i>
          <i style="background:${t.hWallColor}"></i>
          <i style="background:${t.vWallColor}"></i>
        </span>
        <span>${t.name}</span>
      `;
      chip.onclick = () => {
        studioDraft.themeId = t.id;
        studioDraft.players[0].color = t.p1Color;
        if (studioDraft.players[1]) studioDraft.players[1].color = t.p2Color;
        studioDraft.customColors = {
          hWallColor: t.hWallColor,
          vWallColor: t.vWallColor,
        };
        renderStudioModal();
      };
      themesRow.appendChild(chip);
    });

    $('color-hw').value = studioDraft.customColors.hWallColor;
    $('color-vw').value = studioDraft.customColors.vWallColor;

    $('studio-ai-diff').value = studioDraft.aiDifficulty;
    $('studio-target-mode').value = studioDraft.targetMode || 'opposite';
    $('studio-win-cond').value = studioDraft.winCondition;
    $('studio-autoflip').checked = Boolean(studioDraft.autoFlipCamera);

    renderStudioBoardPreview();
  }

  function renderStudioBoardPreview() {
    const preview = $('studio-board-preview');
    const cols = studioDraft.cols;
    const rows = studioDraft.rows;
    const theme = P.THEMES[studioDraft.themeId] || P.THEMES['candy-pop'];
    const bases = E.getStartingBases(
      cols,
      rows,
      studioDraft.pawnsPerPlayer,
      studioDraft.playerCount
    );

    const cellPx = Math.max(8, Math.min(15, Math.floor(205 / Math.max(cols, rows))));
    preview.style.gridTemplateColumns = `repeat(${cols}, ${cellPx}px)`;
    preview.innerHTML = '';

    const cellOwner = new Map();
    for (let pid = 1; pid <= studioDraft.playerCount; pid++) {
      (bases[pid] || []).forEach((b) => cellOwner.set(E.posKey(b), pid));
    }

    for (let r = rows - 1; r >= 0; r--) {
      for (let c = 0; c < cols; c++) {
        const cell = document.createElement('div');
        cell.className = 'preview-cell';
        cell.style.width = `${cellPx}px`;
        cell.style.height = `${cellPx}px`;

        const key = `${c},${r}`;
        const tileColor = theme.rainbowRows
          ? theme.tilePalette[(r + (c % 2)) % theme.tilePalette.length]
          : theme.tilePalette[(c + r) % theme.tilePalette.length];
        cell.style.background = tileColor;

        const owner = cellOwner.get(key);
        if (owner) {
          const plColor = studioDraft.players[owner - 1].color;
          cell.style.background = plColor;
          const dot = document.createElement('span');
          dot.className = 'preview-pawn-dot';
          dot.style.background = plColor;
          cell.appendChild(dot);
        }
        preview.appendChild(cell);
      }
    }

    $('studio-preview-caption').textContent = `${cols} × ${rows} Grid • ${
      studioDraft.playerCount
    } Players • ${studioDraft.pawnsPerPlayer} Pawn${
      studioDraft.pawnsPerPlayer > 1 ? 's' : ''
    } • ${studioDraft.horizontalWallsPerPlayer}H + ${studioDraft.verticalWallsPerPlayer}V Walls each`;
  }

  function bindUIEvents() {
    populateHeaderPresets();

    $('preset-select').addEventListener('change', (ev) => {
      const val = ev.target.value;
      if (val === 'custom') {
        openStudioModal();
        return;
      }
      const preset = P.BOARD_PRESETS.find((bp) => bp.id === val);
      if (preset) {
        const theme = P.THEMES[config.themeId] || P.THEMES['candy-pop'];
        resetMatch({
          ...config,
          cols: preset.cols,
          rows: preset.rows,
          playerCount: preset.playerCount,
          pawnsPerPlayer: preset.pawnsPerPlayer,
          horizontalWallsPerPlayer: preset.horizontalWalls,
          verticalWallsPerPlayer: preset.verticalWalls,
          players: P.buildPlayersList(preset.playerCount, config.mode, config.players, theme),
        });
      }
    });

    $('btn-mode-ai').onclick = () => {
      const nextPlayers = config.players.map((p, idx) => ({ ...p, isAI: idx > 0 }));
      resetMatch({ ...config, mode: 'ai', players: nextPlayers });
    };
    $('btn-mode-pvp').onclick = () => {
      const nextPlayers = config.players.map((p) => ({ ...p, isAI: false }));
      resetMatch({ ...config, mode: 'pvp', players: nextPlayers });
    };

    $('btn-open-studio').onclick = openStudioModal;
    $('btn-open-studio-header').onclick = openStudioModal;
    $('studio-close-btn').onclick = () => $('studio-modal').classList.remove('open');
    $('btn-studio-cancel').onclick = () => $('studio-modal').classList.remove('open');

    $('studio-cols').addEventListener('input', (ev) => {
      studioDraft.cols = Number(ev.target.value);
      renderStudioModal();
    });
    $('studio-rows').addEventListener('input', (ev) => {
      studioDraft.rows = Number(ev.target.value);
      renderStudioModal();
    });
    $('studio-hwalls').addEventListener('input', (ev) => {
      studioDraft.horizontalWallsPerPlayer = Number(ev.target.value);
      renderStudioModal();
    });
    $('studio-vwalls').addEventListener('input', (ev) => {
      studioDraft.verticalWallsPerPlayer = Number(ev.target.value);
      renderStudioModal();
    });

    document.querySelectorAll('.pill-opt[data-pawns]').forEach((btn) => {
      btn.onclick = () => {
        studioDraft.pawnsPerPlayer = Number(btn.dataset.pawns);
        renderStudioModal();
      };
    });

    $('btn-autoscale-walls').onclick = () => {
      const rec = P.recommendedWallsForBoard(
        studioDraft.cols,
        studioDraft.rows,
        studioDraft.playerCount
      );
      studioDraft.horizontalWallsPerPlayer = rec;
      studioDraft.verticalWallsPerPlayer = rec;
      renderStudioModal();
    };

    $('color-hw').addEventListener('input', (ev) => {
      studioDraft.customColors.hWallColor = ev.target.value;
    });
    $('color-vw').addEventListener('input', (ev) => {
      studioDraft.customColors.vWallColor = ev.target.value;
    });

    $('studio-ai-diff').addEventListener('change', (ev) => {
      studioDraft.aiDifficulty = ev.target.value;
    });
    $('studio-target-mode').addEventListener('change', (ev) => {
      studioDraft.targetMode = ev.target.value;
    });
    $('studio-win-cond').addEventListener('change', (ev) => {
      studioDraft.winCondition = ev.target.value;
    });
    $('studio-autoflip').addEventListener('change', (ev) => {
      studioDraft.autoFlipCamera = ev.target.checked;
    });

    $('btn-studio-apply').onclick = () => {
      $('studio-modal').classList.remove('open');
      const anyAI = studioDraft.players.some((p) => p.isAI);
      studioDraft.mode = anyAI ? 'ai' : 'pvp';
      resetMatch(studioDraft);
    };

    const flipWall = () => {
      if (state.phase !== 'wall') return;
      const next = wallOrientation === 'H' ? 'V' : 'H';
      if (state.supply[state.turn][next] <= 0) {
        SFX.playInvalid();
        showToast(`No ${next === 'H' ? 'Horizontal' : 'Vertical'} walls remaining!`);
        return;
      }
      wallOrientation = next;
      SFX.playFlip();
      scene3d.setWallOrientation(wallOrientation);
      updateUI();
    };

    $('btn-flip-wall').onclick = flipWall;
    $('btn-wall-h').onclick = () => {
      if (state.supply[state.turn].H > 0) {
        wallOrientation = 'H';
        SFX.playFlip();
        scene3d.setWallOrientation('H');
        updateUI();
      }
    };
    $('btn-wall-v').onclick = () => {
      if (state.supply[state.turn].V > 0) {
        wallOrientation = 'V';
        SFX.playFlip();
        scene3d.setWallOrientation('V');
        updateUI();
      }
    };

    const triggerHint = () => {
      if (state.phase === 'finished' || !E.isPlayerHuman(state, state.turn)) return;
      if (state.phase === 'move') {
        const best = AI.chooseAIPawnMove(state, 'master');
        if (best) {
          state = E.selectPawn(state, best.pawnId);
          scene3d.syncState(state, false);
          scene3d.showHint({ type: 'move', pawnId: best.pawnId, move: best.move });
          updateUI();
          showToast(`💡 Hint: Move Pawn to ${E.formatCoord(best.move.dest)}`);
        }
      } else if (state.phase === 'wall') {
        const bestWall = AI.chooseAIWallPlacement(state, 'master');
        if (bestWall) {
          wallOrientation = bestWall.orientation;
          scene3d.setWallOrientation(wallOrientation);
          scene3d.showHint({ type: 'wall', ...bestWall });
          updateUI();
          showToast(
            `💡 Hint: Place ${bestWall.orientation === 'H' ? 'Horizontal' : 'Vertical'} wall at ${E.formatCoord(
              bestWall
            )}`
          );
        }
      }
    };

    const triggerUndo = () => {
      if (state.undoStack.length === 0) return;
      clearTimeout(aiTimeout);
      state = E.undoLastAction(state);
      SFX.playFlip();
      scene3d.syncState(state, false);
      updateUI();
      showToast('↩️ Undid last move (walls & racks synchronized)');
    };

    $('btn-hint').onclick = triggerHint;
    $('btn-undo').onclick = triggerUndo;
    $('btn-reset').onclick = () => resetMatch();

    $('btn-sound').onclick = () => {
      SFX.enabled = !SFX.enabled;
      $('sound-icon').textContent = SFX.enabled ? '🔊' : '🔇';
      showToast(SFX.enabled ? 'Sound Enabled' : 'Sound Muted');
    };

    $('btn-rules').onclick = () => $('rules-modal').classList.add('open');
    $('rules-close-btn').onclick = () => $('rules-modal').classList.remove('open');
    $('rules-close-x').onclick = () => $('rules-modal').classList.remove('open');

    const formatMovesTranscript = () => {
      const lines = [
        `Blockade 3D Match Log (${state.config.cols}x${state.config.rows}, ${state.config.playerCount} Players)`,
        `Turns: ${state.turnNumber} | Walls Placed: ${state.walls.length} | Time: ${formatTime(elapsedSeconds)}`,
        '',
      ];
      state.history.forEach((entry) => {
        const pInfo = getPlayerInfo(entry.player);
        const pawnNum = Number(entry.pawnId.split('-')[1] || 0) + 1;
        const pathCoords =
          entry.path && entry.path.length === 2
            ? `${E.formatCoord(entry.from)} -> ${E.formatCoord(entry.path[0])} -> ${E.formatCoord(entry.to)}`
            : `${E.formatCoord(entry.from)} -> ${E.formatCoord(entry.to)}`;
        const jumpNote = entry.jumped ? ' [Jump]' : '';
        const wallNote = entry.wallPlaced
          ? ` | Wall: ${entry.wallPlaced.orientation === 'H' ? 'Horizontal (H)' : 'Vertical (V)'} at ${E.formatCoord(entry.wallPlaced)}`
          : state.winner === entry.player
          ? ' | Winning Move!'
          : '';
        lines.push(
          `T${entry.turnNumber} | ${pInfo.displayName}: Pawn ${pawnNum} ${pathCoords}${jumpNote}${wallNote}`
        );
      });
      return lines.join('\n');
    };

    const openMovesModal = () => {
      const { hWallColor, vWallColor } = getActiveWallColors();
      const summaryEl = $('moves-modal-summary');
      const winText = state.winner
        ? `Winner: ${getPlayerInfo(state.winner).displayName} • `
        : '';
      summaryEl.textContent = `${winText}${state.config.cols}×${state.config.rows} Board • ${state.config.playerCount} Players • ${state.history.length} Moves • ${state.walls.length} Walls Placed`;

      const listEl = $('moves-log-list');
      listEl.innerHTML = '';

      if (state.history.length === 0) {
        listEl.innerHTML =
          '<div class="moves-empty">No moves have been played yet. Move a pawn on the 3D board to start recording!</div>';
      } else {
        state.history.forEach((entry, idx) => {
          const pInfo = getPlayerInfo(entry.player);
          const pawnNum = Number(entry.pawnId.split('-')[1] || 0) + 1;
          const isWinningMove =
            state.phase === 'finished' &&
            state.winner === entry.player &&
            idx === state.history.length - 1;

          const pathText =
            entry.path && entry.path.length === 2
              ? `${E.formatCoord(entry.from)} → ${E.formatCoord(entry.path[0])} → ${E.formatCoord(entry.to)}`
              : `${E.formatCoord(entry.from)} → ${E.formatCoord(entry.to)}`;

          const row = document.createElement('div');
          row.className = 'move-log-row';

          const left = document.createElement('div');
          left.className = 'move-log-left';
          left.innerHTML = `
            <span class="move-turn-pill">T${entry.turnNumber}</span>
            <span class="move-player-tag">
              <span class="move-player-dot" style="background:${pInfo.color}"></span>
              <span>${pInfo.shapeIcon} ${pInfo.displayName}</span>
            </span>
          `;

          const details = document.createElement('div');
          details.className = 'move-log-details';

          const pawnBadge = document.createElement('span');
          pawnBadge.className = 'move-pawn-badge';
          pawnBadge.textContent = `Pawn ${pawnNum}: ${pathText}`;
          details.appendChild(pawnBadge);

          if (entry.jumped) {
            const jumpBadge = document.createElement('span');
            jumpBadge.className = 'move-jump-badge';
            jumpBadge.textContent = '⚡ Jump';
            details.appendChild(jumpBadge);
          }

          if (entry.wallPlaced) {
            const isH = entry.wallPlaced.orientation === 'H';
            const wallBadge = document.createElement('span');
            wallBadge.className = 'move-wall-badge';
            wallBadge.innerHTML = `
              <span class="chip-dot ${isH ? 'h' : 'v'}" style="background:${isH ? hWallColor : vWallColor}"></span>
              <span>${isH ? 'H-Wall' : 'V-Wall'} at ${E.formatCoord(entry.wallPlaced)}</span>
            `;
            details.appendChild(wallBadge);
          } else if (isWinningMove) {
            const winBadge = document.createElement('span');
            winBadge.className = 'move-win-badge';
            winBadge.textContent = '🏆 Winning Move!';
            details.appendChild(winBadge);
          }

          row.appendChild(left);
          row.appendChild(details);
          listEl.appendChild(row);
        });
      }

      $('moves-modal').classList.add('open');
    };

    $('btn-moves').onclick = openMovesModal;
    $('victory-moves-btn').onclick = openMovesModal;
    $('moves-close-btn').onclick = () => $('moves-modal').classList.remove('open');
    $('moves-close-x').onclick = () => $('moves-modal').classList.remove('open');
    $('moves-copy-btn').onclick = () => {
      const txt = formatMovesTranscript();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(txt)
          .then(() => showToast('📋 All moves copied to clipboard!'))
          .catch(() => showToast('Could not access clipboard'));
      } else {
        showToast('Clipboard API unavailable in this context');
      }
    };

    $('victory-replay-btn').onclick = () => resetMatch();
    $('victory-customize-btn').onclick = () => {
      $('victory-modal').classList.remove('open');
      openStudioModal();
    };

    $('cam-iso').onclick = () => scene3d.setCameraPreset('iso', false);
    $('cam-top').onclick = () => scene3d.setCameraPreset('top', false);

    window.addEventListener('keydown', (ev) => {
      if (ev.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(ev.target.tagName)) return;
      const key = ev.key.toLowerCase();
      if (key === 'r' || key === ' ') {
        if (state.phase === 'wall') {
          ev.preventDefault();
          flipWall();
        }
      } else if (key === 'h') {
        triggerHint();
      } else if (key === 'z') {
        triggerUndo();
      } else if (key === 'm') {
        openMovesModal();
      } else if (key === 'escape') {
        $('studio-modal').classList.remove('open');
        $('rules-modal').classList.remove('open');
        $('moves-modal').classList.remove('open');
      }
    });
  }

  function init() {
    const container = $('canvas-container');
    scene3d = new root.BlockadeScene3D(container, {
      onSelectPawn: handleSelectPawn,
      onMovePawn: handleMovePawn,
      onPlaceWall: handlePlaceWall,
      onFlipWallOrientation: () => {
        if (state.phase === 'wall') {
          const next = wallOrientation === 'H' ? 'V' : 'H';
          if (state.supply[state.turn][next] > 0) {
            wallOrientation = next;
            SFX.playFlip();
            scene3d.setWallOrientation(wallOrientation);
            updateUI();
          }
        }
      },
      onSelectWallOrientation: (orient) => {
        if (state.phase === 'wall' && state.supply[state.turn][orient] > 0) {
          wallOrientation = orient;
          SFX.playFlip();
          scene3d.setWallOrientation(orient);
          updateUI();
        }
      },
      onWallHoverInfo: (info) => {
        const el = $('wall-hover-status');
        if (!info) {
          el.className = 'wall-hover-status';
          el.textContent =
            'Hover board grooves & click to place • Press R or Right-Click to flip';
          return;
        }
        const coord = E.formatCoord({ col: info.col, row: info.row });
        const orientLabel = info.orientation === 'H' ? 'Horizontal' : 'Vertical';
        if (info.valid) {
          el.className = 'wall-hover-status valid';
          el.textContent = `✓ ${orientLabel} wall at ${coord} — Click to place`;
        } else {
          el.className = 'wall-hover-status invalid';
          el.textContent = `✕ ${coord}: ${info.reason}`;
        }
      },
    });

    bindUIEvents();
    scene3d.rebuildBoard(state, true);
    startTimer();
    updateUI();

    root.__BLOCKADE_APP__ = {
      getState: () => state,
      resetMatch,
      setWallOrientation: (o) => {
        wallOrientation = o;
        scene3d.setWallOrientation(o);
        updateUI();
      },
    };
  }

  window.addEventListener('DOMContentLoaded', init);
})(typeof window !== 'undefined' ? window : globalThis);
