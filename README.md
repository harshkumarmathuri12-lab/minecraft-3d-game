# TERRAFORGE — 3D Voxel Sandbox Survival Game

An original, lightweight, browser-based 3D voxel sandbox survival game built with **HTML5, CSS3, JavaScript ES Modules, Three.js, Web Workers, Web Audio API, Pointer Lock API, and IndexedDB** — bundled with **Vite**.

No React, no heavy frameworks, no external image or audio downloads.

---

## Features Implemented

- **Chunked 3D Voxel Engine**
  - `16 × 96 × 16` chunk architecture with **hidden-face removal** and **4-corner vertex Ambient Occlusion (AO)**.
  - Separate opaque, alpha-cutout (`leaves`, `glass`, `torch`), and translucent (`water`) merged chunk meshes — never one mesh per block.
  - Background terrain generation offloaded to a **Web Worker** (`src/world/worldGenWorker.js`) with graceful main-thread fallback.
  - Dynamic distance-based chunk loading/unloading, capped per-frame mesh rebuild budget, and proper geometry/material disposal.
  - Fast zero-allocation **3D DDA voxel raycasting** for block targeting, mining, and placement.

- **Procedural World Generation (Deterministic Seed)**
  - Multi-octave value noise & ridged mountain noise driving 5 biomes: **Plains, Forest, Desert, Snow, and Mountains**.
  - Terrain types: Standard Biomes, Amplified Mountains, and Flat Builder.
  - Underground **3D noise caves**, sea-level **water**, **oak/pine trees**, **cacti**, and depth-stratified **ores** (Coal, Iron, Gold, Diamond).

- **Original Procedural Assets**
  - 100% original `256 × 256` pixel-art texture atlas (`16 × 16` tiles) + isometric 32×32 UI item icons rendered on canvas.
  - Synthesized **Web Audio API** sound effects (dig, break, place, footsteps per surface, jump, pickup, craft, eat, hurt, mob hit, UI clicks, ambient breeze/crickets).

- **Gameplay & Systems**
  - **First-Person Controller**: WASD movement, mouse look (Pointer Lock), sprint, jump, swim, Creative flight (`F`), fall damage, view bobbing, sprint FOV boost, and animated held item viewmodel.
  - **Inventory & Crafting**: 9-slot hotbar + 27-slot backpack, drag-and-drop / split / shift-quick-move / drop (`Q`), **2×2 player crafting**, **3×3 Crafting Table**, Quick-Craft Recipe Book, **Furnace smelting** (iron/gold ingots, glass, stone, cooked meats), and searchable **Creative Catalog**.
  - **Survival**: Health, hunger, saturation, natural regen, starvation, XP & levels, 4 difficulties (`Peaceful`, `Easy`, `Normal`, `Hard`), death & respawn.
  - **Mobs & Animals**: Cow, Sheep, Pig, Chicken (wander/flee/drops) and Zombie, Skeleton, Spider (night spawning, player chase/attack, undead daylight burn).
  - **Day & Night Cycle**: Orbiting sun & moon, stars, instanced drifting voxel clouds, smooth sunrise/day/sunset/night sky & fog transitions.
  - **IndexedDB Persistence**: Create, load, save, delete worlds with **Run-Length Encoded (RLE)** modified chunks, player state, inventory, time, day count, furnace states, and periodic autosave.
  - **Settings**: Graphics presets (`LOW`, `MEDIUM`, `HIGH`), render distance, FOV, mouse sensitivity, master/SFX volumes, day duration, camera bob, invert Y, FPS counter, fullscreen toggle, and rebindable keys (saved in `localStorage`).

---

## Getting Started

### Prerequisites
- Node.js 18+ (tested on v26.8.1)

### Installation
```bash
npm install
```

### Development Server
```bash
npm run dev
```
Open the local URL printed by Vite (default `http://localhost:5173/`).

### Production Build
```bash
npm run build
npm run preview
```

---

## Controls

| Action | Default Key |
| --- | --- |
| Move | `W` `A` `S` `D` |
| Jump / Swim Up | `Space` |
| Sprint | `Shift` |
| Fly Up / Down (Creative) | `Space` / `Ctrl` |
| Toggle Fly (Creative) | `F` |
| Mine / Attack | `Left Click` |
| Place / Eat / Use Table or Furnace | `Right Click` |
| Inventory & Crafting | `E` |
| Drop Selected Item | `Q` |
| Hotbar Slots | `1`–`9` or Mouse Wheel |
| Pause Menu | `Esc` |

---

## Performance & Storage Notes

- **Tiny Bundle Size**: App JS ~43 KB gzipped, CSS ~3.6 KB gzipped, Web Worker ~7 KB, Three.js split into a separately cacheable chunk (~119 KB gzipped).
- **Single-Draw-Call FX**: Block-break particles (`InstancedMesh`) and sky clouds (`InstancedMesh`) each render in 1 draw call.
- **Compact Saves**: Only modified chunks are stored using RLE compression inside IndexedDB; unmodified terrain is regenerated deterministically from the world seed.
- **Integrated GPU Friendly**: Default `Medium` preset disables real-time shadows and caps pixel ratio at `1.5×`. Switch to `Low` for older laptops (4-chunk render distance, AO off, capped particles).

---

## Known Limitations & Future Roadmap

- **Furnace / Torch Local Lighting**: Torches currently provide a subtle neighbor-face boost rather than full flood-fill RGB voxel light propagation.
- **Water Flow**: Water blocks are static at sea level / placement rather than cellular-automata flowing fluids.
- **Planned Enhancements**:
  - Flood-fill block lighting & smooth skylight propagation.
  - Armor slots & equipment durability bars.
  - Sound-effect variations & subtle underground cave reverb.
  - Export/Import `.terraforge` world backups as JSON files.
  - Optional multiplayer co-op via WebRTC / WebSockets.
