import {
  ArrowLeft,
  Calculator,
  ChevronRight,
  Database,
  Download,
  HeartPulse,
  Info,
  Languages,
  Monitor,
  Moon,
  Scale,
  Settings,
  ShieldAlert,
  Sun,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { LOCALE_METADATA, SUPPORTED_LOCALES, type SupportedLocale } from '@truelabel/i18n/lite';
import { changeAppLocale } from '../lib/i18n.js';
import {
  isIosSafari,
  isStandalonePwa,
  type BeforeInstallPromptEvent,
} from '../lib/install-prompt.js';
import { OfflineProductCache } from '../lib/offline-cache.js';
import { getThemePreference, saveTheme, type ThemePreference } from '../lib/theme.js';

const APP_VERSION = '0.1.0';
const SCORING_METHOD_VERSION = '2017-v1.0.0';

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const currentLocale: SupportedLocale = i18n.language.startsWith('hi') ? 'hi' : 'en';

  const [themePref, setThemePref] = useState<ThemePreference>(() => getThemePreference());
  const [cachedCount, setCachedCount] = useState(() => new OfflineProductCache().list().length);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if (!isStandalonePwa() && isIosSafari()) {
      setShowIosHint(true);
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleSelectTheme = (next: ThemePreference) => {
    setThemePref(next);
    saveTheme(next);
  };

  const handleClearCache = () => {
    new OfflineProductCache().clear();
    setCachedCount(0);
    setCacheNotice(t('settings.cacheCleared'));
    window.setTimeout(() => setCacheNotice(null), 2500);
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const themeOptions: Array<{ value: ThemePreference; Icon: typeof Monitor; label: string }> = [
    { value: 'system', Icon: Monitor, label: t('settings.theme.system') },
    { value: 'light', Icon: Sun, label: t('settings.theme.light') },
    { value: 'dark', Icon: Moon, label: t('settings.theme.dark') },
  ];

  const links = [
    {
      to: '/profile',
      Icon: HeartPulse,
      title: t('settings.profileRowTitle'),
      desc: t('settings.profileRowDesc'),
    },
    {
      to: '/how-we-score',
      Icon: Calculator,
      title: t('howWeScore.title'),
      desc: t('settings.howWeScoreRowDesc'),
    },
    {
      to: '/about',
      Icon: Info,
      title: t('about.title'),
      desc: t('settings.sourcesRowDesc'),
    },
    {
      to: '/legal',
      Icon: Scale,
      title: t('legal.title'),
      desc: t('settings.legalRowDesc'),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium text-accent-soft-ink transition hover:bg-accent-soft"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('common.backToScan')}
        </Link>
      </div>

      <div className="space-y-1 px-0.5">
        <h1 className="flex items-center gap-2 text-[26px] font-semibold leading-tight text-ink sm:text-[28px]">
          <Settings className="h-6 w-6 shrink-0 text-accent" aria-hidden="true" />
          <span>{t('settings.title')}</span>
        </h1>
        <p className="text-sm text-ink-secondary">{t('settings.subtitle')}</p>
      </div>

      {/* Appearance */}
      <section aria-labelledby="settings-appearance" className="lc-card space-y-3 p-4 sm:p-5">
        <div>
          <h2 id="settings-appearance" className="text-sm font-semibold text-ink">
            {t('settings.appearanceHeading')}
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">{t('settings.appearanceHint')}</p>
        </div>

        <div
          role="group"
          aria-label={t('settings.appearanceHeading')}
          className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface-subtle p-1"
        >
          {themeOptions.map(({ value, Icon, label }) => {
            const active = themePref === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectTheme(value)}
                className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition active:scale-[0.98] ${
                  active
                    ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(14,21,18,0.08)]'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Language */}
      <section aria-labelledby="settings-language" className="lc-card space-y-3 p-4 sm:p-5">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-ink">
            <Languages className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="settings-language" className="text-sm font-semibold text-ink">
              {t('settings.languageHeading')}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">{t('settings.languageHint')}</p>
          </div>
        </div>

        <div role="group" aria-label={t('common.languageLabel')} className="grid grid-cols-2 gap-2">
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
                className={`flex min-h-12 flex-col items-center justify-center rounded-2xl border px-3 py-2 text-sm font-semibold transition active:scale-[0.98] ${
                  active
                    ? 'border-accent bg-accent-soft text-accent-soft-ink'
                    : 'border-line bg-surface-subtle text-ink-secondary hover:border-line-strong hover:text-ink'
                }`}
              >
                <span>{meta.label}</span>
                {meta.nativeLabel !== meta.label && (
                  <span className="text-[11px] font-medium opacity-80">{meta.nativeLabel}</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Offline cache & Install */}
      <section aria-labelledby="settings-offline" className="lc-card space-y-3 p-4 sm:p-5">
        <h2 id="settings-offline" className="text-sm font-semibold text-ink">
          {t('settings.offlineHeading')}
        </h2>

        {!isOnline && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-warn-line bg-warn-bg px-3.5 py-2.5 text-xs font-medium text-warn-ink"
          >
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('settings.offlineStatusOffline')}</span>
          </div>
        )}

        <div className="lc-card-subtle flex flex-wrap items-center justify-between gap-3 p-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Database className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{t('settings.cachedProductsTitle')}</p>
              <p className="lc-tabular text-xs text-ink-muted">
                {t('settings.cachedProductsCount', { count: cachedCount })}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={cachedCount === 0}
            onClick={handleClearCache}
            className="lc-btn-secondary inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('settings.clearCacheButton')}</span>
          </button>
        </div>

        {cacheNotice && (
          <p role="status" className="text-xs font-medium text-good-ink">
            {cacheNotice}
          </p>
        )}

        {(deferredPrompt || showIosHint) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent-line bg-accent-soft p-3.5 text-accent-soft-ink">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t('settings.installTitle')}</p>
              <p className="mt-0.5 text-xs opacity-90">
                {deferredPrompt ? t('settings.installBody') : t('settings.installIosHint')}
              </p>
            </div>
            {deferredPrompt && (
              <button
                type="button"
                onClick={() => void handleInstall()}
                className="lc-btn-primary inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('settings.installButton')}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Account, Method, Sources & Legal */}
      <section aria-labelledby="settings-links" className="lc-card overflow-hidden">
        <div className="border-b border-line px-4 py-3 sm:px-5">
          <h2 id="settings-links" className="text-sm font-semibold text-ink">
            {t('settings.privacyLinksHeading')}
          </h2>
        </div>
        <ul className="divide-y divide-line">
          {links.map(({ to, Icon, title, desc }) => (
            <li key={to}>
              <Link
                to={to}
                className="flex min-h-15 items-center justify-between gap-3 px-4 py-3 transition hover:bg-surface-subtle sm:px-5"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-accent">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{title}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">{desc}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Version & disclaimer */}
      <footer className="lc-card-subtle space-y-2.5 p-4 text-xs text-ink-muted">
        <div className="lc-tabular flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-ink-secondary">
          <span>
            {t('settings.versionLabel')}: v{APP_VERSION}
          </span>
          <span>
            {t('settings.methodLabel')}: v{SCORING_METHOD_VERSION}
          </span>
        </div>
        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('common.disclaimer')}</span>
        </p>
      </footer>
    </div>
  );
}
