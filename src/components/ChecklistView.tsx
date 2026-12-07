import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  GitCompare,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  CHECKLIST_STATUS_LABELS,
  MATERIAL_TYPE_LABELS,
  type ApplicationProgram,
  type ChecklistItem,
  type ChecklistStatus,
  type MaterialDocument,
  type MaterialType,
} from '../types';
import { computeCountdown, formatDateShort } from '../utils/countdown';

interface ChecklistViewProps {
  programs: ApplicationProgram[];
  selectedProgramId: string;
  onSelectProgram: (id: string) => void;
  documents: MaterialDocument[];
  nowMs: number;
  onUpdateChecklistItem: (
    programId: string,
    itemId: string,
    patch: Partial<ChecklistItem>
  ) => void;
  onToggleSubCheck: (programId: string, itemId: string, subId: string) => void;
  onAddChecklistItem: (programId: string, item: Omit<ChecklistItem, 'id'>) => void;
  onDeleteChecklistItem: (programId: string, itemId: string) => void;
  onOpenCompareWithDoc: (programId: string, docId?: string) => void;
  onToggleSubmitted: (programId: string) => void;
  onOpenAddProgram: () => void;
}

const STATUS_TEXT_COLOR: Record<ChecklistStatus, string> = {
  todo: 'text-slate-500',
  draft: 'text-[#B45309]',
  review: 'text-[#1D4ED8]',
  ready: 'text-[#15803D]',
  submitted: 'text-[#15803D]',
};

export default function ChecklistView({
  programs,
  selectedProgramId,
  onSelectProgram,
  documents,
  nowMs,
  onUpdateChecklistItem,
  onToggleSubCheck,
  onAddChecklistItem,
  onDeleteChecklistItem,
  onOpenCompareWithDoc,
  onToggleSubmitted,
  onOpenAddProgram,
}: ChecklistViewProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<MaterialType>('other');
  const [newDueDate, setNewDueDate] = useState('');
  const [newRequired, setNewRequired] = useState(true);
  const [newNote, setNewNote] = useState('');

  const program = programs.find((p) => p.id === selectedProgramId) ?? programs[0];

  if (!program) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
        <p className="text-sm font-medium text-slate-900">暂无可检查的申请项目</p>
        <p className="text-xs text-slate-500">请先添加一个目标院校项目，再逐项核对申请材料。</p>
        <button
          type="button"
          onClick={onOpenAddProgram}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors"
        >
          新增申请项目
        </button>
      </div>
    );
  }

  const countdown = computeCountdown(program.deadlineIso, nowMs, program.submitted);
  const doneCount = program.checklist.filter(
    (c) => c.status === 'ready' || c.status === 'submitted'
  ).length;
  const totalCount = program.checklist.length;
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddChecklistItem(program.id, {
      title: newTitle.trim(),
      type: newType,
      required: newRequired,
      status: 'todo',
      dueDate: newDueDate || formatDateShort(program.deadlineIso),
      note: newNote.trim(),
      subChecks: [],
    });
    setNewTitle('');
    setNewNote('');
    setNewDueDate('');
    setAdding(false);
  };

  return (
    <div className="space-y-6">
      {/* Program Selector Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {programs.map((p) => {
          const active = p.id === program.id;
          const pDone = p.checklist.filter(
            (i) => i.status === 'ready' || i.status === 'submitted'
          ).length;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectProgram(p.id)}
              className={`px-3.5 py-2 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span>{p.university}</span>
              <span className={`font-mono tabular-nums ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                {pDone}/{p.checklist.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Program Summary Header */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{program.country}</span>
              <span aria-hidden="true">·</span>
              <span>{program.degree}</span>
              <span aria-hidden="true">·</span>
              <span>{program.intake}</span>
              <span aria-hidden="true">·</span>
              <span>{program.round}</span>
              {program.languageReq && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>语言：{program.languageReq}</span>
                </>
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {program.university} — {program.programName}
            </h2>
            <p className="text-xs text-slate-500">
              {program.programNameZh}
              {program.duration ? ` · 学制 ${program.duration}` : ''}
              {program.tuition ? ` · 学费参考 ${program.tuition}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="text-right pr-3 border-r border-slate-200">
              <div className="text-xs text-slate-500">官方截止 {formatDateShort(program.deadlineIso)}</div>
              <div
                className={`font-mono tabular-nums text-sm font-semibold ${
                  countdown.urgency === 'submitted'
                    ? 'text-[#15803D]'
                    : countdown.urgency === 'critical' || countdown.urgency === 'overdue'
                      ? 'text-[#B91C1C]'
                      : countdown.urgency === 'soon'
                        ? 'text-[#B45309]'
                        : 'text-slate-900'
                }`}
              >
                {countdown.shortLabel}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenCompareWithDoc(program.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
              交叉对照材料
            </button>
            <button
              type="button"
              onClick={() => onToggleSubmitted(program.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                program.submitted
                  ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
              }`}
            >
              {program.submitted ? '已提交（点击撤回）' : '标记为已提交'}
            </button>
            {program.officialUrl && (
              <a
                href={program.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 text-slate-500 hover:text-[#1D4ED8] border border-slate-200 rounded-md transition-colors"
                title="打开项目官网"
                aria-label="打开项目官网"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {/* Thin progress line */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
          <div className="flex-1 h-1.5 bg-slate-100 rounded-xs overflow-hidden">
            <div
              className={`h-full transition-all ${
                progressPct === 100 ? 'bg-[#15803D]' : 'bg-[#1D4ED8]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="font-mono tabular-nums text-xs text-slate-600 shrink-0">
            已完成 {doneCount} / {totalCount} 项 ({progressPct}%)
          </span>
        </div>
      </section>

      {/* Checklist Items Table-style List */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">逐项材料检查清单</h3>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            添加检查项
          </button>
        </div>

        {adding && (
          <form
            onSubmit={handleCreateItem}
            className="px-5 py-4 bg-[#F9FAFB] border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-4">
              <label className="block text-xs text-slate-600 mb-1">材料名称</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="例如：Writing Sample / 作品集"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-slate-600 mb-1">类型</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as MaterialType)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
              >
                {(Object.keys(MATERIAL_TYPE_LABELS) as MaterialType[]).map((t) => (
                  <option key={t} value={t}>
                    {MATERIAL_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-slate-600 mb-1">计划完成日</label>
              <input
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md font-mono focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-slate-600 mb-1">备注</label>
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="字数或格式要求"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2 flex items-center gap-2 justify-end">
              <label className="inline-flex items-center gap-1 text-xs text-slate-600 whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={newRequired}
                  onChange={(e) => setNewRequired(e.target.checked)}
                  className="rounded border-slate-300 text-[#1D4ED8]"
                />
                必需
              </label>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap"
              >
                保存
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100">
          {program.checklist.map((item) => {
            const isDone = item.status === 'ready' || item.status === 'submitted';
            const isExpanded = Boolean(expandedIds[item.id]);
            const linkedDoc = documents.find((d) => d.id === item.linkedDocId);
            const subDone = item.subChecks.filter((s) => s.checked).length;

            return (
              <div key={item.id} className="transition-colors hover:bg-slate-50/60">
                <div className="px-5 py-4 flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
                  {/* Checkbox + Expand + Title */}
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateChecklistItem(program.id, item.id, {
                          status: isDone ? 'review' : 'ready',
                        })
                      }
                      aria-label={`切换 ${item.title} 完成状态`}
                      className={`mt-0.5 w-4.5 h-4.5 rounded flex items-center justify-center border transition-colors shrink-0 ${
                        isDone
                          ? 'bg-[#15803D] border-[#15803D] text-white'
                          : 'bg-white border-slate-300 hover:border-[#1D4ED8]'
                      }`}
                    >
                      {isDone && <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleExpand(item.id)}
                          className={`text-sm font-medium text-left hover:text-[#1D4ED8] transition-colors flex items-center gap-1 ${
                            isDone ? 'text-slate-500 line-through' : 'text-slate-900'
                          }`}
                        >
                          {item.title}
                        </button>
                        <span className="text-xs text-slate-400">
                          {MATERIAL_TYPE_LABELS[item.type]}
                          {' · '}
                          {item.required ? '必需' : '可选'}
                          {item.wordLimit ? ` · ${item.wordLimit}` : ''}
                        </span>
                      </div>
                      {item.note && (
                        <p className="mt-1 text-xs text-slate-500 leading-relaxed">{item.note}</p>
                      )}
                      {item.subChecks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(item.id)}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span className="font-mono tabular-nums">
                            细项核验 {subDone}/{item.subChecks.length}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right Controls */}
                  <div className="flex flex-wrap items-center gap-3 pl-7 md:pl-0 shrink-0">
                    {linkedDoc ? (
                      <button
                        type="button"
                        onClick={() => onOpenCompareWithDoc(program.id, linkedDoc.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                        title={`在交叉对照中打开：${linkedDoc.title}`}
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        {linkedDoc.version} · 去对照
                      </button>
                    ) : (
                      <select
                        value={item.linkedDocId ?? ''}
                        onChange={(e) =>
                          onUpdateChecklistItem(program.id, item.id, {
                            linkedDocId: e.target.value || undefined,
                          })
                        }
                        aria-label={`为 ${item.title} 关联文档`}
                        className="text-xs text-slate-500 bg-transparent border border-slate-200 rounded px-2 py-1 focus:border-[#1D4ED8] focus:outline-none max-w-[140px]"
                      >
                        <option value="">关联材料文本...</option>
                        {documents.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ))}
                      </select>
                    )}

                    <input
                      type="date"
                      value={item.dueDate}
                      onChange={(e) =>
                        onUpdateChecklistItem(program.id, item.id, { dueDate: e.target.value })
                      }
                      aria-label={`${item.title} 计划完成日期`}
                      className="font-mono tabular-nums text-xs text-slate-600 bg-white border border-slate-200 rounded px-2 py-1 focus:border-[#1D4ED8] focus:outline-none"
                    />

                    <select
                      value={item.status}
                      onChange={(e) =>
                        onUpdateChecklistItem(program.id, item.id, {
                          status: e.target.value as ChecklistStatus,
                        })
                      }
                      aria-label={`${item.title} 当前状态`}
                      className={`text-xs font-medium bg-white border border-slate-200 rounded px-2 py-1 focus:border-[#1D4ED8] focus:outline-none ${STATUS_TEXT_COLOR[item.status]}`}
                    >
                      {(Object.keys(CHECKLIST_STATUS_LABELS) as ChecklistStatus[]).map((st) => (
                        <option key={st} value={st} className="text-slate-900">
                          {CHECKLIST_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => onDeleteChecklistItem(program.id, item.id)}
                      aria-label={`删除 ${item.title}`}
                      className="text-slate-400 hover:text-[#B91C1C] transition-colors p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Expanded Sub-Checks & Note Editor */}
                {isExpanded && (
                  <div className="px-12 pb-4 pt-1 space-y-2.5 bg-[#FAFBFD] border-t border-slate-100">
                    {item.subChecks.length > 0 && (
                      <div className="space-y-1.5 pt-2">
                        {item.subChecks.map((sc) => (
                          <label
                            key={sc.id}
                            className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={sc.checked}
                              onChange={() => onToggleSubCheck(program.id, item.id, sc.id)}
                              className="rounded border-slate-300 text-[#1D4ED8]"
                            />
                            <span className={sc.checked ? 'line-through text-slate-400' : ''}>
                              {sc.label}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                    <div className="pt-1 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={item.note}
                        onChange={(e) =>
                          onUpdateChecklistItem(program.id, item.id, { note: e.target.value })
                        }
                        placeholder="补充检查备注、推荐人进度或送分代码..."
                        className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
