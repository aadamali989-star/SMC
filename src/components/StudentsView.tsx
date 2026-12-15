import React, { useState } from 'react';
import { Download, Eye, IdCard, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  getNextSequentialId,
  getStudentBalance,
  getTodayISO,
  SHIFT_OPTIONS,
} from '../data/defaultCampusData';
import type { CollegeClass, ShiftType, Student } from '../types/smc';
import { ConfirmModal } from './ConfirmModal';
import { Modal } from './Modal';

interface StudentsViewProps {
  students: Student[];
  classes: CollegeClass[];
  openAddTrigger: number;
  onAddStudent: (student: Omit<Student, 'ownerId' | 'paidFee' | 'linkedUid'>) => Promise<void>;
  onUpdateStudent: (
    id: string,
    updates: Pick<
      Student,
      'name' | 'classId' | 'shift' | 'phone' | 'guardian' | 'address' | 'totalFee' | 'discount'
    >,
  ) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onOpenReportCard: (studentId: string) => void;
  onOpenIdCard: (studentId: string) => void;
  onToast: (message: string) => void;
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  students,
  classes,
  openAddTrigger,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onOpenReportCard,
  onOpenIdCard,
  onToast,
}) => {
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [addOpen, setAddOpen] = useState(openAddTrigger > 0);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [dossierStudent, setDossierStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);

  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState<'Female' | 'Male'>('Female');
  const [newClassId, setNewClassId] = useState(classes[0]?.id || 'CLS-01');
  const [newShift, setNewShift] = useState<ShiftType>('Morning');
  const [newPhone, setNewPhone] = useState('+252 61 ');
  const [newGuardian, setNewGuardian] = useState('');
  const [newAddress, setNewAddress] = useState('Baidoa');
  const [newTotalFee, setNewTotalFee] = useState(350);
  const [newDiscount, setNewDiscount] = useState(0);

  const getClassName = (id: string) =>
    classes.find((c) => c.id === id)?.name || 'General';

  const openAddModal = () => {
    const nextId = getNextSequentialId(
      students.map((s) => s.id),
      'SMC-',
      3,
      1,
    );
    setNewId(nextId);
    setNewName('');
    setNewGender('Female');
    setNewClassId(classes[0]?.id || 'CLS-01');
    setNewShift(classes[0]?.shift || 'Morning');
    setNewPhone('+252 61 ');
    setNewGuardian('');
    setNewAddress('Baidoa');
    setNewTotalFee(350);
    setNewDiscount(0);
    setAddOpen(true);
  };

  React.useEffect(() => {
    if (openAddTrigger > 0) {
      openAddModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openAddTrigger]);

  const filtered = students.filter((st) => {
    const matchesQuery =
      st.name.toLowerCase().includes(query.toLowerCase()) ||
      st.id.toLowerCase().includes(query.toLowerCase());
    const matchesClass = classFilter === 'ALL' || st.classId === classFilter;
    return matchesQuery && matchesClass;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = newId.trim();
    if (students.some((s) => s.id.toLowerCase() === cleanId.toLowerCase())) {
      onToast(`Student ID "${cleanId}" already exists`);
      return;
    }
    setSaving(true);
    try {
      await onAddStudent({
        id: cleanId,
        name: newName.trim(),
        gender: newGender,
        classId: newClassId,
        shift: newShift,
        phone: newPhone.trim(),
        guardian: newGuardian.trim(),
        address: newAddress.trim(),
        totalFee: Number(newTotalFee),
        discount: Number(newDiscount),
      });
      setAddOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editStudent) return;
    const fd = new FormData(e.currentTarget);
    setSaving(true);
    try {
      await onUpdateStudent(editStudent.id, {
        name: String(fd.get('name') || '').trim(),
        classId: String(fd.get('classId') || editStudent.classId),
        shift: (fd.get('shift') as ShiftType) || 'Morning',
        phone: String(fd.get('phone') || '').trim(),
        guardian: String(fd.get('guardian') || '').trim(),
        address: String(fd.get('address') || '').trim(),
        totalFee: Number(fd.get('totalFee') || 0),
        discount: Number(fd.get('discount') || 0),
      });
      setEditStudent(null);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await onDeleteStudent(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const headers = ['ID', 'Name', 'Program', 'Shift', 'Guardian', 'Phone', 'TotalFee', 'Discount', 'PaidFee', 'Balance'];
    const rows = students.map((s) => [
      s.id,
      `"${s.name.replace(/"/g, '""')}"`,
      `"${getClassName(s.classId).replace(/"/g, '""')}"`,
      s.shift || 'Morning',
      `"${s.guardian.replace(/"/g, '""')}"`,
      `"${s.phone}"`,
      s.totalFee,
      s.discount || 0,
      s.paidFee,
      getStudentBalance(s),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `SMC_Students_${getTodayISO()}.csv`;
    a.click();
    onToast('Student roster exported to CSV');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#F97316]"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter by class"
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium text-[#0F2547] bg-[#F4F7FB] focus:outline-none focus:border-[#F97316]"
          >
            <option value="ALL">All Programs</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportCsv}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#0F2547] text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#F97316]" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Student</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">ID</th>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Program &amp; Shift</th>
              <th className="py-3 px-4">Phone</th>
              <th className="py-3 px-4">Tuition Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                  No students match the current filter
                </td>
              </tr>
            ) : (
              filtered.map((st) => {
                const bal = getStudentBalance(st);
                return (
                  <tr key={st.id} className="hover:bg-[#F4F7FB]/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-[#0F2547] whitespace-nowrap">
                      {st.id}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#0A1931] whitespace-nowrap">
                      {st.name}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {getClassName(st.classId)} · <span className="text-[#F97316] font-semibold">{st.shift || 'Morning'}</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {st.phone}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {bal <= 0 ? (
                        <span className="text-xs font-semibold text-emerald-700">
                          Paid
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-[#EA580C] tabular-nums">
                          ${bal} Due
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenIdCard(st.id)}
                          title="Print ID Card"
                          aria-label={`ID Card for ${st.name}`}
                          className="p-2 rounded-lg text-[#0F2547] hover:bg-slate-100 transition-colors"
                        >
                          <IdCard className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDossierStudent(st)}
                          title="View Student Dossier"
                          aria-label={`View ${st.name}`}
                          className="p-2 rounded-lg text-[#0F2547] hover:bg-slate-100 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditStudent(st)}
                          title="Edit Student"
                          aria-label={`Edit ${st.name}`}
                          className="p-2 rounded-lg text-[#F97316] hover:bg-[#FFF7ED] transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(st)}
                          title="Remove Student"
                          aria-label={`Delete ${st.name}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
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

      <Modal open={addOpen} title="Register Student" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Student ID</label>
              <input
                type="text"
                value={newId}
                onChange={(e) => setNewId(e.target.value)}
                required
                minLength={2}
                maxLength={32}
                pattern="^[a-zA-Z0-9_\-]+$"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono bg-[#F4F7FB]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Full Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                minLength={2}
                maxLength={100}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Gender</label>
              <select
                value={newGender}
                onChange={(e) => setNewGender(e.target.value as 'Female' | 'Male')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Program / Class</label>
              <select
                value={newClassId}
                onChange={(e) => setNewClassId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Shift</label>
              <select
                value={newShift}
                onChange={(e) => setNewShift(e.target.value as ShiftType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {SHIFT_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Phone</label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                required
                minLength={4}
                maxLength={30}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Guardian</label>
              <input
                type="text"
                value={newGuardian}
                onChange={(e) => setNewGuardian(e.target.value)}
                required
                minLength={2}
                maxLength={100}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Address</label>
              <input
                type="text"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                required
                minLength={2}
                maxLength={140}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Term Fee ($)</label>
              <input
                type="number"
                value={newTotalFee}
                onChange={(e) => setNewTotalFee(Number(e.target.value))}
                min={0}
                max={100000}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">Discount / Grant ($)</label>
              <input
                type="number"
                value={newDiscount}
                onChange={(e) => setNewDiscount(Number(e.target.value))}
                min={0}
                max={100000}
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

      <Modal open={Boolean(editStudent)} title={editStudent ? `Edit ${editStudent.id}` : 'Edit Student'} onClose={() => setEditStudent(null)}>
        {editStudent && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Full Name</label>
                <input
                  type="text"
                  name="name"
                  defaultValue={editStudent.name}
                  required
                  minLength={2}
                  maxLength={100}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Program / Class</label>
                <select name="classId" defaultValue={editStudent.classId} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Shift</label>
                <select name="shift" defaultValue={editStudent.shift || 'Morning'} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                  {SHIFT_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Phone</label>
                <input
                  type="text"
                  name="phone"
                  defaultValue={editStudent.phone}
                  required
                  minLength={4}
                  maxLength={30}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Guardian</label>
                <input
                  type="text"
                  name="guardian"
                  defaultValue={editStudent.guardian}
                  required
                  minLength={2}
                  maxLength={100}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Address</label>
                <input
                  type="text"
                  name="address"
                  defaultValue={editStudent.address}
                  required
                  minLength={2}
                  maxLength={140}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Term Fee ($)</label>
                <input
                  type="number"
                  name="totalFee"
                  defaultValue={editStudent.totalFee}
                  min={0}
                  max={100000}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2547] mb-1">Discount ($)</label>
                <input
                  type="number"
                  name="discount"
                  defaultValue={editStudent.discount || 0}
                  min={0}
                  max={100000}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditStudent(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold">
                {saving ? '...' : 'Update'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(dossierStudent)} title={dossierStudent ? dossierStudent.id : 'Student Dossier'} maxWidthClass="max-w-md" onClose={() => setDossierStudent(null)}>
        {dossierStudent && (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5 p-4 rounded-xl bg-[#0F2547] text-white">
              <div className="w-12 h-12 rounded-xl bg-[#F97316] text-white font-display font-extrabold text-base flex items-center justify-center shrink-0">
                {dossierStudent.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
              </div>
              <div className="min-w-0">
                <h4 className="font-display font-bold text-base truncate">{dossierStudent.name}</h4>
                <p className="text-xs text-[#F97316] font-semibold">
                  {getClassName(dossierStudent.classId)} · {dossierStudent.shift || 'Morning'} · {dossierStudent.gender}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F4F7FB]">
                <span className="text-slate-500 block mb-0.5">Guardian</span>
                <strong className="text-[#0F2547]">{dossierStudent.guardian}</strong>
              </div>
              <div className="p-3 rounded-xl bg-[#F4F7FB]">
                <span className="text-slate-500 block mb-0.5">Phone</span>
                <strong className="text-[#0F2547] tabular-nums">{dossierStudent.phone}</strong>
              </div>
              <div className="p-3 rounded-xl bg-[#F4F7FB]">
                <span className="text-slate-500 block mb-0.5">Discount</span>
                <strong className="text-emerald-700 tabular-nums">${dossierStudent.discount || 0}</strong>
              </div>
              <div className="p-3 rounded-xl bg-[#F4F7FB]">
                <span className="text-slate-500 block mb-0.5">Balance</span>
                <strong className="text-[#F97316] tabular-nums">${getStudentBalance(dossierStudent)}</strong>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const sid = dossierStudent.id;
                  setDossierStudent(null);
                  onOpenIdCard(sid);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#0F2547] hover:bg-[#173463] text-white text-xs font-bold"
              >
                ID Card
              </button>
              <button
                type="button"
                onClick={() => {
                  const sid = dossierStudent.id;
                  setDossierStudent(null);
                  onOpenReportCard(sid);
                }}
                className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold"
              >
                Report Card
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove Student"
        message={`Are you sure you want to remove "${deleteTarget?.name || ''}" (${deleteTarget?.id || ''}) from the college roster?`}
        busy={saving}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
