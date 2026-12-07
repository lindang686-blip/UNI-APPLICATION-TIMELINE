import { useState } from 'react';
import { X } from 'lucide-react';
import type { ApplicationProgram } from '../types';

interface AddProgramModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (program: ApplicationProgram) => void;
}

export default function AddProgramModal({ open, onClose, onAdd }: AddProgramModalProps) {
  const [university, setUniversity] = useState('');
  const [programName, setProgramName] = useState('');
  const [programNameZh, setProgramNameZh] = useState('');
  const [country, setCountry] = useState('英国');
  const [degree, setDegree] = useState('硕士');
  const [intake, setIntake] = useState('2027 Fall');
  const [round, setRound] = useState('Regular');
  const [deadlineDate, setDeadlineDate] = useState('2027-01-15');
  const [deadlineTime, setDeadlineTime] = useState('23:59');
  const [timezone, setTimezone] = useState('UTC+0');
  const [officialUrl, setOfficialUrl] = useState('');
  const [deadlineNote, setDeadlineNote] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!university.trim() || !programName.trim()) return;
    const id = `prog-${Date.now()}`;
    const iso = deadlineDate ? `${deadlineDate}T${deadlineTime || '23:59'}:00` : '';
    const newProgram: ApplicationProgram = {
      id,
      university: university.trim(),
      programName: programName.trim(),
      programNameZh: programNameZh.trim() || programName.trim(),
      country: country.trim(),
      degree,
      intake,
      round: round.trim() || 'Regular',
      deadlineIso: iso,
      timezone: timezone.trim() || '当地时间',
      deadlineNote: deadlineNote.trim() || '请以官网最新公布时间为准',
      officialUrl: officialUrl.trim(),
      sourceSite: '手动录入',
      submitted: false,
      checklist: [
        {
          id: `${id}-ps`,
          title: 'Personal Statement / SoP',
          type: 'ps',
          required: true,
          status: 'todo',
          dueDate: deadlineDate,
          note: '核对学校与项目全称、课程与日期一致性。',
          subChecks: [
            { id: `${id}-sc1`, label: '院校与项目全称无模板残留', checked: false },
            { id: `${id}-sc2`, label: '实习与科研日期与 CV 一致', checked: false },
          ],
        },
        {
          id: `${id}-cv`,
          title: 'Curriculum Vitae (CV)',
          type: 'cv',
          required: true,
          status: 'todo',
          dueDate: deadlineDate,
          note: '',
          subChecks: [],
        },
        {
          id: `${id}-tr`,
          title: '官方中英文成绩单',
          type: 'transcript',
          required: true,
          status: 'todo',
          dueDate: deadlineDate,
          note: '',
          subChecks: [],
        },
        {
          id: `${id}-lor`,
          title: '推荐信（2 封）',
          type: 'lor',
          required: true,
          status: 'todo',
          dueDate: deadlineDate,
          note: '',
          subChecks: [],
        },
        {
          id: `${id}-lang`,
          title: '语言成绩（TOEFL / IELTS）',
          type: 'other',
          required: true,
          status: 'todo',
          dueDate: deadlineDate,
          note: '',
          subChecks: [],
        },
      ],
    };
    onAdd(newProgram);
    setUniversity('');
    setProgramName('');
    setProgramNameZh('');
    setOfficialUrl('');
    setDeadlineNote('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-program-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden shadow-lg">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="add-program-title" className="text-base font-semibold text-slate-900">
            新增申请项目与截止提醒
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="text-slate-400 hover:text-slate-700 p-1"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1">院校名称 *</label>
              <input
                type="text"
                required
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                placeholder="例如：University of Oxford"
                className="w-full px-3 py-2 border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">项目官方全称 *</label>
              <input
                type="text"
                required
                value={programName}
                onChange={(e) => setProgramName(e.target.value)}
                placeholder="例如：MSc in Advanced Computer Science"
                className="w-full px-3 py-2 border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1">中文名</label>
              <input
                type="text"
                value={programNameZh}
                onChange={(e) => setProgramNameZh(e.target.value)}
                placeholder="可选"
                className="w-full px-3 py-2 border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">国家 / 地区</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">学位层次</label>
              <select
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-md bg-white focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="硕士">硕士</option>
                <option value="博士">博士</option>
                <option value="本科">本科</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1">入学季</label>
              <input
                type="text"
                value={intake}
                onChange={(e) => setIntake(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">申请轮次</label>
              <input
                type="text"
                value={round}
                onChange={(e) => setRound(e.target.value)}
                placeholder="Round 1 / Final"
                className="w-full px-3 py-2 border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">时区标注</label>
              <input
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="GMT / EST / CET"
                className="w-full px-3 py-2 border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1">截止日期</label>
              <input
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-md font-mono focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">截止时刻</label>
              <input
                type="time"
                value={deadlineTime}
                onChange={(e) => setDeadlineTime(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-md font-mono focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">官方申请链接</label>
            <input
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">提醒备注</label>
            <input
              type="text"
              value={deadlineNote}
              onChange={(e) => setDeadlineNote(e.target.value)}
              placeholder="例如：滚动录取，建议提前两周提交"
              className="w-full px-3 py-2 border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors"
            >
              创建并生成倒计时
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
