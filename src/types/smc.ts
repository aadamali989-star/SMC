export type PortalRole = 'admin' | 'teacher' | 'student';

export type Language = 'en' | 'so';

export type TabId =
  | 'dashboard'
  | 'control'
  | 'courses'
  | 'students'
  | 'teachers'
  | 'timetable'
  | 'attendance'
  | 'exams'
  | 'fees'
  | 'users'
  | 'student_home';

export type AcademicDay =
  | 'Saturday'
  | 'Sunday'
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday';

export type ShiftType = 'Morning' | 'Afternoon' | 'Evening' | 'Online';

export type AttendanceStatus = 'Present' | 'Late' | 'Absent';

export type PaymentMethod = 'EVC Plus' | 'E-Dahab' | 'Premier Wallet' | 'Cash';

export type ExamTerm =
  | 'Term 1'
  | 'Midterm'
  | 'Final'
  | 'Semester 1'
  | 'Semester 2'
  | 'Semester 3';

export type NoticeAudience = 'All' | 'Students' | 'Teachers';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: PortalRole;
  linkedStudentId?: string;
  linkedTeacherId?: string;
}

export interface CollegeClass {
  id: string;
  name: string;
  room: string;
  shift?: ShiftType;
  capacity?: number;
  ownerId: string;
}

export interface FacultyMember {
  id: string;
  name: string;
  dept: string;
  subject: string;
  taughtSubjects?: string[];
  phone: string;
  ownerId: string;
}

export interface Student {
  id: string;
  name: string;
  gender: 'Female' | 'Male';
  classId: string;
  shift?: ShiftType;
  phone: string;
  guardian: string;
  address: string;
  totalFee: number;
  discount?: number;
  paidFee: number;
  linkedUid: string;
  ownerId: string;
}

export interface TimetableSlot {
  id: string;
  classId: string;
  day: AcademicDay;
  time: string;
  subject: string;
  teacher: string;
  ownerId: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  classId: string;
  studentId: string;
  studentLinkedUid: string;
  status: AttendanceStatus;
  ownerId: string;
}

export interface GradeRecord {
  id: string;
  studentId: string;
  studentLinkedUid: string;
  term: ExamTerm;
  s1: number;
  s2: number;
  s3: number;
  s4: number;
  ownerId: string;
}

export interface FeeTransaction {
  id: string;
  studentId: string;
  studentLinkedUid: string;
  amount: number;
  method: PaymentMethod;
  date: string;
  ownerId: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  audience: NoticeAudience;
  authorName: string;
  date: string;
  ownerId: string;
}

export interface SubjectModuleItem {
  name: string;
  detail?: string;
}

export interface SubjectProgram {
  id: string;
  classId: string;
  title: string;
  category: 'Campus Program' | 'Online Program' | 'Short Course';
  roomOrMode: string;
  leadInstructor: string;
  subjects: SubjectModuleItem[];
}

export interface CampusState {
  classes: CollegeClass[];
  faculty: FacultyMember[];
  students: Student[];
  timetable: TimetableSlot[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  transactions: FeeTransaction[];
  announcements: Announcement[];
}

export interface AdminPortalSettings {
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
  updatedAt?: string;
}

