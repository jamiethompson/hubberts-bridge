import {yardDoor} from './game/thresholds.mjs';

// The stone wall is an advert at the A1121 junction. The actual drive is
// further north on Langrick Road. July 2026 street and aerial references.
// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/
function corner(t){
  const {dot,position,ellipse,line,pixelLine,floor,railFence,one,roll,tree}=t;
  // The footway bends into Langrick Road alongside the open field drain.
  floor(-259,-121,106,8,'#a39983');
  floor(-153,-250,7,125,'#998f7e');
  for(let i=0;i<=14;i++){
    const a=i*Math.PI/28;
    ellipse(...position(-165+16*Math.sin(a),-133+16*Math.cos(a)),5,3,'#a39983');
  }
  for(const [u,w,c] of [[-167,13,'#78923e'],[-164,9,'#566835'],[-162,6,'#374d39'],[-161,3,'#5d7764']])
    floor(u,-305,w,176,c);
  for(let i=0;i<136;i++){
    const a=-167+roll(13),b=-291+roll(157);
    line([a,b],[a+roll(3)-1,b,2+roll(4)],one(['#738536','#acb853','#485f28']));
  }
  railFence(-166,-129,12,0,6,0,true);
  railFence(-154,-161,0,32,6,0,true);
  tree(-238,-183,1.1);
  tree(-195,-212,.84);
  // A low bow of honey-coloured split stone with individual coping blocks.
  // Write on its curved face in five-pixel letters, never over the screen.
  const letters={A:[30,5,30],p:[62,18,12],l:[31],e:[14,21,6],t:[2,15,18],r:[30,4,2],
    H:[31,4,31],o:[14,17,14],i:[29],d:[12,18,31],a:[10,21,30],y:[38,40,30],
    P:[31,5,2],k:[31,8,20],' ':[0,0]};
  const words=[...'Appletree Holiday Park'].flatMap(c=>[...letters[c].map((bits,j,a)=>[bits,(a.length-1)/2-j]),[0,0]]);
  const span=92, inset=Math.floor((span-words.length)/2);
  const base=i=>Math.round(723-i*.39-5*(1-(1-i/46)**2));
  for(let i=0;i<=span;i++){
    const f=(i-span/2)/(span/2),arch=1-f*f;
    const x=1024-248-146+i,y=base(i),h=12+Math.round(5*arch);
    dot(x,y,'#716642',1,2);
    dot(x,y-h,one(['#dfbc83','#e3c68c','#e9cb93','#e2c28a']),1,h);
    for(let k=1;k<4;k++)dot(x,y-2-roll(h-3),one(['#cba972','#f4daa3','#e1bb85']));
    dot(x,y-h-1,one(['#fbdf9e','#f7e1b1','#ffe8ad']),1,2);
    if(i%4===0)dot(x,y-h-1-roll(2),'#ab8b61',1,2);
    dot(x,y-h+1,'#bd9a64');
    const [mask,offset]=words[i-inset]??[0,0];
    for(let j=0;j<6;j++)if(mask&(1<<j))dot(x,base(i+offset)-11+j,'#402b22');
    if(i>22&&i<71&&i%8!==0)dot(x,y-4,'#826143');
  }
  for(let i=0;i<3;i++)dot(627+i,710+i,'#aa844f',1,11);
  // Flax along the base.
  for(let i=4;i<span;i+=7+roll(4)){
    const x=633+i,y=Math.round(726-i*.39-5*(1-((i-46)/46)**2));
    ellipse(x,y,6,2,'#756032');
    for(let j=-4;j<=4;j++)pixelLine(x,y,x+j,y-(5+roll(3)-Math.abs(j)),one(['#524525','#948541','#444823','#c2ae52']));
  }
  // Back of the road sign and a pair of opposing green fingerposts.
  const [x,y]=position(-157,-128);
  dot(x+4,y-29,'#655f52',2,28);
  dot(x+4,y-29,'#d3d1c1',1,27);
  dot(x+1,y-30,'#616b70',8,11);
  dot(x+2,y-29,'#909da1',6,9);
  for(const a of [-6,3])dot(x+a,y-14,'#d6d5c6',2,15);
  for(const side of [-1,1])for(let i=0;i<=12;i++){
    const a=x-1+side*(i+1),b=y-16-Math.round((a-x)*.25),r=Math.min(3,12-i);
    dot(a,b-r,'#e8e6ca',1,2*r+1);
    if(r)dot(a,b-r+1,'#277553',1,2*r-1);
    if(i>0&&i<8&&i%3)dot(a,b,'#f2edca');
  }
}

// https://www.yell.com/biz/boston-sectional-buildings-boston-3766198/
// The October 2026 view shows the long brick frontage between the timber
// yard and Elms Farm. The sale board is too small to transcribe.
function frontage(t){
  const {dot,box,floor,face,line,position,bush,tree,hedge,brick,roof,grit,roll,one,
    windowPane,railFence,entrance}=t;
  // Leave the day-dependent field gate and its pull-in clear.
  t.isolated(()=>hedge(209,-126,47,0));
  grit(-84,-214,217,40);
  grit(-84,-177,104,43);
  grit(-61,-145,25,28);
  grit(-86,-178,28,58);
  // Rear store, small display sheds, palings and timber cut to length.
  t.fieldFront(()=>{
    hedge(137,-221,0,72);
    tree(119,-211,.81);
    brick(86,-218,45,31,12);
    roof(86,-218,45,31,12,8);
  });
  for(let j=0;j<7;j++){
    const u=-49+j*18,v=-211+roll(6);
    for(let k=0;k<2+roll(3);k++){
      box(u,v,14,19,k*2,2,'#d7ad74','#b5824a','#8e623d');
      for(let l=0;l<14;l+=4)line([u+l,v,k*2+2],[u+l,v+19,k*2+2],'#f2d198');
    }
  }
  for(const a of [20,46]) {
    box(a,-202,20,14,0,8,'#b08d5d','#c49761','#94633d');
    roof(a,-202,20,14,8,5,true);
  }
  // The brick terrace faces Boardsides. Muted red clay, slightly irregular
  // courses, white small-pane casements, climbing foliage and a low garden wall.
  t.fieldFront(()=>{
    const u=24,v=-174,w=112,d=30,h=25;
    brick(u,v,w,d,h);
    face('#ab6546',[u,v,h],[u,v+d,h],[u,v+15,h+12]);
    for(let i=0;i<230;i++)dot(...position(25+roll(109),-144,2+roll(22)),one(['#a15e43','#c88354','#cb8658','#b0734a']),2);
    for(const a of [30,45,61,73,84,99,111,122,131]){
      const width=a===30||a===84?8:5;
      windowPane(a,-144,3,width,6,true,a!==45&&a!==131);
      if(a===30||a===84)line([a+2,-144,3],[a+2,-144,9],'#f3e5c7');
    }
    for(const a of [61,78,92,111])windowPane(a,-144,15,a===78?7:5,7,true,a!==92);
    roof(u,v,w,d,h,12);
    for(let i=0;i<113;i+=3){
      line([u+i,-159,37],[u+i,-142,25],i%2?'#f9a96b66':'#8a3c2b55');
    }
    // Two inset rooflights aligned with the tiles.
    for(const a of [64,112]){
      const p=(dx,dy)=>[a+dx,-159+dy,37-12*dy/17];
      face('#503e37',p(0,3),p(7,3),p(7,11),p(0,11));
      face('#69818b',p(1,4),p(6,4),p(6,10),p(1,10));
      line(p(1,10),p(6,10),'#d3ad87');
      line(p(1,4),p(1,9),'#a1b6b8');
    }
    for(const a of [87,128]){
      box(a,-162,5,5,35,10,'#c38f63','#874934','#6c372c');
      box(a-1,-163,7,7,44,2,'#d69d72','#a46247','#804630');
      for(const k of [0,3])box(a+k,-161,1,2,46,3,'#443737','#be6341','#9a462c');
    }
    for(const [a,height] of [[55,13],[68,12],[89,16],[96,12]]){
      line([a,-144,1],[a+1,-144,height],'#67492e',2);
      for(let i=0;i<height*3;i++){
        const z=1+roll(height),offset=roll(5)-2;
        dot(...position(a+offset,-144,z),one(['#4b5621','#839125','#354621','#6b7d2a']),2,2);
      }
    }
  });
  for(let i=0;i<166;i++){
    const a=55+roll(45),z=12+Math.round(Math.sin(a*.45))+roll(3);
    dot(...position(a,-144,z),one(['#39441e','#596e21','#9eac37','#7f902e']),2,2);
  }
  // A break in the wall at the steps. No additional public entrance.
  floor(83,-143,10,25,'#ab997e');
  for(let i=0;i<4;i++)box(83,-141+i*5,9,4,0,2-i*.5,'#c3ae90','#897059','#714938');
  const wall=(x,y,l,b)=>box(x,y,l,b,0,3,'#dc9968','#9c553d','#7e4533');
  wall(21,-131,61,2);wall(93,-131,45,2);
  for(const a of [81,93])wall(a,-130,2,11);
  box(105,-136,1,1,0,18,'#cfc3a5','#ded8b8','#92866d');
  box(102,-136,7,1,10,8,'#faf6e1','#e6e0c8','#c8b990');
  box(102,-135,7,1,10,5,'#434641','#2c3939','#353432');
  line([103,-134,12],[107,-134,12],'#c6b36b');

  for(const [a,b] of [[-23,-175],[-3,-177],[-24,-151],[-3,-152]]){
    box(a,b,17,11,0,7,'#b9935f','#c99559','#8f613d');
    for(let k=1;k<7;k+=2)line([a,b+11,k],[a+17,b+11,k],'#a97547');
    roof(a,b,17,11,7,4,a===-3);
    windowPane(a+8,b+11,3,5,3,true,false);
  }
  brick(-81,-192,30,26,11);
  entrance(yardDoor,'yard');
  roof(-81,-192,30,26,11,6,true);
  railFence(-33,-130,49,0,5);
  hedge(-24,-126,40,0);
  bush(-88,-132);
  tree(-92,-166,.84);
}

// A yellow SPECS mast on either side of the village. Positions compressed.
// https://www.lincs.police.uk/advice/advice-and-information/road/l/camera-information/
// https://www.elmsfarmcottages.co.uk/contact
function camera(t,u,v,side){
  const {box,line,position,dot}=t;
  box(u-1,v-1,3,3,0,2,'#bab197','#858073','#7d786d');
  line([u,v,1],[u,v,39],'#8a6323',3);
  line([u,v,2],[u,v,40],'#ffd340',2);
  line([u,v,39],[u,v+side*15,39],'#9b6d22',3);
  line([u,v,40],[u,v+side*15,40],'#ffda49',2);
  line([u,v,33],[u,v+side*7,40],'#dfa82e');
  for(const i of [10,15]){
    const [x,y]=position(u,v+side*i,38);
    dot(x-2,y,'#594525',5,5);dot(x-2,y,'#f8c733',5,4);
    dot(x-2,y+1,'#282c2b',3,3);dot(x-2,y+1,'#74858c');
  }
}

export function boardsides(t){
  corner(t);
  frontage(t);
  camera(t,223,-122,1);
}

// Opposite the park sign, the small gravel pull-in runs up to an overgrown
// post-and-rail fence. The red hatch is a regular parked sprite, not baked in.
export function stationBay(t){
  const {line,face,railFence,position,dot,roll,one,bush,floor}=t;
  face('#a7987c',[-302,-76],[-198,-76],[-210,-48],[-291,-48]);
  face('#b7a888',[-299,-76],[-201,-76],[-211,-49],[-289,-49]);
  for(let i=0;i<335;i++){
    const a=-75+roll(26),b=Math.floor((a+75)*.4);
    dot(...position(-298+b+roll(95-b*2),a),one(['#a5967f','#cdbf9e','#94846c','#bcac90']),1+roll(3));
  }
  line([-301,-76],[-199,-76],'#dfcfaf');
  floor(-282,-76,7,3,'#575958');
  for(let i=-282;i< -275;i+=2)line([i,-76],[i,-73],'#b9aa91');
  for(let i=-295;i< -201;i+=5+roll(3))bush(i,-46,3+roll(3));
  railFence(-291,-48,86,0,6);
  for(const a of [-293,-285,-272,-240,-221,-215,-202])bush(a,-49,3+roll(3));
  line([-280,-48,6],[-274,-48,6],'#f3deb7',4);
  line([-279,-48,5],[-275,-48,5],'#b1432f',3);
  camera(t,-454,-70,-1);
}
