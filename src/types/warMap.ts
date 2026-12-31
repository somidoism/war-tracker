export type WarMapTab = 'annual' | 'monthly' | 'objectives' | 'review' | 'goals' | 'rice';

export type LifeGoalDomain =
  | 'health'
  | 'spirituality'
  | 'education'
  | 'relationships_personal'
  | 'relationships_business'
  | 'business';

export type GoalTimeframe = '1m' | '1q' | '6m' | '1y' | '2y' | '5y';

export type LifeGoalsMap = Record<LifeGoalDomain, Record<GoalTimeframe, ObjectiveItem[]>>;

export type QuarterKey = 'Q1' | 'Q2' | 'Q3' | 'Q4';

export type MonthKey = `${number}-${string}`;

export interface LegendCategory {
  id: string;
  name: string;
  color: string;
  description?: string;
}

export interface DayAssignment {
  categoryId: string;
  note?: string;
  sourceProjectId?: string;
}

export interface MonthlyActionItem {
  id: string;
  dateKey: string; // YYYY-MM-DD
  text: string;
  completed: boolean;
  createdAt: number;
}

export interface ObjectiveItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface QuarterPlan {
  theme: string;
  objectives: ObjectiveItem[];
  reflection: string;
}

export interface WeeklyReview {
  weekStartKey: string; // Monday YYYY-MM-DD
  movedNeedle: string;
  wastedTime: string;
  topPriorities: string;
  logged?: boolean;
  loggedAt?: number;
  updatedAt: number;
}

export interface RiceProject {
  id: string;
  name: string;
  reach: number;
  impact: number;
  confidence: number; // 0..100 percentage
  effort: number;
  priorityOrder: number;
  color: string;
  categoryId?: string;
  startDate: string; // YYYY-MM-DD or ''
  finishDate: string; // YYYY-MM-DD or ''
  notes?: string;
}

export interface WarMapYearData {
  year: number;
  assignments: Record<string, DayAssignment>; // keyed by YYYY-MM-DD
  actionItems: MonthlyActionItem[];
  monthlyObjectives: Record<MonthKey, ObjectiveItem[]>; // keyed by YYYY-MM
  annualObjectives: ObjectiveItem[];
  quarters: Record<QuarterKey, QuarterPlan>;
  weeklyReviews?: Record<string, WeeklyReview>; // keyed by Monday YYYY-MM-DD
  riceProjects: RiceProject[];
}

export interface WarMapState {
  version: 1;
  legend: LegendCategory[];
  years: Record<number, WarMapYearData>;
  lifeGoals?: Partial<Record<LifeGoalDomain, Partial<Record<GoalTimeframe, ObjectiveItem[]>>>>;
}

/**
 * Backend-agnostic repository contract for Codex or future API/DB integration.
 * The frontend currently persists synchronously via localStorage (`war_map_v1`)
 * inside `useWarMapStore`. Swap that adapter with an async implementation of
 * this interface to persist War Map data to SQLite, Supabase, or a local server.
 */
export interface WarMapRepository {
  load(): Promise<WarMapState | null>;
  save(state: WarMapState): Promise<void>;
  exportJson(state: WarMapState): string;
  importJson(raw: string): WarMapState;
  reset(): Promise<void>;
}
