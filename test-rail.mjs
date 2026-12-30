import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRailDay, services, groups, railTime, trainOffset } from './game/rail.mjs';
import { makeRoad } from './game/road-sim.mjs';
import { makeVillage } from './game/village.mjs';

function simulate(seed, storage) {
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const village = makeVillage(storage), road = makeRoad(random, village), rail = makeRailDay(village, storage);
  rail.enable(true, road);
  function step() {
    road.update(0.04, rail.locked);
    rail.tick(road);
    if (rail.gates() > 0) {
      assert.ok(rail.locked && road.status().closing);
      assert.ok(!road.occupied(), 'The gates moved with a vehicle on the crossing');
    }
  }
  function until(check, seconds = 120) {
    for (let i = 0; i < seconds * 25; i++) {
      if (check()) return;
      step();
    }
    assert.fail('Timed out at ' + railTime(village.minute));
  }
  return { village, road, rail, step, until };
}

test('23 December 2026 working timetable includes non-stops and four distinct freight paths', () => {
  const passenger = services.filter(t => !t.optional);
  assert.equal(passenger.filter(t => !t.stops).length, 27);
  assert.deepEqual(passenger.filter(t => t.stops).map(t => [t.id, railTime(t.at), railTime(t.depart)]), [
    ['2O04', '07:48', '07:49'], ['2S05', '08:08½', '08:09½'], ['2O20', '15:54', '15:55'],
    ['2S21', '16:15', '16:16'], ['2O26', '18:57', '18:58'],
  ]);
  assert.deepEqual(services.filter(t => t.optional).map(t => t.id), ['6E13', '4M13', '6E02', '6M07']);
  assert.deepEqual(services.map(t => t.id + '/' + railTime(t.at)), [
    '2O02/06:18', '2S91/06:54½', '6E13/07:22', '2O04/07:48', '2S05/08:08½', '2O06/08:57½',
    '2S07/09:11½', '2O08/09:56½', '2S09/10:11½', '2O10/10:58½', '2S93/11:11½', '2O12/11:58½',
    '2S13/12:11½', '2O14/12:58½', '4M13/13:08½', '2S15/13:11½', '2O16/13:56½', '2S17/14:11½',
    '6E02/14:39', '2O18/14:56½', '2S19/15:11½', '2O20/15:54', '2S21/16:15', '2O22/16:57½',
    '2S23/17:13½', '2O24/18:04½', '2S25/18:19½', '2O26/18:57', '6M07/19:14½', '2S27/19:17½',
    '2O28/19:58½', '2S29/20:11½', '2O30/20:59½', '2S31/21:22', '2O92/21:57½', '2S33/22:12½',
  ]);
  assert.deepEqual(groups.filter(g => g.trains.length > 1).map(g => g.trains.map(t => t.id)),
    [['4M13', '2S15'], ['6M07', '2S27']]);
});

test('Passing trains keep moving in their booked direction while calls brake and stand for a minute', () => {
  for (const t of services) {
    const direction = t.platform === 1 ? -1 : 1;
    const near = direction * trainOffset(t, t.at - 0.25);
    const far = direction * trainOffset(t, t.at - 0.5);
    assert.ok(far < near && near < 0);
    assert.equal(direction * trainOffset(t, t.depart + 0.25), -near);
    if (t.stops) {
      assert.ok(far < 2 * near);
      for (let i = 0; i <= 10; i++) assert.ok(trainOffset(t, t.at + i / 10) === 0);
    } else {
      assert.equal(t.depart, t.at);
      assert.ok(Math.abs(far - 2 * near) <= 1);
    }
  }
});

test('One Wednesday with buses, traffic and incidents protects every movement, including both pairs', () => {
  const { village, road, rail, step } = simulate(702);
  rail.watch('2O02', road);
  const seen = new Set(), stops = new Set();
  let closures = 0, closed = false;
  for (let i = 0; i < 1440 * 25 && village.date === 0 && village.minute < 1439; i++) {
    step();
    if (rail.gates() > 0 && !closed) closures++;
    closed = rail.gates() > 0;
    for (const p of [1, 2]) {
      const frame = rail.animation(p);
      if (!frame || Math.abs(frame.offset) > 280) continue;
      assert.ok(rail.gates() >= 0.999, frame.train.id);
      assert.equal(frame.train.platform, p);
      seen.add(frame.train.id);
      if (frame.stopped) stops.add(frame.train.id);
    }
  }
  assert.deepEqual(seen, new Set(services.map(t => t.id)));
  assert.deepEqual(stops, new Set(services.filter(t => t.stops).map(t => t.id)));
  assert.equal(closures, groups.length);
  assert.equal(rail.info().count, services.length);
  const punctual = services.filter(t => rail.result(t.id) === t.depart).length;
  assert.equal(rail.info().percent, Math.round(1000 * punctual / services.length) / 10);
  assert.ok(!rail.locked);
  rail.skip(road);
  assert.equal(village.date, 1);
  assert.equal(rail.info().next.id, '2O02');
  assert.equal(rail.info().count, 0);
});

test('A manual clearance cannot close the gates on a stranded vehicle', () => {
  const { road, rail, step, until } = simulate(1);
  rail.watch('2O02', road);
  rail.toggle();
  until(() => road.status().blocked);
  assert.ok(rail.clear());
  step();
  assert.ok(road.occupied());
  assert.equal(rail.gates(), 0);
  assert.equal(rail.animation(1), null);
  assert.ok(road.hold(true));
  until(() => rail.result('2O02') != null);
});

test('Holding a manual signal beyond the booked time counts as late only when the train runs', () => {
  const { village, road, rail, until } = simulate(3);
  rail.watch('2O02', road);
  rail.toggle();
  until(() => village.minute > services[0].at + 1);
  assert.equal(rail.info().count, 0);
  assert.equal(rail.gates(), 0);
  assert.ok(rail.clear());
  until(() => rail.result('2O02') != null);
  assert.ok(rail.result('2O02') > services[0].at);
  assert.equal(rail.info().percent, 0);
});

for (const [freight, passenger] of [['4M13', '2S15'], ['6M07', '2S27']]) {
  test('Reloading between ' + freight + ' and ' + passenger + ' never scores the freight twice', () => {
    const data = new Map();
    const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
    const first = simulate(3, storage);
    first.rail.watch(freight, first.road);
    first.until(() => first.rail.result(freight) != null);
    const recorded = first.rail.result(freight);
    first.village.save();
    first.rail.save();
    const { rail, until } = simulate(3, storage);
    until(() => rail.result(passenger) != null);
    assert.equal(rail.result(freight), recorded);
    assert.equal(rail.info().count, 2);
  });
}
