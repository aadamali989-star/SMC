import React, { useState } from 'react';
import { BookOpen, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import {
  ALL_CATALOG_SUBJECT_NAMES,
  getNextSequentialId,
  SUBJECT_PROGRAMS,
} from '../data/defaultCampusData';
import type { FacultyMember } from '../types/smc';
import { ConfirmModal } from './ConfirmModal';
import { Modal } from './Modal';

interface TeachersViewProps {
  faculty: FacultyMember[];
  onAddTeacher: (member: Omit<FacultyMember, 'ownerId'>) => Promise<void>;
  onUpdateTeacher: (
    id: string,
    updates: Pick<FacultyMember, 'name' | 'dept' | 'subject' | 'taughtSubjects' | 'phone'>,
  ) => Promise<void>;
  onEditTeacherSubjects?: (teacher: FacultyMember) => void;
  onDeleteTeacher: (id: string) => Promise<void>;
  onToast: (message: string) => void;
}

export const TeachersView: React.FC<TeachersViewProps> = ({
  faculty,
  onAddTeacher,
  onUpdateTeacher,
  onEditTeacherSubjects,
  onDeleteTeacher,
  onToast,
}) => {
  const [addOpen, setAddOpen] = useState(false);
  const [editMember, setEditMember] = useState<FacultyMember | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FacultyMember | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const cleanId = String(fd.get('id') || '').trim();
    if (faculty.some((f) => f.id.toLowerCase() === cleanId.toLowerCase())) {
      onToast(`Teacher ID "${cleanId}" already exists`);
      return;
    }
    setSaving(true);
    try {
      const subjectStr = String(fd.get('subject') || '').trim();
      const taughtSubjects = subjectStr
        .split(/[,&/·]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
        .slice(0, 30);
      await onAddTeacher({
        id: cleanId,
        name: String(fd.get('name') || '').trim(),
        dept: String(fd.get('dept') || '').trim(),
        subject: subjectStr,
        taughtSubjects,
        phone: String(fd.get('phone') || '').trim(),
      });
      setAddOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editMember) return;
    const fd = new FormData(e.currentTarget);
    setSaving(true);
    try {
      const subjectStr = String(fd.get('subject') || '').trim();
      const taughtSubjects = subjectStr
        .split(/[,&/·]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
        .slice(0, 30);
      await onUpdateTeacher(editMember.id, {
        name: String(fd.get('name') || '').trim(),
        dept: String(fd.get('dept') || '').trim(),
        subject: subjectStr,
        taughtSubjects,
        phone: String(fd.get('phone') || '').trim(),
      });
      setEditMember(null);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await onDeleteTeacher(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <span className="text-xs font-semibold text-slate-500 tabular-nums">
          {faculty.length} Faculty
        </span>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Teacher</span>
        </button>
      </div>

      {faculty.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400">
          No faculty members added yet
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {faculty.map((member) => {
            const initials = member.name
              .replace(/^(Ustad|Eng\.|Dr\.|Macalin)\s+/i, '')
              .slice(0, 2)
              .toUpperCase();

            return (
              <div
                key={member.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-[#0F2547] text-[#F97316] font-display font-bold flex items-center justify-center text-xs shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-[#0A1931] truncate">
                        {member.name}
                      </h3>
                      <span className="text-xs font-semibold text-[#F97316] block truncate">
                        {member.dept}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-xs text-slate-600 pt-2.5 border-t border-slate-100">
                    <p className="flex items-start gap-2">
                      <BookOpen className="w-3.5 h-3.5 text-[#0F2547] shrink-0 mt-0.5" />
                      <span className="line-clamp-2" title={member.subject}>
                        {Array.isArray(member.taughtSubjects) && member.taughtSubjects.length > 0
                          ? `${member.taughtSubjects.length} subjects · ${member.taughtSubjects.join(', ')}`
                          : member.subject}
                      </span>
                    </p>
                    <p className="flex items-center gap-2 tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                      <span>{member.phone}</span>
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex justify-between items-center">
                  <span className="text-xs font-mono font-bold text-[#0F2547]">{member.id}</span>
                  <div className="inline-flex items-center gap-1">
                    {onEditTeacherSubjects && (
                      <button
                        type="button"
                        onClick={() => onEditTeacherSubjects(member)}
                        aria-label={`Select subjects for ${member.name}`}
                        title="Select / Edit Subjects"
                        className="p-1.5 rounded-lg text-[#0F2547] hover:bg-slate-100 transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditMember(member)}
                      aria-label={`Edit ${member.name}`}
                      className="p-1.5 rounded-lg text-[#F97316] hover:bg-[#FFF7ED] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(member)}
                      aria-label={`Remove ${member.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={addOpen} title="Add Faculty Member" maxWidthClass="max-w-md" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Teacher ID Number</label>
              <input
                type="text"
                name="id"
                defaultValue={getNextSequentialId(faculty.map((f) => f.id), 'FAC-', 3, 101)}
                required
                minLength={2}
                maxLength={32}
                pattern="^[a-zA-Z0-9_\-]+$"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono bg-[#F4F7FB]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Full Name</label>
              <input type="text" name="name" placeholder="Ustad Mohamed" required minLength={2} maxLength={100} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Department</label>
              <input type="text" name="dept" list="smc-dept-options" placeholder="Scientific Subjects" required minLength={2} maxLength={60} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <datalist id="smc-dept-options">
                {SUBJECT_PROGRAMS.map((p) => (
                  <option key={p.id} value={p.title} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Subject</label>
              <input type="text" name="subject" list="smc-faculty-subjects" placeholder="Chemistry" required minLength={2} maxLength={240} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              <datalist id="smc-faculty-subjects">
                {ALL_CATALOG_SUBJECT_NAMES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Phone</label>
              <input type="text" name="phone" defaultValue="+252 61 " required minLength={4} maxLength={30} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold">
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(editMember)} title={editMember ? `Edit ${editMember.id}` : 'Edit Teacher'} maxWidthClass="max-w-md" onClose={() => setEditMember(null)}>
        {editMember && (
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Full Name</label>
                <input type="text" name="name" defaultValue={editMember.name} required minLength={2} maxLength={100} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Department</label>
                <input type="text" name="dept" list="smc-dept-options" defaultValue={editMember.dept} required minLength={2} maxLength={60} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Subject</label>
                <input type="text" name="subject" list="smc-faculty-subjects" defaultValue={editMember.subject} required minLength={2} maxLength={240} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Phone</label>
                <input type="text" name="phone" defaultValue={editMember.phone} required minLength={4} maxLength={30} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditMember(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold">
                {saving ? 'Updating...' : 'Update'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove Faculty Member"
        message={`Are you sure you want to remove "${deleteTarget?.name || ''}" (${deleteTarget?.id || ''})?`}
        busy={saving}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
