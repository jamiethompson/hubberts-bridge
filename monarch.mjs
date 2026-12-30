// The oblique aerial looks across Far Drove towards the railway. The club's
// photo looks back towards the lane, so the brick buildings go on the east.
// https://www.caravanclub.co.uk/certificated-locations/england/lincolnshire/boston/Monarch-Lakes/
// https://images.caravanclub.co.uk/images/2634eb6a423411f0ad665e24b59fd08f/MonarchLakesideParkPE203QT003.gif
// https://images.caravanclub.co.uk/images/a0120974420511f0ad665e24b59fd08f/MonarchLakesideParkPE203QT002.gif
// Compressed ground plan. Pitches illustrate the photographed scene, not
// live availability. Far Drove runs approximately west from the B1192.
export function monarch(t){
  const {position,dot,pixelLine,face,ellipse,line,bush,tree,one,random,roll}=t;
  const at=(x,y,z=0)=>[-629-x+.8*y,606-.8*x-y,z];
  // Vegetation takes a radius or scale as its third argument.
  const ground=(x,y)=>at(x,y).slice(0,2);
  const pixel=(...p)=>position(...at(...p));
  const strip=(x,y,w,d,c,z=0)=>face(c,at(x,y,z),at(x+w,y,z),at(x+w,y+d,z),at(x,y+d,z));
  const edge=(x1,y1,x2,y2,c,size=1,z=0)=>line(at(x1,y1,z),at(x2,y2,z),c,size);
  const block=(x,y,w,d,h,top,front,side,z=0)=>{
    face(side,at(x+w,y,z),at(x+w,y+d,z),at(x+w,y+d,z+h),at(x+w,y,z+h));
    face(front,at(x,y,z),at(x+w,y,z),at(x+w,y,z+h),at(x,y,z+h));
    strip(x,y,w,d,top,z+h);
  };
  const hedge=(x,y,dx,dy,gap=5)=>{
    const n=Math.ceil(Math.hypot(dx,dy)/gap);
    for(let i=0;i<=n;i++)bush(...ground(x+dx*i/n,y+dy*i/n),3+roll(3));
  };
  function fir(x,y,size){
    const [a,b]=pixel(x,y);
    ellipse(a+2,b,6,2,'#49622e');
    dot(a-1,b-6,'#503e2d',2,6);
    for(let i=0;i<size;i++){
      const r=Math.max(0,Math.floor((i+roll(3))*.32));
      dot(a-r,b-size+i-2,i>size*.74?'#203e29':'#32552c',2*r+1);
      if(r>0)dot(a-r,b-size+i-2,one(['#619237','#4f782f','#477036']),r+roll(2));
    }
  }

  // Furrows run up to the banks and leave a narrow grass headland. Taper
  // the westernmost plot to fit the towpath as the compressed map runs out.
  const bank=x=>Math.min(330-.8*x+Math.min(74,Math.max(0,x-218)),210);
  const crops=[['#b59a54','#caaf64','#957e42'],['#ac8a4a','#c6a45c','#8a743f'],
               ['#88a340','#97af49','#6d8939'],['#b58249','#c69555','#935f39']];
  function rows(from,to,lo,hi,colours){
    const [soil,stalk,track]=colours;
    for(let x=from;x<to;x+=2){
      const end=hi(x);
      if(end<=lo)continue;
      strip(x,lo,2.2,end-lo,soil);
      if(end-lo>6)edge(x,lo+2,x,end-3,(x-from)%37<3?track:stalk);
      for(let k=0;k<(end-lo)/10;k++)
        dot(...pixel(x+roll(2),lo+random()*(end-lo)),one(colours),1+roll(3));
    }
  }
  rows(53,178,6,bank,crops[0]);
  rows(178,306,6,bank,crops[1]);
  rows(306,486,6,bank,crops[0]);
  rows(22,214,-95,()=>-5,crops[3]);
  rows(214,486,-80,()=>-5,crops[2]);
  for(const [x,y1,y2] of [[52,8,bank(52)],[177,9,bank(177)],[305,8,bank(305)],[213,-80,-6]]){
    edge(x,y1,x,y2,'#647934',6);
    edge(x,y1,x,y2,'#435a33',2);
    for(let y=y1;y<y2;y+=4+roll(7))bush(...ground(x,y),2+roll(2));
  }
  for(let x=53;x<484;x+=4)bush(...ground(x,bank(x)),2+roll(3));

  // One unmarked lane, flared where it meets the main road. Keep the
  // ditch on the field side of the verge and bridge it at the entrance.
  for(const [r,c] of [[10,'#7a903a'],[7,'#b6a77f'],[5,'#77746a'],[4,'#898579']]){
    strip(0,-r,482,2*r,c);
    face(c,at(482,-r),at(550,-r-20),at(550,r-20),at(482,r));
    face(c,at(7,-r-6),at(27,-r),at(27,r),at(7,r+6));
  }
  for(let x=26;x<475;x+=3+roll(3)){
    dot(...pixel(x,roll(8)-4),one(['#7c7970','#a59c86','#b1a387']),1+roll(3));
    dot(...pixel(x,7+roll(3)),'#bfc064',2);
  }
  for(const [a,b] of [[51,213],[231,475]])edge(a,9,b,9,'#506433',2);

  // East is on the right. The two reed-fringed fishing waters sit beyond
  // the pitches, the longer one running down the western side.
  strip(179,9,124,145,'#89a850');
  for(let i=0;i<1600;i++)dot(...pixel(180+roll(122),10+roll(143)),one(['#a6b852','#759b48','#859e40']),2);
  hedge(180,154,120,0);
  hedge(180,13,0,138);
  for(let i=0;i<8;i++)tree(...ground(190+i*14,150+roll(6)),.55+random()*.48);
  function lake(x,y,w,d,phase){
    const bank=(a,r)=>{
      const k=r*(1+.08*Math.cos(4*a+phase)+.065*Math.sin(3*a+phase));
      return pixel(x+w*Math.cos(a)*k,y+d*Math.sin(a)*k);
    };
    const centre=pixel(x,y);
    for(let i=0;i<440;i++){
      const a=i/220*Math.PI;
      pixelLine(...bank(a,1.08),...bank(a,.93),'#4f6c38',2);
      pixelLine(...bank(a,1.01),...bank(a,.86),'#284d3e',2);
      pixelLine(...bank(a,.95),...centre,'#40716a',2);
    }
    for(let i=0;i<470;i++){
      const a=random()*Math.PI*2,r=Math.sqrt(random())*.92;
      dot(...bank(a,r),one(r>.74?['#336355','#4c7960']:['#57897c','#477970','#3b6b64']),1+roll(5));
    }
    for(let i=0;i<140;i++){
      const [a,b]=bank(random()*Math.PI*2,1+random()*.08);
      const h=1+roll(5);
      dot(a,b-h,one(['#b6ac4c','#7a9136','#50692e','#486232']),1,h);
    }
  }
  lake(227,111,27,31,.3);
  lake(278,105,17,38,1.8);
  ellipse(...pixel(226,111),11,5,'#284e37');
  ellipse(...pixel(226,113),10,5,'#8ca94c');
  bush(...ground(228,113),4);
  bush(...ground(223,114),3);
  for(const [x,y,s] of [[195,121,.67],[200,89,.6],[258,128,.73],[258,82,.65],[247,75,.53],[272,56,.47]])
    tree(...ground(x,y),s);
  hedge(301,13,0,139);
  for(let i=0;i<6;i++)fir(300,34+i*19,10+roll(11));
  for(const [x,y] of [[198,69],[208,74],[223,63],[246,63],[291,60],[299,59]]){
    fir(x,y,12+roll(6));
    bush(...ground(x+3,y-1),4);
  }

  // Pale stone hardstandings with grass islands, hook-ups and two touring
  // caravans. Their stabilisers, vents and tow hitches sit on the pitch.
  const gravel=(x,y,w,d)=>{
    strip(x,y,w,d,'#d0c6af');
    for(let i=0;i<w*d/7;i++)
      dot(...pixel(x+random()*w,y+random()*d),one(['#ece0c1','#c5bda6','#b5af98']),1+roll(2));
  };
  gravel(214,4,16,46);
  gravel(213,31,79,10);
  gravel(186,48,38,12);
  for(const [x,y] of [[233,40],[257,40],[279,40],[241,14],[272,14]]){
    gravel(x,y,17,18);
    block(x+1,y+3,1,2,5,'#ecdca5','#278059','#245139');
  }
  function tourer(x,y){
    strip(x-1,y-2,21,11,'#726f60');
    for(const i of [2,15])block(x+i,y,1,1,2,'#656461','#535448','#494234');
    ellipse(...pixel(x+9,y,2),3,3,'#242b32');
    ellipse(...pixel(x+9,y,2),1,1,'#babeb7');
    block(x,y,18,8,9,'#fffbea','#e6e5d6','#b4b9b5',3);
    strip(x+6,y+2,4,3,'#c5c9c4',12);
    edge(x,y,x+18,y,'#516c7c',1,5);
    for(const i of [2,12])block(x+i,y-.25,4,.3,3,'#7b8181','#334858','#465c6a',7);
    block(x+8,y-.25,2,.3,7,'#9e9e95','#cdcec5','#9faca4',4);
    block(x+18,y+1,.3,5,4,'#727e85','#536579','#384c57',7);
    edge(x+18,y+2,x+21,y+4,'#777370',1,3);
    edge(x+18,y+7,x+21,y+4,'#6c6655',1,3);
  }
  tourer(255,43);
  tourer(240,20);

  // The red brick agricultural buildings and the lower, pale service wing.
  block(184,19,20,28,13,'#6c6864','#ac6241','#83452f');
  face('#964d33',at(184,19,13),at(204,19,13),at(194,19,20));
  face('#686563',at(194,18,20),at(205,18,13),at(205,48,13),at(194,48,20));
  face('#878681',at(183,18,13),at(194,18,20),at(194,48,20),at(183,48,13));
  edge(194,18,194,48,'#b9ab99',1,20);
  for(const x of [187,197]){
    block(x,18,4,1,6,'#e7cfad','#f5debd','#584940',3);
    block(x+.5,17.5,3,.5,4,'#6e8891','#3f4952','#584940',4);
  }
  for(let i=1;i<=9;i+=2)edge(194+i,19,194+i,47,'#4f535453',1,20-i*7/11);
  block(204,18,9,24,10,'#cbc7b9','#f3e5cd','#d2d0bf');
  block(205,16,6,2,7,'#918f86','#746e5f','#534c43');
  for(const y of [24,29,34])block(213,y,2,3,4,'#7291a2','#305675','#304357');
  tree(...ground(183,13),.63);
  for(let x=235;x<301;x+=6)fir(x,12,8+roll(5));
  // Dark openwork gates and brick piers set slightly back from Far Drove.
  for(const x of [214,230])block(x,13,2,2,7,'#d39866','#975138','#68392f');

  for(const z of [1,5])edge(216,13,230,13,'#263335',1,z);
  for(let x=216;x<230;x+=2)line(at(x,13),at(x,13,5),'#323231');
}
