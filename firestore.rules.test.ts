/**
 * Payload-First Security Test Specification for SMC Firestore Rules
 * Verifies the "Dirty Dozen" attack payloads against the Eight Pillars.
 * Run with @firebase/rules-unit-testing when Firestore Emulator is attached.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Email Admin Spoof',
    collection: 'students',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { authEmail: 'aadamali989@gmail.com', emailVerified: false },
  },
  {
    id: 2,
    name: 'Self-Role Escalation on Registration',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'u1', email: 'u1@example.com', displayName: 'Attacker', role: 'admin' },
  },
  {
    id: 3,
    name: 'Role Mutation on Profile Update',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'teacher' },
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Student',
    collection: 'students',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'SMC-999', name: 'Test', isScholarshipApproved: true },
  },
  {
    id: 5,
    name: 'ID Poisoning (Invalid/Oversized ID)',
    collection: 'students',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'X'.repeat(200) },
  },
  {
    id: 6,
    name: 'Orphaned Student Class Reference',
    collection: 'students',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'SMC-999', classId: 'CLS-NONEXISTENT' },
  },
  {
    id: 7,
    name: 'Out-of-Bounds Exam Score (>100)',
    collection: 'grades',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'SMC-001_Term_1', studentId: 'SMC-001', term: 'Term 1', s1: 150, s2: 90, s3: 90, s4: 90 },
  },
  {
    id: 8,
    name: 'Negative Fee Payment',
    collection: 'transactions',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'REC-999', studentId: 'SMC-001', amount: -500, method: 'Cash', date: '2026-12-11' },
  },
  {
    id: 9,
    name: 'Non-Atomic Fee Transaction without Student paidFee Update',
    collection: 'transactions',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'REC-999', studentId: 'SMC-001', amount: 100, method: 'EVC Plus', date: '2026-12-11' },
  },
  {
    id: 10,
    name: 'PII Cross-Student Read',
    collection: 'students',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { targetDoc: 'SMC-002', callerLinkedStudentId: 'SMC-001' },
  },
  {
    id: 11,
    name: 'Client Timestamp Forgery',
    collection: 'faculty',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'FAC-999', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 12,
    name: 'Invalid Academic Day (Friday) in Timetable',
    collection: 'timetable',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'TT-99', classId: 'CLS-01', day: 'Friday', time: '08:00 - 09:30' },
  },
];
