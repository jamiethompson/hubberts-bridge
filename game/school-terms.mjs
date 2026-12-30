import {validDate} from './dates.mjs';
import {holidayAt} from './holidays.mjs';

// Lincolnshire County Council community and voluntary-controlled schools.
// Checked 25 December 2026. Individual school training days may vary.
export const schoolSource='https://www.lincolnshire.gov.uk/cf-schools-fstt';

// Inclusive term dates. Keep the gaps as published, including the Tuesday
// restart on 31 October 2028. No date extrapolation across missing years.
const terms=[
  // https://www.lincolnshire.gov.uk/school-attendance/school-term-times/2
  ['2021-09-06','2021-10-21'],['2021-11-01','2021-12-17'],
  ['2022-01-04','2022-02-11'],['2022-02-21','2022-03-31'],
  ['2022-04-20','2022-05-27'],['2022-06-06','2022-07-22'],

  ['2022-09-06','2022-10-21'],['2022-10-31','2022-12-16'],
  ['2023-01-04','2023-02-10'],['2023-02-20','2023-03-31'],
  ['2023-04-18','2023-05-26'],['2023-06-05','2023-07-21'],

  ['2023-09-06','2023-10-20'],['2023-10-31','2023-12-20'],
  ['2024-01-03','2024-02-09'],['2024-02-19','2024-03-28'],
  ['2024-04-16','2024-05-24'],['2024-06-03','2024-07-19'],

  // Council's published recommendations, preserved by a Lincolnshire school.
  // https://www.kobps.lincs.sch.uk/mediaFolder/2022-23/Term%20Dates%202024-25-%20Word%20Version%20-%20Final.pdf
  ['2024-09-04','2024-10-18'],['2024-10-29','2024-12-19'],
  ['2025-01-06','2025-02-14'],['2025-02-24','2025-04-04'],
  ['2025-04-22','2025-05-23'],['2025-06-03','2025-07-22'],

  // https://www.lincolnshire.gov.uk/school-attendance/school-term-times/2
  ['2025-09-04','2025-10-23'],['2025-11-03','2025-12-19'],
  ['2026-01-06','2026-02-13'],['2026-02-23','2026-04-02'],
  ['2026-04-21','2026-05-22'],['2026-06-01','2026-07-22'],

  // https://www.lincolnshire.gov.uk/cf-schools-fstt
  ['2026-09-03','2026-10-23'],['2026-11-02','2026-12-18'],
  ['2027-01-05','2027-02-12'],['2027-02-22','2027-03-25'],
  ['2027-04-14','2027-05-28'],['2027-06-07','2027-07-21'],

  ['2027-09-06','2027-10-22'],['2027-11-01','2027-12-17'],
  ['2028-01-05','2028-02-11'],['2028-02-21','2028-03-31'],
  ['2028-04-19','2028-05-26'],['2028-06-05','2028-07-21'],

  ['2028-09-04','2028-10-20'],['2028-10-31','2028-12-21'],
  ['2029-01-08','2029-02-09'],['2029-02-19','2029-03-28'],
  ['2029-04-16','2029-05-25'],['2029-06-04','2029-07-20']
];

// Expand weekdays once in date order. Bank holidays stay dynamic so a
// newly published closure takes effect without rebuilding the village.
const weekdays=new Set();
for(const [start,end] of terms){
  const last=Date.parse(end);
  for(let t=Date.parse(start);t<=last;t+=86400000){
    const date=new Date(t),day=date.getUTCDay();
    if(day!==0&&day!==6)weekdays.add(date.toISOString().slice(0,10));
  }
}

export function schoolTermKnown(iso){
  return validDate(iso)&&iso>=terms[0][0]&&iso<=terms.at(-1)[1];
}

export function schoolDay(iso){
  return weekdays.has(iso)&&!holidayAt(iso);
}

export function nextSchoolDay(iso){
  if(!validDate(iso))return null;
  for(const date of weekdays)if(date>=iso&&!holidayAt(date))return date;
  return null;
}
