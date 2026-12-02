// round-04.mjs — 投递核心：立即沟通 → VERIFY → 定制首句 → 随机间隔
// 复制后改 OUT / PROFILE_ID / ZT_URL / candidates 数组

const fs = await import("node:fs/promises");
const OUT = "REPLACE_WITH_ABSOLUTE_WORK_DIRECTORY";
const PROFILE_ID = "REPLACE_WITH_YOUR_PROFILE_ID";
const SPACE_NAME = "REPLACE_WITH_YOUR_SPACE_NAME";
const ZT_URL = "";  // 改成客户自己的，不要就删掉 ZT 后缀
const ZT = "想更了解我可以看我的 ZT.AI：" + ZT_URL;

if (OUT.startsWith("REPLACE_") || PROFILE_ID.startsWith("REPLACE_") || SPACE_NAME.startsWith("REPLACE_")) throw new Error("EDIT_TEMPLATE_CONFIGURATION");

// round-01 writes kw-order.json; older/custom workflows may supply meta.json.
// Only fall back on a missing file: malformed or unreadable meta.json must fail.
let meta;
try {
  meta = JSON.parse(await fs.readFile(OUT + "/meta.json", "utf8"));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
  meta = JSON.parse(await fs.readFile(OUT + "/kw-order.json", "utf8"));
}
const TARGET = meta.targetCount;
console.log("TARGET_COUNT " + TARGET);

// candidates: [{jid, company, keys:[], phrase:"岗位关键词", brief:"", msg:"定制首句" + ZT}]
const candidates = JSON.parse(await fs.readFile(OUT + "/candidates-to-apply.json", "utf8"));
// Validate all external inputs before opening or contacting any job.
if (!Number.isInteger(TARGET) || TARGET < 1) throw new Error("INVALID_TARGET_COUNT");
if (!Array.isArray(candidates)) throw new Error("INVALID_CANDIDATES");
for (const [index, c] of candidates.entries()) {
  const nonempty = value => typeof value === "string" && value.trim().length > 0;
  if (!c || !nonempty(c.jid) || !/^[A-Za-z0-9_-]+$/.test(c.jid) ||
      !nonempty(c.company) || !Array.isArray(c.keys) || c.keys.length === 0 ||
      c.keys.some(k => !nonempty(k)) || !nonempty(c.phrase) || !nonempty(c.msg)) {
    throw new Error(`INVALID_CANDIDATE index=${index}`);
  }
}

// This local journal prevents blind retries within the same work directory.
// It does not replace an atomic cross-round lock or a shared application ledger.
const journalPath = OUT + "/contact-attempts.jsonl";
let priorJournal = "";
try { priorJournal = await fs.readFile(journalPath, "utf8"); }
catch (e) { if (e.code !== "ENOENT") throw e; }
const attempted = new Set();
for (const line of priorJournal.split(/\r?\n/).filter(Boolean)) {
  const event = JSON.parse(line);
  if (event.kind === "contact_attempt") attempted.add(event.jid);
}
const appendEvent = async event => fs.appendFile(journalPath, JSON.stringify({ ...event, at: new Date().toISOString() }) + "\n", "utf8");

const all = await listTaskSpaces();
const entry = all.find((s) => s.profileId === PROFILE_ID && s.name === SPACE_NAME &&
  (s.recentTabTitles || []).some((t) => t.includes("BOSS")));
if (!entry) { console.log("FATAL_NO_SPACE"); process.exit(1); }
let task = entry.ownership === "user" ? await claimTaskSpace(entry.id) : await taskSpace(entry.id);
let page = null;
try { const m = await task.pages(); if (m && m.length) page = m[0]; } catch (e) {}
if (!page) { const tabs = await task.tabs(); const a = tabs.find((t) => t.active) || tabs[0]; page = a ? await task.adopt(a.page) : await task.newPage(); }

const report = [];
let sent = 0;

for (const j of candidates) {
  if (sent >= TARGET) { console.log("TARGET_REACHED at " + j.company); break; }
  if (attempted.has(j.jid)) { report.push({ company: j.company, jid: j.jid, status: "skip_prior_attempt_requires_reconciliation" }); continue; }
  console.log("\n### APPLY " + j.company + " | " + (j.brief || ""));

  await page.goto("https://www.zhipin.com/job_detail/" + j.jid + ".html");
  await page.waitForTimeout(2300 + Math.floor(Math.random() * 1500));
  if (String(await page.url()).includes("/web/user/")) { console.log("LOGIN_EXPIRED"); process.exit(2); }

  // 按钮状态判断：「立即沟通」才投；「继续沟通」= 已联系过，跳过
  const st = await page.evaluate(() => {
    const g = (s) => { const e = document.querySelector(s); return e ? (e.innerText || "").trim() : ""; };
    const btn = document.querySelector("a.btn.btn-startchat, .btn-startchat");
    const jobText = [".job-banner", ".company-info", ".job-company"]
      .map(g).filter(Boolean).join(" | ");
    return { salary: g(".job-banner .salary"), area: g(".job-banner .text-city, .location-address"), btn: btn ? btn.innerText.trim() : "NO_BTN", jobText };
  });
  console.log("CHECK " + st.salary + " | " + st.area + " | BTN=" + st.btn);
  if (st.btn !== "立即沟通") { report.push({ company: j.company, status: "skip_button_unavailable" }); continue; }
  // Clicking the button can itself initiate contact: verify this job first.
  if (!j.keys.some(k => st.jobText.includes(k)) || !st.jobText.includes(j.phrase)) {
    console.log("ABORT_WRONG_JOB: company or job title was not verified");
    report.push({ company: j.company, status: "abort_wrong_job" });
    continue;
  }

  // ★必须先 scrollIntoView + 等 ≥600ms，再取坐标点击
  const rect = await page.evaluate(() => {
    const btn = document.querySelector("a.btn.btn-startchat, .btn-startchat");
    if (!btn) return null;
    btn.scrollIntoView({ block: "center" });
    const r = btn.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  });
  if (!rect || !rect.x) { report.push({ company: j.company, status: "no_btn_rect" }); continue; }
  await page.waitForTimeout(680 + Math.floor(Math.random() * 500));
  // Clicking may immediately send a greeting: persist intent before the click.
  await appendEvent({ kind: "contact_attempt", jid: j.jid, company: j.company });
  attempted.add(j.jid);
  await page.mouse.click(rect.x, rect.y);
  await page.waitForTimeout(3400 + Math.floor(Math.random() * 1800));

  await page.goto("https://www.zhipin.com/web/geek/chat");
  await page.waitForTimeout(2900 + Math.floor(Math.random() * 1600));

  // 找会话（.friend-content-warp 才是正确选择器）
  let item = null;
  for (const k of j.keys) {
    item = await page.evaluate((key) => {
      const nodes = Array.from(document.querySelectorAll(".user-list .friend-content-warp, .friend-content-warp"));
      const hit = nodes.find((n) => (n.innerText || "").includes(key));
      if (!hit) return null;
      hit.scrollIntoView({ block: "center" });
      const r = hit.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    }, k);
    if (item) break;
  }
  if (!item) { report.push({ company: j.company, status: "abort_no_conversation" }); await appendEvent({ kind: "unverified", jid: j.jid, reason: "no_conversation" }); break; }
  await page.mouse.move(item.x, item.y);
  await page.waitForTimeout(220);
  await page.mouse.click(item.x, item.y);
  await page.waitForTimeout(2200 + Math.floor(Math.random() * 1100));

  // ★VERIFY：只取 .chat-conversation innerText 前 130 字（不要读整页！）
  const verify = await page.evaluate(() => {
    const c = document.querySelector(".chat-conversation");
    const head = c ? (c.innerText || "").replace(/\n+/g, " | ").slice(0, 130) : "NONE";
    const inp = document.querySelector("#chat-input");
    const r = inp ? inp.getBoundingClientRect() : null;
    return { head, hasInput: !!inp, rect: r ? { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } : null };
  });
  const keyOk = j.keys.some((k) => verify.head.includes(k));
  if (!keyOk || !verify.head.includes(j.phrase)) {
    console.log("ABORT_WRONG_CONVERSATION " + verify.head.slice(0, 80));
    report.push({ company: j.company, status: "abort_verify", head: verify.head.slice(0, 90) });
    await appendEvent({ kind: "unverified", jid: j.jid, reason: "wrong_conversation" });
    break;
  }
  if (!verify.hasInput || !verify.rect) { report.push({ company: j.company, status: "abort_no_input" }); await appendEvent({ kind: "unverified", jid: j.jid, reason: "no_input" }); break; }
  console.log("VERIFY_OK");

  const countOccurrences = (text, needle) => needle ? text.split(needle).length - 1 : 0;
  const beforeText = await page.evaluate(() => {
    const clone = document.querySelector(".chat-conversation")?.cloneNode(true);
    clone?.querySelectorAll("#chat-input, [contenteditable=true]").forEach(n => n.remove());
    return clone?.textContent || "";
  });
  const beforeCount = countOccurrences(beforeText, j.msg);
  await page.mouse.click(verify.rect.x, verify.rect.y);
  await page.waitForTimeout(620 + Math.floor(Math.random() * 480));
  // ★contenteditable 必须 keyboard.type，不能 fill
  await page.keyboard.type(j.msg, { delay: 40 + Math.floor(Math.random() * 30) });
  await page.waitForTimeout(700 + Math.floor(Math.random() * 600));
  const typed = await page.evaluate(() => { const i = document.querySelector("#chat-input"); return i ? (i.innerText || "") : ""; });
  if (typed.trim() !== j.msg.trim()) {
    report.push({ company: j.company, status: "abort_typed_mismatch" });
    await appendEvent({ kind: "unverified", jid: j.jid, reason: "typed_mismatch" });
    console.log("ABORT_TYPED_MISMATCH: stop; inspect the unsent draft");
    break;
  }
  await page.keyboard.press("Enter");
  await page.waitForTimeout(2800 + Math.floor(Math.random() * 1400));

  const echo = await page.evaluate((m) => {
    const rec = document.querySelector(".chat-conversation");
    const clone = rec?.cloneNode(true);
    clone?.querySelectorAll("#chat-input, [contenteditable=true]").forEach(n => n.remove());
    const body = clone ? (clone.textContent || "") : "";
    const input = document.querySelector("#chat-input");
    return { text: body, inputText: input ? (input.innerText || "") : null, hasZT: false };
  }, j.msg);
  echo.ok = echo.inputText !== null && echo.inputText.trim() === "" && countOccurrences(echo.text, j.msg) > beforeCount;
  console.log("SENT_ECHO " + echo.ok + " ZT " + echo.hasZT);
  if (echo.ok) sent++;
  report.push({ company: j.company, status: echo.ok ? "sent" : "sent_unverified", salary: st.salary, area: st.area, jid: j.jid, zt: echo.hasZT });
  await appendEvent({ kind: echo.ok ? "sent_verified" : "unverified", jid: j.jid });
  if (!echo.ok) { console.log("STOP_UNVERIFIED: reconcile before continuing"); break; }

  // ★每家随机间隔 5-20 秒
  const gap = 5000 + Math.floor(Math.random() * 15000);
  console.log("GAP_MS " + gap);
  await page.waitForTimeout(gap);
}

console.log("SENT_TOTAL " + sent);
await fs.writeFile(OUT + "/apply-report.json", JSON.stringify({ sent, target: TARGET, report }, null, 1), "utf8");
