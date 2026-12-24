# Fitrak 架构、功能与体验优化实施计划

## 1. 目标范围
落地 `docs/optimization-roadmap.md` 中的**架构模块化 + P0 实战体验 + P1 数据深化**：
- **后端新增只读聚合接口**：
  - `functions/api/sessions-last.js`（`GET /api/sessions-last?day_id=X`）：返回当前用户在该训练日最近 2 次训练的明细，支撑前端「上次参考」与「渐进超负荷提示」，避免 N+1 请求。
  - `functions/api/exercise-progress.js`（`GET /api/exercise-progress?plan_exercise_id=X`）：返回当前用户某动作历史最高重量与估算 1RM 序列。
- **前端 ES Modules 模块化与 PWA**：
  - `public/manifest.json` + `public/index.html`（`type="module"`）。
  - `public/js/api.js`（统一请求 + 离线待同步队列）、`public/js/stats.js`（纯统计与超负荷算法）、`public/js/timer.js`（组间休息倒计时条）。
  - `public/js/views/{auth,today,plan,history,charts,checkin}.js` 独立视图模块，`public/app.js` 作为轻量入口。
- **核心功能增量**：
  - 「今天」页：上次训练灰字 `placeholder` + 一键「沿用上次」、每组「✓ 完成该组」联动底部浮动休息计时器（`60s/90s/120s` + `+30s` + 提示音/震动）、渐进超负荷微提示徽章、可选训练备注 `note`。
  - 「图表」页：新增「单动作力量进步曲线」（最高重量 + 估算 1RM）。

## 2. 约束遵守
- 严格遵守 `public/_headers` CSP（`default-src 'self'; script-src 'self'; style-src 'self'`），不使用外部 CDN 或新增内联样式/脚本。
- 严格执行多用户 `user_id` 数据隔离，不改动现有数据库表结构（`schema.sql` 无需迁移，直接复用 `sessions.note` 与 `set_logs`）。
