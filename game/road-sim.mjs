import {turnout,beetCampaign,matchTraffic} from './district.mjs';
import {makeReplacements} from './replacements.mjs';
import {makeLifts} from './lifts.mjs';
import {makeDrivers} from './drivers.mjs';
import {makeSchoolRun} from './school-run.mjs';
import {commuterDemand,holidayTraffic} from './holiday-traffic.mjs';
import {makeSwan} from './swan.mjs';
import {makeRounds,passing,lengths as roundLengths} from './rounds.mjs';
import {street} from './street.mjs';
import {flowRate,roadside} from './parish.mjs';
import { makeGateCrew } from './gate-crew.mjs';
// Road time runs independently of the turn clock. Increasing s is always forward
// along a lane, zero at the A1121 crossroads. The rails are 94 units south.
const dirs = ['E', 'W', 'N', 'S'];
const gate = { N: -135, S: 53 };
const patrolQueue = 4, patrolWait = 4; // Vehicles and stationary seconds after the keeper waves.
const stop = { E: -111, W: -111, S: -54, N: -30 };
const reopensAt = (i) => i.end - (i.kind === 'shunt' ? 1.5 : 0);
const lengths = { patrol: 23, shunt: 24, injury: 45, rescue: 62 };
const sizes = { car:20, estate:23, taxi:21, learner:21, pickup:23, van:24, post:24, camper:25,
  tractor:24, bike:14, motorbike:14, lorry:39, beet:49, grain:49, caravan:48, flatbed:32 };
const local = ['car','estate','taxi','motorbike','car','pickup','learner','car','estate','estate','car','car'];
const through = [...local, 'lorry','post','van','caravan','camper','van','flatbed','tractor','lorry','car'];
const speeds = { tractor:35, caravan:51, bike:22, flatbed:58, learner:43, lorry:57, bus:55, camper:54 };
const extra = c => Math.max(0, (c.length-20)/2);
const turning = c => c.kind==='bus' && c.lane!==c.target;
// New arrivals are occasional pairs mixed with longer gaps. Hold back demand
// upstream when a collision has already filled the approach.
function headway(main, random) {
  const paired = random() < 0.2;
  return paired ? 1.6 + random() * 0.9 : main ? 3.7 + random() * 3 : 5.4 + random() * 4;
}
function damage(kind, roll) {
  if (kind === 'rescue') return roll < 0.6 ? 'fire' : roll < 0.9 ? 'smoke' : null;
  if (kind === 'injury') return roll < 0.15 ? 'fire' : roll < 0.54 ? 'smoke' : null;
  return roll < 0.1 ? 'smoke' : null;
}
const names = {
  patrol: 'Traffic police',
  shunt: 'Minor shunt',
  injury: 'Injury collision',
  rescue: 'Trapped occupants',
};
function message(i) {
  if (!i || i.age < 0) return null;
  const { kind, age: a, calledAt, end } = i;
  const left = end - a;
  let stage;
  const fire = i.effect === 'fire';
  if (kind === 'patrol')
    stage =
      a < 5
        ? 'Patrol en route · ' + Math.ceil(5 - a) + 's'
        : a < 6
          ? 'Officer taking position'
          : a < 15
            ? 'Waving bridge traffic through'
            : a < 20
              ? 'Releasing the A1121'
              : 'Patrol leaving';
  else if (kind === 'shunt')
    stage =
      left < 1.5
        ? 'Road reopening'
        : left < 7
          ? 'Moving cars off the road'
          : calledAt == null
            ? 'Junction blocked · No injuries'
            : a - calledAt < 5
              ? 'Patrol en route · ' + Math.ceil(5 - a + calledAt) + 's'
              : 'Police directing drivers to safety';
  else {
    const major = kind === 'rescue';
    if (fire && a < 6)
      stage = major ? '3 patrols · 2 fire engines · 2 ambulances' : '2 patrols · 1 fire engine · 1 ambulance';
    else if (fire && a < 15) stage = a < 11 ? 'Police securing the junction' : 'Fire brigade arriving';
    else if (fire && a < 22) stage = a < 18 ? 'Fire crew preparing the hose' : 'Fire crew tackling the blaze';
    else if (fire && a < 27)
      stage = major ? 'Fire out · Rescue in progress' : 'Fire out · Paramedics treating casualties';
    else if (a < 6)
      stage = major ? '3 patrols · 2 fire engines · 2 ambulances' : '2 patrols · 1 ambulance en route';
    else if (a < 11) stage = 'Police securing the junction';
    else if (left < 5) stage = 'Police reopening the road';
    else if (left < 14) stage = 'Recovery in progress';
    else if (left < 19) stage = 'Police recording evidence';
    else if (left < 24) stage = 'Ambulance leaving the scene';
    else if (major) stage = a < 17 ? 'Fire crews arriving' : 'Fire crews freeing occupants';
    else stage = 'Paramedics treating casualties';
  }
  return { title: fire && a >= 1 && a < 22 ? 'Vehicle fire' : names[kind], stage, kind };
}
// One second of road movement advances the village by one minute. Give a
// new road three quiet minutes of play and a cleared junction at least eight.
// A random wait averaging another 16 minutes lets whole days pass quietly.
// Use road time, so skipping to a train never queues up missed incidents.
export function crashDelay(roll, first) {
  return 60 * ((first ? 3 : 8) - 16 * Math.log1p(-roll));
}
export function makeRoad(random = Math.random, village, collisionDelay = crashDelay) {
  const lanes = { E: [], W: [], N: [], S: [] };
  const parish=street(village,lanes);
  const swan=makeSwan(village,lanes);
  const rounds=makeRounds(village,lanes);
  const touring=holidayTraffic(village,lanes.W,sizes);
  const school=makeSchoolRun(village,lanes);
  const replacements=makeReplacements(village,lanes);
  const lifts=makeLifts(village,lanes);
  const drivers=makeDrivers(village,lanes);
  // Use survey proportions on the surveyed road only. A different incidental
  // car mix must not change the sequence of accident rolls.
  function spacing(d){
    const scale=village&&main(d)?flowRate(d,village.minute).scale:1;
    const demand=village?commuterDemand(village.iso,village.minute):1;
    return headway(main(d),random)/(scale*demand*(village?turnout(village.iso,village.minute,d):1));
  }
  const gap = () => random() * 2.4 + 4.6;
  let elapsed = 0,
    nextCrash = collisionDelay(random(), true),
    cooldown = 0,
    incident,
    setup,
    held = false;
  let stalledCar, stalledTime = 0,
    flow = 'A',
    changeAt = gap(),
    closing = false;
  // Alan can already be out waving traffic through when Keith joins him.
  const keeper = { requested: false, progress: 0, atRoad: 0, pace: 1, fatigue: 0 };
  const waitingForWave = () => keeper.requested && keeper.atRoad <= 0.19 && !cordon();
  let stoppedCar = null;
  function walkKeeper(dt) {
    const out=keeper.requested || closing;
    if(!out && keeper.linger && crew.keith.progress>.56 && keeper.progress===1) {
      keeper.quiet=true;
      return;
    }
    if(!closing)keeper.quiet=false;
    if (!out && keeper.progress === 0) {
      // Recover in the box, on the same clock as the cars. A full rest takes 20s.
      keeper.fatigue = Math.max(0, keeper.fatigue - dt / 20);
      return;
    }
    const stride = dt * keeper.pace;
    keeper.progress = Math.max(0, Math.min(1, keeper.progress + (out ? stride : -stride) / 1.65));
    keeper.atRoad = keeper.progress === 1 ? keeper.atRoad + stride : 0;
    if (!waitingForWave()) stoppedCar = null;
  }
  // Vehicle variety never draws additional random numbers from incident logic.
  let serial = 0;
  function car(s, speed, d) {
    const colour = Math.floor(random() * 5);
    const pool = main(d) ? through : local;
    serial++;
    const base = village&&main(d)?roadside(d,village.minute,serial,colour,parish.cropLoad()):
      pool[(serial * 7 + colour * 3) % pool.length];
    const crop=main(d)&&village&&beetCampaign(village.iso,village.minute)&&serial%6===1&&['lorry','flatbed'].includes(base);
    const kind=crop?'beet':passing(base,village,serial);
    const supporter=village&&matchTraffic(village.iso,village.minute,d)&&['car','estate'].includes(kind)&&serial%3!==0;
    const hired=kind==='uber'||(kind==='taxi'&&serial%2===0);
    return { s, speed, colour, kind, hired, supporter, length:roundLengths[kind]??sizes[kind] };
  }
  const main = (d) => d === 'E' || d === 'W';
  const delays = {};
  for (const d of dirs) {
    const start = main(d)
      ? d === 'E'
        ? [156, -112, -366 - random() * 145]
        : [56, -200 - random() * 110, -470 - random() * 175]
      : d === 'N'
        ? [-38, -155 - random() * 143]
        : [-38, -106];
    lanes[d].push(...start.map((s) => car(s, main(d) ? 70 : 0, d)));
    const speed = main(d) ? 72 : 54;
    let s = start.at(-1);
    while ((s -= speed * spacing(d)) > -1050) lanes[d].push(car(s, speed, d));
    delays[d] = random() * spacing(d);
  }
  // A restored morning commute needs to know where the other cars are.
  const crew=makeGateCrew(keeper,village,lanes);
  // Include the entire entry throat right up to the line used by halt().
  // At the far side the rear bumper clears the swing before the junction stop.
  const nearRail = (d, c) => c.s > gate[d] && c.s < gate[d] + 78;
  const occupied = () => ['N', 'S'].some((d) => lanes[d].some((c) => nearRail(d, c)));
  const cordon = () =>
    !!incident?.assisted && incident.kind !== 'patrol' && incident.age < reopensAt(incident);
  const readyToClose = () => !occupied() && !waitingForWave();
  const stranded = (c) => nearRail('N', c) && c.s > -86 && c.speed < 12;
  const blocked = () => !held && !closing && !cordon() && lanes.N.some(stranded);
  // A hold makes blocked() false before the tracks are actually clear.
  // Count only a continuous standstill after the keeper's first wave.
  function trackClearance(dt) {
    let car;
    if (held && keeper.requested && !waitingForWave() && !cordon()) {
      car = lanes.N.find(c => nearRail('N', c) && c.speed < 1)
        ?? lanes.S.find(c => nearRail('S', c) && c.speed < 1);
    }
    stalledTime = car && car === stalledCar ? stalledTime + dt : 0;
    stalledCar = car;
  }
  function queued(d) {
    let count=0;
    for(const c of lanes[d])if(c.s<0 && c.speed<14)count++;
    return count;
  }
  function status() {
    const n = queued('N'),
      s = queued('S');
    const attending =
      !!incident && incident.age >= 0 && (incident.kind !== 'shunt' || incident.calledAt != null);
    const canCall = held && stalledTime >= patrolWait && n + s >= patrolQueue && (incident
      ? incident.kind === 'shunt' &&
        incident.calledAt == null &&
        incident.age >= 0 &&
        incident.age < incident.end - 10
      : !setup && elapsed >= cooldown);
    const onScene =
      attending &&
      incident.age >=
        (incident.kind === 'patrol' ? 5 : incident.kind === 'shunt' ? incident.calledAt + 5 : 6);
    return {
      held,
      alanTired: (waitingForWave() || (closing && keeper.progress<1)) && keeper.pace < 0.9,
      gatePhase:crew.phase,
      onScene,
      cordon: cordon(),
      closing,
      occupied: occupied(),
      blocked: blocked(),
      n,
      s,
      canCall,
      attending,
      report: message(incident),
    };
  }
  function callPolice() {
    if (!status().canCall) return false;
    if (incident) {
      incident.calledAt = incident.age;
      incident.end = Math.min(incident.end, incident.calledAt + 15);
    } else {
      incident = { kind: 'patrol', calledAt: 0, age: 0, end: lengths.patrol };
    }
    return true;
  }
  function hold(force = false) {
    if (closing || (!force && (blocked() || cordon()))) return false;
    if (incident) incident.autoHeld = false;
    stoppedCar = force && blocked() ? lanes.N.find(stranded) : null;
    held = force || !held;
    stalledTime = 0;
    if (held && !keeper.requested) {
      // Fix the pace for the whole trip. Count only successful new call-outs.
      keeper.pace = 1 / (1 + keeper.fatigue);
      keeper.fatigue = Math.min(1, keeper.fatigue + 0.35);
      keeper.atRoad = 0;
    }
    keeper.requested = held;
    return true;
  }
  function release() {
    crew.reset();
    stalledTime = 0;
    held = false;
    keeper.requested = false;
    stoppedCar = null;
    closing = false;
  }
  // Reserve the junction for two existing vehicles. Drain traffic ahead of them
  // before committing their paths, so other cars never get drawn into the impact.
  function prepare() {
    const roll = random();
    // A second minor bump is plausible. Never escalate one for variety.
    setup = roll < 0.75 ? 'shunt' : roll < 0.95 ? 'injury' : 'rescue';
  }
  function approach() {
    const shunt = setup === 'shunt';
    const [east, second] = lanes.E.filter((c) => c.s < 0);
    const south = lanes.S.find((c) => c.s < 0);
    if(!shunt&&(south?.lift||south?.school||south?.collect||south?.delivery)){
      setup='shunt';
      return;
    }
    if(east?.kind==='bus'||(shunt&&second?.kind==='bus'))return;
    if (
      !east ||
      east.s < stop.E - extra(east) - 1 ||
      (shunt ? !second || second.s < stop.E - 34 - 2*extra(east) - extra(second) : !south || south.s < stop.S - 1)
    )
      return;
    if (
      dirs.some((d) =>
        lanes[d].some((c) => c.s > (d === 'S' ? -30 : stop[d] - (main(d)?extra(c):0)) + 0.01 && c.s < (d === 'S' ? 40 : 32+extra(c))),
      )
    )
      return;
    const other = shunt ? second : south;
    lanes.E.splice(lanes.E.indexOf(east), 1);
    const list = shunt ? lanes.E : lanes.S;
    list.splice(list.indexOf(other), 1);
    const effect = damage(setup, random());
    incident = {
      kind: setup,
      effect,
      age: -2.45,
      calledAt: null,
      end: lengths[setup] + (setup === 'injury' && effect === 'fire' ? 10 : 0),
      from: [east.s, other.s],
      vehicles: [east, other],
      separation: shunt ? Math.max(0,(east.length+other.length)/2-21) : Math.max(0,other.length/2-10),
      colours: [east.colour, other.colour],
    };
    setup = null;
  }
  function manage(dt) {
    if (incident) {
      const i = incident;
      i.age += dt;
      const assistAt = i.kind === 'shunt' ? (i.calledAt ?? Infinity) + 6 : i.kind === 'patrol' ? 5 : 7;
      if (!i.assisted && i.age >= assistAt) {
        i.assisted = true;
        if (i.kind === 'patrol' && !closing && !held) {
          held = true;
          i.autoHeld = true;
        }
      }
      if (i.age >= i.end) {
        if (i.autoHeld) held = false;
        if (i.kind !== 'patrol') nextCrash = elapsed + collisionDelay(random(), false);
        if (i.kind !== 'shunt' || i.calledAt !== null) cooldown = elapsed + 13;
        incident = null;
        flow = 'B';
        changeAt = elapsed + 4.5;
      }
    } else if (!setup && !swan.blocking && !drivers.approaching && !replacements.approaching && elapsed >= nextCrash && !village?.buses().some(c=>c.s<60)) prepare();
    // Jumping dates while two cars are being selected can insert a patrol
    // ahead of them. Release this approach before selecting a fresh pair.
    if(setup&&drivers.approaching)setup=null;
    if (setup) approach();
    if (elapsed >= changeAt) {
      flow = flow === 'A' ? 'B' : 'A';
      changeAt = elapsed + (flow === 'A' ? gap() : 2.4 + random() * 1.8);
    }
  }
  function step(dt) {
    elapsed += dt;
    village?.tick(dt);
    parish.update(dt);
    swan.update(dt,incident || setup);
    rounds.update(dt);
    const reserveWest=touring();
    school.update();
    replacements.update(setup);
    lifts.update();
    drivers.update(dt,setup,swan.blocking);
    const schoolHold=school.holdNorth;
    manage(dt);
    walkKeeper(dt);
    // The patrol first drains the queue, then meters in a fresh platoon
    // while keeping cross traffic stopped. A train request takes priority.
    const guiding = incident?.kind === 'patrol' && incident.age >= 5 && incident.age < 15;
    if (guiding && incident.autoHeld && incident.age > 9) {
      held = false;
      incident.autoHeld = false;
    }
    const protecting = held || closing || cordon();
    const directing = incident?.kind === 'patrol' && incident.age >= 5 && incident.age < 20;
    const closed = !!incident && incident.kind !== 'patrol' && incident.age < reopensAt(incident);
    const priority = directing ? (incident.age < 15 ? 'B' : 'A') : flow;
    // Right of way transfers only when both lanes of the other road are clear.
    const line = (d,c) => -30 - (main(d) || turning(c) ? extra(c) : 0);
    const committed = (dirs) => dirs.some((d) => lanes[d].some((c) => c.s > line(d,c) && c.s < -line(d,c)));
    const onA = committed(['E', 'W']),
      onB = committed(['N', 'S']);
    // Take gaps between groups of cars instead of waiting at an empty crossroads.
    const approaching = (sides, limit) => sides.some((d) => lanes[d].some((c) => c.s <= -30 && c.s > -limit));
    const gapOnMain = !approaching(['E', 'W'], 125);
    const wantsB = priority === 'B' || (!directing && gapOnMain);
    const offered=drivers.offer(!setup&&!incident&&!swan.blocking&&!wantsB);
    const giveWay = !setup && (offered || (wantsB && (directing || approaching(['N', 'S'], 100))));
    const goA = !onB && !giveWay;
    const goB = !onA && giveWay;
    // The B5X uses two different arms. It takes a gap after any committed
    // vehicles, then hands over to the receiving lane once its tail clears.
    const turn = village?.buses().find(b=>turning(b) && b.s > -110 &&
      !lanes[b.lane].some(other=>other.s>b.s && other.s<60));
    const canTurn = turn && !closed && !directing && !dirs.some(d=>
      lanes[d].some(c=>c!==turn && c.s>line(d,c) && c.s<(d===turn.target?106:-line(d,c))));
    const holdN=parish.blocked('N'),holdS=parish.blocked('S');
    for (const d of dirs) {
      let ahead = Infinity, overhang = 0;
      const list = lanes[d], isMain=main(d), swanBlocking=swan.blocking, worksActive=!isMain&&parish.signal!=='off';
      for (const c of list) {
        const s = c.s;
        const pitch = d === 'N' && s > gate.N ? (protecting ? 25 : ahead <= -29 ? 42 : 29) : 29;
        const allowance=isMain||c.kind==='bus'||c.collect||c.delivery||c.school||c.lift ? extra(c) : 0;
        let limit = ahead - pitch - overhang - allowance;
        const halt = (at) => {
          if (s <= at) limit = Math.min(limit, at);
        };
        if(swanBlocking && isMain)halt(swan.stop[d]-extra(c));
        if(swanBlocking && d==='E' && limit < -line(d,c))halt(line(d,c));
        if(c.collect||c.delivery||c.lift||c.kind==='replacement')halt(c.haltAt);
        if(d==='S')halt(lifts.limit(c,d));
        if(isMain)halt(drivers.limit(c,d));
        halt(crew.limit(c,d));
        if(d==='N'&&schoolHold!=null)halt(schoolHold);
        if(!isMain)halt(school.limit(c,d));
        if(d==='N' && holdN)halt(374-extra(c));
        if(d==='S' && holdS)halt(-556-extra(c));
        // Drivers keep clear of a shunt until an officer takes charge.
        // Alan can stop new arrivals, but cannot wave cars into the crash site.
        if(d==='N' && closed && incident.kind==='shunt' && !incident.assisted)halt(-38);
        if (closed || setup) halt(stop[d] - (isMain ? extra(c) : 0));
        if (c.kind==='bus' && !c.left) halt(c.haltAt);
        if (turning(c)) {
          if (c!==turn || !canTurn) halt(line(d,c));
        } else if (isMain) {
          if (!goA || closed || turn) halt(line(d,c));
        } else {
          // Only two cars fit between the south approach line and the A1121.
          // Impatient drivers creep across behind the first one. A keeper's hold
          // stops the next car and brings both noses right up to the junction.
          if (d === 'N' && (protecting || ahead < -38 || (guiding && ahead < 0))) halt(gate.N);
          if (d === 'S' && protecting) halt(gate.S);
          if (!goB || closed || turn || (d === 'S' && ahead < 83))
            halt(d === 'N' && !protecting && s <= -38 ? -38 : -30);
        }
        const works=worksActive&&Math.abs(s)>345&&Math.abs(s)<590;
        const target = c.collect?18:works?39:c.cruise??(turning(c) && Math.abs(s)<45 ? 26 : Math.min(speeds[c.kind]??72,isMain?72:54));
        // The driver already stranded between the gates responds to his
        // first wave. Other moving vehicles continue to clear normally.
        const room = c === stoppedCar ? 0 : Math.max(0, limit - c.s);
        const speed = Math.min(target, c.speed + dt * 57, Math.sqrt((c.impatient?365:190) * room));
        const delta = Math.min(room, speed * dt);
        c.s += delta;
        c.speed = delta / dt;
        ahead = c.s;
        overhang = allowance;
      }
      while (list.length && list[0].s > 1250) list.shift();
      delays[d] -= dt;
      if (
        !(d==='W'&&reserveWest) && delays[d] <= 0 &&
        (list.at(-1)?.s ?? 0) > -1000 &&
        list.filter((c) => c.s < 0).length < (isMain ? 7 : 6)
      ) {
        list.push(car(-1100, isMain ? 70 : 50, d));
        delays[d] = spacing(d);
      }
    }
    if (turn && turn.s>=45) {
      lanes[turn.lane].splice(lanes[turn.lane].indexOf(turn),1);
      turn.lane=turn.target;
      lanes[turn.lane].push(turn);
      lanes[turn.lane].sort((a,b)=>b.s-a.s);
    }
    trackClearance(dt);
  }
  function update(dt, stopTraffic = false) {
    if(stopTraffic && !closing && !keeper.requested) keeper.pace=1/(1+keeper.fatigue);
    closing = stopTraffic;
    if(!dt){
      touring();school.update();replacements.update(setup);lifts.update();drivers.update(0,setup,swan.blocking);
      // A Diary jump may render before the next simulation step.
      crew.update(0,closing,readyToClose());
    }
    while (dt > 1e-7) {
      const h = Math.min(0.04, dt);
      step(h);
      crew.update(h,closing,readyToClose());
      dt -= h;
    }
  }
  const api = {
    lanes,parish,swan,rounds,school,lifts,drivers,replacements,
    get preparing() { return !!setup; },
    keeper,
    crew,
    update,
    occupied,
    readyToClose,
    status,
    callPolice,
    hold,
    release,
    get incident() {
      return incident;
    },
    get time() {
      return elapsed;
    },
  };
  village?.bind(api);
  return api;
}
