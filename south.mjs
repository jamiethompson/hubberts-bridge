import {monarch} from './monarch.mjs';
import {cottages,driveDoor} from './game/thresholds.mjs';
const centre = (v) => {
  const t = v - 170;
  return -126 - (t < 55 ? (1.23 * t * t) / 110 : 1.23 * (t - 27.5));
};
export const roadCurve = Array.from({ length: 243 }, (_, i) => [centre(170 + 2 * i), 170 + 2 * i]);
// Original pixel scenery. The gables and hanging baskets belong to the south bank.
export function south(t){
  const {
  dot,
  pixelLine,
  line,
  face,
  floor,
  box,
  ellipse,
  lit,
  glow,
  railFence,
  field,
  bush,
  hedge,
  tree,
  windowPane,
  cottage,
  entrance,
  lamp,
  roll,
  one,
  random,
  position,
}=t;
  const p = (u, v, z, col, w = 1, h = 1) => dot(...position(u, v, z), col, w, h);
  function plot(u, v, w, d, base, fleck) {
    floor(u, v, w, d, base);
    for (let i = 0; i < (w * d) / 24; i++) p(u + roll(w), v + roll(d), 0, fleck, 1 + roll(3));
  }
  function wood(u, v, du, dv, n, spread = 10, scale = 1) {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      tree(u + du * t + roll(spread), v + dv * t + roll(spread), scale * (0.72 + random() * 0.52));
    }
  }
  plot(-401, 171, 692, 245, '#82a444', '#a2bd53');
  plot(-541, 292, 207, 183, '#809d40', '#95ad48');
  field(-576, 286, 210, 152);
  field(-301, 441, 179, 137);
  field(115, 486, 287, 154);
  hedge(115, 486, 0, 148);
  hedge(-301, 441, 178, 0);
  hedge(-116, 466, 0, 198);
  field(-742, 197, 299, 73);
  hedge(-743, 276, 303, 0);

  // A soft-edged tree-lined pond. Render in screen space for irregular shorelines.
  const [px, py] = position(65, 390);
  const pondPoint = (a, r = 1) => {
    const k = r * (1 + 0.07 * Math.sin(a * 5) + 0.05 * Math.cos(a * 3));
    return [px + Math.round(126 * k * Math.cos(a)), py + Math.round(63 * k * Math.sin(a))];
  };
  ellipse(px, py, 111, 57, '#396f72');
  for (let i = 0; i < 620; i++) {
    const a = (i * Math.PI) / 309;
    const edge = pondPoint(a, 0.91);
    pixelLine(...pondPoint(a, 1.12), ...edge, '#526d39', 3);
    pixelLine(...pondPoint(a, 1.04), ...edge, '#3b5942', 2);
    pixelLine(...pondPoint(a, 1), ...edge, '#295b5a', 2);
    pixelLine(...pondPoint(a, 0.94), px, py, '#396f72', 2);
  }
  for (let i = 0; i < 920; i++) {
    const r = Math.sqrt(random());
    dot(
      ...pondPoint(random() * Math.PI * 2, r * 0.98),
      r > 0.88 ? one(['#4c7974', '#255958']) : one(['#3f7d83', '#427b79', '#38696f', '#658f7a']),
      1 + roll(6),
    );
  }
  const bank=t.planting();
  for (let i = 0; i < 87; i++) {
    const [x, y] = pondPoint(i * 0.47, 1.04 + random() * 0.12);
    const u = 65 + (x - px) / 2 - (y - py),
      v = 390 + (x - px) / 2 + (y - py);
    // Keep roots outside the gravel yard and on the pond side of the track.
    const verge=Math.max(v,u<76?292:0,217+(u+90)*64/234);
    if (i % 3) bank.add(bush,u,verge,5 + roll(6));
    else bank.add(tree,u,verge,0.7 + random() * 0.65);
  }

  // Plots either side of Hubberts Bridge Road.
  plot(-355, 174, 185, 89, '#878378', '#999489');
  plot(-347, 204, 99, 78, '#817c73', '#938f82');
  plot(-146, 207, 216, 79, '#b8a784', '#d4be9c');
  face('#baa987', [-158, 211], [60, 230], [-24, 319], [-200, 367], [-270, 361]);
  for (let i = 0; i < 4; i++) {
    const u = -132 - i * 53,
      v = 240 + i * 43;
    plot(u, v, 82, 67, '#a4b056', '#b5c76b');
    floor(u - 30, v + 14, 45, 29, '#b8a687');
  }
  floor(-389, 311, 108, 17, '#a89d84');
  // Farm lane and a cluster of outbuildings near the trail.
  face('#a3987d', [-144, 193], [-86, 196], [146, 260], [144, 275], [-90, 211], [-144, 209]);
  bank.paint();
  for (let j = 0; j < 7; j++) {
    const u = -340 - 54 * j,
      v = 410 + 44 * j;
    plot(u, v, 94, 69, '#92aa4c', '#bac665');
    floor(u - 28, v + 5, 52, 16, '#aca187');
    if (j < 5) {
      floor(u - 105, v - 63, 86, 74, '#859d3d');
      floor(u - 70, v - 27, 42, 15, '#baad8e');
    }
  }
  t.isolated(()=>monarch(t));
  // B1192. Match the bridge approach, then ease into a south-westerly tangent.

  const road = (v, offset) => [
    centre(v) + offset * Math.sqrt(1 + Math.pow(1.23 * Math.min(1, (v - 170) / 55), 2)),
    v,
  ];
  for (const [half, c] of [
    [23, '#a59c82'],
    [20, '#827f72'],
    [19, '#777772'],
    [17, '#636769'],
  ]) {
    for (let v = 170; v < 654; v += 2)
      face(c, road(v, -half), road(v + 3, -half), road(v + 3, half), road(v, half));
  }
  for (let v = 170; v < 654; v++) {
    if (v < 220) for (const o of [-1, 1]) line(road(v, o), road(v + 1, o), '#eee9d6');
    else if (v > 226 && (v - 226) % 11 < 5) line(road(v, 0), road(v + 1, 0), '#eae7d5');
    if (v < 201 || v > 368) for (const o of [-17, 17]) line(road(v, o), road(v + 1, o), '#d7d2bc');
    if (roll(3) === 0) p(...road(v, one([-11, 10]) + roll(2)), 0, one(['#6b6d6d', '#585e61']));
  }
  // Continue Far Drove across the kerb to the edge of the running lane.
  const join=(offset,dy)=>road(606-offset*.64+dy,-offset);
  for(const [a,b,c] of [[24,8,'#898579'],[20,6,'#77746a'],[17,5,'#636769']])
    face(c,join(a,-b),join(a,b),join(15,4),join(15,-4));
  for(let j=-4;j<5;j+=3)line(join(17,j),join(17,j+1),'#e0dcc2');
  // Low, staggered ridges and contrasting tile courses.
  function roof(u, v, w, d, h, r, colour, glint, hip = false) {
    const a = u + w,
      b = v + d,
      m = v + d / 2,
      k = hip ? Math.floor(d * 0.37) : 0;
    face('#424450', [u - 2, v - 2, h], [a + 2, v - 2, h], [a - k, m, h + r], [u + k, m, h + r]);
    face('#474750', [u - 2, v - 2, h], [u + k, m, h + r], [u - 2, b + 2, h]);
    face(colour, [u - 2, b + 2, h], [u + k, m, h + r], [a - k, m, h + r], [a + 2, b + 2, h]);
    for (let j = 1; j < r; j += 2) {
      const t = j / r,
        l = u - 2 + (k + 2) * t,
        end = a + 2 - (k + 2) * t;
      const v1 = b + 2 - (d / 2 + 2) * t;
      line([l, v1, h + j], [end, v1, h + j], glint);
      for (let i = l + roll(5); i < end; i += 4 + roll(3)) p(i, v1, h + j, colour, 2);
    }
    line([u - 2, b + 2, h], [a + 2, b + 2, h], '#343138', 2);
    line([u - 2, v - 2, h], [u + k, m, h + r], '#524c48', 2);
    line([u - 2, b + 2, h], [u + k, m, h + r], glint);
    line([u + k, m, h + r], [a - k, m, h + r], glint, 2);
  }
  function stack(u, v, h) {
    box(u, v, 5, 5, h, 11, '#bd7d60', '#9b5741', '#693f38');
    box(u - 1, v - 1, 7, 7, h + 10, 2, '#db9d74', '#c87556', '#6b483e');
    box(u + 1, v + 1, 2, 2, h + 12, 3, '#4c3a33', '#b15a37', '#6d3b2e');
  }
  function barn(u, v, w, d, h, slate = false) {
    box(u, v, w, d, 0, h, '#a96945', '#ad6446', '#804535');
    const m = v + d / 2;
    for (let j = 0; j < (w * d) / 14; j++)
      p(u + roll(w - 2), v + d, roll(h), one(['#ae5940', '#ce7b54', '#914d36']), 2);
    for (let j = 3; j < w - 4; j += 16) {
      if (j === 3) box(u + j, v + d, 11, 1, 0, 14, '#e3cb9c', '#495357', '#353840');
      else windowPane(u + j, v + d, 6, 5, 6, true, false);
      if (h > 22) windowPane(u + j, v + d, 17, 5, 5, true, false);
    }
    roof(u, v, w, d, h, 12, slate ? '#515b61' : '#a3472e', slate ? '#737f83' : '#cf7245');
    face('#864537', [u - 2, v - 1, h], [u - 2, m, h + 11], [u - 2, v + d + 1, h]);
    windowPane(u - 2, m - 2, h, 4, 5, false, false);
    box(u - 1, m - 6, 1, 12, 0, 14, '#bd8f6d', '#47332f', '#3b3c3f');
  }
  function basket(u, v, z) {
    box(u, v, 7, 2, z, 2, '#2d662d', '#733f33', '#3e3124');
    p(u, v + 2, z + 3, '#30532c', 4, 2);
    for (let i = 0; i < 7; i++)
      p(u + i, v + 2, z + 3 + roll(2), one(['#457932', '#f33461', '#da3974', '#ffedc6', '#fe8251']), 2);
  }
  function inn(u, v) {
    const w = 61,
      d = 35,
      b = v + d;
    floor(u - 4, v + 1, w + 6, d + 11, '#645d56');
    box(u - 21, v + 5, 24, d - 7, 0, 24, '#cac2a8', '#ebe3cd', '#b5b09e');
    windowPane(u - 16, b - 2, 6, 7, 8);
    windowPane(u - 16, b - 2, 17, 7, 6);
    roof(u - 21, v + 5, 24, d - 7, 24, 10, '#63544a', '#897062');
    box(u, v, w, d, 0, 32, '#ebdebe', '#fff9e4', '#cccabe');
    line([u, b, 1], [u + w, b, 1], '#413f39', 2);
    for (const a of [6, 20, 41, 51]) {
      windowPane(u + a, b, 4, 6, 8);
      if (a > 28) {
        windowPane(u + a, b, 19, 6, 10);
        line([u + a - 1, b, 30], [u + a + 7, b, 30], '#303538', 2);
      }
    }
    for (const n of [7, 22]) {
      for (const h of [4, 19]) windowPane(u, v + n, h, 6, 9, false);
      basket(u - 2, v + n, 16);
    }
    box(u + 29, b, 8, 1, 0, 14, '#a89c7d', '#164a46', '#3a403e');
    windowPane(u + 31, b + 1, 7, 4, 5);
    // Raised plaque and gold wheatsheaf device.
    box(u + 3, b, 29, 1, 19, 10, '#afa086', '#2e3e3b', '#574339');
    for (let i = 0; i < 3; i++) {
      line([u + 13 + i * 3, b + 1, 21], [u + 11 + i * 5, b + 1, 26], '#ffcc63', 2);
    }
    for (let i of [5, 23]) line([u + i, b + 1, 24], [u + i + 4, b + 1, 24], '#cba760');
    for (const j of [1, 19, 40, 60]) line([u + j, b + 8, 0], [u + j, b + 8, 15], '#28373a', 2);
    face('#555c54', [u, b, 17], [u + w, b, 17], [u + w, b + 9, 14], [u, b + 9, 14]);
    line([u, b + 9, 14], [u + w, b + 9, 14], '#e4e3ca', 2);
    for (let n = 3; n < w - 5; n += 10) basket(u + n, b + 7, 15);
    roof(u, v, w, d, 32, 10, '#544a47', '#7b675a', true);
    stack(u + w - 10, v + 13, 36);
    stack(u + 15, v + 11, 37);
    glow(u + 32, b + 5, 9, 24, '#ffba60');
    const a = u + w + 12,
      t = b + 4;
    line([a, t, 0], [a, t, 26], '#252e2f', 2);
    line([a - 1, t, 25], [a + 12, t, 25], '#233432', 2);
    box(a + 2, t, 9, 1, 11, 12, '#e9bf67', '#243c40', '#67533a');
    for (let i = -1; i <= 1; i++) line([a + 6, t + 1, 13], [a + 6 + i * 2, t + 1, 19], '#e6b059');
    p(a + 6, t + 1, 21, '#ffe7a7', 2, 2);
  }
  wood(150, 178, 300, 2, 18, 11, 0.8);
  wood(-102, 175, 244, 2, 23, 12, 0.98);
  tree(-93, 193, 1.42);
  barn(43, 211, 52, 29, 17, true);
  railFence(-2, 248, 0, 58, 6);
  barn(-32, 219, 48, 25, 16, true);
  hedge(-82, 209, 0, 35);
  hedge(-20, 303, 41, 0);
  tree(-52, 271);
  lamp(-88, 228, 0);
  function row(u, v, door, style, brick = false, slate = false) {
    const b = v + 26;
    box(u, v, 40, 26, 0, 24, '#f7edd3', brick ? '#b76243' : '#f8f4e6', brick ? '#8d4a3e' : '#cdc7b7');
    for (let n of [5, 26]) {
      for (let h of [5, 15]) windowPane(u + n, b, h, 6, 6, true, h < 10);
    }
    entrance(door,style);
    if(door===cottages[3])entrance(driveDoor,'front');
    for (let z of [6, 16]) windowPane(u, v + 9, z, 6, 6, false, z === 6);
    roof(u, v, 40, 26, 24, 11, slate ? '#514c47' : '#a45036', slate ? '#82786c' : '#db8151');
    face(brick ? '#914c38' : '#e6decb', [u - 2, v - 1, 24], [u - 2, v + 13, 34], [u - 2, v + 27, 24]);
    stack(u + 32, v + 11, 31);
  }
  row(-106, 224, cottages[0], 'navy', true, true);
  row(-146, 252, cottages[1], 'porch', false);
  row(-194, 291, cottages[2], 'cream', false, true);
  tree(-137, 322);
  tree(-105, 300);
  hedge(-147, 350, 0, 59);
  // Gravel hardstanding by the brick cottage.
  floor(-232,370,30,19,'#b9a786');
  for(let k=0;k<78;k++)dot(...position(-232+(k*11%29),370+(k*17%19)),k%2?'#d4bf96':'#a59478',2,1);
  row(-249, 341, cottages[3], 'side', true);
  wood(-211, 393, 64, 9, 7);
  tree(-277, 383, 1.2);
  railFence(-55, 328, 0, 75, 6);
  hedge(-75, 322, 0, 80);
  wood(-83, 421, 161, 0, 14);
  hedge(-271, 420, 142, 0);
  hedge(-288, 446, 0, 142);
  for (let j = 0; j < 7; j++) {
    const u = -340 - 54 * j,
      v = 410 + 44 * j;
    tree(u + 67, v + 7);
    cottage(u + 12, v + 3, j % 3);
    hedge(u + 45, v + 50, 27, 0);
    if (j < 5) {
      cottage(u - 108, v - 63, (j * 2 + 1) % 3);
      tree(u - 123, v - 42);
    }
  }
  wood(-711, 177, 306, 0, 32, 10);
  hedge(-395, 177, 192, 0);
  tree(-166, 180);
  // The white inn and its older red brick neighbours share a forecourt.
  // The two nearer roofs hide the inn’s side extension and its windows.
  inn(-279, 188);
  barn(-373, 181, 74, 35, 27, true);
  barn(-390, 220, 69, 33, 29);
  for (let i = 0; i < 6; i++) line([-336 + 14 * i, 252], [-336 + 14 * i, 274], '#dad4b9');
  lamp(-342, 261, 0);
  bush(-283, 277);
  hedge(-352, 281, 53, 0);
  hedge(-553, 287, 171, 0);
  tree(-385, 274);
}
