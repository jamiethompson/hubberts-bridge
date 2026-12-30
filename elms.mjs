import {farmDoor} from './game/thresholds.mjs';

// Elms Farm, north of Boardsides. An October 2026 street view and an
// aerial photograph show the approach, pantiles and shape of the farmyard.
// https://weddingbarnvenue.co.uk/admin/resources/Downloads/elms-farm-cottages-the-granary-location-map.pdf
// https://www.weddingbarnvenue.co.uk/admin/resources/Downloads/the-granary-wedding-brochure.pdf (p. 6)
// The plan gives the relative positions of the converted buildings. Distances
// are compressed. The panel count and details on unseen walls are illustrative.
export function elms(t) {
  const {dot,position,box,line,face,floor,railFence,hedge,bush,tree,windowPane,
    entrance,lawn,grit,pave,brick,roof,shade,roll,one}=t;

  // Separate visitor and working farm drives, with the paddock and a narrow
  // strip of gravel parking west of the cottages. The farm car uses the
  // open yard beside the solar shed, beyond the Granary's projected eaves.
  lawn(257,-438,227,317);
  grit(298,-432,171,170);
  grit(414,-302,29,185);
  grit(395,-410,88,71);
  grit(260,-165,74,36);
  pave(281,-177,101,46);
  pave(282,-146,25,29);
  pave(286,-270,128,103);
  floor(311,-253,77,50,'#c4b18d');
  for(let v=-251;v< -203;v+=5)
    line([312,v],[387,v],'#b39f81');
  for(let u=314;u<387;u+=6)
    line([u,-252],[u,-204],'#d0bd9b');
  hedge(260,-436,215,0);
  hedge(482,-433,0,302);
  hedge(444,-337,0,105);
  railFence(292,-434,0,153,6);
  railFence(258,-281,34,0,6);
  tree(472,-418,.88);
  tree(455,-317,.98);

  // Small pale corrugated shed on the far side of the service lane.
  box(437,-390,42,38,0,15,'#90887d','#a9957a','#88796e');
  for(const v of [-385,-370]){
    box(436,v,1,12,0,12,'#ddb78c','#827868','#555758');
    for(let z=2;z<12;z+=2)line([436,v,z],[436,v+12,z],'#696967');
  }
  roof(437,-390,42,38,15,6,true);

  // The large shed behind the cottages has a long north-south ridge.
  // The two banks of dark cells stop short of the verge and ridge cap.
  shade(310,-416,84,137);
  box(310,-416,84,137,0,20,'#77766e','#89867a','#686b64');
  for(let v=-414;v< -279;v+=4)line([310,v,0],[310,v,20],'#585957');
  for(let u=312;u<393;u+=4)line([u,-279,0],[u,-279,20],'#74716a');
  face('#858579',[310,-279,20],[352,-279,28],[394,-279,20]);
  for(const slope of [1,-1]){
    const p=(i,v)=>[352+i*slope,v,28-i*8/44];
    face('#b5b4ac',p(0,-418),p(44,-418),p(44,-277),p(0,-277));
    face(slope>0?'#515e72':'#39465b',p(3,-414),p(41,-414),p(41,-281),p(3,-281));
    for(let i=3;i<=41;i+=9.5)
      line(p(i,-414),p(i,-281),slope>0?'#798697':'#687689');
    for(let v=-414;v<=-281;v+=7)
      line(p(3,v),p(41,v),slope>0?'#9ba1ad':'#848b95');
    line(p(44,-418),p(44,-277),'#585453',2);
    line(p(0,-277),p(44,-277),'#595954',2);
  }
  line([352,-418,28],[352,-277,28],'#dcd9c9',2);
  hedge(295,-416,0,128);
  hedge(261,-438,0,266);
  for(const v of [-405,-331,-287])tree(271,v,.72);

  // The house beyond the service lane is tucked back amongst mature trees.
  tree(465,-267,1.3);
  tree(479,-239,1.16);
  brick(450,-227,32,27,21);
  for(const z of [4,13]){
    for(const u of [454,472])windowPane(u,-200,z,5,5,true,z===4);
    for(const v of [-222,-210])windowPane(450,v,z,5,5,false,z===13);
  }
  roof(450,-227,32,27,21,9,true);
  box(473,-217,4,5,26,10,'#bf8662','#a4694f','#773e33');
  tree(472,-188,.94);
  tree(449,-171,.85);
  tree(473,-138,1.15);
  hedge(446,-156,0,33);
  hedge(445,-125,35,0);

  // Sawn brick gables on the wings which run perpendicular to Boardsides.
  function gable(u,v,w,d,h,r){
    const end=v+d,mid=u+w/2;
    face('#bc6845',[u,end,h],[u+w,end,h],[mid,end,h+r]);
    line([mid,end,h],[mid,end,h+3],'#6a4437',2);
    for(let i=-1;i<=w+1;i++){
      const z=h+(1-Math.abs(2*i-w)/(w+2))*r;
      line([u+i,v-1,z],[u+i,end+1,z],i%3?'#bd5735':'#e17f4d',2);
      for(let j=3;j<d;j+=5)
        dot(...position(u+i,v+j+roll(3),z),one(['#9e4930','#e28a4e']));
    }
    line([u-1,v-1,h],[u-1,end+1,h],'#6d3a2e',2);
    line([mid,v-1,h+r],[mid,end+1,h+r],'#f0a26c',2);
    for(const eave of [u-1,u+w+1])
      line([mid,end+1,h+r],[eave,end+1,h],'#713c2d',2);
  }

  // Granary on the east side, with tall glazed bays onto the courtyard.
  brick(386,-268,26,60,18);
  for(const v of [-261,-246,-231,-216]){
    windowPane(386,v,2,7,10,false,v!==-246);
    line([386,v-1,14],[386,v+8,14],'#774b3a',2);
  }
  gable(386,-268,26,60,18,11);
  // Yew and Ash on the north side.
  brick(289,-272,95,20);
  for(const u of [296,311,339,355,372])windowPane(u,-252,4,6,5,true,!!roll(2));
  roof(289,-272,95,20,14,9);
  // Timber pergola and planting inside the courtyard.
  for(const u of [321,337])for(const v of [-245,-232])
    line([u,v],[u,v,11],'#846443',2);
  for(let u=319;u<340;u+=4)line([u,-247,12],[u,-230,12],'#debd87',2);
  for(const v of [-245,-232])line([319,v,11],[339,v,11],'#98673d',2);
  for(const [u,v] of [[360,-238],[338,-217],[377,-217]]){
    floor(u-3,v-2,9,7,'#907f66');
    box(u-3,v-3,6,6,0,3,'#825642','#b47047','#a06242');
    bush(u,v-1,4);
  }

  // Stables project beyond the southern eaves, east of the cottage row.
  brick(387,-208,24,46,14);
  windowPane(387,-180,4,6,6,false,false);
  windowPane(395,-162,4,7,6,true,true);
  gable(387,-208,24,46,14,10);
  // Low pantiled Willow, Walnut, Holly and Beech frontage. Recessed
  // grey-green double doors, dark glass and painted benches in the apron.
  brick(318,-199,66,26,14);
  for(const u of [320,337,353,370]){
    for(let i=0;i<8;i++){
      const [x,y]=position(u+i,-173);
      dot(x,y-11,'#744339',1,11);
      dot(x,y-10,i%4===0?'#54615b':'#77847a',1,10);
      if(i%4===1||i%4===2)dot(x,y-9,'#26383b',1,6);
    }
    windowPane(u+10,-173,5,4,4,true,u===337);
    if(u===320||u===353){
      box(u+8,-171,7,2,1,1,'#abb2a1','#7d9587','#617260');
      line([u+8,-171,4],[u+15,-171,4],'#abbeac',2);
      for(const x of [u+8,u+14])line([x,-170],[x,-170,2],'#584f42');
    }else bush(u+10,-168,3);
  }
  roof(318,-199,66,26,14,9);
  // Oak and Elm. The west gable retains the registered NPC threshold.
  brick(289,-252,23,78,13);
  for(const v of [-243,-230,-216,-197,-184])windowPane(289,v,4,6,5,false,!!roll(2));
  entrance(farmDoor,'farm');
  gable(289,-252,23,78,13,10);
  hedge(277,-259,0,81);
  tree(268,-203,.85);
  tree(391,-149,.99);
  tree(411,-134,.82);

  // Two gaps through the frontage. A pale board on posts and a smaller
  // pavement A-board mark the visitor entrance. Text is below pixel scale.
  hedge(313,-126,100,0);
  hedge(258,-126,22,0);
  for(const u of [272,280])line([u,-123],[u,-123,11],'#725e43',2);
  box(271,-124,10,1,3,8,'#faf5e3','#e9e2cb','#897558');
  for(const z of [5,7,9])line([273,-123,z],[279,-123,z],'#a2a18a');
  box(278,-121,4,2,0,6,'#ede7ce','#e9e5ce','#908975');
  line([279,-119,2],[281,-119,3],'#47493c',2);
}
