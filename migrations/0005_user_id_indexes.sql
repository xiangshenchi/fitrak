-- 0005: 多用户复合索引（幂等，可重复执行）
-- 加速按 user_id 过滤的训练会话、体重、计划查询

CREATE INDEX IF NOT EXISTS idx_sessions_user_date_day ON sessions(user_id, date, day_id);
CREATE INDEX IF NOT EXISTS idx_set_logs_user_session ON set_logs(user_id, session_id);
CREATE INDEX IF NOT EXISTS idx_body_weights_user_date ON body_weights(user_id, date);
CREATE INDEX IF NOT EXISTS idx_plan_days_user ON plan_days(user_id);
CREATE INDEX IF NOT EXISTS idx_plan_exercises_user_day ON plan_exercises(user_id, day_id);
