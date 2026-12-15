import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  ACADEMIC_DAYS,
  ALL_CATALOG_SUBJECT_NAMES,
  getProgramSubjectsByClassId,
} from '../data/defaultCampusData';
import type {
  AcademicDay,
  CollegeClass,
  FacultyMember,
  PortalRole,
  TimetableSlot,
} from '../types/smc';
import { ConfirmModal } from './ConfirmModal';
import { Modal } from './Modal';

interface TimetableViewProps {
  timetable: TimetableSlot[];
  classes: CollegeClass[];
  faculty: FacultyMember[];
  role: PortalRole;
  studentClassId?: string;
  activeTeacher?: FacultyMember;
  onAddSlot: (slot: Omit<TimetableSlot, 'id' | 'ownerId'>) => Promise<void>;
  onDeleteSlot: (id: string) => Promise<void>;
}

export const TimetableView: React.FC<TimetableViewProps> = ({
  timetable,
  classes,
  faculty,
  role,
  studentClassId,
  activeTeacher,
  onAddSlot,
  onDeleteSlot,
}) => {
  const [selectedClass, setSelectedClass] = useState(
    role === 'student' && studentClassId
      ? studentClassId
      : classes[0]?.id || 'CLS-01',
  );
  const [teacherScope, setTeacherScope] = useState<'mine' | 'all'>(
    role === 'teacher' ? 'mine' : 'all',
  );
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TimetableSlot | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (classes.length > 0 && !classes.some((c) => c.id === selectedClass)) {
      setSelectedClass(classes[0].id);
    }
  }, [classes, selectedClass]);

  const activeClassId =
    role === 'student' && studentClassId ? studentClassId : selectedClass;
  const activeClassObj = classes.find((c) => c.id === activeClassId);
  const canEdit = role === 'admin';
  const isMyScheduleMode = role === 'teacher' && Boolean(activeTeacher) && teacherScope === 'mine';

  const displayedSlots = isMyScheduleMode && activeTeacher
    ? timetable.filter(
        (t) => t.teacher.trim().toLowerCase() === activeTeacher.name.trim().toLowerCase(),
      )
    : timetable.filter((t) => t.classId === activeClassId);

  const classNameById = (cid: string) =>
    classes.find((c) => c.id === cid)?.name || cid;

  const programSubjects = getProgramSubjectsByClassId(activeClassId, classes);
  const suggestedSubjects = Array.from(
    new Set([...programSubjects, ...ALL_CATALOG_SUBJECT_NAMES]),
  );

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setSaving(true);
    try {
      await onAddSlot({
        classId: activeClassId,
        day: fd.get('day') as AcademicDay,
        time: String(fd.get('time') || '').trim(),
        subject: String(fd.get('subject') || '').trim(),
        teacher: String(fd.get('teacher') || '').trim(),
      });
      setAddOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await onDeleteSlot(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {role === 'teacher' && activeTeacher && (
              <div className="inline-flex rounded-xl bg-[#F4F7FB] p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setTeacherScope('mine')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    teacherScope === 'mine' ? 'bg-[#0F2547] text-white' : 'text-slate-600'
                  }`}
                >
                  My Schedule
                </button>
                <button
                  type="button"
                  onClick={() => setTeacherScope('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    teacherScope === 'all' ? 'bg-[#0F2547] text-white' : 'text-slate-600'
                  }`}
                >
                  All
                </button>
              </div>
            )}

            {!isMyScheduleMode && (
              <select
                value={activeClassId}
                disabled={role === 'student'}
                onChange={(e) => setSelectedClass(e.target.value)}
                aria-label="Select class timetable"
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold text-[#0F2547] bg-[#F4F7FB] disabled:opacity-80 focus:outline-none focus:border-[#F97316]"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            <span className="text-xs text-slate-500 whitespace-nowrap">
              Sat – Thu
              {!isMyScheduleMode && activeClassObj
                ? ` · ${activeClassObj.room} · ${activeClassObj.shift || 'Morning'}`
                : ''}
            </span>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Slot</span>
            </button>
          )}
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
          {isMyScheduleMode && activeTeacher ? (
            <>
              <span className="font-bold text-[#0F2547]">Lecturer:</span>
              <span className="text-slate-600">
                {activeTeacher.name} ({displayedSlots.length} weekly sessions across classes)
              </span>
            </>
          ) : (
            <>
              <span className="font-bold text-[#0F2547]">Program Subjects:</span>
              <span className="text-slate-600">{programSubjects.join(' · ')}</span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {ACADEMIC_DAYS.map((day) => {
          const daySlots = displayedSlots.filter((s) => s.day === day);
          return (
            <div
              key={day}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-[#0F2547] text-white flex justify-between items-center">
                <span className="font-display font-bold text-xs tracking-wide">
                  {day}
                </span>
                <span className="text-xs text-[#F97316] font-bold tabular-nums">
                  {daySlots.length}
                </span>
              </div>
              <div className="p-3.5 space-y-2.5 min-h-[120px]">
                {daySlots.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    No sessions scheduled
                  </p>
                ) : (
                  daySlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="p-3 rounded-xl bg-[#F4F7FB] border border-slate-200/80 flex justify-between items-start gap-2"
                    >
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-[#F97316] tabular-nums block">
                          {slot.time}
                        </span>
                        <p className="font-bold text-sm text-[#0A1931] truncate">
                          {slot.subject}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {isMyScheduleMode ? classNameById(slot.classId) : slot.teacher}
                        </p>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(slot)}
                          aria-label={`Remove ${slot.subject} slot`}
                          className="p-1 text-slate-400 hover:text-[#F97316] transition-colors shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={addOpen}
        title="Add Schedule Slot"
        maxWidthClass="max-w-md"
        onClose={() => setAddOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Day</label>
              <select
                name="day"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {ACADEMIC_DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Time</label>
              <input
                type="text"
                name="time"
                defaultValue="10:00 - 11:30"
                required
                minLength={3}
                maxLength={40}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Subject</label>
              <input
                type="text"
                name="subject"
                list="smc-subject-options"
                placeholder={programSubjects[0] || 'Biology'}
                required
                minLength={2}
                maxLength={80}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <datalist id="smc-subject-options">
                {suggestedSubjects.map((sub) => (
                  <option key={sub} value={sub} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Teacher</label>
              {faculty.length > 0 ? (
                <select
                  name="teacher"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {faculty.map((f) => (
                    <option key={f.id} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  name="teacher"
                  placeholder="Lecturer Name"
                  required
                  minLength={2}
                  maxLength={100}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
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
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove Schedule Slot?"
        message={
          deleteTarget
            ? `Remove ${deleteTarget.subject} (${deleteTarget.day} · ${deleteTarget.time}) from this class timetable?`
            : ''
        }
        confirmLabel="Remove"
        busy={saving}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
