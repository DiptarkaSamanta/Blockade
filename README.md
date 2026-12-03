# Blockade 3D 🧱

An interactive, colorful 3D tabletop strategy game inspired by the classic 1975 **Blockade** board game — built with **Three.js**, **zero build steps**, customizable **2–8 player** arenas, sculpted 3D pawn styles, synchronized 3D wall trays, and smart AI.

[![Play Online](https://img.shields.io/badge/Play%20Online-GitHub%20Pages-brightgreen?style=for-the-badge&logo=github)](https://diptarkasamanta.github.io/Blockade/)

![Blockade 3D Board](./screenshot.png)

---

## 🌐 Play Online in Your Browser

Play directly with zero installation via GitHub Pages (once enabled in repository settings):
👉 **[https://diptarkasamanta.github.io/Blockade/](https://diptarkasamanta.github.io/Blockade/)**

---

## ⚡ Quick Start (Windows / Local)

- **Windows**: Double-click **`start_game.bat`** to start a local Python HTTP server on port `8080` and open the game automatically in your browser.
- **Direct Open**: Open **`index.html`** directly in any modern browser (all scripts and Three.js libraries are bundled locally for full offline play).

---

## ✨ Features

- **Interactive 3D Tabletop & Pieces (`Three.js` + `OrbitControls`)**:
  - **18 Sculpted 3D Pawn Styles**: Choose per-player between **Classic Spire**, **Royal Crown**, **Cyber Rocket**, **Floating Gem**, **Castle Rook**, **Minecraft Totem**, **Mystic Book**, **Time Hourglass**, **Dragon Egg**, **Energy Core**, **Star Beacon**, **Magic Potion**, **Treasure Chest**, **Knight Helmet**, **Wizard Hat**, **Crystal Obelisk**, **Tech Cube**, and **Forest Tree**, each with custom player colors, slow continuous in-place rotation, themed glowing smoke effects, and subtle Pawn 2 rim distinction.
  - **Real 1:1 3D Side Wall Racks**: Each player has a physical tray holding their exact Horizontal (`H`) and Vertical (`V`) walls at 1:1 board size and orientation—omitting blocks one-by-one as walls are placed (and restoring them on Undo), completely synchronized with the HUD counters.
  - **Smooth Animations & Ghost Previews**: Parabolic hop animations (including higher leaps when jumping adjacent pawns), 3D step-path previews on hover, drop-in wall animations, and translucent ghost wall snapping with instant rule validation feedback.
- **Customizable Board Size & Multi-Player Support (2–8 Players)**:
  - **Custom Dimensions**: Resize grids from **5×6 up to 16×18** with live 2D base previews, or choose presets (`Classic 11×14`, `Quick Duel 7×9`, `3-Player Triad 11×11`, `4-Player Cross 11×11`, `6-Player Arena 13×13`, `8-Player Mega 15×15`).
  - **2 to 8 Players**: Mix **Human** and **Smart AI** players freely, choose `1` or `2` pawns per player, customize Horizontal & Vertical wall supplies (`0–20`), and switch target/victory rules (`Opposite` vs `Any Opponent Base`, `Standard` vs `Full Conquest`).
- **5 Colorful Themes & Custom Wall Colors**:
  - **Candy Pop**, **Rainbow Prism**, **Sunset Arcade**, **Boutique Maple**, and **Cyber Prism**, plus custom color pickers for every player's pawns and Horizontal/Vertical walls.
- **Smart AI, Hints, Undo & Match Move History**:
  - **3 AI Difficulties**: `Casual`, `Tactical`, and `Master` using BFS shortest-path evaluation and tactical chokepoint wall scoring.
  - **AI Hint (`H`)**: Highlights the best pawn move or wall placement directly on the 3D board.
  - **Match Move Log (`M` / `📜 Read All Moves`)**: Inspect every turn's pawn path, jumps, and wall placements during or after a match, with one-click clipboard copy.
  - **Procedural Web Audio SFX**: Synthesized selection, step, jump, wall snap, and victory fanfare with mute toggle.

---

## 🎮 Controls

| Action | Control |
| --- | --- |
| Select / Move Pawn | **Left Click** pawn or glowing destination tile |
| Place Wall (Step 2) | **Hover** board grooves & **Left Click** |
| Flip Wall Orientation (`H` ↔ `V`) | **`R`**, **`Space`**, **Right Click**, or click rack/HUD |
| Orbit 3D Board | **Left Click + Drag** |
| Zoom In / Out | **Scroll Wheel** |
| Pan Camera | **Right Click + Drag** |
| AI Hint / Undo / Move Log | **`H`** / **`Z`** / **`M`** |

---

## 📁 Project Structure

```text
Blockade/
├── index.html               # App layout, HUD, Board Studio & Move Log modals
├── index.css                # Glassmorphism UI & responsive layout styles
├── start_game.bat           # Windows launcher (Python local server + browser)
├── three.min.js             # Local Three.js (r128) bundle
├── OrbitControls.js         # Local Three.js OrbitControls
├── confetti.browser.min.js  # Victory confetti effects
├── .github/workflows/       # GitHub Pages auto-deploy workflow
└── src/
    ├── presets.js           # Board presets, 5 themes, pawn shapes & defaults
    ├── engine.js            # Blockade rules, multi-player bases, BFS validation, undo
    ├── ai.js                # Casual / Tactical / Master AI & hint solver
    ├── pieces.js            # 18 custom sculpted 3D Three.js pawn builders
    ├── scene3d.js           # 3D board, synchronized racks, animations & raycasting
    ├── audio.js             # Procedural Web Audio sound engine
    └── game.js              # Game state controller, Studio modal & Move History UI
```
