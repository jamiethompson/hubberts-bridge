import {position} from './geometry.mjs';

// Appletree Holiday Park, Langrick Road. Map coordinates are compressed.
// https://awrweb.azureedge.net/assets-app-service/media/filer_public/03/e8/03e82f67-a9dd-49a2-a2ef-c4a5a796f13f/apt-park-map-2026.pdf
export const hotelDrive=[[-150,-905],[-230,-905],[-264,-882],[-315,-780],[-315,-545]];
export const parkPlaces=[
  ['Appletree Holiday Park','Clubhouse & terrace',[-522,-381,15,1],[-526,-374,16]],
  ['Boston West Hotel','Appletree · Langrick Road',[-260,-626,15,1],[-286,-625,17]],
  ['Boston West Golf Course','Nine holes · Appletree',[-674,-837,6,1],[-654,-474,5]],
  ['Driving range','20 covered bays',[-404,-498,12,1],[-397,-445,10]],
  ['Splash pad & play park','Behind the clubhouse',[-557,-462,9,2]],
  ['Kingfisher Way','Lakeside lodges',[-1319,-362,6,1],[-1320,-385,8]],
  ['Appletree entrance','Langrick Road',[-214,-896,8,1],[-152,-905,5]]
];

// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/things-to-do/golf/
// Use the seasonal opening hours for the range. The course closes at dusk.
export function rangeOpen({iso,minute}){
  const month=Number(iso.slice(5,7));
  return minute>=(month>=4&&month<=9?420:480)&&minute<1260;
}
export const rangePoint=(a,b)=>[-460+a-b*.18,-425-b-a*.24];
export function drawRangeLights(ctx,village,light){
  if(light>=.94||!rangeOpen(village))return;
  const {e,f}=ctx.getTransform();
  if(e+244<0||e-45>ctx.canvas.width||f+730<0||f+490>ctx.canvas.height)return;
  ctx.save();
  ctx.globalCompositeOperation='screen';
  ctx.globalAlpha=.94-light;
  for(const n of [0,36,72,108]){
    const [x,y]=position(...rangePoint(n,19),26);
    ctx.fillStyle='#fffde6';
    ctx.fillRect(x-2,y-1,5,2);
    for(const [u,v,r,colour] of [[x,y,12,'#e8f8ff9a'],[...position(...rangePoint(n,64)),69,'#deffcc52']]){
      ctx.save();
      ctx.translate(u,v);
      if(r>12)ctx.scale(1,.53);
      const glow=ctx.createRadialGradient(0,0,1,0,0,r);
      glow.addColorStop(0,colour);
      glow.addColorStop(1,'#e8ffe900');
      ctx.fillStyle=glow;
      ctx.fillRect(-r,-r,r*2,r*2);
      ctx.restore();
    }
  }
  ctx.restore();
}
