import { json } from './_auth.js';

export async function onRequestGet({ env, data }) {
  const user = data?.user;
  if (!user || user.uid == null) return json({ error: 'unauthorized' }, 401);
  if (user.demo) {
    return json({ user: { uid: user.uid, username: 'demo', demo: true } });
  }
  let username = null;
  try {
    const row = await env.DB.prepare('SELECT username FROM users WHERE id = ?').bind(user.uid).first();
    username = row?.username ?? null;
  } catch { /* fallback if lookup fails */ }
  return json({ user: { uid: user.uid, username, demo: false } });
}
