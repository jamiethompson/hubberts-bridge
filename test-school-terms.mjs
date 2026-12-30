import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay} from './game/dates.mjs';
import {schoolDay,schoolTermKnown,nextSchoolDay} from './game/school-terms.mjs';

test('School runs follow all six 2026/27 terms including the midweek starts',()=>{
  for(const [first,last,next] of [
    ['2026-09-03','2026-10-23','2026-11-02'],
    ['2026-11-02','2026-12-18','2027-01-05'],
    ['2027-01-05','2027-02-12','2027-02-22'],
    ['2027-02-22','2027-03-25','2027-04-14'],
    ['2027-04-14','2027-05-28','2027-06-07'],
    ['2027-06-07','2027-07-21','2027-09-06']
  ]){
    assert.equal(nextSchoolDay(first),first);
    assert.equal(schoolDay(first),true);
    assert.equal(schoolDay(last),true);
    assert.equal(nextSchoolDay(calendarDay(last,1)),next);
    for(let d=calendarDay(last,1);d<next;d=calendarDay(d,1)){
      assert.equal(schoolTermKnown(d),true,d);
      assert.equal(schoolDay(d),false,d);
    }
  }
});

test('Weekends and published bank holidays inside a term suspend the school run',()=>{
  for(const [day,next] of [
    ['2022-09-19','2022-09-20'], // State funeral
    ['2023-05-08','2023-05-09'], // Coronation
    ['2027-05-01','2027-05-04'], // Saturday ahead of early May bank holiday
    ['2027-05-02','2027-05-04'],
    ['2027-05-03','2027-05-04'],
    ['2027-01-09','2027-01-11'],
    ['2028-10-30','2028-10-31']
  ]){
    assert.equal(schoolDay(day),false,day);
    assert.equal(nextSchoolDay(day),next,day);
  }
  assert.equal(schoolDay('2028-02-29'),true);
});

test('Unknown years stay distinct from published breaks and invalid dates are ignored',()=>{
  assert.equal(schoolTermKnown('2024-09-03'),true);
  assert.equal(schoolDay('2024-09-03'),false);
  assert.equal(nextSchoolDay('2024-07-20'),'2024-09-04');
  assert.equal(nextSchoolDay('2024-10-19'),'2024-10-29');
  assert.equal(schoolDay('2025-01-22'),true);
  assert.equal(nextSchoolDay('2025-05-24'),'2025-06-03');
  assert.equal(nextSchoolDay('2025-07-23'),'2025-09-04');
  assert.equal(nextSchoolDay('2025-10-24'),'2025-11-03');
  assert.equal(nextSchoolDay('2029-07-20'),'2029-07-20');
  assert.equal(nextSchoolDay('2029-07-21'),null);
  for(const d of ['2020-10-01','2029-09-07','2027-02-29','not-a-date']){
    assert.equal(schoolTermKnown(d),false,d);
    assert.equal(schoolDay(d),false,d);
  }
  assert.equal(nextSchoolDay('2027-02-29'),null);
});
