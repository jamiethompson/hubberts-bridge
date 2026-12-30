import {londonTimestamp} from './dates.mjs';

// Donington Bridge is upstream, on the South Forty Foot Drain. These
// readings drive scenery only. They are not a flood gauge at the crossing.
const endpoint='https://environment.data.gov.uk/flood-monitoring/id/stations/E1662/readings?_sorted&_limit=28';
const key='hubberts-bridge:water:1';
export function readGauge(items){
  const valid=items.filter(i=>i.measure?.endsWith('/E1662-level-stage-i-15_min-mASD')&&
    Number.isFinite(i.value)&&i.value>=0&&i.value<=5&&Number.isFinite(Date.parse(i.dateTime)))
    .sort((a,b)=>Date.parse(b.dateTime)-Date.parse(a.dateTime));
  if(!valid.length)throw Error('No stage reading');
  const {value,dateTime}=valid[0],time=Date.parse(dateTime);
  const before=valid.find(i=>time-Date.parse(i.dateTime)>=3*3600000);
  const trend=!before?'':Math.abs(value-before.value)<.01?'steady':value>before.value?'rising':'falling';
  // Scale with the EA station's typical range of 0.081 to 2.59 m.
  return {value,time,trend,level:Math.min(1,Math.max(-1,2*(value-.081)/(2.59-.081)-1))};
}
export function startGauge(village){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key));}catch{}
  if(Number.isFinite(saved?.time)&&Number.isFinite(saved?.value)&&Math.abs(saved.level)<=1&&
      ['steady','rising','falling',''].includes(saved.trend)){
    village.gauge=saved;
    village.waterLevel=saved.level;
  }
  let busy=false,lastCheck=0;
  async function check(force=false){
    if(busy||(!force&&(document.hidden||Date.now()-lastCheck<900000)))return;
    lastCheck=Date.now();busy=true;
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
    try {
      const res=await fetch(endpoint,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
      if(!res.ok)throw Error('Unavailable');
      const data=readGauge((await res.json()).items);
      if(!village.gauge||village.gauge.time<=data.time){
        village.gauge=data;
        village.waterLevel=data.level;
        try{localStorage.setItem(key,JSON.stringify(data))}catch{}
      }
      village.gaugeError=false;
    }catch{village.gaugeError=true;}
    finally{clearTimeout(timeout);busy=false;}
  }
  check();setInterval(()=>check(),900000);
  document.addEventListener('visibilitychange',()=>check());
  window.addEventListener('online',()=>check(true));
  return check;
}
export function gaugeText(v){
  const g=v.gauge;
  if(!g)return v.gaugeError?'Gauge offline · ordinary waterline':'Checking the gauge…';
  const when=londonTimestamp(g.time);
  return [v.gaugeError||Date.now()-g.time>86400000?'Saved reading':'Donington Bridge',g.value.toFixed(2)+' m',g.trend,when].filter(Boolean).join(' · ');
}
