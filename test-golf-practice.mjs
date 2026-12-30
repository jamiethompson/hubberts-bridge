import test from 'node:test';
import assert from 'node:assert/strict';
import {rangePoint} from './game/park.mjs';
import {practiceFrame} from './game/golf-practice.mjs';
import {corridors,holes,wet} from './game/golf-layout.mjs';

const summer='2027-06-25',winter='2027-01-23';
const frame=(day,m,conditions={},first=480)=>practiceFrame(day,m,{dawn:320,dusk:1190,...conditions},corridors,first);
const players=actors=>actors.filter(p=>p.kind==='golfer');
const mower=actors=>actors.find(p=>p.kind==='mower');
test('Covered bays have repeat visitors after dark, no golf bags, and seasonal opening times',()=>{
  const night=frame(winter,1170,{dusk:975});
  assert.ok(players(night).length);
  assert.equal(players(frame(winter,465)).length,0);
  assert.ok(players(frame(summer,460)).length);
  assert.deepEqual(frame(summer,1260),[]);
  assert.deepEqual(frame(winter,1170,{dusk:975}),night);
  const seen=new Set();
  let dry=0,rain=0;
  for(let m=420;m<1260;m+=2){
    const actors=frame(summer,m);
    const ids=players(actors).map(p=>p.player.id);
    dry+=ids.length;
    rain+=players(frame(summer,m,{rain:1})).length;
    assert.equal(ids.length,new Set(ids).size);
    for(const id of ids)seen.add(id);
    assert.ok(actors.every(p=>p.kind==='golfer'||p.kind==='ball'||p.kind==='mower'));
  }
  assert.ok(dry>rain&&rain>0);
  assert.ok(players(night).some(p=>seen.has(p.player.id)));
});

for(const wind of [{wind:21},{wind:21,gust:42,direction:255},{wind:21,gust:42,direction:25}])
test('Every range ball launches from its mat, lands and rolls within the nets, bearing '+(wind.direction??'unknown'),()=>{
  const centre=rangePoint(0,0);
  let flights=0,landings=0,rolls=0;
  let previous=new Map();
  for(let step=0;step<2400;step++){
    const actors=frame(winter,1160+step*.04,wind);
    const latest=new Map();
    for(const ball of actors.filter(actor=>actor.kind==='ball')){
      const who=actors.find(p=>p.kind==='golfer'&&p.player===ball.player);
      assert.ok(who&&ball.range);
      const [u,v]=ball.pose;
      const depth=(centre[1]-v+.24*(centre[0]-u))/(1+.18*.24);
      const a=u-centre[0]+.18*depth;
      assert.ok(a>0&&a<120&&depth>=31.49&&depth<251&&ball.z>=0);
      const last=previous.get(ball.player.id);
      if(last){
        assert.ok(depth>=last.depth-1e-6);
        if(last.z===0&&ball.z>0&&last.depth<32){
          flights++;
          assert.equal(who.action,'swing');
          assert.ok(who.phase>=.55);
        }
        if(last.z>0&&ball.z===0)landings++;
        if(!last.z&&!ball.z&&depth>last.depth+.01)rolls++;
      }
      latest.set(ball.player.id,{depth,z:ball.z});
    }
    previous=latest;
  }
  assert.ok(flights>20&&landings>20&&rolls>20);
});

test('A single greenkeeper makes continuous passes before play and never crosses a pond',()=>{
  for(const day of [summer,'2027-06-26','2027-06-27']){
    let last,frames=0;
    for(let k=0;k<1800;k++){
      const m=400+k*.05;
      const p=mower(frame(day,m));
      if(!p)continue;
      frames++;
      assert.ok(m<475&&p.passengers.length===1&&!p.range);
      assert.ok(!wet(p.pose));
      const [u,v,du,dv]=p.pose;
      assert.ok(Math.abs(1-Math.hypot(du,dv))<.0001);
      if(last)assert.ok(Math.hypot(last[0]-u,last[1]-v)<2);
      last=p.pose;
    }
    assert.ok(frames>1100);
    assert.ok(mower(practiceFrame(day,450,{dawn:300},holes,480)));
    assert.equal(mower(frame(day,450,{rain:1})),undefined);
    assert.equal(mower(frame(day,450,{dawn:490})),undefined);
    assert.equal(mower(frame(day,450,{},430)),undefined);
  }
});
