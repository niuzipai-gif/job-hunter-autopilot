const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const script=fs.readFileSync(path.join(__dirname,'../scripts/run-route.cjs'),'utf8'); let captured=null;const stop={};
const fakeProcess={argv:['node','run-route.cjs','--from','起点甲','--to','目的地乙'],platform:'win32',env:{APPDATA:'C:\\Users\\test\\AppData\\Roaming',ComSpec:'cmd.exe'},stdout:{write:()=>{}},stderr:{write:()=>{}},exit:n=>{throw {marker:stop,code:n}}};
const sandbox={__dirname:path.join(__dirname,'../scripts'),process:fakeProcess,console,require:name=>name==='node:child_process'?{spawnSync:(cmd,args,options)=>{captured={cmd,args,options};return {status:0,stdout:'',stderr:''}}}:require(name)};
try{vm.runInNewContext(script,sandbox)}catch(e){if(e.marker!==stop)throw e;assert.equal(e.code,0)}
assert.ok(captured.options.input.includes('"from":"起点甲"'));assert.ok(captured.options.input.includes('"to":"目的地乙"'));assert.ok(captured.options.input.includes('listTaskSpaces'));
console.log('PASS: route arguments reach ego script without relying on inherited environment');
