import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay} from './game/dates.mjs';
import {weekday} from './game/parish.mjs';
import {venueDay,drawVenues} from './game/venues.mjs';

test('Hall meetings follow the parish calendar, with projections kept distinct',()=>{
  for(const iso of ['2027-01-18','2027-03-15']){
    const {hall}=venueDay(iso);
    assert.equal(hall.kind,'council');
    assert.equal(hall.start,1140);
    assert.equal(hall.listed,true);
  }
  assert.equal(venueDay('2026-12-25').hall,null);
  assert.equal(venueDay('2020-02-16').hall.kind,'models');
  assert.equal(venueDay('2023-07-14').hall.kind,'craft');
  assert.equal(venueDay('2027-02-21').hall.listed,false);
  const types=new Set();
  let meetings=0;
  for(let i=0;i<365;i++){
    const iso=calendarDay('2027-01-01',i),{hall}=venueDay(iso);
    if(!hall)continue;
    types.add(hall.kind);
    if(hall.kind==='council'){meetings++;assert.equal(weekday(iso),1);}
  }
  assert.equal(meetings,6);
  assert.deepEqual(types,new Set(['models','council','food','party','craft','dance']));
});

test('Wedding bookings recur on date replay, usually on a Saturday, at most one per weekend',()=>{
  let total=0,saturday=0,gap=100;
  for(let i=0;i<365*5;i++){
    const iso=calendarDay('2026-01-01',i);
    const {wedding}=venueDay(iso);
    gap++;
    if(!wedding)continue;
    assert.ok(gap>=5);
    assert.ok([0,5,6].includes(weekday(iso)));
    gap=0;
    total++;
    if(weekday(iso)===6)saturday++;
    assert.deepEqual(wedding,venueDay(iso).wedding);
  }
  assert.ok(total>=40&&total<=125);
  assert.ok(saturday>total*.65&&saturday<total);
});

class Canvas {
  constructor(width,height){this.width=width;this.height=height;}
  getContext(){return {
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(){}
  };}
}
function render(iso,minute,t=0,reduced=false){
  const ops=[];
  const ctx={
    canvas:new Canvas(2048,1344),globalAlpha:1,getTransform:()=>({e:0,f:0}),
    drawImage:(sprite,x,y)=>ops.push(['sprite',x,y]),save(){},restore(){},
    fillRect(x,y,w,h){ops.push([this.fillStyle,x,y,w,h]);},
    createRadialGradient:()=>({addColorStop(){}})
  };
  drawVenues(ctx,{iso,minute},1,t,reduced);
  assert.ok(ops.every(op=>op.slice(1).every(Number.isFinite)));
  return ops;
}
test('Venue scenes are exterior-only, support seeking and respect reduced motion',()=>{
  const iso='2027-01-23',date=venueDay(iso);
  assert.deepEqual(render(iso,90),[]);
  const minute=date.wedding.start+12;
  const wedding=render(iso,minute,0,true);
  assert.ok(wedding.length>500);
  assert.notDeepEqual(wedding,render(iso,minute+50,0,true));
  const hall=render('2027-02-21',670);
  assert.ok(hall.length>35);
  assert.deepEqual(wedding,render(iso,minute,321,true));
  assert.deepEqual(render('2026-12-25',minute),[]);
});
