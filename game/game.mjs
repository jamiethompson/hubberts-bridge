// A turn reserves the box for one movement. All times are minutes from sign-on.
export const fleet = {
  emr: 'East Midlands Railway · Class 170',
  emt: 'East Midlands Trains · Class 158',
  rhtt: 'GB Railfreight · Class 69 pair',
  db: 'DB Cargo · Class 66',
  nmt: 'Network Rail · New Measurement Train · Class 43 pair',
  aggregate: 'Freightliner · Class 66 with aggregate hoppers',
};
function service(id, platform, kind, arrival, deadline, duration) {
  const east = platform === 2;
  const destination =
    kind === 'db' ? (east ? 'Boston Docks' : 'Wolverhampton') : east ? 'Skegness' : 'Nottingham';
  return { id, platform, kind, destination, arrival, deadline, duration };
}

export const shifts = [
  {
    name: 'Local service',
    trains: [
      service('2S08', 1, 'emt', 0, 1, 2),
      service('2S13', 2, 'emr', 0, 4, 2),
      service('6M08', 1, 'db', 2, 7, 3),
      service('2S15', 2, 'emr', 3, 7, 1),
      service('2S10', 1, 'emr', 7, 10, 2),
    ],
  },
  {
    name: 'Steel traffic',
    trains: [
      service('6M08', 1, 'db', 0, 4, 3),
      service('2S19', 2, 'emr', 0, 2, 1),
      service('2S12', 1, 'emt', 1, 5, 2),
      service('2S21', 2, 'emt', 2, 8, 2),
      service('2S14', 1, 'emr', 4, 11, 2),
      service('6E01', 2, 'db', 6, 9, 3),
      service('2S23', 2, 'emr', 10, 14, 1),
      service('2S16', 1, 'emt', 12, 16, 2),
    ],
  },
  {
    name: 'Peak hour',
    trains: [
      service('2S16', 1, 'emr', 0, 4, 2),
      service('6E01', 2, 'db', 0, 3, 3),
      service('2S18', 1, 'emt', 1, 4, 1),
      service('2S25', 2, 'emr', 4, 7, 2),
      service('6M08', 1, 'db', 5, 11, 3),
      service('2S27', 2, 'emt', 6, 12, 1),
      service('2S29', 2, 'emr', 8, 11, 2),
      service('2S20', 1, 'emr', 9, 16, 2),
      service('2S22', 1, 'emt', 12, 16, 2),
      service('2S31', 2, 'emr', 14, 19, 2),
    ],
  },
];

export const platforms = [1, 2];
export function boardTime(start, minute) {
  const [hour, mins] = start.split(':').map(Number);
  const time = hour * 60 + mins + minute;
  return [Math.floor(time / 60) % 24, time % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

export function startShift(index, time) {
  return { index, start: time, minute: 0, cleared: {}, outcome: 'playing' };
}
export function queue(state, platform) {
  return shifts[state.index].trains.filter(
    (train) => train.platform === platform && !Object.hasOwn(state.cleared, train.id),
  );
}
export function atPlatform(state, platform) {
  const [train] = queue(state, platform);
  return train && train.arrival <= state.minute ? train : null;
}
export function waitTime(state) {
  if (platforms.some((p) => atPlatform(state, p))) return 1;
  const arrivals = platforms.map((p) => queue(state, p)[0]?.arrival ?? Infinity);
  return Math.min(...arrivals) - state.minute;
}
export function advance(state, platform) {
  if (state.outcome !== 'playing') return state;
  const train = atPlatform(state, platform);
  if (platform !== 0 && platform !== CLEAR_ROAD && !train) return state;
  const next = { ...state, cleared: { ...state.cleared } };
  if (train) {
    next.cleared[train.id] = state.minute;
    next.minute += train.duration;
  } else {
    next.minute += platform === CLEAR_ROAD ? 1 : waitTime(state);
  }
  if (Object.keys(next.cleared).length === shifts[state.index].trains.length) next.outcome = 'complete';
  return next;
}

export const CLEAR_ROAD = 3;
// A P2 replacement, including one arriving during a wait, comes across the road.
export function needsCrossing(before, after, action) {
  if (before === after) return false;
  const eastbound = atPlatform(after, 2);
  return action === 1 || (!!eastbound && eastbound.id !== atPlatform(before, 2)?.id);
}
export function score(state) {
  const trains = shifts[state.index].trains;
  const departures = Object.keys(state.cleared).map((id) => {
    const train = trains.find((t) => t.id === id);
    return { id, delay: Math.max(0, state.cleared[id] - train.deadline) };
  });
  const onTime = departures.filter((d) => d.delay === 0).length;
  const count = departures.length;
  return {
    count,
    onTime,
    departures,
    total: trains.length,
    percent: count ? Math.round((onTime * 1000) / count) / 10 : null,
  };
}
