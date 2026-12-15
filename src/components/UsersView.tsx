import React, { useCallback, useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  fetchAuthStatus,
  fetchManagedCredentials,
  loginWithPortalCredentials,
  removeManagedCredential,
  saveManagedCredential,
  setupInitialAdmin,
  updateAdminCredentials,
  type AuthStatusResponse,
  type ManagedCredentialItem,
} from '../api/portalAuth';
import type { FacultyMember, Student } from '../types/smc';

interface UsersViewProps {
  students: Student[];
  faculty: FacultyMember[];
  adminBearerToken: string | null;
  onAdminBearerToken: (token: string) => void;
  onToast: (text: string) => void;
}

export const UsersView: React.FC<UsersViewProps> = ({
  students,
  faculty,
  adminBearerToken,
  onAdminBearerToken,
  onToast,
}) => {

  // Server Credential Manager state
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [unlockUsername, setUnlockUsername] = useState('admin');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockConfirm, setUnlockConfirm] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const [envManaged, setEnvManaged] = useState(false);
  const [adminUsername, setAdminUsername] = useState('admin');
  const [accounts, setAccounts] = useState<ManagedCredentialItem[]>([]);
  const [loadingCreds, setLoadingCreds] = useState(false);

  // Create/Update member credential form
  const [credRole, setCredRole] = useState<'teacher' | 'student'>('teacher');
  const [credLinkedId, setCredLinkedId] = useState(faculty[0]?.id || '');
  const [credUsername, setCredUsername] = useState(faculty[0]?.id || '');
  const [credPassword, setCredPassword] = useState('');
  const [showCredPassword, setShowCredPassword] = useState(false);
  const [savingCred, setSavingCred] = useState(false);

  // Update Admin username/password form
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [currentAdminPassword, setCurrentAdminPassword] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [showAdminPasswords, setShowAdminPasswords] = useState(false);
  const [savingAdminCred, setSavingAdminCred] = useState(false);

  const loadCredentials = useCallback(
    async (token: string) => {
      setLoadingCreds(true);
      try {
        const res = await fetchManagedCredentials(token);
        setEnvManaged(res.envManaged);
        setAdminUsername(res.adminUsername || 'admin');
        setNewAdminUsername(res.adminUsername || 'admin');
        setAccounts(res.accounts);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Unable to load credentials');
      } finally {
        setLoadingCreds(false);
      }
    },
    [onToast],
  );

  useEffect(() => {
    if (adminBearerToken) {
      void loadCredentials(adminBearerToken);
      return;
    }
    fetchAuthStatus()
      .then(setAuthStatus)
      .catch(() => setAuthStatus({ adminConfigured: true, envManaged: false }));
  }, [adminBearerToken, loadCredentials]);

  useEffect(() => {
    if (credRole === 'teacher') {
      const firstId = faculty[0]?.id || '';
      setCredLinkedId(firstId);
      setCredUsername(firstId);
    } else {
      const firstId = students[0]?.id || '';
      setCredLinkedId(firstId);
      setCredUsername(firstId);
    }
  }, [credRole, faculty, students]);

  const handleUnlockOrSetupAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError(null);
    const cleanUser = unlockUsername.trim();
    if (!cleanUser || !unlockPassword) {
      setUnlockError('Enter Admin username and password.');
      return;
    }

    setUnlocking(true);
    try {
      if (authStatus && !authStatus.adminConfigured) {
        if (unlockPassword.length < 6) {
          setUnlockError('Password must be at least 6 characters.');
          setUnlocking(false);
          return;
        }
        if (unlockPassword !== unlockConfirm) {
          setUnlockError('Passwords do not match.');
          setUnlocking(false);
          return;
        }
        const session = await setupInitialAdmin(cleanUser, unlockPassword);
        onAdminBearerToken(session.token);
        onToast('Admin username and password created');
      } else {
        const session = await loginWithPortalCredentials(
          'admin',
          cleanUser,
          unlockPassword,
        );
        onAdminBearerToken(session.token);
        onToast('Credential manager unlocked');
      }
      setUnlockPassword('');
      setUnlockConfirm('');
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setUnlocking(false);
    }
  };

  const handleSaveMemberCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminBearerToken) return;
    const member =
      credRole === 'teacher'
        ? faculty.find((f) => f.id === credLinkedId)
        : students.find((s) => s.id === credLinkedId);
    if (!member) {
      onToast('Select a valid Teacher or Student first');
      return;
    }
    if (credPassword.length < 6) {
      onToast('Password must be at least 6 characters');
      return;
    }

    setSavingCred(true);
    try {
      await saveManagedCredential(adminBearerToken, {
        username: credUsername.trim(),
        password: credPassword,
        role: credRole,
        linkedId: member.id,
        displayName: member.name,
      });
      setCredPassword('');
      onToast(`Login saved for ${credUsername.trim()}`);
      await loadCredentials(adminBearerToken);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save login');
    } finally {
      setSavingCred(false);
    }
  };

  const handleDeleteMemberCredential = async (username: string) => {
    if (!adminBearerToken) return;
    try {
      await removeManagedCredential(adminBearerToken, username);
      onToast(`Removed login for ${username}`);
      await loadCredentials(adminBearerToken);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to remove login');
    }
  };

  const handleUpdateAdminAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminBearerToken) return;
    if (newAdminPassword.length < 6) {
      onToast('New password must be at least 6 characters');
      return;
    }
    setSavingAdminCred(true);
    try {
      const updated = await updateAdminCredentials(adminBearerToken, {
        currentPassword: currentAdminPassword,
        newUsername: newAdminUsername.trim(),
        newPassword: newAdminPassword,
      });
      onAdminBearerToken(updated.token);
      setAdminUsername(updated.user.username);
      setCurrentAdminPassword('');
      setNewAdminPassword('');
      onToast('Admin username and password updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update Admin login');
    } finally {
      setSavingAdminCred(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0F2547] text-[#F97316] flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display font-bold text-base text-[#0F2547]">
              Logins &amp; Passwords
            </h2>
            <p className="text-xs text-slate-500">
              Admin, Teacher &amp; Student access
            </p>
          </div>
        </div>
        {adminBearerToken && (
          <span className="text-xs font-bold text-[#3BA54C] bg-[#3BA54C]/10 px-3 py-1 rounded-xl">
            {accounts.length} Logins
          </span>
        )}
      </div>

      {!adminBearerToken ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 max-w-md">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 rounded-xl bg-[#FFF7ED] text-[#F97316] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <h3 className="font-display font-bold text-sm text-[#0F2547]">
              {authStatus && !authStatus.adminConfigured
                ? 'Setup Admin Login'
                : 'Unlock Accounts'}
            </h3>
          </div>

          <form onSubmit={(e) => void handleUnlockOrSetupAdmin(e)} className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                Admin Username
              </label>
              <input
                type="text"
                value={unlockUsername}
                onChange={(e) => setUnlockUsername(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono text-[#0A1931] focus:outline-none focus:border-[#F97316]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                {authStatus && !authStatus.adminConfigured
                  ? 'New Admin Password (min 6 chars)'
                  : 'Admin Password'}
              </label>
              <input
                type="password"
                value={unlockPassword}
                onChange={(e) => setUnlockPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#0A1931] focus:outline-none focus:border-[#F97316]"
              />
            </div>
            {authStatus && !authStatus.adminConfigured && (
              <div>
                <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={unlockConfirm}
                  onChange={(e) => setUnlockConfirm(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                />
              </div>
            )}
            {unlockError && (
              <p className="text-xs font-semibold text-red-600">{unlockError}</p>
            )}
            <button
              type="submit"
              disabled={unlocking}
              className="px-4 py-2 rounded-xl bg-[#0F2547] hover:bg-[#173463] disabled:opacity-60 text-white text-xs font-bold"
            >
              {unlocking ? '...' : authStatus && !authStatus.adminConfigured ? 'Save' : 'Unlock'}
            </button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-display font-bold text-sm text-[#0F2547]">
              Create / Reset Login
            </h3>
            <form onSubmit={(e) => void handleSaveMemberCredential(e)} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                    Portal Role
                  </label>
                  <select
                    value={credRole}
                    onChange={(e) => setCredRole(e.target.value as 'teacher' | 'student')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0F2547] bg-[#F4F7FB]"
                  >
                    <option value="teacher">Teacher</option>
                    <option value="student">Student</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                    {credRole === 'teacher' ? 'Select Teacher' : 'Select Student'}
                  </label>
                  <select
                    value={credLinkedId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setCredLinkedId(nextId);
                      setCredUsername(nextId);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#0A1931] bg-white"
                  >
                    {credRole === 'teacher'
                      ? faculty.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.id} · {f.name}
                          </option>
                        ))
                      : students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.id} · {s.name}
                          </option>
                        ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                    Login Username
                  </label>
                  <input
                    type="text"
                    value={credUsername}
                    onChange={(e) => setCredUsername(e.target.value)}
                    placeholder={credRole === 'teacher' ? 'FAC-101' : 'SMC-001'}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                    Password (min 6 chars)
                  </label>
                  <div className="relative">
                    <input
                      type={showCredPassword ? 'text' : 'password'}
                      value={credPassword}
                      onChange={(e) => setCredPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 text-xs text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCredPassword((v) => !v)}
                      aria-label={showCredPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0F2547]"
                    >
                      {showCredPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingCred}
                className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{savingCred ? '...' : 'Save Login'}</span>
              </button>
            </form>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-[#0F2547]">
                Admin Account
              </h3>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-[#F4F7FB] text-[#0F2547] font-bold">
                {adminUsername}
              </span>
            </div>

            {envManaged ? (
              <p className="text-xs text-slate-600 bg-[#F4F7FB] rounded-xl p-3 border border-slate-200">
                Managed via environment secrets (<span className="font-mono font-semibold">ADMIN_USERNAME</span> /{' '}
                <span className="font-mono font-semibold">ADMIN_PASSCODE</span>).
              </p>
            ) : (
              <form onSubmit={(e) => void handleUpdateAdminAccount(e)} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                      New Username
                    </label>
                    <input
                      type="text"
                      value={newAdminUsername}
                      onChange={(e) => setNewAdminUsername(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                      Current Password
                    </label>
                    <input
                      type={showAdminPasswords ? 'text' : 'password'}
                      value={currentAdminPassword}
                      onChange={(e) => setCurrentAdminPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#0F2547] mb-1">
                    New Password (min 6)
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPasswords ? 'text' : 'password'}
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 text-xs text-[#0A1931] focus:outline-none focus:border-[#F97316]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPasswords((v) => !v)}
                      aria-label={showAdminPasswords ? 'Hide passwords' : 'Show passwords'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0F2547]"
                    >
                      {showAdminPasswords ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingAdminCred}
                  className="px-4 py-2 rounded-xl bg-[#0F2547] hover:bg-[#173463] disabled:opacity-60 text-white text-xs font-bold"
                >
                  {savingAdminCred ? '...' : 'Update'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {adminBearerToken && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display font-bold text-xs text-[#0F2547] uppercase tracking-wide">
              Active Logins
            </h3>
            {loadingCreds && (
              <span className="text-xs text-slate-400">...</span>
            )}
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Username</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Name</th>
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {accounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No Teacher or Student logins yet.
                  </td>
                </tr>
              ) : (
                accounts.map((acc) => (
                  <tr key={acc.username} className="hover:bg-[#F4F7FB]/60">
                    <td className="py-2.5 px-4 font-mono font-bold text-[#0F2547]">
                      {acc.username}
                    </td>
                    <td className="py-2.5 px-4 capitalize font-semibold text-slate-700">
                      {acc.role}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-[#0A1931]">
                      {acc.displayName}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500">
                      {acc.linkedId}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDeleteMemberCredential(acc.username)}
                        aria-label={`Delete login for ${acc.username}`}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

    </div>
  );
};
