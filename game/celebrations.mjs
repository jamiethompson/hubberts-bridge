import {weekday} from './parish.mjs';
import {seedFor} from './postbox.mjs';
import {campDay} from './camp.mjs';
import {calendarDay} from './dates.mjs';

// Fictional village events. Use the same dates and firing times when revisiting
// a day, without consuming a random number from the traffic or the railway.
function autumnDates(year) {
  const fifth=year+'-11-05';
  function side(sign){
    const dates=[1,2,3,4].map(n=>calendarDay(fifth,sign*n));
    const weekend=dates.filter(d=>[5,6].includes(weekday(d)));
    const n=seedFor(fifth,sign*52);
    const choice=weekend.length && n%4!==0?weekend:dates;
    const fire=choice[(n>>>4)%choice.length];
    const garden=dates.filter(d=>d!==fire)[(n>>>9)%3];
    return {fire,garden};
  }
  return {before:side(-1),after:side(1),fifth};
}

// Launch coordinates are ground pixels on the same map as the pub and fields.
// Burst centres are offset above the plots. The first New Year shells leave
// the ground in December and open in January.
const plots={
  west:  [[450,660],[514,671],[550,585]],
  far:   [[307,768],[416,656],[370,626]],
  east:  [[941,418],[941,418],[990,382]],
  south: [[826,992],[905,1017],[1210,983]]
};
function display(iso,at,place,scale){
  const seed=seedFor(iso,at);
  const main=scale==='main',midnight=scale==='midnight',garden=scale==='garden';
  const [cx,cy]=({west:[605,586],far:[375,611],east:[1004,362],south:[997,775]})[place];
  const rockets=[];
  function shoot(delay,side,shape,colour,radius,lift=0){
    const n=seedFor(iso,at+rockets.length*7919);
    const from=plots[place][side+1];
    const spread=midnight||main?77:53;
    const x=cx+side*spread+n%27-13,y=cy+((n>>>8)%19)-9+lift;
    const rise=.9+Math.hypot(from[0]-x,from[1]-y)/290;
    rockets.push({burst:at+delay,rise,from,x,y,radius,shape,colour,seed:n});
  }
  if(garden){
    shoot(0,seed%3-1,'stars',seed%5,24,18);
    if(seed&32)shoot(4.6,0,'ring',(seed+2)%5,27);
  }else{
    const size=main||midnight?1:.78;
    shoot(0,0,'willow',0,46*size,-8);
    shoot(midnight?0:.35,-1,'stars',1,33*size,10);
    shoot(midnight?.26:.68,1,'ring',2,34*size,14);
    shoot(3.3,1,'stars',seed%5,29*size);
    shoot(4.1,-1,'stars',seed%5,29*size);
    shoot(6.2,0,'ring',4,41*size);
    const end=main?26:midnight?18:14;
    for(let t=9;t<end-1;t+=3.5){
      const k=rockets.length;
      shoot(t,(seed+k)%3-1,'stars',k%5,36*size,10);
      shoot(t+.55,0,k%4?'willow':'ring',(k+2)%5,38*size,-10);
    }
    for(let side=-1;side<=1;side++){
      shoot(end+side*.21,side,'stars',side===0?4:1,39*size,10);
      shoot(end+1.25,side,'willow',0,(side===0?51:39)*size,side===0?-15:10);
    }
  }
  return {at,place,rockets,start:at-2.5,end:rockets.at(-1).burst+3.3};
}

function programme(iso){
  const date=iso.slice(5),fires=[],shows=[];
  if(date==='12-31'||date==='01-01'){
    const eve=date==='12-31'?iso:calendarDay(iso,-1);
    const n=seedFor(eve,117);
    // Both days use the same time base. A reload at 00:00 still has the
    // light trails of the rockets fired immediately before the toast.
    const offset=date==='12-31'?1440:0;
    for(const t of [-205+n%41,-77+(n>>>8)%28,-5,26+(n>>>12)%7])
      shows.push(display(eve,t,'south','garden'));
    shows.push(display(eve,0,'south','midnight'));
    return {fires,shows,offset};
  }
  if(date>='11-01'&&date<='11-09'){
    const {before,fifth,after}=autumnDates(iso.slice(0,4));
    const main=iso===fifth,n=seedFor(iso,256);
    if(main||iso===before.fire||iso===after.fire){
      const east=!main&&!campDay(iso)&&((seedFor(fifth,26)%2===0)===(iso===before.fire));
      const [u,v,place]=main?[-232,-174,'west']:east?[178,-196,'east']:[-374,-272,'far'];
      const at=main?1170:1090+n%91;
      const duration=main?139:90+(n>>>8)%22;
      fires.push({u,v,start:at-(main?41:26),duration,seed:n,size:main?'large':'small'});
      shows.push(display(iso,at,place,main?'main':'small'));
      if(main)shows.push(display(iso,at+7,'south','garden'));
    }
    if(iso===before.garden||iso===after.garden||main){
      for(const t of [1075+n%39,1220+(n>>>8)%49])shows.push(display(iso,t,'south','garden'));
    }
  }
  return {fires,shows,offset:0};
}
const recent=new Map();
export function celebrations(iso){
  if(!recent.has(iso)){
    if(recent.size>=5)recent.delete(recent.keys().next().value);
    recent.set(iso,programme(iso));
  }
  return recent.get(iso);
}
