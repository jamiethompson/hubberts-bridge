import {busFromFeed} from './parse-bus.mjs';
import {buildFeeds} from './build-feeds.mjs';
import {patterns} from './bus-snapshot.mjs';
import {railRows,railForDate,railInfoForDate,lastDate} from './rail-week.mjs';
import {londonTimestamp,validDate} from './dates.mjs';
import {busRows} from './bus-week.mjs';
export {feedDownloads} from './feed-extract.mjs';
export const feeds=['rail','36','B5X','M3'];
const ttl=24*3600000;
const keyFor=k=>'hubberts-bridge:feed:1:'+k;
const failureKey=k=>keyFor(k)+':failed';
function covers(row,iso){return row.first<=iso && (!row.last || row.last>=iso);}

// All three local routes serve two directions. Check each published period
// independently so a previous timetable can't supply a missing return.
// The operator can still reduce frequency or cancel individual service days.
function coversBothDirections(rows){
  const periods=new Map();
  for(const row of rows){
    const period=row.first+'/'+(row.last??'');
    if(!periods.has(period))periods.set(period,new Set());
    if(row.mask || row.add.length || row.on.length)
      periods.get(period).add(busRows[row.id][3]);
  }
  return [...periods.values()].every(directions=>directions.size===2);
}

export function validTimetable(key,entry) {
  if(!feeds.includes(key)||!entry || !Number.isFinite(entry.time) || entry.time>Date.now()+3600000)return false;
  const {rows}=entry;
  if(!Array.isArray(rows)||!rows.length||rows.length>1200)return false;
  if(!rows.every(r=>r && validDate(r.first) && (!r.last||(validDate(r.last)&&r.first<=r.last))))return false;
  if(key==='rail'){
    if(!rows.every(r=>/^[0-9][A-Z0-9]{3}$/.test(r.id)&&/^[A-Z0-9]{6}$/.test(r.uid)
      && /^[A-Za-z]+$/.test(r.days)&&['W','E'].includes(r.direction)&&validDate(r.last)
      &&[r.at,r.depart].every(n=>Number.isFinite(n)&&n>=0&&n<1440)&&r.depart>=r.at&&
      [r.origin,r.destination].every(s=>typeof s==='string'&&s.length<144&&!/[<>"&]/.test(s))))return false;
    return ['E','W'].every(dir=>rows.filter(t=>t.direction===dir && t.operator==='EM').length>=10);
  }
  const validRows=rows.every(r=>r.route===key && busRows[r.id]?.[1]===key && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(r.time)
    && Number.isInteger(r.mask)&&r.mask>=0&&r.mask<=127&&Number.isInteger(r.shift)&&r.shift>=0&&r.shift<3 &&
    ['on','off','remove','add'].every(k=>Array.isArray(r[k]))&&[...r.remove,...r.add].every(a=>Array.isArray(a)&&validDate(a[0])&&validDate(a[1])&&a[0]<=a[1]));
  // Players can deliberately import a file for just one journey.
  return validRows && (entry.local===true || coversBothDirections(rows));
}

export function makeSchedules(storage) {
  const cache=new Map(),status=new Map(),imports=new Set(),failedAt=new Map();
  let running=false,changed=false;
  for(const key of feeds){
    try{
      const failed=Number(storage?.getItem(failureKey(key)));
      if(failed>(buildFeeds[key]?.time??0) && failed<=Date.now() && Date.now()-failed<ttl){
        failedAt.set(key,failed);
        status.set(key,'error');
      }
      const data=JSON.parse(storage?.getItem(keyFor(key))??'null');
      if(validTimetable(key,data))cache.set(key,data);
    }catch{}
  }
  // A new working timetable can be published before the current one ends.
  // Compare only records that cover the selected service day.
  function forDate(key,iso){
    const saved=cache.get(key),built=buildFeeds[key];
    const matches=entry=>entry?.rows.some(r=>covers(r,iso));
    if(!matches(saved))return matches(built)?built:null;
    return saved.local || !matches(built) || saved.time>=built.time ? saved : built;
  }
  function railData(iso) {
    const entry=forDate('rail',iso);
    if(entry)return entry.rows;
    // Beyond coverage, repeat the most recent completed weekday pattern.
    if(iso<=lastDate)return railRows;
    let last=lastDate;
    for(const data of [buildFeeds.rail,cache.get('rail')]){
      if(!data)continue;
      const end=railInfoForDate(iso,data.rows).last;
      if(end<iso && end>last)last=end;
    }
    return forDate('rail',last)?.rows??railRows;
  }
  // The diary, lifts and replacement coaches all inspect overlapping dates.
  // Share the read-only timetable for each date, never scores or running state.
  const railDays=new Map();
  function railDay(date){
    let day=railDays.get(date);
    if(!day){
      day={rows:railData(date)};
      if(railDays.size>=48)railDays.delete(railDays.keys().next().value);
      railDays.set(date,day);
    }
    return day;
  }
  function trains(date){
    const day=railDay(date);
    return day.trains??=railForDate(date,day.rows);
  }
  function info(date){
    const day=railDay(date);
    return day.info??=railInfoForDate(date,day.rows);
  }
  function buses(date){
    return busFromFeed(date,serviceDay=>feeds.slice(1).flatMap(k=>
      forDate(k,serviceDay)?.rows??patterns.filter(p=>p.route===k)
    ));
  }
  function accept(key,data){
    if(!validTimetable(key,data))return false;
    const old=cache.get(key);
    if(old && old.time>data.time)return false;
    if(!old || JSON.stringify(old.rows)!==JSON.stringify(data.rows))changed=true;
    cache.set(key,data);
    if(key==='rail')railDays.clear();
    failedAt.delete(key);
    try{storage?.removeItem?.(failureKey(key));}catch{}
    try{storage?.setItem(keyFor(key),JSON.stringify(data));}catch{}
    return true;
  }
  function summary(k,iso){
    const entry=forDate(k,iso);
    const state=status.get(k);
    const bundled=k==='rail'?'Bundled working timetable':'Bundled timetable';
    let result=bundled;
    if(entry){
      const when=londonTimestamp(entry.time);
      if(entry===buildFeeds[k])result='Bundled · checked '+when;
      else result=(entry.local?'Imported ':Date.now()-entry.time>=ttl?'Saved ':'Updated ')+when;
    }else if(k==='rail' && !info(iso).covered)result='Outside timetable dates';
    else if(cache.has(k)||buildFeeds[k])result='Bundled data for this date';
    if(state==='busy')return 'Checking…';
    if(state==='import')return 'Reading file…';
    if(state==='rejected')return 'File not recognised · '+result;
    return (state==='error'?'Unavailable · ':'')+result;
  }
  async function importFile(key,file){
    if(!feeds.includes(key) || !file?.size || typeof file.slice!=='function' || imports.has(key))return false;
    imports.add(key);
    status.set(key,'import');
    let ok=false;
    try{
      const data=await readLocal(key,file);
      ok=accept(key,data);
    }catch{}finally{
      imports.delete(key);
      status.set(key,ok?'ok':'rejected');
    }
    return ok;
  }
  function refresh(force,callback=()=>{}) {
    if(running)return;
    const now=Date.now();
    const due=k=>now-Math.max(buildFeeds[k]?.time||0,cache.get(k)?.time||0,failedAt.get(k)||0)>=ttl;
    const pending=new Set(feeds.filter(k=>!imports.has(k) && (force || due(k))));
    if(!pending.size)return;
    running=true;
    for(const k of pending)status.set(k,'busy');
    let worker,timeout;
    function finish(key,ok){
      pending.delete(key);
      if(status.get(key)==='busy'){
        status.set(key,ok?'ok':'error');
        if(!ok){
          failedAt.set(key,Date.now());
          try{storage?.setItem(failureKey(key),String(failedAt.get(key)));}catch{}
        }
      }
      if(!pending.size){
        running=false;
        clearTimeout(timeout);
        worker?.terminate();
      }
      callback();
    }
    function fail(){for(const k of [...pending])finish(k,false);}
    try{
      worker=new Worker(new URL('./feed-reader.mjs',import.meta.url),{type:'module'});
      worker.onerror=fail;
      worker.onmessage=({data:{key,data}})=>{
        if(!pending.has(key))return;
        // A file selected after refresh started wins over a late network response.
        let ok=false;
        if(status.get(key)==='busy')try{ok=accept(key,data);}catch{}
        finish(key,ok);
      };
      timeout=setTimeout(fail,125000);
      for(const key of pending)worker.postMessage({key});
    }catch{fail();}
  }
  return {trains,buses,info,refresh,accept,importFile,summary,get running(){return running||imports.size>0;},
    get changed(){return changed;},applied(){changed=false;}};
}

// Send a file handle, never its complete buffer. The reader will request
// only ZIP sections needed at Hubberts Bridge. Use the same parser inline
// for environments that don't support module workers.
async function readLocal(key,file){
  const inline=async()=> (await import('./feed-reader.mjs')).readFeed(key,file);
  let worker;
  try{worker=new Worker(new URL('./feed-reader.mjs',import.meta.url),{type:'module'});}
  catch{return inline();}
  let timeout;
  try{
    return await new Promise((resolve,reject)=>{
      timeout=setTimeout(()=>reject(Error('Timetable import timed out')),30000);
      worker.onmessage=({data})=>resolve(data?.key===key ? data.data : null);
      worker.onerror=()=>resolve(inline());
      worker.postMessage({key,file});
    });
  }finally{
    clearTimeout(timeout);
    worker.terminate();
  }
}
