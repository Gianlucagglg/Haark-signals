# Guide OAuth HubSpot

Ce guide explique comment créer une application HubSpot publique pour Haark Signals et récupérer les credentials nécessaires.

## 1. Créer un compte développeur HubSpot

1. Ouvrez https://developers.hubspot.com/.
2. Cliquez sur **Create app developer account**.
3. Confirmez votre email.

## 2. Créer une application

1. Dans le dashboard développeur, cliquez sur **Create app**.
2. **Onglet "App info"** :
   - Nom : `Haark Signals`
   - Description : `Signaux actionnables au-dessus de HubSpot.`
3. **Onglet "Auth"** → section **Redirect URLs** :
   - Ajoutez l'URL exacte de votre Edge Function `crm-callback`.
     ```
     https://<your-project-ref>.supabase.co/functions/v1/crm-callback
     ```
   - Pour le développement local avec `supabase functions serve` :
     ```
     http://localhost:54321/functions/v1/crm-callback
     ```
4. **Onglet "Auth"** → section **Scopes** (cocher exactement) :
   - `oauth`
   - `crm.objects.companies.read`
   - `crm.objects.deals.read`
   - `crm.objects.contacts.read`
   - `crm.objects.owners.read`
   - `crm.schemas.companies.read`
   - `crm.schemas.deals.read`
   - `crm.schemas.contacts.read`

   > Toutes les permissions sont en **lecture seule**. Haark Signals n'écrit jamais dans HubSpot.

5. Cliquez sur **Save**.

## 3. Récupérer les credentials

Dans **App info** vous trouverez :

- **Client ID** → variable `HUBSPOT_CLIENT_ID`
- **Client Secret** → variable `HUBSPOT_CLIENT_SECRET`
- Redirect URL configurée plus haut → variable `HUBSPOT_REDIRECT_URI`

Définissez-les comme **secrets Supabase** (jamais en clair dans le repo) :

```bash
supabase secrets set \
  HUBSPOT_CLIENT_ID=... \
  HUBSPOT_CLIENT_SECRET=... \
  HUBSPOT_REDIRECT_URI=https://<project-ref>.supabase.co/functions/v1/crm-callback
```

## 4. Installer l'app sur un portail de test

1. Toujours depuis le dashboard développeur, cliquez sur **Install on test account**.
2. Sélectionnez un compte test HubSpot (créez-en un si nécessaire — gratuit).
3. Approuvez les scopes.

Vous pouvez maintenant ouvrir l'extension, cliquer sur **Connecter HubSpot**, et le flow OAuth se déroulera de bout en bout.

## Notes

- Les **tokens HubSpot expirent en 30 minutes** ; le refresh token est utilisé automatiquement par `detect-signals` quand l'access token est sur le point d'expirer.
- En cas de modification des scopes, **désinstallez puis réinstallez l'app** sur le portail HubSpot pour forcer un nouveau consentement.
- Pour publier l'app sur le Marketplace HubSpot (post-V1), il faudra une revue Trust & Safety.
