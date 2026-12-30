import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import fs from 'node:fs';
import dayjs from 'dayjs';
const load=(file,imports={})=>{
 const raw=fs.readFileSync(new URL('../src/'+file+'.ts',import.meta.url),'utf8');
 const js=ts.transpileModule(raw,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const out={};
 new Function('exports','require','window',js)(out,k=>imports[k]||{}, {Lute:{NewNodeID:()=>'20261223104541-abcdef0'}});
 return out;
};
const validDate=load('journal',{vue:await import('vue')}).validDate;
const records=load('records');
const weeks=load('utils/weekNum',{dayjs:{default:dayjs}});
const review=(journal={},rec={},hooks={})=>load('review',{
 dayjs:{default:dayjs},'./journal':{validDate,preferences:{ignoreLines:''},...journal},
 './records':{...records,...rec},'./utils/weekNum':weeks,
 './hooks/useSiYuan':{weekStart:{value:1},weeklyEnabled:{value:false},monthlyEnabled:{value:false},...hooks},
 './utils/dayRollover':{getEffectiveNow:()=>dayjs('2026-12-23')}
});
const r=review();
const [book,doc,block,other]=[1,2,3,4].map(i=>'20261223104541-abcdef'+i);
const line=(kind,text)=>({id:block,kind,text,raw:text,time:'16:20'});
const days=[
 {date:'2026-12-22',id:doc,lines:[line('工作','项目 A1'),line('生活','私人记录')],tasks:[{id:block,text:'相同',done:false}],plan:'下一步',moment:'家庭时光'},
 {date:'2026-12-23',id:other,lines:[line('未分类','普通文字')],tasks:[{id:other,text:'相同',done:true}],plan:'',moment:''}
];
test('Week starts, year transition, leap month, rolling window and invalid dates',()=>{
 assert.deepEqual(r.range('2027-01-01','周',1),{start:'2026-12-28',end:'2027-01-03'});
 assert.equal(r.range('2027-01-01','周',0).start,'2026-12-27');
 assert.equal(r.range('2028-02-14','月',1).end,'2028-02-29');
 assert.equal(r.range('2026-03-01','30天',1).start,'2026-01-31');
 assert.throws(()=>r.range('2026-02-29','日',1));
});
test('30 day range including February visits all three month indexes',async()=>{
 const months=[];
 const a=review({entries:async(_,p)=>{months.push(p);return []}});
 await a.readRange(book,r.range('2026-03-01','30天',1),()=>false);
 assert.deepEqual(months,['202601','202602','202603']);
});
test('Conflicting days are omitted and signalled, never silently merged',async()=>{
 const a=review({entries:async()=>[{id:doc,date:'2026-12-22'},{id:other,date:'2026-12-22'}]});
 const v=await a.readRange(book,r.range('2026-12-22','日',1),()=>false);
 assert.deepEqual(v,{days:[],failed:['2026-12-22']});
});
test('Search supports dates, case-insensitive keywords, category and source',()=>{
 assert.equal(r.timeline(days,'工作','a1')[0].doc,doc);
 assert.equal(r.timeline(days,'全部','12-22').length,2);
 assert.equal(r.timeline(days,'生活','项目').length,0);
 assert.equal(r.timeline(days,'未分类','').length,1);
});
test('Same name uses latest state, can show each occurrence separately',()=>{
 assert.deepEqual(r.tasksOf(days).map(t=>t.done),[true]);
 assert.equal(r.tasksOf(days,false).length,2);
 assert.equal(r.tasksOf([...days,{...days[0],date:'2026-12-23'}])[0].done,false);
});
test('Work and life reports exclude unrelated text, plans are opt-in',()=>{
 const work=r.sections(days,'工作',[],false);
 assert.deepEqual(work.map(g=>g.title),['工作随记']);
 assert.doesNotMatch(JSON.stringify(work),/家庭|私人|下一步|普通文字/);
 assert.deepEqual(r.sections(days,'生活',[doc],false).map(g=>g.title),['生活随记','想记住的瞬间','下阶段计划']);
 assert.equal(r.sections(days,'全部',[],true)[0].title,'已完成');
});
test('Report links use validated local block IDs and escape note markup',()=>{
 const html=r.reportHTML('月报',[{title:'随记',items:[{id:block,doc,date:'2026-12-22',text:'<img src=x> & **重要**'}]}]);
 assert.ok(html.includes('siyuan://blocks/'+block));assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img/);
 assert.throws(()=>r.reportHTML('x',[{title:'x',items:[{id:'-',doc:'?',date:'2026-12-23',text:'x'}]}]));
});
test('Canonical week identity and fallback month paths',async()=>{
 const a=review({api:async()=>[]});
 assert.equal((await a.destination({id:book},'2026-12-28',true)).path,'/周总结/2026-W53');
 assert.equal((await a.destination({id:book},'2027-01-01',false)).path,'/月总结/2027-01');
});
test('Report rejects ambiguous target or target occupied by diary',async()=>{
 const a=review({api:async ep=>ep==='query/sql'?[{id:doc}]:{'custom-dailynote-20261223':'20261223'}});
 await assert.rejects(a.destination({id:book},'2026-12-21',true),/标记/);
 await assert.rejects(review({api:async()=>[{},{}]}).destination({id:book},'2026-12-21',true),/不唯一/);
});
test('Concurrent target change stops report before writing',async()=>{
 const writes=[];
 const a=review({writable:()=>{},api:async(ep,p,write)=>{if(write)writes.push(ep);return []}});
 await assert.rejects(a.saveReport({id:book},'2026-12-21',true,{id:doc},'x'),/目标已变化/);
 assert.deepEqual(writes,[]);
});
test('Completed source task cannot be brought into today',async()=>{
 const a=review({writable:()=>{},api:async()=>{},createDay:()=>assert.fail('unexpected write')},
 {checkDay:async()=>{},readDay:async()=>({tasks:[{id:block,text:'相同',done:true}]})});
 await assert.rejects(a.bring({id:book},[{id:block,doc,date:'2026-12-22',text:'相同'}],'2026-12-23'),/原任务/);
});
test('Category reports use distinct paths and do not claim the canonical period',async()=>{
 const a=review({api:async()=>[]});
 const work=await a.destination({id:book},'2026-12-21',true,'工作');
 const life=await a.destination({id:book},'2026-12-21',true,'生活');
 assert.equal(work.path,'/周总结/2026-W52 · 工作');
 assert.equal(work.attr,'');assert.notEqual(life.path,work.path);
 await assert.rejects(a.destination({id:book},'2026-12-21',true,'../其他'),/分类无效/);
});
test('A single indexed document with dates in two distinct months is skipped',async()=>{
 const a=review({entries:async()=>[{id:doc,date:'2026-12-23',ambiguous:true}]});
 const v=await a.readRange(book,r.range('2026-12-23','日',1),()=>false);
 assert.deepEqual(v.failed,['2026-12-23']);
});
