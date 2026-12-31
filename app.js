'use strict';

const el = id => document.getElementById(id);
const APP_ID = 'before-after-wipe';
const LANG_KEY = APP_ID + '.language';
const PREF_KEY = APP_ID + '.prefs';

const languageSelect = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const previewCanvas = el('previewCanvas');
const previewCtx = previewCanvas.getContext('2d');
const stage = el('stage');
const sliderHandle = el('sliderHandle');
const dropOverlay = el('dropOverlay');
const beforeThumb = el('beforeThumb');
const afterThumb = el('afterThumb');
const beforeInput = el('beforeInput');
const afterInput = el('afterInput');
const beforeCard = el('beforeCard');
const afterCard = el('afterCard');
const beforeInfo = el('beforeInfo');
const afterInfo = el('afterInfo');
const posReadout = el('posReadout');
const playBtn = el('playBtn');
const playIcon = el('playIcon');
const playLabel = el('playLabel');
const swapBtn = el('swapBtn');
const resetBtn = el('resetBtn');
const aspectSelect = el('aspectSelect');
const fitSelect = el('fitSelect');
const labelsToggle = el('labelsToggle');
const exportGifBtn = el('exportGifBtn');
const exportVideoBtn = el('exportVideoBtn');
const exportVideoLabel = el('exportVideoLabel');
const exportPngBtn = el('exportPngBtn');
const shareBtn = el('shareBtn');
const exportActions = el('exportActions');
const exportProgress = el('exportProgress');
const progressText = el('progressText');
const progressPct = el('progressPct');
const progressFill = el('progressFill');
const cancelExportBtn = el('cancelExportBtn');

const MAX_PREVIEW_SIDE = 1600;
const MAX_VIDEO_SIDE = 1080;
const MAX_GIF_SIDE = 640;

let toastTimer = 0;
function showToast(message, durationMs = 1800) {
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.textContent = String(message ?? '');
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

// Preferences (tolerant of corrupt stored values)
const defaultPrefs = {
  scene: 'sunset',
  mode: 'vertical',
  aspect: 'auto',
  fit: 'cover',
  showLabels: true,
  motion: 'bounce',
  duration: 3
};

function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    if (!raw || typeof raw !== 'object') return { ...defaultPrefs };
    return {
      scene: ['sunset', 'mist', 'arch'].includes(raw.scene) ? raw.scene : defaultPrefs.scene,
      mode: ['vertical', 'horizontal', 'side'].includes(raw.mode) ? raw.mode : defaultPrefs.mode,
      aspect: ['auto', '1:1', '4:5', '16:9', '9:16'].includes(raw.aspect) ? raw.aspect : defaultPrefs.aspect,
      fit: ['cover', 'contain'].includes(raw.fit) ? raw.fit : defaultPrefs.fit,
      showLabels: typeof raw.showLabels === 'boolean' ? raw.showLabels : defaultPrefs.showLabels,
      motion: ['bounce', 'once'].includes(raw.motion) ? raw.motion : defaultPrefs.motion,
      duration: [2, 3, 5].includes(Number(raw.duration)) ? Number(raw.duration) : defaultPrefs.duration
    };
  } catch {
    return { ...defaultPrefs };
  }
}

const state = loadPrefs();
let position = 0.5;
let playing = false;
let playRaf = 0;
let playStart = 0;
let isBusy = false;
let exportCancelled = false;
let activeRecorder = null;
let lastExportedFile = null;
let hasCustomImages = false;
let beforeSource = null; // { canvas, width, height, name, custom }
let afterSource = null;
let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { langChoice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

function savePrefs() {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify({
      scene: state.scene,
      mode: state.mode,
      aspect: state.aspect,
      fit: state.fit,
      showLabels: state.showLabels,
      motion: state.motion,
      duration: state.duration
    }));
  } catch {}
}

function currentLang() {
  return langChoice || detectLanguage(navigator.languages, navigator.language);
}

function tr(key) {
  const code = currentLang();
  return (messages[code] && messages[code][key]) || messages.en[key] || key;
}

// Detect best native video recorder MIME type (zero FFmpeg / zero COOP-COEP).
function detectVideoFormat() {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
  const candidates = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4', label: 'MP4' },
    { mime: 'video/mp4', ext: 'mp4', label: 'MP4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm', label: 'WebM' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm', label: 'WebM' },
    { mime: 'video/webm', ext: 'webm', label: 'WebM' }
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mime)) return c;
    } catch {}
  }
  return null;
}

const videoFormat = detectVideoFormat();

// Language init
el('version').textContent = RELEASE + ' · Beta';
languageSelect.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) languageSelect.add(new Option(text.name, code));

function updateVideoButtonText() {
  const base = tr('exportVideo');
  exportVideoLabel.textContent = videoFormat ? `${base} (${videoFormat.label})` : base;
  exportVideoBtn.disabled = !videoFormat;
  if (!videoFormat) exportVideoBtn.title = tr('videoUnsupported');
  else exportVideoBtn.title = '';
}

function updatePlayButtonUI() {
  playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
  playLabel.textContent = playing ? tr('pause') : tr('play');
  playIcon.innerHTML = playing
    ? '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>'
    : '<polygon points="6 4 20 12 6 20 6 4"/>';
}

function sceneLabel(id) {
  return tr(id === 'mist' ? 'sceneMist' : (id === 'arch' ? 'sceneArch' : 'sceneSunset'));
}

function updateSourceInfo() {
  if (beforeSource) {
    beforeInfo.textContent = beforeSource.custom
      ? `${beforeSource.name} · ${beforeSource.width}×${beforeSource.height}`
      : sceneLabel(state.scene);
  }
  if (afterSource) {
    afterInfo.textContent = afterSource.custom
      ? `${afterSource.name} · ${afterSource.width}×${afterSource.height}`
      : sceneLabel(state.scene);
  }
}

function translate() {
  const code = currentLang();
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appTitle;
  languageSelect.options[0].textContent = t.auto;
  languageSelect.value = langChoice || 'auto';
  for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', t[id]);
  sliderHandle.setAttribute('aria-label', t.sliderAria);
  aspectSelect.setAttribute('aria-label', t.aspectLabel);
  fitSelect.setAttribute('aria-label', t.fitLabel);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (t[key]) node.textContent = t[key];
  }
  updatePlayButtonUI();
  updateVideoButtonText();
  updateSourceInfo();
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: APP_ID, v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  renderPreview();
}

languageSelect.onchange = () => {
  langChoice = matchLanguage(languageSelect.value);
  try {
    if (langChoice) localStorage.setItem(LANG_KEY, langChoice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => {
  if (!langChoice) translate();
});
el('help').onclick = () => dialog.showModal();

// Sample loading
function loadSample(sceneId) {
  state.scene = sceneId;
  const pair = SampleScenes.getSamplePair(sceneId, 1280, 800);
  beforeSource = { canvas: pair.before, width: pair.width, height: pair.height, name: sceneId, custom: false };
  afterSource = { canvas: pair.after, width: pair.width, height: pair.height, name: sceneId, custom: false };
  hasCustomImages = false;
  lastExportedFile = null;
  shareBtn.hidden = true;
  syncActiveControls();
  drawThumb(beforeThumb, beforeSource.canvas);
  drawThumb(afterThumb, afterSource.canvas);
  updateSourceInfo();
  renderPreview();
  savePrefs();
}

function drawThumb(canvas, src) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0e0f11';
  ctx.fillRect(0, 0, w, h);
  drawImageFit(ctx, src, 0, 0, w, h, 'cover');
}

function drawImageFit(ctx, src, x, y, w, h, fit) {
  const sw = src.width || src.naturalWidth || 1;
  const sh = src.height || src.naturalHeight || 1;
  const scale = fit === 'contain' ? Math.min(w / sw, h / sh) : Math.max(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (fit === 'contain') {
    ctx.fillStyle = '#0e0f11';
    ctx.fillRect(x, y, w, h);
  }
  ctx.drawImage(src, dx, dy, dw, dh);
  ctx.restore();
}

function getOutputRatio() {
  if (state.aspect === '1:1') return 1;
  if (state.aspect === '4:5') return 4 / 5;
  if (state.aspect === '16:9') return 16 / 9;
  if (state.aspect === '9:16') return 9 / 16;
  const base = beforeSource || afterSource;
  if (!base) return 16 / 10;
  const r = base.width / Math.max(1, base.height);
  return Math.max(0.45, Math.min(2.4, r));
}

function getCanvasSize(maxLongEdge) {
  const ratio = getOutputRatio();
  let w, h;
  if (state.mode === 'side') {
    const halfRatio = Math.max(0.45, Math.min(2.0, ratio));
    const totalRatio = halfRatio * 2;
    if (totalRatio >= 1) { w = maxLongEdge; h = Math.round(maxLongEdge / totalRatio); }
    else { h = maxLongEdge; w = Math.round(maxLongEdge * totalRatio); }
  } else {
    if (ratio >= 1) { w = maxLongEdge; h = Math.round(maxLongEdge / ratio); }
    else { h = maxLongEdge; w = Math.round(maxLongEdge * ratio); }
  }
  // Even dimensions for MP4 H.264 compatibility.
  w = Math.max(64, w & ~1);
  h = Math.max(64, h & ~1);
  return { w, h };
}

function drawBadge(ctx, text, x, y, alignRight, canvasW) {
  const fontSize = Math.max(12, Math.round(canvasW * 0.024));
  ctx.save();
  ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
  const padX = Math.round(fontSize * 0.72);
  const padY = Math.round(fontSize * 0.42);
  const metrics = ctx.measureText(text);
  const bw = Math.ceil(metrics.width + padX * 2);
  const bh = Math.ceil(fontSize + padY * 2);
  const bx = alignRight ? x - bw : x;
  const r = Math.round(bh / 2);

  ctx.fillStyle = 'rgba(18, 19, 22, 0.72)';
  ctx.beginPath();
  ctx.moveTo(bx + r, y);
  ctx.arcTo(bx + bw, y, bx + bw, y + bh, r);
  ctx.arcTo(bx + bw, y + bh, bx, y + bh, r);
  ctx.arcTo(bx, y + bh, bx, y, r);
  ctx.arcTo(bx, y, bx + bw, y, r);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, bx + padX, y + bh / 2 + 0.5);
  ctx.restore();
}

function drawFrame(ctx, w, h, pos, includeDivider) {
  if (!beforeSource || !afterSource) return;
  ctx.fillStyle = '#0e0f11';
  ctx.fillRect(0, 0, w, h);

  const clamped = Math.max(0, Math.min(1, pos));
  const margin = Math.max(10, Math.round(Math.min(w, h) * 0.028));

  if (state.mode === 'side') {
    const gap = Math.max(2, Math.round(w * 0.004));
    const paneW = Math.floor((w - gap) / 2);
    drawImageFit(ctx, beforeSource.canvas, 0, 0, paneW, h, state.fit);
    drawImageFit(ctx, afterSource.canvas, paneW + gap, 0, w - paneW - gap, h, state.fit);
    if (state.showLabels) {
      drawBadge(ctx, tr('before'), margin, margin, false, w);
      drawBadge(ctx, tr('after'), w - margin, margin, true, w);
    }
    return;
  }

  // Draw After full canvas, then clip Before to slider position.
  drawImageFit(ctx, afterSource.canvas, 0, 0, w, h, state.fit);
  ctx.save();
  ctx.beginPath();
  if (state.mode === 'horizontal') {
    ctx.rect(0, 0, w, h * clamped);
  } else {
    ctx.rect(0, 0, w * clamped, h);
  }
  ctx.clip();
  drawImageFit(ctx, beforeSource.canvas, 0, 0, w, h, state.fit);
  ctx.restore();

  if (state.showLabels) {
    if (state.mode === 'horizontal') {
      if (clamped > 0.14) drawBadge(ctx, tr('before'), margin, margin, false, w);
      if (clamped < 0.86) {
        const fontSize = Math.max(12, Math.round(w * 0.024));
        const bh = Math.ceil(fontSize + Math.round(fontSize * 0.42) * 2);
        drawBadge(ctx, tr('after'), margin, h - margin - bh, false, w);
      }
    } else {
      if (clamped > 0.14) drawBadge(ctx, tr('before'), margin, margin, false, w);
      if (clamped < 0.86) drawBadge(ctx, tr('after'), w - margin, margin, true, w);
    }
  }

  if (includeDivider) {
    const lineW = Math.max(2, Math.round(Math.min(w, h) * 0.0038));
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = Math.max(4, lineW * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    if (state.mode === 'horizontal') {
      const y = Math.round(h * clamped - lineW / 2);
      ctx.fillRect(0, y, w, lineW);
    } else {
      const x = Math.round(w * clamped - lineW / 2);
      ctx.fillRect(x, 0, lineW, h);
    }
    ctx.restore();
  }
}

function updateHandleDOM() {
  const pct = Math.round(position * 100);
  posReadout.textContent = `${pct}%`;
  sliderHandle.setAttribute('aria-valuenow', String(pct));
  stage.dataset.mode = state.mode;
  if (state.mode === 'horizontal') {
    sliderHandle.style.left = '0';
    sliderHandle.style.top = `${position * 100}%`;
  } else {
    sliderHandle.style.top = '0';
    sliderHandle.style.left = `${position * 100}%`;
  }
}

function renderPreview() {
  const { w, h } = getCanvasSize(960);
  if (previewCanvas.width !== w || previewCanvas.height !== h) {
    previewCanvas.width = w;
    previewCanvas.height = h;
  }
  drawFrame(previewCtx, w, h, position, false);
  updateHandleDOM();
}

function setPosition(next) {
  position = Math.max(0, Math.min(1, next));
  drawFrame(previewCtx, previewCanvas.width, previewCanvas.height, position, false);
  updateHandleDOM();
}

// Sweep curve: smooth sine easing with brief hold at ends for visual clarity.
function easeInOutSine(t) {
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
}

function sweepPositionAt(normT, motion) {
  const t = Math.max(0, Math.min(1, normT));
  if (motion === 'once') {
    if (t < 0.08) return 0.06;
    if (t > 0.92) return 0.94;
    return 0.06 + easeInOutSine((t - 0.08) / 0.84) * 0.88;
  }
  // Bounce: 0.08 -> 0.92 -> 0.08
  if (t < 0.06 || t > 0.94) return 0.08;
  if (t <= 0.5) return 0.08 + easeInOutSine((t - 0.06) / 0.44) * 0.84;
  return 0.92 - easeInOutSine((t - 0.5) / 0.44) * 0.84;
}

function stopPlayback() {
  playing = false;
  if (playRaf) cancelAnimationFrame(playRaf);
  playRaf = 0;
  updatePlayButtonUI();
}

function startPlayback() {
  if (state.mode === 'side') {
    state.mode = 'vertical';
    syncActiveControls();
    renderPreview();
    savePrefs();
  }
  playing = true;
  playStart = performance.now();
  updatePlayButtonUI();
  const durMs = state.duration * 1000;
  function tick(now) {
    if (!playing) return;
    const elapsed = (now - playStart) % durMs;
    setPosition(sweepPositionAt(elapsed / durMs, state.motion));
    playRaf = requestAnimationFrame(tick);
  }
  playRaf = requestAnimationFrame(tick);
}

playBtn.onclick = () => {
  if (isBusy) return;
  if (playing) stopPlayback();
  else startPlayback();
};

// Pointer drag on stage
let dragging = false;
function updatePosFromEvent(ev) {
  const rect = stage.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  if (state.mode === 'horizontal') {
    setPosition((ev.clientY - rect.top) / rect.height);
  } else {
    setPosition((ev.clientX - rect.left) / rect.width);
  }
}

stage.addEventListener('pointerdown', ev => {
  if (state.mode === 'side' || isBusy) return;
  if (ev.button !== 0 && ev.pointerType === 'mouse') return;
  stopPlayback();
  dragging = true;
  stage.classList.add('dragging');
  try { stage.setPointerCapture(ev.pointerId); } catch {}
  updatePosFromEvent(ev);
});

stage.addEventListener('pointermove', ev => {
  if (!dragging) return;
  updatePosFromEvent(ev);
});

function endDrag(ev) {
  if (!dragging) return;
  dragging = false;
  stage.classList.remove('dragging');
  try { stage.releasePointerCapture(ev.pointerId); } catch {}
}
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

// Accessible keyboard control on slider handle
sliderHandle.addEventListener('keydown', ev => {
  if (state.mode === 'side' || isBusy) return;
  const step = ev.shiftKey ? 0.1 : 0.02;
  if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
    ev.preventDefault(); stopPlayback(); setPosition(position - step);
  } else if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
    ev.preventDefault(); stopPlayback(); setPosition(position + step);
  } else if (ev.key === 'Home') {
    ev.preventDefault(); stopPlayback(); setPosition(0);
  } else if (ev.key === 'End') {
    ev.preventDefault(); stopPlayback(); setPosition(1);
  }
});

// Image loading with memory-safe downscaling (protects iOS Safari canvas limits)
async function decodeImageFile(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('not-image');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.setAttribute('src', url);
    });
    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    const scale = Math.min(1, MAX_PREVIEW_SIDE / Math.max(natW, natH, 1));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    const shortName = (file.name || 'image').replace(/\.[^.]+$/, '').slice(0, 18);
    return { canvas, width: w, height: h, name: shortName, custom: true };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function applyFiles(files, targetSlot) {
  const list = [...(files || [])].filter(f => f && f.type.startsWith('image/'));
  if (!list.length) return;
  try {
    if (list.length >= 2) {
      const [b, a] = await Promise.all([decodeImageFile(list[0]), decodeImageFile(list[1])]);
      beforeSource = b;
      afterSource = a;
    } else {
      const loaded = await decodeImageFile(list[0]);
      if (targetSlot === 'after') afterSource = loaded;
      else beforeSource = loaded;
    }
    hasCustomImages = true;
    lastExportedFile = null;
    shareBtn.hidden = true;
    drawThumb(beforeThumb, beforeSource.canvas);
    drawThumb(afterThumb, afterSource.canvas);
    updateSourceInfo();
    renderPreview();
    showToast(tr('imagesLoaded'));
  } catch {
    showToast(tr('imageLoadFailed'), 2400);
  }
}

beforeInput.addEventListener('change', () => {
  applyFiles(beforeInput.files, 'before');
  beforeInput.value = '';
});
afterInput.addEventListener('change', () => {
  applyFiles(afterInput.files, 'after');
  afterInput.value = '';
});

function wireDropTarget(node, slotFn) {
  node.addEventListener('dragover', ev => {
    ev.preventDefault();
    node.classList.add('dragover');
    if (node === stage) dropOverlay.hidden = false;
  });
  node.addEventListener('dragleave', ev => {
    if (ev.target === node || !node.contains(ev.relatedTarget)) {
      node.classList.remove('dragover');
      if (node === stage) dropOverlay.hidden = true;
    }
  });
  node.addEventListener('drop', ev => {
    ev.preventDefault();
    node.classList.remove('dragover');
    if (node === stage) dropOverlay.hidden = true;
    applyFiles(ev.dataTransfer?.files, slotFn(ev));
  });
}

wireDropTarget(beforeCard, () => 'before');
wireDropTarget(afterCard, () => 'after');
wireDropTarget(stage, ev => {
  const rect = stage.getBoundingClientRect();
  return (ev.clientX - rect.left) < rect.width / 2 ? 'before' : 'after';
});

// Paste image shortcut
document.addEventListener('paste', ev => {
  const files = [...(ev.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
  if (files.length) applyFiles(files, 'before');
});

// Control bindings
function syncActiveControls() {
  for (const btn of document.querySelectorAll('.pill[data-scene]')) {
    btn.classList.toggle('active', !hasCustomImages && btn.dataset.scene === state.scene);
  }
  for (const btn of document.querySelectorAll('#modeGroup .seg')) {
    btn.classList.toggle('active', btn.dataset.mode === state.mode);
  }
  for (const btn of document.querySelectorAll('#motionGroup .seg')) {
    btn.classList.toggle('active', btn.dataset.motion === state.motion);
  }
  for (const btn of document.querySelectorAll('#durationGroup .seg')) {
    btn.classList.toggle('active', Number(btn.dataset.duration) === state.duration);
  }
  aspectSelect.value = state.aspect;
  fitSelect.value = state.fit;
  labelsToggle.checked = state.showLabels;
}

for (const btn of document.querySelectorAll('.pill[data-scene]')) {
  btn.addEventListener('click', () => {
    if (isBusy) return;
    stopPlayback();
    loadSample(btn.dataset.scene);
  });
}

for (const btn of document.querySelectorAll('#modeGroup .seg')) {
  btn.addEventListener('click', () => {
    if (isBusy) return;
    state.mode = btn.dataset.mode;
    if (state.mode === 'side') stopPlayback();
    syncActiveControls();
    renderPreview();
    savePrefs();
  });
}

for (const btn of document.querySelectorAll('#motionGroup .seg')) {
  btn.addEventListener('click', () => {
    state.motion = btn.dataset.motion;
    syncActiveControls();
    savePrefs();
  });
}

for (const btn of document.querySelectorAll('#durationGroup .seg')) {
  btn.addEventListener('click', () => {
    state.duration = Number(btn.dataset.duration);
    syncActiveControls();
    savePrefs();
  });
}

aspectSelect.addEventListener('change', () => {
  state.aspect = aspectSelect.value;
  renderPreview();
  savePrefs();
});

fitSelect.addEventListener('change', () => {
  state.fit = fitSelect.value;
  renderPreview();
  savePrefs();
});

labelsToggle.addEventListener('change', () => {
  state.showLabels = labelsToggle.checked;
  renderPreview();
  savePrefs();
});

swapBtn.addEventListener('click', () => {
  if (isBusy || !beforeSource || !afterSource) return;
  const tmp = beforeSource;
  beforeSource = afterSource;
  afterSource = tmp;
  drawThumb(beforeThumb, beforeSource.canvas);
  drawThumb(afterThumb, afterSource.canvas);
  updateSourceInfo();
  renderPreview();
  showToast(tr('swapped'));
});

resetBtn.addEventListener('click', () => {
  if (isBusy) return;
  stopPlayback();
  position = 0.5;
  loadSample(state.scene);
  showToast(tr('resetDone'));
});

// Download & share helpers
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  try {
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      lastExportedFile = file;
      shareBtn.hidden = false;
    }
  } catch {}
}

shareBtn.addEventListener('click', async () => {
  if (!lastExportedFile || !navigator.share) return;
  try {
    await navigator.share({ files: [lastExportedFile], title: tr('appTitle') });
  } catch {}
});

function setBusy(busy, labelKey = 'rendering') {
  isBusy = busy;
  exportCancelled = false;
  exportActions.hidden = busy;
  exportProgress.hidden = !busy;
  if (busy) {
    progressText.textContent = tr(labelKey);
    progressPct.textContent = '0%';
    progressFill.style.width = '0%';
  }
}

function updateProgress(fraction) {
  const pct = Math.max(0, Math.min(100, Math.round(fraction * 100)));
  progressPct.textContent = `${pct}%`;
  progressFill.style.width = `${pct}%`;
}

cancelExportBtn.addEventListener('click', () => {
  exportCancelled = true;
  if (activeRecorder && activeRecorder.state === 'recording') {
    try { activeRecorder.stop(); } catch {}
  }
});

// Export PNG (instant, full resolution, zero watermark)
exportPngBtn.addEventListener('click', () => {
  if (isBusy) return;
  const { w, h } = getCanvasSize(MAX_PREVIEW_SIDE);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  drawFrame(out.getContext('2d'), w, h, position, state.mode !== 'side');
  out.toBlob(blob => {
    if (!blob) { showToast(tr('exportFailed')); return; }
    triggerDownload(blob, `before-after-${Date.now()}.png`);
    showToast(tr('exportedPng'));
  }, 'image/png');
});

// Export Animated GIF (pure JS GIF89a, zero external deps, works offline & on iOS Safari)
exportGifBtn.addEventListener('click', async () => {
  if (isBusy) return;
  stopPlayback();
  setBusy(true, 'encodingGif');
  try {
    const { w, h } = getCanvasSize(MAX_GIF_SIDE);
    const fps = state.duration >= 5 ? 12 : 14;
    const totalFrames = Math.max(12, Math.round(state.duration * fps));
    const delayMs = Math.round(1000 / fps);

    const work = document.createElement('canvas');
    work.width = w;
    work.height = h;
    const wctx = work.getContext('2d', { willReadFrequently: true });
    const encoder = GifEncoder.createGifEncoder(w, h, { loop: 0, dither: true });

    const useModeSide = state.mode === 'side';
    for (let i = 0; i < totalFrames; i++) {
      if (exportCancelled) { showToast(tr('exportCancelled')); return; }
      const pos = useModeSide ? 0.5 : sweepPositionAt(i / Math.max(1, totalFrames - 1), state.motion);
      drawFrame(wctx, w, h, pos, !useModeSide);
      const rgba = wctx.getImageData(0, 0, w, h).data;
      encoder.addFrame(rgba, delayMs);
      updateProgress((i + 1) / totalFrames);
      // Yield to keep UI responsive and let user cancel.
      await new Promise(r => setTimeout(r, 0));
    }

    const bytes = encoder.finish();
    const blob = new Blob([bytes], { type: 'image/gif' });
    triggerDownload(blob, `before-after-${Date.now()}.gif`);
    showToast(tr('exportedGif'));
  } catch {
    showToast(tr('exportFailed'), 2600);
  } finally {
    setBusy(false);
  }
});

// Export Video (native MediaRecorder MP4/WebM — zero FFmpeg, zero COOP/COEP)
exportVideoBtn.addEventListener('click', async () => {
  if (isBusy) return;
  if (!videoFormat) { showToast(tr('videoUnsupported'), 2600); return; }
  stopPlayback();
  setBusy(true, 'recordingVideo');

  const { w, h } = getCanvasSize(Math.min(MAX_VIDEO_SIDE, 960));
  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d');
  const fps = 30;
  const durMs = state.duration * 1000;
  const useModeSide = state.mode === 'side';

  drawFrame(wctx, w, h, useModeSide ? 0.5 : sweepPositionAt(0, state.motion), !useModeSide);

  let stream;
  let recorder;
  try {
    stream = work.captureStream(fps);
    const chunks = [];
    recorder = new MediaRecorder(stream, {
      mimeType: videoFormat.mime,
      videoBitsPerSecond: 3200000
    });
    activeRecorder = recorder;

    const done = new Promise((resolve, reject) => {
      recorder.ondataavailable = ev => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      recorder.onerror = () => reject(new Error('recorder-error'));
      recorder.onstop = () => resolve(new Blob(chunks, { type: videoFormat.mime.split(';')[0] }));
    });

    recorder.start(100);
    const t0 = performance.now();

    await new Promise(resolve => {
      function step(now) {
        if (exportCancelled) { resolve(); return; }
        const elapsed = now - t0;
        const frac = Math.min(1, elapsed / durMs);
        drawFrame(wctx, w, h, useModeSide ? 0.5 : sweepPositionAt(frac, state.motion), !useModeSide);
        updateProgress(frac);
        if (frac >= 1) resolve();
        else requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });

    if (recorder.state === 'recording') recorder.stop();
    const blob = await done;
    if (exportCancelled) { showToast(tr('exportCancelled')); return; }
    if (!blob.size) throw new Error('empty-video');
    triggerDownload(blob, `before-after-${Date.now()}.${videoFormat.ext}`);
    showToast(tr('exportedVideo'));
  } catch {
    showToast(tr('exportFailed'), 2600);
  } finally {
    activeRecorder = null;
    if (stream) stream.getTracks().forEach(t => t.stop());
    setBusy(false);
  }
});

// Boot
syncActiveControls();
loadSample(state.scene);
translate();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
