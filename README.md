# 周公解梦 Web App

一个基于 Vue 3/Vite 前端和 Ignis HTTP service 的中文“周公解梦”应用。用户输入梦境后，后端通过异步 MiniMax Chat Completions API 调用生成结构化中文结果，包含梦境概览、传统寓意、情绪线索、现实启发和温和提醒。

## 项目结构

- `ignis.hcl`：Ignis project manifest，`/api` 暴露后端，`/` 暴露前端。
- `services/api`：Rust `wasi:http` Ignis service。
- `services/web`：Vue 3、Vite、vue-router、Pinia、vue-i18n、Tailwind CSS v4 前端。
- `.dev/prd_doc.md`、`.dev/frontend_design_doc.md`、`.dev/test_plan.md`：需求、设计与测试输入工件。

## 本地开发

前端依赖安装：

```bash
cd services/web
npm install
```

前端开发服务器：

```bash
npm run dev
```

前端生产构建：

```bash
npm run build
```

后端构建：

```bash
ignis service build --service api
```

完整 Ignis 发布链路需要已登录并绑定 Ignis project：

```bash
ignis login
ignis project sync --mode apply
ignis service build --service api
ignis service build --service web
ignis service publish --service api
ignis service publish --service web
ignis service deploy --service api <version>
ignis service deploy --service web <version>
```

## MiniMax 配置

不要把 API key 写入代码。`ignis.hcl` 通过 Ignis secret 映射 `MINIMAX_API_KEY`：

```hcl
secrets = {
  MINIMAX_API_KEY = "secret://minimax-api-key"
}
```

部署时配置远端密钥：

```bash
ignis service secrets set --service api minimax-api-key sk-...
```

如果 secret 未配置或配置为空，API 会返回本地兜底的结构化解读，并在响应中带有明确 `notice`，便于开发和演示时验证主流程。

Ignis 不接受空 secret；如果只是想部署并验证兜底模式，可设置占位值：

```bash
ignis service secrets set --service api minimax-api-key not-configured
```

可选环境变量：

- `MINIMAX_MODEL`：默认 `MiniMax-M2.7`。
- `MINIMAX_BASE_URL`：当前部署使用 `https://api.minimaxi.com/v1`；国际区可改为 `https://api.minimax.io/v1`。

如果运行时没有 `MINIMAX_API_KEY`，API 会返回本地兜底的结构化解读，并在响应中带有明确 `notice`，便于开发和演示时验证主流程。

## API

`POST /api/interpret`

请求：

```json
{
  "dream": "我梦见自己沿着河边走，天快亮了，心里有点着急。",
  "regenerate": false
}
```

成功响应：

```json
{
  "ok": true,
  "source": "minimax",
  "model": "MiniMax-M2.7",
  "notice": null,
  "result": {
    "overview": "...",
    "traditional_meaning": "...",
    "emotional_clues": "...",
    "real_life_inspiration": "...",
    "gentle_reminder": "..."
  }
}
```
