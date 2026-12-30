<template>
 <div class="jc-form">
  <div class="jc-intro">轻记日历 <span>日记与图标</span></div>
  <label>默认笔记本
   <select v-model="draft.book" class="b3-select" :disabled="running">
    <option disabled value="">请选择</option>
    <option v-for="b in books" :key="b.id" :value="b.id">{{b.name}}{{books.filter(x=>x.name===b.name).length>1?' · '+b.id.slice(-5):''}}</option>
   </select>
  </label>
  <p v-if="error" class="jc-alert">{{error}}</p>
  <template v-if="conf">
   <label>日记根目录<input v-model.trim="root" class="b3-text-field" :disabled="running||!!conf.dailyNoteTarget" /></label>
   <small v-if="conf.dailyNoteTarget">存放位置由思源管理。自动图标仅匹配标准年、月、日期层级。</small>
   <small v-else>保留现有路径。修改后新日记按「根目录 / 年 / 月 / 日期」存放，历史文档不移动。</small>
   <label>日记模板
    <select v-model="choice" class="b3-select">
     <option value="@keep">沿用当前 · {{conf.dailyNoteTemplatePath||'空白日记'}}</option>
     <option value="@builtin">内置 · 每日记录轻手帐</option>
     <option value="@edit">自定义 · 保存为新副本</option>
     <option v-for="file of files" :key="file" :value="file">{{file}}</option>
    </select>
   </label>
   <div class="jc-tools">
    <button @click="edit" :disabled="choice==='@edit'">编辑副本</button>
    <button @click="choice='@builtin';source=builtin">恢复内置版</button>
   </div>
   <textarea v-if="choice==='@edit'" v-model="source" rows="8" spellcheck="false" aria-label="日记模板源文" class="b3-text-field"></textarea>
   <small>如未配置模板，请选内置版后保存。模板也用于思源原生日记，已有日记保留。</small>
   <div class="jc-intro">记录偏好 <span>快速随记 · 日历</span></div>
   <label>悬浮预览日记<input type="checkbox" class="b3-switch" v-model="draft.hover"/></label>
   <label>昨日计划优先带入今日重点<input type="checkbox" class="b3-switch" v-model="draft.bringPlan"/></label>
   <label>新建时提示昨日未完成任务<input type="checkbox" class="b3-switch" v-model="draft.bringTasks"/></label>
   <small>适用于从整合版新建的轻手帐。可用日历上方的笔形按钮快速随记。</small>
   <details><summary>自定义模板的固定文案</summary><small>每行填写一段完整的固定文字，日历判断是否已记录时会忽略这些文字。仅影响状态统计，适用于所有笔记本。</small>
    <textarea v-model="draft.ignoreLines" aria-label="固定文案" rows="3" maxlength="1200" placeholder="示例，今天值得感谢的事" class="b3-text-field"></textarea>
   </details>
   <label>从本日历新建时补齐图标<input type="checkbox" class="b3-switch" v-model="draft.auto"/></label>
   <label>思源原生日记也补图标<input type="checkbox" class="b3-switch" v-model="draft.native"/></label>
   <small>原生入口只处理已保存的默认笔记本，保留手动图标。</small>
   <div class="jc-row">
    <label>年份<select class="b3-select" v-model="draft.year"><option value="1f4c6">📆 日历</option><option value="1f4c5">📅 日期</option><option value="dynamic">动态年份</option><option value="">不设置</option></select></label>
    <label>月份<select class="b3-select" v-model="draft.month"><option value="1f237-fe0f">🈷️ 月</option><option value="1f319">🌙 月亮</option><option value="dynamic">动态月份</option><option value="">不设置</option></select></label>
    <label>每日<select class="b3-select" v-model="draft.day"><option value="1">日期与星期</option><option value="2">仅日期</option><option value="">不设置</option></select></label>
   </div>
   <label>动态图标颜色<input type="color" v-model="draft.color" aria-label="日历颜色"/></label>
   <div class="jc-color"><button v-for="c in colors" :key="c" :style="{background:c}" :class="{on:c===draft.color}" :aria-label="c" @click="draft.color=c"></button></div>
   <div class="jc-intro">历史日记 <span>只补空白图标</span></div>
   <small>按年份核对当前笔记本已保存的路径，不改正文。只处理有日期属性且目录匹配的日记。</small>
   <div class="jc-tools">
    <input type="number" min="1000" max="9999" aria-label="预览年份" v-model="year" :disabled="running" class="b3-text-field"/>
    <button @click="scan" :disabled="running">预览缺失图标</button>
    <button v-if="running" @click="cancel=true">停止</button>
   </div>
   <p v-if="result" role="status">{{result}}</p>
   <template v-if="items.length">
    <div class="jc-items"><div v-for="i in items" :key="i.id">{{i.kind}}　{{i.display}}</div></div>
    <button class="b3-button" :disabled="running" @click="apply">确认补齐 {{items.length}} 个图标</button>
    <small>确认后立即写入，关闭设置不会撤销。</small>
   </template>
  </template>
 </div>
</template>
<script setup lang="ts">
import {ref,watch,onBeforeUnmount,onMounted} from 'vue';
import {currentNotebook} from '../hooks/useSiYuan';
import {draft,api,builtin,notebookInfo,journalRoot,applyConfig,templates,templateFile,entries,preview,fillIcons,type Target} from '../journal';
const books=ref<Notebook[]>([]),files=ref<string[]>([]),conf=ref<any>(),root=ref(''),choice=ref('@keep'),source=ref(builtin);
const year=ref(new Date().getFullYear()),items=ref<Target[]>([]),running=ref(false),result=ref(''),error=ref('');
const colors=['#d23f31','#e68f37','#15a37c','#397ed4','#9d65ce','#da6293'];
let serial=0,cancel=false;
const reset=()=>{items.value=[];result.value=''};
watch([draft,year,root],()=>{if(running.value)cancel=true;reset()},{deep:true});
async function load(){
 const key=++serial;conf.value=undefined;error.value='';reset();
 if(!draft.book)return;
 try{
  const [c,paths]=await Promise.all([notebookInfo(draft.book),templates()]);
  if(key!==serial)return;
  files.value=paths;root.value=journalRoot(c);choice.value='@keep';source.value=builtin;conf.value=c;
 }catch{if(key===serial)error.value='读取笔记本或模板失败，请重开设置。'}
}
watch(()=>draft.book,load);
onMounted(async()=>{
 try{
  books.value=(await api('notebook/lsNotebooks',{})).notebooks.filter((b:Notebook)=>!b.closed);
  const work=books.value.filter(b=>b.name==='工作笔记');
  const id=books.value.find(b=>b.id===currentNotebook.value?.id)?.id||books.value.find(b=>b.id===draft.book)?.id||(work.length===1?work[0].id:books.value.length===1?books.value[0].id:'');
  if(id===draft.book)await load();else draft.book=id;
 }catch{error.value='无法读取笔记本'}
});
onBeforeUnmount(()=>{cancel=true;serial++});
async function edit(){
 const token=serial, initial=choice.value;
 const path=choice.value==='@keep'?templateFile(conf.value.dailyNoteTemplatePath||''):choice.value;
 try{
   const content=path==='@builtin'||!path?builtin:(await api('template/manage',{action:'read',path})).content;
   if(token!==serial||choice.value!==initial)return;
   source.value=content;choice.value='@edit'
 }
 catch{error.value='无法打开模板，原文件未改动。'}
}
async function scan(){
 reset();running.value=true;cancel=false;
 try{
  const book=draft.book,root=journalRoot(conf.value),opts={...draft};
  const list=await entries(book,String(year.value));
  const found=await preview(book,list,root,opts);
  if(cancel)return;
  items.value=found;result.value='已核对 '+list.length+' 篇日记，可补齐 '+items.value.length+' 个图标。';
 }catch(e:any){result.value=e.message}finally{running.value=false}
}
async function apply(){
 if(running.value)return;
 running.value=true;cancel=false;
 try{
  const r=await fillIcons([...items.value],journalRoot(conf.value),{...draft},n=>result.value='已补齐 '+n+' 个',()=>cancel);
  result.value=(cancel?'已停止。':'')+'已补齐 '+r.written+' 个，跳过 '+r.skipped+' 个。'
 }catch(e:any){result.value='已停止，请重新预览。'+e.message}
 finally{items.value=[];running.value=false}
}
async function save(){
 if(!conf.value||running.value)throw Error('请选择可用笔记本并等待操作完成');
 await applyConfig(draft.book,conf.value,root.value,choice.value,source.value)
}
defineExpose({save})
</script>
<style scoped>
.jc-form{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;font-size:14px;padding:5px 0 22px}
.jc-intro{font-size:16px;font-weight:650;background:linear-gradient(110deg,#34c39b26,#85beed15);border-radius:9px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center}
.jc-intro span,small{font-weight:400;color:var(--b3-theme-on-surface);font-size:12px;line-height:1.6}
label,.jc-tools,.jc-color,.jc-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
label{justify-content:space-between;margin-top:5px}
label input[type=text],label input:not([type]),label select{width:65%;min-width:0;max-width:100%}
.jc-tools button{cursor:pointer;color:var(--b3-theme-primary);padding:4px 8px;background:var(--b3-theme-primary-lightest);border:0;border-radius:6px}
.jc-row label{flex:1;min-width:116px;font-size:12px}
.jc-row select{width:100%}
.jc-color button{cursor:pointer;width:23px;height:23px;border-radius:50%;border:2px solid var(--b3-theme-surface)}
.jc-color .on{outline:1px solid var(--b3-theme-on-surface)}
.jc-tools input{width:90px}
.jc-items{max-height:142px;overflow:auto;line-height:1.9;font-size:12px}
summary{cursor:pointer;color:var(--b3-theme-primary);font-size:13px}
textarea{width:100%;font:12px/1.6 monospace;resize:vertical}
.jc-alert{color:var(--b3-theme-error)}
button:disabled{opacity:.5}
</style>
