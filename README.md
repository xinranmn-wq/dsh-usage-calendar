# dsh-usage-calendar

<p align="center">
  <img src="./assets/screenshot.png" alt="用量日历侧栏截图" width="520">
</p>

> 给 DeepSeek Harness 左侧栏用的轻量 Token 用量日历。
>
> GitHub: <https://github.com/xinranmn-wq/dsh-usage-calendar>

一个纯 JavaScript、无第三方依赖的本地 DSH 插件：在可调整宽度的左侧栏底部显示 Token 热力图、峰谷时段倒计时、今日费用、DeepSeek 账户余额和所选区间的 Token 总量。数据直接来自本机 DSH 会话记录和已登录的 DeepSeek 账号。

## 功能

- **7–90 天热力图**：在 `7 / 14 / 21 / 30 / 45 / 60 / 90 天` 之间选择，每档恰好铺满一个矩形，没有空占位。
- **完整显示区间**：底部显示当前区间的起止日期，日期范围只显示日期。
- **今日费用 / 余额**：摘要行依次显示 DeepSeek 余额、今日估算费用、今日 Token 总量；余额旁的 `↗` 打开官方用量与充值页。
- **区间总量**：第二排显示天数控件和所选天数的 Token 合计；合计文字可在 `B → M → 精确数字` 之间点击切换，例如 `6.44B tokens` → `6439.9M tokens` → `6,439,857,868 tokens`。
- **区间浏览**：在用量日历上滚动鼠标中键（滚轮）即可前后移动日期，一天一天地看，也可以连续滚动跨几天。向上滚看更早的日期，向下滚回到更近的日期（最多到今天）。
- **辅助操作**：点击日期范围回到今天；日期范围聚焦时可用 `←` / `→` 前后移动一天，`Home` 回到今天。切换天数时保留当前区间的结束日期，不会跳回今天。
- **峰谷倒计时**：左上角显示「谷价倒计时」或「峰价倒计时」，精确到秒，到时段边界自动刷新；`谷价` 为绿色，`峰价` 为红色。
- **响应式侧栏**：拖动侧栏变宽，只放大格子与字号，不改变行列布局。例如 60 天始终 20×3、90 天始终 18×5。
- **不占地方**：可折叠成紧凑的一行；显示天数、Token 单位和折叠状态会记住。
- **细节提示**：悬浮或聚焦格子可看日期、总 Token、输入 / 缓存 / 输出和估算费用。

### 天数与布局

| 显示天数 | 列 × 行 |
| ---: | :---: |
| 7 | 7 × 1 |
| 14 | 7 × 2 |
| 21 | 7 × 3 |
| 30 | 15 × 2 |
| 45 | 15 × 3 |
| 60 | 20 × 3 |
| 90 | 18 × 5 |

7 / 14 / 21 天固定按整周排成每排 7 天；所有档位的行列数固定，拖动侧栏时只改变格子大小。

## 安装

已在 **DeepSeek Harness Desktop 0.4.0-rc.1** 上验证（插件版本 0.3.1）。

### 从 GitHub Release 安装（推荐）

在 DSH 的 **插件 → 添加插件** 中粘贴发布包地址（预构建，免构建步骤）：

```text
https://github.com/xinranmn-wq/dsh-usage-calendar/releases/latest/download/dsh-usage-calendar.tgz
```

如果使用 DSH CLI：

```bash
dsh plugin --profile <profile> add https://github.com/xinranmn-wq/dsh-usage-calendar/releases/latest/download/dsh-usage-calendar.tgz
```

### 从源码安装

1. 克隆本仓库（或从 GitHub 下载 ZIP）：

   ```bash
   git clone https://github.com/xinranmn-wq/dsh-usage-calendar.git
   ```
2. 在 DSH Desktop 的插件管理中把它作为本地 bundle 安装，并启用 `@local/dsh-usage-calendar`。
3. 启用后，左侧栏底部会出现用量日历；不需要额外配置。

`package.json` 的 `engines.dsh` 声明为 `^0.4.0-rc.1`，因此当前版本要求 DSH 0.4.0-rc.1 或更新。DSH 仍处于快速迭代期；如果后续版本的插件接口变化，可能需要同步调整 `client.js` 的 slot 或宿主服务调用。

## 数据从哪里来

- **用量**：通过 DSH 的 `sessionQuery.listSessions()` 读取会话列表，再用 `readSession(id)` 读取单个会话快照；汇总已完成调用的用量。
- **计入的事件**：`assistant/message` 和 `compaction/summary` 中的 `usage`。
- **分叉去重**：跳过 `seq < inheritedEventCount` 的 fork 继承前缀，避免把继承来的历史算两次。
- **Token 总量** = `inputTokens + cacheReadTokens + cacheWriteTokens + outputTokens`。
- **余额**：通过 DSH 内置的 `deepseekAccount.getBalance()` 读取当前已登录的 DeepSeek 账号；不会把凭证送到浏览器。
- **快照**：宿主把聚合结果保存在本机内存与 `last-snapshot.json`。该文件是个人运行数据，已加入 `.gitignore`，不会被提交。

插件只注册一个本机只读接口 `/api/dsh-usage-calendar/stats`；不包含分析埋点，也不把会话内容上传到第三方。

## 费用与峰谷怎么算

费用按调用发生时的本地时间和内置的 DeepSeek 单价估算，单位是人民币 / 百万 tokens：

| 系列 | 时段 | 输入（未命中） | 缓存命中 | 输出 |
| --- | --- | ---: | ---: | ---: |
| Flash | 谷价 | ¥1 | ¥0.02 | ¥4 |
| Flash | 峰价 | ¥2 | ¥0.04 | ¥8 |
| Pro | 谷价 | ¥4.5 | ¥0.15 | ¥13.5 |
| Pro | 峰价 | ¥9 | ¥0.3 | ¥27 |

峰时是本地时间**周一至周五 09:00–12:00 和 14:00–18:00**；周末为谷价。没有处理法定节假日和调休，单价也可能随官方调整而需要更新（见 `usage-core.js`）。

- 今日费用和每日费用都是**估算值**，不是官方账单；界面上的今日费用直接显示 `¥` 数字。
- 其他供应商的 Token 仍计入总量，但不计费用；只有名称包含 DeepSeek 的模型会按 Flash / Pro 档估算（model 含 `pro` 时按 Pro）。
- 倒计时由同一套本地时段规则计算；进入新时段后自动刷新。

## 刷新方式

- 浏览器每 60 秒请求一次本机统计接口。
- 宿主快照最多缓存 5 分钟；过期后先返回旧快照，同时在后台重新扫描。
- 刚启动或刚重载时，首次全量扫描可能需要几十秒；期间先显示上次的本地缓存。

## 目录结构

| 文件 | 作用 |
| --- | --- |
| `index.js` | DSH 宿主半部：读取会话历史 / 余额，生成快照，注册只读本机接口 |
| `usage-core.js` | 不依赖 DSH 的纯函数：折叠会话用量、价格与峰谷时段计算 |
| `client.js` | 侧栏 UI：`sidebar.footer.action` slot、热力图、倒计时和交互 |
| `locale/` | 中文 / 英文插件描述 |
| `icon.svg` | 插件图标 |
| `smoke.mjs` | 价格、峰谷时间段、会话折叠与扫描的 Node 冒烟测试 |
| `package.json` / `cordis.patch.yml` | 本地 bundle 的清单与接入声明 |
| `last-snapshot.json` | 本机运行时缓存，个人数据，**不要提交** |

## 本地开发与自检

没有构建步骤，也没有 npm 依赖。改完代码后重新启用插件，或在 DSH 刷新页面即可加载新版本。

```bash
node --check index.js
node --check client.js
node --check usage-core.js
node smoke.mjs
```

## 说明

这是一个第三方本地插件，不是 DeepSeek 官方产品。
