import type {EventBus} from 'siyuan';
import {api,creating,dailyInfo,fillIcons,journalRoot,notebookInfo,preferences,preview,validDate,writable} from './journal';

// Only new daily-note events in the explicitly configured notebook are eligible.
export function watchNative(bus:EventBus){
 let stopped=false;
 const timers=new Map<string,ReturnType<typeof setTimeout>>();
 const receive=({detail}:CustomEvent<any>)=>{
  const book=detail?.data?.box?.id;
  if(detail?.cmd!=='createdailynote'||!preferences.book||preferences.book!==book||!preferences.native)return;
  const path=String(detail.data.path||'');
  const id=path.match(/\/(\d{14}-[a-z0-9]{7})\.sy$/)?.[1];
  if(!id||timers.has(id))return;
  const cancelled=()=>stopped||preferences.book!==book||!preferences.native;
  const run=async(attempt=0)=>{
   let writing=false;
   const activeTimer=timers.get(id);
   try{
    if(cancelled())return;
    writable();
    const info=await api('block/getDocInfo',{id,notebook:book});
    const date=info?.name;
    if(!validDate(date)||creating(book,date,id))return;
    const daily=await dailyInfo(book,date);
    if(!daily.existed)throw Error();
    if(daily.id!==id||cancelled())return;
    const opt={...preferences},root=journalRoot(await notebookInfo(book));
    const items=await preview(book,[{id,date,filled:false}],root,opt);
    if(items.some(i=>i.path!==path))return;
    writing=true;
    await fillIcons(items,root,opt,()=>{},cancelled);
   }catch{
    if(!writing&&!cancelled()&&attempt<2){
     timers.set(id,setTimeout(()=>void run(attempt+1),700*(attempt+1)));
     return;
    }
   }finally{
    if(timers.get(id)===activeTimer)timers.delete(id)
   }
  };
  const timer=setTimeout(()=>void run(),200);
  timers.set(id,timer);
 };
 bus.on('ws-main',receive);
 return ()=>{stopped=true;bus.off('ws-main',receive);for(const timer of timers.values())clearTimeout(timer);timers.clear()};
}
