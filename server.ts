import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const CREDENTIALS_STORE_PATH = path.resolve(__dirname, '.smc-credentials.json');
const SETTINGS_STORE_PATH = path.resolve(__dirname, '.smc-settings.json');
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const USERNAME_REGEX = /^[a-zA-Z0-9_.@-]{2,64}$/;
const LINKED_ID_REGEX = /^[a-zA-Z0-9_-]{2,32}$/;

type PortalRole = 'admin' | 'teacher' | 'student';

interface AdminCredentialRecord {
  username: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface PortalAccountRecord {
  username: string;
  role: 'teacher' | 'student';
  linkedId: string;
  displayName: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface CredentialStore {
  admin: AdminCredentialRecord | null;
  accounts: Record<string, PortalAccountRecord>;
}

interface SessionUser {
  username: string;
  role: PortalRole;
  displayName: string;
  linkedId?: string;
}

interface SessionPayload extends SessionUser {
  exp: number;
}

interface AuthenticatedRequest extends Request {
  authUser?: SessionUser;
}

function getEnvAdminConfig(): { username: string; passcode: string } {
  const passcode = (process.env.ADMIN_PASSCODE || '').trim();
  const username = (process.env.ADMIN_USERNAME || 'admin').trim();
  return { username, passcode };
}

function loadStore(): CredentialStore {
  try {
    if (!fs.existsSync(CREDENTIALS_STORE_PATH)) {
      return { admin: null, accounts: {} };
    }
    const raw = fs.readFileSync(CREDENTIALS_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CredentialStore>;
    return {
      admin: parsed.admin && typeof parsed.admin.hash === 'string' ? parsed.admin : null,
      accounts: parsed.accounts && typeof parsed.accounts === 'object' ? parsed.accounts : {},
    };
  } catch {
    return { admin: null, accounts: {} };
  }
}

function saveStore(store: CredentialStore): void {
  const tmpPath = `${CREDENTIALS_STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(tmpPath, CREDENTIALS_STORE_PATH);
}

type ExamTerm =
  | 'Term 1'
  | 'Midterm'
  | 'Final'
  | 'Semester 1'
  | 'Semester 2'
  | 'Semester 3';

const VALID_EXAM_TERMS = new Set<ExamTerm>([
  'Term 1',
  'Midterm',
  'Final',
  'Semester 1',
  'Semester 2',
  'Semester 3',
]);

interface AdminSettingsRecord {
  allowTeacherLogin: boolean;
  allowStudentLogin: boolean;
  teachersCanEditSubjects: boolean;
  examGradingOpen: boolean;
  teachersCanTakeAttendance: boolean;
  publishResultsToStudents: boolean;
  collegeName: string;
  campusLocation: string;
  activeTermLabel: string;
  defaultExamTerm: ExamTerm;
  maintenanceBanner: string;
  updatedAt: string;
}

const DEFAULT_SETTINGS: AdminSettingsRecord = {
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
  updatedAt: new Date(0).toISOString(),
};

function sanitizeSettings(raw: Partial<AdminSettingsRecord>): AdminSettingsRecord {
  const cleanStr = (val: unknown, fallback: string, minLen: number, maxLen: number) => {
    if (typeof val !== 'string') return fallback;
    const trimmed = val.trim().slice(0, maxLen);
    return trimmed.length >= minLen ? trimmed : fallback;
  };

  const term =
    typeof raw.defaultExamTerm === 'string' && VALID_EXAM_TERMS.has(raw.defaultExamTerm as ExamTerm)
      ? (raw.defaultExamTerm as ExamTerm)
      : DEFAULT_SETTINGS.defaultExamTerm;

  return {
    allowTeacherLogin:
      typeof raw.allowTeacherLogin === 'boolean'
        ? raw.allowTeacherLogin
        : DEFAULT_SETTINGS.allowTeacherLogin,
    allowStudentLogin:
      typeof raw.allowStudentLogin === 'boolean'
        ? raw.allowStudentLogin
        : DEFAULT_SETTINGS.allowStudentLogin,
    teachersCanEditSubjects:
      typeof raw.teachersCanEditSubjects === 'boolean'
        ? raw.teachersCanEditSubjects
        : DEFAULT_SETTINGS.teachersCanEditSubjects,
    examGradingOpen:
      typeof raw.examGradingOpen === 'boolean'
        ? raw.examGradingOpen
        : DEFAULT_SETTINGS.examGradingOpen,
    teachersCanTakeAttendance:
      typeof raw.teachersCanTakeAttendance === 'boolean'
        ? raw.teachersCanTakeAttendance
        : DEFAULT_SETTINGS.teachersCanTakeAttendance,
    publishResultsToStudents:
      typeof raw.publishResultsToStudents === 'boolean'
        ? raw.publishResultsToStudents
        : DEFAULT_SETTINGS.publishResultsToStudents,
    collegeName: cleanStr(raw.collegeName, DEFAULT_SETTINGS.collegeName, 2, 80),
    campusLocation: cleanStr(raw.campusLocation, DEFAULT_SETTINGS.campusLocation, 2, 80),
    activeTermLabel: cleanStr(raw.activeTermLabel, DEFAULT_SETTINGS.activeTermLabel, 2, 60),
    defaultExamTerm: term,
    maintenanceBanner:
      typeof raw.maintenanceBanner === 'string'
        ? raw.maintenanceBanner.trim().slice(0, 240)
        : DEFAULT_SETTINGS.maintenanceBanner,
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt
        ? raw.updatedAt
        : DEFAULT_SETTINGS.updatedAt,
  };
}

function loadSettings(): AdminSettingsRecord {
  try {
    if (!fs.existsSync(SETTINGS_STORE_PATH)) {
      return { ...DEFAULT_SETTINGS };
    }
    const raw = fs.readFileSync(SETTINGS_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AdminSettingsRecord>;
    return sanitizeSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings: AdminSettingsRecord): void {
  const tmpPath = `${SETTINGS_STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(settings, null, 2), { mode: 0o600 });
  fs.renameSync(tmpPath, SETTINGS_STORE_PATH);
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHashHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signSessionToken(user: SessionUser): string {
  const payload: SessionPayload = {
    ...user,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBufA = Buffer.from(providedSig, 'utf8');
  const sigBufB = Buffer.from(expectedSig, 'utf8');
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as SessionPayload;
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    if (!['admin', 'teacher', 'student'].includes(decoded.role)) {
      return null;
    }
    return {
      username: decoded.username,
      role: decoded.role,
      displayName: decoded.displayName,
      linkedId: decoded.linkedId,
    };
  } catch {
    return null;
  }
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid' });
    return;
  }
  req.authUser = user;
  next();
}

function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  requireAuth(req, res, () => {
    if (req.authUser?.role !== 'admin') {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    next();
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));
  app.use(
    [
      '/manifest.webmanifest',
      '/sw.js',
      '/registerSW.js',
      '/pwa-192x192.png',
      '/pwa-512x512.png',
      '/pwa-maskable-512x512.png',
      '/apple-touch-icon.png',
      '/icon.svg',
      '/screenshot-wide.jpg',
      '/screenshot-mobile.jpg',
    ],
    (_req: Request, res: Response, next: NextFunction) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      next();
    },
  );

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const envAdmin = getEnvAdminConfig();
    const store = loadStore();
    const envManaged = envAdmin.passcode.length > 0;
    const adminConfigured = envManaged || Boolean(store.admin);
    res.json({
      adminConfigured,
      envManaged,
    });
  });

  app.post('/api/auth/admin-setup', (req: Request, res: Response) => {
    const envAdmin = getEnvAdminConfig();
    const store = loadStore();

    if (envAdmin.passcode.length > 0 || store.admin) {
      res.status(409).json({
        error: 'Admin credentials are already configured. Sign in instead.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!USERNAME_REGEX.test(username)) {
      res.status(400).json({
        error:
          'Username must be 2-64 characters using letters, numbers, dots, underscores, @, or hyphens.',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'Password must be between 6 and 128 characters.',
      });
      return;
    }

    const { salt, hash } = hashPassword(password);
    store.admin = {
      username,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);

    const user: SessionUser = {
      username,
      role: 'admin',
      displayName: 'SMC Administrator',
    };
    const token = signSessionToken(user);
    res.status(201).json({ token, user });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const role = typeof body.role === 'string' ? body.role : '';
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!['admin', 'teacher', 'student'].includes(role)) {
      res.status(400).json({ error: 'Invalid portal role.' });
      return;
    }
    if (!USERNAME_REGEX.test(username) || password.length === 0 || password.length > 128) {
      res.status(400).json({ error: 'Enter a valid username and password.' });
      return;
    }

    const store = loadStore();

    if (role === 'admin') {
      const envAdmin = getEnvAdminConfig();
      if (envAdmin.passcode.length > 0) {
        const userMatch =
          username.toLowerCase() === envAdmin.username.toLowerCase();
        const passMatch = timingSafeCompareStrings(password, envAdmin.passcode);
        if (!userMatch || !passMatch) {
          res.status(401).json({ error: 'Invalid admin username or password.' });
          return;
        }
        const user: SessionUser = {
          username: envAdmin.username,
          role: 'admin',
          displayName: 'SMC Administrator',
        };
        res.json({ token: signSessionToken(user), user });
        return;
      }

      if (!store.admin) {
        res.status(400).json({
          error: 'Admin username and password have not been set up yet.',
        });
        return;
      }

      const userMatch =
        username.toLowerCase() === store.admin.username.toLowerCase();
      const passMatch = verifyPassword(
        password,
        store.admin.salt,
        store.admin.hash,
      );
      if (!userMatch || !passMatch) {
        res.status(401).json({ error: 'Invalid admin username or password.' });
        return;
      }

      const user: SessionUser = {
        username: store.admin.username,
        role: 'admin',
        displayName: 'SMC Administrator',
      };
      res.json({ token: signSessionToken(user), user });
      return;
    }

    const settings = loadSettings();
    if (role === 'teacher' && !settings.allowTeacherLogin) {
      res.status(403).json({
        error: 'Teacher portal login is currently paused by Admin.',
      });
      return;
    }
    if (role === 'student' && !settings.allowStudentLogin) {
      res.status(403).json({
        error: 'Student portal login is currently paused by Admin.',
      });
      return;
    }

    const account = store.accounts[username.toLowerCase()];
    if (!account || account.role !== role) {
      res.status(401).json({
        error:
          'Invalid username/ID or password. Ask Admin if your password has not been created yet.',
      });
      return;
    }

    if (!verifyPassword(password, account.salt, account.hash)) {
      res.status(401).json({ error: 'Invalid username/ID or password.' });
      return;
    }

    const user: SessionUser = {
      username: account.username,
      role: account.role,
      displayName: account.displayName,
      linkedId: account.linkedId,
    };
    res.json({ token: signSessionToken(user), user });
  });

  app.get('/api/auth/session', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.authUser });
  });

  app.get('/api/auth/credentials', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const envAdmin = getEnvAdminConfig();
    const store = loadStore();
    const envManaged = envAdmin.passcode.length > 0;
    const accounts = Object.values(store.accounts).map((acc) => ({
      username: acc.username,
      role: acc.role,
      linkedId: acc.linkedId,
      displayName: acc.displayName,
      updatedAt: acc.updatedAt,
    }));
    accounts.sort((a, b) => a.username.localeCompare(b.username));

    res.json({
      envManaged,
      adminUsername: envManaged ? envAdmin.username : store.admin?.username || '',
      accounts,
    });
  });

  app.post('/api/auth/credentials', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const role = typeof body.role === 'string' ? body.role : '';
    const linkedId = typeof body.linkedId === 'string' ? body.linkedId.trim() : '';
    const displayName =
      typeof body.displayName === 'string' ? body.displayName.trim() : '';

    if (role !== 'teacher' && role !== 'student') {
      res.status(400).json({ error: 'Role must be teacher or student.' });
      return;
    }
    if (!USERNAME_REGEX.test(username)) {
      res.status(400).json({
        error:
          'Username must be 2-64 characters using letters, numbers, dots, underscores, @, or hyphens.',
      });
      return;
    }
    if (!LINKED_ID_REGEX.test(linkedId)) {
      res.status(400).json({ error: 'Select a valid Student or Teacher ID.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'Password must be between 6 and 128 characters.',
      });
      return;
    }
    if (displayName.length < 2 || displayName.length > 100) {
      res.status(400).json({ error: 'Display name is required.' });
      return;
    }

    const store = loadStore();
    const key = username.toLowerCase();
    const { salt, hash } = hashPassword(password);
    const updatedAt = new Date().toISOString();

    store.accounts[key] = {
      username,
      role,
      linkedId,
      displayName,
      salt,
      hash,
      updatedAt,
    };
    saveStore(store);

    res.json({
      credential: {
        username,
        role,
        linkedId,
        displayName,
        updatedAt,
      },
    });
  });

  app.delete(
    '/api/auth/credentials/:username',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const rawParam = req.params.username;
      const username = (Array.isArray(rawParam) ? rawParam[0] : rawParam || '').trim();
      if (!USERNAME_REGEX.test(username)) {
        res.status(400).json({ error: 'Invalid username.' });
        return;
      }

      const store = loadStore();
      const key = username.toLowerCase();
      if (!store.accounts[key]) {
        res.status(404).json({ error: 'Credential not found.' });
        return;
      }

      delete store.accounts[key];
      saveStore(store);
      res.json({ ok: true });
    },
  );

  app.post('/api/auth/admin-password', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const envAdmin = getEnvAdminConfig();
    if (envAdmin.passcode.length > 0) {
      res.status(400).json({
        error:
          'Admin credentials are managed by environment secrets (ADMIN_USERNAME / ADMIN_PASSCODE).',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const currentPassword =
      typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newUsername =
      typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
    const newPassword =
      typeof body.newPassword === 'string' ? body.newPassword : '';

    const store = loadStore();
    if (!store.admin) {
      res.status(400).json({ error: 'Admin account not initialized.' });
      return;
    }
    if (!verifyPassword(currentPassword, store.admin.salt, store.admin.hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (!USERNAME_REGEX.test(newUsername)) {
      res.status(400).json({ error: 'Invalid new username format.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({
        error: 'New password must be between 6 and 128 characters.',
      });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    store.admin = {
      username: newUsername,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);

    const user: SessionUser = {
      username: newUsername,
      role: 'admin',
      displayName: 'SMC Administrator',
    };
    res.json({ token: signSessionToken(user), user });
  });

  app.get('/api/settings', (_req: Request, res: Response) => {
    res.json(loadSettings());
  });

  app.put('/api/admin/settings', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid settings payload.' });
      return;
    }

    const current = loadSettings();
    const collegeName =
      typeof body.collegeName === 'string' ? body.collegeName.trim() : current.collegeName;
    const campusLocation =
      typeof body.campusLocation === 'string' ? body.campusLocation.trim() : current.campusLocation;
    const activeTermLabel =
      typeof body.activeTermLabel === 'string' ? body.activeTermLabel.trim() : current.activeTermLabel;

    if (collegeName.length < 2 || collegeName.length > 80) {
      res.status(400).json({ error: 'College name must be 2 to 80 characters.' });
      return;
    }
    if (campusLocation.length < 2 || campusLocation.length > 80) {
      res.status(400).json({ error: 'Campus location must be 2 to 80 characters.' });
      return;
    }
    if (activeTermLabel.length < 2 || activeTermLabel.length > 60) {
      res.status(400).json({ error: 'Active term label must be 2 to 60 characters.' });
      return;
    }
    if (
      body.defaultExamTerm !== undefined &&
      (typeof body.defaultExamTerm !== 'string' ||
        !VALID_EXAM_TERMS.has(body.defaultExamTerm as ExamTerm))
    ) {
      res.status(400).json({ error: 'Invalid default exam term.' });
      return;
    }

    const next = sanitizeSettings({
      ...current,
      allowTeacherLogin:
        typeof body.allowTeacherLogin === 'boolean'
          ? body.allowTeacherLogin
          : current.allowTeacherLogin,
      allowStudentLogin:
        typeof body.allowStudentLogin === 'boolean'
          ? body.allowStudentLogin
          : current.allowStudentLogin,
      teachersCanEditSubjects:
        typeof body.teachersCanEditSubjects === 'boolean'
          ? body.teachersCanEditSubjects
          : current.teachersCanEditSubjects,
      examGradingOpen:
        typeof body.examGradingOpen === 'boolean'
          ? body.examGradingOpen
          : current.examGradingOpen,
      teachersCanTakeAttendance:
        typeof body.teachersCanTakeAttendance === 'boolean'
          ? body.teachersCanTakeAttendance
          : current.teachersCanTakeAttendance,
      publishResultsToStudents:
        typeof body.publishResultsToStudents === 'boolean'
          ? body.publishResultsToStudents
          : current.publishResultsToStudents,
      collegeName,
      campusLocation,
      activeTermLabel,
      defaultExamTerm:
        (body.defaultExamTerm as ExamTerm | undefined) ?? current.defaultExamTerm,
      maintenanceBanner:
        typeof body.maintenanceBanner === 'string'
          ? body.maintenanceBanner.trim().slice(0, 240)
          : current.maintenanceBanner,
      updatedAt: new Date().toISOString(),
    });

    saveSettings(next);
    res.json(next);
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript; charset=utf-8').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function injectQuery(url) {
  return url;
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export class ErrorOverlay extends HTMLElement {
  constructor(err) {
    super();
    this.textContent = err && err.message ? String(err.message) : '';
  }
}
if (typeof customElements !== 'undefined' && !customElements.get('vite-error-overlay')) {
  customElements.define('vite-error-overlay', ErrorOverlay);
}
`);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Skylight Modern College server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
