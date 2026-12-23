<!--
 * Settings panel with left-right layout (SiYuan native config style).
 * Inspired by frostime/siyuan-dailynote-today.
-->
<template>
  <div class="fn__flex-1 fn__flex config__panel settings-root">
    <!-- Left vertical tab bar -->
    <ul class="b3-tab-bar b3-list b3-list--background settings-tab-bar">
      <li class="b3-list-item" :class="{'b3-list-item--focus':activeTab==='journal'}" @click="activeTab='journal'"><span class="b3-list-item__text">日记与图标</span></li>
      <li class="b3-list-item jc-display-tab" :class="{'b3-list-item--focus':activeTab==='display'}" @click="activeTab='display'"><span class="b3-list-item__text">日历与倒计时</span></li>
      <li
        class="b3-list-item"
        :class="{ 'b3-list-item--focus': activeTab === 'basic' }"
        @click="activeTab = 'basic'"
      >
        <span class="b3-list-item__text">{{ tabText.basic }}</span>
      </li>
      <li
        class="b3-list-item"
        :class="{ 'b3-list-item--focus': activeTab === 'periodic' }"
        @click="activeTab = 'periodic'"
      >
        <span class="b3-list-item__text">{{ tabText.periodic }}</span>
      </li>
      <li
        class="b3-list-item"
        :class="{ 'b3-list-item--focus': activeTab === 'advanced' }"
        @click="activeTab = 'advanced'"
      >
        <span class="b3-list-item__text">{{ tabText.advanced }}</span>
      </li>
    </ul>

    <!-- Right content -->
    <div class="config__tab-wrap settings-content">
      <div class="config__tab-container" v-show="activeTab==='journal'"><JournalSettings ref="journal"/></div>
      <div class="config__tab-container" v-show="activeTab==='display'"><DisplaySettings/></div>
      <!-- Basic -->
      <div
        class="config__tab-container"
        :class="{ 'fn__none': activeTab !== 'basic' }"
      >
        <div class="jc-legacy">
          <button type="button" class="b3-button b3-button--outline" @click="migrate" :disabled="reading">导入原日历配置</button>
          <div class="b3-label__text" role="status">{{legacyHint||'读取思源日历面板 v0.5.4 的入口、周号、周期路径和高级设置。保存前可取消。'}}</div>
        </div>
        <label class="fn__flex b3-label setting-item">
          <div class="fn__flex-1">
            {{ t.position?.title || 'Position' }}
          </div>
          <span class="fn__space"></span>
          <div class="setting-control">
            <SySelect />
          </div>
        </label>

        <label class="fn__flex b3-label setting-item">
          <div class="fn__flex-1">
            {{ t.weekStart?.title || 'Week starts on' }}
          </div>
          <span class="fn__space"></span>
          <div class="setting-control">
            <WeekStartSelect />
          </div>
        </label>

        <label class="fn__flex b3-label setting-item">
          <div class="fn__flex-1">
            {{ t.showWeekNum?.title || 'Show week number' }}
          </div>
          <span class="fn__space"></span>
          <div class="setting-control">
            <ShowWeekNumToggle />
          </div>
        </label>
      </div>

      <!-- Periodic -->
      <div
        class="config__tab-container settings-scroll"
        :class="{ 'fn__none': activeTab !== 'periodic' }"
      >
        <label class="fn__flex b3-label setting-item">
          <div class="fn__flex-1">
            {{ t.weekly?.enable || 'Enable weekly notes' }}
          </div>
          <span class="fn__space"></span>
          <div class="setting-control">
            <WeeklySettings />
          </div>
        </label>

        <label class="fn__flex b3-label setting-item">
          <div class="fn__flex-1">
            {{ t.autoCreateWeekly?.title || 'Automatically create weekly note' }}
            <div class="b3-label__text">
              {{ t.autoCreateWeekly?.hint || 'When creating a daily note, create the current weekly note if it does not exist.' }}
            </div>
            <div v-if="autoCreateWeeklyForced" class="b3-label__text auto-create-weekly-forced">
              {{ t.autoCreateWeekly?.forcedHint || 'Forced on because the weekly note path contains the daily note path.' }}
            </div>
          </div>
          <span class="fn__space"></span>
          <div class="setting-control">
            <AutoCreateWeeklyToggle />
          </div>
        </label>

        <label class="fn__flex b3-label setting-item">
          <div class="fn__flex-1">
            {{ t.monthly?.enable || 'Enable monthly notes' }}
          </div>
          <span class="fn__space"></span>
          <div class="setting-control">
            <MonthlySettings />
          </div>
        </label>

        <label class="fn__flex b3-label setting-item">
          <div class="fn__flex-1">
            {{ t.yearly?.enable || 'Enable yearly notes' }}
          </div>
          <span class="fn__space"></span>
          <div class="setting-control">
            <YearlySettings />
          </div>
        </label>

        <WeeklyNoteGroup />
      </div>

      <!-- Advanced -->
      <div
        class="config__tab-container"
        :class="{ 'fn__none': activeTab !== 'advanced' }"
      >
        <label class="fn__flex b3-label setting-item">
          <div class="fn__flex-1">
            {{ t.weekNumRule?.title || 'Week number rule' }}
            <div class="b3-label__text">
              {{
                t.weekNumRule?.hint ||
                'Calendar week: the week containing Jan 1 is week 1. ISO 8601: the week starts on Monday and the week containing the first Thursday is week 1; it only takes effect when "Week starts on" is set to Monday. Weekly notes with document attributes are unaffected by switching rules; if historical weekly notes have no attributes yet, run "Backfill Now" before changing this setting.'
              }}
            </div>
          </div>
          <span class="fn__space"></span>
          <div class="setting-control">
            <WeekNumRuleSelect />
          </div>
        </label>

        <label class="fn__flex b3-label setting-item">
          <div class="fn__flex-1">
            {{ t.backfillAttrs?.title || 'Backfill periodic note attributes' }}
            <div class="b3-label__text">
              {{
                t.backfillAttrs?.hint ||
                'Periodic notes created after v0.5.0 already have document attributes automatically. Only notes created before v0.5.0 need backfilling. This scans the weekly/monthly/yearly notes in the current notebook and adds missing attributes, so the calendar can still find them even if you change their storage paths later.'
              }}
            </div>
          </div>
          <span class="fn__space"></span>
          <div class="setting-control">
            <BackfillAttrsButton />
          </div>
        </label>

        <label class="fn__flex b3-label setting-item">
          <div class="fn__flex-1">
            {{ t.dayRolloverHour?.title || 'New day starts at' }}
            <div class="b3-label__text">
              {{
                t.dayRolloverHour?.hint ||
                'Before this time, "today" is still treated as the previous day when creating daily notes.'
              }}
            </div>
          </div>
          <span class="fn__space"></span>
          <div class="setting-control">
            <DayRolloverTimeInput />
          </div>
        </label>

        <label class="fn__flex b3-label setting-item">
          <div class="fn__flex-1">
            {{ t.confirmCreateDailyNote?.title || 'Confirm before creating daily note' }}
            <div class="b3-label__text">
              {{
                t.confirmCreateDailyNote?.hint ||
                'When enabled, clicking a date without a daily note shows a confirmation dialog before creating it. Turn off to create immediately.'
              }}
            </div>
          </div>
          <span class="fn__space"></span>
          <div class="setting-control">
            <ConfirmCreateDailyToggle />
          </div>
        </label>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue';
import { i18n, autoCreateWeeklyForced } from '@/hooks/useSiYuan';
import SySelect from './SySelect.vue';
import WeekStartSelect from './WeekStartSelect.vue';
import WeekNumRuleSelect from './WeekNumRuleSelect.vue';
import ShowWeekNumToggle from './ShowWeekNumToggle.vue';
import WeeklySettings from './WeeklySettings.vue';
import AutoCreateWeeklyToggle from './AutoCreateWeeklyToggle.vue';
import MonthlySettings from './MonthlySettings.vue';
import YearlySettings from './YearlySettings.vue';
import WeeklyNoteGroup from './WeeklyNoteGroup.vue';
import DayRolloverTimeInput from './DayRolloverTimeInput.vue';
import ConfirmCreateDailyToggle from './ConfirmCreateDailyToggle.vue';
import BackfillAttrsButton from './BackfillAttrsButton.vue';

import DisplaySettings from './DisplaySettings.vue';
import {validateEvents} from '../almanac';
import {draft} from '../journal';
const props=defineProps<{initial?:string}>();
import JournalSettings from './JournalSettings.vue';
const journal=ref<InstanceType<typeof JournalSettings>>();
defineExpose({save:()=>{if(reading.value)throw Error('请等待导入完成');try{validateEvents(draft.events)}catch(e){activeTab.value='display';throw e}
 draft.events.forEach(e=>e.name=e.name.trim());
 return journal.value!.save()}});
import {importCalendar} from '../legacy';
const legacyHint=ref(''),reading=ref(false);
let closed=false;
onBeforeUnmount(()=>{closed=true});
async function migrate(){
 if(reading.value)return;
 reading.value=true;
 try{legacyHint.value='已读取 '+await importCalendar(()=>closed)+' 项。请检查周期笔记设置和入口位置，保存后生效。'}
 catch(e:any){legacyHint.value=e.message}
 finally{reading.value=false}
}
const activeTab=ref(props.initial==='display'?'display':'journal');

const t = computed(() => (i18n.value || {}) as any);

const tabText = computed(() => {
  const tabs = t.value.settingsTabs || {};
  return {
    basic: tabs.basic || 'Basic',
    periodic: tabs.periodic || 'Periodic Notes',
    advanced: tabs.advanced || 'Advanced',
  };
});
</script>

<style scoped>
.jc-legacy{padding:12px;background:#42c8aa12;border-radius:10px;line-height:1.6}
.jc-legacy .b3-label__text{margin-top:7px}
.settings-root {
  width: 100%;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  overflow: hidden;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 0;
  box-shadow: none;
  background: var(--b3-theme-surface);
}

.settings-tab-bar {
  width: 140px;
  flex-shrink: 0;
  min-width: 72px;
  box-sizing: border-box;
  padding: 6px 0;
  border-right: 1px solid var(--b3-border-color);
  overflow-y: auto;
  background: var(--b3-theme-surface);
}

.settings-tab-bar :deep(.b3-list-item) {
  padding-left: 1rem;
  margin: 2px 4px;
  border-radius: 6px;
  cursor: pointer;
}

.settings-content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: var(--b3-theme-surface);
}

.config__tab-container {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 8px 18px 16px 18px;
  box-sizing: border-box;
}

.setting-item {
  align-items: center;
  margin: 0;
  padding: 12px 0;
  border-bottom: 1px solid var(--b3-border-color);
  /* Reset default b3-label outer box so rows don't look nested */
  border-left: none !important;
  border-right: none !important;
  border-top: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  background: transparent !important;
}

.setting-item:last-of-type {
  border-bottom: none;
}

.setting-control {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-shrink: 0;
}

/* Override fixed widths inside action widgets so they sit cleanly on the right */
.setting-control :deep(.switch-container) {
  width: auto;
  min-width: 0;
  height: auto;
}

.setting-control :deep(.b3-select) {
  width: 180px;
}

.setting-control :deep(.time-input) {
  width: auto;
}

/* Periodic path groups keep their own spacing */
.settings-scroll :deep(.weekly-settings-container) {
  margin-top: 4px;
  padding-left: 0;
}

@media screen and (max-width: 768px) {
  .setting-item {flex-wrap:wrap;gap:8px}
  .setting-item .fn__flex-1 {min-width:110px}
  .setting-control {max-width:100%}
  .setting-control :deep(.b3-select) {max-width:100%}
  .settings-tab-bar {
    width: 96px;
    min-width: 64px;
  }

  .settings-tab-bar :deep(.b3-list-item) {
    padding-left: 0.5rem;
    height: 40px;
    line-height: 40px;
  }

  .settings-tab-bar :deep(.b3-list-item__text) {
    font-size: 12px;
    white-space: normal;
    overflow: visible;
    text-overflow: clip;
    word-break: break-word;
  }

  .config__tab-container {
    padding: 8px 10px 12px 10px;
  }
}
</style>
