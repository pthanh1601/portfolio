import { initLanyard3D } from './lanyard3d.js';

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

  // Feature-detect Chromium SVG backdrop-filter refraction support (exact React Bits check)
  const ua = navigator.userAgent;
  const isSafari = /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg\//.test(ua);
  const isFirefox = /Firefox\//.test(ua);
  let supportsSvgBackdrop = false;
  if (!isSafari && !isFirefox) {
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

    const updateLensMap = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(20, Math.round(rect.width));
      const h = Math.max(20, Math.round(rect.height));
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

    updateLensMap();
    const ro = new ResizeObserver(updateLensMap);
    ro.observe(el);
  });
}

/* ==========================================================================
   2. Procedural Topographic Isoline Background (Organic Multi-Octave Contours)
   ========================================================================== */
function initTopographicBackground() {
  const canvas = document.getElementById('topo-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function hash2D(ix, iy) {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function valueNoise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);

    const a = hash2D(ix, iy);
    const b = hash2D(ix + 1, iy);
    const c = hash2D(ix, iy + 1);
    const d = hash2D(ix + 1, iy + 1);

    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function elevationField(x, y) {
    const s = 0.0034;
    let nx = x * s;
    let ny = y * s;
    let val = 0;
    let amp = 0.56;
    for (let oct = 0; oct < 3; oct++) {
      val += (valueNoise(nx + oct * 17.3, ny - oct * 11.9) * 2 - 1) * amp;
      nx *= 2.05;
      ny *= 2.05;
      amp *= 0.45;
    }
    return val;
  }

  function drawContours() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cell = 14;
    const cols = Math.ceil(w / cell) + 1;
    const rows = Math.ceil(h / cell) + 1;
    const grid = new Float32Array(cols * rows);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        grid[r * cols + c] = elevationField(c * cell, r * cell);
      }
    }

    const levels = [-0.72, -0.56, -0.4, -0.24, -0.08, 0.08, 0.24, 0.4, 0.56, 0.72];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    levels.forEach((iso, idx) => {
      ctx.beginPath();
      ctx.strokeStyle =
        idx % 3 === 0 ? 'rgba(148, 163, 184, 0.115)' : 'rgba(120, 140, 175, 0.078)';
      ctx.lineWidth = idx % 3 === 0 ? 1.2 : 0.95;

      for (let r = 0; r < rows - 1; r++) {
        const y0 = r * cell;
        const y1 = (r + 1) * cell;
        for (let c = 0; c < cols - 1; c++) {
          const x0 = c * cell;
          const x1 = (c + 1) * cell;

          const tl = grid[r * cols + c];
          const tr = grid[r * cols + c + 1];
          const br = grid[(r + 1) * cols + c + 1];
          const bl = grid[(r + 1) * cols + c];

          let mask = 0;
          if (tl >= iso) mask |= 8;
          if (tr >= iso) mask |= 4;
          if (br >= iso) mask |= 2;
          if (bl >= iso) mask |= 1;
          if (mask === 0 || mask === 15) continue;

          const interp = (v1, v2) => {
            const denom = v2 - v1;
            return Math.abs(denom) < 1e-5 ? 0.5 : (iso - v1) / denom;
          };

          const top = [x0 + interp(tl, tr) * cell, y0];
          const right = [x1, y0 + interp(tr, br) * cell];
          const bottom = [x0 + interp(bl, br) * cell, y1];
          const left = [x0, y0 + interp(tl, bl) * cell];

          const seg = (pA, pB) => {
            ctx.moveTo(pA[0], pA[1]);
            ctx.lineTo(pB[0], pB[1]);
          };

          switch (mask) {
            case 1:
            case 14:
              seg(left, bottom);
              break;
            case 2:
            case 13:
              seg(bottom, right);
              break;
            case 3:
            case 12:
              seg(left, right);
              break;
            case 4:
            case 11:
              seg(top, right);
              break;
            case 5:
              seg(left, top);
              seg(bottom, right);
              break;
            case 6:
            case 9:
              seg(top, bottom);
              break;
            case 7:
            case 8:
              seg(left, top);
              break;
            case 10:
              seg(top, right);
              seg(left, bottom);
              break;
          }
        }
      }
      ctx.stroke();
    });
  }

  drawContours();
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(drawContours, 160);
  });
}

/* ==========================================================================
   3. Web Audio API Ambient Pad + Tactile UI Sound Effects
   ========================================================================== */
function createSoundController() {
  let audioCtx = null;
  let isMuted = true;
  let masterGain = null;

  function ensureContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.0;
      masterGain.connect(audioCtx.destination);

      const freqs = [174.61, 220.0, 261.63, 329.63];
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.connect(masterGain);

      freqs.forEach((f, idx) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        osc.detune.value = (idx - 1.5) * 4;
        g.gain.value = 0.14;
        osc.connect(g);
        g.connect(filter);
        osc.start();
      });
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playFx(kind) {
    if (isMuted || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.connect(g);
    g.connect(audioCtx.destination);

    if (kind === 'grab') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.07);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.085);
    } else if (kind === 'release') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(170, now + 0.11);
      g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.125);
    } else if (kind === 'flip' || kind === 'tab') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.09);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  }

  function toggle() {
    const ctx = ensureContext();
    if (!ctx) return false;
    isMuted = !isMuted;
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(isMuted ? 0.0 : 0.42, now, 0.25);
    if (!isMuted) playFx('tab');
    return !isMuted;
  }

  return { toggle, playFx, getContext: ensureContext };
}

/* ==========================================================================
   4. Interactive Playable Spotify Coding Playlist Widget ("CodingTime")
   ========================================================================== */
function initCodingMusicPlayer() {
  const playBtn = document.getElementById('sp-play-btn');
  const prevBtn = document.getElementById('sp-prev-btn');
  const nextBtn = document.getElementById('sp-next-btn');
  const iconPlay = document.getElementById('sp-icon-play');
  const iconPause = document.getElementById('sp-icon-pause');
  const progressCircle = document.getElementById('sp-progress-circle');
  const trackRows = Array.from(document.querySelectorAll('.spotify-track'));

  if (!playBtn || !trackRows.length) return;

  // 3 Melodic Chill Lo-Fi Coding Progression Tracks (playable instantly with zero ads/login!)
  const TRACKS = [
    {
      durationSec: 297, // 04:57
      tempoMs: 460,
      chords: [
        [261.63, 329.63, 392.0, 493.88], // Cmaj7
        [220.0, 261.63, 329.63, 392.0],  // Am7
        [174.61, 220.0, 261.63, 349.23], // Fmaj7
        [196.0, 246.94, 293.66, 392.0]   // G6
      ]
    },
    {
      durationSec: 295, // 04:55
      tempoMs: 500,
      chords: [
        [293.66, 349.23, 440.0, 523.25], // Dm7
        [196.0, 246.94, 329.63, 392.0],  // G13
        [261.63, 329.63, 392.0, 493.88], // Cmaj7
        [220.0, 277.18, 329.63, 415.3]   // A7
      ]
    },
    {
      durationSec: 275, // 04:35
      tempoMs: 540,
      chords: [
        [233.08, 293.66, 349.23, 440.0], // Bbmaj7
        [196.0, 233.08, 293.66, 349.23], // Gm7
        [155.56, 196.0, 233.08, 293.66], // Ebmaj7
        [174.61, 220.0, 261.63, 349.23]  // F7
      ]
    }
  ];

  let activeIdx = 0;
  let isPlaying = false;
  let elapsedSec = 18; // Starts with partial circular progress ring just like 313fae6e.jpg!
  let audioCtx = null;
  let stepTimer = null;
  let stepCount = 0;
  let rafId = 0;
  let lastTick = 0;

  const CIRCUMFERENCE = 2 * Math.PI * 19; // r = 19 -> ~119.38

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function updateUI() {
    if (iconPlay && iconPause) {
      iconPlay.style.display = isPlaying ? 'none' : 'block';
      iconPause.style.display = isPlaying ? 'block' : 'none';
    }
    playBtn.setAttribute('aria-label', isPlaying ? 'Pause coding playlist' : 'Play coding playlist');

    const total = TRACKS[activeIdx].durationSec;
    const frac = Math.min(1, Math.max(0.06, elapsedSec / total));
    if (progressCircle) {
      progressCircle.style.strokeDasharray = `${CIRCUMFERENCE}`;
      progressCircle.style.strokeDashoffset = `${CIRCUMFERENCE * (1 - frac)}`;
    }

    trackRows.forEach((row, idx) => {
      const active = idx === activeIdx;
      row.classList.toggle('is-active', active);
      const idxCell = row.querySelector('.spotify-track__idx');
      const durCell = row.querySelector('.spotify-track__dur');
      if (idxCell) {
        idxCell.textContent = active && isPlaying ? '❚❚' : String(idx + 1);
      }
      if (durCell) {
        durCell.textContent = active
          ? formatTime(total - elapsedSec)
          : formatTime(TRACKS[idx].durationSec);
      }
    });
  }

  function playLoFiStep() {
    if (!isPlaying) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const track = TRACKS[activeIdx];
    const now = audioCtx.currentTime;
    const beatInBar = stepCount % 8;
    const chord = track.chords[Math.floor(stepCount / 8) % track.chords.length];

    // Warm Rhodes electric piano chord on beat 0 & gentle arpeggio notes
    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6) {
      const notes = beatInBar === 0 ? chord : [chord[(stepCount * 3) % chord.length] * 2];
      notes.forEach((freq, nIdx) => {
        const osc = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const gain = audioCtx.createGain();
        osc.type = nIdx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(980, now);

        const peak = beatInBar === 0 ? 0.045 : 0.024;
        const decay = beatInBar === 0 ? 1.45 : 0.55;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + decay);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + decay + 0.05);
      });
    }

    // Soft lo-fi sub kick on beat 0 & 4
    if (beatInBar === 0 || beatInBar === 4) {
      const kick = audioCtx.createOscillator();
      const kGain = audioCtx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(115, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      kGain.gain.setValueAtTime(0.085, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      kick.connect(kGain);
      kGain.connect(audioCtx.destination);
      kick.start(now);
      kick.stop(now + 0.17);
    }

    // Gentle brushed snare/hat tick on beat 2 & 6
    if (beatInBar === 2 || beatInBar === 6) {
      const hat = audioCtx.createOscillator();
      const hFilter = audioCtx.createBiquadFilter();
      const hGain = audioCtx.createGain();
      hat.type = 'square';
      hat.frequency.setValueAtTime(620, now);
      hFilter.type = 'highpass';
      hFilter.frequency.setValueAtTime(1800, now);
      hGain.gain.setValueAtTime(0.012, now);
      hGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.055);
      hat.connect(hFilter);
      hFilter.connect(hGain);
      hGain.connect(audioCtx.destination);
      hat.start(now);
      hat.stop(now + 0.06);
    }

    stepCount++;
    stepTimer = setTimeout(playLoFiStep, track.tempoMs);
  }

  function tickProgress(now) {
    if (!isPlaying) return;
    const dt = (now - lastTick) / 1000;
    lastTick = now;
    elapsedSec += dt;
    if (elapsedSec >= TRACKS[activeIdx].durationSec) {
      activeIdx = (activeIdx + 1) % TRACKS.length;
      elapsedSec = 0;
      stepCount = 0;
    }
    updateUI();
    rafId = requestAnimationFrame(tickProgress);
  }

  function startPlayback() {
    if (isPlaying) return;
    isPlaying = true;
    clearTimeout(stepTimer);
    playLoFiStep();
    lastTick = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tickProgress);
    updateUI();
  }

  function pausePlayback() {
    isPlaying = false;
    clearTimeout(stepTimer);
    cancelAnimationFrame(rafId);
    updateUI();
  }

  playBtn.addEventListener('click', () => {
    if (isPlaying) pausePlayback();
    else startPlayback();
  });

  prevBtn?.addEventListener('click', () => {
    activeIdx = (activeIdx - 1 + TRACKS.length) % TRACKS.length;
    elapsedSec = 0;
    stepCount = 0;
    if (isPlaying) {
      clearTimeout(stepTimer);
      playLoFiStep();
    }
    updateUI();
  });

  nextBtn?.addEventListener('click', () => {
    activeIdx = (activeIdx + 1) % TRACKS.length;
    elapsedSec = 0;
    stepCount = 0;
    if (isPlaying) {
      clearTimeout(stepTimer);
      playLoFiStep();
    }
    updateUI();
  });

  trackRows.forEach((row, idx) => {
    row.addEventListener('click', () => {
      if (activeIdx === idx && isPlaying) {
        pausePlayback();
      } else {
        activeIdx = idx;
        elapsedSec = 0;
        stepCount = 0;
        if (isPlaying) {
          clearTimeout(stepTimer);
          playLoFiStep();
          updateUI();
        } else {
          startPlayback();
        }
      }
    });
  });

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
  erp: {
    title: 'ERP Ngoc Hien Pearl Phu Quoc',
    date: 'Jun 2025',
    image: 'assets/img/erpngochien.png',
    tags: ['PHP', 'SQL', 'Real-Time Analytics', 'Modular ERP'],
    repoLabel: 'View on GitHub',
    repoUrl: 'https://github.com/pthanh1601/NGOCHIENNEW',
    summary:
      'Developed a comprehensive, data-driven ERP solution designed to streamline operations for retail and manufacturing businesses. The system centralizes management across multiple departments, providing real-time visibility into business health.',
    features: [
      'Interactive Analytics Dashboard: Engineered a real-time tracking interface for key performance indicators (KPIs) including monthly revenue, order volume, and daily invoice counts.',
      'Multi-Branch Proposals & Finance: Enabled multi-branch enterprises to maintain granular oversight of financial progress and cash flow across all locations.',
      'Modular Architecture: Integrated specialized modules for CRM, Accounting, Manufacturing (Crafting), Human Resources, and Warehouse Management within a unified ecosystem.',
      'Backend Optimization: Refined SQL database queries to handle complex multi-criteria filtering and ensure high-precision data summation for financial reporting.'
    ]
  },
  wallet: {
    title: 'AI-Powered Wallet App',
    date: 'Jan 2026',
    image: 'assets/img/wallet app.png',
    tags: ['React', 'Node.js', 'PostgreSQL (Neon)', 'Gemini AI + RAG', 'Clerk'],
    repoLabel: 'View on GitHub',
    repoUrl: 'https://github.com/pthanh1601/wallet-app',
    summary:
      'Developed a smart, AI-powered personal finance management application designed to help users track income, expenses, and gain actionable insights into their financial health with biometric authentication and Generative AI.',
    features: [
      'AI-Driven Financial Assistant: Integrated Google Gemini API with RAG (Retrieval-Augmented Generation) to analyze real-time transaction data and chat naturally for spending insights.',
      'Interactive Visualization & Reporting: Engineered dashboards featuring interactive Pie Charts for category breakdowns and a Calendar view for daily transaction tracking.',
      'Robust Security Ecosystem: Implemented Clerk identity management and Expo Local Authentication for biometric access (FaceID / TouchID).',
      'Full-Stack Optimization: Built a scalable RESTful API using Node.js and Serverless PostgreSQL supporting i18n and real-time data sync.'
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
      'Full-stack music streaming and community web application built with React and Python Django, featuring AI-generated smart playlists, 2FA security, and real-time peer-to-peer chat.',
    features: [
      'Robust User Authentication: Implemented secure OAuth2 social logins (Google & Facebook) paired with Two-Factor Authentication (2FA) via Google Authenticator.',
      'Dynamic Playlist Management: Engineered a personalized CRUD system allowing users to create, update, and manage playlists integrated with Spotify APIs.',
      'AI-Powered Playlist Generation: Leveraged behavioral analysis to automatically generate smart playlists tailored to individual musical tastes.',
      'Real-Time Peer-to-Peer Messaging: Built an instant messaging module enabling listeners to chat directly inside the platform.',
      'High-Performance Responsive UI: Delivered a fluid component-based React interface across desktop and mobile devices.'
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
      'Medical computer-vision model built in Python utilizing a Feature Pyramid Network (FPN) architecture trained on endoscopic datasets to detect and segment polyp regions.',
    features: [
      'End-to-End Python Pipeline: Data preprocessing, augmentation, mask loading, and training workflow implemented in Python on Kaggle.',
      'Feature Pyramid Network (FPN): Multi-scale feature extraction to localize polyp regions across varying sizes.',
      'Visual Mask Evaluation: Side-by-side ground truth vs. predicted segmentation comparison for iterative model refinement.'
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
      'Comprehensive retail management software built in Java to help clothing store owners streamline daily sales, inventory, staffing, and revenue analytics.',
    features: [
      'Product & Inventory Control: Categorized catalog management with size/variant stock tracking.',
      'POS & Invoice Generation: Fast billing workflow with printable invoice history.',
      'Employee & Role Management: Staff account permissions and shift oversight.',
      'Revenue Statistics: Visual financial summaries to monitor store performance.'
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
      'Enterprise Human Resource Management software built with Java featuring employee records, attendance tracking, automated payroll calculation, and flexible permission controls.',
    features: [
      'Employee Lifecycle Records: Centralized departmental, contract, and profile management.',
      'Attendance & Automated Payroll: Calculates monthly salaries accurately from attendance logs and allowances.',
      'Extensible RBAC Permissions: Granular role-based access settings engineered for easy future module expansion.'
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
      'Clean, responsive cosmetics e-commerce storefront built from scratch with HTML, CSS, and vanilla JavaScript featuring persistent cart management and checkout flows.',
    features: [
      'Product Discovery & Filtering: Dynamic catalog rendering and detailed product quick-views.',
      'Persistent Shopping Cart: Add, update quantities, and checkout backed by structured LocalStorage state.',
      'Responsive Storefront UI: Smooth layout tailored for both desktop and mobile shoppers.'
    ]
  }
};

function initProjectModal() {
  const dialog = document.getElementById('project-dialog');
  if (!dialog) return;

  const titleEl = document.getElementById('dialog-title');
  const dateEl = document.getElementById('dialog-date');
  const imgEl = document.getElementById('dialog-img');
  const tagsEl = document.getElementById('dialog-tags');
  const descEl = document.getElementById('dialog-desc');
  const listEl = document.getElementById('dialog-features');
  const repoEl = document.getElementById('dialog-repo');
  const closeBtn = document.getElementById('dialog-close');

  document.querySelectorAll('[data-project-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-project-id');
      const data = PROJECTS_DATA[id];
      if (!data) return;

      titleEl.textContent = data.title;
      dateEl.textContent = data.date;
      imgEl.src = data.image;
      imgEl.alt = `${data.title} preview screenshot`;
      descEl.textContent = data.summary;
      repoEl.href = data.repoUrl;
      repoEl.querySelector('span').textContent = data.repoLabel;

      tagsEl.replaceChildren(
        ...data.tags.map((tag) => {
          const span = document.createElement('span');
          span.className = 'tech-pill';
          span.textContent = tag;
          return span;
        })
      );

      listEl.replaceChildren(
        ...data.features.map((feat) => {
          const li = document.createElement('li');
          li.textContent = feat;
          return li;
        })
      );

      dialog.showModal();
    });
  });

  closeBtn?.addEventListener('click', () => dialog.close());

  dialog.addEventListener('click', (e) => {
    const rect = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!inside) dialog.close();
  });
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
   Boot Everything on DOM Ready
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  initLiquidGlassSurfaces();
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

  soundBtn?.addEventListener('click', () => {
    const active = sound.toggle();
    soundBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    soundBtn.setAttribute('aria-label', active ? 'Mute ambient sound' : 'Enable ambient sound');
    if (iconMuted && iconActive) {
      iconMuted.style.display = active ? 'none' : 'block';
      iconActive.style.display = active ? 'block' : 'none';
    }
  });

  initShowcaseTabsAndFolders((fx) => sound.playFx(fx));

  initLanyard3D({
    canvas: document.getElementById('lanyard-canvas'),
    hintEl: document.getElementById('lanyard-hint'),
    onInteractSound: (fx) => sound.playFx(fx)
  });
});
