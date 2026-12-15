import React, { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Globe,
  Laptop,
  Lock,
  Microscope,
  Pencil,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  getNextSequentialId,
  getTeacherAssignedSubjects,
  SHIFT_OPTIONS,
  SUBJECT_PROGRAMS,
} from '../data/defaultCampusData';
import type {
  CollegeClass,
  FacultyMember,
  PortalRole,
  ShiftType,
  Student,
  SubjectProgram,
  TimetableSlot,
} from '../types/smc';
import { ConfirmModal } from './ConfirmModal';
import { Modal } from './Modal';

interface CoursesViewProps {
  classes: CollegeClass[];
  students: Student[];
  role: PortalRole;
  activeTeacher?: FacultyMember;
  timetable?: TimetableSlot[];
  canEditSubjects?: boolean;
  onOpenMySubjects?: () => void;
  onAddClass: (cls: Omit<CollegeClass, 'ownerId'>) => Promise<void>;
  onUpdateClass: (
    id: string,
    updates: Pick<CollegeClass, 'name' | 'room' | 'shift' | 'capacity'>,
  ) => Promise<void>;
  onDeleteClass: (id: string) => Promise<void>;
  onOpenTimetable?: () => void;
  onToast?: (message: string) => void;
}

const PROGRAM_ICONS: Record<string, React.FC<{ className?: string }>> = {
  'PRG-ENG': BookOpen,
  'PRG-HLT': Stethoscope,
  'PRG-CS': Laptop,
  'PRG-SCI': Microscope,
  'PRG-ONL': Globe,
  'PRG-SHT': Wrench,
};

export const CoursesView: React.FC<CoursesViewProps> = ({
  classes,
  students,
  role,
  activeTeacher,
  timetable = [],
  canEditSubjects = true,
  onOpenMySubjects,
  onAddClass,
  onUpdateClass,
  onDeleteClass,
  onOpenTimetable,
  onToast,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | SubjectProgram['category']>('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [editClass, setEditClass] = useState<CollegeClass | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CollegeClass | null>(null);
  const [saving, setSaving] = useState(false);

  const isAdmin = role === 'admin';
  const mySubjects = getTeacherAssignedSubjects(activeTeacher, timetable);

  const filteredPrograms = SUBJECT_PROGRAMS.filter((prog) => {
    const matchesCategory = categoryFilter === 'ALL' || prog.category === categoryFilter;
    const q = query.trim().toLowerCase();
    if (!q) return matchesCategory;
    const matchesText =
      prog.title.toLowerCase().includes(q) ||
      prog.leadInstructor.toLowerCase().includes(q) ||
      prog.subjects.some(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.detail && s.detail.toLowerCase().includes(q)),
      );
    return matchesCategory && matchesText;
  });

  const totalSubjects = SUBJECT_PROGRAMS.reduce((acc, p) => acc + p.subjects.length, 0);

  const handleCreateClass = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const cleanId = String(fd.get('id') || '').trim();
    if (classes.some((c) => c.id.toLowerCase() === cleanId.toLowerCase())) {
      onToast?.(`Class ID "${cleanId}" already exists`);
      return;
    }
    setSaving(true);
    try {
      await onAddClass({
        id: cleanId,
        name: String(fd.get('name') || '').trim(),
        room: String(fd.get('room') || '').trim(),
        shift: (fd.get('shift') as ShiftType) || 'Morning',
        capacity: Number(fd.get('capacity') || 40),
      });
      setAddOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editClass) return;
    const fd = new FormData(e.currentTarget);
    setSaving(true);
    try {
      await onUpdateClass(editClass.id, {
        name: String(fd.get('name') || '').trim(),
        room: String(fd.get('room') || '').trim(),
        shift: (fd.get('shift') as ShiftType) || 'Morning',
        capacity: Number(fd.get('capacity') || 40),
      });
      setEditClass(null);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await onDeleteClass(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const nextClassId = getNextSequentialId(
    classes.map((c) => c.id),
    'CLS-',
    2,
    1,
  );

  return (
    <div className="space-y-6">
      {role === 'teacher' && activeTeacher && (
        <div className="bg-[#0F2547] text-white rounded-2xl p-5 space-y-2.5 border-b-2 border-[#F97316]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#F97316]">
                {activeTeacher.id} · {activeTeacher.name}
              </p>
              <h2 className="font-display font-bold text-base text-white mt-0.5">
                My Teaching Subjects ({mySubjects.length})
              </h2>
            </div>
            {canEditSubjects && onOpenMySubjects ? (
              <button
                type="button"
                onClick={onOpenMySubjects}
                className="px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            ) : (
              <span className="px-3 py-1.5 rounded-xl bg-[#173463] text-white/85 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
                <Lock className="w-3.5 h-3.5 text-[#F97316]" />
                <span>Admin Only</span>
              </span>
            )}
          </div>
          {mySubjects.length === 0 ? (
            <p className="text-xs text-white/75">
              {canEditSubjects ? 'No subjects selected.' : 'Assigned by Admin.'}
            </p>
          ) : (
            <p className="text-xs text-white/90 font-medium leading-relaxed">
              {mySubjects.join(' · ')}
            </p>
          )}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-base text-[#0F2547]">
            Programs &amp; Subjects
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {SUBJECT_PROGRAMS.length} tracks · {totalSubjects} subjects · {classes.length} classes
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search subjects or programs..."
              className="w-full sm:w-56 pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#F97316]"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'ALL' | SubjectProgram['category'])
            }
            aria-label="Filter programs by type"
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0F2547] bg-[#F4F7FB] focus:outline-none focus:border-[#F97316]"
          >
            <option value="ALL">All Programs</option>
            <option value="Campus Program">Campus Programs</option>
            <option value="Online Program">Online Courses</option>
            <option value="Short Course">Short Courses</option>
          </select>
        </div>
      </div>

      {filteredPrograms.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400">
          No academic programs or subjects match your search
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPrograms.map((program) => {
            const Icon = PROGRAM_ICONS[program.id] || BookOpen;
            const linkedClass = classes.find((c) => c.id === program.classId);
            const enrolledCount = students.filter((s) => s.classId === program.classId).length;

            return (
              <div
                key={program.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="px-5 py-4 bg-[#0F2547] text-white flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#F97316] text-white flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-sm truncate">
                          {program.title}
                        </h3>
                        <p className="text-[11px] text-white/70 truncate">
                          {program.category} · {linkedClass?.room || program.roomOrMode}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#F97316] tabular-nums shrink-0">
                      {program.subjects.length} subjects
                    </span>
                  </div>

                  <ul className="divide-y divide-slate-100 px-5 py-2">
                    {program.subjects.map((item) => (
                      <li key={item.name} className="py-2.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-sm text-[#0A1931]">
                            {item.name}
                          </span>
                        </div>
                        {item.detail && (
                          <p className="text-xs text-slate-500 mt-0.5">{item.detail}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="px-5 py-3 bg-[#F4F7FB] border-t border-slate-200/80 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="text-slate-500 block text-[11px]">Lead Instructor</span>
                    <strong className="text-[#0F2547] truncate block">
                      {program.leadInstructor}
                    </strong>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-slate-600 font-semibold tabular-nums">
                      {enrolledCount} students
                    </span>
                    {onOpenTimetable && (
                      <button
                        type="button"
                        onClick={onOpenTimetable}
                        className="p-2 rounded-lg bg-white border border-slate-200 hover:border-[#F97316] text-[#0F2547] transition-colors"
                        title="View Timetable"
                        aria-label={`View timetable for ${program.title}`}
                      >
                        <CalendarDays className="w-3.5 h-3.5 text-[#F97316]" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display font-bold text-sm text-[#0F2547]">
            Classes &amp; Shifts
          </h3>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Class</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Class / Cohort</th>
                <th className="py-3 px-4">Room / Mode</th>
                <th className="py-3 px-4">Shift</th>
                <th className="py-3 px-4 text-center">Enrolled / Cap</th>
                {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {classes.map((cls) => {
                const count = students.filter((s) => s.classId === cls.id).length;
                const cap = cls.capacity || 40;
                return (
                  <tr key={cls.id} className="hover:bg-[#F4F7FB]/60 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-[#0F2547] whitespace-nowrap">
                      {cls.id}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#0A1931] whitespace-nowrap">
                      {cls.name}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {cls.room}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#F97316] whitespace-nowrap">
                      {cls.shift || 'Morning'}
                    </td>
                    <td className="py-3 px-4 text-center text-xs font-bold tabular-nums text-[#0F2547] whitespace-nowrap">
                      {count} / {cap}
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditClass(cls)}
                            aria-label={`Edit ${cls.name}`}
                            className="p-2 rounded-lg text-[#F97316] hover:bg-[#FFF7ED]"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(cls)}
                            aria-label={`Delete ${cls.name}`}
                            className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={addOpen} title="Add New Class / Cohort" maxWidthClass="max-w-md" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleCreateClass} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Class ID</label>
              <input
                type="text"
                name="id"
                defaultValue={nextClassId}
                required
                minLength={2}
                maxLength={32}
                pattern="^[a-zA-Z0-9_\-]+$"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono bg-[#F4F7FB]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Class Name</label>
              <input
                type="text"
                name="name"
                placeholder="English Evening Group B"
                required
                minLength={2}
                maxLength={80}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Room / Portal</label>
              <input
                type="text"
                name="room"
                placeholder="Room 103"
                required
                minLength={1}
                maxLength={50}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Shift</label>
              <select name="shift" defaultValue="Morning" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                {SHIFT_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Student Capacity</label>
              <input
                type="number"
                name="capacity"
                defaultValue={40}
                min={1}
                max={500}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold">
              {saving ? '...' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(editClass)} title={editClass ? `Edit ${editClass.id}` : 'Edit Class'} maxWidthClass="max-w-md" onClose={() => setEditClass(null)}>
        {editClass && (
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Class Name</label>
                <input
                  type="text"
                  name="name"
                  defaultValue={editClass.name}
                  required
                  minLength={2}
                  maxLength={80}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Room / Portal</label>
                <input
                  type="text"
                  name="room"
                  defaultValue={editClass.room}
                  required
                  minLength={1}
                  maxLength={50}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Shift</label>
                <select name="shift" defaultValue={editClass.shift || 'Morning'} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                  {SHIFT_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Capacity</label>
                <input
                  type="number"
                  name="capacity"
                  defaultValue={editClass.capacity || 40}
                  min={1}
                  max={500}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditClass(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold">
                {saving ? '...' : 'Update'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove Class"
        message={`Are you sure you want to remove "${deleteTarget?.name || ''}" (${deleteTarget?.id || ''})?`}
        busy={saving}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
