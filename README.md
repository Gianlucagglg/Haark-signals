# Haark Signals

Extension Chrome freemium qui détecte des **signaux actionnables** au-dessus des CRM existants (HubSpot, Salesforce, Pipedrive).

> Haark Signals n'est **pas un CRM**. C'est une couche intelligente qui se branche sur votre CRM en **lecture seule** et fait apparaître ce que l'équipe commerciale risque de laisser passer (deals bloqués, comptes sans owner, renouvellements à risque…).

## Architecture

```
haark-signals/
├── extension/                  # Plasmo + React + TS + Tailwind (Manifest V3)
│   ├── src/
│   │   ├── popup.tsx
│   │   ├── contents/
│   │   │   ├── hubspot-sidebar.tsx
│   │   │   ├── salesforce-sidebar.tsx       # préparé, non implémenté
│   │   │   └── pipedrive-sidebar.tsx        # préparé, non implémenté
│   │   ├── components/
│   │   ├── lib/
│   │   └── styles/
│   └── package.json
└── supabase/
    ├── config.toml
    ├── migrations/
    │   └── 20260101000000_initial_schema.sql
    └── functions/
        ├── crm-connect/
        ├── crm-callback/
        ├── detect-signals/
        ├── me/
        ├── disconnect-crm/
        └── _shared/
            ├── auth.ts
            ├── cors.ts
            ├── crypto.ts
            ├── errors.ts
            ├── month-key.ts
            ├── supabase-admin.ts
            ├── providers/
            │   ├── index.ts
            │   ├── types.ts
            │   ├── hubspot.ts                # implémenté
            │   ├── salesforce.ts             # préparé, non implémenté
            │   └── pipedrive.ts              # préparé, non implémenté
            └── signals/
                ├── types.ts
                ├── rules.ts
                └── detect.ts
```

## Stack

- **Extension** : Plasmo, React 18, TypeScript strict, Tailwind, Manifest V3
- **Backend** : Supabase (Auth, Postgres + RLS, Edge Functions Deno)
- **Aucune dépendance** sur Gmail, Outlook, LinkedIn, OpenAI ni le backend principal Haark

## V1 — périmètre

Inclus :
1. Auth utilisateur Supabase (email + mot de passe)
2. Connexion CRM via OAuth (HubSpot)
3. Sidebar injectée dans le CRM
4. Détection de **7 signaux** via un moteur de règles provider-agnostic
5. Quota freemium **5 signaux / mois** (côté Supabase, réinitialisé via `month_key`)
6. CTA vers Haark une fois le quota épuisé

Explicitement **hors V1** :
- Aucune IA, aucun appel OpenAI
- Aucune écriture dans le CRM (lecture seule)
- Pas de Gmail / Outlook / LinkedIn
- Pas de synchronisation complète, pas d'import massif, pas d'historique complexe

## Signaux V1

| Type                              | Priorité (par défaut) | Déclencheur |
| --------------------------------- | --------------------- | ----------- |
| `no_recent_activity`              | medium / high         | Aucune activité depuis ≥ 30 jours |
| `no_next_step`                    | medium                | Aucune tâche future ouverte |
| `stalled_deal`                    | medium / high         | Deal bloqué dans la même étape ≥ 21 jours |
| `renewal_without_activity`        | high                  | Renouvellement < 60 jours et aucune activité depuis 14 jours |
| `single_threaded_relationship`    | medium                | Un seul contact actif |
| `missing_owner`                   | high                  | Pas d'owner défini |
| `stale_open_deal`                 | high                  | Deal ouvert sans activité depuis ≥ 45 jours |

Chaque signal contient : `id`, `type`, `priority`, `title`, `description`, `recommendedAction`, `evidence`, `sourceProvider`, `sourceObjectType`, `sourceObjectId`, `createdAt`.

## Démarrage rapide

1. Cloner ce repo, copier `.env.example` → `.env`, créer un projet Supabase dédié `haark-signals`.
2. Suivre [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md) pour pousser les migrations et déployer les Edge Functions.
3. Suivre [docs/HUBSPOT_OAUTH.md](docs/HUBSPOT_OAUTH.md) pour créer l'app HubSpot et obtenir les credentials.
4. Suivre [docs/LOAD_EXTENSION.md](docs/LOAD_EXTENSION.md) pour charger l'extension dans Chrome.

## Sécurité

- Les tokens CRM (access + refresh) sont **chiffrés en AES-GCM** avec `ENCRYPTION_KEY` (32 octets, secret Supabase) avant insertion en base.
- Aucune Edge Function n'expose les tokens CRM au client.
- L'extension ne stocke **aucun** secret CRM.
- Toutes les Edge Functions valident le JWT Supabase de l'utilisateur appelant (sauf `crm-callback`, qui valide via un `state` HMAC signé).
- RLS activée sur toutes les tables ; chaque utilisateur ne lit que ses propres données.
- CORS limité à `chrome-extension://*`, aux domaines des CRM ciblés et à `localhost` en dev.

## Variables d'environnement

Voir [.env.example](.env.example) à la racine et [extension/.env.example](extension/.env.example) pour l'extension.

| Variable | Lieu | Rôle |
| -------- | ---- | ---- |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` | Edge Functions | Connexion Supabase |
| `ENCRYPTION_KEY` | Edge Functions | AES-GCM + HMAC pour tokens et state OAuth |
| `HUBSPOT_CLIENT_ID` / `_SECRET` / `_REDIRECT_URI` | Edge Functions | OAuth HubSpot |
| `SALESFORCE_*`, `PIPEDRIVE_*` | Edge Functions | OAuth (préparé) |
| `PLASMO_PUBLIC_SUPABASE_URL` / `_ANON_KEY` | Extension | Auth + Edge Functions |
| `PLASMO_PUBLIC_HAARK_MARKETING_URL` | Extension | CTA "Découvrir Haark" |

## Edge Functions

| Endpoint | Méthode | Auth | Rôle |
| -------- | ------- | ---- | ---- |
| `/functions/v1/crm-connect`     | POST | JWT  | Renvoie l'`authorizationUrl` OAuth |
| `/functions/v1/crm-callback`    | GET  | state HMAC | Échange `code` ↔ tokens, stocke chiffré |
| `/functions/v1/detect-signals`  | POST | JWT  | Détecte les signaux et applique le quota |
| `/functions/v1/me`              | GET  | JWT  | Profil + intégrations + quota mensuel |
| `/functions/v1/disconnect-crm`  | POST | JWT  | Désactive une intégration |

## Fichiers créés / modifiés

Voir [docs/FILE_INDEX.md](docs/FILE_INDEX.md) pour la liste complète.

## Roadmap après V1

- Salesforce et Pipedrive : implémenter `buildAuthorizationUrl`, `exchangeCodeForTokens`, `fetchObjectContext`, `normalizeCrmData` dans `supabase/functions/_shared/providers/{salesforce,pipedrive}.ts`.
- Détection multi-objets (contacts, tickets).
- Webhooks CRM pour pré-détecter en background.
- Plans payants (lever le quota).
