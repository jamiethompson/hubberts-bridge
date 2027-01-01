import {validDate} from './dates.mjs';
import {bundledHolidays} from './holiday-snapshot.mjs';
import {buildFeeds} from './build-feeds.mjs';

// Calendar dates are London civil days, not instants in the player's timezone.
// https://www.api.gov.uk/gds/bank-holidays/
export const holidaySource='https://www.gov.uk/bank-holidays.json';
const region='england-and-wales',key='hubberts-bridge:bank-holidays:1';
const hour=3600000;
const built=buildFeeds.holidays;
let storage,checked=built?.time??0,failed=0,busy=false;
let calendar=new Map(),years=new Set(),updated=new Set();
export let holidayRevision=0;
export const holidayAt=iso=>calendar.get(iso)??null;
export const holidayCoverage=iso=>years.has(iso.slice(0,4));
// Fictional outings share one season. The calendar still governs traffic
// demand and operator exceptions in the winter.
export function outingDay(iso){
  const month=Number(iso.slice(5,7));
  return month>=3&&month<=8&&holidayAt(iso)!==null;
}
export function nextHoliday(iso,match=()=>true){
  for(const e of calendar.values())if(e.date>=iso&&match(e.date))return e;
  return null;
}

// A truncated calendar mustn't quietly reinstate a bus or a postal round.
// Validate whole years, not a fixed list of holiday names. An extra day or
// a spring holiday moved into June needs no release of the game.
function validate(events){
  if(!Array.isArray(events)||!events.length||events.length>1000)return null;
  const dates=new Set(),counts=new Map(),rows=[];
  const plain=s=>typeof s==='string'&&s.length<=150&&!/[<>\x00-\x1f]/.test(s);
  for(const e of events){
    if(!e||typeof e.date!=='string'||!validDate(e.date)||dates.has(e.date)||
       !plain(e.title)||!e.title.trim()||!plain(e.notes??''))return null;
    const {date,title,notes}=e,year=date.slice(0,4),month=date.slice(5,7);
    dates.add(date);
    const stats=counts.get(year)??{total:0,jan:0,dec:0};
    stats.total++;
    if(month==='01')stats.jan++;
    if(month==='12')stats.dec++;
    counts.set(year,stats);
    rows.push({date,title,notes:notes??''});
  }
  if([...counts.values()].some(s=>s.total<8||!s.jan||s.dec<2))return null;
  return rows;
}
export function parseHolidays(feed){
  const part=feed?.[region];
  return part?.division===region?validate(part.events):null;
}
// GOV.UK rolls old years off the feed. Keep archived years for the diary,
// replacing whole years so a moved or withdrawn holiday disappears.
function replaceYears(previous,rows){
  const live=new Set(rows.map(e=>e.date.slice(0,4)));
  return previous.filter(e=>!live.has(e.date.slice(0,4))).concat(rows);
}
const baseline=replaceYears(bundledHolidays,built?.rows??[]);
function install(rows){
  const all=replaceYears(baseline,rows);
  all.sort((a,b)=>a.date.localeCompare(b.date));
  updated=new Set([...(built?.rows??[]),...rows].map(e=>e.date.slice(0,4)));
  if(calendar.size===all.length&&all.every(e=>{
    const old=calendar.get(e.date);
    return old?.title===e.title&&old.notes===e.notes;
  }))return false;
  calendar=new Map(all.map(e=>[e.date,Object.freeze(e)]));
  years=new Set(all.map(e=>e.date.slice(0,4)));
  holidayRevision++;
  return true;
}
install([]);
export function loadHolidays(local){
  storage=local;
  checked=built?.time??0;
  failed=0;
  try{
    const saved=JSON.parse(storage?.getItem(key)??'null');
    if(Number.isFinite(saved?.time)&&saved.time>checked&&saved.time<=Date.now()+60000){
      const rows=validate(saved.rows);
      if(rows){
        checked=saved.time;
        return install(rows);
      }
    }
  }catch{/* Private browsing or a damaged cache. */}
  return install([]);
}

export async function fetchHolidays(signal,request=fetch){
  const response=await request(holidaySource,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache'});
  if(!response.ok)throw Error('GOV.UK unavailable');
  const rows=parseHolidays(await response.json());
  const year=String(new Date(Date.now()).getUTCFullYear());
  if(!rows||!rows.some(e=>e.date.startsWith(year)))
    throw Error('Incomplete England and Wales calendar');
  return rows;
}

export async function refreshHolidays(force=false){
  const now=Date.now();
  if(busy||(!force&&(now-checked<24*hour||now-failed<hour)))return false;
  busy=true;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
  try{
    const rows=await fetchHolidays(controller.signal);
    const changed=install(rows);
    checked=now;
    failed=0;
    try{storage?.setItem(key,JSON.stringify({time:now,rows}));}catch{/* The in-memory copy still works. */}
    return changed;
  }catch{
    failed=now;
    return false;
  }finally{
    busy=false;
    clearTimeout(timer);
  }
}
export function holidayInfo(iso){
  const event=holidayAt(iso);
  const status=busy?'Checking GOV.UK':failed?'Update unavailable':checked?'Checked '+new Date(checked)
    .toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/London'}):'Offline copy';
  const source=updated.has(iso.slice(0,4))?'GOV.UK dates':'Bundled dates';
  const today=event?event.title+(event.notes?' · '+event.notes:''):'No bank holiday';
  const label=holidayCoverage(iso)?today+' · '+source:'Outside published dates';
  return {busy,status,label};
}
