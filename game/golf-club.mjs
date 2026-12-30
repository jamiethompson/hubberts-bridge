import {conditions,golfDay} from './golf-round.mjs';
import {holes} from './golf-layout.mjs';
import {groupFrame} from './golf-frame.mjs';
import {practiceFrame} from './golf-practice.mjs';
import {clock} from './village.mjs';

// One compact entry per visited date. Seeded rounds reconstruct every shot
// on a seek rather than persisting a position or consuming road randomness.
const archive='hubberts-bridge:golf:1';
const same=(a,b)=>a.rain===b.rain&&a.wind===b.wind&&a.direction===b.direction&&a.gust===b.gust;
export function makeClub(storage,write=(...args)=>console.debug(...args)){
  let previous=null,day,history=[],record,live,liveKey,revision;
  try{
    const data=JSON.parse(storage?.getItem(archive));
    if(Array.isArray(data))history=data.filter(d=>d?.iso&&Array.isArray(d.changes)&&d.changes[0]?.weather&&d.cards);
  }catch{}
  function save(){
    try{storage?.setItem(archive,JSON.stringify(history));}catch{}
  }
  function update(v,weather){
    const {iso,minute}=v;
    const key=iso+'/'+weather.status+'/'+weather.kind+'/'+weather.wind+'/'+weather.direction+'/'+weather.gust+'/'+weather.intensity;
    const changed=key!==liveKey;
    if(changed){
      liveKey=key;
      live=conditions(iso,weather);
    }
    const jump=day?.iso!==iso||v.revision!==revision||minute<previous;
    const newDay=day?.iso!==iso;
    let dirty=false;
    if(newDay){
      record=history.find(d=>d.iso===iso);
      if(!record)record={iso,changes:[{start:0,weather:live}],cards:{}};
      history=[record,...history.filter(d=>d.iso!==iso)].slice(0,14);
      dirty=true;
    }
    if(changed&&weather.status!=='loading'){
      const recent=record.changes.at(-1);
      if(!same(recent.weather,live)&&minute>=recent.start){
        // A shower changes future bookings only. Never take a group off a green.
        record.changes.push({start:minute,weather:live});dirty=true;
      }
    }
    if(dirty)day=golfDay(iso,record.changes[0].weather,record.changes);
    if(!jump)for(const e of day.events){
      if(e.time<=previous||e.time>minute)continue;
      const say=msg=>write(clock(e.time)+'  Boston West  '+msg);
      if(e.area==='hotel')say('“Was that the roof of a car?”');
      if(e.area==='hedge')say(e.lost?'“It definitely went in here.”':'“That’s a Dunlop. Mine was a Titleist.”');
      if(e.area==='home')say('“Are we counting the first one?”');
    }
    // Store only completed cards. No on-screen score and no alteration of
    // the player's railway percentage. Replaying a group is idempotent.
    for(const g of day.groups){
      if(minute<g.finish||record.cards[g.slot])continue;
      record.cards[g.slot]=g.members.map((player,i)=>({id:player.id,handicap:player.handicap,strokes:g.cards[i]}));
      dirty=true;
    }
    if(dirty)save();
    previous=minute;revision=v.revision;
    return day;
  }
  function frame(minute){
    if(!day)return [];
    const all=practiceFrame(day.iso,minute,live,holes,day.firstTee);
    for(const g of day.groups){
      const frame=groupFrame(g,minute);
      if(frame)all.push(...frame.actors);
    }
    return all;
  }
  function moments(v,weather){
    update(v,weather);
    const groups=day.groups;
    const g=groups.find(g=>g.members.length>=2&&g.starts[0]>v.minute)??groups[0];
    const visits=[];
    if(g){
      visits.push({title:'A round of golf',detail:'Boston West Golf Course',kind:'golf',slot:g.slot,
        minute:Math.floor(g.starts[0]-.55),at:[...holes[0].tee,9,2],preview:g.starts[0]+.59});
    }
    // Find a practice swing within opening hours. In winter this is under lights.
    for(let t=1155;t<1258;t+=.5){
      const a=practiceFrame(day.iso,t,live,holes,day.firstTee).find(a=>a.action==='swing'&&a.phase>.2);
      if(!a)continue;
      visits.push({title:'Evening practice',detail:'Boston West driving range',kind:'practice',
        at:[a.pose[0]-23,a.pose[1]-38,9,2],minute:Math.floor(t)-1,preview:t,thumb:[...a.pose.slice(0,2),11]});
      break;
    }
    return visits;
  }
  return {update,frame,moments,get day(){return day;}};
}
