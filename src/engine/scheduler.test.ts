import { describe, it, expect } from 'vitest';
import { calculateNextRevision, getIntervalForStage, DEFAULT_INTERVALS } from './scheduler';
import { addDays } from 'date-fns';

const NOW = new Date('2024-01-15T12:00:00Z');

describe('getIntervalForStage', () => {
  it('returns correct intervals for each stage', () => {
    expect(getIntervalForStage(1)).toBe(1);
    expect(getIntervalForStage(2)).toBe(3);
    expect(getIntervalForStage(3)).toBe(7);
    expect(getIntervalForStage(4)).toBe(14);
    expect(getIntervalForStage(5)).toBe(30);
    expect(getIntervalForStage(6)).toBe(60);
  });

  it('clamps to max stage for stages beyond 6', () => {
    expect(getIntervalForStage(7)).toBe(DEFAULT_INTERVALS[6]);
    expect(getIntervalForStage(100)).toBe(DEFAULT_INTERVALS[6]);
  });

  it('clamps to stage 1 for zero/negative stages', () => {
    expect(getIntervalForStage(0)).toBe(DEFAULT_INTERVALS[1]);
    expect(getIntervalForStage(-1)).toBe(DEFAULT_INTERVALS[1]);
  });
});

describe('calculateNextRevision — again', () => {
  it('resets stage to 1 and schedules for +1 day', () => {
    const result = calculateNextRevision(
      { currentStage: 4, rating: 'again', currentIntervalDays: 14 },
      NOW
    );
    expect(result.newStage).toBe(1);
    expect(result.intervalDays).toBe(1);
    expect(result.nextRevisionAt.toISOString().startsWith('2024-01-16')).toBe(true);
  });
});

describe('calculateNextRevision — hard', () => {
  it('stays at current stage and multiplies interval by 1.2', () => {
    const result = calculateNextRevision(
      { currentStage: 3, rating: 'hard', currentIntervalDays: 7 },
      NOW
    );
    expect(result.newStage).toBe(3);
    expect(result.intervalDays).toBe(Math.round(7 * 1.2)); // 8
    expect(result.nextRevisionAt).toEqual(addDays(NOW, 8));
  });

  it('never schedules less than 1 day', () => {
    const result = calculateNextRevision(
      { currentStage: 1, rating: 'hard', currentIntervalDays: 0 },
      NOW
    );
    expect(result.intervalDays).toBeGreaterThanOrEqual(1);
  });
});

describe('calculateNextRevision — good', () => {
  it('advances stage by 1 and uses default interval', () => {
    const result = calculateNextRevision(
      { currentStage: 2, rating: 'good', currentIntervalDays: 3 },
      NOW
    );
    expect(result.newStage).toBe(3);
    expect(result.intervalDays).toBe(DEFAULT_INTERVALS[3]); // 7
    expect(result.nextRevisionAt).toEqual(addDays(NOW, 7));
  });

  it('caps stage at 6', () => {
    const result = calculateNextRevision(
      { currentStage: 6, rating: 'good', currentIntervalDays: 60 },
      NOW
    );
    expect(result.newStage).toBe(6);
    expect(result.intervalDays).toBe(DEFAULT_INTERVALS[6]);
  });
});

describe('calculateNextRevision — easy', () => {
  it('advances stage by 2 and uses 1.5x interval', () => {
    const result = calculateNextRevision(
      { currentStage: 2, rating: 'easy', currentIntervalDays: 3 },
      NOW
    );
    expect(result.newStage).toBe(4); // 2 + 2
    const expectedInterval = Math.round(DEFAULT_INTERVALS[4] * 1.5); // 14 * 1.5 = 21
    expect(result.intervalDays).toBe(expectedInterval);
    expect(result.nextRevisionAt).toEqual(addDays(NOW, expectedInterval));
  });

  it('caps stage at 6 even when advancing 2', () => {
    const result = calculateNextRevision(
      { currentStage: 5, rating: 'easy', currentIntervalDays: 30 },
      NOW
    );
    expect(result.newStage).toBe(6);
  });
});
