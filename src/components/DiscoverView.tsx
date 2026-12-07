import { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Search,
} from 'lucide-react';
import { STUDY_ABROAD_PORTALS } from '../data/seedData';
import type {
  ApplicationProgram,
  ChecklistItem,
  DiscoveredProgram,
  MaterialType,
  SearchSource,
} from '../types';
import { computeCountdown, formatDateShort } from '../utils/countdown';

interface DiscoverViewProps {
  existingPrograms: ApplicationProgram[];
  nowMs: number;
  onAddProgram: (program: ApplicationProgram) => void;
}

const QUICK_QUERIES = [
  'Data Science 硕士 2027 Fall',
  'Artificial Intelligence 英国硕士',
  'Computer Science 欧陆英文授课硕士',
  'Human-Computer Interaction 美国硕士',
  'Financial Engineering 新加坡 香港硕士',
];

const PLATFORM_OPTIONS = [
  '大学官网',
  'MastersPortal',
  'FindAMasters',
  'DAAD',
  'UCAS',
  'QS TopUniversities',
];

function inferMaterialType(label: string): MaterialType {
  const lower = label.toLowerCase();
  if (lower.includes('statement') || lower.includes('sop') || lower.includes('motivation') || lower.includes('文书')) {
    return 'ps';
  }
  if (lower.includes('cv') || lower.includes('resume') || lower.includes('简历')) {
    return 'cv';
  }
  if (lower.includes('transcript') || lower.includes('成绩单')) {
    return 'transcript';
  }
  if (lower.includes('reference') || lower.includes('recommendation') || lower.includes('lor') || lower.includes('推荐信')) {
    return 'lor';
  }
  return 'other';
}

export default function DiscoverView({
  existingPrograms,
  nowMs,
  onAddProgram,
}: DiscoverViewProps) {
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('all');
  const [degree, setDegree] = useState('硕士');
  const [intake, setIntake] = useState('2027 Fall');
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([
    '大学官网',
    'MastersPortal',
    'FindAMasters',
  ]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState('');
  const [rawSummary, setRawSummary] = useState('');
  const [results, setResults] = useState<DiscoveredProgram[]>([]);
  const [sources, setSources] = useState<SearchSource[]>([]);
  const [searchedAt, setSearchedAt] = useState('');

  const togglePlatform = (name: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]
    );
  };

  const executeSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q) return;
    if (overrideQuery) setQuery(overrideQuery);
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/search-programs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          region,
          degree,
          intake,
          platforms: selectedPlatforms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '项目检索失败，请稍后重试。');
      }
      setSummary(data.summary || '');
      setRawSummary(data.rawSummary || '');
      setResults(Array.isArray(data.programs) ? data.programs : []);
      setSources(Array.isArray(data.sources) ? data.sources : []);
      setSearchedAt(
        new Date().toLocaleTimeString('zh-CN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '检索失败，请稍后重试。');
    } finally {
      setLoading(false);
    }
  };

  const isAlreadyTracked = (item: DiscoveredProgram) => {
    const u = item.university.toLowerCase();
    const p = item.programName.toLowerCase();
    return existingPrograms.some(
      (ep) => ep.university.toLowerCase() === u && ep.programName.toLowerCase() === p
    );
  };

  const handleTrackProgram = (item: DiscoveredProgram) => {
    const id = `prog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const materials =
      Array.isArray(item.requiredMaterials) && item.requiredMaterials.length > 0
        ? item.requiredMaterials
        : ['Personal Statement', 'CV / Resume', '官方成绩单', '2封推荐信', '语言成绩'];

    const dueDateStr = item.deadlineIso ? formatDateShort(item.deadlineIso) : '';
    const checklist: ChecklistItem[] = materials.map((mat, i) => ({
      id: `${id}-chk-${i}`,
      title: mat,
      type: inferMaterialType(mat),
      required: true,
      status: 'todo',
      dueDate: dueDateStr === '待定' ? '' : dueDateStr,
      note: '',
      subChecks:
        inferMaterialType(mat) === 'ps'
          ? [
              { id: `${id}-sc1`, label: `确认项目全称为 ${item.programName}`, checked: false },
              { id: `${id}-sc2`, label: '核对日期与成绩与 CV / 成绩单一致', checked: false },
            ]
          : [],
    }));

    const newProgram: ApplicationProgram = {
      id,
      university: item.university,
      programName: item.programName,
      programNameZh: item.programNameZh || item.programName,
      country: item.country || '待补充',
      degree: item.degree || degree,
      intake,
      round: item.round || 'Regular',
      deadlineIso: item.deadlineIso || '',
      timezone: item.timezone || '当地时间',
      deadlineNote: item.deadlineNote || '来自实时联网检索，提交前请以官网为准',
      officialUrl: item.officialUrl || '',
      sourceSite: item.sourceSite || '联网检索',
      tuition: item.tuition,
      duration: item.duration,
      languageReq: item.languageReq,
      submitted: false,
      checklist,
    };

    onAddProgram(newProgram);
  };

  return (
    <div className="space-y-8">
      {/* Search Panel */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900">联网检索全球留学专业与截止日期</h2>
          <p className="text-xs text-slate-500">
            实时搜索大学官方招生页与各大留学申请平台，提取最新截止时间、语言与材料清单，一键加入倒计时。
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            executeSearch();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="输入专业方向、院校名称或学位，例如：Machine Learning 英国 G5 / TU Munich Data Engineering"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Globe className="w-4 h-4" aria-hidden="true" />
            )}
            {loading ? '正在检索官网...' : '实时检索项目'}
          </button>
        </form>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 text-xs">
          <div className="flex items-center gap-2">
            <label htmlFor="region-select" className="text-slate-500 whitespace-nowrap">
              地区
            </label>
            <select
              id="region-select"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="all">全部地区</option>
              <option value="美国">美国</option>
              <option value="英国">英国</option>
              <option value="欧洲大陆（瑞士/德国/荷兰/法国/北欧）">欧洲大陆</option>
              <option value="新加坡与中国香港">新加坡 / 中国香港</option>
              <option value="加拿大与澳大利亚">加拿大 / 澳大利亚</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="degree-select" className="text-slate-500 whitespace-nowrap">
              学位
            </label>
            <select
              id="degree-select"
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="all">不限</option>
              <option value="硕士">硕士 (Master)</option>
              <option value="博士">博士 (PhD)</option>
              <option value="本科">本科 (Bachelor)</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="intake-select" className="text-slate-500 whitespace-nowrap">
              入学季
            </label>
            <select
              id="intake-select"
              value={intake}
              onChange={(e) => setIntake(e.target.value)}
              className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="2027 Fall">2027 Fall（秋季）</option>
              <option value="2027 Spring">2027 Spring（春季）</option>
              <option value="2028 Fall">2028 Fall（秋季）</option>
            </select>
          </div>
        </div>

        {/* Source Platform Selector + Quick Suggestions */}
        <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500 mr-1">优先来源：</span>
            {PLATFORM_OPTIONS.map((site) => {
              const active = selectedPlatforms.includes(site);
              return (
                <button
                  key={site}
                  type="button"
                  onClick={() => togglePlatform(site)}
                  className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {site}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-400">快捷检索：</span>
            {QUICK_QUERIES.slice(0, 3).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => executeSearch(q)}
                className="text-slate-600 hover:text-[#1D4ED8] underline-offset-2 hover:underline whitespace-nowrap"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-md flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="p-5 flex items-center justify-between gap-6">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-56 bg-slate-200/80 rounded" />
                <div className="h-3 w-80 bg-slate-100 rounded" />
                <div className="h-3 w-64 bg-slate-100 rounded" />
              </div>
              <div className="h-8 w-28 bg-slate-100 rounded-md shrink-0" />
            </div>
          ))}
        </section>
      )}

      {/* Search Results */}
      {!loading && (results.length > 0 || rawSummary) && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="font-semibold text-slate-900">
                检索结果（{results.length} 个项目）
              </span>
              {summary && <span className="ml-2 text-slate-500">{summary}</span>}
            </div>
            {searchedAt && (
              <span className="font-mono tabular-nums text-slate-400">
                更新于 {searchedAt}
              </span>
            )}
          </div>

          {results.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {results.map((item, idx) => {
                const tracked = isAlreadyTracked(item);
                const cd = computeCountdown(item.deadlineIso, nowMs, false);
                return (
                  <div
                    key={`${item.university}-${item.programName}-${idx}`}
                    className="p-5 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{item.country}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.degree}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.round || intake}</span>
                        {item.duration && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>学制 {item.duration}</span>
                          </>
                        )}
                        {item.sourceSite && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>来源：{item.sourceSite}</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          {item.university} — {item.programName}
                        </h3>
                        {item.officialUrl && (
                          <a
                            href={item.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-[#1D4ED8] transition-colors"
                            title="访问官方/来源页面"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>

                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {item.programNameZh && <span>{item.programNameZh}</span>}
                        {item.languageReq && (
                          <span className="text-slate-500">语言要求：{item.languageReq}</span>
                        )}
                        {item.tuition && (
                          <span className="text-slate-500">学费：{item.tuition}</span>
                        )}
                      </div>

                      {Array.isArray(item.requiredMaterials) && item.requiredMaterials.length > 0 && (
                        <div className="pt-1 text-xs text-slate-500">
                          所需材料：{item.requiredMaterials.join(' · ')}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0 lg:min-w-[180px]">
                      <div className="lg:text-right">
                        <div className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                          {item.deadlineIso ? `截止 ${formatDateShort(item.deadlineIso)}` : '截止日详见官网'}
                        </div>
                        <div
                          className={`mt-0.5 font-mono tabular-nums text-xs font-medium ${
                            cd.urgency === 'critical' || cd.urgency === 'overdue'
                              ? 'text-[#B91C1C]'
                              : cd.urgency === 'soon'
                                ? 'text-[#B45309]'
                                : 'text-slate-500'
                          }`}
                        >
                          {item.deadlineIso ? cd.shortLabel : item.deadlineNote || '滚动/待公布'}
                        </div>
                        {item.deadlineIso && item.deadlineNote && (
                          <div className="mt-0.5 text-[11px] text-slate-400 max-w-[200px] truncate">
                            {item.deadlineNote}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={tracked}
                        onClick={() => handleTrackProgram(item)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          tracked
                            ? 'bg-emerald-50 text-[#15803D] border border-emerald-200 cursor-default'
                            : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                        }`}
                      >
                        {tracked ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            已加入倒计时
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            加入倒计时与清单
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-5 text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
              {rawSummary}
            </div>
          )}

          {/* Verified Google Search Grounding Sources */}
          {sources.length > 0 && (
            <div className="px-5 py-3.5 border-t border-slate-200 bg-[#FAFBFD]">
              <div className="text-[11px] font-medium text-slate-500 mb-2">
                本次检索参考的真实网页来源（点击核验官网最新公告）
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {sources.slice(0, 8).map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline max-w-[260px] truncate"
                  >
                    <span className="truncate">{src.title}</span>
                    <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Major Study Abroad Application Portals Directory */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">常用留学申请与项目检索平台</h3>
          <span className="text-xs text-slate-500">外部官方入口 · 新标签页打开</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 bg-white border border-slate-200 rounded-lg divide-y md:divide-y-0 md:gap-px md:bg-slate-200 overflow-hidden">
          {STUDY_ABROAD_PORTALS.map((portal) => (
            <a
              key={portal.name}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white p-5 hover:bg-slate-50 transition-colors flex flex-col justify-between gap-2 group"
            >
              <div>
                <div className="text-[11px] text-slate-500">{portal.region}</div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 group-hover:text-[#1D4ED8] transition-colors">
                    {portal.name}
                  </span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1D4ED8] shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                  {portal.description}
                </p>
              </div>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
