import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Info,
  OctagonAlert,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { ParsedIngredient } from '@truelabel/ingredients';
import type { AdditiveEntry, ConcernLevel, IngredientEntry } from '@truelabel/schemas';

export type SelectedSheetItem =
  | { kind: 'additive'; entry: AdditiveEntry; matchedToken?: string }
  | { kind: 'ingredient'; entry: IngredientEntry; parsed?: ParsedIngredient }
  | { kind: 'parsed'; parsed: ParsedIngredient };

const CONCERN_STYLE: Record<ConcernLevel, { badge: string; Icon: typeof CheckCircle2 }> = {
  low: {
    badge: 'border-good-line bg-good-bg text-good-ink',
    Icon: CheckCircle2,
  },
  moderate: {
    badge: 'border-warn-line bg-warn-bg text-warn-ink',
    Icon: AlertTriangle,
  },
  high: {
    badge: 'border-bad-line bg-bad-bg text-bad-ink',
    Icon: OctagonAlert,
  },
};

export function IngredientDetailSheet({
  item,
  onClose,
}: {
  item: SelectedSheetItem | null;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const localeKey = i18n.language.startsWith('hi') ? 'hi' : 'en';

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const isAdditive = item.kind === 'additive';
  const isIngredient = item.kind === 'ingredient';
  const kbEntry = item.kind === 'parsed' ? null : item.entry;
  const concernStyle = kbEntry ? CONCERN_STYLE[kbEntry.concern_level] : null;
  const ConcernIcon = concernStyle?.Icon ?? Info;

  const localizedAddName =
    isAdditive && localeKey === 'hi'
      ? (item.entry.translations?.hi?.name ?? item.entry.name)
      : isAdditive
        ? item.entry.name
        : '';
  const localizedAddPurpose =
    isAdditive && localeKey === 'hi'
      ? (item.entry.translations?.hi?.purpose ?? item.entry.purpose)
      : isAdditive
        ? item.entry.purpose
        : '';

  const localizedIngName =
    isIngredient && localeKey === 'hi'
      ? (item.entry.translations?.hi?.canonical_name ?? item.entry.canonical_name)
      : isIngredient
        ? item.entry.canonical_name
        : '';
  const localizedIngSummary =
    isIngredient && localeKey === 'hi'
      ? (item.entry.translations?.hi?.summary ?? item.entry.summary)
      : isIngredient
        ? item.entry.summary
        : '';

  const title = isAdditive
    ? `INS ${item.entry.ins}: ${localizedAddName}`
    : isIngredient
      ? localizedIngName
      : (item.parsed.canonicalName ?? item.parsed.raw);

  return (
    <div
      className="lc-backdrop-enter fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      style={{ backgroundColor: 'var(--scrim)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ingredient-sheet-title"
        onClick={(e) => e.stopPropagation()}
        style={{ boxShadow: 'var(--shadow-sheet)' }}
        className="lc-sheet-enter max-h-[86dvh] w-full max-w-lg overflow-y-auto rounded-t-[1.75rem] border border-line bg-surface p-5 text-ink sm:rounded-[1.75rem]"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-surface-sunken sm:hidden" />

        <div className="flex items-start justify-between gap-3 border-b border-line pb-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-accent-soft-ink">
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="capitalize">
                {isAdditive
                  ? `${item.entry.category.replace(/_/g, ' ')}${item.entry.e_number ? ` · ${item.entry.e_number}` : ''}`
                  : isIngredient
                    ? `${item.entry.category.replace(/_/g, ' ')} · ${item.entry.processing_level.replace(/_/g, ' ')}`
                    : t('sheet.ingredientPos', { rank: item.parsed.rank })}
              </span>
            </div>
            <h2
              id="ingredient-sheet-title"
              className="mt-1 text-lg font-semibold tracking-tight text-ink"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('sheet.closeAria')}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-subtle text-ink-secondary transition hover:bg-surface-hover hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm text-ink-secondary">
          {concernStyle && kbEntry && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${concernStyle.badge}`}
              >
                <ConcernIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {t(`sheet.concern.${kbEntry.concern_level}`)}
              </span>
              <span className="rounded-full border border-line bg-surface-subtle px-3 py-1 text-xs font-medium text-ink-secondary">
                {t('sheet.evidenceStrength', { level: kbEntry.evidence_strength })}
              </span>
            </div>
          )}

          {isAdditive && (
            <p className="lc-card-subtle p-3.5 text-ink">
              <span className="font-semibold">{t('sheet.purpose')}</span> {localizedAddPurpose}
            </p>
          )}

          {isIngredient && <p className="lc-card-subtle p-3.5 text-ink">{localizedIngSummary}</p>}

          {item.kind === 'parsed' && (
            <p className="lc-card-subtle p-3.5 text-ink">
              {t('sheet.uncataloged', { rank: item.parsed.rank, raw: item.parsed.raw })}
            </p>
          )}

          {kbEntry && kbEntry.merits.length > 0 && (
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-good-ink">
                {t('sheet.benefitsHeading')}
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink-secondary">
                {kbEntry.merits.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          {kbEntry && kbEntry.demerits.length > 0 && (
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-warn-ink">
                {t('sheet.notesHeading')}
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink-secondary">
                {kbEntry.demerits.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          )}

          {isAdditive && item.entry.who_should_be_careful.length > 0 && (
            <div className="rounded-2xl border border-warn-line bg-warn-bg p-3.5 text-xs text-warn-ink">
              <p className="font-semibold">{t('sheet.carefulHeading')}</p>
              <p className="mt-1">{item.entry.who_should_be_careful.join(', ')}</p>
              <p className="mt-1.5 text-[11px] opacity-85">{item.entry.regulatory_notes}</p>
            </div>
          )}

          {kbEntry && (
            <div className="border-t border-line pt-3.5">
              <p className="text-xs font-semibold text-ink">
                {t('sheet.sourcesHeading', { date: kbEntry.last_reviewed })}
              </p>
              <ul className="mt-2 space-y-1.5">
                {kbEntry.sources.map((src) => (
                  <li key={src.url}>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent-soft-ink underline underline-offset-2"
                    >
                      {src.title}
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
