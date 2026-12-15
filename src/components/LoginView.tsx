import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Languages,
  Lock,
  Presentation,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_ADMIN_PORTAL_SETTINGS,
  fetchAuthStatus,
  loginWithPortalCredentials,
  setupInitialAdmin,
  type AuthStatusResponse,
  type PortalSession,
} from '../api/portalAuth';
import { TRANSLATIONS, type Translations } from '../i18n/translations';
import type { AdminPortalSettings, Language, PortalRole } from '../types/smc';
import { PWAInstallButton } from './PWAInstallButton';
import { SmcLogoSvg } from './SmcLogoSvg';

interface LoginViewProps {
  onCredentialSignIn: (session: PortalSession) => void;
  portalSettings?: AdminPortalSettings;
  language?: Language;
  t?: Translations;
  onToggleLanguage?: (lang: Language) => void;
}

const USERNAME_PLACEHOLDERS: Record<PortalRole, string> = {
  admin: 'admin',
  teacher: 'FAC-101',
  student: 'SMC-001',
};

export const LoginView: React.FC<LoginViewProps> = ({
  onCredentialSignIn,
  portalSettings = DEFAULT_ADMIN_PORTAL_SETTINGS,
  language = 'en',
  t = TRANSLATIONS.en,
  onToggleLanguage,
}) => {
  const [selectedRole, setSelectedRole] = useState<PortalRole>('admin');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse>({
    adminConfigured: true,
    envManaged: false,
  });
  const [statusLoaded, setStatusLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAuthStatus()
      .then((status) => {
        if (active) {
          setAuthStatus(status);
          setStatusLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setStatusLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const isFirstRunAdminSetup =
    statusLoaded && selectedRole === 'admin' && !authStatus.adminConfigured;
  const isRolePausedByAdmin =
    (selectedRole === 'teacher' && !portalSettings.allowTeacherLogin) ||
    (selectedRole === 'student' && !portalSettings.allowStudentLogin);

  const handleRoleChange = (role: PortalRole) => {
    setSelectedRole(role);
    setFormError(null);
    setPassword('');
    setConfirmPassword('');
    if (role === 'admin') {
      setUsername('admin');
    } else {
      setUsername('');
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanUsername = username.trim();

    if (!cleanUsername) {
      setFormError(
        language === 'so'
          ? 'Fadlan geli Username ama ID-gaaga'
          : 'Please enter your username or ID',
      );
      return;
    }

    if (isFirstRunAdminSetup) {
      if (password.length < 6) {
        setFormError(
          language === 'so'
            ? 'Password-ku waa inuu noqdaa ugu yaraan 6 xaraf'
            : 'Password must be at least 6 characters',
        );
        return;
      }
      if (password !== confirmPassword) {
        setFormError(
          language === 'so'
            ? 'Labada password isma laha'
            : 'Passwords do not match',
        );
        return;
      }
      setSubmitting(true);
      try {
        const session = await setupInitialAdmin(cleanUsername, password);
        setAuthStatus({ adminConfigured: true, envManaged: false });
        onCredentialSignIn(session);
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'Failed to configure Admin account',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setFormError(
        language === 'so'
          ? 'Fadlan geli password-kaaga'
          : 'Please enter your password',
      );
      return;
    }

    setSubmitting(true);
    try {
      const session = await loginWithPortalCredentials(
        selectedRole,
        cleanUsername,
        password,
      );
      onCredentialSignIn(session);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : language === 'so'
            ? 'Username ama password-ka waa khalad'
            : 'Invalid username or password',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const usernameLabel =
    selectedRole === 'admin'
      ? language === 'so'
        ? 'Username-ka Admin'
        : 'Admin Username'
      : language === 'so'
        ? 'Username / ID'
        : 'Username / ID';

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#0F2547]">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200/20">
        <div className="bg-[#0F2547] pt-5 pb-6 px-6 text-center text-white border-b-2 border-[#F97316] relative">
          {onToggleLanguage && (
            <div className="flex justify-end mb-2">
              <div className="inline-flex items-center rounded-lg border border-white/20 bg-[#173463] p-0.5 text-[11px] font-bold">
                <Languages className="w-3.5 h-3.5 text-[#F97316] mx-1.5" />
                <button
                  type="button"
                  onClick={() => onToggleLanguage('en')}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    language === 'en' ? 'bg-[#F97316] text-white' : 'text-white/75 hover:text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLanguage('so')}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    language === 'so' ? 'bg-[#F97316] text-white' : 'text-white/75 hover:text-white'
                  }`}
                >
                  SO
                </button>
              </div>
            </div>
          )}

          <div className="w-24 h-24 mx-auto mb-3 bg-white rounded-full shadow-lg overflow-hidden">
            <SmcLogoSvg />
          </div>
          <h1 className="font-display font-extrabold text-xl tracking-wide text-balance">
            {portalSettings.collegeName || t.collegeName}
          </h1>
          <p className="text-xs text-[#F97316] font-semibold tracking-wider mt-1">
            {portalSettings.campusLocation || t.location}
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          {portalSettings.maintenanceBanner && (
            <div className="p-3 rounded-xl bg-[#FFF7ED] border border-[#F97316]/40 text-xs font-semibold text-[#0F2547]">
              {portalSettings.maintenanceBanner}
            </div>
          )}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => handleRoleChange('admin')}
              className={`group p-3 rounded-xl border transition-colors flex flex-col items-center gap-1.5 ${
                selectedRole === 'admin'
                  ? 'border-[#F97316] bg-[#FFF7ED]'
                  : 'border-slate-200 hover:border-[#F97316] hover:bg-[#FFF7ED]'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                  selectedRole === 'admin'
                    ? 'bg-[#F97316] text-white'
                    : 'bg-[#0F2547] text-white group-hover:bg-[#F97316]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-[#0F2547] whitespace-nowrap">
                Admin
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleRoleChange('teacher')}
              className={`group p-3 rounded-xl border transition-colors flex flex-col items-center gap-1.5 ${
                selectedRole === 'teacher'
                  ? 'border-[#F97316] bg-[#FFF7ED]'
                  : 'border-slate-200 hover:border-[#F97316] hover:bg-[#FFF7ED]'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                  selectedRole === 'teacher'
                    ? 'bg-[#F97316] text-white'
                    : 'bg-[#0F2547] text-white group-hover:bg-[#F97316]'
                }`}
              >
                <Presentation className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-[#0F2547] whitespace-nowrap">
                Teacher
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleRoleChange('student')}
              className={`group p-3 rounded-xl border transition-colors flex flex-col items-center gap-1.5 ${
                selectedRole === 'student'
                  ? 'border-[#F97316] bg-[#FFF7ED]'
                  : 'border-slate-200 hover:border-[#F97316] hover:bg-[#FFF7ED]'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                  selectedRole === 'student'
                    ? 'bg-[#F97316] text-white'
                    : 'bg-[#0F2547] text-white group-hover:bg-[#F97316]'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-[#0F2547] whitespace-nowrap">
                Student
              </span>
            </button>
          </div>

          {isFirstRunAdminSetup && (
            <div className="p-2.5 rounded-xl bg-[#FFF7ED] border border-[#F97316]/40 text-xs font-semibold text-[#0F2547] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#F97316] shrink-0" />
              <span>
                {language === 'so'
                  ? 'Samee Username & Password Admin'
                  : 'First-Run Admin Setup'}
              </span>
            </div>
          )}

          <form onSubmit={(e) => void handleFormSubmit(e)} className="space-y-3">
            <div>
              <label
                htmlFor="portal-username"
                className="block text-[11px] font-bold text-[#0F2547] mb-1"
              >
                {usernameLabel}
              </label>
              <input
                id="portal-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setFormError(null);
                }}
                placeholder={USERNAME_PLACEHOLDERS[selectedRole]}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono text-[#0A1931] focus:outline-none focus:border-[#F97316]"
              />
            </div>

            <div>
              <label
                htmlFor="portal-password"
                className="block text-[11px] font-bold text-[#0F2547] mb-1"
              >
                {isFirstRunAdminSetup
                  ? language === 'so'
                    ? 'Samee Password Cusub (ugu yaraan 6 xaraf)'
                    : 'Create Admin Password (min 6 characters)'
                  : language === 'so'
                    ? 'Password-ka'
                    : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="portal-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isFirstRunAdminSetup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="••••••••"
                  required
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0F2547] p-1"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {isFirstRunAdminSetup && (
              <div>
                <label
                  htmlFor="portal-password-confirm"
                  className="block text-[11px] font-bold text-[#0F2547] mb-1"
                >
                  {language === 'so' ? 'Ku celi Password-ka' : 'Confirm Password'}
                </label>
                <input
                  id="portal-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="••••••••"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                />
              </div>
            )}

            {formError && (
              <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {formError}
              </p>
            )}

            {selectedRole !== 'admin' && !isRolePausedByAdmin && (
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                <span>
                  {language === 'so'
                    ? 'Ka hel username & password Maamulka.'
                    : 'Issued by Admin in Accounts.'}
                </span>
              </p>
            )}

            {isRolePausedByAdmin && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-xs font-semibold text-[#0F2547] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#F97316] shrink-0" />
                <span>
                  {language === 'so'
                    ? 'Qaybtan waa la hakiyay.'
                    : 'Paused by Admin.'}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || isRolePausedByAdmin}
              className="w-full py-2.5 px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 disabled:cursor-not-allowed text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <span>
                {submitting
                  ? '...'
                  : isFirstRunAdminSetup
                    ? language === 'so'
                      ? 'Kaydi & Gal'
                      : 'Save & Sign In'
                    : language === 'so'
                      ? 'Gal'
                      : 'Sign In'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <PWAInstallButton language={language} variant="login" />
        </div>
      </div>
    </div>
  );
};
