import {writeFile} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {extractFeed} from '../game/feed-extract.mjs';
import {decodeFeed} from '../game/feed-reader.mjs';
import {feeds,validTimetable} from '../game/schedules.mjs';
import {fetchHolidays} from '../game/holidays.mjs';
import {bundledHolidays} from '../game/holiday-snapshot.mjs';
import {railRows} from '../game/rail-week.mjs';
import {patterns} from '../game/bus-snapshot.mjs';

async function download(key,request){
  if(key==='holidays')return fetchHolidays(AbortSignal.timeout(10000),request);
  // Share one deadline across discovery, ZIP directory and workbook reads.
  const signal=AbortSignal.timeout(90000);
  const source=await extractFeed(key,(url,options)=>request(url,{...options,signal}));
  const {rows}=await decodeFeed(key,source);
  if(!validTimetable(key,{rows,time:Date.now()}))throw Error('Invalid or incomplete timetable');
  return rows;
}

export async function refreshFeeds(output,request=fetch,log=console){
  const keys=[...feeds,'holidays'];
  const results=await Promise.allSettled(keys.map(key=>download(key,request)));
  const snapshots={};
  for(const [i,key] of keys.entries()){
    const result=results[i];
    if(result.status==='rejected'){
      log.warn(key+' refresh failed. Using bundled data. '+(result.reason?.message??result.reason));
      continue;
    }
    const rows=result.value;
    const original=key==='holidays'?bundledHolidays:key==='rail'?railRows:patterns.filter(p=>p.route===key);
    const status=isDeepStrictEqual(rows,original)?'unchanged':'updated from '+original.length+' bundled rows';
    log.log(key+' checked, '+rows.length+' rows, '+status);
    snapshots[key]={time:Date.now(),rows};
  }
  // Only parsed fields reach the site. A write failure must fail the build.
  await writeFile(output,'export const buildFeeds='+JSON.stringify(snapshots)+';\n');
}

if(import.meta.main)await refreshFeeds(new URL('../dist/build-feeds.mjs',import.meta.url));
