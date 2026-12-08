# CryoMelt: Frozen Planet

CryoMelt is a browser-based 3D exploration and glacier-melting game. It runs as native ES modules on GitHub Pages; there is no build step or npm setup. Three.js 0.175 is loaded from jsDelivr, so the first launch requires network access to that CDN.

## Project files

- `index.html` contains the semantic game UI, iOS Web App metadata, the Three.js import map, and the versioned module entry point.
- `styles.css` contains the responsive glass-style interface and touch-scroll behavior.
- `js/game.js` contains the Three.js scene, progression, controls, combat, and persistence.
- `js/models.js`, `js/shaders.js`, `js/audio.js`, and `js/ui.js` provide the procedural bot, WebGL shaders, Web Audio effects, and modal/tab controls.

## Controls

- Move: WASD, ZQSD, arrow keys, or the left touch joystick.
- Look: mouse or drag on the right half of the screen.
- Melt: hold Space, left mouse, or **FONDRE**; **AUTO** toggles automatic fire.
- **DASH** / Shift: short movement burst. **NOVA** / E: close-range thermal burst.
- Pause or resume: **Escape**. Camera sensitivity, master/SFX volume, and graphics quality are configurable in Settings.

Clear sectors 1–5 to finish the campaign, then choose free play or New Game+ while keeping Solar Cores.
Progress, settings, skins, and daily records are stored in the browser's local storage.