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
      return 'Standby';
    case 1:
      return 'First Blood';
    case 2:
      return 'Momentum';
    case 3:
      return 'Locked In';
    case 4:
      return 'WAR MODE';
  }
}

export const CONSISTENCY_LEVELS: readonly ConsistencyLevel[] = [0, 1, 2, 3, 4];
