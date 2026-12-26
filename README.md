# Before & After Studio

**Live site:** https://peterkuo.github.io/before-after-wipe/ (pending initial GitHub Pages publication)
**Web Apps directory:** https://peterkuo.github.io/webApps/

Compare two photos with a smooth interactive wipe slider and export **watermark-free** animated **GIF**, **video (MP4/WebM when supported by the browser)**, or **PNG** directly on your device.

> **Beta notice:** Currently `v001 · Beta`.

## Features

- **Ready-to-try built-in samples:** 3 procedural photography-inspired scenes (*Sunset*, *Mist*, *Arch*) with instant ungraded vs. graded comparison — zero external image downloads.
- **Upload, drag & drop, or paste:** Load two images separately, pick two files at once, drag them directly onto the stage (left half = Before, right half = After), or paste from clipboard (`Ctrl+V` / `⌘V`).
- **Interactive wipe modes:** Vertical split, Horizontal split, and Side-by-side view with Pointer drag, touch support, and accessible keyboard arrow control.
- **Aspect & fit controls:** Auto, `1:1`, `4:5`, `16:9`, and `9:16` framing with *Fill* or *Fit* alignment and optional corner labels.
- **Auto sweep animation:** Bounce or one-way smooth easing across `2s`, `3s`, or `5s` loops.
- **100% watermark-free local export:**
  - **Animated GIF:** Built-in zero-dependency GIF89a encoder (`gif-encoder.js`) with Median-Cut 256-color quantization, 4×4 Bayer dithering, LZW compression, and infinite looping.
  - **Video (MP4 / WebM):** Uses native `canvas.captureStream()` + `MediaRecorder` with automatic codec detection (`video/mp4` preferred, `video/webm` fallback). No 40MB FFmpeg.wasm and no COOP/COEP headers required.
  - **PNG snapshot:** Instant high-resolution still image export.
- **18-language UI:** Auto-detects primary browser language with manual selector and RTL layout support for Arabic.
- **Offline & portable:** Installable PWA and single-file `offline.html` download via Help (`?`) or `Ctrl+S` / `⌘S`.

## Platforms & Install

- **iPhone / iPad (Safari):** Tap **Share → Add to Home Screen → Add**.
- **Android (Chrome):** Open **⋮ → Install** or **Add to Home screen**.
- **Desktop (Chrome / Edge / Safari / Firefox):** Use directly in any modern browser or download the standalone offline HTML file.

## Privacy & Analytics

- **Zero uploads:** Your images are decoded, rendered, and encoded strictly inside your browser. Nothing is ever uploaded to any server.
- **Public page views only:** On the official GitHub Pages URL (`https://peterkuo.github.io/before-after-wipe/`), a single privacy-friendly view ping is sent to [GoatCounter](https://taione.goatcounter.com/count) using a fixed path and title with no cookies, no third-party script, and no query parameters or user data. Local previews and `offline.html` never send analytics.

## Limitations

- `MediaRecorder` video format varies by browser (Safari 17+ / modern Chrome & Edge export MP4 or WebM; older environments without `MediaRecorder` can always use GIF or PNG).
- Uploaded images are automatically downscaled in memory (up to 1600px long edge for preview, 960px for video, 640px for GIF) to stay smooth and avoid mobile Safari canvas memory limits.

## Local Development

```powershell
# Run automated verification checks
node --test tools/verify.mjs

# Prepare preview version and rebuild offline.html
node tools/prepare-preview.mjs

# Start local preview server (add --lan for mobile testing)
node tools/preview.mjs

# Regenerate app icons (only if changing icon artwork)
node tools/icons.mjs
```

## Author & License

I write under the pen name **TaiOne**, which sounds like Taiwan.
Released under the [MIT License](./LICENSE). © 2026 TaiOne.
