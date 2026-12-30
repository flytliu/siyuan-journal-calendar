import dayjs from 'dayjs';
import {api,entries,preferences,validDate,createDay,recordsChanged,writable} from './journal';
import {carry,checkDay,readDay,escapeText} from './records';
import {getEffectiveNow} from './utils/dayRollover';
import {weekStart,weeklyEnabled,monthlyEnabled,autoCreateWeekly} from './hooks/useSiYuan';
import {getWeekIsoKey} from './utils/weekNum';
import type {CusNotebook} from './utils/notebook';
import {createDocWithMd} from './api/api';

export type Tab='时间轴'|'待办'|'复盘';
export type Period='日'|'周'|'月'|'7天'|'30天';
export type Day={id:string,date:string,lines:Awaited<ReturnType<typeof readDay>>['lines'],
 tasks:Awaited<ReturnType<typeof readDay>>['tasks'],plan:string,moment:string};
export type Item={date:string,doc:string,id:string,text:string};
export type Task=Item&{done:boolean};
export type Section={title:string,items:Item[]};
const idOK=(s:string)=>/^\d{14}-[a-z0-9]{7}$/.test(s);
const fmt='YYYY-MM-DD';
export function range(anchor:string,unit:Period,first:number){
 if(!validDate(anchor)||anchor<'1901-01-01'||anchor>'2100-12-31')throw Error('请选择 1901 至 2100 年的有效日期');
 const d=dayjs(anchor);
 const start=unit==='周'?d.subtract((d.day()-first+7)%7,'day'):unit==='月'?d.startOf('month'):
  unit==='日'?d:d.subtract(unit==='7天'?6:29,'day');
 const end=unit==='周'?start.add(6,'day'):unit==='月'?d.endOf('month'):d;
 return {start:start.format(fmt),end:end.format(fmt)};
}
export async function readRange(book:string,span:ReturnType<typeof range>,cancel:()=>boolean){
 const {start,end}=span;
 const prefixes:string[]=[];
 for(let month=dayjs(start).startOf('month');month.format(fmt)<=end;month=month.add(1,'month'))prefixes.push(month.format('YYYYMM'));
 const rows=(await Promise.all(prefixes.map(p=>entries(book,p,false,true)))).flat().filter(e=>e.date>=start&&e.date<=end);
 const days:Day[]=[],failed:string[]=[];
 const ignored=new Set(preferences.ignoreLines.split(/\r?\n/).map(x=>x.trim()));
 for(let i=0;i<rows.length&&!cancel();i+=3){
  await Promise.all(rows.slice(i,i+3).map(async({id,date,ambiguous})=>{
   if(ambiguous||rows.filter(e=>e.date===date||e.id===id).length!==1){failed.push(date);return}
   try{
    const {lines,tasks,plan,moment}=await readDay(id);
    const filtered=lines.filter(n=>!ignored.has(n.raw));
    if(filtered.length||tasks.length||plan||moment)days.push({id,date,lines:filtered,tasks,plan,moment});
   }catch{failed.push(date)}
  }));
 }
 return {days:days.sort((a,b)=>b.date.localeCompare(a.date)),failed:[...new Set(failed)].sort()};
}
export function timeline(days:Day[],kind:string,keyword:string){
 const q=keyword.trim().toLowerCase();
 return days.flatMap(d=>d.lines.map(n=>({...n,date:d.date,doc:d.id})))
  .filter(n=>(kind==='全部'||n.kind===kind)&&(!q||(n.date+' '+n.raw).toLowerCase().includes(q)));
}
export function tasksOf(days:Day[],merge=true){
 const rows=days.flatMap(d=>d.tasks.map(t=>({...t,date:d.date,doc:d.id}))).sort((a,b)=>b.date.localeCompare(a.date));
 if(!merge)return rows;
 const latest=new Map<string,Task>();
 for(const t of rows){
  const old=latest.get(t.text);
  if(!old||old.date===t.date&&!t.done)latest.set(t.text,t);
 }
 return [...latest.values()];
}
export function sections(days:Day[],kind:string,plans:string[],withTasks:boolean){
 const result:Section[]=[];
 const add=(title:string,items:Item[])=>{if(items.length)result.push({title,items})};
 if(withTasks){
  const tasks=tasksOf(days);
  add('已完成',tasks.filter(t=>t.done));
  add('待跟进',tasks.filter(t=>!t.done));
 }
 for(const k of ['工作','生活','灵感','未分类']){
  if(kind==='全部'||kind===k)add(k==='未分类'?'其他随记':k+'随记',timeline(days,k,''));
 }
 const prompt=(d:Day,text:string)=>({doc:d.id,id:d.id,date:d.date,text});
 if(kind==='全部'||kind==='生活')add('想记住的瞬间',days.filter(d=>d.moment).map(d=>prompt(d,d.moment)));
 add('下阶段计划',days.filter(d=>d.plan&&plans.includes(d.id)).map(d=>prompt(d,d.plan)));
 return result;
}
export async function bring(book:CusNotebook,selected:Task[],today:string){
 writable();
 if(!selected.length||today!==getEffectiveNow().format(fmt))throw Error('请刷新并重新选择待办');
 await api('sqlite/flushTransaction',{});
 for(const task of selected){
  if(task.date>=today)throw Error('仅能带入今天之前的任务');
  await checkDay(book.id,task.date,task.doc);
  const source=await readDay(task.doc);
  if(!source.tasks.some(t=>t.id===task.id&&t.text===task.text&&!t.done))throw Error('原任务有变化，请刷新后再选');
 }
 const id=await createDay(book.id,today,()=>book.ensurePeriodNotes(dayjs(today).toDate(),autoCreateWeekly.value,true));
 await carry(book.id,today,id,selected.map(t=>t.text));
 const actual=await readDay(id);
 if(!selected.every(t=>actual.tasks.some(x=>x.text===t.text)))throw Error('请核对今日重点后再试');
 recordsChanged.value++;
 return id;
}
export type Target={id:string,path:string,attr:string,key:string};
async function verifyTarget(id:string,attr:string,key:string){
 if(!idOK(id))throw Error('目标文档无效');
 const attrs=await api('attr/getBlockAttrs',{id});
 if(!attrs||Object.keys(attrs).some(k=>k.startsWith('custom-dailynote-')||
  (k.startsWith('custom-calendar-')&&(k!==attr||attrs[k]!==key))))throw Error('目标已有其他周期或日记标记，请核对存放路径');
}
export async function destination(book:CusNotebook,start:string,weekly:boolean,category=''):Promise<Target>{
 if(!validDate(start)||!idOK(book.id))throw Error('复盘日期或笔记本无效');
 const date=dayjs(start).add(weekly?3:0,'day').toDate();
 const key=weekly?getWeekIsoKey(date,Number(weekStart.value)):dayjs(date).format('YYYYMM');
 if(category&&!['工作','生活','灵感','未分类'].includes(category))throw Error('报告分类无效');
 const attr=category?'':'custom-calendar-'+(weekly?'weekly-':'monthly-')+key;
 const path=weekly?(weeklyEnabled.value?await book.getWeeklySavePath(date):'/周总结/'+key.slice(0,4)+'-W'+key.slice(4)):
  (monthlyEnabled.value?await book.getMonthlySavePath(date):'/月总结/'+start.slice(0,7));
 const clean='/'+path.split('/').map(p=>p.trim()).filter(Boolean).join('/');
 if(clean==='/'||/[\\\n\r{}]/.test(clean)||clean.split('/').some(p=>p==='.'||p==='..'))throw Error('请检查周期笔记路径');
 const query="SELECT id,hpath FROM blocks WHERE type='d' AND box='"+book.id+"' AND ";
 const find=async(where:string)=>{
  const rows=await api('query/sql',{stmt:query+where+' LIMIT 2'});
  if(!Array.isArray(rows)||rows.length>1)throw Error('目标笔记不唯一，请先核对周期笔记');
  return rows[0];
 };
 const output=category?clean+' · '+category:clean;
 const row=(attr&&await find("id IN (SELECT block_id FROM attributes WHERE name='"+attr+"')"))||
  await find("hpath='"+output.replaceAll("'","''")+"'");
 if(row)await verifyTarget(row.id,attr,key);
 return {id:row?.id||'',path:row?.hpath||output,attr,key};
}
export function reportHTML(title:string,groups:Section[]){
 const para=(s:string,style='')=>'<div data-node-id="'+window.Lute.NewNodeID()+'" data-type="NodeParagraph" class="p" style="'+style+'"><div contenteditable="true">'+s+'</div></div>';
 const bold=(s:string)=>'<span data-type="strong">'+escapeText(s)+'</span>';
 const body=[para(bold(title),'font-size:1.08em;padding:0.65em 0.9em;border-radius:10px;background:linear-gradient(110deg,#37b89524,#4b97e41a);')];
 for(const g of groups){
  const accent=g.title==='待跟进'?'#e58039':g.title==='已完成'?'#17a180':'#538dd8';
  body.push(para(bold(g.title+' · '+g.items.length),'margin:0.8em 0 0.2em;color:color-mix(in srgb,'+accent+' 68%,var(--b3-theme-on-background));'));
  for(const r of g.items){
   const id=idOK(r.id)?r.id:r.doc;
   if(!idOK(id)||!validDate(r.date))throw Error('来源无效');
   body.push(para('<span data-type="a" data-href="siyuan://blocks/'+id+'">'+r.date+'</span>　'+escapeText(r.text)));
  }
 }
 return '<div data-node-id="'+window.Lute.NewNodeID()+'" data-type="NodeSuperBlock" class="sb" data-sb-layout="row">'+body.join('')+'</div>';
}
function paragraphs(html:string){
 const tpl=document.createElement('template');tpl.innerHTML=html;
 return Array.from(tpl.content.querySelectorAll('[data-type="NodeParagraph"] > [contenteditable="true"]')).map(e=>(e.textContent||'').replace(/[\u200b\ufeff\s]+/g,''));
}
function containsReport(dom:string,html:string){
 const src=paragraphs(dom),part=paragraphs(html);
 return part.length>1&&src.some((v,i)=>v===part[0]&&part.every((p,j)=>src[i+j]===p));
}
let saving=false;
export async function saveReport(book:CusNotebook,start:string,weekly:boolean,target:Target,html:string,category=''){
 writable();
 if(saving)throw Error('正在保存复盘');
 saving=true;
 try{
  await api('sqlite/flushTransaction',{});
  const current=await destination(book,start,weekly,category);
  if(JSON.stringify(current)!==JSON.stringify(target))throw Error('目标已变化，请刷新后再确认');
  const id=current.id||await createDocWithMd(book.id,current.path,'',true);
  if(!current.id){
   await api('sqlite/flushTransaction',{});
   if((await destination(book,start,weekly,category)).id!==id)throw Error('目标路径有变化，已暂停追加，请刷新后核对');
  }
  await verifyTarget(id,current.attr,current.key);
  const read=async()=>{
   const r=await api('block/getBlockDOM',{id});
   if(r?.id!==id||!r.dom)throw Error('无法确认目标，请打开文档核对');
   return r.dom as string;
  };
  if(containsReport(await read(),html))return {id,duplicate:true};
  if(!current.id&&current.attr)await api('attr/setBlockAttrs',{id,attrs:{[current.attr]:current.key}},true);
  try{
   await api('block/appendBlock',{parentID:id,dataType:'dom',data:html},true);
   if(!containsReport(await read(),html))throw Error();
  }catch{throw Error('未能确认写入结果，请先检查目标文档，避免重复追加')}
  return {id,duplicate:false};
 }finally{saving=false}
}
