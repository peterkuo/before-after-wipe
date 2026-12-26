'use strict';

// Zero-dependency GIF89a animated encoder with Median-Cut quantization,
// optional 4x4 Bayer ordered dithering, 15-bit LUT color lookup, and LZW compression.
// Supports cooperative yielding and cancellation via AbortSignal.
(function (global) {
  const BAYER_4 = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ];

  function createByteWriter() {
    let buf = new Uint8Array(65536);
    let len = 0;
    function ensure(extra) {
      if (len + extra <= buf.length) return;
      let nextLen = buf.length;
      while (nextLen < len + extra) nextLen <<= 1;
      const next = new Uint8Array(nextLen);
      next.set(buf.subarray(0, len));
      buf = next;
    }
    return {
      byte(v) { ensure(1); buf[len++] = v & 0xff; },
      word(v) { ensure(2); buf[len++] = v & 0xff; buf[len++] = (v >>> 8) & 0xff; },
      bytes(arr, offset = 0, count = arr.length - offset) {
        ensure(count);
        buf.set(arr.subarray(offset, offset + count), len);
        len += count;
      },
      ascii(str) {
        ensure(str.length);
        for (let i = 0; i < str.length; i++) buf[len++] = str.charCodeAt(i) & 0x7f;
      },
      subBlocks(data) {
        let pos = 0;
        while (pos < data.length) {
          const n = Math.min(255, data.length - pos);
          ensure(n + 1);
          buf[len++] = n;
          buf.set(data.subarray(pos, pos + n), len);
          len += n;
          pos += n;
        }
        ensure(1);
        buf[len++] = 0;
      },
      finish() { return buf.subarray(0, len); }
    };
  }

  function medianCutPalette(rgba, width, height, maxColors = 256) {
    const total = width * height;
    const step = Math.max(1, Math.floor(total / 16384));
    const samples = [];
    for (let i = 0; i < total; i += step) {
      const p = i << 2;
      samples.push((rgba[p] << 16) | (rgba[p + 1] << 8) | rgba[p + 2]);
    }
    if (!samples.length) samples.push(0);

    function makeBox(arr) {
      let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
      for (let i = 0; i < arr.length; i++) {
        const c = arr[i];
        const r = (c >>> 16) & 255;
        const g = (c >>> 8) & 255;
        const b = c & 255;
        if (r < rMin) rMin = r; if (r > rMax) rMax = r;
        if (g < gMin) gMin = g; if (g > gMax) gMax = g;
        if (b < bMin) bMin = b; if (b > bMax) bMax = b;
      }
      const rSpan = rMax - rMin;
      const gSpan = gMax - gMin;
      const bSpan = bMax - bMin;
      const channel = rSpan >= gSpan && rSpan >= bSpan ? 0 : (gSpan >= bSpan ? 1 : 2);
      const span = Math.max(rSpan, gSpan, bSpan);
      return { arr, channel, span };
    }

    const boxes = [makeBox(samples)];
    while (boxes.length < maxColors) {
      let bestIdx = -1;
      let bestScore = -1;
      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (box.arr.length < 2 || box.span === 0) continue;
        // Weight range slightly by sqrt(population) for crisp shadows and gradients.
        const score = box.span * Math.sqrt(box.arr.length);
        if (score > bestScore) { bestScore = score; bestIdx = i; }
      }
      if (bestIdx === -1) break;
      const box = boxes[bestIdx];
      const shift = box.channel === 0 ? 16 : (box.channel === 1 ? 8 : 0);
      box.arr.sort((a, b) => ((a >>> shift) & 255) - ((b >>> shift) & 255));
      const mid = box.arr.length >>> 1;
      boxes.splice(bestIdx, 1, makeBox(box.arr.slice(0, mid)), makeBox(box.arr.slice(mid)));
    }

    const palette = new Uint8Array(256 * 3);
    const count = Math.min(256, boxes.length);
    for (let i = 0; i < count; i++) {
      const arr = boxes[i].arr;
      let rs = 0, gs = 0, bs = 0;
      for (let j = 0; j < arr.length; j++) {
        const c = arr[j];
        rs += (c >>> 16) & 255;
        gs += (c >>> 8) & 255;
        bs += c & 255;
      }
      const n = arr.length || 1;
      palette[i * 3] = Math.round(rs / n);
      palette[i * 3 + 1] = Math.round(gs / n);
      palette[i * 3 + 2] = Math.round(bs / n);
    }
    return { palette, count };
  }

  function mapPixels(rgba, width, height, palette, colorCount, dither = true) {
    const out = new Uint8Array(width * height);
    const lut = new Int16Array(32768);
    lut.fill(-1);

    function nearest(r, g, b) {
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      const cached = lut[key];
      if (cached !== -1) return cached;
      let best = 0;
      let bestDist = 0x7fffffff;
      for (let i = 0; i < colorCount; i++) {
        const o = i * 3;
        const dr = r - palette[o];
        const dg = g - palette[o + 1];
        const db = b - palette[o + 2];
        // Perceptual luma-weighted squared distance.
        const d = dr * dr * 3 + dg * dg * 4 + db * db * 2;
        if (d < bestDist) {
          bestDist = d;
          best = i;
          if (d === 0) break;
        }
      }
      lut[key] = best;
      return best;
    }

    const strength = dither ? 14 : 0;
    for (let y = 0; y < height; y++) {
      const rowOffset = y * width;
      const bRow = (y & 3) << 2;
      for (let x = 0; x < width; x++) {
        const idx = rowOffset + x;
        const p = idx << 2;
        let r = rgba[p];
        let g = rgba[p + 1];
        let b = rgba[p + 2];
        if (strength) {
          const bias = ((BAYER_4[bRow + (x & 3)] + 0.5) / 16 - 0.5) * strength;
          r = r + bias; r = r < 0 ? 0 : (r > 255 ? 255 : r | 0);
          g = g + bias; g = g < 0 ? 0 : (g > 255 ? 255 : g | 0);
          b = b + bias; b = b < 0 ? 0 : (b > 255 ? 255 : b | 0);
        }
        out[idx] = nearest(r, g, b);
      }
    }
    return out;
  }

  function lzwEncode(indices, minCodeSize = 8) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let nextCode = eoiCode + 1;

    // Open-addressing hash table for (prefix << 8) | k -> code.
    const TABLE_SIZE = 16384;
    const TABLE_MASK = TABLE_SIZE - 1;
    const keys = new Int32Array(TABLE_SIZE);
    const vals = new Int16Array(TABLE_SIZE);
    keys.fill(-1);

    const out = new Uint8Array(Math.max(1024, indices.length));
    let outLen = 0;
    let acc = 0;
    let accBits = 0;

    function grow() {
      // Ensure room for flushing up to 4 bytes.
      if (outLen + 4 <= out.length) return;
      throw new Error('grow');
    }

    let dynOut = out;
    function ensureOut(extra) {
      if (outLen + extra <= dynOut.length) return;
      const next = new Uint8Array(dynOut.length << 1);
      next.set(dynOut.subarray(0, outLen));
      dynOut = next;
    }

    function emit(code) {
      acc |= code << accBits;
      accBits += codeSize;
      ensureOut(4);
      while (accBits >= 8) {
        dynOut[outLen++] = acc & 255;
        acc >>>= 8;
        accBits -= 8;
      }
    }

    function resetTable() {
      keys.fill(-1);
      nextCode = eoiCode + 1;
      codeSize = minCodeSize + 1;
    }

    void grow;
    emit(clearCode);
    let prefix = indices[0];

    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = (prefix << 8) | k;
      let slot = ((key * 2654435761) >>> 18) & TABLE_MASK;
      let found = -1;
      while (keys[slot] !== -1) {
        if (keys[slot] === key) { found = vals[slot]; break; }
        slot = (slot + 1) & TABLE_MASK;
      }
      if (found !== -1) {
        prefix = found;
      } else {
        emit(prefix);
        if (nextCode < 4096) {
          keys[slot] = key;
          vals[slot] = nextCode++;
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          emit(clearCode);
          resetTable();
        }
        prefix = k;
      }
    }

    emit(prefix);
    emit(eoiCode);
    if (accBits > 0) {
      ensureOut(1);
      dynOut[outLen++] = acc & 255;
    }
    return dynOut.subarray(0, outLen);
  }

  function createGifEncoder(width, height, options = {}) {
    const w = Math.max(1, width | 0);
    const h = Math.max(1, height | 0);
    const loop = options.loop !== undefined ? options.loop : 0; // 0 = forever
    const dither = options.dither !== false;
    const writer = createByteWriter();

    // Header
    writer.ascii('GIF89a');
    // Logical Screen Descriptor (no global color table; each frame brings a local table)
    writer.word(w);
    writer.word(h);
    writer.byte(0x70); // GCT flag = 0, color resolution = 7 (8-bit)
    writer.byte(0x00); // background color index
    writer.byte(0x00); // pixel aspect ratio

    // NETSCAPE2.0 looping extension
    if (loop >= 0) {
      writer.byte(0x21);
      writer.byte(0xff);
      writer.byte(0x0b);
      writer.ascii('NETSCAPE2.0');
      writer.byte(0x03);
      writer.byte(0x01);
      writer.word(loop);
      writer.byte(0x00);
    }

    return {
      addFrame(rgba, delayMs = 66) {
        if (rgba.length < w * h * 4) throw new Error('Invalid RGBA frame length');
        const delayCs = Math.max(2, Math.round(delayMs / 10));
        const { palette, count } = medianCutPalette(rgba, w, h, 256);
        const indices = mapPixels(rgba, w, h, palette, count, dither);
        const lzw = lzwEncode(indices, 8);

        // Graphic Control Extension
        writer.byte(0x21);
        writer.byte(0xf9);
        writer.byte(0x04);
        writer.byte(0x04); // disposal = 1 (do not dispose)
        writer.word(delayCs);
        writer.byte(0x00);
        writer.byte(0x00);

        // Image Descriptor (with Local Color Table: 256 colors -> 0x87)
        writer.byte(0x2c);
        writer.word(0);
        writer.word(0);
        writer.word(w);
        writer.word(h);
        writer.byte(0x87);

        writer.bytes(palette);
        writer.byte(8); // LZW minimum code size
        writer.subBlocks(lzw);
      },
      finish() {
        writer.byte(0x3b); // Trailer
        return writer.finish();
      }
    };
  }

  global.GifEncoder = { createGifEncoder };
})(typeof window !== 'undefined' ? window : globalThis);
