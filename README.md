# THE FORGOTTEN TRAIL — 20-Level Action-Adventure Campaign

## Play Online
- **GitHub Pages**: `https://babulal2007.github.io/The-Forgotten-Trail-/`

## Overview
A hand-painted 2D side-scrolling narrative action-adventure set across five interconnected Rajasthan-inspired regions — from **Aranyagarh Village** (`Levels 01–06`), **The Kingdom of Sand** (`07–10`), **Broken Kingdom & Emerald Ruins** (`11–14`), and **The Sunken City** (`15–18`), to **The Last Gate** (`19–20`). Play as **Neera** (19, explorer), master talwar sword combos and bow archery, uncover the lost Ancient Water Network alongside **Elder Devraj** and **Meera**, defeat eight regional guardians, craft Artisan Designs, and decide the network's fate across three endings.

## Controls
- **A / D** or **Left / Right Arrow**: Move
- **Shift**: Run / Sprint
- **Space / W / Up Arrow**: Variable Jump / Climb Stairs & Ladders
- **S / Down Arrow**: Drop through elevated platforms
- **Right-Click** (or **F**): 3-Hit Sword Combo · **G**: Heavy Attack · **V**: Guard / Timed Parry
- **Left-Click**: Bow & Arrow Shoot · **R**: Reload · **3–7**: Switch Arrows (Normal, Hydro, Explosive, Fire, Rope)
- **C**: Dodge Roll · **Q**: Grapple Anchor · **E**: Interact / Talk / Inspect
- **K / J / M / I**: Skill Tree / Journal / World Map / Exploration Satchel
- **Esc**: Pause · **F3**: FPS & Asset Diagnostics

## Project Structure
- `index.html` — Entry HTML, loading screen, HUD & game overlays
- `css/style.css` — Hand-painted Rajasthani manuscript & mobile-responsive UI
- `js/` — Modular engine (`asset-manifest.js`, `enemy-manifest.js`, `campaign-registry.js`, `localization.js`, `save-system.js`, `asset-loader.js`, `audio-manager.js`, `vfx-manager.js`, `input-manager.js`, `animation-manager.js`, `enemy-animator.js`, `player-controller.js`, `combat-manager.js`, `level-config.js`, `region-levels.js`, `puzzle-manager.js`, `renderer.js`, `ui-manager.js`, `game-engine.js`)
- `data/` — `asset-manifest.json`, `animation-metadata.json`, `enemy-animation-manifest.json`, `story-level-config.json`
- `assets/` — Extracted sprite sheets, architectures, backgrounds, props, UI emblems, VFX atlases, and 3 MP3 soundtrack scores
- `.github/workflows/deploy-pages.yml` — Automated GitHub Pages deployment workflow
