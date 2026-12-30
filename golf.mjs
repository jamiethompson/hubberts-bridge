import {corridors,ponds as waterHazards,bunkerLobes,clearLane} from './game/golf-layout.mjs';
export {corridors};
export function golf(t,drawHotelDrive){
  const {roll,random,one,floor,ellipse,dot,position,face,tree,bush,hedge,line,ribbon}=t;
  function pool(u,v,x,y,c){ellipse(...position(u,v),x,y,c);}
  // Joined, rounded ribbons of fairway and semi-rough. Sample across the
  // centre line so the cut lines follow the direction of the dogleg.
  function fairway(points,n){
    const size=[72,64,51,52,42,54,68,51,75][n];
    const strips=[];
    let before=points[0];
    for(let i=0;i<points.length-1;i++){
      const a=points[i],b=points[i+1],c=points[i+2]||b;
      const steps=Math.round(Math.hypot(a[0]-b[0],a[1]-b[1]));
      for(let j=0;j<steps;j++){
        const f=j/steps;
        const loc=a.map((x,k)=>.5*(2*x+(-before[k]+b[k])*f+
          (2*before[k]-5*x+4*b[k]-c[k])*f*f+(-before[k]+3*x-3*b[k]+c[k])*f**3));
        strips.push(loc);
      }
      before=a;
    }
    const limit=strips.length;
    for(const outside of [true,false])for(let j=1;j<limit;j++){
      const [u,v]=strips[j],[x,y]=strips[j-1],ang=Math.atan2(v-y,u-x);
      const k=j/limit;
      const w=(size*.5+Math.sin(j*.036+n)*4+Math.sin(j*.061)*2)*
        Math.min(1,Math.sqrt(k*4),Math.sqrt((1-k)*4))+(outside?9:0);
      const a=Math.sin(ang)*w,b=-Math.cos(ang)*w;
      const colour=outside?'#759941':Math.floor(j/13)%2?'#8fb650':'#98bd55';
      line([u-a,v-b],[u+a,v+b],colour,2);
    }
    for(let i=0;i<limit*2;i++){
      const [u,v]=one(strips);
      dot(...position(u+roll(26)-13,v+roll(24)-12),one(['#bdd06266','#83aa4759','#71913d42']),2);
    }
    const [a,b]=points[0];
    pool(a,b,17,9,'#5b843b');pool(a,b-1,15,7,'#88b84f');
    for(const j of [-7,7])dot(...position(a+j,b,1),'#fff6d2',2,2);
  }
  function green(u,v,n){
    pool(u,v,38,20,'#799f42');pool(u,v,31,16,'#5d913c');
    pool(u,v,27,14,'#82b84d');pool(u+8,v-5,19,13,'#82b84d');
    for(let i=0;i<55;i++)dot(...position(u+roll(24)-12,v+roll(24)-12),'#a9cc6888',2);
    for(let side=0;side<1+n%2;side++){
      const lobes=bunkerLobes(n,side);
      // Lobe edges overlap. Paint one continuous lip around each trap.
      for(const [r,dy,c] of [[11,0,'#6e8a39'],[10,0,'#b59e5d'],[8,1,'#ecd699']]){
        for(let k=0;k<4;k++){
          const [x,y]=position(...lobes[k]);
          ellipse(x,y+dy,r-(k%3),Math.ceil(r/2),c);
        }
      }
    }
    pool(u,v,3,1,'#48572f');
    line([u,v],[u,v,17],'#354443',2);
    line([u,v,1],[u,v,17],'#fff6d5');
    const [x,y]=position(u,v,18);
    for(let k=0;k<9;k++)dot(x+k,y+(k>4?1:0),k%5===4?'#e2a411':'#ffda36',1,6-Math.floor(k/4));
  }
  const ponds=[];
  // Preserve the number and variation of trees on each belt. Pull trunks
  // and any low branches over the water back onto the far bank.
  function bank(u,v,r){
    const [x,y]=position(u,v);
    let shift=0;
    for(const pond of ponds){
      let near=-Infinity,far=Infinity;
      for(const [a,b,w] of pond){
        const d=Math.abs(x-a);
        if(d>w+10*r)continue;
        const half=.5*Math.sqrt(Math.max(0,w*w-d*d));
        far=Math.min(far,b-half);
        near=Math.max(near,b+half);
      }
      if(y<=near+32*r)shift=Math.max(shift,Math.ceil(y-far+6));
    }
    return [u+shift,v-shift,r];
  }
  function wood(points,n=2,place=null){
    const trees=[];
    for(let i=1;i<points.length;i++){
      const [u,v]=points[i-1],[x,y]=points[i];
      const length=Math.hypot(x-u,y-v);
      for(let j=0;j<length;j+=9+roll(5)){
        for(let k=0;k<n;k++){
          const a=u+(x-u)*j/length+roll(n*11)-n*5.5,b=v+(y-v)*j/length+roll(n*11)-n*5.5;
          trees.push(bank(a,b,.52+random()*.57));
        }
      }
    }
    trees.sort(([a,b],[x,y])=>(b-a)-(y-x));
    for(const [u,v,r] of trees){
      if(clearLane(u,v))continue;
      const shrub=!roll(6),draw=shrub?bush:tree,size=shrub?5+roll(5):r;
      if(place)place(draw,u,v,size);
      else draw(u,v,size);
    }
  }
  function lake(path,d){
    const pond=[];
    ponds.push(pond);
    for(let i=1;i<path.length;i++){
      const [a,b]=path[i-1],[x,y]=path[i];
      const steps=Math.ceil(Math.hypot(x-a,y-b)/7);
      for(let j=0;j<=steps;j++)pond.push([...position(a+(x-a)*j/steps,b+(y-b)*j/steps),d*.72]);
    }
    for(const [size,colour] of [[d+18,'#a8ae58'],[d+10,'#6c853a'],[d+4,'#405c3c'],[d,'#254e4e'],[d-5,'#265e66'],[d-11,'#326f76']])ribbon(path,size,colour);
    for(const [u,v] of path)for(let i=0;i<22;i++)
      dot(...position(u+roll(d*.54)-d*.27,v+roll(d*.54)-d*.27),one(['#61988e','#367e88','#7aa094']),1+roll(5));
  }
  // The course sits between the lodge approaches and Langrick Road.
  const edge=[[-142,-1088],[-782,-1484],[-1113,-1067],[-1100,-784],[-803,-351],[-608,-362],[-313,-491],[-154,-910]];
  face('#7b9e41',...edge);
  for(let i=0;i<77000;i++){
    const a=-1100+roll(935),b=-1400+roll(1000);
    if(b< -1010+.56*a||b>Math.min(-395,a+405))continue;
    dot(...position(a,b),one(['#8daa44','#91ab4e','#95b34a','#658a3988']),1+roll(4));
  }
  hedge(-1580,-801,461,0);
  for(let i=0;i<5;i++)wood([[-1455+i*89,-770],[-1418+i*92,-674],[-1327+i*76,-588]],1);
  const boundary=[[-143,-1080],[-774,-1472],[-1135,-1697]];
  ribbon(boundary,22,'#a09571');ribbon(boundary,17,'#797976');
  ribbon([[-107,-1018],[54,-1018],[582,-1018]],13,'#787b76');
  wood([[-178,-1060],[-765,-1428],[-1086,-1034],[-1068,-786]]);
  wood([[-1061,-816],[-1119,-1001],[-1324,-1063],[-1654,-875]]);
  for(const [i,path] of corridors.entries())fairway(path,i);
  for(const [points,size] of waterHazards)lake(points,size);
  drawHotelDrive();
  // The western verge follows the bend. Leave the carriageway clear
  // of trunks but let the canopy overhang the edge of the tarmac.
  const grove=t.planting();
  wood([[-326,-784],[-318,-960],[-344,-1044]],2,(draw,u,v,size)=>{
    // Taper the shift back to zero as the drive bends away to the east.
    const west=Math.min(16,Math.max(0,(v+834)*.35));
    grove.add(draw,u-west,v,size);
  });
  grove.paint();
  for(const row of [
    [[-420,-725],[-438,-851],[-463,-985],[-508,-1016]],
    [[-482,-784],[-573,-747],[-695,-734]],
    [[-596,-601],[-635,-652],[-636,-677]],
    [[-554,-865],[-697,-939],[-782,-883],[-858,-792]],
    [[-451,-1114],[-591,-1106],[-736,-1019],[-845,-937],[-912,-842]],
    [[-950,-846],[-884,-1010],[-764,-1122],[-668,-1145]],
    [[-1031,-1035],[-920,-1194],[-802,-1328],[-720,-1312]],
    [[-859,-812],[-804,-672],[-672,-536],[-644,-511]],
    [[-1018,-802],[-921,-707],[-832,-572],[-754,-458],[-672,-421]]
  ])wood(row,2);
  for(const [n,path] of corridors.entries())green(...path.at(-1),n);
  // The two detached ponds on the other side of Langrick Road are
  // separated from the playing area by the public road and hedge.
  t.isolated(()=>t.grass(-103,-1011,382,12));
  t.grass(-103,-1000,382,443);
  hedge(-99,-1002,0,418);hedge(260,-998,0,424);
  for(let i=0;i<21;i++)line([-71,-986+i*20],[246,-986+i*20],'#d5c16a48',3);
  lake([[88,-866],[79,-824],[75,-802]],74);
  lake([[107,-681],[137,-711],[120,-674],[91,-660],[78,-691]],61);
  t.pondVerge.paint();
  wood([[28,-920],[22,-860],[8,-750],[-18,-724],[-68,-707]],1);
  wood([[194,-610],[236,-662],[246,-747]],1);
  hedge(-102,-550,339,0);
}
