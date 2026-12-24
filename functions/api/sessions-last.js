import { json } from './_auth.js';
import { isPositiveInt, isValidDate } from './_validate.js';

/**
 * 获取当前用户在指定训练日「严格早于某日期」的最近 2 次训练及明细
 * 用于：1) 上次训练重量/次数参考；2) 渐进超负荷连续达标判断
 */
export async function onRequestGet({ request, env, data }) {
  const uid = data?.user?.uid;
  if (uid == null) return json({ error: 'unauthorized' }, 401);

  const u = new URL(request.url);
  const dayId = Number(u.searchParams.get('day_id'));
  if (!isPositiveInt(dayId)) return json({ error: 'invalid day_id' }, 400);

  const beforeDate = u.searchParams.get('before_date') || '9999-12-31';
  if (beforeDate !== '9999-12-31' && !isValidDate(beforeDate)) {
    return json({ error: 'invalid before_date' }, 400);
  }

  const { results: sessRows } = await env.DB.prepare(
    'SELECT id, date, note FROM sessions WHERE user_id = ? AND day_id = ? AND date < ? ORDER BY date DESC, id DESC LIMIT 2'
  ).bind(uid, dayId, beforeDate).all();

  if (!sessRows.length) return json({ sessions: [] });

  const ids = sessRows.map(s => s.id);
  const placeholders = ids.map(() => '?').join(',');
  const { results: logRows } = await env.DB.prepare(
    `SELECT session_id, plan_exercise_id, set_no, weight, reps
     FROM set_logs
     WHERE session_id IN (${placeholders})
     ORDER BY set_no`
  ).bind(...ids).all();

  const bySess = new Map(sessRows.map(s => [s.id, { ...s, logs: [] }]));
  for (const l of logRows) {
    bySess.get(l.session_id)?.logs.push(l);
  }
  return json({ sessions: sessRows.map(s => bySess.get(s.id)) });
}
