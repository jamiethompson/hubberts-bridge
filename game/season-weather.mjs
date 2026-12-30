// Fictional fallback for the village clock. Sample the same moving fronts
// in either direction, without consuming the traffic or pedestrian RNG.
function sample(n){
  let x=Math.imul(n^(n>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return ((x^(x>>>16))>>>0)/4294967296;
}
function drift(t,span,offset){
  const u=t/span,n=Math.floor(u),f=u-n;
  const a=sample(n+offset),b=sample(n+1+offset);
  return a+(b-a)*f*f*(3-2*f);
}
const tenth=x=>Math.round(x*10)/10;

// Use London wall hours on one continuous axis. A new civil day should
// not restart a shower. The units and WMO codes match Open-Meteo.
// https://open-meteo.com/en/docs
export function seasonalHour(iso,hour){
  const t=(Date.parse(iso+'T00:00:00Z')-Date.UTC(2000,0,1))/3600000+hour;
  const summer=Math.cos((t/24-201)*2*Math.PI/365.2425);
  const afternoon=Math.cos((t-15)*Math.PI/12);
  const front=drift(t,17,0),squall=drift(t,5,900000);
  const damp=.65*front+.35*squall-.035*summer;
  const cloud=Math.min(100,Math.max(0,Math.round(145*damp-9)));
  const temp=tenth(11+6.6*summer+8*(drift(t,47,1800000)-.5)
    +(4.5+summer-2*front)*afternoon);
  const wind=tenth(1.5+14*drift(t,12,2700000)+6*front-1.3*summer);
  const rain=tenth(Math.max(0,damp-.71)*6);
  let code=cloud<12?0:cloud<40?1:cloud<80?2:3;
  if(rain>0)code=temp<=1?71:rain<.4?51:rain<1?61:63;
  else if(wind<6&&afternoon<-.2&&damp>.49)code=45;
  return {temperature_2m:temp,wind_speed_10m:wind,
    wind_direction_10m:Math.round(360*drift(t,26,3600000))%360,
    wind_gusts_10m:tenth(wind*(1.15+.7*squall)),weather_code:code,cloud_cover:cloud,precipitation:rain};
}
