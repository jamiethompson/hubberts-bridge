import {drawLocalVehicle} from './local-vehicles.mjs';
import {position} from './geometry.mjs';
import {stationBay} from './night-shift.mjs';

// Centres, not top left corners. The long axis follows each painted bay.
// Keep the hall forecourt for arrivals. Leave the cottage gates, the pub
// apron and the strip along the back of the Elms Farm roof clear.
export const bays=[
  // Appletree. One empty bay between the two groups.
  [-390.5,-365.5,0, 1,3],[-375.5,-365.5,0,-1,2,true],[-360.5,-365.5,0, 1,5],
  [-330.5,-365.5,0,-1,0],[-315.5,-365.5,0, 1,1],
  [-30,-331,1,0,0],[-3,-331,-1,0,2,true],  // hall, east of the tree canopy
  stationBay,
  [-43,-149,0,-1,4],                        // yard
  [425,-322,0,1,0],                         // Elms Farm, beside the solar shed
  [48,255,-1,0,0,true],
  [-314,262,0,1,1],[-294,261,0,-1,0],[-263,260,0,1,3], // inn
  // North row by the driving range. Empty gaps keep access to reception.
  [-435.5,-413.5,0,1,0],[-420.5,-413.5,0,-1,4],[-405.5,-413.5,0,1,1],
  [-375.5,-413.5,0,-1,3],[-345.5,-413.5,0,1,0,true],[-330.5,-413.5,0,1,5],
  [-285.5,-413.5,0,-1,2],[-270.5,-413.5,0,1,0],
  // Hotel parking on the Langrick side, never in the drop-off spur.
  [-170.5,-674.5,1,0,2],[-170.5,-629.5,-1,0,0],[-170.5,-614.5,1,0,3],
  [-170.5,-584.5,-1,0,5],
  [-217,380,1,0,1]                          // brick cottage
];
// Neighbouring cars overlap in projection. Keep the public indices stable
// for walkers returning to their cars, and sort only the render list.
// The crew draws Keith's car in front of him as he gets into the far door.
const farToNear=bays.filter(bay=>bay!==stationBay).sort(([u,v],[a,b])=>(v-u)-(b-a));
export function drawParking(ctx,light){
  const {e,f}=ctx.getTransform();
  for(const [u,v,a,b,colour,long] of farToNear){
    const [x,y]=position(u,v);
    if(x+e< -20||x+e>ctx.canvas.width+20||y+f< -14||y+f>ctx.canvas.height+23)continue;
    drawLocalVehicle(ctx,[u,v,a,b],light,0,{kind:long?'tourer':'hatch',length:long?23:20,colour,parked:true,speed:0},true);
  }
}
