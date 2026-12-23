import {computed} from 'vue';
import {i18n} from './useSiYuan';
export function formatMsg(key:string){const msg=i18n.value.msg;return [msg.begin,msg[key]].filter(Boolean).join(' ')}
export function useLocale(){
 const localeType=computed(()=>String((window.siyuan as any)?.config?.lang||'zh_CN'));
 const locale=computed(()=>({datePicker:{previous:'上个月',next:'下个月',today:'今天'}}));
 return {localeType,locale};
}
