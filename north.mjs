import {elms} from './elms.mjs';
import {boardsides} from './boardsides.mjs';
// Buildings north of Boardsides. Heights and footprints are compressed for the map.
import {appletree} from './appletree.mjs';
export function north(t) {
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
  function plot(u, v, w, d, base, tones) {
    floor(u, v, w, d, base);
    for (let i = 0; i < (w * d) / 10; i++)
      dot(...position(u + roll(w - 2), v + roll(d - 2)), one(tones), 1 + roll(4));
  }
  const lawn = (u, v, w, d) => plot(u, v, w, d, '#8cae49', ['#83a543', '#a1b955', '#77993c', '#9fba46']);
  const grit = (u, v, w, d) => plot(u, v, w, d, '#baa984', ['#c3b799', '#ac9a7d', '#cfc1a6']);
  const pave = (u, v, w, d) => plot(u, v, w, d, '#8e8c7f', ['#787a74', '#aca99c', '#959588']);
  function belt(u, v, w, d, count) {
    for (let i = 0; i < count; i++) tree(u + roll(w), v + roll(d), 0.68 + random() * 0.64);
  }
  function shade(u, v, w, d) {
    floor(u - 4, v + 3, w + 5, d + 4, '#41322d54');
  }
  function roof(u, v, w, d, h, r, grey = false) {
    const a = u - 2,
      b = u + w + 2,
      y = v - 2,
      m = v + d / 2,
      e = v + d + 2;
    const rim = grey ? '#6d7375' : '#573c34';
    face('#8c4535', [u, v, h], [u, v + d, h], [u, m, h + r]);
    face(grey ? '#a6a7a1' : '#8c4836', [a, y, h], [b, y, h], [b, m, h + r], [a, m, h + r]);
    face(grey ? '#d8d7c5' : '#c4623b', [a, m, h + r], [b, m, h + r], [b, e, h], [a, e, h]);
    for (let i = 0; i < d / 2 + 1; i += grey ? 5 : 3) {
      const z = h + (i * r) / (e - m);
      line([a, e - i, z], [b, e - i, z], grey ? '#c4c2b4' : '#e48b54');
      if (!grey)
        for (let k = 1; k < w - 3; k += 5) {
          dot(...position(a + k + roll(3), e - i, z), one(['#b05936', '#e8975d', '#914832']), 2);
        }
    }
    for (let i = a + 3; i < b; i += grey ? 4 : 17) {
      line([i, m, h + r], [i, e, h], grey ? '#adaea8' : '#94412660');
      if (grey) line([i, m, h + r], [i, y, h], '#898e90');
    }
    line([a, e, h], [b, e, h], rim, 2);
    line([a, m, h + r], [b, m, h + r], grey ? '#f0efe0' : '#f4af79', 2);
    line([a, y, h], [a, m, h + r], rim, 2);
    line([a, m, h + r], [a, e, h], rim, 2);
  }
  function brick(u, v, w, d, h = 14) {
    shade(u, v, w, d);
    box(u, v, w, d, 0, h, '#944e37', '#b46241', '#914637');
    for (let i = 0; i < (w * h) / 13; i++)
      dot(...position(u + roll(w - 2), v + d, roll(h)), one(['#c77850', '#9f533a']), 2);
    for (let i = 0; i < (d * h) / 16; i++)
      dot(...position(u, v + roll(d - 2), roll(h)), one(['#a76145', '#803c2f']), 2);
    line([u, v + d, 1], [u + w, v + d, 1], '#723e33');
  }
  function parasol(u, v, colour) {
    const [x, y] = position(u, v);
    ellipse(x + 2, y + 1, 8, 4, '#735c4d6f');
    ellipse(x, y - 4, 5, 2, '#744732');
    line([u, v], [u, v, 13], '#554334');
    ellipse(x, y - 11, 9, 4, '#654339');
    ellipse(x, y - 12, 9, 4, colour);
    for (let i = -1; i <= 1; i++) pixelLine(x, y - 16, x + i * 6, y - 9, '#ffebbb95');
    dot(x - 1, y - 17, '#553f33', 2, 2);
  }

  appletree({...t,grass:lawn,pave,grit,brick,roof,belt,shade});
  // Match the pre-extension random stream for every other village property.
  t.restartVillage();

  // Community hall faces west across its forecourt.
  lawn(-102, -566, 359, 444);
  hedge(100, -518, 0, 240);
  hedge(113, -478, 148, 0);
  hedge(114, -341, 149, 0);
  hedge(201, -476, 0, 132);
  belt(4, -503, 75, 34, 9);
  pave(-106, -422, 160, 103);
  grit(-65, -421, 111, 81);
  brick(-67, -405, 96, 59, 17);
  for (let i = 0; i < 4; i++) windowPane(-58 + i * 23, -346, 6, 12, 6, true, false);
  roof(-67, -405, 96, 59, 17, 12, true);
  for (let i = 0; i < 2; i++) {
    windowPane(-67, -396 + 31 * i, 6, 10, 5, false, false);
    windowPane(-67, -384 + 14 * i, 17, 8, 3, false, false);
  }
  line([-67, -380, 23], [-67, -371, 23], '#347452', 3);
  box(-74, -382, 7, 13, 0, 12, '#555150', '#874933', '#88432f');
  windowPane(-74, -379, 5, 6, 5, false, false);
  lamp(-84, -419, 0);
  tree(-88, -282, 1.2);
  tree(-64, -284);
  railFence(-100, -311, 0, 158, 5);
  hedge(-102, -286, 0, 97);
  belt(-65, -258, 181, 34, 19);
  const detail={...t,lawn,grit,pave,brick,roof,belt,shade,parasol};
  boardsides(detail);
  elms(detail);
}
