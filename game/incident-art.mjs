import { drawCrew, drawProp } from './crew-art.mjs';
import { drawUnit } from './response-art.mjs';
import { drawVehicleSmoke } from './vehicle-smoke.mjs';

const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, q) => a + (b - a) * q;
const sign = Math.sign;

// All marks are in the junction's own u,v frame. Sort by depth so an
// approaching crew member can walk behind the fire appliance and emerge.
export function drawIncident(ctx, incident, light, time, reduced, paint) {
  const { kind, age: t, end, calledAt, colours } = incident;
  if (t < 0 || t >= end) return;
  const objects = [];
  const world = ([x, y, a = 1, b = 0]) => [x - 126, y - 94, a, b];
  const add = (p, draw, bias = 0) => objects.push({ depth: p[1] - p[0] + bias, p: world(p), draw });
  const prop = (type, p) =>
    add(p, (pose) => drawProp(ctx, type, pose, light, time, reduced), type === 'debris' ? -20 : 0);
  const unit = (type, p, mode) =>
    add(p, (pose) => drawUnit(ctx, type, pose, light, time + p[0] * 0.003, mode, reduced));
  const blink = reduced || t % 1.05 < 0.5;
  const burning = incident.effect === 'fire';
  const car = (index, p) => {
    add(p, (pose) => paint(ctx, pose, colours[index], light, t < 1.1, blink,index));
    if (index === 0 && incident.effect)
      add(p, (pose) => drawVehicleSmoke(ctx, pose, light, t, incident.effect, reduced), 21);
  };
  const rescue = kind === 'rescue',
    shunt = kind === 'shunt';
  const medicalEnd = end - 17;

  function crew(role, enter, leave, from, to, action, walk = 1.25) {
    if (t < enter || t >= leave) return;
    const progress = clamp(Math.min(t - enter, leave - t) / Math.min(walk, (leave - enter) / 2));
    const [x, y] = from,
      [tx, ty, du = 1, dv = 0] = to;
    const r = Math.hypot(tx - x, ty - y) || 1;
    const d = t - enter < leave - t ? 1 : -1;
    const p =
      progress < 1
        ? [mix(x, tx, progress), mix(y, ty, progress), (d * (tx - x)) / r, (d * (ty - y)) / r]
        : [tx, ty, du, dv];
    add(p, (pose) => drawCrew(ctx, role, pose, light, time + enter, progress < 1 ? 'walk' : action, reduced));
  }

  // Use the clear lane alongside the queue. Pull across the blocked lane
  // to protect the scene. On release crews pull away on the outgoing side.
  function response(type, arrive, depart, x, y, mode = 'blue', vertical = false, angle = 0.16) {
    const enter = 3.5,
      exit = 3.4;
    if (t < arrive - enter || t >= depart + exit) return;
    const a = vertical ? y : x,
      b = vertical ? x : y,
      s = sign(a),
      lane = vertical ? s * 9 : -s * 9;
    const since = t - depart,
      before = arrive - t;
    const travel = Math.max(before / enter, since / exit, 0);
    const dist = a + s * travel * travel * 310;
    const side = mix(b, lane, ease(travel * 3.2));
    const inAngle = s > 0 ? Math.PI : 0;
    const turn = ease((since + 0.15) / 0.94);
    const heading = inAngle + (vertical ? -1 : 1) * (turn * Math.PI + angle * (1 - ease(travel * 3)));
    const forward = Math.cos(heading),
      across = Math.sin(heading);
    const pose = vertical ? [side, dist, across, forward] : [dist, side, forward, across];
    unit(type, pose, before > 0 ? 'blue' : since > 0.1 ? (type === 'police' ? 'off' : mode) : mode);
  }
  function patrol() {
    // A parked vehicle on the north verge, with hand signals from the centre.
    const arrival = 5,
      depart = 19.6;
    const approach = clamp((arrival - t) / 4),
      leave = clamp((t - depart) / 3.4);
    if (t > 1)
      unit(
        'police',
        [
          -39 - 310 * approach ** 2 - 340 * leave ** 2,
          -25 + 4 * ease((approach + leave) * 4),
          Math.cos(Math.PI * ease(leave * 4)),
          -Math.sin(Math.PI * ease(leave * 4)),
        ],
        t < arrival ? 'blue' : t > depart ? 'off' : 'rear',
      );
    const ns = t >= 6 && t < 15;
    const gesture = t < 6 || Math.abs(t - 15) < 0.65 ? 'stop' : 'wave';
    crew('police', 5, 19.5, [-28, -20], [0, 0, ns ? 0 : 1, ns ? 1 : 0], gesture, 1.2);
  }
  if (kind === 'patrol') {
    patrol();
  } else if (shunt) {
    const kick = ease(t / 0.48);
    const leave = ease((t - end + 7) / 2.6),
      second = ease((t - end + 6) / 2.7);
    const shoulder = Math.max(0, t - end + 3.7);
    car(0, [
      8 + kick * 5 + leave * 65 + shoulder * shoulder * 26,
      -9 - kick * 1.8 - leave * 13 + 16 * ease(shoulder),
      1,
      -0.1 * kick * (1 - leave),
    ]);
    car(1, [
      -13 - incident.separation + kick * 2 + second * 53 + Math.max(0, shoulder - 0.24) ** 2 * 26,
      -9 + kick * 2 - second * 17 + 15 * ease(shoulder - 0.24),
      1,
      0.16 * kick * (1 - second),
    ]);
    crew('driver', 1.1, end - 7, [13, -17], [3, -22, -1, 0], 'talk');
    crew('driver', 1.8, end - 6, [-11, -14], [-5, -22, 1, 0], 'talk');
    if (t > 2.7 && t < end - 7) prop('triangle', [-31, -8, -1, 0]);
    if (calledAt != null) {
      const arrive = calledAt + 5,
        depart = end - 3.4;
      response('police', arrive, depart, -54, -10, 'rear');
      crew('police', arrive + 0.1, depart, [-45, -16], [-12, -22, 1, 0], 'talk', 1.8);
      if (t >= arrive + 1 && t < depart - 0.2)
        for (let i = 0; i < 3; i++) prop('cone', [-77 + i * 5, -13 + i * 5]);
    }
  } else {
    // Two vehicles in contact at right angles. One comes to rest skewed
    // towards the centre line. The other stops short of the far lane.
    const impact = ease(t / 0.64);
    const move = ease((t - end + 9) / 1.3),
      turn = ease((t - end + 8.1) / 1.5);
    const out = Math.max(0, t - end + 7.6);
    const dx = 8 + impact * 5 + move * 1.5 + out * out * 42;
    const dy = -9 + impact * 4 - move * 4;
    const rot = (rescue ? 0.54 : 0.33) * impact * (1 - move);
    const other = (rescue ? 0.46 : 0.26) * impact;
    if (t < end - 5) {
      car(0, [dx, dy, Math.cos(rot), Math.sin(rot)]);
      const angle = Math.PI * 0.5 + other + turn * (Math.PI * 0.5 - other);
      car(1, [
        9 - impact * 3 - 18 * turn - Math.max(0, out - 0.6) ** 2 * 62,
        -24 - incident.separation + impact * 5 + turn * 28,
        Math.cos(angle),
        Math.sin(angle),
      ]);
    }
    if (t < end - 6.4) {
      prop('debris', [6, -12]);
      if (rescue) prop('debris', [23, -4]);
    }
    // The first two traffic cars protect the approaches. A third blocks
    // Langrick Road when an extrication is under way.
    response('police', 6, end - 3.4, -80, -9, 'blue', false, 0.28);
    response('police', 8, end - 3.8, 82, 10, 'blue', false, 0.27);
    if (rescue) response('police', 10, end - 4.3, -9, -43, 'rear', true, -0.23);
    for (const s of [-1, 1]) {
      const arrival = s < 0 ? 6 : 8;
      for (let i = 0; i < 4; i++) {
        if (t >= arrival + 0.5 + i * 0.44 && t < end - 5 - i * 0.25)
          prop('cone', [s * (97 - 3 * i), s * (15 - 5 * i)]);
      }
      if (t >= arrival + 2.5 && t < end - 6) prop('closure', [s * 93, s * 9, s, 0]);
      crew(
        'police',
        arrival + 0.15,
        end - 4.1,
        [s * 83, s * 2],
        [s * 99, -s * 4, s, 0],
        t < end - 8 ? 'stop' : 'radio',
      );
    }
    if (rescue) {
      if (t >= 12.5 && t < end - 6) prop('closure', [10, -35, 0, -1]);
      crew('police', 10.5, end - 4.5, [-1, -45], [0, -38, 0, -1], 'stop');
      crew('police', 11, end - 5, [-10, -37], [-20, -36, -1, 0], 'radio');
    }
    crew(
      'police',
      6.2,
      end - 4.6,
      [-72, -16],
      [-16, -17, 1, 0],
      t < 10 ? 'radio' : t > medicalEnd ? 'inspect' : 'talk',
      3,
    );
    crew('police', 8.4, end - 4.7, [74, 17], [3, 16, 0, 1], t < medicalEnd ? 'stop' : 'radio', 3.5);
    if (t > 11 && t < end - 6) for (const xx of [-14, -7, 0]) prop('cone', [xx, 17]);
    crew('driver', 1.4, medicalEnd - 1, [21, -9], burning ? [43, -25, -1, 0] : [30, -21, -1, 0], 'talk');
    if (!rescue) crew('driver', 2.8, medicalEnd - 2, [2, -19], [-8, -22, -1, 0], 'talk');
    const firstAmbulanceLeaves = medicalEnd - (rescue ? 6.1 : 3.4);
    response('ambulance', 11, firstAmbulanceLeaves, 62, -10);
    crew(
      'medic',
      11.1,
      firstAmbulanceLeaves,
      [50, -16],
      burning ? [40, -21, 1, 0] : [21, -15, -1, 0],
      'kneel',
      1.7,
    );
    crew(
      'medic',
      11.5,
      firstAmbulanceLeaves,
      [50, -5],
      burning ? [35, -23, 1, 0] : [25, -21, 1, 0],
      'inspect',
    );
    if (t > 12.8 && t < firstAmbulanceLeaves - 0.4) {
      prop('kit', [17, -21]);
      prop('stretcher', [36, -9, 1, 0]);
    }
    if (rescue) {
      response('ambulance', 16, medicalEnd - 6.1, -59, 10);
      response('fire', 12, medicalEnd - 3.1, -41, -9);
      crew('medic', 16.2, medicalEnd - 6.1, [-47, 4], [-7, -17, 1, 0], 'kneel', 2.4);
      crew('medic', 16.6, medicalEnd - 6.1, [-48, 14], [-13, 4, 1, 0], 'stand', 1.8);
      if (t > 18.5 && t < medicalEnd - 6.5) prop('stretcher', [-24, 8, 1, 0]);
      for (const [i, a] of ['inspect', 'kneel', 'stand', 'radio'].entries()) {
        const target = [
          [-2, -26],
          [1, -13],
          [-24, -17],
          [-40, -19],
        ][i];
        crew('fire', 12.15 + i * 0.32, medicalEnd - 3.2, [-31, -18], [...target, 1, 0], a);
      }
    }
    if (rescue || burning) {
      response('fire', 15, medicalEnd - 3.1, 37, 10);
      const positions = burning
        ? [
            [14, 14, 0, -1],
            [9, 16, 0, -1],
            [31, 18, 1, 0],
            [49, 2, 1, 0],
          ]
        : [
            [19, 3, 1, 0],
            [8, 4, 1, 0],
            [31, 18, 1, 0],
            [49, 2, 1, 0],
          ];
      for (const [i, action] of ['inspect', 'kneel', 'stand', 'radio'].entries()) {
        crew('fire', 15.15 + i * 0.32, medicalEnd - 3.2, [40, 4], positions[i], action);
      }
    }
    // Recovery arrives after the investigation. The broken-down vehicles
    // straighten onto the wheel lifts and leave in opposite directions.
    if (t >= end - 14 && t < end - 5) {
      const approach = clamp((end - 11 - t) / 3);
      const advance = Math.max(0, out - 0.6);
      unit('recovery', [41 + approach ** 2 * 240 + out * out * 42, -9, 1, 0], 'amber');
      unit('recovery', [-38 - approach ** 2 * 240 - advance ** 2 * 62, 9, -1, 0], 'amber');
      crew('recovery', end - 11, end - 7.6, [33, -3], [25, -6, -1, 0], 'kneel', 0.5);
      crew('recovery', end - 11, end - 7, [-30, 2], [-20, 5, 1, 0], 'inspect', 0.55);
    }
  }
  objects.sort((a, b) => a.depth - b.depth);
  for (const { draw, p } of objects) draw(p);
}
