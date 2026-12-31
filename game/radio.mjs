import {tuningHiss} from './radio-static.mjs';

// Boston's EB IT Radio publishes a Story time feed. https://ebitradio.co.uk/stories
// Birdsong.fm is a UK nature station. https://www.birdsong.fm/
export const stations = [
  {id:'birds', name:'Birdsong.fm', station:'Internet Radio', url:'https://a1.radio.co/s5c5da6a36/listen'},
  {id:'story', name:'Story time', station:'EB IT Radio · Boston', url:'https://radio.eb-it.uk/story'},
  {id:'endeavour', name:'Endeavour FM', station:'107 FM · Boston', url:'https://solid48.streamupsolutions.com/proxy/tepghymx/stream'},
  {id:'lincs', name:'Lincs Sound', station:'DAB · Lincolnshire', url:'https://stream.aiir.com/8dprqqdsdskuv'},
  {id:'magna', name:'Magna Radio', station:'DAB · Lincolnshire', url:'https://listen-magna-dmin.sharp-stream.com/magna.mp3'},
  {id:'bbc-lincs', name:'BBC Radio Lincolnshire', station:'94.9 FM · 104.7 FM', url:'https://a.files.bbci.co.uk/ms6/live/3441A116-B12E-4D2F-ACA8-C1984642FA4B/audio/simulcast/hls/uk/audio_syndication_high_sbr_v1/aks/bbc_radio_lincolnshire.m3u8'},
];

const importHls = () => import('https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.light.min.mjs');
const key = 'hubberts-bridge:radio';
const defaultVolume = 1;
const validVolume = n => Number.isInteger(n) && n >= 0 && n <= 100;
export function createRadio(render, {makeAudio = () => new Audio(), storage, loadHls = importHls, setHiss = tuningHiss()} = {}) {
  let saved;
  try { saved = JSON.parse(storage?.getItem(key)); } catch {}
  let index = Math.max(0, stations.findIndex(s => s.id === saved?.station));
  let volume = defaultVolume;
  let state = 'ready', muted = false, audio, timer, hls;
  // With no signal the stream is released, but the receiver is still on.
  const powered = () => state !== 'ready';

  function save() {
    try { storage?.setItem(key, JSON.stringify({station:stations[index].id})); } catch {}
  }
  function update() {
    const silent = muted || volume === 0;
    const staticOn = state === 'tuning' || state === 'error';
    setHiss(staticOn && !silent ? volume / 100 : 0, state === 'live' && !silent);
    render({index, state, volume, muted:silent, active:powered()});
  }
  // Drop the connection on stop. A paused internet radio can keep downloading
  // and resume minutes behind the station.
  function release() {
    clearTimeout(timer);
    const old = audio;
    audio = null;
    hls?.destroy();
    hls = null;
    if (old) {
      old.pause();
      old.removeAttribute('src');
      old.load();
    }
  }
  function stop() {
    release();
    state = 'ready';
    update();
  }
  function applyVolume() {
    if (!audio) return;
    audio.muted = muted || volume === 0;
    audio.volume = volume / 100;
  }
  async function play(forceHls = false) {
    release();
    const stream = makeAudio();
    audio = stream;
    const {url} = stations[index];
    const playlist = url.endsWith('.m3u8');
    let tryingNative = playlist && !forceHls && stream.canPlayType('application/vnd.apple.mpegurl');
    // A previous station may still deliver events or reject its play promise.
    function failed() {
      if (audio !== stream) return;
      // Some browsers report native HLS support but reject the playlist on startup.
      if (tryingNative) return play(true);
      release();
      state = 'error';
      update();
    }
    function waiting() {
      if (audio !== stream || state === 'tuning') return;
      state = 'tuning';
      timer = setTimeout(failed, 15000);
      update();
    }
    stream.onplaying = () => {
      if (audio !== stream) return;
      tryingNative = false;
      clearTimeout(timer);
      state = 'live';
      update();
    };
    stream.onwaiting = waiting;
    stream.onended = stream.onerror = failed;
    stream.onpause = () => {
      if (audio === stream) stream.error ? failed() : stop();
    };
    state = 'ready';
    waiting();
    try {
      applyVolume();
      if (playlist && !tryingNative) {
        const {default:Hls} = await loadHls();
        if (audio !== stream) return;
        if (!Hls.isSupported()) return failed();
        hls = new Hls({enableWorker:false});
        hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) failed(); });
        hls.loadSource(url);
        hls.attachMedia(stream);
      } else {
        stream.src = url;
      }
      await stream.play();
    } catch (error) {
      if (audio !== stream) return;
      // A browser can reject autoplay before it even checks the station.
      // Release this attempt, including any HLS loader and timeout.
      if (error?.name === 'NotAllowedError') {
        release();
        state = 'pending';
        update();
      } else failed();
    }
  }
  function tune(next, start = powered()) {
    const target = (next + stations.length) % stations.length;
    if (!stations[target]) return;
    if (index === target && audio && start) return;
    index = target;
    save();
    if (start) play();
    else stop();
  }
  function setVolume(value) {
    if (!validVolume(value)) return;
    muted = false;
    volume = value;
    applyVolume();
    update();
  }
  function mute() {
    if (!volume) return setVolume(defaultVolume);
    muted = !muted;
    applyVolume();
    update();
  }
  update();
  function resume() {
    if (state === 'pending') play();
  }
  return {stop, resume, toggle:() => powered() ? stop() : play(), tune, step:delta => tune(index + delta), setVolume, mute};
}

// Leave the beginning readable, step across the excess in whole pixels,
// then hold the end before returning to the start like a DAB display.
export function displayScroll(overflow) {
  if (overflow <= 0) return null;
  // Leave a few pixels after the last letter. The DOM rounds both widths
  // to integers, so an exact-width move can leave the ellipsis in place.
  const pixels = overflow + 5;
  const start = 4000;
  const end = start + Math.max(1000, pixels * 55);
  const duration = end + 2000;
  const last = '-' + pixels + 'px';
  return {
    frames:[
      {textIndent:'0px'},
      {textIndent:'0px', offset:start / duration, easing:'steps(' + pixels + ')'},
      {textIndent:last, offset:end / duration},
      {textIndent:last},
    ],
    duration,
  };
}

export function setupRadio(options) {
  const get = name => document.getElementById('radio-' + name);
  const panel = document.getElementById('radio');
  const button = get('toggle'), dial = get('dial'), level = get('volume');
  const lines = [get('name'), get('station')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function fitDisplay() {
    for (const line of lines) {
      for (const animation of line.getAnimations()) animation.cancel();
      if (panel.hidden || options.reduce || reduced.matches) continue;
      const scroll = displayScroll(line.scrollWidth - line.clientWidth);
      if (scroll) line.animate(scroll.frames, {duration:scroll.duration, iterations:Infinity});
    }
  }
  const observer = new ResizeObserver(fitDisplay);
  observer.observe(panel.querySelector('.radio-readout'));
  reduced.addEventListener('change', fitDisplay);
  document.fonts.ready.then(fitDisplay);
  const presets = stations.map(({name}, i) => {
    const preset = document.createElement('button');
    const label = document.createElement('span');
    label.textContent = name;
    preset.append(label);
    preset.setAttribute('aria-label', 'Preset ' + (i + 1) + ' · ' + name);
    preset.onclick = () => player.tune(i, true);
    get('presets').append(preset);
    return preset;
  });
  dial.max = stations.length - 1;
  const status = {ready:'Ready', pending:'Tap to start', tuning:'Tuning…', live:'On air', error:'No signal'};
  function render({index, state, active, volume, muted}) {
    const {name, station} = stations[index];
    button.dataset.state = panel.dataset.state = state;
    const label = state === 'live' && muted ? 'Muted' : status[state];
    button.ariaDescription = state === 'ready' ? 'Radio (R)' : name + ' · ' + label + ' (R)';
    // Avoid repeating the live region on every step of the volume slider.
    if (get('name').textContent !== name) {
      get('name').textContent = name;
      get('station').textContent = station;
      get('channel').textContent = 'P' + (index + 1);
      fitDisplay();
    }
    if (get('state').textContent !== label) get('state').textContent = label;
    dial.value = index;
    dial.setAttribute('aria-valuetext', name);
    level.value = volume;
    level.setAttribute('aria-valuetext', volume + '%');
    level.style.setProperty('--level', volume + '%');
    get('mute').setAttribute('aria-pressed', muted);
    panel.querySelector('[data-icon=volume]').hidden = muted;
    panel.querySelector('[data-icon=muted]').hidden = !muted;
    panel.querySelector('[data-icon=play]').hidden = active;
    panel.querySelector('[data-icon=square]').hidden = !active;
    const action = active ? 'Stop' : 'Play';
    get('action').textContent = action;
    get('play').setAttribute('aria-label', action + ' ' + name);
    presets.forEach((preset, i) => preset.setAttribute('aria-pressed', i === index));
  }
  let storage;
  try { storage = window.localStorage; } catch {}
  const player = createRadio(render, {storage});
  player.toggle();
  // A click bubbles after the controls, so Stop and changes of station win.
  document.addEventListener('click', player.resume);
  document.addEventListener('pointerup', event => {
    if (!panel.contains(event.target)) player.resume();
  });
  document.addEventListener('keydown', event => {
    if (!event.repeat && !event.metaKey && !event.altKey && !event.ctrlKey &&
        !panel.contains(event.target)) player.resume();
  });
  get('prev').onclick = () => player.step(-1);
  get('next').onclick = () => player.step(1);
  get('play').onclick = player.toggle;
  get('mute').onclick = player.mute;
  dial.oninput = () => player.tune(dial.valueAsNumber);
  level.oninput = () => player.setVolume(level.valueAsNumber);

  // This is a floating control. Hiding it leaves the sound and the village running.
  function show(open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', open);
    if (open) get('play').focus({preventScroll:true});
  }
  function hide() {
    show(false);
    button.focus({preventScroll:true});
  }
  function toggle() { if (panel.hidden) show(true); else hide(); }
  button.onclick = toggle;
  get('hide').onclick = hide;
  function dismiss(event) {
    if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) show(false);
  }
  document.addEventListener('pointerdown', dismiss);
  document.addEventListener('focusin', dismiss);
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') hide();
  });
  window.addEventListener('pagehide', player.stop);
  return {toggle};
}
