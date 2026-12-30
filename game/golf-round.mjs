import {holes,homeward,route,clamp,distance,vector,plus,between,wet} from './golf-layout.mjs';
import {shotWind} from './wind.mjs';
import {villageSun} from './weather.mjs';

// One village minute is one second of play. Tweak the walk and preparation
// times independently of the railway clock. All bookings and golfers are fictional.
// https://www.awayresorts.co.uk/parks/lincolnshire/appletree/things-to-do/golf/
function randomSequence(seed){
  let n=seed>>>0;
  return ()=>{
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    return n/4294967296;
  };
}
const coats=['#a44648','#dfd8b7','#325497','#843c5c','#277c74','#ef984b','#5197bb','#896999','#d8ac3f','#b85a7b','#47556a','#698a40'];
// The same unlabelled regulars return with the same kit, swing and ability.
// A skill parameter, not a calculation of an official handicap index.
export const players=Array.from({length:144},(_,id)=>{
  const rng=randomSequence(Math.imul(id+11,39671));
  return {id,handicap:Math.floor(rng()*32)+2,carry:183+rng()*61,coat:coats[(id*7+Math.floor(id/9))%coats.length],
    hair:Math.floor(rng()*7),skin:[0,1,2,0,1,3,4][Math.floor(rng()*7)],trolley:rng()<.61};
});
export function conditions(iso,weather={}){
  const {rise:dawn,set:dusk}=villageSun(iso);
  const rain=weather.kind==='snow'||weather.kind==='storm'?1:
    weather.kind==='fog'?.55:clamp(weather.intensity||0);
  return {rain,direction:weather.direction,gust:weather.gust,wind:Math.max(0,Math.min(75,Math.round(weather.wind||0))),dawn,dusk};
}
const lie=(p,t,surface)=>({p,t,surface});
const cup=h=>lie(h.pin,1,'cup');
function green(h,rng,r){
  const a=rng()*Math.PI*2;
  return lie(plus(h.pin,[Math.sin(a),Math.cos(a)],r),1,'green');
}
function strike(h,from,player,rng,weather){
  const {rain,wind}=weather;
  const error=player.handicap/36;
  const gap=distance(from.p,h.pin);
  const hazard=error+.22*rain+wind/80;
  if(from.surface==='green'){
    const sink=gap<1.45||rng()<Math.max(.06,Math.exp(-(gap-1)*(.26+error*.23)));
    if(sink)return cup(h);
    const run=Math.min(gap*.5,1.05+rng()*(1.65+error*1.4));
    return lie(plus(h.pin,vector(h.pin,from.p),rng()<.47?-run:run),1,'green');
  }
  if(from.surface==='sand')return green(h,rng,4+rng()*12);
  if(from.surface==='rough'&&gap<43)return green(h,rng,2+rng()*10);
  // A very occasional mishit clears the hotel. The second ball is played
  // from the tee under stroke and distance. No golfer walks through the hotel.
  if(h.n===0&&from.surface==='tee'&&rng()<.003+.008*error)
    return lie([-191,-678+rng()*84],0,'carPark');
  const left=(1-from.t)*h.yards;
  const lieLoss=from.surface==='rough'?.73:1;
  const course=vector(h.at(from.t),h.at(from.t+.07));
  const {tail,cross}=shotWind(weather,...course,h.n*13+player.id+from.t*10);
  const factor=Number.isFinite(weather.direction)?Math.max(-.3,Math.min(.18,tail*.004)):-wind*.004;
  const carry=(player.carry+9-error*49)*(1-rain*.1+factor)*(.9+rng()*.21)*lieLoss;
  if(left<=carry*1.03){
    if(rng()<.055+hazard*.119){
      const trap=h.traps[Math.floor(rng()*h.traps.length)];
      return lie(trap[1+Math.floor(rng()*2)],.966,'sand');
    }
    if(rng()<.075+.24*hazard){
      const p=h.at(1-24/h.length,rng()*17-8);
      return lie(p,1-24/h.length,'rough');
    }
    return green(h,rng,1.5+rng()*(8+7*error));
  }
  const t=Math.min(.91,from.t+carry/h.yards);
  if(from.t===0&&rng()<.018+.07*hazard){
    const [f,side]=hedges[h.n];
    return lie(h.at(f,side),f,'hedge');
  }
  const deviation=(rng()-.5)*(11+31*hazard)+Math.max(-14,Math.min(14,cross*.33));
  const target=h.at(t,deviation);
  return lie(wet(target)?h.at(t):target,t,Math.abs(deviation)>13?'rough':'fairway');
}
// Search spots are on the margins of the playing corridors.
const hedges=[[.4,-49],[.55,-33],[.68,31],[.65,-31],[.41,-27],[.56,36],[.48,-31],[.54,-27],[.46,35]];

function playHole(h,group,rng){
  return group.members.map(player=>{
    let from=lie(h.tee,0,'tee'),strokes=0;
    const shots=[];
    while(from.surface!=='cup'){
      const to=strike(h,from,player,rng,group.weather);
      const putt=from.surface==='green';
      const search=to.surface==='hedge'?(3+rng()*6):0;
      const lost=to.surface==='carPark'||!!search&&rng()<.38;
      const next=to.surface==='carPark'?lie(h.tee,0,'reload'):
        search?lie(lost?h.at(to.t):to.p,to.t,'rough'):to;
      const length=distance(from.p,to.p);
      const flight=putt?.26+length*.016:.45+Math.min(.88,length/265);
      const height=putt?0:to.surface==='carPark'?83:from.surface==='sand'?15:Math.min(44,8+length*.14);
      shots.push({player,from,to,putt,flight,height,search,lost,next,spin:(rng()-.5)*Math.min(24,length*.14)});
      strokes+=lost?2:1;
      from=next;
    }
    return {shots,strokes};
  });
}
export function flightAt(shot,f){
  const {from,to,height,spin,putt}=shot;
  f=clamp(f);
  if(putt)return {pose:between(from.p,to.p,f*(2-f)),z:0};
  const air=clamp(f/.77),roll=clamp((f-.77)/.23);
  const carry=to.surface==='sand'?.994:.901;
  const forward=carry*air+(1-carry)*roll*(2-roll);
  const [a,b]=vector(from.p,to.p);
  const p=plus(between(from.p,to.p,forward),[-b,a],4*air*(1-air)*spin);
  const bounce=clamp(roll*2.2);
  const z=4*air*(1-air)*height+4*bounce*(1-bounce)*Math.min(height*.09,to.surface==='sand'?.45:4);
  return {pose:p,z};
}

// Vehicles and bags skirt the green. Players walk in to putt, then collect
// their kit from the fringe and take the shorter arc towards the next tee.
function roundGreen(anchor,pin,link){
  const a=Math.atan2(anchor[1]-pin[1],anchor[0]-pin[0]);
  const next=link.at(Math.min(.75,36/link.length));
  const b=Math.atan2(next[1]-pin[1],next[0]-pin[0]);
  const turn=Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const points=[anchor];
  for(let i=1;i<=4;i++){
    const phi=a+turn*i/4;
    points.push(plus(pin,[Math.cos(phi),Math.sin(phi)],31));
  }
  return route([...points,...link.points.slice(1).filter(p=>distance(p,pin)>28)]);
}
function bookGroup(group,teeTime,clear,rng){
  // Larger groups get ready together between shots. Compress this dead time
  // so that playing a fourball doesn't take four times as long as playing solo.
  const pace=group.members.length===4?2.89:group.members.length===2?1.95:1.42;
  const walk=(group.buggy?77:55+rng()*8)*pace;
  const earliest=teeTime-holes[0].approach.length/walk-(group.buggy?.58:0);
  let m=earliest;
  const steps=[],cards=group.members.map(()=>[]),starts=[],ends=[],events=[];
  let anchor=holes[0].approach.points[0],at=0;

  function span(kind,length,extra={}){
    const step={kind,start:m,end:m+length,anchor,at,...extra};
    steps.push(step);m+=length;
    return step;
  }
  function go(path,link=false){
    if(path.length<.01)return;
    const ride=group.buggy&&path.length>59;
    span('move',Math.max(.25,path.length/walk)+(ride?.58:0),{path,link,ride});
    anchor=path.points.at(-1);
  }
  for(const h of holes){
    at=h.n;
    const rounds=playHole(h,group,rng);
    rounds.forEach((c,i)=>cards[i].push(c.strokes));
    const link=at?roundGreen(anchor,holes[at-1].pin,h.approach):h.approach;
    const pause=clear[at]+.6-m-link.length/walk-(group.buggy&&link.length>59?.58:0);
    if(pause>0){
      const p=Math.max(.1,1-37/link.length);
      go(route([anchor,...link.part(0,p),link.at(p)]),true);
      span('wait',pause,{aim:h.tee});
      go(route([anchor,...link.part(p,1),h.tee]),true);
    }else go(link,true);
    starts.push(m);
    let t=0;
    const shots=rounds.flatMap((c,i)=>c.shots.map((s,k)=>({...s,i,k})));
    // Everyone hits from the tee. After that the furthest ball goes first.
    shots.sort((a,b)=>a.from.t-b.from.t||a.k-b.k||a.i-b.i);
    const balls=group.members.map(()=>null);
    for(const s of shots){
      const progress=Math.min(s.from.t,1-26/h.length);
      if(progress>t){
        const path=route([anchor,...h.part(t,progress),h.at(progress)]);
        const before=steps.length;
        go(path);
        if(steps.length>before)steps.at(-1).balls=balls.slice();
        t=progress;
      }
      const previous=rounds[s.i].shots[s.k-1];
      if(previous?.search){
        events.push({time:m,area:'hedge',lost:previous.lost});
        span('search',previous.search,{i:s.i,target:previous.to.p,balls:balls.slice()});
        balls[s.i]=s.from.p;
      }
      if(!s.k||previous?.to.surface==='carPark')balls[s.i]=s.from.p;
      s.flight/=Math.sqrt(pace);
      const swing=(s.putt?.52:.76)/Math.sqrt(pace);
      const approach=(.25+distance(anchor,s.from.p)/72)/pace;
      const contact=m+approach+swing*.55;
      const length=approach+Math.max(swing+.08,swing*.55+s.flight)+.06;
      const step=span('shot',length,{shot:s,swing,contact,approach,balls:balls.slice()});
      if(s.lost&&s.to.surface==='carPark')events.push({time:contact+s.flight,area:'hotel'});
      if(s.to.surface==='cup')balls[s.i]=null;
      else balls[s.i]=s.to.surface==='carPark'?null:s.to.p;
      // Walk out of the line before the next player addresses the ball.
      span('back',approach,{shot:s,balls:balls.slice(),contact:step.contact});
    }
    ends.push(m);
  }
  go(roundGreen(anchor,holes.at(-1).pin,homeward),true);
  return {...group,start:earliest,finish:m,steps,cards,starts,ends,events};
}

// Dated tee sheet. Build once, then sample the same motion at any point
// including after a seek, reload or a whole morning spent at the station.
export function golfDay(iso,weather,changes=[]){
  const day=Math.floor(Date.parse(iso)/86400000);
  const busy=[0,6].includes(new Date(iso).getUTCDay());
  const clear=holes.map(()=>0),groups=[],events=[];
  const first=480,limit=weather.dusk;
  const booking=randomSequence(Math.imul(day+231,45289));
  let id=Math.floor(booking()*players.length),used=0;
  for(let slot=0,start=first;start<limit-100;slot++,start+=19+Math.floor(booking()*7)){
    const hash=Math.imul(day*71+slot,0x7feb352d);
    const rng=randomSequence(Math.imul(hash^(hash>>>16),0x846ca68b));
    const num=slot===0?2:[1,1,2,2,2,2,4,4][Math.floor(rng()*8)];
    const members=[];
    for(let i=0;i<num;i++){
      members.push(players[id]);id=(id+37)%players.length;
    }
    used+=num;
    if(used>players.length)break;
    const current=changes.filter(c=>c.start<=start-12).at(-1)?.weather??weather;
    const {rain,wind}=current;
    const take=(busy?.98:.85)*(1-.72*rain)*Math.max(.13,1-Math.max(0,wind-17)/35);
    if((slot>0||rain>.7)&&rng()>take)continue;
    const buggy=num<=2&&rain<.4&&rng()<.38;
    const group=bookGroup({slot,weather:current,members,buggy},start,clear,rng);
    if(group.finish>limit||group.starts[0]>start+19)continue;
    groups.push(group);
    clear.splice(0,9,...group.ends);
    events.push(...group.events,{time:group.finish,area:'home',slot});
  }
  events.sort((a,b)=>a.time-b.time);
  return {iso,groups,events,weather,changes,firstTee:groups[0]?.starts[0]??1440};
}
