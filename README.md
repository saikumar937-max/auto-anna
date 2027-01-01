# THE LAST AUTO

A playable 3D Indian psychological horror interactive story game built with **Three.js**, **Vite**, and **Web Audio API**.

## Quick Start
Double-click **`PLAY GAME.bat`**, or run in PowerShell:
```powershell
cd "C:\Users\rramu\Downloads\auto anna"
npm.cmd run dev
```
Then open **http://127.0.0.1:5173/** in your browser (headphones recommended).

## Controls
- **Look Around:** Move mouse or press `A`/`D` / `Left`/`Right` inside the auto
- **Reply / Flirt:** Click any option or press `1`–`4`
- **Clues:** Click the **Mirror**, **Phone**, **Note**, or **Door Latch** inside the auto (or the right-side dock)
- **Forest Run & Escape Chase:** Mash `Space` / `W` / `Up` (or click **RUN**) to sprint, `A`/`D` to dodge logs, hold `Shift` (or **LOOK BACK**) to see Auto Anna's headlights behind you
- **Pause / Settings:** `Esc` or **Settings** (defaults to **HIGH** graphics, `0.65`-scale planar reflections, `3,600` raindrops, bloom, speed motion blur, film grain, Telugu + English subtitles)

## 4 Endings (Tracked in `localStorage`)
- **Ending A (`ESCAPE`):** Outrun Auto Anna to the **NH-44 Highway Safe Zone** gantry (`150m`)
- **Ending B (`LAST_RIDE`):** Caught in the forest or freeze in Chapter V (supernatural mouth-lunge blackout climax)
- **Ending C (`SECRET`):** Collect 2+ clues (Phone Alert, Mirror Anomaly, Torn Note, Door Latch) and shatter his mask
- **Ending D (`LOOP`):** Return to Hyderabad at 11:30 PM with the digital meter incremented by 1

## Auto Driver Reference Assets & `.GLB` Drop-In
All 4 photographs from your reference ZIP are stored inside `public/assets/refs/` and copied as:
- `public/assets/driver_ref_1.jpg` (straight-on portrait, clear glasses, silver kada + purple band, dark left bracelet)
- `public/assets/driver_ref_2.jpg` (no glasses, direct stare, cream/tan loafers)
- `public/assets/driver_ref_3.jpg` (dark sunglasses smirk)
- `public/assets/driver_ref_4.jpg` (full-body proportions, maroon rolled-sleeve shirt, loose dark-grey jeans)

### Upgrading to a Photorealistic Sculpted 3D Character
`src/game/DriverRig.js` currently uses an articulated procedural 3D skeleton rig matched to your 4 ZIP photos (plus an automatic `GLTFLoader` hook).

To swap in a photorealistic sculpted/rigged 3D character later:
1. Build/reconstruct the character from `driver_ref_1.jpg`–`driver_ref_4.jpg` using **Character Creator 4 + Headshot**, **Blender + KeenTools FaceBuilder**, or **Avaturn**.
2. Rig with **Mixamo** or **Blender Rigify** and export animations named `idle`, `walk`, `sit` (plus blendshapes like `eyeBlinkLeft/Right`, `jawOpen`, `mouthSmileLeft/Right`).
3. Export as **glTF Binary (`.glb`)** directly to **`public/assets/auto-driver.glb`**.
4. Refresh the game — `DriverRig` detects and loads it automatically with zero code changes!
