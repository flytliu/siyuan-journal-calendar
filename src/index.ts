import {closeDesk} from './desk';
import App from './App.vue';
import {quickEntry,closeEntry} from './entry';
import {watchNative} from './native';
import { createApp, type App as VueApp } from 'vue';
import { Plugin, Menu, Dialog, getFrontend } from 'siyuan';
import {
  app,
  i18n,
  isMobile,
  eventBus,
  position,
  weekStart,
  weekNumRule,
  showWeekNum,
  weeklyEnabled,
  autoCreateWeekly,
  autoCreateWeeklyForced,
  weeklyPath,
  weeklyTemplatePath,
  monthlyEnabled,
  monthlyPath,
  monthlyTemplatePath,
  yearlyEnabled,
  yearlyPath,
  yearlyTemplatePath,
  dayRolloverHour,
  dayRolloverMinute,
  confirmCreateDailyNote,
} from './hooks/useSiYuan';
import SettingsTabs from './lib/SettingsTabs.vue';
import './index.less';
import {showMessage} from 'siyuan';
import {colors} from './almanac';
import {copyOptions,bindSettings,stop,draft,preferences,revision,preview,fillIcons,notebookInfo,journalRoot,api,dailyInfo} from './journal';
import { normalizeDayRolloverHour, normalizeDayRolloverMinute } from './utils/dayRollover';
import { ensureSpeedSwitchModule, unregisterSpeedSwitchModule } from './integrations/speed-switch';

const STORAGE_NAME = 'journal-calendar-v1.json';

export default class JournalCalendarPlugin extends Plugin {
  private unwatch?:()=>void;
  private style?:HTMLStyleElement;
  private updateTheme(){
    if(!this.style)this.style=document.createElement('style');
    const palette=colors(preferences.palette);
    const vars=Object.entries(palette).map(([name,color])=>name+':'+color).join(';');
    this.style.textContent=preferences.tint?
      `.protyle-wysiwyg [custom-dj-section="focus"]{${vars};--jc-card:var(--jc-main)}
       .protyle-wysiwyg [custom-dj-section="timeline"]{${vars};--jc-card:var(--jc-second)}
       .protyle-wysiwyg [custom-dj-section="reflection"]{${vars};--jc-card:var(--jc-warm)}
       .protyle-wysiwyg :is([custom-dj-section="focus"],[custom-dj-section="timeline"],[custom-dj-section="reflection"]){
         box-shadow:inset 0 0 0 100vmax color-mix(in srgb,var(--jc-card) 9%,transparent)}
       .protyle-wysiwyg :is([custom-dj-section="focus"],[custom-dj-section="timeline"],[custom-dj-section="reflection"])>.h3{
         color:color-mix(in srgb,var(--jc-card) 68%,var(--b3-theme-on-background))!important}
       html[data-theme-mode="dark"] .protyle-wysiwyg :is([custom-dj-section="focus"],[custom-dj-section="timeline"],[custom-dj-section="reflection"])>.h3{
         color:color-mix(in srgb,var(--jc-card) 52%,white)!important}`:'';

    if(!this.style.isConnected)document.head.append(this.style);
  }
  private settingVM:any;
  private dialog?: Dialog;
  private topEle!: HTMLElement;
  private menuEle!: HTMLElement;
  private menuVueApp: VueApp | null = null;
  private dockVueApp: VueApp | null = null;
  private settingVueApp: VueApp | null = null;

  async onload() {
    i18n.value = this.i18n;
    app.value = this.app;
    eventBus.value = this.eventBus;
    isMobile.value = ['mobile', 'browser-mobile'].includes(getFrontend());
    bindSettings(tab=>this.openSetting(tab));
    await this.init();
    this.updateTheme();
    this.unwatch=watchNative(this.eventBus);
    this.addCommand({langKey:'quickJournal',hotkey:'⌥⇧⌘J',callback:()=>void quickEntry()});
    this.addCommand({langKey:'fillCurrent',hotkey:'',editorCallback:async editor=>{
      try{
        const id=editor.block.rootID,book=editor.notebookId;
        const root=journalRoot(await notebookInfo(book));
        const {name:date}=await api('block/getDocInfo',{id,notebook:book});
        const current=await dailyInfo(book,date);
        if(!current.existed||current.id!==id)throw Error();
        const opt={...preferences};
        const targets=await preview(book,[{id,date,filled:false}],root,opt);
        const r=await fillIcons(targets,root,opt);
        showMessage(r.written?'已补齐 '+r.written+' 个图标':'没有符合条件的缺失图标');
      }catch{showMessage('请在日记正文中执行，或在设置里预览补齐。',5000,'error')}
    }});
    // Optional integration: the Calendar plugin remains fully usable when
    // LvSpeed Switch is absent or does not expose the home-module API.
    ensureSpeedSwitchModule(() => this.openCalendar());
  }

  onLayoutReady() {
    // LvSpeed Switch may finish loading after Calendar's onload. This call
    // joins the bounded retry started above (if one is still pending).
    ensureSpeedSwitchModule(() => this.openCalendar());
  }

  onunload() {
    stop();
    this.style?.remove();
    this.unwatch?.();closeDesk();closeEntry();
    this.dialog?.destroy();
    unregisterSpeedSwitchModule();
    console.log(this.i18n.byePlugin);
    this.menuVueApp?.unmount();
    this.menuVueApp = null;
    this.dockVueApp?.unmount();
    this.dockVueApp = null;
    this.topEle?.remove();
    this.menuEle?.remove();
    this.settingVueApp?.unmount();
    this.settingVueApp = null;
  }

  private async init() {
    const data = await this.loadData(STORAGE_NAME);
    position.value='dock';
    weekNumRule.value='iso';
    if(data){
      Object.assign(preferences,data.journal||{});
      if(data.journal?.auto===false&&data.journal.native===undefined)preferences.native=false;
      position.value = data.position||'dock';
      if (data.weekStart !== undefined) {
        weekStart.value = Number(data.weekStart);
      }
      if (data.weekNumRule === 'iso' || data.weekNumRule === 'calendar') {
        weekNumRule.value = data.weekNumRule;
      }
      if (data.showWeekNum !== undefined) {
        showWeekNum.value = Boolean(data.showWeekNum);
      }
      if (data.weeklyEnabled !== undefined) {
        weeklyEnabled.value = Boolean(data.weeklyEnabled);
      }
      if (data.autoCreateWeekly !== undefined) {
        autoCreateWeekly.value = Boolean(data.autoCreateWeekly);
      }
      if (data.weeklyPath !== undefined) {
        weeklyPath.value = String(data.weeklyPath);
      }
      if (data.weeklyTemplatePath !== undefined) {
        weeklyTemplatePath.value = String(data.weeklyTemplatePath);
      }
      if (data.monthlyEnabled !== undefined) {
        monthlyEnabled.value = Boolean(data.monthlyEnabled);
      }
      if (data.monthlyPath !== undefined) {
        monthlyPath.value = String(data.monthlyPath);
      }
      if (data.monthlyTemplatePath !== undefined) {
        monthlyTemplatePath.value = String(data.monthlyTemplatePath);
      }
      if (data.yearlyEnabled !== undefined) {
        yearlyEnabled.value = Boolean(data.yearlyEnabled);
      }
      if (data.yearlyPath !== undefined) {
        yearlyPath.value = String(data.yearlyPath);
      }
      if (data.yearlyTemplatePath !== undefined) {
        yearlyTemplatePath.value = String(data.yearlyTemplatePath);
      }
      if (data.dayRolloverHour !== undefined) {
        dayRolloverHour.value = normalizeDayRolloverHour(data.dayRolloverHour);
      }
      if (data.dayRolloverMinute !== undefined) {
        dayRolloverMinute.value = normalizeDayRolloverMinute(data.dayRolloverMinute);
      }
      // Default ON: only turn off when user explicitly saved false.
      // Missing key (old configs / upgrades) keeps confirmCreateDailyNote = true.
      if (data.confirmCreateDailyNote === false || data.confirmCreateDailyNote === true) {
        confirmCreateDailyNote.value = data.confirmCreateDailyNote === true;
      } else {
        confirmCreateDailyNote.value = true;
      }

      // Path-required guard for periodic notes:
      // if enabled but path is empty, force switch off to keep state valid.
      if (weeklyEnabled.value && !String(weeklyPath.value || '').trim()) {
        weeklyEnabled.value = false;
      }
      if (monthlyEnabled.value && !String(monthlyPath.value || '').trim()) {
        monthlyEnabled.value = false;
      }
      if (yearlyEnabled.value && !String(yearlyPath.value || '').trim()) {
        yearlyEnabled.value = false;
      }
    }
    if (isMobile.value || position.value === 'top-left') {
      this.addTopItem('left');
    } else if (position.value === 'top-right') {
      this.addTopItem('right');
    } else if (position.value === 'dock') {
      this.addDockItem();
    }
  }

  /**
   * Custom settings dialog (edge-to-edge left-right layout).
   * Avoids official Setting.addItem wrapper which injects outer b3-label padding/border.
   */
  openSetting(tab="journal") {
    if(this.dialog)return;
    Object.assign(draft,copyOptions(preferences));
    const settingsSnapshot = {
      position: position.value,
      weekStart: weekStart.value,
      weekNumRule: weekNumRule.value,
      showWeekNum: showWeekNum.value,
      weeklyEnabled: weeklyEnabled.value,
      autoCreateWeekly: autoCreateWeekly.value,
      autoCreateWeeklyForced: autoCreateWeeklyForced.value,
      weeklyPath: weeklyPath.value,
      weeklyTemplatePath: weeklyTemplatePath.value,
      monthlyEnabled: monthlyEnabled.value,
      monthlyPath: monthlyPath.value,
      monthlyTemplatePath: monthlyTemplatePath.value,
      yearlyEnabled: yearlyEnabled.value,
      yearlyPath: yearlyPath.value,
      yearlyTemplatePath: yearlyTemplatePath.value,
      dayRolloverHour: dayRolloverHour.value,
      dayRolloverMinute: dayRolloverMinute.value,
      confirmCreateDailyNote: confirmCreateDailyNote.value,
    };
    let settingsSaved = false;
    let settingsRestored = false;
    const restoreSettings = () => {
      if (settingsSaved || settingsRestored) return;
      settingsRestored = true;
      position.value = settingsSnapshot.position;
      weekStart.value = settingsSnapshot.weekStart;
      weekNumRule.value = settingsSnapshot.weekNumRule;
      showWeekNum.value = settingsSnapshot.showWeekNum;
      weeklyEnabled.value = settingsSnapshot.weeklyEnabled;
      autoCreateWeekly.value = settingsSnapshot.autoCreateWeekly;
      autoCreateWeeklyForced.value = settingsSnapshot.autoCreateWeeklyForced;
      weeklyPath.value = settingsSnapshot.weeklyPath;
      weeklyTemplatePath.value = settingsSnapshot.weeklyTemplatePath;
      monthlyEnabled.value = settingsSnapshot.monthlyEnabled;
      monthlyPath.value = settingsSnapshot.monthlyPath;
      monthlyTemplatePath.value = settingsSnapshot.monthlyTemplatePath;
      yearlyEnabled.value = settingsSnapshot.yearlyEnabled;
      yearlyPath.value = settingsSnapshot.yearlyPath;
      yearlyTemplatePath.value = settingsSnapshot.yearlyTemplatePath;
      dayRolloverHour.value = settingsSnapshot.dayRolloverHour;
      dayRolloverMinute.value = settingsSnapshot.dayRolloverMinute;
      confirmCreateDailyNote.value = settingsSnapshot.confirmCreateDailyNote;
    };
    const cancelLabel = i18n.value?.msg?.cancel || 'Cancel';
    const saveLabel = '保存设置';
    const title =
      this.displayName ||
      this.i18n?.tabName ||
      this.name ||
      'Calendar';

    const dialog = this.dialog = new Dialog({
      title,
      // Do NOT use class "b3-dialog__content" here — it has default padding: 16px 24px
      // which creates the white frame around the panel.
      content: `
        <div id="jc-setting-panel" class="jc-setting-dialog__panel" style="flex:1;min-height:0;overflow:hidden;height:100%;"></div>
        <div class="b3-dialog__action">
          <button class="b3-button b3-button--cancel" data-action="cancel">${cancelLabel}</button>
          <div class="fn__space"></div>
          <button class="b3-button b3-button--text" data-action="save">${saveLabel}</button>
        </div>
      `,
      width: isMobile.value ? '100%' : 'min(50rem,95vw)',
      height: isMobile.value ? '100%' : 'min(44rem,86vh)',
      destroyCallback: () => {
        this.dialog=undefined;
        restoreSettings();
        this.settingVueApp?.unmount();
        this.settingVueApp = null;
      },
    });

    // Mark container for scoped CSS overrides.
    const container = dialog.element.querySelector(
      '.b3-dialog__container'
    ) as HTMLElement | null;
    container?.classList.add('jc-setting-dialog');

    // Flatten body so the panel fills edge-to-edge under the header / above actions.
    const body = dialog.element.querySelector(
      '.b3-dialog__body'
    ) as HTMLElement | null;
    if (body) {
      body.style.cssText =
        'padding:0;margin:0;border:none;box-shadow:none;overflow:hidden;' +
        'display:flex;flex-direction:column;flex:1;min-height:0;' +
        'background:var(--b3-theme-surface);box-sizing:border-box;';
    }
    if (container) {
      container.style.overflow = 'hidden';
    }

    const mountEl = dialog.element.querySelector(
      '#jc-setting-panel'
    ) as HTMLElement | null;
    if (mountEl) {
      this.settingVueApp?.unmount();
      this.settingVueApp = createApp(SettingsTabs,{initial:tab});
      this.settingVM=this.settingVueApp.mount(mountEl);
    }

    const cancelBtn = dialog.element.querySelector('[data-action="cancel"]') as HTMLButtonElement | null;
    const saveBtn = dialog.element.querySelector('[data-action="save"]') as HTMLButtonElement | null;
    cancelBtn?.addEventListener('click', () => {
      restoreSettings();
      dialog.destroy();
    });
    saveBtn?.addEventListener('click', async () => {
      if(!saveBtn||saveBtn.disabled)return;
      saveBtn.disabled=true;
      if(cancelBtn)cancelBtn.disabled=true;
      try{
        await this.settingVM.save();
        await this.saveSettings();
        Object.assign(preferences,copyOptions(draft));
        this.updateTheme();
        settingsSaved = true;
        dialog.destroy();
        revision.value++;
        showMessage(position.value===settingsSnapshot.position?'轻记日历设置已保存':'设置已保存，重启思源后切换入口位置。',4000);
      }catch(e:any){
        showMessage(e.message||'设置保存失败，请检查笔记本配置。',6000,'error');
        saveBtn.disabled=false;
        if(cancelBtn)cancelBtn.disabled=false;
      }
    });
  }

  private async saveSettings() {
    const weeklyPathValue = String(weeklyPath.value || '').trim();
    const monthlyPathValue = String(monthlyPath.value || '').trim();
    const yearlyPathValue = String(yearlyPath.value || '').trim();

    let weeklyEnabledValue = Boolean(weeklyEnabled.value);
    let monthlyEnabledValue = Boolean(monthlyEnabled.value);
    let yearlyEnabledValue = Boolean(yearlyEnabled.value);
    const autoDisabled: string[] = [];
    const weeklyPathLabel = i18n.value.weekly?.pathLabel || 'Weekly notes path';
    const monthlyPathLabel = i18n.value.monthly?.pathLabel || 'Monthly notes path';
    const yearlyPathLabel = i18n.value.yearly?.pathLabel || 'Yearly notes path';

    if (weeklyEnabledValue && !weeklyPathValue) {
      weeklyEnabledValue = false;
      weeklyEnabled.value = false;
      autoDisabled.push(weeklyPathLabel);
    }
    if (monthlyEnabledValue && !monthlyPathValue) {
      monthlyEnabledValue = false;
      monthlyEnabled.value = false;
      autoDisabled.push(monthlyPathLabel);
    }
    if (yearlyEnabledValue && !yearlyPathValue) {
      yearlyEnabledValue = false;
      yearlyEnabled.value = false;
      autoDisabled.push(yearlyPathLabel);
    }

    if (!weeklyEnabledValue || !weeklyPathValue) {
      autoCreateWeekly.value = false;
    }

    if (autoDisabled.length > 0) {
      const msgTpl = i18n.value.msg?.periodicPathAutoDisabled
        || 'Detected empty storage paths and automatically disabled related toggles: {items}';
      showMessage(msgTpl.replace('{items}', autoDisabled.join('、')));
    }

    const saveObj: any = {
      journal:copyOptions(draft),
      position: position.value,
      weekStart: Number(weekStart.value),
      weekNumRule: weekNumRule.value === 'iso' ? 'iso' : 'calendar',
      showWeekNum: showWeekNum.value,
      weeklyEnabled: weeklyEnabledValue,
      autoCreateWeekly: Boolean(autoCreateWeekly.value),
      weeklyPath: weeklyPathValue,
      weeklyTemplatePath: weeklyTemplatePath.value,
      monthlyEnabled: monthlyEnabledValue,
      monthlyPath: monthlyPathValue,
      monthlyTemplatePath: monthlyTemplatePath.value,
      yearlyEnabled: yearlyEnabledValue,
      yearlyPath: yearlyPathValue,
      yearlyTemplatePath: yearlyTemplatePath.value,
      dayRolloverHour: normalizeDayRolloverHour(dayRolloverHour.value),
      dayRolloverMinute: normalizeDayRolloverMinute(dayRolloverMinute.value),
      confirmCreateDailyNote: Boolean(confirmCreateDailyNote.value),
    };
    await this.saveData(STORAGE_NAME, saveObj);
  }

  private openCalendar(direction: "left" | "right" = "right") {
    if (!this.menuEle) return;

    if (isMobile.value) {
      const menu = new Menu('JournalCalendar');
      menu.addItem({ element: this.menuEle });
      menu.fullscreen();
      return;
    }
    let rect = this.topEle?.getBoundingClientRect();
    // If the top-bar button is hidden in the overflow menu, use that menu's
    // rectangle just as the normal top-bar callback does.
    if (!rect || rect.width === 0) {
      const more = document.querySelector('#barMore') as HTMLElement | null;
      if (!more) return;
      rect = more.getBoundingClientRect();
    }

    const menu = new Menu('JournalCalendar');
    menu.addItem({ element: this.menuEle });
    menu.open({x:rect[direction],y:rect.bottom,isLeft:direction !== 'left'});
  }

  private addTopItem(direction: 'left' | 'right') {
    this.topEle = this.addTopBar({
      icon: 'iconCalendar',
      title: this.i18n.openCalendar,
      position: direction,
      callback: () => this.openCalendar(direction),
    });
    this.menuVueApp?.unmount();
    this.menuEle?.remove();
    this.menuEle = document.createElement('div');
    this.menuVueApp = createApp(App);
    this.menuVueApp.mount(this.menuEle);
  }

  private addDockItem() {
    const _plugin = this;
    this.addDock({
      config: {
        position: 'LeftBottom',
        size: { width: 300, height: 0 },
        icon: 'iconCalendar',
        title: _plugin.i18n.tabName,
        show: true,
      },
      data: {},
      type: 'journal_calendar_dock',
      init: dock => {
        this.dockVueApp?.unmount();
        this.dockVueApp = createApp(App);
        this.dockVueApp.mount(dock.element);
      },
    });
  }

}
