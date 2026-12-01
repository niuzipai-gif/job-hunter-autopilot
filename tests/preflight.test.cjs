const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../scripts/preflight.mjs'),'utf8').replaceAll('await import(', 'await fakeImport(');
const mocks={ 'node:fs/promises':{stat:async()=>({isFile:()=>true,isSymbolicLink:()=>false}),access:async()=>{},mkdir:async()=>{},writeFile:async()=>{}},'node:os':{homedir:()=>'/test'},'node:path':require('node:path'),'node:child_process':{} };
const Run=Object.getPrototypeOf(async function(){}).constructor;
async function test(opts){
 let url=''; const page={goto:async u=>{url=u},waitForTimeout:async()=>{},url:async()=>url,evaluate:async fn=>fn.toString().includes('chatList')?{chatList:opts.list,chatArea:opts.area,blocked:opts.blocked}:opts.mapText,close:async()=>{}};
 const task={newPage:async()=>page};let lines=[];const old=console.log;console.log=(...a)=>lines.push(a.join(' '));globalThis.REQUIRE_AMAP=opts.required;globalThis.EGO_SPACE_NAME=opts.space||null;
 try{await new Run('fakeImport','profiles','listTaskSpaces','taskSpace','claimTaskSpace',source)(async s=>s==='node:fs/promises'&&opts.writeDenied?{...mocks[s],writeFile:async()=>{throw Error('EPERM')}}:mocks[s],async()=>[{id:'Profile 3',isDefault:true}],async()=>[{id:2,profileId:'Profile 2',ownership:'agent',recentTabTitles:['BOSS']},...(opts.noSelectedBoss?[]:[{id:1,name:'专用空间',profileId:'Profile 3',ownership:'agent',recentTabTitles:['BOSS']}])],async id=>{if(id!==1)throw Error('WRONG_PROFILE');return task},async()=>task)}finally{console.log=old;globalThis.REQUIRE_AMAP=false;globalThis.EGO_SPACE_NAME=null;process.exitCode=0}
 const output=lines.find(x=>x.startsWith('PREFLIGHT_JSON '));return JSON.parse(output.slice('PREFLIGHT_JSON '.length));
}
(async()=>{let x=await test({list:true,area:true,blocked:false,mapText:'地图',required:false});assert.equal(x.overall,'PASS');
x=await test({list:false,area:false,blocked:true,mapText:'地图',required:false});assert.equal(x.overall,'FAIL');assert.equal(x.boss.ok,false);
x=await test({list:true,area:true,blocked:false,mapText:'登录',required:true});assert.equal(x.overall,'FAIL');
x=await test({list:true,area:true,blocked:false,mapText:'地图',required:false,noSelectedBoss:true});assert.equal(x.overall,'FAIL');assert.match(x.boss.note,/selected profile/);
x=await test({list:true,area:true,blocked:false,mapText:'地图',required:false,space:'不存在'});assert.equal(x.overall,'FAIL');assert.equal(x.space.id,null);
x=await test({list:true,area:true,blocked:false,mapText:'地图',required:false,space:'专用空间',writeDenied:true});assert.equal(x.overall,'PASS');assert.equal(x.space.id,1);
console.log('PASS: profile and exact-space isolation / valid chat / failure handling / denied log write');})().catch(e=>{console.error(e);process.exitCode=1});
