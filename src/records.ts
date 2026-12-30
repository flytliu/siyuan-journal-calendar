import {api,dailyInfo,validDate} from './journal';

export const kinds = ['工作','生活','灵感'] as const;
export type Kind = typeof kinds[number];
export const clean = (s:string) => s.replace(/[\u200B\u2060\uFEFF]/g,'').trim();
export const distinct = (lines:string[]) => [...new Set(lines.map(clean).filter(Boolean))];
export function escapeText(s:string){
  return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replace(/\r\n?|\n/g,'<br />');
}
export function lineHtml(kind:Kind,time:string,body:string){
  if(!kinds.includes(kind)||!/^\d\d:\d\d$/.test(time)||!clean(body))throw Error('请填写随记内容');
  return '<span data-type="strong">'+time+'</span>　<span data-type="tag">'+kind+'</span>　'+escapeText(body.trim());
}
const paragraph=(html:string)=>'<div data-type="NodeParagraph" class="p"><div contenteditable="true">'+html+'</div></div>';
function item(html:string,type:'t'|'u'){
  const attr='data-subtype="'+type+'"', task=type==='t';
  return '<div data-type="NodeList" '+attr+' class="list"><div data-marker="*" '+attr+
    (task?' data-task=" "':'')+' data-type="NodeListItem" class="li"><div class="protyle-action'+
    (task?' protyle-action--task':'')+'" draggable="true"></div>'+paragraph(html)+'</div></div>';
}
function parse(html:string){
  // Detached template content stays inert, including images and embedded media.
  const tpl=document.createElement('template');
  tpl.innerHTML=html;
  return tpl.content;
}
const node=(el:Element)=>el.getAttribute('data-node-id')||'';
function readable(el:Element){
  const body=el.querySelector(':scope > [contenteditable="true"]');
  if(!body)return '';
  if(!body.querySelector('br'))return clean(body.textContent||'');
  const copy=body.cloneNode(true) as Element;
  copy.querySelectorAll('br').forEach(br=>br.replaceWith(' '));
  return clean(copy.textContent||'');
}
function one(root:ParentNode,sel:string){
  const hits=root.querySelectorAll(sel);
  return hits.length===1?hits[0]:null;
}
function section(root:DocumentFragment,name:string){
  return one(root,'[custom-dj-section="'+name+'"][data-type="NodeSuperBlock"]');
}
export function analyze(dom:string){
  const root=parse(dom),focus=section(root,'focus'),timeline=section(root,'timeline'),reflection=section(root,'reflection');
  const tasks=Array.from((focus||root).querySelectorAll('[data-type="NodeListItem"][data-subtype="t"]')).map(li=>{
    const p=li.querySelector(':scope > [data-type="NodeParagraph"]');
    return {id:node(li),text:p?readable(p):'',done:!!li.getAttribute('data-task')?.trim()||li.classList.contains('protyle-task--done')};
  }).filter(t=>t.text);
  const prompts=Array.from(reflection?.querySelectorAll(':scope > [data-type="NodeParagraph"]')||[]);
  const i=prompts.findIndex(p=>readable(p)==='明天先做的一件事');
  const plan=i>=0&&prompts[i+1]?readable(prompts[i+1]):'';
  const lines=Array.from((timeline||root).querySelectorAll('[data-type="NodeParagraph"]'))
    .filter(p=>!p.closest('[data-subtype="t"],[custom-dj-section="year"],[custom-dj-section="reflection"]'))
    .map(p=>{
      const raw=readable(p);
      const tag=p.querySelector('[data-type~="tag"]')?.textContent?.trim();
      const match=raw.match(/^(?:(\d{2}:\d{2})\s+)?(?:#(工作|生活|灵感)#|【(工作|生活|灵感)】|(工作|生活|灵感)(?=\s|[：:]))[：:]?\s*/);
      const label=match?.[2]||match?.[3]||match?.[4];
      const kind=label&&(tag===label||match?.[2]||match?.[3]||match?.[0].match(/[：:]/))?label:'未分类';
      return {id:node(p),raw,kind,time:kind!=='未分类'?match?.[1]||'':'',text:kind!=='未分类'?raw.slice(match![0].length):raw};
    }).filter(n=>n.text&&n.raw.replace(/\s/g,'')!=='工作·生活·灵感');
  const notes=lines.map(n=>n.raw);
  const memory=prompts.findIndex(p=>readable(p)==='想记住的一个瞬间');
  const moment=memory>=0&&prompts[memory+1]?readable(prompts[memory+1]):'';
  return {focus,timeline,tasks,plan,notes,lines,moment};
}
export type Outline=Pick<ReturnType<typeof analyze>,'tasks'|'plan'|'notes'|'moment'>;
export async function readDay(id:string){
  if(!/^\d{14}-[a-z0-9]{7}$/.test(id))throw Error('无效日记');
  const data=await api('block/getBlockDOM',{id});
  if(data?.id!==id||typeof data.dom!=='string')throw Error('无法读取日记');
  return analyze(data.dom);
}
export async function previous(book:string,date:string){
  const old=await dailyInfo(book,date);
  if(!old.existed)return {plan:'',todo:[] as string[]};
  await checkDay(book,date,old.id);
  const {focus,tasks,plan}=await readDay(old.id);
  const todo=focus?distinct(tasks.filter(t=>!t.done).map(t=>t.text)):[];
  return {plan,todo};
}
export async function checkDay(book:string,date:string,id:string){
  if(!validDate(date))throw Error('日期无效');
  const info=await dailyInfo(book,date);
  if(!info.existed||info.id!==id)throw Error('日记已变化，请重新核对日期');
  const doc=await api('block/getDocInfo',{notebook:book,id});
  const key=date.replaceAll('-','');
  const markers=Object.keys(doc.ial||{}).filter(k=>/^custom-dailynote-\d{8}$/.test(k));
  if(doc.rootID!==id||markers.length!==1||doc.ial['custom-dailynote-'+key]!==key)
    throw Error('日记日期属性不一致，请核对后再写入');
}
function emptyParagraph(p:Element){
  if(!/^\d{14}-[a-z0-9]{7}$/.test(node(p)))return false;
  // A mounted editor may contain keystrokes not yet committed by the kernel.
  for(const live of Array.from(document.querySelectorAll('.protyle-wysiwyg [data-node-id="'+node(p)+'"]'))){
    if(readable(live)||live.querySelector('img,iframe,video,audio'))return false;
  }
  const body=p.querySelector(':scope > [contenteditable=true]');
  return !!body&&!readable(p)&&!body.querySelector(':not(br)')&&!p.querySelector('[data-type="NodeImage"],img,iframe,video,audio');
}
async function addLine(section:Element,html:string,type:'t'|'u'){
  const list=one(section,':scope > [data-type="NodeList"][data-subtype="'+type+'"]');
  const rows=list?Array.from(list.querySelectorAll(':scope > [data-type="NodeListItem"]')):[];
  const last=rows[rows.length-1];
  const candidate=type==='t'?rows.find(r=>!r.getAttribute('data-task')?.trim()&&!!Array.from(r.querySelectorAll(':scope > [data-type="NodeParagraph"]')).find(emptyParagraph)):last;
  const p=candidate&&one(candidate,':scope > [data-type="NodeParagraph"]');
  if(p&&emptyParagraph(p)&&!candidate?.querySelector('[data-type="NodeList"]')){
    const check=await api('block/getBlockDOM',{id:node(p)});
    const current=parse(check.dom).firstElementChild;
    if(current&&node(current)===node(p)&&emptyParagraph(current)){
      return writeLine('updateBlock',{id:node(p),data:paragraph(html)});
    }
  }
  return writeLine('appendBlock',{parentID:node(list||section),data:item(html,type)});
}
export class Unconfirmed extends Error {}
async function writeLine(method:string,payload:Record<string,string>){
  try{
    const result=await api('block/'+method,{...payload,dataType:'dom'},true);
    const saved=result?.[0]?.doOperations?.[0]?.id;
    if(!saved)throw Error();
    const written=await api('block/getBlockDOM',{id:saved});
    if(written?.id!==saved||!written.dom)throw Error();
    const actual=parse(written.dom).querySelector('[contenteditable="true"]');
    const input=parse(payload.data).querySelector('[contenteditable="true"]');
    const normalize=(s:string)=>clean(s).replace(/\s+/g,'');
    if(!actual||!input||normalize(actual.textContent||'')!==normalize(input.textContent||''))throw Error();
    return saved as string;
  }catch{
    throw new Unconfirmed('保存结果未确认，请先打开日记核对，避免重复记录。');
  }
}
export async function carry(book:string,date:string,id:string,items:string[]){
  if(!items.length)return;
  await checkDay(book,date,id);
  const first=await readDay(id);
  if(!first.focus)throw Error('模板缺少今日重点，已跳过带入');
  const expected=node(first.focus);
  const added=new Set(first.tasks.map(t=>t.text));
  for(const text of distinct(items)){
    if(added.has(text))continue;
    const {focus,tasks}=await readDay(id);
    if(!focus||node(focus)!==expected)throw Error('今日重点已变化，已暂停带入');
    if(tasks.some(t=>t.text===text))continue;
    await addLine(focus,escapeText(text),'t');
    added.add(text);
  }
}
export async function capture(book:string,date:string,id:string,kind:Kind,time:string,text:string){
  const html=lineHtml(kind,time,text);
  await checkDay(book,date,id);
  const {timeline}=await readDay(id);
  if(timeline)return addLine(timeline,html,'u');
  // Custom templates without a unique journal section keep their own layout.
  return writeLine('appendBlock',{parentID:id,data:paragraph(html)});
}
