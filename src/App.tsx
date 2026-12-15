import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  IdCard,
  KeyRound,
  Languages,
  LogOut,
  Megaphone,
  Menu,
  PieChart,
  RotateCcw,
  SlidersHorizontal,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_ADMIN_PORTAL_SETTINGS,
  fetchAuthStatus,
  fetchPortalSettings,
  type PortalSession,
} from './api/portalAuth';
import { AdminControlView } from './components/AdminControlView';
import { AttendanceView } from './components/AttendanceView';
import { CoursesView } from './components/CoursesView';
import { DashboardView } from './components/DashboardView';
import { ExamsView, ReportCardModal, type ExamScoresPayload } from './components/ExamsView';
import { FeesView } from './components/FeesView';
import { LoginView } from './components/LoginView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SmcLogoSvg } from './components/SmcLogoSvg';
import { StudentHomeView } from './components/StudentHomeView';
import { StudentIdCardModal } from './components/StudentIdCardModal';
import { StudentsView } from './components/StudentsView';
import { TeachersView } from './components/TeachersView';
import { TeacherSubjectsModal } from './components/TeacherSubjectsModal';
import { TimetableView } from './components/TimetableView';
import { UsersView } from './components/UsersView';
import {
  buildDefaultCampusData,
  buildGradeDocId,
  computeGradeAverage,
  DEMO_USERS_DIRECTORY,
  getProgramSubjectsByClassId,
  getTodayISO,
  isSubjectTaughtByTeacher,
  loadLocalCampusState,
  LOCAL_STORAGE_KEY,
  normalizeGradeRecord,
  saveLocalCampusState,
  seedFirestoreCampusData,
} from './data/defaultCampusData';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { loadSavedLanguage, saveLanguage, TRANSLATIONS } from './i18n/translations';
import type {
  AdminPortalSettings,
  Announcement,
  AttendanceRecord,
  AttendanceStatus,
  CampusState,
  CollegeClass,
  ExamTerm,
  FacultyMember,
  FeeTransaction,
  GradeRecord,
  Language,
  PaymentMethod,
  PortalRole,
  Student,
  TabId,
  TimetableSlot,
  UserProfile,
} from './types/smc';

interface RoleTabSpec {
  id: TabId;
  icon: React.FC<{ className?: string }>;
}

const ROLE_TAB_SPECS: Record<PortalRole, RoleTabSpec[]> = {
  admin: [
    { id: 'dashboard', icon: PieChart },
    { id: 'control', icon: SlidersHorizontal },
    { id: 'courses', icon: BookOpen },
    { id: 'students', icon: GraduationCap },
    { id: 'teachers', icon: Users },
    { id: 'timetable', icon: CalendarDays },
    { id: 'attendance', icon: ClipboardCheck },
    { id: 'exams', icon: Award },
    { id: 'fees', icon: Wallet },
    { id: 'users', icon: KeyRound },
  ],
  teacher: [
    { id: 'dashboard', icon: PieChart },
    { id: 'courses', icon: BookOpen },
    { id: 'timetable', icon: CalendarDays },
    { id: 'attendance', icon: ClipboardCheck },
    { id: 'exams', icon: Award },
  ],
  student: [
    { id: 'student_home', icon: IdCard },
    { id: 'courses', icon: BookOpen },
    { id: 'timetable', icon: CalendarDays },
  ],
};

const DEMO_USERS: Record<PortalRole, { name: string; title: string; avatar: string; studentId?: string }> = {
  admin: { name: 'Prof. Abdullahi', title: 'Admin', avatar: 'PA' },
  teacher: { name: 'Ustad Ahmed Hassan', title: 'Teacher', avatar: 'UA' },
  student: { name: 'Amina Mohamed Abdi', title: 'Student', avatar: 'AM', studentId: 'SMC-001' },
};

interface ToastMessage {
  id: number;
  text: string;
}

export default function App() {
  const [language, setLanguage] = useState<Language>(() => loadSavedLanguage());
  const t = TRANSLATIONS[language];

  const [authReady] = useState(true);
  const [firebaseUser] = useState<User | null>(null);
  const [userProfile] = useState<UserProfile | null>(null);

  const [portalSession, setPortalSession] = useState<PortalSession | null>(null);
  const [adminBearerToken, setAdminBearerToken] = useState<string | null>(null);
  const [portalSettings, setPortalSettings] = useState<AdminPortalSettings>(
    DEFAULT_ADMIN_PORTAL_SETTINGS,
  );
  const [viewRole, setViewRole] = useState<PortalRole>('admin');
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [tabHistory, setTabHistory] = useState<TabId[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openAddStudentTrigger, setOpenAddStudentTrigger] = useState(0);
  const [reportCardState, setReportCardState] = useState<{ studentId: string; term: ExamTerm } | null>(null);
  const [idCardStudentId, setIdCardStudentId] = useState<string | null>(null);
  const [editingSubjectsTeacher, setEditingSubjectsTeacher] = useState<FacultyMember | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [localCampus, setLocalCampus] = useState<CampusState>(() => loadLocalCampusState());
  const [localUsers, setLocalUsers] = useState<UserProfile[]>(DEMO_USERS_DIRECTORY);

  const [fsClasses, setFsClasses] = useState<CollegeClass[]>([]);
  const [fsFaculty, setFsFaculty] = useState<FacultyMember[]>([]);
  const [fsStudents, setFsStudents] = useState<Student[]>([]);
  const [fsTimetable, setFsTimetable] = useState<TimetableSlot[]>([]);
  const [fsAttendance, setFsAttendance] = useState<AttendanceRecord[]>([]);
  const [fsGrades, setFsGrades] = useState<GradeRecord[]>([]);
  const [fsTransactions, setFsTransactions] = useState<FeeTransaction[]>([]);
  const [fsAnnouncements, setFsAnnouncements] = useState<Announcement[]>([]);
  const [fsUsers, setFsUsers] = useState<UserProfile[]>([]);

  const isFirestoreMode = Boolean(firebaseUser && userProfile && !portalSession);

  const campus: CampusState = useMemo(
    () =>
      isFirestoreMode
        ? {
            classes: fsClasses,
            faculty: fsFaculty,
            students: fsStudents,
            timetable: fsTimetable,
            attendance: fsAttendance,
            grades: fsGrades,
            transactions: fsTransactions,
            announcements: fsAnnouncements,
          }
        : localCampus,
    [
      isFirestoreMode,
      fsClasses,
      fsFaculty,
      fsStudents,
      fsTimetable,
      fsAttendance,
      fsGrades,
      fsTransactions,
      fsAnnouncements,
      localCampus,
    ],
  );

  const activeTeacher = useMemo(
    () =>
      (portalSession?.user.role === 'teacher' && portalSession.user.linkedId
        ? campus.faculty.find((f) => f.id === portalSession.user.linkedId)
        : undefined) ||
      (userProfile?.linkedTeacherId
        ? campus.faculty.find((f) => f.id === userProfile.linkedTeacherId)
        : undefined) ||
      (userProfile?.displayName
        ? campus.faculty.find(
            (f) => f.name.toLowerCase() === userProfile.displayName.toLowerCase(),
          )
        : undefined) ||
      campus.faculty[0],
    [campus.faculty, portalSession, userProfile],
  );

  const handleToggleLanguage = (lang: Language) => {
    setLanguage(lang);
    saveLanguage(lang);
  };

  const showToast = (text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2800);
  };

  useEffect(() => {
    if (auth.currentUser) {
      void signOut(auth).catch(() => {});
    }
    void fetchAuthStatus().catch(() => {});
    void fetchPortalSettings()
      .then((next) => setPortalSettings(next))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile || portalSession) return;

    const uid = firebaseUser.uid;
    const realRole = userProfile.role;
    const isStaff = realRole === 'admin' || realRole === 'teacher';
    const isAdmin = realRole === 'admin';

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'classes'), limit(100)),
        (snap) => setFsClasses(snap.docs.map((d) => d.data() as CollegeClass)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'classes'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'timetable'), limit(200)),
        (snap) => setFsTimetable(snap.docs.map((d) => d.data() as TimetableSlot)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'timetable'),
      ),
    );

    const annQuery = isStaff
      ? query(collection(db, 'announcements'), limit(100))
      : query(collection(db, 'announcements'), where('audience', 'in', ['All', 'Students']), limit(50));

    unsubs.push(
      onSnapshot(
        annQuery,
        (snap) => {
          const list = snap.docs.map((d) => d.data() as Announcement);
          list.sort((a, b) => b.date.localeCompare(a.date));
          setFsAnnouncements(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'announcements'),
      ),
    );

    if (isStaff) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'faculty'), limit(100)),
          (snap) => setFsFaculty(snap.docs.map((d) => d.data() as FacultyMember)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'faculty'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'students'), limit(200)),
          (snap) => setFsStudents(snap.docs.map((d) => d.data() as Student)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'students'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'attendance'), limit(300)),
          (snap) => setFsAttendance(snap.docs.map((d) => d.data() as AttendanceRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'attendance'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'grades'), limit(300)),
          (snap) =>
            setFsGrades(
              snap.docs.map((d) =>
                normalizeGradeRecord(d.data() as Partial<GradeRecord> & { studentId: string }),
              ),
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'grades'),
        ),
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'students'), where('linkedUid', '==', uid), limit(10)),
          (snap) => setFsStudents(snap.docs.map((d) => d.data() as Student)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'students'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'attendance'), where('studentLinkedUid', '==', uid), limit(100)),
          (snap) => setFsAttendance(snap.docs.map((d) => d.data() as AttendanceRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'attendance'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'grades'), where('studentLinkedUid', '==', uid), limit(20)),
          (snap) =>
            setFsGrades(
              snap.docs.map((d) =>
                normalizeGradeRecord(d.data() as Partial<GradeRecord> & { studentId: string }),
              ),
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'grades'),
        ),
      );
    }

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(100)),
          (snap) => setFsUsers(snap.docs.map((d) => d.data() as UserProfile)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
        ),
      );
    }

    const txQuery = isAdmin
      ? query(collection(db, 'transactions'), limit(200))
      : !isStaff
        ? query(collection(db, 'transactions'), where('studentLinkedUid', '==', uid), limit(50))
        : null;

    if (txQuery) {
      unsubs.push(
        onSnapshot(
          txQuery,
          (snap) => {
            const list = snap.docs.map((d) => d.data() as FeeTransaction);
            list.sort((a, b) => b.date.localeCompare(a.date));
            setFsTransactions(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'transactions'),
        ),
      );
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [authReady, firebaseUser, userProfile, portalSession]);

  const navigateToTab = (nextTab: TabId) => {
    if (nextTab === activeTab) return;
    setTabHistory((prev) => [...prev.slice(-24), activeTab]);
    setActiveTab(nextTab);
  };

  const handleGoBack = () => {
    const homeTabId = ROLE_TAB_SPECS[viewRole][0].id;
    if (tabHistory.length > 0) {
      const prevTab = tabHistory[tabHistory.length - 1];
      setTabHistory((prev) => prev.slice(0, -1));
      setActiveTab(prevTab);
      return;
    }
    if (activeTab !== homeTabId) {
      setActiveTab(homeTabId);
    }
  };

  const handleCredentialSignIn = (session: PortalSession) => {
    setPortalSession(session);
    if (session.user.role === 'admin') {
      setAdminBearerToken(session.token);
    } else {
      setAdminBearerToken(null);
    }
    setViewRole(session.user.role);
    setActiveTab(ROLE_TAB_SPECS[session.user.role][0].id);
    setTabHistory([]);
    showToast(`Signed in as ${session.user.displayName}`);
  };

  const handleSwitchPortalRole = (role: PortalRole) => {
    const allowed = isFirestoreMode
      ? userProfile?.role === 'admin'
      : portalSession?.user.role === 'admin';
    if (!allowed) return;
    setViewRole(role);
    setActiveTab(ROLE_TAB_SPECS[role][0].id);
    setTabHistory([]);
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setPortalSession(null);
    setAdminBearerToken(null);
    setTabHistory([]);
    setMobileMenuOpen(false);
  };

  const handleSeedFirestore = async () => {
    if (!firebaseUser) return;
    setSeeding(true);
    try {
      await seedFirestoreCampusData(firebaseUser.uid);
      showToast('Skylight Modern College sample data loaded');
    } finally {
      setSeeding(false);
    }
  };

  const handleResetData = async () => {
    if (isFirestoreMode && firebaseUser && userProfile?.role === 'admin') {
      await handleSeedFirestore();
      return;
    }
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    const defaults = buildDefaultCampusData();
    setLocalCampus(defaults);
    setLocalUsers(DEMO_USERS_DIRECTORY);
    saveLocalCampusState(defaults);
    showToast('Demo data reset to defaults');
  };

  const updateLocalCampus = (updater: (prev: CampusState) => CampusState) => {
    setLocalCampus((prev) => {
      const next = updater(prev);
      saveLocalCampusState(next);
      return next;
    });
  };

  const handleRestoreCampusBackup = (nextCampus: CampusState) => {
    setLocalCampus(nextCampus);
    saveLocalCampusState(nextCampus);
  };

  // ===========================================================================
  // CRUD HANDLERS (FIRESTORE OR LOCAL PREVIEW)
  // ===========================================================================
  const handleAddClass = async (clsInput: Omit<CollegeClass, 'ownerId'>) => {
    if (isFirestoreMode && firebaseUser) {
      const ts = serverTimestamp();
      try {
        await setDoc(doc(db, 'classes', clsInput.id), {
          ...clsInput,
          ownerId: firebaseUser.uid,
          createdAt: ts,
          updatedAt: ts,
        });
        showToast('Class & shift created');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `classes/${clsInput.id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      classes: [...prev.classes, { ...clsInput, ownerId: 'local-admin' }],
    }));
    showToast('Class & shift created');
  };

  const handleUpdateClass = async (
    id: string,
    updates: Pick<CollegeClass, 'name' | 'room' | 'shift' | 'capacity'>,
  ) => {
    if (isFirestoreMode) {
      try {
        await updateDoc(doc(db, 'classes', id), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
        showToast('Class updated');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `classes/${id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      classes: prev.classes.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    }));
    showToast('Class updated');
  };

  const handleDeleteClass = async (id: string) => {
    if (isFirestoreMode) {
      try {
        await deleteDoc(doc(db, 'classes', id));
        showToast('Class removed');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `classes/${id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      classes: prev.classes.filter((c) => c.id !== id),
    }));
    showToast('Class removed');
  };

  const handleAddStudent = async (
    studentInput: Omit<Student, 'ownerId' | 'paidFee' | 'linkedUid'>,
  ) => {
    const cleanDiscount = Number(studentInput.discount || 0);
    const cleanShift = studentInput.shift || 'Morning';
    const initialGradeId = buildGradeDocId(studentInput.id, 'Term 1');

    if (isFirestoreMode && firebaseUser) {
      const ts = serverTimestamp();
      const studentDoc: Student = {
        ...studentInput,
        shift: cleanShift,
        discount: cleanDiscount,
        paidFee: 0,
        linkedUid: '',
        ownerId: firebaseUser.uid,
      };
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'students', studentDoc.id), {
          ...studentDoc,
          createdAt: ts,
          updatedAt: ts,
        });
        batch.set(doc(db, 'grades', initialGradeId), {
          id: initialGradeId,
          studentId: studentDoc.id,
          studentLinkedUid: '',
          term: 'Term 1',
          s1: 75,
          s2: 75,
          s3: 75,
          s4: 75,
          ownerId: firebaseUser.uid,
          createdAt: ts,
          updatedAt: ts,
        });
        await batch.commit();
        showToast('Student registered');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `students/${studentDoc.id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      students: [
        {
          ...studentInput,
          shift: cleanShift,
          discount: cleanDiscount,
          paidFee: 0,
          linkedUid: '',
          ownerId: 'local-admin',
        },
        ...prev.students,
      ],
      grades: [
        ...prev.grades,
        {
          id: initialGradeId,
          studentId: studentInput.id,
          studentLinkedUid: '',
          term: 'Term 1',
          s1: 75,
          s2: 75,
          s3: 75,
          s4: 75,
          ownerId: 'local-admin',
        },
      ],
    }));
    showToast('Student registered');
  };

  const handleUpdateStudent = async (
    id: string,
    updates: Pick<
      Student,
      'name' | 'classId' | 'shift' | 'phone' | 'guardian' | 'address' | 'totalFee' | 'discount'
    >,
  ) => {
    if (isFirestoreMode) {
      try {
        await updateDoc(doc(db, 'students', id), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
        showToast('Student updated');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `students/${id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    }));
    showToast('Student updated');
  };

  const handleDeleteStudent = async (id: string) => {
    if (isFirestoreMode) {
      try {
        await deleteDoc(doc(db, 'students', id));
        showToast('Student removed');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `students/${id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== id),
    }));
    showToast('Student removed');
  };

  const handleAddTeacher = async (
    member: Omit<FacultyMember, 'ownerId'>,
  ) => {
    const id = member.id.trim();
    if (isFirestoreMode && firebaseUser) {
      const ts = serverTimestamp();
      try {
        await setDoc(doc(db, 'faculty', id), {
          ...member,
          id,
          ownerId: firebaseUser.uid,
          createdAt: ts,
          updatedAt: ts,
        });
        showToast('Faculty member added');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `faculty/${id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      faculty: [...prev.faculty, { ...member, id, ownerId: 'local-admin' }],
    }));
    showToast('Faculty member added');
  };

  const handleUpdateTeacher = async (
    id: string,
    updates: Pick<FacultyMember, 'name' | 'dept' | 'subject' | 'taughtSubjects' | 'phone'>,
  ) => {
    if (isFirestoreMode) {
      try {
        await updateDoc(doc(db, 'faculty', id), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
        showToast('Faculty member updated');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `faculty/${id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      faculty: prev.faculty.map((f) => (f.id === id ? { ...f, ...updates } : f)),
    }));
    showToast('Faculty member updated');
  };

  const handleUpdateTeacherSubjects = async (teacherId: string, subjects: string[]) => {
    if (viewRole === 'teacher' && !portalSettings.teachersCanEditSubjects) {
      showToast('Subject editing is currently locked by Admin');
      return;
    }
    const cleanSubjects = Array.from(
      new Set(
        subjects
          .map((s) => s.trim().slice(0, 80))
          .filter((s) => s.length >= 2),
      ),
    ).slice(0, 30);
    const rawSummary = cleanSubjects.length > 0 ? cleanSubjects.join(', ').slice(0, 240) : 'General';
    const summary = rawSummary.length >= 2 ? rawSummary : 'General';

    if (isFirestoreMode && firebaseUser) {
      if (userProfile?.role === 'teacher' && userProfile.linkedTeacherId !== teacherId) {
        showToast('Ask Admin to link your Google account to your Teacher ID in Accounts');
        return;
      }
      try {
        await updateDoc(doc(db, 'faculty', teacherId), {
          subject: summary,
          taughtSubjects: cleanSubjects,
          updatedAt: serverTimestamp(),
        });
        showToast('My teaching subjects updated');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `faculty/${teacherId}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      faculty: prev.faculty.map((f) =>
        f.id === teacherId ? { ...f, subject: summary, taughtSubjects: cleanSubjects } : f,
      ),
    }));
    showToast('My teaching subjects updated');
  };

  const handleDeleteTeacher = async (id: string) => {
    if (isFirestoreMode) {
      try {
        await deleteDoc(doc(db, 'faculty', id));
        showToast('Faculty member removed');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `faculty/${id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      faculty: prev.faculty.filter((f) => f.id !== id),
    }));
    showToast('Faculty member removed');
  };

  const handleAddTimetableSlot = async (
    slot: Omit<TimetableSlot, 'id' | 'ownerId'>,
  ) => {
    const id = `TT-${Date.now()}`;
    if (isFirestoreMode && firebaseUser) {
      const ts = serverTimestamp();
      try {
        await setDoc(doc(db, 'timetable', id), {
          id,
          ...slot,
          ownerId: firebaseUser.uid,
          createdAt: ts,
          updatedAt: ts,
        });
        showToast('Schedule slot added');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `timetable/${id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      timetable: [...prev.timetable, { id, ...slot, ownerId: 'local-admin' }],
    }));
    showToast('Schedule slot added');
  };

  const handleDeleteTimetableSlot = async (id: string) => {
    if (isFirestoreMode) {
      try {
        await deleteDoc(doc(db, 'timetable', id));
        showToast('Schedule slot removed');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `timetable/${id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      timetable: prev.timetable.filter((item) => item.id !== id),
    }));
    showToast('Schedule slot removed');
  };

  const handleSaveAttendanceRoll = async (
    date: string,
    classId: string,
    entries: { studentId: string; studentLinkedUid: string; status: AttendanceStatus }[],
  ) => {
    if (viewRole === 'teacher' && !portalSettings.teachersCanTakeAttendance) {
      showToast('Attendance roll call is currently locked by Admin');
      return;
    }
    if (isFirestoreMode && firebaseUser) {
      const batch = writeBatch(db);
      const ts = serverTimestamp();
      for (const entry of entries) {
        const recordId = `${date}_${classId}_${entry.studentId}`;
        const existing = campus.attendance.find((a) => a.id === recordId);
        if (existing) {
          batch.update(doc(db, 'attendance', recordId), {
            status: entry.status,
            updatedAt: ts,
          });
        } else {
          batch.set(doc(db, 'attendance', recordId), {
            id: recordId,
            date,
            classId,
            studentId: entry.studentId,
            studentLinkedUid: entry.studentLinkedUid,
            status: entry.status,
            ownerId: firebaseUser.uid,
            createdAt: ts,
            updatedAt: ts,
          });
        }
      }
      try {
        await batch.commit();
        showToast('Attendance roll saved');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `attendance:${date}_${classId}`);
      }
      return;
    }

    updateLocalCampus((prev) => {
      const remaining = prev.attendance.filter(
        (a) => !(a.date === date && a.classId === classId),
      );
      const nextEntries: AttendanceRecord[] = entries.map((e) => ({
        id: `${date}_${classId}_${e.studentId}`,
        date,
        classId,
        studentId: e.studentId,
        studentLinkedUid: e.studentLinkedUid,
        status: e.status,
        ownerId: 'local-admin',
      }));
      return {
        ...prev,
        attendance: [...remaining, ...nextEntries],
      };
    });
    showToast('Attendance roll saved');
  };

  const handleSaveGrades = async (
    studentId: string,
    studentLinkedUid: string,
    scores: ExamScoresPayload,
  ) => {
    if (viewRole === 'teacher' && !portalSettings.examGradingOpen) {
      showToast('Exam mark entry is currently locked by Admin');
      return;
    }
    const gradeId = buildGradeDocId(studentId, scores.term);
    const targetStudent = campus.students.find((s) => s.id === studentId);
    let safeScores: ExamScoresPayload = scores;

    if (viewRole === 'teacher' && targetStudent) {
      const existingGrade = normalizeGradeRecord(
        campus.grades.find(
          (g) => g.id === gradeId || (g.studentId === studentId && g.term === scores.term),
        ) || {
          id: gradeId,
          studentId,
          studentLinkedUid,
          term: scores.term,
          ownerId: '',
        },
      );
      const labels = getProgramSubjectsByClassId(targetStudent.classId, campus.classes);
      const allowedKeys: ('s1' | 's2' | 's3' | 's4')[] = ['s1', 's2', 's3', 's4'];
      const merged: ExamScoresPayload = {
        term: scores.term,
        s1: existingGrade.s1,
        s2: existingGrade.s2,
        s3: existingGrade.s3,
        s4: existingGrade.s4,
      };
      let touchedAny = false;
      labels.slice(0, 4).forEach((label, idx) => {
        const k = allowedKeys[idx];
        if (
          isSubjectTaughtByTeacher(
            activeTeacher,
            targetStudent.classId,
            label,
            campus.timetable,
          )
        ) {
          merged[k] = scores[k];
          touchedAny = true;
        }
      });
      if (!touchedAny) {
        showToast('Permission denied: you do not teach any subject in this class');
        return;
      }
      safeScores = merged;
    }

    if (isFirestoreMode && firebaseUser) {
      const gradeRef = doc(db, 'grades', gradeId);
      const ts = serverTimestamp();
      try {
        const snap = await getDoc(gradeRef);
        const createdAt = snap.exists() ? snap.data().createdAt || ts : ts;
        const resolvedLinkedUid = snap.exists()
          ? snap.data().studentLinkedUid ?? studentLinkedUid
          : studentLinkedUid;
        const resolvedOwner = snap.exists()
          ? snap.data().ownerId || firebaseUser.uid
          : firebaseUser.uid;
        await setDoc(gradeRef, {
          id: gradeId,
          studentId,
          studentLinkedUid: resolvedLinkedUid,
          term: safeScores.term,
          s1: safeScores.s1,
          s2: safeScores.s2,
          s3: safeScores.s3,
          s4: safeScores.s4,
          ownerId: resolvedOwner,
          createdAt,
          updatedAt: ts,
        });
        showToast(`${safeScores.term} marks updated`);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `grades/${gradeId}`);
      }
      return;
    }

    updateLocalCampus((prev) => {
      const exists = prev.grades.some(
        (g) => g.id === gradeId || (g.studentId === studentId && g.term === safeScores.term),
      );
      return {
        ...prev,
        grades: exists
          ? prev.grades.map((g) =>
              g.id === gradeId || (g.studentId === studentId && g.term === safeScores.term)
                ? { ...g, id: gradeId, ...safeScores }
                : g,
            )
          : [
              ...prev.grades,
              {
                id: gradeId,
                studentId,
                studentLinkedUid,
                ...safeScores,
                ownerId: 'local-admin',
              },
            ],
      };
    });
    showToast(`${safeScores.term} marks updated`);
  };

  const handleRecordPayment = async (
    student: Student,
    amount: number,
    method: PaymentMethod,
  ): Promise<FeeTransaction> => {
    const txId = `REC-${Math.floor(1000 + Math.random() * 9000)}`;
    const date = getTodayISO();

    if (isFirestoreMode && firebaseUser) {
      const tx: FeeTransaction = {
        id: txId,
        studentId: student.id,
        studentLinkedUid: student.linkedUid,
        amount,
        method,
        date,
        ownerId: firebaseUser.uid,
      };
      const ts = serverTimestamp();
      const batch = writeBatch(db);
      batch.update(doc(db, 'students', student.id), {
        paidFee: student.paidFee + amount,
        updatedAt: ts,
      });
      batch.set(doc(db, 'transactions', txId), {
        ...tx,
        createdAt: ts,
        updatedAt: ts,
      });

      try {
        await batch.commit();
        showToast(`$${amount} payment recorded`);
        return tx;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
      }
    }

    const tx: FeeTransaction = {
      id: txId,
      studentId: student.id,
      studentLinkedUid: student.linkedUid,
      amount,
      method,
      date,
      ownerId: 'local-admin',
    };
    updateLocalCampus((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === student.id ? { ...s, paidFee: s.paidFee + amount } : s,
      ),
      transactions: [tx, ...prev.transactions],
    }));
    showToast(`$${amount} payment recorded`);
    return tx;
  };

  const handleAddAnnouncement = async (
    ann: Omit<Announcement, 'id' | 'date' | 'ownerId' | 'authorName'>,
  ) => {
    const id = `ANN-${Date.now()}`;
    const date = getTodayISO();
    const rawAuthor = (activeUserMeta.name || '').trim();
    const authorName = rawAuthor.length >= 2 ? rawAuthor.slice(0, 100) : 'SMC Administration';

    if (isFirestoreMode && firebaseUser) {
      const ts = serverTimestamp();
      try {
        await setDoc(doc(db, 'announcements', id), {
          id,
          ...ann,
          authorName,
          date,
          ownerId: firebaseUser.uid,
          createdAt: ts,
          updatedAt: ts,
        });
        showToast('Campus notice posted');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `announcements/${id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      announcements: [
        {
          id,
          ...ann,
          authorName,
          date,
          ownerId: 'local-admin',
        },
        ...prev.announcements,
      ],
    }));
    showToast('Campus notice posted');
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (isFirestoreMode) {
      try {
        await deleteDoc(doc(db, 'announcements', id));
        showToast('Notice removed');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
      }
      return;
    }

    updateLocalCampus((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
    }));
    showToast('Notice removed');
  };

  const handleUpdateUserAccess = async (
    uid: string,
    updates: { role: PortalRole; linkedStudentId: string; linkedTeacherId: string },
  ) => {
    if (isFirestoreMode && firebaseUser && userProfile?.role === 'admin') {
      const targetUser = fsUsers.find((u) => u.uid === uid);
      const ts = serverTimestamp();
      const batch = writeBatch(db);

      batch.update(doc(db, 'users', uid), {
        role: updates.role,
        linkedStudentId: updates.linkedStudentId,
        linkedTeacherId: updates.linkedTeacherId,
        updatedAt: ts,
      });

      try {
        const adminRef = doc(db, 'admins', uid);
        const adminSnap = await getDoc(adminRef);
        if (updates.role === 'admin' && !adminSnap.exists() && targetUser) {
          batch.set(adminRef, {
            uid,
            email: targetUser.email,
            createdAt: ts,
          });
        } else if (
          updates.role !== 'admin' &&
          adminSnap.exists() &&
          uid !== firebaseUser.uid
        ) {
          batch.delete(adminRef);
        }

        // Unlink previously linked student records for this uid if different
        const prevStudentsSnap = await getDocs(
          query(collection(db, 'students'), where('linkedUid', '==', uid)),
        );
        for (const stDoc of prevStudentsSnap.docs) {
          if (stDoc.id !== updates.linkedStudentId) {
            batch.update(stDoc.ref, { linkedUid: '', updatedAt: ts });
          }
        }

        // Propagate uid to newly linked student & historical attendance/grades/transactions
        if (updates.linkedStudentId) {
          const stRef = doc(db, 'students', updates.linkedStudentId);
          const stSnap = await getDoc(stRef);
          if (stSnap.exists()) {
            batch.update(stRef, { linkedUid: uid, updatedAt: ts });
          }

          const [attSnap, grSnap, txSnap] = await Promise.all([
            getDocs(
              query(collection(db, 'attendance'), where('studentId', '==', updates.linkedStudentId)),
            ),
            getDocs(
              query(collection(db, 'grades'), where('studentId', '==', updates.linkedStudentId)),
            ),
            getDocs(
              query(
                collection(db, 'transactions'),
                where('studentId', '==', updates.linkedStudentId),
              ),
            ),
          ]);

          for (const d of attSnap.docs) {
            batch.update(d.ref, { studentLinkedUid: uid, updatedAt: ts });
          }
          for (const d of txSnap.docs) {
            batch.update(d.ref, { studentLinkedUid: uid, updatedAt: ts });
          }
          for (const d of grSnap.docs) {
            const raw = d.data() as Partial<GradeRecord> & {
              studentId: string;
              createdAt?: unknown;
              ownerId?: string;
            };
            const normalized = normalizeGradeRecord({
              ...raw,
              id: d.id,
              studentLinkedUid: uid,
            });
            batch.set(d.ref, {
              ...normalized,
              ownerId: raw.ownerId || firebaseUser.uid,
              createdAt: raw.createdAt || ts,
              updatedAt: ts,
            });
          }
        }

        await batch.commit();
        showToast('Account access & student link saved');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
      }
      return;
    }

    setLocalUsers((prev) =>
      prev.map((u) =>
        u.uid === uid
          ? {
              ...u,
              role: updates.role,
              linkedStudentId: updates.linkedStudentId || undefined,
              linkedTeacherId: updates.linkedTeacherId || undefined,
            }
          : u,
      ),
    );
    updateLocalCampus((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === updates.linkedStudentId
          ? { ...s, linkedUid: uid }
          : s.linkedUid === uid
            ? { ...s, linkedUid: '' }
            : s,
      ),
      attendance: prev.attendance.map((a) =>
        a.studentId === updates.linkedStudentId ? { ...a, studentLinkedUid: uid } : a,
      ),
      grades: prev.grades.map((g) =>
        g.studentId === updates.linkedStudentId ? { ...g, studentLinkedUid: uid } : g,
      ),
      transactions: prev.transactions.map((tx) =>
        tx.studentId === updates.linkedStudentId ? { ...tx, studentLinkedUid: uid } : tx,
      ),
    }));
    showToast('Account access updated');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0F2547] flex flex-col items-center justify-center p-6 text-white">
        <div className="w-20 h-20 bg-white rounded-full mb-4 overflow-hidden shadow-lg">
          <SmcLogoSvg />
        </div>
        <p className="font-display font-bold text-sm">Loading Skylight Modern College...</p>
      </div>
    );
  }

  const isLoggedIn = isFirestoreMode || Boolean(portalSession);
  if (!isLoggedIn) {
    return (
      <>
        <LoginView
          onCredentialSignIn={handleCredentialSignIn}
          portalSettings={portalSettings}
          language={language}
          t={t}
          onToggleLanguage={handleToggleLanguage}
        />
        <OfflineIndicator language={language} />
      </>
    );
  }

  const tabs = ROLE_TAB_SPECS[viewRole].map((spec) => ({
    ...spec,
    label: t.tabs[spec.id],
  }));
  const currentTabObj = tabs.find((item) => item.id === activeTab) || tabs[0];
  const homeTabId = ROLE_TAB_SPECS[viewRole][0].id;
  const canGoBack = tabHistory.length > 0 || currentTabObj.id !== homeTabId;

  const activeStudent =
    (portalSession?.user.role === 'student' && portalSession.user.linkedId
      ? campus.students.find((s) => s.id === portalSession.user.linkedId)
      : undefined) ||
    (userProfile?.linkedStudentId
      ? campus.students.find((s) => s.id === userProfile.linkedStudentId)
      : undefined) ||
    (firebaseUser
      ? campus.students.find((s) => s.linkedUid === firebaseUser.uid)
      : undefined) ||
    campus.students.find((s) => s.id === 'SMC-001') ||
    campus.students[0];

  const activeUserMeta =
    isFirestoreMode && !(userProfile?.role === 'admin' && viewRole !== 'admin')
      ? {
          name: userProfile?.displayName || 'SMC User',
          title:
            viewRole === 'admin'
              ? 'Admin'
              : viewRole === 'teacher'
                ? 'Teacher'
                : 'Student',
          avatar: (userProfile?.displayName || 'SM')
            .split(' ')
            .map((n) => n[0])
            .slice(0, 2)
            .join('')
            .toUpperCase(),
        }
    : viewRole === 'student' && activeStudent
      ? {
          name: activeStudent.name,
          title: `${activeStudent.id} · Student`,
          avatar: activeStudent.name
            .split(' ')
            .map((n) => n[0])
            .slice(0, 2)
            .join('')
            .toUpperCase(),
        }
      : viewRole === 'teacher' && activeTeacher
        ? {
            name: activeTeacher.name,
            title: `${activeTeacher.id} · ${activeTeacher.dept}`,
            avatar: activeTeacher.name
              .replace(/^(Ustad|Eng\.|Dr\.|Macalin)\s+/i, '')
              .slice(0, 2)
              .toUpperCase(),
          }
        : DEMO_USERS[viewRole];

  const reportCardStudent = reportCardState
    ? campus.students.find((s) => s.id === reportCardState.studentId) || null
    : null;

  const reportCardGrade =
    reportCardStudent && reportCardState
      ? campus.grades.find(
          (g) =>
            g.id === buildGradeDocId(reportCardStudent.id, reportCardState.term) ||
            (g.studentId === reportCardStudent.id && g.term === reportCardState.term),
        ) || null
      : null;

  const reportCardClassName = reportCardStudent
    ? campus.classes.find((c) => c.id === reportCardStudent.classId)?.name || 'General'
    : 'General';

  let reportCardRankLabel: string | undefined;
  if (reportCardStudent && reportCardState) {
    const classmates = campus.students.filter((s) => s.classId === reportCardStudent.classId);
    const ranked = classmates
      .map((s) => {
        const g =
          campus.grades.find(
            (gr) =>
              gr.id === buildGradeDocId(s.id, reportCardState.term) ||
              (gr.studentId === s.id && gr.term === reportCardState.term),
          ) ||
          normalizeGradeRecord({
            studentId: s.id,
            studentLinkedUid: s.linkedUid,
            term: reportCardState.term,
            ownerId: s.ownerId,
          });
        return { id: s.id, avg: computeGradeAverage(g, s.classId, campus.classes) };
      })
      .sort((a, b) => b.avg - a.avg);
    const rankIdx = ranked.findIndex((r) => r.id === reportCardStudent.id);
    if (rankIdx >= 0) {
      reportCardRankLabel = `#${rankIdx + 1} of ${ranked.length}`;
    }
  }

  const idCardStudent = idCardStudentId
    ? campus.students.find((s) => s.id === idCardStudentId) || null
    : null;

  const isAdminSession = isFirestoreMode
    ? userProfile?.role === 'admin'
    : portalSession?.user.role === 'admin';
  const canSwitchRoles = isAdminSession;
  const activeLocksCount = [
    !portalSettings.allowTeacherLogin,
    !portalSettings.allowStudentLogin,
    !portalSettings.teachersCanEditSubjects,
    !portalSettings.examGradingOpen,
    !portalSettings.teachersCanTakeAttendance,
    !portalSettings.publishResultsToStudents,
  ].filter(Boolean).length;
  const canEditSubjects = viewRole === 'admin' || portalSettings.teachersCanEditSubjects;
  const canEditAttendance = viewRole === 'admin' || portalSettings.teachersCanTakeAttendance;
  const canGradeExams = viewRole === 'admin' || portalSettings.examGradingOpen;

  return (
    <div className="min-h-screen flex bg-[#F4F7FB]">
      <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#0F2547] text-white border border-[#F97316]/40 shadow-xl text-xs font-bold"
          >
            <CheckCircle2 className="w-4 h-4 text-[#F97316] shrink-0" />
            <span>{toast.text}</span>
          </div>
        ))}
      </div>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-[#0A1931]/60 z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-[#0F2547] text-white flex flex-col transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 flex items-center gap-3 border-b border-white/10">
          <div className="w-12 h-12 bg-white rounded-full shrink-0 overflow-hidden shadow-sm">
            <SmcLogoSvg />
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-extrabold text-lg tracking-wide leading-none">
              SMC
            </h2>
            <p className="text-[11px] text-[#F97316] font-semibold truncate mt-1">
              {portalSettings.campusLocation || t.location}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close sidebar"
            className="ml-auto lg:hidden text-white/75 hover:text-white p-1.5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mx-4 mt-4 p-3 rounded-xl bg-[#173463] flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#F97316] text-white font-display font-bold flex items-center justify-center text-xs shrink-0">
            {activeUserMeta.avatar}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">{activeUserMeta.name}</p>
            <p className="text-[11px] text-white/65 truncate">
              {activeUserMeta.title} · {isFirestoreMode ? 'Cloud Sync' : 'Preview'}
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = currentTabObj.id === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  navigateToTab(tab.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#F97316] text-white'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-white' : 'text-[#F97316]'
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-1.5">
          {isAdminSession && (
            <button
              type="button"
              onClick={() => void handleResetData()}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>{isFirestoreMode ? t.loadSampleData : t.resetData}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-[#F97316]/20 text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-20 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-xl text-[#0F2547] hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleGoBack}
              disabled={!canGoBack}
              aria-label={t.actions.back}
              title={t.actions.back}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                canGoBack
                  ? 'border-slate-200 bg-[#F4F7FB] text-[#0F2547] hover:border-[#F97316] hover:bg-[#FFF7ED] hover:text-[#F97316] cursor-pointer'
                  : 'border-slate-100 bg-slate-50 text-slate-300 cursor-default'
              }`}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{t.actions.back}</span>
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden md:inline text-slate-400 font-medium whitespace-nowrap">
                {portalSettings.collegeName || t.collegeName}
              </span>
              <span className="hidden md:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-bold text-base sm:text-lg text-[#0F2547] truncate">
                {currentTabObj.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden xl:inline text-xs font-semibold text-slate-500 whitespace-nowrap">
              {portalSettings.activeTermLabel || t.termLabel}
            </span>

            {isAdminSession && viewRole === 'admin' && currentTabObj.id !== 'control' && (
              <button
                type="button"
                onClick={() => navigateToTab('control')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-[#F4F7FB] hover:border-[#F97316] hover:bg-[#FFF7ED] text-[#0F2547] text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                <span className="hidden sm:inline">{t.actions.adminControl}</span>
              </button>
            )}

            {isAdminSession && viewRole === 'admin' && currentTabObj.id !== 'users' && (
              <button
                type="button"
                onClick={() => navigateToTab('users')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-[#F4F7FB] hover:border-[#F97316] hover:bg-[#FFF7ED] text-[#0F2547] text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                <span className="hidden sm:inline">{t.actions.passwords}</span>
              </button>
            )}

            <PWAInstallButton language={language} variant="header" />

            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-[#F4F7FB] p-0.5 text-[11px] font-bold">
              <Languages className="w-3.5 h-3.5 text-[#F97316] mx-1.5 hidden sm:block" />
              <button
                type="button"
                onClick={() => handleToggleLanguage('en')}
                className={`px-2 py-1 rounded-lg transition-colors whitespace-nowrap ${
                  language === 'en'
                    ? 'bg-[#0F2547] text-white'
                    : 'text-slate-600 hover:text-[#0F2547]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleToggleLanguage('so')}
                className={`px-2 py-1 rounded-lg transition-colors whitespace-nowrap ${
                  language === 'so'
                    ? 'bg-[#0F2547] text-white'
                    : 'text-slate-600 hover:text-[#0F2547]'
                }`}
              >
                SO
              </button>
            </div>

            {canSwitchRoles && (
              <select
                value={viewRole}
                onChange={(e) => handleSwitchPortalRole(e.target.value as PortalRole)}
                aria-label="Switch portal role"
                className="text-xs font-bold px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 bg-[#F4F7FB] text-[#0F2547] focus:outline-none focus:border-[#F97316] cursor-pointer whitespace-nowrap shrink-0"
              >
                <option value="admin">{t.portalAdmin}</option>
                <option value="teacher">{t.portalTeacher}</option>
                <option value="student">{t.portalStudent}</option>
              </select>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {portalSettings.maintenanceBanner && (
            <div className="mb-5 px-4 py-3 rounded-2xl bg-[#FFF7ED] border border-[#F97316]/40 text-xs font-semibold text-[#0F2547] flex items-center gap-2.5">
              <Megaphone className="w-4 h-4 text-[#F97316] shrink-0" />
              <span>{portalSettings.maintenanceBanner}</span>
            </div>
          )}

          {currentTabObj.id === 'dashboard' && (
            <DashboardView
              campus={campus}
              role={viewRole}
              t={t}
              authorName={activeUserMeta.name}
              activeTeacher={activeTeacher}
              canEditSubjects={canEditSubjects}
              activeLocksCount={activeLocksCount}
              isFirestoreMode={isFirestoreMode}
              canSeedFirestore={userProfile?.role === 'admin'}
              seeding={seeding}
              onSeedFirestore={handleSeedFirestore}
              onAddAnnouncement={handleAddAnnouncement}
              onDeleteAnnouncement={handleDeleteAnnouncement}
              onOpenMySubjects={() =>
                canEditSubjects && activeTeacher && setEditingSubjectsTeacher(activeTeacher)
              }
              onNavigate={(tab, openAdd) => {
                navigateToTab(tab);
                if (openAdd) {
                  setOpenAddStudentTrigger((c) => c + 1);
                }
              }}
            />
          )}

          {currentTabObj.id === 'control' && (
            <AdminControlView
              language={language}
              campus={campus}
              settings={portalSettings}
              adminBearerToken={adminBearerToken}
              onAdminBearerToken={setAdminBearerToken}
              onSettingsUpdated={setPortalSettings}
              onRestoreCampusBackup={handleRestoreCampusBackup}
              onResetCampusData={handleResetData}
              onNavigate={(tab) => navigateToTab(tab)}
              onToast={showToast}
            />
          )}

          {currentTabObj.id === 'courses' && (
            <CoursesView
              classes={campus.classes}
              students={campus.students}
              role={viewRole}
              activeTeacher={activeTeacher}
              timetable={campus.timetable}
              canEditSubjects={canEditSubjects}
              onOpenMySubjects={() =>
                canEditSubjects && activeTeacher && setEditingSubjectsTeacher(activeTeacher)
              }
              onAddClass={handleAddClass}
              onUpdateClass={handleUpdateClass}
              onDeleteClass={handleDeleteClass}
              onOpenTimetable={() => navigateToTab('timetable')}
              onToast={showToast}
            />
          )}

          {currentTabObj.id === 'students' && (
            <StudentsView
              students={campus.students}
              classes={campus.classes}
              openAddTrigger={openAddStudentTrigger}
              onAddStudent={handleAddStudent}
              onUpdateStudent={handleUpdateStudent}
              onDeleteStudent={handleDeleteStudent}
              onOpenReportCard={(id) =>
                setReportCardState({ studentId: id, term: portalSettings.defaultExamTerm })
              }
              onOpenIdCard={(id) => setIdCardStudentId(id)}
              onToast={showToast}
            />
          )}

          {currentTabObj.id === 'teachers' && (
            <TeachersView
              faculty={campus.faculty}
              onAddTeacher={handleAddTeacher}
              onUpdateTeacher={handleUpdateTeacher}
              onEditTeacherSubjects={(member) => setEditingSubjectsTeacher(member)}
              onDeleteTeacher={handleDeleteTeacher}
              onToast={showToast}
            />
          )}

          {currentTabObj.id === 'timetable' && (
            <TimetableView
              timetable={campus.timetable}
              classes={campus.classes}
              faculty={campus.faculty}
              role={viewRole}
              studentClassId={activeStudent?.classId}
              activeTeacher={activeTeacher}
              onAddSlot={handleAddTimetableSlot}
              onDeleteSlot={handleDeleteTimetableSlot}
            />
          )}

          {currentTabObj.id === 'attendance' && (
            <AttendanceView
              classes={campus.classes}
              students={campus.students}
              attendance={campus.attendance}
              canEditAttendance={canEditAttendance}
              onSaveRoll={handleSaveAttendanceRoll}
              onToast={showToast}
            />
          )}

          {currentTabObj.id === 'exams' && (
            <ExamsView
              students={campus.students}
              classes={campus.classes}
              grades={campus.grades}
              timetable={campus.timetable}
              role={viewRole}
              activeTeacher={activeTeacher}
              gradingOpen={canGradeExams}
              canEditSubjects={canEditSubjects}
              defaultTerm={portalSettings.defaultExamTerm}
              onSaveGrades={handleSaveGrades}
              onOpenReportCard={(id, term) => setReportCardState({ studentId: id, term })}
              onOpenMySubjects={() =>
                canEditSubjects && activeTeacher && setEditingSubjectsTeacher(activeTeacher)
              }
              onToast={showToast}
            />
          )}

          {currentTabObj.id === 'fees' && (
            <FeesView
              students={campus.students}
              transactions={campus.transactions}
              onRecordPayment={handleRecordPayment}
              onToast={showToast}
            />
          )}

          {currentTabObj.id === 'users' && (
            <UsersView
              students={campus.students}
              faculty={campus.faculty}
              adminBearerToken={adminBearerToken}
              onAdminBearerToken={setAdminBearerToken}
              onToast={showToast}
            />
          )}

          {currentTabObj.id === 'student_home' && (
            <StudentHomeView
              student={activeStudent}
              classes={campus.classes}
              grades={campus.grades}
              attendance={campus.attendance}
              transactions={campus.transactions}
              announcements={campus.announcements}
              resultsPublished={portalSettings.publishResultsToStudents}
              defaultTerm={portalSettings.defaultExamTerm}
              collegeName={portalSettings.collegeName}
              campusLocation={portalSettings.campusLocation}
              onOpenReportCard={(id, term) => setReportCardState({ studentId: id, term })}
              onOpenIdCard={(id) => setIdCardStudentId(id)}
            />
          )}
        </main>
      </div>

      <ReportCardModal
        student={reportCardStudent}
        grade={reportCardGrade}
        classNameLabel={reportCardClassName}
        classes={campus.classes}
        rankLabel={reportCardRankLabel}
        termLabel={reportCardState?.term}
        collegeName={portalSettings.collegeName}
        campusLocation={portalSettings.campusLocation}
        onClose={() => setReportCardState(null)}
      />

      <StudentIdCardModal
        student={idCardStudent}
        classes={campus.classes}
        onClose={() => setIdCardStudentId(null)}
      />

      <TeacherSubjectsModal
        open={Boolean(editingSubjectsTeacher)}
        teacher={editingSubjectsTeacher || undefined}
        timetable={campus.timetable}
        onSave={handleUpdateTeacherSubjects}
        onClose={() => setEditingSubjectsTeacher(null)}
      />

      <OfflineIndicator language={language} />
    </div>
  );
}
