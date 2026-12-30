import test from 'node:test';
import assert from 'node:assert/strict';
import {seasonalHour} from './game/season-weather.mjs';

test('Reversing time and crossing a calendar boundary sample the same fictional sky',()=>{
  for(const [eve,day] of [['2027-12-31','2028-01-01'],['2028-02-29','2028-03-01'],['2027-03-27','2027-03-28']]){
    const midnight=seasonalHour(day,0);
    assert.deepEqual(seasonalHour(eve,24),midnight);
    assert.deepEqual(seasonalHour(day,-1),seasonalHour(eve,23));
    assert.deepEqual(seasonalHour(day,0),midnight);
  }
});

test('Fallback has cold winters, warm summer afternoons and sustained spells of precipitation',()=>{
  const hours=Array.from({length:366*24},(_,h)=>seasonalHour('2028-01-01',h));
  const month=(start,hour)=>Array.from({length:31},(_,d)=>hours[(start+d)*24+hour].temperature_2m)
    .reduce((a,b)=>a+b)/31;
  assert(month(182,15)>month(0,15)+8);
  assert(month(182,15)>month(182,4)+4);
  let wet=0,continued=0;
  for(const [i,w] of hours.entries()){
    assert(w.wind_speed_10m>=0&&w.wind_speed_10m<25);
    assert(w.cloud_cover>=0&&w.cloud_cover<=100);
    assert.equal([51,61,63,71].includes(w.weather_code),w.precipitation>0);
    if(i)assert(Math.abs(w.temperature_2m-hours[i-1].temperature_2m)<2);
    if(w.precipitation>0){
      wet++;
      if(hours[i-1]?.precipitation>0)continued++;
    }
  }
  assert(wet>0&&wet<hours.length/3);
  assert(continued/wet>.7);
});
