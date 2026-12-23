import { Database, FileText, Lock, Scale, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export function LegalPage() {
  const { t } = useTranslation();
  const privacyPoints = t('legal.privacyPoints', { returnObjects: true }) as string[];

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-[26px] font-semibold text-ink sm:text-[28px]">
          <FileText className="h-6 w-6 text-accent" aria-hidden="true" />
          {t('legal.title')}
        </h1>
        <p className="text-sm text-ink-secondary">{t('legal.subtitle')}</p>
      </div>

      <section className="lc-card space-y-2.5 p-5 text-xs">
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <Lock className="h-4 w-4 text-accent" aria-hidden="true" />
          {t('legal.privacyHeading')}
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-ink-secondary">
          {Array.isArray(privacyPoints) &&
            privacyPoints.map((point) => <li key={point}>{point}</li>)}
        </ul>
      </section>

      <section className="lc-card space-y-2 p-5 text-xs">
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <Scale className="h-4 w-4 text-accent" aria-hidden="true" />
          {t('legal.termsHeading')}
        </h2>
        <p className="leading-relaxed text-ink-secondary">{t('legal.termsBody')}</p>
      </section>

      <section className="lc-card space-y-2 p-5 text-xs">
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <Database className="h-4 w-4 text-accent" aria-hidden="true" />
          {t('legal.odblHeading')}
        </h2>
        <p className="leading-relaxed text-ink-secondary">{t('legal.odblBody')}</p>
      </section>

      <section className="space-y-2 rounded-3xl border border-warn-line bg-warn-bg p-5 text-xs text-warn-ink">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          {t('legal.disclaimerHeading')}
        </h2>
        <p className="leading-relaxed">{t('legal.disclaimerBody')}</p>
      </section>

      <div className="flex flex-wrap gap-4 text-xs font-semibold text-accent-soft-ink">
        <Link to="/about" className="underline underline-offset-4">
          {t('about.title')} →
        </Link>
        <Link to="/profile" className="underline underline-offset-4">
          {t('profile.title')} →
        </Link>
      </div>
    </div>
  );
}
