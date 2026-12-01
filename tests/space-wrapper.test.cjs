const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
for(const [scriptName, args, expected] of [
 ['run-preflight.cjs',['--profile','Profile 3','--space','专用测试'],['globalThis.EGO_PROFILE_ID = "Profile 3"','globalThis.EGO_SPACE_NAME = "专用测试"']],
 ['run-route.cjs',['--profile','Profile 3','--space','专用测试','--to','目的地'],['globalThis.EGO_PROFILE_ID = "Profile 3"','globalThis.EGO_SPACE_NAME = "专用测试"','"to":"目的地"']]
]) {
 const script=fs.readFileSync(path.join(__dirname,'../scripts',scriptName),'utf8');let captured=null;const stop={};
 const fakeProcess={argv:['node',scriptName,...args],platform:'win32',env:{APPDATA:'C:\\Fake\\Roaming',ComSpec:'cmd.exe'},stdout:{write:()=>{}},stderr:{write:()=>{}},exit:n=>{throw {marker:stop,code:n}}};
 const box={__dirname:path.join(__dirname,'../scripts'),process:fakeProcess,console,require:n=>n==='node:child_process'?{spawnSync:(cmd,a,o)=>{captured={cmd,a,o};return {status:0}}}:require(n)};
 try{vm.runInNewContext(script,box)}catch(e){if(e.marker!==stop)throw e;assert.equal(e.code,0)}
 for(const piece of expected)assert(captured.o.input.includes(piece),scriptName+' missing '+piece);
}
console.log('PASS: explicit profile and exact space reach both ego scripts');
