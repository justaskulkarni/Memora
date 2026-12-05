/**
 * Memora Spaced Repetition Scheduler
 *
 * Pure functions — no UI dependencies, fully testable.
 * Designed to be swappable with FSRS in the future.
 */

import { addDays } from 'date-fns';
import type { RecallRating, SchedulerInput, SchedulerOutput } from '@/types';

// ============================================================
// Default interval table (in days) for each revision stage
// Stage is 1-indexed. Stage >= 7 uses the last interval.
// ============================================================
export const DEFAULT_INTERVALS: Record<number, number> = {
  1: 1,
  2: 3,
  3: 7,
  4: 14,
  5: 30,
  6: 60,
};

export const MAX_STAGE = 6;

/**
 * Returns the interval in days for a given stage.
 */
export function getIntervalForStage(stage: number): number {
  if (stage <= 0) return DEFAULT_INTERVALS[1];
  if (stage >= MAX_STAGE) return DEFAULT_INTERVALS[MAX_STAGE];
  return DEFAULT_INTERVALS[stage] ?? DEFAULT_INTERVALS[MAX_STAGE];
}

/**
 * Calculate the next revision schedule based on a recall rating.
 *
 * Rating rules:
 * - again: Reset to stage 1, +1 day
 * - hard:  Stay at current stage, interval * 1.2 (min 1 day)
 * - good:  Advance to next stage, use default interval for new stage
 * - easy:  Advance 2 stages, interval * 1.5
 */
export function calculateNextRevision(
  input: SchedulerInput,
  now: Date = new Date()
): SchedulerOutput {
  const { currentStage, rating, currentIntervalDays } = input;

  let newStage: number;
  let intervalDays: number;

  switch (rating) {
    case 'again': {
      newStage = 1;
      intervalDays = DEFAULT_INTERVALS[1];
      break;
    }
    case 'hard': {
      newStage = currentStage; // stay at same stage
      intervalDays = Math.max(1, Math.round(currentIntervalDays * 1.2));
      break;
    }
    case 'good': {
      newStage = Math.min(currentStage + 1, MAX_STAGE);
      intervalDays = getIntervalForStage(newStage);
      break;
    }
    case 'easy': {
      newStage = Math.min(currentStage + 2, MAX_STAGE);
      const baseInterval = getIntervalForStage(newStage);
      intervalDays = Math.round(baseInterval * 1.5);
      break;
    }
    default: {
      // Fallback: treat as 'good'
      newStage = Math.min(currentStage + 1, MAX_STAGE);
      intervalDays = getIntervalForStage(newStage);
    }
  }

  const nextRevisionAt = addDays(now, intervalDays);

  return { newStage, intervalDays, nextRevisionAt };
}

/**
 * Returns whether a learning unit is due for revision.
 */
export function isDue(nextRevisionAt: string | Date, now: Date = new Date()): boolean {
  const revDate = typeof nextRevisionAt === 'string' ? new Date(nextRevisionAt) : nextRevisionAt;
  return revDate <= now;
}

/**
 * Returns whether a learning unit is overdue (past due date + 1 day buffer).
 */
export function isOverdue(nextRevisionAt: string | Date, now: Date = new Date()): boolean {
  const revDate = typeof nextRevisionAt === 'string' ? new Date(nextRevisionAt) : nextRevisionAt;
  return revDate < addDays(now, -1);
}

/**
 * Formats the next revision date as a human-readable string.
 */
export function formatNextRevision(nextRevisionAt: string | Date, now: Date = new Date()): string {
  const revDate = typeof nextRevisionAt === 'string' ? new Date(nextRevisionAt) : nextRevisionAt;
  const diffMs = revDate.getTime() - now.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return `${Math.abs(diffDays)}d overdue`;
  if (diffDays === 0) return 'Due today';
  if (diffDays === 1) return 'Due tomorrow';
  if (diffDays < 7) return `In ${diffDays} days`;
  if (diffDays < 30) return `In ${Math.round(diffDays / 7)} weeks`;
  return `In ${Math.round(diffDays / 30)} months`;
}
