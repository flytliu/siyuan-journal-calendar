import {createApp} from 'vue';
import {Dialog,showMessage} from 'siyuan';
import JournalEntry from './components/JournalEntry.vue';
import {currentNotebook} from './hooks/useSiYuan';
import {preferences,settings,writable} from './journal';
import {getEffectiveNow} from './utils/dayRollover';
import {CusNotebook} from './utils/notebook';
import {lsNotebooks} from './api/api';

let dialog:Dialog|undefined;
export function closeEntry(){dialog?.destroy()}
export function entry(book:CusNotebook,date:string,quick=false):Promise<string|undefined>{
 if(dialog)return Promise.resolve(undefined);
 writable();
 return new Promise(resolve=>{
  let result:string|undefined;
  const ui=createApp(JournalEntry,{book,date,quick,close:(id?:string)=>{result=id;dialog?.destroy()}});
  dialog=new Dialog({
    title:quick?'快速随记':'新建日记',
    width:'min(440px,94vw)',
    content:'<div class="jc-entry-mount"></div>',
    destroyCallback:()=>{dialog=undefined;ui.unmount();resolve(result)}
  });
  ui.mount(dialog.element.querySelector('.jc-entry-mount')!);
 });
}
export async function quickEntry(){
 try{
  let book=currentNotebook.value;
  if(!book){
   const books=(await lsNotebooks()).notebooks.filter(b=>!b.closed);
   const candidates=books.filter(b=>preferences.book?b.id===preferences.book:b.name==='工作笔记'||books.length===1);
   if(candidates.length!==1){settings();showMessage('请先选择默认笔记本');return}
   book=await CusNotebook.build(candidates[0]);
  }
  await entry(book,getEffectiveNow().format('YYYY-MM-DD'),true)
 }catch(e:any){showMessage(e.message||'无法打开快速随记',5000,'error')}
}
