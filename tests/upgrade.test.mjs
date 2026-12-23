import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
import * as vue from 'vue';
function source(file,imports={}) {
 const raw=fs.readFileSync(new URL('../src/'+file+'.ts',import.meta.url),'utf8');
 const code=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const out={};
 new Function('exports','require','window',code)(out,k=>imports[k]||{}, {siyuan:{config:{}}});
 return out;
}
const rec=source('records');
const old=source('legacy');
test('Tasks keep order, skip blanks and duplicate plan',()=>{
 assert.deepEqual(rec.distinct([' 发出周报　','发出周报','\u200b','  ','确认需求']),['发出周报','确认需求']);
});
test('Quick note text is escaped and category and time are validated',()=>{
 const line=rec.lineHtml('生活','09:23','早上 & <周五>\n散步');
 assert.match(line,/#|data-type="tag">生活/);
 assert.match(line,/09:23/);
 assert.ok(line.includes('&amp; &lt;周五&gt;<br />散步'));
 assert.throws(()=>rec.lineHtml('未知','09:23','x'));
 assert.throws(()=>rec.lineHtml('工作','09:23','　 '));
 assert.throws(()=>rec.lineHtml('灵感','<b>','x'));
});
test('Import allowlist excludes notebook and journal options',()=>{
 const settings={weekStart:0,weeklyEnabled:true,weeklyPath:'/周记/{{weekly}}',dayRolloverMinute:5};
 assert.deepEqual(old.legacyValues({...settings,journal:{book:'other'},ignoreLines:'x'}),settings);
});
test('Invalid imports do not silently change the path',()=>{
 for(const raw of [null,{}, {position:'left'},{dayRolloverHour:24},{weeklyEnabled:true},{weeklyPath:'123\n456'},{weekStart:8}]){
  assert.throws(()=>old.legacyValues(raw));
 }
});
test('Date conflicts block quick note writes',async()=>{
 const m=source('records',{'./journal':{validDate:()=>true,dailyInfo:async()=>({existed:true,id:'wrong'})}});
 await assert.rejects(m.capture('a','2026-12-23','doc','工作','08:30','text'),/已变化/);
});
test('Multiple date markers block writes',async()=>{
 const m=source('records',{'./journal':{validDate:()=>true,dailyInfo:async()=>({existed:true,id:'doc'}),
  api:async()=>({rootID:'doc',ial:{'custom-dailynote-20261222':'20261222','custom-dailynote-20261223':'20261223'}})}});
 await assert.rejects(m.checkDay('a','2026-12-23','doc'),/属性不一致/);
});
test('Custom prompt text is encoded as data',()=>{
 const m=source('journal',{vue});
 assert.doesNotMatch(m.ignoredText("don't\n假期计划"),/don't|假期计划/);
 assert.match(m.ignoredText("don't"),/646f6e2774/);
});
test('Only a fresh, confirmed creation can carry yesterday’s tasks',async()=>{
 let exists=false,writes=0,carry=0;
 const m=source('journal',{vue,siyuan:{fetchSyncPost:async path=>{
   if(path.endsWith('/sql'))return {code:0,data:[]};
   if(path.endsWith('getNotebookConf'))return {code:0,data:{conf:{dailyNoteTemplatePath:'a.md'}}};
   if(path.endsWith('getDailyNoteInfo'))return {code:0,data:{id:'20261222093000-1234567',existed:exists}};
   if(path.endsWith('createDailyNote')){writes++;exists=true;return {code:0,data:{id:'20261222093000-1234567'}}}
   assert.fail(path);
 }}});
 m.preferences.auto=false;
 const create=()=>m.createDay('20261222093000-abcdefg','2026-12-22',async()=>{},async()=>{carry++});
 await Promise.all([create(),create()]);await create();
 assert.deepEqual([writes,carry],[1,1]);
});
test('A new note from another client during preparation is left alone',async()=>{
 let exists=false;
 const m=source('journal',{vue,siyuan:{fetchSyncPost:async path=>{
  if(path.endsWith('/sql'))return {code:0,data:[]};
  if(path.endsWith('getNotebookConf'))return {code:0,data:{conf:{dailyNoteTemplatePath:'a.md'}}};
  if(path.endsWith('getDailyNoteInfo'))return {code:0,data:{id:'20261222093000-1234567',existed:exists}};
  assert.fail(path);
 }}});
 assert.equal(await m.createDay('20261222093000-abcdefg','2026-12-22',async()=>{exists=true},async()=>assert.fail()),'20261222093000-1234567');
});
