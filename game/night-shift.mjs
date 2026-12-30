// Keith comes along Boardsides from the west. The gravel bay opposite
// Appletree is on the far side of the road, just before the crossroads.
export const stationBay=[-251,-64,0,-1,1];
const [u,v,,,colour]=stationBay;
const entry=-1100,turnAt=u-59+126,exit=-126-u,cruise=49;
const approach=44,parking=5;
export function fiesta(){
  return {kind:'hatch',colour,length:20,cruise,staffLift:true,lane:null,s:exit,speed:0,
    parked:true,driverPose:stationBay.slice(0,4)};
}

// Turn right through the gap, swing round on the gravel and reverse the
// last few feet so the Fiesta is pointing out. Match headings at the joins.
function pullIn(t){
  if(t>=3.6){
    const f=Math.max(0,Math.min(1,(t-4)/(parking-4)));
    return [u,v-11+11*f*f*(3-2*f),0,-1];
  }
  const first=t<2.4;
  const r=first?t/2.4:(3.6-t)/1.2;
  const ease=r*r*(2-r);
  const p=first?ease:1-ease,q=1-p;
  const [a,b,c,d]=first?
    [[-59,-39],[-34,-39],[-42,3],[-19,3]]:
    [[-19,3],[-8,3],[0,-2],[0,-11]];
  const at=i=>q*q*q*a[i]+3*q*q*p*b[i]+3*q*p*p*c[i]+p*p*p*d[i];
  const slope=i=>q*q*(b[i]-a[i])+2*q*p*(c[i]-b[i])+p*p*(d[i]-c[i]);
  const x=slope(0),y=slope(1),length=Math.hypot(x,y);
  return [u+at(0),v+at(1),x/length,y/length];
}

export function staffCar(lanes){
  let car,phase,age,overnight;
  function remove(){
    const lane=lanes[car.lane],index=lane.indexOf(car);
    if(index>=0)lane.splice(index,1);
    car.lane=null;
  }
  function join(dir,s,speed){
    Object.assign(car,{lane:dir,s,speed,parked:false});
    lanes[dir].push(car);
    lanes[dir].sort((a,b)=>b.s-a.s);
  }
  function reset(carry){
    // A late handover can leave the car waiting for a gap at midnight.
    // A deliberate jump, on the other hand, abandons the old journey.
    if(carry&&car){overnight=true;return;}
    if(car?.lane)remove();
    car=null;phase='pending';age=0;overnight=false;
  }
  function clear(from,to){
    return !lanes.W.some(c=>c.s+c.length/2>from&&c.s-c.length/2<to);
  }
  function update(dt,standin,paired,arriving,leaving,resumed){
    if(!lanes||phase==='done'||(standin&&!overnight))return;
    const home=paired?25:17;
    if(overnight)leaving=home;
    if(phase==='pending'){
      if(arriving>approach)return;
      if(resumed&&leaving>home){phase='done';return;}
      car=fiesta();
      // Restore a visit in progress without spawning inside other traffic.
      if(arriving<=20)phase='parked';
      else{
        delete car.driverPose;
        let s=Math.min(turnAt,entry+(approach-arriving)*cruise);
        for(const c of lanes.E){
          const room=c.length/2+23;
          if(Math.abs(s-c.s)<room)s=c.s-room;
        }
        join('E',s,Math.min(cruise,Math.sqrt(190*(turnAt-s))));
        phase='approach';
      }
    }
    if(phase==='approach'&&car.s>=turnAt-.001){
      age+=dt;
      if(clear(80,190)){
        phase='turn';age=0;
      }
    }
    if(phase==='turn'){
      age+=dt;
      const pose=pullIn(age);
      // Release the queue as soon as the tail clears the eastbound lane.
      // The westbound lane still needs to give way until he backs in.
      if(car.lane&&pose[1]>-83)remove();
      if(!car.lane&&dt)car.speed=Math.hypot(pose[0]-car.driverPose[0],pose[1]-car.driverPose[1])/dt;
      car.driverPose=pose;
      if(age>=parking){
        Object.assign(car,fiesta());
        phase='parked';age=0;
      }
    }
    if(phase==='parked'&&leaving>=home){
      age+=dt;
      if(clear(exit-65,exit+46)){
        phase='home';
        car.cruise=15;
        join('W',exit,0);
      }
    }
    if(phase==='home'){
      if(!lanes.W.includes(car)){
        car=null;
        if(overnight)reset(false);
        else phase='done';
        return;
      }
      const radius=v+85;
      const angle=(car.s-exit)/radius*Math.PI/2;
      if(angle<Math.PI/2){
        car.driverPose=[u-radius*(1-Math.cos(angle)),v-radius*Math.sin(angle),-Math.sin(angle),-Math.cos(angle)];
      }else{
        delete car.driverPose;
        car.cruise=cruise;
      }
    }
  }
  function limit(c,dir){
    if(c===car&&dir==='E')return turnAt;
    if(dir!=='W')return Infinity;
    // Let the traffic already alongside clear. After a long wait a driver
    // leaves room, just as for passengers picked up at the station.
    if(phase==='turn')return 108-c.length/2;
    if(phase==='approach'&&age>2)return 80-c.length/2;
    if(phase==='parked'&&age>2)return exit-65-c.length/2;
    return Infinity;
  }
  return {reset,update,limit,get car(){return car;},
    get delayed(){return phase==='approach'||phase==='turn';}};
}
