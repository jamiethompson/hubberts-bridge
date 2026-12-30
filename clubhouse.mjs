// Appletree. The aerial photograph and May 2019 entrance view show the layout.
// The updated park plan covers the dining area, playground and splash pad.
// https://awrweb.azureedge.net/assets-app-service/media/filer_public/03/e8/03e82f67-a9dd-49a2-a2ef-c4a5a796f13f/apt-park-map-2026.pdf
// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/facilities/
// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/food-drink/
// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/
// https://www.pitchup.com/campsites/England/Central/Lincolnshire/Boston/appletree-holiday-park/
// Older deck detail, not used as evidence of present-day signage
// https://www.tripadvisor.com/Hotel_Feature-g315978-d1102014-zft12116-Boston_West_Hotel.html
export function clubhouse(t){
  const {dot,pixelLine,line,face,floor,box,ellipse,lit,railFence,bush,position,roll,one}=t;
  const pool=(a,b,w,d,c)=>ellipse(...position(a,b),w,d,c);
  const post=(a,b,h,c='#885336')=>line([a,b],[a,b,h],c,2);
  function grit(u,v,w,d,base,tones){
    floor(u,v,w,d,base);
    for(let i=0;i<w*d/8;i++)dot(...position(u+1+roll(w-2),v+1+roll(d-2)),one(tones),2);
  }
  function window(u,v,z,w,h,bright=false){
    const pane=(i,s,b,e,c)=>face(c,[u+i,v,z+s],[u+i+b,v,z+s],[u+i+b,v,z+s+e],[u+i,v,z+s+e]);
    pane(0,0,w,h,'#482e2c');
    pane(1,1,w-2,h-2,'#243c4b');
    pane(2,2,w-3,h-5,'#4a6774');
    pane(2,h-4,w-3,2,'#7294a0');
    if(bright)lit(()=>pane(2,2,w-3,h-4,'#ffc476'));
    line([u,v,z],[u+w,v,z],'#d9b18a');
  }
  function walls(u,v,w,d,h){
    floor(u-4,v,w+4,d+5,'#593f3a6e');
    box(u,v,w,d,0,h,'#91533a','#b56545','#87412e');
    for(let i=0;i<w*h/12;i++)dot(...position(u+roll(w-2),v+d,roll(h)),one(['#bd7852','#a7593d']),2);
    for(let i=0;i<d*h/15;i++)dot(...position(u,v+roll(d-2),roll(h)),one(['#763b30','#a55a3b']),2);
  }
  // Half-hipped, dark interlocking tiles, with the nearer rake in shade.
  function roof(u,v,w,d,z,rise,hip=9,canvas=false){
    const near=v+d,mid=v+d/2,l=u+hip,r=u+w-hip,high=z+rise;
    const ink=canvas?'#adac9b':'#3a3132';
    face(canvas?'#ccceca':'#40393b',[u,v,z],[u+w,v,z],[r,mid,high],[l,mid,high]);
    face(canvas?'#fff7db':'#755752',[u,near,z],[u+w,near,z],[r,mid,high],[l,mid,high]);
    face(canvas?'#e0dac2':'#504043',[u,v,z],[l,mid,high],[u,near,z]);
    face(canvas?'#ebdfc8':'#644b45',[u+w,v,z],[u+w,near,z],[r,mid,high]);
    for(let i=0;i<d/2;i+=2){
      const f=i*2/d,a=u+f*hip,b=u+w-f*hip,h=z+rise*f;
      if(!canvas){
        line([a,near-i,h],[b,near-i,h],'#8c6d60');
        line([u,near-i,z],[a,near-i,h],'#635052');
        for(let j=a+2;j<b-3;j+=4)
          dot(...position(j+roll(2),near-i,h),one(['#ac8171','#583f3c','#755552']),2);
      }
    }
    line([u,near,z],[u+w,near,z],ink,2);
    line([u,near,z],[l,mid,high],canvas?'#fdf9e8':'#ad8372');
    line([u,v,z],[l,mid,high],ink);
    line([l,mid,high],[r,mid,high],canvas?'#ffffed':'#bc8c70',2);
    line([r,mid,high],[u+w,near,z],canvas?'#fffeec':'#997468');
  }
  function shade(u,v,c){
    const [x,y]=position(u,v);
    ellipse(x-2,y+1,9,4,'#78593974');
    post(u,v,15,'#573727');
    ellipse(x,y-5,6,3,'#915131');
    ellipse(x,y-6,6,2,'#ca8c53');
    ellipse(x,y-14,10,4,'#594033');
    ellipse(x,y-15,10,4,c);
    for(let j=-1;j<=1;j++)pixelLine(x,y-19,x+j*7,y-12,'#fff5cb96');
    dot(x-1,y-20,c,3,2);
  }
  // The clubhouse is between two terraces. The play area joins the north
  // patio. Show the fixed spray fittings even when the pool is shut.
  const sand=['#d7c398','#c1ad89','#e4cfab'];
  grit(-605,-462,118,146,'#cdb68f',sand);
  grit(-597,-536,52,68,'#b0845b',['#95613e','#b9784a','#d19f6d']);
  for(let i=0;i<4;i++)railFence(-597,-536+i*19,0,13,4);
  railFence(-597,-536,52,0,4);railFence(-545,-536,0,61,4);
  for(const u of [-584,-560])for(const v of [-514,-494])post(u,v,16,'#af7950');
  for(let i=0;i<2;i++){
    const v=-514+i*20;
    line([-584,v,16],[-560,v,16],'#e5b574',2);
    for(let j=0;j<=24;j+=4){
      line([-584+j,v,16],[-584+j,v,4],'#e5c48c');
      line([-584,v,4+j/2],[-560,v,4+j/2],'#f8d99e');
    }
  }
  // Timber play mill, four lattice sails and a low balance beam.
  box(-579,-508,14,14,0,21,'#cb9358','#b67847','#805236');
  for(let i=1;i<13;i+=3)line([-579+i,-494],[-579+i,-494,21],'#dfae6d');
  roof(-580,-509,16,16,21,7,3);
  const [mx,my]=position(-573,-493,17);
  for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
    pixelLine(mx,my,mx+dx*13,my+dy*13,'#6a4d3e',2);
    for(let n=5;n<=13;n++)for(let q=0;q<4;q++)
      if(!q||q===3||n%2)dot(mx+dx*n-dy*q,my+dy*n+dx*q,'#ffe4ab');
  }
  dot(mx-1,my-1,'#8c5137',3,3);
  line([-592,-483,4],[-565,-483,4],'#eec482',3);
  for(const a of [-590,-570])post(a,-483,4);
  for(const [u,v] of [[-529,-471],[-532,-470],[-527,-466],[-585,-470],[-545,-464],[-539,-468]])bush(u,v,4);
  // Circular wet deck. Its flower sprayers are green/orange and yellow/red.
  for(const [r,c] of [[40,'#d8c094'],[36,'#5a949a'],[34,'#4ba6ca'],[28,'#8dd4c2']])
    pool(-557,-438,r,r/2,c);
  for(const [a,b,c] of [[-562,-426,'#fd9b75'],[-569,-443,'#589f93'],[-554,-451,'#fc9676'],[-546,-440,'#58aeae']])
    pool(a,b,6,3,c);
  for(const [u,v,stem,top] of [[-545,-447,'#ebb731','#ec4234'],[-570,-438,'#4cac2f','#ff9132']]){
    pool(u,v,4,2,'#2376aa');
    post(u,v,20,stem);
    const [x,y]=position(u,v,20);
    for(const f of [-1,1]){
      pixelLine(x,y,x+f*7,y-6,stem,2);
      pixelLine(x+f*3,y-4,x+f*8,y-7,top,3);
      dot(x+f*7,y-7,'#ffd756',2);
    }
  }
  railFence(-585,-461,0,42,5);
  // Soft landscaping and the roped off dry edge of the splash pad.
  for(let i=0;i<11;i++){
    const a=-515+i%3*4,b=-461+i;
    pool(a,b,4,2,'#9c9154');
    for(let j=0;j<6;j++)dot(...position(a+roll(5),b+roll(3),roll(5)),one(['#bcaf45','#6b8237','#7b843a','#f9d68f']),2);
  }
  for(let i=0;i<4;i++){
    const a=-595+i*7,b=-445+i*9;
    post(a,b,5,'#b38b61');
    if(i>0)for(let j=0;j<10;j++)dot(...position(a-j*.7,b-j*.9,5-2*Math.sin(Math.PI*j/10)),'#f2e1bd');
  }
  for(const [u,c] of [[-503,'#ff7e29'],[-523,'#21b5ad'],[-548,'#edcb34']])shade(u,-421,c);
  // West marquee with scalloped canvas sides.
  box(-608,-417,26,27,0,12,'#dbcaa7','#f7efd2','#d0c7b0');
  for(let i=1;i<26;i+=6)line([-608,-417+i],[-608,-417+i,11],'#aaa99b');
  roof(-609,-418,28,29,12,6,2,true);
  // East reception and return gable facing the parking court.
  grit(-487,-403,31,66,'#aa9d87',['#bbae93','#9b907e']);
  walls(-499,-401,32,28,15);
  for(let i=0;i<3;i++)window(-495+9*i,-373,6,7,6);
  roof(-501,-403,36,32,15,10,12);
  box(-483,-374,22,16,0,14,'#646574','#d8d5bc','#86949c');
  for(let i=0;i<3;i++)window(-482+i*7,-358,1,6,12,i===1);
  face('#678086',[-461,-374,14],[-461,-358,14],[-461,-366,24]);
  roof(-484,-376,24,20,14,10,0);
  line([-461,-366,24],[-461,-358,14],'#fff1d0',2);
  line([-461,-374,14],[-461,-366,24],'#fff1d0',2);
  for(const v of [-372,-360])post(-458,v,5,'#dad0ac');
  // Red-brick hall and the projecting wings of the upper dining room.
  walls(-579,-401,85,45,27);
  for(let i=0;i<10;i++)window(-576+8*i,-356,15,7,10);
  roof(-581,-403,90,49,27,12,10);
  // Pair of long, inset strips under the main ridge.
  for(let i=0;i<9;i++){
    const a=-563+i*6;
    face('#362e36',[a,-377,38],[a+6,-377,38],[a+6,-370,35],[a,-370,35]);
    face(i%3?'#57535b':'#635f69',[a+1,-376,38],[a+5,-376,38],[a+5,-371,35],[a+1,-371,35]);
  }
  walls(-517,-376,38,29,24);
  for(let i=0;i<4;i++)window(-514+8*i,-347,14,7,8,i!==1);
  roof(-519,-378,42,33,24,10,12);
  walls(-591,-385,34,38,25);
  for(let i=0;i<3;i++)window(-589+10*i,-347,14,9,9,i!==2);
  for(let j=0;j<3;j++)t.windowPane(-591,-380+11*j,12,7,9,false,j!==2);
  roof(-593,-387,38,42,25,12,12);
  // Fully glazed projecting bay under the balcony.
  box(-556,-357,38,10,0,21,'#547180','#2c4552','#344148');
  for(let n=0;n<5;n++)window(-555+n*7,-347,1,6,11,n%2===1);
  for(let n=0;n<8;n++){
    const x=-556+5*n;
    face(n%2?'#94b2b9':'#82a3ac',[x,-347,21],[x+5,-347,21],[x+5,-359,26],[x,-359,26]);
    line([x,-347,21],[x,-359,26],'#dedace');
  }
  // Timber balcony, external steps and the gravelled southern seating area.
  for(let x=-590;x<=-519;x+=14)post(x,-335,13,'#47332d');
  box(-591,-347,73,14,11,2,'#9d7254','#52372e','#402e29');
  for(let i=0;i<4;i++){
    const x=-582+i*18;
    box(x,-343,6,6,16,1,'#d8c191','#93633f','#795235');
    box(x-4,-343,3,4,13,6,'#bddb4b','#80b43b','#4d7332');
  }
  for(let u=-591;u<=-518;u+=3)line([u,-333,13],[u,-333,19],'#5c362d');
  line([-591,-333,20],[-518,-333,20],'#4f312d',2);
  line([-591,-333,21],[-518,-333,21],'#99674a');
  for(let n=0;n<12;n++)box(-594-n,-343,1,9,0,12-n,'#be9059','#5e3929','#754a35');
  for(const y of [-343,-334])line([-605,y,6],[-593,y,18],'#704739',2);
  for(const x of [-559,-530,-499]) {
    box(x,-327,11,5,0,4,'#ce9a5e','#8a563d','#754332');
    for(const y of [-329,-321])box(x,y-1,11,2,0,2,'#ac7042','#593c31','#724531');
  }
  for(const x of [-474,-516]){box(x,-348,4,4,0,5,'#625446','#854f32','#673a31');bush(x+2,-345,3);}
  for(const [u,v] of [[-588,-321],[-579,-321],[-569,-321],[-480,-336],[-472,-340],[-465,-343]])bush(u,v,5);
}
