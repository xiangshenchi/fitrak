import { json } from './_auth.js';
import { isPositiveInt } from './_validate.js';

/**
 * 获取当前用户指定动作的历史力量进步曲线（按日期聚合）
 * 返回：最高重量、当日最大次数、估算 1RM（Epley 公式）、当日总容量
 */
export async function onRequestGet({ request, env, data }) {
  const uid = data?.user?.uid;
  if (uid == null) return json({ error: 'unauthorized' }, 401);

  const exId = Number(new URL(request.url).searchParams.get('plan_exercise_id'));
  if (!isPositiveInt(exId)) return json({ error: 'invalid plan_exercise_id' }, 400);

  const { results } = await env.DB.prepare(
    `SELECT s.date, l.weight, l.reps
     FROM set_logs l
     JOIN sessions s ON s.id = l.session_id
     WHERE s.user_id = ? AND l.plan_exercise_id = ?
     ORDER BY s.date ASC, l.set_no ASC`
  ).bind(uid, exId).all();

  const byDate = new Map();
  for (const r of results) {
    const w = Number(r.weight) || 0;
    const rp = Number(r.reps) || 0;
    if (w <= 0 && rp <= 0) continue;

    let entry = byDate.get(r.date);
    if (!entry) {
      entry = { date: r.date, maxWeight: 0, maxReps: 0, est1RM: 0, volume: 0 };
      byDate.set(r.date, entry);
    }
    if (w > entry.maxWeight) entry.maxWeight = w;
    if (rp > entry.maxReps) entry.maxReps = rp;
    const e1rm = rp > 1 ? w * (1 + rp / 30) : w;
    if (e1rm > entry.est1RM) entry.est1RM = Math.round(e1rm * 10) / 10;
    entry.volume += w * rp;
  }

  return json({ points: [...byDate.values()] });
}
