# 校验流程与失败处理

## 投递前：登录态校验

打开 `https://www.zhipin.com/web/geek/chat`，读 `location.href`：
- 含 `/web/user/` → `LOGIN_EXPIRED`，**立即停止整轮**，要求本人登录，不要绕过
- 正常 → 继续

## 会话校验（VERIFY）—— 最容易出错的一环

### 正确做法
```js
const verify = await page.evaluate(() => {
  const c = document.querySelector(".chat-conversation");
  const head = c ? (c.innerText || "").replace(/\n+/g, " | ").slice(0, 130) : "NONE";
  return { head };
});
const ok = j.keys.some((k) => verify.head.includes(k)) && verify.head.includes(j.phrase);
if (!ok) { /* ABORT_WRONG_CONVERSATION */ }
```

### 已失效的做法（不要用）
- `.chat-user-info` / `.chat-title` / `.chat-header` —— 实测命中 0，会导致 VERIFY 形同裸奔
- 读整页 `document.body.innerText` —— 左侧会话列表本身含公司名，造成**假阳性**，曾导致把 A 公司的首句发给 B 公司

### 真实 DOM 结构
公司名/职位/薪资/城市直接内联在 `.chat-conversation` 的 innerText 开头：
```
姓名 | 公司 | 职位 | 更多 | 岗位名 | 薪资 | 城市 | 查看职位 | 时间 | 消息...
```

## 发消息校验

```js
await page.keyboard.type(msg, { delay: 40-70 });
const typed = await page.evaluate(() => {
  const i = document.querySelector("#chat-input");
  return i ? (i.innerText || "") : "";
});
if (typed.trim() !== msg.trim()) { /* ABORT_TYPED_EMPTY */ }
await page.keyboard.press("Enter");
```

发送后回读 echo：
```js
const echo = await page.evaluate((m) => {
  const rec = document.querySelector(".chat-record, .chat-message") || document.querySelector(".chat-conversation");
  const body = rec ? rec.innerText : "";
  return { ok: body.includes(m), hasPortfolio: false };
}, msg);
```

## 附件简历卡校验

真实待发的判定：**请求卡文本存在 + 无「已发送给Boss」在其后**。
```js
const reqIdx = full.findIndex(l => /我想要一份您的附件简历，您是否同意/.test(l));
const sentIdx = full.findIndex(l => /已发送给Boss|附件简历.*已发送/.test(l));
const pending = reqIdx >= 0 && (sentIdx < 0 || sentIdx < reqIdx);
```

发送后复核会话出现「您的附件简历 … 已发送给Boss」。注意异步落库，立即读可能读不到，等 3 秒再查。

## 面试邀请识别

关键词命中不等于面试邀请。曾出现「入职缴纳五险一金」被误判成 `[INTERVIEW]`。
**必须回读上下文全文**，确认是「邀请您线上面试 / 确认是否接受」这类文案才算。

## 已发送状态判定

- 「送达」/「已读」= 我方消息状态
- 「继续沟通」按钮 = 已建立会话，跳过重复投递
- 「立即沟通」按钮 = 可投

## 失败码对照

| 码 | 含义 | 处理 |
|---|---|---|
| `LOGIN_EXPIRED` | 跳登录页 | 停轮，要求本人登录 |
| `FATAL_NO_SPACE` | 找不到 profile 空间 | 检查 profileId，或让用户在 ego 里打开 BOSS |
| `ABORT_WRONG_CONVERSATION` | VERIFY 没命中 | 不发消息，记日志，下一家 |
| `ABORT_NO_INPUT` | 输入框找不到 | 检查是否点开会话，不发 |
| `ABORT_TYPED_EMPTY` | 输入为空 | 不发，检查 contenteditable 焦点 |
| `NO_BTN_RECT` | 按钮坐标取不到 | 先 scrollIntoView 再取 |
| `CONFIRM_DISABLED` | 附件发送按钮未启用 | 没选中 PDF，重新点 `li.list-item` 行中心 |

## 运行锁判定

```
START <轮次> <ISO>
END <轮次> <ISO>
RELEASE <旧轮> reason=stale_start_abandoned
```

- 更早未配对 START 距今 <30 分钟 → 本轮 `END skipped=lost_race`
- ≥30 分钟且日志无收尾 → `RELEASE` 旧轮，本轮正常执行
- 前轮 END ≥ 本轮计划时间 → `SKIP + END skipped`
- 异常 → `END interrupted=<原因>`
- **绝不只写 START 不写 END**


发送前记录完整消息在当前会话中出现的次数，发送后回读同一会话，只有次数增加才记为已验证；回读失败记为 sent_unverified，不要自动重发。
