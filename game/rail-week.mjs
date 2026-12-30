// Network Rail WTT December 2026. All 109 HBB workbook columns with
// timing data, including competing paths. The same row shape is used
// for imports. Times are local minutes from midnight on the HBB date.
export const workingSource = 'https://www.networkrail.co.uk/industry-and-commercial/the-timetable/working-timetable/';
export const publicSource = 'https://www.eastmidlandsrailway.co.uk/media/6209/download?c=1794241817&inline=';
export const holidaySource = 'https://www.eastmidlandsrailway.co.uk/trains-over-christmas-and-new-year';
export const timetableSource = iso => 'https://traksy.uk/stations/gb/HBB/trains?date=' + iso;
export const firstDate = '2026-12-13';
export const lastDate = '2027-05-15';
export const railRows = [
  ["2S91","L19326","EM","NOTTINGHAM\n05:45","SKEGNESS\n07:59","SX","2026-12-14","2027-05-14","E",414.5,414.5,false],
  ["2S05","L19833","EM","NOTTINGHAM\n06:33","SKEGNESS\n08:52","SX","2026-12-14","2027-05-14","E",488.5,489.5,true],
  ["2S07","G02099","EM","NOTTINGHAM\n07:41","SKEGNESS\n09:55","SX","2026-12-14","2027-05-14","E",551.5,551.5,false],
  ["2S09","G02101","EM","NOTTINGHAM\n08:45","SKEGNESS\n10:55","SX","2026-12-14","2027-05-14","E",611.5,611.5,false],
  ["2S93","L19618","EM","NOTTINGHAM\n10:03","SKEGNESS\n11:56","SX","2026-12-14","2027-05-14","E",671.5,671.5,false],
  ["1Q49","H16151","ZZ","DERBY R.T.C.(NETWORK RAIL)\n09:32","DERBY R.T.C.(NETWORK RAIL)\n17:06","ThO","2026-12-17","2027-05-13","E",701,701,false],
  ["3J42","H19279","ZZ","DONCASTER UP DECOY\n09:58","PETERBOROUGH\n15:55","MWFO","2026-12-14","2027-05-14","E",702,702,false],
  ["2S13","G02105","EM","NOTTINGHAM\n10:45","SKEGNESS\n12:55","SX","2026-12-14","2027-05-14","E",731.5,731.5,false],
  ["2S15","G02107","EM","NOTTINGHAM\n11:45","SKEGNESS\n13:55","SX","2026-12-14","2027-05-14","E",791.5,791.5,false],
  ["3J42","H19560","ZZ","BARNETBY\n11:08","PETERBOROUGH NORTH YD GBRF\n15:50","TThO","2026-12-15","2027-05-13","E",821.5,821.5,false],
  ["2S17","L19319","EM","NOTTINGHAM\n12:45","SKEGNESS\n14:55","SX","2026-12-14","2027-05-14","E",851.5,851.5,false],
  ["2S19","G02111","EM","NOTTINGHAM\n13:45","SKEGNESS\n15:55","SX","2026-12-14","2027-05-14","E",911.5,911.5,false],
  ["2S21","L19837","EM","NOTTINGHAM\n14:45","SKEGNESS\n16:59","SX","2026-12-14","2027-05-14","E",975,976,true],
  ["2S23","G02116","EM","NOTTINGHAM\n15:45","SKEGNESS\n18:00","SX","2026-12-14","2027-05-14","E",1033.5,1033.5,false],
  ["2S25","G02117","EM","NOTTINGHAM\n16:45","SKEGNESS\n19:03","SX","2026-12-14","2027-05-14","E",1099.5,1099.5,false],
  ["2S27","G02121","EM","NOTTINGHAM\n17:45","SKEGNESS\n20:01","SX","2026-12-14","2027-05-14","E",1157.5,1157.5,false],
  ["2S29","G02124","EM","NOTTINGHAM\n18:45","SKEGNESS\n20:55","SX","2026-12-14","2027-05-14","E",1211.5,1211.5,false],
  ["2S31","L19507","EM","NOTTINGHAM\n19:45","BOSTON\n21:30","SX","2026-12-14","2027-05-14","E",1282,1282,false],
  ["2S33","G02127","EM","NOTTINGHAM\n20:46","BOSTON\n22:20","SX","2026-12-14","2027-05-14","E",1332.5,1332.5,false],
  ["2S91","L20138","EM","NOTTINGHAM\n05:45","SKEGNESS\n07:59","SO","2026-12-19","2027-05-15","E",414.5,414.5,false],
  ["2S05","L20780","EM","NOTTINGHAM\n06:33","SKEGNESS\n08:52","SO","2026-12-19","2027-05-15","E",488.5,489.5,true],
  ["2S07","G02098","EM","NOTTINGHAM\n07:41","SKEGNESS\n09:55","SO","2026-12-19","2027-05-15","E",551.5,551.5,false],
  ["2S09","G02102","EM","NOTTINGHAM\n08:45","SKEGNESS\n10:55","SO","2026-12-19","2027-05-15","E",611.5,611.5,false],
  ["2S93","L20216","EM","NOTTINGHAM\n10:03","SKEGNESS\n11:56","SO","2026-12-19","2027-05-15","E",671.5,671.5,false],
  ["2S13","G02104","EM","NOTTINGHAM\n10:45","SKEGNESS\n12:55","SO","2026-12-19","2027-05-15","E",731.5,731.5,false],
  ["2S15","G02108","EM","NOTTINGHAM\n11:45","SKEGNESS\n13:55","SO","2026-12-19","2027-05-15","E",791.5,791.5,false],
  ["3J42","H19753","ZZ","DONCASTER UP DECOY\n11:55","BELMONT DOWN YARD\n15:50","SO","2026-12-19","2027-05-15","E",821.5,821.5,false],
  ["3J42","H19752","ZZ","DONCASTER UP DECOY\n11:55","PETERBOROUGH NORTH YD GBRF\n15:29","SO","2026-12-19","2027-05-15","E",822,822,false],
  ["2S17","G02109","EM","NOTTINGHAM\n12:45","SKEGNESS\n14:56","SO","2026-12-19","2027-05-15","E",852.5,852.5,false],
  ["2S19","G02112","EM","NOTTINGHAM\n13:45","SKEGNESS\n15:55","SO","2026-12-19","2027-05-15","E",911.5,911.5,false],
  ["2S21","L20781","EM","NOTTINGHAM\n14:45","SKEGNESS\n16:59","SO","2026-12-19","2027-05-15","E",975,976,true],
  ["2S23","G02115","EM","NOTTINGHAM\n15:45","SKEGNESS\n18:00","SO","2026-12-19","2027-05-15","E",1033.5,1033.5,false],
  ["2S25","G02119","EM","NOTTINGHAM\n16:45","SKEGNESS\n19:03","SO","2026-12-19","2027-05-15","E",1099.5,1099.5,false],
  ["2S27","G02122","EM","NOTTINGHAM\n17:45","SKEGNESS\n19:57","SO","2026-12-19","2027-05-15","E",1153.5,1153.5,false],
  ["2S29","G02125","EM","NOTTINGHAM\n18:45","SKEGNESS\n20:55","SO","2026-12-19","2027-05-15","E",1211.5,1211.5,false],
  ["2S31","L20768","EM","NOTTINGHAM\n19:45","BOSTON\n21:30","SO","2026-12-19","2027-05-15","E",1282,1282,false],
  ["2S33","G02126","EM","NOTTINGHAM\n20:46","BOSTON\n22:20","SO","2026-12-19","2027-05-15","E",1332.5,1332.5,false],
  ["2S09","G02100","EM","NOTTINGHAM\n08:50","SKEGNESS\n11:00","SUO","2026-12-13","2027-05-09","E",616.5,616.5,false],
  ["2S11","G02103","EM","NOTTINGHAM\n09:45","SKEGNESS\n11:54","SUO","2026-12-13","2027-05-09","E",670.5,670.5,false],
  ["2S15","G02106","EM","NOTTINGHAM\n11:45","SKEGNESS\n13:55","SUO","2026-12-13","2027-05-09","E",791.5,791.5,false],
  ["2S17","G02110","EM","NOTTINGHAM\n12:45","SKEGNESS\n14:53","SUO","2026-12-13","2027-05-09","E",850,850,false],
  ["2S19","G02113","EM","NOTTINGHAM\n13:45","SKEGNESS\n15:56","SUO","2026-12-13","2027-05-09","E",912.5,912.5,false],
  ["2S21","L21204","EM","NOTTINGHAM\n14:45","SKEGNESS\n16:53","SUO","2026-12-13","2027-05-09","E",970,970,false],
  ["2S23","G02114","EM","NOTTINGHAM\n15:45","SKEGNESS\n17:55","SUO","2026-12-13","2027-05-09","E",1031.5,1031.5,false],
  ["2S25","G02118","EM","NOTTINGHAM\n16:45","SKEGNESS\n18:57","SUO","2026-12-13","2027-05-09","E",1093.5,1093.5,false],
  ["2S27","G02120","EM","NOTTINGHAM\n17:45","SKEGNESS\n19:57","SUO","2026-12-13","2027-05-09","E",1153.5,1153.5,false],
  ["2S29","G02123","EM","NOTTINGHAM\n18:32","SKEGNESS\n20:41","SUO","2026-12-13","2027-05-09","E",1198.5,1198.5,false],
  ["2S31","L21219","EM","NOTTINGHAM\n19:45","BOSTON\n21:19","SUO","2026-12-13","2027-05-09","E",1271.5,1271.5,false],
  ["2O02","L19613","EM","BOSTON\n06:13","NOTTINGHAM\n07:55","SX","2026-12-14","2027-05-14","W",378,378,false],
  ["2O04","L19615","EM","SKEGNESS\n07:05","NOTTINGHAM\n09:24","SX","2026-12-14","2027-05-14","W",468,469,true],
  ["2O06","G02072","EM","SKEGNESS\n08:16","NOTTINGHAM\n10:25","SX","2026-12-14","2027-05-14","W",537.5,537.5,false],
  ["2O08","G02073","EM","SKEGNESS\n09:15","NOTTINGHAM\n11:24","SX","2026-12-14","2027-05-14","W",596.5,596.5,false],
  ["2O10","L19629","EM","SKEGNESS\n10:16","NOTTINGHAM\n12:25","SX","2026-12-14","2027-05-14","W",658.5,658.5,false],
  ["2O12","L19606","EM","SKEGNESS\n11:16","NOTTINGHAM\n13:24","SX","2026-12-14","2027-05-14","W",718.5,718.5,false],
  ["2O14","L19591","EM","SKEGNESS\n12:16","NOTTINGHAM\n14:26","SX","2026-12-14","2027-05-14","W",778.5,778.5,false],
  ["1Q49","H16151","ZZ","DERBY R.T.C.(NETWORK RAIL)\n09:32","DERBY R.T.C.(NETWORK RAIL)\n17:06","ThO","2026-12-17","2027-05-13","W",873.5,873.5,false],
  ["3J42","H19560","ZZ","BARNETBY\n11:08","PETERBOROUGH NORTH YD GBRF\n15:50","TThO","2026-12-15","2027-05-13","W",847,847,false],
  ["3J42","H19279","ZZ","DONCASTER UP DECOY\n09:58","PETERBOROUGH\n15:55","MWFO","2026-12-14","2027-05-14","W",866,866,false],
  ["2O16","G02078","EM","SKEGNESS\n13:15","NOTTINGHAM\n15:24","SX","2026-12-14","2027-05-14","W",836.5,836.5,false],
  ["2O18","L19329","EM","SKEGNESS\n14:15","NOTTINGHAM\n16:25","SX","2026-12-14","2027-05-14","W",896.5,896.5,false],
  ["2O20","L19617","EM","SKEGNESS\n15:13","NOTTINGHAM\n17:27","SX","2026-12-14","2027-05-14","W",954,955,true],
  ["2O22","G02081","EM","SKEGNESS\n16:14","NOTTINGHAM\n18:25","SX","2026-12-14","2027-05-14","W",1017.5,1017.5,false],
  ["2O24","G02083","EM","SKEGNESS\n17:23","NOTTINGHAM\n19:30","SX","2026-12-14","2027-05-14","W",1084.5,1084.5,false],
  ["2O26","G02085","EM","SKEGNESS\n18:15","NOTTINGHAM\n20:26","SX","2026-12-14","2027-05-14","W",1137,1138,true],
  ["2O28","G02088","EM","SKEGNESS\n19:17","NOTTINGHAM\n21:24","SX","2026-12-14","2027-05-14","W",1198.5,1198.5,false],
  ["2O30","G02092","EM","SKEGNESS\n20:18","NOTTINGHAM\n22:32","SX","2026-12-14","2027-05-14","W",1259.5,1259.5,false],
  ["2O92","G02094","EM","SKEGNESS\n21:16","NOTTINGHAM\n23:05","SX","2026-12-14","2027-05-14","W",1317.5,1317.5,false],
  ["2O02","L20347","EM","BOSTON\n06:13","NOTTINGHAM\n07:55","SO","2026-12-19","2027-05-15","W",378,378,false],
  ["2O04","L20363","EM","SKEGNESS\n07:05","NOTTINGHAM\n09:25","SO","2026-12-19","2027-05-15","W",468,469,true],
  ["2O06","G02071","EM","SKEGNESS\n08:16","NOTTINGHAM\n10:25","SO","2026-12-19","2027-05-15","W",537.5,537.5,false],
  ["2O08","G02074","EM","SKEGNESS\n09:17","NOTTINGHAM\n11:25","SO","2026-12-19","2027-05-15","W",598.5,598.5,false],
  ["2O10","L20338","EM","SKEGNESS\n10:16","NOTTINGHAM\n12:25","SO","2026-12-19","2027-05-15","W",658.5,658.5,false],
  ["2O12","L20344","EM","SKEGNESS\n11:16","NOTTINGHAM\n13:25","SO","2026-12-19","2027-05-15","W",718.5,718.5,false],
  ["2O14","L20226","EM","SKEGNESS\n12:16","NOTTINGHAM\n14:26","SO","2026-12-19","2027-05-15","W",778.5,778.5,false],
  ["2O16","G02077","EM","SKEGNESS\n13:15","NOTTINGHAM\n15:25","SO","2026-12-19","2027-05-15","W",836.5,836.5,false],
  ["3J42","H19753","ZZ","DONCASTER UP DECOY\n11:55","BELMONT DOWN YARD\n15:50","SO","2026-12-19","2027-05-15","W",848,848,false],
  ["3J42","H19752","ZZ","DONCASTER UP DECOY\n11:55","PETERBOROUGH NORTH YD GBRF\n15:29","SO","2026-12-19","2027-05-15","W",848,848,false],
  ["2O18","L20232","EM","SKEGNESS\n14:15","NOTTINGHAM\n16:25","SO","2026-12-19","2027-05-15","W",896.5,896.5,false],
  ["2O20","L20351","EM","SKEGNESS\n15:13","NOTTINGHAM\n17:27","SO","2026-12-19","2027-05-15","W",954,955,true],
  ["2O22","G02080","EM","SKEGNESS\n16:14","NOTTINGHAM\n18:25","SO","2026-12-19","2027-05-15","W",1017.5,1017.5,false],
  ["2O24","G02084","EM","SKEGNESS\n17:23","NOTTINGHAM\n19:29","SO","2026-12-19","2027-05-15","W",1084.5,1084.5,false],
  ["2O26","G02087","EM","SKEGNESS\n18:15","NOTTINGHAM\n20:26","SO","2026-12-19","2027-05-15","W",1137,1138,true],
  ["2O28","G02090","EM","SKEGNESS\n19:17","NOTTINGHAM\n21:24","SO","2026-12-19","2027-05-15","W",1198.5,1198.5,false],
  ["2O30","G02091","EM","SKEGNESS\n20:18","NOTTINGHAM\n22:32","SO","2026-12-19","2027-05-15","W",1259.5,1259.5,false],
  ["2O32","G02093","EM","SKEGNESS\n21:18","NOTTINGHAM\n23:20","SO","2026-12-19","2027-05-15","W",1319.5,1319.5,false],
  ["2O06","G02070","EM","BOSTON\n09:15","NOTTINGHAM\n10:46","SUO","2026-12-13","2027-05-09","W",560,560,false],
  ["2O10","G02075","EM","SKEGNESS\n10:17","NOTTINGHAM\n12:25","SUO","2026-12-13","2027-05-09","W",658.5,658.5,false],
  ["2O12","L20873","EM","SKEGNESS\n11:16","NOTTINGHAM\n13:24","SUO","2026-12-13","2027-05-09","W",718.5,718.5,false],
  ["2O14","G02076","EM","SKEGNESS\n12:15","NOTTINGHAM\n14:25","SUO","2026-12-13","2027-05-09","W",776.5,776.5,false],
  ["2O18","L20953","EM","SKEGNESS\n14:15","NOTTINGHAM\n16:25","SUO","2026-12-13","2027-05-09","W",896.5,896.5,false],
  ["2O20","G02079","EM","SKEGNESS\n15:15","NOTTINGHAM\n17:27","SUO","2026-12-13","2027-05-09","W",956.5,956.5,false],
  ["2O22","L21049","EM","SKEGNESS\n16:16","NOTTINGHAM\n18:25","SUO","2026-12-13","2027-05-09","W",1017.5,1017.5,false],
  ["2O24","G02082","EM","SKEGNESS\n17:17","NOTTINGHAM\n19:24","SUO","2026-12-13","2027-05-09","W",1078.5,1078.5,false],
  ["2O26","G02086","EM","SKEGNESS\n18:17","NOTTINGHAM\n20:26","SUO","2026-12-13","2027-05-09","W",1138.5,1138.5,false],
  ["2O28","G02089","EM","SKEGNESS\n19:11","NOTTINGHAM\n21:20","SUO","2026-12-13","2027-05-09","W",1192.5,1192.5,false],
  ["2O32","L21070","EM","SKEGNESS\n20:47","NOTTINGHAM\n22:53","SUO","2026-12-13","2027-05-09","W",1287,1287,false],
  ["6E13","H00632","ZZ","DOWLOW QUARRY FLHH\n23:29","BOSTON DOCKS FLHH\n07:56","MSX","2026-12-15","2027-05-14","E",442,442,false],
  ["6E02","H33578","ZZ","TOTON UP SIDINGS\n12:33","BOSTON SLEAFORD SIDINGS\n15:01","FSX","2026-12-14","2027-05-13","E",879,879,false],
  ["6E02","H33579","ZZ","TOTON UP SIDINGS\n12:33","BOSTON SLEAFORD SIDINGS\n15:01","FO","2026-12-18","2027-05-14","E",879,879,false],
  ["6E01","H33576","ZZ","WOLVERHAMPTON STEEL TERM\n10:05","BOSTON SLEAFORD SIDINGS\n15:01","TWO","2026-12-15","2027-05-12","E",879,879,false],
  ["6E01","H33577","ZZ","WOLVERHAMPTON STEEL TERM\n10:05","BOSTON SLEAFORD SIDINGS\n15:01","MThO","2026-12-14","2027-05-13","E",879,879,false],
  ["4M13","H00595","ZZ","BOSTON DOCKS FLHH\n12:54","DOWLOW QUARRY FLHH\n18:21","SX","2026-12-14","2027-05-14","W",788.5,788.5,false],
  ["6V15","H34534","ZZ","BOSTON SLEAFORD SIDINGS\n18:58","SWINDON STORES\n07:10","WO","2026-12-16","2027-05-12","W",1154.5,1154.5,false],
  ["6M07","H33894","ZZ","BOSTON SLEAFORD SIDINGS\n18:58","WOLVERHAMPTON STEEL TERM\n05:15","FSX","2026-12-14","2027-05-13","W",1154.5,1154.5,false],
  ["6M06","H03239","ZZ","BOSTON SLEAFORD SIDINGS\n18:58","WOLVERHAMPTON STEEL TERM\n05:40","FSX","2026-12-14","2027-05-13","W",1154.5,1154.5,false],
  ["6M07","H33893","ZZ","BOSTON SLEAFORD SIDINGS\n18:58","WOLVERHAMPTON STEEL TERM\n05:39","FO","2026-12-18","2027-05-14","W",1154.5,1154.5,false],
  ["6M08","H33895","ZZ","BOSTON SLEAFORD SIDINGS\n20:21","WOLVERHAMPTON STEEL TERM\n09:01","TWO","2026-12-15","2027-05-12","W",1237.5,1237.5,false],
  ["6V15","H34532","ZZ","BOSTON SLEAFORD SIDINGS\n20:21","SWINDON STORES\n07:10","MTO","2026-12-14","2027-05-11","W",1237.5,1237.5,false],
  ["6V15","H34533","ZZ","BOSTON SLEAFORD SIDINGS\n20:21","SWINDON STORES\n07:10","WO","2026-12-16","2027-05-12","W",1237.5,1237.5,false],
].map(([id,uid,operator,origin,destination,days,first,last,direction,at,depart,stops]) =>
  ({id,uid,operator,origin,destination,days,first,last,direction,at,depart,stops}));

// WTT weekday abbreviations apply to the local timing point. In
// particular, the 23:29 quarry train is a Tue–Fri movement at HBB.
const operatingDays = {
  SX:'12345', SO:'6', SUO:'0', MSX:'2345', FSX:'1234', MWFO:'135',
  MTO:'12', TWO:'23', WO:'3', FO:'5', MThO:'14', TThO:'24', ThO:'4',
};
function runs(days, weekday) {
  if (operatingDays[days]) return operatingDays[days].includes(weekday);
  if (days === 'EWD' || days === 'D') return true;
  const tokens = days.match(/Su|SU|Th|TH|[MTWFS]/g) ?? [];
  const listed = tokens.some(d => ({M:1,T:2,W:3,Th:4,TH:4,F:5,S:6,Su:0,SU:0})[d] === weekday);
  return days.endsWith('X') ? weekday >= 1 && weekday <= 5 && !listed : listed;
}
function dateKey(iso) {
  const d = new Date(iso+'T12:00:00Z');
  if (!Number.isFinite(+d) || d.toISOString().slice(0,10)!==iso) throw new RangeError('Expected YYYY-MM-DD');
  return d;
}
export function railInfoForDate(iso, rows=railRows) {
  const d=dateKey(iso);
  const first=rows.reduce((s,t)=>t.first<s?t.first:s,'9999-12-31');
  const last=rows.reduce((s,t)=>t.last>s?t.last:s,'0000-01-01');
  const covered=iso>=first && iso<=last;
  let pattern=iso;
  if (!covered && rows.length) {
    const limit=dateKey(iso<first?first:last);
    const direction=iso<first?1:-1;
    while (limit.getUTCDay()!==d.getUTCDay()) limit.setUTCDate(limit.getUTCDate()+direction);
    pattern=limit.toISOString().slice(0,10);
  }
  let note='';
  if (!covered) note='Outside the loaded timetable. Repeating the weekday pattern for '+pattern+'.';
  else if (iso==='2026-12-24') note='Christmas Eve. Earlier finish on the Skegness line. Some trains start or finish at Grantham.';
  else if (iso==='2026-12-25'||iso==='2026-12-26') note='No EMR passenger service. Only conditional departmental paths are listed.';
  else if (iso==='2026-12-23') note='Both 3J42 passes were cancelled at origin. The 19:14½ path is shared by 6M07 and 6V15.';
  return {date:iso,pattern,covered,first,last,note,source:timetableSource(iso)};
}

// Date-specific alterations. See EMR's Christmas notice and the dated
// Traksy HBB listings. A scheduled path does not confirm actual running.
const cancelled3J42 = new Set(['2026-12-14','2026-12-16','2026-12-21','2026-12-23']);
const eveTimes={'2O24':1083.5,'2S25':1094,'2O28':1177,'2S33':1232.5};
function amended(row,iso) {
  const {id,uid}=row;
  if (id==='3J42' && cancelled3J42.has(iso)) return null;
  if (iso==='2026-12-23' && ['6E01','6M06','6M08'].includes(id)) return null;
  if (iso==='2026-12-23' && id==='6V15' && row.at>1200) return null;
  if (iso==='2026-12-24') {
    if (['2O30','2O92','2S27','2S29','6E13','3J42','1Q49','6M06','6M07'].includes(id)) return null;
    if (id==='2O26') return {...row,destination:'Grantham'};
    if (eveTimes[id]!=null) return {...row,origin:id==='2S33'?'Grantham':row.origin,
      at:eveTimes[id],depart:eveTimes[id]};
  }
  if ((iso==='2026-12-25'||iso==='2026-12-26') && id!=='3J42') return null;
  if (iso==='2026-12-28' && id==='6E01') return null;
  if ((iso==='2026-12-29'||iso==='2026-12-30') && id==='6E13') return {...row, at:443, depart:443};
  if (iso==='2026-12-29' && ['3J42','6M07','6M08'].includes(id)) return null;
  if (iso==='2026-12-30' && ['6M07','6M08'].includes(id)) return null;
  if (iso==='2026-12-31' && ['3J42','1Q49','6M07'].includes(id)) return null;
  if (['2027-01-05','2027-01-07'].includes(iso) && ['3J42','1Q49'].includes(id)) return null;
  if (iso>='2027-01-11' && iso<='2027-01-13' && ['H34532','H34533'].includes(uid)) return null;
  return row;
}
const captions = {
  'DOWLOW QUARRY FLHH':'Dowlow Quarry', 'BOSTON DOCKS FLHH':'Boston Docks',
  'WOLVERHAMPTON STEEL TERM':'Wolverhampton', 'DERBY R.T.C.(NETWORK RAIL)':'Derby RTC',
  'PETERBOROUGH NORTH YD GBRF':'Peterborough North Yard',
};
function place(value) {
  const name=value.split('\n')[0].trim();
  return captions[name] || name.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase());
}
function movement(t) {
  const {id,uid,at,depart,stops}=t;
  const passenger=t.operator==='EM';
  const aggregate=id==='6E13'||id==='4M13';
  const category=passenger?'East Midlands Railway':aggregate?'Aggregates':
    id==='3J42'?'Rail treatment':id==='1Q49'?'Test train':/^(?:6E0[12]|6M0[678]|6V15)$/.test(id)?'Steel':'Freight';
  const origin=place(t.origin), destination=place(t.destination);
  const entry={id,headcode:id,uid,origin,destination,at,depart,stops,
    platform:t.direction==='E'?2:1,kind:passenger?'emr':aggregate?'aggregate':id==='3J42'?'rhtt':id==='1Q49'?'nmt':'db',category};
  if (!passenger) entry.optional=true;
  return entry;
}

// A single slot can have several conditional paths. Choose one for the
// simulation and keep the others as inspectable alternatives. In particular
// both legs of Saturday's 3J42 must correspond to the same train.
function preference(t) {
  if (t.id==='3J42' && t.uid==='H19752') return -1;
  return ({'6E01':1,'6E02':2,'6M06':1,'6M07':2,'6M08':1,'6V15':3})[t.id] ?? 0;
}
export function railForDate(iso,rows=railRows) {
  const {pattern,covered}=railInfoForDate(iso,rows);
  const weekday=dateKey(iso).getUTCDay();
  const candidates=[];
  for (const row of rows) {
    if (pattern<row.first || pattern>row.last || !runs(row.days,weekday)) continue;
    const t=covered?amended(row,iso):row;
    if (t) candidates.push(movement(t));
    // The dated Sunday boards also show C08541 one minute after the
    // corresponding LTP train. This is one service, not two trains.
    if (t?.uid==='L21070' && ['2026-12-27','2027-01-03','2027-01-10'].includes(iso))
      candidates.push(movement({...t,uid:'C08541',at:1288,depart:1288}));
  }
  candidates.sort((a,b)=>preference(a)-preference(b)||a.at-b.at||a.uid.localeCompare(b.uid));
  const selected=[];
  for (const train of candidates) {
    const same=selected.find(t=>t.platform===train.platform &&
      (t.at===train.at || (t.headcode===train.headcode && Math.abs(t.at-train.at)<=1)));
    if (same) same.alternatives.push(train);
    else selected.push({...train,alternatives:[]});
  }
  selected.sort((a,b)=>a.at-b.at);
  // Headcodes are directional in most cases. A returning treatment or test
  // train carries the same headcode on both journeys. Save by unique id.
  const used=new Set();
  for (const t of selected) {
    if (selected.some(other=>other!==t && other.headcode===t.headcode)) {
      const key=t.headcode+(t.platform===2?'-E':'-W');
      t.id=key;
      for(let i=2;used.has(t.id);i++)t.id=key+'-'+i;
    }
    used.add(t.id);
  }
  return selected;
}
