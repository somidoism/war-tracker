import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_LEGEND,
  WAR_MAP_PALETTE,
  createEmptyYearData,
  createWarMapMockState,
} from '../data/warMapMock';
import type {
  GoalTimeframe,
  LifeGoalDomain,
  MonthKey,
  MonthlyActionItem,
  QuarterKey,
  RiceProject,
  WarMapState,
  WarMapYearData,
  WeeklyReview,
} from '../types/warMap';
import {
  calculateRiceScore,
  expandDateRange,
  formatMonthKey,
  parseDateKey,
} from '../utils/warMapDate';

export const WAR_MAP_STORAGE_KEY = 'war_map_v1';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadInitialState(): WarMapState {
  try {
    const raw = window.localStorage.getItem(WAR_MAP_STORAGE_KEY);
    if (!raw) return createWarMapMockState();
    const parsed = JSON.parse(raw) as Partial<WarMapState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.years) {
      return createWarMapMockState();
    }
    return {
      version: 1,
      legend: Array.isArray(parsed.legend) && parsed.legend.length > 0
        ? parsed.legend
        : DEFAULT_LEGEND.map((c) => ({ ...c })),
      years: parsed.years,
      lifeGoals: parsed.lifeGoals,
    };
  } catch {
    return createWarMapMockState();
  }
}

function ensureYear(state: WarMapState, year: number): WarMapYearData {
  return state.years[year] ?? createEmptyYearData(year);
}

export function useWarMapStore() {
  const [state, setState] = useState<WarMapState>(loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(WAR_MAP_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Quota or privacy mode failure — keep in-memory state intact.
    }
  }, [state]);

  const getYearData = useCallback(
    (year: number): WarMapYearData => state.years[year] ?? createEmptyYearData(year),
    [state.years]
  );

  // ---------- Legend Category CRUD ----------
  const addLegendCategory = useCallback((name: string, color?: string) => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const id = createId('cat');
    setState((prev) => ({
      ...prev,
      legend: [
        ...prev.legend,
        {
          id,
          name: trimmed,
          color: color ?? WAR_MAP_PALETTE[prev.legend.length % WAR_MAP_PALETTE.length],
        },
      ],
    }));
    return id;
  }, []);

  const updateLegendCategory = useCallback(
    (id: string, patch: { name?: string; color?: string; description?: string }) => {
      setState((prev) => ({
        ...prev,
        legend: prev.legend.map((cat) => (cat.id === id ? { ...cat, ...patch } : cat)),
      }));
    },
    []
  );

  const deleteLegendCategory = useCallback((id: string) => {
    setState((prev) => {
      const nextYears: Record<number, WarMapYearData> = {};
      for (const [yk, yd] of Object.entries(prev.years)) {
        const nextAssignments = { ...yd.assignments };
        for (const [dk, assignment] of Object.entries(nextAssignments)) {
          if (assignment.categoryId === id) delete nextAssignments[dk];
        }
        nextYears[Number(yk)] = { ...yd, assignments: nextAssignments };
      }
      return {
        ...prev,
        legend: prev.legend.filter((c) => c.id !== id),
        years: nextYears,
      };
    });
  }, []);

  // ---------- Annual Day / Range Assignments ----------
  const assignDateRange = useCallback(
    (startKey: string, endKey: string, categoryId: string | null, note?: string, sourceProjectId?: string) => {
      const keys = expandDateRange(startKey, endKey);
      if (keys.length === 0) return;
      setState((prev) => {
        const nextYears = { ...prev.years };
        for (const dk of keys) {
          const parsed = parseDateKey(dk);
          if (!parsed) continue;
          const yd = nextYears[parsed.year] ?? createEmptyYearData(parsed.year);
          const nextAssignments = { ...yd.assignments };
          if (categoryId === null) {
            delete nextAssignments[dk];
          } else {
            nextAssignments[dk] = { categoryId, note, sourceProjectId };
          }
          nextYears[parsed.year] = { ...yd, assignments: nextAssignments };
        }
        return { ...prev, years: nextYears };
      });
    },
    []
  );

  const clearYearAssignments = useCallback((year: number) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      return {
        ...prev,
        years: { ...prev.years, [year]: { ...yd, assignments: {} } },
      };
    });
  }, []);

  // ---------- Monthly Action Items (synced with Tracker + Consistency + Todoist via App) ----------
  const addActionItem = useCallback((dateKey: string, text: string): MonthlyActionItem | null => {
    const trimmed = text.trim();
    const parsed = parseDateKey(dateKey);
    if (!trimmed || !parsed) return null;
    const created: MonthlyActionItem = {
      id: createId('wm-a'),
      dateKey,
      text: trimmed,
      completed: false,
      createdAt: Date.now(),
    };
    setState((prev) => {
      const yd = ensureYear(prev, parsed.year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [parsed.year]: {
            ...yd,
            actionItems: [...yd.actionItems, created],
          },
        },
      };
    });
    return created;
  }, []);

  const setActionItemCompleted = useCallback(
    (year: number, itemId: string, completed: boolean) => {
      setState((prev) => {
        const yd = ensureYear(prev, year);
        if (!yd.actionItems.some((it) => it.id === itemId)) return prev;
        return {
          ...prev,
          years: {
            ...prev.years,
            [year]: {
              ...yd,
              actionItems: yd.actionItems.map((it) =>
                it.id === itemId ? { ...it, completed } : it
              ),
            },
          },
        };
      });
    },
    []
  );

  const toggleActionItem = useCallback((year: number, itemId: string) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            actionItems: yd.actionItems.map((it) =>
              it.id === itemId ? { ...it, completed: !it.completed } : it
            ),
          },
        },
      };
    });
  }, []);

  const updateActionItem = useCallback((year: number, itemId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => {
      const yd = ensureYear(prev, year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            actionItems: yd.actionItems.map((it) =>
              it.id === itemId ? { ...it, text: trimmed } : it
            ),
          },
        },
      };
    });
  }, []);

  const deleteActionItem = useCallback((year: number, itemId: string) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            actionItems: yd.actionItems.filter((it) => it.id !== itemId),
          },
        },
      };
    });
  }, []);

  const rescheduleActionItem = useCallback((sourceYear: number, itemId: string, targetDateKey: string) => {
    const parsed = parseDateKey(targetDateKey);
    if (!parsed) return;
    setState((prev) => {
      const srcYear = ensureYear(prev, sourceYear);
      const item = srcYear.actionItems.find((it) => it.id === itemId);
      if (!item) return prev;
      if (parsed.year === sourceYear) {
        return {
          ...prev,
          years: {
            ...prev.years,
            [sourceYear]: {
              ...srcYear,
              actionItems: srcYear.actionItems.map((it) =>
                it.id === itemId ? { ...it, dateKey: targetDateKey } : it
              ),
            },
          },
        };
      }
      const dstYear = ensureYear(prev, parsed.year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [sourceYear]: {
            ...srcYear,
            actionItems: srcYear.actionItems.filter((it) => it.id !== itemId),
          },
          [parsed.year]: {
            ...dstYear,
            actionItems: [...dstYear.actionItems, { ...item, dateKey: targetDateKey }],
          },
        },
      };
    });
  }, []);

  // ---------- Monthly Objectives ----------
  const addMonthlyObjective = useCallback((year: number, month1Based: number, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const mk: MonthKey = formatMonthKey(year, month1Based);
    setState((prev) => {
      const yd = ensureYear(prev, year);
      const existing = yd.monthlyObjectives[mk] ?? [];
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            monthlyObjectives: {
              ...yd.monthlyObjectives,
              [mk]: [...existing, { id: createId('mo'), text: trimmed, completed: false }],
            },
          },
        },
      };
    });
  }, []);

  const toggleMonthlyObjective = useCallback((year: number, mk: MonthKey, objId: string) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            monthlyObjectives: {
              ...yd.monthlyObjectives,
              [mk]: (yd.monthlyObjectives[mk] ?? []).map((o) =>
                o.id === objId ? { ...o, completed: !o.completed } : o
              ),
            },
          },
        },
      };
    });
  }, []);

  const updateMonthlyObjective = useCallback((year: number, mk: MonthKey, objId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => {
      const yd = ensureYear(prev, year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            monthlyObjectives: {
              ...yd.monthlyObjectives,
              [mk]: (yd.monthlyObjectives[mk] ?? []).map((o) =>
                o.id === objId ? { ...o, text: trimmed } : o
              ),
            },
          },
        },
      };
    });
  }, []);

  const deleteMonthlyObjective = useCallback((year: number, mk: MonthKey, objId: string) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            monthlyObjectives: {
              ...yd.monthlyObjectives,
              [mk]: (yd.monthlyObjectives[mk] ?? []).filter((o) => o.id !== objId),
            },
          },
        },
      };
    });
  }, []);

  // ---------- Annual Objectives ----------
  const addAnnualObjective = useCallback((year: number, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => {
      const yd = ensureYear(prev, year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            annualObjectives: [
              ...yd.annualObjectives,
              { id: createId('ao'), text: trimmed, completed: false },
            ],
          },
        },
      };
    });
  }, []);

  const toggleAnnualObjective = useCallback((year: number, objId: string) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            annualObjectives: yd.annualObjectives.map((o) =>
              o.id === objId ? { ...o, completed: !o.completed } : o
            ),
          },
        },
      };
    });
  }, []);

  const updateAnnualObjective = useCallback((year: number, objId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => {
      const yd = ensureYear(prev, year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            annualObjectives: yd.annualObjectives.map((o) =>
              o.id === objId ? { ...o, text: trimmed } : o
            ),
          },
        },
      };
    });
  }, []);

  const deleteAnnualObjective = useCallback((year: number, objId: string) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            annualObjectives: yd.annualObjectives.filter((o) => o.id !== objId),
          },
        },
      };
    });
  }, []);

  // ---------- Quarterly Objectives & Reflections ----------
  const updateQuarterMeta = useCallback(
    (year: number, quarter: QuarterKey, patch: { theme?: string; reflection?: string }) => {
      setState((prev) => {
        const yd = ensureYear(prev, year);
        return {
          ...prev,
          years: {
            ...prev.years,
            [year]: {
              ...yd,
              quarters: {
                ...yd.quarters,
                [quarter]: { ...yd.quarters[quarter], ...patch },
              },
            },
          },
        };
      });
    },
    []
  );

  const addQuarterObjective = useCallback((year: number, quarter: QuarterKey, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => {
      const yd = ensureYear(prev, year);
      const q = yd.quarters[quarter];
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            quarters: {
              ...yd.quarters,
              [quarter]: {
                ...q,
                objectives: [...q.objectives, { id: createId(quarter.toLowerCase()), text: trimmed, completed: false }],
              },
            },
          },
        },
      };
    });
  }, []);

  const toggleQuarterObjective = useCallback((year: number, quarter: QuarterKey, objId: string) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      const q = yd.quarters[quarter];
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            quarters: {
              ...yd.quarters,
              [quarter]: {
                ...q,
                objectives: q.objectives.map((o) =>
                  o.id === objId ? { ...o, completed: !o.completed } : o
                ),
              },
            },
          },
        },
      };
    });
  }, []);

  const updateQuarterObjective = useCallback(
    (year: number, quarter: QuarterKey, objId: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setState((prev) => {
        const yd = ensureYear(prev, year);
        const q = yd.quarters[quarter];
        return {
          ...prev,
          years: {
            ...prev.years,
            [year]: {
              ...yd,
              quarters: {
                ...yd.quarters,
                [quarter]: {
                  ...q,
                  objectives: q.objectives.map((o) =>
                    o.id === objId ? { ...o, text: trimmed } : o
                  ),
                },
              },
            },
          },
        };
      });
    },
    []
  );

  const deleteQuarterObjective = useCallback((year: number, quarter: QuarterKey, objId: string) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      const q = yd.quarters[quarter];
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            quarters: {
              ...yd.quarters,
              [quarter]: {
                ...q,
                objectives: q.objectives.filter((o) => o.id !== objId),
              },
            },
          },
        },
      };
    });
  }, []);

  // ---------- RICE Prioritization ----------
  const addRiceProject = useCallback((year: number) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      const nextOrder = yd.riceProjects.length + 1;
      const defaultColor = WAR_MAP_PALETTE[(nextOrder - 1) % WAR_MAP_PALETTE.length];
      const nextProject: RiceProject = {
        id: createId('rice'),
        name: 'New Project',
        reach: 100,
        impact: 2,
        confidence: 80,
        effort: 2,
        priorityOrder: nextOrder,
        color: defaultColor,
        startDate: '',
        finishDate: '',
      };
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: { ...yd, riceProjects: [...yd.riceProjects, nextProject] },
        },
      };
    });
  }, []);

  const updateRiceProject = useCallback(
    (year: number, projectId: string, patch: Partial<Omit<RiceProject, 'id'>>) => {
      setState((prev) => {
        const yd = ensureYear(prev, year);
        return {
          ...prev,
          years: {
            ...prev.years,
            [year]: {
              ...yd,
              riceProjects: yd.riceProjects.map((p) =>
                p.id === projectId ? { ...p, ...patch } : p
              ),
            },
          },
        };
      });
    },
    []
  );

  const deleteRiceProject = useCallback((year: number, projectId: string) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      const filtered = yd.riceProjects
        .filter((p) => p.id !== projectId)
        .map((p, idx) => ({ ...p, priorityOrder: idx + 1 }));
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: { ...yd, riceProjects: filtered },
        },
      };
    });
  }, []);

  const sortRiceByScore = useCallback((year: number, direction: 'desc' | 'asc' = 'desc') => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      const sorted = [...yd.riceProjects]
        .sort((a, b) => {
          const sa = calculateRiceScore(a.reach, a.impact, a.confidence, a.effort);
          const sb = calculateRiceScore(b.reach, b.impact, b.confidence, b.effort);
          return direction === 'desc' ? sb - sa : sa - sb;
        })
        .map((p, idx) => ({ ...p, priorityOrder: idx + 1 }));
      return {
        ...prev,
        years: { ...prev.years, [year]: { ...yd, riceProjects: sorted } },
      };
    });
  }, []);

  const moveRiceProject = useCallback((year: number, projectId: string, delta: -1 | 1) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      const list = [...yd.riceProjects];
      const idx = list.findIndex((p) => p.id === projectId);
      const targetIdx = idx + delta;
      if (idx < 0 || targetIdx < 0 || targetIdx >= list.length) return prev;
      const [moved] = list.splice(idx, 1);
      list.splice(targetIdx, 0, moved);
      const reindexed = list.map((p, i) => ({ ...p, priorityOrder: i + 1 }));
      return {
        ...prev,
        years: { ...prev.years, [year]: { ...yd, riceProjects: reindexed } },
      };
    });
  }, []);

  /**
   * Assigns a RICE project's Start–Finish date range onto the Annual War Map.
   * Creates or reuses a legend category matching the project's color/name.
   */
  const assignRiceProjectToMap = useCallback((year: number, projectId: string): { ok: boolean; message: string } => {
    const yd = state.years[year] ?? createEmptyYearData(year);
    const project = yd.riceProjects.find((p) => p.id === projectId);
    if (!project) return { ok: false, message: 'Project not found.' };
    if (!project.startDate || !project.finishDate) {
      return { ok: false, message: 'Set both Start and Finish dates first.' };
    }
    const keys = expandDateRange(project.startDate, project.finishDate);
    if (keys.length === 0) return { ok: false, message: 'Invalid date range.' };

    setState((prev) => {
      let nextLegend = prev.legend;
      const existingCat = project.categoryId
        ? prev.legend.find((c) => c.id === project.categoryId)
        : undefined;
      let categoryId =
        existingCat && existingCat.color.toLowerCase() === project.color.toLowerCase()
          ? existingCat.id
          : prev.legend.find((c) => c.color.toLowerCase() === project.color.toLowerCase())?.id;

      if (!categoryId) {
        categoryId = createId('cat');
        nextLegend = [
          ...prev.legend,
          { id: categoryId, name: project.name.trim() || 'Project', color: project.color },
        ];
      }

      const nextYears = { ...prev.years };
      for (const dk of keys) {
        const parsed = parseDateKey(dk);
        if (!parsed) continue;
        const targetYear = nextYears[parsed.year] ?? createEmptyYearData(parsed.year);
        nextYears[parsed.year] = {
          ...targetYear,
          assignments: {
            ...targetYear.assignments,
            [dk]: {
              categoryId,
              note: project.name.trim() || undefined,
              sourceProjectId: project.id,
            },
          },
        };
      }

      const currentYear = nextYears[year] ?? createEmptyYearData(year);
      nextYears[year] = {
        ...currentYear,
        riceProjects: currentYear.riceProjects.map((p) =>
          p.id === project.id ? { ...p, categoryId } : p
        ),
      };

      return { ...prev, legend: nextLegend, years: nextYears };
    });

    return {
      ok: true,
      message: `Mapped ${keys.length} ${keys.length === 1 ? 'day' : 'days'} to Annual War Map.`,
    };
  }, [state.years]);

  const updateWeeklyReview = useCallback(
    (
      year: number,
      weekStartKey: string,
      patch: Partial<Pick<WeeklyReview, 'movedNeedle' | 'wastedTime' | 'topPriorities'>>
    ) => {
      setState((prev) => {
        const yd = ensureYear(prev, year);
        const existingMap = yd.weeklyReviews ?? {};
        const current: WeeklyReview = existingMap[weekStartKey] ?? {
          weekStartKey,
          movedNeedle: '',
          wastedTime: '',
          topPriorities: '',
          updatedAt: Date.now(),
        };
        return {
          ...prev,
          years: {
            ...prev.years,
            [year]: {
              ...yd,
              weeklyReviews: {
                ...existingMap,
                [weekStartKey]: {
                  ...current,
                  ...patch,
                  updatedAt: Date.now(),
                },
              },
            },
          },
        };
      });
    },
    []
  );

  const logWeeklyReview = useCallback((year: number, weekStartKey: string) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      const existingMap = yd.weeklyReviews ?? {};
      const current: WeeklyReview = existingMap[weekStartKey] ?? {
        weekStartKey,
        movedNeedle: '',
        wastedTime: '',
        topPriorities: '',
        updatedAt: Date.now(),
      };
      const now = Date.now();
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            weeklyReviews: {
              ...existingMap,
              [weekStartKey]: {
                ...current,
                logged: true,
                loggedAt: now,
                updatedAt: now,
              },
            },
          },
        },
      };
    });
  }, []);

  const deleteWeeklyReview = useCallback((year: number, weekStartKey: string) => {
    setState((prev) => {
      const yd = ensureYear(prev, year);
      const existingMap = { ...(yd.weeklyReviews ?? {}) };
      if (!existingMap[weekStartKey]) return prev;
      delete existingMap[weekStartKey];
      return {
        ...prev,
        years: {
          ...prev.years,
          [year]: {
            ...yd,
            weeklyReviews: existingMap,
          },
        },
      };
    });
  }, []);

  // ---------- Life Goals (6 Domains × 6 Time Horizons) ----------
  const addLifeGoal = useCallback(
    (domain: LifeGoalDomain, timeframe: GoalTimeframe, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setState((prev) => {
        const lifeGoals = prev.lifeGoals ?? {};
        const domainMap = lifeGoals[domain] ?? {};
        const existing = domainMap[timeframe] ?? [];
        return {
          ...prev,
          lifeGoals: {
            ...lifeGoals,
            [domain]: {
              ...domainMap,
              [timeframe]: [
                ...existing,
                { id: createId('lg'), text: trimmed, completed: false },
              ],
            },
          },
        };
      });
    },
    []
  );

  const toggleLifeGoal = useCallback(
    (domain: LifeGoalDomain, timeframe: GoalTimeframe, goalId: string) => {
      setState((prev) => {
        const lifeGoals = prev.lifeGoals ?? {};
        const domainMap = lifeGoals[domain] ?? {};
        const existing = domainMap[timeframe] ?? [];
        return {
          ...prev,
          lifeGoals: {
            ...lifeGoals,
            [domain]: {
              ...domainMap,
              [timeframe]: existing.map((g) =>
                g.id === goalId ? { ...g, completed: !g.completed } : g
              ),
            },
          },
        };
      });
    },
    []
  );

  const updateLifeGoal = useCallback(
    (domain: LifeGoalDomain, timeframe: GoalTimeframe, goalId: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setState((prev) => {
        const lifeGoals = prev.lifeGoals ?? {};
        const domainMap = lifeGoals[domain] ?? {};
        const existing = domainMap[timeframe] ?? [];
        return {
          ...prev,
          lifeGoals: {
            ...lifeGoals,
            [domain]: {
              ...domainMap,
              [timeframe]: existing.map((g) =>
                g.id === goalId ? { ...g, text: trimmed } : g
              ),
            },
          },
        };
      });
    },
    []
  );

  const deleteLifeGoal = useCallback(
    (domain: LifeGoalDomain, timeframe: GoalTimeframe, goalId: string) => {
      setState((prev) => {
        const lifeGoals = prev.lifeGoals ?? {};
        const domainMap = lifeGoals[domain] ?? {};
        const existing = domainMap[timeframe] ?? [];
        return {
          ...prev,
          lifeGoals: {
            ...lifeGoals,
            [domain]: {
              ...domainMap,
              [timeframe]: existing.filter((g) => g.id !== goalId),
            },
          },
        };
      });
    },
    []
  );

  const replaceWarMapState = useCallback((incoming: unknown): boolean => {
    if (!incoming || typeof incoming !== 'object') return false;
    const parsed = incoming as Partial<WarMapState>;
    if (!parsed.years || typeof parsed.years !== 'object') return false;
    setState({
      version: 1,
      legend:
        Array.isArray(parsed.legend) && parsed.legend.length > 0
          ? parsed.legend
          : DEFAULT_LEGEND.map((c) => ({ ...c })),
      years: parsed.years,
      lifeGoals: parsed.lifeGoals,
    });
    return true;
  }, []);

  const resetWarMapMockData = useCallback(() => {
    setState(createWarMapMockState());
  }, []);

  return {
    state,
    getYearData,
    addLegendCategory,
    updateLegendCategory,
    deleteLegendCategory,
    assignDateRange,
    clearYearAssignments,
    addActionItem,
    toggleActionItem,
    setActionItemCompleted,
    updateActionItem,
    deleteActionItem,
    rescheduleActionItem,
    addMonthlyObjective,
    toggleMonthlyObjective,
    updateMonthlyObjective,
    deleteMonthlyObjective,
    addAnnualObjective,
    toggleAnnualObjective,
    updateAnnualObjective,
    deleteAnnualObjective,
    updateQuarterMeta,
    addQuarterObjective,
    toggleQuarterObjective,
    updateQuarterObjective,
    deleteQuarterObjective,
    addRiceProject,
    updateRiceProject,
    deleteRiceProject,
    sortRiceByScore,
    moveRiceProject,
    assignRiceProjectToMap,
    updateWeeklyReview,
    logWeeklyReview,
    deleteWeeklyReview,
    addLifeGoal,
    toggleLifeGoal,
    updateLifeGoal,
    deleteLifeGoal,
    replaceWarMapState,
    resetWarMapMockData,
  };
}
