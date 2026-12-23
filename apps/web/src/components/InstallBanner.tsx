import { Download, Share, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  isIosSafari,
  isStandalonePwa,
  markInstallBannerDismissed,
  wasInstallBannerDismissed,
  type BeforeInstallPromptEvent,
} from '../lib/install-prompt.js';

export function InstallBanner() {
  const { t } = useTranslation();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(
    () => isStandalonePwa() || wasInstallBannerDismissed(),
  );

  useEffect(() => {
    if (dismissed || isStandalonePwa()) return;

    if (isIosSafari()) {
      setShowIosHint(true);
    }

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [dismissed]);

  if (dismissed || (!deferredPrompt && !showIosHint)) {
    return null;
  }

  const handleDismiss = () => {
    markInstallBannerDismissed();
    setDismissed(true);
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
      setDismissed(true);
    }
  };

  return (
    <aside
      aria-label="Install LabelCheck app"
      className="rounded-2xl border border-accent-line bg-accent-soft px-4 py-3.5 text-sm text-accent-soft-ink"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {deferredPrompt ? (
            <Download className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Share className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <div>
            <p className="font-semibold">{t('install.title')}</p>
            {deferredPrompt ? (
              <p className="mt-0.5 text-xs opacity-85">{t('install.androidBody')}</p>
            ) : (
              <p className="mt-0.5 text-xs opacity-85">{t('install.iosBody')}</p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t('install.dismiss')}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-80 transition hover:bg-surface/60 hover:opacity-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {deferredPrompt && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="lc-btn-primary inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {t('install.installButton')}
          </button>
        </div>
      )}
    </aside>
  );
}
