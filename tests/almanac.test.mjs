import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
const read = name => fs.readFileSync(new URL('../src/'+name, import.meta.url),'utf8');
const code=ts.transpileModule(read('almanac.ts'),{compilerOptions:{
 module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022
}}).outputText;
const lib={};
new Function('exports','require',code)(lib,key=>{
 assert.equal(key,'./lunar-data.json');
 return {default:JSON.parse(read('lunar-data.json'))};
});
const {lunarDate,calendarDay,term,upcoming,eventLabel,nextDate,validateEvents}=lib;
const opts={lunar:true,holidays:true,terms:true};
const all=d=>calendarDay(d,opts);
function* days(y){
 for(let n=Date.UTC(y,0,1);n<Date.UTC(y+1,0,1);n+=86400000)yield new Date(n).toISOString().slice(0,10);
}
test('Lunar conversion covers every day from 1901 to 2100, 24 distinct terms per year',()=>{
 let prev;
 for(let y=1901;y<=2100;y++){
  const terms=[];
  for(const date of days(y)){
   const l=lunarDate(date);
   assert.ok(l&&l.d>0&&l.d<=30,date);
   if(prev)assert.ok(l.d===prev.d+1||(prev.d>=29&&l.d===1),date);
   if(term(date))terms.push(term(date));
   prev=l;
  }
  assert.equal(terms.length,24);assert.equal(new Set(terms).size,24);
 }
 for(const d of ['2027-02-29','2101-01-01',''])assert.equal(lunarDate(d),null);
});
test('Lunar leap months, festivals, solstices and the last day of the lunar year',()=>{
 assert.equal(all('2025-07-25').details[0],'闰六月初一');
 for(const [date,label] of Object.entries({
  '2026-02-16':'除夕','2027-02-05':'除夕','2027-02-06':'春节',
  '2026-06-19':'端午节','2027-06-09':'端午节','2026-09-25':'中秋节','2027-09-15':'中秋节',
  '2026-12-22':'冬至','2027-02-19':'雨水','2027-04-05':'清明'
 }))assert.ok(all(date).details.includes(label),date);
 assert.equal(all('2027-04-05').details.filter(s=>s==='清明').length,1);
 assert.deepEqual(all('2027-02-06').details,['正月初一','春节','春节假期 · 第 2 / 9 天']);
});
test('Mainland schedules include adjusted weekends only in supported years',()=>{
 for(const [y,rest,work] of [[2025,28,5],[2026,33,6],[2027,29,5],[2028,0,0]]){
  const marks=[...days(y)].map(d=>all(d).mark);
  assert.equal(marks.filter(m=>m==='休').length,rest);
  assert.equal(marks.filter(m=>m==='班').length,work);
 }
 for(const d of ['2027-01-31','2027-02-14','2026-09-20'])assert.equal(all(d).mark,'班');
 assert.equal(all('2027-02-13').mark,'休');
 assert.equal(all('2027-02-15').mark,'');
 assert.equal(all('2028-01-01').short,'元旦');
});
test('Independent visibility switches',()=>{
 const off={lunar:false,holidays:false,terms:false};
 assert.deepEqual(calendarDay('2027-02-06',off).details,[]);
 assert.equal(calendarDay('2027-02-06',off).mark,'');
 assert.equal(calendarDay('2027-02-06',{...off,lunar:true}).short,'正月');
 assert.equal(calendarDay('2026-12-22',{...off,terms:true}).short,'冬至');
 assert.equal(calendarDay('2027-02-06',{...off,holidays:true}).short,'春节');
});
const ev=(date,repeat='once',name='生日')=>({date,repeat,name});
test('Gregorian recurrence, lunar recurrence, leap years, strict leap month matching',()=>{
 assert.equal(nextDate(ev('2024-02-29','yearly'),'2025-02-28'),'2028-02-29');
 assert.equal(nextDate(ev('2026-09-25','lunar'),'2026-09-26'),'2027-09-15');
 const future=lunarDate(nextDate(ev('2025-07-25','lunar'),'2025-07-26'));
 assert.equal(future.m,-6);assert.equal(future.d,1);
 assert.equal(nextDate(ev('2027-02-06'),'2027-02-07'),'');
});
test('Countdown order, expiry, duplicates, rolling new year and DST-safe calendar days',()=>{
 const o={newYear:true,spring:true,events:[ev('2026-12-21'),ev('2026-12-30'),ev('2027-01-01','once','元旦')]};
 assert.deepEqual(upcoming(o,'2026-12-22').map(x=>[x.name,x.days]),[['生日',8],['元旦',10],['春节',46]]);
 assert.equal(eventLabel(upcoming(o,'2026-12-31')[0]),'明天');
 assert.equal(eventLabel(upcoming(o,'2027-01-01')[0]),'今天');
 assert.equal(upcoming(o,'2027-01-02')[0].date,'2027-02-06');
 assert.equal(upcoming({...o,newYear:false,spring:false,events:[ev('2026-03-09')]},'2026-03-07')[0].days,2);
});
test('Invalid and duplicate events are rejected before saving',()=>{
 const e=ev('2027-01-01');
 for(const items of [[e,e],[ev('2027-02-29')],[ev('1900-12-31')],[{...e,name:'  '}],[{...e,repeat:'monthly'}]])assert.throws(()=>validateEvents(items));
 assert.doesNotThrow(()=>validateEvents([e,ev('2001-01-20','lunar')]));
});
test('Pins take priority, optional manual order, safe palette and duplicate preservation',()=>{
 const events=[{...ev('2027-02-20','once','验收'),color:'sky'},ev('2026-12-26','once','例会'),{...ev('2027-03-10'),pinned:true}];
 const o={events,newYear:true,spring:true,pinYear:true};
 const today='2026-12-23';
 assert.deepEqual(upcoming(o,today).map(x=>x.name),['元旦','生日','例会','春节','验收']);
 assert.deepEqual(upcoming({...o,manualOrder:true},today).map(x=>x.name),['生日','元旦','验收','例会','春节']);
 assert.equal(upcoming(o,today).at(-1).color,'#336fc7');
 const dup=upcoming({...o,events:[{...ev('2027-01-01','once','元旦'),color:'invalid'}]},today);
 assert.equal(dup.length,2);assert.equal(dup[0].pinned,true);assert.equal(dup[0].color,undefined);
});
