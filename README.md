# Tesseract / R⁴ — 4D NPR

<p align="right">
  <b>English</b> | <a href="./README.zh-CN.md">简体中文</a>
</p>

![License](https://img.shields.io/badge/License-MIT-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue.svg)
![Three.js](https://img.shields.io/badge/Three.js-0.187.0-black.svg)
![Vite](https://img.shields.io/badge/Vite-8.4.1-purple.svg)
![Tests](https://img.shields.io/badge/Tests-Vitest%20%2B%20Playwright-green.svg)
![WebGL2](https://img.shields.io/badge/Render-WebGL2%20NPR-orange.svg)

A browser-side **4D hypercube deep-space observatory**: 16 vertices, 32 edges, 24 square faces and 8 cubic cells, driven by strict **SO(4) rigid-body rotation** or an **XPBD constraint network**, projected through an independent **4D → 3D projection**, and rendered with Three.js WebGL2 NPR in a cosmic-wonder style.

![cosmic-wire](artifacts/cosmic-wire.png)

## ✨ Highlights

- 🧮 **Real 4D math** — every visible 4D change comes from true 4D vertex transforms and projection. No 3D rotation/scale/morph tricks are used to fake the fourth dimension.
- ⚙️ **Physics owns the state** — rigid-body and XPBD modes run on a fixed `dt = 1/120 s` accumulator; the renderer is a read-only consumer.
- 🎨 **NPR / cel-shaded look** — ink lines via `LineSegments2` screen-space pixel widths, depth+normal edge detection, paper grain, and a starfield/nebula dome — all procedurally generated, no runtime CDN, external fonts or textures.
- 🔬 **Fully tested** — 39 Vitest suites (math, topology, rigid body, XPBD, determinism), Chromium golden-image tests, Firefox/WebKit smoke tests, and a 1920×1080 performance benchmark.

## 🚀 Getting Started

```bash
npm install
npm run dev
```

The dev server runs at `http://127.0.0.1:5173`. A WebGL2-capable browser is required.

```bash
npm run typecheck
npm test
npx playwright install chromium firefox webkit
npm run test:e2e
npm run test:perf
npm run build
npm run preview
```

- `npm test` — math, topology, rigid-body, XPBD and determinism Vitest suites.
- `npm run test:e2e` — Chromium interaction + golden images; Firefox/WebKit smoke.
- `npm run test:perf` — 1920×1080, 300 warm-up frames + 300 sampled frames, output as a `performance.json` attachment.
- `?test=1` — starts paused and disables adaptive quality; never exposes test hooks.
- `window.__TESSERACT__` is registered only via a DEV-only dynamic import; production builds contain no such assignment.

## ⌨️ Controls

| Input | Behavior |
|---|---|
| Left-drag / wheel | 3D camera orbit / zoom |
| Alt + drag, Rigid running | Sustained short XW/YW torque; the rigid body still owns orientation |
| Alt + drag, Rigid paused | Rotor teleport; angular momentum zeroed and interpolation history dropped |
| Alt + drag, Frame | Only changes the 4D view rotor; particles untouched |
| `Space` / `→` | Pause / resume, or single-step while paused |
| `R` | Reset physics, camera and UI |
| `1`–`4` | Simple / Double / Isoclinic / seeded Random presets |
| `W` / `C` / `O` / `D` | Wire / Cells / projection toggle / diagnostics |
| Touch 4D pad | Same 4D semantics as the corresponding mouse mode |

The control bar collapses into a native `details` drawer on narrow screens. Initial state is paused under `prefers-reduced-motion`.

![cosmic-cells](artifacts/cosmic-cells.png)

## 🧱 Architecture Boundaries

- `src/math/` — pure Float64 math with no Three.js: topology, `Rotor4`, two independent projections, 4D clipping, rigidity rank.
- `src/physics/` — `RigidBody4` / `XpbdWorldN` own all simulation state; fixed `dt = 1/120 s` with a bounded accumulator.
- `src/render/` — read-only physics snapshots; 24 unique faces, `LineSegments2` screen-space ink lines, 16 instanced vertices, depth+normal edge outline.
- `src/ui/` — native DOM; operates through methods exposed by `App`, never writes the renderer or particles directly.
- `src/app/App.ts` — lifecycle, fixed-step loop, mode dispatch, HMR/unload dispose.

## 🌌 Visual & Projection Notes

The default is a **4D perspective projection** `s = d/(d−w)` — not a 3D camera perspective, and not a 4D orthographic projection that discards `w`. The viewpoint sits at `w = +d`; the nearest end of the object is `w = +R` and the farthest is `w = −R` (`R = 2`). Depth is redundantly encoded via color, line width, opacity and dash pattern. The visual theme is a deep-space star chart: 1800 fixed-seed stars, an analytic nebula, a two-layer spacetime edge lattice, 32 flowing light pillars, and 16 vertices with star cores and diffraction spikes. All resources are procedurally generated; the visual clock freezes when paused or under reduced motion, and nothing re-renders while idle.

A 4D projection is many-to-one: overlaps and inner/outer cell swaps in 3D are allowed. This project does **not** claim "no clipping artifacts"; instead it expresses correct 4D topology through transparency sorting, depth cues and ink lines.

## ✅ Acceptance & Limits

See `docs/ACCEPTANCE.md`. All 39 Vitest suites, Chromium golden images and Firefox/WebKit smoke tests pass. On Intel UHD hardware at 1920×1080 the cosmic theme measures a median 33.00 fps in real animation, below the 55 fps target; the waiver is recorded in `docs/DECISIONS.md`. Software (SwiftShader) results are never mixed with hardware results.

## 📚 Docs

| Document | Content |
|---|---|
| [`docs/MATH.md`](docs/MATH.md) | Tesseract topology, SO(4) rotors, projections |
| [`docs/PHYSICS.md`](docs/PHYSICS.md) | Rigid body, XPBD, fixed-step determinism |
| [`docs/ACCEPTANCE.md`](docs/ACCEPTANCE.md) | Acceptance evidence and screenshots |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Architecture decisions and waivers |
| [`docs/REFERENCES.md`](docs/REFERENCES.md) | Prior art and research sources |
| [`LICENSES.md`](LICENSES.md) / [`NOTICE`](NOTICE) | Dependency licenses and attribution |

## 📄 License

[MIT](LICENSE) © skywalkerqqq
