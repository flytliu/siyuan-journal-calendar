<template>
 <div class="jc-entry" :style="colors(preferences.palette)" @keydown.stop="key">
  <div class="destination"><span>{{book.name}}</span><b>{{date}}</b></div>
  <div v-if="info.length" class="date-info">{{info.join(" · ")}}</div>
  <template v-if="quick">
   <div class="kinds">
    <button v-for="k in kinds" :key="k" :aria-pressed="k===kind" :disabled="busy" @click="kind=k;input?.focus()"><i></i>{{k}}</button>
   </div>
   <textarea ref="input" v-model="text" aria-label="随记内容" :disabled="busy" placeholder="记下刚才发生的事…" rows="4"></textarea>
   <div class="hint">{{existing?'保存到今日随记，无对应分区时追加到文末':'保存时新建此日记并写入随记'}} · 自动记录时间</div>
  </template>
  <div v-else-if="!plan&&!todo.length&&!loading" class="plain">为这一天创建日记？</div>
  <div v-if="loading" class="hint">正在核对日记…</div>
  <section v-if="!existing&&(plan||todo.length)">
   <header>从 {{yesterday}} 带入 <small>保留原日记</small></header>
   <label v-if="plan"><input type="checkbox" v-model="usePlan" :disabled="busy"/><strong>首要计划</strong><span>{{plan}}</span></label>
   <div class="todo" v-if="todo.length"><span>未完成任务 · {{todo.length}}</span><button :disabled="busy" @click="chosen=chosen.length===todo.length?[]:[...todo]">{{chosen.length===todo.length?'全不选':'全选'}}</button></div>
   <label v-for="task in todo" :key="task"><input type="checkbox" v-model="chosen" :value="task" :disabled="busy"/><span>{{task}}</span></label>
  </section>
  <div v-if="notice" class="hint">{{notice}}</div>
  <div v-if="error" class="error" role="alert">{{error}}</div>
  <footer>
   <small v-if="quick">⌘ / Ctrl + Enter 保存</small>
   <button class="b3-button b3-button--cancel" :disabled="busy" @click="close()">取消</button>
   <button class="b3-button save" :disabled="busy||loading||blocked||(quick&&!text.trim())" @click="commit">{{busy?'保存中…':quick?'保存随记':picked.length?'创建并带入 '+picked.length+' 项':'创建日记'}}</button>
  </footer>
 </div>
</template>
<script setup lang="ts">
import {computed,ref,onMounted,onBeforeUnmount,nextTick} from 'vue';
import {calendarDay,colors} from '../almanac';
import dayjs from 'dayjs';
import {showMessage} from 'siyuan';
import {createDay,dailyInfo,preferences,recordsChanged,writable,api} from '../journal';
import {carry,capture,previous,kinds,type Kind,Unconfirmed,distinct} from '../records';
import {autoCreateWeekly,confirmCreateDailyNote} from '../hooks/useSiYuan';
import {getEffectiveNow} from '../utils/dayRollover';
import type {CusNotebook} from '../utils/notebook';
const props=defineProps<{book:CusNotebook,date:string,quick:boolean,close:(id?:string)=>void}>();
const {book,date,quick,close}=props;
const info=computed(()=>calendarDay(date,preferences).details);
const input=ref<HTMLTextAreaElement>(),text=ref(''),kind=ref<Kind>('工作');
const existing=ref(''),busy=ref(false),blocked=ref(false),loading=ref(true),error=ref(''),notice=ref('');
const yesterday=dayjs(date).subtract(1,'day').format('YYYY-MM-DD');
const plan=ref(''),usePlan=ref(true),todo=ref<string[]>([]),chosen=ref<string[]>([]);
const picked=computed(()=>distinct([usePlan.value?plan.value:'',...todo.value.filter(t=>chosen.value.includes(t))]));
let disposed=false;
onBeforeUnmount(()=>{disposed=true});
onMounted(async()=>{
 input.value?.focus();
 try{
  const old=await dailyInfo(book.id,date);
  if(old.existed){
   existing.value=old.id;
   if(!quick&&!disposed)close(old.id);
   return
  }
  if(!book.dailyNoteTemplatePath)throw Error('请先在日历齿轮中保存日记模板。');
  if(preferences.bringPlan||preferences.bringTasks){
   try{
    const prev=await previous(book.id,yesterday);
    if(preferences.bringPlan)plan.value=prev.plan;
    if(preferences.bringTasks)todo.value=prev.todo.filter(t=>t!==plan.value)
   }catch{notice.value='前一天的日记无法唯一确认，已跳过带入。'}
  }
 }catch(e:any){error.value=e.message;blocked.value=true}
 finally{loading.value=false}
 if(!quick&&!disposed&&!blocked.value&&!confirmCreateDailyNote.value&&!todo.value.length&&!notice.value)await commit()
});
function key(e:KeyboardEvent){
 if(!e.isComposing&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();void commit()}
}
async function commit(){
 if(busy.value||blocked.value||loading.value||disposed||(quick&&!text.value.trim()))return;
 busy.value=true;error.value='';
 try{
  writable();
  if(quick&&getEffectiveNow().format('YYYY-MM-DD')!==date)throw Error('日期已切换，请复制内容后重开随记。');
  const now=dayjs().format('HH:mm');
  await api('sqlite/flushTransaction',{});
  if(disposed)return;
  const check=await dailyInfo(book.id,date);
  if(disposed)return;
  if(existing.value&&(!check.existed||check.id!==existing.value))throw Error('日记已变化，请重新核对。');
  const selected=picked.value;
  let fresh=false;
  const id=check.existed?check.id:await createDay(book.id,date,async()=>{
   if(disposed)throw Error('已取消');
   await book.ensurePeriodNotes(dayjs(date).toDate(),autoCreateWeekly.value,true)
  },async newID=>{
   fresh=true;
   if(!selected.length)return;
   const prev=await previous(book.id,yesterday);
   const available=[prev.plan,...prev.todo];
   await carry(book.id,date,newID,selected.filter(t=>available.includes(t)));
  });
  if(!fresh&&selected.length)showMessage('已有当天日记，已保留原有重点。');
  if(quick){
   await capture(book.id,date,id,kind.value,now,text.value);
   showMessage('已保存到 '+date+' · '+kind.value+'  '+now,3000);
  }
  recordsChanged.value++;
  if(!disposed)close(id)
 }catch(e:any){
  if(e instanceof Unconfirmed)blocked.value=true;
  error.value=e.message||'保存失败，请核对日记';
  nextTick(()=>input.value?.focus())
 }finally{busy.value=false}
}
</script>
<style scoped>
.jc-entry{padding:4px 20px 18px;color:var(--b3-theme-on-background);font-size:14px;line-height:1.65;max-height:calc(88vh - 64px);overflow:auto;box-sizing:border-box}
.destination,.kinds,footer,header,.todo,label{display:flex;align-items:center;gap:9px}
.destination,header,.todo{justify-content:space-between}
.destination{background:linear-gradient(105deg,color-mix(in srgb,var(--jc-main) 12%,transparent),color-mix(in srgb,var(--jc-second) 8%,transparent));border-radius:10px;padding:10px 13px;margin-bottom:14px}
.date-info{font-size:12px;margin:-6px 0 12px 2px;color:var(--b3-theme-on-surface)}
.destination span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.destination b{font-variant-numeric:tabular-nums;white-space:nowrap}
button{cursor:pointer}
.kinds button,.todo button{font:inherit;border:none;background:transparent;color:var(--b3-theme-on-surface);border-radius:18px;padding:4px 12px}
.kinds button{--tone:#3485df;display:flex;align-items:center;gap:7px}
.kinds button:nth-child(2){--tone:#16a580}
.kinds button:nth-child(3){--tone:#e68c38}
.kinds button[aria-pressed=true]{background:color-mix(in srgb,var(--tone) 14%,transparent);color:color-mix(in srgb,var(--tone) 75%,var(--b3-theme-on-background));font-weight:600}
.kinds i{width:7px;height:7px;border-radius:100%;background:var(--tone)}
textarea{font:inherit;resize:vertical;display:block;width:100%;border:1px solid var(--b3-border-color);background:var(--b3-theme-background);padding:10px 12px;border-radius:10px;box-sizing:border-box;margin:12px 0 6px;color:inherit}
textarea:focus{outline:2px solid color-mix(in srgb,var(--jc-main) 25%,transparent);border-color:var(--jc-main)}
.hint,small,.todo{color:var(--b3-theme-on-surface);font-size:12px;font-weight:400}
section{margin-top:14px}
header{font-weight:600;margin:8px 0}
label{align-items:flex-start;gap:7px;padding:6px 0;cursor:pointer;overflow-wrap:anywhere}
label input{accent-color:var(--jc-main);margin:5px 2px 0;flex:none}
strong{color:color-mix(in srgb,var(--jc-main) 73%,var(--b3-theme-on-background));white-space:nowrap}
.todo{margin-top:8px;border-top:1px solid var(--b3-border-color);padding-top:7px}
.todo button{color:var(--b3-theme-primary)}
.error{color:var(--b3-theme-error);margin-top:10px}
footer{justify-content:flex-end;margin-top:17px;flex-wrap:wrap}
footer small{margin-right:auto}
.save{background:color-mix(in srgb,var(--jc-main) 92%,black);color:white;border-radius:7px}
button:disabled{opacity:.5;cursor:default}
</style>
