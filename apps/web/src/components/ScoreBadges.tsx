import { AlertTriangle, CheckCircle2, OctagonAlert, ShieldCheck, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { DataQuality, NutriGrade, ScoreResult, TrafficLightLevel } from '@truelabel/schemas';

const GRADE_VARS: Record<NutriGrade, { bg: string; ink: string }> = {
  A: { bg: 'var(--grade-a-bg)', ink: 'var(--grade-a-ink)' },
  B: { bg: 'var(--grade-b-bg)', ink: 'var(--grade-b-ink)' },
  C: { bg: 'var(--grade-c-bg)', ink: 'var(--grade-c-ink)' },
  D: { bg: 'var(--grade-d-bg)', ink: 'var(--grade-d-ink)' },
  E: { bg: 'var(--grade-e-bg)', ink: 'var(--grade-e-ink)' },
};

const ALL_GRADES: NutriGrade[] = ['A', 'B', 'C', 'D', 'E'];

const TRAFFIC_STYLES: Record<
  TrafficLightLevel,
  {
    container: string;
    pill: string;
    dot: string;
    Icon: typeof CheckCircle2;
  }
> = {
  green: {
    container: 'border-good-line bg-good-bg text-good-ink',
    pill: 'bg-good-solid text-good-solid-ink',
    dot: 'bg-good-solid',
    Icon: CheckCircle2,
  },
  yellow: {
    container: 'border-warn-line bg-warn-bg text-warn-ink',
    pill: 'bg-warn-solid text-warn-solid-ink',
    dot: 'bg-warn-solid',
    Icon: AlertTriangle,
  },
  red: {
    container: 'border-bad-line bg-bad-bg text-bad-ink',
    pill: 'bg-bad-solid text-bad-solid-ink',
    dot: 'bg-bad-solid',
    Icon: OctagonAlert,
  },
};

const DATA_QUALITY_STYLE: Record<DataQuality, string> = {
  verified: 'border-good-line bg-good-bg text-good-ink',
  complete: 'border-accent-line bg-accent-soft text-accent-soft-ink',
  partial: 'border-warn-line bg-warn-bg text-warn-ink',
  unverified: 'border-line-strong bg-surface-subtle text-ink-secondary',
};

export function StarRatingDisplay({ value }: { value: number }) {
  const { t } = useTranslation();
  const fullStars = Math.floor(value);
  const hasHalf = value - fullStars >= 0.5;

  return (
    <div
      className="flex flex-wrap items-center gap-2.5"
      aria-label={t('badges.healthStarAria', { value })}
    >
      <div className="flex items-center gap-1" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((index) => {
          const filled = index <= fullStars;
          const half = !filled && hasHalf && index === fullStars + 1;
          return (
            <Star
              key={index}
              className={`h-5 w-5 ${
                filled
                  ? 'fill-[#D99A1E] text-[#C4860E]'
                  : half
                    ? 'fill-[#EED394] text-[#C4860E]'
                    : 'fill-surface-sunken text-line-strong'
              }`}
            />
          );
        })}
      </div>
      <span dir="ltr" className="lc-tabular text-2xl font-semibold tracking-tight text-ink">
        {value} / 5
      </span>
    </div>
  );
}

export function NutriGradeBadge({ grade, points }: { grade: NutriGrade; points: number }) {
  const { t } = useTranslation();
  const activeStyle = GRADE_VARS[grade];

  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="img"
        aria-label={t('badges.nutriGradeAria', { grade })}
        className="inline-flex items-center gap-0.5 rounded-xl border border-line bg-surface p-1"
      >
        {ALL_GRADES.map((letter) => {
          const isActive = letter === grade;
          return (
            <span
              key={letter}
              aria-hidden="true"
              style={
                isActive ? { backgroundColor: activeStyle.bg, color: activeStyle.ink } : undefined
              }
              className={`inline-flex items-center justify-center rounded-lg font-semibold transition ${
                isActive ? 'h-9 w-9 text-base shadow-xs' : 'h-7 w-6 text-xs text-ink-muted'
              }`}
            >
              {letter}
            </span>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5 text-xs text-ink-muted">
        <span className="font-semibold text-ink">{t('badges.nutriScoreLabel', { grade })}</span>
        <span aria-hidden="true">·</span>
        <span className="lc-tabular">{t('badges.pointsCount', { points })}</span>
      </div>
    </div>
  );
}

export function DataQualityBadge({ quality }: { quality: DataQuality }) {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-tight ${DATA_QUALITY_STYLE[quality]}`}
    >
      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
      {t(`badges.quality.${quality}`)}
    </span>
  );
}

export function GradePill({ grade }: { grade: string | null | undefined }) {
  if (grade !== 'A' && grade !== 'B' && grade !== 'C' && grade !== 'D' && grade !== 'E') {
    return null;
  }
  const style = GRADE_VARS[grade];
  return (
    <span
      style={{ backgroundColor: style.bg, color: style.ink }}
      aria-label={`Nutri-Score ${grade}`}
      className="lc-tabular inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold shadow-xs"
    >
      {grade}
    </span>
  );
}

export function TrafficLightGrid({
  trafficLights,
  basis = 'per100',
  servingSizeG = null,
  isBeverage = false,
}: {
  trafficLights: ScoreResult['trafficLights'];
  basis?: 'per100' | 'perServing';
  servingSizeG?: number | null;
  isBeverage?: boolean;
}) {
  const { t } = useTranslation();
  const unit = isBeverage ? 'ml' : 'g';
  const showServing =
    basis === 'perServing' && typeof servingSizeG === 'number' && servingSizeG > 0;
  const factor = showServing ? servingSizeG / 100 : 1;
  const rows: Array<{
    key: 'fat' | 'saturatedFat' | 'sugars' | 'salt';
    name: string;
    entry: ScoreResult['trafficLights']['fat'];
  }> = [
    { key: 'fat', name: t('badges.nutrients.fat'), entry: trafficLights.fat },
    {
      key: 'saturatedFat',
      name: t('badges.nutrients.saturatedFat'),
      entry: trafficLights.saturatedFat,
    },
    { key: 'sugars', name: t('badges.nutrients.sugars'), entry: trafficLights.sugars },
    { key: 'salt', name: t('badges.nutrients.salt'), entry: trafficLights.salt },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {rows.map(({ key, name, entry }) => {
        const meta = TRAFFIC_STYLES[entry.level];
        const Icon = meta.Icon;
        const displayValue = entry.value * factor;
        const displayPct =
          typeof entry.pctDaily === 'number' ? Math.round(entry.pctDaily * factor) : null;
        const sugarTsp = key === 'sugars' && displayValue >= 2 ? displayValue / 4 : null;
        return (
          <div key={key} className={`rounded-2xl border p-3.5 ${meta.container}`}>
            <div className="flex flex-col items-start gap-1.5">
              <span className="text-xs font-medium">{name}</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${meta.pill}`}
              >
                <Icon className="h-2.5 w-2.5" aria-hidden="true" />
                {t(`badges.levels.${entry.level}`)}
              </span>
            </div>
            <p dir="ltr" className="lc-tabular mt-2.5 text-xl font-semibold tracking-tight">
              {displayValue.toFixed(1)}
              <span className="ml-0.5 text-xs font-medium">g</span>
            </p>
            {sugarTsp !== null && (
              <p
                title={t('product.sugarTspBasis')}
                className="lc-tabular mt-0.5 text-[11px] font-semibold"
              >
                {t('product.sugarTsp', { tsp: sugarTsp.toFixed(1) })}
              </p>
            )}
            <p className="lc-tabular mt-0.5 text-[11px] font-medium">
              {showServing
                ? t('badges.perServingShort', { size: servingSizeG, unit })
                : t('badges.per100')}
              {displayPct !== null ? ` · ${displayPct}% RDA` : ''}
            </p>
          </div>
        );
      })}
    </div>
  );
}
