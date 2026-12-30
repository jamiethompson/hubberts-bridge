import {fixtures,polls} from './district.mjs';
import {chipFrame} from './chips.mjs';
import {washDay} from './errands.mjs';
import {holidayAt} from './holidays.mjs';
import {celebrations} from './celebrations.mjs';
import {halloweenMinute} from './halloween.mjs';
import {bookings} from './rounds.mjs';
import {boxDay} from './postbox.mjs';
import {pubStatus,lockInClose} from './pub.mjs';
import {venueDay} from './venues.mjs';
import {flypast} from './lancaster.mjs';
import {currentCamp,bonfire} from './camp.mjs';
import {clock} from './village.mjs';

// Only the current transitions matter. Nothing to read back, store or send.
export function makeListener(village,write=(...args)=>console.log(...args)){
  let prev=null,venues,scheduled;
  const label={prime:'Prime',whiteVan:'Amazon · subcontractor',evri:'Evri',dpd:'DPD',royalMail:'Royal Mail',...bookings};
  return function listen(road,rail,light=1){
    const {iso,minute:m,revision}=village;
    const now=(area,line,...more)=>write('%c'+clock(m)+'  '+area+'%c  '+line,
      'color:#398375;font-weight:600','color:inherit',...more);
    const {crew,keeper,incident,swan,rounds,parish}=road;
    const jump=!prev||prev.iso!==iso||prev.revision!==revision||m<prev.m;
    if(jump){
      venues=venueDay(iso);
      scheduled=flypast(iso);
      const holiday=holidayAt(iso);
      if(holiday)now('GOV.UK',holiday.title,holiday.notes);
      now('Hubberts Bridge',iso+'  ·  '+(rail.auto?'Automatic working':'Manual working')+'.',
        {movements:rail.services.length,buses:village.calls.length,staff:crew.solo?1:2});
    }
    const camp=currentCamp(village);
    const pass=village.visits?.flight(iso,m)??scheduled;
    const pub=pubStatus(iso,m);
    const sight=rail.active?(rail.animation(1)||rail.animation(2)):null;
    const state={iso,m,revision,phase:crew.phase,leaving:crew.leaving>=0,tea:crew.tea>=0,
      called:keeper.requested,incident,signal:parish.signal,swan:swan.age,pub,truck:parish.truck??parish.gardenTruck,
      chips:chipFrame(village)?.hatch===1,coach:[...(road.lanes?.E??[]),...(road.lanes?.W??[])].find(c=>c.kind==='replacement'&&c.doors)?.destination,
      touring:road.lanes?.W?.some(c=>c.touring&&c.s>=-75&&c.s<130),train:sight?.train.id,buses:village.buses().filter(b=>b.doors).map(b=>b.id),
      fire:!!camp&&bonfire(village,light),micro:rounds.away,stages:rounds.active.map(c=>[c,c.stage])};
    if(jump){
      if(prev?.iso.endsWith('-12-31')&&iso.endsWith('-01-01')&&prev.m>1438&&m<2&&prev.revision===revision)
        now('Wheatsheaf','“Happy New Year.”');
      prev=state;
      return;
    }
    const cross=n=>n!=null&&prev.m<n&&m>=n;
    if(state.phase!==prev.phase&&state.phase)now('Crossing',state.phase,{solo:crew.solo,roadClear:!road.occupied()});
    if(state.train&&prev.train!==state.train)now('Section',sight.train.headcode+'  '+sight.train.destination,
      {booked:clock(sight.train.at),calling:sight.train.stops,delayMinutes:rail.info().delay});
    if(state.called&&!prev.called)now('Alan',keeper.fatigue>.54?'“I’ve only just sat down.”':'“Right.”',
      {walkingPace:+keeper.pace.toFixed(2)});
    if(state.leaving&&!prev.leaving&&!crew.standin)now('Keith',crew.paired?'“Which way are you going?”':'Clocked off.');
    if(state.leaving&&crew.watching&&crew.leaving>=3&&crew.leaving-(m-prev.m)<3)
      now('Alan','“He’s left his good coat.”');
    if(state.tea&&!prev.tea)now('Signal box',crew.standin?'One mug.':crew.solo?'Both mugs again.':'Two mugs.');
    if(incident&&incident!==prev.incident)now('A1121',incident.kind==='patrol'?'Patrol requested.':'Junction obstructed.',
      {attendance:incident.kind,fire:incident.effect==='fire'});
    if(!incident&&prev.incident)now('A1121','Normal working resumed.');
    if(state.signal!==prev.signal&&state.signal!=='off')now('Langrick Road','Temporary signals.',{phase:state.signal});
    if(state.truck&&!prev.truck)now('Boston Borough Council','Round started.',{bin:state.truck.bin,foodPod:state.truck.food});
    if(state.chips&&!prev.chips)now('Community centre','“Who had the other small chips?”');
    if(state.coach&&!prev.coach)now('Rail replacement','“This one is a train.”',{destination:state.coach});
    if(state.micro&&!prev.micro)now('Langrick Road','“Was that the whole car?”');
    for(const id of state.buses)if(!prev.buses.includes(id)){
      const b=village.call(id);
      if(b)now(b.route,b.stop.name,{due:b.time,waitingForDeparture:m<b.minutes});
    }
    if(state.swan!=null){
      const hit=n=>state.swan>=n&&(prev.swan??-1)<n;
      if(hit(0))now('A1121','One obstruction. Mobile.');
      if(hit(13))now('Radio','“Have you had the training for this?”');
      if(hit(19))now('Radio','“He’s coming this way now.”');
      if(hit(29))now('Radio','“I think we’re making it worse.”');
      if(hit(36))now('Radio','“Yes, we’ve moved it on.”');
    }
    for(const e of boxDay(iso).events)if(cross(e.at)){
      if(e.empty)now('PE20 172','Collected.',{load:e.before});
      else if(!e.sent)now('Station Road','“Oh, for goodness’ sake.”',{space:0});
      else if(e.count>1)now('Vinted','“I said I’d post them today.”',{brought:e.count,posted:e.sent});
      else now('PE20 172','One letter.');
    }
    state.liftLine=road.lifts?.message;
    if(state.liftLine&&state.liftLine!==prev.liftLine)now('Station lift',state.liftLine);
    state.driverNote=road.drivers?.note;
    if(state.driverNote&&state.driverNote!==prev.driverNote)now(state.driverNote.area,state.driverNote.line);
    const match=fixtures.get(iso);
    if(match&&cross(match.kick-68))now('B1192','“Are you wearing that?”',{visitors:match.against});
    if(polls.has(iso)&&cross(1066))now('Kirton Holme','“Have you got your ID?”');
    if(washDay(iso)==='paving'){
      if(cross(544+272))now('B1192','“You can really see the difference.”');
      if(cross(544+359))now('B1192','There’s a kink in it again.');
      if(cross(544+422))now('B1192','“That’ll do.”');
      if(cross(544+439))now('B1192','One more bit.');
    }
    const run=road.school;
    if(run?.plan?.forgot&&cross(run.plan.legs[0].start+9))now('B1192','“I put it by the door.”');
    if(run?.plan?.forgot&&cross(run.plan.legs[0].start+16))now('B1192','“The other door.”');
    if(run?.phase==='reversing'&&prev.parking!==true)now('B1192','Radio turned down to reverse.');
    state.parking=run?.phase==='reversing';
    state.waving=!!run?.car?.wave;
    if(state.waving&&!prev.waving)now('B1192','“He waved back.”');
    if(holidayAt(iso)&&cross(475))now('Signal box','“Feels like a Sunday.”');
    if(state.touring&&!prev.touring)now('A1121','“He’s left the little step out.”');
    if(iso.endsWith('-10-31')){
      if(cross(halloweenMinute+2))now('Station Road','“You can only have one.”');
      if(cross(halloweenMinute+5))now('Station Road','“That one’s for my brother.”');
    }
    const party=celebrations(iso);
    for(const site of party.fires)if(cross(site.start+3))now('Bonfire','“You’re standing in the smoke again.”');
    if(iso.endsWith('-12-31')){
      if(cross(1380))now('Wheatsheaf','“The board’s in. That counts.”');
      if(cross(1435))now('Wheatsheaf','“His watch is fast.”');
    }
    if(iso.endsWith('-01-01')&&cross(lockInClose-15))now('Wheatsheaf','“Just the one, then.”');
    if(state.pub.open!==prev.pub.open)now('Wheatsheaf',pub.open?'Doors open.':'Door bolted.');
    if(state.pub.food!==prev.pub.food)now('Kitchen',pub.food?'Taking orders.':'Fryer off.');
    if(cross(venues.hall?.start))now('Community centre','Key signed out.',{booking:venues.hall.kind});
    if(cross(venues.wedding?.start))now('Boston West','“Has anybody seen the buttonholes?”');
    if(cross(pass?.minute))now('PA474','“You can hear it before you see it.”',{direction:pass.direction});
    if(camp&&cross((camp.first??562)-camp.age*1440))now('Boardsides','“That gate does open, then.”');
    if(camp?.visit&&cross(939))now('Radio','“I’ll stay with the car.”');
    if(camp?.objections&&cross(649))now('Boardsides','“It’s the principle.”');
    if(camp?.phase==='cleanup'&&cross(562))now('Boston Borough Council','Bags off the verge.');
    if(state.fire&&!prev.fire)now('Boardsides','“Who left the washing out?”');
    for(const [van,stage] of state.stages){
      const old=prev.stages.find(([c])=>c===van)?.[1];
      const {kind,job}=van;
      const hit=n=>stage!=null&&stage>=n&&(old==null||old<n);
      if(stage!=null&&old==null&&kind==='dpd')now('DPD','Checking the time.',{slot:clock(job.slot),earlyBy:Math.max(0,-stage)});
      if(hit(0)&&van.impatient)now(label[kind],'“I’ll only be a second.”',{hazards:van.hazards});
      if(hit(5)&&kind==='evri')now('Evri','Proof of delivery.',{left:job.outcome,parcelsReturning:0});
      if(hit(9)&&kind==='dpd')now('DPD','Photo taken. All four corners visible.');
      if(hit(5)&&job.loads)now(label[kind],job.loads===2?'“I’ll just get the rest.”':'“They’ve sent you two little ones.”');
      if(hit(7)&&job.outcome==='meal')now(label[kind],job.n&16?'“Enjoy your meal.” “You too.”':'“Yes, it is a bit out of the way.”');
      if(hit(1)&&job.outcome==='pickup')now(label[kind],job.pub?'“I’m outside.”':'“It says he’s three minutes away.”');
      if(hit(2)&&job.outcome==='dropoff')now(label[kind],job.pub?'“Here’ll do, thanks.”':'“Just by the bin, please.”');
      if(hit(9)&&job.outcome==='letters')now('Royal Mail','“Mind your fingers.”');
    }
    prev=state;
  };
}
