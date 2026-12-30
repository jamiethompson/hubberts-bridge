import {hotelDoor} from './hotel-path.mjs';
import {yardFence} from './verges.mjs';
import {drawDriverCar,driverActors} from './drivers-art.mjs';
import {liftPose} from './lifts.mjs';
import {schoolPose,seesTrain} from './school-run.mjs';
import {loadHolidays,refreshHolidays} from './holidays.mjs';
import {atEntrance} from './doors.mjs';
import {pubDoor,pubOpenness,pubPatron} from './pub.mjs';
import {drawVenueVisitor} from './venues.mjs';
import {drawRounds,parkingPose} from './delivery-art.mjs';
import {makeListener} from './under-breath.mjs';
import {drawStreet} from './street-art.mjs';
import {taper} from './street.mjs';
import {loadWorks} from './parish.mjs';
import {shiftStorage} from './shift-storage.mjs';
import {makeSchedules} from './schedules.mjs';
import {londonDate} from './dates.mjs';
import { drawCrew, drawHomeward } from './keeper-art.mjs';
import { makeRoad } from './road-sim.mjs';
import { drawIncident } from './incident-art.mjs';
import { position } from './geometry.mjs';
import { roadCurve } from './road.mjs';
import {drawReplacement} from './replacement-art.mjs';
import { drawLocalVehicle } from './local-vehicles.mjs';
import { drawBus, drawBusFlag } from './local-bus.mjs';
import { drawLocal } from './local-people.mjs';
import { makeVillage, stops } from './village.mjs';
import { outside } from './residents.mjs';
import { makeRailDay } from './rail.mjs';

// Distance along the B1192 is measured from the level crossing. Both lanes
// follow the same centre line, with a perpendicular offset around the bend.
const path = [[-126, -1200, -1200]];
for (const [u, v] of roadCurve) {
  const [a, b, s] = path.at(-1);
  path.push([u, v, s + Math.hypot(u - a, v - b)]);
}
const colours = [
  ['#f9f4db', '#d8dac9', '#a19f92'],
  ['#f67652', '#bb3c32', '#862536'],
  ['#7195bf', '#496693', '#2b455e'],
  ['#596973', '#425260', '#29303b'],
  ['#efb354', '#d88238', '#a94a2c'],
];
function follow(distance, dir) {
  let i = 1;
  while (i < path.length - 1 && path[i][2] < distance) i++;
  const [a, b, t] = path[i - 1],
    [x, y, s] = path[i];
  const du = (x - a) / (s - t),
    dv = (y - b) / (s - t);
  return [a + du * (distance - t) + dv * 9 * dir, b + dv * (distance - t) - du * 9 * dir, du * dir, dv * dir];
}

// Rasterise the cars from their local axes so they turn with the road.
function paint(ctx, [u, v, du, dv], colour, light, braking = false, hazards = false) {
  const [x, y] = position(u, v);
  const transform = ctx.getTransform();
  if (
    x + transform.e < -35 ||
    x + transform.e > ctx.canvas.width + 35 ||
    y + transform.f < -35 ||
    y + transform.f > ctx.canvas.height + 35
  )
    return;
  const ux = du + dv,
    uy = (dv - du) * 0.5,
    vx = dv - du,
    vy = -(du + dv) * 0.5;
  const at = (a, b, z) => [Math.round(x + a * ux + b * vx), Math.round(y + a * uy + b * vy - z)];
  const [roof, side, shade] = colours[colour].map((value) => {
    if (light > 0.96) return value;
    const rgb = parseInt(value.slice(1), 16);
    const channels = [16, 8, 0].map((k, i) =>
      Math.round(
        ((rgb >>> k) & 255) * ([0.46, 0.53, 0.71][i] * (1 - light) + light) + [2, 6, 14][i] * (1 - light),
      ),
    );
    return 'rgb(' + channels.join(',') + ')';
  });
  function span(a, b, c, d, z, colour, h = 1) {
    const [sx, sy] = at(a, b, z),
      [ex, ey] = at(c, d, z);
    const n = Math.max(Math.abs(ex - sx), Math.abs(ey - sy), 1);
    ctx.fillStyle = colour;
    for (let i = 0; i <= n; i++)
      ctx.fillRect(sx + Math.round(((ex - sx) * i) / n), sy + Math.round(((ey - sy) * i) / n), 1, h);
  }
  function plane(a, b, w, z, col) {
    const corners = [at(a, -w, z), at(b, -w, z), at(b, w, z), at(a, w, z)];
    const rows = corners.map((c) => c[1]);
    ctx.fillStyle = col;
    for (let y = Math.min(...rows); y <= Math.max(...rows); y++) {
      let lo = Infinity,
        hi = -Infinity;
      for (let j = 0; j < 4; j++) {
        const [x1, y1] = corners[j],
          [x2, y2] = corners[(j + 1) % 4];
        if (y < Math.min(y1, y2) || y > Math.max(y1, y2)) continue;
        const x = y1 === y2 ? x1 : Math.round(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
      if (hi >= lo) ctx.fillRect(lo, y, hi - lo + 1, 1);
    }
  }
  const near = vy < 0 ? -1 : 1,
    end = uy < 0 ? -1 : 1;
  const edge = near * 4;
  plane(-11, 11, 5, 0, '#13182739');
  span(-10, edge, 10, edge, 5, shade, 5);
  span(end * 10, -4, end * 10, 4, 5, side, 5);
  plane(-10, 10, 4, 5, side);
  span(-6, edge, 6, edge, 8, '#263d53', 3);
  span(0, edge, 0, edge, 8, shade, 3);
  for (let j = 0; j < 3; j++)
    span(end * (6 + j), -4, end * (6 + j), 4, 8 - j, j === 0 ? '#74939e' : '#314659');
  plane(-6, 6, 4, 9, roof);
  span(-6, -edge, 6, -edge, 9, '#ffffff80');
  for (const a of [-6, 6]) {
    const [wx, wy] = at(a, edge, 1);
    ctx.fillStyle = '#171d29';
    ctx.fillRect(wx - 2, wy - 2, 4, 4);
    ctx.fillStyle = '#b4baae';
    ctx.fillRect(wx - 1, wy - 1, 2, 2);
  }
  for (const k of [-1, 1]) {
    const [a, b] = at(10 * end, k * 3, 4);
    ctx.fillStyle = hazards ? '#ffb526' : end === 1 ? '#fff7b3' : braking ? '#ff4334' : '#ac302f';
    ctx.fillRect(a - 1, b, 2, 2);
  }
  if (braking || hazards) {
    for (const k of [-1, 1]) {
      const [a, b] = at(-10, k * 3, 4);
      ctx.fillStyle = hazards ? '#ffba36' : '#ff3c31';
      ctx.fillRect(a - 1, b, 2, 2);
      ctx.fillStyle = hazards ? '#ffb52636' : '#ff302339';
      ctx.fillRect(a - 2, b - 1, 4, 4);
    }
  }
  if (light < 0.55) {
    const [a, b] = at(16, 0, 0);
    const beam = ctx.createRadialGradient(a, b, 0, a, b, 12);
    beam.addColorStop(0, '#fff3ae60');
    beam.addColorStop(1, '#fff1b000');
    ctx.fillStyle = beam;
    ctx.fillRect(a - 12, b - 12, 24, 24);
  }
}
export function vehiclePose(dir,c) {
  if(c.driverPose)return c.driverPose;
  const sign = dir==='E' || dir==='S' ? 1 : -1;
  if (c.kind==='bus' && c.target!==dir && c.s > -35) {
    const north=c.target==='N';
    const t=Math.min(1,(c.s+35)/70), a=1-t;
    const len=Math.hypot(t,a);
    if (t===1) return north?[-135,-94-c.s,0,-1]:[-126+c.s,-103,1,0];
    return north?[-135+44*a*a,-85-44*t*t,-a/len,-t/len]:
      [-117+26*t*t,-103-26*a*a,t/len,a/len];
  }
  // Show the extra stretch beyond the Langrick works and the west yard.
  // Preserve all simulation distances, including incident and queue timing.
  const along=sign*c.s;
  const mapDistance=along+Math.min(0,along+650)*.86;
  if(c.staffLift)return [-126+mapDistance,-85+c.edge,-1,c.turnOut];
  if(c.lift)return liftPose(follow(mapDistance-94,sign),c);
  if(c.school)return schoolPose(follow(mapDistance-94,sign),c);
  if(c.delivery)return parkingPose(follow(mapDistance-94,sign),c);
  return dir==='E'||dir==='W' ? [-126+mapDistance,-94-sign*9,sign,0] : follow(mapDistance-94,sign);
}
export function makeTraffic(notify,random=Math.random) {
  let storage;
  try { storage=globalThis.localStorage; } catch {}
  loadWorks(storage);
  loadHolidays(storage);
  const schedules=makeSchedules(storage);
  const shift=shiftStorage(storage,()=>{village.save();rail.save();});
  const village=makeVillage(shift,londonDate(),schedules.buses);
  const rail=makeRailDay(village,shift,schedules.trains,schedules.info);
  village.fence=yardFence(storage);
  const listen=makeListener(village);
  let road = makeRoad(random,village),
    people = [],
    last,
    reduced = false,
    sent = '';
  function publish() {
    const status = road.status();
    const key = JSON.stringify(status);
    if (key !== sent) {
      sent = key;
      notify(status);
    }
  }
  function update(timestamp, stop, still, moving, light=1) {
    reduced = still;
    const dt = last == null ? 0 : Math.min(1, Math.max(0, (timestamp - last) / 1000));
    last = timestamp;
    if (rail.active) {
      let remaining=dt;
      do {
        const step=Math.min(remaining,0.04);
        road.update(step,rail.locked);
        rail.tick(road);
        remaining-=step;
      } while (remaining>1e-7);
    } else {
      road.update(dt, !!stop);
      rail.tick(road);
    }
    if(schedules.changed && !stop && rail.updateFeed(road))schedules.applied();
    const shuttle=road.school.car;
    if(shuttle)shuttle.wave=!reduced&&seesTrain(shuttle,rail)?1+Math.floor(road.time*5)%2:0;
    village.fence.observe(village,road.incident);
    listen(road,rail,light);
    people=outside(village,moving || rail.gates()===1);
    publish();
  }
  function draw(ctx, light, front) {
    drawStreet(ctx,road,village,light,front,road.time,reduced,vehiclePose);
    const cars = [];
    if(front)road.lifts.populate(cars);
    if(!front)drawHomeward(ctx,road.crew,light,reduced);
    if (!front) for (const stop of Object.values(stops)) cars.push({pose:stop.at,flag:true});
    for(const walker of people) if ((walker.pose[1]>0)===front) cars.push(walker);
    for (const [dir, lane] of Object.entries(road.lanes)) {
      const main = dir === 'E' || dir === 'W';
      const sign = dir === 'E' || dir === 'S' ? 1 : -1;
      for (const c of lane) {
        const d = c.s * sign - 94;
        if ((!main && d >= -17) !== front) continue;
        const pose = vehiclePose(dir,c);
        if(dir==='S'&&!c.collect&&road.parish.signal!=='off')pose[0]-=18*taper(c.s);
        cars.push({ pose, car:c, colour: c.colour, braking: c.speed < 12 });
      }
    }
    const i = road.incident;
    if (i && i.age < 0 && !front) {
      const t = 1 + i.age / 2.45;
      const shunt = i.kind === 'shunt';
      const east = i.from[0] + (8 - i.from[0]) * t * t;
      const other = i.from[1] + ((shunt ? -13 : -24) - i.separation - i.from[1]) * t * t;
      cars.push({ pose: [-126 + east, -103, 1, 0], colour: i.colours[0],car:i.vehicles[0] });
      cars.push({
        pose: shunt ? [-126 + other, -103, 1, 0] : [-117, other - 94, 0, 1],
        colour: i.colours[1],
        car:i.vehicles[1],
      });
    }
    if(!front)driverActors(cars,road.drivers);
    cars.sort((a, b) => a.pose[1] - a.pose[0] - b.pose[1] + b.pose[0]);
    for (const { pose, colour, braking, car, person, action, flag, shopping } of cars) {
      if(flag) {drawBusFlag(ctx,...pose,light);continue;}
      if (person?.style==='bike') drawLocalVehicle(ctx,pose,light,road.time,
        {kind:'bike',colour:person.id===24?2:1,length:14,speed:action==='walk'?20:0},reduced);
      else if(person){
        const point=position(pose[0],pose[1],pose[4]);
        const args=[ctx,pose,light,road.time,person,action,reduced,shopping];
        atEntrance(ctx,point,light,()=>{
          if(Math.abs(pose[0]+246)<9&&Math.abs(pose[1]-225)<14){
            pubDoor(ctx,light,pubOpenness(pose));
            pubPatron(...args);
          }else if(Math.abs(pose[1]+376)<1&&Math.abs(pose[0]+74)<=14){
            drawVenueVisitor(...args,'hall');
          }else if(Math.abs(pose[1]-hotelDoor.at[1])<1&&Math.abs(pose[0]-hotelDoor.at[0])<=16){
            drawVenueVisitor(...args,'hotel');
          }else drawLocal(...args);
        });
      }
      else if(car?.driverScene&&drawDriverCar(ctx,pose,light,road.time,car,reduced,paint))continue;
      else if (car.kind==='replacement') drawReplacement(ctx,pose,light,road.time,car,reduced);
      else if (car.kind==='bus') drawBus(ctx,pose,light,road.time,car,reduced);
      else if (car.kind!=='car') drawLocalVehicle(ctx,pose,light,road.time,car,reduced);
      else paint(ctx,pose,colour,light,braking);
      if(car?.supporter){
        // Amber and black scarf trapped in a raised window.
        const [x,y]=position(pose[0]-pose[2]*6,pose[1]+4,6);
        const flutter=reduced||car.speed<1?0:Math.floor(road.time*7)%2;
        for(let j=0;j<8;j++){
          ctx.fillStyle=j%4<2?(light>.5?'#ffbd23':'#bb781e'):'#202331';
          ctx.fillRect(x-Math.round(j*pose[2]*.72),y+Math.floor(j*pose[2]*.35)+flutter*(j>4),1,3);
        }
      }
    }
    if(front)drawRounds(ctx,road,village,light,road.time,reduced,vehiclePose);
    else road.swan.draw(ctx,light,road.time,reduced);
    if (i && i.age >= 0 && !front) drawIncident(ctx,i,light,road.time,reduced,
      (context,pose,colour,l,braking,hazards,index)=>{
        const car=i.vehicles[index];
        if(car.kind==='car') paint(context,pose,colour,l,braking,hazards);
        else drawLocalVehicle(context,pose,l,road.time,{...car,speed:0,hazards},reduced);
      });
  }
  // A deliberate change of day gets a new road and duty crew. The
  // village retains its timetable, saved scores and persistent scenery.
  // Same-day journeys and ordinary midnight keep traffic in progress.
  function afterJump(previous,seek=false){
    if(village.iso!==previous){
      road=makeRoad(random,village);
      people=[];
      last=undefined;
      village.tick(0);
    }
    if(seek)rail.tick(road);
    road.parish.update(0);
    road.rounds.update(0);
    road.update(0,rail.active?rail.locked:road.status().closing);
    publish();
  }
  return {
    village,
    rail,
    schedules,
    async syncHolidays(force=false){
      const changed=await refreshHolidays(force);
      if(changed){
        village.refreshBuses();
        road.rounds.refreshPost();
      }
      return changed;
    },
    refreshWorks(){road.parish.refreshWorks();},
    chooseDate(date){
      const previous=village.iso;
      rail.chooseDate(date,road);
      afterJump(previous);
    },
    jump(date,minute){
      const previous=village.iso;
      if(previous!==date)rail.chooseDate(date,road);
      village.seek(minute);
      afterJump(previous,true);
    },
    useRail(on){rail.enable(on,road);},
    watchTrain(id){rail.watch(id,road);},
    nextTrain(){
      const previous=village.iso;
      rail.skip(road);
      if(previous!==village.iso)afterJump(previous);
    },
    get school(){return road.school;},
    get people(){return people;},
    readyToClose: () => road.readyToClose(),
    get crew(){return road.crew;},
    drawKeepers(ctx, light, front) {
      drawCrew(ctx, road.crew, light, reduced, front);
    },
    update,
    draw,
    status: () => road.status(),
    hold(force) {
      const ok = road.hold(force);
      publish();
      return ok;
    },
    call() {
      const ok = road.callPolice();
      publish();
      return ok;
    },
    release() {
      road.release();
      publish();
    },
    reset() {
      road = makeRoad(random,village);
      last = undefined;
      publish();
    },
    pause() {
      last = undefined;
    },
  };
}
