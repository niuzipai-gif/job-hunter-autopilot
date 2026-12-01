// Run locally so route arguments can be embedded in the script sent to ego.
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const args = process.argv.slice(2);
function option(name, fallback) { const i=args.indexOf(name); return i < 0 ? fallback : args[i+1]; }
const from=option('--from','新生地铁站');
const to=option('--to',null);
if (!to || !from || to.startsWith('--') || from.startsWith('--')) {console.error('Usage: node scripts/run-route.cjs --to <目的地> [--from <起点>]');process.exit(2);}
const source=fs.readFileSync(path.join(__dirname,'route-check.mjs'),'utf8');
const input='globalThis.ROUTE_CONFIG = '+JSON.stringify({from,to})+';\n'+source;
const executable=process.platform==='win32' ? path.join(process.env.APPDATA||'', 'npm','ego-browser.cmd') : 'ego-browser';
const result=process.platform==='win32'
 ? cp.spawnSync(process.env.ComSpec||'cmd.exe',['/d','/s','/c','""'+executable+'" nodejs"'],{input,encoding:'utf8',maxBuffer:1024*1024,windowsVerbatimArguments:true})
 : cp.spawnSync(executable,['nodejs'],{input,encoding:'utf8',maxBuffer:1024*1024});
if(result.stdout)process.stdout.write(result.stdout); if(result.stderr)process.stderr.write(result.stderr);
if(result.error)console.error(result.error.message);
process.exit(result.status ?? 1);
