import { position } from './geometry.mjs';

// Sleafordian Volvo B8R / Plaxton Panther. The operator worked Grimsby to
// Lincoln rail replacement in 2022. Its use at Hubberts Bridge is simulated.
// https://www.flickr.com/photos/188681772@N07/51924080789/
// White body, gold front lettering, deep glazing, navy and gold rear sweeps,
// chrome hubs, white mirrors and a destination box behind the entrance.
// https://www.alexander-dennis.com/sleafordian-coaches-takes-delivery-of-new-plaxton-panther-coach-in-memory-of-late-co-founder/
// https://hillscoachsales.com/shop/coach-sales/2017-volvo-b8r-plaxton-panther-2-53-39-seat-exec-psvar/
// Amber double arrow on a replacement bus display, general UK example.
// https://www.arrivarts.com/careers/
const ink = 0x111927, glass = 0x21364a, sky = 0x53748a, navy = 0x17294e;
const white = 0xf9faf8, silver = 0xbac9d0, gold = 0xe3ab32, amber = 0xffb631;
const cabin = 0xefcb90, step = 0xffd561;
const arrow = [0b0011000, 0b1111111, 0b0001100, 0b0011000, 0b1111111, 0b0001100];
// Seven windows are visible from either bank. Most seats are behind the
// aisle. Keep the seats used for the local pick-up and set-down visible.
const windowSeats = [1, 3, 5, 7, 8, 9, 12];
const cache = new Map();

function coach(target, angle, daylight, doors, riders, destination) {
  const key = [angle, daylight, doors, riders, destination].join('/');
  if (cache.has(key)) return cache.get(key);
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(80, 80)
    : typeof document !== 'undefined' ? document.createElement('canvas') : new target.constructor(80, 80);
  canvas.width = canvas.height = 80;
  const ctx = canvas.getContext('2d'), frame = ctx.createImageData(80, 80);
  const q = Math.cos(angle) + Math.sin(angle), r = Math.sin(angle) - Math.cos(angle);
  const night = daylight < 0.55;

  function flank(a, b, z) {
    const d = Math.hypot(a - (a > 0 ? 13 : -13), z - 2.5);
    if (d < 3) return d < 0.8 ? sky : d < 1.75 ? silver : ink;
    if (z < 1.35) return 0;
    if (z < 2 || d < 3.35) return ink;
    if (z > 14) return white;
    if (a > 17 && b > 0) {
      if (a > 22.5 || a < 18 || z > 13) return ink;
      if (doors) return z < 6 ? (Math.floor(z) % 2 ? step : ink) : z > 12 ? cabin : 0x473e3b;
      return z < 3 || Math.abs(z - 8) < 0.5 ? ink : z > 11 ? sky : glass;
    }
    if (a > 17 && z > 5.5) {
      if (Math.abs(a - 20) < 1.25 && z < 10) return z < 8 ? navy : 0xeab087;
      return z > 11 ? sky : glass;
    }
    if (z >= 8.7) {
      const col = Math.floor((a + 24) / 6), x = (a + 24) % 6;
      if (z < 9.3 || z > 13.5 || x < 0.8) return ink;
      if (col * 3 % 7 < riders && Math.abs(x - 3) < 1.1)
        return z < 10.5 ? navy : z < 12 ? (col % 2 ? 0xeeb283 : 0xb57d5b) : ink;
      return z > 12 || x < 1.6 ? (night ? cabin : sky) : night ? 0x715a4e : glass;
    }
    // Tiny amber strokes on the entrance display, one column per letter.
    if (b > 0 && a > 8 && a < 17 && z > 5.8) {
      const ch = destination[16 - Math.floor(a)];
      return ch && z > 6.55 && z < 8 && (z < 7.5 || /[BFHIKLST]/.test(ch)) ? amber : ink;
    }
    // Sleafordian's wordmark and smaller line below.
    if (Math.abs(a) < 7.8 && z > 4.5 && z < 7.9) {
      if (z < 5.5) return Math.abs(a) < 5.5 ? silver : white;
      return Math.round(a) % 3 || z > 6.5 && z < 7.3 ? navy : white;
    }
    const sweep = z + (a + 10) * 0.34;
    if (a < -9 && sweep < 4.7) return sweep > 3.3 ? navy : sweep > 2.4 ? white : sweep > 1.4 ? gold : navy;
    if (z < 2.8) return gold;
    if (z < 4.3 && Math.round(a) % 8 === 0) return silver;
    return white;
  }

  function end(b, z, front) {
    if (z < 1.35) return 0;
    if (z < 2) return ink;
    const edge = Math.abs(b);
    if (z < 3.3 && edge < 1.7) return front ? 0xfffceb : 0xffcd35;
    if (edge > 3.4 && z < (front ? 5 : 7)) return front ? silver : 0xa51e2d;
    if (!front && z < 6 && edge < 3.4) return Math.floor(z) % 2 ? ink : 0x64707f;
    if (z > 14 || edge > 4.8) return white;
    if (z < (front ? 5 : 8)) return white;
    if (z < 6 && edge < 3.5) return gold;
    if (z < 7 || edge > 4) return ink;
    return z > 12 || (z + b * 0.5) % 7 < 2 ? sky : glass;
  }

  function roof(a, b) {
    if (Math.abs(b) > 4.5 || Math.abs(a) > 23) return silver;
    if (a > -15 && a < -4 && Math.abs(b) < 3.5)
      return Math.abs(b) > 2.5 || Math.floor(a) % 2 ? silver : 0x81919f;
    if (a > 7 && a < 13 && Math.abs(b) < 2.5) return a < 8 || Math.abs(b) > 1.5 ? sky : silver;
    return white;
  }

  function dot(x, y, colour, shade = 1) {
    const i = ((y + 40) * 80 + x + 40) * 4;
    const dark = colour === cabin || colour === step || colour === amber ? 0 : 1 - daylight;
    frame.data[i] = (colour >> 16) * shade * (1 - 0.44 * dark);
    frame.data[i + 1] = ((colour >> 8) & 255) * shade * (1 - 0.36 * dark) + 4 * dark;
    frame.data[i + 2] = (colour & 255) * shade * (1 - 0.19 * dark) + 11 * dark;
    frame.data[i + 3] = 255;
  }

  // Inverse projection on the same quarter-metre grid as local-bus.mjs.
  // Positive b is the UK kerb side. The entrance stays at a = 20.
  for (let y = -34; y <= 19; y++) for (let x = -37; x <= 37; x++) {
    const a0 = q * x / 2 + r * y, b0 = r * x / 2 - q * y;
    if (Math.abs(a0) < 25 && Math.abs(b0) < 6.5) frame.data[((y + 40) * 80 + x + 40) * 4 + 3] = 88;
    const side = Math.abs(q) < 1e-6 ? Infinity : (b0 + Math.sign(q) * 5.5) / q;
    const nose = Math.abs(r) < 1e-6 ? Infinity : (Math.sign(r) * 24 - a0) / r;
    const z = Math.min(side, nose, 15);
    if (z < 0) continue;
    const a = a0 + r * z, b = b0 - q * z;
    if (Math.abs(a) > 24.00001 || Math.abs(b) > 5.50001) continue;
    const colour = z === 15 ? roof(a, b) : z === side ? flank(a, b, z) : end(b, z, r > 0);
    if (colour) dot(x, y, colour, z === 15 ? 1 : z === side ? 0.95 : 0.86);
  }
  if (Math.abs(r) >= 0.9) {
    const a = Math.sign(r) * 24;
    for (let col = -4; col <= 4; col++) for (let row = -3; row < 3; row++) {
      const led = arrow[row + 3] & (128 >> (col + 4));
      dot(Math.round(q * a) + col, Math.round((r * a - q * col / r) / 2) - 11 + row, led ? amber : ink);
    }
  }
  // The high mirror arms project from the corners of the windscreen.
  for (const sign of [-1, 1]) {
    if (r < 0 && q * sign > 0) continue;
    for (let i = 0; i <= 2; i += 0.25) {
      const a = 23 + i, b = sign * (5 + 0.85 * i);
      const x = Math.round(q * a + r * b), y = Math.round((r * a - q * b) / 2) - 13;
      dot(x, y, white);
      if (i === 2) {
        dot(x, y + 1, silver);
        dot(x, y + 2, r > 0 ? silver : ink);
        dot(x, y + 3, ink);
      }
    }
  }
  ctx.putImageData(frame, 0, 0);
  if (cache.size >= 96) cache.delete(cache.keys().next().value);
  cache.set(key, canvas);
  return canvas;
}

export function drawReplacement(ctx, [u, v, du, dv], light, time, car, reduced = false) {
  const [x, y] = position(u, v);
  const angle = Math.round(Math.atan2(dv, du) * 32 / Math.PI) * Math.PI / 32;
  const q = Math.cos(angle) + Math.sin(angle), r = Math.sin(angle) - Math.cos(angle);
  const at = (a, b, z) => [x + Math.round(q * a + r * b), y + Math.round((r * a - q * b) / 2 - z)];
  const riders = windowSeats.filter(seat => seat <= car.passengers).length;
  if (light < 0.55) {
    const [lx, ly] = at(31, 0, 0);
    const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, 13);
    halo.addColorStop(0, '#ffecaf75');
    halo.addColorStop(1, '#ffecaf00');
    ctx.fillStyle = halo;
    ctx.fillRect(lx - 13, ly - 13, 26, 26);
  }
  const art = coach(ctx.canvas, angle, Math.round(light * 12) / 12, !!car.doors, riders,
    (car.destination || '').toUpperCase().slice(0, 9));
  ctx.drawImage(art, x - 40, y - 40);
  if (Math.abs(r) > 0.35) for (const b of [-4, 4]) {
    const [lx, ly] = at(Math.sign(r) * 24, b, 3.8);
    ctx.fillStyle = r > 0 ? '#fffdd9' : car.speed < 1 ? '#ff3823' : '#b42933';
    ctx.fillRect(lx - 1, ly, 2, 1);
    if ((car.hazards || car.doors && b > 0) && (reduced || Math.sin(time * 6.5) > 0)) {
      ctx.fillStyle = '#ffb52c';
      ctx.fillRect(lx - 1, ly - 1, 2, 1);
    }
  }
}
