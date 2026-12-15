import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarDays,
  Check,
  ClipboardCheck,
  Database,
  GraduationCap,
  KeyRound,
  Lock,
  Megaphone,
  Pencil,
  Plus,
  Receipt,
  SlidersHorizontal,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { getNetStudentFee, getTeacherAssignedSubjects } from '../data/defaultCampusData';
import type { Translations } from '../i18n/translations';
import type {
  Announcement,
  CampusState,
  FacultyMember,
  NoticeAudience,
  PortalRole,
  TabId,
} from '../types/smc';
import { ConfirmModal } from './ConfirmModal';
import { Modal } from './Modal';

interface DashboardViewProps {
  campus: CampusState;
  role: PortalRole;
  t: Translations;
  authorName: string;
  activeTeacher?: FacultyMember;
  canEditSubjects?: boolean;
  activeLocksCount?: number;
  isFirestoreMode: boolean;
  canSeedFirestore: boolean;
  seeding: boolean;
  onSeedFirestore: () => Promise<void>;
  onAddAnnouncement: (ann: Omit<Announcement, 'id' | 'date' | 'ownerId' | 'authorName'>) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
  onOpenMySubjects?: () => void;
  onNavigate: (tab: TabId, openAddStudent?: boolean) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  campus,
  role,
  t,
  activeTeacher,
  canEditSubjects = true,
  activeLocksCount = 0,
  isFirestoreMode,
  canSeedFirestore,
  seeding,
  onSeedFirestore,
  onAddAnnouncement,
  onDeleteAnnouncement,
  onOpenMySubjects,
  onNavigate,
}) => {
  const [hoveredBar, setHoveredBar] = useState<string | null>(null);
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<Announcement | null>(null);
  const [savingNotice, setSavingNotice] = useState(false);

  const isAdmin = role === 'admin';
  const myAssignedSubjects = getTeacherAssignedSubjects(activeTeacher, campus.timetable);
  const myScheduleSlots = activeTeacher
    ? campus.timetable.filter(
        (slot) => slot.teacher.trim().toLowerCase() === activeTeacher.name.trim().toLowerCase(),
      )
    : [];
  const displayedTeacherSlots = myScheduleSlots.length > 0 ? myScheduleSlots : campus.timetable;
  const totalStudents = campus.students.length;
  const totalTeachers = campus.faculty.length;
  const collected = campus.students.reduce((sum, s) => sum + s.paidFee, 0);
  const expected = campus.students.reduce((sum, s) => sum + getNetStudentFee(s), 0);
  const pending = Math.max(0, expected - collected);

  const presentCount = campus.attendance.filter((a) => a.status !== 'Absent').length;
  const attPct =
    campus.attendance.length > 0
      ? Math.round((presentCount / campus.attendance.length) * 100)
      : 95;

  const classCounts = campus.classes.map((cls, index) => ({
    id: cls.id,
    name: cls.name,
    count: campus.students.filter((s) => s.classId === cls.id).length,
    color: index % 2 === 0 ? '#0F2547' : '#F97316',
  }));
  const maxCount = Math.max(1, ...classCounts.map((c) => c.count));

  const collectionPct = expected > 0 ? Math.round((collected / expected) * 100) : 0;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (collectionPct / 100) * circumference;

  const studentNameById = (id: string) =>
    campus.students.find((s) => s.id === id)?.name || id;
  const classNameById = (id: string) =>
    campus.classes.find((c) => c.id === id)?.name || id;

  const visibleAnnouncements = campus.announcements.filter((ann) => {
    if (isAdmin) return true;
    if (role === 'teacher') return ann.audience === 'All' || ann.audience === 'Teachers';
    return ann.audience === 'All' || ann.audience === 'Students';
  });

  const handleCreateNotice = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setSavingNotice(true);
    try {
      await onAddAnnouncement({
        title: String(fd.get('title') || '').trim(),
        message: String(fd.get('message') || '').trim(),
        audience: (fd.get('audience') as NoticeAudience) || 'All',
      });
      setNoticeModalOpen(false);
    } finally {
      setSavingNotice(false);
    }
  };

  const handleConfirmDeleteNotice = async () => {
    if (!deleteNotice) return;
    setSavingNotice(true);
    try {
      await onDeleteAnnouncement(deleteNotice.id);
      setDeleteNotice(null);
    } finally {
      setSavingNotice(false);
    }
  };

  return (
    <div className="space-y-6">
      {isFirestoreMode && canSeedFirestore && campus.students.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-base text-[#0F2547]">
              Initialize Skylight Modern College Campus Data
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Populate Baidoa cohorts, faculty directory, Saturday–Thursday timetable, exam scores, notices, and fee receipts in Firestore.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={onSeedFirestore}
            className="px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Database className="w-4 h-4" />
            <span>{seeding ? 'Initializing...' : t.loadSampleData}</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#0F2547] text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">{t.kpis.students}</p>
            <p className="font-display text-2xl font-extrabold text-[#0F2547] tabular-nums">
              {totalStudents}
            </p>
          </div>
        </div>

        {isAdmin ? (
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F97316] text-white flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">{t.kpis.faculty}</p>
              <p className="font-display text-2xl font-extrabold text-[#0F2547] tabular-nums">
                {totalTeachers}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F97316] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">{t.kpis.activePrograms}</p>
              <p className="font-display text-2xl font-extrabold text-[#0F2547] tabular-nums">
                {campus.classes.length}
              </p>
            </div>
          </div>
        )}

        <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#0F2547] text-[#F97316] flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">{t.kpis.attendance}</p>
            <p className="font-display text-2xl font-extrabold text-[#0F2547] tabular-nums">
              {attPct}%
            </p>
          </div>
        </div>

        {isAdmin ? (
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#FFF7ED] text-[#F97316] border border-[#FED7AA] flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">{t.kpis.feesCollected}</p>
              <p className="font-display text-2xl font-extrabold text-[#F97316] tabular-nums">
                ${collected.toLocaleString()}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#FFF7ED] text-[#F97316] border border-[#FED7AA] flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">{t.kpis.weeklySessions}</p>
              <p className="font-display text-2xl font-extrabold text-[#F97316] tabular-nums">
                {myScheduleSlots.length > 0 ? myScheduleSlots.length : campus.timetable.length}
              </p>
            </div>
          </div>
        )}
      </div>

      {isAdmin ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('control')}
            className="px-4 py-3 rounded-xl bg-[#0F2547] hover:bg-[#173463] text-white border border-[#F97316]/50 font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#F97316]" />
            <span>
              {t.actions.adminControl}
              {activeLocksCount > 0 ? ` (${activeLocksCount})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('students', true)}
            className="px-4 py-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.actions.addStudent}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="px-4 py-3 rounded-xl bg-[#0F2547] hover:bg-[#173463] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            <span>{t.actions.takeAttendance}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('exams')}
            className="px-4 py-3 rounded-xl bg-white hover:bg-slate-50 text-[#0F2547] border border-slate-200 font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Award className="w-4 h-4 text-[#F97316]" />
            <span>{t.actions.examMarks}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('fees')}
            className="px-4 py-3 rounded-xl bg-white hover:bg-slate-50 text-[#0F2547] border border-slate-200 font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Receipt className="w-4 h-4 text-[#F97316]" />
            <span>{t.actions.collectFee}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('users')}
            className="px-4 py-3 rounded-xl bg-white hover:bg-[#FFF7ED] text-[#0F2547] border border-slate-200 hover:border-[#F97316] font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <KeyRound className="w-4 h-4 text-[#F97316]" />
            <span>{t.actions.passwords}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="px-4 py-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            <span>{t.actions.takeAttendance}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('exams')}
            className="px-4 py-3 rounded-xl bg-[#0F2547] hover:bg-[#173463] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Award className="w-4 h-4 text-[#F97316]" />
            <span>{t.actions.examMarks}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('timetable')}
            className="px-4 py-3 rounded-xl bg-white hover:bg-slate-50 text-[#0F2547] border border-slate-200 font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <CalendarDays className="w-4 h-4 text-[#F97316]" />
            <span>{t.tabs.timetable}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              canEditSubjects && onOpenMySubjects
                ? onOpenMySubjects()
                : onNavigate('courses')
            }
            className="px-4 py-3 rounded-xl bg-white hover:bg-slate-50 text-[#0F2547] border border-slate-200 font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 text-[#F97316]" />
            <span>{canEditSubjects ? t.actions.editMySubjects : t.tabs.courses}</span>
          </button>
        </div>
      )}

      {!isAdmin && activeTeacher && (
        <div className="bg-[#0F2547] text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#F97316]">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#F97316]">
              {activeTeacher.id} · {activeTeacher.name}
            </p>
            <p className="text-xs text-white/85 mt-1 leading-relaxed">
              <span className="text-white/65 mr-1.5">{t.actions.editMySubjects}:</span>
              <strong className="text-white">
                {myAssignedSubjects.length > 0
                  ? myAssignedSubjects.join(' · ')
                  : 'No subjects selected yet'}
              </strong>
            </p>
          </div>
          {canEditSubjects && onOpenMySubjects ? (
            <button
              type="button"
              onClick={onOpenMySubjects}
              className="px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          ) : (
            <span className="px-3 py-1.5 rounded-xl bg-[#173463] text-white/85 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <Lock className="w-3.5 h-3.5 text-[#F97316]" />
              <span>Locked</span>
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          className={`${
            isAdmin ? 'lg:col-span-5' : 'lg:col-span-6'
          } bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between`}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-sm text-[#0F2547]">
              Enrollment by Program
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {campus.classes.length} programs
            </span>
          </div>

          {classCounts.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              No programs configured yet
            </div>
          ) : (
            <div className="h-52 flex items-end justify-between gap-3 pt-6 pb-2 border-b border-slate-100">
              {classCounts.map((item) => {
                const heightPct = Math.max(12, Math.round((item.count / maxCount) * 100));
                const isHovered = hoveredBar === item.id;
                return (
                  <div
                    key={item.id}
                    onMouseEnter={() => setHoveredBar(item.id)}
                    onMouseLeave={() => setHoveredBar(null)}
                    className="flex-1 flex flex-col items-center gap-2 h-full justify-end min-w-0"
                  >
                    <span className="text-xs font-bold text-[#0F2547] tabular-nums">
                      {item.count}
                    </span>
                    <div
                      className="w-full max-w-[44px] rounded-t-lg transition-all duration-150"
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: item.color,
                        opacity: hoveredBar && !isHovered ? 0.65 : 1,
                      }}
                    />
                    <span
                      className="text-[11px] font-medium text-slate-600 text-center truncate w-full"
                      title={item.name}
                    >
                      {item.name}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {isAdmin ? (
          <>
            <div className="lg:col-span-3 bg-white p-5 rounded-2xl border border-slate-200 flex flex-col items-center justify-between">
              <div className="w-full flex items-center justify-between mb-2">
                <h3 className="font-display font-bold text-sm text-[#0F2547]">
                  Tuition Collection
                </h3>
                <span className="text-xs font-semibold text-[#F97316] tabular-nums">
                  {collectionPct}%
                </span>
              </div>

              <div className="relative w-36 h-36 flex items-center justify-center my-2">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 132 132">
                  <circle
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke="#E8EEF7"
                    strokeWidth="14"
                  />
                  <circle
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke="#F97316"
                    strokeWidth="14"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-display font-extrabold text-xl text-[#0F2547] tabular-nums">
                    ${collected}
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    of ${expected}
                  </span>
                </div>
              </div>

              <div className="w-full pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">Outstanding</span>
                <span className="font-bold text-[#0F2547] tabular-nums">
                  ${pending.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display font-bold text-sm text-[#0F2547]">
                    Recent Payments
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('fees')}
                    className="text-xs font-semibold text-[#F97316] hover:text-[#EA580C] whitespace-nowrap"
                  >
                    View All
                  </button>
                </div>
                {campus.transactions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center">
                    No payment receipts recorded yet
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {campus.transactions.slice(0, 4).map((tx) => (
                      <div
                        key={tx.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F2547] truncate">
                            {studentNameById(tx.studentId)}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {tx.method} · {tx.date}
                          </p>
                        </div>
                        <span className="font-display font-bold text-sm text-[#F97316] tabular-nums shrink-0">
                          +${tx.amount}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-xs font-semibold">
                <span className="text-slate-500">Pending Balance</span>
                <span className="text-[#0F2547] tabular-nums">
                  ${pending.toLocaleString()}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="lg:col-span-6 bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display font-bold text-sm text-[#0F2547]">
                  {myScheduleSlots.length > 0 ? 'My Teaching Schedule' : 'Teaching Schedule Overview'}
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('timetable')}
                  className="text-xs font-semibold text-[#F97316] hover:text-[#EA580C] whitespace-nowrap"
                >
                  Full Timetable
                </button>
              </div>
              {displayedTeacherSlots.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No timetable sessions configured yet
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {displayedTeacherSlots.slice(0, 5).map((slot) => (
                    <div
                      key={slot.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F2547] truncate">
                          {slot.subject}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {classNameById(slot.classId)} · {slot.teacher}
                        </p>
                      </div>
                      <span className="text-[11px] font-bold text-[#F97316] tabular-nums shrink-0">
                        {slot.day.slice(0, 3)} · {slot.time}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-xs font-semibold">
              <span className="text-slate-500">Academic Week</span>
              <span className="text-[#0F2547]">Saturday – Thursday</span>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0F2547] text-[#F97316] flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4" />
            </div>
            <h3 className="font-display font-bold text-sm text-[#0F2547]">
              {t.notices.title}
            </h3>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setNoticeModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.actions.postNotice}</span>
            </button>
          )}
        </div>

        {visibleAnnouncements.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">{t.notices.empty}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {visibleAnnouncements.map((ann) => (
              <div
                key={ann.id}
                className="p-4 rounded-xl bg-[#F4F7FB] border border-slate-200/80 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-bold text-[#F97316]">
                      {ann.audience === 'All'
                        ? t.notices.audienceAll
                        : ann.audience === 'Students'
                          ? t.notices.audienceStudents
                          : t.notices.audienceTeachers}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">{ann.date}</span>
                  </div>
                  <h4 className="font-display font-bold text-sm text-[#0F2547] mb-1">
                    {ann.title}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{ann.message}</p>
                </div>
                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 truncate">
                    {ann.authorName}
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setDeleteNotice(ann)}
                      aria-label={`Delete ${ann.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={noticeModalOpen} title={t.actions.postNotice} maxWidthClass="max-w-md" onClose={() => setNoticeModalOpen(false)}>
        <form onSubmit={handleCreateNotice} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#0F2547] mb-1">Title</label>
            <input
              type="text"
              name="title"
              placeholder="Term 1 Exam Date Notice"
              required
              minLength={2}
              maxLength={120}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0F2547] mb-1">Audience</label>
            <select name="audience" defaultValue="All" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
              <option value="All">{t.notices.audienceAll}</option>
              <option value="Students">{t.notices.audienceStudents}</option>
              <option value="Teachers">{t.notices.audienceTeachers}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0F2547] mb-1">Announcement Message</label>
            <textarea
              name="message"
              rows={4}
              required
              minLength={2}
              maxLength={1000}
              placeholder="Write details for students or faculty..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setNoticeModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700">
              {t.actions.cancel}
            </button>
            <button type="submit" disabled={savingNotice} className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold">
              {savingNotice ? '...' : t.actions.postNotice}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteNotice)}
        title={t.actions.confirmDeleteTitle}
        message={`Remove announcement "${deleteNotice?.title || ''}"?`}
        confirmLabel={t.actions.delete}
        cancelLabel={t.actions.cancel}
        busy={savingNotice}
        onCancel={() => setDeleteNotice(null)}
        onConfirm={handleConfirmDeleteNotice}
      />
    </div>
  );
};
