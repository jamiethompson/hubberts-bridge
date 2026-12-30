import test from 'node:test';
import assert from 'node:assert/strict';
import {pubSessions,pubStatus,drawPub,pubInside,pubApron,pubEntrance,pubPatron,pubOpenness} from './game/pub.mjs';
import {pubTrip,drawNavigation} from './game/navigation.mjs';
import {life,residents} from './game/residents.mjs';
import {calendarDay} from './game/dates.mjs';

test('Wheatsheaf normal hours distinguish the weekday break, Saturday and Sunday meals',()=>{
  for(let day=0;day<7;day++){
    const iso=calendarDay('2027-01-04',day);
    for(const m of [0,719,720,839,840,869,870,910,1019,1020,1259,1260,1379,1380,1439]){
      const open=m>=720&&m<1380&&(day>=5||m<870||m>=1020);
      const food=m>=720&&(day===6?m<870:m<840||(m>=1020&&m<1260));
      assert.deepEqual(pubStatus(iso,m),{open,food},iso+' '+m);
    }
  }
});
test('The fictional lock-in spans one continuous session and leaves normal kitchen hours intact',()=>{
  for(let year=2025;year<=2036;year++){
    const eve=year+'-12-31',day=(year+1)+'-01-01';
    const normalEve=calendarDay(eve,-7),normalDay=calendarDay(day,7);
    const late=pubSessions(eve).at(-1);
    assert.deepEqual(late,[pubSessions(normalEve).at(-1)[0],1440+217]);
    assert.deepEqual(pubSessions(day)[0],late.map(m=>m-1440));
    assert.deepEqual(pubSessions(day).slice(1),pubSessions(normalDay));
    for(const m of [719,720,839,840,869,870,1019,1020,1259,1260,1379]){
      assert.deepEqual(pubStatus(eve,m),pubStatus(normalEve,m));
      assert.deepEqual(pubStatus(day,m),pubStatus(normalDay,m));
    }
    for(const [iso,m] of [[eve,1380],[eve,1439],[day,0],[day,216.9]]){
      assert.deepEqual(pubStatus(iso,m),{open:true,food:false});
    }
    assert.deepEqual(pubStatus(day,217),{open:false,food:false});
  }
});

test('The chalkboard goes in at eleven, the regulars toast midnight and last orders follow at 03:22',()=>{
  const eve='2026-12-31',day='2027-01-01';
  function marks(iso,minute){
    const pixels=[];
    const ctx={canvas:{width:2048,height:1344},getTransform:()=>({e:0,f:0}),globalAlpha:1,
      fillRect(x,y,w,h){pixels.push([this.fillStyle,x,y,w,h]);}};
    drawPub(ctx,{iso,minute},0,0,true);
    return pixels;
  }
  const board=([colour])=>colour==='#8f552f';
  const glasses=([colour])=>colour==='#fff2cf';
  assert.ok(marks(eve,1379).some(board));
  assert.ok(!marks(eve,1380).some(board));
  assert.deepEqual(marks(eve,1440),marks(day,0));
  assert.equal(marks(day,0).filter(glasses).length,4);
  assert.equal(marks(day,19).filter(glasses).length,0);
  assert.ok(marks(day,216).length>0);
  assert.equal(marks(day,217).length,0);
  const staff=minute=>life(residents[14],{iso:day,minute});
  assert.deepEqual(staff(0),life(residents[14],{iso:eve,minute:1440}));
  assert.deepEqual(staff(0).pose.slice(0,2),pubApron);
  assert.equal(staff(0).action,'wave');
  assert.equal(staff(202).action,'walk');
  assert.equal(staff(204).action,'wave');
  assert.equal(life(residents[15],{iso:day,minute:208}).pose,null);
  assert.deepEqual(life(residents[15],{iso:day,minute:209}).pose.slice(0,2),pubInside);
});

test('Narrowboat visitors reach the pub while open and return before departure',()=>{
  const iso='2027-01-05';
  for(const direction of [-1,1]){
    const travel=direction>0?36.5:28.8;
    for(const arrive of [600,710,780,901]){
      const trip=pubTrip(iso,arrive,1350,direction);
      assert.ok(trip.begin>=arrive+3&&trip.end<=1344);
      assert.ok(pubStatus(iso,trip.begin+travel).open);
      assert.ok(pubStatus(iso,trip.end-travel).open);
    }
    assert.equal(pubTrip(iso,880,988,direction),null);
  }
});
test('The pub sign and customers respond to closing, while staff still lock up',()=>{
  const iso='2027-01-06',v={iso,minute:742};
  let marks=0;
  const ctx={canvas:{width:2048,height:1344},getTransform:()=>({e:0,f:0}),globalAlpha:1,fillRect(){marks++;}};
  drawPub(ctx,v,1,0,true);
  assert.ok(marks>0);
  marks=0;
  v.minute=870;
  drawPub(ctx,v,1,0,true);
  assert.equal(marks,0);
  assert.equal(life(residents[14],v).action,'walk');
  v.minute=948;
  for(const id of [14,15])assert.equal(life(residents[id],v).pose,null);
  v.minute=484;
  assert.equal(life(residents[13],v).action,'walk');
  assert.equal(life(residents[13],{...v,iso:'2027-01-10'}).pose,null);
});

test('The canopy and frame progressively hide visitors in both directions',()=>{
  const guest={id:172,coat:'#498c8c'};
  for(const dir of [-1,1]){
    const marks=[pubInside,pubEntrance,pubApron].map(point=>{
      let pixels=0;
      const ctx={fillRect(x,y,w,h){pixels+=w*h;}};
      pubPatron(ctx,[...point,0,dir],1,0,guest,'walk',true,true);
      return pixels;
    });
    assert.equal(marks[0],0);
    assert.ok(marks[1]>0&&marks[1]<marks[2]);
    assert.deepEqual([pubInside,pubEntrance,pubApron].map(pubOpenness),[0,1,0]);
  }
});

test('The narrowboat couple use the painted Wheatsheaf door on the way in and out',()=>{
  const ctx={canvas:{width:160,height:140},getTransform:()=>({e:-924,f:-827}),save(){},restore(){},
    fillRect(x,y,w,h){if(x===999&&y===905&&h===4)this.open=true;}};
  // Sunday afternoon trip after mooring at 12:50.
  const open=minute=>{
    ctx.open=false;
    drawNavigation(ctx,{iso:'2027-01-03',minute},1,0,true);
    return ctx.open;
  };
  assert.deepEqual([800,809,830,852,860].map(open),[false,true,false,true,false]);
});
