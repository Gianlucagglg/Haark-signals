# Charger l'extension dans Chrome

## Mode développement (hot-reload)

1. Lancer Plasmo :

   ```bash
   cd extension
   npm install
   npm run dev
   ```

   Plasmo génère un dossier `extension/build/chrome-mv3-dev/` et le reconstruit à chaque modification.

2. Dans Chrome, ouvrez `chrome://extensions/`.
3. Activez **Mode développeur** (toggle en haut à droite).
4. Cliquez sur **Charger l'extension non empaquetée**.
5. Sélectionnez le dossier `extension/build/chrome-mv3-dev/`.
6. L'icône **Haark Signals** apparaît dans la barre Chrome.

Pour recharger l'extension après un changement, Plasmo le fait automatiquement la plupart du temps. Si la sidebar ne se met pas à jour, allez sur `chrome://extensions/` et cliquez sur l'icône de rechargement à côté de Haark Signals.

## Build de production

```bash
cd extension
npm run build
```

Sortie : `extension/build/chrome-mv3-prod/`. Vous pouvez :

- charger ce dossier manuellement dans Chrome (même procédure que ci-dessus),
- ou empaqueter un `.zip` pour soumission au Chrome Web Store :

  ```bash
  npm run package
  ```

  Sortie : `extension/build/chrome-mv3-prod.zip`.

## Variables d'environnement

Plasmo lit les variables depuis :

- `extension/.env.development` pour `npm run dev`
- `extension/.env.production` pour `npm run build`
- Toutes les variables doivent être préfixées `PLASMO_PUBLIC_` pour être exposées au bundle.

Voir [extension/.env.example](../extension/.env.example).

## Icônes

Ajoutez (avant un build de production) un fichier `extension/assets/icon.png` (512 × 512). Plasmo génèrera automatiquement les déclinaisons 16/32/48/128. Sans ce fichier, Chrome affichera l'icône par défaut.

## Résolution de problèmes

- **La sidebar ne s'affiche pas sur HubSpot** → vérifiez l'URL : seuls `app.hubspot.com`, `app-eu1.hubspot.com`, `app-na1.hubspot.com`, `app-na2.hubspot.com` sont reconnus.
- **`detect-signals` renvoie 401** → la session Supabase a expiré, ouvrez le popup et reconnectez-vous.
- **`detect-signals` renvoie `provider_unavailable`** → vous essayez Salesforce ou Pipedrive (non implémentés en V1).
- **`detect-signals` renvoie `hubspot token unauthorized`** → l'app HubSpot a été désinstallée ou les scopes ont changé. Reconnectez HubSpot depuis le popup.
