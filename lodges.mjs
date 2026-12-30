// 2026 park plan and aerial photography. Lanes are compressed and pitch
// counts reduced so that the individual lodges keep their village scale.
// https://awrweb.azureedge.net/assets-app-service/media/filer_public/03/e8/03e82f67-a9dd-49a2-a2ef-c4a5a796f13f/apt-park-map-2026.pdf
// Away Resorts' exterior and lakeside photos. No date supplied for the photos.
// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/
// https://awrweb.azureedge.net/assets/media/filer_public_thumbnails/filer_public/10/e2/10e2069b-d3d1-4b83-b8f6-11923662367c/apt-exterior-accommodation.jpg__652x560_q85_crop_subsampling-2_upscale.jpg
// https://awrweb.azureedge.net/assets/media/filer_public_thumbnails/filer_public/0e/61/0e61b221-f18a-4d6f-8316-5fd6e2c99b42/apt-holiday-home-lakes.png__652x560_q85_crop_subsampling-2_upscale.jpg
export function lodges({ dot, line, face, ellipse, position, ribbon, tree, bush, one, roll, random, lit }) {
  const circle = [-860, -392];
  const blackbird = [circle, [-880,-433], [-984,-578], [-1002,-611], [-1002,-699]];
  const kestrel = [circle, [-871,-365], [-884,-349], [-903,-342], [-1178,-342]];
  const kingfisher = [kestrel.at(-1), [-1212,-346], [-1252,-357], [-1285,-373],
    [-1323,-397], [-1352,-422], [-1450,-540], [-1496,-610]];
  const meadow = [kingfisher.at(-1), [-1518,-647], [-1518,-711], [-1503,-730], [-1430,-742]];
  const rise = [meadow[1], [-1545,-623], [-1565,-617], [-1586,-624], [-1610,-660], [-1623,-737]];
  const spur = [[-1440,-528], [-1537,-458]];
  const lanes = [blackbird, kestrel, kingfisher, meadow, rise, spur];
  const lake = [[-1184,-242], [-1269,-253], [-1315,-270], [-1373,-312], [-1398,-335],
    [-1406,-365], [-1446,-401], [-1470,-415]];
  const objects = [];
  const place = ([u,v],draw) => objects.push({depth:v-u, draw});

  // Each pitch follows its lane. Test the actual footprint against bends,
  // junctions and the next lodge so the decks cannot cross one another.
  const occupied = [];
  const key = (u,v) => Math.round(u / 3) * 1000 + Math.round(v / 3);
  function along(path, step, fn) {
    let offset = 0;
    for (let i=1; i<path.length; i++) {
      const [u,v] = path[i-1], dx=path[i][0]-u, dy=path[i][1]-v;
      const d = Math.hypot(dx,dy);
      for (;offset<d;offset+=step) fn(u+offset*dx/d,v+offset*dy/d,dx/d,dy/d);
      offset -= d;
    }
  }
  const reserved = new Set();
  function reserve(path, radius) {
    along(path, 3, (u,v) => {
      for(let i=-radius;i<=radius;i+=3)
        for(let j=-radius;j<=radius;j+=3)
          if (i*i+j*j<=radius*radius) reserved.add(key(u+i,v+j));
    });
  }
  for(const road of lanes) reserve(road, 9);
  reserve(lake, 24);
  const outside = (u,v) => u < -1679 || u > -828 || v < -799 || v > -215 || u+v < -2449 || v-u > 1314;
  function pitch(u,v,dx,dy,side) {
    const p = (x,y,z=0) => [u+dx*x-dy*y*side, v+dy*x+dx*y*side, z];
    const footprint = [];
    for(let x=-11;x<=17;x+=2) for(let y=13;y<=59;y+=2) {
      const [a,b] = p(x,y);
      if(outside(a,b) || reserved.has(key(a,b))) return;
      footprint.push(key(a,b));
    }
    footprint.forEach(k => reserved.add(k));
    occupied.push(p);
    place(p(0,36),()=>lodge(p,dy>dx ? 1 : -1, side*(dx+dy)<0));
  }
  function row(path, spacing, sides=[1,-1]) {
    along(path, spacing, (u,v,dx,dy) => {
      for (const side of sides) pitch(u,v,dx,dy,side);
    });
  }
  row([[-911,-342],[-1181,-342]],32);
  row([[-902,-464],[-975,-566]],32);
  row([[-1002,-606],[-1002,-700]],32);
  row([[-1198,-344], ...kingfisher.slice(1)],32,[-1]);
  row([[-1198,-344], ...kingfisher.slice(1)],41,[1]);
  row([[-1518,-659], ...meadow.slice(2)],34);
  row([[-1560,-619], ...rise.slice(3)],34);
  row([[-1504,-482],spur[1]],32);

  // Mown margins, rushes and a path following the water.
  ribbon([[-1160,-347],[-1152,-287],[-1160,-229],[-1233,-219],[-1330,-239],
    [-1397,-287],[-1430,-348],[-1509,-407],spur[1],[-1548,-543],rise[2]],4,'#cbb486');
  ribbon(lake,46,'#719344');
  ribbon(lake,39,'#466e48');
  ribbon(lake,36,'#4d8d83');
  ribbon(lake,28,'#569f9a');
  along(lake,2,(u,v,dx,dy)=>{
    const w = roll(28)-14;
    dot(...position(u-w*dy,v+w*dx),one(['#7bb3a3','#49908b','#a2c9ae']),roll(5)+1);
    if(roll(3)) return;
    const s=one([-18,18]), x=u-s*dy,y=v+s*dx;
    for(let i=0;i<5;i++) line([x+i,y],[x+i+roll(3)-1,y,2+roll(4)],one(['#648333','#94a343','#b1b357']));
  });
  for (const p of occupied) {
    face('#bcb698',p(-10,9),p(18,9),p(18,15),p(-10,15));
    face('#bcb698',p(9,14),p(18,14),p(18,34),p(9,34));
    face('#908e84',p(10,9),p(17,9),p(17,31),p(10,31));
    if(roll(2)) place(p(13,47),()=>bush(...p(13,47).slice(0,2),4));
  }
  for (const [width,col] of [[20,'#bfb69d'],[16,'#908d85']]) {
    for (const lane of lanes) ribbon(lane,width,col);
    const [x,y]=position(...circle);
    const r=width===20?32:30;
    ellipse(x,y,r,r/2,col);
  }
  const [cx,cy]=position(...circle);
  ellipse(cx,cy,14,7,'#d7c9a6');
  ellipse(cx,cy,12,6,'#7c963c');
  place(circle,()=>bush(...circle,5));

  // Mature tree belts on the former fairways.
  function belt(path,spread) {
    along(path,6,(u,v)=>{
      for(let i=0;i<3;i++) {
        const a=u+(random()-0.5)*spread,b=v+(random()-0.5)*spread;
        if(outside(a,b)||reserved.has(key(a,b))) continue;
        if(roll(4)) place([a,b],()=>tree(a,b,0.66+random()*0.35));
        else place([a,b],()=>bush(a,b,4+roll(4)));
      }
    });
  }
  belt([[-846,-475],[-937,-619],[-934,-729],[-1039,-759]],24);
  belt([[-1077,-714],[-1073,-577],[-951,-438]],23);
  belt([[-857,-243],[-965,-252],[-1107,-242],[-1140,-267]],38);
  belt([[-1011,-420],[-1176,-456],[-1326,-527],[-1417,-667]],30);
  belt([[-1254,-222],[-1354,-259],[-1425,-307],[-1511,-383],[-1613,-501],[-1651,-609]],30);
  belt([[-1619,-578],[-1557,-555],[-1527,-527]],24);
  belt([[-1385,-770],[-1370,-698],[-1406,-656]],26);
  belt([[-1648,-779],[-1530,-774],[-1450,-788]],21);

  // Shallow dark gables, timber cladding and the raised, railed deck.
  function lodge(p,near,front) {
    const [wall,shade] = one([['#c38959','#925839'],['#ab997d','#796958'],['#b67a51','#814d37']]);
    const w=near*8, y=front?21:56;
    const dark='#343c45';
    const pane=one(['#688492','#899b9f','#86a1a3']);
    const roof=one(['#535c66','#64656a','#6b6d6c']);
    const end=(a,b,z,h,c)=>face(c,p(a,y,z),p(b,y,z),p(b,y,h),p(a,y,h));
    const side=(a,b,z,h,c)=>face(c,p(w,a,z),p(w,b,z),p(w,b,h),p(w,a,h));
    function deck() {
      face(dark,p(-9,13),p(9,13),p(9,13,3),p(-9,13,3));
      face('#999b99',p(-9,13,3),p(9,13,3),p(9,22,3),p(-9,22,3));
      for(let i=-9;i<=9;i+=3) line(p(i,13,3),p(i,13,7),dark);
      line(p(-9,13,7),p(9,13,7),dark);
      line(p(-9,13,8),p(9,13,8),'#babfbb');
      line(p(near*9,13,7),p(near*9,21,7),dark);
      for(let i=0;i<3;i++) line(p(3,10+i,i+1),p(8,10+i,i+1),'#d6d1bc');
    }
    face('#36463378',p(-9,18),p(10,18),p(10,59),p(-9,59));
    if(!front) deck();
    side(21,56,0,15,wall);
    end(-8,8,0,15,shade);
    for(let z=2;z<=14;z+=3) {
      line(p(w,21,z),p(w,56,z),shade);
      line(p(-8,y,z),p(8,y,z),wall);
    }
    side(21,56,0,3,dark);
    end(-8,8,0,3,dark);
    for(const a of [23,35,46]) {
      side(a,a+7,a===35?3:6,13,dark);
      side(a+1,a+6,7,12,pane);
      line(p(w,a+1,12),p(w,a+5,12),'#e3e3d4');
    }
    if(front) {
      end(-7,7,3,14,dark);
      for(const a of [-6,1]) {
        end(a,a+5,4,13,pane);
        if(!roll(4)) lit(()=>end(a+1,a+4,5,12,'#ffd88a'));
        line(p(a,y,5),p(a,y,13),'#e4e0cb');
      }
    } else {
      end(-4,4,7,13,dark);
      end(-3,3,8,12,pane);
    }
    face(shade,p(-8,y,15),p(8,y,15),p(0,y,18));
    for(const a of [-near*9,near*9]) {
      face(a===near*9?roof:'#424953',p(a,20,15),p(a,57,15),p(0,57,18),p(0,20,18));
      line(p(a,20,15),p(a,57,15),dark);
      line(p(a,y,15),p(0,y,18),dark);
    }
    line(p(0,20,18),p(0,57,18),'#929798');
    if(front) deck();
  }
  objects.sort((a,b)=>a.depth-b.depth).forEach(item=>item.draw());
}
