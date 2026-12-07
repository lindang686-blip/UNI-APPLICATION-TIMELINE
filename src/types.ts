export type NavSection = 'overview' | 'checklist' | 'compare' | 'discover';

export type MaterialType = 'ps' | 'cv' | 'transcript' | 'lor' | 'portal' | 'other';

export type ChecklistStatus = 'todo' | 'draft' | 'review' | 'ready' | 'submitted';

export type AuditCategory = 'program' | 'date' | 'grade' | 'course' | 'experience';

export type AuditSeverity = 'conflict' | 'warning' | 'match';

export type AuditResolution = 'open' | 'resolved' | 'confirmed';

export interface SubCheckItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface ChecklistItem {
  id: string;
  title: string;
  type: MaterialType;
  required: boolean;
  status: ChecklistStatus;
  dueDate: string; // internal target milestone YYYY-MM-DD
  linkedDocId?: string;
  note: string;
  wordLimit?: string;
  subChecks: SubCheckItem[];
}

export interface ApplicationProgram {
  id: string;
  university: string;
  programName: string;
  programNameZh: string;
  country: string;
  degree: string;
  intake: string;
  round: string;
  deadlineIso: string; // ISO datetime e.g. 2026-12-15T23:59:00+01:00 or YYYY-MM-DD
  timezone: string;
  deadlineNote: string;
  officialUrl: string;
  sourceSite: string;
  tuition?: string;
  duration?: string;
  languageReq?: string;
  submitted: boolean;
  checklist: ChecklistItem[];
}

export interface MaterialDocument {
  id: string;
  programId: string; // '' means shared across all programs
  type: MaterialType;
  title: string;
  version: string;
  updatedAt: string;
  content: string;
}

export interface AuditFinding {
  id: string;
  category: AuditCategory;
  severity: AuditSeverity;
  source: 'local' | 'ai';
  title: string;
  detail: string;
  leftDocId: string;
  leftQuote: string;
  rightDocId: string;
  rightQuote: string;
  suggestedFix?: string;
  resolution: AuditResolution;
}

export interface DiscoveredProgram {
  university: string;
  programName: string;
  programNameZh: string;
  country: string;
  degree: string;
  round: string;
  deadlineIso: string;
  timezone: string;
  deadlineNote: string;
  tuition: string;
  duration: string;
  languageReq: string;
  requiredMaterials: string[];
  sourceSite: string;
  officialUrl: string;
}

export interface SearchSource {
  title: string;
  uri: string;
}

export const MATERIAL_TYPE_LABELS: Record<MaterialType, string> = {
  ps: 'Personal Statement',
  cv: 'CV / 简历',
  transcript: '成绩单',
  lor: '推荐信',
  portal: '网申表格',
  other: '补充材料',
};

export const CHECKLIST_STATUS_LABELS: Record<ChecklistStatus, string> = {
  todo: '未开始',
  draft: '草稿中',
  review: '核验中',
  ready: '已就绪',
  submitted: '已提交',
};

export const AUDIT_CATEGORY_LABELS: Record<AuditCategory, string> = {
  program: '项目名称',
  date: '日期时间',
  grade: '成绩与GPA',
  course: '课程信息',
  experience: '经历与头衔',
};
