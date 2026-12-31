import test from 'node:test';
import assert from 'node:assert/strict';
import {createRadio, displayScroll, stations} from './game/radio.mjs';
import {tuningHiss} from './game/radio-static.mjs';

test('The display scrolls only overflowing text and pauses at both ends', () => {
  assert.equal(displayScroll(0), null);
  assert.equal(displayScroll(-10), null);
  const {frames, duration} = displayScroll(43);
  const [first, start, end, last] = frames;
  assert.equal(first.textIndent, '0px');
  assert.equal(start.textIndent, first.textIndent);
  assert.ok(start.offset * duration >= 3000);
  const distance = -parseInt(end.textIndent, 10);
  assert.ok(distance > 43);
  assert.equal(start.easing, 'steps(' + distance + ')');
  assert.equal(end.textIndent, last.textIndent);
  assert.ok((1 - end.offset) * duration >= 1500);
});

function setup(storage, {nativeHls = true, loadHls, setHiss} = {}) {
  const streams = [];
  let view;
  function makeAudio() {
    const pending = Promise.withResolvers();
    const stream = {
      canPlayType(type) { return nativeHls && type === 'application/vnd.apple.mpegurl' ? 'maybe' : ''; },
      play() { return pending.promise; },
      reject: pending.reject,
      pause() { this.paused = true; this.onpause(); },
      removeAttribute(name) { delete this[name]; },
      load() { this.released = this.paused && !this.src; },
    };
    streams.push(stream);
    return stream;
  }
  const radio = createRadio(state => { view = state; }, {makeAudio, storage, loadHls, setHiss});
  return {radio, streams, get view() { return view; }};
}

test('Start on Birdsong.fm or the saved preset at 1% regardless of previous volume', () => {
  const fresh = setup();
  assert.equal(stations[fresh.view.index].id, 'birds');
  assert.equal(stations[fresh.view.index].name, 'Birdsong.fm');
  assert.equal(stations[fresh.view.index].station, 'Internet Radio');
  fresh.radio.toggle();
  assert.equal(fresh.streams[0].volume,.01);
  assert.equal(fresh.streams[0].src,stations[0].url);
  fresh.radio.stop();
  const saved = setup({getItem:() => '{"station":"story"}'});
  assert.equal(stations[saved.view.index].id, 'story');
  saved.radio.toggle();
  assert.equal(saved.streams[0].src,stations[1].url);
  assert.equal(saved.streams[0].volume,.01);
  saved.radio.stop();
  const removed = setup({getItem:() => '{"station":"kids","volume":27}'});
  assert.equal(stations[removed.view.index].id, 'birds');
  assert.equal(removed.view.volume, 1);
  assert.equal(removed.streams.length, 0);
});

test('Browsing presets wraps silently. Only an explicit start connects to the selected stream', () => {
  const {radio, streams} = setup();
  radio.step(-1);
  assert.equal(streams.length, 0);
  radio.toggle();
  assert.equal(streams[0].src, stations.at(-1).url);
  radio.step(1);
  assert(streams[0].released);
  assert.equal(streams[1].src, stations[0].url);
  radio.tune(0, true);
  assert.equal(streams.length, 2);
  radio.stop();
  assert(streams[1].released);
});

const bbc = stations.findIndex(s => s.name === 'BBC Radio Lincolnshire');

test('BBC Radio Lincolnshire tries native HLS first and falls back once if playback fails', async () => {
  const players = [];
  class Hls {
    static isSupported() { return true; }
    static Events = {ERROR:'error'};
    constructor() { players.push(this); }
    on(event, fn) { this[event] = fn; }
    loadSource(url) { this.url = url; }
    attachMedia(stream) { this.stream = stream; }
    destroy() { this.destroyed = true; }
  }
  const session = setup(null, {loadHls:async () => ({default:Hls})});
  const {radio, streams} = session;
  radio.tune(bbc, true);
  assert.match(streams[0].src, /\/bbc_radio_lincolnshire\.m3u8$/);
  assert.equal(players.length, 0);
  streams[0].onerror();
  await Promise.resolve();
  assert(streams[0].released);
  const [player] = players;
  assert.equal(player.url, stations[bbc].url);
  assert.equal(player.stream, streams[1]);
  streams[1].onplaying();
  player.error('error', {fatal:false});
  assert.equal(session.view.state, 'live');
  radio.tune(0);
  assert(player.destroyed);
  player.error('error', {fatal:true});
  assert.equal(streams[2].src, stations[0].url);
  radio.tune(bbc);
  streams[3].onerror();
  await Promise.resolve();
  players[1].error('error', {fatal:true});
  assert(players[1].destroyed);
  assert.equal(session.view.state, 'error');
  assert.equal(streams.length, 5);
});

test('Stopping or switching presets while HLS loads cancels the BBC connection', async () => {
  for (const stop of [true, false]) {
    const pending = Promise.withResolvers();
    let loads = 0, checks = 0;
    const {radio, streams} = setup(null, {nativeHls:false, loadHls() { loads++; return pending.promise; }});
    radio.tune(bbc);
    assert.equal(loads, 0);
    radio.toggle();
    assert.equal(loads, 1);
    if (stop) radio.stop();
    else radio.tune(0);
    pending.resolve({default:{isSupported() { checks++; return false; }}});
    await Promise.resolve();
    assert.equal(checks, 0);
    assert(streams[0].released);
    if (!stop) assert.equal(streams[1].src, stations[0].url);
    radio.stop();
  }
});

test('A late play rejection or error cannot silence the new station or restart a stopped radio', async () => {
  const session = setup();
  const {radio, streams} = session;
  radio.tune(0, true);
  radio.tune(1, true);
  const [old, current] = streams;
  current.onplaying();
  old.onerror();
  old.reject(new Error('aborted'));
  await Promise.resolve();
  assert.equal(session.view.state, 'live');
  assert.equal(session.view.index, 1);
  radio.stop();
  current.onwaiting();
  current.onplaying();
  assert.equal(session.view.state, 'ready');
  assert(!session.view.active);
});

test('No signal keeps the receiver on. Selecting the same preset retries and Stop powers off', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const session = setup();
  const {radio, streams} = session;
  radio.toggle();
  assert.equal(session.view.state, 'tuning');
  t.mock.timers.tick(16000);
  assert.equal(session.view.state, 'error');
  assert(streams[0].released);
  assert.ok(session.view.active);
  radio.tune(session.view.index,true);
  streams[1].onplaying();
  t.mock.timers.tick(16000);
  assert.equal(session.view.state, 'live');
  streams[1].onwaiting();
  t.mock.timers.tick(16000);
  assert(streams[1].released);
  assert.equal(session.view.state, 'error');
  radio.toggle();
  assert.equal(session.view.state, 'ready');
  assert.equal(streams.length,2);
  radio.toggle();
  streams[2].onerror();
  assert.equal(session.view.state, 'error');
  assert(streams[2].released);
});

test('Only the current station can fade the hiss. Failed loads retain it until Stop',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const levels=[];
  const session=setup(null,{setHiss:(level,fade)=>levels.push([level,fade])});
  const {radio,streams}=session;
  radio.toggle();
  assert.deepEqual(levels.at(-1),[.01,false]);
  radio.setVolume(27);
  assert.deepEqual(levels.at(-1),[.27,false]);
  radio.mute();
  assert.deepEqual(levels.at(-1),[0,false]);
  radio.step(1);
  assert.deepEqual(levels.at(-1),[0,false]);
  radio.mute();
  radio.step(1);
  streams[0].onplaying();
  streams[1].reject(new Error('replaced'));
  await Promise.resolve();
  assert.deepEqual(levels.at(-1),[.27,false]);
  streams[2].onplaying();
  assert.deepEqual(levels.at(-1),[0,true]);
  streams[2].onwaiting();
  assert.deepEqual(levels.at(-1),[.27,false]);
  t.mock.timers.tick(16000);
  assert.equal(session.view.state,'error');
  assert.deepEqual(levels.at(-1),[.27,false]);
  radio.setVolume(0);
  assert.deepEqual(levels.at(-1),[0,false]);
  radio.setVolume(45);
  assert.deepEqual(levels.at(-1),[.45,false]);
  radio.step(1);
  streams[3].onerror();
  assert.deepEqual(levels.at(-1),[.45,false]);
  radio.toggle();
  assert.deepEqual(levels.at(-1),[0,false]);
  radio.toggle();
  radio.tune(session.view.index,false);
  streams[4].onplaying();
  assert.deepEqual(levels.at(-1),[0,false]);
});

test('The receiver reuses one static loop and retuning cancels an unfinished fade',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let starts=0,suspends=0,level;
  const connect=next=>next;
  class Context {
    sampleRate=8000;
    currentTime=0;
    createBuffer(){return {getChannelData:()=>new Float32Array(128)};}
    createBiquadFilter(){return {connect,frequency:{},Q:{}};}
    createGain(){return {connect,gain:{
      cancelScheduledValues(){},
      setTargetAtTime(value){level=value;},
      setValueAtTime(value){level=value;},
    }};}
    createBufferSource(){return {connect,start(){starts++;}};}
    async suspend(){suspends++;}
    async resume(){}
  }
  const hiss=tuningHiss(Context);
  hiss(0);
  assert.equal(starts,0);
  hiss(1);
  assert.ok(level>0&&level<1);
  const max=level;
  hiss(0,true);
  assert.equal(level,0);
  t.mock.timers.tick(40);
  hiss(.5);
  t.mock.timers.tick(200);
  assert.equal(level,max/2);
  assert.equal(suspends,0);
  hiss(0,true);
  t.mock.timers.tick(150);
  assert.equal(suspends,1);
  hiss(.3);
  hiss(0);
  assert.equal(level,0);
  assert.equal(suspends,2);
  assert.equal(starts,1);
});

test('Only the preset persists. Mute follows tuning, and zero volume can be unmuted', () => {
  let data;
  const storage = {getItem:() => data, setItem:(_, value) => { data = value; }};
  const {radio, streams} = setup(storage);
  radio.setVolume(27);
  radio.toggle();
  assert.equal(streams[0].volume, .27);
  radio.mute();
  radio.step(1);
  assert(streams[1].muted);
  radio.mute();
  assert(!streams[1].muted);
  assert.equal(streams[1].volume, .27);
  radio.stop();
  const restored = setup(storage);
  assert.equal(restored.view.index, 1);
  assert.equal(restored.view.volume, 1);
  assert.equal(restored.streams.length, 0);
  restored.radio.setVolume(0);
  assert(restored.view.muted);
  restored.radio.mute();
  assert(restored.view.volume > 0 && !restored.view.muted);
});

test('Blocked or stale storage cannot break playback or substitute a stream address', () => {
  for (const storage of [
    {getItem() { throw Error(); }, setItem() { throw Error(); }},
    {getItem:() => '{"station":"https://example.com","volume":900}'},
  ]) {
    const {radio, streams} = setup(storage);
    radio.tune(0, true);
    assert.equal(streams[0].src, stations[0].url);
    assert.equal(streams[0].volume, .01);
    radio.stop();
  }
});

test('A blocked autoplay waits quietly for one interaction, then honours current controls',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const hiss=[];
  const session=setup(null,{setHiss:value=>hiss.push(value)});
  const {radio,streams}=session;
  radio.toggle();
  streams[0].reject(new DOMException('Needs a gesture','NotAllowedError'));
  await Promise.resolve();
  t.mock.timers.tick(16000);
  assert.equal(session.view.state,'pending');
  assert.equal(hiss.at(-1),0);
  assert.ok(streams[0].released);
  radio.setVolume(12);
  radio.mute();
  radio.resume();
  radio.resume();
  assert.equal(streams.length,2);
  assert.equal(streams[1].volume,.12);
  assert.equal(streams[1].muted,true);
  streams[1].onplaying();
  streams[0].onerror();
  radio.resume();
  assert.equal(session.view.state,'live');
  assert.equal(streams.length,2);
  radio.stop();
});

test('Stopping or retuning beats a blocked autoplay, including late rejections', async()=>{
  for(const late of [true,false])for(const stop of [true,false]){
    const {radio,streams}=setup();
    radio.toggle();
    const reject=()=>streams[0].reject(new DOMException('Blocked','NotAllowedError'));
    if(!late){reject();await Promise.resolve();}
    if(stop)radio.toggle();
    else radio.step(1);
    if(late){reject();await Promise.resolve();}
    radio.resume();
    assert.equal(streams.length,stop?1:2);
    if(!stop)assert.equal(streams[1].src,stations[1].url);
    radio.stop();
  }
});
