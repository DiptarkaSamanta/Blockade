(function (root) {
  'use strict';

  const BOARD_PRESETS = [
    {
      id: 'classic',
      name: 'Classic 11×14',
      subtitle: 'Original 1975 2-Player layout',
      cols: 11,
      rows: 14,
      playerCount: 2,
      pawnsPerPlayer: 2,
      horizontalWalls: 9,
      verticalWalls: 9,
    },
    {
      id: 'compact',
      name: 'Quick Duel 7×9',
      subtitle: 'Fast 2-Player tactical matches',
      cols: 7,
      rows: 9,
      playerCount: 2,
      pawnsPerPlayer: 2,
      horizontalWalls: 5,
      verticalWalls: 5,
    },
    {
      id: 'triad',
      name: '3-Player Triad 11×11',
      subtitle: 'Three-way perimeter race',
      cols: 11,
      rows: 11,
      playerCount: 3,
      pawnsPerPlayer: 2,
      horizontalWalls: 6,
      verticalWalls: 6,
    },
    {
      id: 'quad',
      name: '4-Player Cross 11×11',
      subtitle: 'North vs South & East vs West',
      cols: 11,
      rows: 11,
      playerCount: 4,
      pawnsPerPlayer: 2,
      horizontalWalls: 6,
      verticalWalls: 6,
    },
    {
      id: 'hexa',
      name: '6-Player Arena 13×13',
      subtitle: 'Grand 6-player tactical labyrinth',
      cols: 13,
      rows: 13,
      playerCount: 6,
      pawnsPerPlayer: 1,
      horizontalWalls: 5,
      verticalWalls: 5,
    },
    {
      id: 'octa',
      name: '8-Player Mega 15×15',
      subtitle: 'All-out 8-player maze battle',
      cols: 15,
      rows: 15,
      playerCount: 8,
      pawnsPerPlayer: 1,
      horizontalWalls: 4,
      verticalWalls: 4,
    },
  ];

  const PAWN_SHAPES = [
    { id: 'classic', name: 'Classic Spire', icon: '♟️' },
    { id: 'crown', name: 'Royal Crown', icon: '👑' },
    { id: 'rocket', name: 'Cyber Rocket', icon: '🚀' },
    { id: 'crystal', name: 'Floating Gem', icon: '💎' },
    { id: 'rook', name: 'Castle Rook', icon: '🏰' },
    { id: 'totem', name: 'Minecraft Totem', icon: '🗿' },
    { id: 'mysticbook', name: 'Mystic Book', icon: '📖' },
    { id: 'timehourglass', name: 'Time Hourglass', icon: '⏳' },
    { id: 'dragonegg', name: 'Dragon Egg', icon: '🥚' },
    { id: 'energycore', name: 'Energy Core', icon: '⚡' },
    { id: 'starbeacon', name: 'Star Beacon', icon: '🌟' },
    { id: 'magicpotion', name: 'Magic Potion', icon: '🧪' },
    { id: 'treasurechest', name: 'Treasure Chest', icon: '🪙' },
    { id: 'knighthelmet', name: 'Knight Helmet', icon: '🛡️' },
    { id: 'wizardhat', name: 'Wizard Hat', icon: '🧙' },
    { id: 'crystalobelisk', name: 'Crystal Obelisk', icon: '🔮' },
    { id: 'techcube', name: 'Tech Cube', icon: '🤖' },
    { id: 'foresttree', name: 'Forest Tree', icon: '🌲' },
  ];

  const DEFAULT_PLAYER_COLORS = [
    '#f43f5e', // P1 Coral Red
    '#f59e0b', // P2 Amber Gold
    '#8b5cf6', // P3 Electric Violet
    '#ec4899', // P4 Hot Magenta
    '#f97316', // P5 Tangerine
    '#14b8a6', // P6 Lagoon Teal
    '#eab308', // P7 Sun Yellow
    '#6366f1', // P8 Royal Indigo
  ];

  const DEFAULT_PLAYER_SHAPES = [
    'classic',
    'crown',
    'rocket',
    'crystal',
    'rook',
    'totem',
    'wizardhat',
    'dragonegg',
  ];

  const THEMES = {
    'candy-pop': {
      id: 'candy-pop',
      name: 'Candy Pop',
      tagline: 'Vibrant glossy acrylic pieces & crisp tiles',
      sceneBg: 0x0f172a,
      cssBg: 'radial-gradient(circle at 50% 25%, #1e293b 0%, #090f1d 100%)',
      frameColor: 0x24324d,
      frameAccent: 0x3b527a,
      grooveColor: 0x162033,
      tilePalette: ['#f8fafc', '#dbeafe'],
      p1Color: '#f43f5e',
      p2Color: '#f59e0b',
      hWallColor: '#0ea5e9',
      vWallColor: '#10b981',
      highlightValid: '#22d3ee',
      highlightJump: '#a855f7',
      hintColor: '#facc15',
    },
    'rainbow-prism': {
      id: 'rainbow-prism',
      name: 'Rainbow Prism',
      tagline: 'Colorful pastel checkerboard rows & jewel pawns',
      sceneBg: 0x15132b,
      cssBg: 'radial-gradient(circle at 50% 25%, #2a214a 0%, #0f0d1e 100%)',
      frameColor: 0x2d2654,
      frameAccent: 0x52468f,
      grooveColor: 0x1c1736,
      tilePalette: ['#ffe4e6', '#fef3c7', '#dcfce7', '#dbeafe', '#f3e8ff'],
      rainbowRows: true,
      p1Color: '#ff2e63',
      p2Color: '#7c3aed',
      hWallColor: '#0284c7',
      vWallColor: '#059669',
      highlightValid: '#38bdf8',
      highlightJump: '#f43f5e',
      hintColor: '#fde047',
    },
    'sunset-arcade': {
      id: 'sunset-arcade',
      name: 'Sunset Arcade',
      tagline: 'Warm coral tiles with neon magenta & lime',
      sceneBg: 0x1b0e1e,
      cssBg: 'radial-gradient(circle at 50% 25%, #3d1c3c 0%, #130916 100%)',
      frameColor: 0x3c1f40,
      frameAccent: 0x6b3773,
      grooveColor: 0x241127,
      tilePalette: ['#fff1e6', '#fde2e4'],
      p1Color: '#ec4899',
      p2Color: '#fb923c',
      hWallColor: '#06b6d4',
      vWallColor: '#84cc16',
      highlightValid: '#38bdf8',
      highlightJump: '#facc15',
      hintColor: '#fde047',
    },
    'royal-wood': {
      id: 'royal-wood',
      name: 'Boutique Maple',
      tagline: 'Heirloom walnut frame with maple & ivory tiles',
      sceneBg: 0x17120e,
      cssBg: 'radial-gradient(circle at 50% 25%, #2e241c 0%, #100c09 100%)',
      frameColor: 0x4a3121,
      frameAccent: 0x734e37,
      grooveColor: 0x2b1c12,
      tilePalette: ['#fef3c7', '#e7cfa9'],
      p1Color: '#dc2626',
      p2Color: '#eab308',
      hWallColor: '#2563eb',
      vWallColor: '#059669',
      highlightValid: '#34d399',
      highlightJump: '#fb923c',
      hintColor: '#fde047',
    },
    'cyber-neon': {
      id: 'cyber-neon',
      name: 'Cyber Prism',
      tagline: 'Obsidian grid with electric neon barriers',
      sceneBg: 0x050814,
      cssBg: 'radial-gradient(circle at 50% 25%, #111b33 0%, #04060f 100%)',
      frameColor: 0x182338,
      frameAccent: 0x33476e,
      grooveColor: 0x0b111d,
      tilePalette: ['#1e293b', '#273549'],
      p1Color: '#ff2e93',
      p2Color: '#ffbe0b',
      hWallColor: '#00d4ff',
      vWallColor: '#00f59b',
      highlightValid: '#38bdf8',
      highlightJump: '#c084fc',
      hintColor: '#fde047',
    },
  };

  function recommendedWallsForBoard(cols, rows, playerCount) {
    const count = Math.max(2, playerCount || 2);
    const area = cols * rows;
    const perPlayer = Math.round(((area / 154) * 18) / count);
    return Math.max(2, Math.min(20, perPlayer));
  }

  function buildPlayersList(playerCount, mode, existingPlayers, theme) {
    const n = Math.max(2, Math.min(8, Math.round(playerCount || 2)));
    const activeTheme = theme || THEMES['candy-pop'];
    const list = [];
    for (let i = 0; i < n; i++) {
      const prev = existingPlayers && existingPlayers[i];
      const defaultColor =
        i === 0
          ? activeTheme.p1Color
          : i === 1
          ? activeTheme.p2Color
          : DEFAULT_PLAYER_COLORS[i % DEFAULT_PLAYER_COLORS.length];
      const isAI = prev ? Boolean(prev.isAI) : mode === 'ai' && i > 0;
      list.push({
        id: i + 1,
        name: `Player ${i + 1}`,
        isAI: i === 0 ? (prev ? Boolean(prev.isAI) : false) : isAI,
        color: (prev && prev.color) || defaultColor,
        shape: (prev && prev.shape) || DEFAULT_PLAYER_SHAPES[i % DEFAULT_PLAYER_SHAPES.length],
      });
    }
    return list;
  }

  function createDefaultConfig() {
    const baseTheme = THEMES['candy-pop'];
    return {
      cols: 11,
      rows: 14,
      playerCount: 2,
      pawnsPerPlayer: 2,
      horizontalWallsPerPlayer: 9,
      verticalWallsPerPlayer: 9,
      mode: 'ai',
      aiDifficulty: 'tactical',
      winCondition: 'any',
      targetMode: 'opposite',
      themeId: 'candy-pop',
      autoFlipCamera: false,
      players: buildPlayersList(2, 'ai', null, baseTheme),
      customColors: {
        p1Color: baseTheme.p1Color,
        p2Color: baseTheme.p2Color,
        hWallColor: baseTheme.hWallColor,
        vWallColor: baseTheme.vWallColor,
      },
    };
  }

  root.BlockadePresets = {
    BOARD_PRESETS,
    PAWN_SHAPES,
    DEFAULT_PLAYER_COLORS,
    DEFAULT_PLAYER_SHAPES,
    THEMES,
    recommendedWallsForBoard,
    buildPlayersList,
    createDefaultConfig,
  };
})(typeof window !== 'undefined' ? window : globalThis);
