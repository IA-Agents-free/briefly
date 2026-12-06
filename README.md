# Briefly

Briefly est un projet multiplateforme composé d’une application Expo pour Android et iOS, et d’un site statique responsive pour orienter les visiteurs vers les distributions mobiles. Après une courte introduction animée « Bonjour », l’application charge les dernières dépêches Euronews et affiche la première dans une carte « À la une ».

## Architecture

```text
.
├── .github/workflows/       Vérifications, GitHub Pages et APK en Release
├── assets/                  Logo, animation MP4 et spécimen typographique source
├── mobile/                  Application Expo / React Native
│   ├── assets/              Copies locales Metro des visuels
│   ├── App.js
│   ├── app.json
│   ├── news.mjs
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

## Distribution Android et iOS

## Actualités Euronews

L’application lit le flux RSS public `https://fr.euronews.com/rss?format=mrss&level=theme&name=news`, qui correspond à la page Euronews « En continu ». Les titres et courts résumés sont affichés dans l’application avec l’attribution Euronews ; le premier article du flux est mis en avant sous « À la une ». L’app ne reproduit pas l’article intégral. Le flux est fourni et ordonné par Euronews et ses dépêches changent au fil du temps. Aucune clé API n’est requise.

`EXPO_PUBLIC_NEWS_API_URL` dans `mobile/.env` peut remplacer le flux par une API JSON publique. Ne placez aucune clé privée dans cette variable : Expo l’incorpore dans le binaire.

### APK Android sans compte Expo (compilation GitHub Actions)

Le workflow **Générer l’APK Android** compile une application Expo autonome et installable sans compte Expo ni installation de Node.js sur votre ordinateur :

1. Ouvrez l’onglet **Actions** du dépôt GitHub.
2. Sélectionnez **Générer l’APK Android**, puis **Run workflow** sur la branche `master`.
3. À la fin du workflow, ouvrez son exécution, puis téléchargez l’artefact **Briefly-Android-APK**.
4. Téléchargez `briefly.apk` depuis l’artefact ou la Release `briefly-v1.0.2`.

Le workflow construit la variante Android `release`, qui inclut le bundle JavaScript, puis vérifie la présence du manifeste, du code DEX, du bundle, l’intégrité de l’archive et la signature. L’APK est signée avec une clé de test générée par le build : elle convient à l’installation manuelle, mais pas à une publication Google Play. Si vous avez installé la version précédente et que la clé de signature diffère, désinstallez-la d’abord. Une publication Play Store exige une signature de production. Un APK Android ne peut pas être installé sur iOS.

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
- `android-release.yml` construit un APK EAS lorsqu’un tag `briefly-v*` est poussé, puis l’attache à une GitHub Release. Ajoutez `EXPO_TOKEN` aux secrets Actions et terminez `eas build:configure` avant de lancer ce workflow. Le jeton reste dans les secrets GitHub, jamais dans le dépôt.

Exemple de tag après configuration et publication de la branche :

```sh
git tag briefly-v1.0.0
git push origin briefly-v1.0.0
```

## Dépôt GitHub

Le projet est publié dans le dépôt public [claudeinfinity67-eng/briefly](https://github.com/claudeinfinity67-eng/briefly). Pour récupérer le code :

```sh
git clone https://github.com/claudeinfinity67-eng/briefly.git
cd briefly
```

## À fournir avant une vraie publication

1. Les URLs HTTPS de l’APK publié et de TestFlight/App Store.
2. Les identifiants Android/iOS définitifs et le compte/projet Expo EAS.
3. Le compte Apple Developer, la signature/provisionnement et App Store Connect pour iOS.
4. Le secret Actions `EXPO_TOKEN`, puis l’activation GitHub Pages si vous souhaitez les publications automatisées.
5. Si nécessaire, un fichier de police `.ttf`/`.otf` licencié pour correspondre précisément au spécimen.

Les versions natives n’ont pas été construites ici : l’environnement de cette session ne fournit pas Node/npm, Expo/EAS, Android SDK ou Xcode. Les builds mobiles doivent être lancés sur une machine préparée ou via EAS après configuration du compte et des identifiants.
