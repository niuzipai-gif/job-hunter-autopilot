// Explicit profile and space are embedded into the script because ego does not inherit shell variables.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const args=process.argv.slice(2);
function option(name){const i=args.indexOf(name);return i<0?null:args[i+1]}
const profile=option('--profile'),space=option('--space'),output=option('--output-dir');
if ([profile,space,output].some(x=>x===undefined || (typeof x==='string' && (!x.trim() || x.startsWith('--'))))) {console.error('Usage: node scripts/run-preflight.cjs [--profile ID] [--space NAME] [--output-dir PATH]');process.exit(2)}
const source=fs.readFileSync(path.join(__dirname,'preflight.mjs'),'utf8');
const input='globalThis.EGO_PROFILE_ID = '+JSON.stringify(profile)+';\nglobalThis.EGO_SPACE_NAME = '+JSON.stringify(space)+';\nglobalThis.EGO_PREFLIGHT_OUTPUT_DIR = '+JSON.stringify(output)+';\n'+source;
const home=process.env.USERPROFILE||process.env.HOME||'';
const candidates=[path.join(process.env.APPDATA||'', 'npm','ego-browser.cmd'),path.join(home,'.local','share','ego','active_version_dir','ego-browser.exe')];
const executable=process.platform==='win32'?(candidates.find(f=>fs.existsSync(f))||'ego-browser.cmd'):'ego-browser';
const r=process.platform==='win32' && executable.toLowerCase().endsWith('.cmd')
 ? cp.spawnSync(process.env.ComSpec||'cmd.exe',['/d','/s','/c','""'+executable+'" nodejs"'],{input,encoding:'utf8',maxBuffer:1024*1024,windowsVerbatimArguments:true})
 : cp.spawnSync(executable,['nodejs'],{input,encoding:'utf8',maxBuffer:1024*1024});
if(r.stdout)process.stdout.write(r.stdout);if(r.stderr)process.stderr.write(r.stderr);if(r.error)console.error(r.error.message);process.exit(r.status??1);
