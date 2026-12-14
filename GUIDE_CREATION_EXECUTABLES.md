# Guide de Création des Exécutables (Mac & Windows) pour Loyus Signature

Ce guide vous explique comment transformer l'application web "Loyus Signature" en une véritable application de bureau installable (`.exe` pour Windows, `.dmg` pour macOS).

La bonne nouvelle, c'est que **le projet est déjà entièrement configuré pour Electron** ! Les fichiers `electron-main.js` et les scripts de compilation sont déjà présents.

---

## Méthode 1 : L'alternative simple (PWA - Progressive Web App)
Avant de créer un exécutable lourd, sachez que vos utilisateurs peuvent installer l'application directement depuis leur navigateur (Chrome, Edge, Safari) sans aucun fichier `.exe`.
1. Ouvrez l'application dans Google Chrome ou Microsoft Edge.
2. Dans la barre d'adresse, à droite, une icône "Installer l'application" apparaîtra.
3. En cliquant dessus, l'application s'installe sur l'ordinateur, crée un raccourci sur le bureau et s'ouvre dans sa propre fenêtre (sans l'interface du navigateur).

---

## Méthode 2 : Générer les fichiers d'installation (.exe / .dmg) avec Electron

Puisque tout est déjà configuré, il vous suffit de récupérer le code et de lancer les commandes de compilation.

### Étape 1 : Récupérer le code source
1. Dans Google AI Studio, exportez le projet (via le menu de paramètres > Export to ZIP ou Export to GitHub).
2. Extrayez le dossier sur votre ordinateur.
3. Ouvrez un terminal (ou l'invite de commande) dans ce dossier et installez les dépendances :
   ```bash
   npm install
   ```

### Étape 2 : Générer les exécutables

Les scripts sont déjà prêts dans le fichier `package.json`.

**Pour créer le fichier d'installation Windows (.exe) :**
*(À exécuter de préférence depuis un PC Windows)*
```bash
npm run build:win
```
Le fichier `.exe` sera généré dans le dossier `dist-electron/`.

**Pour créer le fichier d'installation Mac (.dmg) :**
*(À exécuter obligatoirement depuis un Mac)*
```bash
npm run build:mac
```
Le fichier `.dmg` sera généré dans le dossier `dist-electron/`.

**Pour tester l'application en mode bureau (sans la compiler) :**
```bash
npm run electron:dev
```

### Résumé de la distribution
Une fois ces commandes exécutées, vous trouverez dans le dossier `dist-electron` les fichiers d'installation prêts à être envoyés à votre équipe (par email, WeTransfer, ou sur un serveur interne). Ils n'auront qu'à double-cliquer dessus pour installer l'éditeur Loyus Signature sur leur machine !

---

## ⚠️ Problème fréquent sur Mac : "L'application est endommagée"

Si vous partagez le fichier `.dmg` et qu'un utilisateur Mac obtient l'erreur **"Loyus Signature est endommagé et ne peut pas être ouvert"**, pas de panique ! Le fichier n'est pas réellement endommagé.

C'est une sécurité stricte d'Apple (appelée Gatekeeper) qui bloque par défaut les applications qui n'ont pas été signées numériquement avec un compte développeur Apple officiel (qui coûte 99$/an).

**Voici la manipulation très simple pour débloquer l'application (à faire une seule fois par ordinateur) :**

1. Ouvrez le fichier `.dmg` et glissez l'application dans votre dossier **Applications** (comme d'habitude).
2. Fermez le message d'erreur s'il est ouvert.
3. Ouvrez l'application **Terminal** sur le Mac (appuyez sur `Cmd + Espace`, tapez "Terminal" et faites Entrée).
4. Copiez-collez la commande exacte ci-dessous dans le Terminal et appuyez sur Entrée :
   ```bash
   xattr -cr /Applications/Loyus\ Signature.app
   ```
5. C'est fait ! Vous pouvez maintenant lancer l'application normalement depuis votre dossier Applications. Elle s'ouvrira sans aucun problème.
