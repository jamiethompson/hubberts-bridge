import {fromHotel} from './hotel-path.mjs';
import {cottages,postCottages,cottagePaths,sill,farmDoor,yardDoor} from './doors.mjs';
import {groundPoint} from './postbox.mjs';
import {pubSessions,pubStatus,pubInside,pubApron,lockInMidnight} from './pub.mjs';
import {lastCollection} from './postbox.mjs';
import {anglerSeat} from './navigation.mjs';
import {marketDay,missesMarket,weekday} from './parish.mjs';
import {westWalk,westDoor,eastKerb,eastDoor,boardDelay} from './replacements.mjs';
import {journeys,arrival} from './footfall.mjs';
import { trips, boarding, alighting } from './village.mjs';

// IDs are stable. A village save stores the clock and actual bus movements,
// so every resident resumes the same errand, even after a delayed service.
export const residents = [
  ['bag', '#c95581', 1, 5, 'bun'],
  ['stick', '#6c61ad', 0, 4, 'bob'],
  ['cap', '#397ca4', 1, 4, 'bald'],
  ['case', '#d64740', 3, 0, 'ponytail'],
  ['rucksack', '#428277', 0, 2, 'beard'],
  ['cap', '#dd7729', 2, 6, 'curls'],
  ['bag', '#dfac24', 1, 3, 'bob'],
  ['rucksack', '#7e519e', 3, 0, 'bun'],
  ['angler', '#689945', 1, 4, 'bald'],
  ['dog', '#c54731', 0, 1, 'ponytail'],
  ['camera', '#2477ae', 1, 6, 'beard'],
  ['bag', '#d43764', 4, 0, 'curls'],
  ['normal', '#19a99c', 4, 0, 'short'],
  ['post', '#d6332a', 1, 1, 'short'],
  ['apron', '#38798a', 0, 2, 'bun'],
  ['cap', '#af7737', 1, 5, 'bald'],
  ['case', '#c55f9b', 3, 6, 'bob'],
  ['rucksack', '#ef9524', 2, 6, 'ponytail'],
  ['stick', '#82709e', 1, 5, 'bald'],
  ['camera', '#5374a5', 0, 3, 'curls'],
  ['normal', '#d95639', 2, 6, 'ponytail'],
  ['child', '#e49826', 2, 1, 'short'],
  ['dog', '#7052b0', 0, 3, 'bob'],
  ['cap', '#e5903a', 1, 4, 'beard'],
  ['bike', '#41a08b', 1, 2, 'short'],
  ['bike', '#bd4c72', 0, 6, 'bob'],
  ['normal', '#478e61', 3, 0, 'curls'],
  ['angler', '#ad6735', 1, 4, 'beard'],
  ['case', '#df537b', 1, 1, 'ponytail'],
  ['rucksack', '#4469af', 0, 4, 'beard'],
  ['normal', '#ed8736', 2, 0, 'bun'],
  ['camera', '#45a2bd', 0, 3, 'curls'],
].map(([style, coat, skin, hair, cut], id) => ({ id, style, coat, skin, hair, cut }));

function here(point, state = 'stopped', action = 'stand', du = 0, dv = 1) {
  return { pose: point && [point[0], point[1], du, dv, point[2] || 0], state, action };
}

// Only retain fixed paths. An angler's final step changes with the water level.
const fixedPaths=new Map();
function measure(points){
  let total=0;
  const lengths=[];
  for(let i=1;i<points.length;i++){
    const len=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
    lengths.push(len);
    total+=len;
  }
  return {lengths,total};
}
function walk(points, phase, state = 'walking') {
  const {lengths,total}=fixedPaths.get(points)??measure(points);
  let remaining = Math.max(0, Math.min(1, phase)) * total;
  for (let n = 0; n < lengths.length; n++) {
    const len = lengths[n];
    if (remaining > len && n < lengths.length - 1) {
      remaining -= len;
      continue;
    }
    const [u, v, z = 0] = points[n], [x, y, h = 0] = points[n + 1];
    const t = remaining / (len || 1);
    return here(
      [u + (x - u) * t, v + (y - v) * t, z + (h - z) * t],
      state, 'walk', (x - u) / (len || 1), (y - v) / (len || 1)
    );
  }
}

// Each track begins behind a door jamb, inside a vehicle, or off the map.
// Retrace the same threshold on the return leg, even after a time jump.
const pathOut=door=>[-9,0,9].map(d=>groundPoint(sill(door,d)));
const fromFarm=[...pathOut(farmDoor),[300,-149],[294,-117]];
const fromYard=[...pathOut(yardDoor),[-65,-134],[-52,-117]];
const fromCottage=[...pathOut(cottages[0]),[-114,215],[-109,193]];
const fromPub=[pubInside,pubApron,[-244,253],[-234,252],[-217,244],[-210,238]];
const fromWest=[[-1450,-71],[-460,-71]];
const fromHall=[[-62,-376],[-74,-376],[-86,-376],[-104,-356]];
const fromPost=i=>[...pathOut(postCottages[i]),...cottagePaths[i].map(groundPoint)];
function stopPath(run, i) {
  const gap = 7 + i * 8;
  if (run.dir === 'E') return [...fromFarm, [68, -117], [run.stop.at[0] + gap, -117]];
  if (run.dir === 'W') return [...fromWest, [run.stop.at[0] - gap, -71]];
  return [...fromHotel, [-149, run.stop.at[1] - gap]];
}

function door(run) {
  if (run.dir === 'N') return [-142, run.stop.at[1]];
  return [run.stop.at[0], run.dir === 'E' ? -110 : -78];
}

const boardingOrder=trips.map(([out,back],id)=>({
  boardingIndex:Math.max(0,boarding(out).indexOf(id)),alightingIndex:alighting(back).indexOf(id)
}));
const clamp=t=>Math.max(0,Math.min(1,t));
function passenger(id, village) {
  const m = village.minute;
  const [out, back] = trips[id];
  const outbound = village.call(out) || (out===1 && village.call(8)), inbound = village.call(back);
  if(id===2 && outbound && missesMarket(village.iso)){
    const late=village.record(out).left??outbound.minutes;
    const t=m-outbound.minutes;
    if(t< -31 || m>=late+40)return here(null,'indoors');
    const path=stopPath(outbound,2);
    if(t>=-31&&m<late+2)return walk(path,clamp((t+31)/33));
    if(m>=late+2&&m<late+7)return here(path.at(-1),'missed','wave');
    if(m>=late+7&&m<late+40)return walk(path.reverse(),(m-late-7)/33);
    return here(null,'indoors');
  }
  if(!outbound && !inbound)return here(null,'indoors');
  // A night worker can return on Saturday morning without setting off again.
  if(!outbound) {
    const at=village.record(back).arrived;
    if(at==null || m<at+.45 || m>=at+32)return here(null,'indoors');
    return walk([door(inbound),...stopPath(inbound,0).reverse()],(m-at-.45)/31.55,'alighting');
  }
  const departure = village.record(outbound.id), arrival = village.record(back);
  const {boardingIndex,alightingIndex}=boardingOrder[id];
  const atStop = outbound.minutes - 10 - (id === 1 ? 9 : id === 0 ? 4 : boardingIndex * 3);
  const towards = atStop - (outbound.dir === 'E' ? 40 : 28);
  const go = departure.arrived == null ? Infinity : departure.arrived + 0.5 + boardingIndex * 1.18;
  const backAt = arrival.arrived == null ? Infinity : arrival.arrived + 0.45 + alightingIndex * 1.1;
  if (m >= towards && m < atStop) return walk(stopPath(outbound,boardingIndex), (m - towards) / (atStop - towards));
  if (m >= atStop && m < go) {
    const onTime = m < outbound.minutes;
    const pair = id === 0 || (id === 1 && m >= outbound.minutes - 14);
    return here(stopPath(outbound,boardingIndex).at(-1), 'waiting', pair && onTime ? 'talk' : 'stand', id === 0 && onTime ? 1 : -1, 0);
  }
  if (m >= go && m < go + 1.55)
    return walk([stopPath(outbound,boardingIndex).at(-1), door(outbound)], (m - go) / 1.55, 'boarding');
  if (inbound && m >= backAt && m < backAt + 32) {
    const way = stopPath(inbound, alightingIndex).reverse();
    if (m < backAt + 1.7) return walk([door(inbound), way[0]], (m - backAt) / 1.7, 'alighting');
    return walk(way, (m - backAt - 1.7) / 30.3, 'alighting');
  }
  const travelling = out < back ? m >= go && m < backAt : m >= go || m < backAt;
  return here(null, travelling ? 'away' : 'indoors');
}

// Pavements, platform ramps and footpaths, kept off the carriageway and
// running lines. The two platforms have separate entrances.
const ramp=[...fromCottage,[-109,166],[-110,57],[-104,35],[-83,35,5]];
const north=[...fromYard,[-101,-117],[-101,-70],[-100,-31],[-85,-31],[-63,-32,5]];
const pub=[[1013,1083],[1017,1060],[1026,1017],[1037,972],[1049,921],[1055,914],[1049,902]].map(groundPoint);
const trail=[...fromCottage,[-100,201],[-96,164],[70,164],[278,164]];
const walks = {
  8:[...fromCottage,[-104,169],[-110,112],[-110,56],[-52,55],[3,68]],
  9:[...fromCottage,[-88,207],[-97,165],[92,164],[310,164],[564,164]],
  10:[...ramp,[51,37,5]],
  11:[...north,[17,-35,5]],
  12:[...north,[-2,-36,5],[27,-36,5]],
  13:[...fromPost(2),...pub],
  14:[pubInside,pubApron,[-263,229]],
  15:[...fromPost(0),...pub.slice(1),[-234,252],[-244,253],pubApron,pubInside],
  16:[[-149,-1540],[-149,-545],...fromHotel.slice().reverse()],
  17:trail,
  18:[...fromPub,[-157,201],[-142,167],[-141,81],[-142,38]],
  19:[...ramp,[-48,35,5]],
  20:[...fromPub,[-153,190],[-141,161],[-141,101]],
  21:[...fromPub,[-153,197],[-141,168],[-141,108]],
  22:[...fromWest,[-381,-72],[-279,-71],[-166,-71]],
  23:[...fromYard,[-105,-124],[-104,-306],...fromHall.slice().reverse()],
  24:[[-1210,164],[900,164]],
  25:[[-1210,162],[612,162]],
  26:[...ramp,[57,38,5]],
  27:[...fromCottage,[-104,163],[-110,57],[-61,68]],
  28:[...north,[43,-35,5]],
  29:[...ramp,[32,36,5]],
  30:[...north,[89,-34,5]],
  31:[...ramp,[-9,35,5]],
};
const marketPaths=[0,1].map(i=>[...fromPost(i),...pub.slice(i?0:1),[-205,241]]);
const returnPaths=new Map();
for(const route of [...Object.values(walks),...marketPaths]){
  const back=route.slice().reverse();
  returnPaths.set(route,back);
  fixedPaths.set(route,measure(route));
  fixedPaths.set(back,measure(back));
}
// First minute, last minute, walk duration, time at destination, animation.
const routines = {
  8: [344, 1020, 33, 160, 'fish'],
  9: [579, 743, 68, 12, 'stand'],
  10: [565, 761, 40, 54, 'photo'],
  11: [580, 679, 32, 30, 'talk'],
  12: [571, 689, 38, 33, 'talk'],
  13: [458, 582, 54, 16, 'wave'],
  16: [330, 781, 53, 344, 'stand'],
  17: [574, 769, 43, 51, 'sit'],
  18: [590, 794, 31, 56, 'stand'],
  19: [532, 901, 31, 79, 'photo'],
  20: [591, 691, 19, 34, 'talk'],
  21: [591, 691, 19, 34, 'wave'],
  22: [554, 827, 54, 11, 'stand'],
  23: [420, 732, 42, 212, 'stand'],
  24: [607, 750, 60, 23, 'stand'],
  25: [504, 595, 41, 9, 'stand'],
  26: [1160, 1750, 42, 55, 'stand'],
  27: [991, 1388, 35, 224, 'fish'],
  28: [404, 505, 32, 37, 'stand'],
  29: [992, 1139, 36, 75, 'stand'],
  30: [203, 395, 40, 112, 'stand'],
  31: [715, 974, 36, 187, 'photo'],
};
const again={28:725,29:235,30:683,31:461,9:493,10:360,16:480,17:246,18:325,19:284,
  20:372,21:372,22:528,23:599,24:449,25:531};
function atInn(id,{iso,minute:m}){
  const staff=id===14,route=walks[id];
  for(const [start,end] of pubSessions(iso)){
    const midnight=lockInMidnight(start,end);
    if(staff){
      // Bring the chalkboard in at eleven, even on New Year's Eve.
      const boardIn=midnight===null?end:midnight-60;
      for(const at of [start,boardIn]){
        if(m>=at-4&&m<at)return walk(route,(m-at+4)/4);
        if(m>=at&&m<at+4)return walk(returnPaths.get(route),(m-at)/4);
      }
      if(midnight!==null&&m>=midnight-4&&m<midnight+5){
        const age=m-midnight;
        if(age< -2)return walk([pubInside,pubApron],(age+4)/2);
        if(age<3)return here(pubApron,'stopped',age<0?'stand':'wave');
        return walk([pubApron,pubInside],(age-3)/2);
      }
      if(m>=end-15&&m<end-10){
        const age=m-end+15;
        return age<1.5?walk([pubInside,pubApron],age/1.5):age<3.5?here(pubApron,'stopped','wave'):
          walk([pubApron,pubInside],(age-3.5)/1.5);
      }
      if(m<start+7||m>=end-20)continue;
      const age=(m-start-7)%44;
      const tables=[pubInside,pubApron,[-264,236],[-283,235]];
      const tripStart=m-age;
      if(tripStart+20>end-20)continue;
      if(midnight!==null&&((tripStart<boardIn+4&&tripStart+20>boardIn-4)||
        (tripStart<midnight+5&&tripStart+20>midnight-4)))continue;
      if(age<8)return walk(tables,age/8);
      if(age<12)return here(tables.at(-1),'stopped','talk');
      if(age<20)return walk(tables.reverse(),(age-12)/8);
    }else{
      // The same regular sets out for a quick one at ten, then walks
      // back to the cottage after last orders, regardless of the date.
      const visits=[[start+12,start+52]];
      if(end-start>=660)visits.push([start+370,start+410]);
      if(midnight!==null)visits.push([midnight-87,end-8]);
      else if(end-start>=166)visits.push([end-48,end-8]);
      for(const [at,leave] of visits){
        if(m<at-33||m>=leave+33)continue;
        if(m<at)return walk(route,(m-at+33)/33);
        if(m<leave&&pubStatus(iso,m).open)return here(null,'indoors');
        return walk(returnPaths.get(route),(m-leave)/33);
      }
    }
  }
  return here(null,'indoors');
}

function routine(id, village, moving) {
  let [start, end, duration, stay, action] = routines[id];
  let m = village.minute;
  if (id === 26 && m < 310) m += 1440;
  const offset = again[id];
  if (offset && m >= start + offset) {
    start += offset;
    end += offset;
  } else if(offset)end=Math.min(end,start+offset);
  if (m < start || m >= end) return here(null, 'indoors');
  const length = duration * 2 + stay;
  // Leave time for the walk back on a shorter final outing.
  const phase = (m - start) % length;
  const available = end - m + phase;
  if (available < 2 * duration) return here(null, 'indoors');
  stay = Math.min(stay, available - 2 * duration);
  const path = action==='fish'?[...walks[id].slice(0,-1),anglerSeat(walks[id].at(-1),village.waterLevel??0)]:walks[id];
  if (phase < duration) return walk(path, phase / duration);
  if (phase >= duration + stay) return walk(returnPaths.get(path)??[...path].reverse(), (phase - stay - duration) / duration);
  if (id === 24 || id === 16 || id === 23) return here(null, 'indoors');
  if (moving && [11, 12, 18, 21].includes(id)) action = 'wave';
  return here(path.at(-1), 'stopped', action, 0, [12, 17, 19, 20, 21].includes(id) ? -1 : 1);
}

function stationTrip(id,village){
  const rail=village.rail;
  const trip=journeys(village.iso,rail.plan?.booked??rail.services).find(t=>t.id===id);
  if(!trip)return here(null,'indoors');
  const m=village.minute;
  const path=train=>train.platform===1?[...ramp,[-30+(id-28)*11,36,5]]:
    [...north,[7+(id-28)*11,-36,5]];
  const start=trip.there.at-33-(id-28)*4;
  if(m<start)return here(null,'indoors');
  const station=path(trip.there);
  if(m<start+26)return walk(station,(m-start)/26);
  const leave=arrival(rail,trip.there,m);
  const out=rail.replacement?.(trip.there);
  if(out&&m>=trip.there.at-5){
    // Leave P2 by its ramp and follow the north footway. Give a second
    // passenger a little room on the kerb and board in turn.
    const path=[station.at(-1),...north.slice(-4).reverse(),[-101,-117],[eastKerb[0]+(id-28)*6,eastKerb[1]]];
    const age=m-trip.there.at+5,board=leave+boardDelay(id);
    if(age<21)return walk(path,age/21);
    if(m<board)return here(path.at(-1),'waiting','stand',0,1);
    if(m<board+.65)return walk([path.at(-1),eastDoor],(m-board)/.65,'boarding');
  }else{
    if(m<leave)return here(station.at(-1),'waiting','stand',0,trip.there.platform===1?-1:1);
    if(m<leave+.8){
      const [u,v,z]=station.at(-1);
      return walk([[u,v,z],[u,Math.sign(v)*25,z]],(m-leave)/.8,'boarding');
    }
  }
  const returnAt=arrival(rail,trip.back,m);
  if(m<returnAt+.12)return here(null,'away');
  if(rail.replacement?.(trip.back)){
    const route=[westDoor,...westWalk.slice().reverse(),...fromCottage.slice().reverse()];
    if(m<returnAt+49)return walk(route,(m-returnAt-.12)/48.88,'alighting');
    return here(null,'indoors');
  }
  const other=path(trip.back).reverse();
  if(m<returnAt+.85){
    const [u,v,z]=other[0];
    return walk([[u,Math.sign(v)*25,z],[u,v,z]],(m-returnAt-.12)/.73,'alighting');
  }
  if(m<returnAt+29)return walk(other,(m-returnAt-.85)/28.15,'alighting');
  return here(null,'indoors');
}
function marketShopper(id,village){
  // Saturdays are market days too. No 36 runs then, so two walk to the car.
  const m=village.minute-id*2;
  if(id<2 && m>=525 && m<754 && weekday(village.iso)===6 && marketDay(village.iso)){
    const path=marketPaths[id];
    if(m>=525&&m<547)return walk(path,(m-525)/22);
    if(m>=547&&m<729)return here(null,'away');
    if(m>=729&&m<754)return {...walk(returnPaths.get(path),(m-729)/25),shopping:true};
  }
  const person=passenger(id,village);
  if(id<3 && person.state==='alighting' && marketDay(village.iso))person.shopping=true;
  return person;
}
export function life(person, village, moving = false) {
  if(person.id>=28&&village.rail?.active){
    const byCar=village.lifts?.person(person.id,walk,here);
    if(byCar)return byCar;
  }
  if(person.id===13&&lastCollection(village.iso)===null)return here(null,'indoors');
  if(person.id===14||person.id===15)return atInn(person.id,village);
  if(person.id<trips.length)return person.id<3?marketShopper(person.id,village):passenger(person.id,village);
  if(person.id>=28 && person.id<=30 && village.rail?.active)return stationTrip(person.id,village);
  return routine(person.id, village, moving);
}

export function outside(village, moving) {
  const list = [];
  for (const person of residents) {
    const state = life(person, village, moving);
    if (state.pose) list.push({ ...state, person });
  }
  return list;
}
