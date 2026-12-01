# BOSS 轮次运行锁 · YYYY-MM-DD

## 轮次表
| 轮次 | 计划 | 说明 |
|---|---|---|
| HH:MM | ISO | 方向 |

## 判定规则
1. 动手第一件事追加 `START <轮次> <ISO>`
2. 未配对 START <30 分钟 → `END skipped=lost_race`；≥30 分钟 → RELEASE 后继续
3. 正常 `END <轮次> <ISO>`；故障 `END interrupted=<原因>`
4. 绝不只写 START

## 记录
```text
```
