/* ============================================================
   纯函数统计、日期与渐进超负荷算法（无 DOM 依赖，可单测）
   ============================================================ */

export function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayISO() {
  return toISODate(new Date());
}

export function sortSessions(list) {
  return [...list].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id));
}

export function greetText(iso) {
  const d = new Date(iso + 'T00:00:00');
  const wk = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
  return `${wk} · ${d.getMonth() + 1}月${d.getDate()}日`;
}

export function fmtVolume(v) {
  if (!v) return '0';
  if (v >= 1000) return (v / 1000).toFixed(1).replace(/\.0$/, '') + 't';
  return Math.round(v) + 'kg';
}

export function weekStartISO(iso) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISODate(d);
}

export function weekCountOf(list, refISO) {
  const start = weekStartISO(refISO);
  const end = toISODate(new Date(new Date(start + 'T00:00:00').getTime() + 6 * 86400000));
  return list.filter(s => s.date >= start && s.date <= end).length;
}

// 连续训练天数：从今天（今天没练则从昨天）向前连续计数
export function computeStreak(list, refISO) {
  const set = new Set(list.map(s => s.date));
  if (!set.size) return 0;
  const d = new Date(refISO + 'T00:00:00');
  if (!set.has(toISODate(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(toISODate(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// Epley 公式估算 1RM（保留 1 位小数）
export function estimate1RM(weight, reps) {
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return Math.round(w * 10) / 10;
  return Math.round(w * (1 + r / 30) * 10) / 10;
}

// 解析目标次数上限：如 "8-12" -> 12, "10" -> 10, "力竭" / "30-45秒" -> null
export function parseTargetRepsMax(targetReps) {
  if (typeof targetReps !== 'string' || /秒|力竭/.test(targetReps)) return null;
  const nums = targetReps.match(/\d+/g);
  if (!nums || !nums.length) return null;
  return Number(nums[nums.length - 1]);
}

/**
 * 渐进超负荷判断：
 * 当最近 2 次该训练日的记录中，该动作均练满目标组数且每组次数均达到目标上限，
 * 返回建议提示文案；否则返回 null。
 */
export function checkOverloadHint(exercise, recentSessions) {
  if (!exercise || !Array.isArray(recentSessions) || recentSessions.length < 2) return null;
  const targetMax = parseTargetRepsMax(exercise.target_reps);
  const targetSets = Number(exercise.target_sets) || 0;
  if (!targetMax || targetSets <= 0) return null;

  const lastTwo = recentSessions.slice(0, 2);
  for (const sess of lastTwo) {
    const exLogs = (sess.logs || []).filter(l => Number(l.plan_exercise_id) === Number(exercise.id));
    const valid = exLogs.filter(l => l.weight != null && Number(l.weight) > 0 && l.reps != null && Number(l.reps) >= targetMax);
    if (valid.length < targetSets) return null;
  }
  return '可尝试 +2.5kg';
}
