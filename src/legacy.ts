import {getFileText} from './api/api';
import * as state from './hooks/useSiYuan';

const keys=['position','weekStart','weekNumRule','showWeekNum','weeklyEnabled','autoCreateWeekly',
 'weeklyPath','weeklyTemplatePath','monthlyEnabled','monthlyPath','monthlyTemplatePath',
 'yearlyEnabled','yearlyPath','yearlyTemplatePath','dayRolloverHour','dayRolloverMinute','confirmCreateDailyNote'] as const;

export function legacyValues(raw:any){
 const settings:Record<string,any>={};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('配置格式无效');
 for(const key of keys){
  const v=raw[key];
  if(v===undefined)continue;
  const valid=key==='position'?['top-left','top-right','dock'].includes(v):
    key==='weekStart'?[0,1].includes(v):key==='weekNumRule'?['calendar','iso'].includes(v):
    key==='dayRolloverHour'||key==='dayRolloverMinute'?Number.isInteger(v)&&v>=0&&v<(key==='dayRolloverHour'?24:60):
    key.endsWith('Path')?typeof v==='string'&&v.length<2048&&!/[\r\n\0]/.test(v):typeof v==='boolean';
  if(!valid)throw Error('旧配置有不支持的选项，未导入');
  settings[key]=v;
 }
 for(const kind of ['weekly','monthly','yearly']){
  if(settings[kind+'Enabled']&&!settings[kind+'Path']?.trim())throw Error('旧版周期路径缺失，请手动设置');
 }
 if(!Object.keys(settings).length)throw Error('未找到可导入的选项');
 return settings;
}
export async function importCalendar(cancelled:()=>boolean){
 const base='/data/storage/petal/siyuan-plugin-calendar/arco-calendar-entry';
 const raw=await getFileText(base)||await getFileText(base+'.json');
 if(!raw)throw Error('找不到原版日历配置。请保留原插件及数据，或手动填写。');
 let data;
 try{data=legacyValues(JSON.parse(raw))}catch{throw Error('旧配置格式或路径不完整，未导入。')}
 if(cancelled())return 0;
 for(const key of keys)if(key in data)state[key].value=data[key];
 state.autoCreateWeeklyForced.value=false;
 return Object.keys(data).length;
}
