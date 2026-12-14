# Loyus Signature

Éditeur **libre et gratuit** de signatures de mail HTML, compatibles Outlook, Gmail et Apple Mail.
Conçu pour les associations et les petites équipes qui veulent des signatures cohérentes sans payer un outil dédié.

Fonctionne dans le navigateur (application web installable) et en application de bureau (Electron).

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
npm run dev        # http://localhost:5173
```

Autres commandes :

```bash
npm run build      # vérification TypeScript + build web
npm run build:mac  # application macOS (.dmg)
npm run build:win  # application Windows (.exe)
```

Les guides d'installation des applications de bureau sont dans `GUIDE_CREATION_EXECUTABLES.md`.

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

## Licence

[MIT](LICENSE). Vous pouvez utiliser, modifier et partager cet outil librement, y compris dans une association ou une entreprise.

## Contexte

Créé par Loyus Création pour répondre à un besoin concret d'association culturelle, puis partagé pour que d'autres structures puissent s'en servir.
