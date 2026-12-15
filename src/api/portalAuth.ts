import type { AdminPortalSettings, ExamTerm, PortalRole } from '../types/smc';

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

const LOCAL_CREDENTIALS_KEY = 'smc_portal_credentials_v1';
const LOCAL_SETTINGS_KEY = 'smc_portal_settings_v1';
const USERNAME_REGEX = /^[a-zA-Z0-9_.@-]{2,64}$/;
const LINKED_ID_REGEX = /^[a-zA-Z0-9_-]{2,32}$/;
const VALID_EXAM_TERMS = new Set<ExamTerm>([
  'Term 1',
  'Midterm',
  'Final',
  'Semester 1',
  'Semester 2',
  'Semester 3',
]);
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

interface LocalAdminRecord {
  username: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface LocalAccountRecord {
  username: string;
  role: 'teacher' | 'student';
  linkedId: string;
  displayName: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface LocalCredentialStore {
  admin: LocalAdminRecord | null;
  accounts: Record<string, LocalAccountRecord>;
}

class ApiBackendUnavailableError extends Error {
  constructor(status?: number) {
    super(
      status
        ? `API backend unavailable (${status})`
        : 'API backend unavailable',
    );
    this.name = 'ApiBackendUnavailableError';
  }
}

function isJsonResponse(res: Response): boolean {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  return ct.includes('application/json');
}

function isUnavailableStatus(status: number): boolean {
  return status === 404 || status === 405 || status >= 500;
}

async function fetchApiJson<T>(
  input: string,
  init?: RequestInit,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(input, init);
  } catch {
    throw new ApiBackendUnavailableError();
  }

  if (isUnavailableStatus(res.status) || !isJsonResponse(res)) {
    throw new ApiBackendUnavailableError(res.status);
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

async function withLocalFallback<T>(
  apiCall: () => Promise<T>,
  fallbackCall: () => Promise<T> | T,
): Promise<T> {
  try {
    return await apiCall();
  } catch (err) {
    if (err instanceof ApiBackendUnavailableError) {
      return await fallbackCall();
    }
    throw err;
  }
}

function loadLocalStore(): LocalCredentialStore {
  try {
    const raw = localStorage.getItem(LOCAL_CREDENTIALS_KEY);
    if (!raw) return { admin: null, accounts: {} };
    const parsed = JSON.parse(raw) as Partial<LocalCredentialStore>;
    return {
      admin:
        parsed.admin && typeof parsed.admin.hash === 'string'
          ? parsed.admin
          : null,
      accounts:
        parsed.accounts && typeof parsed.accounts === 'object'
          ? parsed.accounts
          : {},
    };
  } catch {
    return { admin: null, accounts: {} };
  }
}

function saveLocalStore(store: LocalCredentialStore): void {
  localStorage.setItem(LOCAL_CREDENTIALS_KEY, JSON.stringify(store));
}

function sanitizeLocalSettings(
  raw: Partial<AdminPortalSettings>,
): AdminPortalSettings {
  const cleanStr = (
    val: unknown,
    fallback: string,
    minLen: number,
    maxLen: number,
  ) => {
    if (typeof val !== 'string') return fallback;
    const trimmed = val.trim().slice(0, maxLen);
    return trimmed.length >= minLen ? trimmed : fallback;
  };

  const term =
    typeof raw.defaultExamTerm === 'string' &&
    VALID_EXAM_TERMS.has(raw.defaultExamTerm as ExamTerm)
      ? (raw.defaultExamTerm as ExamTerm)
      : DEFAULT_ADMIN_PORTAL_SETTINGS.defaultExamTerm;

  return {
    allowTeacherLogin:
      typeof raw.allowTeacherLogin === 'boolean'
        ? raw.allowTeacherLogin
        : DEFAULT_ADMIN_PORTAL_SETTINGS.allowTeacherLogin,
    allowStudentLogin:
      typeof raw.allowStudentLogin === 'boolean'
        ? raw.allowStudentLogin
        : DEFAULT_ADMIN_PORTAL_SETTINGS.allowStudentLogin,
    teachersCanEditSubjects:
      typeof raw.teachersCanEditSubjects === 'boolean'
        ? raw.teachersCanEditSubjects
        : DEFAULT_ADMIN_PORTAL_SETTINGS.teachersCanEditSubjects,
    examGradingOpen:
      typeof raw.examGradingOpen === 'boolean'
        ? raw.examGradingOpen
        : DEFAULT_ADMIN_PORTAL_SETTINGS.examGradingOpen,
    teachersCanTakeAttendance:
      typeof raw.teachersCanTakeAttendance === 'boolean'
        ? raw.teachersCanTakeAttendance
        : DEFAULT_ADMIN_PORTAL_SETTINGS.teachersCanTakeAttendance,
    publishResultsToStudents:
      typeof raw.publishResultsToStudents === 'boolean'
        ? raw.publishResultsToStudents
        : DEFAULT_ADMIN_PORTAL_SETTINGS.publishResultsToStudents,
    collegeName: cleanStr(
      raw.collegeName,
      DEFAULT_ADMIN_PORTAL_SETTINGS.collegeName,
      2,
      80,
    ),
    campusLocation: cleanStr(
      raw.campusLocation,
      DEFAULT_ADMIN_PORTAL_SETTINGS.campusLocation,
      2,
      80,
    ),
    activeTermLabel: cleanStr(
      raw.activeTermLabel,
      DEFAULT_ADMIN_PORTAL_SETTINGS.activeTermLabel,
      2,
      60,
    ),
    defaultExamTerm: term,
    maintenanceBanner:
      typeof raw.maintenanceBanner === 'string'
        ? raw.maintenanceBanner.trim().slice(0, 240)
        : DEFAULT_ADMIN_PORTAL_SETTINGS.maintenanceBanner,
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt
        ? raw.updatedAt
        : new Date().toISOString(),
  };
}

function loadLocalSettings(): AdminPortalSettings {
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_ADMIN_PORTAL_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AdminPortalSettings>;
    return sanitizeLocalSettings(parsed);
  } catch {
    return { ...DEFAULT_ADMIN_PORTAL_SETTINGS };
  }
}

function saveLocalSettings(settings: AdminPortalSettings): void {
  localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return toHex(bytes);
}

async function deriveLocalHash(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const bits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(saltHex),
        iterations: 50000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return toHex(new Uint8Array(bits));
  }
  const combined = `${saltHex}:${password}`;
  let h1 = 0x811c9dc5;
  for (let i = 0; i < combined.length; i += 1) {
    h1 ^= combined.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0');
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function createLocalToken(user: PortalSessionUser): string {
  const payload = {
    ...user,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  return `local.${encoded}`;
}

function verifyLocalAdminToken(token: string): PortalSessionUser {
  if (!token.startsWith('local.')) {
    throw new Error('Session expired or invalid. Please sign in again.');
  }
  try {
    const encoded = token.slice(6);
    const json = decodeURIComponent(escape(atob(encoded)));
    const payload = JSON.parse(json) as PortalSessionUser & { exp?: number };
    if (
      !payload ||
      typeof payload.exp !== 'number' ||
      payload.exp < Date.now() ||
      payload.role !== 'admin'
    ) {
      throw new Error('Session expired or invalid.');
    }
    return {
      username: payload.username,
      role: payload.role,
      displayName: payload.displayName,
      linkedId: payload.linkedId,
    };
  } catch {
    throw new Error('Session expired or invalid. Please sign in again.');
  }
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  return withLocalFallback(
    () => fetchApiJson<AuthStatusResponse>('/api/auth/status'),
    () => {
      const store = loadLocalStore();
      return {
        adminConfigured: Boolean(store.admin),
        envManaged: false,
      };
    },
  );
}

export async function fetchPortalSettings(): Promise<AdminPortalSettings> {
  return withLocalFallback(
    () => fetchApiJson<AdminPortalSettings>('/api/settings'),
    () => loadLocalSettings(),
  );
}

export async function saveAdminPortalSettings(
  token: string,
  settings: AdminPortalSettings,
): Promise<AdminPortalSettings> {
  return withLocalFallback(
    () =>
      fetchApiJson<AdminPortalSettings>('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(settings),
      }),
    () => {
      verifyLocalAdminToken(token);
      const next = sanitizeLocalSettings({
        ...settings,
        updatedAt: new Date().toISOString(),
      });
      saveLocalSettings(next);
      return next;
    },
  );
}

export async function setupInitialAdmin(
  username: string,
  password: string,
): Promise<PortalSession> {
  return withLocalFallback(
    () =>
      fetchApiJson<PortalSession>('/api/auth/admin-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      }),
    async () => {
      const cleanUsername = username.trim();
      if (!USERNAME_REGEX.test(cleanUsername)) {
        throw new Error(
          'Username must be 2-64 characters using letters, numbers, dots, underscores, @, or hyphens.',
        );
      }
      if (password.length < 6 || password.length > 128) {
        throw new Error('Password must be between 6 and 128 characters.');
      }

      const store = loadLocalStore();
      if (store.admin) {
        throw new Error(
          'Admin credentials are already configured. Sign in instead.',
        );
      }

      const salt = generateSaltHex();
      const hash = await deriveLocalHash(password, salt);
      store.admin = {
        username: cleanUsername,
        salt,
        hash,
        updatedAt: new Date().toISOString(),
      };
      saveLocalStore(store);

      const user: PortalSessionUser = {
        username: cleanUsername,
        role: 'admin',
        displayName: 'SMC Administrator',
      };
      return { token: createLocalToken(user), user };
    },
  );
}

export async function loginWithPortalCredentials(
  role: PortalRole,
  username: string,
  password: string,
): Promise<PortalSession> {
  return withLocalFallback(
    () =>
      fetchApiJson<PortalSession>('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, username, password }),
      }),
    async () => {
      const cleanUsername = username.trim();
      if (
        !USERNAME_REGEX.test(cleanUsername) ||
        password.length === 0 ||
        password.length > 128
      ) {
        throw new Error('Enter a valid username and password.');
      }

      const store = loadLocalStore();
      if (role === 'admin') {
        if (!store.admin) {
          throw new Error(
            'Admin username and password have not been set up yet.',
          );
        }
        const userMatch =
          cleanUsername.toLowerCase() === store.admin.username.toLowerCase();
        const derived = await deriveLocalHash(password, store.admin.salt);
        const passMatch = constantTimeEquals(derived, store.admin.hash);
        if (!userMatch || !passMatch) {
          throw new Error('Invalid admin username or password.');
        }
        const user: PortalSessionUser = {
          username: store.admin.username,
          role: 'admin',
          displayName: 'SMC Administrator',
        };
        return { token: createLocalToken(user), user };
      }

      const settings = loadLocalSettings();
      if (role === 'teacher' && !settings.allowTeacherLogin) {
        throw new Error('Teacher portal login is currently paused by Admin.');
      }
      if (role === 'student' && !settings.allowStudentLogin) {
        throw new Error('Student portal login is currently paused by Admin.');
      }

      const account = store.accounts[cleanUsername.toLowerCase()];
      if (!account || account.role !== role) {
        throw new Error(
          'Invalid username/ID or password. Ask Admin if your password has not been created yet.',
        );
      }

      const derived = await deriveLocalHash(password, account.salt);
      if (!constantTimeEquals(derived, account.hash)) {
        throw new Error('Invalid username/ID or password.');
      }

      const user: PortalSessionUser = {
        username: account.username,
        role: account.role,
        displayName: account.displayName,
        linkedId: account.linkedId,
      };
      return { token: createLocalToken(user), user };
    },
  );
}

export async function fetchManagedCredentials(
  token: string,
): Promise<CredentialsListResponse> {
  return withLocalFallback(
    () =>
      fetchApiJson<CredentialsListResponse>('/api/auth/credentials', {
        headers: { Authorization: `Bearer ${token}` },
      }),
    () => {
      verifyLocalAdminToken(token);
      const store = loadLocalStore();
      const accounts = Object.values(store.accounts)
        .map((acc) => ({
          username: acc.username,
          role: acc.role,
          linkedId: acc.linkedId,
          displayName: acc.displayName,
          updatedAt: acc.updatedAt,
        }))
        .sort((a, b) => a.username.localeCompare(b.username));

      return {
        envManaged: false,
        adminUsername: store.admin?.username || '',
        accounts,
      };
    },
  );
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
  return withLocalFallback(
    () =>
      fetchApiJson<{ credential: ManagedCredentialItem }>(
        '/api/auth/credentials',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        },
      ),
    async () => {
      verifyLocalAdminToken(token);
      const username = payload.username.trim();
      const linkedId = payload.linkedId.trim();
      const displayName = payload.displayName.trim();
      const password = payload.password;

      if (!USERNAME_REGEX.test(username)) {
        throw new Error(
          'Username must be 2-64 characters using letters, numbers, dots, underscores, @, or hyphens.',
        );
      }
      if (!LINKED_ID_REGEX.test(linkedId)) {
        throw new Error('Select a valid Student or Teacher ID.');
      }
      if (password.length < 6 || password.length > 128) {
        throw new Error('Password must be between 6 and 128 characters.');
      }
      if (displayName.length < 2 || displayName.length > 100) {
        throw new Error('Display name is required.');
      }

      const store = loadLocalStore();
      const salt = generateSaltHex();
      const hash = await deriveLocalHash(password, salt);
      const updatedAt = new Date().toISOString();

      store.accounts[username.toLowerCase()] = {
        username,
        role: payload.role,
        linkedId,
        displayName,
        salt,
        hash,
        updatedAt,
      };
      saveLocalStore(store);

      return {
        credential: {
          username,
          role: payload.role,
          linkedId,
          displayName,
          updatedAt,
        },
      };
    },
  );
}

export async function removeManagedCredential(
  token: string,
  username: string,
): Promise<void> {
  return withLocalFallback(
    async () => {
      await fetchApiJson<{ ok: boolean }>(
        `/api/auth/credentials/${encodeURIComponent(username)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
    },
    () => {
      verifyLocalAdminToken(token);
      const clean = username.trim();
      if (!USERNAME_REGEX.test(clean)) {
        throw new Error('Invalid username.');
      }
      const store = loadLocalStore();
      const key = clean.toLowerCase();
      if (!store.accounts[key]) {
        throw new Error('Credential not found.');
      }
      delete store.accounts[key];
      saveLocalStore(store);
    },
  );
}

export async function updateAdminCredentials(
  token: string,
  payload: {
    currentPassword: string;
    newUsername: string;
    newPassword: string;
  },
): Promise<PortalSession> {
  return withLocalFallback(
    () =>
      fetchApiJson<PortalSession>('/api/auth/admin-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }),
    async () => {
      verifyLocalAdminToken(token);
      const store = loadLocalStore();
      if (!store.admin) {
        throw new Error('Admin account not initialized.');
      }
      const currentDerived = await deriveLocalHash(
        payload.currentPassword,
        store.admin.salt,
      );
      if (!constantTimeEquals(currentDerived, store.admin.hash)) {
        throw new Error('Current password is incorrect.');
      }
      const newUsername = payload.newUsername.trim();
      if (!USERNAME_REGEX.test(newUsername)) {
        throw new Error('Invalid new username format.');
      }
      if (
        payload.newPassword.length < 6 ||
        payload.newPassword.length > 128
      ) {
        throw new Error('New password must be between 6 and 128 characters.');
      }

      const salt = generateSaltHex();
      const hash = await deriveLocalHash(payload.newPassword, salt);
      store.admin = {
        username: newUsername,
        salt,
        hash,
        updatedAt: new Date().toISOString(),
      };
      saveLocalStore(store);

      const user: PortalSessionUser = {
        username: newUsername,
        role: 'admin',
        displayName: 'SMC Administrator',
      };
      return { token: createLocalToken(user), user };
    },
  );
}
