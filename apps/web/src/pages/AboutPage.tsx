import { BookOpen, Cpu, Database, ExternalLink, Lock, Scale, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { OcrBudgetStatus } from '@truelabel/schemas';

interface OcrStatsView {
  budgetStatus: OcrBudgetStatus;
  totalScans: number;
  cacheHits: number;
  visionScans: number;
  fallbackScans: number;
}

const PRIMARY_SOURCES = [
  {
    name: 'Open Food Facts (Product Database)',
    note: 'Crowdsourced food composition & barcode data under the Open Database License (ODbL).',
    url: 'https://world.openfoodfacts.org/',
  },
  {
    name: 'FSSAI Labelling & Display Regulations (2020) & Advertising and Claims (2018)',
    note: 'Indian RDA values, nutrition panel rules, and statutory thresholds for protein, sugar, and grain claims.',
    url: 'https://www.fssai.gov.in/',
  },
  {
    name: 'Santé publique France — Nutri-Score 2017 Specification',
    note: 'Official N−P point tables for general foods, beverages, fats/oils, and cheeses.',
    url: 'https://www.santepubliquefrance.fr/en/nutri-score',
  },
  {
    name: 'UK FSA / Department of Health Front-of-Pack Guidance',
    note: 'Green / Amber / Red nutrition cutoffs per 100 g, 100 ml, and oversized portions.',
    url: 'https://www.food.gov.uk/business-guidance/nutrition-labelling',
  },
  {
    name: 'EFSA, WHO/JECFA & IARC Evaluations',
    note: 'Primary toxicological & safety monographs cited across our 100+ additives and 150+ ingredients KB.',
    url: 'https://apps.who.int/food-additives-contaminants-jecfa-database/',
  },
] as const;

export function AboutPage() {
  const { t } = useTranslation();
  const [ocrStats, setOcrStats] = useState<OcrStatsView | null>(null);

  useEffect(() => {
    let active = true;
    void fetch('/api/v1/ocr/stats')
      .then((res) => (res.ok ? (res.json() as Promise<OcrStatsView>) : null))
      .then((data) => {
        if (active && data) setOcrStats(data);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-[26px] font-semibold text-ink sm:text-[28px]">
          <BookOpen className="h-6 w-6 text-accent" aria-hidden="true" />
          {t('about.title')}
        </h1>
        <p className="text-sm text-ink-secondary">{t('about.subtitle')}</p>
      </div>

      <section className="lc-card space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <Database className="h-4 w-4 text-accent" aria-hidden="true" />
            {t('about.sourcesHeading')}
          </h2>
          <Link
            to="/how-we-score"
            className="text-xs font-semibold text-accent-soft-ink hover:underline"
          >
            {t('about.howWeScoreLink')}
          </Link>
        </div>

        <ul className="space-y-2 text-xs">
          {PRIMARY_SOURCES.map((src) => (
            <li key={src.name} className="lc-card-subtle p-3.5">
              <a
                href={src.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-accent-soft-ink underline underline-offset-2"
              >
                {src.name}
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
              <p className="mt-1 leading-relaxed text-ink-secondary">{src.note}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="lc-card space-y-2 p-5 text-sm">
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <Scale className="h-4 w-4 text-accent" aria-hidden="true" />
          {t('about.independenceHeading')}
        </h2>
        <p className="text-xs leading-relaxed text-ink-secondary">{t('about.independenceBody')}</p>
      </section>

      <section className="lc-card space-y-2 p-5 text-sm">
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <Lock className="h-4 w-4 text-accent" aria-hidden="true" />
          {t('about.privacyHeading')}
        </h2>
        <p className="text-xs leading-relaxed text-ink-secondary">{t('about.privacyBody')}</p>
        <Link
          to="/legal"
          className="inline-block text-xs font-semibold text-accent-soft-ink underline underline-offset-4"
        >
          {t('about.legalLink')}
        </Link>
      </section>

      {ocrStats && (
        <section className="lc-card space-y-2 p-5 text-xs">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <Cpu className="h-4 w-4 text-accent" aria-hidden="true" />
            {t('about.ocrStatsHeading', { month: ocrStats.budgetStatus.monthKey })}
          </h2>
          <p className="lc-tabular text-ink-secondary">
            Monthly spend:{' '}
            <strong className="text-ink">
              ${ocrStats.budgetStatus.spentUsd.toFixed(4)} / $
              {ocrStats.budgetStatus.capUsd.toFixed(2)}
            </strong>{' '}
            · Cache hits: <strong className="text-ink">{ocrStats.cacheHits}</strong> · Vision scans:{' '}
            <strong className="text-ink">{ocrStats.visionScans}</strong> · Free Tesseract fallbacks:{' '}
            <strong className="text-ink">{ocrStats.fallbackScans}</strong>
          </p>
        </section>
      )}

      <section className="space-y-2 rounded-3xl border border-warn-line bg-warn-bg p-5 text-sm text-warn-ink">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          Educational disclaimer
        </h2>
        <p className="text-xs leading-relaxed">
          LabelCheck is informational only and does not diagnose, treat, cure, or prevent any
          condition. Always verify allergen statements, nutrition panels, and ingredients on the
          physical package.
        </p>
      </section>
    </div>
  );
}
