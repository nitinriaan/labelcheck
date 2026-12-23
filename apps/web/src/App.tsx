import {
  Calculator,
  GitCompare,
  HeartPulse,
  History,
  Info,
  Languages,
  Moon,
  ScanBarcode,
  Sun,
  WifiOff,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { LOCALE_METADATA, SUPPORTED_LOCALES, type SupportedLocale } from '@truelabel/i18n/lite';
import { changeAppLocale } from './lib/i18n.js';
import { getInitialTheme, saveTheme, type ThemeMode } from './lib/theme.js';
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
  const { t, i18n } = useTranslation();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());

  const currentLocale: SupportedLocale = i18n.language.startsWith('hi') ? 'hi' : 'en';

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    saveTheme(next);
  };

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

            <div className="flex shrink-0 items-center gap-1.5">
              {!isOnline && (
                <span
                  role="status"
                  className="inline-flex items-center gap-1 rounded-full border border-warn-line bg-warn-bg px-2.5 py-1 text-[11px] font-semibold text-warn-ink"
                >
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  {t('common.offlineBanner')}
                </span>
              )}

              <div
                role="group"
                aria-label={t('common.languageLabel')}
                className="inline-flex items-center rounded-full border border-line bg-surface-subtle p-0.5"
              >
                <Languages
                  className="ml-1.5 mr-0.5 hidden h-3.5 w-3.5 text-ink-muted sm:block"
                  aria-hidden="true"
                />
                {SUPPORTED_LOCALES.map((loc) => {
                  const active = currentLocale === loc;
                  const meta = LOCALE_METADATA[loc];
                  return (
                    <button
                      key={loc}
                      type="button"
                      aria-label={meta.label}
                      aria-pressed={active}
                      onClick={() => void changeAppLocale(loc)}
                      className={`min-h-8 rounded-full px-2.5 text-[11px] font-semibold transition ${
                        active
                          ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(14,21,18,0.08)]'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {meta.nativeLabel}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-subtle text-ink-secondary transition hover:bg-surface-hover hover:text-ink active:scale-95"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <NavLink
                to="/how-we-score"
                aria-label={t('howWeScore.title')}
                className={({ isActive }) =>
                  `hidden h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition sm:inline-flex ${
                    isActive
                      ? 'bg-accent-soft text-accent-soft-ink'
                      : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  }`
                }
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('nav.method')}</span>
              </NavLink>

              <NavLink
                to="/about"
                aria-label={t('about.title')}
                className={({ isActive }) =>
                  `inline-flex h-9 w-9 items-center justify-center rounded-full text-xs font-medium transition sm:w-auto sm:gap-1 sm:px-2.5 ${
                    isActive
                      ? 'bg-accent-soft text-accent-soft-ink'
                      : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  }`
                }
              >
                <Info className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t('nav.sources')}</span>
              </NavLink>
            </div>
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
