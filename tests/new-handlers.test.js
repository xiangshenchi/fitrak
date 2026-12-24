import { describe, it, expect } from 'vitest';
import { onRequestGet as lastGet } from '../functions/api/sessions-last.js';
import { onRequestGet as progGet } from '../functions/api/exercise-progress.js';

const ctx = url => ({
  request: new Request(url),
  env: { DB: null },
  data: { user: { uid: 1, demo: false } },
});

describe('sessions-last validation', () => {
  it('returns 401 when unauthorized', async () => {
    const res = await lastGet({ request: new Request('https://x/api/sessions-last?day_id=1'), env: { DB: null } });
    expect(res.status).toBe(401);
  });
  it('rejects invalid day_id', async () => {
    const res = await lastGet(ctx('https://x/api/sessions-last?day_id=abc'));
    expect(res.status).toBe(400);
  });
  it('rejects invalid before_date', async () => {
    const res = await lastGet(ctx('https://x/api/sessions-last?day_id=1&before_date=bad'));
    expect(res.status).toBe(400);
  });
});

describe('exercise-progress validation', () => {
  it('returns 401 when unauthorized', async () => {
    const res = await progGet({ request: new Request('https://x/api/exercise-progress?plan_exercise_id=1'), env: { DB: null } });
    expect(res.status).toBe(401);
  });
  it('rejects non-positive plan_exercise_id', async () => {
    const res = await progGet(ctx('https://x/api/exercise-progress?plan_exercise_id=0'));
    expect(res.status).toBe(400);
  });
});
