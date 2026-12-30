// Boston West Hotel • guest accommodation east of the spine road.
// The 2019 west view shows brown horizontal boards. The operator now
// illustrates vertically striped cladding. Use its finish and the split
// roof, dark balcony recesses and glazed connection visible in both.
// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/hotel/
// https://www.visitlincoln.com/listing/boston-west-hotel/95686101/
import {hotelDoor} from './game/hotel-path.mjs';
export function hotel(t){
  const {face,box,floor,dot,line,position,lit,glow,bush,roll,one}=t;
  const [u,v]=hotelDoor.at;
  floor(-298,-705,72,134,'#657338');
  floor(-300,-701,71,126,'#b3a48d');
  floor(-305,v-6,20,12,'#beb8a9');
  function glassWall(a,b,length,z,h,dark,light){
    face(dark,[a,b,z],[a,b+length,z],[a,b+length,z+h],[a,b,z+h]);
    face(light,[a,b+1,z+1],[a,b+length-1,z+1],[a,b+length-1,z+h-1],[a,b+1,z+h-1]);
    line([a,b+1,z+h-2],[a,b+length-1,z+h-2],'#a5c5c5');
  }
  // The two wings run north to south, three balcony bays per side
  // per wing. The public-facing south gable has the shallow valley roof.
  function wing(v,n){
    const a=-290,d=54,w=60;
    box(a,v,w,d,0,16,'#605655','#eedfbd','#baa58b');
    line([a,v,1],[a,v+d,1],'#746555',2);
    line([a,v+d,1],[a+w,v+d,1],'#998672',2);
    for(let j=0;j<3;j++){
      const b=v+5+17*j;
      glassWall(a,b,8,4,8,'#343845','#557181');
      if((n+j)%2===0)lit(()=>glassWall(a,b,8,4,8,'#493e37','#ffd279'));
      line([a-2,b-3],[a-2,b-3,17],'#454e56',2);
      line([a-2,b-3,2],[a-2,b-3,16],'#90979d');
    }
    box(a-2,v-1,64,d+2,15,17,'#9da6a8','#c9d1cf','#869398');
    for(let i=0;i<56;i++)line([a-2,v+i-1,17],[a-2,v+i-1,31],
      ['#79848c','#83959e','#95a1a4','#9ba8aa','#abb4af','#83979e'][i%6]);
    for(let i=0;i<64;i++)line([a+i-2,v+d+1,17],[a+i-2,v+d+1,31],
      ['#aab9bc','#bfcaca','#d1d6ce','#c1c9c1','#a3b2b7','#95a6ab'][i%6]);
    for(let j=0;j<3;j++){
      const b=v+3+17*j;
      glassWall(a-2,b,12,17,12,'#354048','#202b39');
      glassWall(a-2,b+2,9,18,10,'#1f2b36','#43596b');
      if((n+j)%2)lit(()=>glassWall(a-2,b+2,9,18,10,'#514032','#ffc574'));
      const rails=()=>{
        line([a-2,b+6,18],[a-2,b+6,28],'#273641');
        for(const z of [19,21,23])line([a-3,b,z],[a-3,b+12,z],z===23?'#e3e1ca':'#83898a');
        for(const k of [0,4,8,12])line([a-3,b+k,18],[a-3,b+k,23],'#505658');
        line([a-3,b,17],[a-3,b+12,17],'#8c6846');
      };
      rails();if((n+j)%2)lit(rails);
    }
    line([a-2,v-1,16],[a-2,v+d+1,16],'#354651',2);
    line([a-2,v+d+1,16],[a+61,v+d+1,16],'#49535b',2);
    if(n===1){
      for(const z of [0,21])face('#38414d',[a+31,v+d+1,z],[a+38,v+d+1,z],[a+38,v+d+1,z+9],[a+31,v+d+1,z+9]);
      box(a+32,v+d+1,5,0,22,7,'#959fa6','#668192','#465665');
      // South access, pair of dark downlights and planted bed.
      box(a+33,v+d+1,4,0,0,8,'#9ab1af','#49596b','#394853');
      for(const x of [12,43,55])box(a+x,v+d+2,2,1,18,2,'#acb2a9','#364352','#293943');
    }
    line([a-2,v-1,32],[a-2,v+d+1,32],'#414a52',2);
    box(a,v,60,d,32,6,'#7a8083','#c1b9a7','#928e85');
    // Twin pale metal roof slopes. A very slight pitch into the centre.
    // Paint from the hidden eave towards the viewer so each fascia
    // stays below the adjacent panel instead of obscuring its surface.
    for(let i=67;i>=0;i--){
      const h=37+Math.abs(i-33)*.15;
      const x=a+i-4;
      line([x,v-4,h-2],[x,v+d+3,h-2],'#333a41',2);
      line([x,v-4,h],[x,v+d+3,h],i===33?'#586269':i%6===0?'#969d99':i%6===1?'#d4d4c8':i<33?'#b4b8b0':'#c5c6bc',2);
      dot(...position(x,v+d+4,h),'#e1e0ca');
    }
    line([a-4,v-4,42],[a-4,v+d+3,42],'#39444a',2);
    line([a-4,v-4,43],[a-4,v+d+3,43],'#e1dccc');
  }
  wing(-700,0);
  box(u,v-8,56,16,0,30,'#767f83','#46606b','#405766');
  glassWall(u,v-8,16,0,30,'#38465a','#77969e');
  for(let i=-8;i<=8;i+=4)line([u,v+i,0],[u,v+i,30],'#354252');
  for(const z of [15,29])line([u,v-8,z],[u,v+8,z],'#49515a',2);
  glow(u-3,v,12,20,'#ffc871');
  wing(-630,1);
  for(const b of [-695,-684,-668,-652,-618,-602,-586]){
    bush(-296,b,3);
    for(let i=0;i<5;i++)dot(...position(-299,b+roll(6)-3,2+roll(3)),one(['#d75c6f','#d7df64','#fff5bf']),2);
  }
  for(let j=0;j<8;j++)bush(-286+j*7,-571,4);
}
