import {position} from './geometry.mjs';
import {drawLocal} from './local-people.mjs';
import {drawVenueVisitor} from './venues.mjs';
import {fromHotel} from './hotel-path.mjs';
import {farmDoor,sill,passDoor} from './doors.mjs';
import {groundPoint,onPath} from './postbox.mjs';

// The meadow gate is south of the hotel. Keep to the east of the
// clubhouse car park, then skirt the show lodges to reach the smaller fire.
const hotel=[...fromHotel,[-151,-365],[-191,-365],[-207,-310]].map(p=>position(...p));
const meadow=[...hotel,position(-192,-250),position(-188,-216)];
const lawn=[...hotel,position(-266,-290),position(-338,-289)];
const farm=[sill(farmDoor,-9),sill(farmDoor,10),[1170,447],[1186,458],[1188,468],
  [1159,481],[1148,484],[1085,464],[1047,466]];
const people=[
  ['#e7a536',2,1,'beard','cap'],['#557acd',0,2,'bob','child'],
  ['#b83754',1,5,'bun'],['#378c85',3,0,'short','camera'],
  ['#8e699d',1,2,'ponytail'],['#ba6336',3,6,'curls','child'],
  ['#3b7c96',0,4,'bald','stick'],['#598544',1,3,'bob'],
  ['#99672f',1,4,'beard'],['#bdbbe1',2,1,'ponytail','child'],
  ['#4d85ba',3,2,'bob'],['#ba496c',0,0,'bun','camera'],
  ['#9462ae',3,2,'short','cap'],['#c66438',1,3,'short','child'],
  ['#508e70',0,6,'curls'],['#88643e',0,5,'beard','camera']
].map(([coat,skin,hair,cut,style],i)=>({id:520+i,coat,skin,hair,cut,style}));
const clamp=n=>Math.max(0,Math.min(1,n));
const mix=(a,b,t)=>a+(b-a)*t;
const spots=[[-30,-7],[-24,-12],[27,-10],[35,-3],[-27,10],[-18,14],[26,10],[12,17]];

function walkers(ctx,site,x,y,age,light,t,reduced,fire,visible){
  const large=site.size==='large',east=site.u>0;
  const route=east?farm:large?meadow:lawn;
  const travel=east?23:large?43:47;
  const group=[];
  for(let i=0;i<(large?8:4);i++){
    // Families set off together. The last pair arrive a little late.
    const timeIn=[-9,-7,-3,-1,6,8,14,16][i];
    const timeOut=site.duration-[16,14,3,5,23,21,11,9][i];
    const f=1+Math.min(age-timeIn,timeOut-age)/travel;
    if(f<=0)continue;
    const home=age>timeOut;
    const [dx,dy]=large?spots[i]:east?[[-27,4],[-23,-6],[18,13],[31,7]][i]:[[-28,-4],[-24,9],[26,-11],[33,-2]][i];
    const scale=large?1:.76;
    const end=[x+dx*scale,y+dy*scale];
    let q;
    if(f<1){
      const path=route.slice();
      // Cut round the back of the bonfire when going to the far side.
      if(east?dx<0:dx>0)path.push([x,y-23*scale]);
      const side=Math.sign(dx);
      path.push([x+side*34*scale,y-18*scale]);
      if(dy>0)path.push([x+side*34*scale,y+7*scale]);
      if(dy>15)path.push([x+side*21*scale,y+16*scale]);
      q=onPath([...path,end],f);
      if(home){q[2]*=-1;q[3]*=-1;}
    }else q=[...end,-dx,-dy];
    const [px,py,a,b]=q;
    if(!visible(px,py,19,30,12))continue;
    const pose=[...groundPoint(q),a/2-b,a/2+b];
    const person=people[(large?0:east?8:12)+i];
    const action=f<1?'walk':i===3&&age>4&&age%27<6?'photo':
      (i===1||i===5)&&age>0&&age%23<2?'wave':i===2||i===4?'talk':'stand';
    const near=fire*clamp((53-Math.hypot(px-x,2*(py-y)))/30);
    const bright=light+(1-light)*near*.77;
    group.push({y:py,draw(){
      if(near>.02){
        // Long shadows point away from the stack.
        ctx.fillStyle='rgba(16,12,28,'+(.14*near)+')';
        for(let k=1;k<=12;k++)ctx.fillRect(Math.round(px+(px-x)*k/36-2),Math.round(py+(py-y)*k/36),5,1);
      }
      if(east)passDoor(ctx,farmDoor,q,light,()=>drawLocal(ctx,pose,bright,t,person,action,reduced));
      else drawVenueVisitor(ctx,pose,bright,t,person,action,reduced,false,'hotel');
      if(near>.08&&f>=1){
        const face=dx>0?-1:1;
        const h=person.style==='child'?6:9;
        ctx.fillStyle='rgba(255,169,69,'+(.8*near)+')';
        ctx.fillRect(Math.round(px)+face*3,Math.round(py)-h-3,1,3);
        ctx.fillRect(Math.round(px)+face*2,Math.round(py)-h,1,3);
      }
    }});
  }
  return group;
}

// All measurements below are native scenery pixels. Each layer of the
// stack rests across the last. Ends char and sink into the ash as it burns.
function stack(ctx,x,y,scale,sink,heat,light,seed) {
  const night=light<.5;
  const wood=night?['#302332','#563435','#845643','#ae7c53']:['#472825','#885033','#ca8b56','#eab474'];
  const dark=['#1e1725','#33242b','#554142','#775454'];
  const red=['#492226','#a03320','#f45e21','#ffb437'];
  const palette=sink>.61?dark:wood;
  const size=13*scale;
  function billet(x0,y0,x1,y1,pal,n) {
    const steps=Math.max(1,Math.round(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));
    for(let i=0;i<=steps;i++){
      const a=Math.round(x+mix(x0,x1,i/steps)),b=Math.round(y+mix(y0,y1,i/steps));
      ctx.fillStyle=pal[0];ctx.fillRect(a,b,2,3);
      ctx.fillStyle=pal[i===steps?3:1];ctx.fillRect(a,b,2,2);
      ctx.fillStyle=pal[(i+n)%7>0?2:1];ctx.fillRect(a,b,2,1);
    }
  }
  const tiers=scale===1?5:3;
  for(let i=0;i<tiers;i++){
    const sign=i%2?1:-1,r=size-i*.9;
    const base=-1-(1-sink)*i*2.7;
    const ends=[sign*(r+1),base,(i%3)-1,base+r*.5];
    billet(0,base-r*.5,-sign*r,base,palette,i);
    billet(-sign*r,base,0,base+r*.5,palette,i+5);
    billet(...ends,palette,i+3);
    if(heat>0) {
      ctx.save();ctx.globalAlpha*=heat*.92;
      billet(...ends,red,i+4);ctx.restore();
    }
  }
  for(let i=0;i<(scale===1?7:4);i++){
    const theta=i*2.4+seed;
    const a=Math.sin(theta)*size,b=Math.cos(theta)*size*.43;
    const top=-(1-sink)*(16+3*Math.sin(i))*scale;
    billet(Math.round(a*.11+i%3),top,a,b,palette,i);
  }
}

function glow(ctx,x,y,r,aspect,strength,centre,edge){
  if(strength<=0)return;
  ctx.save();ctx.globalAlpha*=strength;
  ctx.translate(x,y);ctx.scale(1,aspect);
  const g=ctx.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,centre);g.addColorStop(.48,edge);g.addColorStop(1,'#ec562000');
  ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r);
  ctx.restore();
}

function smoke(ctx,x,y,scale,t,heat){
  ctx.save();
  const alpha=ctx.globalAlpha;
  for(let j=0;j<18;j++){
    const p=(t*.22+j/18)%1;
    const x0=Math.round(x+scale*(p*p*38+4*Math.sin(j*1.5+p*6)+4*Math.sin(p*9-t*.47)));
    const y0=Math.round(y-(8+68*p)*scale);
    const w=Math.ceil(scale*(2+7*p));
    ctx.globalAlpha=alpha*.18*heat*(1-p);
    ctx.fillStyle=p<.2?'#df9164':j%2?'#c0b9b1':'#838698';
    ctx.fillRect(x0-w,y0-w,2*w,w+2);
    ctx.fillRect(x0-w+2,y0-w-2,Math.max(1,2*w-4),w+6);
  }
  ctx.restore();
}

function flame(ctx,x,y,scale,t,strength){
  const wind=.75+.45*Math.sin(t*1.4);
  const count=scale===1?12:8;
  for(let i=0;i<count;i++){
    const seed=i*2.39;
    const horizontal=Math.sin(seed);
    const base=y+Math.cos(seed)*scale*4;
    const centre=x+horizontal*scale*10;
    const h=Math.ceil((36-14*Math.abs(horizontal))*(.85+.18*Math.sin(t*6+seed)+.1*Math.sin(t*12+seed))*scale*strength);
    const width=scale*(3+2*Math.cos(i*2))*Math.sqrt(strength);
    for(let j=0;j<h;j++){
      const p=j/h;
      const dx=p*(wind*5+3*Math.sin(t*5-7*p+seed)+1.7*Math.sin(seed+t*8-p*13));
      const half=Math.max(0,Math.round(width*(1-p)*(.9+.2*Math.cos(p*11-6*t+seed))));
      const left=Math.round(centre+dx),b=Math.round(base-j);
      ctx.fillStyle=p>.84?'#f44714':p>.6?'#ff7212':'#ffa515';
      ctx.fillRect(left-half,b,2*half+1,1);
      if(half>0&&p<.8) {
        ctx.fillStyle=p<.34?'#fff6a0':p<.56?'#ffde45':'#ffaf1e';
        ctx.fillRect(left-half+1,b,2*half-1,1);
      }
    }
  }
  for(let i=0;i<19*scale;i++){
    const p=(i*.618+t*(.39+.11*Math.cos(i)))%1;
    const x0=x+scale*(Math.sin(i*3.45)*(8+p*6)+15*p*p+3*Math.cos(i+p*10));
    const y0=y-scale*(p*57+3*Math.sin(i))*Math.sqrt(strength);
    ctx.fillStyle=p<.55?'#ffed7d':p<.8?'#ff9d2c':'#dc4a28';
    ctx.fillRect(Math.round(x0),Math.round(y0),1,p<.45?2:1);
  }
}

export function drawBonfire(ctx,site,age,light,seconds,reduced=false){
  if(age< -180||age>=site.duration+105)return;
  const {e,f}=ctx.getTransform();
  const visible=(x,y,w,above,below)=>x+e>=-w&&y+f>=-below&&x+e<=ctx.canvas.width+w&&y+f<=ctx.canvas.height+above;
  const [x,y]=position(site.u,site.v);
  const scale=site.size==='large'?1:.68;
  const t=(reduced?0:Math.floor(seconds*12)/12)+(site.seed%997)/43;
  const burn=age/site.duration;
  const flameHeight=clamp(Math.min(age/7,(.88-burn)/.31));
  const embers=clamp(Math.min(age/6,(1-burn)/.2));
  const sink=clamp((burn-.39)/.55);
  const strength=(flameHeight*.8+embers*.2)*(.92+.05*Math.sin(t*5)+.03*Math.cos(t*9));
  const group=walkers(ctx,site,x,y,age,light,t,reduced,strength,visible);
  if(visible(x,y,64,88,34)){
    const opacity=ctx.globalAlpha*clamp(Math.min((age+180)/5,(site.duration+105-age)/15));
    ctx.save();
    ctx.globalAlpha=opacity;
    glow(ctx,x,y,57*scale,.51,strength*(1-.43*light),'#ffb734ee','#ff8b27a5');
    const size=14*scale;
    for(let j=-Math.ceil(size/2);j<=size/2;j++){
      const r=Math.round(size*Math.sqrt(Math.max(0,1-(2*j/size)**2)));
      ctx.fillStyle='#3426349d';ctx.fillRect(x-r,y+j,2*r,1);
    }
    const smokeLevel=clamp(Math.min(age/5,(.97-burn)/.32));
    if(smokeLevel>0)smoke(ctx,x,y,scale,t,smokeLevel);
    ctx.restore();

    group.push({y,draw(){
      ctx.save();
      ctx.globalAlpha=opacity;
      stack(ctx,x,y,scale,sink,embers,light,site.seed%11);
      if(strength>0){
        glow(ctx,x,y-11*scale,34*scale,1.1,strength,'#fff57eac','#ff671f55');
        if(flameHeight>.02)flame(ctx,x,y,scale,t,flameHeight);
      }
      for(let i=0;i<65*scale;i++){
        const a=Math.cos(i*2.16)*size*(.65+.46*Math.sin(17*i));
        const b=Math.sin(i*2.16)*size*.47;
        const bright=Math.sin(t*3+i)>.3;
        ctx.globalAlpha=opacity*clamp(Math.max(sink*.93,embers));
        ctx.fillStyle=embers>.05&&bright?'#ffa12b':embers>.15?'#b4331b':i%4?'#44393b':'#92817c';
        ctx.fillRect(Math.round(x+a),Math.round(y+b),i%2?2:1,1);
      }
      ctx.restore();
    }});
  }
  group.sort((a,b)=>a.y-b.y);
  for(const member of group)member.draw();
}
