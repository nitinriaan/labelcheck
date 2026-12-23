import { CheckCircle2, Flag, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReportCorrectionRequest } from '@truelabel/schemas';
import { submitCorrectionReport } from '../lib/api-client.js';

const REPORT_FIELD_KEYS: ReportCorrectionRequest['field'][] = [
  'nutrition_per_100g',
  'ingredients_text',
  'serving_size_g',
  'claims_on_pack',
  'name',
  'brand',
  'category',
  'other',
];

export function ReportErrorModal({
  barcode,
  open,
  onClose,
}: {
  barcode: string;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [field, setField] = useState<ReportCorrectionRequest['field']>('nutrition_per_100g');
  const [suggestedValue, setSuggestedValue] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!suggestedValue.trim()) {
      setError(t('report.emptyValueError'));
      return;
    }
    setSubmitting(true);
    setError(null);

    const outcome = await submitCorrectionReport({
      barcode,
      field,
      suggestedValue: suggestedValue.trim(),
      note: note.trim() || undefined,
    });
    setSubmitting(false);

    if (outcome.ok) {
      setSuccessId(outcome.data.id);
      setSuggestedValue('');
      setNote('');
    } else {
      setError(outcome.message);
    }
  };

  return (
    <div
      className="lc-backdrop-enter fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      style={{ backgroundColor: 'var(--scrim)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
        onClick={(e) => e.stopPropagation()}
        style={{ boxShadow: 'var(--shadow-sheet)' }}
        className="lc-sheet-enter w-full max-w-md rounded-t-[1.75rem] border border-line bg-surface p-5 text-ink sm:rounded-[1.75rem]"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-surface-sunken sm:hidden" />

        <div className="flex items-center justify-between border-b border-line pb-3">
          <h2
            id="report-modal-title"
            className="flex items-center gap-2 text-base font-semibold text-ink"
          >
            <Flag className="h-4 w-4 text-accent" aria-hidden="true" />
            {t('report.title')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-subtle text-ink-secondary transition hover:bg-surface-hover hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {successId ? (
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-start gap-2.5 rounded-2xl border border-good-line bg-good-bg p-3.5 text-good-ink">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">{t('report.submittedTitle')}</p>
                <p className="mt-0.5 text-xs opacity-85">
                  {t('report.submittedBody', { id: successId })}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSuccessId(null);
                onClose();
              }}
              className="lc-btn-primary min-h-11 w-full rounded-full text-sm font-semibold"
            >
              {t('common.done')}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5 text-sm">
            <div>
              <label
                htmlFor="report-field"
                className="block text-xs font-medium text-ink-secondary"
              >
                {t('report.fieldLabel')}
              </label>
              <select
                id="report-field"
                value={field}
                onChange={(e) => setField(e.target.value as ReportCorrectionRequest['field'])}
                className="lc-input mt-1 min-h-11 w-full rounded-xl px-3 text-sm"
              >
                {REPORT_FIELD_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {t(`report.fields.${key}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-suggested"
                className="block text-xs font-medium text-ink-secondary"
              >
                {t('report.valueLabel')}
              </label>
              <textarea
                id="report-suggested"
                rows={3}
                value={suggestedValue}
                onChange={(e) => setSuggestedValue(e.target.value)}
                placeholder="e.g. Sugars per 100g: 18.5 g (label photo batch 2026)"
                className="lc-input mt-1 w-full rounded-xl p-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="report-note" className="block text-xs font-medium text-ink-secondary">
                {t('report.noteLabel')}
              </label>
              <input
                id="report-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Batch / pack size context"
                className="lc-input mt-1 min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-bad-ink">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="lc-btn-primary min-h-11 w-full rounded-full text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? t('report.submitting') : t('report.submit')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
