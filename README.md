# BOSS 求职自动化 Skill

基于 ego-browser 的求职流程 Skill，帮助整理求职条件、检查运行环境，并为分轮执行和跟进提供模板。

![流程示意](docs/workflow.svg)

> **当前状态：部分功能已验证。** 预检及高德地点和经纬度查询已在本机实测；投递、消息和附件流程仅提供部分脚本骨架，尚不能视为一键运行的完整程序。模板运行前需设置个人工作目录、配置 ID、空间名称、本人批准的关键词和投递目标；还需实际实现并验证跨轮原子互斥、共享去重账本及缺失的搜索/详情/跟进环节。

## 演示视频

![实际操作演示片段](docs/demo-preview.gif)

[▶ 观看原始演示视频](docs/demo-original.mp4) · [观看脱敏版](docs/demo-privacy.mp4)

原始视频展示实际操作画面；脱敏版经过全画面马赛克处理并移除声音。

## 你需要准备

- ego-browser / ego lite 和其 Skill；Windows 需 Node.js。部分受限 Agent 沙箱禁止 ego 连接或创建子进程，此时需由用户配置该宿主允许的访问方式，不能绕过沙箱。
- 在 ego 浏览器选好默认配置并登录 BOSS，保留对应页面；需要地图时在同一配置登录高德。多账号时预检和地点查询只使用默认配置，不跨账号寻找其他页面。
- 求职方向、筛选条件、简历事实及授权操作范围。

## 使用

将项目目录放进所用 Agent 的 skills 目录，让 Agent 读取 [SKILL.md](SKILL.md)。先在 Git Bash 中执行：

```bash
ego-browser nodejs < scripts/preflight.mjs
```

`OVERALL PASS` 代表 BOSS 会话页面和基本依赖已验证，不代表其他网页操作都可用。地图项只检查可访问性。

也可明确指定 ego 配置和空间（尤其适用于多账号）：

```bash
node scripts/run-preflight.cjs --profile "Profile 3" --space "你的测试空间名"
```

查找地点：

```bash
node scripts/run-route.cjs --profile "Profile 3" --space "你的测试空间名" --from "新生地铁站" --to "百度国际大厦"
```

`--profile` 和 `--space` 均可省略；指定后严格匹配，不会回退到其他账号或空间。其他电脑请用自己的配置 ID 和空间名称。

脚本从高德地点详情的结构化数据读取经纬度，验证成功输出 `POI_RESOLVED` 与 `POI_COORDINATES`。`GEOOBJ_VIEWPORT` 是地图视野范围，新版页面可能不提供；它并非地点坐标。脚本不提供已验证的通勤时长。当前 ego 运行时不会继承 shell 中的 `ROUTE_TO`，请使用上述启动器。

## 内容导航

- [完整作业手册](references/full-playbook.md)
- [校验与失败处理](references/verification.md)
- [次日排班与定时任务回读](references/scheduling.md)
- [工作文件模板](assets/)
- [原始说明：README-先看我.txt](README-先看我.txt)（保留原件；若与本页冲突，以本页和 SKILL.md 为准）

## 使用边界

真实投递、消息和简历发送涉及外部操作，应按用户明确授权执行；核验会话、内容和发送结果，未确认时不要重复发送。面试时间、是否接受 offer 等决定由本人确认。网页结构可能变化，遇登录验证、限流或异常应停止并处理。
