import { holidayAt } from './holidays.mjs';

// Hubberts Bridge, December 2026 timetable snapshot. Times are local calendar
// times at the stop. Duplicate columns for the same run count once.
// Contains public sector information licensed under the Open Government Licence v3.0.
export const busSources = {
  '36': 'https://www.sleafordian.co.uk/bus-routes/36/',
  B5X: 'https://bustimes.org/services/b5x-coningsby-lincoln-city-bus-station',
  M3: 'https://bustimes.org/services/m3-boston-anwick',
};
export const busCalendarSources = {
  B5X: 'https://www.brylaine.co.uk/_files/ugd/281a5d_0d39eb4e57ef40d9b652d256beaa9985.pdf',
  M3: 'https://tis-kml-stagecoach.s3.amazonaws.com/PdfTimetables/XGAM003.pdf',
  B5XChristmas: 'https://www.brylaine.co.uk/christmasservices2026',
  M3Christmas: 'https://www.stagecoachbus.com/media-library/files/east-midlands/christmas/2026/moy-park-traffic-arrangements-2026.ashx',
  bankHolidays: 'https://www.gov.uk/bank-holidays',
  openData: 'https://www.gov.uk/guidance/find-and-use-bus-open-data',
};

// [time, route, destination, direction at stop, terminus, approach, stable ID].
// Look up by ID here, not by position in the filtered daily list.
export const busRows = [
  ['02:36','M3','Boston','E','Quakers Lane','E',0],
  ['05:05','M3','Anwick','W','Moy Park Factory','W',1],
  ['07:22','B5X','Coningsby','N','Interchange Shelter','W',2],
  ['10:28','36','Boston','E','Bus Station','E',3],
  ['14:07','36','Sleaford','W','Rail Station','W',4],
  ['16:40','B5X','Boston','E','Bus Station','S',5],
  ['17:03','M3','Anwick','W','Moy Park Factory','W',6],
  ['18:38','M3','Skegness','E','via Boston','E',7],
  ['09:05','M3','Anwick','W','Moy Park Factory','W',8],
];

// The night shift's return at 02:36 follows the previous day's 17:03.
// The ordinary Monday–Friday evening service thus returns Tuesday–Saturday.
const regular = [
  [1,7],             // Sun
  [1,2,5,6,7],       // Mon
  [0,1,2,5,6,7],     // Tue
  [0,1,2,3,4,5,6,7], // Wed
  [0,1,2,5,6,7],     // Thu
  [0,1,2,5,6,7],     // Fri
  [0,1,7],           // Sat
];

// Stagecoach's Moy Park notice takes precedence over the generic Skegness
// holiday notice. 08:12 at Skegness and 08:49 in Boston are one through bus.
const exceptions = {
  '2026-12-24': [0,1,2,5,7],
  '2026-12-25': [],
  '2026-12-26': [8,7],
  '2026-12-27': [1,6,7],
  '2026-12-28': [0,1,6,7],
  '2026-12-31': [0,1,2,5,7],
  '2027-01-01': [8,6,7],
  '2027-01-03': [1,6,7],
  '2027-01-04': [0,1,2,5,6,7],
};
// Weekly fallback only. Where a TransXChange file covers this day,
// parse-bus applies the operator's own holiday rules and exceptions.
export function busForDate(isoDate) {
  const date = new Date(isoDate + 'T00:00:00Z');
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0,10) !== isoDate)
    throw new RangeError('Expected a local calendar date in YYYY-MM-DD format');
  const ids = exceptions[isoDate] ?? regular[date.getUTCDay()];
  const holiday = holidayAt(isoDate);
  return ids.map(id => busRows[id]).filter(row => row[1] === 'M3' || !holiday);
}
