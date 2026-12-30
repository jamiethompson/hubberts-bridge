import test from 'node:test';
import assert from 'node:assert/strict';
import {makeVillage} from './game/village.mjs';
import {makeRoad} from './game/road-sim.mjs';
import {outside} from './game/residents.mjs';
import {position,width,height,west} from './game/geometry.mjs';
import {entrances,beginDoorFrame,doorHeight,cottages,postCottages,yardDoor,farmDoor,sill,passDoor} from './game/doors.mjs';
import {pubEntrance} from './game/pub.mjs';
import {diaryItems} from './game/diary.mjs';
import {makeSchedules} from './game/schedules.mjs';
import {dailyRounds} from './game/rounds.mjs';
import {venueDay,drawVenues} from './game/venues.mjs';
import {groundPoint} from './game/postbox.mjs';

test('Every indoor transition on a Wednesday uses a doorway or crosses the map boundary',()=>{
  const v=makeVillage(null,'2027-01-06'),road=makeRoad(()=>.9,v);
  const doors=[...cottages,...postCottages,yardDoor,farmDoor,position(...pubEntrance),
    position(-74,-376),position(-288,-638)];
  const active=new Set();
  let previous=new Map();
  v.seek(0);
  for(let i=0;i<14400;i++){
    road.update(.1);
    const current=new Map(outside(v).map(w=>[w.person.id,w]));
    for(const id of new Set([...previous.keys(),...current.keys()])){
      const a=previous.get(id),b=current.get(id);
      const {pose,state}=a||b;
      const [x,y]=position(pose[0],pose[1]);
      const message='Resident '+id+' at '+v.minute+' near '+[x,y];
      if(a&&b){
        const end=position(b.pose[0],b.pose[1]);
        assert.ok(Math.hypot(end[0]-x,end[1]-y)<15,message);
        continue;
      }
      if(i===0||state==='boarding'||state==='alighting')continue;
      if(x< -west||x>=width||y<0||y>=height)continue;
      assert.ok(doors.some(([u,w])=>Math.hypot(x-u,y-w)<=14),message);
      active.add(id);
    }
    previous=current;
  }
  for(const id of [8,13,14,15,16,23])assert.ok(active.has(id));
});

test('The sill masks the sprite and its shopping on both sides of Station Road',()=>{
  for(const door of [cottages[0],postCottages[0]]){
    let draws=0,clips=0,depth=0;
    const ctx={fillRect(){},beginPath(){},rect(){},clip(){clips++;},save(){depth++;},restore(){depth--;}};
    for(const d of [11,0,-9])passDoor(ctx,door,sill(door,d),.5,()=>{draws++;});
    assert.deepEqual([draws,clips,depth],[2,1,0]);
  }
});

test('Diary jumps select the next actual booking even across Christmas',()=>{
  const iso='2026-12-25',minute=1410;
  const visits=diaryItems({iso,minute},makeSchedules(null)).filter(m=>m.kind==='booking');
  assert.deepEqual(visits.map(item=>item.order.outcome),['crates','meal','pickup']);
  for(const item of visits){
    assert.ok(item.iso>iso);
    assert.equal(item.minute,item.order.start);
    assert.ok(item.at.every(Number.isFinite));
    assert.deepEqual(dailyRounds(item.iso).find(j=>j.start===item.minute&&j.kind===item.order.kind),item.order);
  }
});

test('The wedding car uses the private drive and guests pass through the west lobby',()=>{
  const iso='2027-01-23',start=venueDay(iso).wedding.start;
  class Canvas {
    constructor(width,height){this.width=width;this.height=height;}
    getContext(){return {createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};}
  }
  let car,people,previous,doorCrossings=0;
  const ctx={canvas:new Canvas(width+west,height),globalAlpha:1,getTransform:()=>({e:west,f:0}),
    save(){},restore(){},createRadialGradient:()=>({addColorStop(){}}),
    drawImage(sprite,x,y){car=groundPoint([x+sprite.width/2,y+sprite.height/2]);},
    fillRect(x,y,w,h){
      // Foot shadows mark the ground contact even while the door masks a visitor.
      if(this.fillStyle==='#09112e52'&&w===8&&h===1)people.push(groundPoint([x+3,y]));
    }
  };
  for(let step=-290;step<1200;step++){
    const age=step/10;
    car=null;people=[];
    drawVenues(ctx,{iso,minute:start+age},1,age,false);
    assert.equal(ctx.globalAlpha,1);
    if(age<66){
      const [u,v]=car;
      if(previous)assert.ok(Math.hypot(u-previous[0],v-previous[1])<4,'car jumped near '+age);
      if(v>=-780&&v<=-545)assert.ok(Math.abs(u+315)<=1,'off drive near '+car);
      if(age>=-1&&age<=38)assert.deepEqual(car,[-252,-524]);
      previous=car;
    }else assert.equal(car,null);
    if(age===92){
      assert.equal(people.length,10);
      for(const [u,v] of people)assert.ok(u>=-297&&u<=-214&&v>=-562&&v<=-530);
    }
    for(const [u,v] of people){
      if(u< -290||v> -576)continue;
      assert.ok(Math.abs(v+638)<=1&&u<=-275,'walked through hotel wall near '+[u,v]);
      if(Math.abs(u+288)<1)doorCrossings++;
    }
  }
  assert.ok(doorCrossings>0);
});

test('Only visible parts of the leaf can light up when a visitor calls',()=>{
  for(const door of entrances){
    const [x,y,facing]=door;
    const pixels=new Set();
    const ctx={fillRect(a,b,w,h){
      assert.deepEqual([w,h],[1,1]);
      const i=(a-x)*facing,z=y-Math.floor(i/2)-b;
      assert.ok(Math.abs(i)<=2&&z>0&&z<=doorHeight(door),'Paint escaped the leaf at '+door);
      pixels.add([i,z].join(','));
    }};
    beginDoorFrame(ctx);
    passDoor(ctx,door,sill(door,11),0,()=>{});
    assert.equal(pixels.size,0,'A closed door should already be part of the wall');
    passDoor(ctx,door,sill(door,0),0,()=>{});
    assert.ok(pixels.size>=doorHeight(door)*3,'Door failed to open at '+door);
    // The terracotta roof cuts across the left of the first opening.
    if(door===cottages[0]){
      assert.ok(pixels.has('-2,6'));
      assert.ok(!pixels.has('-2,3'));
    }
    // Branches mask the bottom of the timber side door.
    if(door===cottages[3]){
      assert.ok(pixels.has('-2,7'));
      assert.ok(!pixels.has('-2,4'));
    }
    const lit=new Set(pixels);
    pixels.clear();
    passDoor(ctx,door,sill(door,0),0,()=>{});
    assert.equal(pixels.size,0,'Second visitor repainted the first');
    beginDoorFrame(ctx);
    passDoor(ctx,door,sill(door,0),1,()=>{});
    assert.deepEqual(pixels,lit,'Night and day openings should coincide');
  }
});
