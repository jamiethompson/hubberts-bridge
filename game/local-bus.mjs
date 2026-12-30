import { position } from './geometry.mjs';

// Each local unit is about one quarter of a metre. Coordinates on the
// bodywork are longitudinal (a), nearside (b) and height above the road (z).
const fleet = {
  B5X: { height: 15, paint: 0xf02933, roof: 0xff5a56, trim: 0x2347af },
  '36': { height: 16, paint: 0xfffdf5, roof: 0xfffaf2, trim: 0x172d52 },
  M3: { height: 21, paint: 0xfefdf5, roof: 0xf5f6ec, trim: 0x179be3 },
};
const glyphs = {
  B: [6, 5, 6, 5, 6], 5: [7, 4, 7, 1, 7], X: [5, 5, 2, 5, 5],
  3: [7, 1, 7, 1, 7], 6: [7, 4, 7, 5, 7], M: [5, 7, 7, 5, 5],
};
const size = 80, half = size / 2;
const cache = new Map();
const ink = 0x152030, glass = 0x29435a, steel = 0xacbec7, gold = 0xffb934;
const coats = [0x7e3c40, 0x176a7b, 0x37356c, 0xc97829, 0xab2c49, 0x20417b, 0x2d825d];
const faces = [0xcd855f, 0xffce99, 0x9f5d40, 0xffb97f];
function sprite(target, route, angle, light, doors, riders) {
  const key = [route, angle, light, doors, riders].join('/');
  if (cache.has(key)) return cache.get(key);
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(size, size)
    : typeof document !== 'undefined' ? document.createElement('canvas') : new target.constructor(size, size);
  canvas.width = canvas.height = size;
  const paintCtx = canvas.getContext('2d'), frame = paintCtx.createImageData(size, size);
  const q = Math.cos(angle) + Math.sin(angle), r = Math.sin(angle) - Math.cos(angle);
  const { height: h, roof, paint, trim } = fleet[route];
  const red = route === 'B5X', double = route === 'M3', coach = route === '36';
  const dark = 1 - light;
  const lit = light < 0.55;
  const base = double ? 6 : coach ? 8 : 7;
  function side(a, b, z) {
    const wheel = Math.hypot(a - (a > 0 ? 13 : -14), z - 2.5);
    if (wheel < 3) return wheel < 0.7 ? 0x4c5461 : wheel < 1.7 ? steel : 0x161a25;
    if (z < 1.55) return 0;
    if (z < 2.15 || wheel < 3.3) return ink;
    if (z > h - 1.3) return double && a > 21 ? trim : paint;
    // Folding doors open on the kerb side only. The yellow stair
    // nosings stay visible inside the entrance while passengers board.
    if (a > 16.6 && b > 0 && a < 23 && z < 13.5) {
      if (a < 17.5 || a > 22.2) return ink;
      if (doors) return z < 6 ? (Math.floor(z) % 2 ? gold : ink) : z > 11.7 ? 0xffe7a1 : 0x453631;
      return Math.abs(a - 20) < 0.5 || z < 3.2 || z > 12.5 ? ink : z > 10 ? 0x4e7088 : 0x213749;
    }
    const deck = double && z > 13.5;
    const lo = deck ? 14 : base;
    const hi = double && !deck ? 12 : h - 1.2;
    if (z >= lo && z <= hi) {
      const cell = Math.floor((a + 24) / 6);
      const dx = (a + 24) % 6;
      if (dx < 0.8 || z < lo + 0.6 || z > hi - 0.5 || a > 23.3) return ink;
      const seat = deck ? (cell * 3 + 2) % 7 + 7 : cell * 3 % 7;
      if ((seat < riders || cell === 7 && !deck && b < 0) && Math.abs(dx - 3.2) < 1.25) {
        if (z < lo + 1.65) return coats[seat % 7];
        if (z < lo + 3.4) return faces[seat % 4];
        if (z < lo + 4.3) return 0x332733;
      }
      return lit ? z > hi - 2 ? 0xffe4a8 : 0xbf9056 : z > hi - 2 || dx < 1.7 ? 0x618499 : glass;
    }
    if (double && z > 11.8 && z < 14) return a > 19 ? trim : 0xdce6eb;
    // Operator wordmarks at this scale are a few strokes and a roundel.
    if (Math.abs(a) < 6 && z > base - 2.7 && z < base - 0.7) {
      if (a < -4) return double ? 0x12b3b5 : red ? 0xfff8ed : gold;
      if (z < base - 1.6 || Math.round(a) % 3) return red ? 0xfff8ed : 0x1d3552;
    }
    if (red) {
      const sweep = a - z * 0.53;
      if (sweep < -19) return trim;
      if (sweep < -10) return Math.floor(sweep) % 2 ? 0xfde44d : 0xffb832;
      return z < 4 ? trim : paint;
    }
    if (double) {
      if (a > 19 - z * 0.3) return trim;
      if (a < -20 + z) return 0xff861e;
      if (a < -16 + z) return 0x08bcad;
      if (a < -11 + z * 0.7) return trim;
    }
    if (coach) {
      const arc = z + (a + 6) * 0.31;
      if (a < -5 && arc < 3) return arc > 2 ? gold : trim;
      if (z < 2.9) return gold;
      if (z < 4.5 && Math.round(a) % 8 === 0) return steel;
    }
    return paint;
  }
  function end(b, z, front) {
    if (z < 1.6) return 0;
    const abs = Math.abs(b);
    if (z < 2.3) return ink;
    if (z < 3.6 && abs < 2) return front ? 0xfffceb : 0xffce32;
    if (z < 4.8 && abs > 3.2) return front ? 0xffffdc : 0xfa3932;
    if (z < 4 && !coach) return trim;
    if (abs > 4.5 || z > h - 1) return double ? trim : paint;
    if (z > (front ? 5.6 : 8) && !(double && z > 12.3 && z < 14.1)) {
      if (abs > 4 || z > h - 2.1) return ink;
      if (front && b < -1 && b > -3 && z > 6 && z < 9) return z < 7.5 ? 0x285598 : 0xffbc86;
      return lit ? (z > 12.5 && double ? 0xf8cf87 : 0x524540) : (z + 0.6 * b) % 7 < 2 ? 0x658599 : glass;
    }
    if (!front && z > 4 && z < 7 && abs < 3.7) return Math.floor(z) % 2 ? 0x404854 : ink;
    return double && z > 10 ? trim : paint;
  }
  function top(a, b) {
    if (Math.abs(a) > 23 || Math.abs(b) > 4.65) return double ? trim : paint;
    if (Math.abs(b) > 4) return red ? 0xff9489 : 0xc1d1d7;
    if (a > -17 && a < -6 && Math.abs(b) < 3.2) {
      if (Math.abs(b) > 2.5 || a < -16.2 || a > -7) return steel;
      return Math.floor(a) % 2 ? 0x758696 : 0xdce4e6;
    }
    if (a > 7 && a < 13 && Math.abs(b) < 2.4) return a < 8 || Math.abs(b) > 1.55 ? 0x8095a1 : 0xd5dde1;
    return roof;
  }
  // Project each pixel back through the bounding box, taking the first
  // visible plane. This also works when a turn puts the bus exactly end-on.
  for (let y = -39; y <= 19; y++) for (let x = -36; x <= 36; x++) {
    const i = ((y + half) * size + x + half) * 4;
    const a0 = q * x / 2 + r * y, b0 = r * x / 2 - q * y;
    if (Math.abs(a0) < 25 && Math.abs(b0) < 6.5) frame.data[i + 3] = 88;
    const endZ = Math.abs(r) < 1e-6 ? Infinity : (Math.sign(r) * 24 - a0) / r;
    const sideZ = Math.abs(q) < 1e-6 ? Infinity : (b0 + Math.sign(q) * 5.5) / q;
    const z = Math.min(endZ, sideZ, h);
    if (z < 0) continue;
    const a = a0 + r * z, b = b0 - q * z;
    if (Math.abs(a) > 24.00001 || Math.abs(b) > 5.50001) continue;
    const colour = z === h ? top(a, b) : z === sideZ ? side(a, b, z) : end(b, z, r > 0);
    if (!colour) continue;
    const warm = lit && (colour === 0xffe4a8 || colour === 0xbf9056 || colour === 0xf8cf87);
    const shade = z === h || warm ? 1 : z === sideZ ? 0.95 : 0.86;
    const night = warm ? 0 : dark;
    frame.data[i] = (colour >> 16) * shade * (1 - 0.44 * night);
    frame.data[i + 1] = ((colour >> 8) & 255) * shade * (1 - 0.36 * night) + 4 * night;
    frame.data[i + 2] = (colour & 255) * shade * (1 - 0.19 * night) + 11 * night;
    frame.data[i + 3] = 255;
  }
  paintCtx.putImageData(frame, 0, 0);
  // Set each LED column on the face of the bus so the type stays crisp.
  function display(a, b, z, slope) {
    const cx = Math.round(half + q * a + r * b);
    const cy = Math.round(half + (r * a - q * b) / 2 - z);
    const w = 2 * route.length;
    for (let col = -w; col <= w; col++) {
      const x = cx + col, y = cy + Math.round(col * slope);
      paintCtx.fillStyle = '#101927';
      paintCtx.fillRect(x, y - 3, 1, 7);
      const n = col + w - 1;
      if (n < 0 || n % 4 === 3) continue;
      const letter = glyphs[route[Math.floor(n / 4)]];
      paintCtx.fillStyle = lit ? '#ffdd6b' : '#ffb939';
      for (let k = 0; k < 5; k++) if (letter[k] & (4 >> (n % 4))) paintCtx.fillRect(x, y - 2 + k, 1, 1);
    }
  }
  if (Math.abs(q) > 0.82) display(7, -Math.sign(q) * 5.5, base + 3, r / (2 * q));
  if (Math.abs(r) > (red ? 1.18 : 0.93)) display(Math.sign(r) * 24, 0, double ? 11 : h - 4.5, -q / (2 * r));
  if (cache.size >= 128) cache.delete(cache.keys().next().value);
  cache.set(key, canvas);
  return canvas;
}
export function drawBus(ctx, [u, v, du, dv], light, time, bus, reduced = false) {
  const [x, y] = position(u, v);
  const angle = Math.round(Math.atan2(dv, du) * 32 / Math.PI) * Math.PI / 32;
  const q = Math.cos(angle) + Math.sin(angle), r = Math.sin(angle) - Math.cos(angle);
  const at = (a, b, z) => [x + Math.round(q * a + r * b), y + Math.round((r * a - q * b) / 2 - z)];
  const riders = Math.max(0, Math.min(Math.round(bus.passengers || 0), bus.route === 'M3' ? 14 : 7));
  if (light < 0.55) {
    const [lx, ly] = at(31, 0, 0);
    const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, 13);
    halo.addColorStop(0, '#ffecaf75');
    halo.addColorStop(1, '#ffecaf00');
    ctx.fillStyle = halo;
    ctx.fillRect(lx - 13, ly - 13, 26, 26);
  }
  const art = sprite(ctx.canvas, bus.route, angle, Math.round(light * 12) / 12, !!bus.doors, riders);
  ctx.drawImage(art, x - half, y - half);
  if (Math.abs(r) > 0.35) for (const b of [-4, 4]) {
    const [lx, ly] = at(Math.sign(r) * 24, b, 3.8);
    ctx.fillStyle = r > 0 ? '#fffdd9' : bus.speed < 1 ? '#ff3823' : '#b42933';
    ctx.fillRect(lx - 1, ly, 2, 1);
    if (bus.doors && b > 0 && (reduced || Math.sin(time * 6.5) > 0)) {
      ctx.fillStyle = '#ffb52c';
      ctx.fillRect(lx - 1, ly - 1, 2, 1);
    }
  }
}
export function drawBusFlag(ctx, u, v, light) {
  const [x, y] = position(u, v);
  const night = light < 0.55;
  ctx.fillStyle = '#323c4a';
  ctx.fillRect(x - 1, y - 17, 2, 18);
  ctx.fillRect(x - 2, y - 2, 4, 3);
  ctx.fillRect(x - 1, y - 18, 9, 7);
  ctx.fillRect(x - 1, y - 10, 5, 6);
  ctx.fillStyle = night ? '#a8acb4' : '#fff7e7';
  ctx.fillRect(x - 1, y - 17, 1, 15);
  ctx.fillRect(x, y - 9, 3, 4);
  ctx.fillStyle = night ? '#b17c29' : '#ffd449';
  ctx.fillRect(x, y - 17, 7, 5);
  ctx.fillStyle = '#212f42';
  ctx.fillRect(x + 1, y - 16, 5, 3);
  ctx.fillRect(x, y - 8, 2, 1);
  ctx.fillStyle = night ? '#b17c29' : '#ffd449';
  ctx.fillRect(x + 2, y - 15, 3, 1);
}
