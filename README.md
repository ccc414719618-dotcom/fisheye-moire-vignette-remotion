# Fisheye + Moiré + Vignette (Remotion)

Editable Remotion recreation of a close-up curved fisheye smartphone screen effect featuring **convex barrel distortion**, **3D perspective tilt**, **OLED screen-filming moiré interference**, **optical lens vignette**, and an **animated highlighter sweep**.

## Composition Specs

| Property | Value |
| --- | --- |
| Composition ID | `FisheyeMoireVignette` |
| Resolution | `1080 × 1102` |
| Frame Rate | `30 fps` |
| Duration | `60 frames` (`2.0 s`) |

## Timeline Breakdown

1. **`0 – 30f` (`0.00s – 1.00s`)**: Smooth `Easing.inOut(Easing.cubic)` 3D perspective camera sweep behind a convex fisheye lens (`scale`, `rotateX/Y/Z`, `panX/Y`) with live beat-frequency moiré interference between the tilted OLED pixel rows and camera sensor scan rows.
2. **`30 – 50f` (`1.00s – 1.67s`)**: Smooth `Easing.out(Easing.cubic)` left-to-right yellow highlighter sweep behind the target substring (`highlightText`, dynamically measured via Canvas text metrics).
3. **`50 – 60f` (`1.67s – 2.00s`)**: Hold on the locked tilted perspective with crisp scanlines and optical corner vignette.

## Architecture

- [`src/schema.ts`](src/schema.ts): Zod schema & `DEFAULT_FISHEYE_MOIRE_PROPS` exposing all SMS copy, highlight target/color, timeline frames, 3D camera start/end poses, and optical shader parameters (`fisheyeK1`, `fisheyeK2`, `moireIntensity`, `scanlineDensity`, `vignetteStrength`).
- [`src/SmsScreenRenderer.ts`](src/SmsScreenRenderer.ts): High-DPI (`1.5×`) offscreen Canvas2D renderer for the dark-mode iOS Messages UI (dual-SIM status bar, Wi-Fi, battery indicator, unread pill, silhouette avatar, sender number, timestamp, rounded SMS bubble, date underlines, and dynamic highlighter layer).
- [`src/FisheyeMoireCanvas.tsx`](src/FisheyeMoireCanvas.tsx): Reusable WebGL fragment shader renderer (with automatic deterministic Canvas2D CPU fallback) implementing 2×2 rotated-grid supersampling, radial barrel distortion, 3D ray-plane perspective intersection, multi-layer moiré interference, and elliptical vignette.
- [`src/FisheyeMoireComposition.tsx`](src/FisheyeMoireComposition.tsx): Main Remotion composition wiring frame interpolation into the offscreen UI renderer and optical lens shader.

## Quick Start

```bash
npm install
```

### Launch Remotion Studio

```bash
npm run dev
```

### Render MP4

```bash
npm run render
# or explicitly:
npx remotion render FisheyeMoireVignette out/fisheye-moire-vignette.mp4 --gl=angle
```

### Lint & Typecheck

```bash
npm run lint
```
