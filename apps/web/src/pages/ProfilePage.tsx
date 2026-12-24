import type { ChildAgeBand } from '@truelabel/schemas';
import {
  AlertTriangle,
  Check,
  Cloud,
  Download,
  HeartPulse,
  LogIn,
  LogOut,
  Mail,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  deleteFullUserAccount,
  exportUserAccountData,
  saveCloudProfile,
  syncLocalAndCloudProfileOnLogin,
  triggerJsonDownload,
} from '../lib/account-sync.js';
import {
  getCurrentAuthSession,
  isSupabaseAuthConfigured,
  signInWithGoogle,
  signInWithMagicLink,
  signOutAuth,
  subscribeToAuthChanges,
  type AuthSessionUser,
} from '../lib/auth-client.js';
import {
  CONDITION_METADATA,
  createEmptyProfile,
  loadUserProfile,
  PRESET_ALLERGENS,
  saveUserProfile,
  type HealthConditionKey,
  type UserHealthProfile,
} from '../lib/profile-store.js';

const CHILD_AGE_BANDS: Array<{ value: ChildAgeBand; label: string }> = [
  { value: 'toddler', label: 'Toddler (< 4 yrs)' },
  { value: 'child', label: 'Child (4–12 yrs)' },
  { value: 'teen', label: 'Teen (13+ yrs)' },
];

export function ProfilePage() {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<UserHealthProfile>(() => loadUserProfile());
  const [customAllergy, setCustomAllergy] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [session, setSession] = useState<AuthSessionUser | null>(null);
  const [magicEmail, setMagicEmail] = useState('');
  const [authFeedback, setAuthFeedback] = useState<{
    kind: 'info' | 'error';
    message: string;
  } | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);

  const supabaseEnabled = isSupabaseAuthConfigured();
  const googleAuthEnabled = import.meta.env.VITE_ENABLE_GOOGLE_AUTH === 'true';

  useEffect(() => {
    let active = true;
    const handleSession = async (user: AuthSessionUser | null) => {
      if (!active) return;
      setSession(user);
      if (user?.accessToken) {
        const synced = await syncLocalAndCloudProfileOnLogin(user.accessToken);
        if (active) setProfile(synced);
      }
    };

    void getCurrentAuthSession().then(handleSession);
    const unsub = subscribeToAuthChanges((user) => {
      void handleSession(user);
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const showSavedToast = (message: string) => {
    setSavedNotice(message);
    window.setTimeout(() => setSavedNotice(null), 2200);
  };

  const persist = (next: UserHealthProfile) => {
    setProfile(next);
    saveUserProfile(next);

    if (session?.accessToken) {
      void saveCloudProfile(session.accessToken, next).then((ok) => {
        showSavedToast(
          next.localOnly
            ? t('profile.savedLocalCleared')
            : ok
              ? t('profile.savedSynced')
              : t('profile.savedSyncPending'),
        );
      });
    } else {
      showSavedToast(t('profile.savedLocal'));
    }
  };

  const toggleCondition = (key: HealthConditionKey) => {
    persist({
      ...profile,
      conditions: {
        ...profile.conditions,
        [key]: !profile.conditions[key],
      },
    });
  };

  const setChildAgeBand = (band: ChildAgeBand) => {
    persist({
      ...profile,
      childAgeBand: band,
    });
  };

  const toggleLocalOnly = () => {
    persist({
      ...profile,
      localOnly: !profile.localOnly,
    });
  };

  const toggleAllergy = (id: string) => {
    const normalized = id.trim().toLowerCase();
    const exists = profile.allergies.includes(normalized);
    persist({
      ...profile,
      allergies: exists
        ? profile.allergies.filter((a) => a !== normalized)
        : [...profile.allergies, normalized],
    });
  };

  const handleAddCustomAllergy = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = customAllergy.trim().toLowerCase();
    if (!cleaned) return;
    if (!profile.allergies.includes(cleaned)) {
      persist({
        ...profile,
        allergies: [...profile.allergies, cleaned],
      });
    }
    setCustomAllergy('');
  };

  const handleReset = () => {
    persist(createEmptyProfile());
  };

  const handleMagicLinkSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthBusy(true);
    setAuthFeedback(null);
    const result = await signInWithMagicLink(magicEmail);
    setAuthBusy(false);
    if (result.ok) {
      setAuthFeedback({
        kind: 'info',
        message: t('profile.magicLinkSent'),
      });
      setMagicEmail('');
    } else {
      setAuthFeedback({ kind: 'error', message: result.message });
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthFeedback(null);
    const result = await signInWithGoogle();
    setAuthBusy(false);
    if (!result.ok) {
      setAuthFeedback({ kind: 'error', message: result.message });
    }
  };

  const handleSignOut = async () => {
    await signOutAuth();
    setSession(null);
    setAuthFeedback({
      kind: 'info',
      message: t('profile.signedOutNotice'),
    });
  };

  const handleExportData = async () => {
    const payload = await exportUserAccountData(session?.accessToken);
    triggerJsonDownload('labelcheck-data-export.json', payload);
    setExportNotice(t('profile.exportDone', { count: payload.scanHistory.length }));
  };

  const handleConfirmDelete = async () => {
    setDeleteBusy(true);
    setDeleteNotice(null);
    const result = await deleteFullUserAccount(session?.accessToken);
    setDeleteBusy(false);

    if (!result.ok) {
      setDeleteNotice(result.message ?? 'Could not complete deletion.');
      return;
    }

    setProfile(createEmptyProfile());
    setSession(null);
    setConfirmDeleteOpen(false);
    setDeleteNotice(
      result.mode === 'authenticated'
        ? t('profile.deletedAccountDone')
        : t('profile.deletedLocalDone'),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <h1 className="flex items-start gap-2 text-[26px] font-semibold leading-tight text-ink sm:text-[28px]">
            <HeartPulse className="mt-1 h-6 w-6 shrink-0 text-accent" aria-hidden="true" />
            <span>{t('profile.title')}</span>
          </h1>
          <p className="text-sm text-ink-secondary">{t('profile.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="lc-btn-secondary inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {t('common.reset')}
        </button>
      </div>

      {/* Account & Privacy Mode */}
      <section aria-label="Account and sync settings" className="lc-card space-y-3 p-4 sm:p-5">
        {session ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent-soft-ink">
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {t('profile.signedInAs', {
                      provider: session.provider === 'google' ? 'Google' : 'Magic Link',
                    })}
                  </p>
                  <p className="text-xs text-ink-muted">{session.email ?? session.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="lc-btn-secondary inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {t('profile.signOut')}
              </button>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-accent-line bg-accent-soft p-3.5 text-xs text-accent-soft-ink">
              <input
                type="checkbox"
                checked={Boolean(profile.localOnly)}
                onChange={toggleLocalOnly}
                className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
              />
              <div>
                <p className="font-semibold">{t('profile.localOnlyTitle')}</p>
                <p className="mt-0.5 opacity-85">{t('profile.localOnlyBody')}</p>
              </div>
            </label>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start gap-2.5 rounded-2xl border border-accent-line bg-accent-soft p-3.5 text-xs text-accent-soft-ink">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">{t('profile.guestTitle')}</p>
                <p className="mt-0.5 opacity-85">{t('profile.guestSubtitle')}</p>
              </div>
            </div>

            <div className="lc-card-subtle space-y-3 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Cloud className="h-4 w-4 text-accent" aria-hidden="true" />
                {t('profile.cloudSignInHeading')}
              </p>

              <form
                onSubmit={(e) => void handleMagicLinkSubmit(e)}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
              >
                <input
                  type="email"
                  value={magicEmail}
                  onChange={(e) => setMagicEmail(e.target.value)}
                  placeholder={t('profile.emailPlaceholder')}
                  aria-label="Email for magic link sign-in"
                  className="lc-input min-h-11 w-full min-w-0 flex-1 rounded-full px-4 text-sm"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="lc-btn-primary inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-semibold disabled:opacity-60 sm:w-auto sm:text-xs"
                >
                  <Mail className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  <span>{t('profile.magicLinkButton')}</span>
                </button>
              </form>

              {(googleAuthEnabled || !supabaseEnabled) && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {googleAuthEnabled ? (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleGoogleSignIn()}
                      className="lc-btn-secondary inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold disabled:opacity-60"
                    >
                      <LogIn className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      {t('profile.googleButton')}
                    </button>
                  ) : (
                    <span />
                  )}
                  {!supabaseEnabled && (
                    <span className="text-[11px] text-ink-muted">{t('profile.authEnvHint')}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {authFeedback && (
          <p
            role="status"
            className={`rounded-xl border px-3 py-2 text-xs font-medium ${
              authFeedback.kind === 'error'
                ? 'border-warn-line bg-warn-bg text-warn-ink'
                : 'border-good-line bg-good-bg text-good-ink'
            }`}
          >
            {authFeedback.message}
          </p>
        )}
      </section>

      {savedNotice && (
        <p
          role="status"
          className="inline-flex items-center gap-1.5 rounded-full border border-good-line bg-good-bg px-3.5 py-1.5 text-xs font-semibold text-good-ink"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          {savedNotice}
        </p>
      )}

      <section className="lc-card space-y-3 p-4 sm:p-5">
        <h2 className="text-base font-semibold text-ink">{t('profile.goalsHeading')}</h2>
        <div className="space-y-2">
          {CONDITION_METADATA.map((item) => {
            const active = profile.conditions[item.key];
            return (
              <div key={item.key} className="space-y-2">
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${
                    active
                      ? 'border-accent-line bg-accent-soft'
                      : 'border-line bg-surface hover:bg-surface-subtle'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => toggleCondition(item.key)}
                    className="mt-0.5 h-5 w-5 accent-[var(--accent)]"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {t(`profile.conditions.${item.key}.label`)}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {t(`profile.conditions.${item.key}.description`)}
                    </p>
                  </div>
                </label>

                {item.key === 'children' && active && (
                  <div className="lc-card-subtle ml-4 flex flex-wrap items-center gap-2 px-3.5 py-2.5">
                    <span className="text-xs font-medium text-ink-secondary">
                      {t('profile.childAgeGroupLabel')}
                    </span>
                    {CHILD_AGE_BANDS.map((band) => {
                      const selected = profile.childAgeBand === band.value;
                      return (
                        <button
                          key={band.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setChildAgeBand(band.value)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                            selected
                              ? 'border-accent bg-accent text-accent-ink'
                              : 'border-line-strong bg-surface text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {t(`profile.childAge.${band.value}`)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="lc-card space-y-3 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-semibold text-ink">{t('profile.allergiesHeading')}</h2>
          <p className="text-xs text-ink-muted">{t('profile.allergiesHint')}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESET_ALLERGENS.map((allergen) => {
            const selected = profile.allergies.includes(allergen.id);
            return (
              <button
                key={allergen.id}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleAllergy(allergen.id)}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition active:scale-[0.97] ${
                  selected
                    ? 'border-accent bg-accent text-accent-ink'
                    : 'border-line bg-surface-subtle text-ink-secondary hover:border-line-strong hover:text-ink'
                }`}
              >
                {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                {t(`profile.allergens.${allergen.id}`)}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleAddCustomAllergy} className="flex gap-2 pt-1">
          <input
            type="text"
            value={customAllergy}
            onChange={(e) => setCustomAllergy(e.target.value)}
            placeholder={t('profile.customAllergyPlaceholder')}
            aria-label={t('profile.customAllergyPlaceholder')}
            className="lc-input min-h-11 min-w-0 flex-1 rounded-full px-4 text-sm"
          />
          <button
            type="submit"
            className="lc-btn-primary inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-4 text-xs font-semibold"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('common.add')}</span>
          </button>
        </form>

        {profile.allergies.some((a) => !PRESET_ALLERGENS.some((p) => p.id === a)) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {profile.allergies
              .filter((a) => !PRESET_ALLERGENS.some((p) => p.id === a))
              .map((custom) => (
                <span
                  key={custom}
                  className="inline-flex items-center gap-1 rounded-full border border-info-line bg-info-bg px-3 py-1 text-xs font-semibold text-info-ink"
                >
                  {custom}
                  <button
                    type="button"
                    aria-label={`Remove allergen ${custom}`}
                    onClick={() => toggleAllergy(custom)}
                    className="rounded-full p-0.5 hover:bg-surface/60"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
          </div>
        )}
      </section>

      {/* Data Export & Full Account Deletion */}
      <section aria-label={t('profile.dataRightsHeading')} className="lc-card space-y-3 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-semibold text-ink">{t('profile.dataRightsHeading')}</h2>
          <p className="text-xs text-ink-muted">{t('profile.dataRightsBody')}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleExportData()}
            className="lc-btn-secondary inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
          >
            <Download className="h-4 w-4 text-accent" aria-hidden="true" />
            {t('profile.exportButton')}
          </button>

          <button
            type="button"
            onClick={() => setConfirmDeleteOpen((v) => !v)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-bad-line bg-bad-bg px-4 text-xs font-semibold text-bad-ink transition hover:opacity-90"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {session ? t('profile.deleteAccountButton') : t('profile.deleteLocalButton')}
          </button>
        </div>

        {exportNotice && (
          <p role="status" className="text-xs font-medium text-good-ink">
            {exportNotice}
          </p>
        )}

        {confirmDeleteOpen && (
          <div className="space-y-2.5 rounded-2xl border border-bad-line bg-bad-bg p-4 text-xs text-bad-ink">
            <p className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {session
                  ? t('profile.confirmDeleteWarningAccount')
                  : t('profile.confirmDeleteWarningLocal')}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex min-h-10 items-center rounded-full bg-bad-solid px-4 text-xs font-semibold text-bad-solid-ink transition hover:opacity-90 disabled:opacity-60"
              >
                {deleteBusy ? t('profile.deleting') : t('profile.confirmDeleteButton')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="lc-btn-secondary inline-flex min-h-10 items-center rounded-full px-4 text-xs font-semibold"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}

        {deleteNotice && (
          <p role="status" className="text-xs font-semibold text-ink">
            {deleteNotice}
          </p>
        )}
      </section>
    </div>
  );
}
