// A rare late turn. The Fiesta sits on the strip beyond the end of
// platform two. Only rejoin Boardsides once both doors have shut and
// there's a real gap in the westbound lane.
const origin=-258;
export function nightShift(lane){
  let car,joined=false,overnight=false;
  function reset(carry){
    // Midnight can come and go while the hatch is still queueing at
    // Boardsides. Only a deliberate time jump should clear that queue.
    if(carry&&car){overnight=true;return;}
    overnight=false;
    if(joined&&lane?.includes(car))lane.splice(lane.indexOf(car),1);
    car=null;
    joined=false;
  }
  function update(paired,arriving,leaving,resumed){
    if(!paired&&!overnight||joined&&!car)return;
    if(overnight)leaving=26;
    if(joined){
      if(!lane.includes(car)){car=null;overnight=false;return;}
      const f=Math.min(1,(car.s-origin)/44);
      car.edge=18*(1-f*f*(3-2*f));
      car.turnOut=-18*6*f*(1-f)/44;
      return;
    }
    if(arriving>22&&!overnight)return;
    // Past journeys are not re-enacted when visiting the end of the day.
    if(resumed&&!overnight&&leaving>25){joined=true;car=null;return;}
    car??={kind:'hatch',colour:0,length:20,speed:0,cruise:49,
      lane:'W',s:origin,staffLift:true,parked:true,edge:18,turnOut:0};
    if(leaving<25||!lane)return;
    if(lane.some(c=>c.s+c.length/2>origin-72&&c.s-c.length/2<origin+35))return;
    car.parked=false;
    lane.push(car);
    lane.sort((a,b)=>b.s-a.s);
    joined=true;
  }
  return {reset,update,get car(){return car;}};
}
