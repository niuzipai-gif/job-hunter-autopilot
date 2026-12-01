#!/usr/bin/env node
'use strict';
// Plan only: this script does not create, change, or execute scheduled tasks.
const crypto=require('node:crypto');
function parse(argv){const m={};for(let i=0;i<argv.length;i+=2){const k=argv[i],v=argv[i+1];if(!k?.startsWith('--')||v===undefined||v.startsWith('--')||Object.hasOwn(m,k))throw Error('参数应为不重复的 --名称 值');m[k]=v}return m}
function integer(v,label){const n=Number(v);if(!Number.isSafeInteger(n)||n<1)throw Error(label+'必须为正整数');return n}
function clock(s){if(!/^\d{2}:\d{2}$/.test(s))throw Error('时间格式必须为 HH:MM');const [h,m]=s.split(':').map(Number);if(h>23||m>59)throw Error('时间无效');return h*60+m}
function plan(m){
 const {date,times,close,target,per,max,profile,space,workdir,tz}=m;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||Number.isNaN(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('日期无效');
 if(!times||!close||![profile,space,workdir,tz].every(x=>typeof x==='string'&&x.trim()))throw Error('缺少时间、时区、浏览器配置、空间或工作目录');
 try{new Intl.DateTimeFormat('en',{timeZone:tz})}catch{throw Error('无效时区')}
 const targetNum=integer(target,'全天目标'),perNum=integer(per,'每轮目标'),maxNum=integer(max,'每轮上限');if(maxNum<perNum)throw Error('每轮上限低于每轮目标');
 const list=times.split(',').map(x=>x.trim());if(!list.length)throw Error('没有投递轮次');const n=list.map(clock);if(n.some((v,i)=>i>0&&v<=n[i-1]))throw Error('轮次必须不重复且按时间递增');if(clock(close)<=n[n.length-1])throw Error('收尾必须晚于最后投递轮次');
 if(list.length*perNum<targetNum)throw Error('按每轮目标计算，排班容量不足以达到全天目标');
 const spaceText=`必须在用户指定的本机设备执行，使用浏览器配置 ${profile} 和专用空间 ${space}；空间不存在或账号不符时停止，不切换账号，不使用其他空间。`;
 const ledger=`工作目录 ${workdir}：先读当天作业说明、追加式账本和运行锁，按真实成功结果去重，核对今日累计与剩余缺口；并发或上一轮状态不明时不得重复投递。`;
 const rows=list.map((time,i)=>{const key=crypto.createHash('sha256').update(JSON.stringify([date,tz,profile,space,time])).digest('hex').slice(0,16);return {key,name:`求职 ${date} ${time} 第${i+1}轮`,type:'once',scheduled_at:`${date}T${time}:00`,timezone:tz,run_environment:'local',kind:'application',target:perNum,max_target:maxNum,prompt:`执行 ${date} ${time} 第 ${i+1}/${list.length} 轮，全天最低 ${targetNum} 家，本轮目标 ${perNum} 家，落后时最多 ${maxNum} 家。${spaceText}${ledger}追加 START，按用户已授权范围先处理回信与简历请求，再按筛选条件核验岗位、去重并投递；不得擅自放宽条件或编造事实。每家核对公司岗位与发送回执；验证码、限流或登录失效时立即停止并报告。按实际结果追加账本和日志，正常或异常均追加 END，报告本轮结果、今日累计、缺口和待确认面试。`}});
 const key=crypto.createHash('sha256').update(JSON.stringify([date,tz,profile,space,close,'close'])).digest('hex').slice(0,16);
 rows.push({key,name:`求职 ${date} ${close} 收尾`,type:'once',scheduled_at:`${date}T${close}:00`,timezone:tz,run_environment:'local',kind:'close',target:0,prompt:`执行 ${date} ${close} 收尾轮，不投新岗位。${spaceText}${ledger}追加 START，按授权检查未处理回信与简历请求；先读取既有面试置顶池和跟进清单，核实新邀约、旧面试是否发生及反馈，保留未完结事项。全天汇报第一段为★面试置顶池，按已确认时间、明确邀请待本人决定、模糊意向排序，逐项写公司岗位、时间、地点或方式、进展、下一步及待本人决定事项；未知标待核实，无法核查说明原因；没有已核实邀约也如实写明。对已核实的面试邀约核对公司、岗位及会话，在BOSS会话右侧点三个点并选择置顶；已置顶或菜单显示取消置顶时保持，操作后回读置顶状态，无法确认则报告，不取消其他会话置顶。邀请卡不代同意或约时间。逐轮核对成功、失败、跳过、回信和今日累计，对照全天最低 ${targetNum} 家计算缺口；汇总问题与次日建议，正常或异常均追加 END。`});
 return {schema_version:1,plan_only:true,date,timezone:tz,daily_minimum:targetNum,planned_rounds:list.length,planned_capacity:list.length*perNum,close_time:close,jobs:rows};
}
if(require.main===module){try{const a=parse(process.argv.slice(2));const allowed=['--date','--times','--close','--target','--per-round','--max-round','--profile','--space','--workdir','--timezone'];for(const k of Object.keys(a))if(!allowed.includes(k))throw Error('未知参数 '+k);console.log(JSON.stringify(plan({date:a['--date'],times:a['--times'],close:a['--close'],target:a['--target'],per:a['--per-round'],max:a['--max-round'],profile:a['--profile'],space:a['--space'],workdir:a['--workdir'],tz:a['--timezone']||'Asia/Shanghai'}),null,2))}catch(e){console.error('PLAN_ERROR '+e.message);process.exitCode=1}}
module.exports={plan};
