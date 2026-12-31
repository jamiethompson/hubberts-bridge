import {watchDivisions} from './divisions.mjs';
import {villageVisits} from './visits.mjs';
import {countryside} from './countryside.mjs';
import {parkPlaces} from './park.mjs';
import {startAlerts,floodText} from './district.mjs';
import {replacementMoment,stopSource,worksSource} from './replacements.mjs';
import {rounds,bins,nextGarden,nextBin,setWorks,notice} from './parish.mjs';
import {schoolSource,schoolTermKnown,schoolDay} from './school-terms.mjs';
import {holidayInfo,holidaySource as bankCalendar} from './holidays.mjs';
import {
  advance,
  score,
  needsCrossing,
  CLEAR_ROAD,
  atPlatform,
  boardTime,
  fleet,
  platforms,
  queue,
  shifts,
  startShift,
  waitTime,
} from './game.mjs';
import { createScene } from './scene.mjs';
import { clock, operators, stops } from './village.mjs';
import { residents, life } from './residents.mjs';
import { calendarDay, dateName, londonDate, validDate } from './dates.mjs';
import {gaugeText,startGauge} from './water.mjs';
import {activity,diaryItems,thumbnail} from './diary.mjs';
import {previewRows} from './previews.mjs';
import {boxView,boxURL,drawBox} from './postbox.mjs';
import { feeds,feedDownloads } from './schedules.mjs';
import { busCalendarSources } from './bus-week.mjs';
import { railTime, compactDestination } from './rail.mjs';
import { timetableSource, publicSource, workingSource, holidaySource } from './rail-week.mjs';
import { drawLocal } from './local-people.mjs';
import {drawRoadworks} from './street-art.mjs';
import { drawBus } from './local-bus.mjs';
import { width, height } from './geometry.mjs';
import { drawProfile } from './trains.mjs';
import { icon } from './ui-icons.mjs';
import { setupRadio } from './radio.mjs';
import {windLabel} from './wind.mjs';
import { gameClock, londonTime, makeWeather } from './weather.mjs';

const get = (id) => document.getElementById(id);
function text(el,value){
  if(el.textContent!==value)el.textContent=value;
}
function setHidden(el,hidden){
  if(el.hidden!==hidden)el.hidden=hidden;
}
function control(el,disabled,description){
  if(el.disabled!==disabled)el.disabled=disabled;
  if(el.ariaDescription!==description)el.ariaDescription=description;
}
// Browser title bubbles ignore page fonts. Keep the same accessible hints
// and draw them with the rest of the pixel lettering on hover or key focus.
const hint=get('hint');
let hintTimer;
function hideHint(){
  clearTimeout(hintTimer);
  hint.hidden=true;
}
function showHint(event){
  if(event.pointerType==='touch')return;
  const target=event.target.closest('[aria-description]');
  if(!target||target.contains(event.relatedTarget))return;
  if(event.type==='focusin'&&!target.matches(':focus-visible'))return;
  hideHint();
  hintTimer=setTimeout(()=>{
    const text=target.getAttribute('aria-description');
    if(!text||!target.getClientRects().length||document.querySelector('dialog[open]'))return;
    const box=target.getBoundingClientRect();
    hint.textContent=text;
    hint.hidden=false;
    const x=box.left+(box.width-hint.offsetWidth)/2,y=box.top-hint.offsetHeight-7;
    hint.style.left=Math.round(Math.min(innerWidth-hint.offsetWidth-8,Math.max(8,x)))+'px';
    hint.style.top=Math.round(y>=8?y:box.bottom+7)+'px';
  },550);
}
document.addEventListener('pointerover',showHint);
document.addEventListener('pointerout',e=>{
  if(!e.target.closest('[aria-description]')?.contains(e.relatedTarget))hideHint();
});
document.addEventListener('focusin',showHint);
for(const event of ['focusout','pointerdown','keydown','resize','blur'])window.addEventListener(event,hideHint);
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));

function weatherIcon({ daylight, kind }) {
  const c = get('sky').getContext('2d');
  const block = (x, y, w, h, colour) => {
    c.fillStyle = colour;
    c.fillRect(x, y, w, h);
  };
  c.clearRect(0, 0, 28, 24);
  const moon = daylight < 0.5;
  if (moon) {
    block(5, 3, 11, 15, '#ffcf62');
    block(3, 5, 12, 11, '#ffe598');
    block(7, 1, 6, 17, '#ffe598');
    block(12, 12, 8, 4, '#ffe598');
    c.clearRect(11, 0, 7, 10);
    c.clearRect(13, 8, 6, 4);
    block(18, 3, 2, 2, '#ffe598');
    block(23, 7, 2, 2, '#fff1cf');
  } else {
    for (let i = 0; i < 8; i++)
      block(
        11 + Math.round(9 * Math.cos((i * Math.PI) / 4)),
        10 + Math.round(9 * Math.sin((i * Math.PI) / 4)),
        2,
        2,
        '#ffc751',
      );
    block(6, 7, 12, 8, '#ffbd37');
    block(8, 5, 8, 12, '#ffbd37');
    block(8, 7, 6, 4, '#ffec94');
  }
  if (!['unknown', 'clear'].includes(kind)) {
    block(7, 13, 20, 5, '#93abba');
    block(10, 10, 14, 9, '#c8dce6');
    block(14, 7, 7, 7, '#e9f4fb');
    block(8, 12, 18, 4, '#e9f4fb');
    if (['rain', 'storm', 'snow'].includes(kind)) {
      for (let i = 0; i < 3; i++)
        block(11 + i * 5, 20, 2, kind === 'snow' ? 2 : 4, kind === 'snow' ? '#fffcf1' : '#75cafa');
    }
  }
}
function trainImage(kind) {
  return '<canvas data-kind="' + kind + '" width="48" height="16" aria-hidden="true"></canvas>';
}
// Only fixed-size, static sprites belong here. Diary pictures depend on
// the current village, so generate those afresh when they scroll into view.
const sprites=new Map();
function sprite(canvas,key,draw){
  let image=sprites.get(key);
  if(!image){
    image=document.createElement('canvas');
    image.width=canvas.width;
    image.height=canvas.height;
    draw(image);
    sprites.set(key,image);
  }
  canvas.getContext('2d').drawImage(image,0,0);
}
function renderImages(parent) {
  for (const canvas of parent.querySelectorAll('canvas[data-kind]')) {
    const kind=canvas.dataset.kind;
    sprite(canvas,'train:'+kind,image=>drawProfile(image.getContext('2d'),kind));
  }
}
const dialog = get('dialog');
const content = get('contents');
let weather;
const skySource=makeWeather(syncSky);
const weatherNames={live:'Now',forecast:'Forecast',past:'Past model',archive:'Archive',loading:'Checking',simulated:'Simulated'};
let selected = 1;
let busy = false;
let modal = '';
const saveName = 'hubberts-bridge:v2';
function load() {
  try {
    return JSON.parse(localStorage.getItem(saveName)) || {};
  } catch {
    return {};
  }
}
const previous = load();
const options = {
  railway: previous.railway !== false,
  labels: previous.labels !== false,
  reduce: previous.reduce ?? matchMedia('(prefers-reduced-motion: reduce)').matches,
  lighting: ['day', 'night'].includes(previous.lighting) ? previous.lighting : 'live',
};
const radio = setupRadio(options);
// Old successful shifts were necessarily perfect. Finished shifts now keep
// their top on-time percentage even when replayed or undone.
const best = shifts.map((_, i) => {
  const value = previous.best?.[i];
  if (Number.isFinite(value) && value >= 0 && value <= 100) return value;
  return Array.isArray(previous.completed) && previous.completed.includes(i) ? 100 : null;
});
let current = Number.isInteger(previous.current) && shifts[previous.current] ? previous.current : 0;
function recover(index) {
  const saved = previous.sessions?.[index];
  const start = /^([01]\d|2[0-3]):[0-5]\d$/.test(saved?.start) ? saved.start : londonTime();
  const history = [{...startShift(index,start),iso:validDate(saved?.iso)?saved.iso:londonDate()}];
  const moves = [];
  if (Array.isArray(saved?.moves)) {
    for (const platform of saved.moves) {
      if (![0, 1, 2, CLEAR_ROAD].includes(platform)) break;
      const next = advance(history.at(-1), platform);
      if (next === history.at(-1)) break;
      moves.push(platform);
      history.push(next);
    }
  }
  return { history, moves };
}
const sessions = shifts.map((_, index) => recover(index));
let state = sessions[current].history.at(-1);
let road;
const scene = await createScene(select, updateRoad, buses);
const village=scene.traffic.village;
const rail=scene.traffic.rail;
const schedules=scene.traffic.schedules;
const checkGauge=startGauge(village);
const checkAlerts=startAlerts(village);
let localStore;
try{localStore=window.localStorage;}catch{}
village.visits=villageVisits(village,localStore);
const divisions=watchDivisions((house,id)=>{
  if(village.visits.trigger(house,id)&&dialog.open&&modal==='diary'){
    // Refresh a live diary without losing the search, scroll or keyboard focus.
    const search=get('find-moment'),query=search.value,focus=document.activeElement===search;
    const scroll=dialog.scrollTop;
    diary();
    const next=get('find-moment');
    next.value=query;next.oninput();
    if(focus)next.focus({preventScroll:true});
    dialog.scrollTop=scroll;
  }
},{notify:showDivisionStatus});
function showDivisionStatus(status){
  const line=get('division-status');
  if(line)line.textContent='Commons · '+status.Commons+' / Lords · '+status.Lords;
}
const ambience=countryside({centre:scene.mapCentre,storage:localStore,notify:showAmbience});
function showAmbience({enabled,volume,status}){
  if(!get('ambient-switch'))return;
  get('ambient-switch').checked=enabled;
  get('ambient-status').textContent=status;
  get('ambient-percent').textContent=volume+'%';
}
let moments=[],bookmark=null;
let displayedDate=village.iso,shownServices,shownBuses;
let railDisplay=[],railRows=[];
scene.traffic.useRail(options.railway);
road = scene.traffic.status();
function save() {
  try {
    const progress = sessions.map((s) => ({ start: s.history[0].start, iso:s.history[0].iso, moves: s.moves }));
    localStorage.setItem(saveName, JSON.stringify({ ...options, best, current, sessions: progress }));
  } catch {
    /* Play continues in memory if browser storage is disabled. */
  }
}
const timeAt = (minute) => boardTime(state.start, minute);
function chooseDefault() {
  selected = platforms.find((p) => atPlatform(state, p)) || 0;
}
function select(platform) {
  if (rail.active) return railBoard(platform);
  if (busy || dialog.open || !atPlatform(state, platform) || state.outcome !== 'playing') return;
  selected = platform;
  updateSelection();
  get('announcement').textContent = atPlatform(state, platform).id + ' selected';
}
function showJunction() {
  scene.visit([-126, -77, 4, 2]);
}
function updateRoad(latest) {
  const prior = road;
  road = latest;
  const { report } = road;
  setHidden(get('incident'),!report);
  if (report) {
    text(get('incident-name'),'A1121 · ' + report.title);
    text(get('incident-stage'),report.stage);
    get('incident').classList.toggle('patrol', report.kind === 'patrol');
    if (prior?.report?.stage !== report.stage)
      get('incident-alert').textContent = report.title + '. ' + report.stage;
  } else if (prior?.report) get('incident-alert').textContent = 'Junction clear';
  updateSelection();
}
function updateRoadControls(playable) {
  const { blocked, held, n, s, closing, occupied, canCall, attending, cordon } = road;
  const clearing = (held || closing || cordon) && occupied;
  const junction = get('junction');
  const status=blocked ? 'blocked' : held || closing || cordon ? 'hold' : 'clear';
  if(junction.dataset.state!==status)junction.dataset.state=status;
  const track = blocked
    ? 'Track blocked'
    : clearing
      ? 'Clearing…'
      : closing
        ? road.gatePhase || 'Gates in use'
        : cordon
          ? 'Police hold'
          : held
            ? 'Traffic held'
            : occupied
              ? 'Cars crossing'
              : 'Tracks clear';
  const relief=scene.traffic.crew.paired&&scene.traffic.crew.leaving>=0;
  const summon=relief?'Summon relief':'Summon Alan';
  const label=road.alanTired?(relief?'Keeper tired':'Alan’s tired'):track;
  text(get('track'),label);
  text(get('queue'),n+' north · '+s+' south');
  const hint=label+'. '+n+' queued northbound, '+s+' southbound. View junction';
  if(junction.getAttribute('aria-label')!==hint)junction.setAttribute('aria-label',hint);
  text(get('hold-label'),closing ? 'Gates in use' : blocked
    ? (rail.active?summon:'Clear · 1 min')
    : cordon
      ? 'Road closed'
      : held
        ? 'Release'
        : summon);
  get('hold').classList.toggle('urgent', blocked);
  control(get('hold'),busy || !playable || clearing || cordon || closing,
    closing ? 'The keeper is working the gates' : cordon
    ? 'Police are keeping the crossing clear'
    : blocked
      ? (rail.active?'Ask the keeper to clear the tracks':'Spend one shift minute to clear the tracks')
      : held
        ? 'Let traffic cross again'
        : 'Ask the keeper to stop traffic until the next crossing move');
  // A short shift's Clear move stays busy until the vehicles have moved.
  control(get('police'),!canCall || (!playable && !busy),attending
    ? 'Police already attending'
    : canCall
      ? 'Request a traffic patrol at the junction'
      : 'Available if the keeper cannot clear a serious blockage on the tracks');
  text(get('call-label'),road.onScene ? 'On scene' : attending ? 'Police sent' : 'Call police');
}
function blockedMove(action) {
  return road.blocked && action !== CLEAR_ROAD && needsCrossing(state, advance(state, action), action);
}
function updateSelection() {
  if(rail.active) return renderRail();
  const playable = state.outcome === 'playing';
  for (const p of platforms) {
    const train = atPlatform(state, p);
    const choice = get('service' + p);
    const pin = get('pin' + p);
    choice.disabled = pin.disabled = busy || !playable || !train;
    choice.setAttribute('aria-pressed', String(selected === p));
    pin.setAttribute('aria-pressed', String(selected === p));
  }
  updateRoadControls(playable);
  const blocked = playable && !!selected && blockedMove(selected);
  const waitBlocked = playable && blockedMove(0);
  get('dispatch').ariaDescription = blocked ? 'The gates cannot close while a vehicle is stuck on the crossing' : '';
  get('wait').ariaDescription = waitBlocked ? 'The next arrival needs the crossing' : 'Advance the shift clock';
  get('dispatch').disabled = busy || (!selected && playable) || blocked;
  get('wait').disabled = busy || !playable || waitBlocked;
  get('dispatch-label').textContent = busy
    ? 'Moving…'
    : !playable
      ? 'View result'
      : blocked
        ? 'Track blocked'
        : 'Clear signal';
  get('wait-label').textContent = waitBlocked
    ? 'Track blocked'
    : playable
      ? 'Wait ' + waitTime(state) + ' min'
      : 'Wait 1 min';
  get('undo').disabled = busy || sessions[current].moves.length === 0;
  for (const name of ['shifts', 'places', 'timetable', 'settings', 'help', 'weather','bus-board'])
    get(name).disabled = busy;
}
function drawService(p) {
  const train = atPlatform(state, p);
  const card = get('service' + p);
  const pin = get('pin' + p);
  const badge = '<span class="platform">P' + p + '</span>';
  if (!train) {
    const next = queue(state, p)[0];
    pin.hidden = true;
    card.removeAttribute('aria-description');
    card.innerHTML = `<span class="meta">${badge}</span><span class="dest">Platform clear</span>
      <span class="details">${next ? next.id + ' at ' + timeAt(next.arrival) : 'No more trains'}</span>`;
    return;
  }
  const due = train.deadline === state.minute;
  const late = train.deadline < state.minute;
  const deadline = late
    ? state.minute - train.deadline + ' min late'
    : due
      ? 'Due now'
      : 'By ' + timeAt(train.deadline);
  pin.textContent = train.id;
  pin.setAttribute('aria-label', 'Select ' + train.id + ' to ' + train.destination);
  card.ariaDescription = fleet[train.kind];
  card.innerHTML = `<span class="meta">${badge}${train.id}</span>${trainImage(train.kind)}
    <span class="dest">${train.destination}</span>
    <span class="details"><span class="${late ? 'late' : due ? 'due' : ''}">${deadline}</span>
    <span class="duration">${train.duration} min</span></span>`;
  renderImages(card);
}
function render() {
  syncSky();
  get('undo').hidden=rail.active;
  get('progress').hidden=rail.active;
  document.body.classList.toggle('railway',rail.active);
  if(rail.active) {
    get('shift-id').textContent='HBB';
    get('shift-title').textContent=dateName(village.iso,'short');
    get('clock').ariaDescription='Village time · '+dateName(village.iso);
    get('cleared').ariaDescription='Movements observed';
    get('score').ariaDescription='On time in this replay';
    railDisplay=[];
    renderRail();
    scene.update(state,weather,options);
    return;
  }
  get('wait').removeAttribute('aria-pressed');
  get('clock').ariaDescription='Shift time';
  for(const p of platforms) {
    get('service'+p).classList.remove('coming');
    get('service'+p).removeAttribute('aria-label');
  }
  const shift = shifts[current];
  const { count, percent, departures } = score(state);
  get('shift-title').textContent = shift.name;
  get('shift-id').textContent = 'Shift ' + (current + 1);
  get('clock').textContent = timeAt(state.minute);
  get('cleared').textContent = count + '/' + shift.trains.length;
  get('cleared').ariaDescription = 'Trains dispatched';
  get('score').textContent = percent === null ? 'No score' : percent + '% on time';
  get('score').classList.toggle('late', percent !== null && percent < 100);
  get('score').ariaDescription =
    best[current] === null ? 'On-time departures' : 'Personal best · ' + best[current] + '%';
  get('progress').innerHTML = shift.trains
    .map(
      (_, index) =>
        '<i class="' + (index < count ? (departures[index].delay ? 'late' : 'done') : '') + '"></i>',
    )
    .join('');
  for (const p of platforms) drawService(p);
  updateSelection();
  scene.update(state, weather, options);
}
let stopPreviews;
function clearPreviews(){
  stopPreviews?.();
  stopPreviews=undefined;
}
dialog.addEventListener('close',()=>{
  if(!dialog.open){
    clearPreviews();
    modal='';
  }
});
function close() {
  clearPreviews();
  dialog.close();
  modal = '';
}
function open(title, html, view = '') {
  clearPreviews();
  railRows=[];
  modal = view;
  get('dialog-title').textContent = title;
  content.innerHTML = html;
  renderImages(content);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function result() {
  if(rail.active)return;
  if (state.outcome !== 'complete') return;
  const { percent, onTime, total, departures } = score(state);
  const remaining = shifts.findIndex((_, i) => best[i] === null);
  const late = departures.filter((d) => d.delay);
  const summary = late.length
    ? late.map((d) => '<span>' + d.id + ' · ' + d.delay + ' min late</span>').join('')
    : 'Every train left on time. Put the kettle on.';
  open(
    'Shift complete',
    '<div class="result"><strong>' +
      percent +
      '%</strong><span>on time</span></div>' +
      '<p>' +
      onTime +
      ' of ' +
      total +
      ' on time · Best ' +
      best[current] +
      '%<br>' +
      shifts[current].name +
      ' · ' +
      state.minute +
      ' minutes</p>' +
      '<div class="delays">' +
      summary +
      '</div>' +
      (remaining >= 0
        ? '<button class="primary" data-go="' + remaining + '">Next shift</button>'
        : '<button class="primary" data-action="shifts">Choose shift</button>') +
      '<button class="secondary" data-action="restart">Play again</button>',
  );
}
function setShift(index) {
  if (busy) return;
  close();
  scene.traffic.useRail(false);
  options.railway=false;
  current = index;
  state = sessions[current].history.at(-1);
  if(!sessions[index].moves.length){state.start=londonTime();state.iso=londonDate();}
  chooseDefault();
  scene.centre();
  render();
  save();
  result();
}
function restart() {
  if(rail.active) return enterRail(rail.services[0]?.id||'resume',true);
  scene.traffic.reset();
  sessions[current] = { history: [startShift(current, londonTime())], moves: [] };
  setShift(current);
}
function undo() {
  if(rail.active)return;
  const { history, moves } = sessions[current];
  if (busy || !moves.length) return;
  close();
  const last = moves.pop();
  history.pop();
  state = history.at(-1);
  selected = platforms.includes(last) ? last : platforms.find((p) => atPlatform(state, p)) || 0;
  if (last === CLEAR_ROAD) scene.traffic.release();
  render();
  save();
  get('announcement').textContent = 'Move undone. Shift time ' + timeAt(state.minute);
}
async function play(p) {
  if(rail.active)return;
  if (busy) return;
  if (state.outcome !== 'playing') return result();
  const old = state;
  const previousChoice = selected;
  const next = advance(state, p);
  if (next === old || blockedMove(p)) return;
  busy = true;
  updateSelection();
  state = next;
  sessions[current].history.push(state);
  sessions[current].moves.push(p);
  if (state.outcome === 'complete') best[current] = Math.max(best[current] ?? 0, score(state).percent);
  save();
  await scene.move(old, state, p);
  busy = false;
  if (p === CLEAR_ROAD && atPlatform(state, previousChoice)) selected = previousChoice;
  else chooseDefault();
  render();
  const train = atPlatform(old, p);
  get('announcement').textContent =
    (train
      ? train.id + ' cleared. ' + score(state).percent + ' percent on time. '
      : p === CLEAR_ROAD
        ? 'Crossing cleared. '
        : '') +
    'Shift time ' +
    timeAt(state.minute);
  result();
}

function showShifts() {
  open(
    'Choose shift',
    `<button class="choice ${rail.active?'current':''}" data-rail="resume">
      ${trainImage('emr')}<span>${dateName(village.iso,'short')} · Working timetable
      <small>${counts()} · Village clock</small></span></button>
      <button class="secondary" data-tab="Rail">Choose date and trains</button>` +
    shifts
      .map((shift, i) => {
        const saved = sessions[i].history.at(-1);
        const count = Object.keys(saved.cleared).length;
        return `<button class="choice ${!rail.active && i === current ? 'current' : ''}" data-go="${i}">
      ${trainImage(['emr', 'db', 'emt'][i])}<span>Shift ${i + 1} · ${shift.name}
      <small>${count} / ${shift.trains.length} cleared${best[i] != null ? ' · Best ' + best[i] + '%' : ''}</small></span>
      ${best[i] != null ? '<span class="completed" aria-label="Completed">' + icon('check') + '</span>' : ''}</button>`;
      })
      .join('') + '<button class="secondary" data-action="restart">'+(rail.active?'Start from the first train':'Restart current shift')+'</button>',
  );
}
function timetable() {
  if(rail.active)return railBoard();
  const rows = shifts[current].trains.map((train) => {
    const { id, platform, destination, kind, arrival, deadline, duration } = train;
    const cleared = Object.hasOwn(state.cleared, id);
    const ready = atPlatform(state, platform)?.id === id;
    const delay = (cleared ? state.cleared[id] : state.minute) - deadline;
    const late = delay > 0;
    const type = late ? 'late' : cleared ? 'good' : ready ? 'soon' : '';
    let status = 'Arr. ' + timeAt(arrival);
    if (arrival <= state.minute) status = ready ? 'Ready' : 'Queued';
    if (cleared) status = 'On time';
    if (late) status = delay + ' min late';
    return `<div class="row">
      <div>${trainImage(kind)}<small class="code">${id}</small></div>
      <div><strong>${destination}</strong><small>P${platform} · ${duration} min</small><small>${fleet[kind]}</small></div>
      <div><span class="${type}">${status}</span><small>${cleared ? timeAt(state.cleared[id]) : 'By ' + timeAt(deadline)}</small></div>
    </div>`;
  });
  open(
    'Timetable',
    `<div class="modes"><button aria-pressed="true" data-tab="Trains">Shift</button><button data-tab="Rail">Calendar</button><button data-tab="Buses">Buses</button></div>
    <p>${shifts[current].name} · ${timeAt(state.minute)}</p>
    <p class="small">Clear each signal by the time shown. The route stays busy for the minutes listed.</p>
    <div class="schedule">${rows.join('')}</div><p class="small">Game timetable · Fictional services and timings</p>`,
  );
}
const places = [
  ['A1121 crossroads', 'Boardsides & Langrick Road', [-126, -77, 4, 2]],
  ['Signal box & crossing', 'Hubberts Bridge station', [-105, -24, 23, 2], [-89, -46, 23]],
  ['Short-stay mooring', 'South Forty Foot Drain', [-237,135,5,2]],
  ['Beet field', 'East of the village', [695,-245,4,1]],
  ['Wheat field', 'South of the pond', [255,555,3,1]],
  ['Road bridge', 'South Forty Foot Drain', [-126, 108, 5, 2]],
  ['The Wheatsheaf Inn', 'Hubberts Bridge Road', [-236, 210, 16, 2]],
  ['Cottages & pond', 'South of the Black Sluice Trail', [-6, 347, 6, 1], [55, 388, 10]],
  ['Community centre', 'Langrick Road', [-23, -377, 11, 2]],
  ...parkPlaces,
  ['Appletree sign', 'Boardsides & Langrick Road', [-210,-145,8,2]],
  ['Station pull-in', 'Boardsides', [-249,-62,5,2]],
  ['Boston Sectional Buildings', 'Boardsides', [10,-171,12,1], [65,-156,18]],
  ['Top Farm', 'Team Sellars Racing · Lineside', [-766,-217,8,1], [-758,-256,12]],
  ['Elms Farm Cottages', 'The Granary · Boardsides', [359,-218,10,1], [359,-207,9]],
  ['Monarch Lakes', 'Far Drove', [-796,314,5,1], [-786,324,4]],
  ['Royal Mail postbox','Station Road · PE20 172',boxView],
];
function explore() {
  open(
    'Hubberts Bridge',
    tabs('Places')+'<div class="places-list">' +
      places
        .map(
          ([name, location], i) =>
            '<button class="choice" data-place="' +
            i +
            '"><canvas width="124" height="78" aria-hidden="true"></canvas><span>' +
            name +
            '<small>' +
            location +
            '</small></span></button>',
        )
        .join('') +
      '</div><p class="small">Drag to explore. Pinch or use + and − to switch between normal size and 2×. The crosshair returns to the station at normal size.</p>',
  );
  stopPreviews=previewRows(dialog,content.querySelectorAll('[data-place]'),button=>{
    const i=button.dataset.place,canvas=button.querySelector('canvas');
    scene.preview(places[i][3] || places[i][2], canvas);
    if(places[i][2]===boxView)drawBox(canvas.getContext('2d'),1);
  });
}
function settings() {
  open(
    'Settings',
    `<div>Station lighting
    <div class="modes">${[
      ['live', 'Game clock'],
      ['day', 'Day'],
      ['night', 'Night'],
    ]
      .map(
        ([key, label]) =>
          '<button data-mode="' +
          key +
          '" aria-pressed="' +
          (options.lighting === key) +
          '">' +
          label +
          '</button>',
      )
      .join('')}</div></div>
    <label class="check">Train labels<input type="checkbox" data-pref="labels" ${options.labels ? 'checked' : ''}></label>
    <label class="check">Reduce motion<input type="checkbox" data-pref="reduce" ${options.reduce ? 'checked' : ''}></label>
    <section class="ambient">
      <label class="check">Live countryside<input id="ambient-switch" type="checkbox" ${ambience.enabled?'checked':''}></label>
      <div class="ambient-level">
        <label for="ambient-level">Volume</label>
        <input type="range" id="ambient-level" min="1" max="100" value="${ambience.volume}">
        <output for="ambient-level" id="ambient-percent">${ambience.volume}%</output>
      </div>
      <small role="status" id="ambient-status">${ambience.status()}</small>
      <small>Gair Wood in Leeds fades into Wicken Fen’s underwater sounds as you approach the drain. Two live streams from <a href="https://locusonus.org/soundmap/" target="_blank" rel="noopener noreferrer">Locus Sonus Vitae</a>.</small>
    </section>
    <button class="secondary" data-action="restart">${rail.active?"Start from the first train":"Restart shift"}</button>
    <p class="small">Hubberts Bridge (HBB), Lincolnshire<br>52.9754° N, 0.1101° W · Poacher Line<br>Weather from <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> for Hubberts Bridge</p>`,
  );
}
function help() {
  open(
    'How to play',
    `<p><strong>Timetable</strong> lets you pick a date for both trains and buses. The village advances by a minute a second and rolls on to the next day at midnight. A service marked Pass runs straight through. Conditional paths are simulated.</p>
    <p>Leave <strong>Auto signals</strong> on to watch or switch it off to work the box. Use <strong>Next train</strong> to skip a quiet spell. Clear the signal early in the ten-minute approach. Alan and Keith have to get downstairs and swing the gates by hand. Allow extra time when Alan is working alone.</p>
    <p>Tap a train in the timetable to replay its approach. On-time scoring uses each train’s working departure or passing time. Replaying a train replaces its last result. Each date has its own score. This device remembers the previous 30 scored dates.</p>
    <p><strong>Short shifts</strong> are still available from the top left. These are turn-based puzzles with fictional schedules.</p>
    <p>Drag the map to pan. Double-click or pinch to switch between normal size and 2×.</p>
    <p>The <strong>radio</strong> starts at 1% on your last station, or Birdsong.fm on your first visit. Press R or tap the radio to change station or volume. If you hear static and see <strong>No signal</strong>, tap the preset to retry. Hide the radio to keep listening or press <strong>Stop</strong> to disconnect.</p>
    <p>Beat your best <strong>on-time percentage</strong> for each shift. A late departure counts against your score, but you can always finish.</p>
    <p>Select a train and <strong>Clear signal</strong> by the time shown. A two-minute move at 10:00 leaves the box busy until 10:02. Check the <strong>Timetable</strong> for arrivals and deadlines.</p>
    <p>Tap the <strong>track status</strong> to watch the A1121 junction. Queues can spill onto the rails. Platform 1 departures and incoming Platform 2 trains need the gates shut.</p>
    <p><strong>Summon Alan</strong> sends the crossing keeper out to stop traffic. Call him out too often and he slows down. He catches his breath back in the signal box. The road reopens after the next crossing move.</p>
    <p>If a car gets stuck, wait for a gap or call Alan to wave the driver off the tracks. In short shifts this costs a minute.</p>
    <p>Summon Alan first. <strong>Call police</strong> becomes available only if traffic stays stuck on the tracks after the keeper tries to clear a serious queue. Injury collisions and vehicle fires bring emergency services automatically.</p>
    <p>In short shifts, <strong>Wait</strong> advances the shift clock. <strong>Undo</strong> rewinds a timetable move. Road traffic keeps running.</p>
    <p>Open <strong>Village → Diary</strong> to visit a bin round, the harvest or New Year’s Eve. Tap Return in the diary to go back to your original date and time.</p>
    <p>Open <strong>Village</strong> to follow a local or watch a bus. Tap a person or the red Shuttle on the school run to follow them. Drag to stop following. Bus delays do not affect the rail score.</p>
    <p class="small">Short shifts start on UK time and advance with your moves. Sunlight follows the game clock unless you fix it to Day or Night in Settings. Tap the sky to see where the weather came from.</p>
    <p class="small">Keys · 1 or 2 to select, Enter to dispatch, W to wait, Z to undo, T for the timetable.</p>
    <button class="primary" data-action="close">Got it</button>`,
  );
}
function roadworksDetails(){
  const {site,signal}=scene.traffic.roadworks;
  if(!site||signal==='off')return;
  const {permit}=site;
  const bundled=permit===notice;
  const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  open('Roadworks',`
    <div class="works-intro">
      <canvas id="works-picture" width="124" height="78" aria-hidden="true"></canvas>
      <div><strong>Langrick Road</strong><small>B1192 · Hubberts Bridge</small></div>
    </div>
    <p>${bundled?'<strong>Anglian Water</strong> has a permit for utility repairs and maintenance. It allows temporary traffic lights during the works.':
      'An <strong>imported permit</strong> lists temporary traffic lights on this stretch of Langrick Road.'}</p>
    <dl class="works-permit">
      <dt>Start date</dt><dd>${date.format(Date.parse(permit.start))}</dd>
      <dt>Planned end</dt><dd>${date.format(Date.parse(permit.end))}</dd>
      <dt>Reference</dt><dd id="works-ref"></dd>
    </dl>
    ${bundled?`<a href="${notice.url}" target="_blank" rel="noopener noreferrer">View permit on StreetGuide</a>`:''}
    <section class="local-info">
      <div class="works-clock">In the game <time id="works-time"></time></div>
      <strong id="works-signal"></strong>
      <small>The crew, site layout and signal timings are simulated.</small>
    </section>`,'roadworks');
  text(get('works-ref'),permit.ref);
  const picture=get('works-picture');
  scene.preview([-122,-563,6],picture,1,village.iso,village.minute);
  drawRoadworks(picture.getContext('2d'),signal);
  refreshRoadworks();
}
function refreshRoadworks(){
  const {signal}=scene.traffic.roadworks;
  text(get('works-time'),dateName(village.iso,'short')+' · '+clock(village.minute));
  const label={N:'Northbound traffic has a green light',S:'Southbound traffic has a green light',
    clear:'Both lights are red while the lane clears',off:'Temporary lights are off'};
  text(get('works-signal'),label[signal]);
}
function weatherDetails(){
  open('Hubberts Bridge',`
    <p id="sky-clock"></p><div class="forecast" id="sky-label"></div>
    <div class="sky-fact">Wind<strong id="sky-wind"></strong></div>
    <div class="sky-fact">Gusts<strong id="sky-gust"></strong></div>
    <div class="sky-fact">Sunrise<strong id="sky-rise"></strong></div>
    <div class="sky-fact">Sunset<strong id="sky-set"></strong></div>
    <p class="small" id="sky-light"></p>
    <section class="local-info"><strong id="sky-source"></strong><span id="sky-detail"></span></section>
    <p class="small">Hourly weather by <a href="https://open-meteo.com/en/docs" target="_blank" rel="noopener">Open-Meteo</a> for today and up to 15 days ahead. Earlier visits use recent model data or the <a href="https://open-meteo.com/en/docs/historical-weather-api" target="_blank" rel="noopener">weather archive</a>.</p>`,'weather');
  fillSkyPanel();
}

function fillSkyPanel(){
  const w=weather;
  const text=(id,s)=>{if(get(id).textContent!==s)get(id).textContent=s;};
  text('sky-clock',w.day+' '+w.iso.slice(0,4)+' · '+w.time+' '+w.zone);
  text('sky-label',w.temperature+'°C · '+w.label);
  text('sky-wind',windLabel(w));
  text('sky-gust',w.gust==null?'Unavailable':w.gust+' mph');
  text('sky-rise',w.sunrise);
  text('sky-set',w.sunset);
  text('sky-light',options.lighting==='live'?'Lighting follows the '+(rail.active?'village':'shift')+' clock.':
    'Lighting fixed to '+options.lighting+'. Choose Game clock in Settings to follow the sun.');
  const explanation={
    live:'Current model conditions for the station.',
    forecast:'Hourly forecast for the selected time.',
    past:'Earlier model forecast for this hour. Actual conditions may have differed.',
    archive:'Historical estimate for this hour from weather models and observations.',
    loading:'Checking for hourly data. Showing seasonal weather in the meantime.',
    simulated:'No hourly data for this visit. The same date and time give the same seasonal weather.'
  };
  text('sky-source',weatherNames[w.status]+(w.sampleTime?' · '+w.sampleTime:'')+(w.cached?' · Cached':''));
  text('sky-detail',explanation[w.status]);
}

// Keep the weather panel open and retain scroll and focus during a replay.
// The scene samples the sun directly, including between these clock ticks.
function syncSky(){
  const next=skySource.at(gameClock(village,rail.active?null:state),options.lighting);
  if(next===weather)return;
  const w=weather=next;
  weatherIcon(w);
  get('local').textContent=w.time;
  get('temperature').textContent=(w.status==='simulated'||w.status==='loading'?'~':'')+w.temperature+'°C';
  const source=weatherNames[w.status];
  get('weather-source').textContent=source;
  get('weather').ariaDescription='Hubberts Bridge · '+w.time+' · '+source+' · '+w.label;
  get('weather').setAttribute('aria-label',get('weather').ariaDescription+' '+get('temperature').textContent);
  scene.update(state,w,options);
  if(dialog.open&&modal==='weather')fillSkyPanel();
}
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) {
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      close();
  }
});
get('close').onclick = close;
content.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const { go, action, mode, place } = button.dataset;
  const {tab,run,person}=button.dataset;
  if(button.dataset.coach!==undefined){
    const run=rail.plan.runs[Number(button.dataset.coach)];
    if(run)playMoment(replacementMoment(run));
    return;
  }
  if(button.dataset.moment!==undefined)return playMoment(moments[Number(button.dataset.moment)]);
  if(button.dataset.backtime)return playMoment(bookmark,true);
  if(button.dataset.source)return villageSources();
  if(button.dataset.day) return changeDay(button.dataset.day);
  if(button.dataset.feeds) return dataPanel();
  if(button.dataset.holidays)return syncCalendar(true);
  if(button.dataset.refresh) return sync(true);
  if(button.dataset.rail) return enterRail(button.dataset.rail);
  if(tab) return ({Diary:diary,Rail:railBoard,People:people,Buses:buses,Places:explore,Trains:timetable})[tab]();
  if(run!==undefined){close();scene.watchBus(Number(run));refreshVillage();return;}
  if(person!==undefined){close();scene.follow(Number(person));return;}
  if (place !== undefined) {
    const [name, , target] = places[Number(place)];
    scene.visit(target);
    close();
    get('announcement').textContent = 'Map centred on ' + name;
  }
  if (go !== undefined) setShift(Number(go));
  if (action) ({ restart, undo, close, shifts: showShifts })[action]();
  if (mode) {
    options.lighting = mode;
    syncSky();
    content
      .querySelectorAll('[data-mode]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    scene.update(state, weather, options);
    save();
  }
});
content.addEventListener('input',event=>{
  if(event.target.id==='ambient-level')ambience.setVolume(event.target.valueAsNumber);
});
content.addEventListener('change', (event) => {
  if(event.target.id==='ambient-switch')return ambience.setEnabled(event.target.checked);
  if(event.target.dataset.import)return importData(event.target);
  if(event.target.id==='service-date')return changeDay(event.target.value);
  const pref = event.target.dataset.pref;
  if (!pref) return;
  options[pref] = event.target.checked;
  scene.update(state, weather, options);
  save();
});
for (const p of platforms) {
  get('pin' + p).onclick = get('service' + p).onclick = () => select(p);
}
get('junction').onclick = get('incident').onclick = showJunction;
get('hold').onclick = () => {
  if(rail.active) {scene.traffic.hold(road.blocked);return;}
  if (busy || state.outcome !== 'playing') return;
  if (road.blocked) return play(CLEAR_ROAD);
  scene.traffic.hold();
};
get('police').onclick = () => {
  if ((rail.active || busy || state.outcome === 'playing') && scene.traffic.call()) showJunction();
};
get('weather').onclick = weatherDetails;
get('roadworks').onclick = roadworksDetails;
get('help').onclick = help;
get('settings').onclick = settings;
get('shifts').onclick = showShifts;
get('places').onclick = diary;
get('bus-board').onclick=buses;
refreshVillage();
setInterval(refreshVillage,300);
get('undo').onclick = undo;
get('wait').onclick = () => {
  if(!rail.active) return play(0);
  rail.toggle();
  renderRail();
};
get('dispatch').onclick = () => {
  if(!rail.active) return play(selected);
  if(rail.info().close) rail.clear();
  else { scene.centre(); scene.traffic.nextTrain(); }
  renderRail();
};
get('timetable').onclick = timetable;
document.addEventListener('keydown', (event) => {
  if (dialog.open || event.altKey || event.metaKey || event.ctrlKey || event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === 'r') return radio.toggle();
  if (busy || event.target.closest('#radio')) return;
  if(key==='enter' && !event.target.closest('button'))get('dispatch').click();
  else if(key==='w')get('wait').click();
  else if (key === '1' || key === '2') {
    select(Number(key));
    get('dispatch').focus({ preventScroll: true });
  } else if (key === 't') timetable();
  else if (key === 'z') undo();
  else return;
  event.preventDefault();
});
window.addEventListener('online',skySource.reconnect);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncSky();});
chooseDefault();
updateRoad(road);
render();
result();

function tabs(active) {
  return '<div class="modes village-tabs">'+['Diary','People','Buses','Places'].map(t=>
    `<button data-tab="${t}" aria-pressed="${t===active}">${t}</button>`).join('')+'</div>';
}
function previewSprite(canvas, draw) {
  const ctx=canvas.getContext('2d');
  ctx.save();
  ctx.translate(Math.floor(canvas.width/2)-width/2,Math.floor(canvas.height*0.8)-height/2);
  draw(ctx);
  ctx.restore();
}
function people() {
  const coats=['rose','purple','blue','red','teal','orange','yellow','violet','green','rust','blue','pink',
    'turquoise','scarlet','teal','tan','mauve','amber','lilac','slate blue','coral','gold','purple','orange',
    'teal','pink','green','brown','pink','blue','orange','sky blue'];
  const items={stick:'with a stick',bag:'with a bag',cap:'with a cap',case:'with a case',dog:'with a dog',
    camera:'with a camera',rucksack:'with a rucksack',bike:'with a bike',angler:'with a fishing rod'};
  open('Hubberts Bridge',tabs('People')+
    `<div class="village-now"><strong id="village-time"></strong><small>Village time</small></div>
    <p class="small" id="people-hint"></p>
    <div class="portraits">${residents.map(p=>
    `<button data-person="${p.id}" aria-label="Follow person in ${coats[p.id]} ${items[p.style]||''}" hidden>
      <canvas width="36" height="22" aria-hidden="true"></canvas>
    </button>`).join('')}</div>`,'people');
  refreshVillage();
}
function buses() {
  shownServices=rail.services;
  shownBuses=village.calls;
  const calls=village.calls;
  open('Village buses',tabs('Buses')+
    `<div class="village-now"><strong id="village-time"></strong><button class="to-trains" data-tab="Rail">${icon('list')} Trains</button></div>
    ${calendar()}
    ${rail.plan.works?'<p class="small">Engineering work today. Replacement coaches pass through without stopping. See Trains for details.</p>':roadConnections()}
    <p class="small">${calls.length?'Tap a local bus to watch it at the stop.':'No scheduled local buses today.'} Short shifts keep their own clock.</p>
    <div class="bus-list">${calls.map(r=>
      `<button data-run="${r.id}" aria-label="Watch ${r.time} ${r.route} to ${r.to}">
       <span class="bus-time">${r.time}<canvas width="66" height="42" aria-hidden="true"></canvas></span>
       <span class="bus-description"><strong><b class="route-tag r${r.route}">${r.route}</b>${r.to}</strong>
       <small>${r.stop.name} · ${{E:'East',W:'West',N:'North'}[r.dir]}</small>
       <small>${operators[r.route][0]}</small></span>
       <span class="run-status"></span>
      </button>`).join('')}</div>
    <p class="small">Published stop times, with simulated vehicles, passengers and delays. Times follow the local service date, including after midnight.</p>
    <div class="sources"><strong>Local stops</strong>${Object.values(stops).map(s=>
      `<a target="_blank" rel="noopener noreferrer" href="https://bustimes.org/stops/${s.id}">${s.name} · ${s.road}</a>`).join('')}</div>
    <div class="sources"><strong>Timetable sources</strong>${Object.entries(operators).map(([route,[name,url]])=>
      `<a target="_blank" rel="noopener noreferrer" href="${url}">${route} · ${name}</a>`).join('')}</div>`,'buses');
  content.querySelectorAll('[data-run] canvas').forEach((canvas,i)=>{
    const {route}=calls[i];
    sprite(canvas,'bus:'+route,image=>previewSprite(image,ctx=>drawBus(ctx,[0,0,-1,0],1,0,{route,passengers:4},true)));
  });
  refreshVillage();
}
function refreshVillage() {
  if(document.hidden) return;
  if(!rail.active&&!busy)syncSky();
  const changed=displayedDate!==village.iso;
  if(changed){displayedDate=village.iso;render();}
  if(rail.active)renderRail();
  if(dialog.open && modal==='rail') {
    if(changed || shownServices!==rail.services) return railBoard();
    updateRailBoard();
  }
  if(dialog.open && modal==='buses' && (changed || shownBuses!==village.calls || shownServices!==rail.services))return buses();
  if(dialog.open && modal==='feeds')refreshFeeds();
  if(dialog.open && modal==='roadworks')refreshRoadworks();
  if(dialog.open && modal==='sources'){
    if(changed)showCalendar();
    if(get('gauge-source').textContent!==gaugeText(village))get('gauge-source').textContent=gaugeText(village);
  }
  if(dialog.open && modal==='diary'){
    if(changed)return diary();
    refreshDiary();
  }
  const next=village.next(), message=next?village.status(next.id):'';
  const run=rail.active&&rail.plan.runs.find(r=>r.stop&&village.minute>=r.at-31);
  const coach=run&&rail.replacement(run.train);
  const show=coach&&coach.left==null;
  text(get('bus-route'),show?'Rail':next?.route||'Buses');
  text(get('bus-to'),show?run.destination:next?.to||(village.calls.length?'Finished':'No service'));
  text(get('bus-when'),show?coach.arrived!=null?(run.dir==='E'?'Boarding':'Arrived'):
    village.minute>run.at?'Delayed':'~'+clock(run.at):message==='Boarding'||message==='Delayed'?message:next?.time||'');
  if(!dialog.open || (modal!=='buses' && modal!=='people')) return;
  text(get('village-time'),dateName(village.iso,'day')+' · '+clock(village.minute));
  for (const b of content.querySelectorAll('[data-run]')) {
    const id=Number(b.dataset.run);
    const state=village.status(id);
    b.classList.toggle('next',next?.id===id);
    text(b.querySelector('.run-status'),state || (next?.id===id?'Next':'Watch'));
  }
  if(modal==='people'){
    let visible=false;
    for (const b of content.querySelectorAll('[data-person]')) {
      const p=residents[b.dataset.person];
      const show=!!life(p,village).pose;
      setHidden(b,!show);
      if(show && !b.dataset.drawn){
        previewSprite(b.querySelector('canvas'),ctx=>drawLocal(ctx,[p.style==='dog'?-4:0,0,0,1],1,0,p,'stand',true));
        b.dataset.drawn='1';
      }
      if(show)visible=true;
    }
    text(get('people-hint'),visible?'Tap someone here or on the map to follow them. Drag the map to stop.':'Nobody to follow at the moment.');
  }
}

function enterRail(id, restart=false) {
  close();
  options.railway=true;
  scene.traffic.useRail(true);
  if(restart) rail.clearResults();
  if(id==='resume') scene.centre();
  else scene.watchTrain(id);
  render();
  save();
}
function nextOnLine(p,info) {
  const groups=rail.groups;
  for(let i=info.position;i<groups.length;i++) {
    const train=(i===info.position?info.group:groups[i]).trains.find(t=>t.platform===p);
    if(!train) continue;
    if(i===info.position && info.delay!=null &&
        village.minute>train.depart+info.delay && !rail.animation(p)) continue;
    return train;
  }
}
function renderRail() {
  syncSky();
  const info=rail.info();
  const minute=village.minute;
  const blocked=road.blocked && !info.locked;
  updateRoadControls(true);
  const dispatch=get('dispatch');
  const frames=platforms.map(p=>rail.animation(p));
  const active=frames.find(f=>f && Math.abs(f.offset)<340);
  const canClear=info.close && !info.locked && !info.permitted;
  control(dispatch,info.close && (!canClear || blocked),
    blocked && info.close?'A vehicle is blocking the crossing':
    info.close?'Set the route for the approaching train':'Skip to ten minutes before the next movement');
  text(get('dispatch-label'),!info.close?'Next train':blocked?'Track blocked':
    active?.stopped?'At platform':active?'Train moving':scene.traffic.crew.opening?'Reopening…':info.delay!=null?'Signal clear':
    info.locked||info.permitted?'Clearing…':'Clear signal');
  const auto=get('wait');
  if(auto.getAttribute('aria-pressed')!==String(info.auto))auto.setAttribute('aria-pressed',String(info.auto));
  control(auto,false,info.auto?'Switch to manual signalling':'Let the signal box clear trains automatically');
  text(get('wait-label'),'Auto signals');
  text(get('clock'),railTime(minute));
  text(get('cleared'),rail.services.length?info.count+'/'+rail.services.length:'');
  text(get('score'),rail.plan.works?'Line closed':info.count?info.percent+'% on time':'No score');
  get('score').classList.toggle('late',info.count>0 && info.percent<100);
  const cards=platforms.map(p=>{
    const train=nextOnLine(p,info);
    const f=frames[p-1];
    if(!train)return null;
    const soon=info.close && train===info.next;
    const late=minute>train.at && !f && info.delay==null;
    const timing=f?.stopped?'Departs '+railTime(train.depart+info.delay):
      f && minute>=train.depart+info.delay?(train.stops?'Departed':'Passed'):
      f?(Math.abs(f.offset)<300?'Moving':'Approaching'):
      late && soon?'Held at signal':(train.stops?'Stops ':'Passes ')+railTime(train.at);
    return {train,soon,timing};
  });
  for(const p of platforms) {
    const line=cards[p-1],prior=railDisplay[p-1];
    if(prior && prior.train===line?.train && prior.timing===line?.timing &&
       prior.soon===line?.soon && prior.works===rail.plan.works)continue;
    railDisplay[p-1]={...line,works:rail.plan.works};
    const card=get('service'+p);
    const pin=get('pin'+p);
    card.disabled=false;
    pin.disabled=false;
    card.removeAttribute('aria-pressed');
    pin.removeAttribute('aria-pressed');
    card.classList.toggle('coming',!!line?.soon);
    const badge='<span class="platform">P'+p+'</span>';
    if(!line) {
      card.removeAttribute('aria-label');
      card.ariaDescription='View timetable';
      card.innerHTML=`<span class="meta">${badge}</span><span class="dest">${rail.plan.works?'Line closed':'Line clear'}</span>
        <span class="details">${rail.plan.works?'Engineering work':'End of service'}</span>`;
      continue;
    }
    const {train,soon,timing}=line;
    card.ariaDescription=[fleet[train.kind],train.optional?'Conditional':'', 'View '+train.headcode+' in the timetable'].filter(Boolean).join(' · ');
    card.setAttribute('aria-label',train.headcode+' · '+train.destination+' · '+timing);
    card.innerHTML=`<span class="meta">${badge}${train.headcode}</span>${trainImage(train.kind)}
      <span class="dest">${compactDestination(train)}</span>
      <span class="details"><span class="${soon?'due':''}">${timing}</span></span>`;
    renderImages(card);
  }
}
function roadConnections(){
  const {works,runs}=rail.plan;
  if(!works&&!runs.length)return '';
  const source=works?worksSource:stopSource;
  return `<section class="rail-heading"><strong>${works?'Engineering work':'Rail replacement · Simulated'}</strong>
    <small>${works?'Boston to Sleaford via Heckington. No coaches call at Hubberts Bridge.':'One cancelled call. Meet the coach on the A1121 beside the station.'}
    Coach times and allocation are simulated. Cancellations don’t affect your score.</small>
    <a href="${source}" target="_blank" rel="noopener">${works?'National Rail notice':'EMR station guide'}</a>
    <div class="rail-list">${runs.map((run,i)=>`<button data-coach="${i}">
      <span class="rail-id">${icon('bus')}</span>
      <span class="rail-route"><strong>${run.destination}</strong><small>${works?'Passes on A1121':run.train.headcode+' cancelled · '+railTime(run.train.at)}</small></span>
      <span class="rail-stamp"><strong>~${railTime(run.at)}</strong><small>${works?'No stop':'Coach'}</small></span>
    </button>`).join('')}</div></section>`;
}

function railBoard(platform) {
  const services=rail.services;
  shownServices=services;
  const info=schedules.info(village.iso);
  const tabs=rail.active?
    '<button aria-pressed="true" data-tab="Rail">Trains</button>':
    '<button data-tab="Trains">Shift</button><button aria-pressed="true" data-tab="Rail">Calendar</button>';
  const rows=services.map(t=>{
    const desc=t.headcode==='3J42'?t.category+' · '+compactDestination(t):t.category;
    const title=t.stops?'Stop':'Pass';
    return `<button data-train="${t.id}" data-rail="${t.id}" aria-label="Watch ${t.headcode} to ${t.destination} at ${railTime(t.at)} · ${title}">
      <span class="rail-id">${trainImage(t.kind)}${t.headcode}</span>
      <span class="rail-route"><strong>${t.destination}</strong>
        <small>From ${t.origin}</small><small>${desc}${t.optional?' · Conditional':''}</small>
        ${t.alternatives.length?'<small>Alternative '+t.alternatives.map(a=>a.headcode+' to '+a.destination+' at '+railTime(a.at)).join(' / ')+'</small>':''}</span>
      <span class="rail-stamp"><strong>${railTime(t.at)}</strong>
      <small class="${t.stops?'call':''}">${t.stops?'Dep '+railTime(t.depart):'Pass'} · P${t.platform}</small>
      <small data-result></small></span>
    </button>`;
  });
  open('Rail timetable',`<div class="modes">${tabs}<button data-tab="Buses">Buses</button></div>
    ${calendar()}
    ${roadConnections()}
    <div class="rail-heading" ${rail.plan.works?'hidden':''}><strong>${counts()}</strong>
    <small>${info.note || 'Tap a service to play its approach. Times are scheduled to the half-minute.'}</small></div>
    <div class="rail-filters" ${rail.plan.works?'hidden':''}><button data-filter="all" aria-pressed="true">All</button><button data-filter="stops">Stops</button><button data-filter="passes">Passes</button><button data-filter="freight">Other</button></div>
    <div class="rail-list">${rows.join('')}</div>
    <p class="small" id="empty-paths" hidden>No services match this filter on this date.</p>
    <p class="small">Working times include passes, stops and conditional freight or engineering paths. The game simulates one train per shared path. Delays and train formations are simulated.</p>

    <div class="sources"><strong>Timetable sources</strong>
    <a href="${timetableSource(village.iso)}" target="_blank" rel="noopener noreferrer">Traksy · Hubberts Bridge</a>
    <a href="${workingSource}" target="_blank" rel="noopener noreferrer">Network Rail · YA05 and YH18</a>
    <a href="${publicSource}" target="_blank" rel="noopener noreferrer">East Midlands Railway · Table 7</a></div>`,'rail');
  // Rows follow the service list, including when filters hide some of them.
  railRows=Array.from(content.querySelectorAll('[data-train]'),(row,i)=>({
    row,train:services[i],label:row.querySelector('[data-result]')
  }));
  updateRailBoard();
  get('empty-paths').hidden=rail.plan.works||services.length>0;
  const train=platform && nextOnLine(platform,rail.info());
  if(train)content.querySelector('[data-train="'+train.id+'"]').scrollIntoView({block:'center'});
}
function updateRailBoard() {
  const info=rail.active?rail.info():null;
  const next=info?.next;
  for(const {row,train,label} of railRows){
    const time=rail.result(train.id);
    const current=next===train && (info.delay==null || village.minute<train.depart+info.delay);
    row.classList.toggle('next',current);
    const late=time>train.depart;
    const message=current?'Next':time==null?'':late?'+'+(time-train.depart)+' min':'On time';
    text(label,message);
    const style=current?'current':late?'delayed':'punctual';
    if(label.className!==style)label.className=style;
  }
}
content.addEventListener('click',event=>{
  const button=event.target.closest('[data-filter]');
  if(!button)return;
  const filter=button.dataset.filter;
  for(const tab of content.querySelectorAll('[data-filter]')) tab.setAttribute('aria-pressed',String(tab===button));
  for(const {row,train} of railRows){
    row.hidden=filter==='stops'?!train.stops:filter==='passes'?train.stops:filter==='freight'?!train.optional:false;
  }
  get('empty-paths').hidden=!!content.querySelector('[data-train]:not([hidden])');
});

function counts(){
  const n=rail.services.length;
  const stops=rail.services.filter(t=>t.stops).length;
  const extra=rail.services.filter(t=>t.optional).length;
  return stops+' stops · '+(n-stops-extra)+' passenger passes · '+extra+' conditional';
}

function calendar(){
  const iso=village.iso;
  const monday=calendarDay(iso,-((new Date(iso).getUTCDay()+6)%7));
  return `<div class="calendar">
    <div class="date-nav">
      <button data-day="-7" aria-label="Previous week" ${validDate(calendarDay(iso,-7))?'':'disabled'}>${icon('down')}</button>
      <label><span>${dateName(iso)}</span><input type="date" id="service-date" value="${iso}" aria-label="Service date" min="2000-01-01" max="2099-12-31"></label>
      <button data-day="7" aria-label="Next week" ${validDate(calendarDay(iso,7))?'':'disabled'}>${icon('down')}</button>
    </div>
    <div class="week">${Array.from({length:7},(_,i)=>{
      const date=calendarDay(monday,i);
      return `<button data-day="${date}" ${validDate(date)?'':'disabled'} aria-pressed="${iso===date}" aria-label="${dateName(date)}"><small>${dateName(date,'day').slice(0,3)}</small><b>${Number(date.slice(-2))}</b></button>`;
    }).join('')}</div>
    <div class="week-tools"><button data-day="today">Today</button><button data-feeds="open">Data sources ${icon('down')}</button></div>
  </div>`;
}
function changeDay(value){
  const iso=value==='today'?londonDate():['7','-7'].includes(value)?calendarDay(village.iso,Number(value)):value;
  if(!validDate(iso)||iso===village.iso)return;
  const busView=modal==='buses';
  scene.centre();
  scene.traffic.chooseDate(iso);
  displayedDate=village.iso;
  render();
  if(busView)buses();
  else railBoard();
}
function dataPanel(){
  const info=schedules.info(village.iso);
  const labels={rail:'Network Rail · Working timetable','36':'Sleafordian Coaches · 36',M3:'Stagecoach East Midlands · M3',B5X:'Brylaine Travel · B5X'};
  const source={rail:workingSource,'36':operators['36'][1],M3:busCalendarSources.M3,B5X:busCalendarSources.B5X};
  open('Timetable data',`<div class="modes"><button data-tab="Rail">Trains</button><button data-tab="Buses">Buses</button></div>
    <div class="village-now"><strong>${dateName(village.iso)}</strong><button data-source="local">Village data</button></div>
    <div class="feed-list">${feeds.map(k=>`<div><a href="${source[k]}" target="_blank" rel="noopener noreferrer">${labels[k]}</a><small id="source-${k}"></small><div class="file-actions"><a href="${feedDownloads[k]}" target="_blank" rel="noopener noreferrer">Download ${k==='rail'||k==='M3'?'ZIP':'XML'}</a><label>Import file<input type="file" aria-label="Import ${labels[k]}" data-import="${k}" accept=".xml,.zip,application/zip,text/xml,application/xml"></label></div></div>`).join('')}</div>
    <button class="secondary" data-refresh="check">Refresh timetables</button>
    <p class="small">Your browser checks daily while the game is open. Some operators block direct browser requests. To update a blocked source, download its file and choose Import file. Files stay on your device. The last usable timetable remains in play until an update succeeds and the gates reopen.</p>
    <p class="small">Rail dates run from ${dateName(info.first,'short')} ${info.first.slice(0,4)} to ${dateName(info.last,'short')} ${info.last.slice(0,4)}. Outside those dates the game repeats a weekday pattern. The published schedule can differ from trains actually running. Late changes and cancellations may be missing.</p>
    <p class="small">The <a href="${busCalendarSources.openData}" target="_blank" rel="noopener">Bus Open Data Service</a> supplies the operators’ TransXChange files. The game uses local stop times and published holiday exceptions.</p>
    <div class="sources"><strong>Holiday notices</strong>${[['East Midlands Railway',holidaySource],['Stagecoach',busCalendarSources.M3Christmas],['Brylaine',busCalendarSources.B5XChristmas]].map(([name,url])=>`<a href="${url}" target="_blank" rel="noopener">${name}</a>`).join('')}</div>
    <p class="small">Contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener">Open Government Licence v3.0</a>.</p>`,'feeds');
  refreshFeeds();
}
function refreshFeeds(){
  if(modal!=='feeds')return;
  for(const key of feeds){
    const el=get('source-'+key),value=schedules.summary(key,village.iso);
    if(el.textContent!==value)el.textContent=value;
  }
  const button=content.querySelector('[data-refresh]');
  button.disabled=schedules.running;
  button.textContent=schedules.running?'Checking timetables…':'Refresh timetables';
}
function showCalendar(){
  if(modal!=='sources')return;
  get('ea-status').textContent=floodText(village);
  const {busy,status,label}=holidayInfo(village.iso);
  get('bank-day').textContent=dateName(village.iso,'short')+' · '+label;
  get('bank-status').textContent=status;
  get('bank-refresh').disabled=busy;
  const brown=nextGarden(village.iso);
  get('next-bins').textContent=rounds.map(r=>{
    const event=nextBin(village.iso,r);
    return r.street+' · '+dateName(event.iso,'short')+' · '+bins[event.bin].title+(event.food?' + food':'')+(event.verified?'':' (repeat cycle)');
  }).join('  /  ')+(brown?'  /  Brown · '+dateName(brown.iso,'short')+' · Simulated':'');
  get('term-day').textContent=!schoolTermKnown(village.iso)?'Outside published school dates':
    schoolDay(village.iso)?'School day':'No school run';
}
async function syncCalendar(force){
  const pending=scene.traffic.syncHolidays(force);
  showCalendar();
  const changed=await pending;
  showCalendar();
  if(changed&&dialog.open&&modal==='diary')diary();
}
function sync(force=false){
  syncCalendar(force);
  if(force){checkGauge(true);checkAlerts(true);}
  schedules.refresh(force,refreshFeeds);
  refreshFeeds();
}
sync();
window.addEventListener('online',()=>{syncCalendar(true);schedules.refresh(false,refreshFeeds);});
setInterval(()=>{if(!document.hidden)sync();},3600000);

function diary(){
  moments=diaryItems(village,schedules,options.reduce,scene.golfMoments());
  open('Village diary',tabs('Diary')+
    `<div class="village-now"><strong id="diary-time"></strong><button data-source="local">Village data ${icon('down')}</button></div>
     <div class="local-info"><span id="diary-now"></span><small id="diary-gauge"></small></div>
     ${bookmark?'<button class="secondary" data-backtime="1">'+icon('undo')+' Return to '+dateName(bookmark.iso,'short')+' · '+clock(bookmark.minute)+'</button>':''}
     <p class="small">Tap an entry to visit that date and time. The village carries on while you watch.</p>
     <input id="find-moment" type="search" placeholder="Find a diary entry" aria-label="Find a diary entry" autocomplete="off">
     <p id="nothing-found" role="status" class="small" hidden>No matching entries</p>
     <div class="places-list moments">${moments.map((m,i)=>
       '<button class="choice" data-moment="'+i+'"><canvas width="124" height="78" aria-hidden="true"></canvas><span><strong>'+m.title+'</strong><small>'+m.detail+'</small><b>'+m.when+'</b></span>'+icon('down')+'</button>').join('')}</div>
     <p class="small">The diary follows local records. People, journeys and seasonal celebrations are simulated. Dates beyond the rail timetable use a repeating weekly pattern.</p>`,'diary');
  const choices=[...content.querySelectorAll('[data-moment]')];
  const keywords=moments.map(m=>[m.title,m.detail,m.when,m.iso,m.kind,m.bin,
    m.kind==='coach'?'rail replacement bus A1121':m.kind==='chips'?'chip van hungry plaice':''].join(' ').toLowerCase());
  const search=get('find-moment');
  search.oninput=()=>{
    const words=search.value.toLowerCase().trim().split(/\s+/);
    let matches=0;
    for(const [i,button] of choices.entries()){
      const show=words.every(word=>keywords[i].includes(word));
      setHidden(button,!show);
      if(show)matches++;
    }
    get('nothing-found').hidden=matches!==0;
  };
  stopPreviews=previewRows(dialog,choices,button=>
    thumbnail(button.querySelector('canvas'),moments[button.dataset.moment],scene,residents));
  refreshDiary();
}
function refreshDiary(){
  const write=(id,value)=>{const el=get(id);if(el&&el.textContent!==value)el.textContent=value;};
  write('diary-time',dateName(village.iso,'short')+' · '+clock(village.minute));
  write('diary-now',activity(village).join(' · '));
  write('diary-gauge',gaugeText(village));
}
function playMoment(item,back=false){
  if(!item)return;
  if(!back && !bookmark)bookmark={iso:village.iso,minute:village.minute,rail:options.railway};
  close();
  options.railway=back?item.rail:true;
  scene.traffic.useRail(options.railway);
  scene.traffic.jump(item.iso,item.minute);
  displayedDate=village.iso;
  if(back){
    bookmark=null;scene.centre();
  }else{
    scene.visit(item.at);
    if(item.kind==='golf')scene.watchGolf(item.slot);
    if(item.kind==='school'||item.kind==='homeward')scene.watchSchool();
    if((item.kind==='coach'||item.kind==='lift'&&item.drop)&&!options.reduce&&item.rider!=null)scene.follow(item.rider);
  }
  get('announcement').textContent=(back?'Returned to village':item.title)+' · '+dateName(item.iso)+' · '+clock(item.minute);
  render();save();refreshVillage();
}
function villageSources(){
  const link=(href,label)=>'<a href="'+href+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
  open('Village data',`
    <div class="modes"><button data-tab="Diary">Diary</button><button data-feeds="open">Timetables</button></div>
    <p class="small">The village runs in this browser. Water levels use the latest reading. Weather follows the selected hour at Hubberts Bridge. Open-Meteo supplies up to 16 days including today, recent model data and historical estimates. Unavailable hours use repeatable seasonal weather. Tap the sky for the source. Imported files and saved games stay on this device.</p>
    <div class="village-data">
    <section><strong>Westminster</strong>
    <p>A new ${link('https://commonsvotes-api.parliament.uk/','Commons')} division can bring travellers to Boardsides. A new ${link('https://lordsvotes-api.parliament.uk/','Lords')} division triggers a fictional Lancaster flyover in any season. The game checks published results every 90 seconds while open. Replay either scene in the diary.</p>
    <small id="division-status"></small>
    <p>Contains Parliamentary information licensed under the ${link('https://www.parliament.uk/site-information/copyright/open-parliament-licence/','Open Parliament Licence v3.0')}.</p></section>
    <section><strong>Live countryside</strong>
    <p>Switch on in Settings. The ${link('https://www.gairwood.stream/','Gair Wood')} microphones in Leeds and Kathy Hinde’s ${link('https://kathyhinde.co.uk/listen-to-the-voices-of-the-fen-02/','Wicken Fen')} hydrophone in Cambridgeshire play in real time via ${link('https://locusonus.org/soundmap/','Locus Sonus Vitae')}. Neither microphone is at the station.</p></section>
    <section><strong>South Forty Foot Drain</strong><b id="gauge-source"></b>
    <p>Water levels use the upstream ${link('https://check-for-flooding.service.gov.uk/station/6226','Donington Bridge gauge')} as a guide. The ${link('https://www.gov.uk/guidance/information-for-boaters-black-sluice-navigation-forty-foot-drain','48-hour limit')} applies to moored boats. Visits are invented.</p>
    <small>This uses Environment Agency flood and river level data from the real-time data API (Beta).</small></section>
    <section><strong>Flood alerts</strong><b id="ea-status"></b>
    <p>The ${link('https://environment.data.gov.uk/flood-monitoring/doc/reference','Environment Agency')} search covers areas within roughly 5 km. A current alert can bring out sandbags in today’s village. For safety information use ${link('https://check-for-flooding.service.gov.uk/','GOV.UK')}.</p></section>
    <section><strong>Boston United</strong>
    <p>The ${link('https://www.bostonunited.co.uk/news/fixtures--20262027-2987192.html','2026/27 league fixture list')} shapes traffic on home match days. It follows the published schedule. Times may change. Journeys, passengers and breakdowns are simulated.</p></section>
    <section><strong>Polling days</strong><p>The ${link('https://www.boston.gov.uk/media/25055/Situation-of-Polling-Stations/pdf/Situation_of_Polling_Staions.pdf?m=1717781814750','polling district list')} places K&amp;F5 at Kirton Holme. The 2024 general election and 2025 county election bring extra journeys south.</p></section>
    <section><strong>Building work</strong><p>${link('https://plota.co.uk/application/r5lulkc5','Planning record B/25/0233')} inspired the flat-roofed extension. The house and the work schedule are fictional. Fence damage from major collisions is saved on this device.</p></section>
    <section><strong>Bank holidays</strong><b id="bank-day"></b>
    <p>${link(bankCalendar,'GOV.UK · England and Wales')} supplies the dates, including substitute days. The game checks daily and keeps a local copy. Bus operators set their own exceptions. Holiday traffic and pub visits are simulated.</p>
    <div class="file-actions"><button id="bank-refresh" data-holidays="check" class="secondary">Refresh dates</button><small id="bank-status" role="status"></small></div></section>
    <section><strong>School run</strong><b id="term-day"></b>
    <p>${link(schoolSource,'Lincolnshire County Council')} sets the term dates used here. Individual schools and training days can differ. The family and their journeys are fictional.</p></section>
    <section><strong>Traffic on the A1121</strong><p>${link('https://roadtraffic.dft.gov.uk/count-points/94188','DfT count 94188')} recorded direction and vehicle type from 07:00 to 19:00 on 19 April 2023. The game scales those flows for play. Overnight traffic, queues and incidents are simulated.</p></section>
    <section><strong>Langrick Road</strong>
    <p>${link(notice.url,'Anglian Water permit')} · 17 August 2026 to 28 February 2027. Temporary signals are intermittent. Their site is compressed onto the map. Shift times and light changes are simulated.</p>
    <p>${link('https://www.gov.uk/guidance/find-and-use-roadworks-data','Street Manager')} requires an account. You can import JSON records for temporary signals on Langrick Road in Hubberts Bridge.</p>
    <div class="file-actions"><label>Import permits<input type="file" accept=".json,application/json" data-import="works"></label><small id="permit-state" role="status"></small></div></section>
    <section><strong>Station Road postbox</strong>
    <p>${link(boxURL,'Royal Mail PE20 172')} · Last collection 16:15 Monday to Friday and 08:00 Saturday. No collection on Sundays or bank holidays. The box design and position are approximate. Its capacity, the delivery rounds and the drivers’ behaviour are fictional.</p></section>
    <section><strong>Deliveries and taxis</strong>
    <p>Bookings and delivery times are simulated. Uber trips use an ${link('https://www.acorntaxisuk.com/fleet/','Acorn')} car based on Boston’s ${link('https://www.taxi-point.co.uk/post/uber-announces-latest-round-of-local-cab-locations-in-west-yorkshire-nottingham-and-lincolnshire','2022 Local Cab launch')}. Availability at individual addresses is unknown.</p></section>
    <section><strong>The Wheatsheaf</strong>
    <p>${link('https://camra.org.uk/pubs/wheatsheaf-bar-grill-hubberts-bridge-167985','CAMRA’s local survey')} gives 12:00 to 14:30 and 17:00 to 23:00 on weekdays, 12:00 to 23:00 at weekends. Food service has separate hours. Holiday hours may differ. The New Year’s Eve lock-in is fictional.</p></section>
    <section><strong>Boston West &amp; Appletree</strong>
    <p>The ${link('https://awrweb.azureedge.net/assets-app-service/media/filer_public/03/e8/03e82f67-a9dd-49a2-a2ef-c4a5a796f13f/apt-park-map-2026.pdf','2026 park map')}, aerial views and ${link('https://www.awayresorts.co.uk/parks/lincolnshire/appletree/hotel/','hotel photographs')} guide the layout. Roads are shortened, with fewer lodges. The greens and guest movements are approximate. Weddings are simulated.</p>
    <p>The ${link('https://www.awayresorts.co.uk/parks/lincolnshire/appletree/things-to-do/golf/','driving range')} lights follow the village clock when it’s dark. The range opens at 07:00 from April to September and 08:00 the rest of the year. It closes at 21:00.</p>
    <p>The course opens at 08:00 and closes at dusk. The golfers use ${link('https://www.englandgolf.org/club-detail?clubId=102184','England Golf’s white tee yardages')} on nine shortened fairways. Tee times and maintenance rounds are simulated. Tap a golfer to follow their group.</p></section>
    <section><strong>Community centre</strong>
    <p>The hall uses published ${link('https://amber-hill.parish.lincolnshire.gov.uk/homepage/meeting-dates','parish meeting dates')} where available. Other bookings are simulated, inspired by past events including ${link('https://www.lincolnshireworld.com/whats-on/things-to-do/a-model-way-to-support-the-lincs-and-notts-air-ambulance-1556214','model exhibitions')}. Private functions, passing visitors and their journeys are fictional.</p></section>
    <section><strong>Bin collections</strong>
    <p>The ${link('https://www.boston.gov.uk/WasteCalendar','borough calendar')} and ${link('https://www.boston.gov.uk/findwastecollections','council lookup')} give Wednesday for Langrick Road and Thursday for Station Road. Green takes general waste. Blue takes mixed recycling and purple lids are for paper and card. Domestic rounds follow the four-week cycle. The community centre has a separate listing. Collection times and household habits are simulated. The ${link('https://www.boston.gov.uk/GWFAQ','brown bin service')} has 21 collections in 2026/27. Two Station Road subscribers and their collection dates are simulated. Later seasons repeat the pattern.</p>
    <p>${link('https://www.the-hungryplaice.uk/vintage-fish-and-chip-van-hire-about-us','The Hungry Plaice')} supplies the inspiration for the vintage vans. The hall suppers are fictional bookings.</p>
    <p>${link(worksSource,'Engineering work on 7 February 2027')} closes the line. Coaches pass through without calling here. Other replacement dates are simulated, using ${link(stopSource,'EMR’s A1121 location')}. The exact bays, timings and Sleafordian allocation are estimates.</p>
    <p id="next-bins"></p>
    <p>From 19 October 2026, the same crew empties the black caddies with orange lids into a separate ${link('https://www.boston.gov.uk/article/29573/Food-Waste-Frequently-Asked-Questions-FAQs','food compartment')}. The game uses the white, gold and blue ${link('https://bostonvibe.co.uk/wp-content/uploads/2025/05/Boston-BC-Refuse-Vehicle1.jpg','Boston fleet livery')} photographed in 2025. The new lorry’s exact markings are unconfirmed.</p></section>
    <section><strong>Market days</strong><p>${link('https://www.boston.gov.uk/article/30025/Boston-Market','Boston market')} runs on Wednesdays and Saturdays. The ${link(operators['36'][1],'36 to Boston')} runs on Wednesdays. Only the villagers know what they bought.</p></section>
    <section><strong>Station footfall</strong><p>${link('https://dataportal.orr.gov.uk/statistics/usage/estimates-of-station-usage/','ORR station usage')} estimates 924 entries and exits in 2025–26. This sets the average. The game chooses individual journeys among the stopping trains.</p></section>
    <section><strong>Beet and winter wheat</strong><p>${link('https://environment.data.gov.uk/dataset/0903079b-35a2-47de-b805-77a0cc0c57bf','Crop Map of England 2024')} provides a snapshot of local crops. The ${link('https://www.britishsugar.co.uk/media/news/2026-10-13-british-sugar-starts-202627-sugar-beet-campaign-as-factories-begin-processing','2026 Newark campaign')} brings extra beet lorries. Field boundaries and individual harvest dates are simulated.</p>
    <small>© Rural Payments Agency copyright and/or database right 2024. All rights reserved.</small></section></div>
    <p class="small">Contains public sector information licensed under the ${link('https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/','Open Government Licence v3.0')}.</p>`,'sources');
  get('gauge-source').textContent=gaugeText(village);
  showDivisionStatus(divisions.status);
  showCalendar();
}
async function importData(input){
  const file=input.files?.[0],key=input.dataset.import;
  if(!file)return;
  input.value='';
  if(key==='works'){
    let ok=false,storage;
    try{storage=localStorage;}catch{}
    try{if(file.size<=5000000)ok=setWorks(JSON.parse(await file.text()),storage);}catch{}
    if(ok)scene.traffic.refreshWorks();
    if(get('permit-state'))get('permit-state').textContent=ok?'Permits updated':'No matching permits. Check the JSON file (max 5 MB).';
    return;
  }
  input.disabled=true;
  try{await schedules.importFile(key,file);}finally{input.disabled=false;refreshFeeds();}
}
