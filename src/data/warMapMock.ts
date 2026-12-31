import type {
  DayAssignment,
  LegendCategory,
  MonthKey,
  ObjectiveItem,
  WarMapState,
  WarMapYearData,
} from '../types/warMap';
import { expandDateRange, formatMonthKey } from '../utils/warMapDate';

export const WAR_MAP_PALETTE = [
  '#0a84ff', // Apple Blue
  '#28a745', // Crisp Emerald
  '#f59e0b', // Warm Amber
  '#8b5cf6', // Soft Iris
  '#ec4899', // Vivid Rose
  '#06b6d4', // Luminous Teal
  '#ef4444', // Coral Red
  '#64748b', // Cool Slate
] as const;

export const DEFAULT_LEGEND: LegendCategory[] = [
  { id: 'cat-launch', name: 'Product Launch', color: '#0a84ff', description: 'Major ship windows & releases' },
  { id: 'cat-deep', name: 'Deep Work Sprint', color: '#28a745', description: 'Protected build & research blocks' },
  { id: 'cat-rev', name: 'Revenue Push', color: '#f59e0b', description: 'Sales, pricing, outbound & closing' },
  { id: 'cat-reset', name: 'Vacation / Reset', color: '#8b5cf6', description: 'Travel, rest & recharge blocks' },
  { id: 'cat-content', name: 'Content Engine', color: '#ec4899', description: 'Essays, demos & audience growth' },
  { id: 'cat-health', name: 'Health / Protocol', color: '#06b6d4', description: 'Training blocks & physical resets' },
];

export function createEmptyYearData(year: number): WarMapYearData {
  const monthlyObjectives: Record<MonthKey, ObjectiveItem[]> = {};
  for (let m = 1; m <= 12; m += 1) {
    monthlyObjectives[formatMonthKey(year, m)] = [];
  }
  return {
    year,
    assignments: {},
    actionItems: [],
    monthlyObjectives,
    annualObjectives: [],
    quarters: {
      Q1: { theme: '', objectives: [], reflection: '' },
      Q2: { theme: '', objectives: [], reflection: '' },
      Q3: { theme: '', objectives: [], reflection: '' },
      Q4: { theme: '', objectives: [], reflection: '' },
    },
    riceProjects: [],
  };
}

function paintRange(
  target: Record<string, DayAssignment>,
  startKey: string,
  endKey: string,
  categoryId: string,
  note?: string,
  sourceProjectId?: string
): void {
  for (const dk of expandDateRange(startKey, endKey)) {
    target[dk] = { categoryId, note, sourceProjectId };
  }
}

/**
 * Initial mock dataset for frontend development and immediate visual fidelity.
 * Replace or hydrate from a real backend via `WarMapRepository` in Codex follow-up work.
 */
export function createWarMapMockState(): WarMapState {
  const assignments: Record<string, DayAssignment> = {};
  paintRange(assignments, '2027-01-04', '2027-01-22', 'cat-launch', 'Product v2 Launch & Funnel', 'rice-1');
  paintRange(assignments, '2027-02-01', '2027-02-12', 'cat-deep', 'Automated Onboarding Flow', 'rice-2');
  paintRange(assignments, '2027-02-18', '2027-02-24', 'cat-content', 'Weekly Essay Engine', 'rice-4');
  paintRange(assignments, '2027-03-08', '2027-03-19', 'cat-rev', 'Q1 Partner Revenue Push', 'rice-3');
  paintRange(assignments, '2027-03-26', '2027-03-31', 'cat-reset', 'Q1 Offsite & Recovery');
  paintRange(assignments, '2027-04-05', '2027-04-16', 'cat-launch', 'Enterprise Case Study Release');
  paintRange(assignments, '2027-05-03', '2027-05-14', 'cat-health', 'Performance & Habit Protocol', 'rice-5');
  paintRange(assignments, '2027-06-01', '2027-06-10', 'cat-rev', 'Mid-Year Annual Plan Promo');
  paintRange(assignments, '2027-07-12', '2027-07-18', 'cat-reset', 'Summer Break');
  paintRange(assignments, '2027-09-06', '2027-09-24', 'cat-deep', 'Architecture & Automation Sprint');
  paintRange(assignments, '2027-11-08', '2027-11-19', 'cat-rev', 'Q4 Annual Closeout Push');
  paintRange(assignments, '2027-12-20', '2027-12-28', 'cat-reset', 'Holiday Reset & 2028 Planning');

  const y2027 = createEmptyYearData(2027);
  y2027.assignments = assignments;
  y2027.actionItems = [
    { id: 'wm-a1', dateKey: '2027-01-01', text: 'Finalize Q1 War Map milestones', completed: true, createdAt: 1 },
    { id: 'wm-a2', dateKey: '2027-01-01', text: 'Lock January focus blocks', completed: false, createdAt: 2 },
    { id: 'wm-a3', dateKey: '2027-01-04', text: 'Wireframe landing page & pricing', completed: false, createdAt: 3 },
    { id: 'wm-a4', dateKey: '2027-01-04', text: 'Audit conversion funnel baseline', completed: false, createdAt: 4 },
    { id: 'wm-a5', dateKey: '2027-01-05', text: 'Build pricing comparison block', completed: false, createdAt: 5 },
    { id: 'wm-a6', dateKey: '2027-01-07', text: 'Send beta invite batch #1', completed: false, createdAt: 6 },
    { id: 'wm-a7', dateKey: '2027-01-11', text: 'Ship onboarding checklist flow', completed: false, createdAt: 7 },
    { id: 'wm-a8', dateKey: '2027-01-14', text: 'Record demo video walkthrough', completed: false, createdAt: 8 },
    { id: 'wm-a9', dateKey: '2027-01-18', text: 'Launch readiness QA pass', completed: false, createdAt: 9 },
    { id: 'wm-a10', dateKey: '2027-01-22', text: 'Publish public launch thread', completed: false, createdAt: 10 },
    { id: 'wm-a11', dateKey: '2027-02-01', text: 'Draft onboarding email sequence', completed: false, createdAt: 11 },
    { id: 'wm-a12', dateKey: '2027-03-08', text: 'Contact top 15 partner leads', completed: false, createdAt: 12 },
  ];

  y2027.monthlyObjectives['2027-01'] = [
    { id: 'mo-1', text: 'Finalize War Map UI spec & layout', completed: true },
    { id: 'mo-2', text: 'Ship Product v2 landing & pricing', completed: false },
    { id: 'mo-3', text: 'Publish 4 deep-dive essays', completed: false },
    { id: 'mo-4', text: 'Protect 20h/wk morning deep work', completed: false },
  ];
  y2027.monthlyObjectives['2027-02'] = [
    { id: 'mo-5', text: 'Automate user onboarding sequence', completed: false },
    { id: 'mo-6', text: 'Document core weekly operating rhythm', completed: false },
  ];

  y2027.annualObjectives = [
    { id: 'ao-1', text: 'Ship Product v2 and establish reliable inbound acquisition', completed: false },
    { id: 'ao-2', text: 'Reach 100% calendar clarity across Q1–Q4 with weekly reviews', completed: false },
    { id: 'ao-3', text: 'Maintain peak physical health & consistent deep-work mornings', completed: false },
    { id: 'ao-4', text: 'Build one compounding writing/content asset every week', completed: false },
  ];

  y2027.quarters = {
    Q1: {
      theme: 'Ship Core v2 & Audience',
      objectives: [
        { id: 'q1-1', text: 'Ship Product v2 public release by Jan 22', completed: false },
        { id: 'q1-2', text: 'Automate onboarding & activation checklist', completed: false },
        { id: 'q1-3', text: 'Close Q1 partner revenue sprint', completed: false },
      ],
      reflection: 'Protect morning deep work blocks before checking messages or reactive tasks.',
    },
    Q2: {
      theme: 'Monetize & Systemize',
      objectives: [
        { id: 'q2-1', text: 'Close 10 annual contracts with case studies', completed: false },
        { id: 'q2-2', text: 'Systemize weekly fulfillment & review SOPs', completed: false },
      ],
      reflection: '',
    },
    Q3: {
      theme: 'Deep Work & Scale',
      objectives: [
        { id: 'q3-1', text: 'Complete 3-week architecture & automation sprint', completed: false },
        { id: 'q3-2', text: 'Run full summer recharge without laptop drift', completed: false },
      ],
      reflection: '',
    },
    Q4: {
      theme: 'Peak Finish & Annual Review',
      objectives: [
        { id: 'q4-1', text: 'Execute Q4 annual plan closeout campaign', completed: false },
        { id: 'q4-2', text: 'Draft complete 2028 War Map in December', completed: false },
      ],
      reflection: '',
    },
  };

  y2027.riceProjects = [
    {
      id: 'rice-1',
      name: 'Product v2 Launch & Funnel',
      reach: 1200,
      impact: 3,
      confidence: 90,
      effort: 4,
      priorityOrder: 1,
      color: '#0a84ff',
      categoryId: 'cat-launch',
      startDate: '2027-01-04',
      finishDate: '2027-01-22',
    },
    {
      id: 'rice-2',
      name: 'Automated Onboarding Flow',
      reach: 800,
      impact: 2,
      confidence: 85,
      effort: 2,
      priorityOrder: 2,
      color: '#28a745',
      categoryId: 'cat-deep',
      startDate: '2027-02-01',
      finishDate: '2027-02-12',
    },
    {
      id: 'rice-3',
      name: 'Q1 Partner Revenue Push',
      reach: 450,
      impact: 3,
      confidence: 80,
      effort: 2.5,
      priorityOrder: 3,
      color: '#f59e0b',
      categoryId: 'cat-rev',
      startDate: '2027-03-08',
      finishDate: '2027-03-19',
    },
    {
      id: 'rice-4',
      name: 'Weekly Essay Engine',
      reach: 1000,
      impact: 1,
      confidence: 90,
      effort: 3,
      priorityOrder: 4,
      color: '#ec4899',
      categoryId: 'cat-content',
      startDate: '2027-02-18',
      finishDate: '2027-02-24',
    },
    {
      id: 'rice-5',
      name: 'Performance & Habit Protocol',
      reach: 365,
      impact: 2,
      confidence: 95,
      effort: 3,
      priorityOrder: 5,
      color: '#06b6d4',
      categoryId: 'cat-health',
      startDate: '2027-05-03',
      finishDate: '2027-05-14',
    },
  ];

  return {
    version: 1,
    legend: DEFAULT_LEGEND.map((c) => ({ ...c })),
    years: {
      2027: y2027,
      2028: createEmptyYearData(2028),
    },
  };
}
