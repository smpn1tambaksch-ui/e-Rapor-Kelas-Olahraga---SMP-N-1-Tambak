import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiFetch, getAuthToken, setAuthToken, setUnauthorizedHandler } from './client/api.ts';
import { AppShell, type NavKey } from './client/components/AppShell.tsx';
import { ToastContainer, type ToastItem } from './client/components/Toast.tsx';
import { AdminReferencePage } from './client/pages/AdminReferencePage.tsx';
import { AdminBackupPage, AdminSemesterPage } from './client/pages/AdminSemesterBackupPage.tsx';
import { AdminUsersPage } from './client/pages/AdminUsersPage.tsx';
import { DashboardPage } from './client/pages/DashboardPage.tsx';
import {
  FitnessInputPage,
  HomeroomCheckPage,
  HomeroomProgressPage,
  HomeroomRecordsPage,
} from './client/pages/HomeroomPages.tsx';
import { LoginPage } from './client/pages/LoginPage.tsx';
import { ProfilePage } from './client/pages/ProfilePage.tsx';
import { RaporPrintPage } from './client/pages/RaporPrintPage.tsx';
import {
  PjokInputPage,
  SkillCheckPage,
  SkillImportExcelPage,
  SkillManualInputPage,
  SkillSavedPage,
} from './client/pages/SkillInputPages.tsx';
import type { AuthUser, SchoolInfo, Semester, UserRole } from './shared/types.ts';

const NAV_STORAGE_KEY = 'erapor_kko_nav';

const ADMIN_NAVS = new Set<string>([
  'users',
  'ref-school',
  'ref-teachers',
  'ref-students',
  'ref-classes',
  'ref-cabor',
  'ref-cabor-comp',
  'ref-fitness-comp',
  'ref-fitness-rubric',
  'ref-assignments',
  'ref-logo-ttd',
  'ref-report-date',
  'ref-student-photos',
  'semesters',
  'monitoring',
  'backup',
]);

const SKILL_NAVS = new Set<string>([
  'skill-input',
  'skill-import',
  'skill-saved',
  'skill-check',
  'homeroom-records',
]);

const WALI_NAVS = new Set<string>([
  'fitness-input',
  'homeroom-check',
  'homeroom-progress',
  'rapor-print',
]);

function isNavAllowed(nav: string, roles: UserRole[]): nav is NavKey {
  if (nav === 'dashboard' || nav === 'profil') return true;
  const has = (allowed: UserRole[]) => roles.some((r) => allowed.includes(r));
  if (ADMIN_NAVS.has(nav)) return has(['admin']);
  if (SKILL_NAVS.has(nav)) return has(['admin', 'guru_olahraga', 'pendamping']);
  if (nav === 'pjok-input') return has(['admin', 'guru_olahraga']);
  if (WALI_NAVS.has(nav)) return has(['admin', 'guru_olahraga', 'wali_kelas']);
  return false;
}

function readStoredNav(): NavKey {
  try {
    const saved = window.sessionStorage.getItem(NAV_STORAGE_KEY);
    if (
      saved === 'dashboard' ||
      saved === 'profil' ||
      saved === 'pjok-input' ||
      (saved && (ADMIN_NAVS.has(saved) || SKILL_NAVS.has(saved) || WALI_NAVS.has(saved)))
    ) {
      return saved as NavKey;
    }
  } catch {
    // ignore storage errors
  }
  return 'dashboard';
}

function writeStoredNav(nav: NavKey): void {
  try {
    window.sessionStorage.setItem(NAV_STORAGE_KEY, nav);
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [semester, setSemester] = useState<Semester | null>(null);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [freshDatabase, setFreshDatabase] = useState(false);
  const [activeNav, setActiveNavState] = useState<NavKey>(readStoredNav);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const setActiveNav = useCallback((nav: NavKey) => {
    setActiveNavState(nav);
    writeStoredNav(nav);
  }, []);

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearSessionState = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setSemester(null);
    setSchool(null);
    setFreshDatabase(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSessionState();
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [clearSessionState]);

  const refreshMe = useCallback(async () => {
    try {
      const me = await apiFetch<{
        user: AuthUser;
        semester: Semester;
        school: SchoolInfo;
        semesters: Semester[];
        freshDatabase?: boolean;
      }>('/api/auth/me');
      setUser(me.user);
      setSemester(me.semester);
      setSchool(me.school);
      setSemesters(me.semesters);
      setFreshDatabase(Boolean(me.freshDatabase));
      setActiveNavState((prev) => {
        const nextNav = isNavAllowed(prev, me.user.roles) ? prev : 'dashboard';
        writeStoredNav(nextNav);
        return nextNav;
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSessionState();
      } else {
        notify('error', (err as Error).message || 'Gagal memuat sesi dari server.');
      }
    }
  }, [clearSessionState, notify]);

  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      if (!getAuthToken()) {
        if (!cancelled) setBooting(false);
        return;
      }
      try {
        await refreshMe();
      } finally {
        if (!cancelled) setBooting(false);
      }
    };
    void boot();
    return () => {
      cancelled = true;
    };
  }, [refreshMe]);

  const handleLoginSuccess = (payload: {
    token: string;
    user: AuthUser;
    semester: Semester;
    school: SchoolInfo;
    freshDatabase?: boolean;
  }) => {
    setUser(payload.user);
    setSemester(payload.semester);
    setSchool(payload.school);
    setFreshDatabase(Boolean(payload.freshDatabase));
    setActiveNav('dashboard');
    apiFetch<{ semesters: Semester[]; freshDatabase?: boolean }>('/api/auth/me')
      .then((me) => {
        setSemesters(me.semesters);
        setFreshDatabase(Boolean(me.freshDatabase));
      })
      .catch(() => {
        setSemesters([payload.semester]);
      });
  };

  const handleSwitchSemester = async (semId: number) => {
    try {
      const res = await apiFetch<{ semester: Semester }>('/api/auth/switch-semester', {
        method: 'POST',
        body: JSON.stringify({ semesterId: semId }),
      });
      setSemester(res.semester);
      notify('success', `Beralih ke semester ${res.semester.label}.`);
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const handleDismissFreshDb = async () => {
    setFreshDatabase(false);
    try {
      await apiFetch('/api/admin/dismiss-fresh-banner', { method: 'POST' });
    } catch {
      // ignore if dismiss call fails
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout error
    }
    clearSessionState();
    setActiveNav('dashboard');
  };

  const renderPage = () => {
    if (!user || !semester || !school) return null;

    if (activeNav === 'dashboard') {
      return (
        <DashboardPage
          user={user}
          semester={semester}
          school={school}
          freshDatabase={freshDatabase}
          onDismissFreshDb={handleDismissFreshDb}
          onSemesterUpdated={(s) => {
            setSemester(s);
            setSemesters((prev) => prev.map((x) => (x.id === s.id ? s : x)));
          }}
          onNotify={notify}
        />
      );
    }

    if (activeNav === 'monitoring') {
      return (
        <DashboardPage
          user={user}
          semester={semester}
          school={school}
          onSemesterUpdated={setSemester}
          onNotify={notify}
          monitoringOnly
        />
      );
    }

    if (activeNav === 'profil') {
      return <ProfilePage user={user} onUserUpdated={refreshMe} onNotify={notify} />;
    }

    if (activeNav === 'users') {
      return <AdminUsersPage onUsersChanged={refreshMe} onNotify={notify} />;
    }

    if (activeNav.startsWith('ref-')) {
      return (
        <AdminReferencePage
          nav={activeNav}
          school={school}
          semester={semester}
          onSchoolUpdated={setSchool}
          onSemesterUpdated={(s) => {
            setSemester(s);
            setSemesters((prev) => prev.map((x) => (x.id === s.id ? s : x)));
          }}
          onNotify={notify}
        />
      );
    }

    if (activeNav === 'semesters') {
      return <AdminSemesterPage onSemestersChanged={refreshMe} onNotify={notify} />;
    }

    if (activeNav === 'backup') {
      return <AdminBackupPage onRestored={refreshMe} onNotify={notify} />;
    }

    if (activeNav === 'skill-input') {
      return <SkillManualInputPage semester={semester} onNotify={notify} />;
    }

    if (activeNav === 'skill-import') {
      return <SkillImportExcelPage semester={semester} onNotify={notify} />;
    }

    if (activeNav === 'skill-saved') {
      return <SkillSavedPage semester={semester} onNotify={notify} />;
    }

    if (activeNav === 'skill-check') {
      return <SkillCheckPage semester={semester} onNotify={notify} />;
    }

    if (activeNav === 'pjok-input') {
      return <PjokInputPage semester={semester} onNotify={notify} />;
    }

    if (activeNav === 'fitness-input') {
      return <FitnessInputPage semester={semester} onNotify={notify} />;
    }

    if (activeNav === 'homeroom-records') {
      return <HomeroomRecordsPage semester={semester} onNotify={notify} />;
    }

    if (activeNav === 'homeroom-check') {
      return <HomeroomCheckPage semester={semester} onNotify={notify} />;
    }

    if (activeNav === 'homeroom-progress') {
      return <HomeroomProgressPage semester={semester} onNotify={notify} />;
    }

    if (activeNav === 'rapor-print') {
      return <RaporPrintPage semester={semester} onNotify={notify} />;
    }

    return null;
  };

  if (booting) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] text-slate-600 text-sm font-medium">
          Memuat...
        </div>
      </>
    );
  }

  return (
    <>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      {!user || !semester || !school ? (
        <LoginPage onLoginSuccess={handleLoginSuccess} onNotify={notify} />
      ) : (
        <AppShell
          user={user}
          semester={semester}
          semesters={semesters}
          school={school}
          activeNav={activeNav}
          onNavigate={setActiveNav}
          onSwitchSemester={handleSwitchSemester}
          onLogout={handleLogout}
          onPasswordChanged={refreshMe}
          onNotify={notify}
        >
          {renderPage()}
        </AppShell>
      )}
    </>
  );
}
