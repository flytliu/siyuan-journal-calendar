<template>
  <section ref="panel" class="jc-panel" :class="{'jc-short':short,'jc-touch':isMobile}"  :style="colors(preferences.palette)" @mousedown.stop @click.stop @wheel.stop>
    <div class="jc-head">
      <select v-model="selected" aria-label="日记笔记本" class="b3-select">
        <option value="" disabled>选择笔记本</option>
        <option v-for="b in books" :key="b.id" :value="b.id">{{b.name}}{{books.filter(x=>x.name===b.name).length>1?' · '+b.id.slice(-5):''}}</option>
      </select>
      <button type="button" class="jc-quick" aria-label="快速随记" title="快速随记" @click="quickEntry()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="M13 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M10 14l1-4 8-8 3 3-8 8-4 1z"/></svg></button>
      <button type="button" class="jc-hub" aria-label="记录与复盘" title="时间轴 · 待办 · 复盘" @click="review(book)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 8h10M7 12h7M7 16h4"/></svg></button>
      <button type="button" class="jc-settings" title="轻记日历设置" aria-label="轻记日历设置" @click="settings()"><svg><use href="#iconSettings"/></svg></button>
    </div>
    <div class="jc-notice" v-if="error">{{ error }} <button @click="init">重试</button></div>
    <button v-else-if="book && !book.dailyNoteTemplatePath" class="jc-notice" @click="settings()">未配置日记模板，点此启用轻手帐 ↗</button>
    <CalendarView :key="selected" :notebook="book"/>
  </section>
</template>
<script lang="ts" setup>
import {ref,shallowRef,computed,watch,onMounted,onBeforeUnmount} from 'vue';
import CalendarView from './components/CalendarView.vue';
import {currentNotebook,eventBus,isMobile} from './hooks/useSiYuan';
import {CusNotebook} from './utils/notebook';
import {lsNotebooks} from './api/api';
import {review} from './desk';
import {quickEntry} from './entry';
import {colors} from './almanac';
import {preferences,settings,revision} from './journal';
const panel=ref<HTMLElement>(),short=ref(false);
let resize:ResizeObserver|undefined;
onMounted(()=>{
 const host=panel.value?.parentElement;
 if(!host||!host.classList.contains('fn__flex-1'))return;
 resize=new ResizeObserver(([r])=>{short.value=r.contentRect.height<485});
 resize.observe(host);
});
onBeforeUnmount(()=>resize?.disconnect());
const selected=ref(''), books=shallowRef<CusNotebook[]>([]), error=ref('');
const book=computed(()=>books.value.find(b=>b.id===selected.value));
watch(book,b=>currentNotebook.value=b);
let serial=0;
async function init(){
  const token=++serial;
  try {
    const rows=(await lsNotebooks())?.notebooks.filter(b=>!b.closed);
    if(!rows)throw Error();
    const data=await Promise.allSettled(rows.map(b=>CusNotebook.build(b)));
    if(token!==serial)return;
    const loaded=data.flatMap(x=>x.status==='fulfilled'?[x.value]:[]);
    books.value=loaded;
    const key=preferences.book||selected.value;
    const work=loaded.filter(b=>b.name==='工作笔记');
    selected.value=loaded.find(b=>b.id===key)?.id||(!key&&work.length===1?work[0].id:!key&&loaded.length===1?loaded[0].id:'');
    error.value=loaded.length?'':'请先打开笔记本';
  }catch{if(token===serial)error.value='读取笔记本失败'}
}
watch(revision,init);
const changed=({detail}:any)=>{if(['createnotebook','mount','unmount','renameNotebook','setNotebookConf'].includes(detail?.cmd))void init()};
eventBus.value?.on('ws-main',changed);
onBeforeUnmount(()=>{serial++;eventBus.value?.off('ws-main',changed)});
void init();
</script>
