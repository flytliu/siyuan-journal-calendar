<template>
  <div class="siyuan-calendar" @keydown.esc="showMonthPicker=false;showYearPicker=false">
    <!-- 确认对话框 -->
    <ConfirmDialog ref="confirmDialogRef" />
    <HoverNote ref="peek" :events="dates"/>

    <!-- 导航栏 -->
    <div class="calendar-nav">
      <div class="nav-center">
        <button @click="prevMonth" class="nav-btn" :title="locale.datePicker.previous">‹</button>
        <div class="month-title" ref="monthPickerRef">
          <span class="month-title-part year-part" @click.stop="toggleYearPicker">
            {{ displayedMonth.format('YYYY') }}
            <div v-if="showYearPicker" class="picker-dropdown year-dropdown">
              <div class="year-grid">
                <div class="year-item year-nav" @click.stop="yearGridPrev">«</div>
                <div v-for="y in yearGridYears" :key="y" class="year-item" :class="{ 'current-year': y === displayedMonth.year() }" @click.stop="selectYear(y)">{{ y }}</div>
                <div class="year-item year-nav" @click.stop="yearGridNext">»</div>
              </div>
            </div>
          </span>
          <span class="month-title-sep">-</span>
          <span class="month-title-part month-part" @click.stop="toggleMonthPicker">
            {{ displayedMonth.format('MM') }}
            <div v-if="showMonthPicker" class="picker-dropdown month-dropdown">
              <div class="month-grid">
                <div v-for="(m, idx) in months" :key="m" class="month-item" @click.stop="selectMonth(idx)">{{ m }}</div>
              </div>
            </div>
          </span>
        </div>
        <button @click="nextMonth" class="nav-btn" :title="locale.datePicker.next">›</button>
      </div>
      <div class="nav-right">
        <button @click="clickToday" class="today-btn">{{ todayLabel }}</button>
        <button @click="refreshExistDates" class="refresh-btn" :title="refreshTitle">↻</button>
      </div>
    </div>

    <!-- 日历表格 -->
    <table class="calendar-table" :class="{expanded:preferences.lunar||preferences.terms||preferences.holidays}">
      <thead>
        <tr>
          <th v-if="showWeekNum" class="week-header">{{ isChineseLocale ? '周' : 'W' }}</th>
          <th v-for="(dayName, index) in dayNames"
              :key="dayName"
              :class="{ 'weekend-header': isWeekendColumn(index) }">
            {{ dayName }}
          </th>
        </tr>
      </thead>

      <!-- 表体 - 按周组织 -->
      <tbody>
        <tr v-for="week in monthWeeks" :key="`week-${week.weekNum}`" class="week-row">
          <!-- 周号列 -->
          <td v-if="showWeekNum" class="week-cell">
            <div class="week-content">
              <template v-if="weeklyEnabled">
                <button class="week-num-btn" @click.stop="openWeeklyNote(week)">{{ week.weekNum }}</button>
              </template>
              <template v-else>
                <div class="week-num">{{ week.weekNum }}</div>
              </template>
              <div class="week-marker" v-if="existWeeklyNotesMap.has(getWeekKey(week))">•</div>
              <div class="week-marker week-marker-empty" v-else></div>
            </div>
          </td>

          <!-- 日期单元格 -->
          <td v-for="date in week.days"
              :key="date.format('YYYY-MM-DD')"
              :class="getDayClasses(date)"
              class="day-cell">
            <div class="day-content" role="button" tabindex="0" :data-date="date.format('YYYY-MM-DD')"
                 :aria-label="date.format('YYYY-MM-DD')+' '+meta(date).details.join(' ')+dayStatus(date)" @pointerenter="hover($event,date)" @pointerleave="peek?.hide()" @pointerdown="peek?.hide()"
                 @keydown.enter.stop.prevent="openDailyNote(date)" @keydown.space.stop.prevent="openDailyNote(date)"
                 @contextmenu.stop.prevent="actions($event,date)" @click.stop="openDailyNote(date)">
              <!-- 日期数字 -->
              <span class="day-number">{{date.date()}}</span>
              <span v-if="meta(date).mark" class="jc-flag" :class="{shift:meta(date).mark==='班'}">{{meta(date).mark}}</span>
              <span v-if="preferences.lunar||preferences.terms||preferences.holidays" class="jc-lunar" :class="{festival:meta(date).festive,term:meta(date).jie&&!meta(date).festive,long:meta(date).short.length>2}">{{meta(date).short}}</span>

              <!-- 存在标记 -->
              <div class="day-marker" v-if="existDailyNotesMap.has(date.format('YYYY-MM-DD'))">•</div>
              <div class="day-marker day-marker-empty" v-else></div>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
    <div class="jc-events" :class="{'jc-open':expandedEvents}" v-if="dates.length">
      <button class="event-compact" @click="expandedEvents=!expandedEvents" :aria-expanded="expandedEvents">
       <span v-if="expandedEvents">倒计时 · {{dates.length}} 项</span><template v-else><i v-if="dates[0].color" :style="{background:dates[0].color}"></i><span>{{dates[0].pinned?'★ ':''}}{{dates[0].name}}</span><b>{{eventLabel(dates[0])}}</b></template><small>{{expandedEvents?'收起':'全部 '+dates.length+' ›'}}</small>
      </button>
      <button v-for="ev in dates.slice(0,expandedEvents?dates.length:2)" :key="ev.date+ev.name" class="jc-event" :title="ev.date+' · 定位日期'" @click="point(ev.date)">
        <i :style="{background:ev.color}"></i><span>{{ev.pinned?'★ ':''}}{{ev.name}}</span><small>{{ev.date.slice(5).replace('-','/')}}</small><b>{{eventLabel(ev)}}</b>
      </button>
      <div class="event-actions">
       <button class="jc-more" v-if="dates.length>2" @click="expandedEvents=!expandedEvents">{{expandedEvents?'收起':'展开全部 '+dates.length+' 项'}}</button>
       <button @click="settings('display')">管理倒计时</button>
      </div>
    </div>
    <div class="jc-summary">
      <span><i></i>已记录 {{written.size}}</span>
      <span><i class="pending"></i>待填写 {{Math.max(0,existDailyNotesMap.size-written.size)}}</span>
      <span class="jc-total">{{displayedMonth.format('M')}} 月</span>
    </div>
    <p v-if="conflict.size&&!indexError" class="jc-error">重复日记 · {{[...conflict].map(k=>k.slice(5)).join('、')}}，请核对文档树。</p>
    <p v-if="indexError"  class="jc-error">暂未获取记录状态，请刷新。</p>
    <div class="jc-progress" aria-hidden="true"><div :style="{width:100*written.size/displayedMonth.daysInMonth()+'%'}"></div></div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, toRefs, onMounted, onBeforeUnmount } from 'vue';
import dayjs from 'dayjs';
import {review} from '../desk';
import {Menu,showMessage} from 'siyuan';
import {calendarDay,upcoming,eventLabel} from '../almanac';
import {dailyInfo,entries,writable,settings,recordsChanged,preferences} from '../journal';
import * as api from '@/api/api';
import { openDoc } from '@/api/daily-note';
import { useLocale, formatMsg } from '@/hooks/useLocale';
import { eventBus, weekStart, showWeekNum, weeklyEnabled, effectiveWeekRule, i18n, dayRolloverHour, dayRolloverMinute } from '@/hooks/useSiYuan';
import { CusNotebook } from '@/utils/notebook';
import { refreshSql } from '@/api/utils';
import { getEffectiveNow } from '@/utils/dayRollover';
import { getCalendarWeekNum, getIsoWeekNum, getWeekIsoKey } from '@/utils/weekNum';
import ConfirmDialog from './ConfirmDialog.vue';

const { locale, localeType } = useLocale();

const props = defineProps<{ notebook: CusNotebook | undefined }>();
const { notebook } = toRefs(props);

import HoverNote from './HoverNote.vue';
import {entry} from '../entry';
const peek=ref<InstanceType<typeof HoverNote>>();
const conflict=ref(new Set<string>());
const clock=ref(getEffectiveNow().format('YYYY-MM-DD'));
let rollover:ReturnType<typeof setInterval>;
function refreshClock(){
 const now=getEffectiveNow(),last=clock.value;
 clock.value=now.format('YYYY-MM-DD');
 if(last===clock.value)return;
 if(displayedMonth.value.isSame(dayjs(last),'month')&&!now.isSame(displayedMonth.value,'month')){
  displayedMonth.value=now;void changeMonth(now.toDate())
 }else void getExistDate(thisPanelDate.value)
}
function hover(e:PointerEvent,d:dayjs.Dayjs){
 const key=d.format('YYYY-MM-DD');
 if(busy.value||!notebook.value||!d.isSame(displayedMonth.value,'month')||indexError.value)return;
 peek.value?.show(e,key,existDailyNotesMap.value.get(key),conflict.value.has(key));
}
watch([dayRolloverHour,dayRolloverMinute],refreshClock);
watch(recordsChanged,()=>{peek.value?.hide();scheduleRefreshAfterMutation()});
const expandedEvents=ref(false);
const dates=computed(()=>upcoming(preferences,clock.value));
function actions(e:MouseEvent,d:dayjs.Dayjs){
 peek.value?.hide();
 const book=notebook.value;
 if(!book||busy.value)return;
 const key=d.format('YYYY-MM-DD');
 const menu=new Menu('jc-day-actions');
 const add=(label:string,fn:()=>unknown)=>menu.addItem({label,click:()=>{void Promise.resolve().then(fn).catch(err=>showMessage(err.message||'操作失败',4000,'error'))}});
 add('打开或新建日记',()=>openDailyNote(d));
 if(key<=getEffectiveNow().format('YYYY-MM-DD'))add('快速补记 · '+d.format('M 月 D 日'),()=>entry(book,key,true));
 add('查看当日随记',()=>review(book,'时间轴',key,'日'));
 menu.addSeparator();
 add('查看待办',()=>review(book,'待办',key,'7天'));
 add('预览本周周报',()=>review(book,'复盘',key,'周'));
 add('预览本月月报',()=>review(book,'复盘',key,'月'));
 menu.open({x:e.clientX,y:e.clientY});
}
function point(key:string){
 const target=dayjs(key);
 selectedDate.value=key;
 displayedMonth.value=target;
 void changeMonth(target.toDate());
}
const confirmDialogRef = ref();

// ===== 状态 =====
// Initial view follows day-rollover so pre-rollover hours still land on the previous day.
const displayedMonth = ref(getEffectiveNow());
const thisPanelDate = ref(getEffectiveNow().toDate());

// 年月选择器状态
const monthPickerRef = ref<HTMLElement | null>(null);
const showYearPicker = ref(false);
const showMonthPicker = ref(false);

const years = computed(() => {
  const cur = displayedMonth.value.year();
  const list: number[] = [];
  for (let y = cur - 10; y <= cur + 10; y++) list.push(y);
  return list;
});

const months = computed(() => {
  // 显示 01..12
  const arr: string[] = [];
  for (let i = 1; i <= 12; i++) arr.push(i.toString().padStart(2, '0'));
  return arr;
});

const isChineseLocale = computed(() => {
  const lang = String(localeType.value || '').replace('-', '_').toLowerCase();
  return lang.startsWith('zh');
});

// 年份网格（3x3 中间为当前年，首尾为翻页按钮）
const yearGridCenter = ref(displayedMonth.value.year());

watch(showYearPicker, (v) => {
  if (v) {
    yearGridCenter.value = displayedMonth.value.year();
  }
});

const yearGridYears = computed(() => {
  const center = yearGridCenter.value;
  const arr: number[] = [];
  for (let offset = -3; offset <= 3; offset++) {
    arr.push(center + offset);
  }
  return arr;
});

function yearGridPrev() {
  // 翻到更早的一页（向前 7 年）
  yearGridCenter.value -= 7;
}

function yearGridNext() {
  // 翻到更晚的一页（向后 7 年）
  yearGridCenter.value += 7;
}

function toggleYearPicker() {
  showYearPicker.value = !showYearPicker.value;
  if (showYearPicker.value) showMonthPicker.value = false;
}

function toggleMonthPicker() {
  showMonthPicker.value = !showMonthPicker.value;
  if (showMonthPicker.value) showYearPicker.value = false;
}

function selectYear(y: number) {
  displayedMonth.value = displayedMonth.value.year(y);
  showYearPicker.value = false;
  changeMonth(displayedMonth.value.toDate());
}

function selectMonth(idx: number) {
  // idx is 0-based month index
  displayedMonth.value = displayedMonth.value.month(idx);
  showMonthPicker.value = false;
  changeMonth(displayedMonth.value.toDate());
}

function onDocumentClick(e: MouseEvent) {
  const target = e.target as Node;
  if (!monthPickerRef.value) return;
  if (!monthPickerRef.value.contains(target)) {
    showYearPicker.value = false;
    showMonthPicker.value = false;
  }
}

// Local editor changes do not always echo back over ws-main.
let editTimer: ReturnType<typeof setTimeout> | undefined;
function scheduleBodyCheck() {
  clearTimeout(editTimer);
  editTimer = setTimeout(async () => {
    await refreshSql().catch(() => {});
    await getExistDate(thisPanelDate.value);
  }, 1250);
}
function editorChanged(event: Event) {
  const target = event.target;
  if (!notebook.value || !existDailyNotesMap.value.size || !(target instanceof Element)) return;
  const area = target.closest('.protyle-wysiwyg');
  if (!area) return;
  const id = area.closest('.protyle')?.querySelector('.protyle-title')?.getAttribute('data-node-id');
  if (id && ![...existDailyNotesMap.value.values()].includes(id)) return;
  scheduleBodyCheck();
}
onMounted(() => {
  rollover=setInterval(refreshClock,15000);
  window.addEventListener('focus',refreshClock);
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('input', editorChanged, true);
});
onBeforeUnmount(() => {
  clearInterval(rollover);
  window.removeEventListener('focus',refreshClock);
  document.removeEventListener('click', onDocumentClick);
  document.removeEventListener('input', editorChanged, true);
  clearTimeout(editTimer);
  dailyFetchToken++;
  clearRefreshRetryTimers();
  mainEventBus?.off('ws-main', wsMainHandler);
});

// 已存在日记的日期
const existDailyNotesMap = ref(new Map<string, string>());
// 已存在周记映射（key: weekKey -> docId）
const existWeeklyNotesMap = ref(new Map<string, string>());
let weeklyFetchToken = 0;
let dailyFetchToken = 0;
// 防止重复点击导致二次打开/创建
const busy=ref(false),written=ref(new Set<string>()),indexError=ref(false);
function dayStatus(date:dayjs.Dayjs){
 const k=date.format('YYYY-MM-DD');
 if(conflict.value.has(k))return ' 重复日记';
 return written.value.has(k)?' 已记录':existDailyNotesMap.value.has(k)?' 待填写':' 打开或新建日记'
}
// Prevent concurrent weekly-note creation from repeated clicks or overlapping flows.
const processingWeeks = new Set<string>();
// 选中的日期
const selectedDate = ref<string | null>(null);
/**
 * Doc ids recently removed via ws removeDoc.
 * SiYuan indexes SQL asynchronously after removeDoc is pushed, so a follow-up
 * query can still return deleted docs for a short window. We filter them out
 * until the tombstone expires.
 */
const recentlyRemovedDocIds = new Map<string, number>();
const REMOVED_DOC_TTL_MS = 20_000;
let refreshRetryTimers: ReturnType<typeof setTimeout>[] = [];

function markDocsRemoved(ids: string[]) {
  const expireAt = Date.now() + REMOVED_DOC_TTL_MS;
  const now = Date.now();
  for (const [id, exp] of recentlyRemovedDocIds) {
    if (exp <= now) recentlyRemovedDocIds.delete(id);
  }
  for (const id of ids) {
    if (id) recentlyRemovedDocIds.set(String(id), expireAt);
  }
}

function isRecentlyRemoved(id: string): boolean {
  const exp = recentlyRemovedDocIds.get(id);
  if (exp == null) return false;
  if (exp <= Date.now()) {
    recentlyRemovedDocIds.delete(id);
    return false;
  }
  return true;
}

/** Drop map entries whose doc id was deleted (forces Vue update via reassignment). */
function removeDocsFromMaps(ids: string[]) {
  if (!ids.length) return;
  const idSet = new Set(ids.map(String));

  let dailyChanged = false;
  const nextDaily = new Map(existDailyNotesMap.value);
  for (const [dateStr, docId] of nextDaily) {
    if (idSet.has(String(docId))) {
      nextDaily.delete(dateStr);
      dailyChanged = true;
    }
  }
  if (dailyChanged) {
    existDailyNotesMap.value = nextDaily;
  }

  let weeklyChanged = false;
  const nextWeekly = new Map(existWeeklyNotesMap.value);
  for (const [key, docId] of nextWeekly) {
    if (idSet.has(String(docId))) {
      nextWeekly.delete(key);
      weeklyChanged = true;
    }
  }
  if (weeklyChanged) {
    existWeeklyNotesMap.value = nextWeekly;
  }
}

function extractRemoveDocIds(detail: any): string[] {
  const data = detail?.data ?? detail;
  const raw = data?.ids ?? data?.id ?? detail?.ids;
  if (Array.isArray(raw)) {
    return raw.map(String).filter(Boolean);
  }
  if (raw != null && raw !== '') {
    return [String(raw)];
  }
  return [];
}

function clearRefreshRetryTimers() {
  for (const t of refreshRetryTimers) clearTimeout(t);
  refreshRetryTimers = [];
}

/** Refresh after mutation; retry because SQL index lags behind removeDoc push. */
function scheduleRefreshAfterMutation() {
  clearRefreshRetryTimers();
  const delays = [0, 400, 1200];
  for (const delay of delays) {
    const timer = setTimeout(() => {
      refreshExistDatesSilent();
    }, delay);
    refreshRetryTimers.push(timer);
  }
}

async function refreshExistDatesSilent() {
  try {
    await refreshSql();
  } catch (e) {
    // ignore
  }
  await getExistDate(thisPanelDate.value);
  await loadExistWeeklyNotes();
}

function getWeekKey(week: { weekNum: number; days: dayjs.Dayjs[] }): string {
  const startDate = week.days[0];
  return `${startDate.format('YYYY-MM-DD')}#${week.weekNum}`;
}

async function loadExistWeeklyNotes() {
  const token = ++weeklyFetchToken;
  existWeeklyNotesMap.value.clear();

  if (!notebook.value) return;
  const nb: any = notebook.value as any;
  if (typeof nb.getExistWeeklyNotesByKeys !== 'function') return;

  // Collect all week keys for the current month's rows.
  const weekKeys = monthWeeks.value.map(week => {
    const repDay = week.days[Math.floor(week.days.length / 2)];
    return getWeekIsoKey(repDay, Number(weekStart.value));
  });

  try {
    const attrMap = await nb.getExistWeeklyNotesByKeys(weekKeys);
    // Prevent stale results from overwriting newer state.
    if (token !== weeklyFetchToken) return;

    // Map weekKey back to the display key used by the calendar (startDate#weekNum).
    for (const week of monthWeeks.value) {
      const repDay = week.days[Math.floor(week.days.length / 2)];
      const weekKey = getWeekIsoKey(repDay, Number(weekStart.value));
      const docId = attrMap.get(weekKey);
      if (docId) {
        existWeeklyNotesMap.value.set(getWeekKey(week), docId);
      }
    }
  } catch (e) {
    console.error('[calendar] loadExistWeeklyNotes error', e);
  }
}

// ===== 计算属性 =====

/**
 * 获取当月的周列表
 */
const monthWeeks = computed(() => {
  const month = displayedMonth.value;
  const firstDay = month.clone().startOf('month');
  const lastDay = month.clone().endOf('month');

  // 根据 weekStart 设置确定周的开始日期 (0=Sunday, 1=Monday, etc)
  const startDay = Number(weekStart.value || 0);
  
  // 计算第一天是周几，然后回退到周开始
  let currentDate = firstDay.clone();
  const firstDayOfWeek = currentDate.day(); // 0-6 (Sunday-Saturday)
  
  // 计算需要回退的天数
  let daysToSubtract = (firstDayOfWeek - startDay + 7) % 7;
  currentDate = currentDate.subtract(daysToSubtract, 'day');

  // 生成所有周
  const weeks: Array<{ weekNum: number; days: any[] }> = [];
  const lastDayValue = lastDay.valueOf();

  // 持续添加周，直到超过当月最后一天
  while (currentDate.valueOf() <= lastDayValue) {
    const weekDays = [];

    for (let i = 0; i < 7; i++) {
      weekDays.push(currentDate.clone());
      currentDate = currentDate.add(1, 'day');
    }

    // Week number under the active rule. ISO requires Monday-start weeks, so it
    // only applies when weekStart is Monday; otherwise the calendar week is used.
    const rowWeekNum =
      effectiveWeekRule.value === 'iso'
        ? getIsoWeekNum(weekDays[6]).week
        : getCalendarWeekNum(weekDays[6], startDay);

    weeks.push({
      weekNum: rowWeekNum,
      days: weekDays
    });

    // 防止无限循环（最多10周）
    if (weeks.length > 10) break;
  }

  return weeks;
});

/**
 * 日期列标题（星期一到星期日等）
 */
const dayNames = computed(() => {
  const startDay = Number(weekStart.value || 0);
  // 中文短名（0=Sun .. 6=Sat）
  const chineseDays = ['日', '一', '二', '三', '四', '五', '六'];
  const dayNameArray = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  
  const result: string[] = [];
  for (let i = 0; i < 7; i++) {
    const index = (startDay + i) % 7;
    if (isChineseLocale.value) {
      result.push(chineseDays[index]);
    } else {
      result.push(dayNameArray[index].toUpperCase());
    }
  }
  
  return result;
});

const annotation=computed(()=>{
 const rows=new Map<string,ReturnType<typeof calendarDay>>();
 for(const week of monthWeeks.value)for(const date of week.days){
  const key=date.format('YYYY-MM-DD');
  rows.set(key,calendarDay(key,preferences));
 }
 return rows;
});
function meta(date:dayjs.Dayjs){return annotation.value.get(date.format('YYYY-MM-DD'))!}
const todayLabel = computed(() => {
  if (isChineseLocale.value) return '今天';
  if (localeType && typeof localeType.value === 'string' && localeType.value.startsWith('en')) return 'TODAY';
  return (locale && locale.value && locale.value.datePicker && locale.value.datePicker.today) || 'Today';
});

const refreshTitle = computed(() => {
  if (isChineseLocale.value) return '刷新';
  return 'Refresh';
});

async function refreshExistDates() {
  // show a brief notification while refreshing
  try {
    await api.pushMsg(formatMsg('refreshing'));
  } catch (e) {
    // ignore pushMsg errors
  }

  // Manual refresh also re-queries with tombstone filtering.
  await refreshExistDatesSilent();
}

// ===== 方法 =====

function prevMonth() {
  displayedMonth.value = displayedMonth.value.subtract(1, 'month');
  changeMonth(displayedMonth.value.toDate());
}

function nextMonth() {
  displayedMonth.value = displayedMonth.value.add(1, 'month');
  changeMonth(displayedMonth.value.toDate());
}

async function clickToday() {
  const effectiveToday = getEffectiveNow();
  displayedMonth.value = effectiveToday;
  // Wait for the target month's note map before checking whether today's note exists.
  // Without this, switching from another month races openDailyNote against getExistDate.
  await changeMonth(effectiveToday.toDate());
  await openDailyNote(effectiveToday.toDate());
}

/**
 * 获取日期的 CSS 类
 */
function getDayClasses(date: any) {
  const dateStr = date.format('YYYY-MM-DD');
  const isOtherMonth = !date.isSame(displayedMonth.value, 'month');
  // "Today" follows day-rollover hour so pre-rollover hours still highlight yesterday.
  const isToday = dateStr===clock.value;
  const isWeekend = [0, 6].includes(date.day());
  const hasNote = existDailyNotesMap.value.has(dateStr);
  const isSelected = selectedDate.value === dateStr && !isOtherMonth;

  return {
    'other-month': isOtherMonth,
    'today': isToday,
    'weekend': isWeekend,
    'has-note': hasNote,
    'written': written.value.has(dateStr),
    'jc-conflict':conflict.value.has(dateStr),
    'selected': isSelected
  };
}

/**
 * 判断列是否是周末（周六/周日）
 */
function isWeekendColumn(index: number): boolean {
  const startDay = Number(weekStart.value || 0);
  const dayOfWeek = (startDay + index) % 7;
  return dayOfWeek === 0 || dayOfWeek === 6; // 0=Sunday, 6=Saturday
}

/**
 * 打开或创建日报
 */
async function openDailyNote(date:Date|dayjs.Dayjs){
 const d=dayjs(date),key=d.format('YYYY-MM-DD'),book=notebook.value;
 if(!book){settings();return}
 if(busy.value)return;
 busy.value=true;
 try{
  if(!d.isSame(displayedMonth.value,'month')){
   displayedMonth.value=d;
   await changeMonth(d.toDate());
  }
  selectedDate.value=key;
  const found=await dailyInfo(book.id,key);
  if(notebook.value!==book)return;
  if(found.existed){openDoc(found.id);return}
  writable();
  if(!book.dailyNoteTemplatePath){
   const ok=await confirmDialogRef.value.showConfirm('当前笔记本没有日记模板。请先保存内置轻手帐或选择已有模板。',{title:'启用日记模板',confirmText:'打开设置'});
   if(ok)settings();
   return
  }
  const id=await entry(book,key);
  if(!id||notebook.value!==book)return;
  if(d.isSame(displayedMonth.value,'month'))existDailyNotesMap.value.set(key,id);
  openDoc(id);
 }catch(e:any){showMessage(e.message||'未能打开日记，请刷新后再试。',5500,'error')}
 finally{busy.value=false}
}

/**
 * 打开或创建周报（如果支持）
 *
 * Always go through createWeeklyNote (not getExist + open):
 * when weekly path overlaps a daily ancestor, creating a daily note may
 * auto-create an empty weekly shell without the weekly template. createWeeklyNote
 * backfills the template only when the doc is still empty.
 */
async function openWeeklyNote(week: { weekNum: number; days: dayjs.Dayjs[] }) {
  const repDay = week.days[Math.floor(week.days.length / 2)];
  if (!notebook.value) {
    await api.pushErrMsg(formatMsg('notNoteBook'));
    return;
  }

  const nb: any = notebook.value as any;
  const weekKey = getWeekKey(week);
  if (processingWeeks.has(weekKey)) {
    return;
  }
  processingWeeks.add(weekKey);

  try {
    writable();
    if (typeof nb.createWeeklyNote !== 'function') {
      await api.pushMsg(formatMsg('weeklyPathNotSet'), 4000);
      return;
    }

    // Yearly/monthly first if enabled (weekly is handled by createWeeklyNote itself).
    // Yearly/monthly notes only; createWeeklyNote below is the single weekly creation call.
    await nb.ensurePeriodNotes(repDay.toDate(), false);

    const existedBefore =
      typeof nb.getExistWeeklyNote === 'function'
        ? Boolean(await nb.getExistWeeklyNote(repDay.toDate()))
        : false;

    const id = await nb.createWeeklyNote(repDay.toDate());
    if (!id) {
      await api.pushErrMsg(formatMsg('failedToCreateWeeklyNote'));
      return;
    }

    existWeeklyNotesMap.value.set(weekKey, id);
    openDoc(id);

    // Only toast "created" when the note did not already exist.
    if (!existedBefore) {
      try {
        await api.pushMsg(formatMsg('createdWeeklyNote'), 2000);
      } catch (e) {
        // ignore notification errors
      }
    }
  } catch (e) {
    console.error('[calendar] openWeeklyNote error', e);
    await api.pushErrMsg(formatMsg('failedToCreateWeeklyNote'));
  } finally {
    processingWeeks.delete(weekKey);
  }
}

/**
 * 更改月份时加载日期数据
 */
async function changeMonth(date: Date) {
  peek.value?.hide();
  thisPanelDate.value = date;
  await getExistDate(date);
  await loadExistWeeklyNotes();
}

/**
 * 获取当月已存在的日报日期
 */
async function getExistDate(date: Date) {
  const token = ++dailyFetchToken;
  if (!notebook.value) {
    existDailyNotesMap.value = new Map();
    return;
  }
  try{
    const rows=await entries(notebook.value.id,dayjs(date).format('YYYYMM'),true);
    if(token!==dailyFetchToken)return;
    const next=new Map<string,string>(),filled=new Set<string>(),dupes=new Set<string>();
    for(const row of rows){
      if(isRecentlyRemoved(row.id))continue;
      if(next.has(row.date))dupes.add(row.date);
      next.set(row.date,row.id);
      if(row.filled)filled.add(row.date);
    }
    conflict.value=dupes;indexError.value=false;
    existDailyNotesMap.value=next;written.value=filled;
  }catch{
    if(token!==dailyFetchToken)return;
    indexError.value=true;existDailyNotesMap.value.clear();written.value.clear();
  }
}

// ===== 侦听器 =====

watch(notebook, notebook => {
  existDailyNotesMap.value.clear();
  existWeeklyNotesMap.value.clear();
  if (notebook) {
    getExistDate(thisPanelDate.value);
    loadExistWeeklyNotes();
  }
});

watch(() => weekStart.value, () => {
  loadExistWeeklyNotes();
});

watch(() => effectiveWeekRule.value, () => {
  loadExistWeeklyNotes();
});

watch(displayedMonth, (newMonth) => {
  thisPanelDate.value = newMonth.toDate();
});

// 监听思源笔记事件，刷新日期列表
const mainEventBus = eventBus.value;
const wsMainHandler = async ({ detail }: CustomEvent<any>) => {
  if (!notebook.value) {
    return;
  }
  const { cmd } = detail || {};
  if(cmd==='transactions' && Array.isArray(detail.data)){
    const visible=new Set(existDailyNotesMap.value.values());
    if(detail.data.some((tx:any)=>tx.doOperations?.some((op:any)=>visible.has(op.rootID)||visible.has(op.id)))){
      scheduleBodyCheck();
    }
  }
  if (cmd === 'removeDoc') {
    // Optimistic UI: removeDoc is pushed before SQL index is updated.
    const ids = extractRemoveDocIds(detail);
    if (ids.length) {
      markDocsRemoved(ids);
      removeDocsFromMaps(ids);
    }
    scheduleRefreshAfterMutation();
    return;
  }
  if (['createdailynote', 'createDoc', 'create'].includes(cmd)) {
    scheduleRefreshAfterMutation();
  }
};
mainEventBus?.on('ws-main', wsMainHandler);

// 初始化
getExistDate(getEffectiveNow().toDate());
loadExistWeeklyNotes();
</script>

<style scoped>
.siyuan-calendar{position:relative;box-sizing:border-box;width:100%;user-select:none}
.calendar-nav,.nav-center,.nav-right,.month-title,.jc-summary,.jc-summary span{display:flex;align-items:center}
.calendar-nav,.jc-summary{justify-content:space-between}
.calendar-nav{position:relative;gap:4px;background:linear-gradient(110deg,var(--jc-wash),var(--jc-soft));padding:7px 5px;border-radius:11px}
.month-title{font-size:16px;font-weight:650;gap:4px;letter-spacing:.02em;font-variant-numeric:tabular-nums}
.month-title-part,.year-item,.month-item{cursor:pointer}
.month-title-sep{opacity:.4}
.calendar-nav button{padding:0;width:27px;height:28px;font-size:21px;line-height:1}
.calendar-nav .today-btn{font-size:12px;width:auto;padding:0 8px;background:var(--b3-theme-background);color:var(--jc-green);font-weight:600}
.picker-dropdown{position:absolute;top:100%;left:0;right:0;z-index:8;background:var(--b3-theme-background);border:1px solid var(--b3-border-color);padding:8px;border-radius:9px;box-shadow:0 6px 18px #0002}
.year-grid,.month-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;text-align:center;font-size:14px}
.month-grid{grid-template-columns:repeat(4,1fr)}
.year-item,.month-item{border-radius:6px;padding:6px}
.year-item:hover,.month-item:hover,.current-year{background:var(--b3-list-hover);color:var(--jc-green)}
.calendar-table{border-collapse:collapse;table-layout:fixed;width:100%;text-align:center;font-variant-numeric:tabular-nums;margin:5px 0 6px;color:inherit}
.calendar-table th{font-size:12px;line-height:31px;color:var(--b3-theme-on-surface);font-weight:500}
.calendar-table td,.calendar-table th{padding:0;border:none;text-align:center}
.calendar-table .weekend-header,.weekend{color:color-mix(in srgb,#f28757 82%,var(--b3-theme-on-background))}
.day-content,.week-content{box-sizing:border-box;display:flex;align-items:center;justify-content:center;height:clamp(34px,13cqw,50px);position:relative;cursor:pointer;border-radius:9px}
.day-number{width:28px;height:27px;line-height:27px;margin-bottom:7px;font-size:14px;border-radius:9px}
.day-content:hover,.selected .day-number{background:var(--jc-wash)}
.day-content:focus-visible{outline:1px solid var(--jc-green)}
.today .day-number{background:var(--jc-main);color:white;font-weight:650}
.day-marker,.week-marker{font-size:0;position:absolute;bottom:1px;width:5px;height:5px;border-radius:50%;background:var(--jc-warm)}
.written .day-marker,.week-marker,.jc-summary i,.jc-progress>div{background:var(--jc-main)}
.jc-conflict .day-marker{background:var(--b3-theme-error);width:8px;height:5px;border-radius:2px}
.day-marker-empty,.week-marker-empty{display:none}
.other-month{opacity:.38}
.week-cell,.week-header{width:10%;color:var(--b3-theme-on-surface);font-size:12px}
.week-num-btn{color:var(--jc-green);padding:0}
.jc-summary{font-size:12px;gap:10px;flex-wrap:wrap;color:var(--b3-theme-on-surface);border-top:1px solid var(--b3-border-color);padding:10px 1px 0}
.jc-summary i{width:7px;height:7px;border-radius:50%;margin-right:5px}
.jc-summary .pending{background:var(--jc-warm)}
.jc-summary .jc-total{margin-left:auto}
.jc-progress{height:4px;border-radius:5px;background:#92a6af25;overflow:hidden;margin-top:8px}
.jc-progress>div{height:100%;border-radius:5px;background:linear-gradient(90deg,var(--jc-main),var(--jc-second))}
.jc-error{font-size:12px;color:var(--b3-theme-error)}
@container (max-width:246px){.calendar-nav button{width:20px}.month-title{font-size:14px}.jc-total{display:none!important}.day-number{font-size:12px;width:23px;height:23px;line-height:23px}.calendar-nav{flex-wrap:wrap}}

.expanded .day-content,.expanded .week-content{height:clamp(41px,16cqw,50px);flex-direction:column;gap:1px;padding-bottom:6px}
.expanded .day-number{height:19px;line-height:19px;min-width:20px;width:auto;padding:0 2px;box-sizing:border-box;font-size:13px;font-weight:550;border-radius:7px;margin:0}
.jc-lunar{display:block;min-height:12px;line-height:12px;font-size:10px;white-space:nowrap;color:color-mix(in srgb,var(--b3-theme-on-background) 64%,transparent)}
.jc-lunar.festival,.jc-flag{color:color-mix(in srgb,#ed5343 80%,var(--b3-theme-on-background));font-weight:600}
.jc-lunar.term{color:var(--jc-green);font-weight:600}
.jc-flag{position:absolute;right:0;top:1px;font-size:9px;line-height:11px}
.jc-flag.shift{color:color-mix(in srgb,#4972b1 80%,var(--b3-theme-on-background))}
.expanded .day-content:hover .day-number,.selected:not(.today) .day-number{color:var(--jc-green)}
.expanded .today .day-content:hover .day-number{color:white}
.jc-events{padding:6px 9px 4px;margin:4px 0 9px;border-radius:11px;background:linear-gradient(109deg,var(--jc-wash),var(--jc-soft))}
.jc-events .jc-event{display:flex;align-items:center;text-align:left;font-size:12px;line-height:24px;width:100%;padding:2px;gap:6px}
.jc-event i{width:6px;height:6px;border-radius:50%;background:var(--jc-main);flex:none}
.jc-event:nth-child(even) i{background:var(--jc-second)}
.jc-event span{white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-weight:550}
.jc-event small{font-size:11px;color:var(--b3-theme-on-surface);font-variant-numeric:tabular-nums}
.jc-event b{font-size:12px;white-space:nowrap;margin-left:auto;color:var(--jc-green)}
.event-actions{display:flex;align-items:center;justify-content:space-between}
.event-actions button{font-size:11px;padding:2px;color:var(--b3-theme-on-surface)}
.event-actions button:last-child{margin-left:auto}
.calendar-nav{z-index:3}
.jc-events .event-compact{display:none}
@container (max-width:265px){
 .jc-flag{top:0;right:0;font-size:9px;line-height:10px}
 .expanded .day-content{height:43px;justify-content:flex-end;padding-bottom:7px}
 .expanded .day-number{font-size:12px;height:17px;line-height:17px;min-width:17px}
 .day-content:has(.jc-flag) .day-number{transform:translateX(-1px)}
 .jc-lunar{letter-spacing:-.4px}
 .jc-lunar.long{font-size:8px}
}
@container (max-width:184px){
 .jc-event small{display:none}
 .jc-lunar{font-size:9px}
 .jc-flag{font-size:8px;line-height:9px}
 .expanded .day-content{height:46px}
 .day-content:has(.jc-flag) .day-number{transform:none}
}
</style>
