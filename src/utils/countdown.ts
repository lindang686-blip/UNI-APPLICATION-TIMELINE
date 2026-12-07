export type UrgencyLevel = 'submitted' | 'overdue' | 'critical' | 'soon' | 'normal' | 'tbd';

export interface CountdownParts {
  valid: boolean;
  expired: boolean;
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  urgency: UrgencyLevel;
  shortLabel: string;
}

export function parseDeadlineTimestamp(iso: string): number | null {
  if (!iso || !iso.trim()) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(iso.trim())
    ? `${iso.trim()}T23:59:00`
    : iso.trim();
  const ts = Date.parse(normalized);
  return Number.isNaN(ts) ? null : ts;
}

export function computeCountdown(
  iso: string,
  nowMs: number,
  submitted = false
): CountdownParts {
  const ts = parseDeadlineTimestamp(iso);
  if (ts === null) {
    return {
      valid: false,
      expired: false,
      totalMs: Number.POSITIVE_INFINITY,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      urgency: submitted ? 'submitted' : 'tbd',
      shortLabel: '待确认日期',
    };
  }

  const diff = ts - nowMs;
  if (submitted) {
    return {
      valid: true,
      expired: diff <= 0,
      totalMs: diff,
      days: Math.max(0, Math.floor(diff / 86_400_000)),
      hours: 0,
      minutes: 0,
      seconds: 0,
      urgency: 'submitted',
      shortLabel: '已提交',
    };
  }

  if (diff <= 0) {
    const pastDays = Math.floor(Math.abs(diff) / 86_400_000);
    return {
      valid: true,
      expired: true,
      totalMs: diff,
      days: pastDays,
      hours: 0,
      minutes: 0,
      seconds: 0,
      urgency: 'overdue',
      shortLabel: pastDays === 0 ? '今日已截止' : `已逾期 ${pastDays} 天`,
    };
  }

  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);

  let urgency: UrgencyLevel = 'normal';
  if (days <= 3) urgency = 'critical';
  else if (days <= 14) urgency = 'soon';

  const pad = (n: number) => String(n).padStart(2, '0');
  const shortLabel =
    days > 0
      ? `${days}天 ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
      : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  return {
    valid: true,
    expired: false,
    totalMs: diff,
    days,
    hours,
    minutes,
    seconds,
    urgency,
    shortLabel,
  };
}

export function formatDateShort(iso: string): string {
  const ts = parseDeadlineTimestamp(iso);
  if (ts === null) return '待定';
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function countWords(text: string): { words: number; chars: number } {
  const trimmed = text.trim();
  if (!trimmed) return { words: 0, chars: 0 };
  const cjk = (trimmed.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const latin = (trimmed.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length;
  return { words: cjk + latin, chars: trimmed.length };
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
