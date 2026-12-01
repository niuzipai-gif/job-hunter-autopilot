// 前置环境自检：ego-browser / BOSS 登录 / 高德登录 / 依赖 skill
// 用法：ego-browser nodejs < preflight.mjs
// 输出：PREFLIGHT_JSON {...}（供 agent 解析）

const fs = await import("node:fs/promises");
const os = await import("node:os");
const path = await import("node:path");
const { execSync } = await import("node:child_process");

const HOME = os.homedir();
const result = {
  timestamp: new Date().toISOString(),
  platform: process.platform,
  profile: { ok: false, id: null, note: "" },
  ego: { ok: false, path: null, note: "" },
  boss: { ok: false, url: null, note: "" },
  amap: { ok: false, url: null, note: "", required: false },
  egoSkill: { ok: false, path: null },
  overall: "FAIL",
};

// ---- 1) 找 ego-browser 可执行文件（三处候选）----
const candidates = [
  path.join(HOME, "bin", "ego-browser"),
  path.join(HOME, ".local", "share", "ego", "active_version_dir", "ego-browser.exe"),
  path.join(process.env.APPDATA || path.join(HOME, "AppData", "Roaming"), "npm", "ego-browser.cmd"),
];
for (const c of candidates) {
  try {
    const st = await fs.stat(c);
    if (st.isFile() || st.isSymbolicLink()) {
      result.ego.ok = true;
      result.ego.path = c;
      result.ego.note = "executable found";
      break;
    }
  } catch (e) { /* try next */ }
}

// ---- 2) 找 ego-browser skill ----
const skillCandidates = [
  path.join(HOME, ".workbuddy", "skills", "ego-browser", "SKILL.md"),
  path.join(HOME, ".claude", "skills", "ego-browser", "SKILL.md"),
  path.join(HOME, ".agents", "skills", "ego-browser", "SKILL.md"),
  path.join(HOME, ".codex", "skills", "ego-browser", "SKILL.md"),
];
for (const s of skillCandidates) {
  try { await fs.access(s); result.egoSkill.ok = true; result.egoSkill.path = s; break; } catch (e) {}
}

// ---- 3) BOSS / 高德 登录态（需 ego 环境）----
let task = null;
let page = null;
const hasEgoRuntime = typeof listTaskSpaces === "function";

if (hasEgoRuntime) {
  try {
    // Never fall back to a different browser profile: accounts may differ.
    const availableProfiles = await profiles();
    const requestedProfile = globalThis.EGO_PROFILE_ID || availableProfiles.find(p => p.isDefault)?.id;
    const selectedProfile = availableProfiles.find(p => p.id === requestedProfile);
    if (!selectedProfile) throw new Error("NO_SELECTED_PROFILE");
    result.profile = { ok: true, id: selectedProfile.id, note: "selected ego profile" };
    const all = await listTaskSpaces();
    const spaceName = globalThis.EGO_SPACE_NAME;
    const entry = all.find(s => s.profileId === selectedProfile.id &&
      (!spaceName || s.name === spaceName) &&
      (s.recentTabTitles || []).some(t => t.includes("BOSS")));
    result.space = { requested: spaceName || null, id: entry?.id ?? null };


    if (entry) {
      task = entry.ownership === "user" ? await claimTaskSpace(entry.id) : await taskSpace(entry.id);
      // Isolate the check in a new page; never navigate an existing user tab.
      page = await task.newPage();

      // BOSS
      await page.goto("https://www.zhipin.com/web/geek/chat", { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2500);
      const bossUrl = String(await page.url());
      result.boss.url = bossUrl;
      const bossEvidence = await page.evaluate(() => ({
        chatList: !!document.querySelector(".user-list"),
        chatArea: !!document.querySelector(".chat-conversation"),
        blocked: /扫码登录|安全验证|滑块验证|访问异常/.test(document.body?.innerText || "")
      }));
      result.boss.ok = bossUrl.includes("zhipin.com/web/geek/chat") && !bossUrl.includes("/web/user/") && bossEvidence.chatList && bossEvidence.chatArea && !bossEvidence.blocked;
      result.boss.note = result.boss.ok ? "chat page and conversation list confirmed" : "LOGIN_OR_PAGE_UNVERIFIED - inspect login and verification in browser";

      // 高德（只记录，是否必需由调用方决定）
      try {
        await page.goto("https://www.amap.com/", { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(2200);
        const amapUrl = String(await page.url());
        const amapBody = await page.evaluate(() => (document.body ? document.body.innerText : "").slice(0, 600));
        result.amap.url = amapUrl;
        result.amap.ok = !/登录|login/i.test(amapBody.slice(0, 200)) && !amapUrl.includes("login");
        result.amap.note = result.amap.ok ? "accessible" : "login wall detected or route feature needs login";
      } catch (e) {
        result.amap.note = "amap check skipped: " + e.message;
      }
      await page.close();
      page = null;
    } else {
      result.boss.note = "no BOSS tab in the selected profile or requested space";
    }
  } catch (e) {
    if (page) { try { await page.close(); } catch {} }
    result.boss.note = "ego runtime error: " + e.message;
  }
} else {
  result.boss.note = "not running inside ego-browser nodejs runtime - execute: ego-browser nodejs < preflight.mjs";
}

// ---- 4) 总判定 ----
const blockers = [];
if (!result.ego.ok) blockers.push("ego-browser executable missing");
if (!result.profile.ok) blockers.push("ego profile not selected");
if (!result.egoSkill.ok) blockers.push("ego-browser skill missing");
if (!result.boss.ok) blockers.push("BOSS chat not verified");
if (globalThis.REQUIRE_AMAP && !result.amap.ok) blockers.push("Amap not verified for route task");
result.overall = blockers.length === 0 ? "PASS" : "FAIL";
result.blockers = blockers;

console.log("PREFLIGHT_JSON " + JSON.stringify(result, null, 1));
console.log("\n=== 人读版 ===");
for (const [k, v] of Object.entries({ ego: result.ego, egoSkill: result.egoSkill, profile: result.profile, boss: result.boss, amap: result.amap })) {
  console.log(`${k.padEnd(9)} ${v.ok ? "OK  " : "FAIL"} ${v.note || v.path || ""}`);
}
console.log("OVERALL   " + result.overall);
if (blockers.length) console.log("BLOCKERS  " + blockers.join(" | "));
if (blockers.length) process.exitCode = 1;

try {
  const outputDir = globalThis.EGO_PREFLIGHT_OUTPUT_DIR || path.join(HOME, ".workbuddy", "job-hunter-preflight");
  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(path.join(outputDir, "last-result.json"), JSON.stringify(result, null, 1), "utf8");
} catch (e) {
  console.log("PREFLIGHT_LOG_WRITE_FAILED " + e.message);
}
