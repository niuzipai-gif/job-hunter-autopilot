# # BOSS 求职自动化 Skill · 开箱即用

## 客户必须先准备

1. **ego lite（ego-browser）** 可执行文件，三处之一即可：
   - `~/bin/ego-browser`
   - `~/.local/share/ego/active_version_dir/ego-browser.exe`
   - `%APPDATA%\npm\ego-browser.cmd`
2. **ego-browser skill** 已安装（`~/.workbuddy/skills/ego-browser/SKILL.md`）
3. **BOSS 直聘已登录**：在 ego 浏览器里打开 BOSS 并扫码登录，能看到会话列表
4. **高德地图已登录**（仅算通勤路线时需要）：`https://www.amap.com/` 能打开即可
5. **按自己情况改三处**：
   - `scripts/preflight.mjs` 里的 profileId（默认 Profile 2 / Profile 3）
   - `scripts/round-template/round-01.mjs` 里的 `PROFILE_ID` / `KW_POOL` / `OUT`
   - `SKILL.md` 「事实边界」段落填自己的简历事实

## 安装

解压后把 `job-hunter-autopilot/` 放进：
- WorkBuddy：`~/.workbuddy/skills/`
- Claude Code：`~/.claude/skills/`
- 其他 agent：让它读 `SKILL.md` 即可（不依赖特定框架）

## 第一步永远是先跑预检

```bash
ego-browser nodejs < scripts/preflight.mjs
```

四项全 `OK`、`OVERALL PASS` 才开始投岗。任一项 FAIL，按输出提示让用户本人处理，**不要绕过登录**。

## 常用流程

- 「帮我自动投 BOSS，今天投 95 家」→ 走 SKILL.md 标准工作流，先排班再执行
- 「回一下 HR 没回的消息」→ 全量扫会话，补回实质提问（面试时间/表态不代答）
- 「处理一下要简历的」→ 附件卡助手代发
- 「查一下去 XX 通勤多久」→ `ROUTE_TO="XX" ego-browser nodejs < scripts/route-check.mjs`

## 核心纪律（别改）

- 数量指标用户说了算，**不得为了反风控砍量**
- 反风控四件套每轮必做：随机延迟 45-240s / 关键词 shuffle / 每家 5-20s / 动作顺序交替
- 面试邀请卡只登记不点同意；面试时间、能否接受 offer 一律不代答
- VERIFY 只取 `.chat-conversation` innerText 前 130 字，读整页会假阳性错发
- 附件简历卡助手代发，按岗位选 AI 版 / 跨境版

## 上传到 GitHub（分享给客户）

本机没有 `gh` CLI，可以：

**方式 A：网页上传**
打开 https://github.com/new → 建公开仓库 `job-hunter-autopilot` → 把 zip 里的文件拖进去。

**方式 B：让助手连接 GitHub 连接器后说「上传到 GitHub」**
在 WorkBuddy 左侧连接 GitHub，然后让助手推。

**方式 C：装 gh 后命令行**
```bash
gh repo create job-hunter-autopilot --public --source=. --push
```
