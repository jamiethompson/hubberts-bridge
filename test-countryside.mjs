import test from 'node:test';
import assert from 'node:assert/strict';
import {countryside,drainMix,microphones} from './game/countryside.mjs';

test('The water rises smoothly near the drain and fades beyond both ends',()=>{
  assert.equal(drainMix([0,108]),1);
  assert.equal(drainMix([0,175.5]),.5);
  assert.equal(drainMix([0,40.5]),.5);
  assert.equal(drainMix([0,-300]),0);
  assert.equal(drainMix([600,108]),0);
  assert.equal(drainMix([-600,108]),0);
});

function setup(t){
  t.mock.timers.enable({apis:['setTimeout','setInterval']});
  const page=new EventTarget(),win=new EventTarget(),audio=[],gains=[],saved=new Map();
  let at=[0,-300],state;
  const node={connect(){},disconnect(){}};
  const context={
    currentTime:0,async resume(){},async suspend(){},
    createGain(){
      const gain={setTargetAtTime(v){this.value=v;}};
      gains.push(gain);
      return {...node,gain};
    },
    createDynamicsCompressor:()=>({...node,threshold:{},ratio:{}}),
    createMediaElementSource:()=>node
  };
  const player=countryside({
    centre:()=>at,notify:next=>{state=next;},page,win,
    storage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
    makeContext:()=>context,
    makeAudio(){
      const item={async play(){},pause(){this.paused=true;},removeAttribute(name){delete this[name];},load(){}};
      audio.push(item);
      return item;
    }
  });
  return {player,audio,gains,saved,read:()=>state,move:p=>{at=p;t.mock.timers.tick(200);},
    hide:hidden=>{page.hidden=hidden;page.dispatchEvent(new Event('visibilitychange'));}};
}

test('Playback is opt-in and follows the view. Only volume is saved',t=>{
  const {player,audio,gains,saved,read,move,hide}=setup(t);
  hide(true);hide(false);
  assert.equal(player.status(),'Off');
  assert.equal(audio.length,0);
  player.setEnabled(true);
  assert.deepEqual(audio.map(a=>a.src),microphones.map(m=>m.url));
  assert.ok(audio.every(a=>a.crossOrigin==='anonymous'));
  audio.forEach(a=>a.onplaying());
  assert.equal(read().status,'Live · Woodland and water');
  const [master,wood,water]=gains;
  assert.equal(wood.value,1);assert.equal(water.value,0);
  move([0,108]);
  assert.ok(wood.value<water.value&&wood.value>0);
  player.setVolume(27);
  assert.equal(master.value,.27);
  assert.deepEqual([...saved.values()],['27']);
  hide(true);
  assert.equal(read().status,'Paused');
  assert.ok(audio.every(a=>a.paused&&!a.src));
  hide(false);
  assert.equal(audio.length,4);
  player.setEnabled(false);
  hide(true);hide(false);
  assert.equal(audio.length,4);
});

test('A failed source leaves the other audible and retries stop on switch-off',t=>{
  const {player,audio,gains,read}=setup(t);
  player.setEnabled(true);
  audio.forEach(a=>a.onplaying());
  audio[0].onerror();
  assert.equal(gains[2].value,1);
  assert.equal(read().status,'Live · Wicken Fen');
  t.mock.timers.tick(5000);
  assert.equal(audio.length,3);
  audio[2].onplaying();
  assert.equal(gains[2].value,0);
  audio[1].onended();
  audio[2].onwaiting();
  player.setEnabled(false);
  t.mock.timers.tick(60000);
  assert.equal(audio.length,3);
  assert.ok(audio.every(a=>a.paused&&!a.src));
});

test('A slow connection can finish buffering and a permanent stall is retried',t=>{
  const {player,audio,read}=setup(t);
  player.setEnabled(true);
  t.mock.timers.tick(17000);
  assert.equal(read().status,'Connecting…');
  audio[0].onplaying();
  t.mock.timers.tick(13000);
  assert.equal(read().status,'Live · Gair Wood');
  t.mock.timers.tick(5000);
  assert.equal(audio.length,3);
  player.setEnabled(false);
});
