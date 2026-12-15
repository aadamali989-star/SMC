import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarDays,
  Check,
  ClipboardCheck,
  Download,
  GraduationCap,
  KeyRound,
  Lock,
  Megaphone,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import {
  DEFAULT_ADMIN_PORTAL_SETTINGS,
  fetchAuthStatus,
  loginWithPortalCredentials,
  saveAdminPortalSettings,
  setupInitialAdmin,
  type AuthStatusResponse,
} from '../api/portalAuth';
import { EXAM_TERMS, getTodayISO } from '../data/defaultCampusData';
import type {
  AdminPortalSettings,
  CampusState,
  ExamTerm,
  Language,
  TabId,
} from '../types/smc';
import { ConfirmModal } from './ConfirmModal';

interface AdminControlViewProps {
  language: Language;
  campus: CampusState;
  settings: AdminPortalSettings;
  adminBearerToken: string | null;
  onAdminBearerToken: (token: string) => void;
  onSettingsUpdated: (next: AdminPortalSettings) => void;
  onRestoreCampusBackup: (nextCampus: CampusState) => void;
  onResetCampusData: () => Promise<void>;
  onNavigate: (tab: TabId) => void;
  onToast: (text: string) => void;
}

interface ToggleRowProps {
  title: string;
  hint: string;
  enabled: boolean;
  onToggle: () => void;
  enabledLabel: string;
  disabledLabel: string;
}

const ControlToggleRow: React.FC<ToggleRowProps> = ({
  title,
  hint,
  enabled,
  onToggle,
  enabledLabel,
  disabledLabel,
}) => (
  <div className="px-3.5 py-3 rounded-xl border border-slate-200 bg-[#F4F7FB]/70 flex items-center justify-between gap-3">
    <div className="min-w-0">
      <p className="text-xs sm:text-sm font-bold text-[#0F2547]">{title}</p>
      <p className="text-[11px] text-slate-500 truncate">{hint}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={onToggle}
      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
        enabled
          ? 'bg-[#3BA54C] hover:bg-[#318E40] text-white'
          : 'bg-[#0F2547] hover:bg-[#173463] text-white'
      }`}
    >
      {enabled ? <Check className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-[#F97316]" />}
      <span>{enabled ? enabledLabel : disabledLabel}</span>
    </button>
  </div>
);

export const AdminControlView: React.FC<AdminControlViewProps> = ({
  language,
  campus,
  settings,
  adminBearerToken,
  onAdminBearerToken,
  onSettingsUpdated,
  onRestoreCampusBackup,
  onResetCampusData,
  onNavigate,
  onToast,
}) => {
  const so = language === 'so';
  const [draft, setDraft] = useState<AdminPortalSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [unlockUsername, setUnlockUsername] = useState('admin');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockConfirm, setUnlockConfirm] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (adminBearerToken) return;
    fetchAuthStatus()
      .then(setAuthStatus)
      .catch(() => setAuthStatus({ adminConfigured: true, envManaged: false }));
  }, [adminBearerToken]);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(settings);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError(null);
    const cleanUser = unlockUsername.trim();
    if (!cleanUser || !unlockPassword) {
      setUnlockError(so ? 'Geli username iyo password.' : 'Enter username and password.');
      return;
    }

    setUnlocking(true);
    try {
      if (authStatus && !authStatus.adminConfigured) {
        if (unlockPassword.length < 6) {
          setUnlockError(so ? 'Ugu yaraan 6 xaraf.' : 'Min 6 characters.');
          return;
        }
        if (unlockPassword !== unlockConfirm) {
          setUnlockError(so ? 'Isma laha.' : 'Passwords mismatch.');
          return;
        }
        const session = await setupInitialAdmin(cleanUser, unlockPassword);
        onAdminBearerToken(session.token);
      } else {
        const session = await loginWithPortalCredentials('admin', cleanUser, unlockPassword);
        onAdminBearerToken(session.token);
      }
      setUnlockPassword('');
      setUnlockConfirm('');
      onToast(so ? 'Waa la furay' : 'Unlocked');
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setUnlocking(false);
    }
  };

  const persistDraft = async (next: AdminPortalSettings) => {
    if (!adminBearerToken) return;
    setSaving(true);
    try {
      const saved = await saveAdminPortalSettings(adminBearerToken, next);
      setDraft(saved);
      onSettingsUpdated(saved);
      onToast(so ? 'Waa la kaydiyay' : 'Controls saved');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistDraft(draft);
  };

  const handleResetSettingsDefaults = async () => {
    const next: AdminPortalSettings = { ...DEFAULT_ADMIN_PORTAL_SETTINGS };
    setDraft(next);
    if (adminBearerToken) {
      await persistDraft(next);
    }
  };

  const handleExportBackup = () => {
    const payload = {
      app: 'SMC-Admin-Backup',
      exportedAt: new Date().toISOString(),
      settings: draft,
      campus,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `SMC_Backup_${getTodayISO()}.json`;
    a.click();
    onToast(so ? 'Backup waa la soo dejiyay' : 'Backup downloaded');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as {
        campus?: Partial<CampusState>;
        settings?: Partial<AdminPortalSettings>;
      };
      const nextCampus = parsed.campus;
      if (
        !nextCampus ||
        !Array.isArray(nextCampus.classes) ||
        !Array.isArray(nextCampus.faculty) ||
        !Array.isArray(nextCampus.students) ||
        !Array.isArray(nextCampus.timetable) ||
        !Array.isArray(nextCampus.attendance) ||
        !Array.isArray(nextCampus.grades) ||
        !Array.isArray(nextCampus.transactions) ||
        !Array.isArray(nextCampus.announcements)
      ) {
        onToast(so ? 'Fayl khaldan' : 'Invalid backup file');
        return;
      }

      onRestoreCampusBackup({
        classes: nextCampus.classes,
        faculty: nextCampus.faculty,
        students: nextCampus.students,
        timetable: nextCampus.timetable,
        attendance: nextCampus.attendance,
        grades: nextCampus.grades,
        transactions: nextCampus.transactions,
        announcements: nextCampus.announcements,
      });

      if (parsed.settings && adminBearerToken) {
        const merged: AdminPortalSettings = {
          ...DEFAULT_ADMIN_PORTAL_SETTINGS,
          ...draft,
          ...parsed.settings,
        };
        await persistDraft(merged);
      }
      onToast(so ? 'Waa la soo celiyay' : 'Backup restored');
    } catch {
      onToast(so ? 'Faylka lama akhriyi karo' : 'Unable to read file');
    }
  };

  const handleConfirmResetData = async () => {
    setResetting(true);
    try {
      await onResetCampusData();
      setResetConfirmOpen(false);
    } finally {
      setResetting(false);
    }
  };

  const activeLocksCount = [
    !draft.allowTeacherLogin,
    !draft.allowStudentLogin,
    !draft.teachersCanEditSubjects,
    !draft.examGradingOpen,
    !draft.teachersCanTakeAttendance,
    !draft.publishResultsToStudents,
  ].filter(Boolean).length;

  return (
    <div className="space-y-5">
      <div className="bg-[#0F2547] text-white rounded-2xl p-4 sm:p-5 border-b-2 border-[#F97316] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F97316] text-white flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-extrabold text-base">
              {so ? 'Maamulka Guud (Admin)' : 'Admin Control'}
            </h2>
            <p className="text-xs text-white/75">
              {so ? 'Xakamee dhammaan awoodaha app-ka' : 'Manage portal locks, exams & backups'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1.5 rounded-xl bg-[#173463] text-white tabular-nums">
            {activeLocksCount === 0
              ? so
                ? 'Furan'
                : 'All Open'
              : so
                ? `${activeLocksCount} Xiran`
                : `${activeLocksCount} Locked`}
          </span>
          {adminBearerToken && (
            <span className="px-3 py-1.5 rounded-xl bg-[#3BA54C] text-white flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{so ? 'Admin' : 'Verified'}</span>
            </span>
          )}
        </div>
      </div>

      {!adminBearerToken ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 max-w-md space-y-3">
          <h3 className="font-display font-bold text-sm text-[#0F2547] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#F97316]" />
            <span>{so ? 'Fur Maamulka' : 'Verify Admin'}</span>
          </h3>
          <form onSubmit={(e) => void handleUnlock(e)} className="space-y-3">
            <input
              type="text"
              value={unlockUsername}
              onChange={(e) => setUnlockUsername(e.target.value)}
              required
              placeholder="Username"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono text-[#0A1931]"
            />
            <input
              type="password"
              value={unlockPassword}
              onChange={(e) => setUnlockPassword(e.target.value)}
              required
              placeholder="Password"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#0A1931]"
            />
            {authStatus && !authStatus.adminConfigured && (
              <input
                type="password"
                value={unlockConfirm}
                onChange={(e) => setUnlockConfirm(e.target.value)}
                required
                placeholder="Confirm Password"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#0A1931]"
              />
            )}
            {unlockError && <p className="text-xs font-semibold text-red-600">{unlockError}</p>}
            <button
              type="submit"
              disabled={unlocking}
              className="px-4 py-2 rounded-xl bg-[#0F2547] hover:bg-[#173463] disabled:opacity-60 text-white text-xs font-bold"
            >
              {unlocking ? '...' : so ? 'Fur' : 'Unlock'}
            </button>
          </form>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSaveForm(e)} className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
              <h3 className="font-display font-bold text-sm text-[#0F2547]">
                {so ? 'Gelitaanka Portal-lada' : 'Portal Access'}
              </h3>

              <ControlToggleRow
                title={so ? 'Gelitaanka Macallinka' : 'Teacher Login'}
                hint={so ? 'Oggolow ama xir soo-galista' : 'Allow teacher sign-in'}
                enabled={draft.allowTeacherLogin}
                enabledLabel={so ? 'Furan' : 'Open'}
                disabledLabel={so ? 'Xiran' : 'Locked'}
                onToggle={() =>
                  setDraft((prev) => ({ ...prev, allowTeacherLogin: !prev.allowTeacherLogin }))
                }
              />

              <ControlToggleRow
                title={so ? 'Gelitaanka Ardayga' : 'Student Login'}
                hint={so ? 'Oggolow ama xir soo-galista' : 'Allow student sign-in'}
                enabled={draft.allowStudentLogin}
                enabledLabel={so ? 'Furan' : 'Open'}
                disabledLabel={so ? 'Xiran' : 'Locked'}
                onToggle={() =>
                  setDraft((prev) => ({ ...prev, allowStudentLogin: !prev.allowStudentLogin }))
                }
              />

              <div className="pt-1">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#0F2547] mb-1">
                  <Megaphone className="w-3.5 h-3.5 text-[#F97316]" />
                  <span>{so ? 'Ogeysiis Guud' : 'Top Banner'}</span>
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={draft.maintenanceBanner}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, maintenanceBanner: e.target.value }))
                  }
                  placeholder={so ? 'Ogeysiis kooban...' : 'Optional notice across portals...'}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
              <h3 className="font-display font-bold text-sm text-[#0F2547]">
                {so ? 'Awoodaha & Imtixaanka' : 'Permissions'}
              </h3>

              <ControlToggleRow
                title={so ? 'Maaddooyinka Macallinka' : 'Teacher Subjects'}
                hint={so ? 'Beddelka maaddooyinka' : 'Self-edit taught subjects'}
                enabled={draft.teachersCanEditSubjects}
                enabledLabel={so ? 'Furan' : 'Allowed'}
                disabledLabel={so ? 'Admin' : 'Admin Only'}
                onToggle={() =>
                  setDraft((prev) => ({
                    ...prev,
                    teachersCanEditSubjects: !prev.teachersCanEditSubjects,
                  }))
                }
              />

              <ControlToggleRow
                title={so ? 'Dhibcaha Imtixaanka' : 'Exam Marks'}
                hint={so ? 'Gelinta dhibcaha macallinka' : 'Teacher mark entry'}
                enabled={draft.examGradingOpen}
                enabledLabel={so ? 'Furan' : 'Open'}
                disabledLabel={so ? 'Xiran' : 'Locked'}
                onToggle={() =>
                  setDraft((prev) => ({ ...prev, examGradingOpen: !prev.examGradingOpen }))
                }
              />

              <ControlToggleRow
                title={so ? 'Qorista Xaadirista' : 'Attendance Roll'}
                hint={so ? 'Qorista xaadirista maalinlaha' : 'Teacher daily roll call'}
                enabled={draft.teachersCanTakeAttendance}
                enabledLabel={so ? 'Furan' : 'Open'}
                disabledLabel={so ? 'Xiran' : 'Locked'}
                onToggle={() =>
                  setDraft((prev) => ({
                    ...prev,
                    teachersCanTakeAttendance: !prev.teachersCanTakeAttendance,
                  }))
                }
              />

              <ControlToggleRow
                title={so ? 'Natiijooyinka Ardayda' : 'Student Results'}
                hint={so ? 'Muuqashada dhibcaha ardayga' : 'Show scores & report cards'}
                enabled={draft.publishResultsToStudents}
                enabledLabel={so ? 'Muuqda' : 'Visible'}
                disabledLabel={so ? 'Qarsan' : 'Hidden'}
                onToggle={() =>
                  setDraft((prev) => ({
                    ...prev,
                    publishResultsToStudents: !prev.publishResultsToStudents,
                  }))
                }
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-[#0F2547]">
                {so ? 'Kulliyadda & Xilliga' : 'College & Term'}
              </h3>
              <button
                type="button"
                onClick={() => void handleResetSettingsDefaults()}
                className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600"
              >
                {so ? 'Caadi' : 'Defaults'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                  {so ? 'Magaca' : 'College Name'}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={draft.collegeName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, collegeName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                  {so ? 'Goobta' : 'Location'}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={draft.campusLocation}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, campusLocation: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                  {so ? 'Xilliga' : 'Term Label'}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={draft.activeTermLabel}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, activeTermLabel: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                  {so ? 'Imtixaanka' : 'Exam Term'}
                </label>
                <select
                  value={draft.defaultExamTerm}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      defaultExamTerm: e.target.value as ExamTerm,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-[#0F2547] bg-[#F4F7FB]"
                >
                  {EXAM_TERMS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                {isDirty ? (so ? 'Isbeddel cusub' : 'Unsaved changes') : so ? 'Waa kaydsan' : 'Saved'}
              </span>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? '...' : so ? 'Kaydi' : 'Save'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <h3 className="font-display font-bold text-sm text-[#0F2547]">
            {so ? 'Kaydinta Xogta (Backup)' : 'Data Backup'}
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="px-3.5 py-2 rounded-xl bg-[#0F2547] hover:bg-[#173463] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#F97316]" />
              <span>{so ? 'Soo Deji' : 'Export'}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#F97316] hover:bg-[#FFF7ED] text-[#0F2547] text-xs font-bold flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-[#F97316]" />
              <span>{so ? 'Soo Celi' : 'Restore'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleRestoreFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{so ? 'Dib u Celi' : 'Reset'}</span>
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <h3 className="font-display font-bold text-sm text-[#0F2547]">
            {so ? 'Qaybaha' : 'Modules'}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="p-2.5 rounded-xl bg-[#F4F7FB] hover:bg-[#FFF7ED] border border-slate-200 hover:border-[#F97316] text-[#0F2547] flex flex-col items-center gap-1"
            >
              <KeyRound className="w-4 h-4 text-[#F97316]" />
              <span>{so ? 'Logins' : 'Logins'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="p-2.5 rounded-xl bg-[#F4F7FB] hover:bg-[#FFF7ED] border border-slate-200 hover:border-[#F97316] text-[#0F2547] flex flex-col items-center gap-1"
            >
              <GraduationCap className="w-4 h-4 text-[#F97316]" />
              <span>{so ? 'Ardayda' : 'Students'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('teachers')}
              className="p-2.5 rounded-xl bg-[#F4F7FB] hover:bg-[#FFF7ED] border border-slate-200 hover:border-[#F97316] text-[#0F2547] flex flex-col items-center gap-1"
            >
              <Users className="w-4 h-4 text-[#F97316]" />
              <span>{so ? 'Macallin' : 'Teachers'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="p-2.5 rounded-xl bg-[#F4F7FB] hover:bg-[#FFF7ED] border border-slate-200 hover:border-[#F97316] text-[#0F2547] flex flex-col items-center gap-1"
            >
              <BookOpen className="w-4 h-4 text-[#F97316]" />
              <span>{so ? 'Maaddo' : 'Subjects'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="p-2.5 rounded-xl bg-[#F4F7FB] hover:bg-[#FFF7ED] border border-slate-200 hover:border-[#F97316] text-[#0F2547] flex flex-col items-center gap-1"
            >
              <CalendarDays className="w-4 h-4 text-[#F97316]" />
              <span>{so ? 'Jadwal' : 'Timetable'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="p-2.5 rounded-xl bg-[#F4F7FB] hover:bg-[#FFF7ED] border border-slate-200 hover:border-[#F97316] text-[#0F2547] flex flex-col items-center gap-1"
            >
              <ClipboardCheck className="w-4 h-4 text-[#F97316]" />
              <span>{so ? 'Xaadiris' : 'Roll Call'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('exams')}
              className="p-2.5 rounded-xl bg-[#F4F7FB] hover:bg-[#FFF7ED] border border-slate-200 hover:border-[#F97316] text-[#0F2547] flex flex-col items-center gap-1"
            >
              <Award className="w-4 h-4 text-[#F97316]" />
              <span>{so ? 'Imtixaan' : 'Exams'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('fees')}
              className="p-2.5 rounded-xl bg-[#F4F7FB] hover:bg-[#FFF7ED] border border-slate-200 hover:border-[#F97316] text-[#0F2547] flex flex-col items-center gap-1"
            >
              <Wallet className="w-4 h-4 text-[#F97316]" />
              <span>{so ? 'Lacagta' : 'Fees'}</span>
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={resetConfirmOpen}
        title={so ? 'Dib u Celi Xogta?' : 'Reset Data?'}
        message={so ? 'Tani waxay soo celinaysaa xogta bilowga.' : 'Reset all campus data to defaults?'}
        confirmLabel={so ? 'Reset' : 'Reset'}
        cancelLabel={so ? 'Jooji' : 'Cancel'}
        busy={resetting}
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={handleConfirmResetData}
      />
    </div>
  );
};
