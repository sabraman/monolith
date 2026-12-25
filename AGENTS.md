# AGENTS.md

## Project

«Тихая вода» is an interactive 3D simulation game. A dark monolith stands on reflective water and gradually erodes under time, wind, rain, snow, fog, and cursor interaction. The player can observe the scene, change the weather and time direction, disturb falling debris, hear procedural ambience, rewind the simulation, and save a run.

This repository is the maintainable port of the original single-page prototype. The application uses Bun, Vite, React, TypeScript, Three.js, React Three Fiber, and Drei.

The source code and tests are the authority for current behavior. Keep this document focused on durable constraints and working practices. Do not turn it into a file inventory, a rendering manual, or a copy of implementation details that belong in code.

## Commands

```bash
bun install
bun run dev
bun run build
bun test
bun run test
```

Run `bun run build`, `bun test`, and `bun run test` before handing back a code change. Use focused tests while iterating.

## Durable invariants

- The simulation core stays independent of React, Three.js, the DOM, and Web Audio.
- The simulation is deterministic for a given seed, command history, and fixed-step timeline.
- Simulation time and real time remain separate. Rendering, input, and audio must not silently change simulation rules.
- React state coordinates controls and presentation. Per-particle and per-instance data belongs in typed arrays or GPU buffers.
- Rendering reads world state and owns visual resources. Gameplay rules do not move into scene components or shaders.
- Audio reacts to simulation state and explicit user interaction. It remains optional when browser audio is unavailable.
- Save data contains versioned logical state and command history. Generated meshes, shaders, GPU buffers, and runtime objects are never persisted.
- Rewinding, loading, and resetting must restore the same logical result as replaying recorded commands from the seed.
- Visual changes should preserve the atmosphere of the original game. Check water reflection, sky, fog, erosion, debris, rain, snow, and cursor interaction together.

## Change workflow

1. Read the relevant code and tests before editing.
2. Keep gameplay, presentation, input, audio, and persistence responsibilities separate.
3. Add a focused regression test for a changed simulation or persistence rule.
4. Verify visual changes in T3 Preview when browser verification is part of the task.
5. Run the required Bun checks and report assumptions, warnings, and remaining limitations.

## Definition of done

- The requested behavior works in the application.
- The TypeScript build passes.
- Tests cover changed deterministic behavior or persistence behavior.
- The change keeps the original visual character unless the task explicitly changes it.
- Documentation still describes stable project rules and does not duplicate mutable implementation details.

## Boundaries

Do not edit secrets or generated output. Avoid broad rewrites when a local change is sufficient. Ask before destructive operations or external side effects.
