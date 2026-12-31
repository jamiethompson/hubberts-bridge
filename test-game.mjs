// Run with node --test test-game.mjs. Does not need a browser or live weather.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advance,
  atPlatform,
  boardTime,
  CLEAR_ROAD,
  needsCrossing,
  score,
  shifts,
  startShift,
} from './game/game.mjs';
import { makeRoad, crashDelay } from './game/road-sim.mjs';

function play(actions, shift = 0) {
  return actions.reduce((s, p) => advance(s, p), startShift(shift, '23:57'));
}
test('The score uses actual dispatch times, includes the deadline and does not end play on a delay', () => {
  assert.equal(score(play([])).percent, null);
  const due = play([CLEAR_ROAD, 1]);
  assert.equal(score(due).percent, 100);
  assert.equal(boardTime(due.start, due.minute), '00:00');
  const delayed = play([2, 1]);
  assert.equal(delayed.outcome, 'playing');
  assert.equal(score(delayed).percent, 50);
  assert.equal(score(play([2, 1, 2])).percent, 66.7);
  const end = play([2, CLEAR_ROAD, 1, 2, 1, 1]);
  assert.equal(end.outcome, 'complete');
  assert.equal(score(end).percent, 80);
  assert.equal(score(end).onTime, 4);
  assert.equal(score(end).departures[1].delay, 2);
  assert.equal(advance(end, 0), end);
  const allLate = play([...Array(14).fill(0), 1, 2, 1, 2, 1]);
  assert.equal(allLate.outcome, 'complete');
  assert.equal(score(allLate).percent, 0);
});
test('All timetables still allow a perfect score', () => {
  function solve(s) {
    if (score(s).departures.some((d) => d.delay)) return false;
    if (s.outcome === 'complete') return score(s).percent === 100;
    const choices = [1, 2].filter((p) => atPlatform(s, p));
    return (choices.length ? choices : [0]).some((p) => solve(advance(s, p)));
  }
  for (let i = 0; i < shifts.length; i++) assert.ok(solve(play([], i)), shifts[i].name);
});
test('Crossing is required by P1 departures or new P2 arrivals only', () => {
  const start = play([]),
    east = play([2]);
  assert.equal(needsCrossing(start, east, 2), false);
  assert.equal(needsCrossing(start, play([1]), 1), true);
  for (const action of [0, CLEAR_ROAD])
    assert.equal(needsCrossing(east, advance(east, action), action), true);
  assert.equal(needsCrossing(start, advance(start, 0), 0), false);
  assert.equal(needsCrossing(play([1]), play([1, 2]), 2), true);
});
function reachQueue(r) {
  for (let step = 0; step < 120; step++) {
    const s = r.status();
    if (s.blocked && s.n > 0 && s.s > 0) return;
    r.update(0.1);
  }
  assert.fail('The opening traffic wave should produce a manageable queue');
}
test('Ordinary queues and a blockage Alan clears unaided never need a patrol', () => {
  const r = makeRoad(() => 0.5);
  reachQueue(r);
  assert.ok(r.status().occupied);
  assert.equal(r.callPolice(), false);
  assert.ok(r.hold(true));
  for (let tick = 0; tick < 650; tick++) {
    r.update(.1);
    assert.equal(r.status().canCall, false);
  }
  assert.equal(r.occupied(), false);
  assert.ok(r.status().n + r.status().s >= 6);
});

function reachShunt() {
  const r = makeRoad(() => .2, undefined, () => 15);
  for (let i=0; i<380 && !r.status().report; i++) r.update(.1);
  assert.equal(r.status().report.kind,'shunt');
  assert.equal(r.callPolice(),false);
  assert.ok(r.status().blocked);
  return r;
}

test('A stalled pair without a substantial queue does not warrant police', () => {
  const r = reachShunt();
  r.lanes.N.splice(r.lanes.N.findIndex(car => car.s <= -135));
  r.lanes.S.length = 0;
  r.hold(true);
  r.update(8);
  assert.ok(r.occupied());
  assert.equal(r.status().n,2);
  assert.equal(r.callPolice(),false);
});

test('A shunt only warrants a call if a car stays stuck after Alan waves', () => {
  const r = reachShunt();
  r.keeper.fatigue=1;
  r.hold(true);
  r.update(6);
  assert.ok(r.occupied());
  assert.equal(r.callPolice(),false,'walking time must not count towards the stall');
  r.update(3);
  assert.ok(r.status().canCall);
  assert.ok(r.callPolice());
  assert.equal(r.callPolice(),false);
  r.update(7);
  assert.ok(r.status().onScene);
  assert.equal(r.occupied(),false);
});

test('Movement and a fresh clearance attempt each reset the police wait', () => {
  const r = reachShunt();
  r.hold(true);
  r.update(5);
  const car=r.lanes.N.find(c=>c.s > -135 && c.s < -57);
  assert.ok(car);
  car.s -= 6;
  r.update(2);
  assert.equal(r.status().canCall,false);
  r.update(3);
  assert.ok(r.status().canCall);
  r.release();
  assert.equal(r.status().canCall,false);
  r.hold(true);
  r.update(1);
  assert.equal(r.status().canCall,false);
});
test('Preventive and paid holds both protect the tracks', () => {
  for (const paid of [true, false]) {
    const r = makeRoad(() => 0.5);
    if (paid) reachQueue(r);
    assert.equal(r.status().blocked, paid);
    const driver = r.lanes.N.find((c) => c.s > -86 && c.s < -57);
    assert.ok(r.hold(paid));
    const at = driver?.s;
    r.update(0.9);
    assert.ok(r.keeper.progress > 0 && r.keeper.progress < 1);
    if (paid) assert.equal(driver.s, at);
    r.update(2);
    assert.ok(r.keeper.atRoad > 0);
    if (paid) assert.ok(driver.s > at);

    assert.equal(r.status().occupied, false);
    for (let j = 0; j < 100; j++) {
      r.update(0.1, true);
      assert.equal(r.occupied(), false);
    }
    r.release();
    assert.equal(r.status().held, false);
    r.update(0.7);
    assert.ok(r.keeper.progress > 0 && r.keeper.progress < 1);
    r.update(1.1);
    assert.equal(r.keeper.progress, 0);
  }
});
test('Crash spacing allows quiet days and averages a village day between clearances and the next attempt', () => {
  assert.equal(crashDelay(0,true),180);
  assert.equal(crashDelay(0,false),480);
  // Sample the distribution evenly, with no dependence on a lucky seed.
  let total=0,quiet=0;
  for(let i=0;i<1000;i++){
    const roll=(i+.5)/1000;
    const gap=crashDelay(roll,false);
    assert.ok(gap>=480);
    total+=gap;
    if(crashDelay(roll,true)>1440)quiet++;
  }
  assert.ok(Math.abs(total/1000-1440)<1);
  assert.ok(quiet>240&&quiet<310);
});
test('A quiet start and a recovery period still apply at the earliest possible rolls', () => {
  const r=makeRoad(()=>0);
  for(const wait of [180,480]) {
    r.update(wait-1);
    assert.equal(r.preparing,false);
    assert.ok(!r.incident);
    for(let i=0;i<60&&!r.status().report;i++)r.update(1);
    assert.equal(r.status().report?.kind,'shunt');
    r.update(r.incident.end-r.incident.age+.05);
    assert.equal(r.incident,null);
  }
});
test('Serious incidents bring help and keep traffic held until recovery', () => {
  for (const [chance, kind] of [
    [0.82, 'injury'],
    [0.97, 'rescue'],
  ]) {
    const r = makeRoad(() => chance, undefined, () => 15);
    for (let i = 0; i < 380 && !r.status().report; i++) r.update(0.1);
    assert.equal(r.status().report?.kind, kind);
    assert.equal(r.callPolice(), false);
    r.update(9);
    assert.ok(r.status().cordon && !r.occupied());
    r.update(3, true);
    r.release();
    r.update(1);
    assert.equal(r.status().cordon, true);
    assert.equal(r.occupied(), false);
    r.update(r.incident.end - r.incident.age + 1);
    assert.equal(r.status().report, null);
    assert.equal(r.status().cordon, false);
  }
});
test('Every vehicle clears before closure. No car enters during a train movement', () => {
  for (let seed = 1; seed <= 8; seed++) {
    let state = seed;
    const rng = () => ((state = Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
    const r = makeRoad(rng);
    for (let j = 0; j < 50; j++) {
      r.update(1 + 6 * rng());
      if (r.status().canCall && rng() < 0.5) r.callPolice();
      if (r.status().blocked) r.hold(true);
      // Include the slowest wave (3.7s) plus time for the stranded car to exit.
      for (let tick = 0; tick < 100 && !r.readyToClose(); tick++) r.update(0.05, true);
      assert.ok(r.readyToClose());
      for (let tick = 0; tick < 57; tick++) {
        r.update(0.05, true);
        assert.equal(r.occupied(), false);
      }
      r.release();
    }
  }
});
test('Lighter traffic leaves gaps between queues and does not grow indefinitely', () => {
  let state = 18713;
  const rng = () => ((state = Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  let clear = 0,
    both = 0,
    samples = 0,
    total = 0,
    peak = 0;
  const road = makeRoad(rng);
  for (let t = 0; t < 3600; t++) {
    road.update(0.2);
    const { n, s, occupied } = road.status();
    peak = Math.max(n + s, peak);
    if (road.incident) continue;
    samples++;
    total += n + s;
    if (n > 0 && s > 0) both++;
    if (!occupied) clear++;
  }
  assert.ok(peak <= 12);
  assert.ok(total / samples < 5);
  assert.ok(clear > samples / 5);
  assert.ok(both > 0);
});
test('Smoke, fires and undamaged engines vary. A fire brings crews and ends before recovery', () => {
  let seed = 849;
  const rng = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  // Exercise many types of damage without waiting dozens of village days.
  const r = makeRoad(rng, undefined, () => 22),
    seen = new Set();
  for (let i = 0; i < 80; i++) {
    for (let tick = 0; tick < 90 && !r.status().report; tick++) r.update(1);
    const active = r.incident;
    assert.ok(active);
    seen.add(active.effect);
    if (active.effect === 'fire') {
      assert.ok(['rescue', 'injury'].includes(active.kind));
      assert.ok(r.status().attending);
      r.update(2);
      assert.equal(r.status().report.title, 'Vehicle fire');
      assert.match(r.status().report.stage, /fire engine/);
      r.update(19 - active.age);
      assert.match(r.status().report.stage, /blaze/);
      r.update(4);
      assert.match(r.status().report.stage, /Fire out/);
    }
    r.update(active.end - active.age + 0.1);
    assert.equal(r.status().report, null);
  }
  assert.deepEqual(seen, new Set(['fire', 'smoke', null]));
});

test('Alan slows down on repeated calls and recovers back in the box', () => {
  const r = makeRoad(() => 0.5);
  for (const lane of Object.values(r.lanes)) lane.length = 0;
  function trip() {
    assert.ok(r.hold(true));
    let ticks = 0;
    while (r.keeper.atRoad <= 0.19 && ticks < 100) {
      r.update(0.04);
      ticks++;
    }
    assert.equal(r.keeper.progress, 1);
    assert.ok(r.keeper.atRoad > 0.19);
    const fatigue = r.keeper.fatigue;
    r.release();
    assert.equal(r.keeper.fatigue, fatigue);
    for (let i = 0; i < 90 && r.keeper.progress > 0; i++) r.update(0.04);
    assert.equal(r.keeper.progress, 0);
    return ticks;
  }
  const first = trip();
  const second = trip();
  assert.ok(second > first * 1.25);
  const tired = r.keeper.fatigue;
  r.update(5);
  assert.ok(r.keeper.fatigue > 0 && r.keeper.fatigue < tired);
  r.update(16);
  assert.equal(r.keeper.fatigue, 0);
  assert.equal(trip(), first);
});

test('Rapid summons cannot slow Alan below half speed or let the gate shut before his wave', () => {
  const r = makeRoad(() => 0.5);
  reachQueue(r);
  for (let i = 0; i < 12; i++) {
    assert.ok(r.hold(true));
    r.release();
  }
  assert.ok(r.hold(true));
  assert.equal(r.status().alanTired, true);
  assert.equal(r.keeper.pace, 0.5);
  r.update(3.5, true);
  assert.equal(r.readyToClose(), false);
  assert.equal(r.occupied(), true);
  r.update(1.5, true);
  assert.equal(r.readyToClose(), true);
  assert.equal(r.status().alanTired, false);
  assert.equal(r.occupied(), false);
});
