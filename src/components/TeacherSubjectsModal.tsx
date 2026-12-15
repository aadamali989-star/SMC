import React, { useEffect, useState } from 'react';
import { BookOpen, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { getTeacherAssignedSubjects, SUBJECT_PROGRAMS } from '../data/defaultCampusData';
import type { FacultyMember, TimetableSlot } from '../types/smc';
import { Modal } from './Modal';

interface TeacherSubjectsModalProps {
  open: boolean;
  teacher: FacultyMember | undefined;
  timetable: TimetableSlot[];
  onSave: (teacherId: string, subjects: string[]) => Promise<void>;
  onClose: () => void;
}

function dedupeSubjects(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const clean = raw.trim().slice(0, 80);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 30) break;
  }
  return out;
}

export const TeacherSubjectsModal: React.FC<TeacherSubjectsModalProps> = ({
  open,
  teacher,
  timetable,
  onSave,
  onClose,
}) => {
  const [selected, setSelected] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && teacher) {
      setSelected(dedupeSubjects(getTeacherAssignedSubjects(teacher, timetable)));
      setCustomInput('');
      setEditingIndex(null);
      setEditingValue('');
    }
  }, [open, teacher, timetable]);

  if (!teacher) return null;

  const isSelected = (subjectName: string) =>
    selected.some((s) => s.toLowerCase() === subjectName.trim().toLowerCase());

  const toggleSubject = (subjectName: string) => {
    const target = subjectName.trim();
    if (!target) return;
    setSelected((prev) => {
      const exists = prev.some((s) => s.toLowerCase() === target.toLowerCase());
      if (exists) {
        return prev.filter((s) => s.toLowerCase() !== target.toLowerCase());
      }
      if (prev.length >= 30) return prev;
      return [...prev, target];
    });
    setEditingIndex(null);
  };

  const toggleProgramAll = (programSubjects: string[]) => {
    const allChosen = programSubjects.every((name) => isSelected(name));
    if (allChosen) {
      const lowerSet = new Set(programSubjects.map((n) => n.toLowerCase()));
      setSelected((prev) => prev.filter((s) => !lowerSet.has(s.toLowerCase())));
    } else {
      setSelected((prev) => dedupeSubjects([...prev, ...programSubjects]));
    }
    setEditingIndex(null);
  };

  const handleAddCustom = () => {
    const trimmed = customInput.trim().slice(0, 80);
    if (trimmed.length < 2) return;
    setSelected((prev) => dedupeSubjects([...prev, trimmed]));
    setCustomInput('');
  };

  const startEditItem = (index: number) => {
    setEditingIndex(index);
    setEditingValue(selected[index] || '');
  };

  const commitEditItem = (index: number) => {
    const trimmed = editingValue.trim().slice(0, 80);
    if (trimmed.length < 2) {
      setEditingIndex(null);
      return;
    }
    setSelected((prev) => {
      const copy = [...prev];
      copy[index] = trimmed;
      return dedupeSubjects(copy);
    });
    setEditingIndex(null);
    setEditingValue('');
  };

  const removeItem = (index: number) => {
    setSelected((prev) => prev.filter((_, idx) => idx !== index));
    if (editingIndex === index) {
      setEditingIndex(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(teacher.id, dedupeSubjects(selected));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={`Subjects — ${teacher.name}`}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <form onSubmit={handleSave} className="space-y-5">
        <div className="bg-[#0F2547] text-white rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#F97316]">
              {teacher.id} · {teacher.dept}
            </p>
            <p className="text-xs text-white/80 mt-0.5">
              Pick or edit the subjects you teach.
            </p>
          </div>
          <span className="px-3 py-1 rounded-lg bg-[#F97316] text-white text-xs font-bold tabular-nums whitespace-nowrap">
            {selected.length} / 30
          </span>
        </div>

        <div className="bg-[#F4F7FB] border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display font-bold text-xs text-[#0F2547] uppercase tracking-wider">
              Selected
            </h4>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelected([]);
                  setEditingIndex(null);
                }}
                className="text-xs font-semibold text-red-600 hover:underline whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>

          {selected.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No subjects selected.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {selected.map((subj, idx) => (
                <div
                  key={`${subj}-${idx}`}
                  className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                >
                  {editingIndex === idx ? (
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <input
                        type="text"
                        value={editingValue}
                        onChange={(e) => setEditingValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitEditItem(idx);
                          } else if (e.key === 'Escape') {
                            setEditingIndex(null);
                          }
                        }}
                        minLength={2}
                        maxLength={80}
                        autoFocus
                        className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-[#F97316] text-xs font-semibold text-[#0F2547] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitEditItem(idx)}
                        aria-label="Save edited subject name"
                        className="p-1.5 rounded-lg bg-[#0F2547] text-white hover:bg-[#173463]"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="text-xs font-bold text-[#0F2547] truncate flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                        <span className="truncate">{subj}</span>
                      </span>
                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditItem(idx)}
                          aria-label={`Edit ${subj}`}
                          title="Edit subject name"
                          className="p-1 rounded-lg text-[#F97316] hover:bg-[#FFF7ED]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          aria-label={`Remove ${subj}`}
                          title="Remove subject"
                          className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200/80">
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustom();
                }
              }}
              placeholder="Custom subject name..."
              maxLength={80}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-[#0F2547] focus:outline-none focus:border-[#F97316]"
            />
            <button
              type="button"
              onClick={handleAddCustom}
              disabled={customInput.trim().length < 2 || selected.length >= 30}
              className="px-4 py-2 rounded-xl bg-[#0F2547] hover:bg-[#173463] disabled:opacity-45 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#F97316]" />
              <span>Add</span>
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="font-display font-bold text-xs text-[#0F2547] uppercase tracking-wider">
            College Programs
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SUBJECT_PROGRAMS.map((program) => {
              const names = program.subjects.map((s) => s.name);
              const allChosen = names.every((n) => isSelected(n));
              return (
                <div
                  key={program.id}
                  className="border border-slate-200 rounded-xl p-3 bg-white space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <span className="font-display font-bold text-xs text-[#0F2547]">
                      {program.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleProgramAll(names)}
                      className="text-[11px] font-bold text-[#F97316] hover:text-[#EA580C] whitespace-nowrap"
                    >
                      {allChosen ? 'None' : 'All'}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {program.subjects.map((subj) => {
                      const checked = isSelected(subj.name);
                      return (
                        <label
                          key={subj.name}
                          className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors text-xs ${
                            checked
                              ? 'bg-[#FFF7ED] text-[#0F2547] font-bold'
                              : 'hover:bg-[#F4F7FB] text-slate-700 font-medium'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSubject(subj.name)}
                            className="w-4 h-4 accent-[#F97316] rounded cursor-pointer"
                          />
                          <span className="truncate">{subj.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white text-xs font-bold whitespace-nowrap"
          >
            {saving ? '...' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
