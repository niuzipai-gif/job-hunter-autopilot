const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../scripts/round-template/round-04.mjs'),'utf8').replace('await import("node:fs/promises")','fakeFs').replace('REPLACE_WITH_ABSOLUTE_WORK_DIRECTORY','F:/test').replace('REPLACE_WITH_YOUR_PROFILE_ID','Profile 2').replace('REPLACE_WITH_YOUR_SPACE_NAME','专用空间');
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const good={jid:'abcd_123',company:'公司',keys:['公司'],phrase:'岗位',msg:'你好'};
async function run(meta,candidates){let browserCalled=false;const fakeFs={readFile:async p=>JSON.stringify(p.endsWith('meta.json')?meta:candidates)};try{await new AsyncFunction('fakeFs','listTaskSpaces',source)(fakeFs,()=>{browserCalled=true;throw Error('BROWSER_REACHED')});return {browserCalled,error:''}}catch(e){return {browserCalled,error:e.message}}}
(async()=>{for(const c of [{...good,keys:['']},{...good,phrase:''},{...good,msg:'   '},{...good,jid:'../unsafe'},{...good,company:''}]){const x=await run({targetCount:1},[c]);assert.equal(x.browserCalled,false);assert.match(x.error,/INVALID_CANDIDATE/)}
for(const targetCount of [0,-1,2.5,'2',null]){const x=await run({targetCount},[good]);assert.equal(x.browserCalled,false);assert.match(x.error,/INVALID_TARGET_COUNT/)}
const ok=await run({targetCount:1},[good]);assert.equal(ok.browserCalled,true);assert.equal(ok.error,'BROWSER_REACHED');console.log('PASS: invalid recipients, messages and targets fail before browser actions');})().catch(e=>{console.error(e);process.exitCode=1});
