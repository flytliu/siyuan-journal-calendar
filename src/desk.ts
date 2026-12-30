import {createApp} from 'vue';
import {Dialog,showMessage} from 'siyuan';
import ReviewDesk from './components/ReviewDesk.vue';
import type {CusNotebook} from './utils/notebook';
import type {Tab,Period} from './review';
import {getEffectiveNow} from './utils/dayRollover';
import {openDoc} from './api/daily-note';
let desk:Dialog|undefined;
export function closeDesk(){desk?.destroy()}
export function review(book?:CusNotebook,tab:Tab='时间轴',anchor=getEffectiveNow().format('YYYY-MM-DD'),unit:Period='月'){
 if(!book){showMessage('请先选择笔记本');return}
 if(desk)return;
 const ui=createApp(ReviewDesk,{book,initial:tab,anchor,unit,go:(id:string)=>{closeDesk();openDoc(id)}});
 desk=new Dialog({title:'轻记日历 · 记录与复盘',width:'min(750px,96vw)',
  content:'<div class="jc-desk-mount"></div>',destroyCallback:()=>{desk=undefined;ui.unmount()}});
 ui.mount(desk.element.querySelector('.jc-desk-mount')!);
}
