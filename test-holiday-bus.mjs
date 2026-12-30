import test from 'node:test';
import assert from 'node:assert/strict';
import {busForDate} from './game/bus-week.mjs';
import {busFromFeed,parseBus} from './game/parse-bus.mjs';
import {makeSchedules} from './game/schedules.mjs';

const routes=rows=>[...new Set(rows.map(r=>r[1]))].sort();
const has36=(date,row)=>busFromFeed(date,[{
  first:'2021-01-01',last:null,route:'36',id:3,time:'10:28',shift:0,
  mask:127,add:[],remove:[],on:[],off:[],...row
}]).some(r=>r[1]==='36');

test('Operator holiday rules can add or remove buses independently of the weekly fallback',()=>{
  const {buses}=makeSchedules();
  assert.deepEqual(routes(buses('2027-03-26')),['B5X','M3']); // B5X explicitly runs on Good Friday
  assert.deepEqual(routes(buses('2028-01-03')),['B5X']); // New Year's Day substitute
  assert.deepEqual(routes(buses('2028-04-17')),['M3']);
  assert.deepEqual(routes(buses('2028-08-07')),['B5X','M3']); // Scottish summer holiday
  assert.deepEqual(routes(buses('2028-08-28')),['M3']);
  assert.deepEqual(routes(busForDate('2023-05-08')),['M3']); // coronation
  assert.deepEqual(routes(busForDate('2023-05-15')),['B5X','M3']);
});

test('Weekend dates and holiday eves require their own operator rules',()=>{
  const off=['AllBankHolidays'];
  assert.ok(has36('2026-12-26',{off}));
  assert.ok(!has36('2026-12-26',{off:['BoxingDay']}));
  assert.ok(!has36('2026-12-28',{off}));
  assert.ok(has36('2026-12-28',{off,on:['BoxingDayHoliday'],mask:0}));
  assert.ok(!has36('2026-12-28',{off:['DisplacementHolidays']}));
  assert.ok(has36('2026-12-24',{off}));
  assert.ok(!has36('2026-12-24',{off:['ChristmasEve']}));
  assert.ok(has36('2028-01-01',{off}));
  assert.ok(!has36('2028-01-03',{off:['NewYearsDayHoliday']}));
});

test('Imported TransXChange handles a one-off holiday and respects dated notices',()=>{
  const xml=`<TransXChange>
    <JourneyPatternSections><JourneyPatternSection id="leg">
      <JourneyPatternTimingLink id="a"><To><StopPointRef>2700LHBB5863</StopPointRef></To>
      <RunTime>PT8M</RunTime></JourneyPatternTimingLink>
    </JourneyPatternSection></JourneyPatternSections>
    <Services><Service><ServiceCode>local</ServiceCode>
      <OperatingPeriod><StartDate>2022-01-01</StartDate></OperatingPeriod>
      <OperatingProfile>
        <DaysOfWeek><MondayToFriday/></DaysOfWeek>
        <BankHolidayOperation>
          <DaysOfOperation><OtherPublicHoliday><Date>2023-05-08</Date></OtherPublicHoliday></DaysOfOperation>
          <DaysOfNonOperation><AllBankHolidays/></DaysOfNonOperation>
        </BankHolidayOperation>
      </OperatingProfile>
      <Lines><Line id="line"><LineName>36</LineName></Line></Lines>
      <JourneyPattern id="pattern"><JourneyPatternSectionRefs>leg</JourneyPatternSectionRefs></JourneyPattern>
    </Service></Services>
    <VehicleJourneys><VehicleJourney>
      <ServiceRef>local</ServiceRef><LineRef>line</LineRef><JourneyPatternRef>pattern</JourneyPatternRef>
      <DepartureTime>10:20:00</DepartureTime>
    </VehicleJourney></VehicleJourneys>
  </TransXChange>`;
  const [row]=parseBus(xml);
  assert.ok(has36('2023-05-08',row));
  assert.ok(!has36('2023-05-01',row));
  assert.ok(!has36('2022-06-03',row)); // jubilee
  assert.ok(has36('2022-06-03',{...row,off:[]})); // no implied restriction
  assert.ok(has36('2028-08-07',row));
});

test('After-midnight stops apply holiday rules to the service day',()=>{
  const row={shift:1,off:['EasterMonday']};
  assert.ok(has36('2028-04-17',row));
  assert.ok(!has36('2028-04-18',row));
});
