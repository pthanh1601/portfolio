import { initLanyard3D } from './lanyard3d.js?v=20261224z7';

/* ==========================================================================
   1. Exact React Bits Chromatic SVG "Liquid Glass" Refraction Engine
   ========================================================================== */
function initLiquidGlassSurfaces() {
  const surfaces = Array.from(document.querySelectorAll('[data-liquid-glass]'));

  // Interactive cursor-following specular highlight on all glass cards across the website
  document.addEventListener(
    'pointermove',
    (e) => {
      const card = e.target.closest?.('.glass-card, .project-card, .tech-card, .journey-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(1)}px`);
      card.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(1)}px`);
    },
    { passive: true }
  );

  if (!surfaces.length) return;

  // Feature-detect Chromium SVG backdrop-filter refraction support
  // (Check window.chrome so Chrome DevTools iPhone emulation isn't mistaken for Safari!)
  const ua = navigator.userAgent;
  const isRealSafari =
    /AppleWebKit/.test(ua) &&
    !/Chrome|Chromium|Edg\//.test(ua) &&
    typeof window.chrome === 'undefined';
  const isFirefox = /Firefox\//.test(ua);
  let supportsSvgBackdrop = false;
  if (!isRealSafari && !isFirefox) {
    const probe = document.createElement('div');
    probe.style.backdropFilter = 'url(#lg-probe)';
    supportsSvgBackdrop = probe.style.backdropFilter !== '';
  }

  if (!supportsSvgBackdrop) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';

  surfaces.forEach((el, idx) => {
    const filterId = `lg-refract-${idx}`;
    const borderWidth = parseFloat(el.dataset.lgBorder || '0.07');
    const distortionScale = parseFloat(el.dataset.lgScale || '-180');
    const redOffset = 0;
    const greenOffset = 14;
    const blueOffset = 28;
    const blurAmt = parseFloat(el.dataset.lgBlur || '11');
    const displaceBlur = parseFloat(el.dataset.lgDisplace || '0');

    // Mount the <svg class="glass-surface__filter"> INSIDE the element itself (100% x 100%)!
    // Putting it inside a 0x0 SVG breaks Chromium's feImage 100%x100% sizing!
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'glass-surface__filter');
    svg.setAttribute('xmlns', SVG_NS);
    svg.setAttribute('aria-hidden', 'true');

    const localDefs = document.createElementNS(SVG_NS, 'defs');
    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.setAttribute('id', filterId);
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    filter.setAttribute('x', '0%');
    filter.setAttribute('y', '0%');
    filter.setAttribute('width', '100%');
    filter.setAttribute('height', '100%');

    const feImage = document.createElementNS(SVG_NS, 'feImage');
    feImage.setAttribute('x', '0');
    feImage.setAttribute('y', '0');
    feImage.setAttribute('width', '100%');
    feImage.setAttribute('height', '100%');
    feImage.setAttribute('preserveAspectRatio', 'none');
    feImage.setAttribute('result', 'map');
    filter.appendChild(feImage);

    const channels = [
      { name: 'red', offset: redOffset, matrix: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' },
      { name: 'green', offset: greenOffset, matrix: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0' },
      { name: 'blue', offset: blueOffset, matrix: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' }
    ];

    channels.forEach((ch) => {
      const disp = document.createElementNS(SVG_NS, 'feDisplacementMap');
      disp.setAttribute('in', 'SourceGraphic');
      disp.setAttribute('in2', 'map');
      disp.setAttribute('scale', String(distortionScale + ch.offset));
      disp.setAttribute('xChannelSelector', 'R');
      disp.setAttribute('yChannelSelector', 'B');
      disp.setAttribute('result', `disp-${ch.name}`);
      filter.appendChild(disp);

      const cm = document.createElementNS(SVG_NS, 'feColorMatrix');
      cm.setAttribute('in', `disp-${ch.name}`);
      cm.setAttribute('type', 'matrix');
      cm.setAttribute('values', ch.matrix);
      cm.setAttribute('result', ch.name);
      filter.appendChild(cm);
    });

    const blendRG = document.createElementNS(SVG_NS, 'feBlend');
    blendRG.setAttribute('in', 'red');
    blendRG.setAttribute('in2', 'green');
    blendRG.setAttribute('mode', 'screen');
    blendRG.setAttribute('result', 'rg');
    filter.appendChild(blendRG);

    const blendRGB = document.createElementNS(SVG_NS, 'feBlend');
    blendRGB.setAttribute('in', 'rg');
    blendRGB.setAttribute('in2', 'blue');
    blendRGB.setAttribute('mode', 'screen');
    blendRGB.setAttribute('result', 'output');
    filter.appendChild(blendRGB);

    const outBlur = document.createElementNS(SVG_NS, 'feGaussianBlur');
    outBlur.setAttribute('in', 'output');
    outBlur.setAttribute('stdDeviation', String(displaceBlur));
    filter.appendChild(outBlur);

    localDefs.appendChild(filter);
    svg.appendChild(localDefs);
    el.prepend(svg);

    let lastW = 0;
    let lastH = 0;
    const updateLensMap = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      const computedRx = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 24;
      const rx = Math.min(computedRx, w / 2, h / 2);
      const edge = Math.min(w, h) * (borderWidth * 0.5);

      const svgMap = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="rg-${idx}" x1="100%" y1="0%" x2="0%" y2="0%">
            <stop offset="0%" stop-color="#0000"/>
            <stop offset="100%" stop-color="red"/>
          </linearGradient>
          <linearGradient id="bg-${idx}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#0000"/>
            <stop offset="100%" stop-color="blue"/>
          </linearGradient>
          <filter id="sf-${idx}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB">
            <feGaussianBlur stdDeviation="${blurAmt}"/>
          </filter>
        </defs>
        <rect x="0" y="0" width="${w}" height="${h}" fill="black"/>
        <rect x="0" y="0" width="${w}" height="${h}" rx="${rx}" fill="url(#rg-${idx})"/>
        <rect x="0" y="0" width="${w}" height="${h}" rx="${rx}" fill="url(#bg-${idx})" style="mix-blend-mode:difference"/>
        <rect x="${edge}" y="${edge}" width="${Math.max(2, w - edge * 2)}" height="${Math.max(2, h - edge * 2)}" rx="${Math.max(2, rx - edge)}" fill="hsl(0 0% 50% / 0.93)" filter="url(#sf-${idx})"/>
      </svg>`;

      feImage.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(svgMap)}`);
      el.style.setProperty('--lg-filter', `url(#${filterId})`);
      el.classList.add('has-svg-refraction');
    };

    let mapRevision = 0;
    el._updateLiquidGlass = () => {
      lastW = 0;
      lastH = 0;
      mapRevision += 1;
      const nextId = `${filterId}-r${mapRevision}`;
      filter.setAttribute('id', nextId);
      el.style.setProperty('--lg-filter', `url(#${nextId})`);
      updateLensMap();
      el.style.setProperty('--lg-filter', `url(#${nextId})`);
    };
    updateLensMap();
    const ro = new ResizeObserver(updateLensMap);
    ro.observe(el);
  });
}

/* ==========================================================================
   2. Live Flowing Isobar Topographic Background (1:1 Port of alfari.my.id)
   ========================================================================== */
function initTopographicBackground() {
  const canvas = document.getElementById('topo-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const BG_DARK = '#010205';
  const BG_LIGHT = '#f4f6fb';
  const STROKE_DESKTOP_DARK = '#6e6a88';
  const STROKE_MOBILE_DARK = '#7c7896';
  const STROKE_LIGHT = '#64748b';
  const LEVELS = 12;
  const CELL = 18;
  const SPEED = 1.4;
  const MAX_PIXELS = 3e6;

  // Exact seeded Park-Miller PRNG + smoothstep 2D value noise from alfari.my.id
  function createNoise(seed = 7) {
    const perm = new Uint8Array(512);
    const vals = new Float32Array(256);
    let state = seed;
    const rand = () => {
      state = (state * 16807) % 2147483647;
      return state / 2147483647;
    };
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = p.length - 1; i > 0; --i) {
      const j = Math.floor(rand() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    for (let i = 0; i < 512; i += 1) perm[i] = p[i & 255];
    for (let i = 0; i < vals.length; i += 1) vals[i] = rand();

    const smooth = (t) => t * t * (3 - 2 * t);

    return (x, y) => {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const fx = x - ix;
      const fy = y - iy;
      const a = vals[perm[(ix & 255) + perm[iy & 255]]];
      const b = vals[perm[((ix + 1) & 255) + perm[iy & 255]]];
      const c = vals[perm[(ix & 255) + perm[(iy + 1) & 255]]];
      const d = vals[perm[((ix + 1) & 255) + perm[(iy + 1) & 255]]];
      const ux = smooth(fx);
      const uy = smooth(fy);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
  }

  const noise = createNoise(7);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobileQuery = window.matchMedia('(max-width: 767px)');
  const getThemePalette = () => {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      bg: isLight ? BG_LIGHT : BG_DARK,
      stroke: isLight ? STROKE_LIGHT : mobileQuery.matches ? STROKE_MOBILE_DARK : STROKE_DESKTOP_DARK,
      majorAlpha: isLight ? 0.48 : 0.46,
      minorAlpha: isLight ? 0.28 : 0.28
    };
  };

  let width = 1;
  let height = 1;
  let cols = 0;
  let rows = 0;
  let grid = new Float32Array(0);
  let rafId = 0;
  const startTime = performance.now();

  function resize() {
    const parent = canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    const scale = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(MAX_PIXELS / (width * height)));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    cols = Math.ceil(width / CELL) + 1;
    rows = Math.ceil(height / CELL) + 1;
    grid = new Float32Array(cols * rows);
  }

  function renderFrame(now) {
    const t = (reducedMotion ? 30 : (now - startTime) / 1000) * SPEED;
    let minVal = Infinity;
    let maxVal = -Infinity;
    const invW = 0.26 / width;
    const invH = 0.2 / height;
    const t1x = t * 0.016;
    const t1y = -t * 0.011;
    const t2x = -t * 0.016;
    const t3y = t * 0.022;

    for (let r = 0; r < rows; r += 1) {
      const y = r * CELL;
      const slopeY = y * invH;
      const y1 = y * 0.00185 + t1y;
      const y2 = y * 0.0041 + 40;
      const y3 = y * 0.0078 + t3y;
      const rowOffset = r * cols;
      for (let c = 0; c < cols; c += 1) {
        const x = c * CELL;
        const val =
          x * invW +
          slopeY +
          noise(x * 0.00185 + t1x, y1) * 0.68 +
          noise(x * 0.0041 + t2x, y2) * 0.24 +
          noise(x * 0.0078, y3) * 0.06;
        grid[rowOffset + c] = val;
        if (val < minVal) minVal = val;
        if (val > maxVal) maxVal = val;
      }
    }

    const pal = getThemePalette();
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, width, height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = pal.stroke;

    const span = maxVal - minVal;
    for (let level = 1; level < LEVELS; level += 1) {
      const iso = minVal + (span * level) / LEVELS;
      const isMajor = level % 4 === 0;
      ctx.globalAlpha = isMajor ? pal.majorAlpha : pal.minorAlpha;
      ctx.lineWidth = isMajor ? 1.25 : 0.9;
      ctx.beginPath();

      for (let r = 0; r < rows - 1; r += 1) {
        const y0 = r * CELL;
        const rowOffset = r * cols;
        for (let c = 0; c < cols - 1; c += 1) {
          const idx = rowOffset + c;
          const tl = grid[idx];
          const tr = grid[idx + 1];
          const br = grid[idx + cols + 1];
          const bl = grid[idx + cols];
          const mask = (tl > iso ? 8 : 0) | (tr > iso ? 4 : 0) | (br > iso ? 2 : 0) | (bl > iso ? 1 : 0);
          if (mask === 0 || mask === 15) continue;

          const x0 = c * CELL;
          const interp = (a, b) => (iso - a) / (b - a || 1e-6);
          const topX = x0 + CELL * interp(tl, tr);
          const rightY = y0 + CELL * interp(tr, br);
          const botX = x0 + CELL * interp(bl, br);
          const leftY = y0 + CELL * interp(tl, bl);

          switch (mask) {
            case 1:
            case 14:
              ctx.moveTo(x0, leftY);
              ctx.lineTo(botX, y0 + CELL);
              break;
            case 2:
            case 13:
              ctx.moveTo(botX, y0 + CELL);
              ctx.lineTo(x0 + CELL, rightY);
              break;
            case 3:
            case 12:
              ctx.moveTo(x0, leftY);
              ctx.lineTo(x0 + CELL, rightY);
              break;
            case 4:
            case 11:
              ctx.moveTo(topX, y0);
              ctx.lineTo(x0 + CELL, rightY);
              break;
            case 6:
            case 9:
              ctx.moveTo(topX, y0);
              ctx.lineTo(botX, y0 + CELL);
              break;
            case 7:
            case 8:
              ctx.moveTo(x0, leftY);
              ctx.lineTo(topX, y0);
              break;
            case 5:
              ctx.moveTo(x0, leftY);
              ctx.lineTo(topX, y0);
              ctx.moveTo(botX, y0 + CELL);
              ctx.lineTo(x0 + CELL, rightY);
              break;
            case 10:
              ctx.moveTo(topX, y0);
              ctx.lineTo(x0 + CELL, rightY);
              ctx.moveTo(x0, leftY);
              ctx.lineTo(botX, y0 + CELL);
              break;
          }
        }
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const projectDialog = document.getElementById('project-dialog');

  function loop(now) {
    rafId = 0;
    if (document.hidden) return;
    // Skip hidden background canvas work while full-screen Project Detail dialog is open
    if (!projectDialog?.open) {
      renderFrame(now);
    }
    rafId = window.requestAnimationFrame(loop);
  }

  function start() {
    if (!reducedMotion && !document.hidden && !rafId) {
      rafId = window.requestAnimationFrame(loop);
    }
  }

  resize();
  renderFrame(performance.now());
  start();

  const ro = new ResizeObserver(() => {
    resize();
    renderFrame(performance.now());
    start();
  });
  ro.observe(canvas.parentElement || document.body);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) start();
  });

  mobileQuery.addEventListener('change', () => {
    renderFrame(performance.now());
    start();
  });

  window.addEventListener('portfolio-theme-change', () => {
    renderFrame(performance.now());
  });
}

/* ==========================================================================
   3. Tactile Mechanical Click Sound Engine (1:1 Port of alfari.my.id)
   ========================================================================== */
function createSoundController() {
  let audioCtx = null;
  let isEnabled = true;
  const VOLUME = 1;
  const CLICK_DURATION = 0.03;

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  // Exact dual-band filtered noise click from alfari.my.id (crisp 1.8–16kHz snap + warm <1.6kHz thock)
  function playMechanicalClick(ctx, time) {
    const length = Math.ceil(ctx.sampleRate * CLICK_DURATION);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const attack = Math.max(1, Math.floor(ctx.sampleRate * 0.00015));

    for (let i = 0; i < length; i += 1) {
      const env = Math.min(1, i / attack);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    // High snap band (1800Hz -> 16000Hz, 8ms decay)
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1800, time);

    const lpHigh = ctx.createBiquadFilter();
    lpHigh.type = 'lowpass';
    lpHigh.frequency.setValueAtTime(16000, time);

    const gHigh = ctx.createGain();
    gHigh.gain.setValueAtTime(VOLUME * 0.7, time);
    gHigh.gain.exponentialRampToValueAtTime(0.001, time + 0.008);

    // Warm body band (<1600Hz, 16ms decay)
    const lpLow = ctx.createBiquadFilter();
    lpLow.type = 'lowpass';
    lpLow.frequency.setValueAtTime(1600, time);

    const gLow = ctx.createGain();
    gLow.gain.setValueAtTime(VOLUME * 0.25, time);
    gLow.gain.exponentialRampToValueAtTime(0.001, time + 0.016);

    src.connect(hp);
    hp.connect(lpHigh);
    lpHigh.connect(gHigh);
    gHigh.connect(ctx.destination);

    src.connect(lpLow);
    lpLow.connect(gLow);
    gLow.connect(ctx.destination);

    src.start(time);
    src.stop(time + CLICK_DURATION);
  }

  function playFx(kind = 'click', force = false) {
    if (!isEnabled && !force) return;
    try {
      const ctx = ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (kind === 'hover') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(400, now + 0.04);
        g.gain.setValueAtTime(0.04, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.04);
        return;
      }

      playMechanicalClick(ctx, now);
    } catch (_) {}
  }

  function toggle() {
    isEnabled = !isEnabled;
    // Play crisp tactile click when turning sound ON
    if (isEnabled) playFx('click', true);
    return isEnabled;
  }

  return { toggle, playFx, isEnabled: () => isEnabled, getContext: ensureContext };
}

/* ==========================================================================
   4. Custom Responsive Dark Spotify Player — Real The Weeknd Audio Previews
   ========================================================================== */
function initCodingMusicPlayer() {
  const playBtn = document.getElementById('sp-play-btn');
  const prevBtn = document.getElementById('sp-prev-btn');
  const nextBtn = document.getElementById('sp-next-btn');
  const iconPlay = document.getElementById('sp-icon-play');
  const iconPause = document.getElementById('sp-icon-pause');
  const coverImg = document.getElementById('sp-cover-img');
  const nowPlayingEl = document.getElementById('sp-now-playing');
  const progressCircle = document.getElementById('sp-progress-circle');
  const trackRows = Array.from(document.querySelectorAll('.spotify-track'));

  if (!playBtn || !trackRows.length) return;

  const TRACKS = [
    {
      title: 'Blinding Lights',
      artist: 'The Weeknd',
      art: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/03/e1/67/03e167d6-ee05-eb32-55e9-c5040f55a8bf/20UMGIM21166.rgb.jpg/300x300bb.jpg',
      preview: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/1d/44/0d/1d440dbc-9832-08e6-080d-aa1e1bacf40c/mzaf_3600642016947675074.plus.aac.p.m4a'
    },
    {
      title: 'Starboy (feat. Daft Punk)',
      artist: 'The Weeknd',
      art: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/b5/92/bb/b592bb72-52e3-e756-9b26-9f56d08f47ab/16UMGIM67864.rgb.jpg/300x300bb.jpg',
      preview: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/11/71/d6/1171d6ad-3c96-e027-2af6-58028426588c/mzaf_15137631797407745471.plus.aac.p.m4a'
    },
    {
      title: 'Save Your Tears',
      artist: 'The Weeknd',
      art: 'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/83/3a/f7/833af71b-2e0c-3303-24f5-8f5c546c073b/20UMGIM21167.rgb.jpg/300x300bb.jpg',
      preview: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/8b/38/17/8b3817e4-c0e9-7e02-2654-3e2ecee93603/mzaf_18415642125637540903.plus.aac.p.m4a'
    },
    {
      title: 'Die For You',
      artist: 'The Weeknd',
      art: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/e2/61/f8/e261f8c1-73db-9a7a-c89e-1068f19970e0/16UMGIM67863.rgb.jpg/300x300bb.jpg',
      preview: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/50/50/1a/50501a86-bd74-e90d-8a56-68c9b5e6e7d6/mzaf_4588197682084244913.plus.aac.p.m4a'
    },
    {
      title: 'Call Out My Name',
      artist: 'The Weeknd',
      art: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/db/22/4e/db224ee0-b058-5d06-9a8c-fa10662bd58e/18UMGIM17205.rgb.jpg/300x300bb.jpg',
      preview: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/d5/0a/ca/d50aca46-f871-b774-077a-22cbb42df336/mzaf_7520446500958405524.plus.aac.p.m4a'
    }
  ];

  const CIRCUMFERENCE = 2 * Math.PI * 19;
  const audio = new Audio();
  audio.preload = 'none';
  audio.volume = 0.85;

  let activeIdx = 0;
  let isPlaying = false;
  let loadedIdx = -1;

  function setProgress(ratio) {
    if (!progressCircle) return;
    const clamped = Math.min(1, Math.max(0, ratio || 0));
    progressCircle.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - clamped));
  }

  function updateUI() {
    const track = TRACKS[activeIdx];
    if (coverImg && coverImg.src !== track.art) {
      coverImg.src = track.art;
      coverImg.alt = `${track.title} — ${track.artist}`;
    }
    if (nowPlayingEl) {
      nowPlayingEl.textContent = isPlaying ? `Playing · ${track.title}` : 'The Weeknd · Spotify';
    }
    if (iconPlay && iconPause) {
      iconPlay.style.display = isPlaying ? 'none' : 'block';
      iconPause.style.display = isPlaying ? 'block' : 'none';
    }
    playBtn.setAttribute('aria-label', isPlaying ? 'Pause preview' : 'Play preview');

    trackRows.forEach((row, idx) => {
      const active = idx === activeIdx;
      row.classList.toggle('is-active', active);
      const idxEl = row.querySelector('.spotify-track__idx');
      if (idxEl) idxEl.textContent = active && isPlaying ? '❚❚' : String(idx + 1);
    });
  }

  function loadAndPlay(idx) {
    activeIdx = (idx + TRACKS.length) % TRACKS.length;
    const track = TRACKS[activeIdx];
    if (loadedIdx !== activeIdx) {
      audio.src = track.preview;
      loadedIdx = activeIdx;
      setProgress(0);
    }
    isPlaying = true;
    updateUI();
    audio.play().catch(() => {
      isPlaying = false;
      updateUI();
    });
  }

  function pausePlayback() {
    audio.pause();
    isPlaying = false;
    updateUI();
  }

  audio.addEventListener('timeupdate', () => {
    if (audio.duration > 0) setProgress(audio.currentTime / audio.duration);
  });

  audio.addEventListener('ended', () => {
    loadAndPlay(activeIdx + 1);
  });

  playBtn.addEventListener('click', () => {
    if (isPlaying) pausePlayback();
    else loadAndPlay(activeIdx);
  });

  prevBtn?.addEventListener('click', () => loadAndPlay(activeIdx - 1));
  nextBtn?.addEventListener('click', () => loadAndPlay(activeIdx + 1));

  trackRows.forEach((row, idx) => {
    const activate = () => {
      if (activeIdx === idx && isPlaying) pausePlayback();
      else loadAndPlay(idx);
    };
    row.addEventListener('click', activate);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });
  });

  setProgress(0);
  updateUI();
}

/* ==========================================================================
   5. Typewriter Subtitle Effect
   ========================================================================== */
function initTypewriter() {
  const el = document.getElementById('typewriter-text');
  if (!el) return;

  const phrases = [
    'Full-Stack & React Enthusiast',
    'Software Engineer @ Saigon University',
    'ERP & Real-Time System Builder',
    'AI & Modern Web Developer'
  ];

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = phrases[0];
    return;
  }

  let phraseIdx = 0;
  let charIdx = phrases[0].length;
  let isDeleting = false;
  el.textContent = phrases[0];

  function tick() {
    const current = phrases[phraseIdx];
    if (!isDeleting) {
      charIdx++;
      el.textContent = current.slice(0, charIdx);
      if (charIdx >= current.length) {
        isDeleting = true;
        setTimeout(tick, 2200);
        return;
      }
      setTimeout(tick, 58);
    } else {
      charIdx--;
      el.textContent = current.slice(0, charIdx);
      if (charIdx <= 0) {
        isDeleting = false;
        phraseIdx = (phraseIdx + 1) % phrases.length;
        setTimeout(tick, 320);
        return;
      }
      setTimeout(tick, 30);
    }
  }

  setTimeout(() => {
    isDeleting = true;
    tick();
  }, 2400);
}

/* ==========================================================================
   6. Scrollspy Navigation + Reveal Observer
   ========================================================================== */
function initScrollspyAndReveal() {
  const navLinks = Array.from(document.querySelectorAll('.pill-nav__link'));
  const sections = Array.from(document.querySelectorAll('main > section[id]'));

  if (CSS.supports('scroll-target-group: auto')) {
    // Ensure no fallback class stays stuck when native :target-current is active
    navLinks.forEach((link) => link.classList.remove('target-current'));
    const syncAria = () => {
      const currentLink = document.querySelector('.pill-nav a:target-current');
      navLinks.forEach((link) => {
        if (link === currentLink) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    };
    syncAria();
    document.addEventListener('scrollend', syncAria, { passive: true });
  } else {
    navLinks[0]?.classList.add('target-current');
    const spyObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('id');
            navLinks.forEach((link) => {
              const active = link.getAttribute('href') === `#${id}`;
              link.classList.toggle('target-current', active);
              if (active) link.setAttribute('aria-current', 'true');
              else link.removeAttribute('aria-current');
            });
          }
        });
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 }
    );
    sections.forEach((s) => spyObserver.observe(s));
  }

  const revealEls = document.querySelectorAll('.reveal');
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const revObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    revealEls.forEach((el) => revObs.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }
}

/* ==========================================================================
   7. Accessible Tabs + Interactive 3D Glass Folder Pocket Triggers
   ========================================================================== */
function initShowcaseTabsAndFolders(onTabSound) {
  const tablist = document.querySelector('[role="tablist"]');
  if (!tablist) return;

  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
  const panels = tabs.map((tab) =>
    document.querySelector(`[role="tabpanel"][aria-labelledby="${tab.id}"]`)
  );

  function selectTab(nextTab, moveFocus = false) {
    tabs.forEach((tab, idx) => {
      const selected = tab === nextTab;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.tabIndex = selected ? 0 : -1;
      const panel = panels[idx];
      if (panel) {
        if (selected) panel.removeAttribute('hidden');
        else panel.setAttribute('hidden', 'until-found');
      }
    });

    if (moveFocus) nextTab.focus();
    nextTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (onTabSound) onTabSound('tab');
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab, false));

    tab.addEventListener('keydown', (e) => {
      let targetIdx = null;
      if (e.key === 'ArrowRight') targetIdx = (index + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') targetIdx = (index - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') targetIdx = 0;
      else if (e.key === 'End') targetIdx = tabs.length - 1;

      if (targetIdx !== null) {
        e.preventDefault();
        selectTab(tabs[targetIdx], true);
      }
    });

    const panel = panels[index];
    if (panel) {
      panel.addEventListener('beforematch', () => selectTab(tab, false));
    }
  });

  // Connect the 3 Glass Folder Pockets + "ooo" Context Menu ("Open folder" / "View ...")
  const allFolders = Array.from(document.querySelectorAll('[data-folder-tab]'));

  const closeAllMenus = (except = null) => {
    allFolders.forEach((f) => {
      if (f !== except) {
        f.classList.remove('is-menu-open');
        f.querySelector('.folder-more-btn')?.setAttribute('aria-expanded', 'false');
      }
    });
  };

  allFolders.forEach((folderEl) => {
    const moreBtn = folderEl.querySelector('.folder-more-btn');
    const toggleAction = folderEl.querySelector('[data-folder-action="toggle"]');
    const gotoAction = folderEl.querySelector('[data-folder-action="goto"]');

    const goToPortfolioTab = () => {
      closeAllMenus();
      const targetTabId = folderEl.getAttribute('data-folder-tab');
      const targetTab = document.getElementById(targetTabId);
      const portfolioSection = document.getElementById('portfolio');
      if (targetTab) selectTab(targetTab, false);
      if (portfolioSection) {
        portfolioSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    moreBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !folderEl.classList.contains('is-menu-open');
      closeAllMenus(folderEl);
      folderEl.classList.toggle('is-menu-open', willOpen);
      moreBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    toggleAction?.addEventListener('click', (e) => {
      e.stopPropagation();
      const opened = folderEl.classList.toggle('is-open');
      toggleAction.textContent = opened ? 'Close folder' : 'Open folder';
      closeAllMenus();
    });

    gotoAction?.addEventListener('click', (e) => {
      e.stopPropagation();
      goToPortfolioTab();
    });

    folderEl.addEventListener('click', (e) => {
      if (e.target.closest('.folder-menu') || e.target.closest('.folder-more-btn')) return;
      goToPortfolioTab();
    });

    folderEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        goToPortfolioTab();
      }
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.glass-folder')) closeAllMenus();
  });
}

/* ==========================================================================
   8. Project Details Modal (<dialog>)
   ========================================================================== */
const PROJECTS_DATA = {
  happycorp_pay: {
    title: 'HC PREMIUM — VIP Loyalty & QR Payment App',
    date: '2026 • Published on Apple App Store',
    image: 'assets/img/happycorp-pay.png',
    gallery: [
      { src: 'assets/img/happycorp-pay.png', label: 'App Overview — VIP Card, QR Scanner & Settings' },
      { src: 'assets/img/gallery/hcpay-wallet.png', label: 'Digital VIP Card & HCpoint Ledger' },
      { src: 'assets/img/gallery/hcpay-qr.png', label: 'Live QR POS Point Redemption Scanner' },
      { src: 'assets/img/gallery/hcpay-alerts.png', label: 'Real-Time Push Invoice Approvals' },
      { src: 'assets/img/gallery/hcpay-settings.png', label: 'Biometrics, Dark Mode & VI/EN Settings' }
    ],
    tags: ['React Native', 'Expo', 'TypeScript', 'Firebase', 'QR Payment', 'Biometrics'],
    repoLabel: 'View on App Store',
    repoUrl: 'https://apps.apple.com/vn/app/hc-premium/id6762961676',
    summary:
      'Production cross-platform VIP membership wallet and HCpoint loyalty app engineered with React Native (0.81), Expo 54, and TypeScript, and shipped live to the Apple App Store for the HC PREMIUM / HappyCorp ecosystem. Connects directly to the multi-branch POS backend to deliver instant cashless QR billing, real-time point approvals, and hardware-backed biometric security.',
    features: [
      'End-to-End Production Mobile Release: Owned architecture, native iOS/Android configuration (EAS Build, Firebase config plugins, APNs entitlements), and Apple App Store deployment for real VIP members.',
      'Digital VIP Card & HCpoint Ledger: Built a luxury dark/gold membership card experience with privacy balance masking, real-time point balance updates, and multi-filter transaction history (earned, redeemed, and date ranges).',
      'Live QR POS Settlement & Biometric Auth: Integrated Expo Camera with custom zoom/framing overlays to scan live POS room invoices, paired with FaceID/TouchID (Expo Local Authentication) and encrypted Expo SecureStore token storage.',
      'Real-Time Push Approval Workflow: Powered by React Native Firebase Messaging (FCM) and APNs so members receive instant invoice confirmation alerts and approve HCpoint deductions in one tap.',
      'Adaptive Theme & Bilingual Localization: Engineered full Dark/Light mode support, seamless Vietnamese / English (VI/EN) switching, and multi-branch lounge discovery using React Navigation 7.'
    ]
  },
  ngochien_v2: {
    title: 'Ngoc Hien Pearl ERP v2',
    date: '2025 – 2026 • Live Production ERP',
    image: 'assets/img/beta-ngochienpearl.png',
    gallery: [
      { src: 'assets/img/beta-ngochienpearl.png', label: 'Executive Dashboard (10,775 Monthly Orders)' },
      { src: 'assets/img/gallery/ngochien-proposal.png', label: 'Proposals & Cash Flow Approval (2,937 Proposals)' },
      { src: 'assets/img/gallery/ngochien-warehouse.png', label: 'Finished Goods Warehouse & SKU Inventory' },
      { src: 'assets/img/gallery/ngochien-crafting.png', label: 'Pearl & Gold Crafting Workshop Inventory' },
      { src: 'assets/img/gallery/ngochien-hrm.png', label: 'HRM Proposals, Payroll & Workforce Management' }
    ],
    tags: ['PHP', 'MySQL', 'WebSocket', 'Bootstrap', 'PhpSpreadsheet', 'Barcode POS'],
    repoLabel: 'View on GitHub',
    repoUrl: 'https://github.com/pthanh1601/beta.ngochienpearl.com',
    summary:
      'Production-grade modular Enterprise Resource Planning (ERP) platform engineered for Ngoc Hien Pearl Phu Quoc on PHP (eclo/app + Medoo + MySQL), actively processing 10,000+ monthly orders across showrooms, pearl crafting workshops, and tour logistics. Replaced fragmented spreadsheets with a unified 17-plugin architecture featuring real-time WebSocket synchronization.',
    features: [
      '17-Plugin Modular Enterprise Architecture: Designed and maintained decoupled domain plugins spanning Pearl Crafting & Drilling, QA/QC Inspection, Finished Goods & Raw Material Warehouses, Multi-Store POS, Accountants, HRM, Recruitment, Training, Purchases, and Proposals.',
      'End-to-End Pearl Traceability & Barcode Scanning: Integrated Picqer Barcode Generator and rapid handheld/webcam scanning to track raw pearl lots through drilling, jewelry mounting, QA/QC sign-off, and showroom stock thresholds.',
      'Executive Real-Time Analytics & Calendar KPIs: Built live daily/weekly/monthly order calendars, revenue telemetry, and low-stock warning buckets (finished goods vs. raw materials) backed by optimized multi-table SQL aggregations.',
      'Tour & Driver Dispatch Operations: Automated daily visitor group scheduling, tour guide commission tracking, and showroom intake to handle high-volume tourism peaks in Phu Quoc.',
      'High-Precision Accounting & Excel Pipelines: Implemented multi-branch debt reconciliation, approval workflows, and automated PhpSpreadsheet financial exports.'
    ]
  },
  happycorp: {
    title: 'HappyCorp Multi-Branch ERP & Live POS',
    date: '2025 – 2026 • Hospitality Operations Suite',
    image: 'assets/img/happycorp-erp.png',
    gallery: [
      { src: 'assets/img/happycorp-erp.png', label: 'Multi-Branch Executive Dashboard & Stock Alerts' },
      { src: 'assets/img/gallery/happycorp-pos.png', label: 'Live VIP Room & Lounge Floor Map POS' },
      { src: 'assets/img/gallery/happycorp-proposal.png', label: 'Multi-Tier Financial Proposals (5,676 Entries)' },
      { src: 'assets/img/gallery/happycorp-warehouse.png', label: 'Warehouse Purchasing & Stock Intake' },
      { src: 'assets/img/gallery/happycorp-hrm.png', label: 'HRM Employee Profiles & Branch Roster' }
    ],
    tags: ['PHP', 'MySQL', 'WebSocket', 'Webhook & FaceID', 'Firebase', 'Web Push', 'Bootstrap'],
    repoLabel: 'View on GitHub',
    repoUrl: 'https://github.com/Jatbi/happycorp',
    summary:
      'Full-scale multi-branch hospitality ERP and live Point-of-Sale system built on PHP (eclo/app + MySQL) for the HappyCorp (5HPC) entertainment and lounge network. Bridges hardware and software in real time — from zone-based WebSocket kitchen/bar ticket printing and AI camera Face ID attendance webhooks to VIP room POS billing and HC PREMIUM mobile wallet settlements.',
    features: [
      'Zone-Based Kitchen & Bar Printing via WebSocket: When room staff tap Order (Gọi món) or Return (Trả món), items are automatically grouped by printer zone/category, delta-calculated for reprints, and dispatched over WebSocket directly to the corresponding kitchen and bar floor printers.',
      'AI Camera Face ID Attendance via Webhooks: Integrated hardware AI cameras with HRM profiles (face enrollment via camera API) and a dedicated Webhook ingestion pipeline with confidence-threshold validation and shift-window deduplication to automate staff check-in/check-out logs.',
      'Live WebSocket VIP Room & Table POS: Engineered real-time floor state synchronization for active VIP rooms, guest counts, running tabs, room transfers, menu modifiers, and split/cashless checkouts across cashier terminals.',
      'Cross-Platform HC PREMIUM QR Integration: Built secure partner API endpoints, Firebase Admin SDK, APNs, and Web Push notification pipelines that push live POS bills directly to customers’ HC PREMIUM mobile app for instant HCpoint redemption.',
      'Treasury, Inventory & High-Speed Reporting: Centralized VIP cash-cards, multi-tier expenditure proposals (5,676+ entries), expiry-monitored inventory (240,000+ units), and OpenSpout/PhpSpreadsheet executive exports.'
    ]
  },
  wallet: {
    title: 'AI-Powered Wallet App',
    date: 'Jan 2026',
    image: 'assets/img/wallet app.png',
    tags: ['React Native', 'Node.js', 'PostgreSQL (Neon)', 'Gemini AI + RAG', 'Clerk'],
    repoLabel: 'View on GitHub',
    repoUrl: 'https://github.com/pthanh1601/wallet-app',
    summary:
      'Intelligent full-stack personal finance mobile application combining Retrieval-Augmented Generation (RAG) with real-time expense tracking. Enables users to log income/expenses effortlessly and converse naturally with an AI financial advisor grounded in their own live transaction history.',
    features: [
      'Gemini AI Financial Advisor with RAG: Engineered a context-injection pipeline connecting Google Gemini API to live user transaction records, delivering accurate answers on spending anomalies, category trends, and monthly budgets.',
      'Interactive Visual Analytics & Calendar Ledger: Built responsive category breakdown charts, daily transaction calendars, and instant search/filtering so users can audit cash flow at a glance.',
      'Defense-in-Depth Authentication: Integrated Clerk identity management with Expo Local Authentication (FaceID / TouchID) to protect sensitive financial balances on-device.',
      'Scalable Serverless Backend: Architected a clean Node.js REST API backed by Serverless Neon PostgreSQL with parameterized queries, multi-language support (i18n), and optimistic UI state updates.'
    ]
  },
  spotify: {
    title: 'Spotify Web Platform',
    date: 'May 2025',
    image: 'assets/img/spotify.png',
    tags: ['React', 'Python Django', 'OAuth2 & 2FA', 'WebSockets', 'AI Playlists'],
    repoLabel: 'View on GitHub',
    repoUrl: 'https://github.com/pthanh1601/spotify',
    summary:
      'Full-stack music streaming and social discovery web application engineered with React and Python Django. Demonstrates production-grade authentication security, third-party API orchestration, AI recommendation logic, and real-time bidirectional messaging.',
    features: [
      'Enterprise-Grade Auth (OAuth2 + TOTP 2FA): Implemented federated social login (Google & Facebook OAuth2) hardened with Time-based One-Time Password (2FA) via Google Authenticator.',
      'AI-Curated Smart Playlist Engine: Built behavioral listening analysis that dynamically generates personalized playlists based on mood, genre affinity, and playback history.',
      'Full Spotify API CRUD & Playback Sync: Engineered resilient token refresh and playlist management flows allowing users to create, reorder, and share collections seamlessly.',
      'Real-Time Peer-to-Peer Listener Chat: Built a WebSocket-powered messaging module enabling friends to share tracks and chat live without interrupting audio playback.',
      'Component-Driven Responsive Frontend: Crafted a low-latency React SPA with clean state management and adaptive layouts across desktop and mobile viewports.'
    ]
  },
  polyp: {
    title: 'Polyp Analysis Model (FPN)',
    date: 'Apr 2024',
    image: 'assets/img/polyp.png',
    tags: ['Python', 'Deep Learning', 'FPN Architecture', 'Medical Vision'],
    repoLabel: 'View on Kaggle',
    repoUrl: 'https://www.kaggle.com/code/pthanh1601/polyp/edit',
    summary:
      'Medical computer vision research project implementing a Feature Pyramid Network (FPN) semantic segmentation pipeline in Python to detect and delineate colorectal polyps from endoscopic imagery — addressing multi-scale lesion variance and low-contrast mucosal boundaries.',
    features: [
      'Multi-Scale Feature Pyramid Network (FPN): Leveraged top-down lateral feature fusion to accurately localize both tiny flat polyps and large irregular lesions across varying resolutions.',
      'Reproducible End-to-End Training Pipeline: Engineered image normalization, geometric/photometric data augmentation, synchronized mask loading, and GPU-accelerated training on Kaggle.',
      'Quantitative & Visual Mask Diagnostics: Evaluated segmentation quality using overlap metrics (Dice / IoU) paired with side-by-side Ground Truth vs. Predicted mask visualizations for iterative error analysis.'
    ]
  },
  clothing: {
    title: 'Clothing Store Management System',
    date: 'Dec 2023',
    image: 'assets/img/banquanao.png',
    tags: ['Java', 'SQL', 'Desktop ERP', 'Analytics'],
    repoLabel: 'View on GitHub',
    repoUrl: 'https://github.com/pthanh1601/HTQLBanHang_QuanAo',
    summary:
      'Comprehensive 3-layer Java desktop retail management suite engineered for apparel stores to unify SKU variant inventory, point-of-sale billing, staff permissions, and financial reporting in a single reliable SQL-backed application.',
    features: [
      'Clean 3-Layer OOP Architecture (GUI – BUS – DAO): Enforced strict separation between UI views, business validation rules, and parameterized SQL data access for long-term maintainability.',
      'Variant-Aware Inventory Control: Managed multi-category apparel catalogs with size, color, supplier tracking, and automatic stock deduction upon sale.',
      'Fast POS Billing & Invoice Archiving: Streamlined checkout with discount calculations, customer lookup, and printable invoice history.',
      'Role-Based Staff & Revenue Analytics: Built granular manager/cashier permissions alongside date-range revenue and top-selling product dashboards.'
    ]
  },
  hrm: {
    title: 'Human Resource Management System',
    date: 'Oct 2022',
    image: 'assets/img/qlnhansu.png',
    tags: ['Java', 'SQL', 'RBAC Permissions', 'Payroll'],
    repoLabel: 'View on GitHub',
    repoUrl: 'https://github.com/pthanh1601/quanlynhansu',
    summary:
      'Structured Human Resource Management desktop platform built with Java and relational SQL to automate employee lifecycle administration, attendance reconciliation, monthly payroll calculation, and modular role-based access control.',
    features: [
      'Centralized Employee & Department Directory: Full CRUD lifecycle for personnel profiles, employment contracts, job grades, and organizational units.',
      'Automated Attendance-to-Payroll Engine: Computes net monthly salaries accurately from attendance logs, overtime hours, allowances, and deductions — eliminating manual calculation errors.',
      'Extensible RBAC Permission Matrix: Architected dynamic role-to-feature permission tables so administrators can assign granular read/write access as new HR modules are added.'
    ]
  },
  lipstick: {
    title: 'Lipstick E-Commerce Website',
    date: 'Nov 2022',
    image: 'assets/img/webbanson.png',
    tags: ['HTML5', 'CSS3', 'Vanilla JavaScript', 'LocalStorage'],
    repoLabel: 'View on GitHub',
    repoUrl: 'https://github.com/pthanh1601/Lipstick-Selling-Website-main',
    summary:
      'Modern, responsive cosmetics e-commerce storefront engineered from first principles with semantic HTML5, CSS3, and modular Vanilla JavaScript — proving strong mastery of core web fundamentals without relying on heavy frontend frameworks.',
    features: [
      'Dynamic Catalog & Shade Discovery: Client-side product filtering, search, sorting, and interactive product quick-view modals.',
      'Persistent Cart & Checkout State Machine: Built add/remove, quantity validation, live subtotal computation, and order confirmation persisted reliably via browser LocalStorage.',
      'Mobile-First Responsive Design: Hand-crafted CSS Grid/Flexbox layouts delivering smooth browsing across desktop, tablet, and mobile screens.'
    ]
  }
};

const TECH_ICON_MAP = {
  React: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg',
  'React Native': 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg',
  TypeScript: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg',
  Expo: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg',
  Firebase: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/firebase/firebase-original.svg',
  Bootstrap: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/bootstrap/bootstrap-original.svg',
  'Node.js': 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nodejs/nodejs-original.svg',
  PostgreSQL: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/postgresql/postgresql-original.svg',
  'Neon PostgreSQL': 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/postgresql/postgresql-original.svg',
  'PostgreSQL (Neon)': 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/postgresql/postgresql-original.svg',
  PHP: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/php/php-original.svg',
  SQL: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/mysql/mysql-original-wordmark.svg',
  MySQL: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/mysql/mysql-original-wordmark.svg',
  Python: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/python/python-original.svg',
  'Python Django': 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/python/python-original.svg',
  Java: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/java/java-original.svg',
  HTML5: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/html5/html5-original.svg',
  CSS3: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/css3/css3-original.svg',
  'Vanilla JavaScript': 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/javascript/javascript-original.svg',
  JavaScript: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/javascript/javascript-original.svg'
};

function initProjectModal() {
  const dialog = document.getElementById('project-dialog');
  if (!dialog) return;

  const titleEl = document.getElementById('dialog-title');
  const crumbEl = document.getElementById('dialog-crumb');
  const dateEl = document.getElementById('dialog-date');
  const imgEl = document.getElementById('dialog-img');
  const tagsEl = document.getElementById('dialog-tags');
  const descEl = document.getElementById('dialog-desc');
  const listEl = document.getElementById('dialog-features');
  const repoEl = document.getElementById('dialog-repo');
  const closeBtn = document.getElementById('dialog-close');
  const previewGlow = document.getElementById('dialog-preview-glow');
  const prevBtn = document.getElementById('dialog-prev');
  const nextBtn = document.getElementById('dialog-next');
  const galleryBar = document.getElementById('dialog-gallery-bar');
  const captionEl = document.getElementById('dialog-caption');
  const counterEl = document.getElementById('dialog-counter');
  const thumbsEl = document.getElementById('dialog-thumbs');

  let activeGallery = [];
  let activeSlide = 0;

  function renderGallerySlide(index) {
    if (!activeGallery.length) return;
    activeSlide = (index + activeGallery.length) % activeGallery.length;
    const item = activeGallery[activeSlide];
    imgEl.src = item.src;
    imgEl.alt = item.label || titleEl.textContent;
    if (captionEl) captionEl.textContent = item.label || '';
    if (counterEl) counterEl.textContent = `${activeSlide + 1} / ${activeGallery.length}`;
    if (thumbsEl) {
      Array.from(thumbsEl.children).forEach((btn, idx) => {
        const isCurrent = idx === activeSlide;
        btn.classList.toggle('is-active', isCurrent);
        btn.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
        if (isCurrent) btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      });
    }
  }

  prevBtn?.addEventListener('click', () => renderGallerySlide(activeSlide - 1));
  nextBtn?.addEventListener('click', () => renderGallerySlide(activeSlide + 1));

  dialog.addEventListener('keydown', (e) => {
    if (!dialog.open || activeGallery.length <= 1) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      renderGallerySlide(activeSlide - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      renderGallerySlide(activeSlide + 1);
    }
  });

  // Exact Alfari pointer-following hue-shifting glow for tech chips (desktop fine pointer only)
  const onDetailPointerMove = (e) => {
    if (e.pointerType === 'touch') return;
    const ratio = e.clientX / Math.max(1, window.innerWidth);
    dialog.style.setProperty('--tech-glow-x', `${e.clientX}px`);
    dialog.style.setProperty('--tech-glow-y', `${e.clientY}px`);
    dialog.style.setProperty('--tech-glow-hue', `${(210 + ratio * 100).toFixed(1)}`);

    if (previewGlow) {
      const rect = previewGlow.getBoundingClientRect();
      if (
        e.clientX >= rect.left - 32 &&
        e.clientX <= rect.right + 32 &&
        e.clientY >= rect.top - 32 &&
        e.clientY <= rect.bottom + 32
      ) {
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        const dx = e.clientX - rect.left - cx;
        const dy = e.clientY - rect.top - cy;
        const kx = dx === 0 ? Infinity : cx / Math.abs(dx);
        const ky = dy === 0 ? Infinity : cy / Math.abs(dy);
        const raw = Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);
        const angle = dx === 0 && dy === 0 ? 315 : ((180 / Math.PI) * Math.atan2(dy, dx) + 450) % 360;
        previewGlow.style.setProperty('--edge-opacity', Math.min(1, 0.55 + raw * 0.45).toFixed(3));
        previewGlow.style.setProperty('--color-opacity', Math.min(1, 0.45 + raw * 0.55).toFixed(3));
        previewGlow.style.setProperty('--cursor-angle', `${angle.toFixed(3)}deg`);
      }
    }
  };

  dialog.addEventListener('pointermove', onDetailPointerMove, { passive: true });

  function makeChipIcon(tag) {
    const iconUrl = TECH_ICON_MAP[tag];
    if (iconUrl) {
      const img = document.createElement('img');
      img.src = iconUrl;
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      return img;
    }
    if (/gemini|ai/i.test(tag)) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML =
        '<path d="M12 2C12 7.5 16.5 12 22 12C16.5 12 12 16.5 12 22C12 16.5 7.5 12 2 12C7.5 12 12 7.5 12 2Z" fill="#818cf8"/>';
      return svg;
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline>';
    return svg;
  }

  document.querySelectorAll('[data-project-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-project-id');
      const data = PROJECTS_DATA[id];
      if (!data) return;

      titleEl.textContent = data.title;
      if (crumbEl) crumbEl.textContent = data.title;
      dateEl.textContent = data.date;
      descEl.textContent = data.summary;
      repoEl.href = data.repoUrl;
      repoEl.querySelector('span').textContent = data.repoLabel;

      activeGallery =
        Array.isArray(data.gallery) && data.gallery.length > 0
          ? data.gallery
          : [{ src: data.image, label: `${data.title} preview screenshot` }];
      const hasMulti = activeGallery.length > 1;
      if (prevBtn) prevBtn.hidden = !hasMulti;
      if (nextBtn) nextBtn.hidden = !hasMulti;
      if (galleryBar) galleryBar.hidden = !hasMulti;
      if (thumbsEl) {
        thumbsEl.hidden = !hasMulti;
        thumbsEl.replaceChildren(
          ...(hasMulti
            ? activeGallery.map((item, idx) => {
                const thumbBtn = document.createElement('button');
                thumbBtn.type = 'button';
                thumbBtn.className = 'dialog-thumb';
                thumbBtn.setAttribute('role', 'tab');
                thumbBtn.setAttribute('aria-label', item.label);
                thumbBtn.title = item.label;
                const tImg = document.createElement('img');
                tImg.src = item.src;
                tImg.alt = '';
                tImg.loading = 'lazy';
                thumbBtn.appendChild(tImg);
                thumbBtn.addEventListener('click', () => renderGallerySlide(idx));
                return thumbBtn;
              })
            : [])
        );
      }
      renderGallerySlide(0);

      tagsEl.replaceChildren(
        ...data.tags.map((tag) => {
          const chip = document.createElement('span');
          chip.className = 'project-detail-tech-chip';
          chip.append(makeChipIcon(tag), document.createTextNode(tag));
          return chip;
        })
      );

      listEl.replaceChildren(
        ...data.features.map((feat) => {
          const li = document.createElement('li');
          li.textContent = feat;
          return li;
        })
      );

      dialog.scrollTop = 0;
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      dialog.showModal();
    });
  });

  dialog.addEventListener('close', () => {
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  });

  closeBtn?.addEventListener('click', () => dialog.close());
}

/* ==========================================================================
   9. Accessible Contact Form (Formspree AJAX) + Visitor Quick Notes
   ========================================================================== */
function initContactAndGuestbook() {
  const form = document.getElementById('contact-form');
  const statusEl = document.getElementById('contact-status');
  const submitBtn = document.getElementById('contact-submit');

  if (form) {
    const fields = Array.from(form.querySelectorAll('.form-control[required]'));

    const showFieldState = (field) => {
      const errEl = document.getElementById(`${field.id}-error`);
      if (!field.validity.valid) {
        field.setAttribute('aria-invalid', 'true');
        if (errEl) {
          if (field.validity.valueMissing) errEl.textContent = 'Please fill out this field.';
          else if (field.validity.typeMismatch) errEl.textContent = 'Please enter a valid email address.';
          else errEl.textContent = field.validationMessage;
        }
      } else {
        field.removeAttribute('aria-invalid');
        if (errEl) errEl.textContent = '';
      }
    };

    fields.forEach((field) => {
      let touched = false;
      field.addEventListener('blur', () => {
        if (field.value.trim().length > 0 || touched) {
          touched = true;
          showFieldState(field);
        }
      });
      field.addEventListener('input', () => {
        if (field.getAttribute('aria-invalid') === 'true' && field.validity.valid) {
          showFieldState(field);
        }
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      let firstInvalid = null;
      fields.forEach((field) => {
        showFieldState(field);
        if (!field.validity.valid && !firstInvalid) firstInvalid = field;
      });

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      submitBtn.disabled = true;
      const originalLabel = submitBtn.querySelector('span').textContent;
      submitBtn.querySelector('span').textContent = 'Sending...';
      statusEl.className = 'form-status';
      statusEl.textContent = '';

      try {
        const res = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' }
        });

        if (res.ok) {
          form.reset();
          statusEl.className = 'form-status is-success';
          statusEl.textContent = 'Thanks for reaching out! Your message has been sent to Phu Thanh.';
        } else {
          throw new Error('Submission failed');
        }
      } catch (_) {
        statusEl.className = 'form-status is-error';
        statusEl.textContent = 'Could not send right now. Feel free to message me directly via Telegram!';
      } finally {
        submitBtn.disabled = false;
        submitBtn.querySelector('span').textContent = originalLabel;
      }
    });
  }

  const guestList = document.getElementById('guestbook-list');
  const guestForm = document.getElementById('guestbook-form');
  const guestInput = document.getElementById('guestbook-input');
  const STORAGE_KEY = 'pthanh_portfolio_notes_v1';

  const defaultNotes = [
    { author: 'Visitor', time: 'Pinned', body: 'Love the interactive 3D lanyard card & liquid glass UI!' },
    { author: 'Recruiter', time: 'Recent', body: 'Impressive ERP dashboard & Gemini RAG wallet architecture.' }
  ];

  function loadNotes() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return Array.isArray(saved) && saved.length ? saved : defaultNotes;
    } catch (_) {
      return defaultNotes;
    }
  }

  function renderNotes(notes) {
    if (!guestList) return;
    guestList.replaceChildren(
      ...notes.map((n) => {
        const card = document.createElement('div');
        card.className = 'guest-note';

        const head = document.createElement('div');
        head.className = 'guest-note__head';

        const author = document.createElement('span');
        author.className = 'guest-note__author';
        author.textContent = n.author;

        const time = document.createElement('span');
        time.className = 'guest-note__time';
        time.textContent = n.time;

        const body = document.createElement('p');
        body.className = 'guest-note__body';
        body.textContent = n.body;

        head.append(author, time);
        card.append(head, body);
        return card;
      })
    );
  }

  let currentNotes = loadNotes();
  renderNotes(currentNotes);

  guestForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!guestInput) return;
    const val = guestInput.value.trim();
    if (!val) return;
    currentNotes = [
      { author: 'Guest', time: 'Just now', body: val.slice(0, 160) },
      ...currentNotes.slice(0, 9)
    ];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(currentNotes));
    } catch (_) {}
    renderNotes(currentNotes);
    guestInput.value = '';
  });
}

/* ==========================================================================
   10. Interactive Pointer-Following BorderGlow for Tech Stack Cards
   ========================================================================== */
function initBorderGlowCards() {
  const cards = document.querySelectorAll('.tech-card');
  if (!cards.length) return;

  cards.forEach((card) => {
    if (!card.querySelector(':scope > .edge-light')) {
      const edgeLight = document.createElement('span');
      edgeLight.className = 'edge-light';
      edgeLight.setAttribute('aria-hidden', 'true');
      card.prepend(edgeLight);
    }
  });

  const updateCardGlow = (card, e) => {
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = e.clientX - rect.left - cx;
    const dy = e.clientY - rect.top - cy;

    const kx = dx === 0 ? Infinity : cx / Math.abs(dx);
    const ky = dy === 0 ? Infinity : cy / Math.abs(dy);
    const rawProximity = Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);
    const edgeOpacity = Math.min(1, 0.55 + rawProximity * 0.45);
    const colorOpacity = Math.min(1, Math.max(0.35, (rawProximity * 100 - 15) / 85));
    const angle =
      dx === 0 && dy === 0 ? 315 : ((180 / Math.PI) * Math.atan2(dy, dx) + 450) % 360;

    card.style.setProperty('--edge-opacity', edgeOpacity.toFixed(3));
    card.style.setProperty('--color-opacity', colorOpacity.toFixed(3));
    card.style.setProperty('--cursor-angle', `${angle.toFixed(3)}deg`);
  };

  document.addEventListener(
    'pointermove',
    (e) => {
      const card = e.target.closest?.('.tech-card');
      if (card) updateCardGlow(card, e);
    },
    { passive: true }
  );

  cards.forEach((card) => {
    card.addEventListener('pointerenter', (e) => updateCardGlow(card, e), { passive: true });
  });
}

/* ==========================================================================
   Boot Everything on DOM Ready
   ========================================================================== */
function bootApp() {
  initLiquidGlassSurfaces();
  initBorderGlowCards();
  initTopographicBackground();
  initTypewriter();
  initScrollspyAndReveal();
  initProjectModal();
  initContactAndGuestbook();
  initCodingMusicPlayer();

  const sound = createSoundController();
  const soundBtn = document.getElementById('sound-toggle');
  const iconMuted = document.getElementById('icon-sound-off');
  const iconActive = document.getElementById('icon-sound-on');

  // Theme Toggle (Dark / Light Mode with localStorage + cross-tab sync + zero FOUC)
  const themeBtn = document.getElementById('theme-toggle');
  const iconSun = document.getElementById('icon-theme-sun');
  const iconMoon = document.getElementById('icon-theme-moon');
  const metaColorScheme = document.querySelector('meta[name="color-scheme"]');

  const applyTheme = (theme, persist = true) => {
    const isLight = theme === 'light';
    if (isLight) {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    if (metaColorScheme) metaColorScheme.setAttribute('content', isLight ? 'light' : 'dark');
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
      themeBtn.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
    }
    if (iconSun && iconMoon) {
      iconSun.style.display = isLight ? 'none' : 'block';
      iconMoon.style.display = isLight ? 'block' : 'none';
    }
    if (persist) {
      try {
        localStorage.setItem('portfolio-theme', isLight ? 'light' : 'dark');
      } catch (_) {}
    }
    window.dispatchEvent(new CustomEvent('portfolio-theme-change', { detail: { theme } }));
  };

  applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark', false);

  themeBtn?.addEventListener('click', () => {
    const nextTheme =
      document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    applyTheme(nextTheme, true);
  });

  window.addEventListener('storage', (e) => {
    if (e.key === 'portfolio-theme') {
      applyTheme(e.newValue === 'light' ? 'light' : 'dark', false);
    }
  });

  soundBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const active = sound.toggle();
    soundBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    soundBtn.setAttribute('aria-label', active ? 'Mute click sounds' : 'Enable click sounds');
    if (iconMuted && iconActive) {
      iconMuted.style.display = active ? 'none' : 'block';
      iconActive.style.display = active ? 'block' : 'none';
    }
  });

  // Global tactile click sound on interactive controls (links, buttons, tabs, folders) like alfari.my.id
  document.addEventListener(
    'pointerdown',
    (e) => {
      const target = e.target.closest?.('a, button:not(#sound-toggle), .glass-folder, [role="tab"]');
      if (target) sound.playFx('click');
    },
    { passive: true }
  );

  // Mobile Hamburger Dropdown Menu (matches alfari.my.id mobile drawer)
  const menuBtn = document.getElementById('mobile-menu-toggle');
  const menuDrawer = document.getElementById('mobile-nav-drawer');
  const iconMenuOpen = document.getElementById('icon-menu-open');
  const iconMenuClose = document.getElementById('icon-menu-close');
  const mobileLinks = Array.from(document.querySelectorAll('.mobile-nav-link'));

  if (menuBtn && menuDrawer) {
    const setMenuOpen = (open) => {
      menuDrawer.hidden = !open;
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      if (iconMenuOpen && iconMenuClose) {
        iconMenuOpen.style.display = open ? 'none' : 'block';
        iconMenuClose.style.display = open ? 'block' : 'none';
      }
      if (open) {
        menuDrawer._updateLiquidGlass?.();
      }
    };

    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setMenuOpen(menuDrawer.hidden);
    });

    menuDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        const sec = link.getAttribute('data-mobile-section');
        if (sec) {
          mobileLinks.forEach((l) => l.classList.toggle('is-active', l === link));
        }
        setMenuOpen(false);
      });
    });

    document.addEventListener('click', (e) => {
      if (!menuDrawer.hidden && !menuDrawer.contains(e.target) && !menuBtn.contains(e.target)) {
        setMenuOpen(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menuDrawer.hidden) setMenuOpen(false);
    });

    // Automatically close mobile drawer when resizing up to tablet / desktop (> 680px)
    const mobileNavMq = window.matchMedia('(max-width: 680px)');
    mobileNavMq.addEventListener('change', (e) => {
      if (!e.matches && !menuDrawer.hidden) setMenuOpen(false);
    });

    // Sync active cyan dot in mobile drawer with current scrolled section
    const sectionEls = Array.from(document.querySelectorAll('main > section[id]'));
    const mobileSpy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('id');
            mobileLinks.forEach((l) =>
              l.classList.toggle('is-active', l.getAttribute('data-mobile-section') === id)
            );
          }
        });
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 }
    );
    sectionEls.forEach((s) => mobileSpy.observe(s));
  }

  initShowcaseTabsAndFolders((fx) => sound.playFx(fx));

  initLanyard3D({
    canvas: document.getElementById('lanyard-canvas'),
    hintEl: document.getElementById('lanyard-hint'),
    onInteractSound: (fx) => sound.playFx(fx)
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootApp);
} else {
  bootApp();
}
