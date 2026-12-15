import type { AdminPortalSettings, PortalRole } from '../types/smc';

export const DEFAULT_ADMIN_PORTAL_SETTINGS: AdminPortalSettings = {
  allowTeacherLogin: true,
  allowStudentLogin: true,
  teachersCanEditSubjects: true,
  examGradingOpen: true,
  teachersCanTakeAttendance: true,
  publishResultsToStudents: true,
  collegeName: 'Skylight Modern College',
  campusLocation: 'Baidoa · Somalia',
  activeTermLabel: 'Term 1 · 2026',
  defaultExamTerm: 'Term 1',
  maintenanceBanner: '',
};

export interface PortalSessionUser {
  username: string;
  role: PortalRole;
  displayName: string;
  linkedId?: string;
}

export interface PortalSession {
  token: string;
  user: PortalSessionUser;
}

export interface AuthStatusResponse {
  adminConfigured: boolean;
  envManaged: boolean;
}

export interface ManagedCredentialItem {
  username: string;
  role: 'teacher' | 'student';
  linkedId: string;
  displayName: string;
  updatedAt: string;
}

export interface CredentialsListResponse {
  envManaged: boolean;
  adminUsername: string;
  accounts: ManagedCredentialItem[];
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  const res = await fetch('/api/auth/status');
  return parseJsonOrThrow<AuthStatusResponse>(res);
}

export async function fetchPortalSettings(): Promise<AdminPortalSettings> {
  const res = await fetch('/api/settings');
  return parseJsonOrThrow<AdminPortalSettings>(res);
}

export async function saveAdminPortalSettings(
  token: string,
  settings: AdminPortalSettings,
): Promise<AdminPortalSettings> {
  const res = await fetch('/api/admin/settings', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(settings),
  });
  return parseJsonOrThrow<AdminPortalSettings>(res);
}

export async function setupInitialAdmin(
  username: string,
  password: string,
): Promise<PortalSession> {
  const res = await fetch('/api/auth/admin-setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseJsonOrThrow<PortalSession>(res);
}

export async function loginWithPortalCredentials(
  role: PortalRole,
  username: string,
  password: string,
): Promise<PortalSession> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, username, password }),
  });
  return parseJsonOrThrow<PortalSession>(res);
}

export async function fetchManagedCredentials(
  token: string,
): Promise<CredentialsListResponse> {
  const res = await fetch('/api/auth/credentials', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonOrThrow<CredentialsListResponse>(res);
}

export async function saveManagedCredential(
  token: string,
  payload: {
    username: string;
    password: string;
    role: 'teacher' | 'student';
    linkedId: string;
    displayName: string;
  },
): Promise<{ credential: ManagedCredentialItem }> {
  const res = await fetch('/api/auth/credentials', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ credential: ManagedCredentialItem }>(res);
}

export async function removeManagedCredential(
  token: string,
  username: string,
): Promise<void> {
  const res = await fetch(
    `/api/auth/credentials/${encodeURIComponent(username)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function updateAdminCredentials(
  token: string,
  payload: {
    currentPassword: string;
    newUsername: string;
    newPassword: string;
  },
): Promise<PortalSession> {
  const res = await fetch('/api/auth/admin-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<PortalSession>(res);
}
