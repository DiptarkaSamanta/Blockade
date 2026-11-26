(function (root) {
  'use strict';

  const E = root.BlockadeEngine;

  function getBestDistanceForPlayer(state, player, walls) {
    const targetList = state.targets[player];
    const pawns = state.pawns.filter((p) => p.player === player);
    const dists = pawns.map((p) =>
      E.shortestCellDistance(state.config.cols, state.config.rows, p.pos, targetList, walls)
    );
    if (state.config.winCondition === 'all') {
      return {
        min: Math.max(...dists),
        sum: dists.reduce((a, b) => a + b, 0),
      };
    }
    return {
      min: Math.min(...dists),
      sum: dists.reduce((a, b) => a + b, 0),
    };
  }

  function getLeadingOpponent(state, player, walls) {
    let bestOpp = player === 1 ? 2 : 1;
    let bestMin = Infinity;
    for (let pid = 1; pid <= state.config.playerCount; pid++) {
      if (pid === player) continue;
      const d = getBestDistanceForPlayer(state, pid, walls).min;
      if (d < bestMin) {
        bestMin = d;
        bestOpp = pid;
      }
    }
    return bestOpp;
  }

  function chooseAIPawnMove(state, difficultyOverride) {
    const player = state.turn;
    const pawns = state.pawns.filter((p) => p.player === player);
    const targetList = state.targets[player];
    const { cols, rows } = state.config;
    const difficulty = difficultyOverride || state.config.aiDifficulty;

    const candidates = [];

    for (const pawn of pawns) {
      const moves = E.getValidPawnMoves(state, pawn.id);
      for (const move of moves) {
        if (targetList.some((b) => E.posEq(b, move.dest))) {
          const next = E.applyPawnMove(state, pawn.id, move.dest);
          if (next.winner === player) {
            return { pawnId: pawn.id, move };
          }
        }

        const tempState = E.applyPawnMove(state, pawn.id, move.dest);
        const postScore = getBestDistanceForPlayer(tempState, player, state.walls);
        const oldDist = E.shortestCellDistance(cols, rows, pawn.pos, targetList, state.walls);
        const newDist = E.shortestCellDistance(cols, rows, move.dest, targetList, state.walls);

        const progress = (oldDist - newDist) * 14 - postScore.min * 10 - postScore.sum * 1.5;
        const centerBonus =
          (1 - Math.abs(move.dest.col - (cols - 1) / 2) / Math.max(1, cols / 2)) * 0.6;
        const twoStepBonus = move.steps === 2 ? 0.5 : 0;
        const noise = difficulty === 'casual' ? (Math.random() - 0.5) * 8 : Math.random() * 0.2;

        candidates.push({
          pawnId: pawn.id,
          move,
          score: progress + centerBonus + twoStepBonus + noise,
        });
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    return { pawnId: candidates[0].pawnId, move: candidates[0].move };
  }

  function chooseAIWallPlacement(state, difficultyOverride) {
    const player = state.turn;
    const opponent = getLeadingOpponent(state, player, state.walls);
    const { cols, rows } = state.config;
    const difficulty = difficultyOverride || state.config.aiDifficulty;

    const supply = state.supply[player];
    const orientations = [];
    if (supply.H > 0) orientations.push('H');
    if (supply.V > 0) orientations.push('V');
    if (orientations.length === 0) return null;

    const baseAi = getBestDistanceForPlayer(state, player, state.walls);
    const baseOpp = getBestDistanceForPlayer(state, opponent, state.walls);

    const oppPawns = state.pawns.filter((p) => p.player === opponent);
    const aiPawns = state.pawns.filter((p) => p.player === player);

    const leadOpp = oppPawns.reduce(
      (best, p) => {
        const d = E.shortestCellDistance(cols, rows, p.pos, state.targets[opponent], state.walls);
        return d < best.d ? { p, d } : best;
      },
      { p: oppPawns[0], d: 9999 }
    ).p;

    const candidates = [];

    for (let c = 0; c <= cols - 2; c++) {
      for (let r = 0; r <= rows - 2; r++) {
        const nearOpp = oppPawns.some(
          (p) => Math.abs(p.pos.col - c) <= 4 && Math.abs(p.pos.row - r) <= 4
        );
        const nearAi = aiPawns.some(
          (p) => Math.abs(p.pos.col - c) <= 2 && Math.abs(p.pos.row - r) <= 2
        );
        const nearGoals = state.targets[opponent].some(
          (b) => Math.abs(b.col - c) <= 3 && Math.abs(b.row - r) <= 3
        );

        if (difficulty !== 'master' && !nearOpp && !nearAi && !nearGoals) {
          continue;
        }

        for (const orientation of orientations) {
          let geomBlocked = false;
          for (const w of state.walls) {
            if (w.orientation === orientation) {
              if (orientation === 'H' && w.row === r && Math.abs(w.col - c) <= 1) {
                geomBlocked = true;
                break;
              }
              if (orientation === 'V' && w.col === c && Math.abs(w.row - r) <= 1) {
                geomBlocked = true;
                break;
              }
            } else if (w.col === c && w.row === r) {
              geomBlocked = true;
              break;
            }
          }
          if (geomBlocked) continue;

          if (!E.validateWallPlacement(state, c, r, orientation, player).valid) continue;

          const testWalls = state.walls.concat({
            id: '__eval__',
            col: c,
            row: r,
            orientation,
            placedBy: player,
          });

          const nextAi = getBestDistanceForPlayer(state, player, testWalls);
          const nextOpp = getBestDistanceForPlayer(state, opponent, testWalls);

          const oppDeltaMin = nextOpp.min - baseOpp.min;
          const oppDeltaSum = nextOpp.sum - baseOpp.sum;
          const aiDeltaMin = nextAi.min - baseAi.min;
          const aiDeltaSum = nextAi.sum - baseAi.sum;

          let score =
            oppDeltaMin * 12 + oppDeltaSum * 2.5 - aiDeltaMin * 13 - aiDeltaSum * 2.5;

          const distToLead =
            Math.abs(leadOpp.pos.col - (c + 0.5)) + Math.abs(leadOpp.pos.row - (r + 0.5));
          if (distToLead <= 1.6 && oppDeltaMin > 0) {
            score += 3;
          }

          const typeBalance =
            (supply[orientation] - supply[orientation === 'H' ? 'V' : 'H']) * 0.15;
          const noise = difficulty === 'casual' ? (Math.random() - 0.5) * 6 : Math.random() * 0.2;

          candidates.push({
            col: c,
            row: r,
            orientation,
            score: score + typeBalance + noise,
          });
        }
      }
    }

    if (candidates.length === 0) {
      for (let c = 0; c <= cols - 2; c++) {
        for (let r = 0; r <= rows - 2; r++) {
          for (const orientation of orientations) {
            if (E.validateWallPlacement(state, c, r, orientation, player).valid) {
              return { col: c, row: r, orientation };
            }
          }
        }
      }
      return null;
    }

    candidates.sort((a, b) => b.score - a.score);
    return {
      col: candidates[0].col,
      row: candidates[0].row,
      orientation: candidates[0].orientation,
    };
  }

  function getSuggestedWallOrientation(state) {
    const s = state.supply[state.turn];
    if (s.H > 0 && s.V === 0) return 'H';
    if (s.V > 0 && s.H === 0) return 'V';
    return s.H >= s.V ? 'H' : 'V';
  }

  root.BlockadeAI = {
    getBestDistanceForPlayer,
    getLeadingOpponent,
    chooseAIPawnMove,
    chooseAIWallPlacement,
    getSuggestedWallOrientation,
  };
})(typeof window !== 'undefined' ? window : globalThis);
