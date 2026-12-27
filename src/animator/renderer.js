/**
 * Biomechanical 2D Canvas Renderer
 * Renders pure skeleton frame objects with multi-view perspective, shading & equipment props.
 * Supports adaptive Light & Dark system themes.
 */
import { footSole } from './foot.js';

const DARK_COLOR_MAP = {
  '#bef264': '#38bdf8',
  '#f59e0b': '#38bdf8',
  '#fef08a': '#bae6fd',
  '#f97316': '#38bdf8',
  '#b45309': '#0369a1',
  '#92400e': '#0284c7',
  'rgba(190, 242, 100, 0.35)': 'rgba(56, 189, 248, 0.35)',
  'rgba(190, 242, 100, 0.18)': 'rgba(56, 189, 248, 0.18)'
};

const LIGHT_COLOR_MAP = {
  '#bef264': '#0284c7',
  '#38bdf8': '#0284c7',
  '#94a3b8': '#52525b',
  '#64748b': '#71717a',
  '#475569': '#71717a',
  '#f8fafc': '#18181b',
  '#0f172a': '#ffffff',
  '#1e293b': '#e4e4e7',
  '#334155': '#cbd5e1',
  '#e2e8f0': '#52525b',
  '#cbd5e1': '#3f3f46',
  '#f59e0b': '#0284c7',
  '#fef08a': '#075985',
  '#f43f5e': '#e11d48',
  '#f97316': '#0284c7',
  '#b45309': '#0369a1',
  '#92400e': '#075985',
  'rgba(56, 189, 248, 0.40)': 'rgba(2, 132, 199, 0.35)',
  'rgba(190, 242, 100, 0.35)': 'rgba(2, 132, 199, 0.35)',
  'rgba(15, 23, 42, 0.88)': 'rgba(255, 255, 255, 0.88)',
  'rgba(56, 189, 248, 0.45)': 'rgba(2, 132, 199, 0.40)',
  'rgba(56, 189, 248, 0.35)': 'rgba(2, 132, 199, 0.35)',
  'rgba(56, 189, 248, 0.18)': 'rgba(2, 132, 199, 0.14)',
  'rgba(190, 242, 100, 0.18)': 'rgba(2, 132, 199, 0.14)'
};

const isLightTheme = () => {
  return (
    typeof document !== 'undefined' &&
    document.documentElement &&
    !document.documentElement.classList.contains('dark')
  );
};

const resolveThemeColor = (color, isLight = isLightTheme()) => {
  if (!color) return color;
  if (isLight) return LIGHT_COLOR_MAP[color] || color;
  return DARK_COLOR_MAP[color] || color;
};

const drawLimb = (ctx, limb, isLight) => {
  const { x1, y1, jx, jy, x2, y2, width, endType, name, jz = 0, z2 = 0, behindTorso } = limb;
  const isFar = Boolean(name && name.endsWith('B'));
  const cInk = isLight ? (isFar ? '#52525b' : '#09090b') : isFar ? '#a1a1aa' : '#fafafa';
  const cOutline = isLight ? '#ffffff' : '#09090b';

  const drawJoint = () => {
    ctx.fillStyle = cInk;
    ctx.strokeStyle = cOutline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(jx, jy, 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = cOutline;
    ctx.beginPath();
    ctx.arc(jx, jy, 1.1, 0, Math.PI * 2);
    ctx.fill();
  };

  const drawHand = () => {
    ctx.fillStyle = cInk;
    ctx.strokeStyle = cOutline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x2, y2, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  ctx.lineCap = 'round';

  if (endType === 'hand' && (jz > z2 || behindTorso)) {
    // The upper arm is closer to the camera than the fist: draw forearm + fist first, then upper arm on top
    ctx.strokeStyle = cOutline;
    ctx.lineWidth = width - 0.5 + 2.6;
    ctx.beginPath();
    ctx.moveTo(jx, jy);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = cInk;
    ctx.lineWidth = width - 0.5;
    ctx.beginPath();
    ctx.moveTo(jx, jy);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    drawHand();
    // Behind the torso the elbow points away from the camera, so the shoulder covers it
    if (behindTorso) drawJoint();

    ctx.strokeStyle = cOutline;
    ctx.lineWidth = width + 2.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(jx, jy);
    ctx.stroke();
    ctx.strokeStyle = cInk;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(jx, jy);
    ctx.stroke();
    if (!behindTorso) drawJoint();
    return;
  }

  // Pass 1: Background contrast outline for upper & lower limb segments
  ctx.strokeStyle = cOutline;
  ctx.lineWidth = width + 2.6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(jx, jy);
  ctx.stroke();

  ctx.lineWidth = width - 0.5 + 2.6;
  ctx.beginPath();
  ctx.moveTo(jx, jy);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Pass 2: Monochrome limb core strokes
  ctx.strokeStyle = cInk;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(jx, jy);
  ctx.stroke();

  ctx.lineWidth = width - 0.5;
  ctx.beginPath();
  ctx.moveTo(jx, jy);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  drawJoint();

  if (endType === 'hand') {
    drawHand();
  } else if (endType === 'foot' || endType === 'foot_pointed') {
    const { angle: soleAngle, back: backExt, front: frontExt } = footSole(limb);
    const sx1 = x2 - Math.cos(soleAngle) * backExt;
    const sy1 = y2 - Math.sin(soleAngle) * backExt;
    const sx2 = x2 + Math.cos(soleAngle) * frontExt;
    const sy2 = y2 + Math.sin(soleAngle) * frontExt;

    ctx.strokeStyle = cOutline;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(sx1, sy1);
    ctx.lineTo(sx2, sy2);
    ctx.stroke();

    ctx.strokeStyle = cInk;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(sx1, sy1);
    ctx.lineTo(sx2, sy2);
    ctx.stroke();
  } else if (endType === 'foot_front') {
    ctx.fillStyle = cInk;
    ctx.strokeStyle = cOutline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x2, y2 + 2, 4.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
};

const drawHead = (ctx, x, y, r = 9.5, isLight = false) => {
  const cInk = isLight ? '#09090b' : '#fafafa';
  const cOutline = isLight ? '#ffffff' : '#09090b';

  ctx.strokeStyle = cOutline;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = cOutline;
  ctx.strokeStyle = cInk;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
};

const drawSideTorso = (ctx, t, isLight) => {
  const cInk = isLight ? '#09090b' : '#fafafa';
  const cOutline = isLight ? '#ffffff' : '#09090b';

  ctx.lineCap = 'round';
  ctx.strokeStyle = cOutline;
  ctx.lineWidth = 10.2;
  ctx.beginPath();
  ctx.moveTo(t.hipX, t.hipY);
  ctx.lineTo(t.shoulderX, t.shoulderY);
  ctx.stroke();

  ctx.strokeStyle = cInk;
  ctx.lineWidth = 7.2;
  ctx.beginPath();
  ctx.moveTo(t.hipX, t.hipY);
  ctx.lineTo(t.shoulderX, t.shoulderY);
  ctx.stroke();

  const joints = [
    [t.hipX, t.hipY],
    [t.shoulderX, t.shoulderY]
  ];
  for (const [px, py] of joints) {
    ctx.fillStyle = cInk;
    ctx.strokeStyle = cOutline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = cOutline;
    ctx.beginPath();
    ctx.arc(px, py, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHead(ctx, t.headX, t.headY, 9.5, isLight);

  const nx = t.headX - t.shoulderX;
  const ny = t.headY - t.shoulderY;
  const nl = Math.hypot(nx, ny) || 1;
  const fd = t.facingDir !== undefined ? t.facingDir : 1;
  ctx.fillStyle = cInk;
  ctx.beginPath();
  ctx.arc(t.headX + fd * (-ny / nl) * 4.5, t.headY + fd * (nx / nl) * 4.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
};

const drawFrontTorso = (ctx, ft, isLight, includeHead = true) => {
  const cInk = isLight ? '#09090b' : '#fafafa';
  const cOutline = isLight ? '#ffffff' : '#09090b';
  const cBodyFill = isLight ? '#e4e4e7' : '#27272a';
  const syL = ft.leftShoulderY !== undefined ? ft.leftShoulderY : ft.shoulderY;
  const syR = ft.rightShoulderY !== undefined ? ft.rightShoulderY : ft.shoulderY;
  const hyR = ft.rightHipY !== undefined ? ft.rightHipY : ft.hipY;
  const hyL = ft.leftHipY !== undefined ? ft.leftHipY : ft.hipY;

  const traceTorso = () => {
    ctx.beginPath();
    ctx.moveTo(ft.leftShoulderX, syL);
    ctx.lineTo(ft.rightShoulderX, syR);
    ctx.lineTo(ft.rightHipX, hyR);
    ctx.lineTo(ft.leftHipX, hyL);
    ctx.closePath();
  };

  ctx.lineJoin = 'round';
  ctx.strokeStyle = cOutline;
  ctx.lineWidth = 6.2;
  traceTorso();
  ctx.stroke();

  ctx.fillStyle = cBodyFill;
  ctx.strokeStyle = cInk;
  ctx.lineWidth = 3.6;
  traceTorso();
  ctx.fill();
  ctx.stroke();

  if (includeHead) {
    drawHead(ctx, ft.headX, ft.headY, 9.8, isLight);
  }
};

const drawGymRingStrap = (ctx, strapX, strapY, cx, cy, r, isLight) => {
  ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(strapX, strapY);
  ctx.lineTo(cx, cy - r);
  ctx.stroke();
  const bx = strapX + (cx - strapX) * 0.45;
  const by = strapY + (cy - r - strapY) * 0.45;
  ctx.fillStyle = resolveThemeColor('#94a3b8', isLight);
  ctx.fillRect(bx - 2.5, by - 2, 5, 4);
};

const drawGymRingHoop = (ctx, cx, cy, r, isLight, rx = r, tilt = 0) => {
  const cOutline = isLight ? '#ffffff' : '#09090b';
  const radX = rx || r;
  const slim = radX < r * 0.85;
  ctx.strokeStyle = cOutline;
  ctx.lineWidth = slim ? 3.8 : 5.0;
  ctx.beginPath();
  ctx.ellipse(cx, cy, radX, r, tilt || 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = resolveThemeColor('#f59e0b', isLight);
  ctx.lineWidth = slim ? 2.4 : 3.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, radX, r, tilt || 0, 0, Math.PI * 2);
  ctx.stroke();
};

const drawLoad = (ctx, x, y, r, isLight) => {
  ctx.fillStyle = resolveThemeColor('#f59e0b', isLight);
  ctx.strokeStyle = resolveThemeColor('#fef08a', isLight);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
};

const drawMedBall = (ctx, pr, isLight) => {
  const r = pr.r || 8;
  const a = pr.angle || 0;
  const dx = Math.cos(a) * r * 0.75;
  const dy = Math.sin(a) * r * 0.75;
  ctx.fillStyle = resolveThemeColor('#f59e0b', isLight);
  ctx.strokeStyle = resolveThemeColor('#fef08a', isLight);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(pr.x, pr.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = isLight ? '#e0f2fe' : '#0c4a6e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(pr.x - dx, pr.y - dy);
  ctx.lineTo(pr.x + dx, pr.y + dy);
  ctx.stroke();
};

const drawKettlebell = (ctx, pr, isLight) => {
  ctx.save();
  if (pr.angle) {
    ctx.translate(pr.x, pr.y - pr.r * 1.1);
    ctx.rotate(pr.angle);
    ctx.translate(-pr.x, -(pr.y - pr.r * 1.1));
  }
  ctx.fillStyle = resolveThemeColor('#f59e0b', isLight);
  ctx.strokeStyle = resolveThemeColor('#fef08a', isLight);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = resolveThemeColor('#cbd5e1', isLight);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(pr.x, pr.y - pr.r * 0.72, pr.r * 0.62, Math.PI, 0, false);
  ctx.stroke();
  ctx.restore();
};

const drawParallettes = (ctx, pr, isLight) => {
  ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(pr.x - 14, 149);
  ctx.lineTo(pr.x + 14, 149);
  ctx.moveTo(pr.x - 10, 149);
  ctx.lineTo(pr.x - 12, pr.floorY);
  ctx.moveTo(pr.x + 10, 149);
  ctx.lineTo(pr.x + 12, pr.floorY);
  ctx.stroke();
};

/**
 * Shared Concept2 flywheel shroud with perforated intake grille, spinning turbine vanes, and damper lever.
 */
const drawConcept2Flywheel = (
  ctx,
  cx,
  cy,
  r,
  spinAngle,
  isLight,
  damperAngle = -Math.PI * 0.32
) => {
  ctx.save();
  ctx.fillStyle = resolveThemeColor('rgba(15, 23, 42, 0.88)', isLight);
  ctx.strokeStyle = resolveThemeColor('#475569', isLight);
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
  ctx.lineWidth = 1.4;
  ctx.setLineDash([2.1, 2.3]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = resolveThemeColor('rgba(56, 189, 248, 0.45)', isLight);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = spinAngle + (k * Math.PI * 2) / 6;
    const ix = cx + Math.cos(a) * (r * 0.24);
    const iy = cy + Math.sin(a) * (r * 0.24);
    const ox = cx + Math.cos(a + 0.22) * (r * 0.72);
    const oy = cy + Math.sin(a + 0.22) * (r * 0.72);
    ctx.moveTo(ix, iy);
    ctx.lineTo(ox, oy);
  }
  ctx.stroke();

  ctx.strokeStyle = resolveThemeColor('#38bdf8', isLight);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.87, -Math.PI * 0.72, Math.PI * 0.06);
  ctx.stroke();

  const lx1 = cx + Math.cos(damperAngle) * (r * 0.82);
  const ly1 = cy + Math.sin(damperAngle) * (r * 0.82);
  const lx2 = cx + Math.cos(damperAngle) * (r + 2.2);
  const ly2 = cy + Math.sin(damperAngle) * (r + 2.2);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(lx1, ly1);
  ctx.lineTo(lx2, ly2);
  ctx.stroke();

  ctx.fillStyle = resolveThemeColor('#cbd5e1', isLight);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = resolveThemeColor('#0f172a', isLight);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

/**
 * Minimal side-profile PM5 screen angled directly toward the athlete.
 */
const drawPM5Screen = (ctx, cx, cy, faceAngle, isLight) => {
  const nx = Math.cos(faceAngle);
  const ny = Math.sin(faceAngle);
  const tx = -ny;
  const ty = nx;
  const halfLen = 5.5;

  const bx = cx - nx * 0.8;
  const by = cy - ny * 0.8;
  const fx = cx + nx * 1.4;
  const fy = cy + ny * 1.4;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = resolveThemeColor('#475569', isLight);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(bx - tx * halfLen, by - ty * halfLen);
  ctx.lineTo(bx + tx * halfLen, by + ty * halfLen);
  ctx.stroke();

  ctx.strokeStyle = resolveThemeColor('#38bdf8', isLight);
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(fx - tx * (halfLen - 0.8), fy - ty * (halfLen - 0.8));
  ctx.lineTo(fx + tx * (halfLen - 0.8), fy + ty * (halfLen - 0.8));
  ctx.stroke();
  ctx.restore();
};

const drawCasterWheel = (ctx, cx, cy, isLight) => {
  ctx.fillStyle = resolveThemeColor('#94a3b8', isLight);
  ctx.strokeStyle = resolveThemeColor('#334155', isLight);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = resolveThemeColor('#0f172a', isLight);
  ctx.beginPath();
  ctx.arc(cx, cy, 1.1, 0, Math.PI * 2);
  ctx.fill();
};

const drawBikeErg = (ctx, pr, isLight) => {
  // Concept2 BikeErg stylized silhouette:
  // Stabilizer feet + front caster, straight rear leg & seat tube above bottom bracket,
  // step-through downtube, Poly-V drive belt housing, bullhorn bars, PM5 screen, and front flywheel.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = resolveThemeColor('#334155', isLight);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(56, 166);
  ctx.lineTo(82, 166);
  ctx.moveTo(134, 166);
  ctx.lineTo(162, 166);
  ctx.stroke();

  ctx.fillStyle = resolveThemeColor('#1e293b', isLight);
  ctx.fillRect(54, 164.5, 9, 4.5);
  ctx.fillRect(150, 164.5, 11, 4.5);
  drawCasterWheel(ctx, 163, 165.5, isLight);

  const headX = 122,
    headY = 102;
  const collarX = pr.crankX + (pr.seatX - pr.crankX) * 0.36;
  const collarY = pr.crankY + (pr.seatY - pr.crankY) * 0.36;

  // Far crank arm for depth
  const p2X = pr.crankX + Math.cos(pr.theta * 2 + Math.PI) * 15;
  const p2Y = pr.crankY + Math.sin(pr.theta * 2 + Math.PI) * 15;
  ctx.strokeStyle = resolveThemeColor('#475569', isLight);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(pr.crankX, pr.crankY);
  ctx.lineTo(p2X, p2Y);
  ctx.stroke();

  // Main Concept2 aluminum frame
  ctx.strokeStyle = resolveThemeColor('#0f172a', isLight);
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.moveTo(69, 165);
  ctx.lineTo(pr.crankX, pr.crankY);
  ctx.lineTo(collarX, collarY);
  ctx.moveTo(pr.crankX, pr.crankY);
  ctx.quadraticCurveTo(106, 118, headX, headY);
  ctx.moveTo(headX, headY + 2);
  ctx.lineTo(148, 165);
  ctx.stroke();

  ctx.strokeStyle = resolveThemeColor('#334155', isLight);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(69, 165);
  ctx.lineTo(pr.crankX, pr.crankY);
  ctx.lineTo(collarX, collarY);
  ctx.moveTo(pr.crankX, pr.crankY);
  ctx.quadraticCurveTo(106, 118, headX, headY);
  ctx.moveTo(headX, headY + 2);
  ctx.lineTo(148, 165);
  ctx.stroke();

  // Enclosed Poly-V drive-belt arm
  ctx.strokeStyle = resolveThemeColor('#1e293b', isLight);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(pr.crankX, pr.crankY);
  ctx.lineTo(pr.wheelX, pr.wheelY);
  ctx.stroke();
  ctx.strokeStyle = resolveThemeColor('#475569', isLight);
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(pr.crankX, pr.crankY);
  ctx.lineTo(pr.wheelX, pr.wheelY);
  ctx.stroke();

  // Telescoping seat post + clamp + saddle
  ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(collarX, collarY);
  ctx.lineTo(pr.seatX, pr.seatY + 3);
  ctx.stroke();
  ctx.fillStyle = resolveThemeColor('#38bdf8', isLight);
  ctx.beginPath();
  ctx.arc(collarX, collarY, 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = resolveThemeColor('#1e293b', isLight);
  ctx.lineWidth = 5.2;
  ctx.beginPath();
  ctx.moveTo(pr.seatX - 11, pr.seatY + 1);
  ctx.lineTo(pr.seatX + 10, pr.seatY + 1.5);
  ctx.stroke();
  ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(pr.seatX - 10, pr.seatY);
  ctx.lineTo(pr.seatX + 9, pr.seatY + 0.5);
  ctx.stroke();

  // Telescoping handlebar post + fore-aft slide + bullhorn bars
  ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.lineTo(pr.barX - 6, pr.barY + 5);
  ctx.stroke();
  ctx.fillStyle = resolveThemeColor('#38bdf8', isLight);
  ctx.beginPath();
  ctx.arc(headX + 1, headY - 5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = resolveThemeColor('#475569', isLight);
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(pr.barX - 12, pr.barY + 4);
  ctx.lineTo(pr.barX + 2, pr.barY + 2);
  ctx.stroke();

  ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(pr.barX - 10, pr.barY + 3);
  ctx.quadraticCurveTo(pr.barX + 1, pr.barY - 1, pr.barX + 8, pr.barY - 9);
  ctx.stroke();

  // Pivoted PM5 monitor arm & screen facing rider
  ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(pr.barX + 1, pr.barY - 1);
  ctx.lineTo(pr.barX + 6, pr.barY - 12);
  ctx.stroke();
  drawPM5Screen(ctx, pr.barX + 6, pr.barY - 14, -2.56, isLight);

  drawConcept2Flywheel(ctx, pr.wheelX, pr.wheelY, 20, pr.theta * 4, isLight, -Math.PI * 0.28);

  // Near crank ring, crank arm & flat pedal
  const p1X = pr.crankX + Math.cos(pr.theta * 2) * 15;
  const p1Y = pr.crankY + Math.sin(pr.theta * 2) * 15;
  ctx.fillStyle = resolveThemeColor('#0f172a', isLight);
  ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(pr.crankX, pr.crankY, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = resolveThemeColor('#cbd5e1', isLight);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pr.crankX, pr.crankY);
  ctx.lineTo(p1X, p1Y);
  ctx.stroke();

  ctx.strokeStyle = resolveThemeColor('#1e293b', isLight);
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(p1X - 4.5, p1Y + 1);
  ctx.lineTo(p1X + 5.5, p1Y + 1);
  ctx.stroke();

  ctx.fillStyle = resolveThemeColor('#38bdf8', isLight);
  ctx.beginPath();
  ctx.arc(pr.crankX, pr.crankY, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const drawRowErg = (ctx, pr, isLight) => {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Rear leg A-frame & rubber floor pad
  ctx.strokeStyle = resolveThemeColor('#334155', isLight);
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(24, 153);
  ctx.lineTo(20, 167);
  ctx.moveTo(29, 153);
  ctx.lineTo(33, 167);
  ctx.stroke();
  ctx.fillStyle = resolveThemeColor('#1e293b', isLight);
  ctx.fillRect(18, 165.5, 17, 4);

  // Front A-frame legs, crossbar & front caster wheel
  ctx.strokeStyle = resolveThemeColor('#334155', isLight);
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(149, 144);
  ctx.lineTo(140, 167);
  ctx.moveTo(161, 138);
  ctx.lineTo(170, 167);
  ctx.moveTo(143, 159);
  ctx.lineTo(167, 159);
  ctx.stroke();
  ctx.fillStyle = resolveThemeColor('#1e293b', isLight);
  ctx.fillRect(137, 165.5, 8, 4);
  ctx.fillRect(164, 165.5, 9, 4);
  drawCasterWheel(ctx, 174, 165.5, isLight);

  // Aluminum monorail I-beam + stainless steel seat track
  ctx.strokeStyle = resolveThemeColor('#334155', isLight);
  ctx.lineWidth = 4.8;
  ctx.beginPath();
  ctx.moveTo(20, 152);
  ctx.lineTo(150, 152);
  ctx.stroke();

  ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(20, 149.2);
  ctx.lineTo(148, 149.2);
  ctx.stroke();

  ctx.fillStyle = resolveThemeColor('#1e293b', isLight);
  ctx.fillRect(18, 148.5, 4, 6);

  // Angled foot stretcher plate & heel cup
  ctx.strokeStyle = resolveThemeColor('#475569', isLight);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(108, 151);
  ctx.lineTo(119, 136);
  ctx.stroke();
  ctx.fillStyle = resolveThemeColor('#1e293b', isLight);
  ctx.fillRect(104, 148.5, 8, 3);
  ctx.fillStyle = resolveThemeColor('#38bdf8', isLight);
  ctx.beginPath();
  ctx.arc(113.5, 143, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Sliding seat carriage + track rollers
  ctx.fillStyle = resolveThemeColor('#cbd5e1', isLight);
  ctx.beginPath();
  ctx.arc(pr.hipX - 5.5, 148.4, 1.5, 0, Math.PI * 2);
  ctx.arc(pr.hipX + 5.5, 148.4, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = resolveThemeColor('#1e293b', isLight);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(pr.hipX - 9, 146);
  ctx.lineTo(pr.hipX + 9, 146);
  ctx.stroke();
  ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(pr.hipX - 8, 144.8);
  ctx.lineTo(pr.hipX + 8, 144.8);
  ctx.stroke();

  // Front chassis neck connecting monorail to flywheel housing
  ctx.strokeStyle = resolveThemeColor('#1e293b', isLight);
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(147, 149);
  ctx.lineTo(165, 124);
  ctx.stroke();
  ctx.strokeStyle = resolveThemeColor('#475569', isLight);
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(147, 149);
  ctx.lineTo(165, 124);
  ctx.stroke();

  drawConcept2Flywheel(ctx, 166, 123, 16.5, -(pr.theta || 0) * 4, isLight, -Math.PI * 0.62);

  // PM5 monitor arm & screen facing rower
  ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(155, 114);
  ctx.lineTo(147, 89);
  ctx.stroke();
  drawPM5Screen(ctx, 146, 86, -2.96, isLight);

  // Chain guide roller, taut chain & ergonomic T-handle
  ctx.fillStyle = resolveThemeColor('#cbd5e1', isLight);
  ctx.beginPath();
  ctx.arc(151, 114, 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(151, 114);
  ctx.lineTo(pr.handX, pr.handY);
  ctx.stroke();

  const chainA = Math.atan2(pr.handY - 114, pr.handX - 151) + Math.PI / 2;
  ctx.strokeStyle = resolveThemeColor('#1e293b', isLight);
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(pr.handX - Math.cos(chainA) * 5, pr.handY - Math.sin(chainA) * 5);
  ctx.lineTo(pr.handX + Math.cos(chainA) * 5, pr.handY + Math.sin(chainA) * 5);
  ctx.stroke();
  ctx.strokeStyle = resolveThemeColor('#cbd5e1', isLight);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(pr.handX - Math.cos(chainA) * 3.5, pr.handY - Math.sin(chainA) * 3.5);
  ctx.lineTo(pr.handX + Math.cos(chainA) * 3.5, pr.handY + Math.sin(chainA) * 3.5);
  ctx.stroke();
  ctx.restore();
};

const drawSkiErgBackground = (ctx, pr, isLight) => {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Freestanding floor-stand deck under the athlete's feet + caster wheel
  ctx.fillStyle = resolveThemeColor('#1e293b', isLight);
  ctx.fillRect(62, 166.5, 104, 3.5);
  ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(62, 166.5);
  ctx.lineTo(166, 166.5);
  ctx.stroke();
  drawCasterWheel(ctx, 167, 165.5, isLight);

  // Lower support U-bar braces
  ctx.strokeStyle = resolveThemeColor('#475569', isLight);
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(130, 166.5);
  ctx.lineTo(147, 134);
  ctx.moveTo(161, 166.5);
  ctx.lineTo(153, 134);
  ctx.stroke();

  // Main upright column + upper mast
  ctx.strokeStyle = resolveThemeColor('#1e293b', isLight);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(150, 146);
  ctx.lineTo(150, 72);
  ctx.stroke();
  ctx.strokeStyle = resolveThemeColor('#475569', isLight);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(150, 146);
  ctx.lineTo(150, 72);
  ctx.stroke();

  ctx.strokeStyle = resolveThemeColor('#334155', isLight);
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(150, 72);
  ctx.lineTo(150, 34);
  ctx.stroke();

  // Curved upper pulley arms arching forward toward skier
  ctx.strokeStyle = resolveThemeColor('#334155', isLight);
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(150, 34);
  ctx.quadraticCurveTo(149, 17, 135, 18);
  ctx.stroke();
  ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(149, 33);
  ctx.quadraticCurveTo(148, 17.5, 135, 18.2);
  ctx.stroke();

  ctx.fillStyle = resolveThemeColor('#cbd5e1', isLight);
  ctx.beginPath();
  ctx.arc(135, 19, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = resolveThemeColor('#38bdf8', isLight);
  ctx.beginPath();
  ctx.arc(135, 19, 1.1, 0, Math.PI * 2);
  ctx.fill();

  drawConcept2Flywheel(ctx, 150, 146, 16, -(pr.theta || 0) * 6, isLight, -Math.PI * 0.65);

  // Mid-column PM5 screen facing skier
  ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(148, 78);
  ctx.lineTo(143, 76);
  ctx.stroke();
  drawPM5Screen(ctx, 142, 75, -2.76, isLight);
  ctx.restore();
};

const drawSkiErgMidground = (ctx, pr, isLight) => {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(137, 19);
  ctx.lineTo(pr.handX + 2.5, pr.handY - 1);
  ctx.stroke();

  ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(135, 19);
  ctx.lineTo(pr.handX, pr.handY);
  ctx.stroke();

  const ca = Math.atan2(pr.handY - 19, pr.handX - 135);
  const hx1 = pr.handX - Math.cos(ca) * 4.5;
  const hy1 = pr.handY - Math.sin(ca) * 4.5;
  const hx2 = pr.handX + Math.cos(ca) * 5.5;
  const hy2 = pr.handY + Math.sin(ca) * 5.5;

  ctx.strokeStyle = resolveThemeColor('#1e293b', isLight);
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(hx1, hy1);
  ctx.lineTo(hx2, hy2);
  ctx.stroke();
  ctx.strokeStyle = resolveThemeColor('#cbd5e1', isLight);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(hx1, hy1);
  ctx.lineTo(hx2, hy2);
  ctx.stroke();
  ctx.restore();
};

const drawJumpRope = (ctx, pr, behind, isLight) => {
  const { isDoubleUnder, ropePhase, leftHandX, rightHandX, handY } = pr;
  const ropeInFront = Math.sin(ropePhase) >= 0;
  const ctrlFor = (phase) => (89.5 + Math.cos(phase) * 79.5 - 0.25 * handY) / 0.75;
  ctx.save();
  if (behind || ropeInFront) {
    ctx.strokeStyle = resolveThemeColor(isDoubleUnder ? '#38bdf8' : '#bef264', isLight);
    ctx.lineWidth = 3.2;
    const ctrlY = ctrlFor(ropePhase);
    ctx.beginPath();
    ctx.moveTo(leftHandX, handY);
    ctx.bezierCurveTo(leftHandX - 16, ctrlY, rightHandX + 16, ctrlY, rightHandX, handY);
    ctx.stroke();
  }
  if (!behind) {
    if (isDoubleUnder && ropeInFront) {
      const trailCtrl = ctrlFor(ropePhase - 0.45);
      ctx.strokeStyle = resolveThemeColor('rgba(190, 242, 100, 0.35)', isLight);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftHandX, handY);
      ctx.bezierCurveTo(leftHandX - 16, trailCtrl, rightHandX + 16, trailCtrl, rightHandX, handY);
      ctx.stroke();
    }
    ctx.strokeStyle = resolveThemeColor('#f59e0b', isLight);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(leftHandX, handY);
    ctx.lineTo(leftHandX - 5, handY + 2);
    ctx.moveTo(rightHandX, handY);
    ctx.lineTo(rightHandX + 5, handY + 2);
    ctx.stroke();
  }
  if (Math.cos(ropePhase) > 0.86) {
    ctx.strokeStyle = resolveThemeColor('#bef264', isLight);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(86, 169);
    ctx.lineTo(114, 169);
    ctx.stroke();
  }
  ctx.restore();
};

/** Floor marks that move with the camera, and a cone at each end of the run. */
function drawShuttleLane(ctx, pr, isLight) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 200, 200);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.strokeStyle = resolveThemeColor('rgba(56, 189, 248, 0.35)', isLight);
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const x = 16 + ((((i * 40 - pr.world) % 200) + 200) % 200);
    if (x > 170) continue;
    ctx.beginPath();
    ctx.moveTo(x, 176);
    ctx.lineTo(x + 14, 176);
    ctx.stroke();
  }
  ctx.fillStyle = resolveThemeColor('#38bdf8', isLight);
  for (const x of [pr.left, pr.right]) {
    if (x < 18 || x > 182) continue;
    ctx.beginPath();
    ctx.moveTo(x, 152);
    ctx.lineTo(x - 6, 168);
    ctx.lineTo(x + 6, 168);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

const drawBackgroundProp = (ctx, pr, frame, isLight) => {
  switch (pr.type) {
    case 'overhead_beam':
      ctx.strokeStyle = resolveThemeColor('#334155', isLight);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(pr.x1, pr.y1);
      ctx.lineTo(pr.x2, pr.y2);
      ctx.stroke();
      break;
    case 'gym_ring':
      drawGymRingStrap(ctx, pr.strapX, pr.strapY, pr.cx, pr.cy, pr.r, isLight);
      break;
    case 'parallel_bars': {
      const floorY = pr.floorY || frame.floorY;
      const postL = pr.x1 + 6;
      const postR = pr.x2 - 6;
      ctx.lineCap = 'round';
      ctx.strokeStyle = resolveThemeColor('#334155', isLight);
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(postL, pr.barY);
      ctx.lineTo(postL, floorY);
      ctx.moveTo(postR, pr.barY);
      ctx.lineTo(postR, floorY);
      ctx.stroke();
      // Far parallel rail
      ctx.strokeStyle = resolveThemeColor('#475569', isLight);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pr.x1, pr.barY - 4);
      ctx.lineTo(pr.x2, pr.barY - 4);
      ctx.stroke();
      break;
    }
    case 'rig_uprights': {
      const bottomY = pr.floorY || 184;
      ctx.strokeStyle = resolveThemeColor('#334155', isLight);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(32, 10);
      ctx.lineTo(32, bottomY);
      ctx.moveTo(168, 10);
      ctx.lineTo(168, bottomY);
      ctx.stroke();
      ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(26, pr.barY);
      ctx.lineTo(174, pr.barY);
      ctx.stroke();
      break;
    }
    case 'side_rig':
      ctx.strokeStyle = resolveThemeColor('#334155', isLight);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(pr.postX, 14);
      ctx.lineTo(pr.postX, pr.floorY);
      ctx.moveTo(pr.postX, pr.barY);
      ctx.lineTo(pr.barX, pr.barY);
      ctx.stroke();
      break;
    case 'wall':
      ctx.strokeStyle = resolveThemeColor('#334155', isLight);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y1);
      ctx.lineTo(pr.x, pr.y2);
      ctx.stroke();
      break;
    case 'towel_pillar': {
      ctx.strokeStyle = resolveThemeColor('#334155', isLight);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(pr.pillarX, 20);
      ctx.lineTo(pr.pillarX, frame.floorY);
      ctx.stroke();
      const arm = frame.limbs.find((l) => l.name === 'arm');
      const hx = arm ? arm.x2 : pr.handX;
      const hy = arm ? arm.y2 : pr.handY;
      ctx.strokeStyle = resolveThemeColor('#e2e8f0', isLight);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pr.pillarX, pr.anchorY);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      break;
    }
    case 'sturdy_table':
      ctx.fillStyle = resolveThemeColor('#334155', isLight);
      ctx.strokeStyle = resolveThemeColor('#64748b', isLight);
      ctx.lineWidth = 2.5;
      ctx.fillRect(pr.x1, pr.topY - 6, pr.x2 - pr.x1, 7);
      ctx.strokeRect(pr.x1, pr.topY - 6, pr.x2 - pr.x1, 7);
      ctx.strokeStyle = resolveThemeColor('#475569', isLight);
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(pr.x1 + 6, pr.topY + 1);
      ctx.lineTo(pr.x1 + 6, pr.floorY);
      ctx.moveTo(pr.x2 - 6, pr.topY + 1);
      ctx.lineTo(pr.x2 - 6, pr.floorY);
      ctx.stroke();
      break;
    case 'low_barbell':
      ctx.strokeStyle = resolveThemeColor('#475569', isLight);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pr.barX, pr.barY - 30);
      ctx.lineTo(pr.barX, pr.floorY);
      ctx.stroke();
      ctx.fillStyle = resolveThemeColor('#64748b', isLight);
      ctx.fillRect(pr.barX - 4, pr.barY - 2, 8, 6);
      break;
    case 'plyo_box':
      ctx.fillStyle = resolveThemeColor('#1e293b', isLight);
      ctx.strokeStyle = resolveThemeColor('#f59e0b', isLight);
      ctx.lineWidth = 3;
      ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
      ctx.strokeRect(pr.x, pr.y, pr.w, pr.h);
      break;
    case 'bench':
      ctx.lineCap = 'round';
      ctx.strokeStyle = resolveThemeColor('#475569', isLight);
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (const x of [pr.x + 9, pr.x + pr.w - 9]) {
        ctx.moveTo(x, pr.y + 8);
        ctx.lineTo(x, pr.floorY - 3);
        ctx.moveTo(x - 6, pr.floorY - 3);
        ctx.lineTo(x + 6, pr.floorY - 3);
      }
      ctx.stroke();
      ctx.fillStyle = resolveThemeColor('#1e293b', isLight);
      ctx.strokeStyle = resolveThemeColor('#f59e0b', isLight);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(pr.x, pr.y, pr.w, 8, 3);
      ctx.fill();
      ctx.stroke();
      break;
    case 'shuttle_lane':
      drawShuttleLane(ctx, pr, isLight);
      break;
    case 'couch_edge':
      ctx.fillStyle = resolveThemeColor('#334155', isLight);
      ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(pr.x, pr.y, pr.w, pr.h - 4, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = resolveThemeColor('#1e293b', isLight);
      ctx.fillRect(pr.x + 5, pr.y + pr.h - 4, 4, 4);
      ctx.fillRect(pr.x + pr.w - 9, pr.y + pr.h - 4, 4, 4);
      break;
    case 'ski_erg':
      drawSkiErgBackground(ctx, pr, isLight);
      break;
    case 'wall_ball_rig':
      ctx.strokeStyle = resolveThemeColor('#334155', isLight);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pr.wallX, -48);
      ctx.lineTo(pr.wallX, 170);
      ctx.stroke();
      ctx.strokeStyle = resolveThemeColor(pr.hit ? '#bef264' : '#f43f5e', isLight);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(pr.wallX - 3, pr.targetY - 7);
      ctx.lineTo(pr.wallX - 3, pr.targetY + 7);
      ctx.stroke();
      break;
    case 'run_track':
    case 'march_track': {
      const trackOffset = (pr.timestamp * 0.22) % 40;
      ctx.strokeStyle = resolveThemeColor('rgba(56, 189, 248, 0.35)', isLight);
      ctx.lineWidth = 2;
      for (let gx = 24; gx < 180; gx += 40) {
        const lx = 180 - ((gx + trackOffset) % 160);
        ctx.beginPath();
        ctx.moveTo(lx, 176);
        ctx.lineTo(lx - 14, 176);
        ctx.stroke();
      }
      break;
    }
    case 'shuttle_track': {
      const trackOffset = (pr.timestamp * 0.22) % 40;
      ctx.strokeStyle = resolveThemeColor('rgba(56, 189, 248, 0.35)', isLight);
      ctx.lineWidth = 2;
      for (let gx = 24; gx < 180; gx += 40) {
        const lx = 180 - ((gx + trackOffset) % 160);
        ctx.beginPath();
        ctx.moveTo(lx, 176);
        ctx.lineTo(lx - 14, 176);
        ctx.stroke();
      }
      ctx.strokeStyle = resolveThemeColor('#bef264', isLight);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(135, 162);
      ctx.lineTo(135, 174);
      ctx.stroke();
      ctx.fillStyle = resolveThemeColor('#f97316', isLight);
      ctx.beginPath();
      ctx.moveTo(135, 161);
      ctx.lineTo(131, 169);
      ctx.lineTo(139, 169);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'jump_lines':
      ctx.strokeStyle = resolveThemeColor('rgba(190, 242, 100, 0.35)', isLight);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(44, 148);
      ctx.lineTo(44, 164);
      ctx.moveTo(152, 148);
      ctx.lineTo(152, 164);
      ctx.stroke();
      break;
    case 'jump_rope':
      if (Math.sin(pr.ropePhase) < 0) drawJumpRope(ctx, pr, true, isLight);
      break;
  }
};

const drawDumbbell = (ctx, pr, isLight, isFar) => {
  ctx.save();
  ctx.translate(pr.x, pr.y);
  if (pr.angle) ctx.rotate(pr.angle);
  const hw = isFar ? 6 : 7;
  const pw = isFar ? 3.5 : 4;
  const ph = isFar ? 9 : 10;
  ctx.strokeStyle = resolveThemeColor(isFar ? '#64748b' : '#cbd5e1', isLight);
  ctx.lineWidth = isFar ? 2 : 2.4;
  ctx.beginPath();
  ctx.moveTo(-hw, 0);
  ctx.lineTo(hw, 0);
  ctx.stroke();
  ctx.fillStyle = resolveThemeColor(isFar ? '#b45309' : '#f59e0b', isLight);
  ctx.strokeStyle = resolveThemeColor(isFar ? '#92400e' : '#fef08a', isLight);
  ctx.lineWidth = isFar ? 1.2 : 1.4;
  ctx.fillRect(-hw - pw + 0.5, -ph / 2, pw, ph);
  ctx.strokeRect(-hw - pw + 0.5, -ph / 2, pw, ph);
  ctx.fillRect(hw - 0.5, -ph / 2, pw, ph);
  ctx.strokeRect(hw - 0.5, -ph / 2, pw, ph);
  ctx.restore();
};

const drawMidgroundProp = (ctx, pr, isLight) => {
  switch (pr.type) {
    case 'bike_erg':
      drawBikeErg(ctx, pr, isLight);
      break;
    case 'row_erg':
      drawRowErg(ctx, pr, isLight);
      break;
    case 'ski_erg':
      drawSkiErgMidground(ctx, pr, isLight);
      break;
    case 'dumbbell_far':
      drawDumbbell(ctx, pr, isLight, true);
      break;
    case 'dumbbell_near':
      if (pr.midground) {
        drawDumbbell(ctx, pr, isLight, false);
      }
      break;
    case 'kettlebell':
      if (pr.midground) {
        drawKettlebell(ctx, pr, isLight);
      }
      break;
    case 'gym_ring':
      if (pr.midground) {
        drawGymRingHoop(ctx, pr.cx, pr.cy, pr.r, isLight, pr.rx, pr.tilt);
      }
      break;
    case 'med_ball':
      if (pr.midground) {
        drawMedBall(ctx, pr, isLight);
      }
      break;
    case 'barbell_bar':
      ctx.strokeStyle = resolveThemeColor('#cbd5e1', isLight);
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pr.x1, pr.y1);
      ctx.lineTo(pr.x2, pr.y2);
      ctx.stroke();
      break;
  }
};

const drawForegroundProp = (ctx, pr, isLight) => {
  switch (pr.type) {
    case 'gym_ring':
      if (!pr.midground) {
        drawGymRingHoop(ctx, pr.cx, pr.cy, pr.r, isLight, pr.rx, pr.tilt);
      }
      break;
    case 'parallel_bars':
      ctx.lineCap = 'round';
      ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(pr.x1, pr.barY);
      ctx.lineTo(pr.x2, pr.barY);
      ctx.stroke();
      break;
    case 'side_rig':
      ctx.fillStyle = resolveThemeColor('#0f172a', isLight);
      ctx.strokeStyle = resolveThemeColor('#38bdf8', isLight);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pr.barX, pr.barY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'low_barbell':
      ctx.fillStyle = resolveThemeColor('#cbd5e1', isLight);
      ctx.beginPath();
      ctx.arc(pr.barX, pr.barY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    case 'kettlebell':
      if (!pr.midground) {
        drawKettlebell(ctx, pr, isLight);
      }
      break;
    case 'barbell_end':
      drawLoad(ctx, pr.x, pr.y, pr.r, isLight);
      break;
    case 'floor_barbell': {
      const r = pr.r || 10;
      ctx.fillStyle = resolveThemeColor('#18181b', isLight);
      ctx.strokeStyle = resolveThemeColor('#f59e0b', isLight);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = resolveThemeColor('#94a3b8', isLight);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, r * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = resolveThemeColor('#e2e8f0', isLight);
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'crossfit_barbell_front': {
      const y = pr.y;
      // Full 7ft steel bar shaft & sleeves
      ctx.strokeStyle = resolveThemeColor('#cbd5e1', isLight);
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(172, y);
      ctx.stroke();
      // Inner metal collars & thick bumper plates viewed edge-on
      const drawSidePlate = (plateX, collarX) => {
        ctx.fillStyle = resolveThemeColor('#94a3b8', isLight);
        ctx.fillRect(collarX - 1.5, y - 5, 3, 10);
        ctx.fillStyle = resolveThemeColor('#18181b', isLight);
        ctx.strokeStyle = resolveThemeColor('#f59e0b', isLight);
        ctx.lineWidth = 1.8;
        ctx.fillRect(plateX - 3.5, y - 16, 7, 32);
        ctx.strokeRect(plateX - 3.5, y - 16, 7, 32);
      };
      drawSidePlate(42, 48);
      drawSidePlate(158, 152);
      break;
    }
    case 'med_ball':
      if (!pr.midground) {
        drawMedBall(ctx, pr, isLight);
      }
      break;
    case 'dumbbell_near':
      if (!pr.midground) {
        drawDumbbell(ctx, pr, isLight, false);
      }
      break;
    case 'wall_ball_rig':
      ctx.fillStyle = resolveThemeColor('#f59e0b', isLight);
      ctx.strokeStyle = resolveThemeColor('#fef08a', isLight);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(pr.ballX, pr.ballY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = isLight ? '#e0f2fe' : '#0c4a6e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pr.ballX - 6, pr.ballY);
      ctx.lineTo(pr.ballX + 6, pr.ballY);
      ctx.stroke();
      break;
    case 'jump_rope':
      drawJumpRope(ctx, pr, false, isLight);
      break;
    case 'hud_badge': {
      ctx.font = 'bold 10px "Fira Code", monospace';
      // The text position below assumes these; the shared image draws its own text differently.
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      const w = ctx.measureText(pr.text).width + 10;
      ctx.fillStyle = resolveThemeColor(
        pr.second ? 'rgba(56, 189, 248, 0.18)' : 'rgba(190, 242, 100, 0.18)',
        isLight
      );
      ctx.fillRect(14, 14, w, 18);
      ctx.fillStyle = resolveThemeColor(pr.second ? '#38bdf8' : '#bef264', isLight);
      ctx.fillText(pr.text, 19, 26);
      break;
    }
  }
};

const drawFloor = (ctx, y, isLight) => {
  ctx.strokeStyle = resolveThemeColor('#334155', isLight);
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(16, y);
  ctx.lineTo(184, y);
  ctx.stroke();
};

function renderFrame(ctx, frame, isLightOverride = null) {
  const isLight = typeof isLightOverride === 'boolean' ? isLightOverride : isLightTheme();
  if (frame.scale && frame.scale !== 1) {
    ctx.save();
    const ox = frame.originX ?? 100;
    const oy = frame.originY ?? frame.floorY;
    ctx.translate(ox, oy);
    ctx.scale(frame.scale, frame.scale);
    ctx.translate(-ox, -oy);
  }
  drawFloor(ctx, frame.floorY, isLight);
  for (const pr of frame.props) drawBackgroundProp(ctx, pr, frame, isLight);

  const hasFade = frame.alpha != null && frame.alpha < 1;
  if (hasFade) {
    ctx.save();
    ctx.globalAlpha *= Math.max(0, Math.min(1, frame.alpha));
  }

  if (frame.view === 'front') {
    const drawFrontHead = () =>
      drawHead(ctx, frame.frontTorso.headX, frame.frontTorso.headY, 9.8, isLight);
    for (const limb of frame.limbs) if (limb.behindTorso) drawLimb(ctx, limb, isLight);
    drawFrontTorso(ctx, frame.frontTorso, isLight, false);
    if (frame.armsCoverHead) drawFrontHead();
    for (const pr of frame.props)
      if (!pr.behindLegs && !pr.behindHands) drawMidgroundProp(ctx, pr, isLight);
    const backArms = frame.limbs
      .filter((l) => l.name.startsWith('arm') && (l.zOrder ?? 0) < 0)
      .sort((a, b) => (a.zOrder ?? 0) - (b.zOrder ?? 0));
    for (const limb of backArms) drawLimb(ctx, limb, isLight);
    for (const pr of frame.props) if (pr.behindLegs) drawMidgroundProp(ctx, pr, isLight);
    const frontLegs = frame.limbs
      .filter((l) => !l.name.startsWith('arm'))
      .sort((a, b) => (a.zOrder ?? 0) - (b.zOrder ?? 0));
    for (const limb of frontLegs) drawLimb(ctx, limb, isLight);
    for (const pr of frame.props) if (pr.behindHands) drawMidgroundProp(ctx, pr, isLight);
    const frontArms = frame.limbs
      .filter((l) => l.name.startsWith('arm') && !l.behindTorso && (l.zOrder ?? 0) >= 0)
      .sort((a, b) => (a.zOrder ?? 0) - (b.zOrder ?? 0));
    for (const limb of frontArms) drawLimb(ctx, limb, isLight);
    if (!frame.armsCoverHead) drawFrontHead();
  } else {
    const isFar = (l) => l.name.endsWith('B') || (l.zOrder ?? 0) < 0;
    for (const limb of frame.limbs) if (isFar(limb)) drawLimb(ctx, limb, isLight);
    for (const pr of frame.props) drawMidgroundProp(ctx, pr, isLight);
    drawSideTorso(ctx, frame.torso, isLight);
    // Arms that reach between the legs: the near leg covers them
    for (const limb of frame.limbs) if (limb.betweenLegs) drawLimb(ctx, limb, isLight);
    for (const limb of frame.limbs)
      if (!isFar(limb) && !limb.name.startsWith('arm')) drawLimb(ctx, limb, isLight);
    for (const pr of frame.props) if (pr.type === 'parallettes') drawParallettes(ctx, pr, isLight);
    for (const limb of frame.limbs)
      if (!isFar(limb) && !limb.betweenLegs && limb.name.startsWith('arm'))
        drawLimb(ctx, limb, isLight);
  }

  for (const pr of frame.props) drawForegroundProp(ctx, pr, isLight);
  if (hasFade) {
    ctx.restore();
  }
  if (frame.scale && frame.scale !== 1) {
    ctx.restore();
  }
}

renderFrame.isLightTheme = isLightTheme;
renderFrame.resolveThemeColor = resolveThemeColor;
export { renderFrame };
