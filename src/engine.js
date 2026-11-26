(function (root) {
  'use strict';

  const P = root.BlockadePresets;

  const ORTHO_DIRS = [
    { col: 0, row: 1 },
    { col: 0, row: -1 },
    { col: 1, row: 0 },
    { col: -1, row: 0 },
  ];

  function posEq(a, b) {
    return a.col === b.col && a.row === b.row;
  }

  function posKey(p) {
    return p.col + ',' + p.row;
  }

  function formatCoord(pos) {
    const colLabel =
      pos.col < 26
        ? String.fromCharCode(65 + pos.col)
        : String.fromCharCode(64 + Math.floor(pos.col / 26)) +
          String.fromCharCode(65 + (pos.col % 26));
    return colLabel + (pos.row + 1);
  }

  function claimNearestFreeCell(cols, rows, desiredCol, desiredRow, usedKeys) {
    const dc = Math.max(0, Math.min(cols - 1, Math.round(desiredCol)));
    const dr = Math.max(0, Math.min(rows - 1, Math.round(desiredRow)));
    if (!usedKeys.has(dc + ',' + dr)) {
      const cell = { col: dc, row: dr };
      usedKeys.add(posKey(cell));
      return cell;
    }
    const candidates = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!usedKeys.has(c + ',' + r)) {
          const dist = Math.hypot(c - desiredCol, r - desiredRow);
          candidates.push({ col: c, row: r, dist });
        }
      }
    }
    candidates.sort((a, b) => a.dist - b.dist);
    const chosen = candidates[0] ? { col: candidates[0].col, row: candidates[0].row } : { col: dc, row: dr };
    usedKeys.add(posKey(chosen));
    return chosen;
  }

  function getStartingBases(cols, rows, pawnsPerPlayer, playerCount) {
    const count = Math.max(2, Math.min(8, playerCount || 2));
    const bases = {};

    if (count === 2) {
      const rowOffset = rows >= 10 ? 3 : rows >= 8 ? 2 : 1;
      const colOffset = cols >= 10 ? 3 : cols >= 7 ? 2 : 1;

      if (pawnsPerPlayer === 1) {
        const midCol = Math.floor(cols / 2);
        bases[1] = [{ col: midCol, row: rowOffset }];
        bases[2] = [{ col: midCol, row: rows - 1 - rowOffset }];
      } else {
        bases[1] = [
          { col: colOffset, row: rowOffset },
          { col: cols - 1 - colOffset, row: rowOffset },
        ];
        bases[2] = [
          { col: colOffset, row: rows - 1 - rowOffset },
          { col: cols - 1 - colOffset, row: rows - 1 - rowOffset },
        ];
      }
      return bases;
    }

    const used = new Set();

    if (count === 4) {
      const rOff = rows >= 11 ? 2 : 1;
      const cOff = cols >= 11 ? 2 : 1;
      const midCol = (cols - 1) / 2;
      const midRow = (rows - 1) / 2;
      const cSpread = Math.max(1, Math.floor((cols - 4) / 3));
      const rSpread = Math.max(1, Math.floor((rows - 4) / 3));

      if (pawnsPerPlayer === 1) {
        bases[1] = [claimNearestFreeCell(cols, rows, midCol, rOff, used)];
        bases[2] = [claimNearestFreeCell(cols, rows, midCol, rows - 1 - rOff, used)];
        bases[3] = [claimNearestFreeCell(cols, rows, cOff, midRow, used)];
        bases[4] = [claimNearestFreeCell(cols, rows, cols - 1 - cOff, midRow, used)];
      } else {
        bases[1] = [
          claimNearestFreeCell(cols, rows, midCol - cSpread, rOff, used),
          claimNearestFreeCell(cols, rows, midCol + cSpread, rOff, used),
        ];
        bases[2] = [
          claimNearestFreeCell(cols, rows, midCol - cSpread, rows - 1 - rOff, used),
          claimNearestFreeCell(cols, rows, midCol + cSpread, rows - 1 - rOff, used),
        ];
        bases[3] = [
          claimNearestFreeCell(cols, rows, cOff, midRow - rSpread, used),
          claimNearestFreeCell(cols, rows, cOff, midRow + rSpread, used),
        ];
        bases[4] = [
          claimNearestFreeCell(cols, rows, cols - 1 - cOff, midRow - rSpread, used),
          claimNearestFreeCell(cols, rows, cols - 1 - cOff, midRow + rSpread, used),
        ];
      }
      return bases;
    }

    // General perimeter placement for 3, 5, 6, 7, 8 players
    const cx = (cols - 1) / 2;
    const cy = (rows - 1) / 2;
    const rx = Math.max(1.5, cols / 2 - (cols >= 11 ? 2.0 : 1.3));
    const ry = Math.max(1.5, rows / 2 - (rows >= 11 ? 2.0 : 1.3));

    for (let i = 0; i < count; i++) {
      const pid = i + 1;
      // Start at South (-PI/2 in standard (x, row) coordinates where row=0 is South)
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / count;
      const anchorX = cx + Math.cos(angle) * rx;
      const anchorY = cy + Math.sin(angle) * ry;

      if (pawnsPerPlayer === 1) {
        bases[pid] = [claimNearestFreeCell(cols, rows, anchorX, anchorY, used)];
      } else {
        const tx = -Math.sin(angle);
        const ty = Math.cos(angle);
        const offset = 0.85;
        bases[pid] = [
          claimNearestFreeCell(cols, rows, anchorX - tx * offset, anchorY - ty * offset, used),
          claimNearestFreeCell(cols, rows, anchorX + tx * offset, anchorY + ty * offset, used),
        ];
      }
    }

    return bases;
  }

  function computeTargetBases(bases, playerCount, targetMode) {
    const targets = {};
    for (let i = 0; i < playerCount; i++) {
      const pid = i + 1;
      if (playerCount === 2) {
        targets[pid] = bases[pid === 1 ? 2 : 1];
      } else if (targetMode === 'any') {
        const list = [];
        for (let j = 1; j <= playerCount; j++) {
          if (j !== pid) list.push(...bases[j]);
        }
        targets[pid] = list;
      } else {
        // 'opposite': target opposite player across the ring (or for odd N, the two farthest opposite players)
        if (playerCount % 2 === 0) {
          const oppPid = ((i + playerCount / 2) % playerCount) + 1;
          targets[pid] = bases[oppPid];
        } else {
          const oppA = ((i + Math.floor(playerCount / 2)) % playerCount) + 1;
          const oppB = ((i + Math.ceil(playerCount / 2)) % playerCount) + 1;
          targets[pid] = [...bases[oppA], ...bases[oppB]];
        }
      }
    }
    return targets;
  }

  function createInitialGameState(rawConfig) {
    const playerCount = Math.max(2, Math.min(8, Math.round(rawConfig.playerCount || 2)));
    const minDim = playerCount >= 5 ? 9 : playerCount >= 3 ? 7 : 5;
    const cols = Math.max(minDim, Math.min(16, Math.round(rawConfig.cols)));
    const rows = Math.max(Math.max(6, minDim), Math.min(18, Math.round(rawConfig.rows)));
    const pawnsPerPlayer = rawConfig.pawnsPerPlayer === 1 ? 1 : 2;
    const theme = P.THEMES[rawConfig.themeId] || P.THEMES['candy-pop'];
    const playersConfig = P.buildPlayersList(
      playerCount,
      rawConfig.mode,
      rawConfig.players,
      theme
    );

    const config = {
      ...rawConfig,
      cols,
      rows,
      playerCount,
      pawnsPerPlayer,
      horizontalWallsPerPlayer: Math.max(0, Math.min(20, Math.round(rawConfig.horizontalWallsPerPlayer))),
      verticalWallsPerPlayer: Math.max(0, Math.min(20, Math.round(rawConfig.verticalWallsPerPlayer))),
      targetMode: rawConfig.targetMode === 'any' ? 'any' : 'opposite',
      players: playersConfig,
      customColors: rawConfig.customColors
        ? {
            ...rawConfig.customColors,
            p1Color: playersConfig[0].color,
            p2Color: playersConfig[1].color,
          }
        : undefined,
    };

    const bases = getStartingBases(cols, rows, pawnsPerPlayer, playerCount);
    const targets = computeTargetBases(bases, playerCount, config.targetMode);
    const pawns = [];
    const supply = {};

    for (let pid = 1; pid <= playerCount; pid++) {
      bases[pid].forEach((pos, index) => {
        pawns.push({
          id: `p${pid}-${index}`,
          player: pid,
          index,
          pos: { col: pos.col, row: pos.row },
        });
      });
      supply[pid] = {
        H: config.horizontalWallsPerPlayer,
        V: config.verticalWallsPerPlayer,
      };
    }

    return {
      config,
      bases,
      targets,
      turn: 1,
      phase: 'move',
      turnNumber: 1,
      pawns,
      walls: [],
      supply,
      selectedPawnId: pawns[0] ? pawns[0].id : null,
      lastMovedPawnId: null,
      winner: null,
      history: [],
      undoStack: [],
    };
  }

  function cloneSupply(supply) {
    const next = {};
    for (const key of Object.keys(supply)) {
      next[key] = { ...supply[key] };
    }
    return next;
  }

  function cloneSnapshot(state) {
    return {
      turn: state.turn,
      phase: state.phase,
      turnNumber: state.turnNumber,
      pawns: state.pawns.map((p) => ({ ...p, pos: { ...p.pos } })),
      walls: state.walls.map((w) => ({ ...w })),
      supply: cloneSupply(state.supply),
      selectedPawnId: state.selectedPawnId,
      lastMovedPawnId: state.lastMovedPawnId,
      winner: state.winner,
      history: state.history.map((h) => ({
        ...h,
        from: { ...h.from },
        to: { ...h.to },
        wallPlaced: h.wallPlaced ? { ...h.wallPlaced } : undefined,
      })),
    };
  }

  function isEdgeBlocked(from, to, walls) {
    if (from.row === to.row && Math.abs(from.col - to.col) === 1) {
      const c = Math.min(from.col, to.col);
      const r = from.row;
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        if (w.orientation === 'V' && w.col === c && (w.row === r || w.row === r - 1)) {
          return true;
        }
      }
      return false;
    }

    if (from.col === to.col && Math.abs(from.row - to.row) === 1) {
      const c = from.col;
      const r = Math.min(from.row, to.row);
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        if (w.orientation === 'H' && w.row === r && (w.col === c || w.col === c - 1)) {
          return true;
        }
      }
      return false;
    }

    return true;
  }

  function getValidPawnMoves(state, pawnId) {
    const pawn = state.pawns.find((p) => p.id === pawnId);
    if (!pawn) return [];

    const { cols, rows } = state.config;
    const occupied = new Map();
    for (const p of state.pawns) {
      if (p.id !== pawnId) {
        occupied.set(posKey(p.pos), p);
      }
    }

    const options = new Map();

    for (const d1 of ORTHO_DIRS) {
      const p1 = { col: pawn.pos.col + d1.col, row: pawn.pos.row + d1.row };
      if (p1.col < 0 || p1.col >= cols || p1.row < 0 || p1.row >= rows) continue;
      if (isEdgeBlocked(pawn.pos, p1, state.walls)) continue;

      const occ1 = occupied.get(posKey(p1));
      const jumped1 = Boolean(occ1);

      if (!occ1) {
        options.set(posKey(p1), {
          dest: p1,
          path: [p1],
          steps: 1,
          jumped: false,
        });
      }

      for (const d2 of ORTHO_DIRS) {
        const p2 = { col: p1.col + d2.col, row: p1.row + d2.row };
        if (p2.col < 0 || p2.col >= cols || p2.row < 0 || p2.row >= rows) continue;
        if (posEq(p2, pawn.pos)) continue;
        if (isEdgeBlocked(p1, p2, state.walls)) continue;
        if (occupied.has(posKey(p2))) continue;

        const key2 = posKey(p2);
        if (!options.has(key2)) {
          options.set(key2, {
            dest: p2,
            path: [p1, p2],
            steps: 2,
            jumped: jumped1,
          });
        }
      }
    }

    return Array.from(options.values());
  }

  function canReachAllTargets(cols, rows, start, targets, walls) {
    const total = cols * rows;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const startIdx = start.row * cols + start.col;
    visited[startIdx] = 1;
    queue[tail++] = startIdx;

    let remaining = 0;
    const targetMask = new Uint8Array(total);
    for (const t of targets) {
      const idx = t.row * cols + t.col;
      if (!targetMask[idx]) {
        targetMask[idx] = 1;
        remaining++;
      }
    }
    if (remaining === 0) return true;
    if (targetMask[startIdx] && --remaining === 0) return true;

    while (head < tail) {
      const curr = queue[head++];
      const c = curr % cols;
      const r = (curr - c) / cols;

      if (c + 1 < cols) {
        const next = curr + 1;
        if (!visited[next] && !isEdgeBlocked({ col: c, row: r }, { col: c + 1, row: r }, walls)) {
          visited[next] = 1;
          if (targetMask[next] && --remaining === 0) return true;
          queue[tail++] = next;
        }
      }
      if (c - 1 >= 0) {
        const next = curr - 1;
        if (!visited[next] && !isEdgeBlocked({ col: c, row: r }, { col: c - 1, row: r }, walls)) {
          visited[next] = 1;
          if (targetMask[next] && --remaining === 0) return true;
          queue[tail++] = next;
        }
      }
      if (r + 1 < rows) {
        const next = curr + cols;
        if (!visited[next] && !isEdgeBlocked({ col: c, row: r }, { col: c, row: r + 1 }, walls)) {
          visited[next] = 1;
          if (targetMask[next] && --remaining === 0) return true;
          queue[tail++] = next;
        }
      }
      if (r - 1 >= 0) {
        const next = curr - cols;
        if (!visited[next] && !isEdgeBlocked({ col: c, row: r }, { col: c, row: r - 1 }, walls)) {
          visited[next] = 1;
          if (targetMask[next] && --remaining === 0) return true;
          queue[tail++] = next;
        }
      }
    }

    return remaining === 0;
  }

  function validateWallPlacement(state, col, row, orientation, player = state.turn) {
    const { cols, rows } = state.config;
    if (col < 0 || col > cols - 2 || row < 0 || row > rows - 2) {
      return { valid: false, reason: 'Outside board boundaries' };
    }

    if (state.supply[player][orientation] <= 0) {
      return {
        valid: false,
        reason: `No ${orientation === 'H' ? 'Horizontal' : 'Vertical'} walls remaining`,
      };
    }

    for (const w of state.walls) {
      if (w.orientation === orientation) {
        if (orientation === 'H' && w.row === row && Math.abs(w.col - col) <= 1) {
          return { valid: false, reason: 'Overlaps an existing horizontal wall' };
        }
        if (orientation === 'V' && w.col === col && Math.abs(w.row - row) <= 1) {
          return { valid: false, reason: 'Overlaps an existing vertical wall' };
        }
      } else if (w.col === col && w.row === row) {
        return { valid: false, reason: 'Cannot cross through another wall' };
      }
    }

    const testWalls = state.walls.concat({
      id: '__test__',
      col,
      row,
      orientation,
      placedBy: player,
    });

    for (const pawn of state.pawns) {
      const targetList = state.targets[pawn.player];
      if (!canReachAllTargets(cols, rows, pawn.pos, targetList, testWalls)) {
        return { valid: false, reason: 'Cannot trap a pawn or seal a home base' };
      }
    }

    return { valid: true };
  }

  function checkWinner(state) {
    const count = state.config.playerCount;
    for (let pid = 1; pid <= count; pid++) {
      const targetList = state.targets[pid];
      const playerPawns = state.pawns.filter((p) => p.player === pid);

      if (state.config.winCondition === 'any') {
        if (playerPawns.some((pawn) => targetList.some((b) => posEq(pawn.pos, b)))) {
          return pid;
        }
      } else {
        if (playerPawns.every((pawn) => targetList.some((b) => posEq(pawn.pos, b)))) {
          return pid;
        }
      }
    }
    return null;
  }

  function nextPlayerId(state, currentTurn) {
    return (currentTurn % state.config.playerCount) + 1;
  }

  function selectPawn(state, pawnId) {
    if (state.phase !== 'move') return state;
    const pawn = state.pawns.find((p) => p.id === pawnId && p.player === state.turn);
    if (!pawn) return state;
    return { ...state, selectedPawnId: pawnId };
  }

  function applyPawnMove(state, pawnId, dest) {
    if (state.phase !== 'move') return state;
    const pawn = state.pawns.find((p) => p.id === pawnId && p.player === state.turn);
    if (!pawn) return state;

    const validMoves = getValidPawnMoves(state, pawnId);
    const chosenMove = validMoves.find((m) => posEq(m.dest, dest));
    if (!chosenMove) return state;

    const prevSnapshot = cloneSnapshot(state);
    const from = { ...pawn.pos };
    const nextPawns = state.pawns.map((p) =>
      p.id === pawnId ? { ...p, pos: { ...dest } } : { ...p, pos: { ...p.pos } }
    );

    const record = {
      turnNumber: state.turnNumber,
      player: state.turn,
      pawnId,
      from,
      to: { ...dest },
      path: chosenMove.path.map((pt) => ({ ...pt })),
      jumped: chosenMove.jumped,
    };

    const nextStateBase = {
      ...state,
      pawns: nextPawns,
      selectedPawnId: pawnId,
      lastMovedPawnId: pawnId,
      history: state.history.concat(record),
      undoStack: state.undoStack.concat(prevSnapshot),
    };

    const winner = checkWinner(nextStateBase);
    if (winner) {
      return {
        ...nextStateBase,
        phase: 'finished',
        winner,
      };
    }

    const remainingWalls = state.supply[state.turn].H + state.supply[state.turn].V;
    if (remainingWalls <= 0) {
      const nextTurn = nextPlayerId(state, state.turn);
      const nextPawn = nextPawns.find((p) => p.player === nextTurn);
      return {
        ...nextStateBase,
        turn: nextTurn,
        phase: 'move',
        turnNumber: state.turnNumber + 1,
        selectedPawnId: nextPawn ? nextPawn.id : null,
      };
    }

    return {
      ...nextStateBase,
      phase: 'wall',
    };
  }

  function applyWallPlacement(state, col, row, orientation) {
    if (state.phase !== 'wall') return state;

    const validation = validateWallPlacement(state, col, row, orientation, state.turn);
    if (!validation.valid) return state;

    const prevSnapshot = cloneSnapshot(state);
    const newWall = {
      id: `w-${state.walls.length + 1}-${col}-${row}-${orientation}`,
      col,
      row,
      orientation,
      placedBy: state.turn,
    };

    const nextTurn = nextPlayerId(state, state.turn);
    const nextPawn = state.pawns.find((p) => p.player === nextTurn);
    const updatedHistory = state.history.map((entry, idx) =>
      idx === state.history.length - 1 ? { ...entry, wallPlaced: newWall } : entry
    );

    const nextSupply = cloneSupply(state.supply);
    nextSupply[state.turn][orientation] -= 1;

    return {
      ...state,
      walls: state.walls.concat(newWall),
      supply: nextSupply,
      turn: nextTurn,
      phase: 'move',
      turnNumber: state.turnNumber + 1,
      selectedPawnId: nextPawn ? nextPawn.id : null,
      history: updatedHistory,
      undoStack: state.undoStack.concat(prevSnapshot),
    };
  }

  function isPlayerHuman(state, playerId) {
    const p = state.config.players && state.config.players[playerId - 1];
    return p ? !p.isAI : playerId === 1;
  }

  function undoLastAction(state) {
    if (state.undoStack.length === 0) return state;

    // Revert back to the last human player's turn if any human player exists
    const hasAnyHuman = state.config.players && state.config.players.some((p) => !p.isAI);
    if (hasAnyHuman && state.config.players.some((p) => p.isAI)) {
      let idx = state.undoStack.length - 1;
      while (idx > 0 && !isPlayerHuman(state, state.undoStack[idx].turn)) {
        idx--;
      }
      const target = state.undoStack[idx];
      return {
        ...state,
        ...cloneSnapshot(target),
        undoStack: state.undoStack.slice(0, idx),
      };
    }

    const target = state.undoStack[state.undoStack.length - 1];
    return {
      ...state,
      ...cloneSnapshot(target),
      undoStack: state.undoStack.slice(0, -1),
    };
  }

  function shortestCellDistance(cols, rows, start, targets, walls) {
    const total = cols * rows;
    const dist = new Int16Array(total).fill(-1);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const startIdx = start.row * cols + start.col;
    dist[startIdx] = 0;
    queue[tail++] = startIdx;

    const targetMask = new Uint8Array(total);
    for (const t of targets) {
      targetMask[t.row * cols + t.col] = 1;
    }
    if (targetMask[startIdx]) return 0;

    while (head < tail) {
      const curr = queue[head++];
      const d = dist[curr];
      const c = curr % cols;
      const r = (curr - c) / cols;

      if (c + 1 < cols) {
        const next = curr + 1;
        if (dist[next] === -1 && !isEdgeBlocked({ col: c, row: r }, { col: c + 1, row: r }, walls)) {
          if (targetMask[next]) return d + 1;
          dist[next] = d + 1;
          queue[tail++] = next;
        }
      }
      if (c - 1 >= 0) {
        const next = curr - 1;
        if (dist[next] === -1 && !isEdgeBlocked({ col: c, row: r }, { col: c - 1, row: r }, walls)) {
          if (targetMask[next]) return d + 1;
          dist[next] = d + 1;
          queue[tail++] = next;
        }
      }
      if (r + 1 < rows) {
        const next = curr + cols;
        if (dist[next] === -1 && !isEdgeBlocked({ col: c, row: r }, { col: c, row: r + 1 }, walls)) {
          if (targetMask[next]) return d + 1;
          dist[next] = d + 1;
          queue[tail++] = next;
        }
      }
      if (r - 1 >= 0) {
        const next = curr - cols;
        if (dist[next] === -1 && !isEdgeBlocked({ col: c, row: r }, { col: c, row: r - 1 }, walls)) {
          if (targetMask[next]) return d + 1;
          dist[next] = d + 1;
          queue[tail++] = next;
        }
      }
    }

    return 9999;
  }

  root.BlockadeEngine = {
    posEq,
    posKey,
    formatCoord,
    getStartingBases,
    computeTargetBases,
    createInitialGameState,
    isEdgeBlocked,
    getValidPawnMoves,
    canReachAllTargets,
    validateWallPlacement,
    checkWinner,
    selectPawn,
    applyPawnMove,
    applyWallPlacement,
    undoLastAction,
    shortestCellDistance,
    isPlayerHuman,
  };
})(typeof window !== 'undefined' ? window : globalThis);
