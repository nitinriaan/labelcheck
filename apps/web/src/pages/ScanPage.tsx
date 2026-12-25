import { ArrowRight, Barcode, History, Search, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import type { ProductSearchResponse } from '@truelabel/schemas';
import { BarcodeScannerView } from '../components/BarcodeScannerView.js';
import { InstallBanner } from '../components/InstallBanner.js';
import { GradePill } from '../components/ScoreBadges.js';
import { searchProducts } from '../lib/api-client.js';
import {
  normalizeBarcode,
  readRecentScanSummaries,
  SAMPLE_INDIAN_BARCODES,
  type RecentScanSummary,
} from '../lib/barcode-utils.js';

export function ScanPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [manualInput, setManualInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [recentScans, setRecentScans] = useState<RecentScanSummary[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [searchResponse, setSearchResponse] = useState<ProductSearchResponse | null>(null);

  useEffect(() => {
    setRecentScans(readRecentScanSummaries(4));
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchState('idle');
      setSearchResponse(null);
      return;
    }

    let active = true;
    setSearchState('loading');
    const timer = window.setTimeout(() => {
      void searchProducts(trimmed, 6).then((res) => {
        if (!active) return;
        setSearchResponse(res);
        setSearchState('done');
      });
    }, 280);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleDetected = useCallback(
    (barcode: string) => {
      void navigate(`/product/${encodeURIComponent(barcode)}`);
    },
    [navigate],
  );

  const handleManualSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeBarcode(manualInput);
    if (!normalized) {
      setValidationError(t('scan.invalidBarcode'));
      return;
    }
    setValidationError(null);
    void navigate(`/product/${encodeURIComponent(normalized)}`);
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5 px-0.5">
        <h1 className="text-[28px] font-semibold leading-tight text-ink sm:text-[32px]">
          {t('scan.title')}
        </h1>
        <p className="text-sm leading-relaxed text-ink-secondary">{t('scan.subtitle')}</p>
      </div>

      <BarcodeScannerView onBarcodeDetected={handleDetected} />

      <InstallBanner />

      {/* Search by product name / brand */}
      <section aria-label={t('scan.searchLabel')} className="lc-card p-4 sm:p-5">
        <label
          htmlFor="product-search-input"
          className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted"
        >
          <Search className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          {t('scan.searchLabel')}
        </label>
        <div className="relative">
          <input
            id="product-search-input"
            type="search"
            autoComplete="off"
            placeholder={t('scan.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="lc-input min-h-12 w-full rounded-full pl-4 pr-10 text-sm font-medium"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t('common.clear')}
              className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-hover hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {searchState === 'loading' && (
          <p role="status" className="mt-3 text-xs font-medium text-ink-muted">
            {t('scan.searching')}
          </p>
        )}

        {searchState === 'done' && (
          <div className="mt-3">
            {searchResponse && searchResponse.results.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  {searchResponse.source === 'mixed'
                    ? t('scan.searchSourceMixed')
                    : searchResponse.source === 'openfoodfacts'
                      ? t('scan.searchSourceOff')
                      : t('scan.searchSourceLocal')}
                </p>
                <ul className="divide-y divide-line">
                  {searchResponse.results.map((item) => (
                    <li key={item.barcode}>
                      <Link
                        to={`/product/${encodeURIComponent(item.barcode)}`}
                        className="-mx-2 flex min-h-13 items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-sm transition hover:bg-surface-subtle"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">{item.name}</p>
                          <p className="lc-tabular truncate text-xs text-ink-muted">
                            {item.brand ?? t('common.unknownBrand')} · {item.barcode}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <GradePill grade={item.grade} />
                          <span className="lc-tabular rounded-full border border-line bg-surface-subtle px-2 py-0.5 text-xs font-semibold text-ink">
                            {item.stars !== null ? `${item.stars}★` : '—'}
                          </span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p role="status" className="text-xs font-medium text-ink-muted">
                {t('scan.searchNoResults', { query: searchQuery.trim() })}
              </p>
            )}
          </div>
        )}
      </section>

      <section aria-label="Manual barcode entry" className="lc-card p-4 sm:p-5">
        <form onSubmit={handleManualSubmit} noValidate className="space-y-3">
          <label
            htmlFor="manual-barcode-input"
            className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted"
          >
            <Barcode className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            {t('scan.manualLabel')}
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="manual-barcode-input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder={t('scan.manualPlaceholder')}
              value={manualInput}
              onChange={(e) => {
                setManualInput(e.target.value);
                if (validationError) setValidationError(null);
              }}
              aria-invalid={Boolean(validationError)}
              aria-describedby={validationError ? 'manual-barcode-error' : undefined}
              className="lc-input lc-tabular min-h-12 flex-1 rounded-full px-4 text-[15px] font-medium tracking-wider placeholder:tracking-normal"
            />
            <button
              type="submit"
              className="lc-btn-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold"
            >
              <span>{t('scan.checkProduct')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            {validationError ? (
              <p
                id="manual-barcode-error"
                role="alert"
                className="text-xs font-medium text-bad-ink"
              >
                {validationError}
              </p>
            ) : (
              <span />
            )}
            <Link
              to="/scan-label"
              className="text-xs font-semibold text-accent-soft-ink underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
            >
              {t('scan.photoFallbackLink')}
            </Link>
          </div>
        </form>

        <div className="mt-4 border-t border-line pt-3.5">
          <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            {t('scan.trySamples')}
          </p>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_INDIAN_BARCODES.map((sample) => (
              <button
                key={sample.barcode}
                type="button"
                onClick={() => void navigate(`/product/${sample.barcode}`)}
                className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface-subtle px-3.5 py-1 text-xs font-medium text-ink-secondary transition hover:border-accent-line hover:bg-accent-soft hover:text-accent-soft-ink active:scale-[0.97]"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {recentScans.length > 0 && (
        <section aria-label="Recent offline cached scans" className="lc-card p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <History className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              {t('scan.recentTitle')}
            </h2>
            <Link
              to="/history"
              className="text-xs font-semibold text-accent-soft-ink hover:underline"
            >
              {t('scan.viewAll')}
            </Link>
          </div>
          <ul className="divide-y divide-line">
            {recentScans.map((item) => (
              <li key={item.barcode}>
                <Link
                  to={`/product/${item.barcode}`}
                  className="-mx-2 flex min-h-13 items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-sm transition hover:bg-surface-subtle"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">
                      {item.name ?? t('scan.barcodeFallbackName', { barcode: item.barcode })}
                    </p>
                    <p className="lc-tabular truncate text-xs text-ink-muted">
                      {item.brand ?? t('common.unknownBrand')} · {item.barcode}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <GradePill grade={item.grade} />
                    <span className="lc-tabular rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-xs font-semibold text-ink">
                      {item.stars ?? '—'}★
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
