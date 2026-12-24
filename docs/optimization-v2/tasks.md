# Fitrak 优化任务清单 (Tasks)

- [x] 编写优化方案 `docs/optimization-v2/implementation_plan.md` 与任务清单
- [x] 新增后端接口 `functions/api/sessions-last.js` 与 `functions/api/exercise-progress.js`
- [x] 创建 `public/manifest.json` 并更新 `public/index.html`
- [x] 拆分前端基础模块：`public/js/stats.js`、`public/js/api.js`、`public/js/timer.js`
- [x] 拆分并升级前端视图：`public/js/views/{auth,today,plan,history,charts,checkin}.js` 与入口 `public/app.js`
- [x] 增量更新 `public/styles.css` 支持新组件样式（休息条、单组完成、沿用上次、备注、力量曲线）
- [x] 补充单元测试 `tests/stats.test.js`、`tests/new-handlers.test.js` 并运行全量语法与测试验证
- [x] 输出 `docs/optimization-v2/workthrough.md`
