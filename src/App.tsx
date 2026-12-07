import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  GitCompare,
  Globe,
  ListChecks,
  Menu,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import AddProgramModal from './components/AddProgramModal';
import ChecklistView from './components/ChecklistView';
import CompareView from './components/CompareView';
import DiscoverView from './components/DiscoverView';
import OverviewView from './components/OverviewView';
import { SEED_DOCUMENTS, SEED_PROGRAMS } from './data/seedData';
import type {
  ApplicationProgram,
  ChecklistItem,
  MaterialDocument,
  NavSection,
} from './types';
import { runLocalCrossCheck } from './utils/auditEngine';
import { computeCountdown } from './utils/countdown';

const STORAGE_KEYS = {
  programs: 'admitledger_programs_v1',
  documents: 'admitledger_documents_v1',
  resolutions: 'admitledger_resolutions_v1',
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const SECTION_META: Record<NavSection, { label: string; subtitle: string }> = {
  overview: {
    label: '截止倒计时',
    subtitle: '实时追踪各院校申请节点与材料就绪率',
  },
  checklist: {
    label: '材料清单',
    subtitle: '逐项核验 PS、CV、成绩单、推荐信与送分进度',
  },
  compare: {
    label: '交互对照',
    subtitle: '并排比对课程、经历、成绩、日期与项目名称',
  },
  discover: {
    label: '院校检索',
    subtitle: '联网检索全球官方专业项目与最新截止日期',
  },
};

export default function App() {
  const [section, setSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [programs, setPrograms] = useState<ApplicationProgram[]>(() =>
    loadStored(STORAGE_KEYS.programs, SEED_PROGRAMS)
  );
  const [documents, setDocuments] = useState<MaterialDocument[]>(() =>
    loadStored(STORAGE_KEYS.documents, SEED_DOCUMENTS)
  );
  const [resolvedKeys, setResolvedKeys] = useState<Record<string, 'resolved' | 'confirmed'>>(() =>
    loadStored(STORAGE_KEYS.resolutions, {})
  );

  const [selectedProgramId, setSelectedProgramId] = useState<string>(
    () => programs[0]?.id ?? ''
  );
  const [compareLeftDocId, setCompareLeftDocId] = useState<string | undefined>(undefined);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // 1-second real-time countdown clock
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.programs, JSON.stringify(programs));
    } catch {
      // ignore quota errors
    }
  }, [programs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.documents, JSON.stringify(documents));
    } catch {
      // ignore quota errors
    }
  }, [documents]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.resolutions, JSON.stringify(resolvedKeys));
    } catch {
      // ignore quota errors
    }
  }, [resolvedKeys]);

  // Compute live conflict counts per program using local deterministic audit engine
  const { conflictCountByProgram, totalOpenConflicts } = useMemo(() => {
    const map: Record<string, number> = {};
    const mainCv = documents.find((d) => d.type === 'cv');
    const mainTranscript = documents.find((d) => d.type === 'transcript');
    const uniqueOpen = new Set<string>();

    for (const prog of programs) {
      if (prog.submitted) {
        map[prog.id] = 0;
        continue;
      }
      const progPs = documents.find(
        (d) =>
          d.type === 'ps' &&
          (d.programId === prog.id ||
            prog.checklist.some((c) => c.linkedDocId === d.id))
      );
      const findings = [
        ...runLocalCrossCheck(progPs, mainCv, prog),
        ...runLocalCrossCheck(progPs, mainTranscript, prog),
        ...runLocalCrossCheck(mainCv, mainTranscript, prog),
      ];
      const progOpen = new Set<string>();
      for (const f of findings) {
        if (f.severity === 'match') continue;
        const k = `${f.category}::${f.leftDocId}::${f.leftQuote}::${f.rightDocId}::${f.rightQuote}`;
        if (resolvedKeys[k]) continue;
        progOpen.add(k);
        uniqueOpen.add(k);
      }
      map[prog.id] = progOpen.size;
    }

    return { conflictCountByProgram: map, totalOpenConflicts: uniqueOpen.size };
  }, [programs, documents, resolvedKeys]);

  const urgentCount = useMemo(
    () =>
      programs.filter((p) => {
        if (p.submitted) return false;
        const cd = computeCountdown(p.deadlineIso, nowMs, false);
        return cd.urgency === 'critical' || cd.urgency === 'soon' || cd.urgency === 'overdue';
      }).length,
    [programs, nowMs]
  );

  // Handlers
  const handleAddProgram = (newProg: ApplicationProgram) => {
    setPrograms((prev) => [newProg, ...prev]);
    setSelectedProgramId(newProg.id);
  };

  const handleDeleteProgram = (id: string) => {
    setPrograms((prev) => prev.filter((p) => p.id !== id));
  };

  const handleToggleSubmitted = (id: string) => {
    setPrograms((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              submitted: !p.submitted,
              checklist: p.checklist.map((c) => ({
                ...c,
                status: !p.submitted ? 'submitted' : c.status === 'submitted' ? 'ready' : c.status,
              })),
            }
          : p
      )
    );
  };

  const handleUpdateChecklistItem = (
    programId: string,
    itemId: string,
    patch: Partial<ChecklistItem>
  ) => {
    setPrograms((prev) =>
      prev.map((p) =>
        p.id === programId
          ? {
              ...p,
              checklist: p.checklist.map((c) => (c.id === itemId ? { ...c, ...patch } : c)),
            }
          : p
      )
    );
  };

  const handleToggleSubCheck = (programId: string, itemId: string, subId: string) => {
    setPrograms((prev) =>
      prev.map((p) =>
        p.id === programId
          ? {
              ...p,
              checklist: p.checklist.map((c) =>
                c.id === itemId
                  ? {
                      ...c,
                      subChecks: c.subChecks.map((s) =>
                        s.id === subId ? { ...s, checked: !s.checked } : s
                      ),
                    }
                  : c
              ),
            }
          : p
      )
    );
  };

  const handleAddChecklistItem = (programId: string, item: Omit<ChecklistItem, 'id'>) => {
    setPrograms((prev) =>
      prev.map((p) =>
        p.id === programId
          ? {
              ...p,
              checklist: [...p.checklist, { ...item, id: `chk-${Date.now()}` }],
            }
          : p
      )
    );
  };

  const handleDeleteChecklistItem = (programId: string, itemId: string) => {
    setPrograms((prev) =>
      prev.map((p) =>
        p.id === programId
          ? {
              ...p,
              checklist: p.checklist.filter((c) => c.id !== itemId),
            }
          : p
      )
    );
  };

  const handleUpdateDocument = (docId: string, patch: Partial<MaterialDocument>) => {
    setDocuments((prev) => prev.map((d) => (d.id === docId ? { ...d, ...patch } : d)));
  };

  const handleAddDocument = (doc: MaterialDocument) => {
    setDocuments((prev) => [doc, ...prev]);
  };

  const handleDeleteDocument = (docId: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
  };

  const handleSetResolution = (key: string, status: 'resolved' | 'confirmed' | null) => {
    setResolvedKeys((prev) => {
      const next = { ...prev };
      if (status === null) delete next[key];
      else next[key] = status;
      return next;
    });
  };

  const handleResetDemo = () => {
    setPrograms(SEED_PROGRAMS);
    setDocuments(SEED_DOCUMENTS);
    setResolvedKeys({});
    setSelectedProgramId(SEED_PROGRAMS[0].id);
  };

  const openChecklist = (progId: string) => {
    setSelectedProgramId(progId);
    setSection('checklist');
    setMobileMenuOpen(false);
  };

  const openCompare = (progId: string, docId?: string) => {
    setSelectedProgramId(progId);
    const preferredDoc =
      docId ??
      documents.find((d) => d.type === 'ps' && d.programId === progId)?.id ??
      documents.find((d) => d.type === 'ps')?.id;
    setCompareLeftDocId(preferredDoc);
    setSection('compare');
    setMobileMenuOpen(false);
  };

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: typeof Clock;
    count?: number;
    alert?: boolean;
  }> = [
    { id: 'overview', label: '截止倒计时', icon: Clock, count: urgentCount > 0 ? urgentCount : undefined },
    { id: 'checklist', label: '材料清单', icon: ListChecks, count: programs.length },
    {
      id: 'compare',
      label: '交互对照',
      icon: GitCompare,
      count: totalOpenConflicts > 0 ? totalOpenConflicts : undefined,
      alert: totalOpenConflicts > 0,
    },
    { id: 'discover', label: '院校检索', icon: Globe },
  ];

  const meta = SECTION_META[section];

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-[248px] shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setSection('overview')}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            申历 AdmitLedger
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="主导航">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 text-slate-950'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 ${active ? 'text-[#1D4ED8]' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`font-mono tabular-nums text-xs ${
                      item.alert ? 'text-[#B91C1C] font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2 text-xs">
          <div className="text-slate-500">
            已存材料 <span className="font-mono tabular-nums text-slate-800">{documents.length}</span> 份 · 自动保存至本地
          </div>
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 transition-colors"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            恢复示例数据
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold tracking-tight text-slate-900">
                申历 AdmitLedger
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="关闭导航菜单"
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                      active ? 'bg-slate-100 text-slate-950' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={`w-4 h-4 ${active ? 'text-[#1D4ED8]' : 'text-slate-400'}`}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span
                        className={`font-mono tabular-nums text-xs ${
                          item.alert ? 'text-[#B91C1C] font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => {
                  handleResetDemo();
                  setMobileMenuOpen(false);
                }}
                className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                恢复示例数据
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Slim Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="打开导航菜单"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0 flex items-baseline gap-2.5 truncate">
              <h1 className="text-base font-semibold text-slate-900 whitespace-nowrap shrink-0">
                {meta.label}
              </h1>
              <span className="hidden sm:inline text-xs text-slate-400 truncate">
                {meta.subtitle}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            新增项目
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1360px] w-full mx-auto">
          {section === 'overview' && (
            <OverviewView
              programs={programs}
              nowMs={nowMs}
              conflictCountByProgram={conflictCountByProgram}
              totalOpenConflicts={totalOpenConflicts}
              onOpenChecklist={openChecklist}
              onOpenCompare={(id) => openCompare(id)}
              onToggleSubmitted={handleToggleSubmitted}
              onDeleteProgram={handleDeleteProgram}
              onOpenAddModal={() => setAddModalOpen(true)}
              onOpenDiscover={() => setSection('discover')}
            />
          )}

          {section === 'checklist' && (
            <ChecklistView
              programs={programs}
              selectedProgramId={selectedProgramId}
              onSelectProgram={setSelectedProgramId}
              documents={documents}
              nowMs={nowMs}
              onUpdateChecklistItem={handleUpdateChecklistItem}
              onToggleSubCheck={handleToggleSubCheck}
              onAddChecklistItem={handleAddChecklistItem}
              onDeleteChecklistItem={handleDeleteChecklistItem}
              onOpenCompareWithDoc={openCompare}
              onToggleSubmitted={handleToggleSubmitted}
              onOpenAddProgram={() => setAddModalOpen(true)}
            />
          )}

          {section === 'compare' && (
            <CompareView
              programs={programs}
              documents={documents}
              targetProgramId={selectedProgramId}
              onChangeTargetProgram={setSelectedProgramId}
              initialLeftDocId={compareLeftDocId}
              onUpdateDocument={handleUpdateDocument}
              onAddDocument={handleAddDocument}
              onDeleteDocument={handleDeleteDocument}
              resolvedKeys={resolvedKeys}
              onSetResolution={handleSetResolution}
            />
          )}

          {section === 'discover' && (
            <DiscoverView
              existingPrograms={programs}
              nowMs={nowMs}
              onAddProgram={handleAddProgram}
            />
          )}
        </main>
      </div>

      <AddProgramModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdd={handleAddProgram}
      />
    </div>
  );
}
