import React, { useState, useEffect, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ResearchProvider, useResearch } from './context/ResearchContext';
import { BackgroundParticles } from './components/ThreeD/BackgroundParticles';

// Layout & Global components
import { Sidebar } from './components/Sidebar/Sidebar';
import { Header } from './components/Header/Header';
import { FloatingAiChat } from './components/AiAssistant/FloatingAiChat';
import { OnboardingModal } from './components/Onboarding/OnboardingModal';

// Eager core pages
import { StudentLogin } from './components/Student/StudentLogin';
import { DashboardOverview } from './components/Dashboard/DashboardOverview';
import { AboutPage } from './components/About/AboutPage';

// Lazy-loaded pages (keeps initial bundle crisp & fast!)
const CoursesManager = lazy(() => import('./components/Courses/CoursesManager').then((m) => ({ default: m.CoursesManager })));
const ResearchManager = lazy(() => import('./components/Research/ResearchManager').then((m) => ({ default: m.ResearchManager })));
const StudyPlanner = lazy(() => import('./components/Planner/StudyPlanner').then((m) => ({ default: m.StudyPlanner })));
const GitConnect = lazy(() => import('./components/Projects/GitConnect').then((m) => ({ default: m.GitConnect })));
const NotesManager = lazy(() => import('./components/Notes/NotesManager').then((m) => ({ default: m.NotesManager })));
const DocumentManager = lazy(() => import('./components/Documents/DocumentManager').then((m) => ({ default: m.DocumentManager })));
const ProjectsManager = lazy(() => import('./components/Projects/ProjectsManager').then((m) => ({ default: m.ProjectsManager })));
const ImageGallery = lazy(() => import('./components/Gallery/ImageGallery').then((m) => ({ default: m.ImageGallery })));
const FriendsPage = lazy(() => import('./components/Friends/FriendsPage').then((m) => ({ default: m.FriendsPage })));
const StudentProfileView = lazy(() => import('./components/Friends/StudentProfileView').then((m) => ({ default: m.StudentProfileView })));
const SharedFilesPage = lazy(() => import('./components/SharedFiles/SharedFilesPage').then((m) => ({ default: m.SharedFilesPage })));
const AiAssistantHub = lazy(() => import('./components/AiAssistant/AiAssistantHub').then((m) => ({ default: m.AiAssistantHub })));
const UserProfile = lazy(() => import('./components/Profile/UserProfile').then((m) => ({ default: m.UserProfile })));
const SettingsPage = lazy(() => import('./components/Settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const HelpSupport = lazy(() => import('./components/Help/HelpSupport').then((m) => ({ default: m.HelpSupport })));

// New Innovation & 3D Pages (lazy-loaded)
const StudyVersePage = lazy(() => import('./components/StudyVerse/StudyVersePage').then((m) => ({ default: m.StudyVersePage })));
const StudyRoomsPage = lazy(() => import('./components/StudyRooms/StudyRoomsPage').then((m) => ({ default: m.StudyRoomsPage })));
const SkillRoadmapPage = lazy(() => import('./components/SkillRoadmap/SkillRoadmapPage').then((m) => ({ default: m.SkillRoadmapPage })));
const SmartExamPrepPage = lazy(() => import('./components/ExamPrep/SmartExamPrepPage').then((m) => ({ default: m.SmartExamPrepPage })));
const CampusHubPage = lazy(() => import('./components/CampusHub/CampusHubPage').then((m) => ({ default: m.CampusHubPage })));
const AiDocAssistantPage = lazy(() => import('./components/AiDocAssistant/AiDocAssistantPage').then((m) => ({ default: m.AiDocAssistantPage })));

import { CheckCircle, AlertCircle, Info, Database } from 'lucide-react';

const ToastOverlay = () => {
  const { toasts } = useResearch();
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map((toast) => (
        <div key={toast.id} className="toast">
          {toast.type === 'success' && <CheckCircle size={18} color="var(--success)" />}
          {toast.type === 'error' && <AlertCircle size={18} color="var(--error)" />}
          {toast.type === 'info' && <Info size={18} color="var(--cyan)" />}
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
};

const PageLoader = () => (
  <div className="empty-state" style={{ padding: '4rem 1rem' }}>
    <div className="spinner" />
    <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', fontWeight: 600 }}>Loading module…</p>
  </div>
);

const LoadingScreen = () => (
  <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-main)', gap: '1rem' }}>
    <div className="spinner" style={{ width: '44px', height: '44px' }} />
    <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', fontWeight: 600 }}>Loading StudyHub AI…</p>
  </div>
);

const ProtectedRoute = () => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Outlet />;
};

const DashboardLayout = () => {
  const location = useLocation();
  const { migrationWarning, refreshNotifications } = useResearch();
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 1024) setIsSidebarOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <>
      <BackgroundParticles count={18} />
      <div className="app-shell">
        <Sidebar isOpen={isSidebarOpen} onCloseMobile={() => setIsSidebarOpen(false)} />
        <main className="app-main">
          <Header toggleSidebar={() => setIsSidebarOpen((prev) => !prev)} />
          {migrationWarning && (
            <div className="migration-banner" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flex: 1, minWidth: '240px' }}>
                <Database size={18} color="var(--warning)" style={{ flexShrink: 0 }} />
                <div>
                  <strong>Database setup needed:</strong> Run{' '}
                  <code>backend/models/migrations/RUN_ALL_MIGRATIONS.sql</code>{' '}
                  in Supabase SQL Editor for the project configured in your <code>.env</code>.
                </div>
              </div>
              <button
                type="button"
                className="btn-secondary"
                style={{ fontSize: '0.76rem', padding: '0.35rem 0.75rem' }}
                onClick={refreshNotifications}
              >
                Re-check DB
              </button>
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              <Suspense fallback={<PageLoader />}>
                <Outlet />
              </Suspense>
            </motion.div>
          </AnimatePresence>
          <ToastOverlay />
        </main>
        <FloatingAiChat />
        <OnboardingModal />
      </div>
    </>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ResearchProvider>
          <Routes>
            <Route path="/" element={<AboutPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/login" element={<LoginGate />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<DashboardLayout />}>
                <Route path="/dashboard" element={<DashboardOverview />} />
                <Route path="/courses" element={<CoursesManager />} />
                <Route path="/projects" element={<ProjectsManager />} />
                <Route path="/study-planner" element={<StudyPlanner />} />
                <Route path="/studyplanner" element={<Navigate to="/study-planner" replace />} />
                <Route path="/exam-prep" element={<SmartExamPrepPage />} />
                <Route path="/notes" element={<NotesManager />} />
                <Route path="/gallery" element={<ImageGallery />} />
                <Route path="/study-gallery" element={<Navigate to="/gallery" replace />} />
                <Route path="/studyverse" element={<StudyVersePage />} />
                <Route path="/study-rooms" element={<StudyRoomsPage />} />
                <Route path="/roadmap" element={<SkillRoadmapPage />} />
                <Route path="/ai-docs" element={<AiDocAssistantPage />} />
                <Route path="/campus-hub" element={<CampusHubPage />} />
                <Route path="/friends" element={<FriendsPage />} />
                <Route path="/students/:id" element={<StudentProfileView />} />
                <Route path="/shared-files" element={<SharedFilesPage />} />
                <Route path="/assistant" element={<AiAssistantHub />} />
                <Route path="/ai-assistant" element={<AiAssistantHub />} />
                <Route path="/research" element={<ResearchManager />} />
                <Route path="/documents" element={<DocumentManager />} />
                <Route path="/gitconnect" element={<GitConnect />} />
                <Route path="/profile" element={<UserProfile />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/help" element={<HelpSupport />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ResearchProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

const LoginGate = () => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <StudentLogin />;
};
