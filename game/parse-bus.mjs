// Read the local part of the Stagecoach and Omnibus TransXChange 2.4 files.
// These feeds use unprefixed tags and ID references. No external entities,
// network lookups or browser-only XML APIs are required.
import { busRows, busForDate } from './bus-week.mjs';
import {calendarDay} from './dates.mjs';
import { holidayAt } from './holidays.mjs';

const stops = new Map([['2700LHBB5863','E'],['270000008777','W'],['270000014456','N']]);
const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const routes = new Set(['M3','B5X','36']);
const entries = (xml, tag) => xml.matchAll(new RegExp('<'+tag+'\\b([^>]*)>([\\s\\S]*?)</'+tag+'>','g'));
const elements = (xml, tag) => Array.from(entries(xml,tag), m => m[2].trim());
const value = (xml, tag) => entries(xml,tag).next().value?.[2]?.trim() ?? '';
const index = (xml, tag, read) => new Map(Array.from(entries(xml,tag),
  ([,attrs,body]) => [/\bid=["']([^"']+)["']/.exec(attrs)?.[1], read(body)]));
const names = xml => Array.from(xml.matchAll(/<([A-Za-z]+)\b[^>]*>/g), m=>m[1]);
const range = xml => [value(xml,'StartDate'), value(xml,'EndDate') || value(xml,'StartDate')];
function duration(text) {
  if (!text) return 0;
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(text);
  return m ? Number(m[1]||0)*3600 + Number(m[2]||0)*60 + Number(m[3]||0) : NaN;
}
const seconds = time => {
  const [h,m,s=0] = time.split(':').map(Number);
  return h*3600 + m*60 + s;
};
function profile(xml, first, last) {
  const weekly = names(value(xml,'DaysOfWeek'));
  const mask = days.reduce((n,day,i)=>weekly.includes(day) || weekly.includes('MondayToSunday') ||
    (i>0 && (weekly.includes('MondayToSaturday') || (i<6 && weekly.includes('MondayToFriday')))) ||
    ((i===0 || i===6) && weekly.includes('Weekend')) ? n|(1<<i) : n,0);
  const special = value(xml,'SpecialDaysOperation'), holiday = value(xml,'BankHolidayOperation');
  // TXC also permits individual specially declared holidays by date.
  const ranges = tag => elements(value(special,tag),'DateRange').map(range)
    .concat(elements(value(holiday,tag),'OtherPublicHoliday').map(h=>value(h,'Date')).filter(Boolean).map(d=>[d,d]))
    .filter(([from,to])=>to>=first && (!last || from<=last));
  return {mask, add:ranges('DaysOfOperation'), remove:ranges('DaysOfNonOperation'),
    on:names(value(holiday,'DaysOfOperation')), off:names(value(holiday,'DaysOfNonOperation'))};
}
function section(xml) {
  return Array.from(entries(xml,'JourneyPatternTimingLink'), ([,attrs,body]) => {
    const to = value(body,'To');
    return {
      id:/\bid=["']([^"']+)["']/.exec(attrs)?.[1],
      dir:value(to,'Activity')==='pass' ? null : stops.get(value(to,'StopPointRef')),
      run:duration(value(body,'RunTime')),
      wait:duration(value(to,'WaitTime')) + duration(value(value(body,'From'),'WaitTime')),
    };
  });
}
// Stable game IDs are tied to a route, side of the road and shift. A few
// minutes of retiming must not change who boards the bus or the return trip.
function gameId(route,dir,time) {
  const candidates = busRows.filter(row => row[1]===route && row[3]===dir);
  const distance = row => Math.abs(seconds(row[0])-seconds(time));
  return candidates.sort((a,b)=>distance(a)-distance(b))[0]?.[6];
}
export function parseBus(xml) {
  if (!Array.from(stops.keys()).some(code => xml.includes(code))) return [];
  if (!xml.includes('</TransXChange>')) throw new Error('Incomplete bus timetable');
  const sections = index(value(xml,'JourneyPatternSections'),'JourneyPatternSection',section);
  const journeys = elements(value(xml,'VehicleJourneys'),'VehicleJourney');
  const unique = new Map();
  for (const service of elements(value(xml,'Services'),'Service')) {
    const lines = index(value(service,'Lines'),'Line',line=>value(line,'LineName'));
    const code = value(service,'ServiceCode');
    const operating = value(service,'OperatingPeriod');
    const first = value(operating,'StartDate'), last = value(operating,'EndDate') || null;
    const patterns = index(service,'JourneyPattern',pattern=>elements(pattern,'JourneyPatternSectionRefs')
      .flatMap(refs=>refs.split(/\s+/)).flatMap(ref=>sections.get(ref) || []));
    for (const journey of journeys) {
      if (value(journey,'ServiceRef')!==code) continue;
      const route = lines.get(value(journey,'LineRef'));
      if (!routes.has(route)) continue;
      const pattern = patterns.get(value(journey,'JourneyPatternRef'));
      if (!pattern?.some(link=>link.dir)) continue;
      const overrides = new Map(elements(journey,'VehicleJourneyTimingLink')
        .filter(link=>value(link,'RunTime')).map(link=>[value(link,'JourneyPatternTimingLinkRef'),duration(value(link,'RunTime'))]));
      let elapsed = seconds(value(journey,'DepartureTime')) + Number(value(journey,'DepartureDayShift'))*86400;
      for (const link of pattern) {
        elapsed += (overrides.get(link.id) ?? link.run) + link.wait;
        if (!link.dir || !Number.isFinite(elapsed)) continue;
        const mins = Math.floor(elapsed/60);
        const time = String(Math.floor(mins/60)%24).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');
        const id = gameId(route,link.dir,time);
        if (id==null) continue;
        const shift = Math.floor(mins/1440);
        const calendar = profile(value(journey,'OperatingProfile') || value(service,'OperatingProfile'),first,last);
        const row = {first,last,route,id,time,shift,...calendar};
        unique.set(JSON.stringify(row),row);
      }
    }
  }
  return [...unique.values()];
}

// TXC distinguishes actual dates (including weekends), substitute weekdays
// and the two eves. Only the GOV.UK calendar supplies AllBankHolidays.
// https://pti.org.uk/system/files/files/TransXChange_UK_PTI_Profile_v1.1.A.pdf#page=86
// https://naptan.dft.gov.uk/transxchange/schema/2.4/doc/TransXChangeSchemaGuide-2.4-v-52.pdf
const fixed = {
  '01-01':['NewYearsDay'],'12-24':['ChristmasEve','EarlyRunOffDays'],
  '12-25':['ChristmasDay','Christmas'],'12-26':['BoxingDay','Christmas'],
  '12-31':['NewYearsEve','EarlyRunOffDays']
};
// A fixed celebration published on a different date is its substitute.
// This also works for calendar rows without a 'Substitute day' note.
const observed = new Map([
  ['New Year’s Day',['NewYearsDayHoliday','DisplacementHolidays']],
  ['Christmas Day',['ChristmasDayHoliday','DisplacementHolidays']],
  ['Boxing Day',['BoxingDayHoliday','DisplacementHolidays']],
  ['Good Friday',['GoodFriday']],
  ['Easter Monday',['EasterMonday','HolidayMondays']],
  ['Early May bank holiday',['MayDay','HolidayMondays']],
  ['Spring bank holiday',['SpringBank','HolidayMondays']],
  ['Summer bank holiday',['LateSummerBankHolidayNotScotland','HolidayMondays']]
]);
function holidayTags(date) {
  const actual=fixed[date.slice(5)];
  const event=holidayAt(date);
  if(!event)return actual??[];
  const tags=actual??observed.get(event.title.replaceAll("'",'’'))??[];
  return tags.includes('Christmas')||tags.includes('DisplacementHolidays')
    ? [...tags,'AllBankHolidays']
    : [...tags,'AllHolidaysExceptChristmas','AllBankHolidays'];
}
const spans = (p,date) => p.first<=date && (!p.last || p.last>=date);

function latestPeriods(rows,date){
  const byRoute=new Map();
  for(const p of rows) if(spans(p,date) && (!byRoute.has(p.route) || byRoute.get(p.route)<p.first))
    byRoute.set(p.route,p.first);
  return byRoute;
}

// Automatic feeds replace a whole route. Check the same edition the game
// will select whenever a period starts or the previous one expires.
export function coversBothDirections(route,rows){
  const boundaries=new Set();
  for(const row of rows){
    boundaries.add(row.first);
    if(row.last)boundaries.add(calendarDay(row.last,1));
  }
  for(const date of boundaries){
    const first=latestPeriods(rows,date).get(route);
    if(!first)continue; // Uncovered dates use the bundled timetable.
    const active=rows.filter(r=>r.first===first && spans(r,date));
    const weekly=active.filter(r=>r.mask);
    // Check the pattern as a whole, allowing individual days to have fewer
    // trips. A holiday-only service cannot stand in for a regular return.
    const service=weekly.length?weekly:active.filter(r=>r.add.length||r.on.length);
    if(new Set(service.map(r=>busRows[r.id][3])).size!==2)return false;
  }
  return true;
}

function runs(p,date,tags) {
  if (!spans(p,date)) return false;
  const covers = ([from,to]) => from<=date && date<=to;
  if (p.remove.some(covers)) return false;
  if (p.add.some(covers)) return true;
  // A specific day (e.g. Good Friday) beats an all-holidays rule.
  for(const tag of tags){
    if(p.off.includes(tag))return false;
    if(p.on.includes(tag))return true;
  }
  return !!(p.mask & (1 << new Date(date).getUTCDay()));
}

export function busFromFeed(iso, patterns) {
  const fallback = busForDate(iso);
  const result = new Map();
  const festive = iso >= '2026-12-24' && iso <= '2027-01-04';
  const newest = date => {
    const rows=typeof patterns==='function'?patterns(date):patterns;
    return {byRoute:latestPeriods(rows,date),tags:holidayTags(date),rows};
  };
  const current = newest(iso);
  // The published festive notice supplies missing runs at the service
  // boundary on 4 January. Use the XML stop time wherever it exists.
  for (const row of fallback) {
    if (!current.byRoute.has(row[1]) || (festive && row[1]==='M3')) result.set(row[6],row);
  }
  const active = new Map();
  // Select the feed by departure date, including the last overnight
  // journey before an operator file expires or a new one takes effect.
  for(let shift=0;shift<=2;shift++){
    const day=shift?calendarDay(iso,-shift):iso;
    const {byRoute,tags,rows}=shift?newest(day):current;
    for(const p of rows){
      if((p.shift??0)!==shift)continue;
      if (p.first!==byRoute.get(p.route) || !runs(p,day,tags)) continue;
      if (festive && p.route==='M3' && !fallback.some(row=>row[6]===p.id)) continue;
      // Duplicate 02:15 departures from Anwick on 21 December have two
      // running times. Keep the first stop time regardless of XML ordering.
      if (active.has(p.id) && active.get(p.id)<=p.time) continue;
      active.set(p.id,p.time);
      const row = busRows[p.id].slice();
      row[0] = p.time;
      result.set(p.id,row);
    }
  }
  return [...result.values()].sort((a,b)=>a[0].localeCompare(b[0]));
}
