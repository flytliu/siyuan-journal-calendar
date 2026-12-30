import table from './lunar-data.json';

export type EventDate={name:string,date:string,repeat:'once'|'yearly'|'lunar',pinned?:boolean,color?:string};
export type DisplayOptions={lunar:boolean,holidays:boolean,terms:boolean};
export type EventOptions={newYear:boolean,spring:boolean,events:EventDate[],pinYear?:boolean,pinSpring?:boolean,manualOrder?:boolean};
export type Occasion={name:string,date:string,days:number,pinned?:boolean,color?:string};
export const palettes=[
 {id:'mint',label:'薄荷绿',primary:'#13896f',secondary:'#488fc7',warm:'#ee9360'},
 {id:'sky',label:'晴空蓝',primary:'#336fc7',secondary:'#32aeaf',warm:'#fa9763'},
 {id:'apricot',label:'暖阳橙',primary:'#bd591f',secondary:'#e8a72c',warm:'#e76c73'},
 {id:'rose',label:'樱花粉',primary:'#bd487c',secondary:'#9970cf',warm:'#fa947c'}
];
export function colors(id:string){
 const p=palettes.find(x=>x.id===id)||palettes[0];
 return {'--jc-main':p.primary,'--jc-second':p.secondary,'--jc-warm':p.warm};
}
const months=table.months;
const solarTerms='小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至'.split(' ');
const nums='一二三四五六七八九十';
const lunarMonths='正二三四五六七八九十冬腊';
const solarFestivals:Record<string,string>={'01-01':'元旦','03-08':'妇女节','05-01':'劳动节','05-04':'青年节','06-01':'儿童节','09-10':'教师节','10-01':'国庆节'};
const lunarFestivals:Record<string,string>={'1-1':'春节','1-15':'元宵节','2-2':'龙抬头','5-5':'端午节','7-7':'七夕','8-15':'中秋节','9-9':'重阳节','12-8':'腊八节'};
const shortNames:Record<string,string>={'春节':'春节','劳动节':'劳动','国庆节':'国庆','妇女节':'妇女','教师节':'教师','儿童节':'儿童','青年节':'青年','龙抬头':'二月二'};
const ordinal=(date:string)=>Date.parse(date+'T00:00:00Z')/86400000;
const iso=(n:number)=>new Date(n*86400000).toISOString().slice(0,10);
const valid=(date:string)=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(ordinal(date))&&iso(ordinal(date))===date;
export function lunarDate(date:string){
 const n=ordinal(date);
 if(!valid(date)||!Number.isInteger(n)||n<months[0][0]||date>'2100-12-31')return null;
 let lo=0,hi=months.length;
 while(lo+1<hi){
  const mid=(lo+hi)>>1;
  if(months[mid][0]<=n)lo=mid;else hi=mid;
 }
 const [start,m,length,year]=months[lo],d=n-start+1;
 if(d>length)return null;
 const month=(m<0?'闰':'')+lunarMonths[Math.abs(m)-1]+'月';
 const day=d===30?'三十':d===20?'二十':(d<=10?'初':d<20?'十':'廿')+nums[(d-1)%10];
 const festival=m===12&&d===length?'除夕':lunarFestivals[m+'-'+d]||'';
 return {year,m,d,month,day,festival};
}
export function term(date:string){
 const y=Number(date.slice(0,4)),m=Number(date.slice(5,7)),d=Number(date.slice(8));
 const row=table.terms[y-1900];
 if(!row)return '';
 const i=2*(m-1)+(d>15?1:0);
 return row[i]===d?solarTerms[i]:'';
}
// Mainland annual leave announcements. Each tuple gives holiday, first date, length, then working weekends.
type Period=[string,string,number,...string[]];
const periods:Period[]=[
 ['元旦','2025-01-01',1],['春节','2025-01-28',8,'2025-01-26','2025-02-08'],
 ['清明','2025-04-04',3],['劳动节','2025-05-01',5,'2025-04-27'],['端午','2025-05-31',3],
 ['国庆、中秋','2025-10-01',8,'2025-09-28','2025-10-11'],
 ['元旦','2026-01-01',3,'2026-01-04'],['春节','2026-02-15',9,'2026-02-14','2026-02-28'],
 ['清明','2026-04-04',3],['劳动节','2026-05-01',5,'2026-05-09'],['端午','2026-06-19',3],
 ['中秋','2026-09-25',3],['国庆','2026-10-01',7,'2026-09-20','2026-10-10'],
 ['元旦','2027-01-01',3],['春节','2027-02-05',9,'2027-01-31','2027-02-14'],
 ['清明','2027-04-03',3],['劳动节','2027-05-01',5,'2027-05-08'],['端午','2027-06-09',1],
 ['中秋','2027-09-15',1],['国庆','2027-10-01',7,'2027-09-26','2027-10-09']
];
const schedule=new Map<string,{mark:string,detail:string}>();
for(const [name,start,count,...work] of periods){
 for(let i=0;i<count;i++)schedule.set(iso(ordinal(start)+i),{mark:'休',detail:name+'假期 · 第 '+(i+1)+' / '+count+' 天'});
 for(const date of work)schedule.set(date,{mark:'班',detail:name+'调休补班'});
}
export function calendarDay(date:string,opts:DisplayOptions){
 const lunar=lunarDate(date),solar=term(date);
 const festivals=opts.holidays?[solarFestivals[date.slice(5)],lunar?.festival,solar==='清明'?'清明':''].filter(Boolean) as string[]:[];
 const jie=opts.terms&&solar&&!festivals.includes(solar)?solar:'';
 const work=opts.holidays?schedule.get(date):undefined;
 const monthDay=opts.lunar&&lunar?lunar.month+lunar.day:'';
 const label=festivals[0]||jie;
 const short=label?(shortNames[label]||label.replace(/节$/,'')||label):monthDay&&lunar?(lunar.d===1?lunar.month.replace(/^(闰.)月$/,'$1'):lunar.day):'';
 const details=[monthDay,...festivals,jie,work?.detail].filter(Boolean);
 return {short,festive:festivals.length>0,jie,mark:work?.mark||'',details};
}
export function validateEvents(list:EventDate[]){
 if(!Array.isArray(list))throw Error('倒计时格式不正确');
 const unique=new Set<string>();
 for(const ev of list){
  if(!ev.name.trim()||ev.name.trim().length>32||!valid(ev.date)||ev.date<'1901-01-01'||ev.date>'2100-12-31')throw Error('请填写名称和 1901 至 2100 年间的有效日期');
  if(!['once','yearly','lunar'].includes(ev.repeat))throw Error('请选择倒计时重复方式');
  const key=ev.name.trim()+'|'+ev.date+'|'+ev.repeat;
  if(unique.has(key))throw Error('有重复的倒计时，请检查名称和日期');
  unique.add(key);
 }
}
export function nextDate(ev:EventDate,from:string){
 if(!valid(ev.date)||!valid(from))return '';
 if(ev.date>=from)return ev.date;
 if(ev.repeat==='yearly'){
  for(let y=+from.slice(0,4);y<=9999;y++){
   const candidate=y+ev.date.slice(4);
   if(candidate>=from&&valid(candidate))return candidate;
  }
 }
 if(ev.repeat==='lunar'){
  const l=lunarDate(ev.date);
  if(!l)return '';
  const start=ordinal(from);
  for(const [n,m,len] of months){
   if(m!==l.m||l.d>len||n+l.d-1<start)continue;
   const candidate=iso(n+l.d-1);
   return candidate<='2100-12-31'?candidate:'';
  }
 }
 return '';
}
export function upcoming(opts:EventOptions,today:string):Occasion[]{
 const all:EventDate[]=[...opts.events];
 if(opts.newYear)all.push({name:'元旦',date:'1901-01-01',repeat:'yearly',pinned:opts.pinYear});
 if(opts.spring)all.push({name:'春节',date:'1901-02-19',repeat:'lunar',pinned:opts.pinSpring});
 const unique=new Map<string,Occasion>();
 for(const event of all){
  const date=nextDate(event,today),name=event.name.trim();
  if(!date||!name)continue;
  const key=date+'|'+name;
  const old=unique.get(key);
  if(old){if(event.pinned)old.pinned=true;continue}
  const color=palettes.find(p=>p.id===event.color)?.primary;
  unique.set(key,{name,date,days:ordinal(date)-ordinal(today),pinned:!!event.pinned,color});
 }
 return [...unique.values()].sort((a,b)=>Number(b.pinned)-Number(a.pinned)||(opts.manualOrder?0:a.days-b.days));
}
export function eventLabel(e:Occasion){return e.days===0?'今天':e.days===1?'明天':'还有 '+e.days+' 天'}

