import type { ConsistencyLevel } from '../types/tracker';

export const PEAK_DAILY_GOAL = 5;

export function getConsistencyLevel(completedCount: number): ConsistencyLevel {
  if (completedCount <= 0) return 0;
  if (completedCount === 1) return 1;
  if (completedCount === 2) return 2;
  if (completedCount <= 4) return 3;
  return 4;
}

export function getLevelLabel(level: ConsistencyLevel): string {
  switch (level) {
    case 0:
      return 'No tasks';
    case 1:
      return 'Warming up';
    case 2:
      return 'Building momentum';
    case 3:
      return 'Strong effort';
    case 4:
      return 'Peak consistency';
  }
}

export const CONSISTENCY_LEVELS: readonly ConsistencyLevel[] = [0, 1, 2, 3, 4];
