import {sellars} from './sellars.mjs';
import {golf} from './golf.mjs';
import {clubhouse} from './clubhouse.mjs';
import {lodges} from './lodges.mjs';
import {hotel} from './hotel.mjs';
import {hotelDrive,rangePoint as corner} from './game/park.mjs';

// 2026 Away Resorts plan and aerial view of Langrick Road. The map
// compresses ground distances while keeping the sprites at village scale.
// https://awrweb.azureedge.net/assets-app-service/media/filer_public/03/e8/03e82f67-a9dd-49a2-a2ef-c4a5a796f13f/apt-park-map-2026.pdf
export function appletree(t){
  const {line,ellipse,position,roll,one,dot,pave,face,tree,grass,grit,hedge,box,railFence,bush,lamp,belt,floor}=t;
  const ribbon=t.ribbon=(points,w,c)=>{
    const r=w/2;
    for(let i=0;i<points.length;i++){
      const [a,b]=points[i];
      ellipse(...position(a,b),Math.round(r*1.414),Math.max(1,Math.round(r*.707)),c);
      if(!i)continue;
      const [u,v]=points[i-1],d=Math.hypot(a-u,b-v);
      if(d===0)continue;
      const x=r*(v-b)/d,y=r*(a-u)/d;
      face(c,[a+x,b+y],[a-x,b-y],[u-x,v-y],[u+x,v+y]);
    }
  };
  const drive=(path,w=19)=>{
    ribbon(path,w+4,'#b2a58c');ribbon(path,w,'#77797a');
    ribbon(path,w-3,'#858481');
  };
  grass(-1700,-801,922,627);
  grass(-873,-1034,720,912);
  golf(t,()=>drive(hotelDrive));
  // Team Sellars' yard opens from Boardsides through brick gateposts.
  // The drive stops inside the yard. It is not the holiday park entrance.
  belt(-1450,-202,602,45,70);
  hedge(-1380,-122,597,0);hedge(-755,-122,519,0);
  t.resumePark();
  // Lay the gravel pitches before the loop road, terrace and planting.
  const sales=Array.from({length:5},(_,i)=>[-531+26*i,-278-4*i]);
  for(const [u,v] of sales)ribbon([[u+8,v-26],[u+8,v+42]],22,'#c7b688');
  // From the hotel spine into the car park and on around the terrace.
  const path=[[-315,-545],[-315,-473],[-302,-457],[-255,-452],[-238,-433],[-238,-358],[-249,-340],[-276,-334],[-460,-333],[-484,-319],[-530,-297],[-574,-296],[-612,-310],[-634,-349],[-649,-369],[-777,-391],[-860,-392]];
  drive(path);
  t.isolated(()=>sellars(t));
  tree(-184,-889,.98);
  // The footpath meets the verge, with the tarmac continuous across it.
  ribbon([[-288,-638],[-303,-638],[-303,-561],[-292,-551],[-222,-551],[-152,-516]],6,'#c0b494');
  drive([[-315,-545],[-301,-516],[-201,-516],[-191,-529],[-191,-616]]);
  // Two independent parking areas. Keep the south row's door positions
  // stable for the loose-dog scene. The centre aisle leads west to reception.
  pave(-457,-428,198,81);
  drive([[-451,-389],[-239,-389]],19);
  for(const v of [-426,-378]){
    for(let u=-443;u<=-263;u+=15)line([u,v],[u,v+25],'#ded9bf');
    line([-443,v===-426?v:v+25],[-263,v===-426?v:v+25],'#d3d1be');
  }
  lamp(-447,-351,0);lamp(-256,-408,0);
  // A footpath joins the hotel to the public verge near the hall.
  hedge(-157,-992,0,73);hedge(-157,-885,0,354);
  hedge(-157,-498,0,117);hedge(-157,-352,0,212);
  hedge(-290,-718,110,0);
  pave(-225,-701,67,132);
  for(const u of [-225,-182])for(let v=-697;v<=-577;v+=15)line([u,v],[u+23,v],'#d3cfb9');
  lamp(-168,-697,0);lamp(-166,-564,0);
  ribbon([[-252,-516],[-252,-531]],12,'#848481');
  for(const [u,v] of [[-177,-933],[-205,-942],[-238,-937],[-224,-866],[-180,-863],[-278,-716],[-186,-747]])tree(u,v,.9);
  // Tank and fenced service plot visible in the hotel aerial.
  railFence(-224,-787,50,0,5);railFence(-224,-787,0,61,5);
  ellipse(...position(-197,-760),17,9,'#616969');
  for(let h=1;h<=7;h++)ellipse(...position(-197,-760,h),15,8,h===7?'#d3d3c9':'#9d9e90');
  box(-220,-783,11,12,0,8,'#c3c6bf','#858c8c','#686b6b');
  for(const v of [-510,-471])t.cottage(-86,v,1);
  hotel(t);
  // A separate gravel display area south of the hotel on the 2026 aerial.
  grit(-298,-491,130,31);
  showRow(t,Array.from({length:4},(_,i)=>[-287+i*26,-493]),27);
  // The large grass net runs north from the range, separate from the nine greens.
  range(t);
  clubhouse(t);
  // Five display units, including the sales office, opposite the clubhouse.
  showRow(t,sales,41);
  // Footgolf stays on the open ground behind the sales pitches.
  for(const [a,b] of [[-545,-176],[-490,-198],[-436,-174],[-294,-245],[-245,-286]]){
    ellipse(...position(a,b),23,12,'#76a243');
    ellipse(...position(a,b),17,9,'#94ba4e');
    const [x,y]=position(a,b);
    ellipse(x,y,3,2,'#3d5f30');line([a,b],[a,b,13],'#fdf6d7');dot(x,y-13,'#ef6433',6,4);
  }

  for(const [u,v] of [[-187,-314],[-208,-232],[-274,-176],[-505,-156],[-389,-162],[-333,-215],[-591,-210]])tree(u,v,1.12);
  belt(-562,-152,240,23,17);bush(-252,-133);
  lodges(t);
}
function showRow(t,pitches,d){
  // Ground shadows first. Depth follows the projected base, not pitch number.
  const row=pitches.map(([u,v],n)=>({u,v,n,depth:v-u}));
  for(const {u,v} of row)t.shade(u,v,18,d);
  row.sort((a,b)=>a.depth-b.depth);
  for(const {u,v,n} of row)showHome(t,u,v,d,n);
}
function showHome({box,line,windowPane,railFence},u,v,d,n){
  box(u,v,18,d,0,11,'#a59477',n===2?'#eadcc3':'#c4ab8a','#948375');
  windowPane(u,v+6,4,7,5,false,false);
  if(d>29)windowPane(u,v+21,4,7,5,false,false);
  windowPane(u+2,v+d,3,13,7,true,false);
  box(u-1,v-1,20,d+2,11,2,'#535460','#394250','#41444b');
  for(let k=1;k<19;k+=4)line([u+k,v,13],[u+k,v+d,13],'#696d75');
  railFence(u,v+d+3,18,0,4);
}
function range(t){
  const {face,floor,line,box,position,ellipse,roll,dot,glow,lit}=t;
  // Toptracer. Twenty covered bays under a segmented, corrugated olive shed.
  // https://www.awayresorts.co.uk/parks/lincolnshire/appletree/things-to-do/golf/
  const field=[[-504,-694],[-395,-722],[-333,-461],[-460,-425]];
  face('#82a346',...field);
  for(let j=0;j<245;j+=11)face(j%2?'#8daf50':'#8aac4c',corner(0,j),corner(126,j),corner(126,j+11),corner(0,j+11));
  for(let i=0;i<820;i++){
    const [a,b]=position(...corner(roll(122),roll(231)+19));
    dot(a,b,i%6?'#789845':'#b1c86e',2);
  }
  for(const [d,n] of [[58,29],[91,86],[143,45],[205,80]]){
    const [x,y]=position(...corner(n,d));
    ellipse(x,y,11,6,'#709444');ellipse(x,y,7,4,'#b7cc66');dot(x,y-6,'#eeeecc',1,7);
    dot(x,y-6,'#dd5243',4,2);
  }
  for(const a of [0,126]){
    for(let z=4;z<=24;z+=5)line([...corner(a,8),z],[...corner(a,254),z],'#293d3f42');
    for(let d=8;d<255;d+=4)line([...corner(a,d),0],[...corner(a,d),24],'#263e4436');
    for(let d=8;d<255;d+=41)line([...corner(a,d),0],[...corner(a,d),26],'#3c4f53',2);
  }
  for(let i=19;i>=0;i--){
    const a=i*6,at=(x,d,z)=>[...corner(x,d),z];
    face('#485838',at(a,0,0),at(a+6,0,0),at(a+6,0,12),at(a,0,12));
    line(at(a,0,1),at(a,0,12),'#34452e');
    face('#85926b',at(a,-1,13),at(a+6,-1,13),at(a+6,18,15),at(a,18,15));
    line(at(a,-1,13),at(a,18,15),'#afba8b');
    line(at(a,0,12),at(a+6,0,12),'#d4c799');
    if(i<18){
      face('#394d5d',at(a+.5,3,14),at(a+5,3,14),at(a+5,14,15),at(a+.5,14,15));
      line(at(a+1,8,15),at(a+5,8,15),'#647887');
    }
    if(i%6===0){
      const [u,v]=corner(a,19);
      line([u,v],[u,v,24],'#414945',2);
      box(u-2,v,5,2,24,3,'#e6e4cd','#5d6766','#434744');
    }
  }
}
