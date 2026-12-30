import { position } from './geometry.mjs';

// Local vehicle coordinates are forward, left, up. Rasterise a new sprite
// only when a vehicle changes heading or the amount of daylight changes.
const profiles = {
  police: { half: 10.5, width: 4.5, cab: 9, bar: 1, wheels: [-6, 6], paint: 0xf4f6ef, check: 0x174aa8 },
  ambulance: { half: 14.5, width: 5.5, cab: 12, bar: 9, wheels: [-9, 10], paint: 0xffeb42, check: 0x00985e },
  fire: { half: 17.5, width: 6, cab: 15, bar: 14, wheels: [-10, 11], paint: 0xe83932, check: 0xdd2832 },
  recovery: { half: 14.5, width: 5.5, cab: 12, bar: 7, wheels: [-10, 10], paint: 0xf39824, check: 0x3f4c5c },
};
const black = 0x161e29,
  rubber = 0x1c2230,
  blue = 0x154b8f,
  silver = 0xadbac0,
  red = 0xe23734,
  yellow = 0xffec32,
  white = 0xf5f4e7,
  glass = 0x22374a,
  glint = 0x50718a;
const sprites = new Map();
const size = 64;
function sprite(kind, angle, daylight, target) {
  const key = kind + '/' + angle + '/' + daylight;
  if (sprites.has(key)) return sprites.get(key);
  const canvas =
    typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(size, size)
      : typeof document !== 'undefined'
        ? document.createElement('canvas')
        : new target.constructor(size, size);
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'),
    frame = ctx.createImageData(size, size);
  const du = Math.cos(angle),
    dv = Math.sin(angle);
  const q = du + dv,
    r = dv - du;
  const profile = profiles[kind];
  const { half, width: w, cab, paint, check, wheels } = profile;
  const police = kind === 'police',
    fire = kind === 'fire',
    ambulance = kind === 'ambulance',
    recovery = kind === 'recovery';
  const night = 1 - daylight;
  function bodyHeight(a, b) {
    if (Math.abs(a) > half || b > w) return 0;
    if (police) {
      if (b > 3.65 && Math.abs(a) > 9.4) return 0;
      if (a > 4) return Math.max(5, 9 - (a - 4) * 1.3);
      if (a < -6) return Math.max(5, 9 + (a + 6) * 1.1);
      return b > 3.8 ? 6 : 9;
    }
    if (fire) {
      if (a < 3.5) {
        if (b <= 2.5 && a <= 2) return 16;
        return 14;
      }
      return a > 16.6 ? 13 : 15;
    }
    if (a < 4) {
      if (ambulance) return 15;
      if (a < -11 && b < 3.6 && b > 1.8) return 6;
      if (b > 2.7 && b < 4.4 && a > -5) return 9 + a * 0.7;
      if (b < 1.2 && a > -11 && a < 3) return 7 + (a + 11) * 0.38;
      if (a > 2) return 11;
      return 4;
    }
    if (a > 10) return Math.max(6, 12 - (a - 10) * 1.7);
    return b > 4.6 ? 7 : cab;
  }
  function batten(a, z, step = 4, row = 2) {
    return (Math.floor(a / step) + Math.floor(z / row)) & 1 ? yellow : check;
  }
  function stripes(b, z) {
    return Math.floor((Math.abs(b) + z) / 2) & 1 ? yellow : red;
  }
  function roof(a, b, z) {
    if (police) {
      if ((a > 4 && a < 7.8) || (a < -6 && a > -9.5))
        return Math.abs(b) > 3.3 ? paint : a > 4 && a < 5.5 ? glint : glass;
      if (a > 8 && a < 9.5) return blue;
      return a < -5 ? 0xc2cad1 : paint;
    }
    if (fire) {
      if (a < 3.5) {
        // Aluminium ladders and hose bed on top of the appliance.
        if (Math.abs(b) > 4.9) return red;
        if (Math.abs(b) > 2.5) return a < -13 ? 0xe55538 : 0x5d626a;
        if (Math.abs(b) > 1.45) return white;
        return Math.floor(a + 18) % 3 === 0 ? silver : black;
      }
      if (a > 16.5) return glass;
      return a < 5 ? 0xb32027 : paint;
    }
    if (a >= 4) {
      if (a > 10 && a < 13.6) return Math.abs(b) > 4 ? paint : a < 11 ? glint : glass;
      return paint;
    }
    if (ambulance) {
      if (a < -13 && Math.abs(b) > 3.2) return blue;
      if (a > -7 && a < -2 && Math.abs(b) < 2.2) return Math.abs(b) < 1.2 ? 0xacbfb6 : white;
      return a > 2 ? 0xffda33 : 0xf7f6e0;
    }
    if (z > 4) return Math.abs(b) < 1.5 ? 0xffba36 : 0x535f65;
    if (Math.abs(b) > 4.4) return yellow;
    return Math.floor(a / 2) & 1 ? 0x74838b : 0x536473;
  }
  function panel(a, b, z, face) {
    const nearWheel = Math.min(Math.abs(a - wheels[0]), Math.abs(a - wheels[1]));
    const radius = fire ? 2.6 : police ? 1.8 : 2.2;
    if (face === 'side') {
      const d = Math.hypot(nearWheel, z - radius);
      if (d < radius + 0.35) return d < radius * 0.48 ? silver : rubber;
    }
    if (z < 1.9) return black;
    if (face === 'top') return roof(a, b, z);
    if (face === 'rear') {
      if (z < 3.8 && Math.abs(b) < 1.7) return yellow;
      if (Math.abs(b) > w - 1.2 && z < 5.7) return z > 4.4 ? 0xffac25 : 0xff362e;
      if (police && z > 5.4) return glass;
      if (ambulance && z > 8 && z < 12 && Math.abs(b) > 0.7 && Math.abs(b) < 4.1) return glass;
      if (fire && z > 6 && Math.abs(b) < 3.3 && z < 12) return Math.floor(z) % 2 ? silver : 0x89959f;
      if (recovery && z > 4) return 0x687783;
      return stripes(b, z);
    }
    if (face === 'front') {
      if (z > cab - 1.6) return paint;
      if (z > (fire ? 8 : police ? 5 : 6)) return Math.abs(b) > w - 1.2 ? paint : z > cab - 3 ? glint : glass;
      if (z < 4.7 && Math.abs(b) > w - 2.15) return 0xfff6bb;
      if (z < 5.5 && Math.abs(b) < w - 2) return z < 3 && Math.abs(b) < 1.3 ? white : black;
      return paint;
    }
    if (police) {
      if (z > 6) return Math.abs(a) < 0.7 || a < -6 ? black : z > 7.3 ? glint : glass;
      return batten(a + 10, z - 2, 3.7, 2);
    }
    if (recovery && a < 4) {
      if (z < 4) return Math.floor((a + z) / 2) & 1 ? black : yellow;
      return Math.abs(b) < 1.5 ? paint : 0x465665;
    }
    if (fire && a < 3.5) {
      if (z < 4.4) return batten(a + 17, z, 5, 3);
      if (z > 12.4 || Math.abs(a + 9) < 0.8 || Math.abs(a + 2) < 0.8 || a < -16 || a > 2) return red;
      if (z < 5.6) return 0x54585d;
      return Math.floor(z) % 2 ? 0xa7b1ba : 0xc6cecd;
    }
    if (ambulance && a < 4) {
      if (z < 8.3) return batten(a + 14, z - 2.1, 5.5, 3);
      if (z > 13.9) return check;
      if (Math.abs(a + 6.5) < 2.3 && Math.abs(z - 11) < 1.95)
        return Math.abs(a + 6.5) < 0.8 || Math.abs(z - 11) < 0.7 ? check : paint;
      if (a > -0.7 && a < 2.7 && z > 9 && z < 12.5) return glass;
      return paint;
    }
    // Crew cab windows and reflective strips.
    if (z > cab - 1.3) return paint;
    if (z > cab - 5.8) {
      if (a < 5 || (fire && Math.abs(a - 10) < 0.85) || a > (fire ? 16 : 12)) return paint;
      return z > cab - 2.75 ? glint : glass;
    }
    if (fire) return z > 6 && z < 7.75 ? white : z < 4.4 ? batten(a, z) : paint;
    if (recovery) return z < 4 ? black : paint;
    return batten(a - 3, z - 2, 4, 2.3);
  }
  // Trace orthographic rays down to each vehicle's stepped profile. This
  // keeps the chevrons and glass attached as vehicles turn into the junction.
  for (let y = -31; y < 17; y++)
    for (let x = -27; x <= 27; x++) {
      const i = ((y + 32) * size + x + 32) * 4;
      const a0 = q * x * 0.5 + r * y,
        b0 = r * x * 0.5 - q * y;
      if (Math.abs(a0) < half + 1 && Math.abs(b0) < w + 0.8) frame.data[i + 3] = 88;
      for (let z = 16; z >= 0.5; z -= 0.5) {
        const a = a0 + r * z,
          b = b0 - q * z;
        const h = bodyHeight(a, Math.abs(b));
        if (z > h) continue;
        const edge = police && z > 5.3 ? 3.8 : !police && !fire && a >= 4 && z > 7 ? 4.6 : w;
        let face = 'side';
        if (z >= h - 0.49) face = 'top';
        else if (
          Math.abs(r) > 0.001 &&
          ((half - Math.abs(a)) * Math.abs(q) < (edge - Math.abs(b)) * Math.abs(r) ||
            (a < 4 && r > 0 && !fire && !police && 4 - a < 1.3 && z > 12) ||
            (a > 3.5 && r < 0 && recovery && a < 5 && z > 6))
        )
          face = r > 0 ? 'front' : 'rear';
        if (z < 1.9 && face !== 'side') break;
        const shade = face === 'top' ? 1 : face === 'side' ? 0.9 : 0.83;
        const colour = panel(a, b, z, face);
        frame.data[i] = (colour >> 16) * shade * (1 - 0.44 * night);
        frame.data[i + 1] = ((colour >> 8) & 255) * shade * (1 - 0.36 * night) + 4 * night;
        frame.data[i + 2] = (colour & 255) * shade * (1 - 0.19 * night) + 11 * night;
        frame.data[i + 3] = 255;
        break;
      }
    }
  ctx.putImageData(frame, 0, 0);
  if (sprites.size >= 128) sprites.delete(sprites.keys().next().value);
  sprites.set(key, canvas);
  return canvas;
}
export function drawUnit(ctx, type, [u, v, du, dv], light, time, mode, reduced = false) {
  const [x, y] = position(u, v);
  const { half, width, cab, bar } = profiles[type];
  const angle = (Math.round((Math.atan2(dv, du) * 32) / Math.PI) * Math.PI) / 32;
  const q = Math.cos(angle) + Math.sin(angle),
    r = Math.sin(angle) - Math.cos(angle);
  const at = (a, b, z) => [x + Math.round(q * a + r * b), y + Math.round((r * a - q * b) * 0.5 - z)];
  const pulse = reduced ? 0 : Math.sin(time * 6.6 + half);
  function halo(cx, cy, radius, tint, gain) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    g.addColorStop(
      0,
      tint +
        Math.round(gain * 255)
          .toString(16)
          .padStart(2, '0'),
    );
    g.addColorStop(1, tint + '00');
    ctx.fillStyle = g;
    ctx.fillRect(cx - radius, cy - radius, 2 * radius, 2 * radius);
  }
  function mark(a, b, z, colour, w = 2, h = 2) {
    const [cx, cy] = at(a, b, z);
    ctx.fillStyle = colour;
    ctx.fillRect(cx - 1, cy - 1, w, h);
    return [cx, cy];
  }
  if (light < 0.6 && mode !== 'off') halo(...at(half + 5, 0, 0), 11, '#ffdb82', 0.25);
  ctx.drawImage(sprite(type, angle, Math.round(light * 12) / 12, ctx.canvas), x - 32, y - 32);
  const amber = type === 'recovery' || mode === 'amber';
  const redRear = mode === 'rear';
  const lens = redRear ? '#ed323e' : amber ? '#ffae28' : '#2187ff';
  const tint = redRear ? '#ff3643' : amber ? '#ff9726' : '#198fff';
  const active = mode !== 'off';
  for (let j = -3; j <= 3; j += 0.5) mark(bar, j, cab + 1, amber ? '#925011' : '#123a63');
  for (const k of [-1, 1]) {
    const strength = 0.64 + 0.3 * pulse * k;
    if (Math.abs(r) > 0.23) mark(Math.sign(r) * half, k * (width - 1.35), 3.5, r > 0 ? '#fff5bd' : '#ff4237');
    const [bx, by] = mark(bar, k * 2.5, cab + 1, active ? lens : amber ? '#9e6025' : '#2673bd', 3, 2);
    if (!active) continue;
    halo(bx, by, 7 + (1 - light) * 4, tint, strength * 0.64);
    ctx.fillStyle = strength > 0.65 ? '#fffef6' : amber ? '#ffd271' : redRear ? '#ff8f74' : '#95e8ff';
    ctx.fillRect(bx, by - 1, 2, 1);
    if ((type === 'fire' || type === 'ambulance') && !redRear)
      mark(-half + 1, k * (width - 1), type === 'fire' ? 14 : 15, lens);
  }
}
