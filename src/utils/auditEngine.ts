import type {
  ApplicationProgram,
  AuditCategory,
  AuditFinding,
  MaterialDocument,
} from '../types';

const KNOWN_UNIVERSITIES = [
  'ETH Zürich',
  'Imperial College London',
  'Carnegie Mellon University',
  'National University of Singapore',
  'The University of Hong Kong',
  'University of Oxford',
  'University of Cambridge',
  'Stanford University',
  'MIT',
  'UC Berkeley',
  'University College London',
  'EPFL',
  'TU Munich',
  'University of Toronto',
  'Columbia University',
  'Cornell University',
];

const KNOWN_COURSE_NAMES = [
  'Machine Learning',
  'Probability and Statistics',
  'Linear Algebra II',
  'Linear Algebra',
  'Distributed Systems',
  'Database Systems',
  'Operating Systems',
  'Data Structures and Algorithms',
  'Numerical Optimization',
  'Deep Learning',
  'Computer Networks',
  'Software Engineering',
  'Artificial Intelligence',
  'Calculus',
  'Algorithms',
];

function extractGpas(text: string): Array<{ raw: string; value: number; scale: number }> {
  const results: Array<{ raw: string; value: number; scale: number }> = [];
  const regex = /(\d\.\d{1,2})\s*\/\s*(4\.0{1,2}|4|5\.0{1,2}|5)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    results.push({
      raw: m[0],
      value: parseFloat(m[1]),
      scale: parseFloat(m[2]),
    });
  }
  return results;
}

function extractDateRanges(text: string): Array<{ raw: string; start: string; end: string }> {
  const results: Array<{ raw: string; start: string; end: string }> = [];
  const regex = /(20\d{2}[./-]\d{2})\s*[–—-]\s*(20\d{2}[./-]\d{2}|Present|present|至今)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    results.push({
      raw: m[0],
      start: m[1].replace(/[/-]/g, '.'),
      end: m[2].replace(/[/-]/g, '.'),
    });
  }
  return results;
}

function extractCourseScores(text: string): Map<string, { score: string; raw: string }> {
  const map = new Map<string, { score: string; raw: string }>();
  for (const course of KNOWN_COURSE_NAMES) {
    const escaped = course.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Match "Machine Learning (92/100)" or "Machine Learning (89)"
    const parenRegex = new RegExp(`${escaped}\\s*\\((\\d{2,3})(?:\\/100)?\\)`, 'i');
    const pm = text.match(parenRegex);
    if (pm) {
      map.set(course.toLowerCase(), { score: pm[1], raw: pm[0] });
      continue;
    }
    // Match transcript row: "Machine Learning   3.0 cr   Score: 89"
    const rowRegex = new RegExp(`${escaped}[^\\n]{0,40}Score:\\s*(\\d{2,3})`, 'i');
    const rm = text.match(rowRegex);
    if (rm) {
      map.set(course.toLowerCase(), { score: rm[1], raw: rm[0].trim() });
    }
  }
  return map;
}

function extractPrograms(text: string): string[] {
  const matches = text.match(/\b(MSc|MS|M\.S\.|MEng|MA|PhD|BEng|BSc)\s+(?:in\s+)?[A-Z][A-Za-z& ]{2,34}/g) ?? [];
  return Array.from(
    new Set(
      matches
        .map((s) =>
          s
            .replace(/\s+(programme|program|at|for|with|in|offers|student).*$/i, '')
            .trim()
        )
        .filter((s) => s.length >= 6)
    )
  );
}

/**
 * Fast, deterministic client-side cross-check between two selected documents
 * plus optional target application program validation.
 */
export function runLocalCrossCheck(
  leftDoc: MaterialDocument | undefined,
  rightDoc: MaterialDocument | undefined,
  targetProgram?: ApplicationProgram
): AuditFinding[] {
  if (!leftDoc || !rightDoc || leftDoc.id === rightDoc.id) return [];

  const findings: AuditFinding[] = [];
  let idx = 0;
  const nextId = (prefix: string) => `local-${prefix}-${idx++}`;

  // 1. Target University / Program leftover template check
  if (targetProgram) {
    const targetUniLower = targetProgram.university.toLowerCase();
    const docsToCheck = [leftDoc, rightDoc].filter((d) => d.type === 'ps' || d.type === 'lor' || d.type === 'portal');
    for (const doc of docsToCheck) {
      for (const uni of KNOWN_UNIVERSITIES) {
        if (uni.toLowerCase() === targetUniLower) continue;
        // Skip undergraduate university if it appears in transcript/education line
        if (doc.content.includes(uni)) {
          findings.push({
            id: nextId('uni'),
            category: 'program',
            severity: 'conflict',
            source: 'local',
            title: `疑似误留其他院校名称：${uni}`,
            detail: `当前目标院校为「${targetProgram.university}」，但《${doc.title}》中出现了「${uni}」，请确认是否为模板残留。`,
            leftDocId: doc.id,
            leftQuote: uni,
            rightDocId: doc.id,
            rightQuote: targetProgram.university,
            suggestedFix: targetProgram.university,
            resolution: 'open',
          });
        }
      }

      const mentionedPrograms = extractPrograms(doc.content).filter((p) =>
        /^(MSc|MS|M\.S\.|MEng|MA|PhD)\b/.test(p)
      );
      for (const mp of mentionedPrograms) {
        const normMp = mp.toLowerCase().replace(/\bin\s+/g, '');
        const normTarget = targetProgram.programName.toLowerCase().replace(/\bin\s+/g, '');
        if (normMp === normTarget) {
          findings.push({
            id: nextId('prog-ok'),
            category: 'program',
            severity: 'match',
            source: 'local',
            title: `项目全称核对一致：${mp}`,
            detail: `《${doc.title}》中的目标项目名称与当前所选申请项目「${targetProgram.programName}」一致。`,
            leftDocId: doc.id,
            leftQuote: mp,
            rightDocId: doc.id,
            rightQuote: targetProgram.programName,
            resolution: 'confirmed',
          });
        } else {
          findings.push({
            id: nextId('prog-diff'),
            category: 'program',
            severity: 'conflict',
            source: 'local',
            title: `项目名称不一致：${mp}`,
            detail: `《${doc.title}》中写入了「${mp}」，与当前目标项目「${targetProgram.programName}」不符，请检查是否需要替换。`,
            leftDocId: doc.id,
            leftQuote: mp,
            rightDocId: doc.id,
            rightQuote: targetProgram.programName,
            suggestedFix: targetProgram.programName,
            resolution: 'open',
          });
        }
      }
    }
  }

  // 2. GPA comparison
  const leftGpas = extractGpas(leftDoc.content);
  const rightGpas = extractGpas(rightDoc.content);
  if (leftGpas.length > 0 && rightGpas.length > 0) {
    const lg = leftGpas[0];
    const rg = rightGpas[0];
    if (Math.abs(lg.value - rg.value) > 0.001 && Math.round(lg.scale) === Math.round(rg.scale)) {
      findings.push({
        id: nextId('gpa'),
        category: 'grade',
        severity: 'conflict',
        source: 'local',
        title: `总 GPA 数值冲突（${lg.value} vs ${rg.value}）`,
        detail: `《${leftDoc.title}》标注为 ${lg.raw}，而《${rightDoc.title}》标注为 ${rg.raw}。建议以官方成绩单为准统一修正。`,
        leftDocId: leftDoc.id,
        leftQuote: lg.raw,
        rightDocId: rightDoc.id,
        rightQuote: rg.raw,
        suggestedFix: rightDoc.type === 'transcript' ? rg.raw : leftDoc.type === 'transcript' ? lg.raw : rg.raw,
        resolution: 'open',
      });
    } else if (Math.abs(lg.value - rg.value) <= 0.001) {
      findings.push({
        id: nextId('gpa-ok'),
        category: 'grade',
        severity: 'match',
        source: 'local',
        title: `总 GPA 数值一致（${lg.raw}）`,
        detail: `两份材料中的 GPA 均记录为 ${lg.raw}。`,
        leftDocId: leftDoc.id,
        leftQuote: lg.raw,
        rightDocId: rightDoc.id,
        rightQuote: rg.raw,
        resolution: 'confirmed',
      });
    }
  }

  // 3. Course score comparison
  const leftCourses = extractCourseScores(leftDoc.content);
  const rightCourses = extractCourseScores(rightDoc.content);
  for (const [courseKey, lInfo] of leftCourses.entries()) {
    const rInfo = rightCourses.get(courseKey);
    if (!rInfo) continue;
    const displayCourse =
      KNOWN_COURSE_NAMES.find((c) => c.toLowerCase() === courseKey) ?? courseKey;
    if (lInfo.score !== rInfo.score) {
      findings.push({
        id: nextId('course'),
        category: 'course',
        severity: 'conflict',
        source: 'local',
        title: `课程成绩差异：${displayCourse}（${lInfo.score} vs ${rInfo.score}）`,
        detail: `《${leftDoc.title}》中「${displayCourse}」写为 ${lInfo.score}，而《${rightDoc.title}》中为 ${rInfo.score}。`,
        leftDocId: leftDoc.id,
        leftQuote: lInfo.raw,
        rightDocId: rightDoc.id,
        rightQuote: rInfo.raw,
        suggestedFix: lInfo.raw.replace(lInfo.score, rInfo.score),
        resolution: 'open',
      });
    } else {
      findings.push({
        id: nextId('course-ok'),
        category: 'course',
        severity: 'match',
        source: 'local',
        title: `课程成绩一致：${displayCourse}（${lInfo.score}）`,
        detail: `两份材料中「${displayCourse}」分数均为 ${lInfo.score}。`,
        leftDocId: leftDoc.id,
        leftQuote: lInfo.raw,
        rightDocId: rightDoc.id,
        rightQuote: rInfo.raw,
        resolution: 'confirmed',
      });
    }
  }

  // 4. Date range comparison (same start date, different end date)
  const leftDates = extractDateRanges(leftDoc.content);
  const rightDates = extractDateRanges(rightDoc.content);
  for (const ld of leftDates) {
    const sameStart = rightDates.find((rd) => rd.start === ld.start);
    if (!sameStart) continue;
    if (sameStart.end !== ld.end) {
      findings.push({
        id: nextId('date'),
        category: 'date',
        severity: 'conflict',
        source: 'local',
        title: `时间段结束日期冲突（${ld.start} 起）`,
        detail: `《${leftDoc.title}》记录为「${ld.raw}」，而《${rightDoc.title}》记录为「${sameStart.raw}」，请核对实际结束月份。`,
        leftDocId: leftDoc.id,
        leftQuote: ld.raw,
        rightDocId: rightDoc.id,
        rightQuote: sameStart.raw,
        suggestedFix: sameStart.raw,
        resolution: 'open',
      });
    } else {
      findings.push({
        id: nextId('date-ok'),
        category: 'date',
        severity: 'match',
        source: 'local',
        title: `时间线一致：${ld.raw}`,
        detail: `两份材料中该段起止日期完全一致。`,
        leftDocId: leftDoc.id,
        leftQuote: ld.raw,
        rightDocId: rightDoc.id,
        rightQuote: sameStart.raw,
        resolution: 'confirmed',
      });
    }
  }

  // 5. Role / Intern title comparison for ByteDance / common role suffixes
  const roleRegex = /\b([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}\s+Intern)\b/g;
  const leftRoles = Array.from(new Set(Array.from(leftDoc.content.matchAll(roleRegex), (m) => m[1])));
  const rightRoles = Array.from(new Set(Array.from(rightDoc.content.matchAll(roleRegex), (m) => m[1])));
  if (leftRoles.length === 1 && rightRoles.length === 1 && leftRoles[0] !== rightRoles[0]) {
    findings.push({
      id: nextId('role'),
      category: 'experience',
      severity: 'warning',
      source: 'local',
      title: `实习头衔表述存在差异`,
      detail: `《${leftDoc.title}》写为「${leftRoles[0]}」，而《${rightDoc.title}》写为「${rightRoles[0]}」，建议与实习证明保持一致。`,
      leftDocId: leftDoc.id,
      leftQuote: leftRoles[0],
      rightDocId: rightDoc.id,
      rightQuote: rightRoles[0],
      suggestedFix: rightRoles[0],
      resolution: 'open',
    });
  }

  // Sort: conflict first, then warning, then match
  const order = { conflict: 0, warning: 1, match: 2 };
  return findings.sort((a, b) => order[a.severity] - order[b.severity]);
}

/**
 * Returns regex patterns for passive entity highlighting inside document viewers
 * when the user switches the 5-dimension filter tabs.
 */
export function getCategoryHighlights(
  text: string,
  category: AuditCategory | 'all'
): Array<{ start: number; end: number; category: AuditCategory }> {
  const spans: Array<{ start: number; end: number; category: AuditCategory }> = [];

  const pushMatches = (regex: RegExp, cat: AuditCategory) => {
    if (category !== 'all' && category !== cat) return;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      if (m[0].length > 0) {
        spans.push({ start: m.index, end: m.index + m[0].length, category: cat });
      }
    }
  };

  pushMatches(
    /\b(20\d{2}[./-]\d{2})\s*[–—-]\s*(20\d{2}[./-]\d{2}|Present|present|至今)\b/g,
    'date'
  );
  pushMatches(/\b\d\.\d{1,2}\s*\/\s*(?:4\.0{1,2}|4|5\.0{1,2}|5)\b/g, 'grade');
  pushMatches(/\b\d{2,3}(?:\.\d)?\/100\b/g, 'grade');
  pushMatches(/Score:\s*\d{2,3}/g, 'grade');
  pushMatches(
    /\b(?:Machine Learning|Probability and Statistics|Linear Algebra II|Distributed Systems|Database Systems|Operating Systems|Data Structures and Algorithms|Numerical Optimization)(?:\s*\(\d{2,3}(?:\/100)?\))?/g,
    'course'
  );
  pushMatches(
    /\b(?:MSc Data Science|MSc Computing|MSc Artificial Intelligence|MS in Machine Learning|MSc in Computer Science|ETH Zürich|Imperial College London|Carnegie Mellon University|National University of Singapore|The University of Hong Kong)\b/g,
    'program'
  );
  pushMatches(
    /\b(?:Machine Learning Engineer Intern|Data Science Intern|Undergraduate Research Assistant|ByteDance AI Lab|ZJU Vision & Data Lab)\b/g,
    'experience'
  );

  // Deduplicate overlapping spans (keep longer/earlier)
  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: Array<{ start: number; end: number; category: AuditCategory }> = [];
  for (const s of spans) {
    const prev = merged[merged.length - 1];
    if (!prev || s.start >= prev.end) {
      merged.push(s);
    }
  }
  return merged;
}
