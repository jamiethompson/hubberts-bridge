import { position } from './geometry.mjs';

const clamp = (x) => Math.max(0, Math.min(1, x));
const soot = ['#302b33', '#45424c', '#656375'];
const haze = ['#646875', '#8d929a', '#c0c7cc'];
const steam = ['#969ca7', '#c4cdd4', '#eff8ff'];

// Three stepped lobes give a little volume to each rising puff.
function puff(ctx, x, y, radius, palette) {
  const half = Math.max(1, Math.floor(radius * 0.6));
  ctx.fillStyle = palette[0];
  ctx.fillRect(x - radius, y - half, 2 * radius, 2 * half);
  ctx.fillRect(x - half, y - radius, 2 * half, 2 * radius);
  ctx.fillStyle = palette[1];
  ctx.fillRect(x - radius + 1, y - half, radius + half, half + 1);
  ctx.fillRect(x - half, y - radius, half + 1, radius);
  ctx.fillStyle = palette[2];
  ctx.fillRect(x - half, y - radius, half, 1);
  if (radius > 3) ctx.fillRect(x - radius + 1, y - half, 2, 1);
}

function flame(ctx, x, y, height, t) {
  // Draw separate tongues, with the brighter yellow core nearest the bonnet.
  for (let i = 0; i < height; i++) {
    const q = i / height;
    const centre = x + Math.round(q * (2 + 1.6 * Math.sin(t + i * 0.55)));
    const r = Math.round((1 - q) * 2);
    ctx.fillStyle = q > 0.76 ? '#ef4a19' : '#f56d18';
    ctx.fillRect(centre - r, y - i, 2 * r + 1, 1);
    if (r) {
      ctx.fillStyle = q < 0.3 ? '#fff49a' : '#ffbd25';
      ctx.fillRect(centre - r + 1, y - i, 2 * r - 1, 1);
    }
  }
}

function spray(ctx, x, y, t) {
  const [sx, sy] = position(-112, -80, 6);
  const target = x + Math.round(Math.sin(t * 6));
  ctx.fillStyle = '#2b394f';
  ctx.fillRect(sx - 4, sy - 2, 4, 2);
  for (let i = 0; i <= 11; i++) {
    const q = i / 11;
    const a = Math.round(sx - 4 + (target - sx + 4) * q);
    const b = Math.round(sy - 2 + (y - sy) * q - 11 * q * (1 - q));
    ctx.fillStyle = (i + Math.floor(14 * t)) % 3 ? '#eafaff' : '#91d5ff';
    ctx.fillRect(a, b, 1, 1);
  }
  ctx.fillStyle = '#d0eeff';
  for (let j = 0; j < 5; j++) {
    const q = (t * 2 + j / 5) % 1;
    ctx.fillRect(target - Math.round(5 * q), y - 2 - Math.round(Math.sin(Math.PI * q) * ((j % 3) + 1)), 1, 1);
  }
}

// The source follows the bonnet even while the car skids. Incident time, not
// the frame count, controls cooling, so paused and slow frames still agree.
export function drawVehicleSmoke(ctx, [u, v, du, dv], light, age, effect, reduced = false) {
  const fire = effect === 'fire';
  if ((!fire && effect !== 'smoke') || age < 0.6 || age >= (fire ? 29 : 14)) return;
  const [x, y] = position(u + 8 * du, v + 8 * dv, 5);
  const t = reduced ? 8 : Math.floor(age * 12) / 12;
  const strength = fire ? clamp((age - 1.2) / 1.2) * clamp((22 - age) / 3.6) : 0;
  const end = fire ? 29 : 14;
  ctx.save();
  const alpha = ctx.globalAlpha;
  if (strength > 0) {
    const glow = ctx.createRadialGradient(x, y - 4, 1, x, y - 4, 18);
    glow.addColorStop(0, '#ffab31');
    glow.addColorStop(0.48, '#ff641584');
    glow.addColorStop(1, '#ff461000');
    ctx.globalAlpha = alpha * strength * (0.9 - 0.5 * light + Math.sin(t * 9) * 0.07);
    ctx.fillStyle = glow;
    ctx.fillRect(x - 18, y - 22, 36, 36);
  }
  const period = fire ? 0.28 : 0.44;
  const life = fire ? 2.9 : 2.5;
  for (let j = Math.floor((t - life) / period); j <= Math.floor(t / period); j++) {
    const rise = t - j * period;
    if (rise > life || rise < 0 || rise > age - 0.6) continue;
    if (!fire && j % 6 === 1) continue;
    const q = rise / life;
    const a = x + Math.round(2 * Math.sin(j * 9 + q * 3) + 12 * q * q);
    const b = y - Math.round(rise * (fire ? 16 : 12));
    const r = 1 + Math.round((fire ? 6 : 4) * Math.sqrt(q));
    const born = age - rise;
    const palette = !fire ? haze : born > 19.5 ? steam : born < 1.4 ? haze : soot;
    ctx.globalAlpha = alpha * (fire ? 0.95 : 0.75) * clamp((1 - q) * 2) * clamp((end - age) / 2.5);
    puff(ctx, a, b, r, palette);
  }
  ctx.globalAlpha = alpha;
  if (strength > 0) {
    for (const i of [-1, 1, 0]) {
      const phase = t * 10 + i * 8;
      const h = (14 - Math.abs(i) * 5 + 2 * Math.sin(phase) + Math.cos(phase * 0.58)) * strength;
      flame(ctx, x + i * 3, y, Math.round(h), phase);
    }
    ctx.fillStyle = '#ffbc35';
    for (let i = 0; i < 3; i++) {
      const q = (t * 1.2 + i / 3) % 1;
      if (q < 0.72 && strength > 0.6)
        ctx.fillRect(x + 3 * (i - 1) + Math.round(q * 5), y - 8 - Math.round(q * 14), 1, 1);
    }
  }
  if (fire && age >= 18 && age < 23) spray(ctx, x, y, t);
  ctx.restore();
}
