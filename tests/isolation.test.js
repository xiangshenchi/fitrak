import { describe, it, expect } from 'vitest';
import { onRequest as middleware } from '../functions/api/_middleware.js';
import { signToken } from '../functions/api/_auth.js';
import { onRequestPost as registerPost } from '../functions/api/register.js';
import { onRequestPost as sessionsPost } from '../functions/api/sessions.js';
import { onRequestPost as setLogsPost } from '../functions/api/set-logs.js';
import { onRequestDelete as bwDelete } from '../functions/api/body-weights.js';

function createMockDb(handlers) {
  const makeStmt = (sql, binds = []) => ({
    sql,
    binds,
    bind(...args) { return makeStmt(sql, args); },
    first() { return handlers.first?.(sql, binds) ?? null; },
    all() { return handlers.all?.(sql, binds) ?? { results: [] }; },
    run() { return handlers.run?.(sql, binds) ?? { meta: { last_row_id: 1, changes: 1 } }; },
  });
  return {
    prepare(sql) { return makeStmt(sql); },
    async batch(stmts) {
      const out = [];
      for (const s of stmts) out.push(await s.run());
      return out;
    },
  };
}

describe('middleware token handling', () => {
  const secret = 'mw-secret';
  it('accepts v1 token and upgrades to uid=1 non-demo', async () => {
    const token = await signToken(secret, Date.now() + 60_000);
    const context = {
      request: new Request('https://x/api/plan', { headers: { Cookie: `fit_auth=${token}` } }),
      env: { AUTH_SECRET: secret },
      next: () => new Response('ok', { status: 200 }),
    };
    const res = await middleware(context);
    expect(res.status).toBe(200);
    expect(context.data.user).toEqual({ uid: 1, demo: false });
  });

  it('blocks non-GET requests in demo mode with 403', async () => {
    const token = await signToken(secret, { uid: 1, demo: true }, Date.now() + 60_000);
    const context = {
      request: new Request('https://x/api/sessions', { method: 'POST', headers: { Cookie: `fit_auth=${token}` } }),
      env: { AUTH_SECRET: secret },
      next: () => new Response('ok', { status: 200 }),
    };
    const res = await middleware(context);
    expect(res.status).toBe(403);
  });
});

describe('multi-user isolation', () => {
  it('register clones plan_exercises with new user_id', async () => {
    const insertedExercises = [];
    const DB = createMockDb({
      first(sql) {
        if (sql.includes('SELECT COUNT(*)')) return { n: 0 };
        if (sql.includes('SELECT id FROM users')) return null;
        return null;
      },
      all(sql) {
        if (sql.includes('FROM plan_days WHERE user_id = 1')) {
          return { results: [{ id: 1, name: '上肢A' }] };
        }
        if (sql.includes('FROM plan_exercises WHERE day_id = ?')) {
          return { results: [{ sort: 1, name: '哑铃卧推', equipment: '哑铃', target_sets: 4, target_reps: '8-12' }] };
        }
        return { results: [] };
      },
      run(sql, binds) {
        if (sql.includes('INSERT INTO users')) return { meta: { last_row_id: 2 } };
        if (sql.includes('INSERT INTO plan_days')) return { meta: { last_row_id: 10 } };
        if (sql.includes('INSERT INTO plan_exercises')) {
          insertedExercises.push({ sql, binds });
        }
        return { meta: { last_row_id: 100 } };
      },
    });

    const res = await registerPost({
      request: new Request('https://x/api/register', {
        method: 'POST',
        body: JSON.stringify({ username: 'alice', password: 'password123', confirm: 'password123' }),
      }),
      env: { DB, AUTH_SECRET: 's' },
    });
    expect(res.status).toBe(201);
    expect(insertedExercises.length).toBe(1);
    expect(insertedExercises[0].sql).toContain('user_id');
    expect(insertedExercises[0].binds[0]).toBe(2);
    expect(insertedExercises[0].binds[1]).toBe(10);
  });

  it('register rejects mismatched confirm even when confirm is empty string', async () => {
    const DB = createMockDb({
      first() { return { n: 0 }; },
    });
    const res = await registerPost({
      request: new Request('https://x/api/register', {
        method: 'POST',
        body: JSON.stringify({ username: 'alice', password: 'password123', confirm: '' }),
      }),
      env: { DB, AUTH_SECRET: 's' },
    });
    expect(res.status).toBe(400);
  });

  it('sessions POST rejects foreign day_id and writes user_id on set_logs', async () => {
    const insertedLogs = [];
    const DB = createMockDb({
      first(sql, binds) {
        if (sql.includes('FROM plan_days WHERE id = ? AND user_id = ?')) {
          return binds[0] === 10 && binds[1] === 2 ? { id: 10 } : null;
        }
        if (sql.includes('FROM sessions WHERE user_id = ?')) return null;
        return null;
      },
      all(sql, binds) {
        if (sql.includes('FROM plan_exercises pe')) {
          return binds[0] === 2 && binds[1] === 50 ? { results: [{ id: 50 }] } : { results: [] };
        }
        return { results: [] };
      },
      run(sql, binds) {
        if (sql.includes('INSERT INTO sessions')) return { meta: { last_row_id: 77 } };
        if (sql.includes('INSERT INTO set_logs')) insertedLogs.push({ sql, binds });
        return { meta: { last_row_id: 1 } };
      },
    });

    const badDay = await sessionsPost({
      request: new Request('https://x/api/sessions', {
        method: 'POST',
        body: JSON.stringify({ date: '2026-10-20', day_id: 1 }),
      }),
      env: { DB },
      data: { user: { uid: 2, demo: false } },
    });
    expect(badDay.status).toBe(404);

    const badEx = await sessionsPost({
      request: new Request('https://x/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          date: '2026-10-20',
          day_id: 10,
          logs: [{ plan_exercise_id: 999, set_no: 1, weight: 20, reps: 10 }],
        }),
      }),
      env: { DB },
      data: { user: { uid: 2, demo: false } },
    });
    expect(badEx.status).toBe(400);

    const ok = await sessionsPost({
      request: new Request('https://x/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          date: '2026-10-20',
          day_id: 10,
          logs: [{ plan_exercise_id: 50, set_no: 1, weight: 20, reps: 10 }],
        }),
      }),
      env: { DB },
      data: { user: { uid: 2, demo: false } },
    });
    expect(ok.status).toBe(200);
    expect(insertedLogs.length).toBe(1);
    expect(insertedLogs[0].sql).toContain('user_id');
    expect(insertedLogs[0].binds[0]).toBe(2);
  });

  it('set-logs POST rejects foreign plan_exercise_id and writes user_id', async () => {
    const inserted = [];
    const DB = createMockDb({
      first(sql, binds) {
        if (sql.includes('FROM sessions WHERE id = ? AND user_id = ?')) {
          return binds[0] === 77 && binds[1] === 2 ? { id: 77 } : null;
        }
        if (sql.includes('FROM plan_exercises pe')) {
          return binds[0] === 50 && binds[1] === 2 ? { id: 50 } : null;
        }
        return null;
      },
      run(sql, binds) {
        if (sql.includes('INSERT INTO set_logs')) inserted.push({ sql, binds });
        return { meta: { last_row_id: 9 } };
      },
    });

    const bad = await setLogsPost({
      request: new Request('https://x/api/set-logs', {
        method: 'POST',
        body: JSON.stringify({ session_id: 77, plan_exercise_id: 999, set_no: 1, weight: 10, reps: 8 }),
      }),
      env: { DB },
      data: { user: { uid: 2, demo: false } },
    });
    expect(bad.status).toBe(400);

    const ok = await setLogsPost({
      request: new Request('https://x/api/set-logs', {
        method: 'POST',
        body: JSON.stringify({ session_id: 77, plan_exercise_id: 50, set_no: 1, weight: 10, reps: 8 }),
      }),
      env: { DB },
      data: { user: { uid: 2, demo: false } },
    });
    expect(ok.status).toBe(201);
    expect(inserted[0].binds[0]).toBe(2);
  });

  it('body-weights DELETE returns 404 for missing or foreign record', async () => {
    const DB = createMockDb({ first() { return null; } });
    const res = await bwDelete({
      request: new Request('https://x/api/body-weights?id=123', { method: 'DELETE' }),
      env: { DB },
      data: { user: { uid: 2, demo: false } },
    });
    expect(res.status).toBe(404);
  });
});
