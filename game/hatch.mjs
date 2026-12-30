// Reference shapes and details at five pixels per metre. Ford Fiesta
// Zetec hatch, swept lights and oval badge, and Octavia estate with roof
// rails and C-shaped tail lamps. No registrations or dealer stickers.
// https://www.ford.co.uk/content/dam/guxeu/uk/documents/brochures/cars/BRO-Fiesta_Zetec_Colour.pdf
// https://autocatalogarchive.com/wp-content/uploads/2017/07/Skoda-Octavia-2016-UK.pdf
const colours=[
  [0xf8f6e9,0xd7d8d2,0xfffeed],[0xe34a3c,0xb92a27,0xff8570],
  [0x408bd2,0x225c9e,0x87c4f5],[0x495973,0x2b3b52,0x8695ab],
  [0xd0d4d3,0x919f9f,0xf2f0e5],[0x3a4853,0x242c3a,0x6f8290]
];
export function hatch(estate,colour,{slab,box,stripe,wheel,line,near,end}){
  const [paint,shade,rim]=colours[colour]||colours[0];
  const a=estate?-11.5:-10,b=-a,glass=0x203850,trim=0x182533;
  slab(a+.6,b-.5,4.3,1.35,2.25,trim);
  slab(a+.2,b-.2,4.38,2.2,3.8,shade);
  slab(a+.4,b-.6,4.34,3.7,4.85,paint);
  slab(a+.6,b-1,4.05,4.85,5.03,rim);
  slab(a+1,b-1.4,4.01,4.98,5.16,paint);
  const rear=estate?a+1.7:a+3.45,wind=b-6.8;
  slab(rear,wind,3.9,4.93,7.85,glass);
  slab(rear,wind,3.8,6.88,7.8,0x456784);
  for(let j=0;j<4;j++){
    const z=7.91-j*.76;
    const x=wind+j*.91,tail=rear-j*(estate?.34:.68);
    slab(x-.15,x+1,3.76,z-.8,z,j===0?0x9dc1ce:j===1?0x658da9:glass);
    slab(tail-.65,tail+.1,3.78,z-.76,z,j<2?0x50778d:glass);
    for(const sign of [-1,1])box(x,x+1,sign*3.79-.26,sign*3.79+.26,z-.79,z,paint);
    stripe(tail-.75,tail+.4,3.91,z-.85,z+.04,paint);
  }
  slab(rear-.3,wind+.2,3.85,7.8,8.55,rim);
  slab(rear-.6,wind,3.63,8.52,8.78,paint);
  stripe(-.8,.1,3.99,4.96,7.76,trim);
  stripe(3.7,5,4.66,4.93,5.62,shade);
  stripe(-3.8,-2.6,4.43,4.1,4.47,rim);
  if(estate){
    stripe(-6.3,-5.6,3.99,5,7.8,trim);
    for(const b of [-2.8,2.8])line([rear+1,b,8.95],[wind-1,b,8.95],0xb2bcc1);
  }
  if(end>0){
    slab(b-.8,b+.03,2.34,2.33,4.1,trim);
    slab(b-.4,b+.21,1.66,2.38,3.2,0xfff7df);
    slab(b-.95,b+.25,.64,4.28,4.97,estate?0x9daeb5:0x183e85);
    for(const i of [-1,1]){
      box(b-1.41,b-.21,3.15*i-.85,3.15*i+.85,3.59,4.79,0xfff7cf);
      box(b-2.3,b-1.23,i*3.81-.37,i*3.81+.37,4.37,4.94,0xdde7e3);
    }
  }else{
    slab(a-.18,a+.2,1.68,3.14,4.05,0xffcf44);
    for(const i of [-1,1]){
      box(a-.2,a+.9,3.25*i-.85,3.25*i+.85,3.35,estate?5.35:5.83,0xdd2035);
      box(a-.26,a+.38,3.16*i-.38,3.16*i+.38,4.18,4.81,0xffae75);
    }
  }
  for(const x of [a+(estate?4.9:3.65),b-3.8])wheel(x,4.58,1.87,0xb7c4cb);
}
