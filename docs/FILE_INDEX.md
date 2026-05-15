# Fichiers créés / modifiés — V1

> Repo `haark-signals`, créé from scratch. Tous les fichiers ci-dessous sont **nouveaux**.

## Racine

- `README.md` — présentation, périmètre V1, démarrage rapide
- `.gitignore`
- `.env.example` — toutes les variables (Supabase, OAuth, extension)
- `package.json` — workspaces + scripts dev/build/supabase

## Documentation

- `docs/HUBSPOT_OAUTH.md` — création de l'app HubSpot + scopes
- `docs/LOCAL_SETUP.md` — lancement local (Supabase + extension)
- `docs/LOAD_EXTENSION.md` — chargement de l'extension dans Chrome
- `docs/FILE_INDEX.md` — ce fichier

## Supabase

### Migrations

- `supabase/migrations/20260101000000_initial_schema.sql`
  - tables `signals_profiles`, `signals_crm_integrations`, `signals_usage_events`, `signals_revealed_signals`
  - RLS sur toutes les tables (select-own uniquement ; les writes passent par les Edge Functions en service-role)
  - trigger d'auto-création du profil après inscription
  - trigger `updated_at`
  - index uniques pour la quota idempotente

### Config

- `supabase/config.toml`
- `supabase/functions/deno.json`

### Shared

- `supabase/functions/_shared/auth.ts` — vérifie le JWT Supabase de l'appelant
- `supabase/functions/_shared/cors.ts` — origines autorisées (extension Chrome, CRMs, localhost)
- `supabase/functions/_shared/crypto.ts` — AES-GCM + HMAC pour tokens et state OAuth
- `supabase/functions/_shared/errors.ts` — erreurs HTTP typées
- `supabase/functions/_shared/month-key.ts` — bucket `YYYY-MM` UTC
- `supabase/functions/_shared/supabase-admin.ts` — client service-role
- `supabase/functions/_shared/providers/index.ts` — registre des providers
- `supabase/functions/_shared/providers/types.ts` — contrat `CrmProviderAdapter`
- `supabase/functions/_shared/providers/hubspot.ts` — **implémenté**
- `supabase/functions/_shared/providers/salesforce.ts` — préparé, non implémenté
- `supabase/functions/_shared/providers/pipedrive.ts` — préparé, non implémenté
- `supabase/functions/_shared/signals/types.ts`
- `supabase/functions/_shared/signals/rules.ts` — 7 règles V1, provider-agnostic
- `supabase/functions/_shared/signals/detect.ts` — orchestrateur

### Edge Functions

- `supabase/functions/crm-connect/index.ts`
- `supabase/functions/crm-callback/index.ts`
- `supabase/functions/detect-signals/index.ts`
- `supabase/functions/me/index.ts`
- `supabase/functions/disconnect-crm/index.ts`

## Extension (Plasmo)

- `extension/package.json` — incluant le `manifest` MV3 (permissions, host_permissions)
- `extension/tsconfig.json`
- `extension/tailwind.config.js`
- `extension/postcss.config.js`
- `extension/.env.example`

### Source

- `extension/src/popup.tsx`
- `extension/src/contents/hubspot-sidebar.tsx` — content script HubSpot
- `extension/src/contents/salesforce-sidebar.tsx` — préparé
- `extension/src/contents/pipedrive-sidebar.tsx` — préparé
- `extension/src/components/HaarkSidebar.tsx`
- `extension/src/components/SignalCard.tsx`
- `extension/src/components/QuotaCard.tsx`
- `extension/src/components/ConnectCrmCard.tsx`
- `extension/src/components/LoadingState.tsx`
- `extension/src/components/ErrorState.tsx`
- `extension/src/components/EmptyState.tsx`
- `extension/src/lib/supabase.ts`
- `extension/src/lib/api.ts`
- `extension/src/lib/storage.ts`
- `extension/src/lib/crm-url.ts`
- `extension/src/lib/types.ts`
- `extension/src/styles/globals.css`
