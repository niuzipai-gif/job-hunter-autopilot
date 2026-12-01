// Place lookup via ego-browser. The shell variables are not inherited by the ego runtime;
// use run-route.cjs to pass arguments, or edit the defaults below before running directly.
const FROM = globalThis.ROUTE_CONFIG?.from || "新生地铁站";
const TO = globalThis.ROUTE_CONFIG?.to || "百度国际大厦";
const availableProfiles = await profiles();
const profileId = globalThis.EGO_PROFILE_ID || availableProfiles.find(p => p.isDefault)?.id;
if (!availableProfiles.some(p => p.id === profileId)) throw new Error("NO_SELECTED_PROFILE");
console.log("EGO_PROFILE " + profileId);
const all = await listTaskSpaces();
const spaceName = globalThis.EGO_SPACE_NAME;
const inProfile = all.filter(s => s.ownership === "agent" && s.profileId === profileId && (!spaceName || s.name === spaceName));
const entry = inProfile.find(s => (s.recentTabTitles || []).some(t => t.includes("高德"))) || inProfile.find(s => (s.recentTabTitles || []).some(t => t.includes("BOSS")));
if (!entry) { console.log("NO_MAP_SPACE"); process.exitCode = 1; }
else {
 const task = await taskSpace(entry.id);
 async function searchPlace(keyword) {
  const page = await task.newPage();
  try {
   await page.goto("https://www.amap.com/", {waitUntil:"domcontentloaded",timeout:30000});
   await page.waitForTimeout(3500);
   const pos = await page.evaluate(() => { const el=document.querySelector("input"); if(!el)return null; const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; });
   if(!pos) throw new Error("SEARCH_INPUT_MISSING");
   await page.mouse.click(pos.x,pos.y);
   await page.keyboard.press("ControlOrMeta+A");
   await page.keyboard.type(keyword,{delay:55});
   await page.waitForTimeout(4000);
   const sug = await page.evaluate(() => { const el=document.querySelector(".sug-panel__content"); if(!el)return null; const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,text:(el.innerText||"").replace(/\s+/g," ").trim()}; });
   if (!sug || !sug.text.replace(/[()（）\s]/g, "").includes(keyword.replace(/[()（）\s]/g, ""))) return {keyword, status:"NO_MATCH", suggestion:sug?.text||null};
   await page.mouse.click(sug.x,sug.y);
   await page.waitForTimeout(3500);
   const result=await page.evaluate(() => {
    const url=location.href, text=(document.body?.innerText||"").slice(0,1500);
    const id=new URL(url).pathname.match(/^\/ssr\/place\/([A-Za-z0-9]+)$/)?.[1];
    const node=id ? document.getElementById("place-schema-"+id) : null;
    let schema=null;
    try { if(node) { const data=JSON.parse(node.textContent || "{}"); schema={name:data.name,longitude:data.geo?.longitude,latitude:data.geo?.latitude}; } } catch {}
    return {url,text,schema};
   });
   const params=new URL(result.url).searchParams;
   const geoobj=params.get("geoobj");
   const norm=x=>String(x||"").replace(/[()（）\s]/g, "");
   const lng=Number(result.schema?.longitude), lat=Number(result.schema?.latitude);
   const coordsOk=result.schema?.longitude != null && result.schema?.latitude != null && Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lng)<=180 && Math.abs(lat)<=90 && (lng!==0 || lat!==0);
   const verified = /\/ssr\/place\//.test(new URL(result.url).pathname) && norm(result.schema?.name).includes(norm(keyword)) && norm(result.text).includes(norm(keyword)) && !/未能获取|无法获取|抱歉|登录后查看/.test(result.text) && coordsOk;
   return {keyword,status:verified?"MATCHED":"UNVERIFIED",suggestion:sug.text,url:result.url,geoobj,coordinates:verified?{longitude:lng,latitude:lat,source:"amap_place_schema"}:null,detail:result.text.slice(0,500)};
  } finally { try {await page.close()} catch {} }
 }
 try {
  console.log("ROUTE "+FROM+" -> "+TO);
  const from=await searchPlace(FROM); console.log("FROM "+JSON.stringify(from));
  const to=await searchPlace(TO); console.log("TO "+JSON.stringify(to));
  console.log("POI_COORDINATES "+JSON.stringify(to.coordinates||null));
  console.log("GEOOBJ_VIEWPORT "+JSON.stringify(to.geoobj||null));
  console.log("ROUTE_DETAIL_UNAVAILABLE (地点查询不等于通勤路线或时长)");
  const ok=from.status==="MATCHED" && to.status==="MATCHED" && Boolean(from.coordinates) && Boolean(to.coordinates);
  console.log("RESULT "+(ok?"POI_RESOLVED":"POI_FAILED"));
  if(!ok) process.exitCode=1;
 } catch(e) {console.log("SEARCH_ERR "+e.message);console.log("RESULT POI_FAILED");process.exitCode=1;}
}
