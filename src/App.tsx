import { useCallback, useState } from 'react';
import { apiFetch, setAuthToken } from './client/api.ts';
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
import type { AuthUser, SchoolInfo, Semester } from './shared/types.ts';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [semester, setSemester] = useState<Semester | null>(null);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [activeNav, setActiveNav] = useState<NavKey>('dashboard');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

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

  const refreshMe = useCallback(async () => {
    try {
      const me = await apiFetch<{
        user: AuthUser;
        semester: Semester;
        school: SchoolInfo;
        semesters: Semester[];
      }>('/api/auth/me');
      setUser(me.user);
      setSemester(me.semester);
      setSchool(me.school);
      setSemesters(me.semesters);
    } catch {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  const handleLoginSuccess = (payload: {
    token: string;
    user: AuthUser;
    semester: Semester;
    school: SchoolInfo;
  }) => {
    setUser(payload.user);
    setSemester(payload.semester);
    setSchool(payload.school);
    setActiveNav('dashboard');
    apiFetch<{ semesters: Semester[] }>('/api/auth/me')
      .then((me) => setSemesters(me.semesters))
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

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout error
    }
    setAuthToken(null);
    setUser(null);
    setSemester(null);
    setSchool(null);
  };

  const renderPage = () => {
    if (!user || !semester || !school) return null;

    if (activeNav === 'dashboard') {
      return (
        <DashboardPage
          user={user}
          semester={semester}
          school={school}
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
      return <AdminUsersPage onNotify={notify} />;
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
