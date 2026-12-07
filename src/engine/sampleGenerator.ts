import { SampleSceneId } from '../types/media';

/**
 * Draws a procedural test scene onto a 2D canvas for immediate experimentation
 * without requiring external files.
 */
export function drawProceduralScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sceneId: SampleSceneId
): void {
  if (sceneId === 'dither-sphere') {
    drawDitherSphereScene(ctx, width, height);
  } else if (sceneId === 'smpte-grid') {
    drawSmpteCalibrationScene(ctx, width, height);
  } else {
    drawIsometricArchScene(ctx, width, height);
  }
}

function drawDitherSphereScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): void {
  // Warm-to-deep twilight gradient sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1e1924');
  sky.addColorStop(0.48, '#4e3541');
  sky.addColorStop(0.75, '#b86c49');
  sky.addColorStop(1, '#e8b57c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizon bands
  ctx.fillStyle = 'rgba(20, 14, 18, 0.25)';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  // Perspective floor lines
  ctx.strokeStyle = 'rgba(244, 224, 198, 0.22)';
  ctx.lineWidth = 1;
  const horizonY = h * 0.72;
  const vanishX = w * 0.5;
  for (let i = -10; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(vanishX + i * 24, horizonY);
    ctx.lineTo(vanishX + i * 160, h);
    ctx.stroke();
  }
  for (let row = 1; row <= 7; row++) {
    const t = Math.pow(row / 7, 1.8);
    const y = horizonY + t * (h - horizonY);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Static volumetric sphere
  const cx = w * 0.44;
  const cy = h * 0.43 + h * 0.04;
  const r = Math.min(w, h) * 0.24;

  // Ground shadow
  const shadowGrad = ctx.createRadialGradient(
    cx + 14,
    horizonY + 26,
    8,
    cx + 14,
    horizonY + 26,
    r * 1.15
  );
  shadowGrad.addColorStop(0, 'rgba(15, 10, 12, 0.65)');
  shadowGrad.addColorStop(1, 'rgba(15, 10, 12, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(cx + 14, horizonY + 26, r * 1.05, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main shaded sphere
  const sphereGrad = ctx.createRadialGradient(
    cx - r * 0.34,
    cy - r * 0.36,
    r * 0.06,
    cx,
    cy,
    r
  );
  sphereGrad.addColorStop(0, '#fff2df');
  sphereGrad.addColorStop(0.28, '#e39662');
  sphereGrad.addColorStop(0.68, '#6e343c');
  sphereGrad.addColorStop(1, '#1a1118');

  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Secondary metallic accent cube/prism on right
  const bx = w * 0.72;
  const by = h * 0.56;
  const bw = Math.min(w, h) * 0.16;
  const blockGrad = ctx.createLinearGradient(bx - bw, by - bw, bx + bw, by + bw);
  blockGrad.addColorStop(0, '#9fb7c7');
  blockGrad.addColorStop(0.5, '#465869');
  blockGrad.addColorStop(1, '#19212b');
  ctx.fillStyle = blockGrad;
  ctx.fillRect(bx - bw * 0.5, by - bw * 0.5, bw, bw);

  // Tonal grayscale calibration strip along bottom
  const steps = 16;
  const stripH = Math.max(18, Math.round(h * 0.055));
  const stripW = w * 0.6;
  const stripX = (w - stripW) * 0.5;
  const stripY = h - stripH - 18;
  for (let i = 0; i < steps; i++) {
    const v = Math.round((i / (steps - 1)) * 255);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(stripX + (i * stripW) / steps, stripY, stripW / steps + 1, stripH);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.strokeRect(stripX, stripY, stripW, stripH);
}

function drawSmpteCalibrationScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): void {
  const topColors = ['#c8c8c8', '#c8c800', '#00c8c8', '#00c800', '#c800c8', '#c80000', '#0000c8'];
  const midColors = ['#0000c8', '#141414', '#c800c8', '#141414', '#00c8c8', '#141414', '#c8c8c8'];

  const barW = w / 7;
  const topH = h * 0.67;
  const midH = h * 0.09;

  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = topColors[i];
    ctx.fillRect(i * barW, 0, barW + 1, topH);

    ctx.fillStyle = midColors[i];
    ctx.fillRect(i * barW, topH, barW + 1, midH);
  }

  // Bottom gradient + pluge section
  const botY = topH + midH;
  const botH = h - botY;
  const grad = ctx.createLinearGradient(0, botY, w * 0.65, botY);
  grad.addColorStop(0, '#0a0a0a');
  grad.addColorStop(1, '#f4f4f4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, botY, w * 0.65, botH);

  ctx.fillStyle = '#181818';
  ctx.fillRect(w * 0.65, botY, w * 0.35, botH);

  // Center crosshair & calibration ring for image calibration
  const cx = w * 0.5;
  const cy = h * 0.42;
  const radius = Math.min(w, h) * 0.19;

  ctx.fillStyle = 'rgba(20, 18, 22, 0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#efe6dd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  // Calibration indicator hand
  const angle = -Math.PI / 2;
  ctx.strokeStyle = '#d49b54';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(angle) * radius * 0.82, cy + Math.sin(angle) * radius * 0.82);
  ctx.stroke();

  // Center resolution box
  ctx.fillStyle = '#efe6dd';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${w}×${h}`, cx, cy + radius * 0.36);
}

function drawIsometricArchScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): void {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#24201c');
  bg.addColorStop(1, '#141110');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cols = 6;
  const rows = 5;
  const tileW = Math.min(w, h) * 0.15;
  const tileH = tileW * 0.54;
  const originX = w * 0.5;
  const originY = h * 0.24;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ix = originX + (c - r) * (tileW * 0.5);
      const iy = originY + (c + r) * (tileH * 0.5);
      const wave = Math.sin(c * 0.7 + r * 0.5) * 14;
      const blockHeight = 28 + ((c * 3 + r * 2) % 5) * 16 + wave;

      drawIsoBlock(ctx, ix, iy, tileW, tileH, Math.max(16, blockHeight), c + r);
    }
  }
}

function drawIsoBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  extrude: number,
  seed: number
): void {
  const topY = y - extrude;
  const palette = [
    ['#d9a577', '#a86f46', '#693f27'],
    ['#9bb59e', '#648068', '#3c5040'],
    ['#c9b8a3', '#8f7d69', '#574a3c'],
  ];
  const [topColor, leftColor, rightColor] = palette[seed % palette.length];

  // Top face
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.moveTo(x, topY);
  ctx.lineTo(x + w * 0.5, topY + h * 0.5);
  ctx.lineTo(x, topY + h);
  ctx.lineTo(x - w * 0.5, topY + h * 0.5);
  ctx.closePath();
  ctx.fill();

  // Left face
  ctx.fillStyle = leftColor;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, topY + h * 0.5);
  ctx.lineTo(x, topY + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x - w * 0.5, y + h * 0.5);
  ctx.closePath();
  ctx.fill();

  // Right face
  ctx.fillStyle = rightColor;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, topY + h * 0.5);
  ctx.lineTo(x, topY + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + w * 0.5, y + h * 0.5);
  ctx.closePath();
  ctx.fill();
}

export function generateSampleImageDataUrl(
  sceneId: SampleSceneId,
  width = 960,
  height = 640
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawProceduralScene(ctx, width, height, sceneId);
  }
  const url = canvas.toDataURL('image/png');
  canvas.width = 0;
  canvas.height = 0;
  return url;
}
