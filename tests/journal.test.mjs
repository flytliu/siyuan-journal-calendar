import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
import * as vue from 'vue';
const read = name => fs.readFileSync(new URL('../src/'+name, import.meta.url), 'utf8');
const code = ts.transpileModule(read('journal.ts'), {compilerOptions:{
  module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022
}}).outputText;
function journal(handle = () => { throw Error('Unexpected API call') }, readonly = false) {
  const out={};
  const api={showMessage:()=>{},fetchSyncPost:async (path,d)=>({code:0,data:await handle(path.slice(5),d)})};
  const imports={vue,siyuan:api,'./journal.md?raw':{default:read('journal.md')}};
  new Function('exports','require','window',code)(out, key=>imports[key], {siyuan:{config:{readonly}}});
  return out;
}
const [book,dir,year,month,id,second]=Array.from({length:6},(_,i)=>'20260101000000-abcdef'+i);
const date='2027-01-05', root='/daily note';
const note={id,date,filled:false};
const docs=()=>({documents:[{id,notebook:book,parentID:month,path:'path',
  segments:[dir,year,month,id].map((key,i)=>({id:key,text:['daily note','2027','01',date][i]}))}],
  icons:{[year]:'',[month]:'',[id]:''}});
test('Date, leap year and nested root',()=>{
  const j=journal();
  assert.ok(j.validDate('2028-02-29'));
  for(const invalid of ['2027-02-29','2027-01-32','2026-1-1','2026-10-05T00:00'])assert.ok(!j.validDate(invalid));
  assert.equal(j.journalRoot({dailyNoteSavePath:'/工作/日记/{{now}}'}),'/工作/日记');
});
test('Year and month emoji, dynamic day tied to journal date',()=>{
  const j=journal(), items=j.planIcons(book,note,root,docs(),j.defaults);
  assert.deepEqual(items.map(t=>t.id),[year,month,id]);
  assert.deepEqual(items.slice(0,2).map(t=>t.icon),['1f4c6','1f237-fe0f']);
  assert.match(items[2].icon,/type=1&color=%23d23f31&date=2027-01-05&weekdayType=1/);
});
test('Custom icon, missing icon info, moved notes and wrong book are preserved',()=>{
  const j=journal(), data=docs();
  data.icons[month]='manual';delete data.icons[year];
  assert.deepEqual(j.planIcons(book,note,root,data,j.defaults).map(t=>t.id),[id]);
  assert.equal(j.planIcons(dir,note,root,data,j.defaults).length,0);
  assert.equal(j.planIcons(book,note,'/other',data,j.defaults).length,0);
  data.documents[0].segments[2].text='02';
  assert.equal(j.planIcons(book,note,root,data,j.defaults).length,0);
});
test('Ambiguous history is skipped before path lookups',async()=>{
  const j=journal();
  assert.deepEqual(await j.preview(book,[note,{...note,id:second}],root,j.defaults),[]);
});
test('Manual edits between preview and write are respected',async()=>{
  const data=docs();
  const j=journal((path,d)=>{
    if(path==='filetree/getDocPaths')return data;
    if(path==='query/sql')return [{id}];
    if(path==='filetree/getDailyNoteInfo')return {id,existed:true};
    if(path==='block/getDocInfo')return {rootID:id,name:date,ial:{'custom-dailynote-20270105':'20270105'}};
    assert.fail(path);
  });
  const items=await j.preview(book,[note],root,j.defaults);
  data.icons[year]='manual';data.icons[month]='manual';data.icons[id]='manual';
  assert.deepEqual(await j.fillIcons(items,root,j.defaults),{written:0,skipped:3});
});
test('Duplicate requests share one creation and use native template only once',async()=>{
  let writes=0, before=0;
  const j=journal(path=>{
    if(path==='query/sql')return [];
    if(path==='notebook/getNotebookConf')return {conf:{dailyNoteTemplatePath:'/daily.md'}};
    if(path==='filetree/getDailyNoteInfo')return {existed:!!writes,id};
    if(path==='filetree/createDailyNote'){writes++;return {id}}
    assert.fail(path);
  });
  j.preferences.auto=false;
  const click=()=>j.createDay(book,date,async()=>{before++});
  assert.deepEqual(await Promise.all([click(),click()]),[id,id]);
  assert.equal(await click(),id);
  assert.deepEqual([writes,before],[1,1]);
});
test('Lost response does not lead to a second write',async()=>{
  let count=0;
  const j=journal(path=>{
    if(path==='query/sql')return [];
    if(path==='notebook/getNotebookConf')return {conf:{dailyNoteTemplatePath:'/daily.md'}};
    if(path==='filetree/getDailyNoteInfo')return {existed:count>0,id};
    if(path==='filetree/createDailyNote'){count++;throw Error('response lost')}
    assert.fail(path);
  });
  assert.equal(await j.createDay(book,date,async()=>{}),id);
  assert.equal(count,1);
});
test('Duplicate or inconsistent daily index stops creation',async()=>{
  for(const rows of [[{id},{id:second}],[{id:second}],null]){
    const j=journal(path=>path==='query/sql'?rows:{id,existed:true});
    await assert.rejects(j.dailyInfo(book,date),/索引|多篇/);
  }
});
test('Read-only mode and plugin unload stop writes',async()=>{
  const j=journal(undefined,true);
  await assert.rejects(j.createDay(book,date,async()=>{}),/不可写/);
  const k=journal();k.stop();
  await assert.rejects(k.api('test',{},true),/不可写/);
});
test('Save as a new copy and reuse the identical copy',async()=>{
  const path='轻手帐日历 · 每日记录.md';
  const files={[path]:'original'};
  const j=journal((ep,d)=>{
    assert.equal(ep,'template/manage');
    if(d.action==='list')return Object.keys(files).map(path=>({path}));
    if(d.action==='read')return {content:files[d.path]};
    assert.equal(files[d.path],undefined);
    files[d.path]=d.content;
  });
  const saved=await j.saveSource('revised');
  assert.notEqual(saved,path);
  assert.equal(await j.saveSource('revised'),saved);
  assert.equal(files[path],'original');
  assert.equal(Object.keys(files).length,2);
});
test('Refuse stale notebook settings',async()=>{
  const j=journal(()=>({conf:{dailyNoteTemplatePath:'other.md'}}));
  await assert.rejects(j.applyConfig(book,{},root,'@builtin',''),/已变化/);
});
test('Draft edits do not mutate saved countdowns or defaults',()=>{
 const j=journal();
 j.preferences.events.push({name:'original',date:'2027-01-01',repeat:'yearly'});
 const draft=j.copyOptions(j.preferences);
 draft.events[0].name='edit';
 draft.events.splice(0,1);
 assert.equal(j.preferences.events[0].name,'original');
 assert.equal(j.defaults.events.length,0);
});
