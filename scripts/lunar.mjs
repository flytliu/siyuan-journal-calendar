// Build-time conversion only. Ship month boundaries and term days, no runtime dependency.
import {Solar,LunarYear} from 'lunar-typescript';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const months=[],terms=[];
for(let year=1900;year<=2100;year++){
 const lunar=LunarYear.fromYear(year);
 for(const m of lunar.getMonths()){
  if(m.getYear()!==year)continue;
  const start=Solar.fromJulianDay(m.getFirstJulianDay()).toYmd();
  const ordinal=Date.parse(start+'T00:00:00Z')/86400000;
  if(months.length)assert.equal(months.at(-1)[0]+months.at(-1)[2],ordinal);
  months.push([ordinal,m.getMonth(),m.getDayCount(),year]);
 }
 const t=Solar.fromYmd(year,6,1).getLunar().getJieQiTable();
 const dates=Object.values(t).filter(x=>x.getYear()===year).map(x=>x.getDay());
 assert.equal(dates.length,24);
 terms.push(dates);
}
writeFileSync(new URL('../src/lunar-data.json',import.meta.url),JSON.stringify({months,terms})+'\n');
console.log(months.length,'months /',24*terms.length,'terms');
