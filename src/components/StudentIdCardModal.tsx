import React from 'react';
import { Printer } from 'lucide-react';
import type { CollegeClass, Student } from '../types/smc';
import { Modal } from './Modal';
import { SmcLogoSvg } from './SmcLogoSvg';

interface StudentIdCardModalProps {
  student: Student | null;
  classes: CollegeClass[];
  onClose: () => void;
}

export const StudentIdCardModal: React.FC<StudentIdCardModalProps> = ({
  student,
  classes,
  onClose,
}) => {
  if (!student) return null;

  const cls = classes.find((c) => c.id === student.classId);
  const initials = student.name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <Modal open={Boolean(student)} title="Student ID Card" maxWidthClass="max-w-md" onClose={onClose}>
      <div id="printableArea" className="rounded-2xl overflow-hidden border-2 border-[#0F2547] bg-white shadow-sm">
        <div className="bg-[#0F2547] px-5 py-3.5 text-white flex items-center justify-between border-b-4 border-[#F97316]">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full overflow-hidden bg-white shrink-0">
              <SmcLogoSvg />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-sm tracking-wide leading-tight">
                SKYLIGHT MODERN COLLEGE
              </h3>
              <p className="text-[11px] font-bold text-[#F97316]">
                STUDENT IDENTITY CARD · BAIDOA
              </p>
            </div>
          </div>
          <span className="font-mono text-xs font-bold text-white/90 tabular-nums">
            2026
          </span>
        </div>

        <div className="p-5 flex items-center gap-4">
          <div className="w-20 h-24 rounded-xl bg-[#0F2547] text-white flex flex-col items-center justify-center shrink-0 border-2 border-[#F97316]">
            <span className="font-display font-extrabold text-2xl">{initials}</span>
            <span className="text-[10px] font-mono text-[#F97316] mt-1">{student.id}</span>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5 text-xs">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                Full Name
              </span>
              <strong className="font-display text-sm text-[#0A1931] block truncate">
                {student.name}
              </strong>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                  Program
                </span>
                <strong className="text-[#0F2547] block truncate">
                  {cls?.name || 'General'}
                </strong>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                  Shift
                </span>
                <strong className="text-[#F97316] block truncate">
                  {student.shift || cls?.shift || 'Morning'}
                </strong>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                  Campus Room
                </span>
                <strong className="text-[#0A1931] block truncate">
                  {cls?.room || 'Main Campus'}
                </strong>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                  Contact
                </span>
                <strong className="text-[#0A1931] tabular-nums block truncate">
                  {student.phone}
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-2.5 bg-[#F4F7FB] border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
          <span>Guardian: <strong className="text-[#0F2547]">{student.guardian}</strong></span>
          <span className="font-mono font-bold text-[#0F2547]">VALID 2026</span>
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
