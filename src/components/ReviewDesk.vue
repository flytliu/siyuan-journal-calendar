<template>
 <div class="jc-desk" :style="colors(preferences.palette)" @keydown="onKey">
  <nav><button v-for="t in tabs" :key="t" :aria-pressed="tab===t" :disabled="busy" @click="change(t)">{{t}}</button><span>{{book.name}}</span></nav>
  <fieldset :disabled="busy||loading">
   <div class="tools">
    <select v-model="unit" class="b3-select" aria-label="范围">
     <option v-for="v in units" :key="v" :value="v">{{labels[v]}}</option>
    </select>
    <button aria-label="上一段" @click="step(-1)">‹</button>
    <input type="date" v-model="anchor" class="b3-text-field" aria-label="基准日期" min="1901-01-01" max="2100-12-31"/>
    <button aria-label="下一段" @click="step(1)">›</button>
    <button @click="anchor=now()">今天</button>
    <button @click="load" aria-label="刷新">刷新</button>
   </div>
   <div class="filters" v-if="tab!=='待办'">
    <button v-for="k in filters" :key="k" :aria-pressed="kind===k" @click="choose(k)">{{k}}</button>
    <input v-if="tab==='时间轴'" v-model="keyword" type="search" class="b3-text-field" placeholder="搜索随记或日期" aria-label="搜索随记"/>
   </div>
   <div v-if="tab==='待办'" class="filters"><label><input type="checkbox" v-model="merge" @change="picked=[]"/>合并同名任务，以最近一天为准</label><label><input type="checkbox" v-model="showDone"/>显示已完成</label></div>
   <div v-if="tab==='复盘'" class="filters"><label><input type="checkbox" v-model="withTasks"/>包含重点任务</label><label v-if="kind!=='全部'"><input type="checkbox" v-model="separate"/>单独保存{{kind}}报告</label><small>{{withTasks?'可逐项排除任务':'任务不自动分类'}} · 计划按需选入</small></div>
  </fieldset>
  <div class="summary" v-if="span">{{span.start}}<template v-if="span.end!==span.start"> — {{span.end}}</template>
   <b>{{loading?'正在读取…':tab==='时间轴'?lines.length+' 条随记':tab==='待办'?pending+' 项待办':(unit==='周'?'周报':'月报')+'预览'}}</b>
  </div>
  <div class="scroll" ref="scroll" :inert="busy">
   <div v-if="failed.length" class="warn">以下日期有重复日记、日期标记冲突或读取失败，已跳过。请核对后刷新。{{failed.join('、')}}</div>
   <template v-if="!loading&&!loadError">
    <template v-if="tab==='时间轴'">
     <p v-if="!lines.length" class="blank">这段时间没有匹配的随记，可以切换日期或分类。</p>
     <template v-for="(line,i) in lines" :key="line.id||i">
      <h4 v-if="!i||lines[i-1].date!==line.date">{{caption(line.date)}}</h4>
      <button class="note" @click="go(line.id||line.doc)" title="打开原文">
       <time>{{line.time||'—'}}</time><em :data-kind="line.kind">{{line.kind}}</em><span>{{line.text}}</span><small>↗︎</small>
      </button>
     </template>
    </template>
    <template v-else-if="tab==='待办'">
     <p class="blank" v-if="!visible.length">这段时间没有{{showDone?'任务':'未完成的事项'}}。</p>
     <div class="task" v-for="(t,i) in visible" :key="t.id||i" :class="{done:t.done}">
      <label><input type="checkbox" v-model="picked" :disabled="t.done||t.date>=today||inToday(t)" :value="t.id"/><span>{{t.text}}</span></label>
      <small>{{t.done?'已完成':t.date===today?'今天':t.date>today?'计划中':inToday(t)?'今天已有':age(t.date)+' 天前'}}</small>
      <button @click="go(t.id||t.doc)">{{t.date.slice(5)}} ↗︎</button>
     </div>
    </template>
    <template v-else>
     <p v-if="!preview.length" class="blank">暂无可汇总内容，请切换分类或选择计划。</p>
     <section v-else class="paper">
      <h3>{{title}}</h3>
      <small>{{dayCount}} 天有入选记录 · {{total}} 条 · 点击日期查看原文</small>
      <div v-for="g in preview" :key="g.title"><h4>{{g.title}} · {{g.items.filter(r=>!excluded.includes(r.id)).length}}</h4>
       <div class="bullet" v-for="(r,i) in g.items" :key="i"><input v-if="'done' in r" type="checkbox" :aria-label="'纳入任务 '+r.text" :checked="!excluded.includes(r.id)" @change="toggleTask(r.id)"/><button @click="go(r.id||r.doc)">{{r.date.slice(5)}} ↗︎</button><span :class="{omit:excluded.includes(r.id)}">{{r.text}}</span></div>
      </div>
     </section>
     <div v-if="options.length" class="plans"><h4>选入下阶段计划</h4>
      <label v-for="d in options" :key="d.id"><input type="checkbox" v-model="plans" :value="d.id"/><small>{{d.date.slice(5)}}</small><span>{{d.plan}}</span></label>
     </div>
    </template>
   </template>
  </div>
  <div v-if="error||loadError" class="warn" role="alert">{{loadError||error}}</div>
  <footer v-if="tab==='待办'">
   <small>仅复制到 {{today}} 的今日重点，保留原任务。若今天没有日记会新建。</small>
   <button class="primary" :disabled="!selected.length||busy||loading||!!loadError" @click="transfer">{{busy?'处理中…':'带入今天 · '+selected.length}}</button>
  </footer>
  <footer v-if="tab==='复盘'">
   <small v-if="target">{{target.id?'追加至':'新建'}} · {{target.path}}<template v-if="kind!=='全部'&&!separate">（综合文档）</template></small>
   <button class="primary" :disabled="!target||!groups.length||busy||loading||!!failed.length||!!loadError" @click="save">{{busy?'保存中…':(target?.id?'确认追加':'确认生成')+(unit==='周'?'周报':'月报')}}</button>
  </footer>
 </div>
</template>
<script setup lang="ts">
import {ref,computed,watch,onBeforeUnmount} from 'vue';
import {showMessage} from 'siyuan';
import dayjs from 'dayjs';
import {range,readRange,timeline,tasksOf,sections,destination,reportHTML,saveReport,bring,type Day,type Target,type Tab,type Period,type Task} from '../review';
import {preferences,api} from '../journal';
import {colors} from '../almanac';
import type {CusNotebook} from '../utils/notebook';
import {weekStart} from '../hooks/useSiYuan';
import {getEffectiveNow} from '../utils/dayRollover';
const {book,initial,anchor:initialDate,unit:initialUnit,go}=defineProps<{book:CusNotebook,initial:Tab,anchor:string,unit:Period,go:(id:string)=>void}>();
const tabs:Tab[]=['时间轴','待办','复盘'],filters=['全部','工作','生活','灵感','未分类'];
const labels:Record<Period,string>={'日':'单日','周':'按周','月':'按月','7天':'近 7 天','30天':'近 30 天'};
const tab=ref(initial),anchor=ref(initialDate),unit=ref(initialUnit),keyword=ref(''),kind=ref('全部');
const units=computed<Period[]>(()=>tab.value==='复盘'?['周','月']:['日','周','月','7天','30天']);
const now=()=>getEffectiveNow().format('YYYY-MM-DD');
const today=ref(now()),days=ref<Day[]>([]),failed=ref<string[]>([]),target=ref<Target>();
const merge=ref(true),showDone=ref(false),picked=ref<string[]>([]),plans=ref<string[]>([]),withTasks=ref(true);
const busy=ref(false),loading=ref(true),error=ref(''),loadError=ref(''),scroll=ref<HTMLElement>();
const span=ref<ReturnType<typeof range>>();
const lines=computed(()=>timeline(days.value,kind.value,keyword.value));
const tasks=computed(()=>tasksOf(days.value,merge.value));
const pending=computed(()=>tasks.value.filter(t=>!t.done).length);
const visible=computed(()=>tasks.value.filter(t=>!t.done||showDone.value));
const inToday=(t:Task)=>days.value.some(d=>d.date===today.value&&d.tasks.some(x=>x.text===t.text));
const selected=computed(()=>visible.value.filter(t=>picked.value.includes(t.id)&&t.date<today.value&&!t.done&&!inToday(t)));
const options=computed(()=>days.value.filter(d=>d.plan));
const separate=ref(true);
const category=computed(()=>tab.value==='复盘'&&kind.value!=='全部'&&separate.value?kind.value:'');
const excluded=ref<string[]>([]);
function toggleTask(id:string){excluded.value=excluded.value.includes(id)?excluded.value.filter(x=>x!==id):[...excluded.value,id]}
const preview=computed(()=>sections(days.value,kind.value,plans.value,withTasks.value));
function included(data:typeof preview.value){
 return data.map(g=>({...g,items:g.items.filter(i=>!('done' in i)||!excluded.value.includes(i.id))})).filter(g=>g.items.length);
}
const groups=computed(()=>included(preview.value));
const items=computed(()=>groups.value.flatMap(g=>g.items));
const dayCount=computed(()=>new Set(items.value.map(i=>i.date)).size),total=computed(()=>items.value.length);
const title=computed(()=> (unit.value==='周'?'周报':'月报')+' · '+(kind.value==='全部'?'综合回顾':kind.value)+' · '+span.value?.start+' — '+span.value?.end);
const caption=(s:string)=>dayjs(s).format('M 月 D 日')+'　周'+'日一二三四五六'[dayjs(s).day()];
const age=(s:string)=>dayjs(today.value).diff(dayjs(s),'day');
let serial=0;
onBeforeUnmount(()=>serial++);
function onKey(e:KeyboardEvent){if(e.key!=='Escape')e.stopPropagation()}
function change(t:Tab){
 if(t===tab.value)return;
 tab.value=t;
 unit.value=t==='待办'?'7天':t==='复盘'?'周':'月';
 if(t==='待办')anchor.value=now();
 choose('全部');keyword.value='';
}
function choose(k:string){separate.value=true;kind.value=k;withTasks.value=k==='全部';plans.value=[];excluded.value=[];if(scroll.value)scroll.value.scrollTop=0}
function step(dir:number){
 const d=dayjs(anchor.value);
 anchor.value=(unit.value==='月'?d.add(dir,'month'):d.add(dir*({'日':1,'周':7,'7天':7,'30天':30}[unit.value]),'day')).format('YYYY-MM-DD');
}
async function load(){
 if(busy.value)return;
 const token=++serial;
 loading.value=true;error.value=loadError.value='';failed.value=[];days.value=[];picked.value=[];plans.value=[];excluded.value=[];target.value=undefined;span.value=undefined;
 today.value=now();
 if(scroll.value)scroll.value.scrollTop=0;
 try{
  const period=range(anchor.value,unit.value,Number(weekStart.value));span.value=period;
  await api('sqlite/flushTransaction',{});
  if(token!==serial)return;
  const data=await readRange(book.id,period,()=>token!==serial);
  if(token!==serial)return;
  days.value=data.days;failed.value=data.failed;
  if(tab.value==='复盘'){
   const to=await destination(book,period.start,unit.value==='周',category.value);
   if(token===serial)target.value=to;
  }
 }catch(e:any){if(token===serial)loadError.value=e.message||'读取失败，请刷新'}
 finally{if(token===serial)loading.value=false}
}
watch([tab,anchor,unit],load,{immediate:true});
let lookup=0;
watch(category,async()=>{
 const seq=++lookup,token=serial;
 if(loading.value||tab.value!=='复盘'||!span.value||loadError.value)return;
 target.value=undefined;error.value='';
 try{
  const to=await destination(book,span.value.start,unit.value==='周',category.value);
  if(seq===lookup&&token===serial)target.value=to;
 }catch(e:any){if(seq===lookup&&token===serial)error.value=e.message||'无法确定目标文档'}
});
async function transfer(){
 if(busy.value||!selected.value.length)return;
 const token=serial;busy.value=true;error.value='';
 try{
  const id=await bring(book,selected.value,today.value);
  showMessage('已核对今日重点，同名事项不会重复带入。');
  if(token===serial)go(id);
 }catch(e:any){error.value=e.message||'带入未完成，请先核对今日重点'}
 finally{busy.value=false}
}
async function save(){
 if(busy.value||!target.value||!groups.value.length||!span.value||failed.value.length)return;
 const token=serial;busy.value=true;error.value='';
 try{
  const period=span.value;
  const expected=JSON.stringify(groups.value);
  await api('sqlite/flushTransaction',{});
  const current=await readRange(book.id,period,()=>token!==serial);
  if(token!==serial)return;
  if(current.failed.length||JSON.stringify(included(sections(current.days,kind.value,plans.value,withTasks.value)))!==expected)
   throw Error('日记内容已变化或不完整，请刷新预览再生成');
  const html=reportHTML(title.value+' · '+dayCount.value+' 天 / '+total.value+' 条',groups.value);
  const saved=await saveReport(book,span.value.start,unit.value==='周',target.value,html,category.value);
  showMessage(saved.duplicate?'已存在相同内容，未重复追加。':'已保存到 '+target.value.path);
  if(token===serial)go(saved.id);
 }catch(e:any){error.value=e.message||'未能确认写入，请先核对目标文档'}
 finally{busy.value=false}
}
</script>
<style scoped>
.jc-desk{--ink:color-mix(in srgb,var(--jc-main) 70%,var(--b3-theme-on-background));--wash:color-mix(in srgb,var(--jc-main) 10%,transparent);display:flex;flex-direction:column;gap:12px;height:min(690px,76dvh);padding:12px 22px 18px;box-sizing:border-box;font:14px/1.5 var(--b3-font-family,sans-serif);color:var(--b3-theme-on-background);container-type:inline-size}
button{background:none;color:inherit;border:0;padding:5px 9px;cursor:pointer;border-radius:7px;font:inherit;white-space:nowrap}
button:hover{background:var(--b3-list-hover)}
button[aria-pressed=true]{color:var(--ink);background:var(--wash);font-weight:600}
button:disabled{opacity:.48;cursor:default}
nav,.tools,.filters,.summary,footer,.note,.task,label,.bullet{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
nav{border-bottom:1px solid var(--b3-border-color);padding-bottom:9px}
nav span{margin-left:auto;max-width:36%;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--b3-theme-on-surface)}
fieldset{margin:0;padding:0;min-width:0;border:0}
.filters{margin-top:10px;font-size:13px;gap:4px}
.filters label{margin-right:12px}
input[type=checkbox]{accent-color:var(--jc-main)}
input[type=search]{margin-left:auto;max-width:100%}
.tools button{color:var(--ink);font-size:13px;background:var(--wash)}
.tools button[aria-label$="段"]{font-size:19px;line-height:20px}
select,input{min-width:0;font-size:13px}
.summary{padding:10px 13px;font-size:13px;color:var(--ink);background:linear-gradient(105deg,var(--wash),color-mix(in srgb,var(--jc-second) 8%,transparent));border-radius:10px;justify-content:space-between;font-variant-numeric:tabular-nums}
.scroll{min-height:0;overflow:auto;overscroll-behavior:contain;flex:1;scrollbar-width:thin}
h4,h3,p{margin:0}
h4{font-size:14px;padding:13px 0 6px;color:var(--ink)}
h3{font-size:16px}
small,time{font-size:12px;color:var(--b3-theme-on-surface)}
.note,.task,.bullet,label{flex-wrap:nowrap;text-align:left}
.note,.task,.bullet,.plans label{width:100%;padding:9px 6px;box-sizing:border-box;border-bottom:1px solid var(--b3-border-color)}
.jc-desk .note,.jc-desk .note span,.jc-desk .task,.jc-desk .bullet,.jc-desk label{white-space:normal;height:auto;line-height:1.6}
.note span,.task label,.bullet span,.plans span{flex:1;overflow-wrap:anywhere;min-width:0}
.note time{min-width:40px;text-align:center;font-variant-numeric:tabular-nums}
.note em{background:var(--wash);color:var(--ink);font-style:normal;font-size:12px;padding:2px 7px;border-radius:6px;flex:none}
.note em[data-kind="生活"]{background:#1eb78420;color:color-mix(in srgb,#159671 64%,var(--b3-theme-on-background))}
.note em[data-kind="灵感"]{background:#e9a23924;color:color-mix(in srgb,#db8830 61%,var(--b3-theme-on-background))}
.task button,.bullet button{font-size:12px;color:var(--ink);padding:3px}
.omit,.done label{text-decoration:line-through;opacity:.7}
.task small,.plans small{white-space:nowrap}
.blank{padding:28px 0;text-align:center;color:var(--b3-theme-on-surface)}
.paper{padding:14px 16px;border:1px solid var(--b3-border-color);border-radius:12px}
.plans{padding:4px 10px}
footer{border-top:1px solid var(--b3-border-color);padding-top:12px;justify-content:space-between}
footer small{flex:1;overflow-wrap:anywhere}
.primary{background:color-mix(in srgb,var(--jc-main) 90%,black);color:white;padding:8px 14px}
.primary:hover{background:color-mix(in srgb,var(--jc-main) 80%,black)}
.warn{font-size:13px;color:var(--b3-theme-error);overflow-wrap:anywhere;max-height:72px;overflow:auto}
@container(max-width:520px){
 nav,.tools,.filters{gap:3px}
 button{padding:5px 6px}
 input[type=search]{width:100%;margin:4px 0 0}
 .summary{font-size:12px;gap:3px;padding:7px}
 nav span{max-width:28%}
 .note,.task{gap:5px;font-size:13px}
 .paper{padding:10px}
 h3{font-size:14px}
}
@media(max-width:560px),(max-height:580px){.jc-desk{padding:9px 12px 12px;gap:8px;height:80dvh;overflow:auto}.scroll{flex:1 0 140px}}
</style>
