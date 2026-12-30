import {stationBay} from './night-shift.mjs';
import {drawLocalVehicle} from './local-vehicles.mjs';
import { position, width } from './geometry.mjs';
import { gatePose, watchStep } from './gate-crew.mjs';
import { crossingVisible } from './crossing.mjs';

// Small hand-keyed work gestures. Each frame gives an elbow and a glove
// relative to one shoulder. Fold the arm back, then sweep out decisively.
const sweep = [
  [2, 1, 3, 4],
  [2, 1, 3, 4],
  [3, 1, 4, 4],
  [3, 0, 6, 2],
  [3, -1, 6, -1],
  [3, -1, 5, -3],
  [2, -2, 4, -3],
  [2, -1, 2, 1],
];
const stride = [
  [-3, 1, 2, 0],
  [-2, 2, 1, 0],
  [0, 2, 0, 0],
  [1, 1, -1, 0],
  [2, 0, -3, 1],
  [1, 0, -2, 2],
  [0, 0, 0, 2],
  [-1, 0, 1, 1],
];

export function drawKeeper(ctx, [u, v, du = 1, dv = 0, z = 0], light, time, action, reduced = false,
  { keith = false, grip = null, bag = false, relief = false } = {}) {
  const [x, y] = position(u, v, z);
  const facing = du + dv >= 0 ? 1 : -1;
  const back = dv < du;
  const walking = action === 'walk' || action === 'carry';
  const tea = action==='brew' || action==='sip' || action==='carry';
  const waving = action === 'shoo';
  const frame = reduced ? 0 : Math.floor(time * (walking ? 14 : 12)) % 8;
  const lean = !reduced && waving && frame >= 3 && frame <= 5 ? 1 : 0;
  const shoulder = walking && !reduced && frame % 4 === 0 ? 9 : 10;
  const night = light < 0.42;
  const ink = '#101927',
    navy = night ? '#1c3049' : '#213759';
  const blue = night ? '#34527d' : '#3e6797';
  const vest = relief ? '#f6cc24' : keith ? (night ? '#cefa36' : '#e1fa29') : (night ? '#ff661c' : '#ff791a'),
    seam = relief ? '#c57012' : keith ? (night ? '#648a19' : '#7c991b') : (night ? '#af381f' : '#cf451c');
  const tape = '#ffffdf',
    silver = night ? '#c2d3e4' : '#afc4ce';
  const glove = '#ffebb2',
    skin = night ? '#d2936b' : '#ffbf82';
  const dot = (a, h, colour, w = 1, d = 1) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x + (facing > 0 ? a : 1 - a - w), y - h, w, d);
  };
  const line = (a, b, c, d, colour, w = 1) => {
    const n = Math.max(1, Math.abs(c - a), Math.abs(d - b));
    for (let i = 0; i <= n; i++)
      dot(Math.round(a + ((c - a) * i) / n), Math.round(b + ((d - b) * i) / n), colour, w);
  };

  dot(-3, 0, '#080e2359', 9);
  dot(-2, 1, '#070a1450', 6);
  const feet = walking && !reduced ? stride[frame] : [-2, 0, 1, 0];
  for (const j of [2, 0]) {
    const boot = feet[j],
      rise = feet[j + 1];
    const hip = j ? 0 : -2;
    line(hip, 5, boot, rise + 1, j ? navy : blue, 2);
    dot(boot, rise + 1, navy, 2);
    dot(boot, rise, ink, 3);
  }

  function arm(hand, [ex, ez, hx, hz], stop = false) {
    const origin = lean + hand * 2 - (hand < 0 ? 1 : 0);
    const elbow = origin + hand * ex,
      wrist = origin + hand * hx;
    line(origin, shoulder, elbow, shoulder + ez, navy, 2);
    line(elbow, shoulder + ez, wrist, shoulder + hz, blue, 2);
    dot(elbow, shoulder + ez, silver, 2);
    dot(wrist, shoulder + hz + 1, skin, 2, 2);
    dot(wrist, shoulder + hz + 1, glove, 2);
    if (stop) {
      dot(wrist, shoulder + hz + 2, glove, 2);
      dot(wrist - 1, shoulder + hz + 1, skin);
    }
  }

  // Anchor one glove to the rail in world space. Only the elbow and the
  // free arm follow the walking cycle, so the grip never bobs off the gate.
  const [gx, gy] = grip ? position(...grip) : [x, y];
  const wrist = (gx - x) * facing;
  const holding = !grip ? 0 : wrist < 0 ? -1 : 1;
  if (holding !== 1) {
    if (tea) arm(1,action==='sip'?[2,0,1,2]:[2,-3,3,-1]);
    else if (waving) arm(1, sweep[reduced ? 3 : frame]);
    else if (walking) arm(1, [0, -2, 1 - feet[2], -4]);
    else if (action === 'idle' || action === 'cap' || action==='collar' || grip) arm(1, [1, -2, 0, -4]);
    else arm(1, [3, 0, 4, 2], true);
  }

  // Reflective braces, waistband and a navy collar.
  const body = (a, h, colour, w, d) => dot(lean + a, shoulder + h, colour, w, d);
  body(-2, 0, seam, 6, 6);
  body(-1, 0, vest, 5, 5);
  body(-1, 0, silver, 1, 4);
  body(2, 0, tape, 1, 4);
  body(0, 0, navy, 2);
  body(-2, -3, silver, 6);
  body(0, -3, tape, 4);
  body(0, -4, vest, 3);
  if (!back) body(1, -1, seam, 1, 2);

  // Three-quarter profile and a short-peaked railway cap.
  body(-1, 4, back ? '#684135' : skin, 4, 4);
  body(-1, 3, '#704534', 1, 2);
  body(-1, 2, skin);
  body(2, 3, back ? skin : ink);
  if (!back) {
    body(3, 2, skin);
    body(1, 1, '#88462d', 2);
  }
  body(-1, 6, keith ? seam : navy, 4);
  body(-2, 5, keith ? '#135448' : ink, 6);
  body(-1, 6, keith ? vest : blue, 3);
  body(0, 5, keith ? tape : '#ffb52e');
  body(1, 4, keith ? '#145547' : ink, 4);
  if(relief){
    // The stand-in keeps a dark woolly hat on, even in August.
    body(-2,6,ink,6,2);
    body(-1,7,blue,4);
    body(-2,5,navy,6);
    body(1,4,back?'#777466':skin,3);
    if(!back){body(-1,1,'#b7b3ac',4,2);body(1,2,'#746552',2);}
    body(-2,-2,navy,2);
  }
  if(action==='cap') arm(1,[3,0,1,4]);
  if(action==='collar')arm(1,[2,-2,-1,0]);
  if (holding !== -1) {
    if (tea) arm(-1,[1,-3,2,-1]);
    else if (waving) arm(-1, sweep[reduced ? 0 : (frame + 1) % 8]);
    else if (action==='collar') arm(-1,[2,-2,-2,0]);
    else if (walking) arm(-1, [1, -2, 1 + feet[0], -4]);
    else arm(-1, [1, -2, 0, -4]);
  }
  if (holding) {
    const reach = holding * (wrist - lean - (holding === 1 ? 2 : -3));
    const height = y - gy - shoulder;
    const bend = Math.abs(reach) < 4 ? 2 : 1;
    arm(holding, [Math.max(1, Math.round(reach / 2)), Math.round(height / 2) - bend, reach, height]);
    dot(wrist, shoulder + height, glove, 2);
    dot(wrist, shoulder + height - 1, ink, 2);
  }
  if(bag) {
    line(2,11,-3,6,'#69381f');
    dot(-6,7,ink,6,6);
    dot(-5,7,'#ae6534',5,5);
    dot(-5,5,'#713b28',5);
    dot(-3,5,'#ffc25b',1,2);
  }
}

// Upper door in signalBox (draw-scenery.mjs). The leaf swings inwards
// round the right jamb. Its edge passes out of sight behind that jamb.
const [hingeX,hingeY]=position(-93,-43,28);
function throughDoor(ctx,step,light,reduced,paint){
  if(step<=0)return;
  if(step>=1)return paint(ctx,0,1);
  const swing=reduced?1:Math.min(1,step*3,(1-step)*3);
  const angle=swing*Math.PI*.25;
  const leaf=Math.round(9*(Math.cos(angle)-Math.sin(angle)));
  const slope=(Math.cos(angle)+Math.sin(angle))*.5;
  const lintel=i=>hingeY-Math.ceil(i*.5)-14;
  for(let i=0;i<9;i++){
    const x=hingeX-i,y=lintel(i);
    ctx.fillStyle=light>.45?'#172125':'#101624';
    ctx.fillRect(x,y,1,14);
    if(i>=leaf)continue;
    // Clip the glazed panel against the fixed lintel as it turns.
    const j=Math.floor(9*i/leaf),bottom=hingeY-Math.round(j*slope);
    ctx.fillStyle=light>.45?'#2b3535':'#202f3c';
    ctx.fillRect(x,y,1,bottom-y);
    if(j>=2 && j<=6){
      ctx.fillStyle=light>.45?'#577168':'#e6a755';
      ctx.fillRect(x,Math.max(y,bottom-12),1,Math.min(8,bottom-4-y));
    }
    if(i===leaf-1){
      ctx.fillStyle=light>.45?'#adbaa4':'#657e82';
      ctx.fillRect(x,y,1,bottom-y);
    }
  }
  // Reveal just the part of the sprite that has crossed the threshold.
  // Keep the bag, shadow and both mugs inside the same pixel mask.
  const behind=Math.max(0,Math.round(10-step*17));
  const right=hingeX+1-leaf+Math.round(Math.max(0,step-.55)*36);
  const outside=Math.max(0,(step-.6)/.4);
  const duck=Math.round(behind/2+3*Math.max(0,Math.min(1,1.5-outside*2)));
  const doorway={
    set fillStyle(c){ctx.fillStyle=c;},
    fillRect(x,y,w,h){
      for(let a=Math.max(x,hingeX-8-Math.round(14*outside));a<Math.min(x+w,right);a++){
        const top=behind?Math.max(y+duck,lintel(hingeX-a)):y+duck;
        const bottom=duck?Math.min(y+duck+h,hingeY):y+h;
        if(top<bottom)ctx.fillRect(a,top,1,bottom-top);
      }
    }
  };
  paint(doorway,behind,outside);
}

// Walk the same two flights and landings used by signalBox in draw-scenery.
// The last point is on the verge, outside both car lanes and the gate swing.
const route = [
  [0.09, -94, -47, 28],
  [0.16, -95, -41, 28],
  [0.38, -95, -61, 14],
  [0.49, -103, -61, 14],
  [0.78, -103, -41, 0],
  [0.87, -104, -36, 0],
  [1, -109, -32, 0],
];

export function drawKeeperTrip(ctx, keeper, light, reduced = false, { keith = false, bag = false, relief = false } = {}) {
  const { progress, requested, atRoad } = keeper;
  if (progress === 0) return;
  const t = progress;
  if (t >= 1) {
    // A couple of emphatic sweeps, then stop the next driver.
    const shoo = !keeper.quiet && atRoad % 4.2 < 2.04;
    const action = keeper.quiet ? (keeper.linger && !requested ? 'cap':'idle') : shoo ? 'shoo' : 'stop';
    drawKeeper(ctx, [-109, -32, -1, shoo ? 0.48 : -0.7, 0], light, atRoad, action, reduced, { keith, bag, relief });
    return;
  }
  const i = Math.max(1,route.findIndex(([p]) => p >= t));
  const [t0, u0, v0, z0] = route[i - 1],
    [t1, u1, v1, z1] = route[i];
  const q = Math.max(0,(t - t0) / (t1 - t0));
  const u = u0 + (u1 - u0) * q,
    v = v0 + (v1 - v0) * q;
  const z = z0 + (z1 - z0) * q;
  const forward = requested ? 1 : -1;
  // Match his footfalls to the distance covered, including on the return trip.
  const walkTime = (requested ? progress : 1 - progress) * 1.65;
  throughDoor(ctx,t/.16,light,reduced,(layer,behind)=>{
    drawKeeper(layer, [u+behind,v,(u1-u0)*forward,behind?0:(v1-v0)*forward,z], light,walkTime,'walk',reduced,{keith,bag,relief});
  });
  // Paint the front handrail over his boots as he walks behind it.
  const post = (u, v, z, h) => {
    const [x, y] = position(u, v, z);
    ctx.fillStyle = light > 0.5 ? '#2b564e' : '#1a3840';
    ctx.fillRect(x, y - h, 1, h + 1);
    ctx.fillStyle = light > 0.5 ? '#739585' : '#41606b';
    ctx.fillRect(x, y - h, 1, 1);
  };
  if (t < 0.49) {
    for (let j = 0; j < 11; j++) post(-100, -43 + j, 33, 1);
    for (let j = 0; j < 20; j++) post(-99, -61 + j, 20 + (14 * j) / 19, 1);
  }
  if (t < 0.78) {
    for (let j = 0; j < 20; j++)
      post(-106, -60 + j, 20 - (14 * j) / 19, j === 0 || j === 9 || j === 19 ? 6 : 1);
  }
}

// Both men cross at the corner, on the road side of the two lamp posts.
// Keith takes the driver's door. Alan goes round the boot to the nearside.
const [bayU,bayV]=stationBay;
const toCar=[[-109,-71],[-148,-71],[-161,-74],[-210,-74],[bayU+7,bayV-1]];
const passenger=[...toCar,[bayU+7,bayV+13],[bayU-7,bayV+13],[bayU-7,bayV-1]];
function walkToCar(distance,driver,sign){
  const path=driver?toCar:passenger;
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[u,v]=path[i];
    const length=Math.hypot(u-a,v-b);
    if(distance<=length){
      const f=distance/length;
      return [a+(u-a)*f,b+(v-b)*f,(u-a)*sign,(v-b)*sign];
    }
    distance-=length;
  }
  // Duck behind the roof as he gets in. Reverse the gesture on arrival.
  if(driver&&distance<14){
    const f=distance/14;
    return [bayU+7-6*f,bayV-1,-sign,0,-8*f];
  }
}

// The pavement along Boardsides runs behind the brick signal box.
// Keep the journey on the village clock so it survives a reload.
function staffWalk(ctx,crew,light,reduced,behindBox){
  // The traffic renderer owns the Fiesta while it is in either lane.
  let atBay=behindBox&&crew.car&&!crew.car.lane&&ctx.getTransform;
  function drawCar(){
    drawLocalVehicle(ctx,crew.car.driverPose,light,0,crew.car,reduced);
    atBay=false;
  }
  const onWayIn=crew.arriving>=0;
  const shift=onWayIn?crew.arriving:crew.leaving;
  const handover=crew.handover;
  // Relief walks right in from the edge of the map, round the box and
  // up the stairs before either leaves. They stay behind if a job runs over.
  if(handover>0&&handover<78&&((handover>=7)===behindBox))
    outside(handover,true,false,false,true);
  if(shift>=0&&(shift>=7)===behindBox)outside(shift,onWayIn,true,!crew.standin,crew.standin);
  if(crew.paired&&!onWayIn&&shift>=2.4&&((shift-2.4>=7)===behindBox))
    outside(shift-2.4,false,false,true,false);
  if(atBay)drawCar();
  function outside(t,inwards,keith,ride,relief){
    if(t>78)return;
    const kit={keith,bag:true,relief};
    if(t<3.2) {
      drawKeeperTrip(ctx,{progress:t/3.2,requested:!inwards,quiet:true},light,reduced,kit);
      return;
    }
    const pause=!relief&&t>=5.15&&t<6.4;
    const d=(t-3.2-(relief?0:Math.max(0,Math.min(t-5.15,1.25))))*17;
    const sign=inwards?-1:1;
    const pose=d<39?[-109,-32-d,0,-sign]:ride?walkToCar(d-39,keith,sign):[-109+(d-39),-71,sign,0];
    if(!pose||position(pose[0],pose[1])[0]>width+8)return;
    if(atBay&&pose[1]-pose[0]>bayV-bayU)drawCar();
    if(pause){pose[2]=.5;pose[3]=1;}
    drawKeeper(ctx,pose,light,t,pause?'cap':'walk',reduced,kit);
  }
}

function betweenTrains(ctx,crew,light,reduced){
  const t=crew.straighten,q=crew.quiet;
  if(t<0&&q<0)return;
  function stand(age,length,keith,action){
    if(age<=0||age>=length)return;
    const step=Math.min(1,age,length-age);
    throughDoor(ctx,step,light,reduced,(layer,behind,outside)=>{
      const u=-94+behind-(keith?1:3)*outside;
      const v=-47+(keith?-3:10)*outside;
      const glance=!keith&&q>10&&q<11.4;
      drawKeeper(layer,[u,v,glance?0:1,glance?-1:.35,keith?28-2*outside:28],light,age,step<1?'walk':action,reduced,{keith});
    });
  }
  if(t>=0){
    const action=t>=2&&t<3.5||t>7&&t<8?'cap':t>=4.3&&t<6.3?'collar':'idle';
    stand(t,11,false,action);
  }else{
    stand(q-2,14,true,'idle');
    stand(q,18,false,'idle');
  }
  landingRail(ctx,light);
}

function onLanding(ctx,crew,light,reduced) {
  const t=crew.leaving;
  if(!crew.watching || t<2.35 || t>10.8)return;
  // An aborted wave. He is back behind the door by the time Keith turns.
  const first=t<5.2;
  const step=watchStep(t);
  if(step<=0)return;
  const action=step<1?'walk':(first && t>4.05 || !first && t>9.65)?'cap':'idle';
  const look=first?-1:1;
  throughDoor(ctx,step,light,reduced,(layer,behind,outside)=>{
    drawKeeper(layer,[-94+behind-outside*2,-47+outside*7,look,first?0:-.5,28],light,t,action,reduced);
  });
  landingRail(ctx,light);
}
function landingRail(ctx,light) {
  for(let j=0;j<11;j++){
    const [x,y]=position(-100,-43+j,34);
    ctx.fillStyle=light>.5?'#385e56':'#234248';
    ctx.fillRect(x,y,1,2);
  }
}

// Two mugs. The green one comes back in just as full as it went out.
function teaBreak(ctx,t,light,reduced,oneMug) {
  const step=Math.min(1,t,13-t);
  throughDoor(ctx,step,light,reduced,(layer,behind,outside)=>{
    serveTea(layer,t,light,reduced,step,-94+behind-outside*3,-47+outside*8,oneMug);
  });
  landingRail(ctx,light);
}
function serveTea(ctx,t,light,reduced,step,u,v,oneMug) {
  const [x,y]=position(u,v,28);
  const returning=t>=11;
  const lookInside=t>4 && t<6 || t>8 && t<10;
  const sip=t>6.4 && t<7.7;
  drawKeeper(ctx,[u,v,lookInside||returning?1:-1,0,28],light,t,step<1?'carry':sip?'sip':'brew',reduced);
  function mug(a,b,colour) {
    ctx.fillStyle='#16283b';
    ctx.fillRect(a-1,b,6,5);
    ctx.fillStyle=colour;
    ctx.fillRect(a,b,4,4);
    ctx.fillRect(a+4,b+1,2,2);
    ctx.fillStyle='#fff9dc';
    ctx.fillRect(a,b,4,1);
    if(reduced)return;
    for(let i=0;i<3;i++){
      const height=(Math.floor(6*t)+i*2)%7;
      ctx.fillStyle=height>4?'#f0f4ff55':'#f0f4ffab';
      ctx.fillRect(a+1+Math.round(Math.sin(height+t)),b-height-1,1,2);
    }
  }
  mug(x+(sip?-5:-7),y-(sip?14:10),'#fa793b');
  if(!oneMug)mug(x+3,y-10,'#72d493');
}

export function drawCrew(ctx,crew,light,reduced,front) {
  // The walk to and from the car can be visible away from the crossing.
  if(!front)staffWalk(ctx,crew,light,reduced,false);
  if(!crossingVisible(ctx))return;
  const relief=crew.paired&&crew.leaving>=0;
  if(crew.walking) {
    const worker=gatePose(crew,front);
    if(!worker)return;
    const {pose,action,grip,time}=worker;
    const keith=!front&&!crew.solo;
    drawKeeper(ctx,pose,light,time,action,reduced,{keith,grip,relief:relief||keith&&crew.standin});
  } else if(!front) {
    drawKeeperTrip(ctx,crew.keith,light,reduced,{keith:true,relief:crew.standin});
    // A call while he is already on the landing starts from there.
    const progress=crew.alan.progress;
    const start=crew.landingStart||0;
    drawKeeperTrip(ctx,{...crew.alan,
      progress:progress+.16*start*Math.max(0,1-progress/.38),
      requested:crew.alan.requested||crew.keith.requested},light,reduced,{relief});
    betweenTrains(ctx,crew,light,reduced);
    onLanding(ctx,crew,light,reduced);
    if(crew.tea>=0)teaBreak(ctx,crew.tea,light,reduced,crew.standin);
  }
}
export function drawHomeward(ctx,crew,light,reduced) {
  staffWalk(ctx,crew,light,reduced,true);
}
