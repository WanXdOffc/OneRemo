# Motion Physics & 60fps Animation Rules (WAJIB DIPATUHI)

Aturan fisika gerak ini WAJIB diterapkan pada seluruh efek, transisi, dan *Scene Modules* di `packages/remotion` agar hasil preview maupun render MP4 60fps terasa halus, profesional, dan bebas jitter.

## 1. Larangan Jitter Acak (`Math.random` / `random(frame)`)
- **DILARANG** menggunakan `Math.random()`, `random(frame)`, atau stepped noise acak langsung untuk menggerakkan posisi kamera (`X`, `Y`, `scale`, `rotate`). Hal tersebut menyebabkan kedutan (*jitter*) kasar antar-frame.
- Seluruh gerakan kamera dan *handheld drift* wajib menggunakan fungsi gelombang trigonometri kontinu (`Math.sin`, `Math.cos`) atau kurva fisika *spring* / *exponential decay* deterministik.

## 2. Kurva Fisika Wajib (`packages/remotion/src/effects/physics.ts`)
- **Pop-in / Slide-in Elastis:**
  ```ts
  spring({ frame, fps: 60, config: { damping: 14, stiffness: 160, mass: 0.6 } })
  ```
- **Zoom-in/out & Transisi Whip (Cepat di Awal, Mendarat Lembut):**
  ```ts
  Easing.bezier(0.16, 1, 0.3, 1) // expoOut
  ```

## 3. Rumus Wajib Jedag-Jedug (JJ) Berbasis `beatFrames`
- Hitung selisih frame dari ketukan terakhir:
  ```ts
  const dt = frame - lastBeatFrame;
  ```
- Gunakan *exponential decay* agar puncak tajam tepat di beat lalu mereda mulus dalam 15–20 frame:
  ```ts
  const impact = Math.exp(-dt / 4.5);
  ```
- Gabungkan dengan gelombang halus untuk ayunan `X`, `Y`, dan `Rotate`:
  ```ts
  const swing = Math.sin(dt * 0.45) * impact;
  ```
- **WAJIB `<MotionTile>`:** Bungkus media foto/video dengan komponen `<MotionTile>` (3×3 mirrored CSS grid) setiap kali kamera di-shake, di-pan, diputar, atau di-zoom-out agar tidak pernah muncul tepi hitam (*black edges*).

## 4. Transisi Antar-Scene Overlap (10–18 Frame) & Velocity Motion Blur
- Transisi non-`cut` antar-scene WAJIB memiliki **overlap 10–18 frame** (menggunakan `@remotion/transitions` atau *shared overlapping Sequence/camera transform*).
- Sertakan **motion blur berbasis kecepatan** (`filter: blur(...)` atau SVG `<feGaussianBlur stdDeviation="X Y" />`) **hanya** saat kecepatan gerak tinggi (puncak whip/bounce), dan bernilai `0` saat frame sedang diam/mendarat.

## 5. Stabilitas Rendering 60fps (GPU Compositing)
- Selalu gunakan komposit GPU:
  ```ts
  transform: `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotate(${deg}deg)`
  willChange: "transform"
  ```
- Hindari menganimasikan properti layout (`top`, `left`, `width`, `height`) per-frame jika bisa dilakukan dengan `translate3d` / `scale`.
