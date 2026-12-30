import test from 'node:test';
import assert from 'node:assert/strict';
import {bindMapClicks,mapZoom} from './game/map-zoom.mjs';
import {diaryItems} from './game/diary.mjs';
import {makeSchedules} from './game/schedules.mjs';
import {makeClub} from './game/golf-club.mjs';
import {parkPlaces} from './game/park.mjs';

test('Double-clicks zoom once without selecting the map feature underneath',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const canvas=new EventTarget();
  canvas.ownerDocument=new EventTarget();
  const actions=[];
  let moved=false,target='bus';
  bindMapClicks(canvas,()=>!moved,()=>{
    const selected=target;
    return ()=>actions.push(selected);
  },()=>actions.push('zoom'));
  const fire=(type,detail=1,pointerType='mouse')=>canvas.dispatchEvent(
    Object.assign(new Event(type),{button:0,detail,pointerType}));
  fire('click');
  target='walker';
  t.mock.timers.tick(500);
  assert.deepEqual(actions,['bus']);
  fire('click');
  t.mock.timers.tick(100);
  fire('click',2);
  fire('dblclick',2);
  t.mock.timers.tick(500);
  assert.deepEqual(actions,['bus','zoom']);
  fire('click');
  canvas.ownerDocument.dispatchEvent(new Event('pointerdown'));
  moved=true;
  fire('click');
  fire('dblclick',2);
  t.mock.timers.tick(500);
  assert.deepEqual(actions,['bus','zoom']);
  moved=false;
  fire('click',1,'touch');
  assert.deepEqual(actions,['bus','zoom','walker']);
});

test('Normal and double use whole device pixels, including odd and fractional map sizes',()=>{
  for(const [w,h] of [[320,194],[393,312.4],[411,362],[817,154],[1363,605.65],[3840,1980]]){
    for(const dpr of [1,1.25,1.5,2,2.625,2.75,3]){
      const normal=mapZoom(w,h,dpr,1),double=mapZoom(w,h,dpr,2);
      assert.equal(normal.zoom,1);
      assert.equal(double.zoom,2);
      assert.equal(double.scale,2*normal.scale);
      for(const {scale,cols,rows} of [normal,double]){
        const pixel=scale*dpr;
        assert.ok(pixel>=1&&Math.abs(pixel-Math.round(pixel))<1e-8);
        assert.ok(cols*scale>=w-1e-8&&cols*scale<w+scale+1e-8);
        assert.ok(rows*scale>=h-1e-8&&rows*scale<h+scale+1e-8);
      }
    }
  }
});

test('The view of Keith’s walk fits the lay-by and signal box on a narrow phone',()=>{
  const items=diaryItems({iso:'2026-12-23',minute:604},makeSchedules());
  for(const kind of ['keith-in','keith-out']){
    const {at}=items.find(item=>item.kind===kind);
    const phone=mapZoom(375,385,2,...at.slice(3));
    assert.equal(phone.zoom,1);
    assert.ok(phone.cols>=340);
    assert.equal(mapZoom(980,370,1,...at.slice(3)).zoom,2);
    assert.equal(mapZoom(980,370,2,...at.slice(3)).zoom,1);
  }
});

test('All diary and park cameras request normal or double. A shallow view falls back to normal',()=>{
  const club=makeClub(null,()=>{}),schedules=makeSchedules(null);
  for(const [,,target] of parkPlaces)assert.ok([1,2].includes(target[3]));
  for(const iso of ['2026-12-25','2027-01-23','2027-07-02']){
    const v={iso,minute:613};
    const diary=diaryItems(v,schedules,false,club.moments(v,{kind:'clear'}));
    for(const item of diary)assert.ok([1,2].includes(item.at[3]),item.title);
  }
  assert.equal(mapZoom(390,330,3,2,246).zoom,1);
  assert.equal(mapZoom(390,330,3,2,142).zoom,2);
  assert.equal(mapZoom(390,330,3,7).zoom,1);
});
