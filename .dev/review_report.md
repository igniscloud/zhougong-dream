# 第二轮 Review Findings

## 无代码阻塞 findings

第二轮复审未发现需要继续修改应用代码的阻塞问题。第一轮提出的两个代码问题已经在当前实现中消除：

- fallback 重新解读已接收 `regenerate` 参数并切换不同模板。代码证据：`services/api/src/lib.rs:103`、`services/api/src/lib.rs:256-290`。部署 API 与前端 E2E 均验证结果文本会变化。
- `ok:false + fallback` 展示路径现在会写入前端历史。代码证据：`services/web/src/stores/dream.ts:78-94`。由于线上仍未配置真实 OpenAI secret，无法在部署站点自然触发 OpenAI 调用失败后的 fallback 响应；本轮以代码审查确认该修复路径。

## 外部配置阻塞 / 交付前置条件 - 线上仍缺少真实 OpenAI secret

- 严重度：交付前置条件，不归类为代码缺陷
- 证据：
  - 部署站点 `POST https://prj-267bb0f2e22255e9.igniscloud.app/api/interpret` 仍返回 `source: "fallback"`。
  - 响应 notice 为：服务端未配置 `OPENAI_API_KEY`，当前显示本地兜底解读，配置密钥后会改用异步 OpenAI 生成。
  - 页面截图中仍显示“本地兜底参考”和未配置 `OPENAI_API_KEY` 提示：`.dev/screenshots/second-review-result-desktop.png`、`.dev/screenshots/second-review-result-mobile.png`。
  - 代码已实现异步 OpenAI 路径：配置 key 后 `handle_interpret` 会调用 `request_openai_interpretation(...).await`，成功时返回 `source: "openai"`。代码证据：`services/api/src/lib.rs:100-132`、`services/api/src/lib.rs:136-190`。
- 影响：
  - 当前代码具备 async OpenAI 路径，但线上正式站点尚未实际走 OpenAI。
  - 因原始需求包含“使用 async OpenAI 和 Ignis”，最终生产验收前必须配置真实 Ignis secret 并复测 `source: "openai"`。
- 结论：
  - 这是外部配置阻塞 / 交付前置条件，不需要开发继续改代码。
  - 当前可交付到“等待真实 OpenAI secret 配置与线上 OpenAI 路径验收”的状态；配置完成前，不能宣称线上站点已经实际使用 OpenAI 生成。

# 需求覆盖与设计还原

- 单页主流程已覆盖：输入梦境、示例填充、提交、结果展示、复制、重新解读、返回编辑、当前会话历史均可用。
- 结果结构满足 PRD：部署 API 和页面均包含“梦境概览、传统寓意、情绪线索、现实启发、温和提醒”五段。
- 重新解读已修复：`regenerate:false` 与 `regenerate:true` 返回五段结构相同但文本不同；前端点击“重新解读”后结果也刷新。
- 历史记录可用：完成两次解梦后历史抽屉展示至少两条记录，点击历史条目可回看对应梦境与解读。
- 边界提醒覆盖首页与结果页，文案保持“文化娱乐与自我反思参考”，未观察到绝对化预测、医疗诊断、投资建议或重大人生决策承诺。
- 视觉还原基本符合设计文档：夜色背景、浅色阅读面板、琥珀主操作、8px 圆角、桌面阅读列、移动端单列和历史抽屉均符合预期。

# 测试执行

## 文档与代码审查

- 已读取 `.dev/prd_doc.md`、`.dev/frontend_design_doc.md`、`.dev/test_plan.md` 和第一轮 `.dev/review_report.md`。
- 已审查 OpenAI/fallback 关键路径：`services/api/src/lib.rs`。
- 已审查前端提交、fallback 入历史、复制和历史选择关键路径：`services/web/src/stores/dream.ts`、`services/web/src/views/DreamHome.vue`。

## 静态与构建

- `npm run build`：通过，`vue-tsc --noEmit` 与 Vite production build 成功。
- `cargo check --target wasm32-wasip2`：通过。
- `cargo test`：通过；当前后端无单元测试，结果为 `0 passed; 0 failed`。
- `npm audit --audit-level=moderate`：通过，`0 vulnerabilities`。首次沙箱运行被网络代理权限拦截，提权后完成。
- `ignis service check --service api`：通过，0 findings。
- `ignis service check --service web`：通过，0 findings。
- `ignis service build --service api`：通过，生成 `api.wasm`。
- `ignis service build --service web`：通过，frontend `dist` 校验通过。

## 部署站点 API

- `curl -I https://prj-267bb0f2e22255e9.igniscloud.app/`：HTTP 200。
- `curl https://prj-267bb0f2e22255e9.igniscloud.app/api/health`：返回 `{"ok":true,"service":"zhougong-dream-api"}`。
- `POST /api/interpret`，`regenerate:false`：HTTP 200，返回 `ok:true`、`source:"fallback"`、五段结构化中文解读。
- `POST /api/interpret`，`regenerate:true`：HTTP 200，返回 `ok:true`、`source:"fallback"`、五段结构化中文解读，且文本相对首次解读发生变化。
- `POST /api/interpret`，过短输入：HTTP 400，返回可理解中文校验错误，`fallback:null`。

## 部署站点 E2E 与截图

已用 headless Chrome/CDP 测试部署后的正式网址，并在测试后关闭本地 Chrome CDP 进程。

覆盖项：

- 桌面首页：中文品牌、主输入区、示例入口、提交按钮、边界提醒可见；空输入提交禁用；过短输入提示可见。
- 示例引导：点击“梦见在水边走”后输入框填入完整示例。
- 有效提交：提交后展示结果页，五段结果齐全。
- 复制：模拟剪贴板成功时显示“已复制”；模拟剪贴板失败时显示“复制失败”。
- 重新解读：点击后沿用同一梦境，结果文本发生变化，仍可复制和返回编辑。
- 返回编辑：回到输入状态后保留原梦境文本。
- 历史记录：完成两次解梦后历史抽屉至少两条记录；点击历史条目可回看对应结果。
- 移动端：首页和结果页可用，五段结果齐全，无横向溢出。
- 异常状态：移动端模拟离线提交，显示“网络连接失败”错误、重试入口和返回编辑入口。

截图：

- 桌面首页：`.dev/screenshots/second-review-home-desktop.png`
- 桌面结果页：`.dev/screenshots/second-review-result-desktop.png`
- 桌面重新解读后结果页：`.dev/screenshots/second-review-regenerated-desktop.png`
- 桌面历史抽屉：`.dev/screenshots/second-review-history-desktop.png`
- 移动首页：`.dev/screenshots/second-review-home-mobile.png`
- 移动结果页：`.dev/screenshots/second-review-result-mobile.png`
- 移动异常状态：`.dev/screenshots/second-review-error-mobile.png`

截图人工检查结果：桌面和移动端未发现明显文本重叠、按钮溢出或横向滚动；移动端结果页主操作可见，历史抽屉和异常状态布局可读。

# 测试缺口与剩余风险

- 真实 OpenAI 路径未能在线上复测：部署环境仍缺少真实 `OPENAI_API_KEY`，所以无法验证 `source:"openai"`、真实模型输出质量、真实延迟、OpenAI 限流/错误时的线上行为。
- OpenAI 调用失败且返回 fallback 的历史写入路径，本轮只能通过代码审查确认；需要在配置真实 key 后用故障注入或临时无效 key 环境复测。
- fallback 响应很快，加载态在部署站点不稳定可捕捉；代码中有 loading view，本轮未把加载态作为硬性截图验收项。

# 最终结论

当前结果没有代码阻塞 findings。Ignis 部署、fallback 可用体验、结构化解读、重新解读差异、复制、历史、响应式布局和异常提示均通过第二轮复测。

是否可交付：代码层面可交付；线上正式满足“async OpenAI + Ignis”原始需求前，还必须完成外部配置前置条件：为 Ignis API 服务配置真实 OpenAI secret，并重新复测 `POST /api/interpret` 返回 `source:"openai"`。
