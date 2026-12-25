# Adding Regional Indian Languages (`@truelabel/i18n`)

LabelCheck ships with **English (`en`)** and **Hindi (`hi`, 100% Devanagari parity across UI, `115` additives, and `154` ingredients)**.

Planned regional codes are already declared in `PLANNED_LOCALES`:

- `mr` — Marathi (मराठी, reuses Devanagari script — zero extra font download)
- `ta` — Tamil (தமிழ்)
- `te` — Telugu (తెలుగు)
- `bn` — Bengali (বাংলা)
- `kn` — Kannada (ಕನ್ನಡ)
- `gu` — Gujarati (ગુજરાતી)

We intentionally avoid shipping unreviewed machine-translated health/allergy warnings without native-speaker QA.

## How to Enable a New Language (3 Steps)

1. Copy `src/locales/en/common.json` to `src/locales/<code>/common.json` and translate every leaf value while keeping all `{{placeholder}}` names unchanged.
2. Register `<code>` in `SUPPORTED_LOCALES`, `LOCALE_METADATA`, `resources`, `normalizeSupportedLocale`, and `loadLocaleBundle` in both `src/index.ts` and `src/lite.ts`.
3. Run `pnpm --filter @truelabel/i18n test` — CI automatically enforces 100% leaf-key and interpolation parity against English.
