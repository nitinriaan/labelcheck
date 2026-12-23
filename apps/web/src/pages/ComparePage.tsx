import { AlertCircle, ArrowLeftRight, CheckCircle2, GitCompare } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import type { ProductApiResponse } from '@truelabel/schemas';
import { normalizeBarcode, SAMPLE_INDIAN_BARCODES } from '../lib/barcode-utils.js';
import {
  fetchProductWithOfflineFallback,
  OfflineProductCache,
  type CachedProductEntry,
} from '../lib/offline-cache.js';

interface CompareSlotState {
  barcode: string;
  loading: boolean;
  error: string | null;
  data: ProductApiResponse | null;
}

function MetricRow({
  label,
  leftVal,
  rightVal,
  unit,
  prefer = 'lower',
}: {
  label: string;
  leftVal: number | undefined;
  rightVal: number | undefined;
  unit: string;
  prefer?: 'lower' | 'higher';
}) {
  const bothNums = typeof leftVal === 'number' && typeof rightVal === 'number';
  const leftBetter =
    bothNums &&
    leftVal !== rightVal &&
    (prefer === 'lower' ? leftVal < rightVal : leftVal > rightVal);
  const rightBetter =
    bothNums &&
    leftVal !== rightVal &&
    (prefer === 'lower' ? rightVal < leftVal : rightVal > leftVal);

  return (
    <tr className="border-t border-line text-xs">
      <th scope="row" className="py-3 pr-2 text-left font-medium text-ink-secondary">
        {label}
      </th>
      <td
        className={`lc-tabular px-2 py-3 text-center font-semibold ${
          leftBetter ? 'bg-good-bg text-good-ink' : 'text-ink'
        }`}
      >
        {typeof leftVal === 'number' ? `${leftVal}${unit ? ` ${unit}` : ''}` : '—'}
        {leftBetter && <span className="ml-1 text-[10px]">✓</span>}
      </td>
      <td
        className={`lc-tabular px-2 py-3 text-center font-semibold ${
          rightBetter ? 'bg-good-bg text-good-ink' : 'text-ink'
        }`}
      >
        {typeof rightVal === 'number' ? `${rightVal}${unit ? ` ${unit}` : ''}` : '—'}
        {rightBetter && <span className="ml-1 text-[10px]">✓</span>}
      </td>
    </tr>
  );
}

export function ComparePage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialLeft = searchParams.get('left') ?? '8901000000001';
  const initialRight = searchParams.get('right') ?? '8901000000002';

  const [leftInput, setLeftInput] = useState(initialLeft);
  const [rightInput, setRightInput] = useState(initialRight);
  const [leftSlot, setLeftSlot] = useState<CompareSlotState>({
    barcode: initialLeft,
    loading: false,
    error: null,
    data: null,
  });
  const [rightSlot, setRightSlot] = useState<CompareSlotState>({
    barcode: initialRight,
    loading: false,
    error: null,
    data: null,
  });
  const [historyItems, setHistoryItems] = useState<CachedProductEntry[]>([]);

  useEffect(() => {
    setHistoryItems(new OfflineProductCache().list());
  }, []);

  const loadSlot = async (
    rawBarcode: string,
    setter: (next: CompareSlotState) => void,
  ): Promise<void> => {
    const barcode = normalizeBarcode(rawBarcode);
    if (!barcode) {
      setter({
        barcode: rawBarcode,
        loading: false,
        error: 'Enter an 8-14 digit barcode.',
        data: null,
      });
      return;
    }
    setter({ barcode, loading: true, error: null, data: null });
    const res = await fetchProductWithOfflineFallback(barcode);
    if (res.status === 'ok') {
      setter({ barcode, loading: false, error: null, data: res.data });
    } else if (res.status === 'not_found') {
      setter({ barcode, loading: false, error: 'Not found in database.', data: null });
    } else if (res.status === 'offline_miss') {
      setter({ barcode, loading: false, error: 'Offline (not cached).', data: null });
    } else {
      setter({
        barcode,
        loading: false,
        error: res.status === 'error' ? res.message : 'Invalid barcode.',
        data: null,
      });
    }
  };

  useEffect(() => {
    void loadSlot(initialLeft, setLeftSlot);
    void loadSlot(initialRight, setRightSlot);
  }, [initialLeft, initialRight]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextParams = new URLSearchParams();
    nextParams.set('left', leftInput.trim());
    nextParams.set('right', rightInput.trim());
    setSearchParams(nextParams);
  };

  const quickOptions = [
    ...SAMPLE_INDIAN_BARCODES,
    ...historyItems
      .filter((h) => !SAMPLE_INDIAN_BARCODES.some((s) => s.barcode === h.barcode))
      .slice(0, 6)
      .map((h) => ({ barcode: h.barcode, label: h.data.product.name ?? h.barcode })),
  ];

  const leftData = leftSlot.data;
  const rightData = rightSlot.data;

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-[26px] font-semibold text-ink sm:text-[28px]">
          <GitCompare className="h-6 w-6 text-accent" aria-hidden="true" />
          {t('compare.title')}
        </h1>
        <p className="text-sm text-ink-secondary">{t('compare.subtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} className="lc-card space-y-3.5 p-4 sm:p-5">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="compare-left" className="block text-xs font-medium text-ink-secondary">
              {t('compare.leftBarcode')}
            </label>
            <input
              id="compare-left"
              type="text"
              inputMode="numeric"
              value={leftInput}
              onChange={(e) => setLeftInput(e.target.value)}
              className="lc-input lc-tabular mt-1.5 min-h-11 w-full rounded-xl px-3 text-sm font-medium"
            />
            <select
              aria-label="Choose quick Product A"
              value=""
              onChange={(e) => {
                if (e.target.value) setLeftInput(e.target.value);
              }}
              className="lc-input mt-2 min-h-10 w-full rounded-xl px-2.5 text-xs"
            >
              <option value="">Pick sample / history...</option>
              {quickOptions.map((opt) => (
                <option key={`L-${opt.barcode}`} value={opt.barcode}>
                  {opt.label} ({opt.barcode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="compare-right" className="block text-xs font-medium text-ink-secondary">
              {t('compare.rightBarcode')}
            </label>
            <input
              id="compare-right"
              type="text"
              inputMode="numeric"
              value={rightInput}
              onChange={(e) => setRightInput(e.target.value)}
              className="lc-input lc-tabular mt-1.5 min-h-11 w-full rounded-xl px-3 text-sm font-medium"
            />
            <select
              aria-label="Choose quick Product B"
              value=""
              onChange={(e) => {
                if (e.target.value) setRightInput(e.target.value);
              }}
              className="lc-input mt-2 min-h-10 w-full rounded-xl px-2.5 text-xs"
            >
              <option value="">Pick sample / history...</option>
              {quickOptions.map((opt) => (
                <option key={`R-${opt.barcode}`} value={opt.barcode}>
                  {opt.label} ({opt.barcode})
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="lc-btn-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold"
        >
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          {t('compare.compareButton')}
        </button>
      </form>

      {(leftSlot.error || rightSlot.error) && (
        <div
          role="alert"
          className="space-y-1 rounded-2xl border border-bad-line bg-bad-bg p-3.5 text-xs text-bad-ink"
        >
          {leftSlot.error && (
            <p className="flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" /> Product A (
              {leftSlot.barcode}): {leftSlot.error}
            </p>
          )}
          {rightSlot.error && (
            <p className="flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" /> Product B (
              {rightSlot.barcode}): {rightSlot.error}
            </p>
          )}
        </div>
      )}

      {(leftSlot.loading || rightSlot.loading) && (
        <div aria-busy="true" className="lc-card p-5">
          <div className="lc-skeleton h-40 rounded-2xl" />
        </div>
      )}

      {leftData && rightData && (
        <section
          aria-label="Product comparison table"
          className="lc-card overflow-x-auto p-4 sm:p-5"
        >
          <div className="mb-3 flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-good-ink">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />✓ indicates favourable value on
              that metric
            </span>
          </div>

          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-line-strong text-xs">
                <th scope="col" className="w-1/3 py-2.5 text-left font-medium text-ink-muted">
                  Metric
                </th>
                <th scope="col" className="w-1/3 px-2 py-2.5 text-center font-semibold text-ink">
                  {leftData.product.name ?? leftData.product.barcode}
                </th>
                <th scope="col" className="w-1/3 px-2 py-2.5 text-center font-semibold text-ink">
                  {rightData.product.name ?? rightData.product.barcode}
                </th>
              </tr>
            </thead>
            <tbody>
              <MetricRow
                label={t('compare.metrics.stars')}
                leftVal={leftData.score.stars.adjusted}
                rightVal={rightData.score.stars.adjusted}
                unit="★"
                prefer="higher"
              />
              <tr className="border-t border-line text-xs">
                <th scope="row" className="py-3 pr-2 text-left font-medium text-ink-secondary">
                  {t('compare.metrics.grade')}
                </th>
                <td className="lc-tabular px-2 py-3 text-center font-semibold text-ink">
                  {leftData.score.nutriScore.grade} ({leftData.score.nutriScore.points} pts)
                </td>
                <td className="lc-tabular px-2 py-3 text-center font-semibold text-ink">
                  {rightData.score.nutriScore.grade} ({rightData.score.nutriScore.points} pts)
                </td>
              </tr>
              <MetricRow
                label={t('compare.metrics.nova')}
                leftVal={leftData.score.nova.group}
                rightVal={rightData.score.nova.group}
                unit=""
                prefer="lower"
              />
              <MetricRow
                label={t('compare.metrics.energy')}
                leftVal={leftData.product.nutritionPer100g?.energyKcal}
                rightVal={rightData.product.nutritionPer100g?.energyKcal}
                unit="kcal"
                prefer="lower"
              />
              <MetricRow
                label={t('compare.metrics.fat')}
                leftVal={leftData.score.trafficLights.fat.value}
                rightVal={rightData.score.trafficLights.fat.value}
                unit="g"
                prefer="lower"
              />
              <MetricRow
                label={t('compare.metrics.satFat')}
                leftVal={leftData.score.trafficLights.saturatedFat.value}
                rightVal={rightData.score.trafficLights.saturatedFat.value}
                unit="g"
                prefer="lower"
              />
              <MetricRow
                label={t('compare.metrics.sugars')}
                leftVal={leftData.score.trafficLights.sugars.value}
                rightVal={rightData.score.trafficLights.sugars.value}
                unit="g"
                prefer="lower"
              />
              <MetricRow
                label={t('compare.metrics.salt')}
                leftVal={leftData.score.trafficLights.salt.value}
                rightVal={rightData.score.trafficLights.salt.value}
                unit="g"
                prefer="lower"
              />
              <MetricRow
                label={t('compare.metrics.fiber')}
                leftVal={leftData.product.nutritionPer100g?.fiberG}
                rightVal={rightData.product.nutritionPer100g?.fiberG}
                unit="g"
                prefer="higher"
              />
              <MetricRow
                label={t('compare.metrics.protein')}
                leftVal={leftData.product.nutritionPer100g?.proteinG}
                rightVal={rightData.product.nutritionPer100g?.proteinG}
                unit="g"
                prefer="higher"
              />
              <MetricRow
                label="Matched Additives"
                leftVal={leftData.ingredientSummary.matchedAdditives.length}
                rightVal={rightData.ingredientSummary.matchedAdditives.length}
                unit=""
                prefer="lower"
              />
              <MetricRow
                label="Claim Flags"
                leftVal={leftData.claims.flags.length}
                rightVal={rightData.claims.flags.length}
                unit=""
                prefer="lower"
              />
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
