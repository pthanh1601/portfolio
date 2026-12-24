import * as THREE from 'three';

/**
 * 1:1 Vanilla Three.js Port of the Official React Bits Lanyard Engine (used by alfari.my.id)
 * - Exact 960Hz sub-stepped XPBD elastic strap, rigid-body inertia, torsion twist & unwind solver
 * - Exact 3D beveled card with punch-hole, Torus metal hook ring, eyelet, and beveled silver clamp
 * - Exact procedural woven strap normal map, micro-grain card normal map, and 8-panel PMREM studio HDRI
 * - Custom 2K Editorial Portrait Front Poster + Vintage Scannable-QR Back Poster for Trinh Phu Thanh
 */

const CARD_WIDTH = 1.6;
const CARD_HEIGHT = 2.25;
const THICKNESS = 0.018;
const BEVEL = 0.007;
const JOINTS = 4;
const NODE_WEIGHT = 1 / 0.05;
const MAX_STEP = 1 / 960;
const ITERATIONS = 2;
const SAMPLES = 72;
const FOV = 24;
const STRAP_WIDTH = 0.36;
const RING_RADIUS = 0.095;
const RING_TUBE = 0.0135;
const EYELET_RADIUS = 0.036;
const CLAMP_BODY = 0.15;
const FACE_WIDTH = 1600; // Ultra-sharp 2K Retina card face resolution!

const BAND_COLUMNS = [0, 0.07, 0.93, 1];
const BAND_BEND = [-0.95, -0.28, 0.28, 0.95];
const FLIP_SPIN = 9;

// Genuine ISO/IEC 18004 Scannable QR Code (29x29, Version 3-L) -> https://github.com/pthanh1601
const GITHUB_QR_ROWS = [
  '11111110001000100011001111111',
  '10000010010001000101001000001',
  '10111010100100010000101011101',
  '10111010010011001010001011101',
  '10111010010011001111001011101',
  '10000010001110111011001000001',
  '11111110101010101010101111111',
  '00000000100100010101100000000',
  '11101111100010001100011000100',
  '00011100110111011000101001001',
  '00100011101110111010111010111',
  '10011001011011101101000110010',
  '10101011001100110110011001011',
  '01000001001100010110111001001'.replace('0001', '0011'),
  '00010111011001000010001011011',
  '00111001000100010110111001010',
  '11011011000010001111101101011',
  '00101001100111011110011001101',
  '10000010110110111100010110011',
  '01011001100011101101111111010',
  '10110011010100110111111110000',
  '00000000010100110111100010111',
  '11111110101001000011101011011',
  '10000010110100010100100011000',
  '10111010111010001110111110010',
  '10111010011111011110100110100',
  '10111010100110111011000111001',
  '10000010111011101111110010010',
  '11111110100100111011110110011'
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (a, b, t) => a + (b - a) * t;

const seeded = (start) => {
  let state = start >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const traceRoundedRect = (path, x, y, width, height, radius) => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const k = r * 0.4477;
  path.moveTo(x + r, y);
  path.lineTo(x + width - r, y);
  path.bezierCurveTo(x + width - k, y, x + width, y + k, x + width, y + r);
  path.lineTo(x + width, y + height - r);
  path.bezierCurveTo(x + width, y + height - k, x + width - k, y + height, x + width - r, y + height);
  path.lineTo(x + r, y + height);
  path.bezierCurveTo(x + k, y + height, x, y + height - k, x, y + height - r);
  path.lineTo(x, y + r);
  path.bezierCurveTo(x, y + k, x + k, y, x + r, y);
};

function roundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fillTornRect(ctx, x, y, w, h, roughness = 4.5, seed = 1) {
  ctx.beginPath();
  const step = 14;
  let s = seed;
  const jitter = () => {
    s = (s * 16807) % 2147483647;
    return (s / 2147483647 - 0.5) * roughness * 2;
  };
  ctx.moveTo(x, y);
  for (let px = x + step; px < x + w; px += step) ctx.lineTo(px, y + jitter());
  ctx.lineTo(x + w, y);
  for (let py = y + step; py < y + h; py += step) ctx.lineTo(x + w + jitter(), py);
  ctx.lineTo(x + w, y + h);
  for (let px = x + w - step; px > x; px -= step) ctx.lineTo(px, y + h + jitter());
  ctx.lineTo(x, y + h);
  for (let py = y + h - step; py > y; py -= step) ctx.lineTo(x + jitter(), py);
  ctx.closePath();
  ctx.fill();
}

/* ==========================================================================
   Card Artwork Builders (2K Front Portrait Poster + Back Vintage QR Poster)
   ========================================================================== */
function createSharpPortraitCutout(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.drawImage(img, 0, 0, w, h);

  let minX = 0;
  let minY = 0;
  let maxX = w - 1;
  let maxY = h - 1;

  try {
    const imgData = octx.getImageData(0, 0, w, h);
    const src = new Uint8ClampedArray(imgData.data);
    const d = imgData.data;

    let foundMinX = w;
    let foundMinY = h;
    let foundMaxX = 0;
    let foundMaxY = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const alpha = src[i + 3];
        if (alpha > 160) {
          if (x < foundMinX) foundMinX = x;
          if (x > foundMaxX) foundMaxX = x;
          if (y < foundMinY) foundMinY = y;
          if (y > foundMaxY) foundMaxY = y;
        }
      }
    }

    const keyed = new Uint8ClampedArray(d);
    const amount = 0.28;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        if (keyed[i + 3] < 40) continue;
        for (let c = 0; c < 3; c++) {
          const center = keyed[i + c];
          const neighbors =
            (keyed[((y - 1) * w + x) * 4 + c] +
              keyed[((y + 1) * w + x) * 4 + c] +
              keyed[(y * w + (x - 1)) * 4 + c] +
              keyed[(y * w + (x + 1)) * 4 + c]) *
            0.25;
          const val = center + (center - neighbors) * amount;
          d[i + c] = Math.round(Math.min(255, Math.max(0, val)));
        }
      }
    }

    octx.putImageData(imgData, 0, 0);

    if (foundMaxX > foundMinX && foundMaxY > foundMinY) {
      minX = Math.max(0, foundMinX - 6);
      minY = Math.max(0, foundMinY - 6);
      maxX = Math.min(w - 1, foundMaxX + 6);
      maxY = Math.min(h - 1, foundMaxY);
    }
  } catch (_) {}

  return {
    canvas: off,
    sx: minX,
    sy: minY,
    sw: Math.max(1, maxX - minX + 1),
    sh: Math.max(1, maxY - minY + 1)
  };
}

function draw3DMetallicRing(ctx, cx, cy, rx, ry, rot, tubeW) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  ctx.beginPath();
  ctx.ellipse(6, 14, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.lineWidth = tubeW + 10;
  ctx.stroke();

  const bodyGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
  bodyGrad.addColorStop(0, '#e2e8f0');
  bodyGrad.addColorStop(0.2, '#475569');
  bodyGrad.addColorStop(0.45, '#090d16');
  bodyGrad.addColorStop(0.72, '#94a3b8');
  bodyGrad.addColorStop(1, '#1e293b');
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = bodyGrad;
  ctx.lineWidth = tubeW;
  ctx.stroke();

  const midGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
  midGrad.addColorStop(0, '#ffffff');
  midGrad.addColorStop(0.28, '#cbd5e1');
  midGrad.addColorStop(0.55, '#1e293b');
  midGrad.addColorStop(0.82, '#f1f5f9');
  midGrad.addColorStop(1, '#334155');
  ctx.beginPath();
  ctx.ellipse(-2, -3, rx - 2, ry - 2, 0, 0, Math.PI * 2);
  ctx.strokeStyle = midGrad;
  ctx.lineWidth = tubeW * 0.48;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(-4, -5, rx - 4, ry - 4, 0, -0.4, Math.PI * 0.85);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = tubeW * 0.16;
  ctx.stroke();
  ctx.restore();
}

function drawFrontInnerArtwork(ctx, portraitImg, sguLogoImg, oceanImg) {
  const LW = 1024;
  const LH = 1440;

  const paperGrad = ctx.createLinearGradient(0, 0, LW, LH * 0.8);
  paperGrad.addColorStop(0, '#ebe5d5');
  paperGrad.addColorStop(0.55, '#e4decb');
  paperGrad.addColorStop(1, '#dad2be');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, LW, LH);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.025)';
  for (let i = 0; i < 4000; i++) {
    ctx.fillRect((i * 173) % LW, (i * 293) % 1120, 1.6, 1.6);
  }

  const inkNavy = '#111a2e';

  // Exact Alfari bold dark wireframe frames with corner nodes:
  // 1) Standalone DEVELOPER frame + L-connector into FULL-STACK badge (no line cutting through text!)
  // 2) Standalone SOFTWARE ENGINEER vertical frame below it with its own 4 corner dots!
  ctx.strokeStyle = inkNavy;
  ctx.lineWidth = 3.2;
  ctx.strokeRect(56, 146, LW - 112, 206); // DEVELOPER box (56..968, 146..352)

  // L-shaped connector from FULL-STACK badge to top of DEVELOPER frame
  ctx.beginPath();
  ctx.moveTo(312, 94);
  ctx.lineTo(446, 94);
  ctx.lineTo(446, 146);
  ctx.stroke();

  // Standalone vertical SOFTWARE ENGINEER wireframe box (748..962, 406..1084)
  ctx.strokeRect(748, 406, 214, 678);

  const drawNode = (nx, ny, r = 9.5) => {
    ctx.beginPath();
    ctx.arc(nx, ny, r, 0, Math.PI * 2);
    ctx.fillStyle = inkNavy;
    ctx.fill();
  };
  [
    [56, 146, 9.5], [446, 146, 7], [LW - 56, 146, 9.5],
    [56, 352, 9.5], [LW - 56, 352, 9.5],
    [748, 406, 9.5], [962, 406, 9.5],
    [748, 1084, 9.5], [962, 1084, 9.5]
  ].forEach(([nx, ny, r]) => drawNode(nx, ny, r));

  ctx.fillStyle = inkNavy;
  ctx.fillRect(88, 66, 224, 54);
  ctx.fillStyle = '#ebe5d5';
  ctx.font = '800 29px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL-STACK', 200, 94);

  const crestX = 724;
  const crestY = 95;
  ctx.save();
  if (sguLogoImg) {
    const logoSize = 72;
    ctx.drawImage(sguLogoImg, crestX - logoSize / 2, crestY - logoSize / 2, logoSize, logoSize);
  } else {
    ctx.beginPath();
    ctx.arc(crestX, crestY, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#1d4ed8';
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#eab308';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(crestX, crestY, 23, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();

    ctx.fillStyle = '#1e3a8a';
    ctx.font = '900 18px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SGU', crestX, crestY + 1);
  }
  ctx.restore();

  ctx.fillStyle = inkNavy;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SAIGON', 772, 74);
  ctx.fillText('UNIVERSITY', 772, 96);
  ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#1e293b';
  ctx.fillText('SOFTWARE ENG.', 772, 118);

  ctx.save();
  ctx.font = '900 178px Impact, "Arial Black", "Plus Jakarta Sans", sans-serif';
  const devBaseW = ctx.measureText('DEVELOPER').width || 760;
  // Align DEVELOPER flush from left edge of ocean box (x=108) to right edge of SOFTWARE ENGINEER (x=916 -> 808px)
  const devScaleX = 808 / devBaseW;
  ctx.translate(512, 255);
  ctx.scale(devScaleX, 1.18);
  ctx.fillStyle = inkNavy;
  ctx.strokeStyle = inkNavy;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('DEVELOPER', 0, 0);
  ctx.fillText('DEVELOPER', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(294, 248);
  ctx.rotate(-0.24);
  roundedRectPath(ctx, -62, -31, 124, 62, 8);
  ctx.fillStyle = '#090d16';
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = '#ebe5d5';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 800 21px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Original', 0, -9);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  for (let s = -34; s <= 34; s += 15) {
    ctx.beginPath();
    ctx.moveTo(s - 7, 21);
    ctx.lineTo(s + 7, 6);
    ctx.stroke();
  }
  ctx.restore();

  const waveX = 108;
  const waveY = 406;
  const waveW = 548;
  const waveH = 674;

  ctx.save();
  ctx.beginPath();
  ctx.rect(waveX, waveY, waveW, waveH);
  ctx.clip();

  if (oceanImg) {
    const imgAspect = oceanImg.naturalWidth / Math.max(1, oceanImg.naturalHeight);
    const boxAspect = waveW / waveH;
    let dw = waveW;
    let dh = waveH;
    let dx = waveX;
    let dy = waveY;
    if (imgAspect > boxAspect) {
      dw = waveH * imgAspect;
      dx = waveX - (dw - waveW) * 0.5;
    } else {
      dh = waveW / imgAspect;
      dy = waveY - (dh - waveH) * 0.5;
    }
    ctx.drawImage(oceanImg, dx, dy, dw, dh);
    // Subtle dark slate editorial glaze for depth & contrast
    const glaze = ctx.createLinearGradient(waveX, waveY, waveX, waveY + waveH);
    glaze.addColorStop(0, 'rgba(7, 16, 32, 0.14)');
    glaze.addColorStop(1, 'rgba(6, 12, 24, 0.28)');
    ctx.fillStyle = glaze;
    ctx.fillRect(waveX, waveY, waveW, waveH);
  } else {
    const seaGrad = ctx.createLinearGradient(waveX, waveY, waveX, waveY + waveH);
    seaGrad.addColorStop(0, '#071529');
    seaGrad.addColorStop(0.5, '#12325d');
    seaGrad.addColorStop(1, '#061122');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(waveX, waveY, waveW, waveH);
  }
  ctx.restore();

  ctx.strokeStyle = inkNavy;
  ctx.lineWidth = 3.2;
  ctx.strokeRect(waveX, waveY, waveW, waveH);

  ctx.save();
  ctx.translate(855, 745);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(0.76, 1.32);
  ctx.fillStyle = inkNavy;
  ctx.strokeStyle = inkNavy;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.font = '900 80px Impact, "Arial Black", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('SOFTWARE ENGINEER', 0, 0);
  ctx.fillText('SOFTWARE ENGINEER', 0, 0);
  ctx.restore();

  if (portraitImg) {
    const cut = createSharpPortraitCutout(portraitImg);
    const destTopY = 232;
    const destBottomY = 1110;
    const destH = destBottomY - destTopY;
    const aspect = cut.sw / cut.sh;
    const destW = destH * aspect;
    // Center portrait horizontally at exact card center (512px) like alfari.my.id
    const destX = 512 - destW * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 138, LW, 972);
    ctx.clip();

    ctx.shadowColor = 'rgba(5, 10, 22, 0.52)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 8;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(cut.canvas, cut.sx, cut.sy, cut.sw, cut.sh, destX, destTopY, destW, destH);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(476, 962);
  ctx.rotate(0.025);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 9;
  ctx.fillStyle = '#ebe5d5';
  ctx.fillRect(-266, -38, 532, 76);

  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.scale(0.83, 1.15);
  ctx.fillStyle = inkNavy;
  ctx.font = '900 49px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TRINH PHU THANH', 0, 2);
  ctx.restore();
  ctx.restore();

  // Clean Editorial Conference-Badge Footer (replaces metallic rings)
  const footerY = 1108;
  const footerH = LH - footerY;
  const footerGrad = ctx.createLinearGradient(0, footerY, LW, LH);
  footerGrad.addColorStop(0, '#0f182c');
  footerGrad.addColorStop(0.55, '#0b1222');
  footerGrad.addColorStop(1, '#060a14');
  ctx.fillStyle = footerGrad;
  ctx.fillRect(0, footerY, LW, footerH);

  // Subtle top accent hairline + blueprint corner tick marks
  ctx.fillStyle = 'rgba(96, 165, 250, 0.32)';
  ctx.fillRect(0, footerY, LW, 3);

  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1.5;
  for (let gx = 64; gx < LW; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, footerY);
    ctx.lineTo(gx, LH);
    ctx.stroke();
  }
  ctx.restore();

  // Left: Bold PORTFOLIO title + Developer Pass metadata
  ctx.save();
  ctx.translate(64, 1236);
  ctx.scale(0.78, 1.18);
  ctx.fillStyle = '#ebe5d5';
  ctx.font = '900 84px "Plus Jakarta Sans", Impact, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('PORTFOLIO', 0, 0);
  ctx.restore();

  ctx.fillStyle = '#93c5fd';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('PASS // SGU-SE-2026', 66, 1326);

  // Vertical divider
  ctx.fillStyle = 'rgba(235, 229, 213, 0.22)';
  ctx.fillRect(592, 1172, 2, 186);

  // Right: Editorial Pass Barcode + Motto
  const barWidths = [6, 3, 9, 4, 3, 7, 3, 5, 10, 3, 4, 8, 3, 6, 4, 9, 3, 5, 7, 3, 8, 4, 6];
  let bx = 634;
  ctx.fillStyle = 'rgba(235, 229, 213, 0.82)';
  barWidths.forEach((bw, idx) => {
    if (idx % 2 === 0) {
      ctx.fillRect(bx, 1176, bw, 82);
    }
    bx += bw + 5;
  });

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("Don't repeat yourself", 634, 1296);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.82)';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText('HO CHI MINH CITY · VN', 634, 1332);
}

function drawBackInnerArtwork(ctx, sguLogoImg, backOrnamentImg) {
  const LW = 1024;
  const LH = 1440;
  const cream = '#e7dfc9';
  const creamLight = '#efe9d8';
  const navy = '#101f33';

  const paperGrad = ctx.createLinearGradient(0, 0, LW, LH);
  paperGrad.addColorStop(0, '#ebe4d1');
  paperGrad.addColorStop(0.5, cream);
  paperGrad.addColorStop(1, '#dfd5bc');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, LW, LH);

  ctx.fillStyle = 'rgba(16, 31, 51, 0.028)';
  for (let i = 0; i < 4200; i++) {
    ctx.fillRect((i * 197) % LW, (i * 313) % LH, 1.8, 1.8);
  }
  // Subtle vintage compass / architectural spiderweb grid lines on the cream paper
  ctx.save();
  ctx.strokeStyle = 'rgba(16, 31, 51, 0.065)';
  ctx.lineWidth = 1.4;
  for (let r = 140; r <= 900; r += 110) {
    ctx.beginPath();
    ctx.arc(160, 720, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(160, 720);
    ctx.lineTo(160 + Math.cos(ang) * 1100, 720 + Math.sin(ang) * 1100);
    ctx.stroke();
  }
  ctx.restore();

  // Top-right dark navy diagonal corner block with 2 cream hazard bars (exact alfari.my.id)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(748, 0);
  ctx.lineTo(LW, 0);
  ctx.lineTo(LW, 184);
  ctx.lineTo(952, 148);
  ctx.lineTo(748, 22);
  ctx.closePath();
  ctx.fillStyle = navy;
  ctx.fill();

  ctx.fillStyle = creamLight;
  for (let k = 0; k < 2; k++) {
    const by = 18 + k * 42;
    ctx.beginPath();
    ctx.moveTo(886, by);
    ctx.lineTo(954, by + 32);
    ctx.lineTo(954, by + 52);
    ctx.lineTo(886, by + 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(216, 178);
  ctx.rotate(-0.19);
  ctx.shadowColor = 'rgba(10, 18, 32, 0.16)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = creamLight;
  fillTornRect(ctx, -162, -70, 324, 140, 3.5, 19);
  ctx.shadowColor = 'transparent';

  ctx.save();
  ctx.scale(0.84, 1.15);
  ctx.fillStyle = navy;
  ctx.font = '900 55px "Plus Jakarta Sans", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SCAN HERE', 0, -18);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(-140, 20, 280, 32);
  ctx.clip();
  ctx.fillStyle = navy;
  for (let sx = -170; sx < 170; sx += 54) {
    ctx.beginPath();
    ctx.moveTo(sx, 54);
    ctx.lineTo(sx + 28, 54);
    ctx.lineTo(sx + 46, 18);
    ctx.lineTo(sx + 18, 18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();

  const crestX = 648;
  const crestY = 160;
  ctx.save();
  if (sguLogoImg) {
    const logoSize = 98;
    ctx.drawImage(sguLogoImg, crestX - logoSize / 2, crestY - logoSize / 2, logoSize, logoSize);
  } else {
    ctx.beginPath();
    ctx.arc(crestX, crestY, 52, 0, Math.PI * 2);
    ctx.fillStyle = '#1d4ed8';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#eab308';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(crestX, crestY, 36, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();

    ctx.fillStyle = '#1e3a8a';
    ctx.font = '900 25px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SGU', crestX, crestY + 1);
  }
  ctx.restore();

  ctx.fillStyle = navy;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 31px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SAIGON', 714, 129);
  ctx.fillText('UNIVERSITY', 714, 161);
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#1e3a5f';
  ctx.fillText('SOFTWARE ENG.', 714, 191);

  const boxX = 126;
  const boxY = 304;
  const boxW = 634;
  const boxH = 808;
  ctx.fillStyle = navy;
  fillTornRect(ctx, boxX, boxY, boxW, boxH, 5.2, 43);

  ctx.save();
  ctx.beginPath();
  ctx.rect(boxX + 18, boxY + 135, 42, 420);
  ctx.clip();
  ctx.fillStyle = creamLight;
  for (let cy = boxY + 125; cy < boxY + 560; cy += 68) {
    ctx.beginPath();
    ctx.moveTo(boxX + 18, cy);
    ctx.lineTo(boxX + 60, cy + 24);
    ctx.lineTo(boxX + 60, cy + 54);
    ctx.lineTo(boxX + 18, cy + 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const qrCenterX = boxX + 340;
  ctx.fillStyle = creamLight;
  ctx.textAlign = 'center';
  ctx.font = '800 43px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CONNECT MY', qrCenterX, boxY + 102);

  ctx.font = '500 33px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SOCIALS', qrCenterX, boxY + 150);
  ctx.strokeStyle = creamLight;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(qrCenterX - 178, boxY + 140);
  ctx.lineTo(qrCenterX - 96, boxY + 140);
  ctx.moveTo(qrCenterX + 96, boxY + 140);
  ctx.lineTo(qrCenterX + 178, boxY + 140);
  ctx.stroke();

  const qrRows = GITHUB_QR_ROWS.length;
  const modSize = 15.6;
  const qrTotal = qrRows * modSize;
  const qrStartX = Math.round(qrCenterX - qrTotal / 2);
  const qrStartY = boxY + 210;

  ctx.fillStyle = creamLight;
  for (let r = 0; r < qrRows; r++) {
    const row = GITHUB_QR_ROWS[r];
    for (let c = 0; c < qrRows; c++) {
      if (row[c] === '1') {
        ctx.fillRect(
          qrStartX + c * modSize,
          qrStartY + r * modSize,
          modSize + 0.35,
          modSize + 0.35
        );
      }
    }
  }

  const stripX = 816;
  const stripY = 286;
  const stripW = 148;
  const stripH = 968;
  ctx.fillStyle = navy;
  fillTornRect(ctx, stripX, stripY, stripW, stripH, 4.2, 77);

  ctx.fillStyle = creamLight;
  for (let t = 0; t < 2; t++) {
    ctx.beginPath();
    const ty = stripY + 38 + t * 24;
    ctx.moveTo(stripX + 38, ty);
    ctx.lineTo(stripX + 110, ty + 24);
    ctx.lineTo(stripX + 110, ty + 36);
    ctx.lineTo(stripX + 38, ty + 12);
    ctx.closePath();
    ctx.fill();
  }

  ctx.save();
  ctx.translate(stripX + stripW / 2, stripY + 530);
  ctx.rotate(Math.PI / 2);
  ctx.scale(0.84, 1.16);
  ctx.fillStyle = creamLight;
  ctx.font = '900 50px "Plus Jakarta Sans", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOFTWARE ENGINEERING', 0, 0);
  ctx.restore();

  // Ornate Vintage Baroque Corner Filigree in Bottom-Left (drawn directly on cream paper like alfari.my.id)
  ctx.save();
  if (backOrnamentImg) {
    ctx.drawImage(backOrnamentImg, -4, 1020, 260, 424);
  }
  ctx.restore();

  const plateX = 188;
  const plateY = 1178;
  const plateW = 636;
  const plateH = 180;
  ctx.save();
  ctx.shadowColor = 'rgba(6, 12, 24, 0.28)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = creamLight;
  fillTornRect(ctx, plateX - 10, plateY - 10, plateW + 20, plateH + 20, 4.5, 91);
  ctx.restore();

  ctx.fillStyle = navy;
  fillTornRect(ctx, plateX, plateY, plateW, plateH, 4.6, 105);

  const plateCX = plateX + plateW / 2;
  ctx.fillStyle = creamLight;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(plateCX, plateY + 68);
  ctx.scale(0.88, 1.08);
  ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TRINH PHU THANH', 0, 0);
  ctx.restore();

  ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Full-Stack Developer', plateCX, plateY + 124);

  ctx.strokeStyle = 'rgba(239, 233, 216, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(plateCX - 250, plateY + 124);
  ctx.lineTo(plateCX - 142, plateY + 124);
  ctx.moveTo(plateCX + 142, plateY + 124);
  ctx.lineTo(plateCX + 250, plateY + 124);
  ctx.stroke();

  // Subtle vintage paper distress crackle & speckles across the whole back face (like alfari.my.id!)
  ctx.save();
  ctx.strokeStyle = 'rgba(239, 233, 216, 0.085)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 239 + 53) % LW);
    const sy = ((i * 389 + 97) % LH);
    const len = 45 + ((i * 73) % 115);
    const ang = ((i * 47) % 360) * (Math.PI / 180);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(
      sx + Math.cos(ang + 0.35) * len * 0.5,
      sy + Math.sin(ang + 0.35) * len * 0.5,
      sx + Math.cos(ang) * len,
      sy + Math.sin(ang) * len
    );
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(239, 233, 216, 0.11)';
  for (let i = 0; i < 950; i++) {
    const px = (i * 317 + 19) % LW;
    const py = (i * 541 + 43) % LH;
    ctx.fillRect(px, py, 1.8, 1.8);
  }
  ctx.restore();
}

/**
 * Paints a complete 2K Card Face (with sleek dark #24262d holder frame border + punch-hole collar!)
 */
function paintFramedCardFace(canvas, drawInnerFn) {
  const W = FACE_WIDTH;
  const H = Math.round((FACE_WIDTH * CARD_HEIGHT) / CARD_WIDTH); // 2250 px
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Sleek dark obsidian card holder frame (#23252c) matching bodyMesh edgeMaterial!
  ctx.fillStyle = '#23252c';
  ctx.fillRect(0, 0, W, H);

  const pad = 48;
  const innerW = W - pad * 2;
  const innerH = H - pad * 2;

  ctx.save();
  roundedRectPath(ctx, pad - 2, pad - 2, innerW + 4, innerH + 4, 42);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  roundedRectPath(ctx, pad, pad, innerW, innerH, 38);
  ctx.clip();
  ctx.translate(pad, pad);
  ctx.scale(innerW / 1024, innerH / 1440);
  drawInnerFn(ctx);
  ctx.restore();
}

/**
 * Paints the Strap Canvas in the exact aspect-preserving tile format of React Bits Lanyard
 */
function paintCustomStrap(canvas) {
  const across = 256;
  const along = 1120; // tileRatio = 4.375 -> 1 large crisp "(P) Phú Thành" centered on the visible strap!
  canvas.width = across;
  canvas.height = along;
  const ctx = canvas.getContext('2d');

  // Deep matte black woven base
  ctx.fillStyle = '#111216';
  ctx.fillRect(0, 0, across, along);

  // Subtle fabric weave lines & stitched side hems (exact React Bits styling)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let y = 0; y < along; y += 5) ctx.fillRect(0, y, across, 1.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
  for (let y = 0; y < along; y += 18) {
    ctx.fillRect(across * 0.075, y, 2.5, 10);
    ctx.fillRect(across * 0.925 - 2.5, y, 2.5, 10);
  }

  // Crisp bold "(P) Phú Thành" vertical print
  ctx.save();
  ctx.translate(across / 2, along * 0.52);
  ctx.rotate(Math.PI / 2);

  ctx.beginPath();
  ctx.arc(-205, 0, 42, 0, Math.PI * 2);
  ctx.lineWidth = 9.5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P', -205, 2);

  ctx.font = '800 66px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Phú Thành', -136, 3);
  ctx.restore();

  return along / across;
}

/* ==========================================================================
   Exact React Bits 3D Geometry, Normal Maps, Studio Environment & 960Hz Physics
   ========================================================================== */
const cardLayout = (cornerRadius = 0.28) => {
  const width = CARD_WIDTH;
  const height = CARD_HEIGHT;
  const radius = mix(0.03, Math.min(width, height) * 0.2, clamp(cornerRadius, 0, 1));
  const slot = { width: 0.34, height: 0.07, y: height / 2 - 0.13 };
  const ringY = height / 2 - 0.055;
  return { width, height, radius, slot, ringY, hangY: ringY + RING_RADIUS };
};

const buildCardGeometry = (layout) => {
  const { width, height, radius, slot } = layout;
  const outline = new THREE.Shape();
  traceRoundedRect(
    outline,
    -width / 2 + BEVEL,
    -height / 2 + BEVEL,
    width - BEVEL * 2,
    height - BEVEL * 2,
    Math.max(radius - BEVEL, 0.005)
  );
  const hole = new THREE.Path();
  traceRoundedRect(
    hole,
    -slot.width / 2 - BEVEL,
    slot.y - slot.height / 2 - BEVEL,
    slot.width + BEVEL * 2,
    slot.height + BEVEL * 2,
    slot.height / 2 + BEVEL
  );
  outline.holes.push(hole);
  const body = new THREE.ExtrudeGeometry(outline, {
    depth: THICKNESS,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 5,
    curveSegments: 24
  });
  body.translate(0, 0, -THICKNESS / 2);
  const face = new THREE.ShapeGeometry(outline, 24);
  const position = face.getAttribute('position');
  const uv = face.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (position.getX(i) + width / 2) / width, (position.getY(i) + height / 2) / height);
  }
  uv.needsUpdate = true;
  return { body, face };
};

const buildClampGeometry = (width) => {
  const shape = new THREE.Shape();
  const w = width * 1.16;
  traceRoundedRect(
    shape,
    -w / 2 + 0.014,
    -CLAMP_BODY / 2 + 0.014,
    w - 0.028,
    CLAMP_BODY - 0.028,
    0.024
  );
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 6,
    curveSegments: 10
  });
  geometry.translate(0, 0, -0.01);
  return geometry;
};

const buildBandGeometry = (count) => {
  const columns = BAND_COLUMNS.length;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * columns * 3), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * columns * 3), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * columns * 2), 2));
  const index = [];
  for (let i = 0; i < count - 1; i++) {
    for (let c = 0; c < columns - 1; c++) {
      const a = i * columns + c;
      index.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
    }
  }
  geometry.setIndex(index);
  return geometry;
};

// Exact 8-panel Studio PMREM Environment from React Bits Lanyard!
const buildEnvironment = (renderer) => {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0.035, 0.035, 0.04);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const materials = [];
  const panel = (intensity, position, scale, rotation = 0) => {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(intensity, intensity, intensity),
      side: THREE.DoubleSide
    });
    materials.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(scale[0], scale[1], 1);
    mesh.lookAt(0, 0, 0);
    mesh.rotateZ(rotation);
    envScene.add(mesh);
  };
  panel(2.6, [0, 4.5, 8], [9, 4]);
  panel(6, [-5.5, 0.5, 7], [0.9, 14]);
  panel(4, [5, -0.5, 8], [0.6, 14]);
  panel(3.5, [0, -1, 9], [24, 0.35], Math.PI / 3);
  panel(2.5, [1, 2.5, 9], [24, 0.2], Math.PI / 3);
  panel(1.4, [0, 6, -6], [12, 4]);
  panel(0.5, [0, -7, 1], [16, 6]);
  panel(0.9, [8, 0, -2], [4, 10]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  geometry.dispose();
  materials.forEach((m) => m.dispose());
  return target;
};

const buildGrainTexture = () => {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = seeded(7);
  const field = Float32Array.from({ length: size * size }, () => random());
  const height = (x, y) => {
    let sum = 0;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) sum += field[((y + j + size) % size) * size + ((x + i + size) % size)];
    }
    return (sum / 9) * 1.6;
  };
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = height((x - 1 + size) % size, y) - height((x + 1) % size, y);
      const ny = height(x, (y - 1 + size) % size) - height(x, (y + 1) % size);
      const length = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      image.data[i] = ((nx / length) * 0.5 + 0.5) * 255;
      image.data[i + 1] = ((ny / length) * 0.5 + 0.5) * 255;
      image.data[i + 2] = ((1 / length) * 0.5 + 0.5) * 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 7);
  return texture;
};

const buildWeaveTexture = () => {
  const size = 128;
  const threads = 8;
  const random = seeded(19);
  const fiber = Float32Array.from({ length: size * size }, () => random());
  const profile = (f) => Math.sqrt(Math.max(0, 1 - 4 * f * f));
  const height = (x, y) => {
    const px = ((x % size) + size) % size;
    const py = ((y % size) + size) % size;
    const u = (px / size) * threads;
    const v = (py / size) * threads;
    const cu = Math.floor(u);
    const cv = Math.floor(v);
    const fu = u - cu - 0.5;
    const fv = v - cv - 0.5;
    const lift = (cu + cv) % 2 === 0;
    const warp = profile(fu) * (0.55 + 0.45 * Math.cos(fv * Math.PI * (lift ? 1 : 0.6)));
    const weft = profile(fv) * (0.55 + 0.45 * Math.cos(fu * Math.PI * (lift ? 0.6 : 1)));
    return (lift ? Math.max(warp, weft * 0.7) : Math.max(weft, warp * 0.7)) + fiber[py * size + px] * 0.08;
  };
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (height(x - 1, y) - height(x + 1, y)) * 1.6;
      const ny = (height(x, y - 1) - height(x, y + 1)) * 1.6;
      const length = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      data[i] = ((nx / length) * 0.5 + 0.5) * 255;
      data[i + 1] = ((ny / length) * 0.5 + 0.5) * 255;
      data[i + 2] = ((1 / length) * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
};

/* ==========================================================================
   Exact 960Hz Sub-stepped XPBD Rope + Rigid-Body + Torsion Simulation
   ========================================================================== */
const createSimulation = () => {
  const vectors = () => Array.from({ length: JOINTS + 1 }, () => new THREE.Vector3());
  return {
    nodes: vectors(),
    previous: vectors(),
    velocities: vectors(),
    lengths: new Float64Array(JOINTS),
    impulses: new Float64Array(JOINTS),
    rest: 1,
    anchor: new THREE.Vector3(),
    body: {
      position: new THREE.Vector3(),
      previous: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      previousQuaternion: new THREE.Quaternion(),
      angular: new THREE.Vector3(),
      mass: 1,
      inverseInertia: new THREE.Vector3(1, 1, 1),
      hang: new THREE.Vector3()
    },
    grab: null,
    turn: 0,
    twist: 0,
    twistRaw: 0,
    calm: 0
  };
};

const scratch = {
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
  c: new THREE.Vector3(),
  d: new THREE.Vector3(),
  e: new THREE.Vector3(),
  f: new THREE.Vector3(),
  g: new THREE.Vector3(),
  pin: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  r: new THREE.Quaternion()
};

const applyInverseInertia = (body, vector, out) => {
  scratch.r.copy(body.quaternion).invert();
  out.copy(vector).applyQuaternion(scratch.r);
  out.set(out.x * body.inverseInertia.x, out.y * body.inverseInertia.y, out.z * body.inverseInertia.z);
  return out.applyQuaternion(body.quaternion);
};

const rotateBody = (q, w) => {
  const { x: qx, y: qy, z: qz, w: qw } = q;
  q.x += 0.5 * (w.x * qw + w.y * qz - w.z * qy);
  q.y += 0.5 * (w.y * qw + w.z * qx - w.x * qz);
  q.z += 0.5 * (w.z * qw + w.x * qy - w.y * qx);
  q.w += 0.5 * (-w.x * qx - w.y * qy - w.z * qz);
  q.normalize();
};

const bodyWeight = (body, r, normal) => {
  const rn = scratch.c.crossVectors(r, normal);
  return 1 / body.mass + rn.dot(applyInverseInertia(body, rn, scratch.d));
};

const pushBody = (body, r, impulse) => {
  body.position.addScaledVector(impulse, 1 / body.mass);
  rotateBody(body.quaternion, applyInverseInertia(body, scratch.e.crossVectors(r, impulse), scratch.f));
};

const solveSegment = (sim, i, h, physics) => {
  const { nodes, body } = sim;
  const a = nodes[i];
  const wa = i === 0 ? 0 : NODE_WEIGHT;
  const last = i === JOINTS - 1;
  const r = scratch.g;
  let b = nodes[i + 1];
  if (last) {
    r.copy(body.hang).applyQuaternion(body.quaternion);
    b = scratch.b.copy(body.position).add(r);
  }
  const delta = scratch.a.subVectors(b, a);
  const length = delta.length();
  const stretch = length - sim.rest;
  if (stretch <= 0 || length < 1e-9) return;
  const normal = delta.divideScalar(length);
  const wb = last ? bodyWeight(body, r, normal) : NODE_WEIGHT;
  const rate = (length - sim.lengths[i]) / h;
  const tension =
    physics.hold * Math.tanh((physics.stiffness * stretch) / physics.hold) +
    physics.spring * stretch +
    physics.bandDamping * Math.max(0, rate);
  const room = tension * h * h - sim.impulses[i];
  if (room <= 0) return;
  const lambda = Math.min(stretch / (wa + wb), room);
  sim.impulses[i] += lambda;
  if (wa) a.addScaledVector(normal, lambda * wa);
  if (last) pushBody(body, r, normal.multiplyScalar(-lambda));
  else b.addScaledVector(normal, -lambda * wb);
};

const solvePin = (body, grab, target) => {
  const r = scratch.g.copy(grab.local).applyQuaternion(body.quaternion);
  const delta = scratch.a.copy(target).sub(body.position).sub(r);
  const distance = delta.length();
  if (distance < 1e-9) return;
  const normal = delta.divideScalar(distance);
  const lambda = distance / bodyWeight(body, r, normal);
  pushBody(body, r, normal.multiplyScalar(lambda));
};

const placeHanging = (sim, layout, intro) => {
  const { nodes, previous, velocities, body, anchor } = sim;
  nodes[0].copy(anchor);
  for (let i = 1; i <= JOINTS; i++) {
    nodes[i].copy(nodes[i - 1]);
    if (intro) nodes[i].x += sim.rest;
    else nodes[i].y -= sim.rest;
  }
  body.quaternion.identity();
  if (intro) body.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  body.hang.set(0, layout.hangY, 0);
  const offset = scratch.a.copy(body.hang).applyQuaternion(body.quaternion);
  body.position.copy(nodes[JOINTS]).sub(offset);
  body.previous.copy(body.position);
  body.previousQuaternion.copy(body.quaternion);
  body.velocity.set(0, 0, 0);
  body.angular.set(0, 0, 0);
  for (let i = 0; i <= JOINTS; i++) {
    previous[i].copy(nodes[i]);
    velocities[i].set(0, 0, 0);
  }
  sim.lengths.fill(sim.rest);
  sim.turn = 0;
  sim.twist = 0;
  sim.twistRaw = 0;
  sim.calm = 0;
};

const configureSimulation = (sim, layout, length) => {
  sim.rest = length / JOINTS;
  const { width, height } = layout;
  const body = sim.body;
  const t = THICKNESS + BEVEL * 2;
  body.mass = 1;
  body.inverseInertia.set(
    12 / (height * height + t * t),
    12 / (width * width + t * t),
    12 / (width * width + height * height)
  );
  body.hang.set(0, layout.hangY, 0);
};

const stepSimulation = (sim, dt, physics, time) => {
  const steps = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-6));
  const h = dt / steps;
  const { nodes, previous, velocities, body } = sim;
  const windX = physics.breeze * (Math.sin(time * 0.53) * 0.7 + Math.sin(time * 1.31 + 1.7) * 0.3) * 3;
  const windZ = physics.breeze * Math.sin(time * 0.37 + 0.6) * 2;
  const grab = sim.grab;
  const pin = scratch.pin;
  const nodeDrag = Math.exp(-physics.nodeDrag * h);
  const linearDrag = Math.exp(-physics.linearDrag * h);
  const angularDrag = Math.exp(-physics.angularDrag * h);

  for (let s = 0; s < steps; s++) {
    for (let i = 1; i < JOINTS; i++) {
      const v = velocities[i];
      v.y -= physics.gravity * h;
      v.x += windX * h;
      v.z += windZ * h;
      previous[i].copy(nodes[i]);
      nodes[i].addScaledVector(v, h);
    }

    body.previous.copy(body.position);
    body.previousQuaternion.copy(body.quaternion);
    const q = body.quaternion;
    if (grab) {
      const turn = scratch.q.copy(grab.rotation).multiply(scratch.r.copy(q).invert());
      if (turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
      const torque = scratch.a.set(turn.x, turn.y, turn.z).multiplyScalar(2 * physics.grip);
      torque.addScaledVector(body.angular, -physics.gripDamping);
      body.angular.addScaledVector(applyInverseInertia(body, torque, scratch.b), h);
    }
    const up = scratch.a.set(0, 1, 0).applyQuaternion(q);
    const front = scratch.b.set(-up.x * up.z, -up.y * up.z, 1 - up.z * up.z);
    if (front.lengthSq() > 1e-3) {
      const facing = scratch.d.set(0, 0, 1).applyQuaternion(q);
      const raw = Math.atan2(scratch.e.crossVectors(front, facing).dot(up), front.dot(facing));
      let turned = raw - sim.twistRaw;
      if (turned > Math.PI) turned -= Math.PI * 2;
      else if (turned < -Math.PI) turned += Math.PI * 2;
      sim.twist += turned;
      sim.twistRaw = raw;
    }
    if (!grab) {
      const spin = body.angular.dot(up);
      body.angular.addScaledVector(
        up,
        (physics.twist * (sim.turn - sim.twist) - physics.twistDamping * spin) * h
      );
    }
    body.velocity.y -= physics.gravity * h;
    body.velocity.x += windX * 0.35 * h;
    body.velocity.z += windZ * 0.35 * h;
    body.position.addScaledVector(body.velocity, h);
    rotateBody(body.quaternion, scratch.f.copy(body.angular).multiplyScalar(h));

    sim.impulses.fill(0);
    if (grab) pin.lerpVectors(grab.from, grab.target, (s + 1) / steps);
    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
      for (let i = 0; i < JOINTS; i++) solveSegment(sim, i, h, physics);
      if (grab) solvePin(body, grab, pin);
    }

    for (let i = 1; i < JOINTS; i++) {
      const v = velocities[i].subVectors(nodes[i], previous[i]).divideScalar(h).multiplyScalar(nodeDrag);
      v.multiplyScalar(1 / (1 + physics.nodeAir * v.length() * h));
    }
    body.velocity.subVectors(body.position, body.previous).divideScalar(h);
    const dq = scratch.q.copy(body.previousQuaternion).invert().premultiply(body.quaternion);
    body.angular.set(dq.x, dq.y, dq.z).multiplyScalar((2 / h) * (dq.w < 0 ? -1 : 1));

    const normal = scratch.a.set(0, 0, 1).applyQuaternion(body.quaternion);
    const across = body.velocity.dot(normal);
    const along = scratch.b.copy(body.velocity).addScaledVector(normal, -across);
    along.multiplyScalar(1 / (1 + physics.air * along.length() * h));
    body.velocity
      .copy(along)
      .addScaledVector(normal, across / (1 + physics.broadside * Math.abs(across) * h))
      .multiplyScalar(linearDrag);
    body.angular.multiplyScalar(angularDrag / (1 + physics.spinAir * body.angular.length() * h));
    if (body.velocity.lengthSq() > 3600) body.velocity.setLength(60);
    if (body.angular.lengthSq() > 1600) body.angular.setLength(40);

    nodes[JOINTS].copy(body.hang).applyQuaternion(body.quaternion).add(body.position);
    for (let i = 0; i < JOINTS; i++) sim.lengths[i] = nodes[i].distanceTo(nodes[i + 1]);
  }

  if (grab) grab.from.copy(grab.target);

  let energy = body.velocity.lengthSq() + body.angular.lengthSq() * 0.3;
  for (let i = 1; i < JOINTS; i++) energy += velocities[i].lengthSq() * 0.05;
  sim.calm = energy < 2e-4 ? sim.calm + dt : 0;
};

/* ==========================================================================
   Main Initializer
   ========================================================================== */
export function initLanyard3D({ canvas, hintEl, onInteractSound }) {
  if (!canvas) return null;

  const heroSection = document.getElementById('home');
  const markerEl = document.getElementById('lanyard-anchor-marker');
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  const anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  const environment = buildEnvironment(renderer);
  scene.environment = environment.texture;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
  keyLight.position.set(-2.5, 4, 6);
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.35);
  fillLight.position.set(3, -1, 4);
  scene.add(keyLight, fillLight);

  // Build Textures (2K Front, 2K Back, Woven Strap, Grain Normal, Weave Normal)
  const frontCanvas = document.createElement('canvas');
  const backCanvas = document.createElement('canvas');
  const strapCanvas = document.createElement('canvas');

  paintFramedCardFace(frontCanvas, (ctx) => drawFrontInnerArtwork(ctx, null, null, null));
  paintFramedCardFace(backCanvas, (ctx) => drawBackInnerArtwork(ctx, null, null));
  const tileRatio = paintCustomStrap(strapCanvas);

  const frontTexture = new THREE.CanvasTexture(frontCanvas);
  frontTexture.colorSpace = THREE.SRGBColorSpace;
  frontTexture.anisotropy = anisotropy;

  const backTexture = new THREE.CanvasTexture(backCanvas);
  backTexture.colorSpace = THREE.SRGBColorSpace;
  backTexture.anisotropy = anisotropy;

  const strapTexture = new THREE.CanvasTexture(strapCanvas);
  strapTexture.colorSpace = THREE.SRGBColorSpace;
  strapTexture.anisotropy = anisotropy;
  strapTexture.wrapS = THREE.ClampToEdgeWrapping;
  strapTexture.wrapT = THREE.RepeatWrapping;

  const grain = buildGrainTexture();
  const weave = buildWeaveTexture();
  weave.repeat.set(2, 2 * tileRatio);

  // Load real portrait cutout (IMG_4952), official SGU-LOGO.png, realistic ocean_waves.jpg, and back_ornament.svg
  let loadedPortrait = null;
  let loadedSguLogo = null;
  let loadedOcean = null;
  let loadedBackOrnament = null;

  const repaintFront = () => {
    paintFramedCardFace(frontCanvas, (ctx) =>
      drawFrontInnerArtwork(ctx, loadedPortrait, loadedSguLogo, loadedOcean)
    );
    frontTexture.needsUpdate = true;
    start();
  };

  const repaintBack = () => {
    paintFramedCardFace(backCanvas, (ctx) =>
      drawBackInnerArtwork(ctx, loadedSguLogo, loadedBackOrnament)
    );
    backTexture.needsUpdate = true;
    start();
  };

  const portraitImg = new Image();
  portraitImg.crossOrigin = 'anonymous';
  portraitImg.onload = () => {
    loadedPortrait = portraitImg;
    repaintFront();
  };
  portraitImg.src = 'assets/img/IMG_4952_cutout.png';

  const sguLogoImg = new Image();
  sguLogoImg.crossOrigin = 'anonymous';
  sguLogoImg.onload = () => {
    loadedSguLogo = sguLogoImg;
    repaintFront();
    repaintBack();
  };
  sguLogoImg.src = 'assets/img/SGU-LOGO.png';

  const oceanImg = new Image();
  oceanImg.crossOrigin = 'anonymous';
  oceanImg.onload = () => {
    loadedOcean = oceanImg;
    repaintFront();
  };
  oceanImg.src = 'assets/img/ocean_waves.jpg';

  const backOrnamentImg = new Image();
  backOrnamentImg.crossOrigin = 'anonymous';
  backOrnamentImg.onload = () => {
    loadedBackOrnament = backOrnamentImg;
    repaintBack();
  };
  backOrnamentImg.src = 'assets/img/back_ornament.svg';

  // Exact React Bits Glossy Card + Silver Metal + Woven Sheen Strap Materials!
  const frontMaterial = new THREE.MeshPhysicalMaterial({
    map: frontTexture,
    normalMap: grain,
    normalScale: new THREE.Vector2(0.05, 0.05),
    roughness: 0.42,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06
  });

  const backMaterial = new THREE.MeshPhysicalMaterial({
    map: backTexture,
    normalMap: grain,
    normalScale: new THREE.Vector2(0.05, 0.05),
    roughness: 0.42,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06
  });

  const edgeMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#202229'),
    roughness: 0.32,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08
  });

  // Exact React Bits Silver Metal (`#d9dce2`, metalness: 1, roughness: 0.16)!
  const metalMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d9dce2'),
    metalness: 1,
    roughness: 0.16
  });

  const bandMaterial = new THREE.MeshPhysicalMaterial({
    map: strapTexture,
    normalMap: weave,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.68,
    sheen: 1,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(0.32, 0.32, 0.34),
    side: THREE.DoubleSide
  });

  // Assemble Card + Metal Hook Ring + Woven Band + Silver Clamp & Eyelet!
  const layout = cardLayout(0.28);
  const cardGeometry = buildCardGeometry(layout);

  const cardGroup = new THREE.Group();
  const bodyMesh = new THREE.Mesh(cardGeometry.body, edgeMaterial);
  const frontMesh = new THREE.Mesh(cardGeometry.face, frontMaterial);
  const backMesh = new THREE.Mesh(cardGeometry.face.clone(), backMaterial);
  frontMesh.position.z = THICKNESS / 2 + BEVEL + 0.0006;
  backMesh.rotation.y = Math.PI;
  backMesh.position.z = -(THICKNESS / 2 + BEVEL + 0.0006);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(RING_RADIUS, RING_TUBE, 18, 72),
    metalMaterial
  );
  ring.rotation.y = Math.PI / 2 - 0.7;
  ring.position.set(0, layout.ringY, 0);
  cardGroup.add(bodyMesh, frontMesh, backMesh, ring);
  scene.add(cardGroup);

  const bandGeometry = buildBandGeometry(SAMPLES);
  const band = new THREE.Mesh(bandGeometry, bandMaterial);
  band.frustumCulled = false;
  scene.add(band);

  const strapScale = STRAP_WIDTH * 0.65;
  const clampGroup = new THREE.Group();
  const clampMesh = new THREE.Mesh(buildClampGeometry(strapScale), metalMaterial);
  clampMesh.position.y = EYELET_RADIUS + CLAMP_BODY / 2 - 0.004;
  const eyelet = new THREE.Mesh(
    new THREE.TorusGeometry(EYELET_RADIUS, 0.0105, 14, 40),
    metalMaterial
  );
  clampGroup.add(clampMesh, eyelet);
  scene.add(clampGroup);

  // Physics Configuration (settle cleanly to dead stop with breeze = 0, elastic downward stretch = 0.55)
  const physicsParams = {
    gravity: 40,
    hold: 40 * mix(2.2, 5.5, 0.55),
    stiffness: 40 * 10 * JOINTS,
    spring: 40 * mix(0.1, 0.4, 0.55) * JOINTS,
    bandDamping: 40 * mix(0.3, 0.08, 0.55) * JOINTS,
    linearDrag: 0.25 * Math.pow(16, 0.55),
    angularDrag: 0.5 * Math.pow(12, 0.55),
    air: 0.15,
    broadside: 0.5,
    spinAir: 0.03,
    nodeDrag: 2,
    nodeAir: 0.2,
    twist: 30,
    twistDamping: 3,
    grip: 40,
    gripDamping: 6,
    breeze: 0 // Settles 100% calm and stationary when untouched!
  };

  const sim = createSimulation();
  const controls = [];
  const mouth = new THREE.Vector3();
  const tuck = new THREE.Vector3();
  const curve = new THREE.CatmullRomCurve3(controls, false, 'centripetal');
  const view = { width: 1, height: 1 };
  let placed = false;
  let raf = 0;
  let last = performance.now();
  let time = 0;
  let visible = true;
  let hovering = false;
  let press = null;

  const frameView = () => {
    const aspect = view.width / view.height;
    const isMobile = window.innerWidth <= 960;
    const cardSizeFrac = isMobile ? 0.33 : 0.52;
    const strapLengthFrac = isMobile ? 0.03 : 0.25;

    let viewHeight = layout.height / cardSizeFrac;
    const minimumWidth = layout.width / 0.72;
    if (viewHeight * aspect < minimumWidth) viewHeight = minimumWidth / aspect;
    const viewWidth = viewHeight * aspect;

    camera.aspect = aspect;
    camera.position.set(0, 0, viewHeight / 2 / Math.tan((FOV * Math.PI) / 360));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Map anchor X to the anchor marker (centered on mobile, right column on desktop)
    let anchorFrac = isMobile ? 0.5 : 0.73;
    if (markerEl) {
      const heroRect = canvas.getBoundingClientRect();
      const mRect = markerEl.getBoundingClientRect();
      if (heroRect.width > 0) {
        anchorFrac = clamp((mRect.left + mRect.width * 0.5 - heroRect.left) / heroRect.width, 0.15, 0.85);
      }
    }

    const anchorX = (anchorFrac - 0.5) * viewWidth;
    const anchorY = viewHeight / 2 + 0.2;
    const cardTop = viewHeight / 2 - viewHeight * mix(0.12, 0.42, strapLengthFrac);
    const hangTop = cardTop + (layout.hangY - layout.height / 2);

    const prevX = sim.anchor.x;
    const prevY = sim.anchor.y;
    sim.anchor.set(anchorX, anchorY, 0);
    configureSimulation(sim, layout, anchorY - hangTop);

    if (!placed) {
      placeHanging(sim, layout, !reducedMotion);
      placed = true;
    } else {
      const dx = anchorX - prevX;
      const dy = anchorY - prevY;
      for (let i = 0; i <= JOINTS; i++) {
        sim.nodes[i].x += dx;
        sim.nodes[i].y += dy;
        sim.previous[i].x += dx;
        sim.previous[i].y += dy;
      }
      sim.body.position.x += dx;
      sim.body.position.y += dy;
      sim.body.previous.x += dx;
      sim.body.previous.y += dy;
      sim.nodes[0].copy(sim.anchor);
      sim.previous[0].copy(sim.anchor);
    }
  };

  const points = Array.from({ length: SAMPLES }, () => new THREE.Vector3());
  const sides = Array.from({ length: SAMPLES }, () => new THREE.Vector3());
  const bends = BAND_BEND.map((angle) => [Math.cos(angle), Math.sin(angle)]);
  const work = {
    tangent: new THREE.Vector3(),
    toCamera: new THREE.Vector3(),
    basis: new THREE.Matrix4(),
    up: new THREE.Vector3(),
    across: new THREE.Vector3(),
    facing: new THREE.Vector3(),
    end: new THREE.Vector3()
  };

  // Exact React Bits `updateBand`: tucks strap inside `clampGroup` & twists ribbon helically!
  const updateBand = () => {
    const hang = sim.nodes[JOINTS];
    const reach = EYELET_RADIUS + CLAMP_BODY + 0.05;
    let guide = JOINTS - 1;
    while (guide > 0 && sim.nodes[guide].distanceTo(hang) < reach * 1.1) guide--;
    const axis = work.up.subVectors(sim.nodes[guide], hang);
    if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0).applyQuaternion(sim.body.quaternion);
    axis.normalize();
    mouth.copy(hang).addScaledVector(axis, reach);
    tuck.copy(hang).addScaledVector(axis, EYELET_RADIUS + CLAMP_BODY * 0.35);
    controls.length = 0;
    for (let i = 0; i <= guide; i++) controls.push(sim.nodes[i]);
    controls.push(mouth, tuck);
    curve.updateArcLengths();
    for (let i = 0; i < SAMPLES; i++) curve.getPointAt(i / (SAMPLES - 1), points[i]);
    const length = curve.getLength();
    const held = 1 - mouth.distanceTo(tuck) / Math.max(length, 0.001);
    const position = bandGeometry.getAttribute('position');
    const normal = bandGeometry.getAttribute('normal');
    const uv = bandGeometry.getAttribute('uv');
    const columns = BAND_COLUMNS.length;
    const restLength = sim.rest * JOINTS;
    const repeats = restLength / (strapScale * tileRatio);
    const width = strapScale / Math.pow(Math.max(1, length / Math.max(restLength, 0.001)), 0.35);
    const { tangent, toCamera, across, facing } = work;

    for (let i = 0; i < SAMPLES; i++) {
      tangent.subVectors(points[Math.min(SAMPLES - 1, i + 1)], points[Math.max(0, i - 1)]);
      if (tangent.lengthSq() < 1e-12) tangent.set(0, -1, 0);
      tangent.normalize();
      toCamera.subVectors(camera.position, points[i]).normalize();
      const side = sides[i].crossVectors(toCamera, tangent);
      if (side.lengthSq() < 1e-10) side.copy(i > 0 ? sides[i - 1] : scratch.a.set(1, 0, 0));
      side.normalize();
      if (i > 0 && side.dot(sides[i - 1]) < 0) side.negate();
      const angle = -sim.twist * Math.pow(Math.min(1, i / (SAMPLES - 1) / held), 1.3);
      facing.crossVectors(tangent, side);
      across.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(facing, Math.sin(angle));
      facing.crossVectors(tangent, across);
      const p = points[i];
      const v = (1 - i / (SAMPLES - 1)) * repeats;
      for (let c = 0; c < columns; c++) {
        const k = i * columns + c;
        const offset = (BAND_COLUMNS[c] - 0.5) * width;
        const [bendCos, bendSin] = bends[c];
        position.setXYZ(k, p.x + across.x * offset, p.y + across.y * offset, p.z + across.z * offset);
        normal.setXYZ(
          k,
          facing.x * bendCos + across.x * bendSin,
          facing.y * bendCos + across.y * bendSin,
          facing.z * bendCos + across.z * bendSin
        );
        uv.setXY(k, BAND_COLUMNS[c], v);
      }
    }
    work.end.copy(across);
    position.needsUpdate = true;
    normal.needsUpdate = true;
    uv.needsUpdate = true;

    across.copy(work.end).addScaledVector(axis, -work.end.dot(axis)).normalize();
    facing.crossVectors(across, axis).normalize();
    work.basis.makeBasis(across, axis, facing);
    clampGroup.quaternion.setFromRotationMatrix(work.basis);
    clampGroup.position.copy(hang);
  };

  const render = () => {
    cardGroup.position.copy(sim.body.position);
    cardGroup.quaternion.copy(sim.body.quaternion);
    updateBand();
    renderer.render(scene, camera);
  };

  const tick = (now) => {
    raf = 0;
    const dt = Math.min(1 / 30, Math.max(1 / 240, (now - last) / 1000));
    last = now;
    time += dt;
    stepSimulation(sim, dt, physicsParams, time);
    const body = sim.body;
    if (!Number.isFinite(body.position.x + body.position.y + body.position.z + body.quaternion.w)) {
      sim.grab = null;
      placeHanging(sim, layout, false);
    }
    render();
    const resting = sim.calm > 1.2 && !sim.grab && physicsParams.breeze === 0;
    if (visible && !resting) raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (raf || !visible) return;
    sim.calm = 0;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  // Pointer Interaction (full-hero pass-through so hero buttons stay 100% clickable!)
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  const toPointer = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return false;
    }
    pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(pointer, camera);
    return true;
  };

  const pickCard = () => {
    cardGroup.updateMatrixWorld();
    const hits = raycaster.intersectObjects([bodyMesh, frontMesh, backMesh], false);
    return hits[0] || null;
  };

  const flip = (point, silent = false) => {
    const body = sim.body;
    const up = scratch.a.set(0, 1, 0).applyQuaternion(body.quaternion);
    let direction = sim.turn > 0 ? -1 : 1;
    if (sim.turn === 0) {
      if (point) {
        const away = scratch.c.subVectors(point, camera.position).normalize();
        direction = scratch.b.subVectors(point, body.position).cross(away).dot(up) < 0 ? -1 : 1;
      } else {
        direction = 1;
      }
    }
    sim.turn = sim.turn === 0 ? Math.PI * direction : 0;
    body.angular.addScaledVector(up, FLIP_SPIN * direction);
    if (!silent && onInteractSound) onInteractSound('flip');
    start();
  };

  // Smart auto-flip:
  // - Automatic peek: every 6s flips to back and immediately flips back (950ms).
  // - Manual user click/drag: pauses auto-flip for 12s of inactivity so the user can inspect/scan the back calmly!
  let autoFlipTimer = 0;
  let isAutoPeeking = false;

  const scheduleAutoFlip = (customDelayMs) => {
    if (reducedMotion) return;
    clearTimeout(autoFlipTimer);
    const delayMs =
      typeof customDelayMs === 'number'
        ? customDelayMs
        : isAutoPeeking && sim.turn !== 0
          ? 950
          : 6000;
    autoFlipTimer = window.setTimeout(() => {
      if (visible && !document.hidden && !sim.grab) {
        if (sim.turn === 0) {
          isAutoPeeking = true;
          flip(null, true);
        } else {
          isAutoPeeking = false;
          flip(null, true);
        }
      }
      scheduleAutoFlip();
    }, delayMs);
  };
  scheduleAutoFlip(6000);

  window.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button > 0) return;
      if (event.target.closest('a, button, input, textarea, select, dialog')) return;
      if (!toPointer(event.clientX, event.clientY)) return;
      const hit = pickCard();
      if (!hit) return;

      sim.grab = {
        local: hit.point
          .clone()
          .sub(sim.body.position)
          .applyQuaternion(sim.body.quaternion.clone().invert()),
        rotation: sim.body.quaternion.clone(),
        reach: hit.distance,
        from: hit.point.clone(),
        target: hit.point.clone()
      };
      press = {
        x: event.clientX,
        y: event.clientY,
        time: performance.now(),
        point: hit.point.clone()
      };
      document.body.style.cursor = 'grabbing';
      document.body.style.userSelect = 'none';
      if (hintEl) hintEl.classList.add('is-hidden');
      if (onInteractSound) onInteractSound('grab');
      isAutoPeeking = false;
      clearTimeout(autoFlipTimer);
      event.preventDefault();
      start();
    },
    { passive: false }
  );

  window.addEventListener(
    'pointermove',
    (event) => {
      const inBounds = toPointer(event.clientX, event.clientY);
      if (sim.grab) {
        // Compute ray even when cursor drags outside hero bounds!
        const rect = canvas.getBoundingClientRect();
        pointer.set(
          ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
          -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
        );
        raycaster.setFromCamera(pointer, camera);

        if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6) {
          press = null;
        }
        raycaster.ray.at(sim.grab.reach, sim.grab.target);
        start();
        return;
      }

      if (event.pointerType === 'touch' || !heroSection) return;
      if (!inBounds || event.target.closest('a, button, input, textarea')) {
        heroSection.style.cursor = '';
        return;
      }
      hovering = !!pickCard();
      heroSection.style.cursor = hovering ? 'grab' : '';
    },
    { passive: true }
  );

  const onPointerUp = (event) => {
    if (!sim.grab) return;
    sim.grab = null;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';

    if (press && event.type === 'pointerup' && performance.now() - press.time < 450) {
      isAutoPeeking = false;
      flip(press.point);
    } else if (onInteractSound) {
      onInteractSound('release');
    }
    press = null;
    if (heroSection) {
      heroSection.style.cursor = hovering && event.pointerType !== 'touch' ? 'grab' : '';
    }
    // Pause auto-flip for 12s after manual interaction before resuming
    scheduleAutoFlip(12000);
    start();
  };

  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  window.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length !== 1) return;
      if (event.target.closest('a, button, input, textarea, select, dialog')) return;
      if (toPointer(event.touches[0].clientX, event.touches[0].clientY) && pickCard()) {
        event.preventDefault();
      }
    },
    { passive: false }
  );

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    view.width = Math.max(1, rect.width);
    view.height = Math.max(1, rect.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(view.width, view.height, false);
    frameView();
    render();
    start();
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(heroSection || canvas);

  const intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
  });
  intersectionObserver.observe(canvas);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) start();
  });

  resize();
}
