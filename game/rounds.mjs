import {cottages} from './doors.mjs';
import {pubSessions} from './pub.mjs';
import {calendarDay} from './dates.mjs';
import {weekday,binDay,ordinal,binPads,forgottenBin,carryingBins} from './parish.mjs';
import {lastCollection,seedFor} from './postbox.mjs';

// Footways and thresholds are registered against the original ground sprite.
// s runs along Station Road. All round times except PE20 172 are fictional.
export const homes=[
  {s:305,door:cottages[0],gate:[1130,830],bin:binPads.south[0].bin},
  {s:347,door:cottages[1],gate:[1122,862],bin:binPads.south[1].bin},
  {s:396,door:cottages[2],gate:[1116,902],bin:binPads.south[2].bin},
  {s:465,door:cottages[3],gate:[1108,953],bin:binPads.south[3].bin}
];
export const shops={groceries:'Asda',tesco:'Tesco',sainsburys:'Sainsbury’s',ocado:'Ocado',iceland:'Iceland'};
export const bookings={...shops,justEat:'Just Eat',deliveroo:'Deliveroo',uber:'Uber · Acorn',taxi:'Nick’s Taxis'};
const supermarkets=Object.keys(shops);
export const lengths={tesco:31,sainsburys:30,ocado:32,iceland:29,taxi:21,uber:23,justEat:13,deliveroo:13,prime:27,whiteVan:25,evri:25,dpd:27,royalMail:21,groceries:30,isetta:11,messerschmitt:13};
const service={prime:8.5,whiteVan:9,evri:11,dpd:17,royalMail:28};
// Repaint a share of existing traffic within the same surveyed vehicle classes.
// Never draw from the incident generator or add another stream of main-road traffic.
export function passing(kind,village,serial){
  if(!village||!['taxi','van','motorbike'].includes(kind))return kind;
  const {minute:m,iso}=village,n=seedFor(iso,serial);
  if(kind==='taxi')return n%3===0?'uber':kind;
  if(kind==='van'&&iso.slice(5)!=='12-25'&&m>=420&&m<1320&&n%7===0)return supermarkets[(n>>>9)%5];
  if(kind==='motorbike'&&((m>=690&&m<855)||(m>=1020&&m<1380))&&n%3===0)return n&64?'justEat':'deliveroo';
  return kind;
}
// The museum closes for the winter. Its out-and-back drives on this road
// are imagined. https://www.bubblecarmuseum.co.uk/
export function bubbleTrip(iso){
  const month=Number(iso.slice(5,7)),n=seedFor(iso,65);
  if(month<3||month>11||![0,5,6].includes(weekday(iso))||n%5!==0)return null;
  return {kind:n&128?'isetta':'messerschmitt',start:626+(n>>>11)%287};
}
export function dailyRounds(iso) {
  const list=[],dow=weekday(iso),mail=lastCollection(iso);
  const day=ordinal(iso),shop=i=>supermarkets[((day+i)%5+5)%5];
  const dinner=day%2?'justEat':'deliveroo',lunch=day%2?'deliveroo':'justEat';
  const collection=binDay(iso).homes.find(h=>h.round.key==='south');
  const {age}=collection;
  const trip=bubbleTrip(iso);
  if(trip)list.push({...trip,bubble:true});
  function job(kind,start,salt,opts={}){
    const n=seedFor(opts.bookedOn??iso,salt);
    // Occasionally the third house leaves the bin out for three extra days.
    const stray=age>=1&&age<=3&&forgottenBin(collection)&&n%5===0;
    const useBin=kind==='evri'&&(age===0||stray);
    let house=opts.house??(useBin&&stray?2:n%4);
    // Do not give a resident a second appearance at their door while
    // they are checking the neighbours’ lids on the other side of the yard.
    if(!opts.pub&&!opts.box&&opts.house==null&&!useBin){
      const free=i=>!carryingBins(collection,i,start,start+36);
      if(!free(house))house=[1,0,3,2].find(free)??house;
    }
    const impatient=kind==='prime'||kind==='whiteVan';
    const outcome=kind==='evri'?
      (useBin?'bin':n%11===0?'hand':'fence'):
      kind==='dpd'?'signed':shops[kind]?'crates':kind==='royalMail'?'letters':
      kind==='justEat'||kind==='deliveroo'?'meal':opts.fare||'door';
    const box=!!opts.box;
    const stop=opts.pub?-398:box?-632:homes[house].s+(outcome==='bin'?5:impatient?(n&128?18:-8):house===0?-10:-4);
    const slot=start+Math.ceil((stop-167)/46)+8;
    const loads=outcome==='crates'?(n&128?2:1):0;
    const duration=box?11:loads?11.5*loads:outcome==='meal'?14:opts.fare?10:service[kind];
    const dir=stop<0?'N':'S';
    const drive=dir==='N'?(stop+804)/46:(stop-167)/(impatient?78:loads?37:46);
    list.push({kind,house,impatient,start,stop,slot,n,box,dir,loads,pub:!!opts.pub,
      approach:box?5:Math.ceil(drive+0.3),outcome:box?'collect':outcome,duration});
  }
  if(mail!=null){
    job('royalMail',539+seedFor(iso,12)%60,14,{house:1});
    job('royalMail',mail-9,15,{box:true});
  }
  // Household visits are a caricature. Keep the patterns tied to the day,
  // independent of how often the player reloads or the renderer runs.
  if(iso.slice(5)!=='12-25'){
    const jitter=k=>seedFor(iso,k)%23;
    job(shop(0),463+jitter(5),5);
    job('prime',514+jitter(1),1);
    if(dow!==0)job('dpd',612+jitter(6),6);
    job('evri',665+jitter(3),3);
    job('whiteVan',729+jitter(13),13);
    if(seedFor(iso,91)%3)job(shop(2),786+jitter(8),8);
    job('prime',837+jitter(18),18);
    if(dow>0&&dow<6)job('dpd',902+jitter(16),16);
    if(seedFor(iso,34)%2)job('evri',945+jitter(4),4);
    job('whiteVan',1004+jitter(2),2);
    job('prime',1080+jitter(19),19);
    if(seedFor(iso,1)%2)job(shop(4),1159+jitter(10),10);
    if(seedFor(iso,51)%2)job('whiteVan',1200+jitter(20),20);
  }
  // Fictional orders and local hires. No live location, order or dispatch data.
  // Just Eat PE20 https://www.just-eat.co.uk/area/pe20-boston
  // Deliveroo https://deliveroo.co.uk/menu/peterborough/boston/spudbros-express-wyberton
  const fare=seedFor(iso,87),kind=fare&16?'taxi':'uber',other=kind==='taxi'?'uber':'taxi';
  if(iso.slice(5)!=='12-25'){
    if(fare%3===0)job(lunch,703+seedFor(iso,41)%9,41);
    job(dinner,1113+seedFor(iso,42)%22,42);
    if((dow===5||dow===6)&&(fare&128))job(lunch,1260+seedFor(iso,43)%95,43);
    if(fare%4!==0){
      job(other,564+fare%25,45,{fare:'pickup'});
      job(kind,858+(fare>>>4)%19,45,{fare:'dropoff'});
    }
  }
  // The same coat goes in and comes back out just before closing time.
  const sessions=pubSessions(iso);
  const overnight=sessions.find(([open])=>open<0);
  if(overnight){
    // This passenger went in last year. Keep both the coat and the booking
    // on a fresh load, without putting a 27:xx fare in yesterday's traffic.
    const bookedOn=calendarDay(iso,-1);
    const previous=seedFor(bookedOn,87);
    job(previous&16?'uber':'taxi',overnight[1]-20,46,{fare:'pickup',pub:true,bookedOn});
  }
  const today=sessions.filter(([open])=>open>=0);
  const late=today.at(-1)[1]>=1440;
  const [open,close]=!late&&today.length===2&&fare%4===0?today[0]:today.at(-1);
  job(kind,(close>1200?1095:open+8)+fare%(close>1200?142:53),46,{fare:'dropoff',pub:true});
  if(!late)job(other,close-20-(fare>>>8)%10,46,{fare:'pickup',pub:true});
  return list.sort((a,b)=>a.start-b.start);
}
export function makeRounds(village,lanes){
  let iso,revision,pending=[],away=null;
  const active=[],left=[];
  function reset(){
    for(const lane of [lanes.S,lanes.N]){
      for(let j=lane.length-1;j>=0;j--)if(lane[j].delivery||lane[j].bubble)lane.splice(j,1);
    }
    iso=village.iso;
    revision=village.revision;
    active.length=left.length=0;
    away=null;
    const m=village.minute;
    pending=dailyRounds(iso).filter(j=>j.start+(j.bubble?60:j.duration+j.approach)>m);
    for(const j of pending)j.resume=m>=j.start+j.approach;
  }
  // A new holiday notice only affects the post still to leave the depot.
  // Never reset a delivery already in progress, the rail score or the clock.
  function refreshPost(){
    if(!village||iso!==village.iso||revision!==village.revision)return;
    pending=pending.filter(j=>j.kind!=='royalMail');
    const mail=dailyRounds(iso).filter(j=>j.kind==='royalMail'&&j.start>village.minute);
    pending.push(...mail);
    pending.sort((a,b)=>a.start-b.start);
  }
  function join(car,dir) {
    const lane=lanes[dir];
    if(lane.some(c=>Math.abs(c.s-car.s)<(car.length+c.length)/2+11))return false;
    lane.push(car);lane.sort((a,b)=>b.s-a.s);
    return true;
  }
  function bubble(job,dir,m) {
    const car={kind:job.kind,length:lengths[job.kind],bubble:true,colour:0,
      s:-1090,cruise:dir==='S'?38:42,speed:35};
    if(!join(car,dir))return false;
    away=dir==='S'?{car,job,returnAt:null}:null;
    return true;
  }
  function start(job,m){
    const {kind,n,dir,impatient,stop}=job;
    const late=job.resume;
    const car={s:late?stop:dir==='N'?-804:167,kind,colour:(n>>>5)%5,length:lengths[kind],speed:late?0:impatient?76:39,
      delivery:true,impatient,cruise:impatient?78:job.loads?37:46,haltAt:stop,
      job,dir,arrived:null,stage:null,hazards:false,hired:job.outcome==='dropoff'};
    if(!join(car,dir))return false;
    if(late)car.arrived=job.start+job.approach;
    active.push(car);
    return true;
  }
  function update(dt){
    if(!village)return;
    if(iso!==village.iso||revision!==village.revision)reset();
    const m=village.minute;
    for(let i=pending.length-1;i>=0;i--){
      const job=pending[i];
      if(m<job.start)continue;
      if(job.bubble){
        if(m>job.start+52?bubble(job,'N',m):bubble(job,'S',m))pending.splice(i,1);
      }else if(m>job.start+job.duration+job.approach||start(job,m))pending.splice(i,1);
    }
    if(away&&!lanes.S.includes(away.car)){
      away.returnAt??=m+12;
      if(m>=away.returnAt)bubble(away.job,'N',m);
    }
    for(let i=left.length-1;i>=0;i--)if(m>=left[i].until)left.splice(i,1);
    for(let i=active.length-1;i>=0;i--){
      const c=active[i],job=c.job;
      if(!lanes[c.dir].includes(c)){active.splice(i,1);continue;}
      if(c.s<c.haltAt-.01)continue;
      c.arrived??=m;
      // Early DPD drivers wait. Royal Mail cannot lift before the plate time.
      const start=job.box?Math.max(c.arrived,job.start+5):
        c.kind==='dpd'?Math.max(c.arrived,job.slot-6):c.arrived;
      c.stage=m-start;
      c.hazards=c.impatient||c.kind==='evri';
      if(job.outcome==='meal')c.parked=c.stage<job.duration;
      if(job.outcome==='pickup'||job.outcome==='dropoff'){
        const pickup=job.outcome==='pickup';
        const handover=pickup?8:2;
        c.door=c.stage>=handover-1&&c.stage<handover+1;
        c.hired=pickup?c.stage>=handover:c.stage<handover;
        c.hazards=c.stage<job.duration;
      }
      if(c.stage<job.duration)continue;
      if(job.outcome==='fence'||job.outcome==='door'){
        left.push({house:job.house,outcome:job.outcome,until:m+14+(job.n>>>7)%43});
      }
      c.stage=null;c.hazards=false;c.haltAt=Infinity;c.leaving=m;
      active.splice(i,1);
    }
  }
  return {update,refreshPost,active,left,get away(){return away;},get pending(){return pending;}};
}
