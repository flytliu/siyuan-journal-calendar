/*
 * Copyright (c) 2023 by frostime. All Rights Reserved.
 * @Author       : frostime
 * @Date         : 2023-12-14 12:06:48
 * @FilePath     : /src/utils/daily-note.ts
 * @LastEditTime : 2023-12-14 12:44:40
 * @Source       : 
 */
import { openTab, openMobileFileById } from 'siyuan';
import * as serverApi from './api';
import { app, isMobile } from '@/hooks/useSiYuan';

/**
 * Format Date to yyyyMMdd
 * https://github.com/frostime/siyuan-dailynote-today/blob/main/src/func/dailynote/basic.ts
 * @param date date, default now
 * @param sep separator, default ''
 * @returns 
 */
export function formatDate(date?: Date, sep=''): string {
    date = date === undefined ? new Date() : date;
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${year}${sep}${month < 10 ? '0' + month : month}${sep}${day < 10 ? '0' + day : day}`;
}

/**
 * 对 DailyNote 的自定义属性进行设置, custom-dailynote-yyyyMMdd: yyyyMMdd
 * https://github.com/frostime/siyuan-dailynote-today/blob/v1.3.0/src/func/dailynote/dn-attr.ts
 * @Ref https://github.com/siyuan-note/siyuan/issues/9807
 * @param doc_id 日记的 id
 */
export function setCustomDNAttr(doc_id: string, date?: Date): Promise<unknown> {
    const td = formatDate(date);
    const attr = `custom-dailynote-${td}`;
    // 构建 attr: td
    const attrs: { [key: string]: string } = {};
    attrs[attr] = td;
    return serverApi.setBlockAttrs(doc_id, attrs);
}

/**
 * 通用自定义属性写入，供周期笔记使用：
 * - custom-calendar-weekly-<YYYYWW>: 周记（YYYYWW 为周的 ISO 标识，如 202653）
 * - custom-calendar-monthly-<YYYYMM>: 月记
 * - custom-calendar-yearly-<YYYY>:   年记
 *
 * Preserve an existing identity when paths collide.
 */
export async function setCustomAttr(doc_id: string, name: string, value: string): Promise<unknown> {
    const attrs = await serverApi.getBlockAttrs(doc_id);
    const prefix = name.slice(0, name.lastIndexOf('-') + 1);
    if (!attrs || Object.keys(attrs).some(k => k.startsWith(prefix) && k !== name) ||
        (attrs[name] && attrs[name] !== value)) throw Error('该文档已有其他周期标记，已停止写入');
    if (!attrs[name]) return serverApi.setBlockAttrs(doc_id, { [name]: value });
}
export const setCustomWeeklyAttr = (id:string, key:string) => setCustomAttr(id, 'custom-calendar-weekly-' + key, key);
export const setCustomMonthlyAttr = (id:string, key:string) => setCustomAttr(id, 'custom-calendar-monthly-' + key, key);
export const setCustomYearlyAttr = (id:string, key:string) => setCustomAttr(id, 'custom-calendar-yearly-' + key, key);

export function openDoc(doc_id: DocumentId) {
    //打开文档
    if (isMobile.value === true) {
        openMobileFileById(app.value, doc_id, ['cb-get-all']);
    } else {
        openTab({
            app: app.value,
            doc: {
                id: doc_id,
                zoomIn: false
            }
        });
    }
}

