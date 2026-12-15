import React, { useState } from 'react';
import { Download, Lock, Pencil, Printer, Search } from 'lucide-react';
import {
  buildGradeDocId,
  computeGradeAverage,
  EXAM_TERMS,
  getGradeLetter,
  getProgramSubjectsByClassId,
  getSubjectScoresForStudent,
  getTeacherAssignedSubjects,
  getTodayISO,
  isSubjectTaughtByTeacher,
  normalizeGradeRecord,
} from '../data/defaultCampusData';
import type {
  CollegeClass,
  ExamTerm,
  FacultyMember,
  GradeRecord,
  PortalRole,
  Student,
  TimetableSlot,
} from '../types/smc';
import { Modal } from './Modal';
import { SmcLogoSvg } from './SmcLogoSvg';

interface ReportCardModalProps {
  student: Student | null;
  grade: GradeRecord | null;
  classNameLabel: string;
  classes: CollegeClass[];
  rankLabel?: string;
  termLabel?: ExamTerm;
  collegeName?: string;
  campusLocation?: string;
  onClose: () => void;
}

export const ReportCardModal: React.FC<ReportCardModalProps> = ({
  student,
  grade,
  classNameLabel,
  classes,
  rankLabel,
  termLabel = 'Term 1',
  collegeName = 'Skylight Modern College',
  campusLocation = 'Baidoa · Somalia',
  onClose,
}) => {
  if (!student) return null;

  const g = normalizeGradeRecord(
    grade || {
      studentId: student.id,
      studentLinkedUid: student.linkedUid,
      term: termLabel,
      ownerId: student.ownerId,
    },
  );
  const subjectRows = getSubjectScoresForStudent(g, student.classId, classes);
  const avg = computeGradeAverage(g, student.classId, classes);

  return (
    <Modal open={Boolean(student)} title="Official Report Card" maxWidthClass="max-w-lg" onClose={onClose}>
      <div id="printableArea" className="border-2 border-[#0F2547] rounded-2xl p-5 bg-white">
        <div className="flex items-center justify-between border-b-2 border-[#F97316] pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 shrink-0 rounded-full overflow-hidden bg-white">
              <SmcLogoSvg />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-base text-[#0F2547] uppercase">
                {collegeName}
              </h2>
              <p className="text-xs font-bold text-[#F97316] uppercase">{campusLocation}</p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-lg bg-[#0F2547] text-white text-xs font-bold tabular-nums">
            {g.term} · 2026
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 bg-[#F4F7FB] p-3.5 rounded-xl text-xs mb-4">
          <div>
            <span className="text-slate-500">Name:</span>{' '}
            <strong className="text-[#0A1931]">{student.name}</strong>
          </div>
          <div>
            <span className="text-slate-500">ID:</span>{' '}
            <strong className="font-mono text-[#0F2547]">{student.id}</strong>
          </div>
          <div>
            <span className="text-slate-500">Program:</span>{' '}
            <strong className="text-[#0A1931]">{classNameLabel}</strong>
          </div>
          <div>
            <span className="text-slate-500">Issued:</span>{' '}
            <strong className="tabular-nums text-[#0A1931]">{getTodayISO()}</strong>
          </div>
          {rankLabel && (
            <div className="col-span-2">
              <span className="text-slate-500">Class Rank:</span>{' '}
              <strong className="text-[#F97316]">{rankLabel}</strong>
            </div>
          )}
        </div>

        <table className="w-full text-left border-collapse border border-slate-200 text-xs mb-6">
          <thead>
            <tr className="bg-[#0F2547] text-white">
              <th className="py-2 px-3">Subject / Module</th>
              <th className="py-2 px-3 text-center">Score</th>
              <th className="py-2 px-3 text-center">Grade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {subjectRows.map((row) => (
              <tr key={row.key}>
                <td className="py-2 px-3 font-semibold">{row.label}</td>
                <td className="py-2 px-3 text-center font-bold tabular-nums">{row.score}</td>
                <td className="py-2 px-3 text-center font-bold text-[#F97316]">
                  {getGradeLetter(row.score)}
                </td>
              </tr>
            ))}
            <tr className="bg-[#FFF7ED] font-extrabold text-[#0A1931]">
              <td className="py-2.5 px-3">AVERAGE</td>
              <td className="py-2.5 px-3 text-center tabular-nums">{avg}%</td>
              <td className="py-2.5 px-3 text-center text-[#F97316]">
                {getGradeLetter(avg)}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="flex justify-between text-xs pt-6 text-center text-[#0F2547]">
          <div>
            <div className="border-b border-[#0F2547] w-32 mb-1" />
            <strong>Registrar</strong>
          </div>
          <div>
            <div className="border-b border-[#0F2547] w-32 mb-1" />
            <strong>Principal</strong>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-4 no-print">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
        >
          Close
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print</span>
        </button>
      </div>
    </Modal>
  );
};

export interface ExamScoresPayload {
  term: ExamTerm;
  s1: number;
  s2: number;
  s3: number;
  s4: number;
}

interface ExamsViewProps {
  students: Student[];
  classes: CollegeClass[];
  grades: GradeRecord[];
  timetable: TimetableSlot[];
  role: PortalRole;
  activeTeacher?: FacultyMember;
  gradingOpen?: boolean;
  canEditSubjects?: boolean;
  defaultTerm?: ExamTerm;
  onSaveGrades: (
    studentId: string,
    studentLinkedUid: string,
    scores: ExamScoresPayload,
  ) => Promise<void>;
  onOpenReportCard: (studentId: string, term: ExamTerm) => void;
  onOpenMySubjects?: () => void;
  onToast: (message: string) => void;
}

export const ExamsView: React.FC<ExamsViewProps> = ({
  students,
  classes,
  grades,
  timetable,
  role,
  activeTeacher,
  gradingOpen = true,
  canEditSubjects = true,
  defaultTerm = 'Term 1',
  onSaveGrades,
  onOpenReportCard,
  onOpenMySubjects,
  onToast,
}) => {
  const [classFilter, setClassFilter] = useState('ALL');
  const [term, setTerm] = useState<ExamTerm>(defaultTerm);
  const [query, setQuery] = useState('');
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);

  const isAdmin = role === 'admin';
  const assignedSubjects = getTeacherAssignedSubjects(activeTeacher, timetable);

  const canGradeSubject = (classId: string, subjectLabel: string) =>
    isAdmin || (gradingOpen && isSubjectTaughtByTeacher(activeTeacher, classId, subjectLabel, timetable));

  const getGradeForStudent = (studentId: string): GradeRecord => {
    const exactId = buildGradeDocId(studentId, term);
    const existing =
      grades.find((g) => g.id === exactId) ||
      (term === 'Term 1' ? grades.find((g) => g.studentId === studentId && g.term === 'Term 1') : undefined);
    return normalizeGradeRecord(
      existing || {
        id: exactId,
        studentId,
        studentLinkedUid: '',
        term,
        ownerId: '',
      },
    );
  };

  const getClassName = (classId: string) =>
    classes.find((c) => c.id === classId)?.name || 'General';

  const rankMap = new Map<string, string>();
  for (const cls of classes) {
    const clsStudents = students.filter((s) => s.classId === cls.id);
    const ranked = clsStudents
      .map((s) => ({
        id: s.id,
        avg: computeGradeAverage(getGradeForStudent(s.id), cls.id, classes),
      }))
      .sort((a, b) => b.avg - a.avg);
    ranked.forEach((entry, index) => {
      rankMap.set(entry.id, `#${index + 1} of ${ranked.length}`);
    });
  }

  const filteredStudents = students.filter((st) => {
    const matchesClass = classFilter === 'ALL' || st.classId === classFilter;
    const matchesQuery =
      st.name.toLowerCase().includes(query.toLowerCase()) ||
      st.id.toLowerCase().includes(query.toLowerCase());
    return matchesClass && matchesQuery;
  });

  const activeHeaders =
    classFilter !== 'ALL'
      ? getProgramSubjectsByClassId(classFilter, classes)
      : ['Module 1', 'Module 2', 'Module 3', 'Module 4'];

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingStudent) return;
    const fd = new FormData(e.currentTarget);
    setSaving(true);
    try {
      await onSaveGrades(editingStudent.id, editingStudent.linkedUid, {
        term,
        s1: Number(fd.get('s1') ?? 0),
        s2: Number(fd.get('s2') ?? 0),
        s3: Number(fd.get('s3') ?? 0),
        s4: Number(fd.get('s4') ?? 0),
      });
      setEditingStudent(null);
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const headers = ['ID', 'Name', 'Program', 'Term', 'S1', 'S2', 'S3', 'S4', 'Average%', 'Grade', 'Rank'];
    const rows = filteredStudents.map((st) => {
      const g = getGradeForStudent(st.id);
      const avg = computeGradeAverage(g, st.classId, classes);
      return [
        st.id,
        `"${st.name.replace(/"/g, '""')}"`,
        `"${getClassName(st.classId).replace(/"/g, '""')}"`,
        term,
        g.s1,
        g.s2,
        g.s3,
        g.s4,
        avg,
        getGradeLetter(avg),
        `"${rankMap.get(st.id) || ''}"`,
      ];
    });
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `SMC_Grades_${term.replace(/\s+/g, '_')}_${getTodayISO()}.csv`;
    a.click();
    onToast('Exam grades exported to CSV');
  };

  return (
    <div className="space-y-4">
      {!isAdmin && activeTeacher && (
        <div className="bg-[#0F2547] text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#F97316]">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#F97316]">
              {activeTeacher.id} · {activeTeacher.name}
            </p>
            <p className="text-xs text-white/85 mt-0.5">
              Editable Subjects:{' '}
              <strong className="text-white">
                {assignedSubjects.length > 0
                  ? assignedSubjects.join(' · ')
                  : 'No assigned subjects yet'}
              </strong>
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[11px] font-semibold text-white/75 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#F97316]" />
              <span>
                {!gradingOpen ? 'Grading locked' : 'Other subjects locked'}
              </span>
            </span>
            {canEditSubjects && onOpenMySubjects && (
              <button
                type="button"
                onClick={onOpenMySubjects}
                className="px-3 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Subjects</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search student..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#F97316]"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter exams by program"
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0F2547] bg-[#F4F7FB] focus:outline-none focus:border-[#F97316]"
          >
            <option value="ALL">All Programs</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={term}
            onChange={(e) => setTerm(e.target.value as ExamTerm)}
            aria-label="Select exam term"
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#F97316] bg-[#FFF7ED] focus:outline-none focus:border-[#F97316]"
          >
            {EXAM_TERMS.map((tOpt) => (
              <option key={tOpt} value={tOpt}>
                {tOpt}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#0F2547] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#F97316]" />
          <span>CSV</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">Student</th>
              {activeHeaders.map((label, idx) => (
                <th key={idx} className="py-3 px-2.5 text-center whitespace-nowrap">
                  {label}
                </th>
              ))}
              <th className="py-3 px-3 text-center whitespace-nowrap">Average</th>
              <th className="py-3 px-3 text-center whitespace-nowrap">Rank</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={activeHeaders.length + 4} className="py-10 text-center text-xs text-slate-400">
                  No students match the current filter
                </td>
              </tr>
            ) : (
              filteredStudents.map((st) => {
                const g = getGradeForStudent(st.id);
                const subjectScores = getSubjectScoresForStudent(g, st.classId, classes);
                const avg = computeGradeAverage(g, st.classId, classes);
                const rank = rankMap.get(st.id) || '—';
                const hasAnyEditable = subjectScores.some((entry) =>
                  canGradeSubject(st.classId, entry.label),
                );

                return (
                  <tr key={st.id} className="hover:bg-[#F4F7FB]/60 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#0A1931] whitespace-nowrap">{st.name}</p>
                      <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                        {st.id} · {getClassName(st.classId)}
                      </span>
                    </td>
                    {activeHeaders.map((_, idx) => {
                      const entry = subjectScores[idx];
                      const editable = entry ? canGradeSubject(st.classId, entry.label) : false;
                      return (
                        <td key={idx} className="py-3 px-2.5 text-center font-semibold tabular-nums">
                          {entry ? (
                            <span
                              title={
                                editable
                                  ? `${entry.label} (Editable)`
                                  : `${entry.label} (Locked — taught by another teacher)`
                              }
                              className={editable ? 'text-[#0A1931]' : 'text-slate-400'}
                            >
                              {entry.score}
                              {!isAdmin && !editable && (
                                <Lock className="w-3 h-3 inline ml-1 text-slate-300" />
                              )}
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span className="font-bold text-xs text-[#EA580C] tabular-nums">
                        {avg}% · {getGradeLetter(avg)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center text-xs font-bold text-[#0F2547] whitespace-nowrap tabular-nums">
                      {rank}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!hasAnyEditable}
                          title={
                            hasAnyEditable
                              ? 'Enter marks for your subject'
                              : 'You do not teach a subject in this class'
                          }
                          onClick={() => setEditingStudent(st)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-bold text-[#0F2547] whitespace-nowrap inline-flex items-center gap-1"
                        >
                          {!hasAnyEditable && <Lock className="w-3 h-3" />}
                          <span>Marks</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenReportCard(st.id, term)}
                          className="px-3 py-1.5 rounded-xl bg-[#0F2547] hover:bg-[#173463] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#F97316]" />
                          <span>Card</span>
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

      <Modal
        open={Boolean(editingStudent)}
        title={editingStudent ? `${term} Marks — ${editingStudent.name}` : 'Edit Marks'}
        maxWidthClass="max-w-md"
        onClose={() => setEditingStudent(null)}
      >
        {editingStudent && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {(() => {
              const g = getGradeForStudent(editingStudent.id);
              const items = getSubjectScoresForStudent(g, editingStudent.classId, classes);
              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {items.map((item) => {
                    const editable = canGradeSubject(editingStudent.classId, item.label);
                    return (
                      <div key={item.key}>
                        <label className="flex items-center justify-between text-xs font-bold text-[#0F2547] mb-1">
                          <span>{item.label}</span>
                          {!editable && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                              <Lock className="w-3 h-3" />
                              Locked
                            </span>
                          )}
                        </label>
                        {editable ? (
                          <input
                            type="number"
                            name={item.key}
                            defaultValue={item.score}
                            min={0}
                            max={100}
                            required
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#F97316]"
                          />
                        ) : (
                          <>
                            <input
                              type="number"
                              value={item.score}
                              disabled
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-400 text-sm tabular-nums cursor-not-allowed"
                            />
                            <input type="hidden" name={item.key} value={item.score} />
                          </>
                        )}
                      </div>
                    );
                  })}
                  {items.length < 4 && (
                    <input type="hidden" name="s4" value={0} />
                  )}
                </div>
              );
            })()}
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold"
              >
                {saving ? '...' : 'Save'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
