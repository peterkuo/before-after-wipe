// Minimalist split-frame icon representing Before/After Studio (180/192/512 PNG).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function blend(bg, fg, a) {
  const inv = 1 - a;
  return [
    Math.round(bg[0] * inv + fg[0] * a),
    Math.round(bg[1] * inv + fg[1] * a),
    Math.round(bg[2] * inv + fg[2] * a)
  ];
}

function sdRoundedRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

mkdirSync('icons', { recursive: true });

for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const cx = n / 2;
  const cy = n / 2;
  const frameHalf = n * 0.34;
  const frameR = n * 0.08;
  const lineHalf = n * 0.015;
  const knobR = n * 0.088;
  const knobInner = n * 0.056;

  const baseBg = [24, 25, 28];      // neutral darkroom charcoal
  const leftTone = [62, 67, 74];    // ungraded cool slate
  const rightTone = [214, 152, 92]; // warm graded sunset amber
  const rightTop = [92, 130, 152];  // cool twilight sky top
  const pureWhite = [245, 243, 236];
  const dividerBg = [28, 30, 34];

  for (let y = 0; y < n; y++) {
    const rowStart = y * (n * 3 + 1) + 1;
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let col = baseBg;

      const dFrame = sdRoundedRect(px, py, cx, cy, frameHalf, frameHalf, frameR);
      if (dFrame < 1.5) {
        const aFrame = Math.min(1, Math.max(0, 0.5 - dFrame));
        const ny = (py - (cy - frameHalf)) / (frameHalf * 2);
        let fill;
        if (px < cx) {
          // Left side: muted neutral monochrome gradient
          const g = Math.round(92 - ny * 38);
          fill = [g, g + 2, g + 4];
          if (ny > 0.64) fill = blend(fill, leftTone, 0.6);
        } else {
          // Right side: crisp graded twilight-to-amber gradient
          fill = ny < 0.64
            ? blend(rightTop, rightTone, Math.pow(ny / 0.64, 1.3))
            : blend([42, 48, 66], [24, 30, 42], (ny - 0.64) / 0.36);
        }
        col = blend(col, fill, aFrame);
      }

      // Vertical split line
      const dLine = Math.abs(px - cx) - lineHalf;
      const inVert = Math.abs(py - cy) <= frameHalf + n * 0.04;
      if (inVert && dLine < 1.5) {
        const a = Math.min(1, Math.max(0, 0.5 - dLine));
        col = blend(col, pureWhite, a);
      }

      // Central circular handle knob
      const dKnob = Math.hypot(px - cx, py - cy) - knobR;
      if (dKnob < 1.5) {
        const a = Math.min(1, Math.max(0, 0.5 - dKnob));
        col = blend(col, pureWhite, a);
      }
      const dInner = Math.hypot(px - cx, py - cy) - knobInner;
      if (dInner < 1.5) {
        const a = Math.min(1, Math.max(0, 0.5 - dInner));
        col = blend(col, dividerBg, a);
      }

      // Tiny left/right chevrons inside knob
      const relX = Math.abs(px - cx);
      const relY = Math.abs(py - cy);
      if (relX > n * 0.012 && relX < n * 0.036 && Math.abs(relY - (n * 0.036 - relX)) < n * 0.01) {
        col = pureWhite;
      }

      const o = rowStart + x * 3;
      data[o] = col[0];
      data[o + 1] = col[1];
      data[o + 2] = col[2];
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-{180,192,512}.png');
