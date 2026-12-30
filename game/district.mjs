import {londonDate} from './dates.mjs';

// Boston United's published 2026/27 league list, not a live scores feed.
// Weekday evenings and Saturday afternoons use league slots unless specified.
// https://www.bostonunited.co.uk/news/fixtures--20262027-2987192.html
// https://www.bostonunited.co.uk/news/new-balance-home-kit-unveiled-2987270.html
export const fixtures=new Map([
  ['08-08','Aldershot Town'],['08-22','Altrincham',750],['08-31','Hornchurch'],
  ['09-12','Wealdstone'],['09-15','Woking',1185],['09-26','AFC Fylde'],
  ['10-10','Southend United'],['10-27','Gateshead',1185],['10-31','Scunthorpe United',1050],
  ['11-24','Barrow',1185],['11-28','Kidderminster Harriers'],['12-19','Yeovil Town',750],
  ['12-28','Harrogate Town'],['01-02','Eastleigh'],['01-23','Solihull Moors',750],
  ['02-06','Sutton United'],['02-16','FC Halifax Town',1185],['02-20','Forest Green Rovers'],
  ['03-06','Boreham Wood'],['03-13','Tamworth'],['03-29','Hartlepool United'],
  ['04-10','Carlisle United'],['04-17','Worthing']
].map(([date,against,kick=900])=>[(date<'07'?'2027-':'2026-')+date,{against,kick}]));

// Polling district K&F5. Church Room, Kirton Holme is off the southern
// edge of the map. Do not turn the community centre into a polling station.
// https://www.boston.gov.uk/media/25055/Situation-of-Polling-Stations/pdf/Situation_of_Polling_Staions.pdf?m=1717781814750
// https://www.boston.gov.uk/LINCSELECTIONS25
export const polls=new Set(['2024-07-04','2025-05-01']);
export function nextFixture(iso,m){
  for(const [date,match] of fixtures)if(date>iso||(date===iso&&match.kick-68>=m))return {iso:date,...match};
  return {iso:'2026-12-28',...fixtures.get('2026-12-28'),archive:true};
}
// Processing started at Newark on 6 October. The distribution of deliveries
// and the clock times are fictional. Keep the three original field rotations.
// https://www.britishsugar.co.uk/media/news/2026-10-13-british-sugar-starts-202627-sugar-beet-campaign-as-factories-begin-processing
export const beetCampaign=(iso,m)=>iso>='2026-10-06'&&iso<='2026-12-31'&&m>=360&&m<1060;
export function matchTraffic(iso,m,dir){
  const match=fixtures.get(iso);
  if(!match)return false;
  const dt=m-match.kick;
  return dir==='E'?dt>=-82&&dt< -18:dir==='W'&&dt>=111&&dt<169;
}
export function turnout(iso,m,dir){
  if(matchTraffic(iso,m,dir))return 1.19;
  if(polls.has(iso)&&(dir==='S'||dir==='N')){
    const t=m-(dir==='N'?24:0);
    if((t>=440&&t<508)||(t>=1010&&t<1150))return 1.13;
  }
  return 1;
}

// EA flood-monitoring API, Open Government Licence v3. A radius is an
// approximate search. Never present it as a warning for a particular house.
// https://environment.data.gov.uk/flood-monitoring/doc/reference
export const alertUrl='https://environment.data.gov.uk/flood-monitoring/id/floods?lat=52.973&long=-0.114&dist=5&min-severity=3';
export function readFloods(data,now=Date.now()){
  if(!Array.isArray(data?.items)||data.items.length>1000)throw Error('Bad warning list');
  const areas=new Set();
  let level=4;
  for(const it of data.items){
    if(![1,2,3,4].includes(it?.severityLevel)||typeof it.floodAreaID!=='string')throw Error('Bad warning');
    if(it.severityLevel===4)continue;
    areas.add(it.floodAreaID);
    level=Math.min(level,it.severityLevel);
  }
  return {level,count:areas.size,checked:now,iso:londonDate(new Date(now))};
}
export function floodText(v,now=Date.now()){
  if(!v.alerts||now-v.alerts.checked>20*60000)return v.alertError||v.alerts?'EA feed unavailable':'Checking EA feed…';
  const {count,level,checked}=v.alerts;
  const time=new Date(checked).toLocaleString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/London'});
  return 'EA · '+time+' · '+(count?'Nearby areas returned '+count+' · '+['','Severe warning','Warning','Alert'][level]:'No nearby alerts returned');
}
export function affected(v,now=Date.now()){
  const a=v.alerts;
  return !!a&&a.iso===v.iso&&a.count>0&&a.checked<=now&&now-a.checked<20*60000;
}
export function startAlerts(v){
  let busy=false,last=0;
  async function check(force=false){
    if(busy||document.hidden||(!force&&Date.now()-last<600000))return;
    busy=true;last=Date.now();
    const controller=new AbortController(),end=setTimeout(()=>controller.abort(),9500);
    try{
      const res=await fetch(alertUrl,{credentials:'omit',signal:controller.signal,referrerPolicy:'no-referrer',cache:'no-cache'});
      if(!res.ok)throw Error('EA unavailable');
      v.alerts=readFloods(await res.json());v.alertError=false;
    }catch{v.alerts=null;v.alertError=true;}
    finally{clearTimeout(end);busy=false;}
  }
  check();setInterval(()=>check(),600000);
  document.addEventListener('visibilitychange',()=>check());
  window.addEventListener('online',()=>check(true));
  return check;
}
