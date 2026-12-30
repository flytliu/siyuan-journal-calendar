<template>
 <Teleport to="body">
  <aside v-if="date" class="jc-peek" ref="card" :style="[colors(preferences.palette),placement]" role="tooltip">
   <header><b>{{caption}}</b><small>{{date.slice(0,4)}} 年</small></header>
   <div class="jc-meta" v-if="info.length">{{info.join('　·　')}}</div>
   <div class="jc-meta extra" v-if="special.length">{{special.join(' · ')}}</div>
   <p v-if="status"  class="empty">{{status}}</p>
   <template v-else-if="data">
    <section v-if="data.tasks.length">
     <h4>今日重点 <small>完成 {{data.tasks.filter(t=>t.done).length}} / {{data.tasks.length}}</small></h4>
     <div class="task-meter"><i :style="{width:(100*data.tasks.filter(t=>t.done).length/data.tasks.length)+'%'}"></i></div>
     <p v-for="(task,i) in data.tasks.slice(0,3)" :key="i" :class="{done:task.done}"><i>{{task.done?'✓':''}}</i><span>{{task.text}}</span></p>
    </section>
    <section v-if="data.notes.length">
     <h4>今日随记 <small>共 {{data.notes.length}} 条{{data.notes.length>2?" · 最近 2 条":""}}</small></h4>
     <p v-for="(line,i) in data.notes.slice(-2)" :key="i"><span>{{line}}</span></p>
    </section>
    <section v-if="data.plan||data.moment"><h4>{{data.plan?'明日计划':'今日回顾'}}</h4><p><span>{{data.plan||data.moment}}</span></p></section>
   </template>
  </aside>
 </Teleport>
</template>
<script setup lang="ts">
import {ref,nextTick,onBeforeUnmount,computed,watch} from 'vue';
import {isMobile} from '../hooks/useSiYuan';
import {preferences} from '../journal';
import {calendarDay,colors,type Occasion} from '../almanac';
const props=defineProps<{events:Occasion[]}>();
const info=computed(()=>date.value?calendarDay(date.value,preferences).details:[]);
const special=computed(()=>props.events.filter(e=>e.date===date.value&&!info.value.includes(e.name)).map(e=>e.name));
import {readDay,type Outline} from '../records';
import dayjs from 'dayjs';
const date=ref(''),data=ref<Outline>(),status=ref(''),card=ref<HTMLElement>();
const caption=computed(()=>dayjs(date.value).format('M 月 D 日')+' · 周'+'日一二三四五六'[dayjs(date.value).day()]);
const placement=ref({left:'0px',top:'0px',visibility:'hidden' as 'hidden'|'visible'});
let serial=0,timer:ReturnType<typeof setTimeout>|undefined;
function hide(){
 clearTimeout(timer);serial++;date.value='';data.value=undefined;
 window.removeEventListener('scroll',hide,true);window.removeEventListener('resize',hide);window.removeEventListener('blur',hide);
 window.removeEventListener('keydown',hide,true);
}
function show(e:PointerEvent,key:string,id:string|undefined,conflict:boolean){
 hide();
 if(!preferences.hover||isMobile.value||e.pointerType==='touch')return;
 const el=e.currentTarget as HTMLElement,token=serial;
 window.addEventListener('scroll',hide,true);window.addEventListener('resize',hide);window.addEventListener('blur',hide);
 window.addEventListener('keydown',hide,true);
 timer=setTimeout(async()=>{
  let result:Outline|undefined,message=conflict?'这一天有重复日记，请先核对文档树。':'当天还没有日记';
  if(id&&!conflict)try{
   const {tasks,notes,plan,moment}=await readDay(id);
   result={tasks,notes,plan,moment};
   message=tasks.length||notes.length||plan||moment?'':'日记已创建，暂无可预览的文字';
  }catch{message='暂时无法读取预览'}
  if(token!==serial||!el.isConnected)return;
  placement.value.visibility='hidden';status.value=message;data.value=result;date.value=key;
  await nextTick();
  if(token!==serial||!card.value)return;
  const anchor=el.getBoundingClientRect(),panel=(el.closest('.jc-panel')||el).getBoundingClientRect();
  const {width,height}=card.value.getBoundingClientRect();
  let left=panel.right+10;
  if(left+width>innerWidth-10)left=panel.left-width-10;
  if(left<10)left=anchor.right+10+width<innerWidth?anchor.right+10:Math.max(10,anchor.left-width-10);
  const top=Math.max(10,Math.min(innerHeight-height-10,anchor.y+anchor.height/2-height/2));
  placement.value={left:left+'px',top:top+'px',visibility:'visible'};
 },340)
}
watch(()=>preferences.hover,hide);
onBeforeUnmount(hide);
defineExpose({show,hide});
</script>
<style scoped>
.jc-peek{position:fixed;width:min(306px,88vw);max-height:calc(100vh - 20px);overflow:hidden;box-sizing:border-box;z-index:1000000;pointer-events:none;background:var(--b3-theme-background);color:var(--b3-theme-on-background);font-size:13px;line-height:1.6;padding:0 15px 12px;border-radius:14px;border:1px solid var(--b3-border-color);box-shadow:0 8px 32px #122f4321,0 2px 6px #0001}
header,h4,p{display:flex;align-items:center;gap:8px;justify-content:space-between}
header{padding:13px 15px;margin:0 -15px 10px;font-size:15px;background:linear-gradient(110deg,color-mix(in srgb,var(--jc-main) 17%,transparent),color-mix(in srgb,var(--jc-second) 9%,transparent))}
small,.empty,.done{font-size:12px;color:var(--b3-theme-on-surface);font-weight:400}
h4{font-weight:600;color:color-mix(in srgb,var(--jc-main) 75%,var(--b3-theme-on-background));margin:0 0 6px}
section+section{margin-top:11px;border-top:1px solid var(--b3-border-color);padding-top:9px}
section:nth-of-type(2) h4{color:color-mix(in srgb,var(--jc-second) 75%,var(--b3-theme-on-background))}
section:nth-of-type(3) h4{color:color-mix(in srgb,var(--jc-warm) 75%,var(--b3-theme-on-background))}
p{margin:4px 0;justify-content:flex-start}
p span{display:-webkit-box;overflow:hidden;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}
p i{flex:none;border:1px solid #9faead;border-radius:4px;width:12px;height:12px;line-height:12px;text-align:center;font-style:normal}
.done i{background:var(--jc-main);color:white;border-color:var(--jc-main)}
.done span{text-decoration:line-through}
.jc-meta{font-size:12px;line-height:1.7;margin-bottom:7px;color:color-mix(in srgb,var(--jc-main) 72%,var(--b3-theme-on-background));overflow-wrap:anywhere}
.jc-meta.extra{font-weight:600}
.task-meter{height:4px;margin:8px 0;border-radius:4px;background:var(--b3-border-color);overflow:hidden}
.task-meter i{display:block;height:100%;background:linear-gradient(90deg,var(--jc-main),var(--jc-second));border-radius:4px}
</style>
