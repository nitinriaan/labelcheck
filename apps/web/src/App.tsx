import { GitCompare, HeartPulse, History, ScanBarcode, Settings } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { subscribeToSystemTheme } from './lib/theme.js';
import { ScanPage } from './pages/ScanPage.js';

const ProductPage = lazy(() =>
  import('./pages/ProductPage.js').then((m) => ({ default: m.ProductPage })),
);
const ComparePage = lazy(() =>
  import('./pages/ComparePage.js').then((m) => ({ default: m.ComparePage })),
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage.js').then((m) => ({ default: m.HistoryPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage.js').then((m) => ({ default: m.ProfilePage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage.js').then((m) => ({ default: m.SettingsPage })),
);
const HowWeScorePage = lazy(() =>
  import('./pages/HowWeScorePage.js').then((m) => ({ default: m.HowWeScorePage })),
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage.js').then((m) => ({ default: m.AboutPage })),
);
const LegalPage = lazy(() =>
  import('./pages/LegalPage.js').then((m) => ({ default: m.LegalPage })),
);
const ScanLabelPage = lazy(() =>
  import('./pages/ScanLabelPage.js').then((m) => ({ default: m.ScanLabelPage })),
);

function PageFallback() {
  return (
    <div aria-busy="true" className="lc-card space-y-3 p-5">
      <div className="lc-skeleton h-6 w-1/2 rounded-lg" />
      <div className="lc-skeleton h-24 rounded-2xl opacity-70" />
    </div>
  );
}

export function App() {
  const { t } = useTranslation();

  useEffect(() => {
    return subscribeToSystemTheme(() => {
      // Theme DOM attributes are already updated by subscribeToSystemTheme.
    });
  }, []);

  return (
    <BrowserRouter>
      <div className="flex min-h-dvh flex-col bg-canvas text-ink">
        <header className="sticky top-0 z-30 border-b border-line bg-canvas">
          <div className="mx-auto flex h-15 max-w-2xl items-center justify-between gap-2 px-4">
            <NavLink
              to="/"
              className="group flex min-w-0 items-center gap-2.5 text-ink transition active:scale-[0.98]"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink shadow-xs">
                <ScanBarcode className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="truncate text-[17px] font-semibold tracking-[-0.03em]">
                LabelCheck
              </span>
            </NavLink>

            <NavLink
              to="/settings"
              aria-label={t('settings.title')}
              title={t('settings.title')}
              className={({ isActive }) =>
                `inline-flex h-10 w-10 items-center justify-center rounded-full border transition active:scale-95 ${
                  isActive
                    ? 'border-accent-line bg-accent-soft text-accent-soft-ink'
                    : 'border-line bg-surface-subtle text-ink-secondary hover:bg-surface-hover hover:text-ink'
                }`
              }
            >
              <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
            </NavLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-5 pb-28">
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<ScanPage />} />
              <Route path="/scan-label" element={<ScanLabelPage />} />
              <Route path="/product/:barcode" element={<ProductPage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/how-we-score" element={<HowWeScorePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/legal" element={<LegalPage />} />
            </Routes>
          </Suspense>
        </main>

        <nav
          aria-label="Primary navigation"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          <div
            className="pointer-events-auto mx-auto grid max-w-md grid-cols-4 gap-1 rounded-full border border-line bg-surface p-1.5"
            style={{ boxShadow: 'var(--shadow-dock)' }}
          >
            {[
              { to: '/', end: true, Icon: ScanBarcode, label: t('nav.scan') },
              { to: '/compare', end: false, Icon: GitCompare, label: t('nav.compare') },
              { to: '/history', end: false, Icon: History, label: t('nav.history') },
              { to: '/profile', end: false, Icon: HeartPulse, label: t('nav.profile') },
            ].map(({ to, end, Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-medium transition active:scale-[0.96] ${
                    isActive
                      ? 'bg-accent-soft font-semibold text-accent-soft-ink'
                      : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </BrowserRouter>
  );
}
