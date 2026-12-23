import { Cloud, GitCompare, HardDrive, History, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { clearCloudHistory, fetchCloudHistory } from '../lib/account-sync.js';
import {
  getCurrentAuthSession,
  subscribeToAuthChanges,
  type AuthSessionUser,
} from '../lib/auth-client.js';
import { OfflineProductCache } from '../lib/offline-cache.js';

interface DisplayHistoryItem {
  key: string;
  barcode: string | null;
  productName: string | null;
  brand: string | null;
  stars: number | null;
  grade: string | null;
  timestamp: string;
  source: 'cloud' | 'device' | 'both';
}

export function HistoryPage() {
  const { t } = useTranslation();
  const [session, setSession] = useState<AuthSessionUser | null>(null);
  const [items, setItems] = useState<DisplayHistoryItem[]>([]);
  const [query, setQuery] = useState('');
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let active = true;

    const loadHistory = async (user: AuthSessionUser | null) => {
      const localEntries = new OfflineProductCache().list();
      const map = new Map<string, DisplayHistoryItem>();

      for (const entry of localEntries) {
        map.set(entry.barcode, {
          key: entry.barcode,
          barcode: entry.barcode,
          productName: entry.data.product.name ?? null,
          brand: entry.data.product.brand ?? null,
          stars: entry.data.score.stars.adjusted,
          grade: entry.data.score.nutriScore.grade,
          timestamp: entry.cachedAt,
          source: 'device',
        });
      }

      if (user?.accessToken) {
        setSyncing(true);
        const cloudEntries = await fetchCloudHistory(user.accessToken);
        if (!active) return;
        setSyncing(false);

        if (cloudEntries) {
          for (const row of cloudEntries) {
            const key = row.barcode ?? row.id;
            const existing = map.get(key);
            if (existing) {
              existing.source = 'both';
              if (new Date(row.scannedAt).getTime() > new Date(existing.timestamp).getTime()) {
                existing.timestamp = row.scannedAt;
              }
            } else {
              map.set(key, {
                key,
                barcode: row.barcode,
                productName: row.productName,
                brand: row.brand,
                stars: row.stars,
                grade: row.grade,
                timestamp: row.scannedAt,
                source: 'cloud',
              });
            }
          }
        }
      }

      if (!active) return;
      const merged = Array.from(map.values()).sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      );
      setItems(merged);
    };

    void getCurrentAuthSession().then((user) => {
      if (!active) return;
      setSession(user);
      void loadHistory(user);
    });

    const unsub = subscribeToAuthChanges((user) => {
      if (!active) return;
      setSession(user);
      void loadHistory(user);
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const hay =
        `${item.productName ?? ''} ${item.brand ?? ''} ${item.barcode ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, query]);

  const handleClear = async () => {
    new OfflineProductCache().clear();
    if (session?.accessToken) {
      await clearCloudHistory(session.accessToken);
    }
    setItems([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-[26px] font-semibold text-ink sm:text-[28px]">
            <History className="h-6 w-6 text-accent" aria-hidden="true" />
            {t('history.title')}
          </h1>
          <p className="text-sm text-ink-secondary">
            {session
              ? t('history.subtitleSynced', { email: session.email ?? 'signed in' })
              : t('history.subtitleLocal')}
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={() => void handleClear()}
            className="lc-btn-secondary inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {session ? t('history.clearHistory') : t('history.clearCache')}
          </button>
        )}
      </div>

      {syncing && (
        <p className="text-xs font-medium text-accent-soft-ink" role="status">
          {t('history.syncing')}
        </p>
      )}

      {items.length > 0 && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('history.filterPlaceholder')}
            aria-label={t('history.filterPlaceholder')}
            className="lc-input min-h-12 w-full rounded-full pr-4 pl-10 text-sm"
          />
        </div>
      )}

      {items.length === 0 ? (
        <div className="lc-card p-8 text-center text-sm text-ink-secondary">
          <p>{t('history.empty')}</p>
          <Link
            to="/"
            className="lc-btn-primary mt-4 inline-flex min-h-11 items-center rounded-full px-5 font-semibold"
          >
            {t('history.scanFirst')}
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <p className="lc-card p-5 text-center text-xs text-ink-muted">
          {t('history.noMatch', { query })}
        </p>
      ) : (
        <ul className="lc-card divide-y divide-line overflow-hidden p-1.5">
          {filtered.map((entry) => {
            const productUrl = entry.barcode ? `/product/${entry.barcode}` : '/scan-label';
            return (
              <li
                key={entry.key}
                className="flex items-center justify-between gap-2 rounded-2xl p-3 transition hover:bg-surface-subtle"
              >
                <Link to={productUrl} className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">
                    {entry.productName ??
                      (entry.barcode
                        ? t('scan.barcodeFallbackName', { barcode: entry.barcode })
                        : 'Scanned label')}
                  </p>
                  <p className="lc-tabular mt-0.5 flex flex-wrap items-center gap-1.5 truncate text-xs text-ink-muted">
                    <span>{entry.brand ?? t('common.unknownBrand')}</span>
                    {entry.barcode && <span>· {entry.barcode}</span>}
                    <span>· {new Date(entry.timestamp).toLocaleDateString()}</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-subtle px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
                      {entry.source === 'device' ? (
                        <>
                          <HardDrive className="h-3 w-3" aria-hidden="true" />
                          {t('history.badgeDevice')}
                        </>
                      ) : (
                        <>
                          <Cloud className="h-3 w-3 text-accent" aria-hidden="true" />
                          {entry.source === 'both'
                            ? t('history.badgeSynced')
                            : t('history.badgeCloud')}
                        </>
                      )}
                    </span>
                  </p>
                </Link>
                <div className="flex shrink-0 items-center gap-2">
                  {entry.stars !== null && entry.grade && (
                    <span className="lc-tabular rounded-full border border-accent-line bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-soft-ink">
                      {entry.stars}★ ({entry.grade})
                    </span>
                  )}
                  {entry.barcode && (
                    <Link
                      to={`/compare?left=${encodeURIComponent(entry.barcode)}`}
                      aria-label={`Compare ${entry.productName ?? entry.barcode}`}
                      className="lc-btn-secondary inline-flex h-10 w-10 items-center justify-center rounded-full"
                    >
                      <GitCompare className="h-4 w-4 text-accent" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
