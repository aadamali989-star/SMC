import type { Language } from '../types/smc';

export interface Translations {
  collegeName: string;
  location: string;
  termLabel: string;
  signInGoogle: string;
  signingIn: string;
  quickPortalPreview: string;
  enterDemoPortal: string;
  signOut: string;
  loadSampleData: string;
  resetData: string;
  portalAdmin: string;
  portalTeacher: string;
  portalStudent: string;
  tabs: {
    dashboard: string;
    control: string;
    courses: string;
    students: string;
    teachers: string;
    timetable: string;
    attendance: string;
    exams: string;
    fees: string;
    users: string;
    student_home: string;
  };
  kpis: {
    students: string;
    faculty: string;
    attendance: string;
    feesCollected: string;
    activePrograms: string;
    weeklySessions: string;
  };
  actions: {
    addStudent: string;
    takeAttendance: string;
    examMarks: string;
    collectFee: string;
    cancel: string;
    save: string;
    update: string;
    close: string;
    delete: string;
    confirmDeleteTitle: string;
    print: string;
    exportCsv: string;
    postNotice: string;
    editMySubjects: string;
    back: string;
    passwords: string;
    adminControl: string;
  };
  notices: {
    title: string;
    empty: string;
    audienceAll: string;
    audienceStudents: string;
    audienceTeachers: string;
  };
  students: {
    searchPlaceholder: string;
    allClasses: string;
    idCard: string;
    reportCard: string;
    paidInFull: string;
    dueLabel: string;
    discount: string;
    shift: string;
  };
  attendance: {
    dailyRollTab: string;
    monthlySummaryTab: string;
    allPresent: string;
    saveRoll: string;
    present: string;
    late: string;
    absent: string;
    rate: string;
    warningLow: string;
    myAttendance: string;
  };
  fees: {
    balancesTab: string;
    historyTab: string;
    allStatuses: string;
    paidOnly: string;
    dueOnly: string;
    netTotal: string;
    discount: string;
    paid: string;
    balance: string;
    receipt: string;
    collect: string;
  };
  exams: {
    allPrograms: string;
    rank: string;
    average: string;
    editMarks: string;
    printCard: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    collegeName: 'Skylight Modern College',
    location: 'Baidoa · Somalia',
    termLabel: 'Term 1 · 2026',
    signInGoogle: 'Sign in with Google',
    signingIn: 'Signing in...',
    quickPortalPreview: 'Quick Portal Preview',
    enterDemoPortal: 'Enter Demo Portal',
    signOut: 'Sign Out',
    loadSampleData: 'Load Sample',
    resetData: 'Reset Data',
    portalAdmin: 'Admin',
    portalTeacher: 'Teacher',
    portalStudent: 'Student',
    tabs: {
      dashboard: 'Dashboard',
      control: 'Control',
      courses: 'Subjects',
      students: 'Students',
      teachers: 'Teachers',
      timetable: 'Timetable',
      attendance: 'Attendance',
      exams: 'Exams',
      fees: 'Fees',
      users: 'Accounts',
      student_home: 'Profile',
    },
    kpis: {
      students: 'Students',
      faculty: 'Faculty',
      attendance: 'Attendance',
      feesCollected: 'Fees',
      activePrograms: 'Programs',
      weeklySessions: 'Sessions',
    },
    actions: {
      addStudent: '+ Student',
      takeAttendance: 'Attendance',
      examMarks: 'Marks',
      collectFee: '+ Fee',
      cancel: 'Cancel',
      save: 'Save',
      update: 'Update',
      close: 'Close',
      delete: 'Delete',
      confirmDeleteTitle: 'Confirm',
      print: 'Print',
      exportCsv: 'CSV',
      postNotice: '+ Notice',
      editMySubjects: 'Subjects',
      back: 'Back',
      passwords: 'Logins',
      adminControl: 'Control',
    },
    notices: {
      title: 'Campus Notice Board',
      empty: 'No campus notices posted yet',
      audienceAll: 'Everyone',
      audienceStudents: 'Students Only',
      audienceTeachers: 'Teachers Only',
    },
    students: {
      searchPlaceholder: 'Search name or ID...',
      allClasses: 'All Programs',
      idCard: 'ID Card',
      reportCard: 'Report Card',
      paidInFull: 'Paid in Full',
      dueLabel: 'Due',
      discount: 'Discount',
      shift: 'Shift',
    },
    attendance: {
      dailyRollTab: 'Daily Roll Call',
      monthlySummaryTab: 'Monthly Summary',
      allPresent: 'All Present',
      saveRoll: 'Save Roll',
      present: 'Present',
      late: 'Late',
      absent: 'Absent',
      rate: 'Rate',
      warningLow: 'Absence Alert',
      myAttendance: 'My Attendance History',
    },
    fees: {
      balancesTab: 'Student Balances',
      historyTab: 'Receipts Ledger',
      allStatuses: 'All Accounts',
      paidOnly: 'Paid in Full',
      dueOnly: 'Balance Due',
      netTotal: 'Net Fee',
      discount: 'Discount',
      paid: 'Paid',
      balance: 'Balance',
      receipt: 'Receipt',
      collect: '+ Pay',
    },
    exams: {
      allPrograms: 'All Programs',
      rank: 'Rank',
      average: 'Average',
      editMarks: 'Marks',
      printCard: 'Card',
    },
  },
  so: {
    collegeName: 'Skylight Modern College',
    location: 'Baydhabo · Soomaaliya',
    termLabel: 'Xilliga 1 · 2026',
    signInGoogle: 'Ku gal Google',
    signingIn: 'Waa la galayaa...',
    quickPortalPreview: 'Tijaabi Nidaamka',
    enterDemoPortal: 'Gal Portal-ka Tijaabada',
    signOut: 'Ka Bax',
    loadSampleData: 'Xogta Tusaalaha',
    resetData: 'Dib u Celi',
    portalAdmin: 'Admin',
    portalTeacher: 'Macallin',
    portalStudent: 'Arday',
    tabs: {
      dashboard: 'Hore',
      control: 'Maamul',
      courses: 'Maaddooyin',
      students: 'Ardayda',
      teachers: 'Macallin',
      timetable: 'Jadwalka',
      attendance: 'Xaadiris',
      exams: 'Imtixaan',
      fees: 'Lacagta',
      users: 'Akoonno',
      student_home: 'Xogta',
    },
    kpis: {
      students: 'Ardayda',
      faculty: 'Macallin',
      attendance: 'Xaadiris',
      feesCollected: 'Lacagta',
      activePrograms: 'Barnaamij',
      weeklySessions: 'Casharro',
    },
    actions: {
      addStudent: '+ Arday',
      takeAttendance: 'Xaadiris',
      examMarks: 'Dhibco',
      collectFee: '+ Lacag',
      cancel: 'Jooji',
      save: 'Kaydi',
      update: 'Cusboon',
      close: 'Xir',
      delete: 'Tirtir',
      confirmDeleteTitle: 'Xaqiiji',
      print: 'Daabac',
      exportCsv: 'CSV',
      postNotice: '+ Ogeysiis',
      editMySubjects: 'Maaddooyin',
      back: 'Dib',
      passwords: 'Logins',
      adminControl: 'Maamul',
    },
    notices: {
      title: 'Ogeysiisyada Kulliyadda',
      empty: 'Weli ogeysiis lama daabicin',
      audienceAll: 'Dhammaan',
      audienceStudents: 'Ardayda Keliya',
      audienceTeachers: 'Macallimiinta Keliya',
    },
    students: {
      searchPlaceholder: 'Raadi magac ama ID...',
      allClasses: 'Dhammaan Barnaamijyada',
      idCard: 'Kaarka Aqoonsiga',
      reportCard: 'Natiijo (Report Card)',
      paidInFull: 'Waa La Bixiyay',
      dueLabel: 'Baaqi',
      discount: 'Qiimo-dhimis',
      shift: 'Waqtiga (Shift)',
    },
    attendance: {
      dailyRollTab: 'Xaadirinta Maalinlaha',
      monthlySummaryTab: 'Warbixinta Bisha',
      allPresent: 'Dhammaan Jooga',
      saveRoll: 'Kaydi Xaadirista',
      present: 'Jooga',
      late: 'Soo Daahay',
      absent: 'Maqan',
      rate: 'Heerka',
      warningLow: 'Digniin Maqnaansho',
      myAttendance: 'Taariikhda Xaadiristayda',
    },
    fees: {
      balancesTab: 'Xisaabta Ardayda',
      historyTab: 'Taariikhda Rasiidhada',
      allStatuses: 'Dhammaan',
      paidOnly: 'La Dhammeeyay',
      dueOnly: 'Baaqi Leh',
      netTotal: 'Lacagta Guud',
      discount: 'Dhimis',
      paid: 'La Bixiyay',
      balance: 'Baaqiga',
      receipt: 'Rasiidh',
      collect: '+ Bixi',
    },
    exams: {
      allPrograms: 'Dhammaan Barnaamijyada',
      rank: 'Kaalinta',
      average: 'Celcelis',
      editMarks: 'Dhibco',
      printCard: 'Natiijo',
    },
  },
};

export const LANG_STORAGE_KEY = 'smc_baidoa_lang';

export function loadSavedLanguage(): Language {
  try {
    const val = localStorage.getItem(LANG_STORAGE_KEY);
    return val === 'so' ? 'so' : 'en';
  } catch {
    return 'en';
  }
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}
