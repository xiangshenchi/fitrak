# Fitrak Stitch 界面优化任务清单 (Tasks)

## 阶段一：调研与设计系统准备
- [x] 调研 `fitrak` 项目结构、技术栈与现有 7 个视图 DOM/数据字段
- [x] 确认优化方向（延续 MOMENTUM 电光绿亮场）、范围（全站）与节奏（先出 Stitch 设计稿确认）
- [x] 编写实施计划 `docs/stitch-ui-redesign/implementation_plan.md` 与任务清单 `docs/stitch-ui-redesign/tasks.md`
- [x] 提取并生成 `.stitch/DESIGN.md`（MOMENTUM 2.0 设计系统）
- [x] 创建 Stitch 项目并注册 Design System（需用户确认设计系统摘要后执行）

## 阶段二：Stitch 设计稿生成与评审
- [x] 生成屏幕 1：登录页（Login / Auth）
- [x] 生成屏幕 2：今天（Today · 核心训练记录页）
- [x] 生成屏幕 3：计划（Plan · 训练计划页）
- [x] 生成屏幕 4：记录（History · 历史记录页）
- [x] 生成屏幕 5：图表（Charts · 体重与频次图表页）
- [x] 生成屏幕 6：打卡（Checkin · 本周打卡与热力图页）
- [x] 下载所有 Stitch 设计稿截图与 HTML 到 `.stitch/designs/` 并汇总展示给用户确认

## 阶段三：定稿后落地改造 `public/`（待用户确认设计稿后展开）
- [x] 同步设计稿视觉规范至 `public/styles.css` 与 `public/index.html`（含移动端优先 + `>=768px` 电脑端适配）
- [x] 增量优化 `public/app.js` 各视图结构（保持原有事件绑定、草稿缓存与 API 逻辑）
- [x] 桌面端响应式（`>=768px`）与无障碍/CSP 检查
- [x] 运行语法检查 `node -c public/app.js`（`vitest` 未安装），输出 `docs/stitch-ui-redesign/workthrough.md`
