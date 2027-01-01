import {windAt,drawFlags,foliage} from './wind.mjs';
import {makeClub} from './golf-club.mjs';
import {groupFrame} from './golf-frame.mjs';
import {drawGolfer} from './golf-art.mjs';
import {drawGolf} from './golf-render.mjs';
import {readCanopy} from './golf-canopy.mjs';
import {drawRangeLights} from './park.mjs';
import {drawNeighbours} from './neighbours.mjs';
import {drawLooseDog} from './loose-dog.mjs';
import {drawVerges} from './verges.mjs';
import {drawErrands} from './errands.mjs';
import {drawParking} from './parked.mjs';
import {hitsRoadworks} from './street-art.mjs';
import {drawLocalVehicle} from './local-vehicles.mjs';
import {drawDrive} from './school-drive.mjs';
import {driveway,shuttle} from './school-run.mjs';
import {celebrations} from './celebrations.mjs';
import {sceneLight,gameClock} from './weather.mjs';
import {drawHalloween} from './halloween.mjs';
import {drawFireworks} from './fireworks.mjs';
import {drawBonfire} from './bonfire-art.mjs';
import {beginDoorFrame} from './doors.mjs';
import {drawChips} from './chips.mjs';
import {drawVenues,drawVenueDoors} from './venues.mjs';
import {drawCamp} from './camp.mjs';
import {drawLancasterShadow,drawLancaster} from './lancaster.mjs';
import {drawPub,pubStatus} from './pub.mjs';
import {drawNavigation} from './navigation.mjs';
import {drawFields} from './fields.mjs';
import { width, height, position, west, sceneryRegion } from './geometry.mjs';
import {bindMapClicks,mapZoom} from './map-zoom.mjs';
import { lamps } from './lamps.mjs';
import { drawGates } from './crossing.mjs';
import { makeTraffic, vehiclePose } from './traffic.mjs';
import { stops, clock, boarding, alighting, trips } from './village.mjs';
import { drawBus } from './local-bus.mjs';
import { residents } from './residents.mjs';
import { drawLocal } from './local-people.mjs';
import { drawTrain,spriteBounds } from './trains.mjs';
import { atPlatform, needsCrossing, CLEAR_ROAD } from './game.mjs';

const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
const stop = { 1: -6, 2: 22 };
const worldCentre = position(-60, -9);
// The platform lamps stand in front of Boardsides but behind the trains.
// Restore the head and post from the lit scenery after drawing road users.
const platformLamps=[position(-25,-48,5),position(98,-48,5)];
function drawPlatformLamps(ctx,background,left,top){
  for(const [x,y] of platformLamps){
    if(x+7<=left || x-1>=left+ctx.canvas.width || y-3<=top || y-23>=top+ctx.canvas.height)continue;
    const {canvas,left:bx,top:by}=background;
    ctx.drawImage(canvas,x-bx-1,y-by-23,8,3,x-1,y-23,8,3);
    ctx.drawImage(canvas,x-bx,y-by-20,2,17,x,y-20,2,17);
  }
}
const homeZoom = 1;
const get = (id) => document.getElementById(id);
function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d');
}

function lightLayer(view,{left,top,cols,rows}) {
  view.clearRect(0,0,cols,rows);
  view.save();
  view.translate(-left,-top);
  view.globalCompositeOperation = 'lighter';
  for (const {
    at: [x, y],
    radius: r,
    colour,
  } of lamps) {
    if(x+r<=left||x-r>=left+cols||y+r<=top||y-r>=top+rows)continue;
    const g = view.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, colour + '76');
    g.addColorStop(0.38, colour + '3e');
    g.addColorStop(1, colour + '00');
    view.fillStyle = g;
    view.fillRect(x - r, y - r, r * 2, r * 2);
  }
  view.restore();
}

// The inn shares the baked lights image with the rest of the village.
// Mask only the bar and canopy after closing. Leave the upstairs lit.
function closeBar(ctx,x,y){
  ctx.beginPath();
  ctx.rect(0,0,ctx.canvas.width,ctx.canvas.height);
  ctx.moveTo(936-x,889-y);
  ctx.lineTo(970-x,905-y);
  ctx.lineTo(1032-x,874-y);
  ctx.lineTo(1032-x,928-y);
  ctx.lineTo(936-x,928-y);
  ctx.closePath();
  ctx.clip('evenodd');
}

function tint(ctx, weather, light) {
  const { width: w, height: h } = ctx.canvas;
  const night = 1 - light;
  function overlay(colour, amount, mode) {
    if (amount <= 0) return;
    ctx.globalCompositeOperation = mode;
    ctx.globalAlpha = amount;
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.save();
  overlay('#606f95', weather.cloud * 0.23, 'multiply');
  overlay('#f07949', night * light * 1.25, 'source-over');
  overlay('#31468a', night * 0.82, 'multiply');
  overlay('#173769', night * 0.22, 'source-over');
  overlay('#292f73', night * 0.28, 'color');
  if (weather.kind === 'fog') overlay('#bbcace', 0.32, 'source-over');
  if (weather.kind === 'snow') overlay('#e3f2fa', 0.16, 'screen');
  ctx.restore();
}

function precipitation(ctx, weather, seconds, breeze) {
  const { height: h, width: w } = ctx.canvas;
  const snow = weather.kind === 'snow';
  const count = Math.floor((weather.intensity * w * h) / (snow ? 520 : 410));
  const speed = snow ? 20 : 169;
  for (let i = 0; i < count; i++) {
    const depth = (i % 7) / 10 + 0.65;
    const y = (seconds * speed * depth + i * 137.71) % h;
    // Integrate drift for this drop only. Gusts must not displace a whole
    // screenful of rain proportionally to time since the page opened.
    const drift=breeze.x*y/speed;
    const x =
      (((i * 89.352 + drift + (snow ? Math.cos(i + seconds) * 4 : 0)) %
        w) +
        w) %
      w;
    ctx.fillStyle = snow ? '#fffef1bf' : '#bcdeff73';
    ctx.fillRect(Math.floor(x), Math.floor(y), 1, snow ? 1 : 3);
    if (!snow) ctx.fillRect(Math.floor(x) + Math.round(breeze.x/15), Math.floor(y) + 3, 1, 2);
  }
}

function water(ctx, seconds) {
  for (let i = 0; i < 136; i++) {
    const u = ((i * 47.18) % 780) - 390;
    if (u > -174 && u < -90) continue;
    const v = 78 + ((i * 15.76) % 61);
    const [x, y] = position(u, v);
    ctx.fillStyle = Math.sin(seconds * 1.5 + i) > 0.65 ? '#96ccd3b3' : '#417d974c';
    ctx.fillRect(x + Math.round(Math.sin(seconds + i) * 3), y, 2 + (i % 4), 1);
  }
  // A pair of mallards downstream of the bridge.
  for (let i = 0; i < 2; i++) {
    const [x, y] = position(-46 + Math.sin(seconds / 15) * 25 - i * 9, 101 + i * 5);
    ctx.fillStyle = '#cce4d1';
    ctx.fillRect(x - 5, y + 2, 7, 1);
    ctx.fillStyle = '#654139';
    ctx.fillRect(x - 3, y, 5, 2);
    ctx.fillStyle = '#155044';
    ctx.fillRect(x + 1, y - 2, 2, 3);
    ctx.fillStyle = '#ffbe45';
    ctx.fillRect(x + 3, y - 1, 2, 1);
  }
}

async function loadImage(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function semaphore(ctx, u, v, clear, light) {
  const [x, y] = position(u, v, 25);
  for (let i = -1; i <= 11; i++) {
    const dy = Math.floor(i * (clear ? 1.2 : 0.5));
    ctx.fillStyle = '#702536';
    ctx.fillRect(x + i, y - dy, 2, 4);
    ctx.fillStyle = i >= 6 && i <= 8 ? '#f8ebce' : '#ff5148';
    ctx.fillRect(x + i, y - dy, 2, 3);
  }
  ctx.fillStyle = '#18252d';
  ctx.fillRect(x - 1, y - 1, 5, 6);
  const colour = clear ? '#56ff83' : '#ff4c33';
  if (light < 0.8 || clear) {
    const glow = ctx.createRadialGradient(x + 1, y + 1, 0, x + 1, y + 1, 10);
    glow.addColorStop(0, colour + 'b4');
    glow.addColorStop(1, colour + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 9, y - 9, 20, 20);
  }
  ctx.fillStyle = colour;
  ctx.fillRect(x, y + 1, 2, 2);
}

export async function createScene(onSelect, onRoadChange, showBuses) {
  const canvas = get('world');
  const map = get('map');
  const worksButton = get('roadworks');
  const [worksX,worksY] = position(-116,-561);
  const ctx = canvas.getContext('2d', { alpha: false });
  const [ground, front, lights, cabin, treeMask] = await Promise.all(
    ['./ground.png', './front.png', './lights.png', './cabin.png', './golf-canopy.png'].map(loadImage),
  );
  const rustle=foliage(ground);
  const canopy=readCanopy(treeMask);
  let storage;
  try{storage=globalThis.localStorage;}catch{}
  const club=makeClub(storage);
  const cabinLayer = surface(cabin.width, cabin.height);
  const [boxX, boxY] = position(-120, -60, 105);
  const bloom=surface(1,1),background=surface(1,1),foreground=surface(1,1);
  let palette='',region,paletteLight;
  // Hard light belongs on the scenery, below passing people and vehicles.
  // Only soft lamp bloom is composited over the final scene.
  function illuminate(dst,x,y,light,barOpen){
    if(light>=1)return;
    dst.save();
    if(!barOpen)closeBar(dst,x,y);
    dst.globalAlpha=1-light;
    dst.drawImage(lights,-x-west,-y);
    dst.restore();
  }
  function recolour(light) {
    const barOpen=light>=1||pubStatus(village.iso,village.minute).open;
    const key = [weather.kind, weather.cloud, Math.round(light * 80),barOpen].join('/');
    const next=sceneryRegion(region,originX,originY,canvas.width,canvas.height);
    if(key===palette && next===region)return;
    if(key!==palette){
      palette=key;
      paletteLight=light;
    }
    light=paletteLight;
    const {left,top,cols,rows}=next;
    if(next!==region){
      for(const layer of [bloom,background,foreground]){
        if(layer.canvas.width!==cols)layer.canvas.width=cols;
        if(layer.canvas.height!==rows)layer.canvas.height=rows;
      }
      region=next;
      region.canvas=background.canvas;
      lightLayer(bloom,region);
    }
    background.drawImage(ground,-left-west,-top);
    tint(background, weather, light);
    illuminate(background,left,top,light,barOpen);
    if(boxX+cabin.width>left && boxX<left+cols && boxY+cabin.height>top && boxY<top+rows){
      cabinLayer.clearRect(0,0,cabin.width,cabin.height);
      cabinLayer.drawImage(cabin, 0, 0);
      cabinLayer.globalCompositeOperation = 'source-in';
      cabinLayer.drawImage(background.canvas,left-boxX,top-boxY);
      cabinLayer.globalCompositeOperation = 'source-over';
    }
    if(left+cols<=0)return;
    foreground.clearRect(0, 0, cols, rows);
    foreground.drawImage(front,-left,-top);
    tint(foreground, weather, light);
    illuminate(foreground,left,top,light,true);
    foreground.globalCompositeOperation = 'destination-in';
    foreground.drawImage(front,-left,-top);
    foreground.globalCompositeOperation = 'source-over';
  }
  const traffic = makeTraffic(onRoadChange);
  const village = traffic.village;
  let golfWatch=null;
  let following = null, watching = null, watchingDate,schoolWatch=null;
  function unfollow() {
    golfWatch=null;
    schoolWatch=null;
    following = null;
    watching = null;
    get('following').hidden=true;
  }
  function follow(id) {
    unfollow();
    following = residents[id];
    get('following').hidden=false;
    get('follow-name').textContent='Stop following';
    get('follow-action').textContent='';
    const portrait=get('following').querySelector('canvas').getContext('2d');
    portrait.canvas.width=32;
    portrait.canvas.height=22;
    portrait.save();
    portrait.translate(11-width/2,19-height/2);
    drawLocal(portrait,[0,0,0,1],1,0,following,'stand',true);
    portrait.restore();
    zoom=2;
    layout();
  }
  function watch(run) {
    watching=run;
    watchingDate=village.iso;
    const portrait=get('following').querySelector('canvas').getContext('2d');
    portrait.canvas.width=66;
    portrait.canvas.height=46;
    portrait.translate(33-width/2,36-height/2);
    drawBus(portrait,[0,0,-1,0],1,0,{route:run.route,passengers:3},true);
    get('following').hidden=false;
    get('follow-name').textContent=run.time+' · '+run.route+' to '+run.to;
    track();
  }
  get('following').onclick=unfollow;
  function watchSchool(){
    unfollow();
    if(options?.reduce)return;
    schoolWatch=village.revision;
    const badge=get('following');
    const portrait=badge.querySelector('canvas').getContext('2d');
    portrait.canvas.width=48;
    portrait.canvas.height=30;
    portrait.translate(24-width/2,21-height/2);
    drawLocalVehicle(portrait,[0,0,.91,.415],1,0,shuttle(2,true),true);
    get('follow-name').textContent='Stop following';
    get('follow-action').textContent='';
    badge.hidden=false;
    track();
  }
  function watchGolf(slot){
    unfollow();
    if(options?.reduce)return;
    const day=club.update(village,weather);
    const group=day.groups.find(g=>g.slot===slot);
    if(!group)return;
    golfWatch={slot,revision:village.revision,iso:village.iso};
    const badge=get('following');
    const portrait=badge.querySelector('canvas').getContext('2d');
    portrait.canvas.width=32;portrait.canvas.height=22;
    portrait.translate(15-width/2,19-height/2);
    drawGolfer(portrait,[0,0,1,0],group.members[0],'swing',.2,1,false);
    get('follow-name').textContent='Stop following';
    get('follow-action').textContent='';
    badge.hidden=false;
    track();
  }
  function track() {
    if(golfWatch){
      if(golfWatch.revision!==village.revision||golfWatch.iso!==village.iso||options.reduce)return unfollow();
      const group=club.day.groups.find(g=>g.slot===golfWatch.slot);
      const frame=group&&groupFrame(group,village.minute);
      if(!frame)return unfollow();
      // Favour the player addressing a ball out in the rough. Cap the
      // camera lag in world pixels so a buggy cannot outrun a small screen.
      const [x,y]=position(...frame.centre,10);
      const player=frame.actors.find(a=>a.action==='search'||a.action==='putt'||a.action==='swing');
      const [u,v]=player?position(...player.pose.slice(0,2),10):[x,y];
      const aimX=(x+u)/2,aimY=(y+v)/2;
      const dx=Math.min(23,canvas.width*.14),dy=Math.min(15,canvas.height*.14);
      centreX=aimX+clamp((centreX-aimX)*.68,-dx,dx);
      centreY=aimY+clamp((centreY-aimY)*.68,-dy,dy);
      return;
    }
    if(schoolWatch!==null){
      const {car,phase,plan,parkedAt}=traffic.school;
      if(!plan||schoolWatch!==village.revision||options?.reduce||phase==='away'||
         (phase==='parked'&&village.minute>parkedAt+19))return unfollow();
      if(car?.lane==='N'&&car.s>10)return unfollow();
      const [u,v]=car?vehiclePose(car.lane,car):driveway;
      [centreX,centreY]=position(u,v,6);
      return;
    }
    if(watching) {
      if(watchingDate!==village.iso)return unfollow();
      const {id,stop,minutes}=watching;
      const {left,arrived}=village.record(id);
      const now=village.minute;
      if(left!=null && now>left+6) return unfollow();
      const boardingCount=boarding(id,village.iso).length, arriving=alighting(id,village.iso).length;
      const status=left!=null?'Departed':arrived!=null?
        (boardingCount?boardingCount+' boarding':arriving?arriving+' getting off':'At stop'):
        now>=minutes?'Delayed at the junction':stop.name;
      const text=clock(now)+' · '+status;
      if(get('follow-action').textContent!==text) get('follow-action').textContent=text;
      return;
    }
    if (!following) return;
    const riding=!options.reduce&&village.lifts?.ride(following.id,vehiclePose);
    if(riding){
      [centreX,centreY]=position(riding[0],riding[1],7);
      return;
    }
    const current=traffic.people.find(p=>p.person===following);
    if(current){
      const [u,v,,,z]=current.pose;
      [centreX,centreY]=position(u,v,z+6);
    } else if(!options.reduce&&following.id>=28&&following.id<=30){
      const seat=village.replacements?.ride(following.id,vehiclePose);
      if(seat)[centreX,centreY]=position(seat[0],seat[1],9);
    } else if(trips[following.id]){
      const bus=village.buses().find(b=>b.arrived!=null && boarding(b.id,village.iso).includes(following.id));
      if(bus && bus.s<bus.haltAt+125 && !options.reduce) {
        const [u,v]=vehiclePose(bus.lane,bus);
        [centreX,centreY]=position(u,v,10);
      }
    }
  }
  let zoom = homeZoom,
    centreX = worldCentre[0],
    centreY = worldCentre[1],
    scale = 1;
  let originX, originY;
  let game, weather, options, motion, shiftClock;
  let lastFrame = 0,
    scheduled = false,
    idleTimer;
  const largest=spriteBounds('nmt');
  const moving=surface(largest.width,largest.height);

  function invalidate() {
    if (!scheduled) requestAnimationFrame(draw);
    scheduled = true;
  }
  function layout(minRows=0,minCols=0) {
    const {width:w,height:h} = map.getBoundingClientRect();
    if (!w || !h) return;
    const size = mapZoom(w,h,window.devicePixelRatio||1,zoom,minRows,minCols);
    zoom = size.zoom;
    scale = size.scale;
    if (canvas.width !== size.cols) canvas.width = size.cols;
    if (canvas.height !== size.rows) canvas.height = size.rows;
    canvas.style.width = canvas.width * scale + 'px';
    canvas.style.height = canvas.height * scale + 'px';
    ctx.imageSmoothingEnabled = false;
    get('plus').disabled = zoom === 2;
    get('minus').disabled = zoom === homeZoom;
    invalidate();
  }
  function locate() {
    const halfW = canvas.width / 2,
      halfH = canvas.height / 2;
    centreX = clamp(centreX, halfW-west, width - halfW);
    centreY = clamp(centreY, halfH, height - halfH);
    originX = Math.round(centreX - halfW);
    originY = Math.round(centreY - halfH);
  }
  function marker(train, u) {
    const platform = train.platform;
    const [x, y] = position(
      u + (platform === 1 ? -51 : 53),
      platform === 1 ? 15 : -15,
      platform === 1 ? -15 : 29,
    );
    const label = get('pin' + platform);
    const fromLeft = (x - originX) * scale;
    const fromTop = (y - originY) * scale;
    const hide =
      !options.labels || !!following || !!watching || !!golfWatch || schoolWatch!==null ||
      fromLeft < 34 ||
      fromLeft > canvas.width * scale - 34 ||
      fromTop < (platform === 1 ? 5 : 36) ||
      fromTop > canvas.height * scale - (platform === 1 ? 36 : 5);
    if(label.hidden!==hide)label.hidden=hide;
    if(hide)return;
    if(label.style.left!==fromLeft+'px')label.style.left=fromLeft+'px';
    if(label.style.top!==fromTop+'px')label.style.top=fromTop+'px';
  }
  function renderTrain(train, u, light) {
    const direction = train.platform === 1 ? -1 : 1;
    const v = direction * -15;
    const [x, y] = position(u, v);
    const data = { kind: train.kind, direction, light };
    const {width,height,axis}=spriteBounds(train.kind),half=width/2;
    if(x+half+30<originX || x-half>originX+canvas.width)return;
    if(direction===1 && u-half>=202){
      drawTrain(ctx,{...data,x:x+30,y:y+15});
    }else if(direction===1 && u+half>110){
      // Only split the columns on the turnout. Copy both straight sections
      // in single draws, including the full length of the measurement train.
      moving.clearRect(0,0,width,height);
      drawTrain(moving,{...data,x:half,y:axis});
      const a=clamp(110-u+half,0,width),b=clamp(202-u+half,0,width);
      const strip=(i,w,dx,dy,stretch=0)=>
        ctx.drawImage(moving.canvas,i,0,w,height,x+i-half+dx,y-axis+dy,w+stretch,height);
      if(a)strip(0,a,0,0);
      const shift=i=>{
        const t=clamp((u+i-half-110)/92,0,1);
        return Math.round(30*t*t*(3-2*t));
      };
      let previous=shift(a);
      for(let i=a;i<b;i++){
        const next=shift(i+1);
        strip(i,1,previous,Math.round(next/2),next-previous);
        previous=next;
      }
      if(b<width)strip(b,width-b,30,15);
    } else drawTrain(ctx, { ...data, x, y });
  }
  function draw(timestamp) {
    scheduled = false;
    if (!game || !weather || !options || document.hidden) return;
    if (motion && timestamp - lastFrame < 15) {
      invalidate();
      return;
    }
    lastFrame = timestamp;
    const light = sceneLight(traffic.rail.active?village:shiftClock,options.lighting);
    const seconds = options.reduce ? 0 : timestamp / 1000;
    traffic.update(timestamp, motion?.crossing, options.reduce, !!motion?.platform,light);
    club.update(village,weather);
    track();
    locate();
    const worksVisible=traffic.roadworks.signal!=='off'&&worksX>=originX&&worksX<originX+canvas.width&&
      worksY>=originY&&worksY<originY+canvas.height;
    if(worksButton.hidden===worksVisible)worksButton.hidden=!worksVisible;
    if(traffic.roadworks.signal==='off'&&canvas.classList.contains('over-works'))canvas.classList.remove('over-works');
    const crew=traffic.crew;
    if (motion && motion.start == null && (motion.crossing ? crew.closed : traffic.readyToClose())) motion.start = timestamp;
    const elapsed = motion?.start == null ? 0 : Math.max(0, timestamp - motion.start);
    const progress = motion ? clamp(elapsed / motion.length, 0, 1) : 1;
    const rail=traffic.rail;
    const closed=crew.gates;
    ctx.save();
    ctx.translate(-originX, -originY);
    recolour(light);
    ctx.drawImage(background.canvas,region.left,region.top);
    const breeze=windAt(weather,seconds);
    rustle(ctx,breeze,seconds,light);
    drawFlags(ctx,breeze,seconds,light);
    drawFields(ctx,village,light,seconds,options.reduce);
    drawCamp(ctx,village,light,seconds,options.reduce);
    ctx.globalAlpha = 0.18 + 0.82 * light;
    if(originX<1560 && originX+canvas.width>706 && originY<946 && originY+canvas.height>510)
      water(ctx, seconds);
    ctx.globalAlpha = 1;
    drawNavigation(ctx,village,light,seconds,options.reduce,village.waterLevel??0);
    drawVerges(ctx,village,light);
    drawParking(ctx,light);
    drawRangeLights(ctx,village,light);
    drawGolf(ctx,club,village.minute,light,options.reduce,canopy,region);
    drawLooseDog(ctx,village,light,seconds,options.reduce);
    beginDoorFrame(ctx);
    drawNeighbours(ctx,village,light,seconds,options.reduce);
    drawErrands(ctx,village,light,seconds,options.reduce,weather);
    drawDrive(ctx,traffic.school,village.minute,light,seconds,options.reduce);
    drawPub(ctx,village,light,seconds,options.reduce,weather);
    drawVenueDoors(ctx,light);
    drawVenues(ctx,village,light,seconds,options.reduce);
    drawChips(ctx,village,light,seconds,options.reduce);
    const programme=celebrations(village.iso);
    for(const site of programme.fires)
      drawBonfire(ctx,site,village.minute-site.start,light,seconds,options.reduce);
    traffic.draw(ctx, light, false);
    drawPlatformLamps(ctx,region,originX,originY);
    ctx.drawImage(cabinLayer.canvas, boxX, boxY);
    drawGates(ctx, closed, light, false);
    traffic.drawKeepers(ctx,light,false);
    const active = rail.active ? (rail.animation(2)?2:rail.animation(1)?1:0) :
      motion && progress > 0 && progress < 0.65 ? motion.platform : 0;
    semaphore(ctx, 121, -29, active === 2, light);
    semaphore(ctx, -172, -27, false, light);
    for (const p of [2, 1]) {
      if(rail.active) {
        const frame=rail.animation(p);
        const pin=get('pin'+p);
        if((!frame || (options.reduce && !frame.stopped)) && !pin.hidden)pin.hidden=true;
        if(frame){
          const u=stop[p]+frame.offset;
          renderTrain(frame.train,u,light);
          if(!options.reduce || frame.stopped) {
            if(pin.textContent!==(frame.train.headcode||frame.train.id)) {
              pin.textContent=(frame.train.headcode||frame.train.id);
              pin.setAttribute('aria-label',(frame.train.headcode||frame.train.id)+' to '+frame.train.destination);
            }
            marker(frame.train,u);
          }
        }
        continue;
      }
      const next = atPlatform(game, p);
      const old = motion && atPlatform(motion.old, p);
      const sign = p === 1 ? -1 : 1;
      const distance = 1550;
      const travelAt = (t) => Math.round(t * t * (0.36 + 0.64 * t * t) * distance);
      const departing = old && old.id !== next?.id;
      const arriving = motion && next && old?.id !== next.id;
      const pin = get('pin' + p);
      if (departing) {
        const t = clamp(progress / 0.65, 0, 1);
        renderTrain(old, stop[p] + sign * travelAt(t), light);
      }
      if (next) {
        // An inbound Boston train has to wait for the outgoing train to clear.
        const opposing = p === 1 && motion?.platform === 2;
        const start = opposing ? 0.55 : departing ? 0.32 : 0;
        const t = arriving ? clamp((progress - start) / (1 - start), 0, 1) : 1;
        renderTrain(next, stop[p] - sign * travelAt(1 - t), light);
      }
      if (!next || arriving || departing) {
        if(!pin.hidden)pin.hidden=true;
      } else marker(next, stop[p]);
    }
    drawGates(ctx, closed, light, true);
    traffic.drawKeepers(ctx,light,true);
    traffic.draw(ctx, light, true);
    drawHalloween(ctx,village,light,seconds,options.reduce);
    if(originX+canvas.width>0)ctx.drawImage(foreground.canvas,region.left,region.top);
    semaphore(ctx, -164, 29, active === 1, light);
    semaphore(ctx, 219, 32, false, light);
    drawLancasterShadow(ctx,village,light,weather);
    drawLancaster(ctx,village,light,seconds,options.reduce);
    ctx.restore();
    if (light < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - light;
      if(originX<=1032&&originX+canvas.width>=936&&originY<=928&&originY+canvas.height>=874&&
          !pubStatus(village.iso,village.minute).open)closeBar(ctx,originX,originY);
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(bloom.canvas,region.left-originX,region.top-originY);
      ctx.restore();
    }
    if(programme.shows.length){
      ctx.save();
      ctx.translate(-originX,-originY);
      drawFireworks(ctx,village,light,weather,options.reduce);
      ctx.restore();
    }
    precipitation(ctx, weather, seconds, breeze);
    if(motion?.crossing && progress===1)crew.open();
    if (motion && progress===1 && (!motion.crossing || crew.clear)) {
      const done = motion.resolve;
      if (motion.crossing) traffic.release();
      motion = null;
      done();
      invalidate();
    }
    if (motion) invalidate();
    else {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(invalidate, options.reduce && !rail.locked ? 950 : 36);
    }
  }

  function centre() {
    unfollow();
    centreX = worldCentre[0];
    centreY = worldCentre[1];
    zoom = homeZoom;
    layout();
  }
  function changeZoom(delta,anchor) {
    const target = delta > 0 ? 2 : homeZoom;
    if (zoom === target) return;
    const oldScale=scale;
    zoom = target;
    layout();
    // Keep the map point under the mouse fixed across both zoom levels.
    if(anchor){
      centreX=originX+canvas.width/2+anchor.offsetX*(1/oldScale-1/scale);
      centreY=originY+canvas.height/2+anchor.offsetY*(1/oldScale-1/scale);
    }
  }
  get('plus').onclick = () => changeZoom(1);
  get('minus').onclick = () => changeZoom(-1);
  get('centre').onclick = centre;
  const pointers = new Map();
  let moved = false,
    pinch = 0;
  function gap() {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  function overWorks(event){
    return !motion&&traffic.roadworks.signal!=='off'&&
      hitsRoadworks(event.offsetX/scale+originX,event.offsetY/scale+originY,scale);
  }
  canvas.addEventListener('pointerleave',()=>canvas.classList.remove('over-works'));
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    moved = pointers.size > 1;
    if (moved) pinch = gap();
  });
  canvas.addEventListener('pointermove', (event) => {
    const prev = pointers.get(event.pointerId);
    if (!prev) {
      if(event.pointerType!=='touch')canvas.classList.toggle('over-works',overWorks(event));
      return;
    }
    const dx = event.clientX - prev.x,
      dy = event.clientY - prev.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    canvas.classList.remove('over-works');
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size > 1) {
      const current = gap();
      if (Math.abs(current - pinch) > 35) {
        changeZoom(current > pinch ? 1 : -1);
        pinch = current;
      }
    } else {
      unfollow();
      centreX -= dx / scale;
      centreY -= dy / scale;
      invalidate();
    }
  });
  canvas.addEventListener('pointercancel', (event) => {
    pointers.delete(event.pointerId);
    moved=true;
  });
  canvas.addEventListener('pointerup', (event) => pointers.delete(event.pointerId));
  // On touchscreens a click follows pointerup. Opening a dialog before
  // that click can send it to the new backdrop and immediately close it.
  bindMapClicks(canvas,()=>!moved,actionAt,event=>changeZoom(zoom===homeZoom?1:-1,event));
  function actionAt(event) {
    if (motion) return;
    const x = event.offsetX / scale + originX - width / 2;
    const y = event.offsetY / scale + originY - height / 2 + 10;
    const u = x / 2 - y,
      v = x / 2 + y;
    const distance=([a,b,,,z=0],h=6)=>Math.hypot(a+b-x,(b-a)/2-z-h-y+10);
    const closest=traffic.people.reduce((best,person)=>{
      const d=distance(person.pose);
      return d<best.d?{d,person}:best;
    },{d:Math.max(6,12/scale)});
    if(closest.person) return ()=>follow(closest.person.person.id);
    if(!options.reduce&&v< -315&&u< -180&&club.day){
      for(const g of club.day.groups){
        const frame=groupFrame(g,village.minute);
        if(frame?.actors.some(a=>(a.kind==='golfer'||a.kind==='buggy')&&distance(a.pose)<Math.max(7,10/scale)))
          return ()=>watchGolf(g.slot);
      }
    }
    const {car,plan,phase}=traffic.school;
    if(plan&&!options.reduce&&phase!=='away'&&distance(car?vehiclePose(car.lane,car):driveway)<16)
      return watchSchool;
    const railCoach=traffic.rail.plan.runs.find(r=>{
      const car=village.replacements?.record(r.train)?.car;
      return car&&distance(vehiclePose(car.lane,car),9)<23;
    });
    if(railCoach)return railCoach.stop?showBuses:()=>onSelect(railCoach.train.platform);
    if( Object.values(stops).some(s=>distance(s.at,10)<10) ||
        village.buses().some(b=>distance(vehiclePose(b.lane,b),9)<21)) return showBuses;
    if(overWorks(event))return ()=>worksButton.click();
    const p = v < 0 ? 2 : 1;
    if (Math.abs(u - stop[p]) < 77 && Math.abs(v) < 32) return ()=>onSelect(p);
  }
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      if (Math.abs(event.deltaY) > 1) changeZoom(event.deltaY < 0 ? 1 : -1);
    },
    { passive: false },
  );
  new ResizeObserver(() => layout()).observe(map);
  // Moving the window between screens can change pixel density without
  // changing the map's CSS size.
  function observeDensity(){
    const query=window.matchMedia?.('(resolution: '+window.devicePixelRatio+'dppx)');
    query?.addEventListener('change',()=>{layout();observeDensity();},{once:true});
  }
  observeDensity();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {village.save();traffic.rail.save();}
    traffic.pause();
    invalidate();
  });
  window.addEventListener('pagehide',village.save);
  window.addEventListener('pagehide',traffic.rail.save);
  layout();
  return {
    update(state, climate, settings) {
      game = state;
      shiftClock=state?.start?gameClock(village,state):village;
      weather = climate;
      options = settings;
      invalidate();
    },
    traffic,
    follow,
    watchSchool,
    watchGolf,
    mapCentre(){
      const x=centreX-width/2,y=centreY-height/2;
      return [x/2-y,x/2+y];
    },
    golfMoments(){return club.moments(village,weather);},
    previewGolf(item,canvas){
      const level=item.kind==='practice'&&item.minute>club.day.weather.dusk?.15:1;
      this.preview(item.thumb||item.at,canvas,level,item.iso,item.preview);
      drawGolf(canvas.getContext('2d'),club,item.preview,level,false,canopy,{canvas:ground,left:-west,top:0});
    },
    watchTrain(id) {
      centre();
      traffic.watchTrain(id);
    },
    watchBus(id) {
      const trip=village.call(id);
      if(!trip)return;
      village.watch(id);
      const [u,v]=trip.stop.at;
      this.visit([(u*2-126)/3,(v*2-94)/3,7,2]);
      watch(trip);
    },
    move(oldState, state, platform) {
      game = state;
      const crossing = needsCrossing(oldState, state, platform);
      const arrival = [1, 2].some((p) => atPlatform(state, p)?.id !== atPlatform(oldState, p)?.id);
      if (platform === CLEAR_ROAD) traffic.hold(true);
      return new Promise((resolve) => {
        motion = {
          start: crossing || platform === CLEAR_ROAD ? null : performance.now(),
          length: options.reduce ? 1 : arrival ? 1850 : 200,
          old: oldState,
          platform: platform === CLEAR_ROAD ? 0 : platform,
          resolve,
          crossing,
        };
        invalidate();
      });
    },
    centre,
    visit([u, v, z, level, minRows=0, minCols=0]) {
      unfollow();
      [centreX, centreY] = position(u, v, z);
      zoom = level;
      // Stay at normal size if a close-up would crop the action.
      layout(minRows,minCols);
    },
    preview([u, v, z], canvas, light=1,iso=village.iso,minute=village.minute) {
      const [x, y] = position(u, v, z);
      const dst = canvas.getContext('2d');
      const left=x-canvas.width/2,top=y-canvas.height/2;
      const w=canvas.width,h=canvas.height;
      dst.drawImage(ground,left+west,top,w,h,0,0,w,h);
      if(left+w>0)dst.drawImage(front,left,top,w,h,0,0,w,h);
      if(light<1){
        tint(dst,{cloud:0},light);
        illuminate(dst,left,top,light,pubStatus(iso,minute).open);
      }
      dst.translate(-left,-top);
      drawFlags(dst,windAt(weather||{}),0,light);
      beginDoorFrame(dst);
      drawVerges(dst,{iso,minute:village.minute,fence:village.fence},light);
      drawParking(dst,light);
      drawRangeLights(dst,{iso,minute},light);
      drawVenueDoors(dst,light);
      drawGates(dst, 0, light, false);
      drawGates(dst, 0, light, true);
    },
  };
}
