<template>
 <div class="jc-display" :style="colors(draft.palette)">
  <h3>日历配色</h3>
  <div class="swatches">
   <button v-for="p in palettes" :key="p.id" type="button" :aria-pressed="p.id===draft.palette" @click="draft.palette=p.id" :style="colors(p.id)">
    <i></i>{{p.label}}<b v-if="p.id===draft.palette">✓</b>
   </button>
  </div>
  <label>轻手帐卡片跟随配色<input v-model="draft.tint" class="b3-switch" type="checkbox"/></label>
  <small>只改变带轻手帐标记的卡片显示，不修改日记内容。</small>
  <div class="toggles">
   <label>农历<input class="b3-switch" type="checkbox" v-model="draft.lunar"/></label>
   <label>二十四节气<input class="b3-switch" type="checkbox" v-model="draft.terms"/></label>
   <label>节日及休班<input class="b3-switch" type="checkbox" v-model="draft.holidays"/></label>
  </div>
  <small>「休」为放假，「班」为补班。中国大陆放假调休数据覆盖 2025 至 2027 年。其他年份仅显示节日与节气。</small>
  <h3>倒计时 <button type="button" class="add" @click="add">＋ 添加日期</button></h3>
  <div class="builtins">
   <label><input type="checkbox" v-model="draft.newYear"/>元旦</label>
   <button v-if="draft.newYear" class="pin" :aria-pressed="draft.pinYear" @click="draft.pinYear=!draft.pinYear">{{draft.pinYear?'★ 已置顶':'☆ 置顶'}}</button>
   <label><input type="checkbox" v-model="draft.spring"/>春节</label>
   <button v-if="draft.spring" class="pin" :aria-pressed="draft.pinSpring" @click="draft.pinSpring=!draft.pinSpring">{{draft.pinSpring?'★ 已置顶':'☆ 置顶'}}</button>
  </div>
  <label>按列表顺序排列自定义日期<input class="b3-switch" type="checkbox" v-model="draft.manualOrder"/></label>
  <small>置顶项优先。{{draft.manualOrder?'同组内按列表顺序，内置节日在自定义日期之后。':'同组内按日期从近到远排列。'}}输入公历日期。生日可按每年公历或对应农历重复。一次性事项过期后自动从侧栏隐藏。</small>
  <div v-for="(event,i) in draft.events" :key="i" class="editor">
   <div class="fields">
    <input class="b3-text-field ename" v-model="event.name" aria-label="倒计时名称" maxlength="32" placeholder="生日、项目交付…"/>
    <input class="b3-text-field edate" type="date" v-model="event.date" aria-label="目标公历日期" min="1901-01-01" max="2100-12-31"/>
    <select v-model="event.repeat" class="b3-select" aria-label="重复方式"><option value="once">仅一次</option><option value="yearly">每年公历</option><option value="lunar">每年农历</option></select>
    <button type="button" class="remove" aria-label="移除倒计时" @click="draft.events.splice(i,1)">移除</button>
   </div>
   <div class="order">
    <button class="pin" :aria-pressed="!!event.pinned" @click="event.pinned=!event.pinned">{{event.pinned?'★ 已置顶':'☆ 置顶'}}</button>
    <select class="b3-select" aria-label="标记颜色" v-model="event.color"><option :value="undefined">跟随主题</option><option v-for="p in palettes" :key="p.id" :value="p.id">{{p.label}}</option></select>
    <button :disabled="!i" @click="move(i,-1)">↑ 上移</button>
    <button :disabled="i+1===draft.events.length" @click="move(i,1)">↓ 下移</button>
   </div>
   <small>{{hint(event)}}</small>
  </div>
  <div class="sample" v-if="rows.length">
   <div v-for="r in rows" :key="r.date+r.name"><b><i v-if="r.color" :style="{background:r.color}"></i>{{r.pinned?'★ ':''}}{{r.name}}</b><small>{{r.date}}</small><strong>{{eventLabel(r)}}</strong></div>
  </div>
  <small v-if="draft.events.some(e=>e.repeat!=='once')">严格按原月日计算。闰月仅匹配同名闰月，遇到没有该日的年份会自动跳过。</small>
  <small>倒计时按插件的跨日时间更新。设置适用于所有笔记本，日记页内原有的元旦倒计时保持不变。</small>
 </div>
</template>
<script setup lang="ts">
import {computed,nextTick} from 'vue';
import {draft} from '../journal';
import {colors,palettes,lunarDate,upcoming,nextDate,eventLabel,type EventDate} from '../almanac';
import {getEffectiveNow} from '../utils/dayRollover';
const today=getEffectiveNow().format('YYYY-MM-DD');
const rows=computed(()=>upcoming(draft,today));
function move(i:number,step:number){
 const [item]=draft.events.splice(i,1);
 draft.events.splice(i+step,0,item);
 draft.manualOrder=true;
}
async function add(){
 draft.events.push({name:'',date:today,repeat:'once'});
 await nextTick();
 const fields=document.querySelectorAll<HTMLInputElement>('.jc-setting-dialog .ename');
 fields[fields.length-1]?.focus();
}
function hint(event:EventDate){
 if(!event.date||event.date<'1901-01-01'||event.date>'2100-12-31')return '请选择 1901 至 2100 年的公历日期';
 const lunar=lunarDate(event.date);
 const prefix=event.repeat==='lunar'&&lunar?'农历'+lunar.month+lunar.day+' · ':'';
 const next=nextDate(event,today);
 return prefix+(next?'下次显示 '+next:event.repeat==='once'?'已过期，侧栏不显示':'在支持的范围内没有下一次日期');
}
</script>
<style scoped>
.jc-display{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;color:var(--b3-theme-on-background);font-size:14px;padding:4px 0 14px;--ink:color-mix(in srgb,var(--jc-main) 74%,var(--b3-theme-on-background));--wash:color-mix(in srgb,var(--jc-main) 10%,transparent)}
label,h3,.fields,.toggles,.builtins,.sample>div{display:flex;gap:9px;align-items:center;justify-content:space-between;flex-wrap:wrap}
h3{margin:4px 0;font-size:16px}
small{font-size:12px;line-height:1.55;color:var(--b3-theme-on-surface)}
button{font:inherit;cursor:pointer;color:inherit;background:transparent;border:0}
.swatches{display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:8px}
.swatches button{border:1px solid var(--b3-border-color);border-radius:10px;display:flex;align-items:center;justify-content:center;gap:6px;padding:11px 1px;font-size:13px}
.swatches i{background:linear-gradient(135deg,var(--jc-main),var(--jc-second));width:16px;height:16px;border-radius:50%}
.swatches button[aria-pressed=true]{border-color:var(--jc-main);color:var(--ink);background:var(--wash);font-weight:600}
.toggles{border-top:1px solid var(--b3-border-color);padding-top:13px}
.toggles label{flex-wrap:nowrap}
.builtins{justify-content:flex-start;gap:22px}
.builtins input{accent-color:var(--jc-main);margin:0}
.add{color:var(--ink);background:var(--wash);padding:6px 10px;font-size:13px;border-radius:7px}
.editor{border:1px solid var(--b3-border-color);border-radius:10px;padding:10px}
.fields{gap:6px;margin-bottom:6px}
.fields input,.fields select{min-width:0;max-width:100%;font-size:13px;box-sizing:border-box}
.ename{flex:2 1 130px}.edate{flex:1 1 136px}
.remove{font-size:12px;color:var(--b3-theme-on-surface)}
.remove:hover{color:var(--b3-theme-error)}
.sample{border-radius:12px;padding:6px 13px;background:linear-gradient(110deg,var(--wash),color-mix(in srgb,var(--jc-second) 8%,transparent))}
.sample>div{padding:6px 0;font-size:13px}.sample b{overflow-wrap:anywhere}.sample strong{margin-left:auto;color:var(--ink)}
.builtins,.order{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.order{margin:8px 0;font-size:12px}
.order select{font-size:12px}
.pin{background:var(--wash);color:var(--ink);border-radius:6px;padding:4px 7px;font-size:12px}
.pin[aria-pressed=true]{font-weight:700}
.order button:disabled{opacity:.4}
.sample i{display:inline-block;border-radius:50%;width:8px;height:8px;margin-right:6px}
</style>
