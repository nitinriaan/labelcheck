import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Database,
  ExternalLink,
  Flag,
  GitCompare,
  HeartPulse,
  Share2,
  ShieldAlert,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import type { IngredientAnalysisResult, ParsedIngredient } from '@truelabel/ingredients';
import type { AlternativesResponse } from '@truelabel/schemas';
import type { SelectedSheetItem } from '../components/IngredientDetailSheet.js';
import {
  DataQualityBadge,
  NutriGradeBadge,
  StarRatingDisplay,
  TrafficLightGrid,
} from '../components/ScoreBadges.js';
import { fetchAlternatives } from '../lib/api-client.js';
import { isSupabaseAuthConfigured } from '../lib/auth-client.js';
import { analyzeIngredientsInBrowser } from '../lib/kb-browser.js';
import {
  localizeAlternativeReason,
  localizeClaimVerdict,
  localizeIngredientWarningBanner,
  localizeScoringNote,
} from '../lib/localize-results.js';
import { fetchProductWithOfflineFallback, type ProductFetchOutcome } from '../lib/offline-cache.js';
import { evaluatePersonalizedWarnings } from '../lib/personalization.js';
import { countActiveProfileRules, loadUserProfile } from '../lib/profile-store.js';

const IngredientDetailSheet = lazy(() =>
  import('../components/IngredientDetailSheet.js').then((m) => ({
    default: m.IngredientDetailSheet,
  })),
);
const ReportErrorModal = lazy(() =>
  import('../components/ReportErrorModal.js').then((m) => ({ default: m.ReportErrorModal })),
);

function IngredientChip({
  ingredient,
  locale,
  onSelect,
}: {
  ingredient: ParsedIngredient;
  locale: 'en' | 'hi';
  onSelect: (item: SelectedSheetItem) => void;
}) {
  const { t } = useTranslation();
  const additive = ingredient.matchedAdditive;
  const kbIngredient = ingredient.matchedIngredient;
  const hasDetails = Boolean(additive || kbIngredient);
  const localizedIngName =
    locale === 'hi'
      ? (kbIngredient?.translations?.hi?.canonical_name ?? kbIngredient?.canonical_name)
      : kbIngredient?.canonical_name;
  const localizedAddName =
    locale === 'hi' ? (additive?.translations?.hi?.name ?? additive?.name) : additive?.name;

  const handleOpen = () => {
    if (additive) {
      onSelect({ kind: 'additive', entry: additive, matchedToken: ingredient.raw });
    } else if (kbIngredient) {
      onSelect({ kind: 'ingredient', entry: kbIngredient, parsed: ingredient });
    } else {
      onSelect({ kind: 'parsed', parsed: ingredient });
    }
  };

  const concernDot =
    additive?.concern_level === 'high'
      ? 'bg-bad-solid'
      : additive?.concern_level === 'moderate'
        ? 'bg-warn-solid'
        : hasDetails
          ? 'bg-good-solid'
          : 'bg-line-strong';

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={handleOpen}
        className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-xs transition active:scale-[0.99] hover:border-accent-line ${
          additive?.concern_level === 'high'
            ? 'border-bad-line bg-bad-bg text-bad-ink'
            : additive?.concern_level === 'moderate'
              ? 'border-warn-line bg-warn-bg text-warn-ink'
              : hasDetails
                ? 'border-line bg-surface-subtle text-ink'
                : 'border-line bg-surface text-ink-secondary'
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${concernDot}`} aria-hidden="true" />
            <span className="lc-tabular font-mono text-[11px] font-medium text-ink-muted">
              #{ingredient.rank}
            </span>
            <span className="font-semibold">
              {additive
                ? `${localizedAddName} (INS ${additive.ins})`
                : kbIngredient
                  ? `${localizedIngName}`
                  : ingredient.raw}
            </span>
            {typeof ingredient.percentage === 'number' && (
              <span className="lc-tabular rounded-full border border-line bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-ink-secondary">
                {ingredient.percentage}%
              </span>
            )}
          </div>
          {kbIngredient &&
            ingredient.raw.toLowerCase() !== kbIngredient.canonical_name.toLowerCase() && (
              <p className="mt-0.5 truncate pl-3.5 text-[11px] text-ink-muted">
                {t('product.onPack', { raw: ingredient.raw })}
              </p>
            )}
        </div>

        <span className="shrink-0 text-[11px] font-semibold text-accent-soft-ink">
          {additive
            ? t(`sheet.concern.${additive.concern_level}`)
            : kbIngredient
              ? t('common.details')
              : t('common.info')}{' '}
          →
        </span>
      </button>

      {ingredient.subIngredients.length > 0 && (
        <div className="ml-4 space-y-1 border-l border-line-strong pl-3">
          {ingredient.subIngredients.map((sub) => (
            <IngredientChip
              key={`${sub.rank}-${sub.raw}`}
              ingredient={sub}
              locale={locale}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductPage() {
  const { t, i18n } = useTranslation();
  const localeKey = i18n.language.startsWith('hi') ? 'hi' : 'en';
  const { barcode = '' } = useParams();
  const [outcome, setOutcome] = useState<ProductFetchOutcome | null>(null);
  const [ingredientAnalysis, setIngredientAnalysis] = useState<IngredientAnalysisResult | null>(
    null,
  );
  const [alternatives, setAlternatives] = useState<AlternativesResponse | null>(null);
  const [alternativesLoading, setAlternativesLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState<SelectedSheetItem | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [showRawText, setShowRawText] = useState(false);
  const [showPassedClaims, setShowPassedClaims] = useState(false);
  const [nutritionBasis, setNutritionBasis] = useState<'per100' | 'perServing'>('per100');
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const handleShareVerdict = async () => {
    if (outcome?.status !== 'ok' || shareBusy) return;
    setShareBusy(true);
    try {
      const { shareVerdictCard } = await import('../lib/share-card.js');
      const mode = await shareVerdictCard(outcome.data);
      setShareNotice(
        mode === 'shared' ? t('product.shareCardShared') : t('product.shareCardSaved'),
      );
      window.setTimeout(() => setShareNotice(null), 2500);
    } finally {
      setShareBusy(false);
    }
  };

  const profile = useMemo(() => loadUserProfile(), []);
  const activeProfileRules = useMemo(() => countActiveProfileRules(profile), [profile]);

  useEffect(() => {
    let active = true;
    setOutcome(null);
    setIngredientAnalysis(null);
    setAlternatives(null);

    void fetchProductWithOfflineFallback(barcode).then(async (result) => {
      if (!active) return;
      setOutcome(result);

      if (result.status === 'ok') {
        if (isSupabaseAuthConfigured()) {
          void import('../lib/account-sync.js').then(({ recordCloudScan }) =>
            recordCloudScan(result.data),
          );
        }
        setAlternatives(null);
        // Kick off off-thread Web Worker KB analysis in parallel with alternatives lookup.
        const kbPromise = analyzeIngredientsInBrowser(result.data.product.ingredientsText).catch(
          () => null,
        );
        const [alts, parsedResult] = await Promise.all([
          fetchAlternatives(result.data.product.barcode),
          kbPromise,
        ]);
        if (!active) return;
        setAlternatives(alts);
        setAlternativesLoading(false);
        setIngredientAnalysis(parsedResult);
      }
    });

    return () => {
      active = false;
    };
  }, [barcode, reloadKey]);

  const personalizedWarnings = useMemo(() => {
    if (outcome?.status !== 'ok') return [];
    return evaluatePersonalizedWarnings(outcome.data, profile, ingredientAnalysis, localeKey);
  }, [ingredientAnalysis, localeKey, outcome, profile]);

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
        <div className="flex items-center gap-2">
          {outcome?.status === 'ok' && (
            <>
              <button
                type="button"
                disabled={shareBusy}
                onClick={() => void handleShareVerdict()}
                className="lc-btn-secondary inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium disabled:opacity-60"
              >
                <Share2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {t('product.shareButton')}
              </button>
              <Link
                to={`/compare?left=${encodeURIComponent(outcome.data.product.barcode)}`}
                className="lc-btn-secondary inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium"
              >
                <GitCompare className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {t('product.compareButton')}
              </Link>
            </>
          )}
          <span className="lc-tabular hidden font-mono text-[11px] text-ink-muted sm:inline">
            {barcode}
          </span>
        </div>
      </div>

      {shareNotice && (
        <p
          role="status"
          className="inline-flex items-center gap-1.5 rounded-full border border-good-line bg-good-bg px-3 py-1 text-xs font-semibold text-good-ink"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          {shareNotice}
        </p>
      )}

      {!outcome && (
        <div
          aria-busy="true"
          aria-label={t('product.loadingAria')}
          className="lc-card space-y-3 p-5"
        >
          <div className="lc-skeleton h-6 w-2/3 rounded-lg" />
          <div className="lc-skeleton h-4 w-1/3 rounded-lg opacity-70" />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="lc-skeleton h-20 rounded-2xl opacity-70" />
            <div className="lc-skeleton h-20 rounded-2xl opacity-70" />
          </div>
        </div>
      )}

      {outcome?.status === 'invalid_barcode' && (
        <div
          role="alert"
          className="space-y-3 rounded-3xl border border-bad-line bg-bad-bg p-5 text-bad-ink"
        >
          <p className="font-semibold">{t('product.invalidBarcodeTitle')}</p>
          <p className="text-sm">
            {t('product.invalidBarcodeDetail', { barcode: outcome.barcode })}
          </p>
          <Link
            to="/"
            className="inline-flex min-h-10 items-center rounded-full bg-bad-solid px-4 text-sm font-semibold text-bad-solid-ink"
          >
            {t('product.backToScanner')}
          </Link>
        </div>
      )}

      {outcome?.status === 'not_found' && (
        <div
          role="status"
          className="space-y-3 rounded-3xl border border-warn-line bg-warn-bg p-5 text-warn-ink"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="text-base font-semibold">{t('product.notFoundTitle')}</h1>
              <p className="mt-1 text-sm opacity-90">
                {t('product.notFoundBody', { barcode: outcome.barcode })}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/scan-label?barcode=${encodeURIComponent(outcome.barcode)}`}
              className="lc-btn-primary inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold"
            >
              {t('product.photographLabelCta')}
            </Link>
            <Link
              to="/"
              className="lc-btn-secondary inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold"
            >
              {t('common.backToScan')}
            </Link>
          </div>
        </div>
      )}

      {outcome?.status === 'offline_miss' && (
        <div role="alert" className="lc-card space-y-3 p-5 text-ink">
          <div className="flex items-start gap-2.5">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
            <div>
              <h1 className="text-base font-semibold">{t('product.offlineMissTitle')}</h1>
              <p className="mt-1 text-sm text-ink-secondary">
                {t('product.offlineMissBody', { barcode: outcome.barcode })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="lc-btn-primary inline-flex min-h-10 items-center rounded-full px-5 text-sm font-semibold"
          >
            {t('product.retryLookup')}
          </button>
        </div>
      )}

      {outcome?.status === 'error' && (
        <div
          role="alert"
          className="space-y-3 rounded-3xl border border-bad-line bg-bad-bg p-5 text-bad-ink"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="text-base font-semibold">{t('product.errorTitle')}</h1>
              <p className="mt-1 text-sm">{outcome.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="inline-flex min-h-10 items-center rounded-full bg-bad-solid px-5 text-sm font-semibold text-bad-solid-ink"
          >
            {t('product.tryAgain')}
          </button>
        </div>
      )}

      {outcome?.status === 'ok' && (
        <>
          {outcome.fromOfflineCache && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-2xl border border-warn-line bg-warn-bg px-4 py-2.5 text-xs font-semibold text-warn-ink"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('product.offlineServedBanner')}</span>
            </div>
          )}

          {/* Editorial Hero Verdict */}
          <section className="lc-card space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-soft-ink">
                  {outcome.data.product.brand ?? t('product.packagedFoodFallback')}
                  {outcome.data.product.category ? ` · ${outcome.data.product.category}` : ''}
                </p>
                <h1 className="mt-1 text-[26px] font-semibold leading-tight text-ink sm:text-[30px]">
                  {outcome.data.product.name ??
                    t('product.productFallbackName', { barcode: outcome.data.product.barcode })}
                </h1>
              </div>
              <DataQualityBadge quality={outcome.data.score.dataQuality} />
            </div>

            <div className="lc-card-subtle flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <StarRatingDisplay value={outcome.data.score.stars.adjusted} />
                {outcome.data.score.stars.base !== outcome.data.score.stars.adjusted && (
                  <p className="lc-tabular mt-1 text-xs text-ink-muted">
                    {t('product.baseStarNote', { base: outcome.data.score.stars.base })}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <NutriGradeBadge
                  grade={outcome.data.score.nutriScore.grade}
                  points={outcome.data.score.nutriScore.points}
                />
                <div className="rounded-xl border border-line bg-surface px-3 py-2 text-xs">
                  <p className="lc-tabular font-semibold text-ink">
                    {t('product.novaTitle', { group: outcome.data.score.nova.group })}
                  </p>
                  <p className="text-[11px] capitalize text-ink-muted">
                    {t('product.novaSource', { source: outcome.data.score.nova.source })}
                  </p>
                </div>
              </div>
            </div>

            {typeof outcome.data.product.servingSizeG === 'number' &&
              outcome.data.product.servingSizeG > 0 && (
                <div className="space-y-1.5">
                  <div
                    role="group"
                    aria-label="Nutrition basis toggle"
                    className="inline-flex rounded-full border border-line bg-surface-subtle p-0.5"
                  >
                    <button
                      type="button"
                      aria-pressed={nutritionBasis === 'per100'}
                      onClick={() => setNutritionBasis('per100')}
                      className={`lc-tabular min-h-9 rounded-full px-3.5 text-xs font-semibold transition ${
                        nutritionBasis === 'per100'
                          ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(14,21,18,0.08)]'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {t('product.per100Toggle', {
                        unit: outcome.data.product.isBeverage ? 'ml' : 'g',
                      })}
                    </button>
                    <button
                      type="button"
                      aria-pressed={nutritionBasis === 'perServing'}
                      onClick={() => setNutritionBasis('perServing')}
                      className={`lc-tabular min-h-9 rounded-full px-3.5 text-xs font-semibold transition ${
                        nutritionBasis === 'perServing'
                          ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(14,21,18,0.08)]'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {t('product.perServingToggle', {
                        size: outcome.data.product.servingSizeG,
                        unit: outcome.data.product.isBeverage ? 'ml' : 'g',
                      })}
                    </button>
                  </div>
                  {nutritionBasis === 'perServing' && (
                    <p className="text-[11px] text-ink-muted">
                      {t('product.servingBasisNote', {
                        unit: outcome.data.product.isBeverage ? 'ml' : 'g',
                      })}
                    </p>
                  )}
                </div>
              )}

            <TrafficLightGrid
              trafficLights={outcome.data.score.trafficLights}
              basis={nutritionBasis}
              servingSizeG={outcome.data.product.servingSizeG}
              isBeverage={outcome.data.product.isBeverage}
            />
          </section>

          {/* Distinct "For you" personalized warnings */}
          <section
            aria-label="For you health warnings"
            className="space-y-3 rounded-3xl border border-info-line bg-info-bg p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-info-ink">
                  <HeartPulse className="h-5 w-5 text-info-accent" aria-hidden="true" />
                  {t('product.forYouTitle')}
                </h2>
                <p className="text-xs text-info-ink opacity-80">{t('product.forYouSubtitle')}</p>
              </div>
              <Link
                to="/profile"
                className="lc-btn-secondary inline-flex min-h-9 items-center rounded-full px-3.5 text-xs font-semibold"
              >
                {activeProfileRules > 0
                  ? t('product.editProfile', { count: activeProfileRules })
                  : t('product.setupProfile')}
              </Link>
            </div>

            {activeProfileRules === 0 ? (
              <p className="rounded-2xl border border-line bg-surface p-3.5 text-xs text-ink-secondary">
                {t('product.noProfileHint')}
              </p>
            ) : personalizedWarnings.length === 0 ? (
              <p className="rounded-2xl border border-good-line bg-surface p-3.5 text-xs font-medium text-good-ink">
                {t('product.noProfileConflicts')}
              </p>
            ) : (
              <div className="space-y-2.5">
                {personalizedWarnings.map((w) => (
                  <article
                    key={w.id}
                    className={`rounded-2xl border p-3.5 text-sm ${
                      w.severity === 'high'
                        ? 'border-bad-line bg-bad-bg text-bad-ink'
                        : w.severity === 'caution'
                          ? 'border-warn-line bg-warn-bg text-warn-ink'
                          : 'border-line bg-surface text-ink'
                    }`}
                  >
                    <p className="font-semibold">{w.title}</p>
                    <p className="mt-1 text-xs leading-relaxed opacity-95">{w.detail}</p>
                    <p className="mt-1.5 text-[11px] font-medium opacity-80">
                      {t('product.evidenceLabel', { evidence: w.evidence })}
                    </p>
                    {w.disclaimer && (
                      <p className="mt-2 rounded-xl border border-line bg-surface/80 px-2.5 py-1.5 text-[11px] font-semibold text-ink">
                        {w.disclaimer}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Why this score */}
          <section className="lc-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">{t('product.whyScoreTitle')}</h2>
              <Link
                to="/how-we-score"
                className="lc-tabular text-xs font-semibold text-accent-soft-ink hover:underline"
              >
                {t('product.methodLink', { version: outcome.data.score.methodVersion })}
              </Link>
            </div>

            <div className="lc-card-subtle grid grid-cols-3 gap-2 p-3.5 text-center text-xs">
              <div>
                <p className="text-ink-muted">{t('product.negativePoints')}</p>
                <p className="lc-tabular mt-0.5 text-lg font-semibold text-bad-ink">
                  +{outcome.data.score.nutriScore.negative}
                </p>
              </div>
              <div className="border-x border-line">
                <p className="text-ink-muted">{t('product.positivePoints')}</p>
                <p className="lc-tabular mt-0.5 text-lg font-semibold text-good-ink">
                  −{outcome.data.score.nutriScore.positive}
                </p>
              </div>
              <div>
                <p className="text-ink-muted">{t('product.netNutriScore')}</p>
                <p className="lc-tabular mt-0.5 text-lg font-semibold text-ink">
                  {outcome.data.score.nutriScore.points} ({outcome.data.score.nutriScore.grade})
                </p>
              </div>
            </div>

            {(outcome.data.score.pros.length > 0 ||
              outcome.data.score.cons.length > 0 ||
              outcome.data.score.stars.adjustments.length > 0) && (
              <div
                className={`grid gap-3 ${
                  outcome.data.score.pros.length > 0 &&
                  (outcome.data.score.cons.length > 0 ||
                    outcome.data.score.stars.adjustments.length > 0)
                    ? 'sm:grid-cols-2'
                    : ''
                }`}
              >
                {outcome.data.score.pros.length > 0 && (
                  <div className="rounded-2xl border border-good-line bg-good-bg p-4">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-good-ink">
                      {t('product.positives')}
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-good-ink">
                      {outcome.data.score.pros.map((pro) => (
                        <li key={pro} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{localizeScoringNote(pro, localeKey)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {(outcome.data.score.cons.length > 0 ||
                  outcome.data.score.stars.adjustments.length > 0) && (
                  <div className="rounded-2xl border border-warn-line bg-warn-bg p-4">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-warn-ink">
                      {t('product.concerns')}
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-warn-ink">
                      {outcome.data.score.cons.map((con) => (
                        <li key={con}>• {localizeScoringNote(con, localeKey)}</li>
                      ))}
                      {outcome.data.score.stars.adjustments.map((adj) => (
                        <li key={`${adj.label}-${adj.reason}`} className="lc-tabular text-xs">
                          •{' '}
                          <span className="font-semibold">
                            {localizeScoringNote(adj.label, localeKey)}
                          </span>{' '}
                          ({adj.delta}★): {localizeScoringNote(adj.reason, localeKey)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Misleading claims */}
          {(outcome.data.claims.flags.length > 0 ||
            outcome.data.claims.passedChecks.length > 0) && (
            <section className="lc-card space-y-3 p-5">
              <h2 className="text-base font-semibold text-ink">{t('product.claimsTitle')}</h2>
              {outcome.data.claims.flags.length > 0 && (
                <div className="space-y-2.5">
                  {outcome.data.claims.flags.map((flag) => (
                    <article
                      key={`${flag.ruleId}-${flag.matchedClaim}`}
                      className="rounded-2xl border border-bad-line bg-bad-bg p-4 text-sm text-bad-ink"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold">
                          “{flag.matchedClaim}” — {flag.ruleName}
                        </p>
                        <span className="rounded-full bg-bad-solid px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-bad-solid-ink">
                          {localizeClaimVerdict(flag.verdict, localeKey)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed">{flag.message}</p>
                      <ul className="mt-2 list-disc pl-4 text-xs opacity-90">
                        {flag.evidence.map((ev) => (
                          <li key={ev}>{ev}</li>
                        ))}
                      </ul>
                      <p className="mt-1.5 text-[11px] font-medium opacity-75">{flag.regulation}</p>
                    </article>
                  ))}
                </div>
              )}

              {outcome.data.claims.passedChecks.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowPassedClaims((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-good-ink hover:underline"
                  >
                    {showPassedClaims ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {t('product.passedClaimsCount', {
                      count: outcome.data.claims.passedChecks.length,
                    })}
                  </button>
                  {showPassedClaims && (
                    <ul className="mt-2 space-y-1.5 text-xs text-good-ink">
                      {outcome.data.claims.passedChecks.map((chk) => (
                        <li
                          key={`${chk.ruleId}-${chk.matchedClaim}`}
                          className="rounded-xl border border-good-line bg-good-bg p-3"
                        >
                          <span className="font-semibold">“{chk.matchedClaim}”:</span> {chk.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Interactive ingredients list */}
          <section className="lc-card space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {t('product.ingredientsTitle', {
                    count:
                      ingredientAnalysis?.ingredients.length ??
                      outcome.data.ingredientSummary.totalIngredients,
                  })}
                </h2>
                <p className="text-xs text-ink-muted">{t('product.ingredientsOrderHint')}</p>
              </div>
              {outcome.data.product.ingredientsText && (
                <button
                  type="button"
                  onClick={() => setShowRawText((v) => !v)}
                  className="text-xs font-semibold text-accent-soft-ink hover:underline"
                >
                  {showRawText ? t('product.hideRawText') : t('product.viewRawText')}
                </button>
              )}
            </div>

            {(outcome.data.ingredientSummary.sugarWarnings.length > 0 ||
              outcome.data.ingredientSummary.fatWarnings.length > 0) && (
              <div className="space-y-1.5 rounded-2xl border border-warn-line bg-warn-bg p-3.5 text-xs text-warn-ink">
                {outcome.data.ingredientSummary.sugarWarnings.map((w) => (
                  <p key={w} className="font-medium">
                    • {localizeIngredientWarningBanner(w, localeKey)}
                  </p>
                ))}
                {outcome.data.ingredientSummary.fatWarnings.map((w) => (
                  <p key={w} className="font-medium">
                    • {localizeIngredientWarningBanner(w, localeKey)}
                  </p>
                ))}
              </div>
            )}

            {showRawText && outcome.data.product.ingredientsText && (
              <p className="lc-card-subtle p-3.5 text-xs leading-relaxed text-ink-secondary">
                {outcome.data.product.ingredientsText}
              </p>
            )}

            {ingredientAnalysis && ingredientAnalysis.ingredients.length > 0 ? (
              <div className="space-y-2">
                {ingredientAnalysis.ingredients.map((ing) => (
                  <IngredientChip
                    key={`${ing.rank}-${ing.raw}`}
                    ingredient={ing}
                    locale={localeKey}
                    onSelect={setSelectedItem}
                  />
                ))}
              </div>
            ) : outcome.data.product.ingredientsText ? (
              <p className="lc-card-subtle p-3.5 text-xs leading-relaxed text-ink-secondary">
                {outcome.data.product.ingredientsText}
              </p>
            ) : (
              <p className="text-xs text-ink-muted">{t('product.ingredientsMissing')}</p>
            )}
          </section>

          {/* Healthier alternatives */}
          <section className="lc-card space-y-3 p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
              <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
              {t('product.alternativesTitle')}
            </h2>

            {alternativesLoading ? (
              <div className="space-y-2">
                <div className="lc-skeleton h-14 rounded-2xl" />
                <div className="lc-skeleton h-14 rounded-2xl opacity-70" />
              </div>
            ) : alternatives && alternatives.alternatives.length > 0 ? (
              <ul className="space-y-2">
                {alternatives.alternatives.map((alt) => (
                  <li
                    key={alt.barcode}
                    className="lc-card-subtle flex items-center justify-between gap-3 p-3.5 transition hover:border-accent-line"
                  >
                    <Link to={`/product/${alt.barcode}`} className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{alt.name}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        {localizeAlternativeReason(alt.reason, localeKey)}
                      </p>
                    </Link>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="lc-tabular rounded-full border border-good-line bg-good-bg px-2.5 py-1 text-xs font-semibold text-good-ink">
                        {alt.stars}★ (+{alt.starDiff}★)
                      </span>
                      <Link
                        to={`/compare?left=${encodeURIComponent(outcome.data.product.barcode)}&right=${encodeURIComponent(alt.barcode)}`}
                        aria-label={`Compare with ${alt.name}`}
                        className="lc-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-full"
                      >
                        <ArrowRight className="h-4 w-4 text-accent" aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-muted">{t('product.alternativesEmpty')}</p>
            )}
          </section>

          {/* Actions & Attribution */}
          <footer className="lc-card-subtle space-y-3 p-4 text-xs text-ink-secondary">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="lc-btn-secondary inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold"
              >
                <Flag className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {t('product.reportErrorButton')}
              </button>
              <Link to="/about" className="font-semibold text-accent-soft-ink hover:underline">
                {t('about.sourcesHeading')}
              </Link>
            </div>

            <p className="flex items-center gap-1.5 font-medium text-ink">
              <Database className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              {outcome.data.attribution.credit}
            </p>
            {outcome.data.attribution.url && (
              <a
                href={outcome.data.attribution.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-accent-soft-ink underline underline-offset-2"
              >
                {t('product.sourceDetailsLink')}{' '}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
            <p className="flex items-start gap-1.5 text-[11px] text-ink-muted">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t('common.disclaimer')}
            </p>
          </footer>

          {selectedItem && (
            <Suspense fallback={null}>
              <IngredientDetailSheet item={selectedItem} onClose={() => setSelectedItem(null)} />
            </Suspense>
          )}
          {reportOpen && (
            <Suspense fallback={null}>
              <ReportErrorModal
                barcode={outcome.data.product.barcode}
                open={reportOpen}
                onClose={() => setReportOpen(false)}
              />
            </Suspense>
          )}
        </>
      )}
    </div>
  );
}
