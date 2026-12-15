import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AcademicDay,
  Announcement,
  AttendanceRecord,
  CampusState,
  CollegeClass,
  ExamTerm,
  FacultyMember,
  FeeTransaction,
  GradeRecord,
  ShiftType,
  Student,
  SubjectProgram,
  TimetableSlot,
  UserProfile,
} from '../types/smc';

export const LOCAL_STORAGE_KEY = 'smc_baidoa_campus_v3';

export const ACADEMIC_DAYS: AcademicDay[] = [
  'Saturday',
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
];

export const SHIFT_OPTIONS: ShiftType[] = ['Morning', 'Afternoon', 'Evening', 'Online'];

export const EXAM_TERMS: ExamTerm[] = [
  'Term 1',
  'Midterm',
  'Final',
  'Semester 1',
  'Semester 2',
  'Semester 3',
];

export const SUBJECT_PROGRAMS: SubjectProgram[] = [
  {
    id: 'PRG-ENG',
    classId: 'CLS-02',
    title: 'English',
    category: 'Campus Program',
    roomOrMode: 'Room 102',
    leadInstructor: 'Macalin Zahra Abdi',
    subjects: [
      { name: 'Beginner Level', detail: 'Foundational grammar, phonics & speaking' },
      { name: 'Intermediate Level', detail: 'Fluency, reading comprehension & writing' },
      { name: 'Advanced Level', detail: 'Academic English, composition & presentations' },
    ],
  },
  {
    id: 'PRG-HLT',
    classId: 'CLS-04',
    title: 'General Health',
    category: 'Campus Program',
    roomOrMode: 'Room 202',
    leadInstructor: 'Dr. Fadumo Omar',
    subjects: [
      { name: 'Semester 1 (4 Books)', detail: 'Anatomy, physiology & community health basics' },
      { name: 'Semester 2 (4 Books)', detail: 'Clinical procedures & disease prevention' },
      { name: 'Semester 3 (4 Books)', detail: 'Pharmacology, maternal care & diagnostics' },
      { name: 'Practical Skills', detail: 'Clinical ward rotation & lab assessments' },
    ],
  },
  {
    id: 'PRG-CS',
    classId: 'CLS-03',
    title: 'Computer Science',
    category: 'Campus Program',
    roomOrMode: 'Lab 1',
    leadInstructor: 'Eng. Liban Mohamed',
    subjects: [
      { name: 'Basic Computer (6 Books)', detail: 'OS, MS Office suite & digital productivity' },
      { name: 'Graphic Design', detail: 'Visual branding, print layouts & digital media' },
      { name: 'Hardware & Typing Skills', detail: 'PC assembly, troubleshooting & speed typing' },
    ],
  },
  {
    id: 'PRG-SCI',
    classId: 'CLS-01',
    title: 'Scientific Subjects',
    category: 'Campus Program',
    roomOrMode: 'Room 101',
    leadInstructor: 'Ustad Ahmed Hassan',
    subjects: [
      { name: 'Biology', detail: 'Cellular biology, genetics & human systems' },
      { name: 'Chemistry', detail: 'Organic, inorganic & analytical lab work' },
      { name: 'Physics', detail: 'Mechanics, electricity, optics & waves' },
      { name: 'Math', detail: 'Algebra, geometry, trigonometry & calculus' },
    ],
  },
  {
    id: 'PRG-ONL',
    classId: 'CLS-06',
    title: 'Online Courses',
    category: 'Online Program',
    roomOrMode: 'Virtual Portal',
    leadInstructor: 'Macalin Zahra Abdi',
    subjects: [
      { name: 'Business Administration', detail: 'Management, accounting & entrepreneurship' },
      { name: 'General Health', detail: 'Remote health science modules & case study' },
      { name: 'English Language', detail: 'Live virtual speaking & writing workshops' },
      { name: 'Computer Science', detail: 'Remote software & IT fundamentals track' },
    ],
  },
  {
    id: 'PRG-SHT',
    classId: 'CLS-05',
    title: 'Short Courses',
    category: 'Short Course',
    roomOrMode: 'Skills Lab',
    leadInstructor: 'Dr. Fadumo Omar',
    subjects: [
      { name: 'Fundamentals of Nursing', detail: 'Patient care, vital signs & first aid' },
      { name: 'Nutrition & Malnutrition', detail: 'Dietary planning & community screening' },
      { name: 'E.P.I. Programme', detail: 'Immunization schedules & cold-chain protocols' },
      { name: 'Practical Skills', detail: 'Hands-on clinical field demonstration' },
    ],
  },
];

export const ALL_CATALOG_SUBJECT_NAMES: string[] = Array.from(
  new Set(SUBJECT_PROGRAMS.flatMap((p) => p.subjects.map((s) => s.name))),
);

const DEFAULT_FOUR_SUBJECTS = ['Module 1', 'Module 2', 'Module 3', 'Module 4'];

export function getProgramSubjectsByClassId(
  classId: string,
  classes?: CollegeClass[],
): string[] {
  const byId = SUBJECT_PROGRAMS.find((p) => p.classId === classId);
  if (byId) return byId.subjects.map((s) => s.name);

  if (classes) {
    const cls = classes.find((c) => c.id === classId);
    if (cls) {
      const lower = cls.name.toLowerCase();
      const byKeyword = SUBJECT_PROGRAMS.find((p) =>
        lower.includes(p.title.toLowerCase().split(' ')[0]),
      );
      if (byKeyword) return byKeyword.subjects.map((s) => s.name);
    }
  }
  return DEFAULT_FOUR_SUBJECTS;
}

export function buildGradeDocId(studentId: string, term: ExamTerm): string {
  const safeTerm = term.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  return `${studentId}_${safeTerm}`;
}

export function normalizeGradeRecord(
  raw: Partial<GradeRecord> & {
    studentId: string;
    biology?: number;
    chemistry?: number;
    physics?: number;
    math?: number;
    english?: number;
    computer?: number;
    health?: number;
    science?: number;
    ict?: number;
  },
): GradeRecord {
  const term: ExamTerm = raw.term || 'Term 1';
  const id = raw.id || buildGradeDocId(raw.studentId, term);
  const s1 =
    typeof raw.s1 === 'number'
      ? raw.s1
      : typeof raw.biology === 'number'
        ? raw.biology
        : typeof raw.math === 'number'
          ? raw.math
          : 75;
  const s2 =
    typeof raw.s2 === 'number'
      ? raw.s2
      : typeof raw.chemistry === 'number'
        ? raw.chemistry
        : typeof raw.science === 'number'
          ? raw.science
          : 75;
  const s3 =
    typeof raw.s3 === 'number'
      ? raw.s3
      : typeof raw.physics === 'number'
        ? raw.physics
        : typeof raw.english === 'number'
          ? raw.english
          : 75;
  const s4 =
    typeof raw.s4 === 'number'
      ? raw.s4
      : typeof raw.computer === 'number'
        ? raw.computer
        : typeof raw.ict === 'number'
          ? raw.ict
          : 75;

  return {
    id,
    studentId: raw.studentId,
    studentLinkedUid: raw.studentLinkedUid ?? '',
    term,
    s1,
    s2,
    s3,
    s4,
    ownerId: raw.ownerId ?? '',
  };
}

export function getSubjectScoresForStudent(
  grade: GradeRecord,
  classId: string,
  classes?: CollegeClass[],
): { label: string; score: number; key: 's1' | 's2' | 's3' | 's4' }[] {
  const labels = getProgramSubjectsByClassId(classId, classes);
  const keys: ('s1' | 's2' | 's3' | 's4')[] = ['s1', 's2', 's3', 's4'];
  return labels.slice(0, 4).map((label, idx) => ({
    label,
    score: Number(grade[keys[idx]] ?? 0),
    key: keys[idx],
  }));
}

export function computeGradeAverage(
  grade: GradeRecord,
  classId?: string,
  classes?: CollegeClass[],
): number {
  const items = classId
    ? getSubjectScoresForStudent(grade, classId, classes)
    : [
        { score: grade.s1 },
        { score: grade.s2 },
        { score: grade.s3 },
        { score: grade.s4 },
      ];
  if (items.length === 0) return 0;
  const total = items.reduce((sum, item) => sum + Number(item.score ?? 0), 0);
  return Math.round(total / items.length);
}

export function isSubjectTaughtByTeacher(
  teacher: FacultyMember | undefined,
  classId: string,
  subjectLabel: string,
  timetable: TimetableSlot[],
): boolean {
  if (!teacher) return false;
  const targetLabel = subjectLabel.trim().toLowerCase();

  if (Array.isArray(teacher.taughtSubjects)) {
    return teacher.taughtSubjects.some(
      (s) => s.trim().toLowerCase() === targetLabel,
    );
  }

  const teacherName = teacher.name.trim().toLowerCase();
  const matchingSlots = timetable.filter(
    (slot) =>
      slot.classId === classId &&
      slot.subject.trim().toLowerCase() === targetLabel,
  );

  if (matchingSlots.length > 0) {
    return matchingSlots.some(
      (slot) => slot.teacher.trim().toLowerCase() === teacherName,
    );
  }

  const declaredTokens = teacher.subject
    .toLowerCase()
    .split(/[,&/·]+/)
    .map((part) => part.replace(/\(.*?\)/g, '').trim())
    .filter((part) => part.length >= 3);

  return declaredTokens.some(
    (token) => targetLabel.includes(token) || token.includes(targetLabel),
  );
}

export function getTeacherAssignedSubjects(
  teacher: FacultyMember | undefined,
  timetable: TimetableSlot[],
): string[] {
  if (!teacher) return [];
  if (Array.isArray(teacher.taughtSubjects)) {
    return teacher.taughtSubjects;
  }
  const teacherName = teacher.name.trim().toLowerCase();
  const fromSlots = timetable
    .filter((slot) => slot.teacher.trim().toLowerCase() === teacherName)
    .map((slot) => slot.subject);
  if (fromSlots.length > 0) {
    return Array.from(new Set(fromSlots));
  }
  return teacher.subject
    .split(/[,&/·]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getNetStudentFee(student: Pick<Student, 'totalFee' | 'discount'>): number {
  return Math.max(0, Number(student.totalFee || 0) - Number(student.discount || 0));
}

export function getStudentBalance(
  student: Pick<Student, 'totalFee' | 'discount' | 'paidFee'>,
): number {
  return Math.max(0, getNetStudentFee(student) - Number(student.paidFee || 0));
}

export function getTodayISO(): string {
  return new Date().toISOString().split('T')[0];
}

export function getNextSequentialId(
  existingIds: string[],
  prefix: string,
  padLength: number,
  minNextNumber = 1,
): string {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`^${escaped}(\\d+)$`, 'i');
  let maxNum = minNextNumber - 1;
  for (const id of existingIds) {
    const match = id.trim().match(regex);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (!Number.isNaN(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  const nextNum = Math.max(minNextNumber, maxNum + 1);
  return `${prefix}${String(nextNum).padStart(padLength, '0')}`;
}

export function getGradeLetter(avg: number): string {
  if (avg >= 90) return 'A+';
  if (avg >= 80) return 'A';
  if (avg >= 70) return 'B';
  if (avg >= 60) return 'C';
  if (avg >= 50) return 'D';
  return 'F';
}

export const DEMO_USERS_DIRECTORY: UserProfile[] = [
  {
    uid: 'demo-admin-uid',
    email: 'aadamali989@gmail.com',
    displayName: 'Prof. Abdullahi',
    role: 'admin',
  },
  {
    uid: 'demo-teacher-uid',
    email: 'ahmed@smc.edu.so',
    displayName: 'Ustad Ahmed Hassan',
    role: 'teacher',
    linkedTeacherId: 'FAC-101',
  },
  {
    uid: 'demo-student-uid',
    email: 'amina.abdi@smc.edu.so',
    displayName: 'Amina Mohamed Abdi',
    role: 'student',
    linkedStudentId: 'SMC-001',
  },
];

export function buildDefaultCampusData(ownerId = 'local-admin'): CampusState {
  const today = getTodayISO();

  const classes: CollegeClass[] = [
    { id: 'CLS-01', name: 'Scientific Subjects', room: 'Room 101', shift: 'Morning', capacity: 45, ownerId },
    { id: 'CLS-02', name: 'English', room: 'Room 102', shift: 'Morning', capacity: 40, ownerId },
    { id: 'CLS-03', name: 'Computer Science', room: 'Lab 1', shift: 'Afternoon', capacity: 35, ownerId },
    { id: 'CLS-04', name: 'General Health', room: 'Room 202', shift: 'Morning', capacity: 45, ownerId },
    { id: 'CLS-05', name: 'Short Courses', room: 'Skills Lab', shift: 'Afternoon', capacity: 30, ownerId },
    { id: 'CLS-06', name: 'Online Courses', room: 'Virtual Portal', shift: 'Online', capacity: 80, ownerId },
  ];

  const faculty: FacultyMember[] = [
    {
      id: 'FAC-101',
      name: 'Ustad Ahmed Hassan',
      dept: 'Scientific Subjects',
      subject: 'Chemistry, Physics & Math',
      taughtSubjects: ['Chemistry', 'Physics', 'Math'],
      phone: '+252 61 5541021',
      ownerId,
    },
    {
      id: 'FAC-102',
      name: 'Eng. Liban Mohamed',
      dept: 'Computer Science',
      subject: 'Basic Computer (6 Books), Graphic Design & Hardware',
      taughtSubjects: [
        'Basic Computer (6 Books)',
        'Graphic Design',
        'Hardware & Typing Skills',
        'Computer Science',
      ],
      phone: '+252 61 5589032',
      ownerId,
    },
    {
      id: 'FAC-103',
      name: 'Dr. Fadumo Omar',
      dept: 'General Health & Short Courses',
      subject: 'Biology, General Health & Short Courses',
      taughtSubjects: [
        'Biology',
        'Semester 1 (4 Books)',
        'Semester 2 (4 Books)',
        'Semester 3 (4 Books)',
        'Practical Skills',
        'General Health',
        'Fundamentals of Nursing',
        'Nutrition & Malnutrition',
        'E.P.I. Programme',
      ],
      phone: '+252 61 5523490',
      ownerId,
    },
    {
      id: 'FAC-104',
      name: 'Macalin Zahra Abdi',
      dept: 'English & Online Courses',
      subject: 'Beginner–Advanced English & Business Administration',
      taughtSubjects: [
        'Beginner Level',
        'Intermediate Level',
        'Advanced Level',
        'Business Administration',
        'English Language',
      ],
      phone: '+252 61 5571209',
      ownerId,
    },
  ];

  const students: Student[] = [
    {
      id: 'SMC-001',
      name: 'Amina Mohamed Abdi',
      gender: 'Female',
      classId: 'CLS-01',
      shift: 'Morning',
      phone: '+252 61 7710234',
      guardian: 'Mohamed Abdi',
      address: 'Isha, Baidoa',
      totalFee: 320,
      discount: 0,
      paidFee: 320,
      linkedUid: '',
      ownerId,
    },
    {
      id: 'SMC-002',
      name: 'Abdirizak Hassan Ali',
      gender: 'Male',
      classId: 'CLS-03',
      shift: 'Afternoon',
      phone: '+252 61 7729481',
      guardian: 'Hassan Ali',
      address: 'Horseed, Baidoa',
      totalFee: 450,
      discount: 50,
      paidFee: 300,
      linkedUid: '',
      ownerId,
    },
    {
      id: 'SMC-003',
      name: 'Hodan Isak Mukhtar',
      gender: 'Female',
      classId: 'CLS-04',
      shift: 'Morning',
      phone: '+252 61 7734910',
      guardian: 'Isak Mukhtar',
      address: 'Berdaale Rd, Baidoa',
      totalFee: 480,
      discount: 0,
      paidFee: 480,
      linkedUid: '',
      ownerId,
    },
    {
      id: 'SMC-004',
      name: 'Mustafa Omar Hussein',
      gender: 'Male',
      classId: 'CLS-01',
      shift: 'Morning',
      phone: '+252 61 7748201',
      guardian: 'Omar Hussein',
      address: 'Howlwadaag, Baidoa',
      totalFee: 320,
      discount: 20,
      paidFee: 160,
      linkedUid: '',
      ownerId,
    },
    {
      id: 'SMC-005',
      name: 'Fartun Adan Yusuf',
      gender: 'Female',
      classId: 'CLS-02',
      shift: 'Morning',
      phone: '+252 61 7751923',
      guardian: 'Adan Yusuf',
      address: 'Isha, Baidoa',
      totalFee: 240,
      discount: 0,
      paidFee: 240,
      linkedUid: '',
      ownerId,
    },
    {
      id: 'SMC-006',
      name: 'Zakaria Ibrahim Shire',
      gender: 'Male',
      classId: 'CLS-03',
      shift: 'Afternoon',
      phone: '+252 61 7760492',
      guardian: 'Ibrahim Shire',
      address: 'Wadajir, Baidoa',
      totalFee: 450,
      discount: 0,
      paidFee: 150,
      linkedUid: '',
      ownerId,
    },
    {
      id: 'SMC-007',
      name: 'Halima Warsame Nur',
      gender: 'Female',
      classId: 'CLS-05',
      shift: 'Afternoon',
      phone: '+252 61 7774120',
      guardian: 'Warsame Nur',
      address: 'Bardaale, Baidoa',
      totalFee: 280,
      discount: 0,
      paidFee: 280,
      linkedUid: '',
      ownerId,
    },
    {
      id: 'SMC-008',
      name: 'Yahye Abdullahi Farah',
      gender: 'Male',
      classId: 'CLS-06',
      shift: 'Online',
      phone: '+252 61 7783045',
      guardian: 'Abdullahi Farah',
      address: 'Salamey, Baidoa',
      totalFee: 260,
      discount: 0,
      paidFee: 130,
      linkedUid: '',
      ownerId,
    },
  ];

  const timetable: TimetableSlot[] = [
    { id: 'TT-1', classId: 'CLS-01', day: 'Saturday', time: '08:00 - 09:30', subject: 'Biology', teacher: 'Dr. Fadumo Omar', ownerId },
    { id: 'TT-2', classId: 'CLS-01', day: 'Saturday', time: '09:45 - 11:15', subject: 'Chemistry', teacher: 'Ustad Ahmed Hassan', ownerId },
    { id: 'TT-3', classId: 'CLS-01', day: 'Sunday', time: '08:00 - 09:30', subject: 'Physics', teacher: 'Ustad Ahmed Hassan', ownerId },
    { id: 'TT-4', classId: 'CLS-01', day: 'Monday', time: '08:00 - 09:30', subject: 'Math', teacher: 'Ustad Ahmed Hassan', ownerId },
    { id: 'TT-5', classId: 'CLS-01', day: 'Tuesday', time: '10:00 - 11:30', subject: 'Chemistry', teacher: 'Ustad Ahmed Hassan', ownerId },
    { id: 'TT-6', classId: 'CLS-01', day: 'Wednesday', time: '08:00 - 09:30', subject: 'Biology', teacher: 'Dr. Fadumo Omar', ownerId },
    { id: 'TT-7', classId: 'CLS-01', day: 'Thursday', time: '09:00 - 10:30', subject: 'Math', teacher: 'Ustad Ahmed Hassan', ownerId },
    { id: 'TT-8', classId: 'CLS-02', day: 'Saturday', time: '08:00 - 09:30', subject: 'Beginner Level', teacher: 'Macalin Zahra Abdi', ownerId },
    { id: 'TT-9', classId: 'CLS-02', day: 'Monday', time: '09:45 - 11:15', subject: 'Intermediate Level', teacher: 'Macalin Zahra Abdi', ownerId },
    { id: 'TT-10', classId: 'CLS-02', day: 'Wednesday', time: '10:00 - 11:30', subject: 'Advanced Level', teacher: 'Macalin Zahra Abdi', ownerId },
    { id: 'TT-11', classId: 'CLS-03', day: 'Saturday', time: '08:00 - 10:00', subject: 'Basic Computer (6 Books)', teacher: 'Eng. Liban Mohamed', ownerId },
    { id: 'TT-12', classId: 'CLS-03', day: 'Monday', time: '10:00 - 12:00', subject: 'Graphic Design', teacher: 'Eng. Liban Mohamed', ownerId },
    { id: 'TT-13', classId: 'CLS-03', day: 'Wednesday', time: '08:30 - 10:30', subject: 'Hardware & Typing Skills', teacher: 'Eng. Liban Mohamed', ownerId },
    { id: 'TT-14', classId: 'CLS-04', day: 'Saturday', time: '08:00 - 09:30', subject: 'Semester 1 (4 Books)', teacher: 'Dr. Fadumo Omar', ownerId },
    { id: 'TT-15', classId: 'CLS-04', day: 'Sunday', time: '10:00 - 11:30', subject: 'Semester 2 (4 Books)', teacher: 'Dr. Fadumo Omar', ownerId },
    { id: 'TT-16', classId: 'CLS-04', day: 'Tuesday', time: '08:00 - 09:30', subject: 'Semester 3 (4 Books)', teacher: 'Dr. Fadumo Omar', ownerId },
    { id: 'TT-17', classId: 'CLS-04', day: 'Thursday', time: '09:00 - 11:00', subject: 'Practical Skills', teacher: 'Dr. Fadumo Omar', ownerId },
    { id: 'TT-18', classId: 'CLS-05', day: 'Sunday', time: '14:00 - 16:00', subject: 'Fundamentals of Nursing', teacher: 'Dr. Fadumo Omar', ownerId },
    { id: 'TT-19', classId: 'CLS-05', day: 'Tuesday', time: '14:00 - 16:00', subject: 'Nutrition & Malnutrition', teacher: 'Dr. Fadumo Omar', ownerId },
    { id: 'TT-20', classId: 'CLS-05', day: 'Wednesday', time: '14:00 - 16:00', subject: 'E.P.I. Programme', teacher: 'Dr. Fadumo Omar', ownerId },
    { id: 'TT-21', classId: 'CLS-05', day: 'Thursday', time: '14:00 - 16:00', subject: 'Practical Skills', teacher: 'Dr. Fadumo Omar', ownerId },
    { id: 'TT-22', classId: 'CLS-06', day: 'Saturday', time: '19:00 - 20:30', subject: 'Business Administration', teacher: 'Macalin Zahra Abdi', ownerId },
    { id: 'TT-23', classId: 'CLS-06', day: 'Monday', time: '19:00 - 20:30', subject: 'General Health', teacher: 'Dr. Fadumo Omar', ownerId },
    { id: 'TT-24', classId: 'CLS-06', day: 'Tuesday', time: '19:00 - 20:30', subject: 'English Language', teacher: 'Macalin Zahra Abdi', ownerId },
    { id: 'TT-25', classId: 'CLS-06', day: 'Wednesday', time: '19:00 - 20:30', subject: 'Computer Science', teacher: 'Eng. Liban Mohamed', ownerId },
  ];

  const attendance: AttendanceRecord[] = [
    { id: `${today}_CLS-01_SMC-001`, date: today, classId: 'CLS-01', studentId: 'SMC-001', studentLinkedUid: '', status: 'Present', ownerId },
    { id: `${today}_CLS-01_SMC-004`, date: today, classId: 'CLS-01', studentId: 'SMC-004', studentLinkedUid: '', status: 'Late', ownerId },
    { id: `${today}_CLS-03_SMC-002`, date: today, classId: 'CLS-03', studentId: 'SMC-002', studentLinkedUid: '', status: 'Present', ownerId },
    { id: `${today}_CLS-03_SMC-006`, date: today, classId: 'CLS-03', studentId: 'SMC-006', studentLinkedUid: '', status: 'Absent', ownerId },
    { id: `${today}_CLS-04_SMC-003`, date: today, classId: 'CLS-04', studentId: 'SMC-003', studentLinkedUid: '', status: 'Present', ownerId },
    { id: `${today}_CLS-02_SMC-005`, date: today, classId: 'CLS-02', studentId: 'SMC-005', studentLinkedUid: '', status: 'Present', ownerId },
  ];

  const grades: GradeRecord[] = [
    { id: 'SMC-001_Term_1', studentId: 'SMC-001', studentLinkedUid: '', term: 'Term 1', s1: 93, s2: 90, s3: 89, s4: 94, ownerId },
    { id: 'SMC-002_Term_1', studentId: 'SMC-002', studentLinkedUid: '', term: 'Term 1', s1: 94, s2: 91, s3: 89, s4: 0, ownerId },
    { id: 'SMC-003_Term_1', studentId: 'SMC-003', studentLinkedUid: '', term: 'Term 1', s1: 95, s2: 92, s3: 90, s4: 96, ownerId },
    { id: 'SMC-004_Term_1', studentId: 'SMC-004', studentLinkedUid: '', term: 'Term 1', s1: 76, s2: 72, s3: 70, s4: 75, ownerId },
    { id: 'SMC-005_Term_1', studentId: 'SMC-005', studentLinkedUid: '', term: 'Term 1', s1: 92, s2: 88, s3: 90, s4: 0, ownerId },
    { id: 'SMC-006_Term_1', studentId: 'SMC-006', studentLinkedUid: '', term: 'Term 1', s1: 82, s2: 79, s3: 85, s4: 0, ownerId },
    { id: 'SMC-007_Term_1', studentId: 'SMC-007', studentLinkedUid: '', term: 'Term 1', s1: 91, s2: 89, s3: 93, s4: 95, ownerId },
    { id: 'SMC-008_Term_1', studentId: 'SMC-008', studentLinkedUid: '', term: 'Term 1', s1: 86, s2: 84, s3: 88, s4: 91, ownerId },
  ];

  const transactions: FeeTransaction[] = [
    { id: 'REC-8801', studentId: 'SMC-001', studentLinkedUid: '', amount: 320, method: 'EVC Plus', date: '2026-12-01', ownerId },
    { id: 'REC-8802', studentId: 'SMC-002', studentLinkedUid: '', amount: 300, method: 'E-Dahab', date: '2026-12-03', ownerId },
    { id: 'REC-8803', studentId: 'SMC-003', studentLinkedUid: '', amount: 480, method: 'Cash', date: '2026-12-05', ownerId },
    { id: 'REC-8804', studentId: 'SMC-004', studentLinkedUid: '', amount: 160, method: 'EVC Plus', date: '2026-12-08', ownerId },
    { id: 'REC-8805', studentId: 'SMC-007', studentLinkedUid: '', amount: 280, method: 'Premier Wallet', date: '2026-12-09', ownerId },
  ];

  const announcements: Announcement[] = [
    {
      id: 'ANN-01',
      title: 'Term 1 Examination Schedule Released',
      message: 'Midterm and Term 1 examinations begin Saturday at 08:00 AM. Students must carry their SMC Student ID Card.',
      audience: 'All',
      authorName: 'Prof. Abdullahi (Principal)',
      date: today,
      ownerId,
    },
    {
      id: 'ANN-02',
      title: 'General Health Practical Rotation — Skills Lab',
      message: 'General Health & Short Courses cohorts report to Skills Lab on Thursday at 09:00 AM for E.P.I. and Nursing practicum.',
      audience: 'Students',
      authorName: 'Dr. Fadumo Omar',
      date: today,
      ownerId,
    },
    {
      id: 'ANN-03',
      title: 'Faculty Grading Submission Deadline',
      message: 'All instructors must submit Term 1 exam scores in the Exams portal before Thursday 16:00.',
      audience: 'Teachers',
      authorName: 'Registrar Office',
      date: today,
      ownerId,
    },
  ];

  return {
    classes,
    faculty,
    students,
    timetable,
    attendance,
    grades,
    transactions,
    announcements,
  };
}

export function loadLocalCampusState(): CampusState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CampusState>;
      const fallback = buildDefaultCampusData();
      return {
        classes: Array.isArray(parsed.classes) ? parsed.classes : fallback.classes,
        faculty: Array.isArray(parsed.faculty) ? parsed.faculty : fallback.faculty,
        students: Array.isArray(parsed.students) ? parsed.students : fallback.students,
        timetable: Array.isArray(parsed.timetable) ? parsed.timetable : fallback.timetable,
        attendance: Array.isArray(parsed.attendance) ? parsed.attendance : fallback.attendance,
        grades: Array.isArray(parsed.grades)
          ? parsed.grades.map((g) => normalizeGradeRecord(g))
          : fallback.grades,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : fallback.transactions,
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : fallback.announcements,
      };
    }
  } catch {
    // Fallback to default dataset
  }
  return buildDefaultCampusData();
}

export function saveLocalCampusState(state: CampusState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota exceptions
  }
}

export async function seedFirestoreCampusData(ownerUid: string): Promise<void> {
  const data = buildDefaultCampusData(ownerUid);
  const batch = writeBatch(db);
  const ts = serverTimestamp();

  for (const cls of data.classes) {
    batch.set(doc(db, 'classes', cls.id), { ...cls, createdAt: ts, updatedAt: ts });
  }
  for (const fac of data.faculty) {
    batch.set(doc(db, 'faculty', fac.id), { ...fac, createdAt: ts, updatedAt: ts });
  }
  for (const st of data.students) {
    batch.set(doc(db, 'students', st.id), { ...st, createdAt: ts, updatedAt: ts });
  }
  for (const slot of data.timetable) {
    batch.set(doc(db, 'timetable', slot.id), { ...slot, createdAt: ts, updatedAt: ts });
  }
  for (const att of data.attendance) {
    batch.set(doc(db, 'attendance', att.id), { ...att, createdAt: ts, updatedAt: ts });
  }
  for (const gr of data.grades) {
    batch.set(doc(db, 'grades', gr.id), { ...gr, createdAt: ts, updatedAt: ts });
  }
  for (const tx of data.transactions) {
    batch.set(doc(db, 'transactions', tx.id), { ...tx, createdAt: ts, updatedAt: ts });
  }
  for (const ann of data.announcements) {
    batch.set(doc(db, 'announcements', ann.id), { ...ann, createdAt: ts, updatedAt: ts });
  }

  batch.set(doc(db, 'meta', 'campus_seed'), {
    seeded: true,
    seededBy: ownerUid,
    createdAt: ts,
    updatedAt: ts,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch:seedCampusData');
  }
}
