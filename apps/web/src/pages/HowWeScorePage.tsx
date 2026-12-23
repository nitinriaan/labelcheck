import { Calculator, CheckCircle2, Flame, Layers, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export function HowWeScorePage() {
  const { t } = useTranslation();

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-[26px] font-semibold text-ink sm:text-[28px]">
          <Calculator className="h-6 w-6 text-accent" aria-hidden="true" />
          {t('howWeScore.title')}
        </h1>
        <p className="text-sm text-ink-secondary">{t('howWeScore.subtitle')}</p>
      </div>

      <section className="lc-card space-y-3.5 p-5">
        <h2 className="text-base font-semibold text-ink">{t('howWeScore.section1Title')}</h2>
        <p className="text-xs leading-relaxed text-ink-secondary">{t('howWeScore.section1Body')}</p>
        <div
          dir="ltr"
          className="lc-tabular grid grid-cols-5 gap-1.5 text-center text-xs font-semibold"
        >
          <div
            className="rounded-xl py-2.5"
            style={{ backgroundColor: 'var(--grade-a-bg)', color: 'var(--grade-a-ink)' }}
          >
            A ≤ -1
          </div>
          <div
            className="rounded-xl py-2.5"
            style={{ backgroundColor: 'var(--grade-b-bg)', color: 'var(--grade-b-ink)' }}
          >
            B 0–2
          </div>
          <div
            className="rounded-xl py-2.5"
            style={{ backgroundColor: 'var(--grade-c-bg)', color: 'var(--grade-c-ink)' }}
          >
            C 3–10
          </div>
          <div
            className="rounded-xl py-2.5"
            style={{ backgroundColor: 'var(--grade-d-bg)', color: 'var(--grade-d-ink)' }}
          >
            D 11–18
          </div>
          <div
            className="rounded-xl py-2.5"
            style={{ backgroundColor: 'var(--grade-e-bg)', color: 'var(--grade-e-ink)' }}
          >
            E ≥ 19
          </div>
        </div>
      </section>

      <section className="lc-card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
          {t('howWeScore.section2Title')}
        </h2>
        <p className="text-xs leading-relaxed text-ink-secondary">{t('howWeScore.section2Body')}</p>
        <ul className="space-y-2 text-xs text-ink-secondary">
          <li className="flex items-start gap-2">
            <CheckCircle2
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn-ink"
              aria-hidden="true"
            />
            <span>{t('howWeScore.section2Nova')}</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn-ink"
              aria-hidden="true"
            />
            <span>{t('howWeScore.section2Additive')}</span>
          </li>
        </ul>
      </section>

      <section className="lc-card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <Flame className="h-4 w-4 text-accent" aria-hidden="true" />
          {t('howWeScore.section3Title')}
        </h2>
        <p className="text-xs leading-relaxed text-ink-secondary">{t('howWeScore.section3Body')}</p>
      </section>

      <section className="space-y-2 rounded-3xl border border-info-line bg-info-bg p-5 text-xs text-info-ink">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="h-4 w-4 text-info-accent" aria-hidden="true" />
          {t('howWeScore.section4Title')}
        </h2>
        <p className="leading-relaxed">{t('howWeScore.section4Body')}</p>
        <Link
          to="/about"
          className="inline-block font-semibold underline underline-offset-4 hover:opacity-80"
        >
          {t('howWeScore.viewSourcesLink')}
        </Link>
      </section>
    </div>
  );
}
