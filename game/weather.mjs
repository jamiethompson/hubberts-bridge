import {seasonalHour} from './season-weather.mjs';
import {londonDate,calendarDay,validDate} from './dates.mjs';
// Hubberts Bridge station. The solar calculation works offline.
const latitude = 52.9754;
const longitude = -0.1101;
const fields = ['temperature_2m','weather_code','wind_speed_10m','cloud_cover','precipitation'];
// Keep pre-upgrade cache entries usable when the optional fields are missing.
const requested = [...fields,'wind_direction_10m','wind_gusts_10m'];
const common = '?latitude='+latitude+'&longitude='+longitude+'&timezone=Europe%2FLondon'
  +'&wind_speed_unit=mph&timeformat=unixtime&hourly='+requested.join(',');
const api = 'https://api.open-meteo.com/v1/forecast'+common+'&current='+requested.join(',')+'&forecast_days=16&past_days=7';
const historyURL = iso=>'https://archive-api.open-meteo.com/v1/archive'+common+'&start_date='+iso+'&end_date='+iso;
const minute=60_000, hour=60*minute, refresh=15*minute;
const cacheKey='hubberts-bridge:hbb:weather:2';
const zone = 'Europe/London';
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
});
const calendar = new Intl.DateTimeFormat('en-GB', {
  timeZone: zone, weekday: 'short', day: 'numeric', month: 'short',
});

// US Naval Observatory solar coordinates, https://aa.usno.navy.mil/faq/sun_approx
// Find solar noon in UTC and the time to reach apparent sunrise or sunset.
function solarTimes(timestamp) {
  const radians = Math.PI / 180;
  const days = (timestamp - Date.UTC(2000, 0, 1, 12)) / 86_400_000;
  const anomaly = (357.529 + .98560028 * days) * radians;
  const mean = (280.459 + .98564736 * days) % 360;
  const apparent = (mean + 1.915 * Math.sin(anomaly) + .020 * Math.sin(2 * anomaly)) * radians;
  const tilt = (23.439 - .00000036 * days) * radians;
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(apparent), Math.cos(apparent)) / radians;
  const correction = (mean - rightAscension + 540) % 360 - 180;
  const noon = 720 - 4 * (longitude + correction);
  const declination = Math.asin(Math.sin(tilt) * Math.sin(apparent));
  const north = latitude * radians;
  const horizon = Math.sin(-.833 * radians);
  const hourAngle = Math.acos((horizon - Math.sin(north) * Math.sin(declination))
    / (Math.cos(north) * Math.cos(declination)));
  const halfDay = 4 * hourAngle / radians;
  return { rise: noon - halfDay, set: noon + halfDay };
}

export const twilight=distance=>Math.max(0,Math.min(1,(distance+40)/70));

let sunForDay;
export function villageSun(iso){
  if(sunForDay?.iso!==iso){
    // Compute UTC events for this civil date. Format each in London
    // separately, including on the two Sundays when the clocks change.
    const midnight=Date.parse(iso+'T00:00Z');
    const approx=solarTimes(midnight+720*minute);
    const local=key=>{
      const utc=midnight+solarTimes(midnight+approx[key]*minute)[key]*minute;
      const [h,m]=clock.format(utc+30_000).split(':').map(Number);
      return h*60+m;
    };
    sunForDay={iso,rise:local('rise'),set:local('set')};
  }
  return sunForDay;
}

// Rail mode runs continuously. Short shifts advance only when a move is
// made and can straddle midnight independently of the road simulation.
export function gameClock(village,shift){
  if(!shift)return village;
  const [hour,minute]=shift.start.split(':').map(Number);
  const elapsed=hour*60+minute+shift.minute;
  const iso=shift.iso??village.iso;
  return {iso:elapsed>=1440?calendarDay(iso,Math.floor(elapsed/1440)):iso,minute:elapsed%1440};
}

export function sceneLight({iso,minute},mode='live'){
  if(mode==='day')return 1;
  if(mode==='night')return 0;
  const {rise,set}=villageSun(iso);
  return twilight(Math.min(minute-rise,set-minute));
}

const weatherCodes = new Map([
  [0, ['clear', 'Clear']], [1, ['clear', 'Mostly clear']],
  [2, ['cloud', 'Partly cloudy']], [3, ['cloud', 'Overcast']],
  [45, ['fog', 'Fog']], [48, ['fog', 'Freezing fog']],
  [51, ['rain', 'Light drizzle', .15]], [53, ['rain', 'Drizzle', .25]],
  [55, ['rain', 'Heavy drizzle', .35]], [56, ['rain', 'Icy drizzle', .2]],
  [57, ['rain', 'Icy drizzle', .4]], [61, ['rain', 'Light rain', .35]],
  [63, ['rain', 'Rain', .6]], [65, ['rain', 'Heavy rain', 1]],
  [66, ['rain', 'Freezing rain', .4]], [67, ['rain', 'Freezing rain', .9]],
  [71, ['snow', 'Light snow', .25]], [73, ['snow', 'Snow', .55]],
  [75, ['snow', 'Heavy snow', 1]], [77, ['snow', 'Snow grains', .15]],
  [80, ['rain', 'Showers', .35]], [81, ['rain', 'Showers', .6]],
  [82, ['rain', 'Heavy showers', 1]], [85, ['snow', 'Snow showers', .4]],
  [86, ['snow', 'Heavy snow', 1]], [95, ['storm', 'Thunderstorm', .7]],
  [96, ['storm', 'Hailstorm', .8]], [97, ['storm', 'Thunderstorm', 1]],
  [99, ['storm', 'Hailstorm', 1]],
]);

// Open-Meteo timeformat=unixtime. Convert the forecast to London wall
// time once, not on the animation thread. No forecast means no extra wash.
export function rainSoon(hourly,now){
  const i=hourly?.time?.findIndex?.((t,i)=>t>now&&t-now<=10800&&hourly?.precipitation?.[i]>=.3);
  if(i==null||i<0)return {};
  const date=new Date(hourly.time[i]*1000);
  if(!Number.isFinite(+date))return {};
  const parts=clock.format(date).split(':');
  return {rainAt:+parts[0]*60+ +parts[1],rainDate:londonDate(date)};
}

function reading(row) {
  if(!row||!weatherCodes.has(row.weather_code)||!fields.every(k=>Number.isFinite(row[k])))return null;
  const [kind,label,strength=0]=weatherCodes.get(row.weather_code);
  const {wind_direction_10m:from,wind_gusts_10m:peak}=row;
  const direction=Number.isFinite(from)&&from>=0&&from<=360?from%360:null;
  const gust=Number.isFinite(peak)&&peak>=0&&peak<=300?Math.round(peak):null;
  return {kind,label,direction,gust,temperature:Math.round(row.temperature_2m),wind:Math.round(row.wind_speed_10m),
    cloud:Math.max(0,Math.min(1,row.cloud_cover/100)),
    intensity:strength?Math.min(1,Math.max(strength,row.precipitation/2)):0};
}

const hm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(Math.floor(m)%60).padStart(2,'0');
export const londonTime=(now=new Date())=>clock.format(now);

// Open-Meteo timestamps are UTC seconds even for local day boundaries.
// The game's 24-hour clock visits 01:00 once on both clock-change Sundays.
// Use the first occurrence in autumn and the next real hour in spring.
export function londonInstant({iso,minute:m}){
  const wall=Date.parse(iso+'T00:00Z')+Math.floor(m)*minute;
  return clock.format(wall-hour)===hm(m)?wall-hour:wall;
}

function sampleAt(series,instant){
  if(!Array.isArray(series?.time))return null;
  const i=series.time.indexOf(Math.floor(instant/hour)*3600);
  if(i<0)return null;
  return reading(Object.fromEntries(requested.map(k=>[k,series[k]?.[i]])));
}

export function conditionsFor(moment,mode,data,now=Date.now()){
  const {iso,minute:m}=moment;
  const instant=londonInstant(moment), sun=villageSun(iso);
  const when={
    iso,day:calendar.format(new Date(iso+'T12:00Z')).replace(',',''),time:hm(m),
    zone:clock.format(instant)!==hm(m)?'UK':new Date(instant).getUTCHours()===Math.floor(m/60)?'GMT':'BST',
    sunrise:hm(sun.rise),sunset:hm(sun.set),daylight:sceneLight(moment,mode),
  };
  const {current,hourly,archive,cached,loading}=data;
  const currentAt=current?.time*1000;
  // A reading from the present must never be painted over another visit.
  if(now>=currentAt&&now-currentAt<2*refresh&&instant>=currentAt&&instant<currentAt+refresh){
    const live=reading(current);
    if(live)return {...when,...live,...rainSoon(hourly,instant/1000),
      status:'live',cached,sampleTime:clock.format(currentAt)};
  }
  const row=sampleAt(hourly,instant);
  if(row){
    const status=archive?'archive':instant<Math.floor(now/hour)*hour?'past':'forecast';
    const rain=status==='forecast'?rainSoon(hourly,instant/1000):{};
    return {...when,...row,...rain,status,cached,sampleTime:clock.format(Math.floor(instant/hour)*hour)};
  }
  // The same date and hour always produce the same fallback, including
  // after a reload. No simulated reading is ever saved as provider data.
  return {...when,...reading(seasonalHour(iso,Math.floor(m/60))),status:loading?'loading':'simulated'};
}

const validSeries=h=>Array.isArray(h?.time)&&h.time.length>0&&h.time.length<=600&&
  h.time.every((t,i)=>Number.isFinite(t)&&(!i||t>h.time[i-1]))&&
  fields.every(k=>Array.isArray(h[k])&&h[k].length===h.time.length);
function browserStorage(){
  try{return globalThis.localStorage;}catch{return null;}
}

// One shared current + hourly request. An older date needs just one day
// of historical model data. Documentation and coverage limits:
// https://open-meteo.com/en/docs
// https://open-meteo.com/en/docs/historical-weather-api
export function makeWeather(notify,{storage=browserStorage(),request=globalThis.fetch,
  now=Date.now,debounce=350}={}){
  const load=key=>{try{return JSON.parse(storage?.getItem(key));}catch{return null;}};
  const save=(key,value)=>{try{storage?.setItem(key,JSON.stringify(value));}catch{}};
  const history=new Map();
  const savedDays=load(cacheKey+':history');
  for(const entry of Array.isArray(savedDays)?savedDays.slice(-14):[]){
    if(validDate(entry?.iso)&&validSeries(entry.hourly))history.set(entry.iso,{hourly:entry.hourly,cached:true});
  }
  let shared=load(cacheKey),next=0,failedUntil=0,failedDate='',stopped=false;
  if(Number.isFinite(shared?.saved)&&validSeries(shared.hourly)&&now()>=shared.saved&&now()-shared.saved<24*hour){
    shared.cached=true;
    next=(Math.floor(shared.saved/refresh)+1)*refresh;
  }else shared=null;
  let forecast,archive,scheduled,timer,lastKey,lastValue;
  function changed(){
    lastKey=null;
    if(!stopped)notify();
  }
  async function get(url,controller){
    const timeout=setTimeout(()=>controller.abort(),10000);
    try{
      const response=await request(url,{signal:controller.signal,cache:'no-store',referrerPolicy:'no-referrer'});
      if(!response.ok)throw Error('Weather unavailable');
      const body=await response.json();
      if(!validSeries(body.hourly))throw Error('Incomplete weather series');
      return body;
    }finally{clearTimeout(timeout);}
  }
  async function loadForecast(){
    forecast=new AbortController();
    try{
      const {current,hourly}=await get(api,forecast);
      if(stopped)return;
      const saved=now();
      if(!sampleAt(hourly,saved))throw Error('No current hour');
      shared={current,hourly,saved};
      next=(Math.floor(saved/refresh)+1)*refresh;
      save(cacheKey,shared);
    }catch{
      if(shared)shared.cached=true;
      next=now()+5*minute;
    }finally{
      forecast=null;
      changed();
    }
  }
  function scheduleArchive(day){
    if(scheduled===day)return;
    clearTimeout(timer);
    archive?.abort();
    scheduled=day;
    if(!day)return;
    timer=setTimeout(async()=>{
      const controller=archive=new AbortController();
      try{
        const {hourly}=await get(historyURL(day),controller);
        if(stopped||archive!==controller||scheduled!==day)return;
        if(!sampleAt(hourly,londonInstant({iso:day,minute:720})))throw Error('Wrong archive date');
        history.set(day,{hourly});
        if(history.size>14)history.delete(history.keys().next().value);
        save(cacheKey+':history',Array.from(history,([iso,{hourly}])=>({iso,hourly})));
      }catch{
        if(archive===controller&&scheduled===day){failedDate=day;failedUntil=now()+5*minute;}
      }finally{
        if(archive===controller&&scheduled===day){
          scheduled=archive=null;
          changed();
        }
      }
    },debounce);
  }
  function at(moment,mode){
    const time=now(),{iso,minute:m}=moment;
    const key=iso+'/'+Math.floor(m)+'/'+mode+'/'+Math.floor(time/minute);
    if(key===lastKey)return lastValue;
    const today=londonDate(new Date(time));
    if(shared&&(time-shared.saved>=24*hour||time<shared.saved)){shared=null;next=0;}
    const past=iso<calendarDay(today,-7);
    const future=iso>calendarDay(today,15);
    if(!stopped&&!past&&!future&&!forecast&&time>=next)loadForecast();
    const old=past&&history.get(iso);
    const needed=past&&!old&&validDate(iso)&&!(iso===failedDate&&time<failedUntil);
    scheduleArchive(needed&&!stopped?iso:null);
    const data=past?{...old,archive:true,loading:needed}:future?{}:
      {...shared,loading:!!forecast&&!shared};
    lastKey=key;
    lastValue=conditionsFor(moment,mode,data,time);
    return lastValue;
  }
  function reconnect(){
    next=failedUntil=0;
    changed();
  }
  function stop(){
    stopped=true;clearTimeout(timer);forecast?.abort();archive?.abort();
  }
  return {at,reconnect,stop};
}
