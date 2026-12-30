// Official division results are readable directly by GitHub Pages. The
// ParliamentNow bell service restricts cross-origin reads. Only take the
// latest result, and never use an edit to an old vote as a new division.
// https://commonsvotes-api.parliament.uk/   https://lordsvotes-api.parliament.uk/
import {londonDate,validDate} from './dates.mjs';

const sources={
  Commons:'https://commonsvotes-api.parliament.uk/data/divisions.json/search?queryParameters.take=1&queryParameters.startDate=',
  Lords:'https://lordsvotes-api.parliament.uk/data/Divisions/search?Take=1&StartDate='
};
const interval=90_000;
export function divisionReader(house,trigger){
  let previous,highest=0;
  return (rows,now,since)=>{
    if(!Array.isArray(rows)||rows.length>1)return false;
    const result=rows[0];
    const id=house==='Commons'?result?.DivisionId:result?.divisionId;
    const date=house==='Commons'?result?.Date:result?.date;
    if(rows.length){
      if(!Number.isSafeInteger(id)||id<=0||typeof date!=='string')return false;
      const day=date.slice(0,10);
      if(!validDate(day)||day<since||day>londonDate(new Date(now)))return false;
    }
    // Join and resume silently. A stale response or an empty result cannot
    // rewind the high-water mark. Each House has its own sequence.
    const continuous=previous!=null&&now>=previous&&now-previous<=3*interval;
    previous=now;
    if(result&&id>highest){
      highest=id;
      if(continuous)trigger(house,id);
    }
    return true;
  };
}

export function watchDivisions(trigger,{request=globalThis.fetch,now=Date.now,
  page=document,win=window,notify=()=>{}}={}){
  let timer,controller,readers;
  const status={Commons:'Checking',Lords:'Checking'};
  async function poll(){
    const current=controller=new AbortController();
    const timeout=setTimeout(()=>current.abort(),10000);
    const today=londonDate(new Date(now()));
    // Allow late publication of the previous sitting just after midnight.
    const since=londonDate(new Date(now()-2*3600_000));
    await Promise.all(Object.entries(sources).map(async ([house,endpoint])=>{
      try{
        const response=await request(endpoint+since,{signal:current.signal,
          credentials:'omit',cache:'no-cache',referrerPolicy:'no-referrer'});
        if(!response.ok)throw Error();
        const rows=await response.json();
        if(controller!==current||page.hidden)return;
        if(current.signal.aborted||!readers[house](rows,now(),since))throw Error();
        status[house]=rows.length&&since===today?'Result published':'Connected';
      }catch{
        if(controller===current)status[house]='Unavailable';
      }
    }));
    clearTimeout(timeout);
    if(current!==controller)return;
    notify(status);
    timer=setTimeout(poll,interval);
  }
  function pause(){
    clearTimeout(timer);
    controller?.abort();
    controller=null;
  }
  function resume(){
    pause();
    if(page.hidden)return;
    readers={Commons:divisionReader('Commons',trigger),Lords:divisionReader('Lords',trigger)};
    poll();
  }
  page.addEventListener('visibilitychange',resume);
  win.addEventListener('pagehide',pause);
  win.addEventListener('pageshow',resumeIfRestored);
  function resumeIfRestored(event){if(event.persisted)resume();}
  resume();
  return {status,stop(){
    pause();
    page.removeEventListener('visibilitychange',resume);
    win.removeEventListener('pagehide',pause);
    win.removeEventListener('pageshow',resumeIfRestored);
  }};
}
