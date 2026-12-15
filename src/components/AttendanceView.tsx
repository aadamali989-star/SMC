import React, { useEffect, useState } from 'react';
import { CalendarRange, ClipboardCheck, Download, Lock, Search } from 'lucide-react';
import { getTodayISO } from '../data/defaultCampusData';
import type { AttendanceRecord, AttendanceStatus, CollegeClass, Student } from '../types/smc';

interface AttendanceViewProps {
  classes: CollegeClass[];
  students: Student[];
  attendance: AttendanceRecord[];
  canEditAttendance?: boolean;
  onSaveRoll: (
    date: string,
    classId: string,
    entries: { studentId: string; studentLinkedUid: string; status: AttendanceStatus }[],
  ) => Promise<void>;
  onToast: (message: string) => void;
}

const STATUS_OPTIONS: AttendanceStatus[] = ['Present', 'Late', 'Absent'];

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  classes,
  students,
  attendance,
  canEditAttendance = true,
  onSaveRoll,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'daily' | 'monthly'>('daily');
  const [selectedClass, setSelectedClass] = useState(classes[0]?.id || 'CLS-01');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedMonth, setSelectedMonth] = useState(getTodayISO().slice(0, 7));
  const [query, setQuery] = useState('');
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (classes.length > 0 && !classes.some((c) => c.id === selectedClass)) {
      setSelectedClass(classes[0].id);
    }
  }, [classes, selectedClass]);

  const classStudents = students.filter((s) => s.classId === selectedClass);
  const visibleStudents = classStudents.filter((st) => {
    const q = query.trim().toLowerCase();
    return !q || st.name.toLowerCase().includes(q) || st.id.toLowerCase().includes(q);
  });

  const rollCounts = classStudents.reduce(
    (acc, st) => {
      const status = draftStatuses[st.id] || 'Present';
      acc[status] += 1;
      return acc;
    },
    { Present: 0, Late: 0, Absent: 0 } as Record<AttendanceStatus, number>,
  );

  useEffect(() => {
    const next: Record<string, AttendanceStatus> = {};
    for (const st of classStudents) {
      const existing = attendance.find(
        (a) => a.date === selectedDate && a.classId === selectedClass && a.studentId === st.id,
      );
      next[st.id] = existing ? existing.status : 'Present';
    }
    setDraftStatuses(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClass, selectedDate, attendance, students]);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setDraftStatuses((prev) => ({ ...prev, [studentId]: status }));
  };

  const markAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    for (const st of classStudents) {
      next[st.id] = 'Present';
    }
    setDraftStatuses(next);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveRoll(
        selectedDate,
        selectedClass,
        classStudents.map((st) => ({
          studentId: st.id,
          studentLinkedUid: st.linkedUid,
          status: draftStatuses[st.id] || 'Present',
        })),
      );
    } finally {
      setSaving(false);
    }
  };

  const monthlySummary = classStudents.map((st) => {
    const records = attendance.filter(
      (a) =>
        a.studentId === st.id &&
        a.classId === selectedClass &&
        a.date.startsWith(selectedMonth),
    );
    const present = records.filter((r) => r.status === 'Present').length;
    const late = records.filter((r) => r.status === 'Late').length;
    const absent = records.filter((r) => r.status === 'Absent').length;
    const total = records.length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 100;
    const alert = absent >= 3 || (total > 0 && rate < 75);
    return { student: st, present, late, absent, total, rate, alert };
  });

  const exportMonthlyCsv = () => {
    const headers = ['ID', 'Student', 'Month', 'Present', 'Late', 'Absent', 'Rate%'];
    const rows = monthlySummary.map((row) => [
      row.student.id,
      `"${row.student.name.replace(/"/g, '""')}"`,
      selectedMonth,
      row.present,
      row.late,
      row.absent,
      row.rate,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `SMC_Attendance_${selectedClass}_${selectedMonth}.csv`;
    a.click();
    onToast('Monthly attendance report exported');
  };

  return (
    <div className="space-y-5">
      {!canEditAttendance && (
        <div className="bg-[#0F2547] text-white rounded-2xl px-4 py-3 flex items-center gap-2 text-xs font-semibold border-b-2 border-[#F97316]">
          <Lock className="w-4 h-4 text-[#F97316] shrink-0" />
          <span>Locked by Admin (View Only)</span>
        </div>
      )}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-[#F4F7FB] p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setSubTab('daily')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                subTab === 'daily' ? 'bg-[#0F2547] text-white' : 'text-slate-600'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Daily</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('monthly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                subTab === 'monthly' ? 'bg-[#0F2547] text-white' : 'text-slate-600'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Monthly</span>
            </button>
          </div>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            aria-label="Select class for attendance"
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold text-[#0F2547] bg-[#F4F7FB] focus:outline-none focus:border-[#F97316]"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {subTab === 'daily' ? (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Select attendance date"
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-[#F4F7FB] text-[#0F2547] tabular-nums focus:outline-none focus:border-[#F97316]"
            />
          ) : (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Select month for attendance summary"
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-[#F4F7FB] text-[#0F2547] tabular-nums focus:outline-none focus:border-[#F97316]"
            />
          )}

          <div className="relative min-w-[160px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search student..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#F97316]"
            />
          </div>
        </div>

        {subTab === 'daily' ? (
          canEditAttendance ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={markAllPresent}
                className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#0F2547] text-xs font-bold transition-colors whitespace-nowrap"
              >
                All Present
              </button>
              <button
                type="button"
                disabled={saving || classStudents.length === 0}
                onClick={handleSave}
                className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-white text-xs font-bold transition-colors whitespace-nowrap"
              >
                {saving ? '...' : 'Save'}
              </button>
            </div>
          ) : (
            <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
              <Lock className="w-3.5 h-3.5 text-[#F97316]" />
              <span>Locked</span>
            </span>
          )
        ) : (
          <button
            type="button"
            onClick={exportMonthlyCsv}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#0F2547] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#F97316]" />
            <span>CSV</span>
          </button>
        )}
      </div>

      {subTab === 'daily' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-2.5 bg-[#F4F7FB] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <span className="text-[#0F2547] tabular-nums">
              {classStudents.length} Enrolled
            </span>
            <div className="flex items-center gap-4 tabular-nums">
              <span className="text-emerald-700">Present: {rollCounts.Present}</span>
              <span className="text-[#F97316]">Late: {rollCounts.Late}</span>
              <span className="text-red-600">Absent: {rollCounts.Absent}</span>
            </div>
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {visibleStudents.length === 0 ? (
                <tr>
                  <td colSpan={2} className="py-10 text-center text-xs text-slate-400">
                    No students match this class or filter
                  </td>
                </tr>
              ) : (
                visibleStudents.map((st) => {
                  const status = draftStatuses[st.id] || 'Present';
                  return (
                    <tr key={st.id} className="hover:bg-[#F4F7FB]/60 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#0A1931]">{st.name}</p>
                        <span className="text-[11px] font-mono text-slate-500">{st.id}</span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex rounded-xl bg-[#F4F7FB] p-1 gap-1 border border-slate-200">
                          {STATUS_OPTIONS.map((opt) => {
                            const active = status === opt;
                            const activeClass =
                              opt === 'Absent'
                                ? 'bg-[#0F2547] text-white'
                                : 'bg-[#F97316] text-white';
                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={!canEditAttendance}
                                onClick={() => setStudentStatus(st.id, opt)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed ${
                                  active ? activeClass : 'text-slate-600 hover:bg-white'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-3 text-center">Present</th>
                <th className="py-3 px-3 text-center">Late</th>
                <th className="py-3 px-3 text-center">Absent</th>
                <th className="py-3 px-3 text-center">Rate</th>
                <th className="py-3 px-4 text-right">Standing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {monthlySummary.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    No students enrolled in this class
                  </td>
                </tr>
              ) : (
                monthlySummary.map((row) => (
                  <tr key={row.student.id} className="hover:bg-[#F4F7FB]/60 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#0A1931] whitespace-nowrap">{row.student.name}</p>
                      <span className="text-[11px] font-mono text-slate-500">{row.student.id}</span>
                    </td>
                    <td className="py-3 px-3 text-center font-semibold text-emerald-700 tabular-nums">
                      {row.present}
                    </td>
                    <td className="py-3 px-3 text-center font-semibold text-[#F97316] tabular-nums">
                      {row.late}
                    </td>
                    <td className="py-3 px-3 text-center font-semibold text-red-600 tabular-nums">
                      {row.absent}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-[#0F2547] tabular-nums">
                      {row.total > 0 ? `${row.rate}%` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-bold whitespace-nowrap">
                      {row.alert ? (
                        <span className="text-red-600">Absence Alert</span>
                      ) : (
                        <span className="text-emerald-700">Good Standing</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
