'use strict';

// Procedural photographic-style sample scenes (no external images, instant offline load).
// Each scene renders an ungraded "Before" canvas and a graded "After" canvas.
(function (global) {
  function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function addSubtleGrain(ctx, w, h, amount, seed) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const rng = seededRandom(seed);
    for (let i = 0; i < d.length; i += 4) {
      const n = (rng() - 0.5) * amount;
      d[i] = Math.min(255, Math.max(0, d[i] + n));
      d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
      d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
  }

  function drawSunset(ctx, w, h, graded) {
    const horizon = h * 0.62;
    const rng = seededRandom(42);

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    if (graded) {
      sky.addColorStop(0.0, '#162844');
      sky.addColorStop(0.32, '#3a486e');
      sky.addColorStop(0.62, '#a95858');
      sky.addColorStop(0.86, '#e28f52');
      sky.addColorStop(1.0, '#f8d089');
    } else {
      sky.addColorStop(0.0, '#6a7482');
      sky.addColorStop(0.38, '#858a91');
      sky.addColorStop(0.68, '#a49b99');
      sky.addColorStop(0.9, '#b9ae9e');
      sky.addColorStop(1.0, '#c8bfa9');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon + 2);

    // Sun glow
    const sunX = w * 0.63;
    const sunY = horizon - h * 0.04;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, w * 0.01, sunX, sunY, w * 0.38);
    if (graded) {
      sunGlow.addColorStop(0, 'rgba(255, 244, 210, 0.96)');
      sunGlow.addColorStop(0.14, 'rgba(255, 200, 120, 0.62)');
      sunGlow.addColorStop(0.45, 'rgba(232, 118, 72, 0.20)');
      sunGlow.addColorStop(1, 'rgba(232, 118, 72, 0)');
    } else {
      sunGlow.addColorStop(0, 'rgba(222, 220, 210, 0.7)');
      sunGlow.addColorStop(0.18, 'rgba(204, 199, 188, 0.32)');
      sunGlow.addColorStop(1, 'rgba(180, 176, 168, 0)');
    }
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, horizon + 2);

    // Sun disc
    ctx.beginPath();
    ctx.arc(sunX, sunY, w * 0.036, 0, Math.PI * 2);
    ctx.fillStyle = graded ? '#fff5dc' : '#dedbd0';
    ctx.fill();

    // Soft layered clouds
    for (let i = 0; i < 22; i++) {
      const cx = rng() * w;
      const cy = h * (0.08 + rng() * 0.42);
      const cw = w * (0.1 + rng() * 0.22);
      const ch = h * (0.016 + rng() * 0.032);
      const g = ctx.createRadialGradient(cx, cy, cw * 0.08, cx, cy, cw);
      if (graded) {
        const warm = cy > h * 0.28;
        g.addColorStop(0, warm ? 'rgba(255, 198, 138, 0.36)' : 'rgba(120, 92, 118, 0.30)');
        g.addColorStop(0.55, warm ? 'rgba(208, 102, 86, 0.16)' : 'rgba(54, 62, 92, 0.16)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
      } else {
        g.addColorStop(0, 'rgba(196, 194, 188, 0.26)');
        g.addColorStop(1, 'rgba(160, 160, 160, 0)');
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ch / cw);
      ctx.beginPath();
      ctx.arc(0, 0, cw, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }

    // Distant coastal mountain ranges
    function ridge(yBase, amp, freq, phase, color) {
      ctx.beginPath();
      ctx.moveTo(0, horizon + 2);
      for (let x = 0; x <= w; x += Math.max(4, w / 160)) {
        const t = x / w;
        const y = yBase
          - Math.sin(t * Math.PI * freq + phase) * amp
          - Math.sin(t * Math.PI * (freq * 2.3) + phase * 1.9) * (amp * 0.42)
          - Math.cos(t * Math.PI * (freq * 4.8) + phase * 0.7) * (amp * 0.18);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, horizon + 2);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    ridge(horizon - h * 0.04, h * 0.085, 1.8, 0.6, graded ? '#4a3a54' : '#7b7c80');
    ridge(horizon - h * 0.015, h * 0.06, 2.5, 2.3, graded ? '#282236' : '#65676b');

    // Sea surface
    const sea = ctx.createLinearGradient(0, horizon, 0, h);
    if (graded) {
      sea.addColorStop(0.0, '#d88b5a');
      sea.addColorStop(0.18, '#6e4756');
      sea.addColorStop(0.55, '#253147');
      sea.addColorStop(1.0, '#0f1622');
    } else {
      sea.addColorStop(0.0, '#a59e96');
      sea.addColorStop(0.24, '#7d7e81');
      sea.addColorStop(0.65, '#62666b');
      sea.addColorStop(1.0, '#4d5157');
    }
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Horizontal shimmer reflections across water
    for (let i = 0; i < 150; i++) {
      const f = i / 150;
      const y = horizon + Math.pow(f, 1.65) * (h - horizon);
      const spread = w * (0.04 + f * 0.24);
      const rx = sunX + (rng() - 0.5) * spread;
      const rw = w * (0.018 + rng() * (0.05 + f * 0.1));
      const rh = Math.max(1, h * (0.0018 + f * 0.0035));
      ctx.fillStyle = graded
        ? `rgba(255, ${185 + Math.floor(rng() * 55)}, ${110 + Math.floor(rng() * 75)}, ${0.42 - f * 0.25})`
        : `rgba(205, 202, 196, ${0.24 - f * 0.14})`;
      ctx.fillRect(rx - rw / 2, y, rw, rh);
    }

    // Subtle dark foreground headland
    ctx.beginPath();
    ctx.moveTo(0, h * 0.78);
    ctx.quadraticCurveTo(w * 0.18, h * 0.73, w * 0.34, h * 0.87);
    ctx.quadraticCurveTo(w * 0.42, h * 0.94, w * 0.46, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = graded ? '#121218' : '#4a4c50';
    ctx.fill();

    // Soft vignette on graded version
    if (graded) {
      const vig = ctx.createRadialGradient(w * 0.52, h * 0.48, w * 0.25, w * 0.5, h * 0.5, w * 0.75);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(8,12,20,0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }

    addSubtleGrain(ctx, w, h, graded ? 6 : 11, graded ? 101 : 202);
  }

  function drawMist(ctx, w, h, graded) {
    const rng = seededRandom(77);
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    if (graded) {
      sky.addColorStop(0, '#1e3440');
      sky.addColorStop(0.52, '#4f7a85');
      sky.addColorStop(1, '#cfe0de');
    } else {
      sky.addColorStop(0, '#8d9699');
      sky.addColorStop(0.55, '#a8afb0');
      sky.addColorStop(1, '#c8cdcc');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const layers = graded
      ? ['#688d96', '#466a73', '#2e4d54', '#1d3439', '#112024']
      : ['#a4a9aa', '#929798', '#808586', '#6d7273', '#5c6061'];

    layers.forEach((col, idx) => {
      const yBase = h * (0.34 + idx * 0.13);
      const amp = h * (0.14 - idx * 0.015);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += Math.max(4, w / 160)) {
        const t = x / w;
        const peak = Math.sin(t * Math.PI * (1.5 + idx * 0.6) + idx * 1.9) * amp
          + Math.abs(Math.sin(t * Math.PI * (3.2 + idx * 0.4) + idx * 0.7)) * amp * 0.55
          - Math.cos(t * Math.PI * 6.4 + idx) * amp * 0.14;
        ctx.lineTo(x, yBase - peak);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();

      // Atmospheric mist band between ridges
      const mist = ctx.createLinearGradient(0, yBase - h * 0.06, 0, yBase + h * 0.12);
      if (graded) {
        mist.addColorStop(0, 'rgba(218, 234, 232, 0)');
        mist.addColorStop(0.55, `rgba(218, 234, 232, ${0.34 - idx * 0.05})`);
        mist.addColorStop(1, 'rgba(218, 234, 232, 0)');
      } else {
        mist.addColorStop(0, 'rgba(210, 212, 211, 0)');
        mist.addColorStop(0.55, `rgba(205, 207, 206, ${0.46 - idx * 0.04})`);
        mist.addColorStop(1, 'rgba(210, 212, 211, 0)');
      }
      ctx.fillStyle = mist;
      ctx.fillRect(0, yBase - h * 0.06, w, h * 0.18);
    });

    // Pine silhouettes along nearest ridge
    const treeCol = graded ? '#0d191c' : '#4e5253';
    ctx.fillStyle = treeCol;
    for (let i = 0; i < 46; i++) {
      const x = rng() * w;
      const base = h * (0.86 + rng() * 0.14);
      const th = h * (0.06 + rng() * 0.12);
      const tw = th * 0.24;
      ctx.beginPath();
      ctx.moveTo(x, base - th);
      ctx.lineTo(x - tw, base);
      ctx.lineTo(x + tw, base);
      ctx.closePath();
      ctx.fill();
    }

    if (graded) {
      const sun = ctx.createRadialGradient(w * 0.28, h * 0.22, 0, w * 0.28, h * 0.22, w * 0.45);
      sun.addColorStop(0, 'rgba(255, 246, 224, 0.32)');
      sun.addColorStop(0.45, 'rgba(215, 236, 232, 0.1)');
      sun.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
    }

    addSubtleGrain(ctx, w, h, graded ? 5 : 10, graded ? 303 : 404);
  }

  function drawArch(ctx, w, h, graded) {
    // Sky backdrop
    const sky = ctx.createLinearGradient(0, 0, w, h);
    if (graded) {
      sky.addColorStop(0, '#0f0f10');
      sky.addColorStop(0.6, '#262629');
      sky.addColorStop(1, '#58585c');
    } else {
      sky.addColorStop(0, '#78889b');
      sky.addColorStop(0.65, '#9eaab6');
      sky.addColorStop(1, '#c8ccd0');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle sunlit diagonal shaft
    const shaft = ctx.createLinearGradient(0, 0, w * 0.72, h * 0.85);
    shaft.addColorStop(0, graded ? 'rgba(255,255,255,0.22)' : 'rgba(245,238,220,0.16)');
    shaft.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.56, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(w * 0.2, h);
    ctx.closePath();
    ctx.fill();

    // Left sunlit concrete tower
    ctx.fillStyle = graded ? '#e6e6e3' : '#c6c0b8';
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h * 0.18);
    ctx.lineTo(w * 0.48, h * 0.06);
    ctx.lineTo(w * 0.48, h);
    ctx.lineTo(w * 0.14, h);
    ctx.closePath();
    ctx.fill();

    // Shaded side plane
    ctx.fillStyle = graded ? '#232326' : '#7c7e82';
    ctx.beginPath();
    ctx.moveTo(w * 0.48, h * 0.06);
    ctx.lineTo(w * 0.76, h * 0.26);
    ctx.lineTo(w * 0.76, h);
    ctx.lineTo(w * 0.48, h);
    ctx.closePath();
    ctx.fill();

    // Architectural concrete ribs & window recesses
    const rows = 10;
    for (let i = 0; i < rows; i++) {
      const f = i / rows;
      const yTopL = h * (0.20 + f * 0.72);
      const yTopC = h * (0.08 + f * 0.84);
      const yTopR = h * (0.28 + f * 0.64);
      const barH = Math.max(2, h * (0.012 + f * 0.012));

      // Lit face mullions
      ctx.fillStyle = graded ? 'rgba(22,22,24,0.88)' : 'rgba(92,94,98,0.55)';
      ctx.beginPath();
      ctx.moveTo(w * 0.14, yTopL);
      ctx.lineTo(w * 0.48, yTopC);
      ctx.lineTo(w * 0.48, yTopC + barH);
      ctx.lineTo(w * 0.14, yTopL + barH);
      ctx.closePath();
      ctx.fill();

      // Shadow face glazing
      ctx.fillStyle = graded ? 'rgba(235,235,235,0.14)' : 'rgba(182,192,202,0.28)';
      ctx.beginPath();
      ctx.moveTo(w * 0.50, yTopC + barH * 1.4);
      ctx.lineTo(w * 0.74, yTopR + barH * 1.1);
      ctx.lineTo(w * 0.74, yTopR + barH * 3.1);
      ctx.lineTo(w * 0.50, yTopC + barH * 3.4);
      ctx.closePath();
      ctx.fill();
    }

    // Secondary foreground fin
    ctx.fillStyle = graded ? '#111113' : '#585c62';
    ctx.beginPath();
    ctx.moveTo(w * 0.68, h * 0.44);
    ctx.lineTo(w, h * 0.28);
    ctx.lineTo(w, h);
    ctx.lineTo(w * 0.68, h);
    ctx.closePath();
    ctx.fill();

    // Subtle edge highlight on right fin
    ctx.fillStyle = graded ? '#f0f0ed' : '#b8b3aa';
    ctx.beginPath();
    ctx.moveTo(w * 0.68, h * 0.44);
    ctx.lineTo(w * 0.695, h * 0.432);
    ctx.lineTo(w * 0.695, h);
    ctx.lineTo(w * 0.68, h);
    ctx.closePath();
    ctx.fill();

    addSubtleGrain(ctx, w, h, graded ? 8 : 10, graded ? 505 : 606);
  }

  const scenes = [
    { id: 'sunset', draw: drawSunset },
    { id: 'mist', draw: drawMist },
    { id: 'arch', draw: drawArch }
  ];

  const cache = new Map();

  function getSamplePair(sceneId = 'sunset', width = 1280, height = 800) {
    const key = `${sceneId}:${width}x${height}`;
    if (cache.has(key)) return cache.get(key);
    const scene = scenes.find(s => s.id === sceneId) || scenes[0];
    const before = makeCanvas(width, height);
    const after = makeCanvas(width, height);
    scene.draw(before.getContext('2d'), width, height, false);
    scene.draw(after.getContext('2d'), width, height, true);
    const pair = { id: scene.id, before, after, width, height };
    cache.set(key, pair);
    return pair;
  }

  global.SampleScenes = { scenes, getSamplePair };
})(typeof window !== 'undefined' ? window : globalThis);
