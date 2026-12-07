import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitCompare,
  ListChecks,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { ApplicationProgram } from '../types';
import { computeCountdown, formatDateShort, pad2 } from '../utils/countdown';

interface OverviewViewProps {
  programs: ApplicationProgram[];
  nowMs: number;
  conflictCountByProgram: Record<string, number>;
  totalOpenConflicts: number;
  onOpenChecklist: (programId: string) => void;
  onOpenCompare: (programId: string) => void;
  onToggleSubmitted: (programId: string) => void;
  onDeleteProgram: (programId: string) => void;
  onOpenAddModal: () => void;
  onOpenDiscover: () => void;
}

type StatusFilter = 'all' | 'urgent' | 'active' | 'submitted';

export default function OverviewView({
  programs,
  nowMs,
  conflictCountByProgram,
  totalOpenConflicts,
  onOpenChecklist,
  onOpenCompare,
  onToggleSubmitted,
  onDeleteProgram,
  onOpenAddModal,
  onOpenDiscover,
}: OverviewViewProps) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const enriched = useMemo(() => {
    return programs
      .map((prog) => {
        const countdown = computeCountdown(prog.deadlineIso, nowMs, prog.submitted);
        const totalItems = prog.checklist.length;
        const doneItems = prog.checklist.filter(
          (i) => i.status === 'ready' || i.status === 'submitted'
        ).length;
        const conflicts = conflictCountByProgram[prog.id] ?? 0;
        return { prog, countdown, totalItems, doneItems, conflicts };
      })
      .sort((a, b) => {
        if (a.prog.submitted !== b.prog.submitted) return a.prog.submitted ? 1 : -1;
        return a.countdown.totalMs - b.countdown.totalMs;
      });
  }, [programs, nowMs, conflictCountByProgram]);

  const nextUrgent = useMemo(
    () => enriched.find((item) => !item.prog.submitted && item.countdown.valid && !item.countdown.expired) ?? enriched.find((item) => !item.prog.submitted),
    [enriched]
  );

  const stats = useMemo(() => {
    const active = enriched.filter((e) => !e.prog.submitted);
    const dueSoon = active.filter(
      (e) => e.countdown.urgency === 'critical' || e.countdown.urgency === 'soon' || e.countdown.urgency === 'overdue'
    ).length;
    const totalChecklist = programs.reduce((acc, p) => acc + p.checklist.length, 0);
    const doneChecklist = programs.reduce(
      (acc, p) => acc + p.checklist.filter((c) => c.status === 'ready' || c.status === 'submitted').length,
      0
    );
    const submittedCount = programs.filter((p) => p.submitted).length;
    return {
      total: programs.length,
      submittedCount,
      dueSoon,
      totalChecklist,
      doneChecklist,
      ratio: totalChecklist > 0 ? Math.round((doneChecklist / totalChecklist) * 100) : 0,
    };
  }, [enriched, programs]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(({ prog, countdown }) => {
      if (filter === 'submitted' && !prog.submitted) return false;
      if (filter === 'active' && prog.submitted) return false;
      if (
        filter === 'urgent' &&
        (prog.submitted ||
          (countdown.urgency !== 'critical' &&
            countdown.urgency !== 'soon' &&
            countdown.urgency !== 'overdue'))
      ) {
        return false;
      }
      if (!q) return true;
      return (
        prog.university.toLowerCase().includes(q) ||
        prog.programName.toLowerCase().includes(q) ||
        prog.programNameZh.toLowerCase().includes(q) ||
        prog.country.toLowerCase().includes(q)
      );
    });
  }, [enriched, filter, search]);

  return (
    <div className="space-y-8">
      {/* Focal Anchor: Next Upcoming Deadline Live Countdown */}
      {nextUrgent ? (
        <section className="bg-white border border-slate-200 rounded-lg p-6 lg:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Clock className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                <span>最近截止提醒</span>
                <span aria-hidden="true">·</span>
                <span>{nextUrgent.prog.intake}</span>
                <span aria-hidden="true">·</span>
                <span>{nextUrgent.prog.round}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    nextUrgent.countdown.urgency === 'critical' ||
                    nextUrgent.countdown.urgency === 'overdue'
                      ? 'text-[#B91C1C] font-semibold'
                      : nextUrgent.countdown.urgency === 'soon'
                        ? 'text-[#B45309] font-semibold'
                        : 'text-slate-600'
                  }
                >
                  {nextUrgent.countdown.urgency === 'overdue'
                    ? '已逾期'
                    : nextUrgent.countdown.urgency === 'critical'
                      ? '紧急（≤3天）'
                      : nextUrgent.countdown.urgency === 'soon'
                        ? '临近（≤14天）'
                        : '正常推进'}
                </span>
              </div>
              <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                {nextUrgent.prog.university} — {nextUrgent.prog.programName}
              </h2>
              <p className="text-sm text-slate-600">
                截止日期 <span className="font-mono tabular-nums text-slate-900 font-medium">{formatDateShort(nextUrgent.prog.deadlineIso)}</span>（{nextUrgent.prog.timezone}）
                <span className="mx-2 text-slate-300">|</span>
                {nextUrgent.prog.deadlineNote || '请提前完成材料交叉核验与网申提交'}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenChecklist(nextUrgent.prog.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                  逐项检查材料 ({nextUrgent.doneItems}/{nextUrgent.totalItems})
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCompare(nextUrgent.prog.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
                  对照 PS / CV / 成绩单
                </button>
                {nextUrgent.prog.officialUrl && (
                  <a
                    href={nextUrgent.prog.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
                  >
                    访问官网页面
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            {/* Monospace Tabular Countdown Readout */}
            {nextUrgent.countdown.valid && !nextUrgent.countdown.expired ? (
              <div className="grid grid-cols-4 gap-3 sm:gap-5 pt-4 lg:pt-0 lg:pl-8 lg:border-l border-t lg:border-t-0 border-slate-200 shrink-0">
                {[
                  { value: String(nextUrgent.countdown.days), unit: '天' },
                  { value: pad2(nextUrgent.countdown.hours), unit: '时' },
                  { value: pad2(nextUrgent.countdown.minutes), unit: '分' },
                  { value: pad2(nextUrgent.countdown.seconds), unit: '秒' },
                ].map((slot) => (
                  <div key={slot.unit} className="text-center min-w-[54px]">
                    <div
                      className={`font-mono tabular-nums text-3xl sm:text-4xl font-semibold tracking-tight ${
                        nextUrgent.countdown.urgency === 'critical'
                          ? 'text-[#B91C1C]'
                          : 'text-slate-900'
                      }`}
                    >
                      {slot.value}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">{slot.unit}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="lg:pl-8 lg:border-l border-slate-200 text-right shrink-0">
                <div className="font-mono tabular-nums text-xl font-semibold text-[#B91C1C]">
                  {nextUrgent.countdown.shortLabel}
                </div>
                <div className="mt-1 text-xs text-slate-500">请核对官网最新轮次</div>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">尚未添加待提交的申请项目</h2>
          <p className="text-sm text-slate-500">
            手动录入目标院校截止日期，或前往「院校项目检索」实时搜索全球专业并一键加入倒计时。
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              新增申请项目
            </button>
            <button
              type="button"
              onClick={onOpenDiscover}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              检索院校项目
            </button>
          </div>
        </section>
      )}

      {/* 4-Column Flat Metric Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs text-slate-500">追踪申请项目</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {stats.total}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              已提交 {stats.submittedCount} 项
            </span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500">14 天内截止</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`font-mono tabular-nums text-2xl font-semibold ${
                stats.dueSoon > 0 ? 'text-[#B45309]' : 'text-slate-900'
              }`}
            >
              {stats.dueSoon}
            </span>
            <span className="text-xs text-slate-500">需优先核验</span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500">材料就绪进度</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {stats.ratio}%
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {stats.doneChecklist}/{stats.totalChecklist} 项
            </span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500">待处理材料冲突</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`font-mono tabular-nums text-2xl font-semibold ${
                totalOpenConflicts > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
              }`}
            >
              {totalOpenConflicts}
            </span>
            <span className="text-xs text-slate-500">
              {totalOpenConflicts > 0 ? '跨文档差异待修' : '当前核对一致'}
            </span>
          </div>
        </div>
      </section>

      {/* Deadlines Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
            {(
              [
                { id: 'all', label: '全部项目' },
                { id: 'urgent', label: '14天内' },
                { id: 'active', label: '进行中' },
                { id: 'submitted', label: '已提交' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="筛选学校、专业或地区..."
                className="w-56 pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onOpenDiscover}
              className="px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              联网找项目
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F9FAFB] text-xs font-medium text-slate-500">
                <th className="py-3 px-5">院校与项目</th>
                <th className="py-3 px-4 whitespace-nowrap">轮次 / 截止日</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">实时倒计时</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">材料进度</th>
                <th className="py-3 px-4 whitespace-nowrap">核验状态</th>
                <th className="py-3 px-5 whitespace-nowrap text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-5 text-center text-xs text-slate-500">
                    没有符合当前筛选条件的申请项目。
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ prog, countdown, totalItems, doneItems, conflicts }) => {
                  const pct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;
                  return (
                    <tr
                      key={prog.id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      <td className="py-3.5 px-5 min-w-[260px]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenChecklist(prog.id)}
                            className="font-semibold text-slate-900 hover:text-[#1D4ED8] text-left transition-colors"
                          >
                            {prog.university}
                          </button>
                          {prog.officialUrl && (
                            <a
                              href={prog.officialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="打开官网页面"
                              className="text-slate-400 hover:text-[#1D4ED8] transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                          <span className="text-slate-700">{prog.programName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{prog.country}</span>
                          <span aria-hidden="true">·</span>
                          <span>{prog.degree}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono tabular-nums text-xs font-medium text-slate-900">
                          {formatDateShort(prog.deadlineIso)}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {prog.round} · {prog.timezone}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <span
                          className={`font-mono tabular-nums text-xs font-semibold ${
                            countdown.urgency === 'submitted'
                              ? 'text-[#15803D]'
                              : countdown.urgency === 'critical' || countdown.urgency === 'overdue'
                                ? 'text-[#B91C1C]'
                                : countdown.urgency === 'soon'
                                  ? 'text-[#B45309]'
                                  : 'text-slate-700'
                          }`}
                        >
                          {countdown.shortLabel}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex flex-col items-end gap-1">
                          <span className="font-mono tabular-nums text-xs text-slate-700">
                            {doneItems}/{totalItems} ({pct}%)
                          </span>
                          <div className="w-20 h-1.5 bg-slate-100 rounded-xs overflow-hidden">
                            <div
                              className={`h-full transition-all ${
                                pct === 100 ? 'bg-[#15803D]' : 'bg-[#1D4ED8]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                        {prog.submitted ? (
                          <span className="inline-flex items-center gap-1 text-[#15803D] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            已提交归档
                          </span>
                        ) : conflicts > 0 ? (
                          <button
                            type="button"
                            onClick={() => onOpenCompare(prog.id)}
                            className="inline-flex items-center gap-1 text-[#B91C1C] font-medium hover:underline"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            {conflicts} 处差异待修
                          </button>
                        ) : (
                          <span className="text-slate-500">暂无冲突</span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-3 text-xs font-medium">
                          <button
                            type="button"
                            onClick={() => onOpenChecklist(prog.id)}
                            className="text-slate-700 hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
                          >
                            清单
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCompare(prog.id)}
                            className="text-slate-700 hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
                          >
                            对照
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleSubmitted(prog.id)}
                            className="text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap"
                          >
                            {prog.submitted ? '撤回提交' : '标记提交'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProgram(prog.id)}
                            title="删除项目"
                            aria-label={`删除 ${prog.university} ${prog.programName}`}
                            className="text-slate-400 hover:text-[#B91C1C] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
