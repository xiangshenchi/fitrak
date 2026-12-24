import { describe, it, expect } from 'vitest';
import {
  estimate1RM,
  parseTargetRepsMax,
  checkOverloadHint,
  computeStreak,
  fmtVolume,
  weekCountOf,
} from '../public/js/stats.js';

describe('estimate1RM', () => {
  it('returns weight directly for 1 rep', () => {
    expect(estimate1RM(100, 1)).toBe(100);
  });
  it('computes Epley 1RM for multiple reps', () => {
    expect(estimate1RM(60, 10)).toBe(80);
  });
  it('returns 0 for invalid or zero input', () => {
    expect(estimate1RM(0, 10)).toBe(0);
    expect(estimate1RM(60, 0)).toBe(0);
  });
});

describe('parseTargetRepsMax', () => {
  it('parses range and single numbers', () => {
    expect(parseTargetRepsMax('8-12')).toBe(12);
    expect(parseTargetRepsMax('10')).toBe(10);
  });
  it('returns null for time-based or failure targets', () => {
    expect(parseTargetRepsMax('30-45秒')).toBeNull();
    expect(parseTargetRepsMax('力竭')).toBeNull();
  });
});

describe('checkOverloadHint', () => {
  const ex = { id: 1, target_sets: 3, target_reps: '8-12' };

  it('returns hint when last 2 sessions both hit target sets and max reps', () => {
    const recent = [
      { logs: [{ plan_exercise_id: 1, weight: 20, reps: 12 }, { plan_exercise_id: 1, weight: 20, reps: 12 }, { plan_exercise_id: 1, weight: 20, reps: 13 }] },
      { logs: [{ plan_exercise_id: 1, weight: 20, reps: 12 }, { plan_exercise_id: 1, weight: 20, reps: 12 }, { plan_exercise_id: 1, weight: 20, reps: 12 }] },
    ];
    expect(checkOverloadHint(ex, recent)).toBe('可尝试 +2.5kg');
  });

  it('returns null when fewer than 2 sessions or reps below max', () => {
    expect(checkOverloadHint(ex, [{ logs: [] }])).toBeNull();
    const partial = [
      { logs: [{ plan_exercise_id: 1, weight: 20, reps: 12 }, { plan_exercise_id: 1, weight: 20, reps: 10 }, { plan_exercise_id: 1, weight: 20, reps: 12 }] },
      { logs: [{ plan_exercise_id: 1, weight: 20, reps: 12 }, { plan_exercise_id: 1, weight: 20, reps: 12 }, { plan_exercise_id: 1, weight: 20, reps: 12 }] },
    ];
    expect(checkOverloadHint(ex, partial)).toBeNull();
  });
});

describe('streak & volume helpers', () => {
  it('computes consecutive days including yesterday fallback', () => {
    const list = [{ date: '2026-12-21' }, { date: '2026-12-22' }, { date: '2026-12-23' }];
    expect(computeStreak(list, '2026-12-24')).toBe(3);
  });
  it('formats volume in kg or t', () => {
    expect(fmtVolume(0)).toBe('0');
    expect(fmtVolume(850)).toBe('850kg');
    expect(fmtVolume(3450)).toBe('3.5t');
  });
  it('counts sessions within the week', () => {
    const list = [{ date: '2026-12-21' }, { date: '2026-12-24' }, { date: '2026-12-19' }];
    expect(weekCountOf(list, '2026-12-24')).toBe(2);
  });
});
