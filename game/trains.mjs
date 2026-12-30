// The train axis advances two pixels right for each pixel up. Each bodyside
// is painted in its own coordinates so its lettering, doors and bogies stay
// aligned to the same stair-step, even when the camera moves.
const ink = '#1d1b29';
const chassis = '#323141';
const metal = '#666578';
const white = '#f4f0ed';
const yellow = '#ffca38';
const buffer = '#484458';
const violet = '#7d285f';
const orange = '#fc5436';
const red = '#ed382a';
const pine = '#0a624d';
const darkPine = '#09443c';
const jade = '#258268';
const gbrBlue = '#193563';
const gbrOrange = '#f9932d';
const grey = '#777d85';
const tank = '#216db4';

function painter(ctx) {
  return (x, y, colour, width = 1, height = 1) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, width, height);
  };
}

function bodyPanel(pixel, start, end, reverse, width) {
  return (from, to, bottom, top, colour) => {
    for (let column = from; column <= to; column++) {
      const along = reverse ? end - column : start + column;
      pixel(along + width, Math.floor((width - along) / 2) - top, colour, 1, top - bottom + 1);
    }
  };
}

function underframe(panel, length, locomotive, wagon) {
  panel(0, length, 3, 4, ink);
  panel(1, length - 1, 4, 4, metal);
  const wheels = locomotive ? [4, 8, 12] : [4, 9];
  const inset = wheels.at(-1) + 2;
  for (const offset of [0, length - inset - 2]) {
    panel(offset + 2, offset + inset, 1, 3, chassis);
    for (const axle of wheels) {
      panel(offset + axle - 1, offset + axle + 1, 0, 2, ink);
      panel(offset + axle, offset + axle, 1, 2, metal);
    }
    panel(offset + 2, offset + inset, 3, 3, buffer);
  }
  if (!wagon) {
    panel(inset + 3, length - inset - 3, 1, 3, chassis);
    panel(inset + 4, length - inset - 5, 3, 3, metal);
    for (let vent = inset + 6; vent < length - inset - 3; vent += 4) {
      panel(vent, vent, 1, 2, ink);
    }
  }
}

// Each cab is a 13-pixel-wide, hand-drawn elevation. The outer columns
// follow the curved roof, the buffers sit below the body.
const fronts = {
  nmt: [
    '....#####....',
    '..bbb###bbb..',
    '.bb###L###bb.',
    '.yyyyyyyyyyy.',
    'yy#########yy',
    'yy#ggggwwg#yy',
    'yy#gggwggg#yy',
    'yy#sssssss#yy',
    'yy#########yy',
    'yyyyyy#yyyyyy',
    'yyyyyyyyyyyyy',
    'yLLy#####yLLy',
    'YYYYYYYYYYYYY',
    'YYrrrrrrrrrYY',
    'r##rrr#rrr##r',
    'b##b#####b##b',
    '...#######...',
  ],
  emr: [
    '....ppppp....',
    '..pppLppppp..',
    '.ppyyyyyyypp.',
    'ppYyyyyyyyYpp',
    'p###########p',
    'p#tttt#gwgg#p',
    'p#ggwg#gwwg#p',
    'p#ggwg#ggwg#p',
    'p#ssss#ssss#p',
    'p###########p',
    'pYyyyyyyyyyYp',
    'p#yyybbbyyy#p',
    'pLLyyyyyyyLLp',
    'P##YYYYYYY##P',
    'PPPP#####PPPP',
    'PPPP#bbb#PPPP',
    '....#####....',
  ],
  emt: [
    '....#####....',
    '..bb#####bb..',
    '.yy#######yy.',
    'oy##bbbbb##yo',
    'oy##byyyb##yo',
    'ygw#bsssb#wgy',
    'ygg#bgggb#ggy',
    'ygg#bgggb#ggy',
    'yss#byyyb#ssy',
    'y###byyyb###y',
    'yLL#byyyb#LLy',
    'y###byyyb###y',
    'oYYYbyyybYYYo',
    'o###bbbbb###o',
    'b###########b',
    '.bb##bbb##bb.',
    '....#####....',
  ],
  rhtt: [
    '....bbbbb....',
    '..bbbbbbbbb..',
    '.yyyyyyyyyyy.',
    'y###########y',
    'y#ggwg#ggwg#y',
    'y#gggg#gggg#y',
    'y#ssss#ssss#y',
    'y###########y',
    'yyrryyLyyrryy',
    'yyyyrryrryyyy',
    'yyyyyyryyyyyy',
    'y#LLyyyyyLL#y',
    'yyyyyyyyyyyyy',
    'rrrrrrrrrrrrr',
    'r###rr#rr###r',
    'r###r###r###r',
    '.....###.....',
  ],
  db: [
    '.....rrr.....',
    '...rRRRRRr...',
    '.rrRRRRRRRrr.',
    'rrrRRRLRRRrrr',
    'r#####r#####r',
    'r#gwg#r#ggw#r',
    'r#ggg#r#ggg#r',
    'r#sss#r#sss#r',
    'yyyyyyyyyyyyy',
    'yyyyyWrWyyyyy',
    'YyyyyyyyyyyyY',
    'Y###yyYyy###Y',
    'y#LLyyYyyLL#y',
    'y###YY#YY###y',
    '##bb#####bb##',
    '#bbb##b##bbb#',
    '.###b###b###.',
  ],
};
const colours = {
  '#': ink, b: buffer, p: violet, P: '#4b204b', g: '#32577a',
  w: '#759db5', s: '#23374c', y: yellow, Y: '#d58e20', t: '#f3a848',
  r: red, R: '#a22629', W: white, o: orange,
};

function cab(pixel, kind, start, head) {
  const rows = fronts[kind === 'aggregate' ? 'db' : kind];
  for (let row = 0; row < rows.length; row++) {
    for (let column = 0; column < 13; column++) {
      const code = rows[row][column];
      if (code === '.') continue;
      // The inward cab of a top-and-tail pair has no lit markers.
      const unlit = row < 4 || head === null || (kind === 'rhtt' && column === 6);
      const light = head ? '#fffed8' : unlit ? ink : '#ff584c';
      const offset = column - 6;
      const base = Math.floor((offset - start) / 2);
      let paint = code === 'L' ? light : colours[code];
      if (kind === 'aggregate' && (code === 'r' || code === 'R')) {
        paint = row >= 3 ? yellow : code === 'R' ? darkPine : jade;
      }
      pixel(start + offset, base - 17 + row, paint);
    }
  }
}

function passengerSide(panel, emr, evening) {
  panel(0, 65, 4, 14, emr ? violet : '#d8dce0');
  panel(0, 65, 14, 14, emr ? '#b35581' : white);
  panel(0, 65, 4, 4, emr ? '#421a43' : '#20375e');
  panel(0, 65, 5, 5, emr ? '#5a224f' : '#2567ac');
  if (emr) {
    panel(0, 65, 6, 6, '#963d72');
    panel(6, 58, 7, 7, '#dd9fbd');
    panel(7, 13, 6, 6, '#ce88b8');
    panel(13, 17, 5, 5, '#ce88b8');
    panel(29, 39, 7, 7, violet);
    for (const offset of [30, 31, 33, 35, 36, 38]) {
      panel(offset, offset, 6, 7, white);
    }
  } else {
    // The red-orange sweep tapers towards the blue sill on the 158.
    panel(0, 16, 4, 14, orange);
    panel(0, 9, 4, 4, '#b02c30');
    for (let i = 0; i < 7; i++) {
      panel(10 + i, 10 + i, 4, 4 + Math.floor(i / 3), '#266bb4');
      panel(17 + i, 17 + i, 8 + i, 14, '#ff973e');
    }
    panel(18, 23, 6, 6, '#266bb4');
    panel(32, 39, 7, 7, '#38709d');
    panel(40, 43, 7, 7, '#ec6d3c');
  }
  panel(2, 5, 9, 12, ink);
  panel(3, 4, 10, 11, '#4e7998');
  const doors = emr ? [15, 46] : [8, 59];
  panel(doors[0] + 6, doors[1] - 1, 8, 12, emr ? '#311d36' : '#2b436d');
  const windows = emr ? [7, 22, 28, 34, 40, 53, 59] : [15, 21, 27, 33, 39, 45, 51];
  for (const [index, offset] of windows.entries()) {
    const lit = evening && index !== 2;
    panel(offset, offset + 4, 8, 12, ink);
    panel(offset, offset + 3, 9, 11, lit ? '#ffd16f' : '#385578');
    panel(offset, offset + 3, 11, 11, lit ? '#fff2b0' : '#668ba4');
    panel(offset, offset, 9, 10, lit ? '#c88744' : '#7499ad');
    panel(offset + 2, offset + 3, 9, 9, lit ? '#8e5541' : '#243a57');
    if (index % 3 === 0) panel(offset + 2, offset + 2, 10, 10, lit ? '#8e5541' : '#2d4160');
  }
  for (const start of doors) {
    panel(start - 1, start + 5, 5, 13, emr ? '#583055' : '#803438');
    panel(start, start + 4, 5, 13, emr ? white : '#ff9f49');
    panel(start + 2, start + 2, 5, 13, emr ? '#9284a1' : '#b55b2e');
    for (const side of [start, start + 3]) {
      panel(side, side + 1, 8, 12, ink);
      panel(side, side, 9, 11, '#57758a');
    }
    panel(start, start + 4, 4, 4, '#c1baca');
  }
  panel(65, 65, 5, 13, ink);
}

function locomotiveSide(panel, length) {
  panel(0, length, 5, 14, red);
  panel(0, length, 14, 14, '#ff7551');
  panel(0, length, 4, 4, '#b4a8a3');
  for (const door of [2, length - 8]) {
    panel(door, door + 6, 5, 13, '#9f2526');
    panel(door + 1, door + 5, 6, 13, '#f24f34');
    panel(door + 1, door + 4, 9, 13, ink);
    panel(door + 2, door + 3, 10, 12, '#436784');
    panel(door + 6, door + 6, 6, 12, '#ffc98b');
    panel(door + 1, door + 3, 7, 7, white);
  }
  for (const height of [6, 8, 10, 12]) {
    panel(10, length - 10, height, height, '#c32d2c');
  }
  panel(37, 48, 6, 13, ink);
  for (let i = 38; i < 48; i += 2) panel(i, i, 7, 12, buffer);
  panel(19, 29, 6, 12, white);
  panel(20, 23, 7, 11, red);
  panel(21, 22, 8, 10, white);
  panel(25, 28, 7, 11, red);
  panel(26, 27, 8, 8, white);
  panel(26, 27, 10, 10, white);
}

// The classic green Class 66 has yellow cab ends and a narrow orange
// cantrail stripe. The ribs continue under the yellow side lettering.
function aggregateSide(panel, length) {
  panel(0, length, 4, 14, pine);
  panel(0, length, 4, 4, darkPine);
  panel(0, length, 14, 14, '#f58644');
  for (const end of [0, length - 8]) {
    panel(end, end + 8, 5, 13, yellow);
    panel(end, end + 8, 5, 5, '#cf8526');
    const x = end ? end + 1 : end + 2;
    panel(x, x + 5, 6, 13, darkPine);
    panel(x + 1, x + 4, 6, 13, jade);
    panel(x + 1, x + 4, 9, 13, ink);
    panel(x + 2, x + 3, 10, 12, '#6d9bac');
    panel(x + 1, x + 3, 7, 7, white);
  }
  for (let z = 6; z <= 12; z += 2) panel(9, 36, z, z, darkPine);
  panel(37, length - 10, 6, 13, ink);
  for (let x = 38; x < length - 10; x += 2) panel(x, x, 7, 12, '#577268');
  panel(11, 34, 8, 10, yellow);
  for (const x of [12, 15, 18, 20, 24, 26, 29, 33]) panel(x, x, 8, 9, pine);
  panel(12, 32, 7, 7, '#da9827');
  panel(10, 12, 9, 11, yellow);
  panel(10, 13, 10, 10, pine);
}

const roofs = {
  nmt: [ink,chassis,metal,buffer,chassis,ink,ink],
  mk3: ['#896443','#847c72','#b9afa1','#a59e96','#898681','#646675','#454452'],
  emr: ['#593754', '#9d8e9c', '#c8b6be', '#ac9faa', '#9c939d', '#696276', '#4e425d'],
  emt: ['#282c41', '#686f7c', '#8e95a0', '#78818b', '#757a85', '#535865', '#383c4e'],
  db: ['#9d2929', '#ee5a47', '#b8a49e', '#948b91', '#716775', '#bd4035', '#962326'],
  rhtt: [gbrBlue, '#657591', '#a1a6ab', '#7e8695', '#626674', '#384254', chassis],
  aggregate: [darkPine, jade, '#a5a89e', '#86888a', '#575b60', pine, darkPine],
};

function paintRoof(pixel, kind, start, end, reverse) {
  const shades = roofs[kind];
  for (let cross = -6; cross <= 6; cross++) {
    const height = 17 - Math.floor(Math.abs(cross) / 2);
    const edge = Math.abs(cross) <= 4 ? 1 : 0;
    for (let u = start + edge; u <= end - edge; u++) {
      const distance = reverse ? end - u : u - start;
      let colour = shades[Math.floor((cross + 6) / 2)];
      if (distance % 11 === 0 && Math.abs(cross) < 5) colour = shades[4];
      if (kind === 'db' || kind === 'aggregate' || kind === 'rhtt') {
        const inFan = Math.abs(cross) < 4 && (Math.abs(distance - 40) < 4 || Math.abs(distance - 49) < 4);
        if (inFan) colour = distance % 2 === 0 ? chassis : metal;
        if (Math.abs(cross) <= 1 && distance > 15 && distance < 20) colour = ink;
      } else if (Math.abs(cross) < 4 && (Math.abs(distance - 12) < 5 || Math.abs(distance - 51) < 5)) {
        colour = distance % 2 === 0 ? metal : shades[1];
        if (cross === 3) colour = buffer;
      }
      const y = Math.floor((cross - u) / 2) - height;
      const drop = cross >= 0 && cross % 2 === 1 ? 2 : 1;
      pixel(u + cross, y, colour, 1, drop);
    }
  }
}

function coilCover(pixel, panel, start, end) {
  const shades = ['#562f32', '#9c5142', '#cf8360', '#bd6a57', '#a55443', '#8c413c', '#703536'];
  const seams = ['#35232b', '#7c403b', '#b26751', '#995749', '#85413a', '#743837', '#552b32'];
  panel(0, end - start, 5, 10, '#853f3b');
  panel(0, end - start, 4, 4, '#44303a');
  panel(6, 9, 4, 4, '#ecb656');
  for (let cross = -6; cross <= 6; cross++) {
    const height = 10 + Math.round(Math.sqrt(36 - cross * cross));
    const shade = Math.floor((cross + 6) / 2);
    for (let u = start; u <= end; u++) {
      const position = u - start;
      let colour = (position % 3 === 0 ? seams : shades)[shade];
      if (position % 15 === 0) colour = '#573635';
      const base = Math.floor((cross - u) / 2);
      if (position === 0) {
        pixel(u + cross, base - height, '#61383a', 1, height - 4);
        pixel(u + cross, base - 8, buffer);
        pixel(u + cross, base - 4, ink, 1, 2);
      }
      const drop = cross >= 0 && cross < 6
        ? height - 10 - Math.round(Math.sqrt(36 - (cross + 1) ** 2))
        : 0;
      pixel(u + cross, base - height, colour, 1, drop + 1);
      if (cross === 6) pixel(u + cross, base - 10, colour, 1, 6);
    }
  }
  panel(2, end - start - 2, 8, 8, '#a9705d');
  panel(3, 5, 5, 5, '#d3b98c');
}

// Ribbed steel hoppers with three sloping discharge bays between the
// bogies. Only the train heading to Boston carries the limestone load.
function hopper(pixel, start, end, loaded) {
  const length = end - start;
  const side = bodyPanel(pixel, start, end, false, 6);
  underframe(side, length, false, true);
  for (const x of [14, 21, 28]) {
    side(x - 3, x + 3, 3, 5, '#515664');
    side(x - 2, x + 2, 2, 3, '#707479');
    side(x - 1, x + 1, 1, 1, ink);
  }
  side(0, length, 5, 13, '#909aa0');
  side(0, length, 5, 6, '#636f7d');
  for (let x = 1; x < length; x += 7) {
    side(x, x + 1, 5, 12, '#58616a');
    side(x + 1, x + 1, 6, 13, '#c6ccd0');
  }
  side(10, 13, 7, 8, white);
  side(34, 37, 4, 4, yellow);
  side(3, 6, 6, 6, yellow);
  const grit = ['#c9b79e', '#e0d4bb', '#bba997', '#948979', '#d1c9b5'];
  for (let cross = -6; cross <= 6; cross++) {
    for (let u = start; u <= end; u++) {
      const distance = Math.min(end - u, u - start, 6 - Math.abs(cross));
      const base = Math.floor((cross - u) / 2);
      const x = u + cross;
      if (u === start) {
        pixel(x, base - 13, '#596268', 1, 10);
        pixel(x, base - 5, ink);
        if (cross === -3 || cross === 3) pixel(x, base - 12, '#a6acac', 1, 7);
      }
      if (!distance) {
        pixel(x, base - 14, cross < 0 ? '#edf0dd' : '#bec5c0');
      } else if (loaded) {
        const row = u - start;
        const noise = Math.abs((row * 113 ^ cross * 269 ^ start * 7) % grit.length);
        const rise = Math.min(distance, 1 + Math.round(1.8 * Math.abs(Math.sin(row / 6))));
        pixel(x, base - 13 - rise, grit[noise], 1, rise + 1);
      } else {
        const brace = (u - start) % 11 === 0;
        pixel(x, base - 14, brace ? '#9babae' : cross <= -3 ? '#505663' : '#2d333e');
      }
    }
  }
}

// A representative 3J42 formation photographed at Grantham on 14 Oct 2026.
// https://www.flickr.com/photos/tallyho2015/55592913896
// 69015 in grey with a red solebar, 69008 in GBRf blue and orange.
function class69Side(panel, length, greyEnd) {
  const paint = greyEnd ? grey : gbrBlue;
  const lettering = greyEnd ? white : gbrOrange;
  panel(0, length, 4, 14, paint);
  panel(0, length, 14, 14, gbrOrange);
  panel(0, length, 4, 4, greyEnd ? red : gbrOrange);
  for (const end of [0, length - 8]) {
    panel(end, end + 8, 5, 13, greyEnd ? yellow : gbrOrange);
    panel(end + 1, end + 7, 9, 13, ink);
    panel(end + 2, end + 6, 10, 12, '#45607a');
    panel(end + 2, end + 3, 12, 12, '#92bdcd');
    const x = end ? end + 4 : end + 5;
    panel(x, x, 6, 13, paint);
    panel(x + 1, x + 1, 7, 7, white);
  }
  panel(9, length - 9, 10, 13, chassis);
  for (let x = 10; x < length - 9; x += 2) panel(x, x, 11, 13, buffer);
  // Fleet number and GBRf lettering on opposite ends of the bodyside.
  for (let x = 11; x < 21; x += 2) panel(x, x, 6, 8, lettering);
  const mark = [
    '### ##  ###  ##',
    '#   # # # #  # ',
    '# # ##  ##  ###',
    '# # # # # #  # ',
    '### ##  # #  # ',
  ];
  mark.forEach((row,y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '#') panel(22+x, 22+x, 9-y, 9-y, lettering);
    }
  });
}

// Network Rail FEA-F flats with cylindrical water tanks in steel cradles,
// insulated pump cabinets and white guardrails.
function treatmentFlat(pixel, start, end) {
  const side = bodyPanel(pixel, start, end, false, 6);
  underframe(side, end - start, false, true);
  side(0, end - start, 4, 5, chassis);
  side(4, 6, 4, 4, yellow);
  side(34, 35, 4, 4, yellow);
  for (let c = -5; c <= 5; c++) {
    for (let u = start; u <= end; u++) {
      pixel(u + c, Math.floor((c - u) / 2) - 5, '#4d566a', 1, 2);
    }
  }
  for (const from of [28, 15, 2]) {
    const pump = from === 28;
    for (let c = -5; c <= 5; c++) {
      const radius = pump ? 5 : Math.round(Math.sqrt(25 - c * c));
      const height = 10 + radius;
      const shade = pump ? '#498fca' :
        ['#184e94','#408dc8','#74bced','#4f9bd2','#3884cb',tank,'#195390'][Math.floor((c + 6) / 2)];
      for (let u = start + from; u <= start + from + 10; u++) {
        const base = Math.floor((c - u) / 2);
        if (u === start + from) pixel(u + c, base - height, '#17437b', 1, 2 * radius + 1);
        pixel(u + c, base - height, shade, 1, 2);
      }
    }
    side(from, from + 10, 5, 6, '#17437b');
    side(from + 2, from + 8, 7, pump ? 15 : 9, tank);
    if (pump) {
      side(from, from + 10, 6, 14, tank);
      side(from + 1, from + 1, 6, 14, '#145184');
      side(from + 8, from + 8, 8, 13, '#145184');
      side(from + 2, from + 7, 11, 13, white);
      side(from + 4, from + 5, 12, 12, red);
      side(from + 6, from + 7, 13, 13, red);
    } else {
      side(from + 1, from + 9, 8, 9, '#165699');
      side(from + 3, from + 7, 10, 12, white);
      side(from + 5, from + 6, 11, 11, red);
      side(from + 7, from + 7, 12, 12, red);
    }
  }
  for (const x of [26, 33, 40]) side(x, x, 5, 10, '#d4d8d5');
  side(26, 40, 10, 10, '#d4d8d5');
}

// Keep the tank and both cab ends visible at timetable scale.
function treatmentProfile(pixel) {
  pixel(0, 11, chassis, 48, 3);
  for (const axle of [2, 6, 12, 19, 25, 33, 39, 43]) pixel(axle, 13, ink, 3, 3);
  for (const x of [0, 31]) {
    pixel(x + 2, 2, metal, 13, 2);
    pixel(x + 1, 3, chassis, 15, 2);
    pixel(x, 5, x ? gbrOrange : yellow, 17, 7);
    pixel(x + 4, 4, x ? gbrBlue : grey, 9, 8);
    pixel(x + 4, 5, chassis, 9, 3);
    pixel(x + 5, 9, x ? gbrOrange : white, 6, 2);
    pixel(x, 12, x ? gbrOrange : red, 17);
    for (const cab of [x + 1, x + 13]) {
      pixel(cab, 5, ink, 3, 4);
      pixel(cab, 6, '#5c8dad', 2, 2);
    }
  }
  pixel(17, 5, '#19407c', 14, 7);
  for (const x of [18, 25]) {
    pixel(x, 4, '#74bced', 5, 2);
    pixel(x, 6, tank, 5, 5);
    pixel(x + 1, 7, white, 3, 2);
    pixel(x + 2, 8, red, 2);
  }
  pixel(0, 10, '#fffcca', 2);
  pixel(46, 10, '#ff544e', 2);
}

function vehicle(pixel, kind, start, end, reverse, head, evening) {
  if (kind === 'hopper') return hopper(pixel, start, end, reverse);
  const wagon = kind === 'wagon';
  const engine = kind === 'db' || kind === 'aggregate' || kind === 'rhtt';
  const panel = bodyPanel(pixel, start, end, reverse, 6);
  for (let u = start; u <= end; u++) {
    const baseline = Math.floor(-u / 2);
    pixel(u, baseline - 16, ink, 1, 14);
  }
  underframe(panel, end - start, engine, wagon);
  if (wagon) {
    coilCover(pixel, panel, start, end);
    return;
  }
  if (kind === 'rhtt') class69Side(panel, end - start, start < 0);
  else if (kind === 'aggregate') aggregateSide(panel, end - start);
  else if (engine) locomotiveSide(panel, end - start);
  else passengerSide(panel, kind === 'emr', evening);
  paintRoof(pixel, kind, start, end, reverse);
  if (!reverse || engine) cab(pixel, kind, start, head);
}

// Representative 1Q49, photographed on this line on 13 March 2025.
// https://railwayworld.net/2025/03/14/wonderful-wainfleet/
// https://www.networkrail.co.uk/our-work/looking-after-the-railway/our-fleet-machines-and-vehicles/new-measurement-train-nmt
// Class 43 power cars, five measuring/crew coaches. Allocations vary.
function measurementTrain(pixel,direction,evening){
  function car(start,end,power,reverse,index){
    const n=end-start;
    const side=bodyPanel(pixel,start,end,reverse,6);
    for(let u=start;u<=end;u++)pixel(u,Math.floor(-u/2)-15,ink,1,14);
    underframe(side,n,false,false);
    side(0,n,4,14,'#b97a21');
    side(1,n-1,5,14,'#f4b628');
    side(1,n-1,12,14,yellow);
    side(2,n-2,13,13,'#ffe476');
    if(power){
      side(10,n-1,12,14,ink);
      side(25,34,5,13,chassis);
      for(let z=6;z<=12;z+=2)side(26,33,z,z,metal);
      for(let x=2;x<=6;x++)side(x,x,9,Math.min(13,9+x),ink);
      side(4,5,10,12,'#587394');
      side(8,8,5,13,'#a67828');
      side(n-6,n-2,5,13,'#d7921f');
      side(n-5,n-3,10,12,ink);
      // Small navy lettering over the red Network Rail flash.
      side(14,21,9,9,gbrBlue);
      for(let j=0;j<3;j++)side(14+j*3,16+j*3,7+j,7+j,red);
      side(0,2,4,4,red);
      side(0,1,6,6,direction===(reverse?1:-1)?'#fffed8':'#ff584c');
    }else{
      for(const x of [2,n-6]){
        side(x,x+4,5,13,'#d69528');
        side(x+1,x+3,9,12,'#394450');
      }
      for(let i=0;i<8;i++){
        const x=9+i*5;
        if(index===2&&i>3||index===1&&i===4)continue;
        side(x,x+3,8,12,'#302f37');
        side(x,x+2,9,11,evening&&i%3===1?'#ffdf8d':'#4f6875');
        side(x,x+2,11,11,'#90a6a8');
      }
    }
    paintRoof(pixel,power?'nmt':'mk3',start,end,reverse);
    if(power&&!reverse)cab(pixel,'nmt',start,direction===-1);
  }
  car(150,194,true,true);
  for(let i=2;i>=-2;i--)car(i*59-28,i*59+28,false,false,i);
  car(-194,-150,true,false);
}

function measurementProfile(pixel){
  pixel(1,11,ink,46,3);
  for(const x of [3,10,18,27,35,42])pixel(x,13,ink,3,2);
  pixel(3,4,yellow,42,8);
  pixel(14,2,'#a6a7a4',20,2);
  for(let x=15;x<=31;x+=4)pixel(x,6,ink,3,4);
  for(let side of [0,1]){
    const block=(x,y,c,w,h)=>pixel(side?48-x-w:x,y,c,w,h);
    block(3,2,chassis,11,3);
    block(2,5,ink,4,4);
    block(3,6,'#718ba2',2,2);
    block(1,9,yellow,5,3);
    block(0,10,side?red:white,2,1);
    block(7,9,red,3,1);
    block(10,5,ink,3,6);
    block(13,4,'#a05f21',1,8);
  }
}

function paintConsist(ctx, kind, direction, evening) {
  const pixel = painter(ctx);
  const freight = kind === 'db' || kind === 'aggregate';
  const length = kind==='nmt'?194:kind === 'rhtt' ? 92 : freight ? 78 : 68;
  // Narrow contact shadow and couplings, then the furthest vehicle first.
  for (let x = -length; x <= length; x++) {
    // Taper the contact shadow to the angle of the outer cab faces.
    const near = Math.max(0, 7 - x - length);
    const far = Math.max(0, 7 + x - length);
    pixel(x, Math.floor(-x / 2) - 6 + far, '#17142369', 1, 14 - near - far);
    pixel(x, Math.floor(-x / 2) - 5, ink, 1, 4);
  }
  if (evening) {
    // Keep the beam on the track bed and behind the body of the train.
    for (let step = 0; step < (kind === 'rhtt'||kind==='nmt' ? 14 : 25); step++) {
      const u = (length + step) * direction;
      const radius = 4 + Math.floor(step / 7);
      const colour = ['#ffed9d5c', '#ffed9d3c', '#ffed9d23', '#ffed9d12', '#ffed9d09'][Math.floor(step / 5)];
      for (let cross = -radius; cross <= radius; cross++) {
        pixel(u + cross, Math.floor((cross - u) / 2), colour);
      }
    }
  }
  if(kind==='nmt')return measurementTrain(pixel,direction,evening);
  if (kind === 'rhtt') {
    // The same pair reverses at Boston or Skegness. Only the lamps change.
    vehicle(pixel, kind, 45, 92, false, null, evening);
    treatmentFlat(pixel, 2, 42);
    treatmentFlat(pixel, -42, -2);
    vehicle(pixel, kind, -92, -45, false, direction === -1, evening);
  } else if (freight) {
    const wagon = kind === 'aggregate' ? 'hopper' : 'wagon';
    const vehicles = direction === 1
      ? [[kind, 19, 78], [wagon, -29, 16], [wagon, -77, -32]]
      : [[wagon, 32, 77], [wagon, -16, 29], [kind, -78, -19]];
    for (const [type, start, end] of vehicles) {
      vehicle(pixel, type, start, end, direction === 1, direction === -1, evening);
    }
  } else {
    for (let u = -2; u <= 2; u++) {
      pixel(u, Math.floor(-u / 2) - 16, chassis, 1, 14);
    }
    vehicle(pixel, kind, 2, 67, true, false, evening);
    vehicle(pixel, kind, -67, -2, false, direction === -1, evening);
  }
}

// Cache the sprite variants. Lighting of the terrain and bodywork
// belongs to the scene, the train only switches its own lamps and interior.
const sprites = new Map();

const regular={width:224,height:128,axis:70},long={width:448,height:240,axis:128};
export const spriteBounds=kind=>kind==='nmt'?long:regular;

export function drawTrain(ctx, { x, y, kind = 'emr', direction = 1, light = 1 }) {
  const {width,height,axis}=spriteBounds(kind);
  const evening = light < 0.62;
  const key = [kind, direction, evening].join('/');
  let sprite = sprites.get(key);
  if (!sprite) {
    sprite = typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(width,height)
      : ctx.canvas.ownerDocument.createElement('canvas');
    sprite.width = width;
    sprite.height = height;
    const paint = sprite.getContext('2d');
    paint.translate(width/2, axis);
    paintConsist(paint, kind, direction, evening);
    if (evening) {
      // Cool the bodywork under platform lights, retaining the warm cab lamps.
      const pixels = paint.getImageData(0,0,sprite.width,sprite.height);
      for(let i=0;i<pixels.data.length;i+=4) {
        const [r,g,b] = pixels.data.subarray(i,i+3);
        if (!pixels.data[i+3] || (r>=240 && g>195 && b<219)) continue;
        pixels.data[i]=r*.73+2;
        pixels.data[i+1]=g*.77+5;
        pixels.data[i+2]=b*.94+13;
      }
      paint.putImageData(pixels,0,0);
    }
    sprites.set(key, sprite);
  }
  ctx.drawImage(sprite, Math.round(x) - width/2, Math.round(y) - axis);
}

export function drawProfile(ctx, kind, x = 0, y = 0) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  const pixel = painter(ctx);
  if (kind === 'rhtt'||kind==='nmt') {
    if(kind==='nmt')measurementProfile(pixel);
    else treatmentProfile(pixel);
    ctx.restore();
    return;
  }
  const aggregate = kind === 'aggregate';
  const engine = kind === 'db' || aggregate;
  const emr = kind === 'emr';
  const body = aggregate ? pine : engine ? red : emr ? violet : white;
  pixel(1, 4, ink, 46, 9);
  pixel(3, 2, ink, 43, 2);
  pixel(5, 1, engine ? '#a7949b' : '#a6aabb', 40);
  pixel(4, 2, engine ? '#ff7358' : '#666c84', 42, 2);
  pixel(2, 4, body, 44, 8);
  pixel(2, 4, emr ? '#bd5d91' : engine ? '#ff6943' : '#d9e3ee', 44);
  pixel(3, 13, chassis, 41);
  for (const axle of [5, 9, 36, 40]) {
    pixel(axle, 13, ink, 3, 3);
    pixel(axle + 1, 14, '#8d90a1');
  }
  if (engine) {
    pixel(25, 5, ink, 11, 6);
    for (let i = 26; i < 36; i += 2) pixel(i, 5, metal, 1, 6);
    pixel(38, 5, ink, 4, 4);
    pixel(44, 8, yellow, 3, 4);
    if (aggregate) {
      pixel(5, 1, metal, 40);
      pixel(4, 2, jade, 42, 2);
      pixel(2, 4, '#f58644', 44);
      pixel(2, 5, yellow, 5, 7);
      pixel(43, 5, yellow, 3, 7);
      pixel(10, 7, yellow, 13, 3);
      for (const x of [11, 14, 17, 20, 22]) pixel(x, 8, pine, 1, 2);
      pixel(10, 11, darkPine, 13);
    } else {
      pixel(9, 5, '#ffbb93', 1, 7);
      pixel(13, 5, white, 10, 7);
      pixel(14, 6, red, 3, 5);
      pixel(15, 7, white, 1, 3);
      pixel(18, 6, red, 4, 5);
      pixel(19, 7, white, 2);
      pixel(19, 9, white, 2);
    }
  } else {
    pixel(2, 11, emr ? '#c083ad' : '#2958a1', 44);
    if (!emr) {
      pixel(2, 4, orange, 10, 8);
      pixel(12, 4, '#ff803b', 3, 5);
      pixel(15, 4, '#ff803b', 2, 2);
    }
    for (let w = 6; w < 45; w += 5) {
      pixel(w, 5, ink, 4, 4);
      pixel(w, 6, '#527699', 3, 2);
      pixel(w, 6, '#a9cfe1', 2);
    }
    for (const door of emr ? [11, 31] : [7, 40]) {
      pixel(door - 1, 4, emr ? white : '#ff9b49', 5, 8);
      pixel(door, 5, ink, 1, 4);
      pixel(door + 2, 5, ink, 1, 4);
    }
  }
  pixel(1, 5, ink, 4, 4);
  pixel(2, 5, '#567694', 2, 3);
  pixel(0, 8, yellow, 3, 4);
  pixel(0, 10, '#fffcca', 2);
  pixel(1, 12, ink, 4);
  ctx.restore();
}
