import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay} from './game/dates.mjs';
import {nextDog,dogDay,dogActors,drawLooseDog} from './game/loose-dog.mjs';

test('An outing is occasional, reproducible, and found from any ordinary Diary visit',()=>{
  for(let n=0;n<365;n++){
    const iso=calendarDay('2027-01-01',n);
    const next=nextDog(iso);
    assert.ok(next.iso>=iso&&next.iso<=calendarDay(iso,27));
    assert.deepEqual(next,dogDay(next.iso));
    assert.ok(next.minute>=590&&next.minute+64<915);
  }
  assert.equal(nextDog('bad date'),null);
  assert.equal(dogDay('2026-02-30'),null);
});

test('The dog gets away, three helpers converge and everyone returns to the same door',()=>{
  const starts=[],last=[];
  let furthest=0;
  for(let n=0;n<=1600;n++){
    const t=n/25;
    const actors=dogActors(t);
    for(const a of actors){
      const {id,x,y,rise}=a;
      assert.ok(x>=262&&x<=427&&y>=647&&y<=737);
      assert.ok(rise>=0&&rise<=1);
      if(!starts[id]){starts[id]=a;assert.ok(rise<.1);}
      if(last[id])assert.ok(Math.hypot(x-last[id].x,y-last[id].y)<1);
      last[id]=a;
      for(const b of actors){
        if(id===0&&b.id===4)furthest=Math.max(furthest,Math.hypot(x-b.x,y-b.y));
        if(b.id<=id||id===0&&b.id===4)continue;
        assert.ok(Math.abs(x-b.x)>=7||Math.abs(y-b.y)>=9,'No actors overlap at '+t);
      }
    }
  }
  assert.equal(starts.length,5);
  for(const first of starts){
    const end=last[first.id];
    assert.ok(Math.hypot(first.x-end.x,first.y-end.y)<1);
    assert.ok(end.rise<.1);
  }
  assert.ok(furthest>42);
  assert.equal(dogActors(20).length,5);
  const caught=dogActors(45);
  assert.equal(caught[0].action,'sit');
  assert.equal(caught[4].action,'sit');
  assert.equal(dogActors(64).length,0);
});

test('An off-camera meadow costs no draw calls. The same sprites remain legible in reduced motion',()=>{
  const visit=nextDog('2026-12-25'),v={iso:visit.iso,minute:visit.minute+20};
  let count=0;
  const ctx={
    canvas:{width:210,height:170},getTransform:()=>({e:-700,f:-500}),
    fillRect(...args){assert.ok(args.every(Number.isFinite));count++;}
  };
  drawLooseDog(ctx,v,1,0,false);
  assert.equal(count,0);
  ctx.getTransform=()=>({e:-246,f:-619});
  drawLooseDog(ctx,v,.3,0,true);
  assert.ok(count>100);
});
