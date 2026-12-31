import { useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { useWarMapStore } from '../../hooks/useWarMapStore';
import type { WarMapTab } from '../../types/warMap';
import {
  MONTH_INITIALS,
  MONTH_NAMES,
  getDaysInYear,
  getWarMapTodayKey,
} from '../../utils/warMapDate';
import { SegmentedControl } from '../SegmentedControl';
import type { SegmentedOption } from '../SegmentedControl';
import { AnnualWarMapView } from './AnnualWarMapView';
import { MonthlyWarMapView } from './MonthlyWarMapView';
import { ObjectivesView } from './ObjectivesView';
import { RicePrioritizationView } from './RicePrioritizationView';

const WAR_MAP_TABS: readonly SegmentedOption<WarMapTab>[] = [
  { value: 'annual', label: 'Annual' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'objectives', label: 'Objectives' },
  { value: 'rice', label: 'RICE' },
];

export function WarMapModule() {
  const todayKey = getWarMapTodayKey();
  const initialYear = Number(todayKey.slice(0, 4)) || 2027;
  const initialMonth = Number(todayKey.slice(5, 7)) || 1;

  const [activeTab, setActiveTab] = useState<WarMapTab>('annual');
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth);

  const store = useWarMapStore();
  const yearData = store.getYearData(selectedYear);
  const daysInYear = getDaysInYear(selectedYear);
  const mappedCount = Object.keys(yearData.assignments).length;

  const handleOpenMonth = (month1Based: number) => {
    setSelectedMonth(month1Based);
    setActiveTab('monthly');
  };

  return (
    <div className="warmap-shell" aria-label="War Map module">
      <div className="glass-card warmap-toolbar">
        <div className="warmap-toolbar-left">
          <SegmentedControl
            options={WAR_MAP_TABS}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="War Map section"
          />

          <div className="warmap-year-nav" aria-label="Select year">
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

        <div className="warmap-toolbar-right">
          {activeTab === 'monthly' ? (
            <>
              <button
                type="button"
                className="wm-btn"
                style={{ height: 28, padding: '0 10px' }}
                onClick={() => setActiveTab('annual')}
              >
                <ArrowLeft size={12} />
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
          ) : (
            <div className="warmap-meta tabular">
              <span><strong>{daysInYear}</strong> days</span>
              <span>·</span>
              <span><strong>{mappedCount}</strong> mapped</span>
              <span>·</span>
              <span>
                {activeTab === 'annual'
                  ? 'Drag or Shift+Click to paint range'
                  : activeTab === 'rice'
                    ? `${yearData.riceProjects.length} projects`
                    : `${yearData.annualObjectives.length} annual objectives`}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="warmap-stage apple-scroll">
        {activeTab === 'annual' && (
          <AnnualWarMapView
            year={selectedYear}
            yearData={yearData}
            legend={store.state.legend}
            todayKey={todayKey}
            onAssignRange={store.assignDateRange}
            onAddCategory={store.addLegendCategory}
            onUpdateCategory={store.updateLegendCategory}
            onDeleteCategory={store.deleteLegendCategory}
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
            onAddActionItem={store.addActionItem}
            onToggleActionItem={(id) => store.toggleActionItem(selectedYear, id)}
            onUpdateActionItem={(id, text) => store.updateActionItem(selectedYear, id, text)}
            onDeleteActionItem={(id) => store.deleteActionItem(selectedYear, id)}
            onRescheduleActionItem={(id, target) => store.rescheduleActionItem(selectedYear, id, target)}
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

        {activeTab === 'rice' && (
          <RicePrioritizationView
            year={selectedYear}
            projects={yearData.riceProjects}
            onAddProject={() => store.addRiceProject(selectedYear)}
            onUpdateProject={(id, patch) => store.updateRiceProject(selectedYear, id, patch)}
            onDeleteProject={(id) => store.deleteRiceProject(selectedYear, id)}
            onSortByScore={(dir) => store.sortRiceByScore(selectedYear, dir)}
            onMoveProject={(id, delta) => store.moveRiceProject(selectedYear, id, delta)}
            onAssignToMap={(id) => store.assignRiceProjectToMap(selectedYear, id)}
          />
        )}
      </div>
    </div>
  );
}
