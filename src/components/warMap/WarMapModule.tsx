import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { WAR_MAP_PALETTE } from '../../data/warMapMock';
import type { useWarMapStore } from '../../hooks/useWarMapStore';
import type { Task } from '../../types/tracker';
import type { LegendCategory, MonthlyActionItem, WarMapTab } from '../../types/warMap';
import {
  MONTH_INITIALS,
  MONTH_NAMES,
  getWarMapTodayKey,
} from '../../utils/warMapDate';
import { SegmentedControl } from '../SegmentedControl';
import type { SegmentedOption } from '../SegmentedControl';
import { AnnualWarMapView } from './AnnualWarMapView';
import { LifeGoalsView } from './LifeGoalsView';
import { MonthlyWarMapView } from './MonthlyWarMapView';
import { ObjectivesView } from './ObjectivesView';
import { RicePrioritizationView } from './RicePrioritizationView';
import { WeeklyReviewView } from './WeeklyReviewView';

const WAR_MAP_TABS: readonly SegmentedOption<WarMapTab>[] = [
  { value: 'annual', label: 'Annual' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'objectives', label: 'Objectives' },
  { value: 'review', label: 'Review' },
  { value: 'goals', label: 'Goals' },
  { value: 'rice', label: 'RICE' },
];

type WarMapStoreHandle = ReturnType<typeof useWarMapStore>;

interface WarMapModuleProps {
  store: WarMapStoreHandle;
  trackerTasksByDate: Record<string, Task[]>;
  focusMinutesByDate: Record<string, number>;
  onAddMonthlyAction: (dateKey: string, text: string) => void;
  onToggleMonthlyAction: (year: number, dateKey: string, itemId: string) => void;
  onUpdateMonthlyAction: (year: number, dateKey: string, itemId: string, text: string) => void;
  onDeleteMonthlyAction: (year: number, dateKey: string, itemId: string) => void;
  onRescheduleMonthlyAction: (sourceYear: number, sourceDateKey: string, itemId: string, targetDateKey: string) => void;
}

export function WarMapModule({
  store,
  trackerTasksByDate,
  focusMinutesByDate,
  onAddMonthlyAction,
  onToggleMonthlyAction,
  onUpdateMonthlyAction,
  onDeleteMonthlyAction,
  onRescheduleMonthlyAction,
}: WarMapModuleProps) {
  const [todayKey, setTodayKey] = useState<string>(() => getWarMapTodayKey());
  const initialYear = Number(todayKey.slice(0, 4)) || 2027;
  const initialMonth = Number(todayKey.slice(5, 7)) || 1;

  const [activeTab, setActiveTab] = useState<WarMapTab>('annual');
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth);

  useEffect(() => {
    const syncToday = () => {
      const next = getWarMapTodayKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    };
    const interval = window.setInterval(syncToday, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncToday();
    };
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const rawYearData = store.getYearData(selectedYear);

  const allWeeklyReviews = useMemo(() => {
    const merged: Record<string, import('../../types/warMap').WeeklyReview> = {};
    for (const yd of Object.values(store.state.years)) {
      if (!yd?.weeklyReviews) continue;
      for (const [wk, rev] of Object.entries(yd.weeklyReviews)) {
        merged[wk] = rev;
      }
    }
    return merged;
  }, [store.state.years]);

  // Single source of truth for 2027–2028 daily tasks: mirror Tracker's live tasksByDate
  // (including Today's Tasks, future dates, Todoist Inbox, Daily Rituals, Carry Over) directly
  // into Monthly & Annual War Map with zero drift or duplicates.
  const yearData = useMemo(() => {
    if (selectedYear !== 2027 && selectedYear !== 2028) return rawYearData;
    const prefix = `${selectedYear}-`;
    const unified: MonthlyActionItem[] = [];
    for (const [dateKey, list] of Object.entries(trackerTasksByDate)) {
      if (!dateKey.startsWith(prefix)) continue;
      for (const t of list) {
        unified.push({
          id: t.id,
          dateKey,
          text: t.text,
          completed: t.completed,
          createdAt: t.createdAt,
        });
      }
    }
    return {
      ...rawYearData,
      actionItems: unified,
    };
  }, [rawYearData, selectedYear, trackerTasksByDate]);

  // Annual Palette Dock state
  const [activeBrushId, setActiveBrushId] = useState<string | null>(store.state.legend[0]?.id ?? null);
  const [popoverMode, setPopoverMode] = useState<'closed' | 'edit' | 'add'>('closed');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftColor, setDraftColor] = useState<string>(WAR_MAP_PALETTE[0]);
  const dockRef = useRef<HTMLDivElement>(null);

  // RICE top-row actions state
  const [riceSortDir, setRiceSortDir] = useState<'desc' | 'asc'>('desc');
  const [riceToast, setRiceToast] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (activeBrushId !== null && !store.state.legend.some((c) => c.id === activeBrushId)) {
      setActiveBrushId(store.state.legend[0]?.id ?? null);
    }
  }, [store.state.legend, activeBrushId]);

  useEffect(() => {
    if (popoverMode === 'closed') return;
    const onPointerDown = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setPopoverMode('closed');
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [popoverMode]);

  const activeCategory = store.state.legend.find((c) => c.id === activeBrushId) ?? null;

  const openEditCategory = (cat: LegendCategory) => {
    setEditingCatId(cat.id);
    setDraftName(cat.name);
    setDraftColor(cat.color);
    setPopoverMode('edit');
  };

  const openAddCategory = () => {
    setEditingCatId(null);
    setDraftName('');
    setDraftColor(WAR_MAP_PALETTE[store.state.legend.length % WAR_MAP_PALETTE.length]);
    setPopoverMode('add');
  };

  const submitCategoryPopover = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) return;
    if (popoverMode === 'edit' && editingCatId) {
      store.updateLegendCategory(editingCatId, { name: trimmed, color: draftColor });
    } else if (popoverMode === 'add') {
      const id = store.addLegendCategory(trimmed, draftColor);
      if (id) setActiveBrushId(id);
    }
    setPopoverMode('closed');
  };

  const handleOpenMonth = (month1Based: number) => {
    setSelectedMonth(month1Based);
    setActiveTab('monthly');
  };

  const handleSortRice = () => {
    store.sortRiceByScore(selectedYear, riceSortDir);
    setRiceSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
  };

  const handleAssignRice = (projectId: string) => {
    const res = store.assignRiceProjectToMap(selectedYear, projectId);
    setRiceToast(res);
    window.setTimeout(() => {
      setRiceToast((curr) => (curr === res ? null : curr));
    }, 3200);
  };

  return (
    <div className="warmap-shell" aria-label="War Map module">
      <div className="warmap-ctrl-row">
        <div className="warmap-ctrl-left">
          <SegmentedControl
            options={WAR_MAP_TABS}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="War Map section"
            glass
          />

          <div className="warmap-year-pill" aria-label="Select year">
            <button
              type="button"
              className="warmap-year-btn"
              aria-label="Previous year"
              onClick={() => setSelectedYear((y) => y - 1)}
            >
              <ChevronLeft size={14} />
            </button>
            <span className="warmap-year-label tabular">{selectedYear}</span>
            <button
              type="button"
              className="warmap-year-btn"
              aria-label="Next year"
              onClick={() => setSelectedYear((y) => y + 1)}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <div className="warmap-ctrl-right">
          {activeTab === 'annual' && (
            <div ref={dockRef} className="wm-palette-dock" aria-label="Color brush palette">
              {activeCategory && (
                <div className="wm-brush-pill" title="Active brush (click pencil to edit)">
                  <span
                    className="wm-commitment-dot"
                    style={{ backgroundColor: activeCategory.color, width: 8, height: 8 }}
                  />
                  <span>{activeCategory.name}</span>
                  <button
                    type="button"
                    className="wm-brush-pill-edit"
                    aria-label={`Edit ${activeCategory.name}`}
                    onClick={() => openEditCategory(activeCategory)}
                  >
                    <Pencil size={9} />
                  </button>
                </div>
              )}

              {store.state.legend
                .filter((c) => c.id !== activeBrushId)
                .map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className="wm-brush-orb"
                    style={{ backgroundColor: cat.color }}
                    title={`${cat.name} (click to paint, double-click to edit)`}
                    aria-label={`Select ${cat.name} brush`}
                    onClick={() => setActiveBrushId(cat.id)}
                    onDoubleClick={() => openEditCategory(cat)}
                  />
                ))}

              <span className="wm-dock-sep" aria-hidden="true" />

              <button
                type="button"
                className={`wm-dock-text-btn ${activeBrushId === null ? 'is-active' : ''}`}
                title="Erase color assignments from dates"
                onClick={() => setActiveBrushId(null)}
              >
                <Eraser size={11} />
                <span>Eraser</span>
              </button>

              <button
                type="button"
                className="wm-dock-add-btn"
                title="Add legend category"
                aria-label="Add legend category"
                onClick={openAddCategory}
              >
                <Plus size={12} />
              </button>

              {popoverMode !== 'closed' && (
                <form className="wm-dock-popover" onSubmit={submitCategoryPopover}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="wm-eyebrow">
                      {popoverMode === 'edit' ? 'Edit Category' : 'New Category'}
                    </span>
                    <button
                      type="button"
                      className="wm-icon-btn"
                      aria-label="Close"
                      onClick={() => setPopoverMode('closed')}
                    >
                      <X size={13} />
                    </button>
                  </div>

                  <div className="wm-color-swatches">
                    {WAR_MAP_PALETTE.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`wm-color-swatch ${draftColor === c ? 'is-selected' : ''}`}
                        style={{ backgroundColor: c }}
                        aria-label={`Choose color ${c}`}
                        onClick={() => setDraftColor(c)}
                      />
                    ))}
                  </div>

                  <input
                    className="wm-cell-input"
                    style={{ height: 34, padding: '0 10px', borderRadius: 10, fontSize: '0.8rem' }}
                    placeholder="Category name..."
                    value={draftName}
                    autoFocus
                    onChange={(e) => setDraftName(e.target.value)}
                  />

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    {popoverMode === 'edit' && editingCatId ? (
                      <button
                        type="button"
                        className="wm-icon-btn is-danger"
                        title="Delete category"
                        aria-label="Delete category"
                        onClick={() => {
                          store.deleteLegendCategory(editingCatId);
                          setPopoverMode('closed');
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      className="wm-pill-btn is-primary is-compact"
                      disabled={!draftName.trim()}
                    >
                      <Check size={12} />
                      <span>{popoverMode === 'edit' ? 'Save' : 'Add'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {activeTab === 'monthly' && (
            <>
              <button
                type="button"
                className="wm-pill-btn"
                onClick={() => setActiveTab('annual')}
              >
                <ArrowLeft size={13} />
                <span>Annual</span>
              </button>
              <div className="wm-month-strip" role="tablist" aria-label="Jump to month">
                {MONTH_INITIALS.map((initial, i) => {
                  const m = i + 1;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="tab"
                      aria-selected={selectedMonth === m}
                      title={MONTH_NAMES[i]}
                      className={`wm-month-chip ${selectedMonth === m ? 'is-active' : ''}`}
                      onClick={() => setSelectedMonth(m)}
                    >
                      {initial}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'rice' && (
            <>
              <button type="button" className="wm-pill-btn" onClick={handleSortRice}>
                <ArrowUpDown size={13} />
                <span>Sort by RICE {riceSortDir === 'desc' ? '↓' : '↑'}</span>
              </button>
              <button
                type="button"
                className="wm-pill-btn is-primary"
                onClick={() => store.addRiceProject(selectedYear)}
              >
                <Plus size={14} />
                <span>Add Project</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="warmap-stage">
        <div key={activeTab} className="warmap-view-panel">
          {activeTab === 'annual' && (
            <AnnualWarMapView
              year={selectedYear}
              yearData={yearData}
              legend={store.state.legend}
              todayKey={todayKey}
              activeBrushId={activeBrushId}
              onAssignRange={store.assignDateRange}
              onOpenMonth={handleOpenMonth}
            />
          )}

          {activeTab === 'monthly' && (
            <MonthlyWarMapView
              year={selectedYear}
              month={selectedMonth}
              yearData={yearData}
              legend={store.state.legend}
              todayKey={todayKey}
              onChangeMonth={setSelectedMonth}
              onChangeYearAndMonth={(yr, m) => {
                setSelectedYear(yr);
                setSelectedMonth(m);
              }}
              onAddActionItem={onAddMonthlyAction}
              onToggleActionItem={(dateKey, id) => onToggleMonthlyAction(selectedYear, dateKey, id)}
              onUpdateActionItem={(dateKey, id, text) => onUpdateMonthlyAction(selectedYear, dateKey, id, text)}
              onDeleteActionItem={(dateKey, id) => onDeleteMonthlyAction(selectedYear, dateKey, id)}
              onRescheduleActionItem={(dateKey, id, target) =>
                onRescheduleMonthlyAction(selectedYear, dateKey, id, target)
              }
              onAddMonthlyObjective={(m, text) => store.addMonthlyObjective(selectedYear, m, text)}
              onToggleMonthlyObjective={(mk, id) => store.toggleMonthlyObjective(selectedYear, mk, id)}
              onUpdateMonthlyObjective={(mk, id, text) => store.updateMonthlyObjective(selectedYear, mk, id, text)}
              onDeleteMonthlyObjective={(mk, id) => store.deleteMonthlyObjective(selectedYear, mk, id)}
            />
          )}

          {activeTab === 'objectives' && (
            <ObjectivesView
              year={selectedYear}
              yearData={yearData}
              onAddAnnualObjective={(text) => store.addAnnualObjective(selectedYear, text)}
              onToggleAnnualObjective={(id) => store.toggleAnnualObjective(selectedYear, id)}
              onUpdateAnnualObjective={(id, text) => store.updateAnnualObjective(selectedYear, id, text)}
              onDeleteAnnualObjective={(id) => store.deleteAnnualObjective(selectedYear, id)}
              onUpdateQuarterMeta={(q, patch) => store.updateQuarterMeta(selectedYear, q, patch)}
              onAddQuarterObjective={(q, text) => store.addQuarterObjective(selectedYear, q, text)}
              onToggleQuarterObjective={(q, id) => store.toggleQuarterObjective(selectedYear, q, id)}
              onUpdateQuarterObjective={(q, id, text) => store.updateQuarterObjective(selectedYear, q, id, text)}
              onDeleteQuarterObjective={(q, id) => store.deleteQuarterObjective(selectedYear, q, id)}
              onOpenMonth={handleOpenMonth}
            />
          )}

          {activeTab === 'review' && (
            <WeeklyReviewView
              year={selectedYear}
              todayKey={todayKey}
              allReviews={allWeeklyReviews}
              trackerTasksByDate={trackerTasksByDate}
              focusMinutesByDate={focusMinutesByDate}
              onUpdateReview={(targetYear, weekStartKey, patch) =>
                store.updateWeeklyReview(targetYear, weekStartKey, patch)
              }
              onLogReview={(targetYear, weekStartKey) =>
                store.logWeeklyReview(targetYear, weekStartKey)
              }
              onDeleteReview={(targetYear, weekStartKey) =>
                store.deleteWeeklyReview(targetYear, weekStartKey)
              }
            />
          )}

          {activeTab === 'goals' && (
            <LifeGoalsView
              lifeGoals={store.state.lifeGoals ?? {}}
              onAddGoal={store.addLifeGoal}
              onToggleGoal={store.toggleLifeGoal}
              onUpdateGoal={store.updateLifeGoal}
              onDeleteGoal={store.deleteLifeGoal}
            />
          )}

          {activeTab === 'rice' && (
            <RicePrioritizationView
              year={selectedYear}
              todayKey={todayKey}
              projects={yearData.riceProjects}
              toast={riceToast}
              onUpdateProject={(id, patch) => store.updateRiceProject(selectedYear, id, patch)}
              onDeleteProject={(id) => store.deleteRiceProject(selectedYear, id)}
              onMoveProject={(id, delta) => store.moveRiceProject(selectedYear, id, delta)}
              onAssignToMap={handleAssignRice}
            />
          )}
        </div>
      </div>
    </div>
  );
}
