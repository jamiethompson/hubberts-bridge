// Top Farm, Lineside. Layout from an aerial photograph and the July 2026
// view up the lane. The map compresses the yard between the A1121 and the
// park road. The gate sign is edge-on, so its wording is left unreadable.
// https://independentsonly.com/b/team-sellars-racing-boston
// https://www.toro.com/en/toro-location/GB6168256
// Pygott & Crone, south-facing courtyard and shared access to the yard.
// https://www.onthemarket.com/details/13986912/
// Earlier exterior photos of the conversion and garage, dates unspecified.
// https://media.onthemarket.com/properties/13946176/1464483336/image-0-1024x1024.jpg
// https://media.onthemarket.com/properties/15817482/1517649149/image-0-1024x1024.jpg
export function sellars(t){
  const {face,box,line,position,dot,windowPane,floor,brick,roof,ribbon,grass,grit,
    shade,tree,bush,hedge,railFence,roll,one}=t;

  // A north-south ridge. The two shallow factory roofs have pairs of
  // translucent rooflight strips. The steeper garden wings are pantiled.
  function gable(x,y,w,d,h,r,industrial=false){
    const mid=x+w/2,end=x+w,f=y+d;
    const colour=industrial?'#ac6539':'#ac5635';
    const dark=industrial?'#47484c':'#713f33';
    face(colour,[x,f,h],[end,f,h],[mid,f,h+r]);
    if(industrial){
      for(let u=2;u<w;u+=3)line([x+u,f,h],[x+u,f,h+Math.min(u,w-u)*2*r/w],'#995637');
      line([x,f,h-1],[end,f,h-1],'#824334',2);
      line([x,f,h-2],[end,f,h-2],'#ce8052');
    }
    const at=(a,b)=>[x+a,y+b,h+Math.min(a,w-a)*2*r/w];
    face(industrial?'#5b585b':'#944332',at(w/2,-1),at(w,-1),at(w,d+1),at(w/2,d+1));
    face(industrial?'#777578':'#c26540',at(0,-1),at(w/2,-1),at(w/2,d+1),at(0,d+1));
    for(let i=1;i<w/2;i+=industrial?3:2){
      line(at(i,-1),at(i,d+1),industrial?'#898689':'#dd8551');
      if(industrial)line(at(w-i,-1),at(w-i,d+1),'#68666a');
    }
    if(industrial&&w>=40)for(const a of [w/4,w*.75]){
      for(let b=6;b<d-4;b+=10){
        line(at(a-2,b),at(a-2,b+4),'#4d5153',2);
        line(at(a,b),at(a,b+4),'#b2b2a6',3);
        line(at(a,b),at(a,b+3),'#e9e6ce',2);
      }
    }
    line(at(w/2,-1),at(w/2,d+1),industrial?'#9d9892':'#e69361',2);
    line(at(0,0),at(0,d+1),dark,2);
    line(at(0,d+1),at(w/2,d+1),dark,2);
    line(at(w/2,d+1),at(w,d+1),dark,2);
  }
  function shutter(u,v,w,h,along){
    const pt=(i,z)=>[u+(along?i:0),v+(along?0:i),z];
    face('#443936',pt(0,0),pt(w,0),pt(w,h),pt(0,h));
    for(let z=1;z<h-1;z++)line(pt(1,z),pt(w-1,z),z%2?'#696e70':'#808486');
    line(pt(0,h),pt(w,h),'#544638',2);
    line(pt(0,h+1),pt(w,h+1),'#bdb396');
  }
  function gardenWing(x,y,w,d,garage){
    brick(x,y,w,d,12);
    if(garage){
      for(const offset of [2,14]){
        box(x-1,y+offset,1,10,0,10,'#a59c82','#453f39','#e1daca');
        for(const i of [3,6,9])line([x-1,y+offset+i],[x-1,y+offset+i,9],'#bbb7a8');
      }
    }else for(let v=y+4;v<y+d-7;v+=15)windowPane(x,v,4,6,5,false,v===y+4);
    gable(x,y,w,d,12,8);
  }
  function gatepost(x,y){
    box(x,y,4,4,0,10,'#c17657','#a2573d','#7f4935');
    for(let i=2;i<=8;i+=2)line([x+(i%4),y+4,i],[x+4,y+4,i],'#c77b57');
    box(x,y,4,4,10,1,'#eba172','#c07653','#93543f');
  }
  // Narrow approach flared where gravel meets tarmac, then a fork to
  // the barn conversions. The park's own carriageway is beyond a fence.
  grass(-852,-353,192,225);
  grass(-660,-280,67,152);
  grit(-831,-350,166,128);
  grit(-756,-202,88,50);
  ribbon([[-769,-123],[-769,-197],[-761,-268],[-761,-348]],17,'#b8a57d');
  ribbon([[-769,-121],[-769,-197],[-761,-268],[-761,-348]],15,'#d6c49f');
  face('#d6c49f',[-777,-137],[-761,-137],[-750,-111],[-788,-111]);
  ribbon([[-770,-181],[-743,-181],[-733,-193]],15,'#d6c49f');
  for(let i=0;i<136;i++)dot(...position(-775+roll(13),-209+roll(91)),one(['#c6b289','#e3d2ae']),2);
  hedge(-852,-369,97,0);
  hedge(-755,-356,87,0);
  railFence(-853,-373,98,0,5);
  railFence(-755,-358,87,0,5);
  hedge(-852,-364,0,149);
  hedge(-658,-346,0,218);
  // Screen the east side of the yard and retain the bordering garden.
  for(const [u,v] of [[-635,-294],[-647,-307],[-619,-281],[-648,-274],
    [-627,-284],[-607,-267],[-622,-262],[-642,-264],[-640,-151],[-605,-171]])
    tree(u,v,1+roll(3)/9);
  // East outbuildings by the grassy plot beyond the high hedge.
  grit(-649,-254,67,53);
  brick(-638,-248,51,21,15);
  box(-605,-227,7,1,0,10,'#be9779','#4f594f','#4b3b38');
  line([-604,-226,7],[-600,-226,7],'#bfd3c8',2);
  windowPane(-621,-227,4,8,7,true,true);
  roof(-638,-248,51,21,15,8,true);
  hedge(-648,-225,0,85);
  hedge(-648,-143,51,0);
  bush(-615,-178,8);

  // Twin long sheds. The four banks of skylights are on two separate ridges.
  shade(-747,-342,80,91);
  box(-747,-342,80,91,0,21,'#705043','#af6a45','#84513f');
  for(let n=0;n<2;n++){
    const u=-707-40*n;
    for(let i=1;i<40;i+=3)line([u+i,-251],[u+i,-251,19],'#a35f3e');
    line([u,-251,3],[u+40,-251,3],'#844e3c');
    windowPane(u+13,-251,12,13,5,true,false);
    gable(u,-342,40,91,21,6,true);
  }
  for(let v=-342;v< -251;v+=3)line([-747,v,1],[-747,v,19],'#985f49');
  for(const v of [-337,-307,-275])shutter(-747,v,18,15,false);
  for(const v of [-342,-318,-289,-252])line([-747,v,0],[-747,v,20],'#554b45',2);
  // Low lengths of stock along the concreted edge, visible from above.
  for(const u of [-737,-709,-683]){
    shade(u,-240,12,5);
    for(let z=0;z<4;z+=2)box(u,-240,12,5,z,2,'#998378','#74574b','#685954');
    for(const a of [2,8])line([u+a,-240,4],[u+a,-235,4],'#504c46');
  }
  // The shorter pair of workshops across the head of the lane.
  for(const y of [-361,-339]){
    brick(-839,y,61,21,16);
    windowPane(-820,y+21,10,14,4,true,false);
    face('#5c5f61',[-840,y,16],[-777,y,16],[-777,y+10,22],[-840,y+10,22]);
    face('#7f8082',[-840,y+10,22],[-777,y+10,22],[-777,y+22,16],[-840,y+22,16]);
    for(let i=-840;i< -777;i+=4)line([i,y+10,22],[i,y+22,16],'#959594');
    line([-840,y+22,16],[-777,y+22,16],'#56514c',2);
    line([-840,y+10,22],[-777,y+10,22],'#a7a8a2',2);
    face('#8f4739',[-839,y,16],[-839,y+21,16],[-839,y+10,22]);
  }
  // Low ancillary sheds and dark timber fencing along the west boundary.
  brick(-806,-306,22,93,13);
  shutter(-801,-213,13,10,true);
  gable(-806,-306,22,93,13,5,true);
  hedge(-818,-315,0,109);
  for(const [u,v] of [[-835,-302],[-831,-276],[-843,-248],[-838,-210],[-826,-228]])tree(u,v,1.1);
  box(-810,-203,31,2,0,7,'#a48b60','#594d43','#4e483f');
  box(-780,-204,2,50,0,7,'#997e57','#6b5949','#534a3f');
  for(let v=-201;v< -155;v+=4)line([-780,v],[-780,v,7],'#736658');

  // Two long, single-storey red-brick returns and a south-facing court.
  hedge(-753,-215,97,0);
  brick(-725,-211,62,17,12);
  for(const u of [-720,-709,-689,-677])windowPane(u,-194,3,6,6,true,u===-709);
  box(-701,-194,7,1,0,10,'#403d35','#7fada0','#39554c');
  line([-698,-193,1],[-698,-193,9],'#cee2cb');
  roof(-725,-211,62,17,12,8);
  floor(-716,-193,42,31,'#8da94c');
  floor(-710,-193,30,6,'#c4ac86');
  for(let i=0;i<58;i++)dot(...position(-709+roll(30),-186+roll(23)),one(['#7e9a3f','#9fb254']),2);
  gardenWing(-679,-194,16,68,false);
  for(const u of [-704,-686])bush(u,-166,5);
  box(-718,-156,38,2,0,6,'#cc825a','#a05942','#774133');
  gardenWing(-727,-181,16,28,true);
  hedge(-754,-146,78,0);
  bush(-749,-170,6);
  gatepost(-755,-172);
  gatepost(-755,-191);
  railFence(-756,-172,0,25,6);
  for(let i=0;i<4;i++)bush(-747+roll(12),-155+roll(12),4+roll(3));

  // Cottages to the left of the drive behind the high roadside hedge.
  brick(-842,-171,56,19,16);
  for(const u of [-836,-820,-807,-795])windowPane(u,-152,4,6,6,true,u===-807);
  roof(-842,-171,56,19,16,9,true);
  for(const u of [-829,-796])box(u,-164,4,4,22,7,'#562e25','#ac654b','#854d34');
  for(const [u,v] of [[-853,-188],[-828,-187],[-850,-153],[-837,-139],[-790,-143]])tree(u,v,.96);
  hedge(-844,-134,65,0);
  for(let i=0;i<6;i++)bush(-782,-160+i*6,7);
  for(let i=0;i<5;i++)bush(-756,-154+i*6,7);
  hedge(-788,-147,0,22);
  tree(-748,-139,1.16);
  gatepost(-783,-129);
  gatepost(-759,-129);
  box(-754,-126,14,2,0,5,'#a57a62','#99543e','#70483a');
  // Edge-on board and the small red-backed roadside warning at the gate.
  box(-756,-127,1,7,0,9,'#5d5650','#5e554a','#e1d4b3');
  for(const z of [2,4,7])line([-756,-126,z],[-756,-121,z],'#815341');
  const [sx,sy]=position(-737,-120);
  dot(sx,sy-17,'#494637',2,17);
  dot(sx,sy-14,'#ac3830',10,6);
  for(const i of [12,10])dot(sx+2,sy-i,'#eeddb8',6);
  for(let i=0;i<7;i++){
    dot(sx+5-i,sy-21+i,'#bb392b',i*2+1);
    if(i>1&&i<6)dot(sx+7-i,sy-21+i,'#efe8cf',i*2-3);
  }
}
