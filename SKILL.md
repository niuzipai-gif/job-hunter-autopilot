---
name: job-hunter-autopilot
description: 用 ego-browser 驱动 BOSS 直聘的整套求职自动化流程，含前置环境自检（ego lite / BOSS 登录 / 高德地图登录）、反风控排班、多轮投递、话术校验、附件简历代发、面试置顶池、消息跟进、通勤路线核验。当用户要求"自动找工作/自动投 BOSS/批量投递/设置求职轮次/回 HR 消息/查通勤路线"，或提到 BOSS 直聘求职代管时使用。适用于可运行 ego-browser 并具备所需浏览器访问权限的 agent；部分流程需要按用户需求编写和核验。
---

# BOSS 求职自动化工作流

## 用途

把"找工作"这件事变成可重复执行的自动化流水线：前置检查 → 建作业说明 → 排班 → 多轮投递 → 消息跟进 → 附件代发 → 每日汇总。全部通过 ego-browser 操作真实网页，不依赖浏览器插件的截图点击。

## 何时使用

- 用户要求"自动投 BOSS / 批量投递 / 帮我找工作 / 设置求职轮次"
- 用户要求"回 HR 消息 / 处理简历请求卡 / 查有没有面试邀请"
- 用户要求"算某条通勤路线 / 面试地点能不能地铁到"
- 用户提到"BOSS 求职代管 / 投递任务 / 今天投了多少家"

## 第一优先级：前置环境自检（未通过不得投岗）

**收到任何求职任务，先跑 `scripts/preflight.mjs`**。多配置或指定空间时，优先使用 `node scripts/run-preflight.cjs --profile "配置ID" --space "空间名"`，脚本会严格限定范围。它依次检查：

1. **ego-browser 可执行**：三处候选路径依次尝试（bash 转发 / Windows PATH / npm cmd）。
2. **BOSS 已登录**：打开 `/web/geek/chat`，若跳 `/web/user/` 则判 `LOGIN_EXPIRED`。
3. **高德地图可访问**：仅做页面可访问性检查，不证明已登录；路线任务必须实际核验目标地点与结果。
4. **依赖 skill 就位**：`ego-browser` skill 必须存在；缺失时提示用户安装。

预检失败时：缺 ego → 引导安装 ego lite 后停止；缺 BOSS 登录 → 要求用户本人扫码登录后重试，**不要绕过**；缺高德登录且任务需要路线 → 要求登录或明确告知跳过路线核验。

预检通过只代表基本环境可用；遇验证码、限流、无法确认登录或路线结果时停止相应操作，并记录原因。

## 三条最重要的纪律

### 1. 数量指标由用户定，不得擅自下调
用户说投 95 家就是 95 家。反风控的正确做法是**在满足数量前提下把行为做得像人**，不是砍量。池子不够时可尝试长尾词和相关职位；地区、薪资等筛选条件必须遵循用户授权，不能为凑数擅自放宽。不足时记录原因。

### 2. 反风控四件套每轮必做
- 开轮随机延迟 **45-240 秒**（`45000 + Math.floor(Math.random()*195000)`），打印实际值；
- 关键词数组 **shuffle**，起始词不与上一轮撞车；
- 每投一家随机等 **5-20 秒**；
- 动作顺序交替（先投后清 / 只投 / 先清后投 / 全量扫后投）。

排班以用户指定的时间、目标和实际执行时长为准；随机延迟不保证避免风控，出现验证码、限流或异常立即停止。详见 `references/anti-detection.md`。

### 3. 绝不冒充用户表态
面试时间、能否接受大小周/通勤、是否愿意去、offer 接不接——**只登记，不代答**。助手只回答对方提出的事实性问题（学历、到岗时间、薪资期望、通勤事实）。

## 标准工作流

### Step 1 — 建四份工作文件（每日）
| 文件 | 作用 |
|---|---|
| `BOSS_AUTOPILOT_YYYYMMDD.md` | 当日作业说明：自检项、筛选门槛、话术铁律、事实边界、面试置顶池 |
| `BOSS_ROUND_LOCK_YYYYMMDD.md` | 轮次执行记录：START/END 配对；不是原子锁，必须另有可靠互斥 |
| `YYYY-MM-DD.md` | 当日日志：每轮实际投递、回复、附件、耗时、随机延迟值 |
| `FOLLOWUP_YYYYMMDD.md` | 跟进清单：待回复 / 等电话 / 待确认 |

模板见 `assets/`。

### Step 2 — 安排次日任务

以用户确认的日期、时区、全天目标、账号和空间为准，先读取现有任务防止重复。按 WorkBuddy 的参考方式，为每一投递轮建立独立一次性定时任务，每轮写清日期时间、账号空间、目标、作业说明、START/END、跟进、筛选、去重、记录和异常处理；再建立一条不投递的独立收尾任务。全天最低目标和计划容量须分别计算，实际达成以回执和账本为准。

必须用当前宿主的定时工具真正创建，并逐条回读 ID、触发时间、启用状态、执行设备和提示词；口头时间表、`UNTIL` 截止时间或模型声称创建成功都不算实际任务。工具不可用、结果不可回读或旧任务可能重复时停止并报告。具体流程与可验证计划生成器见 `references/scheduling.md` 和 `scripts/schedule-plan.cjs`；计划文件本身不会创建任务。

### Step 3 — 执行单轮
每个 ego-browser 脚本独立成文件，写到工作目录下 `round-NN.mjs`，**每轮新文件，不改旧文件重跑**。标准五步：
1. `round-01.mjs` — 动态解析空间 + 随机延迟 + 会话基线；
2. `round-02-search.mjs` — 关键词搜索 + 卡片初筛；
3. `round-03-detail.mjs` — 详情页读真实薪资/JD/按钮状态；
4. `round-04-apply.mjs` — 立即沟通 + VERIFY + 定制首句 + 间隔；
5. `round-05-scan.mjs` — 全量扫会话，处理附件卡/未回提问/面试邀请。

`scripts/round-template/` 仅包含 01 和 04 两个示例骨架，并非完整流水线；运行前必须在两个模板中配置 `OUT`、`PROFILE_ID`、`SPACE_NAME`，并在第 01 阶段明确填写 `TARGET_COUNT` 和经用户确认的 `KW_POOL`；02/03/05 以及 `candidates-to-apply.json` 需由执行者按任务编写并核验。第 04 阶段优先读取 `meta.json`，该文件不存在时读取第 01 阶段生成的 `kw-order.json`。第 04 阶段在点击可能直接发送招呼的「立即沟通」前，会先在当前工作目录追加尝试记录，已记录的岗位不会盲目重试；它不能替代跨轮共享账本和原子互斥。异常或回执不明时停止，先核实实际会话。未经实际验证不要声称可一键运行。

### Step 4 — 收尾
- 追加 `END <轮次> <ISO>` 到锁文件，异常写 `END interrupted=<原因>`；
- 日志追加本轮实际数据（含随机延迟值、实际投递数、跳过原因）；
- 收尾轮先读取既有面试置顶池和跟进清单，核对新邀约、既有面试是否发生及反馈；在 BOSS 逐个核实对应会话，点击会话右侧「⋯」并选择「置顶」；已置顶的不重复切换，操作后回读确认，失败如实记录；全天汇报第一段必须是 **★面试置顶池**，逐条写明公司、岗位、邀请/面试时间、地点或方式、当前状态、下一步和待本人决定事项；未知标待核实，不要覆盖或遗漏旧条目。无邀约或无法核实也要如实写明。详见 `references/scheduling.md`。

## 关键操作要点（踩过坑的）

### 空间解析（绝不写死 id）
ego 重启后 space id 会变。先确认用户指定的浏览器配置；未指定时使用当前默认配置，只在该配置下按 BOSS 标签解析，不能跨账号回退：

```js
const all = await listTaskSpaces();
const selectedId = (await profiles()).find((p) => p.isDefault)?.id;
if (!selectedId) throw new Error("NO_SELECTED_PROFILE");
const requestedName = globalThis.EGO_SPACE_NAME; // 用户指定空间时必须传入
const entry = all.find((s) => s.profileId === selectedId &&
  (!requestedName || s.name === requestedName) &&
  (s.recentTabTitles || []).some((t) => t.includes("BOSS")));
if (!entry) throw new Error("NO_BOSS_IN_SELECTED_PROFILE");
let task = entry.ownership === "user" ? await claimTaskSpace(entry.id) : await taskSpace(entry.id);
let page = null;
try { const m = await task.pages(); if (m && m.length) page = m[0]; } catch (e) {}
if (!page) { const tabs = await task.tabs(); const a = tabs.find((t) => t.active) || tabs[0]; page = a ? await task.adopt(a.page) : await task.newPage(); }
```

### 发消息
- `#chat-input` 是 contenteditable，**`page.fill` 无效**，必须坐标点击后 `page.keyboard.type(text,{delay:40-70})` + `Enter`；
- **VERIFY 只取 `.chat-conversation` innerText 前 130 字**（`.chat-user-info`/`.chat-title` 已失效），公司名 + 岗位词必须同时命中；读整页 innerText 会因左侧列表含公司名而假阳性错发；
- `a.btn.btn-startchat` 先 `scrollIntoView({block:'center'})` → 等 ≥600ms → 再取坐标点击。

### 附件简历代发（助手职责）
仅在用户已明确授权代发、简历版本已确认时：对方发「我想要一份您的附件简历，您是否同意」→ 核验后发送；否则记录并等待用户处理。
坐标点开会话 → 工具栏「发简历」→ `li.list-item` 点**行中心** → 点 `button.btn-confirm`（不要点 `btn-send disabled`）→ 复核会话出现「已发送给Boss」。**不需要先点卡片的「同意」**。
按岗位选版本：AI/智能体岗发 AI 版，跨境/产品开发岗发跨境版。

### 面试邀请卡
核实后登记进置顶池，并在 BOSS 里对对应会话点右侧「⋯」→「置顶」，回读确认；已置顶则保持。**不点同意、不代定时间**。面试时间必须本人回。

## 地点和路线核验（高德）

在本机 shell 使用 `node scripts/run-route.cjs --profile "配置ID" --space "空间名" --to "目的地" --from "起点"`（配置和空间参数可省略）；Windows 下需安装 Node.js 与 ego-browser。启动器会把参数写入提交给 ego 的脚本，因为当前 ego 运行时不继承 shell 环境变量。直接运行 `ego-browser nodejs < scripts/route-check.mjs` 仅使用脚本内默认地点；不要依赖 `ROUTE_TO=...`。

脚本核验高德地点搜索，并在地点详情结构化数据中读取经纬度，验证成功输出 `POI_RESOLVED` 和 `POI_COORDINATES`。`GEOOBJ_VIEWPORT` 是地图视野边界，不是地点坐标；详情页未返回时为 null。脚本未实现可可靠读取的路线规划或通勤时长。搜索页失败或登录墙时输出 `POI_FAILED`、退出码非零；不能将联想词或旧视野当作地点详情。用户需登录时由本人处理。不要猜测通勤时间。

## 参考资料

- `references/anti-detection.md` — 反风控完整规则与实测数据
- `references/full-playbook.md` — 完整作业手册（筛选门槛、话术、事实边界、坑位清单）
- `references/verification.md` — 校验流程与失败处理
- `references/scheduling.md` — 次日逐轮创建、回读与收尾
- `scripts/schedule-plan.cjs` — 生成可核对的排班计划（不创建定时任务）
- `scripts/preflight.mjs` — 前置环境自检
- `scripts/route-check.mjs` / `scripts/run-route.cjs` — 高德地点查找与启动器（不输出通勤时长）
- `scripts/round-template/` — 单轮脚本骨架
- `assets/` — 四类工作文件模板
