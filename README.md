# Loyus Signature

Éditeur **libre et gratuit** de signatures de mail HTML, compatibles Outlook, Gmail et Apple Mail.
Conçu pour les associations et les petites équipes qui veulent des signatures cohérentes sans payer un outil dédié.

Fonctionne dans le navigateur (application web installable) et en application de bureau (Electron).

**Démo en ligne** : https://loyus.github.io/Signator/ *(disponible après activation de GitHub Pages, voir ci-dessous)*

English version: [README.en.md](README.en.md)

![Aperçu de l'éditeur](docs/screenshot-editor.png)

## Ce que fait l'outil

- Éditeur visuel : nom, poste, coordonnées, logos, bannières, réseaux sociaux, bloc de don ou d'adhésion, newsletter.
- Plusieurs modèles de mise en page, modifiables bloc par bloc.
- Export HTML prêt à coller dans votre messagerie.
- Cartes de visite recto/verso.
- Enregistrement local des signatures : rien n'est envoyé à un serveur, tout reste dans votre navigateur.
- Aide à l'optimisation pour les assistants IA (métadonnées structurées).

## Démarrer

```bash
npm install
npm run dev        # http://localhost:3000
```

Autres commandes :

```bash
npm run lint       # vérification TypeScript
npm test           # tests unitaires (vitest)
npm run build      # vérification TypeScript + build web
npm run build:mac  # application macOS (.dmg)
npm run build:win  # application Windows (.exe)
```

Les guides d'installation des applications de bureau sont dans `GUIDE_CREATION_EXECUTABLES.md`.

## Polices

Les polices s'affichent via Google Fonts (Inter) et via des kits Adobe Fonts référencés dans `index.html`.
Ces kits appartiennent au créateur du projet : sur votre propre domaine, remplacez-les par vos kits
(ou supprimez-les). Sans eux, l'éditeur retombe sur une police sans serif standard.

## Personnaliser pour votre structure

Les signatures, logos et bannières fournis sont des **exemples fictifs** (images générées par placehold.co).
Pour adapter l'outil à votre organisation :

- `types.ts` : données par défaut et signatures d'exemple (`INITIAL_DATA`, `PRESET_SIGNATURES`).
- `components/Editor/logoPresets.ts` : vos logos.
- `components/Editor/bannerPresets.ts` : vos bannières et leurs liens.
- `components/Editor/aiMetadata.ts` : correspondance entre vos logos et le nom de l'organisation.

## Confidentialité

Les signatures sont enregistrées dans le stockage local du navigateur. Aucune donnée n'est collectée.
Ne publiez pas d'adresses mail, de numéros de téléphone ou de logos privés dans un dépôt public.

## Contribuer

Les idées, retours et contributions sont les bienvenus, surtout de la part d'autres associations et petites structures.
Voir [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE). Vous pouvez utiliser, modifier et partager cet outil librement, y compris dans une association ou une entreprise.

## Contexte

Créé par Loyus Création pour répondre à un besoin concret d'association culturelle, puis partagé pour que d'autres structures puissent s'en servir.
