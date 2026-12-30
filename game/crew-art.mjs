import { position } from './geometry.mjs';

// The reflective strips stay brighter than ordinary fabric after dark.
const fabric = {
  ink: 0x171e30,
  shade: 0x223348,
  denim: 0x394a64,
  boot: 0x1b2026,
  checker: 0xe4ecf8,
  tape: 0xfffef2,
  silver: 0xa3b2b2,
  blue: 0x23488a,
  lime: 0xe6ff28,
  chartreuse: 0x9eb634,
  skin: 0xf2b784,
  chin: 0xb5704d,
  hair: 0x674237,
  cream: 0xfee4b6,
  copper: 0xa54a31,
  pale: 0xf0c99a,
  brown: 0x8d5238,
  forest: 0x114a45,
  green: 0x168264,
  mint: 0x40ae89,
  aqua: 0x56d6ea,
  buff: 0xba9060,
  ochre: 0x856039,
  helmet: 0xffcc32,
  brim: 0xffef95,
  orange: 0xff7323,
  rust: 0xb2341d,
  coral: 0xef3c2b,
  scarlet: 0xc32629,
  violet: 0x8073c1,
  plum: 0x564d93,
  glass: 0x91c3d0,
  tyre: 0x253339,
  steel: 0x607485,
  bag: 0x076c59,
  mattress: 0xf2ac26,
};
const colours = new Map();
function palette(light) {
  const index = Math.round(light * 24);
  if (colours.has(index)) return colours.get(index);
  const p = {};
  for (const [key, value] of Object.entries(fabric)) {
    const dark =
      (1 - index / 24) *
      (['checker', 'tape', 'helmet', 'lime', 'aqua', 'orange', 'coral', 'scarlet'].includes(key) ? 0.33 : 1);
    const channels = [16, 8, 0].map((shift, i) =>
      Math.round(((value >> shift) & 255) * (1 - [0.52, 0.44, 0.23][i] * dark) + [1, 6, 17][i] * dark),
    );
    p[key] = 'rgb(' + channels.join(',') + ')';
  }
  colours.set(index, p);
  return p;
}
const uniforms = {
  police: ['lime', 'chartreuse', 'shade', 'skin', 'ink'],
  fire: ['buff', 'ochre', 'ochre', 'pale', 'boot'],
  medic: ['green', 'forest', 'forest', 'brown', 'aqua'],
  recovery: ['orange', 'rust', 'denim', 'skin', 'ink'],
  driver: ['violet', 'plum', 'denim', 'pale', 'skin'],
};

export function drawCrew(ctx, role, [u, v, du = 1, dv = 0], light, time, action = 'stand', reduced = false) {
  const [x, y] = position(u, v);
  const p = palette(light);
  const [jacket, dark, leg, face, hand] = uniforms[role];
  const side = du + dv >= 0 ? 1 : -1,
    away = dv < du;
  // Local x runs towards the person's gaze, z measures pixels above their feet.
  function dot(a, z, c, w = 1, h = 1) {
    ctx.fillStyle = p[c] || c;
    ctx.fillRect(x + side * a - (side < 0 ? w - 1 : 0), y - z, w, h);
  }
  const walking = action === 'walk' && !reduced;
  const stride = walking ? Math.round(Math.sin(time * 10)) : 0;
  const kneel = action === 'kneel';
  const inspect = action === 'inspect';
  const squat = kneel ? 3 : inspect ? 1 : 0;
  const lean = kneel ? 1 : inspect ? 2 : 0;
  const shoulder = 8 - squat;
  const turn = action === 'talk' && !reduced && Math.cos(time * 4) > 0;
  dot(-2, 0, '#0a152e69', 7, 1);
  dot(-1, 1, '#181c3157', 5, 1);
  if (kneel) {
    dot(-3, 1, 'boot', 2, 2);
    dot(-2, 1, leg, 5, 2);
    dot(1, 2, leg, 3);
    dot(3, 1, leg);
    dot(3, 0, 'boot', 2);
  } else {
    for (let i = -1; i <= 1; i += 2) {
      const foot = i * (1 + stride);
      const h = stride === -1 && i > 0 ? 1 : 0;
      dot(i, 4, leg, 1, 2);
      if (stride) dot(i, 2, leg);
      dot(foot, 2, leg, 1, 2 - h);
      dot(foot, h, 'boot', 2);
      if (role === 'fire') dot(foot, 2, 'lime');
    }
  }
  const arm = (z, c, w = 1, h = 1) => dot(lean + 2, shoulder + z, c, w, h);
  arm(0, dark, 1, 3);
  arm(-3, hand);
  dot(-1, shoulder - 1, dark, 4, 4);
  dot(lean - 1, shoulder, jacket, 4, 3);
  dot(0, shoulder - 2, jacket, 3, 2);
  if (role !== 'driver') {
    dot(0, shoulder - 3, 'tape', 3);
    dot(lean, shoulder, 'silver', 1, 2);
    if (role === 'police') {
      dot(lean, shoulder - 1, 'blue', 3);
      dot(lean + 1, shoulder - 1, 'checker');
    }
    if (role === 'medic') dot(lean + 1, shoulder, 'lime', 2);
    if (role === 'fire') dot(lean, shoulder - 2, 'lime', 3);
  }
  // Head in three-quarter profile. A cap band and a helmet silhouette
  // help distinguish police and firefighters when seen from behind.
  const head = lean + (inspect ? 1 : 0),
    top = shoulder + 3 + (inspect ? 0 : 1);
  const hair = role === 'driver' ? 'copper' : 'hair';
  dot(head - 1, top - 1, away ? hair : face, 3, 3);
  dot(head - 1, top - 2, hair);
  dot(head + 1, top - 2, away ? face : 'ink');
  if (!away) dot(head, top - 3, face, 2);
  if (role === 'police' || role === 'recovery') {
    dot(head - 1, top, 'ink', 3);
    dot(head - 2, top - 1, 'ink', 5);
    if (role === 'police') {
      dot(head - 1, top - 1, 'checker');
      dot(head + 1, top - 1, 'checker');
    }
    dot(head + 1, top - 2, 'shade', 2);
    if (!away) dot(head, top - 2, 'ink');
  } else if (role === 'fire') {
    dot(head - 1, top, 'brim', 3);
    dot(head - 2, top - 1, 'helmet', 5, 2);
    dot(head - 2, top - 2, 'brim', 6);
    dot(head, top - 1, 'ink', 2);
    dot(head - 1, top - 3, 'boot');
  } else {
    dot(head - 1, top, hair, 3, 2);
    if (role === 'medic') dot(head - 2, top - 1, hair, 1, 2);
    dot(head - 1, top, role === 'driver' ? 'chin' : 'brown');
  }
  // The free hand anchors the pose. The other arm conveys the instruction.
  dot(lean - 2, shoulder, dark, 1, 3);
  dot(lean - 2, shoulder - 2, role === 'driver' ? jacket : 'silver');
  if (stride) dot(lean - 2, shoulder - 3, dark);
  dot(lean - 2 - stride, shoulder - 3, hand);
  if (action === 'stop') {
    arm(0, jacket, 3);
    dot(lean + 4, shoulder + 1, 'tape');
    dot(lean + 4, shoulder + 3, 'cream', 2, 2);
    dot(lean + 5, shoulder + 4, 'cream');
  } else if (action === 'wave') {
    const lift = reduced ? 1 : Math.round(1 + 2 * Math.sin(time * 5.4));
    arm(0, jacket, 3);
    dot(lean + 4, shoulder + Math.sign(lift), 'tape');
    dot(lean + 5, shoulder + Math.round(lift * 0.72), 'cream');
    dot(lean + 6, shoulder + lift, 'cream', 1, 2);
  } else if (action === 'radio') {
    arm(-1, jacket, 2);
    arm(0, 'ink', 1, 2);
    dot(lean + 3, shoulder + 2, 'ink', 1, 3);
    dot(lean + 3, shoulder + 1, 'aqua');
  } else if (turn || kneel || inspect) {
    arm(-1, jacket, 2, 2);
    dot(lean + 3, shoulder - (turn ? 0 : 3), hand, 2);
  } else if (walking) {
    dot(lean + 2 + stride, shoulder - 2, jacket);
    dot(lean + 2 + stride, shoulder - 3, hand);
  }
}

export function drawProp(ctx, type, [u, v, du = 1, dv = 0], light, time, reduced = false) {
  const [x, y] = position(u, v);
  const p = palette(light);
  const dot = (a, z, c, w = 1, h = 1) => {
    ctx.fillStyle = p[c] || c;
    ctx.fillRect(x + a, y - z, w, h);
  };
  switch (type) {
    case 'cone':
      dot(-2, 0, 'tyre', 5);
      dot(-1, 2, 'orange', 3, 2);
      dot(-1, 3, 'tape', 3);
      dot(0, 5, 'orange', 1, 2);
      break;
    case 'closure': {
      // A temporary double-sided folding sign, tipped across the approaching lane.
      const slope = Math.sign(du * du - dv * dv);
      const rise = (i) => Math.round(slope * i * 0.31);
      for (const i of [-6, 6]) {
        dot(i - 1, rise(i), 'tyre', 4);
        dot(i, rise(i) + 5, 'steel', 1, 5);
        dot(i + 1, rise(i) + 5, 'silver', 1, 5);
      }
      for (let i = -9; i <= 9; i++) {
        dot(i, rise(i) + 13, 'ink', 1, 12);
        if (Math.abs(i) < 9) dot(i, rise(i) + 13, 'scarlet', 1, 11);
      }
      // Micro lettering for the two lines of a ROAD CLOSED board.
      const words = [
        ['111 111 010 110', '101 101 101 101', '110 101 111 101', '101 111 101 110'],
        ['11 10 11 11 11 10', '10 10 11 10 11 11', '10 10 11 01 10 11', '11 11 11 11 11 10'],
      ];
      for (const [j, word] of words.entries()) {
        const centre = (word[0].length - 1) / 2,
          step = j === 0 ? 4 : 3;
        word.forEach((row, k) => {
          for (let i = 0; i < row.length; i++) {
            if (row[i] === '1')
              dot(i - centre, rise(Math.floor(i / step) * step + 1 - centre) + 12 - k - j * 5, 'tape');
          }
        });
      }
      break;
    }
    case 'triangle':
      dot(-3, 0, 'tyre', 7);
      for (let i = 0; i <= 4; i++) {
        const w = Math.round((4 - i) * 0.75);
        dot(-w, 1 + i, 'coral', 2);
        dot(w, 1 + i, 'coral', 2);
      }
      dot(-2, 1, 'coral', 6);
      dot(0, 4, 'tape');
      break;
    case 'kit':
      dot(-3, 0, '#1217227f', 8);
      dot(-2, 4, 'ink', 5, 1);
      dot(-3, 3, 'bag', 7, 4);
      dot(-3, 3, 'mint', 7);
      dot(2, 3, 'forest', 2, 4);
      dot(-1, 3, 'tape', 1, 3);
      dot(-2, 2, 'tape', 3);
      break;
    case 'debris':
      for (const [i, j] of [
        [-5, -1],
        [-3, 1],
        [-1, -1],
        [1, 0],
        [5, 2],
        [3, -2],
        [0, 2],
        [2, 2],
      ]) {
        dot(i, j, '#10182b99', 2);
        dot(i, j + 1, i % 2 ? 'glass' : 'steel');
      }
      break;
    case 'stretcher': {
      const at = (a, b, z) => position(u + a * du + b * dv, v + a * dv - b * du, z);
      const stroke = (from, to, col, h = 1) => {
        const [a, b] = at(...from),
          [c, d] = at(...to);
        const steps = Math.max(1, Math.abs(c - a), Math.abs(d - b));
        for (let j = 0; j <= steps; j++)
          dot(
            a - x + Math.round(((c - a) * j) / steps),
            y - b - Math.round(((d - b) * j) / steps),
            col,
            1,
            h,
          );
      };
      for (const b of [-2, 2]) {
        for (const a of [-4, 4]) {
          const [i, j] = at(a, b, 0);
          dot(i - x - 1, y - j + 1, 'tyre', 2, 2);
          stroke([a, b, 1], [-a, b, 4], 'silver');
        }
        stroke([-6, b, 4], [6, b, 4], 'mattress', 2);
      }
      for (let i = -2; i <= 2; i += 0.5) stroke([-6, i, 5], [6, i, 5], i > 1 ? 'orange' : 'helmet', 2);
      for (const a of [-3, 2]) stroke([a, -2, 5], [a, 2, 5], 'ink');
      for (const a of [-6, -5]) stroke([a, -2, 6], [a, 2, 6], 'tape', 2);
      break;
    }
  }
}
