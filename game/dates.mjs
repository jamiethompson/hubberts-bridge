export const legacyDate='2026-12-23';
// Diary and timetable searches repeatedly visit the same dates. Keep only
// canonical game dates at UTC noon, bounded even after years of time jumps.
const day=86400000,noonByDate=new Map(),dateByNoon=new Map();
function remember(iso,noon) {
  if(noonByDate.size>=256){noonByDate.clear();dateByNoon.clear();}
  noonByDate.set(iso,noon);
  dateByNoon.set(noon,iso);
}
function gameNoon(iso) {
  const cached=noonByDate.get(iso);
  if(cached!==undefined)return cached;
  if(!/^20\d\d-\d\d-\d\d$/.test(iso))return;
  const d=new Date(iso+'T12:00:00Z');
  if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==iso)return;
  remember(iso,+d);
  return +d;
}
export function validDate(iso) {
  return gameNoon(iso)!==undefined;
}
export function ordinal(iso) {
  return Math.floor((gameNoon(iso)??Date.parse(iso))/day);
}
export function calendarDay(iso,n) {
  const noon=(gameNoon(iso)??Date.parse(iso+'T12:00:00Z'))+day*n;
  if(dateByNoon.has(noon))return dateByNoon.get(noon);
  const date=new Date(noon).toISOString().slice(0,10);
  if(Number.isInteger(n)&&date.startsWith('20'))remember(date,noon);
  return date;
}
// One formatter per label style, created only when a view needs it. The
// diary alone can request dozens of dates, including repeats on every tick.
function dateFormatter(options) {
  let formatter;
  return value=>{
    formatter??=new Intl.DateTimeFormat('en-GB',options);
    return formatter.format(value);
  };
}
const civilDate=dateFormatter({timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'});
const timestamp=dateFormatter({timeZone:'Europe/London',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const shortDate=dateFormatter({timeZone:'UTC',weekday:'short',day:'numeric',month:'short'});
const weekday=dateFormatter({timeZone:'UTC',weekday:'long'});
const longDate=dateFormatter({timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
export function londonDate(now=new Date()) {
  return civilDate(now).split('/').reverse().join('-');
}
export function londonTimestamp(time) {
  const date=new Date(time);
  return Number.isFinite(+date)?timestamp(date):'Invalid Date';
}
export function dateName(iso,mode='long') {
  const date=gameNoon(iso)??Date.parse(iso+'T12:00:00Z');
  if(!Number.isFinite(date))return 'Invalid Date';
  return mode==='short'?shortDate(date):mode==='day'?weekday(date):longDate(date);
}
