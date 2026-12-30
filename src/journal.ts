import type {EventDate} from './almanac';
import {reactive,ref} from 'vue';
import {fetchSyncPost, showMessage} from 'siyuan';
import builtin from './journal.md?raw';
export {builtin};
export const defaults={book:'',year:'1f4c6',month:'1f237-fe0f',day:'1',color:'#d23f31',auto:true,native:true,hover:true,bringPlan:true,bringTasks:true,ignoreLines:'',
 lunar:true,terms:true,holidays:true,newYear:true,spring:true,pinYear:false,pinSpring:false,manualOrder:false,palette:'mint',tint:true,events:[] as EventDate[]};
export type Options=typeof defaults;
export function copyOptions(opt:Options){
 return {...opt,events:opt.events.map(e=>({...e}))};
}
export const preferences=reactive(copyOptions(defaults));
export const draft=reactive(copyOptions(defaults));
export const revision=ref(0);
export const settings=(section='journal')=>launch(section);
let launch:(section:string)=>void=()=>{};
let active=true;
export function bindSettings(fn:(section:string)=>void){launch=fn;active=true}
export function stop(){active=false;launch=()=>{}}
export function writable(){
 if(!active||(window.siyuan as any)?.config?.readonly||(window.siyuan as any)?.isPublish)throw Error('当前不可写，请检查只读模式');
}
export async function api(path:string,data:any,write=false):Promise<any>{
 if(write)writable();
 const r=await fetchSyncPost('/api/'+path,data);
 if(r?.code!==0) throw Error(r?.msg||'思源请求未完成，请检查连接');
 return r.data
}
const NODE=/^\d{14}-[a-z0-9]{7}$/;
function validate(id:string){if(!NODE.test(id))throw Error('无效的文档或笔记本标识');return id}
export function validDate(date:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
 const d=new Date(date+'T00:00:00Z');
 return isFinite(+d)&&d.toISOString().slice(0,10)===date
}
export function normalizedRoot(path:string){
 return '/'+path.trim().replace(/^\/+|\/+$/g,'')
}
export function journalRoot(conf:any):string{
 const p=conf.dailyNoteSavePath||'';
 return p.includes('{{')?normalizedRoot(p.split('{{')[0]):'/daily note'
}
export const templateFile=(path:string)=>path.replaceAll('\\','/').split('/data/templates/').pop()!.replace(/^\/+/,'');
export const notebookInfo=async(notebook:string)=>(await api('notebook/getNotebookConf',{notebook:validate(notebook)})).conf;
export const templates=async():Promise<string[]> => (await api('template/manage',{action:'list'})).filter((x:any)=>!x.isDir).map((x:any)=>x.path);
export async function saveSource(content:string){
 if(!content.trim())throw Error('模板不能为空');
 const names=await templates();
 for(const path of names.filter(x=>/^轻手帐日历 · 每日记录(?: \d+)?\.md$/.test(x))){
  if((await api('template/manage',{action:'read',path})).content===content)return path;
 }
 const stem='轻记日历 · 每日记录';
 for(let i=1;i<1000;i++){
  const path=stem+(i===1?'':' '+i)+'.md';
  if(names.includes(path)){
   const old=await api('template/manage',{action:'read',path});
   if(old.content===content)return path;
   continue;
  }
  await api('template/manage',{action:'write',path,content},true);
  return path;
 }
 throw Error('无法为模板分配新文件名')
}
export async function applyConfig(notebook:string,initial:any,root:string,choice:string,content:string){
 const conf=await notebookInfo(notebook);
 if(['dailyNoteSavePath','dailyNoteTemplatePath','dailyNoteTarget'].some(k=>JSON.stringify(initial[k])!==JSON.stringify(conf[k])))throw Error('笔记本配置已变化，请重开设置');
 const patch:Record<string,string>={};
 if(normalizedRoot(root)!==journalRoot(conf)){
  if(conf.dailyNoteTarget||!/^\/[^{}\\]+$/.test(normalizedRoot(root))||normalizedRoot(root).split('/').slice(1).some(x=>!x.trim()||/^\.{1,2}$/.test(x)))throw Error('请检查日记根目录');
  patch.dailyNoteSavePath=normalizedRoot(root)+'/{{now | date "2006/01"}}/{{now | date "2006-01-02"}}';
 }
 if(choice==='@edit'||choice==='@builtin'){
  patch.dailyNoteTemplatePath='/'+await saveSource(choice==='@builtin'?builtin:content);
 }else if(choice!=='@keep'){
  if(!(await templates()).includes(choice))throw Error('模板已移动，请重新选择');
  patch.dailyNoteTemplatePath='/'+choice;
 }
 if(Object.keys(patch).length){
  const saved=await api('notebook/setNotebookConf',{notebook,conf:patch},true);
  if(patch.dailyNoteTemplatePath&&templateFile(saved.dailyNoteTemplatePath||'')!==templateFile(patch.dailyNoteTemplatePath))throw Error('请检查笔记本模板设置');
 }
}
const query=async(stmt:string):Promise<any[]>=>{
 const rows=await api('query/sql',{stmt});
 if(!Array.isArray(rows))throw Error('日记索引不可用');return rows
};
export function ignoredText(raw:string){
 const fixed=['今日重点','今日随记','工作　·　生活　·　灵感','今日回顾','想记住的一个瞬间','明天先做的一件事'];
 const values=[...new Set([...fixed,...raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)])];
 // Hex literals keep custom template text separate from SQL syntax.
 return values.map(v=>"CAST(X'"+Array.from(new TextEncoder().encode(v),b=>b.toString(16).padStart(2,'0')).join('')+"' AS TEXT)").join(',');
}
export type Entry={id:string,date:string,filled:boolean,ambiguous?:boolean};
export async function entries(book:string,prefix:string,checkBody=false,verifyMarkers=false):Promise<Entry[]>{
 validate(book);
 if(!/^\d{4}(\d{2})?$/.test(prefix))throw Error('日期范围无效');
 const result:Entry[]=[];
 let last='';
 for(;;){
  const body=checkBody?`EXISTS (select 1 from blocks p where p.root_id=b.id and p.type not in ('d','s','i','l','b','tb')
    and (p.type in ('av','html','iframe','video','audio','widget','query_embed','t','c') or p.markdown like '%![](%' or
    (length(trim(replace(replace(p.content,'　',''),'​','')))>0 and trim(p.content) not in (${ignoredText(preferences.ignoreLines)})
    and not (p.type='h' and p.created=b.created and p.created=p.updated)
    and p.content not like '%月%日%·%星期%·%周' and p.content not like '距 % 年元旦还有 % 天')))`:'0';
  const markers=verifyMarkers?"(select count(*) from attributes m where m.block_id=b.id and m.name like 'custom-dailynote-%')":"1";
  const rows=await query(`SELECT b.id,a.name,a.value,${body} as written,${markers} as markerCount FROM blocks b JOIN attributes a ON a.block_id=b.id WHERE b.box='${book}' AND b.type='d' AND a.name like 'custom-dailynote-${prefix}%' AND b.id>'${last}' ORDER BY b.id LIMIT 40`);
  if(!rows.length)break;
  for(const row of rows){
   const key=String(row.value);
   if(row.name!=='custom-dailynote-'+key||!/^\d{8}$/.test(key))continue;
   const date=key.slice(0,4)+'-'+key.slice(4,6)+'-'+key.slice(6);
   if(validDate(date))result.push({id:validate(row.id),date,filled:!!Number(row.written),ambiguous:verifyMarkers&&Number(row.markerCount)!==1});
  }
  const next=validate(rows[rows.length-1].id);
  if(next<=last)throw Error('日记索引分页异常');
  last=next;
 }
 return result
}
type Segment={id:string,text:string,empty?:boolean};
export type Target={id:string,icon:string,doc:string,date:string,path:string,kind:string,book:string,display:string};
export function planIcons(book:string,entry:Entry,root:string,data:any,opt:Options):Target[]{
 const {id,date}=entry;
 const doc=data.documents?.find((d:any)=>d.id===id&&d.notebook===book);
 if(!doc||!validDate(date)||!data.icons||!Array.isArray(doc.segments))return [];
 const seg:Segment[]=doc.segments;
 const expected=[...normalizedRoot(root).split('/').filter(Boolean),date.slice(0,4),date.slice(5,7),date];
 if(seg.length!==expected.length||seg.some((s,i)=>s.empty||!NODE.test(s.id)||s.text!==expected[i])||new Set(seg.map(s=>s.id)).size!==seg.length)return [];
 const [year,month,day]=seg.slice(-3);
 if(day.id!==id||doc.parentID!==month.id)return [];
 const make=(s:Segment,kind:string,icon:string):Target=>({book,id:s.id,kind,icon,doc:id,date,path:doc.path,display:seg.slice(0,seg.indexOf(s)+1).map(k=>k.text).join(' / ')});
 const dynamic=(type:string)=>'api/icon/getDynamicIcon?type='+type+'&color='+encodeURIComponent(opt.color)+'&date='+date+'&weekdayType=1';
 return [make(year,'年',opt.year==='dynamic'?dynamic('4'):opt.year),make(month,'月',opt.month==='dynamic'?dynamic('3'):opt.month),make(day,'日',opt.day?dynamic(opt.day):'')].filter(t=>t.icon&&data.icons[t.id]==='')
}
const paths=(notebook:string,ids:string[])=>api('filetree/getDocPaths',{notebook,ids,includeIcons:true});
const info=(notebook:string,id:string)=>api('block/getDocInfo',{notebook,id});
export async function preview(book:string,list:Entry[],root:string,opt:Options){
 validate(book);
 const unique=new Map<string,Target>();
 const dates=new Map<string,number>();
 for(const e of list)dates.set(e.date,(dates.get(e.date)||0)+1);
 for(let i=0;i<list.length;i+=40){
  const part=list.slice(i,i+40).filter(e=>dates.get(e.date)===1);
  if(!part.length)continue;
  const data=await paths(book,part.map(e=>validate(e.id)));
  for(const e of part)for(const t of planIcons(book,e,root,data,opt))if(!unique.has(t.id))unique.set(t.id,t);
 }
 return [...unique.values()]
}
function canon(icon:string){
 const [base,q]=icon.replaceAll('&amp;','&').split('?');
 if(!q)return icon;
 const p=new URLSearchParams(q);p.sort();return base+'?'+p.toString()
}
export async function fillIcons(targets:Target[],root:string,opt:Options,progress=(n:number)=>{},cancel=()=>false){
 let written=0,skipped=0;
 for(const t of targets){
  if(cancel())break;
  const a=await info(t.book,t.doc),key=t.date.replaceAll('-','');
  const marks=Object.keys(a.ial||{}).filter(k=>/^custom-dailynote-\d{8}$/.test(k));
  if(a.rootID!==t.doc||a.name!==t.date||marks.length!==1||a.ial['custom-dailynote-'+key]!==key){skipped++;continue}
  const matching=await dailyInfo(t.book,t.date);
  if(!matching.existed||matching.id!==t.doc){skipped++;continue}
  const current=await paths(t.book,[t.doc]);
  if(!planIcons(t.book,{id:t.doc,date:t.date,filled:false},root,current,opt).some(x=>x.id===t.id&&x.path===t.path&&x.icon===t.icon)){skipped++;continue}
  if(cancel())break;
  await api('attr/setBlockAttrs',{id:t.id,attrs:{icon:t.icon}},true);
  const check=await info(t.book,t.id);
  if(check.id!==t.id||canon(check.ial?.icon||check.icon||'')!==canon(t.icon))throw Error('图标保存结果未确认，请刷新后再预览');
  progress(++written);
 }
 return {written,skipped}
}
export async function dailyInfo(book:string,date:string){
 if(!validDate(date))throw Error('日期无效');
 const key=date.replaceAll('-','');
 const matches=await query(`select distinct b.id from blocks b join attributes a on a.block_id=b.id where b.type='d' and b.box='${validate(book)}' and a.name='custom-dailynote-${key}' limit 2`);
 if(matches.length>1)throw Error(date+' 有多篇日记，请先在文档树中核对，已暂停写入。');
 const found=await api('filetree/getDailyNoteInfo',{notebook:book,date});
 if(typeof found?.existed!=='boolean'||(matches.length&&matches[0].id!==found.id))throw Error('日期与文档索引不一致，请刷新日历');
 if(found.existed)validate(found.id);
 if(!found.existed&&matches.length)throw Error('日记状态不一致，请刷新后再试');
 return found;
}
const pending=new Map<string,Promise<string>>();
const localIds=new Set<string>();
export const creating=(book:string,date:string,id?:string)=>pending.has(book+date)||!!(id&&localIds.has(id));
export const recordsChanged=ref(0);

export function createDay(book:string,date:string,before:()=>Promise<void>,created?:(id:string)=>Promise<void>){
 const key=book+date;
 const found=pending.get(key);if(found)return found;
 const action=(async()=>{
  writable();
  const old=await dailyInfo(book,date);
  if(old.existed)return old.id;
  const conf=await notebookInfo(book);
  if(!conf.dailyNoteTemplatePath)throw Error('日记模板已更改，请重新打开设置');
  if(conf.dailyNoteTarget?.notebook&&conf.dailyNoteTarget.notebook!==book)throw Error('日记目标在另一个笔记本，请先核对思源存放设置');
  await before();
  const after=await dailyInfo(book,date);
  if(after.existed)return after.id;
  let id:string;
  try{
   const response=await api('filetree/createDailyNote',{notebook:book,date},true);
   id=validate(response?.id);
   localIds.add(id);
   if(localIds.size>120)localIds.delete(localIds.values().next().value!);
  }catch(e){
   const check=await dailyInfo(book,date);
   if(!check.existed)throw e;
   showMessage('日记已建立，模板结果待检查。已停止重复写入。',6000,'error');
   return check.id;
  }
  if(created){
   try{await created(id)}
   catch{showMessage('日记已创建，带入内容未全部确认，请检查今日重点。',6500,'error')}
  }
  if(preferences.auto){
   try{
    const root=journalRoot(conf),opts={...preferences};
    const items=await preview(book,[{id,date,filled:false}],root,opts);
    await fillIcons(items,root,opts)
   }catch{showMessage('日记已创建，图标未全部确认，可在设置中预览补齐。',6000,'error')}
  }
  return id
 })().finally(()=>pending.delete(key));
 pending.set(key,action);return action
}
