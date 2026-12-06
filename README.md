# Briefly

Briefly est un projet multiplateforme composé d’une application Expo pour Android et iOS, et d’un site statique responsive pour orienter les visiteurs vers les distributions mobiles. L’application affiche une courte introduction animée « Bonjour », puis une édition du jour. Le chargement des articles attend la configuration de l’API d’actualité.

Le dépôt contenait déjà un jeu à la racine (`index.html`, `game.js`, `style.css`, etc.). Ces fichiers restent intacts ; le site Briefly se trouve sous `website/`.

## Architecture

```text
.
├── .github/workflows/       Vérifications, GitHub Pages et APK en Release
├── assets/                  Logo, animation MP4 et spécimen typographique source
├── mobile/                  Application Expo / React Native
│   ├── assets/              Copies locales Metro des visuels
│   ├── App.js
│   ├── app.json
│   ├── news.mjs              Adaptation et validation des réponses API
│   └── eas.json
├── website/                 Site HTML/CSS/JavaScript sans dépendance d’exécution
│   ├── assets/              Visuels intégrés au déploiement Pages
│   ├── config.js            URLs de distribution (vides par défaut)
│   └── config.example.js    Exemple avec URLs fictives à remplacer
└── package.json             Commandes racine
```

Le logo fourni est utilisé comme icône, visuel de démarrage et image de secours. L’animation MP4 est utilisée sur le site et dans l’app ; l’image fixe la remplace en cas d’erreur de lecture ou si l’utilisateur préfère réduire les animations. Les originaux et leurs copies de distribution sont sous `assets/`, `mobile/assets/` et `website/assets/`.

Le spécimen fourni est une image, pas une police installable : le projet utilise les polices système (Avenir Next si disponible, puis les polices de repli). Pour reproduire exactement la typographie, il faudra fournir un fichier `.ttf` ou `.otf` avec les droits d’utilisation appropriés.

## Prérequis

- Node.js 20 LTS ou ultérieur et npm (recommandé : Node 20 pour EAS, Node 22 pour le site).
- Python 3 pour le serveur local du site.
- Un téléphone Android/iOS ou un émulateur pour exécuter l’app avec Expo Go.
- Pour les builds cloud : un compte Expo/EAS et une connexion réseau.
- Pour un build Android local : Android Studio, Android SDK et JDK compatibles avec Expo.
- Pour iOS local : macOS et Xcode. EAS peut aussi construire iOS dans le cloud.

## Démarrer depuis un clone frais

À la racine du dépôt :

```sh
npm run install:mobile
npm run dev:mobile
```

Scannez le QR code avec Expo Go ou choisissez un simulateur depuis le terminal Expo. Pour le site :

```sh
npm run dev:website
```

Ouvrez `http://localhost:8000`. Le site ne requiert ni installation ni compilation. Les boutons signalent explicitement qu’un lien manque tant que `website/config.js` contient ses chaînes vides.

Vérifier la logique des plateformes et les URL :

```sh
npm test
```

Les tests utilisent le runner natif `node:test` et couvrent la détection Android/iOS/iPad, le choix manuel, les URLs absentes et le rejet d’URL HTTP ou invalide. Les workflows vérifient également les ressources et les fichiers JSON Expo.

## Animation d’accueil et API d’actualité

Au lancement, le logo apparaît avec une animation de mise à l’échelle et de fondu, suivi de « Bonjour ». L’app ouvre automatiquement l’édition du jour ; le bouton « Passer » permet d’y accéder immédiatement. Les réglages d’accessibilité « Réduire les animations » sautent l’introduction. La première dépêche du flux Euronews est affichée dans une carte « À la une », avec son image si disponible ; les autres dépêches suivent en dessous.

Par défaut, l’application lit le flux RSS public Euronews `https://fr.euronews.com/rss?format=mrss&level=theme&name=news`, associé à la page [En continu](https://fr.euronews.com/en-continu). La première dépêche reçue est affichée dans « À la une » ; ses titres et courts résumés apparaissent directement dans l’application avec l’attribution Euronews, sans bouton de lien vers les articles. L’ordre et le contenu du flux sont fournis par Euronews et peuvent changer.

Pour utiliser une autre source, configurez l’URL HTTPS dans `EXPO_PUBLIC_NEWS_API_URL` de `mobile/.env` en partant de `mobile/.env.example`. La réponse peut être du RSS Euronews ou du JSON sous forme de tableau ou d’objet avec une propriété `articles` qui contient un tableau. Chaque article JSON doit avoir `title` et une URL `url`; `description`/`summary`, `source`, `publishedAt` et `image`/`imageUrl` sont facultatifs. Les articles sans titre ou lien http(s) sont ignorés.

Expo embarque les variables `EXPO_PUBLIC_*` directement dans l’application. Elles ne sont jamais secrètes : **ne mettez pas de clé privée, jeton ou mot de passe dans le mobile, un fichier `.env` commité, ou une variable `EXPO_PUBLIC_*`**. Si votre fournisseur demande une clé privée, créez un petit proxy backend qui conserve cette clé côté serveur et expose uniquement les actualités au téléphone. Les détails d’authentification et les paramètres de date devront être adaptés à la documentation du fournisseur.

## Compte obligatoire et Google Sheets

Au premier lancement, Briefly demande le nom et l’adresse e-mail, puis envoie un code à usage unique de 6 chiffres. Seule une adresse vérifiée peut accéder au journal. Le nom, l’adresse vérifiée et la date de création sont inscrits dans un onglet `Comptes`; la session de l’appareil est conservée dans le stockage sécurisé iOS/Android. Aucun mot de passe n’est collecté. La déconnexion supprime la session locale et demande un nouveau code à la prochaine connexion.

**Configuration administrateur à faire une fois avant de créer l’APK distribuable :**

1. Créez un Google Sheet vide. Copiez l’identifiant entre `/d/` et `/edit` dans son URL.
2. Ouvrez [script.google.com](https://script.google.com), créez un projet Apps Script, puis remplacez le contenu de `Code.gs` par `backend/google-apps-script/Code.gs`. Remplacez `REMPLACER_PAR_ID_DU_GOOGLE_SHEET` par l’identifiant copié. Ne rendez pas le Sheet public.
3. Dans Apps Script, choisissez **Déployer → Nouveau déploiement → Application Web**. Exécuter en tant que : **vous** ; accès : **Tout le monde**. Déployez et autorisez l’accès à Sheets et l’envoi d’e-mails lorsque Google le demande. Copiez l’URL terminant par `/exec`.
4. Pour tester localement, copiez `mobile/.env.example` vers `mobile/.env`, collez l’URL dans `EXPO_PUBLIC_ACCOUNT_API_URL`, puis relancez Expo. Ne commitez jamais `mobile/.env`.
5. Pour les APK GitHub Actions, dans **Settings → Secrets and variables → Actions → Variables**, créez `EXPO_PUBLIC_ACCOUNT_API_URL` avec la même URL `/exec`. Le workflow refusera de construire un APK si cette variable manque.
6. Après avoir déployé le script et configuré la variable, lancez **Générer l’APK Android** dans l’onglet Actions, avec un tag `briefly-v*`. Ce workflow compile l’APK directement et n’exige pas de jeton EAS.

Le code temporaire expire après 10 minutes ; le script limite les renvois à un par minute et les essais à cinq par code. Google Apps Script applique des quotas d’envoi de courriels et convient à un prototype ou à un petit lancement, pas à une authentification à grande échelle. Restreignez l’accès au Sheet aux seules personnes administratrices et définissez une durée de conservation/suppression des données conforme à votre politique de confidentialité. Pour un service plus important, migrez l’authentification et le stockage vers un fournisseur dédié.

## Distribution Android et iOS

### APK Android de test

Installez EAS CLI (ou utilisez `npx`), authentifiez-vous, puis configurez le projet EAS une seule fois :

```sh
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview
```

Le profil `preview` produit un APK installable, destiné aux tests et à la distribution directe. EAS fournit le lien de téléchargement du build. Pour le Google Play Store, utilisez plutôt le profil `production`, qui produit un Android App Bundle (`.aab`) :

```sh
npx eas-cli@latest build --platform android --profile production
```

### TestFlight / App Store

```sh
cd mobile
npx eas-cli@latest build --platform ios --profile production
```

Une distribution iOS demande un compte Apple Developer actif, un identifiant Bundle unique, la signature et le profil de provisionnement (gérés par EAS ou configurés manuellement), ainsi qu’un accès App Store Connect. Après le build signé, soumettez-le avec EAS Submit ou depuis App Store Connect, puis distribuez-le via TestFlight ou l’App Store. Un simulateur iOS n’est pas une distribution pour iPhone.

**Un APK fonctionne uniquement sur Android.** Un iPhone ou iPad ne peut pas installer un APK ; pour iOS, le bouton du site doit pointer vers TestFlight ou une fiche App Store.

Les identifiants `com.example.briefly` (Android) et `com.example.briefly` (iOS) sont des valeurs temporaires de démonstration. Remplacez-les par vos identifiants reverse-DNS définitifs dans `mobile/app.json` avant toute publication. La configuration EAS associe ensuite le projet à votre compte et ajoute son identifiant `projectId` ; ne remplacez pas ce champ par une valeur inventée.

## Configurer les liens du site

Éditez `website/config.js` avant de publier :

```js
window.BRIEFLY_CONFIG = {
  androidApkUrl: "https://github.com/OWNER/REPOSITORY/releases/download/briefly-v1.0.0/briefly.apk",
  iosStoreUrl: "https://testflight.apple.com/join/VOTRE-CODE"
};
```

Remplacez les deux exemples par des URLs HTTPS réelles. Une URL absente ou invalide désactive son téléchargement et affiche une explication ; le site ne fabrique pas d’adresse. Les visiteurs sur ordinateur ont deux choix distincts. Si la détection de plateforme échoue, le bouton principal les conduit vers le choix manuel Android/iOS.

Pour remplacer les visuels, conservez leurs noms ou mettez à jour les références dans les trois copies de ressources. L’image de police (`assets/briefly-font-specimen.png`) reste un document de référence uniquement.

## GitHub Pages et Release Android

Les workflows se trouvent dans `.github/workflows/` :

- `checks.yml` exécute les tests web et vérifie les configurations et ressources.
- `pages.yml` publie `website/` sur GitHub Pages lorsque la branche `main` reçoit des changements pertinents. Activez **Settings → Pages → Build and deployment → GitHub Actions** dans les paramètres du dépôt. Le déploiement reprend `website/config.js` : renseignez les URLs avant le push.
- `android-apk.yml` compile directement un APK autonome lorsque vous lancez manuellement **Générer l’APK Android**. Il utilise la variable `EXPO_PUBLIC_ACCOUNT_API_URL` pour intégrer l’URL publique de Google Apps Script ; aucun secret EAS n’est requis.
- `android-release.yml` est une autre option de build EAS sur tag `briefly-v*`. Elle nécessite en plus le secret `EXPO_TOKEN` et le projet EAS configuré.

Exemple de tag après configuration et publication de la branche :

```sh
git tag briefly-v1.1.1
git push origin briefly-v1.1.1
```

## Dépôt GitHub dédié

Briefly est publié séparément du dépôt de jeu préexistant. Le site et les workflows sont prévus pour la branche `main` du dépôt dédié. Configurez les URLs dans `website/config.js` et les secrets EAS avant de déclencher les publications. Ne placez aucun certificat, mot de passe ou jeton dans le dépôt.

## À fournir avant une vraie publication

1. Les URLs HTTPS de l’APK publié et de TestFlight/App Store.
2. Les identifiants Android/iOS définitifs et le compte/projet Expo EAS.
3. Le compte Apple Developer, la signature/provisionnement et App Store Connect pour iOS.
4. Le secret Actions `EXPO_TOKEN` uniquement si vous choisissez le workflow EAS `android-release.yml`, puis l’activation GitHub Pages si vous souhaitez les publications automatisées.
5. Si nécessaire, un fichier de police `.ttf`/`.otf` licencié pour correspondre précisément au spécimen.

Un APK n’est pas inclus dans le dépôt : sa génération via EAS nécessite un compte Expo authentifié et un projet EAS configuré. Après `eas build:configure`, lancez `eas build --platform android --profile preview`. Pour une publication iOS, le compte Apple Developer, la signature/provisionnement et App Store Connect restent obligatoires.
