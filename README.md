# AI Commit Analytics

本项目用于本地统计 `git-commit-ai` 生成的 AI-Info 指标，支持：

- 按人员统计 AI 提交占比
- 按人员统计 AI 使用深度（平均分 + 分布）
- 按人员统计高阶技巧使用频率（skills/workflow/prompts/context）
- 按项目统计以上内容
- 按项目统计 AI 提交覆盖率（= AI 提交占比）
- 按团队聚合统计（可配置团队仓库列表）
- 可视化图表界面 + XLSX/PDF 导出

## 指标口径

- **统计范围**：默认最近 30 天，可改为指定起止日期。
- **剔除 merge**：使用 `git log --no-merges`。
- **AI 提交判定**：包含 `AI-Info:` 或提交类型为 `ai/🤖`。
- **深度分数**：来自 `AI-Info` 的 `Depth`（None/Low/Medium/High/Full）。
- **高阶技巧**：来自 `AI-Info` 的 `Features`（skills/workflow/prompts/context）。
- **覆盖率**：与 AI 提交占比一致。

## 配置

默认读取 `config/config.json`，若不存在则读取 `config/config.sample.json`。

你可以基于样例文件填写：

- `repos`: 需要扫描的仓库列表
- `teams`: 团队与仓库映射
- `people`: 人员归一化（邮箱/姓名别名）
- `rules.treatAiTypeAsAI`: 是否将 `ai` 类型提交也视为 AI 提交
- `server.port`: 本地端口

## 启动

```bash
cd "/Users/wushihong/dev/myskills/ai-commit-analytics"
npm install
npm run dev
```

启动后访问：`http://localhost:4177`

## 导出

- PDF（页面截图）：在页面点击“导出 PDF（截图）”生成整页截图 PDF

## 查询参数示例

- 最近 30 天：`/api/report?days=30`
- 指定范围：`/api/report?since=2026-01-01&until=2026-01-31`
- 团队视角：`/api/report?scope=team&team=core&days=30`
- 项目视角：`/api/report?scope=project&repo=myskills&days=30`
- 临时仓库：`/api/report?repoPath=/path/to/repo1,/path/to/repo2&days=30`
