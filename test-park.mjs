import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {west,width,height,position} from './game/geometry.mjs';
import {corridors} from './golf.mjs';
import {parkPlaces,hotelDrive,rangeOpen} from './game/park.mjs';
import {hotelDoor} from './game/hotel-path.mjs';
import {diaryItems} from './game/diary.mjs';
import {makeSchedules} from './game/schedules.mjs';
import {bays} from './game/parked.mjs';
import {venueDay} from './game/venues.mjs';
import {trainOffset} from './game/rail.mjs';
import {vehiclePose} from './game/traffic.mjs';

test('New western ground and lamp masks align with the station and every park camera',()=>{
  for(const [name,w] of [['ground',width+west],['lights',width+west],['front',width]]){
    const png=readFileSync(new URL('./game/'+name+'.png',import.meta.url));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[w,height]);
  }
  assert.deepEqual(position(0,0),[1024,672]);
  assert.equal(corridors.length,9);
  function check(point){
    const [x,y]=position(...point);
    assert.ok(x>=62-west&&x<width-62&&y>=39&&y<height-39,point.join(','));
  }
  for(const point of corridors.flat())check(point);
  for(const [,,view,thumb] of parkPlaces){check(view);check(thumb||view);}
});

test('Hotel guests use their own drive and both clubhouse parking rows leave an aisle',()=>{
  const [u,v]=hotelDoor.at;
  const [, ,hotel]=parkPlaces.find(([name])=>name==='Boston West Hotel');
  const [, ,club]=parkPlaces.find(([name])=>name==='Appletree Holiday Park');
  assert.ok(hotel[1]<club[1]-200&&hotel[0]>club[0]+200);
  assert.ok(hotelDrive[0][1]<v&&hotelDrive[0][0]>u);
  assert.ok(hotelDrive.at(-2)[0]<u&&hotelDrive.at(-1)[1]>v);
  const hotelBays=bays.filter(([,b])=>b< -570&&b> -700);
  assert.ok(hotelBays.length>=2&&hotelBays.every(([a])=>a> -225&&a< -158));
  const clubBays=bays.filter(([a,b])=>a>=-443&&a<=-263&&b>=-426&&b<=-353);
  for(const b of [-413.5,-365.5])assert.ok(clubBays.some(([,y])=>y===b));
  assert.ok(clubBays.every(([,b])=>Math.abs(b+389)>22));
  for(const group of [hotelBays,clubBays]){
    for(const [i,[u,v,du,dv,,estate]] of group.entries()){
      const length=estate?23:20;
      const w=du?length:11,d=dv?length:11;
      const [left,right,top,bottom]=group===hotelBays?[-225,-158,-701,-569]:[-457,-259,-428,-347];
      assert.ok(u-w/2>=left&&u+w/2<=right&&v-d/2>=top&&v+d/2<=bottom);
      for(const [a,b] of group.slice(0,i)){
        assert.ok(Math.abs(a-u)>=w||Math.abs(b-v)>=d);
      }
    }
  }
});

test('Range uses seasonal opening boundaries and always switches off at nine',()=>{
  for(const [iso,first] of [['2026-03-31',480],['2026-04-01',420],['2026-09-30',420],['2026-10-01',480]]){
    for(const [minute,expected] of [[first-1,false],[first,true],[1259.9,true],[1260,false]]){
      assert.equal(rangeOpen({iso,minute}),expected);
    }
  }
});

test('Diary starts on the hotel approach and skips an arrival already missed today',()=>{
  const iso='2027-01-23',schedule=makeSchedules(null),{start}=venueDay(iso).wedding;
  const next=minute=>diaryItems({iso,minute},schedule).find(item=>item.kind==='wedding');
  const item=next(start-18);
  assert.equal(item.iso,iso);
  assert.equal(item.minute,start-17);
  assert.ok(next(start-16).iso>iso);
  const [x,y]=position(...item.at);
  for(const point of [hotelDoor.at,[-252,-524]]){
    const [a,b]=position(...point);
    assert.ok(Math.abs(a-x)<95&&Math.abs(b-y)<80);
  }
});

test('Through traffic enters and exits beyond the extended ground, clear of the camera',()=>{
  for(const [dir,s] of [['W',1250],['E',-1100],['N',1250],['S',-1100]]){
    const [u,v]=vehiclePose(dir,{s});
    const [,y]=position(u,v);
    assert.ok(y>height+32||y< -32,dir);
  }
  for(const platform of [1,2])for(const stops of [false,true]){
    const train={platform,stops,at:200,depart:201,optional:true};
    const offset=trainOffset(train,platform===1?202.95:198.05);
    assert.ok(offset< -1490);
  }
});
