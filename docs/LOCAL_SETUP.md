# Lancement local

## Prérequis

- Node.js ≥ 18.18 (recommandé 20.x)
- npm ≥ 10
- Supabase CLI ≥ 1.180 — https://supabase.com/docs/guides/cli
- Un projet Supabase **dédié** appelé `haark-signals` (l'app n'est pas couplée au backend principal Haark).
- Un compte développeur HubSpot ([guide](HUBSPOT_OAUTH.md))

## 1. Cloner et configurer

```bash
git clone <repo-url> haark-signals
cd haark-signals

cp .env.example .env
cp extension/.env.example extension/.env.development
```

Remplissez les valeurs Supabase (URL + clés) dans les deux fichiers.

## 2. Générer la clé de chiffrement

```bash
openssl rand -base64 32
```

Copiez la valeur dans `ENCRYPTION_KEY`. Cette clé chiffre les tokens CRM en base — **ne la perdez pas et ne la commitez jamais**.

## 3. Lier le repo au projet Supabase

```bash
supabase login
supabase link --project-ref <your-project-ref>
```

## 4. Pousser les migrations

```bash
supabase db push
```

Cela crée :

- `signals_profiles`
- `signals_crm_integrations`
- `signals_usage_events`
- `signals_revealed_signals`

avec RLS activée et un trigger qui crée automatiquement un profil à chaque inscription.

## 5. Pousser les secrets

```bash
supabase secrets set \
  ENCRYPTION_KEY="$(openssl rand -base64 32)" \
  HUBSPOT_CLIENT_ID=... \
  HUBSPOT_CLIENT_SECRET=... \
  HUBSPOT_REDIRECT_URI="https://<project-ref>.supabase.co/functions/v1/crm-callback"
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont déjà injectés automatiquement par Supabase dans le runtime Edge Functions — pas besoin de les passer.

## 6. Déployer les Edge Functions

```bash
supabase functions deploy crm-connect crm-callback detect-signals me disconnect-crm
```

> Note : `crm-callback` doit rester `verify_jwt = false` (déjà configuré dans `supabase/config.toml`) parce que l'utilisateur revient directement depuis HubSpot. L'authentification se fait via le `state` HMAC signé que `crm-connect` lui a délivré.

## 7. Lancer l'extension en dev

```bash
cd extension
npm install
npm run dev
```

Plasmo génère un build de dev dans `extension/build/chrome-mv3-dev/`. Suivez ensuite [LOAD_EXTENSION.md](LOAD_EXTENSION.md) pour le charger dans Chrome.

## Développement local complet (sans déployer)

Si vous voulez tout faire en local :

```bash
# Terminal 1 — Supabase local
supabase start
supabase db reset                       # pousse les migrations
supabase functions serve                # sert les Edge Functions sur :54321

# Terminal 2 — extension
cd extension && npm run dev
```

Mettez à jour vos `.env` pour pointer sur `http://localhost:54321` et utilisez `http://localhost:54321/functions/v1/crm-callback` comme redirect URI HubSpot (vous devrez ajouter cette URL dans la liste des Redirect URLs de l'app HubSpot).

## Vérification

Après l'installation :

1. Ouvrez l'icône Haark Signals dans la barre Chrome.
2. Créez un compte (email + mot de passe).
3. Cliquez sur **Connecter HubSpot**.
4. Autorisez les scopes.
5. Ouvrez une fiche company ou deal HubSpot.
6. La sidebar Haark Signals apparaît à droite avec les signaux détectés.
