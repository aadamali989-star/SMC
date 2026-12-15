import React, { useState } from 'react';
import { IdCard, Lock, Megaphone, Printer, Receipt } from 'lucide-react';
import {
  buildGradeDocId,
  computeGradeAverage,
  EXAM_TERMS,
  getGradeLetter,
  getProgramSubjectsByClassId,
  getStudentBalance,
  getSubjectScoresForStudent,
  normalizeGradeRecord,
} from '../data/defaultCampusData';
import type {
  Announcement,
  AttendanceRecord,
  CollegeClass,
  ExamTerm,
  FeeTransaction,
  GradeRecord,
  Student,
} from '../types/smc';
import { Modal } from './Modal';
import { SmcLogoSvg } from './SmcLogoSvg';

interface StudentHomeViewProps {
  student: Student | undefined;
  classes: CollegeClass[];
  grades: GradeRecord[];
  attendance: AttendanceRecord[];
  transactions: FeeTransaction[];
  announcements: Announcement[];
  resultsPublished?: boolean;
  defaultTerm?: ExamTerm;
  collegeName?: string;
  campusLocation?: string;
  onOpenReportCard: (studentId: string, term: ExamTerm) => void;
  onOpenIdCard: (studentId: string) => void;
}

export const StudentHomeView: React.FC<StudentHomeViewProps> = ({
  student,
  classes,
  grades,
  attendance,
  transactions,
  announcements,
  resultsPublished = true,
  defaultTerm = 'Term 1',
  collegeName = 'Skylight Modern College',
  campusLocation = 'Baidoa · Somalia',
  onOpenReportCard,
  onOpenIdCard,
}) => {
  const [selectedTerm, setSelectedTerm] = useState<ExamTerm>(defaultTerm);
  const [receiptTx, setReceiptTx] = useState<FeeTransaction | null>(null);

  if (!student) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
        <h2 className="font-display font-bold text-base text-[#0F2547] mb-1">
          Student Profile Pending Assignment
        </h2>
        <p className="text-xs text-slate-500">
          Ask your Skylight Modern College administrator to link your Google account to your Student ID, or preview Subjects &amp; Timetable from the sidebar.
        </p>
      </div>
    );
  }

  const exactGradeId = buildGradeDocId(student.id, selectedTerm);
  const matchingGrade =
    grades.find((g) => g.id === exactGradeId) ||
    grades.find((g) => g.studentId === student.id && g.term === selectedTerm);
  const hasSavedGradeForTerm = Boolean(matchingGrade);
  const grade = normalizeGradeRecord(
    matchingGrade || {
      id: exactGradeId,
      studentId: student.id,
      studentLinkedUid: student.linkedUid,
      term: selectedTerm,
      ownerId: student.ownerId,
    },
  );
  const subjectRows = getSubjectScoresForStudent(grade, student.classId, classes);
  const avg = computeGradeAverage(grade, student.classId, classes);
  const bal = getStudentBalance(student);
  const className = classes.find((c) => c.id === student.classId)?.name || 'General';
  const programSubjects = getProgramSubjectsByClassId(student.classId, classes);
  const initials = student.name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('');
  const studentTxs = transactions.filter((t) => t.studentId === student.id);

  const studentAtt = attendance.filter((a) => a.studentId === student.id);
  const attPresent = studentAtt.filter((a) => a.status === 'Present').length;
  const attLate = studentAtt.filter((a) => a.status === 'Late').length;
  const attAbsent = studentAtt.filter((a) => a.status === 'Absent').length;
  const attRate =
    studentAtt.length > 0
      ? Math.round(((attPresent + attLate) / studentAtt.length) * 100)
      : 100;

  const studentNotices = announcements.filter(
    (a) => a.audience === 'All' || a.audience === 'Students',
  );

  return (
    <div className="space-y-6">
      <div className="bg-[#0F2547] rounded-2xl p-5 text-white flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#F97316]">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-xl bg-[#F97316] text-white font-display font-extrabold text-xl flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div>
            <span className="text-xs font-mono text-[#F97316] font-bold">{student.id}</span>
            <h2 className="font-display text-xl font-bold">{student.name}</h2>
            <p className="text-xs text-white/75">
              {className} · {student.shift || 'Morning'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenIdCard(student.id)}
            className="px-3.5 py-2.5 rounded-xl bg-[#173463] hover:bg-[#1E427A] text-white font-bold text-xs flex items-center gap-1.5 whitespace-nowrap"
          >
            <IdCard className="w-4 h-4 text-[#F97316]" />
            <span>ID Card</span>
          </button>
          {resultsPublished && (
            <button
              type="button"
              onClick={() => onOpenReportCard(student.id, selectedTerm)}
              className="px-3.5 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-bold text-xs flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>Report Card</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
          <span className="text-xs text-slate-500 block mb-1">Average</span>
          <span className="font-display text-2xl font-extrabold text-[#0F2547] tabular-nums">
            {resultsPublished ? `${avg}%` : '—'}
          </span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
          <span className="text-xs text-slate-500 block mb-1">Grade</span>
          <span className="font-display text-2xl font-extrabold text-[#F97316]">
            {resultsPublished ? getGradeLetter(avg) : 'Pending'}
          </span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
          <span className="text-xs text-slate-500 block mb-1">Attendance</span>
          <span className="font-display text-2xl font-extrabold text-[#0F2547] tabular-nums">
            {attRate}%
          </span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
          <span className="text-xs text-slate-500 block mb-1">Balance</span>
          <span className="font-display text-2xl font-extrabold text-[#F97316] tabular-nums">
            ${bal}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display font-bold text-sm text-[#0F2547]">
              Exam Results
            </h3>
            <p className="text-xs text-slate-500">
              {className} · {hasSavedGradeForTerm ? selectedTerm : 'Not entered'}
            </p>
          </div>
          <select
            value={selectedTerm}
            onChange={(e) => setSelectedTerm(e.target.value as ExamTerm)}
            aria-label="Select exam term"
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-[#F97316] bg-[#FFF7ED] focus:outline-none focus:border-[#F97316]"
          >
            {EXAM_TERMS.map((termOpt) => (
              <option key={termOpt} value={termOpt}>
                {termOpt}
              </option>
            ))}
          </select>
        </div>

        {resultsPublished ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {subjectRows.map((row) => (
              <div key={row.key} className="p-3.5 rounded-xl bg-[#F4F7FB] border border-slate-200/70">
                <span className="text-xs font-semibold text-slate-600 block truncate" title={row.label}>
                  {row.label}
                </span>
                <div className="mt-1.5 flex items-baseline justify-between">
                  <span className="font-display font-extrabold text-xl text-[#0F2547] tabular-nums">
                    {hasSavedGradeForTerm ? row.score : '—'}
                  </span>
                  {hasSavedGradeForTerm && (
                    <span className="text-xs font-bold text-[#F97316]">
                      {getGradeLetter(row.score)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-[#F4F7FB] border border-slate-200 text-xs font-semibold text-[#0F2547] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#F97316] shrink-0" />
            <span>Results pending Admin release.</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="font-display font-bold text-sm text-[#0F2547] mb-3">
            Enrolled Program Modules ({className})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {programSubjects.map((sub) => (
              <div key={sub} className="px-3 py-2 rounded-xl bg-[#F4F7FB] font-semibold text-[#0A1931]">
                {sub}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-sm text-[#0F2547]">
              My Attendance History
            </h3>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {attPresent} Present · {attLate} Late · {attAbsent} Absent
            </span>
          </div>
          {studentAtt.length === 0 ? (
            <p className="text-xs text-slate-400">No attendance logs recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto">
              {studentAtt.slice(0, 8).map((rec) => (
                <div key={rec.id} className="py-2 flex items-center justify-between text-xs">
                  <span className="tabular-nums font-medium text-[#0A1931]">{rec.date}</span>
                  <span
                    className={`font-bold ${
                      rec.status === 'Absent'
                        ? 'text-red-600'
                        : rec.status === 'Late'
                          ? 'text-[#F97316]'
                          : 'text-emerald-700'
                    }`}
                  >
                    {rec.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {studentNotices.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Megaphone className="w-4 h-4 text-[#F97316]" />
            <h3 className="font-display font-bold text-sm text-[#0F2547]">
              Campus Notice Board
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {studentNotices.slice(0, 4).map((ann) => (
              <div key={ann.id} className="p-3.5 rounded-xl bg-[#F4F7FB] border border-slate-200/80 text-xs">
                <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                  <strong className="text-[#0F2547]">{ann.title}</strong>
                  <span className="tabular-nums">{ann.date}</span>
                </div>
                <p className="text-slate-600 leading-relaxed">{ann.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <h3 className="font-display font-bold text-sm text-[#0F2547] mb-3">
          Payment History
        </h3>
        {studentTxs.length === 0 ? (
          <p className="text-xs text-slate-400">No payments recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {studentTxs.map((tx) => (
              <div
                key={tx.id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono font-bold text-[#0F2547] mr-2">
                    {tx.id}
                  </span>
                  <span className="text-slate-500">
                    {tx.method} · {tx.date}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <strong className="text-[#F97316] tabular-nums">${tx.amount}</strong>
                  <button
                    type="button"
                    onClick={() => setReceiptTx(tx)}
                    className="px-2.5 py-1 rounded-lg bg-[#0F2547] hover:bg-[#173463] text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Receipt className="w-3 h-3 text-[#F97316]" />
                    <span>Receipt</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(receiptTx)}
        title="Official Payment Receipt"
        maxWidthClass="max-w-md"
        onClose={() => setReceiptTx(null)}
      >
        {receiptTx && (
          <div>
            <div id="printableArea" className="border-2 border-[#0F2547] rounded-2xl p-5 bg-white">
              <div className="flex items-center justify-between border-b-2 border-[#F97316] pb-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 shrink-0 rounded-full overflow-hidden bg-white">
                    <SmcLogoSvg />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-sm text-[#0F2547] uppercase">
                      {collegeName}
                    </h3>
                    <p className="text-[11px] font-bold text-[#F97316] uppercase">
                      {campusLocation}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-[#0F2547] text-white">
                  {receiptTx.id}
                </span>
              </div>

              <div className="space-y-2 text-xs mb-2">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Student</span>
                  <strong className="text-[#0A1931]">{student.name}</strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Method</span>
                  <strong className="text-[#0A1931]">{receiptTx.method}</strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Date</span>
                  <strong className="tabular-nums text-[#0A1931]">{receiptTx.date}</strong>
                </div>
                <div className="flex justify-between p-3 rounded-xl bg-[#FFF7ED] text-[#EA580C] font-display font-extrabold text-base">
                  <span>PAID</span>
                  <span className="tabular-nums">${receiptTx.amount}</span>
                </div>
                <div className="flex justify-between pt-1 text-slate-600">
                  <span>Remaining Balance</span>
                  <strong className="tabular-nums text-[#0F2547]">${bal}</strong>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-4 no-print">
              <button
                type="button"
                onClick={() => setReceiptTx(null)}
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
          </div>
        )}
      </Modal>
    </div>
  );
};
