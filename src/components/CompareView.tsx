import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  AUDIT_CATEGORY_LABELS,
  MATERIAL_TYPE_LABELS,
  type ApplicationProgram,
  type AuditCategory,
  type AuditFinding,
  type MaterialDocument,
  type MaterialType,
} from '../types';
import { getCategoryHighlights, runLocalCrossCheck } from '../utils/auditEngine';
import { countWords } from '../utils/countdown';

interface CompareViewProps {
  programs: ApplicationProgram[];
  documents: MaterialDocument[];
  targetProgramId: string;
  onChangeTargetProgram: (id: string) => void;
  initialLeftDocId?: string;
  onUpdateDocument: (docId: string, patch: Partial<MaterialDocument>) => void;
  onAddDocument: (doc: MaterialDocument) => void;
  onDeleteDocument: (docId: string) => void;
  resolvedKeys: Record<string, 'resolved' | 'confirmed'>;
  onSetResolution: (key: string, status: 'resolved' | 'confirmed' | null) => void;
}

const HIGHLIGHT_STYLES: Record<AuditCategory, string> = {
  program: 'bg-blue-100/80 text-blue-950 border-b border-blue-400',
  date: 'bg-amber-100/80 text-amber-950 border-b border-amber-400',
  grade: 'bg-emerald-100/80 text-emerald-950 border-b border-emerald-400',
  course: 'bg-slate-200/85 text-slate-950 border-b border-slate-500',
  experience: 'bg-indigo-100/75 text-indigo-950 border-b border-indigo-400',
};

function findingKey(f: AuditFinding): string {
  return `${f.category}::${f.leftDocId}::${f.leftQuote}::${f.rightDocId}::${f.rightQuote}`;
}

function renderHighlightedText(
  content: string,
  categoryFilter: AuditCategory | 'all',
  activeQuote: string | null,
  activeSeverity: 'conflict' | 'warning' | 'match' | null,
  paneSide: 'left' | 'right'
) {
  if (!content) {
    return <span className="text-slate-400 italic">（当前材料内容为空，点击右上角「编辑/粘贴」录入文本）</span>;
  }

  // If a specific finding quote is active and present, prioritize highlighting it clearly
  if (activeQuote && activeQuote.trim().length > 0) {
    const idx = content.indexOf(activeQuote);
    if (idx !== -1) {
      const before = content.slice(0, idx);
      const match = content.slice(idx, idx + activeQuote.length);
      const after = content.slice(idx + activeQuote.length);
      const markClass =
        activeSeverity === 'conflict'
          ? 'bg-red-200 text-red-950 ring-2 ring-red-500/70 rounded-xs px-0.5 font-medium'
          : activeSeverity === 'warning'
            ? 'bg-amber-200 text-amber-950 ring-2 ring-amber-500/70 rounded-xs px-0.5 font-medium'
            : 'bg-emerald-200 text-emerald-950 ring-2 ring-emerald-500/70 rounded-xs px-0.5 font-medium';
      return (
        <>
          {before}
          <mark id={`active-mark-${paneSide}`} className={markClass}>
            {match}
          </mark>
          {after}
        </>
      );
    }
  }

  const spans = getCategoryHighlights(content, categoryFilter);
  if (spans.length === 0) return content;

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  spans.forEach((span, i) => {
    if (span.start > cursor) {
      nodes.push(content.slice(cursor, span.start));
    }
    nodes.push(
      <mark
        key={`${span.start}-${i}`}
        title={AUDIT_CATEGORY_LABELS[span.category]}
        className={`${HIGHLIGHT_STYLES[span.category]} rounded-xs px-0.5`}
      >
        {content.slice(span.start, span.end)}
      </mark>
    );
    cursor = span.end;
  });
  if (cursor < content.length) {
    nodes.push(content.slice(cursor));
  }
  return nodes;
}

export default function CompareView({
  programs,
  documents,
  targetProgramId,
  onChangeTargetProgram,
  initialLeftDocId,
  onUpdateDocument,
  onAddDocument,
  onDeleteDocument,
  resolvedKeys,
  onSetResolution,
}: CompareViewProps) {
  const [leftDocId, setLeftDocId] = useState<string>(
    initialLeftDocId || documents.find((d) => d.type === 'ps')?.id || documents[0]?.id || ''
  );
  const [rightDocId, setRightDocId] = useState<string>(
    documents.find((d) => d.type === 'cv')?.id || documents[1]?.id || documents[0]?.id || ''
  );
  const [leftMode, setLeftMode] = useState<'highlight' | 'edit'>('highlight');
  const [rightMode, setRightMode] = useState<'highlight' | 'edit'>('highlight');
  const [categoryFilter, setCategoryFilter] = useState<AuditCategory | 'all'>('all');
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);

  // Add new material inline drawer
  const [creatingDoc, setCreatingDoc] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocType, setNewDocType] = useState<MaterialType>('ps');
  const [newDocVersion, setNewDocVersion] = useState('v1.0');
  const [newDocContent, setNewDocContent] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // AI deep audit state
  const [aiFindings, setAiFindings] = useState<AuditFinding[]>([]);
  const [aiOverview, setAiOverview] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    if (initialLeftDocId && documents.some((d) => d.id === initialLeftDocId)) {
      setLeftDocId(initialLeftDocId);
    }
  }, [initialLeftDocId, documents]);

  // Keep doc IDs valid if deleted
  const leftDoc = documents.find((d) => d.id === leftDocId) ?? documents[0];
  const rightDoc =
    documents.find((d) => d.id === rightDocId && d.id !== leftDoc?.id) ??
    documents.find((d) => d.id !== leftDoc?.id) ??
    documents[0];

  const targetProgram = programs.find((p) => p.id === targetProgramId);

  const localFindings = useMemo(
    () => runLocalCrossCheck(leftDoc, rightDoc, targetProgram),
    [leftDoc, rightDoc, targetProgram]
  );

  // Combine local & AI findings with user resolution states
  const allFindings = useMemo(() => {
    const merged: AuditFinding[] = [];
    const seen = new Set<string>();
    for (const f of [...aiFindings, ...localFindings]) {
      const k = findingKey(f);
      if (seen.has(k)) continue;
      seen.add(k);
      const savedRes = resolvedKeys[k];
      merged.push({
        ...f,
        resolution: savedRes ?? f.resolution,
      });
    }
    const order = { conflict: 0, warning: 1, match: 2 };
    return merged.sort((a, b) => {
      const aOpen = a.resolution === 'open' ? 0 : 1;
      const bOpen = b.resolution === 'open' ? 0 : 1;
      if (aOpen !== bOpen) return aOpen - bOpen;
      return order[a.severity] - order[b.severity];
    });
  }, [aiFindings, localFindings, resolvedKeys]);

  const visibleFindings = useMemo(() => {
    if (categoryFilter === 'all') return allFindings;
    return allFindings.filter((f) => f.category === categoryFilter);
  }, [allFindings, categoryFilter]);

  const selectedFinding = useMemo(
    () => visibleFindings.find((f) => f.id === selectedFindingId) ?? null,
    [visibleFindings, selectedFindingId]
  );

  const openIssueCount = useMemo(
    () =>
      allFindings.filter(
        (f) => (f.severity === 'conflict' || f.severity === 'warning') && f.resolution === 'open'
      ).length,
    [allFindings]
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 2800);
  };

  const handleSelectFinding = (f: AuditFinding) => {
    if (selectedFindingId === f.id) {
      setSelectedFindingId(null);
      return;
    }
    setSelectedFindingId(f.id);
    if (f.leftDocId && documents.some((d) => d.id === f.leftDocId) && f.leftDocId !== leftDoc?.id) {
      setLeftDocId(f.leftDocId);
    }
    if (
      f.rightDocId &&
      f.rightDocId !== f.leftDocId &&
      documents.some((d) => d.id === f.rightDocId) &&
      f.rightDocId !== rightDoc?.id
    ) {
      setRightDocId(f.rightDocId);
    }
    setLeftMode('highlight');
    setRightMode('highlight');
    window.setTimeout(() => {
      document
        .getElementById('active-mark-left')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document
        .getElementById('active-mark-right')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const handleApplyFix = (f: AuditFinding) => {
    if (!f.suggestedFix || !f.leftQuote) return;
    const targetDoc = documents.find((d) => d.id === f.leftDocId);
    if (!targetDoc) return;
    if (!targetDoc.content.includes(f.leftQuote)) {
      showToast('原文已变更，未找到待替换片段。');
      return;
    }
    const updated = targetDoc.content.replace(f.leftQuote, f.suggestedFix);
    onUpdateDocument(targetDoc.id, {
      content: updated,
      updatedAt: new Date().toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
    onSetResolution(findingKey(f), 'resolved');
    setSelectedFindingId(null);
    showToast(`已在《${targetDoc.title}》中替换为「${f.suggestedFix}」`);
  };

  const handlePreset = (leftType: MaterialType, rightType: MaterialType) => {
    const l =
      documents.find((d) => d.type === leftType && d.programId === targetProgramId) ??
      documents.find((d) => d.type === leftType);
    const r =
      documents.find((d) => d.type === rightType && d.id !== l?.id) ??
      documents.find((d) => d.id !== l?.id);
    if (l) setLeftDocId(l.id);
    if (r) setRightDocId(r.id);
    setSelectedFindingId(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setNewDocTitle(file.name.replace(/\.[^.]+$/, ''));
      setNewDocContent(text);
      setCreatingDoc(true);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleCreateDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocTitle.trim()) return;
    const doc: MaterialDocument = {
      id: `doc-${Date.now()}`,
      programId: newDocType === 'ps' ? targetProgramId : '',
      type: newDocType,
      title: newDocTitle.trim(),
      version: newDocVersion.trim() || 'v1.0',
      updatedAt: new Date().toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
      content: newDocContent,
    };
    onAddDocument(doc);
    setLeftDocId(doc.id);
    setNewDocTitle('');
    setNewDocContent('');
    setCreatingDoc(false);
    showToast(`已录入新材料：《${doc.title}》`);
  };

  const handleRunAiAudit = async () => {
    if (!leftDoc || !rightDoc) return;
    setAiLoading(true);
    setAiError('');
    try {
      const docsToSend = [leftDoc, rightDoc];
      // Include transcript if comparing PS & CV so 3-way consistency is audited
      const transcript = documents.find(
        (d) => d.type === 'transcript' && d.id !== leftDoc.id && d.id !== rightDoc.id
      );
      if (transcript) docsToSend.push(transcript);

      const res = await fetch('/api/audit-materials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUniversity: targetProgram?.university ?? '',
          targetProgram: targetProgram?.programName ?? '',
          documents: docsToSend.map((d) => ({
            id: d.id,
            title: d.title,
            type: d.type,
            content: d.content,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '深度核验请求失败');
      }
      const mapped: AuditFinding[] = (data.findings ?? []).map(
        (item: Record<string, string>, idx: number) => ({
          id: `ai-${Date.now()}-${idx}`,
          category: (['program', 'date', 'grade', 'course', 'experience'].includes(item.category)
            ? item.category
            : 'experience') as AuditCategory,
          severity: (['conflict', 'warning', 'match'].includes(item.severity)
            ? item.severity
            : 'warning') as 'conflict' | 'warning' | 'match',
          source: 'ai',
          title: item.title || '跨文档差异',
          detail: item.detail || '',
          leftDocId: item.leftDocId || leftDoc.id,
          leftQuote: item.leftQuote || '',
          rightDocId: item.rightDocId || rightDoc.id,
          rightQuote: item.rightQuote || '',
          suggestedFix: item.suggestedFix || undefined,
          resolution: item.severity === 'match' ? 'confirmed' : 'open',
        })
      );
      setAiFindings(mapped);
      setAiOverview(data.overview || '');
      showToast(`深度核验完成，共识别 ${mapped.length} 条记录`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : '深度核验失败，请稍后重试。');
    } finally {
      setAiLoading(false);
    }
  };

  const leftStats = countWords(leftDoc?.content ?? '');
  const rightStats = countWords(rightDoc?.content ?? '');

  return (
    <div className="space-y-6">
      {/* Top Control Toolbar */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="target-prog-select" className="text-slate-500 whitespace-nowrap">
              基准申请项目
            </label>
            <select
              id="target-prog-select"
              value={targetProgramId}
              onChange={(e) => {
                onChangeTargetProgram(e.target.value);
                setAiFindings([]);
                setAiOverview('');
              }}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none max-w-[260px]"
            >
              <option value="">不限定（仅跨文档比对）</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.university} — {p.programName}
                </option>
              ))}
            </select>
          </div>

          <div className="h-4 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md text-xs">
            <button
              type="button"
              onClick={() => handlePreset('ps', 'cv')}
              className="px-2.5 py-1 rounded font-medium text-slate-700 hover:bg-white hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              PS vs CV
            </button>
            <button
              type="button"
              onClick={() => handlePreset('cv', 'transcript')}
              className="px-2.5 py-1 rounded font-medium text-slate-700 hover:bg-white hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              CV vs 成绩单
            </button>
            <button
              type="button"
              onClick={() => handlePreset('ps', 'transcript')}
              className="px-2.5 py-1 rounded font-medium text-slate-700 hover:bg-white hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              PS vs 成绩单
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.csv,.tex"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            导入文本
          </button>
          <button
            type="button"
            onClick={() => setCreatingDoc((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            粘贴新材料
          </button>
          <button
            type="button"
            onClick={handleRunAiAudit}
            disabled={aiLoading || !leftDoc || !rightDoc}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {aiLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {aiLoading ? '正在核验...' : '智能深度交叉核验'}
          </button>
        </div>
      </section>

      {toastMessage && (
        <div
          role="status"
          className="px-4 py-2.5 text-xs font-medium text-[#15803D] bg-emerald-50 border border-emerald-200 rounded-md flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      {aiError && (
        <div
          role="alert"
          className="px-4 py-3 text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-md flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{aiError}</span>
        </div>
      )}

      {/* Inline Paste/Create Material Drawer */}
      {creatingDoc && (
        <form
          onSubmit={handleCreateDoc}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">录入或粘贴新申请材料</h3>
            <button
              type="button"
              onClick={() => setCreatingDoc(false)}
              className="text-slate-500 hover:text-slate-900"
            >
              收起
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-slate-600 mb-1">材料标题 *</label>
              <input
                type="text"
                required
                value={newDocTitle}
                onChange={(e) => setNewDocTitle(e.target.value)}
                placeholder="例如：Personal Statement — UCL CS v2"
                className="w-full px-3 py-2 border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">材料类型</label>
              <select
                value={newDocType}
                onChange={(e) => setNewDocType(e.target.value as MaterialType)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-md bg-white focus:border-[#1D4ED8] focus:outline-none"
              >
                {(Object.keys(MATERIAL_TYPE_LABELS) as MaterialType[]).map((t) => (
                  <option key={t} value={t}>
                    {MATERIAL_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">版本号</label>
              <input
                type="text"
                value={newDocVersion}
                onChange={(e) => setNewDocVersion(e.target.value)}
                placeholder="v1.0"
                className="w-full px-3 py-2 border border-slate-200 rounded-md font-mono focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-slate-600 mb-1">
              正文内容（支持直接粘贴 PS、CV 或成绩单文字）
            </label>
            <textarea
              rows={6}
              value={newDocContent}
              onChange={(e) => setNewDocContent(e.target.value)}
              placeholder="在此粘贴材料正文..."
              className="w-full px-3 py-2 border border-slate-200 rounded-md font-sans text-xs leading-relaxed focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreatingDoc(false)}
              className="px-3.5 py-2 text-slate-600 hover:text-slate-900 rounded-md"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md"
            >
              保存并加载至左侧对照栏
            </button>
          </div>
        </form>
      )}

      {/* 5-Dimension Interactive Highlight Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-md overflow-x-auto w-fit">
          {(
            [
              { id: 'all', label: '全部维度' },
              { id: 'program', label: '项目名称' },
              { id: 'date', label: '日期时间' },
              { id: 'grade', label: '成绩与GPA' },
              { id: 'course', label: '课程信息' },
              { id: 'experience', label: '经历与头衔' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setCategoryFilter(tab.id);
                setSelectedFindingId(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 flex items-center gap-2">
          <span>
            点击下方差异项即可在左右原文中定位高亮
          </span>
          {selectedFinding && (
            <button
              type="button"
              onClick={() => setSelectedFindingId(null)}
              className="text-[#1D4ED8] hover:underline font-medium whitespace-nowrap"
            >
              清除定位
            </button>
          )}
        </div>
      </div>

      {/* Side-by-Side Split Document Workbench */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left Pane */}
        <div className="bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-[#F9FAFB] flex items-center justify-between gap-2">
            <select
              value={leftDoc?.id ?? ''}
              onChange={(e) => {
                setLeftDocId(e.target.value);
                setSelectedFindingId(null);
              }}
              aria-label="选择左侧对照材料"
              className="text-xs font-semibold text-slate-900 bg-transparent border-0 focus:outline-none truncate max-w-[260px]"
            >
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.version})
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setLeftMode((m) => (m === 'highlight' ? 'edit' : 'highlight'))}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded whitespace-nowrap"
              >
                {leftMode === 'highlight' ? (
                  <>
                    <Edit3 className="w-3 h-3" aria-hidden="true" />
                    编辑/粘贴
                  </>
                ) : (
                  <>
                    <Eye className="w-3 h-3" aria-hidden="true" />
                    完成高亮
                  </>
                )}
              </button>
              {leftDoc && documents.length > 2 && (
                <button
                  type="button"
                  onClick={() => onDeleteDocument(leftDoc.id)}
                  title="删除当前材料"
                  aria-label={`删除 ${leftDoc.title}`}
                  className="text-slate-400 hover:text-[#B91C1C] p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="p-5 flex-1 min-h-[340px] max-h-[440px] overflow-y-auto pane-scroll">
            {leftMode === 'edit' && leftDoc ? (
              <textarea
                value={leftDoc.content}
                onChange={(e) =>
                  onUpdateDocument(leftDoc.id, {
                    content: e.target.value,
                    updatedAt: '刚刚编辑',
                  })
                }
                className="w-full h-full min-h-[300px] text-[13px] leading-relaxed text-slate-800 bg-transparent border-0 focus:outline-none resize-none font-sans"
                placeholder="在此粘贴或修改材料内容..."
              />
            ) : (
              <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-7 text-slate-800">
                {renderHighlightedText(
                  leftDoc?.content ?? '',
                  categoryFilter,
                  selectedFinding && selectedFinding.leftDocId === leftDoc?.id
                    ? selectedFinding.leftQuote
                    : selectedFinding && selectedFinding.rightDocId === leftDoc?.id
                      ? selectedFinding.rightQuote
                      : null,
                  selectedFinding?.severity ?? null,
                  'left'
                )}
              </pre>
            )}
          </div>

          <div className="px-4 py-2 border-t border-slate-100 bg-[#FAFBFD] flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {leftDoc ? MATERIAL_TYPE_LABELS[leftDoc.type] : '—'} · 更新于 {leftDoc?.updatedAt ?? '—'}
            </span>
            <span className="font-mono tabular-nums">
              {leftStats.words} 词 / {leftStats.chars} 字符
            </span>
          </div>
        </div>

        {/* Right Pane */}
        <div className="bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-[#F9FAFB] flex items-center justify-between gap-2">
            <select
              value={rightDoc?.id ?? ''}
              onChange={(e) => {
                setRightDocId(e.target.value);
                setSelectedFindingId(null);
              }}
              aria-label="选择右侧对照材料"
              className="text-xs font-semibold text-slate-900 bg-transparent border-0 focus:outline-none truncate max-w-[260px]"
            >
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.version})
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setRightMode((m) => (m === 'highlight' ? 'edit' : 'highlight'))}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded whitespace-nowrap"
              >
                {rightMode === 'highlight' ? (
                  <>
                    <Edit3 className="w-3 h-3" aria-hidden="true" />
                    编辑/粘贴
                  </>
                ) : (
                  <>
                    <Eye className="w-3 h-3" aria-hidden="true" />
                    完成高亮
                  </>
                )}
              </button>
              {rightDoc && documents.length > 2 && (
                <button
                  type="button"
                  onClick={() => onDeleteDocument(rightDoc.id)}
                  title="删除当前材料"
                  aria-label={`删除 ${rightDoc.title}`}
                  className="text-slate-400 hover:text-[#B91C1C] p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="p-5 flex-1 min-h-[340px] max-h-[440px] overflow-y-auto pane-scroll">
            {rightMode === 'edit' && rightDoc ? (
              <textarea
                value={rightDoc.content}
                onChange={(e) =>
                  onUpdateDocument(rightDoc.id, {
                    content: e.target.value,
                    updatedAt: '刚刚编辑',
                  })
                }
                className="w-full h-full min-h-[300px] text-[13px] leading-relaxed text-slate-800 bg-transparent border-0 focus:outline-none resize-none font-sans"
                placeholder="在此粘贴或修改材料内容..."
              />
            ) : (
              <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-7 text-slate-800">
                {renderHighlightedText(
                  rightDoc?.content ?? '',
                  categoryFilter,
                  selectedFinding && selectedFinding.rightDocId === rightDoc?.id
                    ? selectedFinding.rightQuote
                    : selectedFinding && selectedFinding.leftDocId === rightDoc?.id
                      ? selectedFinding.leftQuote
                      : null,
                  selectedFinding?.severity ?? null,
                  'right'
                )}
              </pre>
            )}
          </div>

          <div className="px-4 py-2 border-t border-slate-100 bg-[#FAFBFD] flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {rightDoc ? MATERIAL_TYPE_LABELS[rightDoc.type] : '—'} · 更新于 {rightDoc?.updatedAt ?? '—'}
            </span>
            <span className="font-mono tabular-nums">
              {rightStats.words} 词 / {rightStats.chars} 字符
            </span>
          </div>
        </div>
      </section>

      {/* Cross-Reference Audit Matrix */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <h3 className="text-sm font-semibold text-slate-900">交叉核验结果矩阵</h3>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className={openIssueCount > 0 ? 'text-[#B91C1C] font-medium' : 'text-[#15803D] font-medium'}>
              {openIssueCount > 0 ? `${openIssueCount} 处待处理差异` : '当前无未解决冲突'}
            </span>
            {aiOverview && (
              <>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-slate-500">{aiOverview}</span>
              </>
            )}
          </div>
          {aiFindings.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setAiFindings([]);
                setAiOverview('');
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              仅看即时规则结果
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F9FAFB] text-xs font-medium text-slate-500">
                <th className="py-2.5 px-5 whitespace-nowrap">状态 / 维度</th>
                <th className="py-2.5 px-4">核验项与说明</th>
                <th className="py-2.5 px-4 whitespace-nowrap">左侧 / 待查原文</th>
                <th className="py-2.5 px-4 whitespace-nowrap">右侧 / 基准值</th>
                <th className="py-2.5 px-5 whitespace-nowrap text-right">处理</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visibleFindings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-5 text-center text-slate-500">
                    当前维度未发现差异。可切换其他维度、直接修改文本，或点击右上角「智能深度交叉核验」进行全文语义比对。
                  </td>
                </tr>
              ) : (
                visibleFindings.map((f) => {
                  const isSelected = selectedFindingId === f.id;
                  const isResolved = f.resolution !== 'open';
                  const key = findingKey(f);
                  const canAutoFix =
                    Boolean(f.suggestedFix) &&
                    f.severity !== 'match' &&
                    !isResolved &&
                    (documents.find((d) => d.id === f.leftDocId)?.content.includes(f.leftQuote) ??
                      false);

                  return (
                    <tr
                      key={f.id}
                      onClick={() => handleSelectFinding(f)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50/70'
                          : isResolved
                            ? 'bg-slate-50/40 text-slate-500 hover:bg-slate-50'
                            : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap align-top">
                        <div className="flex items-center gap-1.5 font-medium">
                          {f.severity === 'conflict' && !isResolved ? (
                            <span className="inline-flex items-center gap-1 text-[#B91C1C]">
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              冲突
                            </span>
                          ) : f.severity === 'warning' && !isResolved ? (
                            <span className="inline-flex items-center gap-1 text-[#B45309]">
                              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              待确认
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#15803D]">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              {f.resolution === 'resolved' ? '已修正' : '一致'}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {AUDIT_CATEGORY_LABELS[f.category]}
                          {f.source === 'ai' ? ' · 深度核验' : ' · 即时规则'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top min-w-[240px]">
                        <div className={`font-medium ${isResolved ? 'text-slate-600' : 'text-slate-900'}`}>
                          {f.title}
                        </div>
                        <p className="mt-0.5 text-slate-500 leading-relaxed">{f.detail}</p>
                      </td>

                      <td className="py-3.5 px-4 align-top font-mono text-[11px] text-slate-800 max-w-[200px] break-words">
                        {f.leftQuote || '—'}
                      </td>

                      <td className="py-3.5 px-4 align-top font-mono text-[11px] text-slate-800 max-w-[200px] break-words">
                        {f.rightQuote || '—'}
                      </td>

                      <td
                        className="py-3.5 px-5 whitespace-nowrap align-top text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-2.5">
                          {canAutoFix && (
                            <button
                              type="button"
                              onClick={() => handleApplyFix(f)}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded transition-colors whitespace-nowrap"
                            >
                              一键替换
                            </button>
                          )}
                          {f.severity !== 'match' && !isResolved && (
                            <button
                              type="button"
                              onClick={() => onSetResolution(key, 'confirmed')}
                              className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-medium whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              忽略
                            </button>
                          )}
                          {f.severity !== 'match' && isResolved && (
                            <button
                              type="button"
                              onClick={() => onSetResolution(key, null)}
                              className="text-slate-400 hover:text-slate-700 whitespace-nowrap"
                            >
                              重新打开
                            </button>
                          )}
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
