import {calendarDay,ordinal,validDate} from './dates.mjs';
export {ordinal};
// DfT count point 94188, A1121, 19 April 2023. Hours 07:00–18:59.
// All motor vehicles, HGVs, LGVs, motorcycles and pedal cycles. OGL v3.
export const counts={
  E:[[452,55,78,2,0],[449,51,81,2,0],[328,35,61,0,0],[255,34,49,1,0],[223,51,35,1,0],[133,16,30,1,0],[128,12,31,0,0],[249,21,36,1,0],[276,31,59,1,0],[320,23,69,0,0],[441,33,70,3,0],[304,15,42,4,0]],
  W:[[281,35,52,0,0],[208,32,41,0,0],[242,42,55,1,0],[198,41,43,1,0],[253,42,51,1,0],[220,29,50,0,0],[198,17,40,1,0],[151,13,38,0,0],[160,17,41,1,0],[208,20,42,0,0],[241,14,37,1,0],[164,11,26,0,0]]
};
// The Unix epoch was a Thursday. Keep Sunday at zero for pre-1970 dates too.
export const weekday=iso=>((ordinal(iso)+4)%7+7)%7;
export function flowRate(dir,m) {
  const hour=Math.floor(m/60);
  const row=counts[dir]?.[hour-7];
  // Scale the measured profile, with lighter invented shoulders outside the survey.
  const scale=row?Math.max(.52,Math.min(1.28,row[0]/312)):(hour===6||hour===19) ? .72 : ((hour>=20&&hour<=22)||hour===5) ? .48 : .32;
  return {row,scale};
}
const privateCars=['car','estate','taxi','car','learner','car','estate','car','camper','estate','car','caravan','car','car','car'];
export function roadside(dir,minute,serial,colour,farming) {
  const {row}=flowRate(dir,minute);
  const [all,hgv,lgv,moto,cycle]=row||[240,21,35,3,0];
  const value=((serial*.61803398875+colour*.1843)%1)*(all+cycle);
  if(value<hgv) {
    if(farming&&serial%3===0)return farming;
    return serial%4?'lorry':'flatbed';
  }
  if(value<hgv+lgv)return ['van','pickup','van','post','van'][serial%5];
  if(value<hgv+lgv+moto)return 'motorbike';
  if(value>=all)return 'bike';
  if(serial%59===0)return 'tractor';
  return privateCars[(serial+colour*3)%privateCars.length];
}
// Boston Borough Council, https://www.boston.gov.uk/findwastecollections
// Domestic samples from PE20 3SG and PE20 3QR checked on 25 December 2026.
// Purple, green and blue next due 30 Dec / 6 Jan / 13 Jan in Langrick Road
// and one day later on Station Road. The community centre and signal box
// showed only green and a food caddy on 6 and 7 January respectively.
// https://www.boston.gov.uk/article/21671/Bin-Collection-Calendar
// Christmas changes affect Friday and Monday only. No local date shift.
// https://www.boston.gov.uk/media/28693/Bin-collection-calendar-2026-27/pdf/Bin_collection_calendar_2026-27.pdf?m=1770819901043
// https://www.boston.gov.uk/foodwaste
// Garden waste is opt-in. No subscribed address is assumed.
// https://www.lincolnshire.gov.uk/news/article/568/separate-paper-and-card-collections-for-boston-borough-residents-to-begin-in-spring
export const bins={
  green:{title:'General waste',lid:'#439854',body:'#216a43',side:'#153d30',shine:'#64b778'},
  blue:{title:'Mixed recycling',lid:'#398dda',body:'#1959b0',side:'#1b3267',shine:'#72c0f0'},
  purple:{title:'Paper and card',lid:'#bb298a',body:'#53545a',side:'#35343e',shine:'#fc77c4'},
  brown:{title:'Garden waste',lid:'#964f2d',body:'#783f28',side:'#462a21',shine:'#c08056'},
  food:{title:'Food waste',lid:'#ff871c',body:'#33343c',side:'#1f2229',shine:'#ffc04f'}
};
// Ground pixels on the paved verge, independent of the lorry's lane centre.
// The delivery round and the refuse round have to use the very same bins.
export const binPads={
  north:[{bin:[503,511],food:[511,515]},{bin:[558,538],food:[566,542]}],
  south:[{bin:[1119,827],food:[1123,835],garden:[1130,827]},{bin:[1123,863],food:[1122,872]},
    {bin:[1116,887],food:[1115,896]},{bin:[1105,946],food:[1104,955],garden:[1115,939]}]
};
export const rounds=[
  {key:'north',place:'Langrick Road',street:'Langrick Road',weekday:3,at:[-112,-368,5,2],stops:[-309,-254]},
  {key:'south',place:'Station Road cottages',street:'Station Road',weekday:4,at:[-165,248,6,2],stops:[305,347,396,465]}
];
const referenceWeek=ordinal('2027-01-04');
const weekNumber=iso=>Math.floor((ordinal(iso)-referenceWeek)/7);
// https://www.boston.gov.uk/article/20688/Garden-Waste-Collections
// https://www.boston.gov.uk/GWFAQ
// https://www.boston.gov.uk/article/21021/Garden-Waste-Service-2026-27-Terms-and-Conditions
// 21 paid lifts, fortnightly from 1 April to 20 November 2026, then
// four-weekly from 7 December to 12 March 2027. Either domestic week
// is possible. The two subscribers, green week and times are fictional.
// Repeat this pattern in later seasons as a projection only.
const gardenHouses=binPads.south.flatMap((pad,i)=>pad.garden?[i]:[]);
const gardenRound={...rounds[1],stops:gardenHouses.map(i=>rounds[1].stops[i])};
function gardenOn(iso){
  if(iso<'2026-04-01'||iso>'2099-12-31'||weekNumber(iso)%2!==0)return null;
  const month=Number(iso.slice(5,7)),winter=month===12||month<4;
  const season=Number(iso.slice(0,4))-(month<4?1:0);
  const from=season+(winter?'-12-07':'-04-01');
  const first=calendarDay(from,(gardenRound.weekday-weekday(from)+7)%7);
  const elapsed=ordinal(iso)-ordinal(first)-(weekNumber(first)%2?7:0);
  const visit=elapsed/(winter?28:14);
  if(!Number.isInteger(visit)||visit<0||visit>=(winter?4:17))return null;
  return {iso,bin:'brown',food:false,round:gardenRound,houses:gardenHouses,
    start:772+Math.abs(weekNumber(iso)*7)%10,at:[-137,212,5,2],verified:false,projected:season!==2026};
}
export function nextGarden(iso){
  if(!validDate(iso)||iso<'2026-01-01')return null;
  const until=(gardenRound.weekday-weekday(iso)+7)%7;
  for(let i=until;i<100;i+=7){
    const event=gardenOn(calendarDay(iso,i));
    if(event)return event;
  }
  return null;
}
export function collection(iso,round){
  const delta=weekNumber(iso);
  const bin=['green','blue','green','purple'][(delta%4+4)%4];
  const start=(round.key==='north'?383:427)+Math.abs(delta*13)%32;
  // The first northern stop represents nearby households. The second is
  // the hall. Only show streams from the hall's own listing at its entrance.
  if(round.key==='north'&&bin!=='green')round={...round,stops:round.stops.slice(0,1)};
  return {iso,round,bin,start,garden:round.key==='south'?gardenOn(iso):null,food:iso>='2026-10-19',
    verified:iso>='2026-04-01'&&iso<='2027-03-31'};
}
export function nextBin(iso,round,offset=0){
  return collection(calendarDay(iso,(round.weekday-weekday(iso)+7)%7+offset),round);
}
export function binDay(iso){
  const today=rounds.find(r=>r.weekday===weekday(iso));
  const collectionToday=today?collection(iso,today):null;
  const homes=rounds.map(r=>{
    const next=nextBin(iso,r);
    const recent=collection(calendarDay(next.iso,-7),r);
    const date=next.iso<=calendarDay(iso,1)?next:recent;
    const age=ordinal(iso)-ordinal(date.iso);
    return {...date,age,garden:date.garden&&{...date.garden,age}};
  });
  return {collection:collectionToday,homes};
}

// These are simulated household habits, not calendar rules. Stable through
// a replay. Delay the third wheelie only. Its caddy still comes in on time.
export function forgottenBin(event){
  return event.round.key==='south'&&((weekNumber(event.iso)+2)%3===0);
}
export function mistakenBin(event){
  const n=weekNumber(event.iso);
  if(event.round.key!=='south'||(n+1)%5!==0)return null;
  return event.bin==='blue'?'purple':event.bin==='purple'?'blue':n%4===0?'blue':'purple';
}
export const binCheckStart=18*60+32;
export const setOut=[1070,1090,binCheckStart,1159];
export const bringIn=i=>977+i*21;
// Set the farther brown bin out first, bring it back last. This keeps
// the path clear of the ordinary wheelie and food caddy on both trips.
export const gardenTrip=20;
export function carryingBins(event,i,from,to){
  if(event.garden?.houses.includes(i)&&(event.age===-1||event.age===0)){
    const trip=event.age===-1?setOut[i]-gardenTrip:bringIn(i)+gardenTrip;
    if(from<trip+16&&to>trip)return true;
  }
  if(event.age===-1){
    const end=setOut[i]+(i===2&&mistakenBin(event)?50:16);
    return from<end&&to>setOut[i];
  }
  const late=i===2&&forgottenBin(event);
  if(event.age===0?(!late||event.food):(event.age===3&&late)){
    const back=bringIn(i);
    return from<back+16&&to>back;
  }
  return false;
}
export function nextBinCheck(iso){
  for(let i=0;i<5;i++){
    const event=nextBin(calendarDay(iso,1),rounds[1],7*i);
    const wrong=mistakenBin(event);
    if(wrong)return {iso:calendarDay(event.iso,-1),minute:binCheckStart-1,
      at:[-164,261,6,2],bin:event.bin,wrong};
  }
}

// Road restrictions are permits, not an assertion that a gang is on site now.
export const notice={
  start:'2026-08-17',end:'2027-02-28',ref:'AD04566275356-02',
  url:'https://streetguide.co.uk/roadworks/event/england/AD04566275356-02'
};
const worksKey='hubberts-bridge:works:1';
let permits=[];
export function parseWorks(json){
  const rows=Array.isArray(json)?json:json?.results??json?.items??json?.features??[json];
  if(!Array.isArray(rows)||rows.length>20000)throw Error('Invalid permit file');
  const result=new Map();
  for(const raw of rows){
    const r=raw?.properties??raw?.object_data??raw;
    if(!r)continue;
    const start=String(r.proposed_start_date||r.actual_start_date||'').slice(0,10);
    const end=String(r.proposed_end_date||r.actual_end_date||'').slice(0,10);
    if(!validDate(start)||!validDate(end)||end<start)continue;
    const ref=String(r.work_reference_number||r.permit_reference_number||'');
    if(!/^[\w./-]{3,80}$/.test(ref))continue;
    const location=[r.area_name,r.town,r.street_name,r.works_location,r.location_description].join(' ');
    if(!/hubbert['’]?s bridge/i.test(location)||!/langrick road/i.test(r.street_name))continue;
    if(!/signal|temporary.*light|multi.way|two.way/i.test(r.traffic_management_type))continue;
    if(/cancel|revok|withdraw|refus/i.test(r.status||r.permit_status||''))continue;
    result.set(ref,{ref,start,end});
  }
  return Array.from(result.values()).slice(-100);
}
export function setWorks(json,storage){
  const list=parseWorks(json);
  if(!list.length)return false;
  // Keep only dates and references. Never retain addresses or contact details.
  permits=list;
  try{storage?.setItem(worksKey,JSON.stringify(list))}catch{}
  return true;
}
export function loadWorks(storage) {
  try{
    const data=JSON.parse(storage.getItem(worksKey));
    if(Array.isArray(data))permits=data.filter(x=>validDate(x.start)&&validDate(x.end)&&/^[\w./-]{3,80}$/.test(x.ref));
  }catch{}
}
export function workDay(iso) {
  const permit=[...permits,notice].find(x=>x.start<=iso&&iso<=x.end);
  if(!permit)return null;
  const quiet=weekday(iso)===0||['2026-12-25','2026-12-26','2026-12-28','2027-01-01'].includes(iso);
  return {permit,quiet};
}
export function workPhase(site,minute){
  if(!site||site.quiet||minute<450||minute>=1000)return 'off';
  // A cleared interval between streams leaves time for the last vehicle.
  const phase=(minute-450)%36;
  return phase<12?'S':phase<18?'clear':phase<30?'N':'clear';
}
export function marketDay(iso){
  return [3,6].includes(weekday(iso))&&!['2026-12-26','2027-12-25'].includes(iso);
}
export function missesMarket(iso){
  return weekday(iso)===3&&((ordinal(iso)%49+49)%49===20);
}
