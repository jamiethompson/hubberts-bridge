import {drawLancaster,nextFlypast} from './lancaster.mjs';
import {campDay,drawCamp} from './camp.mjs';
import {nextCoaches,coach,replacementPlan} from './replacements.mjs';
import {drawReplacement} from './replacement-art.mjs';
import {nextChips,drawChips} from './chips.mjs';
import {venueDay,drawVenues} from './venues.mjs';
import {drawNeighbours,nextClean,nextChat} from './neighbours.mjs';
import {drawLooseDog,nextDog} from './loose-dog.mjs';
import {drawErrands,nextWash,matchView} from './errands.mjs';
import {nextFixture} from './district.mjs';
import {nextBreakdown} from './drivers.mjs';
import {drawBreakdownThumbnail} from './drivers-art.mjs';
import {liftMoment,previewLift} from './lifts.mjs';
import {nextSchoolDay} from './school-terms.mjs';
import {schoolRun,schoolView,shuttle} from './school-run.mjs';
import {drawDrive} from './school-drive.mjs';
import {holidayAt,nextHoliday,outingDay} from './holidays.mjs';
import {caravanTime,holidayVehicles} from './holiday-traffic.mjs';
import {celebrations} from './celebrations.mjs';
import {drawHalloween,halloweenMinute,halloweenView} from './halloween.mjs';
import {drawPub,holidayLunch} from './pub.mjs';
import {drawFireworks} from './fireworks.mjs';
import {drawBonfire} from './bonfire-art.mjs';
import {dailyRounds,lengths,bookings} from './rounds.mjs';
import {nextGarden,nextBinCheck,binPads,workDay,notice,flowRate,nextBin,bins,rounds,marketDay} from './parish.mjs';
import {farmDay,drawFields} from './fields.mjs';
import {boatDay,drawNavigation} from './navigation.mjs';
import {drawLocalVehicle} from './local-vehicles.mjs';
import {drawLocal} from './local-people.mjs';
import {vehiclePose} from './traffic.mjs';
import {wheelie,drawBinCheck} from './street-art.mjs';
import {drawBus} from './local-bus.mjs';
import {journeys} from './footfall.mjs';
import {calendarDay,dateName,validDate} from './dates.mjs';
import {clock,staffDay} from './village.mjs';
import {staffShift} from './gate-crew.mjs';
import {fiesta,stationBay} from './night-shift.mjs';
import {drawHomeward} from './keeper-art.mjs';
import {groundPoint,boxView,lastCollection,drawBox} from './postbox.mjs';

function find(iso,test,limit=21) {
  for(let i=0;i<limit;i++){
    const d=calendarDay(iso,i),value=test(d);
    if(value)return {iso:d,value};
  }
}
export function diaryItems(village,schedules,reduced=false,golf=[]){
  const {iso,minute}=village;
  const entries=[];
  function add(title,detail,kind,date,m,at,more={}){
    entries.push({title,detail,kind,iso:date,minute:m,at,when:dateName(date,'short')+' · '+clock(m),...more});
  }
  const seasonal=['10-31','11-05','12-31'].map(date=>{
    const year=Number(iso.slice(0,4))+(date<iso.slice(5)?1:0);
    return year+'-'+date;
  }).filter(d=>d<'2100').sort();
  for(const d of seasonal){
    if(d.endsWith('-10-31'))add('Trick or treat','Halloween · Station Road','halloween',d,halloweenMinute,halloweenView);
    if(d.endsWith('-11-05')){
      const {fires:[site],shows:[show]}=celebrations(d);
      add('Guy Fawkes Night','Bonfire and fireworks','bonfire',d,show.at-2,[site.u,site.v,61,1,226]);
    }
    if(d.endsWith('-12-31'))add('New Year’s Eve','Midnight at the Wheatsheaf','midnight',d,1433,[-250,216,84,2,246]);
  }
  for(const drop of [false,true]){
    const lift=liftMoment(iso,schedules,drop,reduced);
    if(lift)entries.push(lift);
  }
  for(const item of nextCoaches(iso,minute,schedules)){
    entries.push({...item,when:dateName(item.iso,'short')+' · '+clock(item.minute)});
  }
  const chips=nextChips(iso,minute);
  if(chips)add('Fish and chips','Community centre · Simulated booking','chips',chips.iso,chips.minute,chips.at);
  const garden=nextGarden(iso);
  if(garden)add('Garden waste','Station Road · Simulated round','garden',garden.iso,garden.start,garden.at,
    {bin:'brown',stop:garden.round.stops[0]});
  const recovery=nextBreakdown(iso,minute);
  if(recovery)add('On the verge',recovery.operator+' · A1121','breakdown',recovery.iso,recovery.minute,recovery.at);
  const shift=find(iso,d=>{
    const plan=replacementPlan(d,schedules.trains(d),schedules.info?.(d));
    const duty=staffShift(staffDay(d),plan.services);
    return !duty.standin&&duty;
  },2);
  if(shift){
    const {arrival,leave,paired}=shift.value;
    const view=[-187,-71,14,2,172,340];
    add('Keith arrives','Red Fiesta · Station lay-by','keith-in',shift.iso,arrival-29,view);
    add('Keith clocks off',paired?'A lift home for Alan · Red Fiesta':'Signal box to the red Fiesta',
      'keith-out',shift.iso,leave-1,view);
  }
  const school=nextSchoolDay(iso);
  if(school){
    const [morning,afternoon]=schoolRun(school).legs;
    add('The school run','B1192 · Outbound','school',school,morning.start+1,schoolView);
    // A static camera starts near the drive instead of waiting for a car
    // that may still be several queues away on the other side of the line.
    add('Back from school',reduced?'Back at the cottage':'Across the gates and home',
      'homeward',school,afternoon.back+(reduced?34:18),schoolView);
  }
  const breakDay=nextHoliday(iso,outingDay);
  if(breakDay){
    const d=breakDay.date;
    add('Bank holiday traffic','Caravans on the A1121','touring',d,caravanTime(d)-1,[-36,-85,5,1]);
    add('A table for three','The Wheatsheaf · Bank holiday','lunch',d,holidayLunch(d)-11,[-267,239,9,2]);
  }
  const fixture=nextFixture(iso,minute);
  add('Boston United',fixture.against+' · '+clock(fixture.kick)+(fixture.archive?' · Archive':''),'match',fixture.iso,fixture.kick-68,matchView);
  for(const [kind,title,caption,slot] of [
    ['dog','Off the lead','Appletree',nextDog(iso)],
    ['clean','Window round','Station Road',nextClean(iso)],
    ['wash','Sunday on the drive','B1192',nextWash(iso)],
    ['chat','Over the fence','Station Road',nextChat(iso)]
  ])if(slot)add(title,caption,kind,slot.iso,slot.minute,slot.at);
  for(const visit of golf)add(visit.title,visit.detail,visit.kind,iso,visit.minute,visit.at,visit);
  const wedding=find(iso,d=>{
    const event=venueDay(d).wedding;
    return event&&(d!==iso||minute<=event.start-17)&&event;
  },128);
  if(wedding)add('Wedding party','Boston West Hotel','wedding',wedding.iso,wedding.value.start-17,[-273,-587,8,1]);
  const market=find(iso,date=>marketDay(date)&&schedules.buses(date).find(b=>b[6]===4));
  if(market) {
    const [h,m]=market.value[0].split(':').map(Number);
    add('Back from Boston market','The 36 from Boston · '+market.value[0],'market',market.iso,h*60+m-13,[-237,-74,8,2]);
  }
  const post=find(iso,date=>{
    const due=lastCollection(date);
    return due!=null&&(date!==iso||minute<=due)?due:null;
  });
  if(post)add('Postbox collection','Station Road · '+clock(post.value),'postbox',post.iso,post.value-9,boxView);
  const orders=new Map();
  for(const [outcome,title] of [['crates','The weekly shop'],['meal','Takeaway delivery'],['pickup','A lift from the Wheatsheaf']]){
    const next=find(iso,date=>{
      if(!orders.has(date))orders.set(date,dailyRounds(date));
      return orders.get(date).find(j=>j.outcome===outcome&&(outcome!=='pickup'||j.pub)&&(date!==iso||minute<=j.start));
    });
    if(next){
      const j=next.value,[u,v]=vehiclePose(j.dir,{s:j.stop});
      const offset=j.pub?-14:17;
      add(title,bookings[j.kind]+(j.pub?'':' · Station Road'),'booking',next.iso,j.start,
        [u+offset,v+offset,5,2],{order:j});
    }
  }
  const boat=boatDay(iso,minute);
  add('A boat at the mooring',boat.state+' · 48 h limit','boat',boat.iso,boat.minute,boat.at);
  const work=find(iso,d=>{const j=farmDay(d);return j.working&&j;});
  if(work)add(work.value.stage,work.value.crop+' · Fieldwork','farm',work.iso,work.value.time,work.value.at);
  const check=nextBinCheck(iso);
  if(check)add('Which bin?','Station Road · The night before','bincheck',check.iso,check.minute,check.at,{bin:check.bin,wrong:check.wrong});
  for(const round of rounds) {
    const day=nextBin(iso,round);
    const kind=bins[day.bin];
    const north=round.key==='north';
    add(north?'Langrick Road bins':'Cottage bin round',kind.title+(day.verified?'':' · Repeat cycle'),'bin',
      day.iso,day.start,[north?-117:-137,north?-403:212,5,2],{bin:day.bin,north,stop:round.stops[0],food:day.food});
  }
  const works=find(iso,d=>{const s=workDay(d);return s&&!s.quiet;},14);
  add('Temporary lights','Langrick Road'+(works?'':' · Archive'),'works',works?.iso||notice.start,510,[-126,-550,8,2]);
  const rail=find(iso,d=>{
    const plan=replacementPlan(d,schedules.trains(d),schedules.info?.(d));
    return journeys(d,plan.booked).find(t=>plan.services.includes(t.there));
  });
  if(rail){
    const t=rail.value.there;
    add('A passenger at last',t.headcode+' · '+t.destination,'rider',rail.iso,t.at-9,[0,t.platform===1?31:-31,7,2],{train:t.id});
  }
  add('Building work','Simulated · Extension','build','2025-09-10',670,[...groundPoint([910,1086]),6,2]);
  add('Polling day','Kirton Holme · Archive','vote','2024-07-04',1065,matchView);
  const rush=find(iso,d=>!holidayAt(d));
  if(rush)add('The morning queue','A1121 · Eastbound peak','peak',rush.iso,450,[-147,-88,7,2]);
  const south=nextBin(iso,rounds[1]);
  if(south.food)add('Food waste collection','The food pod behind the cab','food',south.iso,south.start+20,[-197,283,7,2],{bin:south.bin,stop:south.round.stops[2],food:true});
  const nextSummer=iso.slice(0,4)+'-08-06';
  const wheat=iso>nextSummer?(Number(iso.slice(0,4))+1)+'-08-06':nextSummer;
  const combine=farmDay(wheat);
  if(work?.value.kind!=='combine'&&wheat<'2100')add('Wheat harvest','Summer · Simulated harvest date','farm',wheat,combine.time,combine.at);
  const flight=village.visits?.latest('Lords');
  const pass=flight??nextFlypast(iso,minute);
  if(pass)add('Lancaster flyover',flight?'Lords division · Simulated':'Over the crossing · Simulated',
    'lancaster',pass.iso,flight?pass.minute:pass.minute-6,[-126,0,82,1],{visits:village.visits});
  const extra=village.visits?.latest('Commons');
  const stop=extra??find(iso,d=>campDay(d)?.phase==='arrival',245);
  if(stop)add('Travellers at Boardsides',extra?'Commons division · Simulated':'The first caravan · Simulated','camp',stop.iso,extra?.minute??560,
    [172,-201,8,1],{visits:village.visits});
  return entries.filter(item=>validDate(item.iso));
}

export function activity(village){
  const {iso,minute}=village;
  const flow=flowRate('E',minute);
  const farm=farmDay(iso);
  const work=workDay(iso);
  const holiday=holidayAt(iso);
  const traffic=holiday?holiday.title+(holiday.notes?' · '+holiday.notes:''):flow.row?'A1121 survey · '+flow.row[0]+' eastbound vehicles this hour, including '+flow.row[1]+' HGVs':'A1121 · Simulated out-of-hours traffic';
  return [traffic,farm.crop+' · '+farm.stage,boatDay(iso,minute).state,
    work&&!work.quiet&&minute>=450&&minute<1000?'Lights on Langrick Road':''].filter(Boolean);
}

export function thumbnail(canvas,item,scene,residents){
  const {kind,iso,minute,at}=item;
  const [u,v]=at;
  if(kind==='lancaster'||kind==='camp'){
    const flight=kind==='lancaster';
    const frame=document.createElement('canvas');
    frame.width=248;frame.height=156;
    const dst=frame.getContext('2d'),t=minute+(flight?6:26);
    const village={iso:calendarDay(iso,Math.floor(t/1440)),minute:t%1440,visits:item.visits};
    scene.preview(flight?[-126,0,122]:[155,-240,8],frame,1,village.iso,village.minute);
    if(flight)drawLancaster(dst,village,1,0,true);
    else drawCamp(dst,village,1,0,true);
    canvas.getContext('2d').drawImage(frame,0,0,124,78);
    return;
  }
  if(kind==='golf'||kind==='practice')return scene.previewGolf(item,canvas);
  if(kind==='lift')return previewLift(canvas,item,scene);
  if(kind==='bonfire'||kind==='midnight'){
    const frame=document.createElement('canvas');
    frame.width=372;
    frame.height=234;
    const dst=frame.getContext('2d'),bonfire=kind==='bonfire';
    const moment=bonfire?{iso,minute:minute+3.2}:{iso:calendarDay(iso,1),minute:1.2};
    scene.preview(at,frame,0,moment.iso,moment.minute);
    if(bonfire){
      const [site]=celebrations(iso).fires;
      drawBonfire(dst,site,moment.minute-site.start,0,0,true);
    }else drawPub(dst,moment,0,0,true);
    drawFireworks(dst,moment,0,{},true);
    canvas.getContext('2d').drawImage(frame,0,0,124,78);
    return;
  }
  if(kind==='halloween'){
    scene.preview(at,canvas,.45,iso,minute+4);
    const dst=canvas.getContext('2d');
    drawHalloween(dst,{iso,minute:minute+4},.45,0,true);
    return;
  }
  if(kind==='homeward'){
    const car={...shuttle(2,true),s:151,speed:36};
    const pose=vehiclePose('S',car);
    scene.preview([pose[0],pose[1],6],canvas);
    drawLocalVehicle(canvas.getContext('2d'),pose,1,0,car,true);
    return;
  }
  if(kind==='keith-in'||kind==='keith-out'){
    const incoming=kind==='keith-in';
    const [x,y]=stationBay;
    scene.preview([x+9,y,8],canvas,1,iso,minute);
    const crew={car:fiesta(),arriving:incoming?13.8:-1,leaving:incoming?-1:13};
    drawHomeward(canvas.getContext('2d'),crew,1,true);
    return;
  }
  scene.preview(kind==='wedding'?[-255,-549,10]:at,canvas,1,iso);
  const ctx=canvas.getContext('2d');
  const vehicle=(type,l,x,y,colour=0,du=0,dv=1)=>drawLocalVehicle(ctx,[x,y,du,dv],1,1,{kind:type,colour,length:l,speed:0},true);
  if(kind==='chips')drawChips(ctx,{iso,minute},1,0,true);
  if(kind==='coach'){
    const {run}=item,car=coach(run);
    car.s=run.stop?car.haltAt:0;car.doors=run.stop;car.speed=run.stop?0:49;
    drawReplacement(ctx,vehiclePose(run.dir,car),1,0,car,true);
  }
  if(kind==='breakdown')drawBreakdownThumbnail(ctx,iso);
  if(kind==='wedding')drawVenues(ctx,{iso,minute:minute+29},1,0,true);
  if(kind==='dog')drawLooseDog(ctx,{iso,minute:minute+20},1,0,true);
  if(kind==='clean'||kind==='chat'){
    drawNeighbours(ctx,{iso,minute:minute+17},1,0,true);
  }
  if(['match','wash','vote'].includes(kind)){
    drawErrands(ctx,{iso,minute:minute+8},1,0,true);
  }
  if(kind==='school'){
    const plan=schoolRun(iso),leg=plan.legs[0];
    drawDrive(ctx,{plan,leg,phase:'home'},leg.start+8.4,1,0,true);
  }
  if(kind==='touring'){
    const [first,second]=holidayVehicles(iso);
    vehicle(first.kind,48,u-25,v,first.colour,-1,0);
    vehicle(second.kind,second.kind==='camper'?25:48,u+32,v,second.colour,-1,0);
  }
  if(kind==='lunch'){
    drawPub(ctx,{iso,minute:holidayLunch(iso)+12},1,0,true);
  }
  if(kind==='booking'){
    const j=item.order;
    const pose=vehiclePose(j.dir,{s:j.stop,job:j,delivery:true});
    drawLocalVehicle(ctx,pose,1,1,{kind:j.kind,colour:(j.n>>>5)%5,length:lengths[j.kind],speed:0},true);
  }
  if(kind==='farm')drawFields(ctx,{iso,minute},1,1,true);
  if(kind==='postbox'){
    drawBox(ctx,1);
    const [a,b,dx,dy]=vehiclePose('N',{s:-632});
    vehicle('royalMail',21,a,b,0,dx,dy);
  }
  if(kind==='boat')drawNavigation(ctx,{iso,minute:Math.min(1439,minute+18)},1,1,true,0);
  if(kind==='bincheck')drawBinCheck(ctx,item,1);
  if(kind==='bin'||kind==='food'||kind==='garden'){
    const [x,y,du,dv]=vehiclePose('S',{s:item.stop});
    vehicle(item.food?'splitRefuse':'refuse',39,x,y,0,du,dv);
    const pad=item.north?binPads.north[0]:binPads.south[kind==='food'?2:0];
    wheelie(ctx,...groundPoint(kind==='garden'?pad.garden:pad.bin),1,item.bin);
    if(item.food)wheelie(ctx,...groundPoint(pad.food),1,'food');
  }
  if(kind==='market'){
    drawBus(ctx,[u+6,-85,-1,0],1,1,{route:'36',passengers:2,doors:true},true);
    for(let i=0;i<3;i++)drawLocal(ctx,[u-i*12,-69,-1,0],1,1,residents[i],'walk',true,true);
  }
  if(kind==='rider')drawLocal(ctx,[u,v,0,1,5],1,1,residents[28],'stand',true);
  if(kind==='peak'){
    vehicle('lorry',39,u-19,-103,1,1,0);vehicle('estate',23,u+22,-103,2,1,0);
    vehicle('van',24,u+3,-85,0,-1,0);
  }
  if(kind==='works'){
    vehicle('van',24,-117,v-10);
    for(let n=0;n<7;n++){
      const x=45+n*6,y=28+n*3;
      ctx.fillStyle='#fa621f';ctx.fillRect(x,y,5,5);
      ctx.fillStyle='#fff';ctx.fillRect(x+1,y+1,3,1);
    }
  }
}
