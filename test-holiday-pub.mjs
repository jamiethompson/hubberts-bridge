import test from 'node:test';
import assert from 'node:assert/strict';
import {drawPub,holidayLunch,pubStatus} from './game/pub.mjs';

const summer='2027-08-30',sun={kind:'clear',temperature:18},rain={kind:'rain',intensity:.5};
const guests=new Set(['rgb(217,72,81)','rgb(65,137,179)','rgb(210,149,53)']);
function draw(iso,minute,weather=sun,reduced=true,t=1){
  const marks=[];
  const ctx={globalAlpha:1,canvas:{width:2048,height:1344},getTransform:()=>({e:0,f:0}),
    fillRect(x,y,w,h){marks.push([this.fillStyle,x,y,w,h]);}};
  drawPub(ctx,{iso,minute},1,t,reduced,weather);
  return marks;
}
const heads=marks=>new Set(marks.map(m=>m[0]).filter(c=>guests.has(c))).size;
const tables=marks=>marks.filter(([c])=>c==='#c3884e').length;
const plate=marks=>marks.some(([c,x])=>c==='#fff9df'&&x===994);

test('March Easter and summer lunches fit ordinary pub hours and have their own table in fine weather',()=>{
  for(const d of ['2026-08-31','2027-03-26','2027-03-29','2027-05-31',summer]){
    const start=holidayLunch(d);
    assert.ok(start>=753&&start<=758);
    const full=draw(d,start+12);
    assert.equal(heads(full),3);
    assert.equal(tables(full),2);
    assert.ok(plate(full));
    assert.deepEqual(pubStatus(d,719),{open:false,food:false});
    assert.deepEqual(pubStatus(d,840),{open:true,food:false});
    assert.deepEqual(pubStatus(d,870),{open:false,food:false});
    assert.equal(draw(d,870).length,0);
  }
  for(const d of ['2027-08-02','2027-08-31','2026-12-28','2027-01-01']){
    assert.equal(holidayLunch(d),null);
    assert.equal(tables(draw(d,766)),1);
    assert.equal(heads(draw(d,766)),0);
  }
});

test('Customers walk from their cottage, enter under the canopy and later retrace the same way home',()=>{
  const start=holidayLunch(summer);
  const open=marks=>marks.some(([c,x,y])=>c==='#fac36c'&&x>=999&&x<=1006&&y>896);
  const cottage=marks=>marks.some(([c])=>c==='#735537');
  for(const weather of [sun,rain]){
    const at=m=>draw(summer,m,weather);
    assert.equal(heads(at(start-33)),0);
    assert.ok(cottage(at(start-32)));
    assert.equal(heads(at(start-11)),3);
    assert.ok(open(at(start-9)));
    assert.equal(heads(at(start-3)),0);
    assert.equal(heads(at(823)),0);
    assert.ok(open(at(825)));
    assert.equal(heads(at(835)),3);
    assert.ok(cottage(at(852)));
    assert.equal(heads(at(853)),0);
  }
});

test('In bad weather only the regular table remains. Rain droplets respect reduced motion',()=>{
  const start=holidayLunch(summer);
  for(const weather of [rain,{kind:'snow'},{kind:'cloud',temperature:4},{kind:'clear',wind:28}]){
    const marks=draw(summer,start+12,weather);
    assert.equal(heads(marks),0);
    assert.equal(tables(marks),1);
    assert.ok(!plate(marks));
  }
  const droplets=marks=>marks.some(([c])=>c==='#a4c8dc');
  assert.ok(droplets(draw(summer,start-11,rain,false)));
  assert.ok(!droplets(draw(summer,start-11,rain,true)));
  assert.ok(!droplets(draw(summer,start-11,sun,false)));
  assert.deepEqual(draw(summer,start-11,rain,true,11),draw(summer,start-11,rain,true,53));
});
