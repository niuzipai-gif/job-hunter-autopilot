const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../scripts/route-check.mjs'),'utf8');
const Run=Object.getPrototypeOf(async function(){}).constructor;
async function check(valid){let logs=[],code=0;const old=console.log;console.log=(...v)=>logs.push(v.join(' '));let current='';
 const task={newPage:async()=>({goto:async()=>{},waitForTimeout:async()=>{},mouse:{click:async()=>{}},keyboard:{press:async()=>{},type:async v=>{current=v}},close:async()=>{},evaluate:async fn=>{const f=fn.toString();if(f.includes('querySelector("input")'))return{x:10,y:10};if(f.includes('sug-panel__content'))return{x:10,y:10,text:current};if(f.includes('location.href'))return {url:valid?'https://www.amap.com/ssr/place/example?geoobj=1%7C2%7C3%7C4':'https://www.amap.com/ssr/search?geoobj=1%7C2%7C3%7C4',title:current,text:valid?current+' 真实详情':'抱歉，未能获取到搜索结果信息'};throw Error('unexpected evaluate')}})};
 const proc={get exitCode(){return code},set exitCode(x){code=x}};
 try{await new Run('listTaskSpaces','taskSpace','process',src)(async()=>[{id:1,ownership:'agent',recentTabTitles:['高德']}],async()=>task,proc)}finally{console.log=old}
 return {logs,code};}
(async()=>{let x=await check(false);assert.equal(x.code,1);assert(x.logs.some(s=>s.includes('RESULT POI_FAILED')));x=await check(true);assert.equal(x.code,0);assert(x.logs.some(s=>s.includes('RESULT POI_RESOLVED')));console.log('PASS: stale viewport and failed detail rejected; confirmed detail accepted');})().catch(e=>{console.error(e);process.exitCode=1});
