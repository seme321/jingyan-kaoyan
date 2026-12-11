import React, { Suspense, lazy, useEffect, useState } from 'react';
import { HashRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { DataProvider, useData } from './context/DataContext';
import { StudyProvider } from './context/StudyContext';
import { CompanionProvider, useCompanion } from './context/CompanionContext';
import { AccountProvider, useAccount } from './context/AccountContext';
import { WorkshopProvider } from './context/WorkshopContext';
import { reportDailyActive } from './utils/analytics';
import { Header } from './components/Header';
import { SettingsModal } from './components/SettingsModal';
import { AccountModal } from './components/AccountModal';
import { RewardToastHost } from './components/RewardToastHost';
import { SwUpdateBanner } from './components/SwUpdateBanner';
import { Mascot } from './components/Mascot';
import { TacticalBackground } from './components/TacticalBackground';
import { RouteTransitionHUD } from './components/RouteTransitionHUD';
import { BRAND } from './brand';
import { HomePage } from './pages/HomePage';

const YearPage = lazy(() => import('./pages/YearPage').then((m) => ({ default: m.YearPage })));
const ChaptersPage = lazy(() => import('./pages/ChaptersPage').then((m) => ({ default: m.ChaptersPage })));
const MethodsPage = lazy(() => import('./pages/MethodsPage').then((m) => ({ default: m.MethodsPage })));
const PracticePage = lazy(() => import('./pages/PracticePage').then((m) => ({ default: m.PracticePage })));
const MockPage = lazy(() => import('./pages/MockPage').then((m) => ({ default: m.MockPage })));
const WrongBookPage = lazy(() => import('./pages/WrongBookPage').then((m) => ({ default: m.WrongBookPage })));
const ProgressPage = lazy(() => import('./pages/ProgressPage').then((m) => ({ default: m.ProgressPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const FormulasPage = lazy(() => import('./pages/FormulasPage').then((m) => ({ default: m.FormulasPage })));
const BoardPage = lazy(() => import('./pages/BoardPage').then((m) => ({ default: m.BoardPage })));
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const CompanionPage = lazy(() => import('./pages/CompanionPage').then((m) => ({ default: m.CompanionPage })));
const WorkshopPage = lazy(() => import('./pages/WorkshopPage').then((m) => ({ default: m.WorkshopPage })));
const GlobalSearchModal = lazy(() => import('./components/GlobalSearchModal'));

const FULL_CORPUS_PATHS = new Set([
  '/practice',
  '/chapters',
  '/methods',
  '/wrong-book',
  '/progress',
  '/dashboard',
]);

const AppShell: React.FC = () => {
  const { loading, fullHydrated, ensureFullLoaded, error, currentCourse } = useData();
  const { companion, activeMascot } = useCompanion();
  const { user, authLoading } = useAccount();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const needsFullCorpus = FULL_CORPUS_PATHS.has(location.pathname);

  useEffect(() => {
    if (loading || authLoading || !currentCourse?.id) return;
    void reportDailyActive(currentCourse.id, Boolean(user));
  }, [loading, authLoading, currentCourse?.id, user]);

  useEffect(() => {
    if (!loading && (needsFullCorpus || searchOpen) && !fullHydrated) {
      void ensureFullLoaded();
    }
  }, [loading, needsFullCorpus, searchOpen, fullHydrated, ensureFullLoaded]);

  useEffect(() => {
    if (!location.search.includes('section=')) {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  return (
    <div className="app-root">
      <TacticalBackground />
      <Header
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
      />
      <RouteTransitionHUD />
      <main className="main-content">
        {loading || (needsFullCorpus && !fullHydrated) ? (
          <div className="loading-screen">
            <Mascot pose="study" size={140} float />
            <span className="loading-code">
              {loading
                ? `SYS // SYNCING COURSE MODULE [${currentCourse.id.toUpperCase()}]`
                : `SYS // HYDRATING FULL CORPUS [${currentCourse.id.toUpperCase()}]`}
            </span>
            <p>
              {companion.applyGlobally ? activeMascot.name : BRAND.mascotName}正在加载「{currentCourse.name}」
              {loading ? '真题索引与公式库…' : '历年全量真题库…'}
            </p>
          </div>
        ) : error ? (
          <div className="page-container">
            <div className="empty-state-card">
              <Mascot pose="think" size={120} />
              <span className="hud-code">ERR // MODULE_LOAD_FAILED</span>
              <h3>题库加载失败</h3>
              <p>{error}</p>
            </div>
          </div>
        ) : (
          <div key={`${currentCourse.id}-${location.pathname}`} className="route-stage">
            <Suspense
              fallback={
                <div className="loading-screen">
                  <Mascot pose="study" size={110} float />
                  <span className="loading-code">SYS // LOADING MODULE</span>
                </div>
              }
            >
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/year" element={<YearPage />} />
                <Route path="/chapters" element={<ChaptersPage />} />
                <Route path="/methods" element={<MethodsPage />} />
                <Route path="/practice" element={<PracticePage />} />
                <Route path="/mock" element={<MockPage />} />
                <Route path="/wrong-book" element={<WrongBookPage />} />
                <Route path="/favorites" element={<Navigate to="/wrong-book" replace />} />
                <Route path="/progress" element={<ProgressPage />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/formulas" element={<FormulasPage />} />
                <Route path="/board" element={<BoardPage />} />
                <Route path="/companion" element={<CompanionPage />} />
                <Route path="/workshop" element={<WorkshopPage />} />
                <Route path="/gallery" element={<Navigate to="/companion?tab=codex" replace />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </div>
        )}
      </main>
      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-brand">
            <div className="footer-sys-line">
              <span className="footer-sys-tag">JINGYAN // {currentCourse.id.toUpperCase()}</span>
              <span>
                © {new Date().getFullYear()} {BRAND.fullName} · 当前板块：{currentCourse.name}（非官方个人学习工具）
              </span>
            </div>
            <span className="footer-sub">
              联系邮箱：<a href={`mailto:${BRAND.contact}`}>{BRAND.contact}</a> · 考研交流 QQ 群：{BRAND.qqGroup} ·
              解析由 Gemini 等 AI 辅助整理，仅供学习参考
            </span>
          </div>
          <div className="footer-links">
            <Link to="/companion" className="footer-link">
              小鱼干补给站
            </Link>
            <span aria-hidden="true">/</span>
            <Link to="/workshop" className="footer-link">
              创意工坊
            </Link>
            <span aria-hidden="true">/</span>
            <Link to="/board" className="footer-link">
              公告与留言板
            </Link>
            <span aria-hidden="true">/</span>
            <Link to="/companion?tab=codex" className="footer-link">
              鸣谢与角色图鉴
            </Link>
            <span aria-hidden="true">/</span>
            <Link to="/about" className="footer-link">
              关于 · 版权 · 侵删
            </Link>
          </div>
        </div>
      </footer>
      <RewardToastHost />
      <SwUpdateBanner />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <AccountModal />
      {searchOpen && (
        <Suspense fallback={null}>
          <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};

export const App: React.FC = () => (
  <WorkshopProvider>
    <DataProvider>
      <StudyProvider>
        <CompanionProvider>
          <AccountProvider>
            <HashRouter>
              <AppShell />
            </HashRouter>
          </AccountProvider>
        </CompanionProvider>
      </StudyProvider>
    </DataProvider>
  </WorkshopProvider>
);

export default App;
