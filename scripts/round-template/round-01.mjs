// round-01.mjs — 动态解析空间 + 反风控随机延迟 + 会话基线
// 复制本文件到工作目录，改 OUT / PROFILE_ID / KW_POOL / PREV_START / ROUND_LABEL

const fs = await import("node:fs/promises");
const OUT = "REPLACE_WITH_ABSOLUTE_WORK_DIRECTORY";
const PROFILE_ID = "REPLACE_WITH_YOUR_PROFILE_ID";
const SPACE_NAME = "REPLACE_WITH_YOUR_SPACE_NAME";           // 改成客户实际 profile
const KW_POOL = ["AI产品经理", "跨境新品开发", "AI提效", "选品开发", "产品开发专员"];
const PREV_START = "NONE";                // 上一轮的起始词，避免撞车
const ROUND_LABEL = "ROUND";

if (OUT.startsWith("REPLACE_") || PROFILE_ID.startsWith("REPLACE_") || SPACE_NAME.startsWith("REPLACE_")) throw new Error("EDIT_TEMPLATE_CONFIGURATION");

const started = new Date();
console.log("ROUND_START " + started.toISOString());

// ---- 动态解析空间（绝不写死 id）----
const all = await listTaskSpaces();
const entry = all.find((s) => s.profileId === PROFILE_ID && s.name === SPACE_NAME &&
  (s.recentTabTitles || []).some((t) => t.includes("BOSS")));
if (!entry) { console.log("FATAL_NO_SPACE"); process.exit(1); }
let task = entry.ownership === "user" ? await claimTaskSpace(entry.id) : await taskSpace(entry.id);
let page = null;
try { const m = await task.pages(); if (m && m.length) page = m[0]; } catch (e) {}
if (!page) { const tabs = await task.tabs(); const a = tabs.find((t) => t.active) || tabs[0]; page = a ? await task.adopt(a.page) : await task.newPage(); }
console.log("SPACE_ID " + task.spaceId + " PAGE " + page.label);

await page.goto("https://www.zhipin.com/web/geek/chat");
await page.waitForTimeout(2400 + Math.floor(Math.random() * 1600));
const url = String(await page.url());
if (url.includes("/web/user/")) { console.log("LOGIN_EXPIRED"); process.exit(2); }

// ---- ★反风控：开轮随机延迟 45-240 秒 ----
const now = new Date();
const mins = now.getMinutes();
const nearHour = mins >= 57 || mins <= 3;
const nearHalf = mins >= 27 && mins <= 33;
const baseDelay = 45000 + Math.floor(Math.random() * 195000);
const extra = (nearHour || nearHalf) ? 60000 + Math.floor(Math.random() * 120000) : 0;
const totalDelay = baseDelay + extra;
console.log("HOUR_NEAR " + (nearHour || nearHalf) + " BASE " + baseDelay + " EXTRA " + extra + " TOTAL " + totalDelay);
await page.waitForTimeout(totalDelay);
if (String(await page.url()).includes("/web/user/")) { console.log("LOGIN_EXPIRED"); process.exit(2); }

// ---- 会话列表随机滚动 ----
const rolls = 1 + Math.floor(Math.random() * 3);
for (let i = 0; i < rolls; i++) {
  await page.evaluate(() => window.scrollBy(0, 250 + Math.floor(Math.random() * 750)));
  await page.waitForTimeout(300 + Math.floor(Math.random() * 900));
}
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(500);

const chat = await page.evaluate(() => {
  const out = [];
  const seen = new Set();
  document.querySelectorAll(".user-list .friend-content-warp, .friend-content-warp").forEach((n) => {
    const t = (n.innerText || "").replace(/\n+/g, " | ").trim();
    const key = t.slice(0, 60);
    if (!t || seen.has(key)) return;
    seen.add(key);
    const r = n.getBoundingClientRect();
    out.push({ text: t.slice(0, 220), y: Math.round(r.top + r.height / 2) });
  });
  return out;
});
await fs.writeFile(OUT + "/chatlist.json", JSON.stringify(chat, null, 1), "utf8");
console.log("CHATLIST_COUNT " + chat.length);

// ---- 关键词 shuffle + 起始词避撞 ----
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const kws = shuffle(KW_POOL);
if (kws[0] === PREV_START) {
  const t = kws[0]; kws[0] = kws[1]; kws[1] = t;
  console.log("KW_START_SWAPPED");
}
// ★数量由用户指标决定，这里给 8-10，不要擅自下调
const targetCount = 8 + Math.floor(Math.random() * 3);
await fs.writeFile(OUT + "/kw-order.json", JSON.stringify({ kws, targetCount, prevStart: PREV_START }, null, 1), "utf8");
console.log("TARGET_COUNT " + targetCount);
console.log("KW_ORDER " + JSON.stringify(kws));
console.log("STEP1_DONE elapsed=" + Math.round((Date.now() - started.getTime()) / 1000) + "s");
