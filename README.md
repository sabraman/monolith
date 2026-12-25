<p align="center">
  <img src="assets/icon.svg" width="96" height="96" alt="Quiet Water icon">
</p>

<h1 align="center">Quiet Water</h1>

<p align="center">An interactive 3D simulation of time, erosion, weather, and falling debris.</p>

<p align="center">
  <img src="docs/screenshots/quiet-water-rain.png" alt="Quiet Water during rain, with debris falling from the monolith">
</p>

<p align="center"><em>Rain, wind, and falling debris</em></p>

<p align="center">
  <img src="docs/screenshots/quiet-water-snow.png" alt="Quiet Water under snow, with the monolith reflected in the water">
</p>

<p align="center"><em>Snow, clouds, and water ripples</em></p>

## About

Quiet Water places a dark monolith on reflective water. Time wears it down layer by layer. Wind carries the dust and shards away. Rain, snow, fog, clouds, and cursor movement change the scene while procedural sound follows the simulation.

The game started as a single HTML prototype and now has a modular TypeScript codebase. The simulation runs on a fixed, seeded timeline, so rewinding and loading a run reproduce the same result.

## Features

- Layered monolith erosion with deterministic seeds
- Reflective water with shader-based waves and cursor ripples
- ASCII dust, falling shards, wind, collisions, and settling
- Rain, snow, snow cover, clouds, fog, and changing light
- Orbit camera and cursor interaction with the debris field
- Procedural wind, rain, water, and time-direction audio
- Rewindable simulation with versioned local saves
- Quality settings for different devices

## Tech stack

- Bun
- Vite
- React and TypeScript
- Three.js
- React Three Fiber and Drei
- Vitest

## Run locally

```bash
bun install
bun run dev
```

Open the local URL printed by Vite.

## Controls

- Drag the scene to orbit the camera.
- Click the water or debris to create a ripple and push nearby particles.
- Use the time control to pause, move forward, or rewind the simulation.
- Change weather and particle settings from the control panel.
- Save a run and load it later from the same browser.

## Development checks

```bash
bun run build
bun test
bun run test
```

The simulation core stays independent of React, Three.js, the DOM, and Web Audio. Rendering, input, sound, persistence, and UI connect to it through explicit state and commands.
