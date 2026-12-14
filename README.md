# Loyus Signature

Un éditeur de signatures mail, gratuit et libre. On remplit ses infos, on ajuste le visuel, et on copie le résultat dans Outlook, Gmail ou Apple Mail.

[**Essayer la démo**](https://loyus.github.io/Signator/) · [English version](README.en.md)

![L'éditeur en action](docs/demo.gif)

## Pourquoi on l'a fait

À la Compagnie Déracinemoa, une compagnie de théâtre de rue installée à Metz et Nancy, on envoie beaucoup de mails : programmation, partenaires, presse, bénévoles. Chacun avait sa propre signature, avec des logos de tailles différentes et des liens qui cassaient d'un client mail à l'autre.

On a cherché un outil qui ne coûte rien et qui ne demande pas de créer un compte. On n'a pas trouvé, alors on l'a fait. Aujourd'hui toute l'équipe s'en sert, et comme on n'est pas la seule association dans ce cas, on le met à disposition.

![Une signature dans un mail](docs/mise-en-situation.png)

## Ce qu'on peut faire

- Écrire son nom, son poste, ses coordonnées, et voir la signature se mettre à jour en direct.
- Ajouter une photo, une bannière, des logos partenaires, ses réseaux sociaux.
- Changer de modèle d'un clic (moderne, compact, horizontal, barre latérale...) ou composer le sien.
- Ajouter un bouton « Faire un don » ou « Adhérer » si votre association en a besoin.
- Copier le HTML pour le coller dans sa messagerie.
- Préparer aussi une carte de visite recto verso, exportable en PDF.
- Enregistrer plusieurs signatures, pour toute l'équipe.

Tout reste dans votre navigateur. Il n'y a pas de serveur, pas de compte, et rien n'est envoyé nulle part.

![La carte de visite](docs/carte-de-visite.png)

## Le lancer chez vous

Il faut Node.js (version 20 ou plus récente).

```bash
npm install
npm run dev
```

Puis ouvrez http://localhost:3000.

Quelques autres commandes utiles :

```bash
npm test           # lance les tests
npm run build      # fabrique la version à mettre en ligne
npm run build:mac  # application macOS
npm run build:win  # application Windows
```

La marche à suivre pour les applications de bureau est dans `GUIDE_CREATION_EXECUTABLES.md`.

## L'adapter à votre association

Les signatures, logos et bannières qui s'affichent au départ sont des exemples inventés. Pour mettre les vôtres :

- `types.ts` contient les données de départ et les signatures d'exemple.
- `components/Editor/logoPresets.ts` pour vos logos.
- `components/Editor/bannerPresets.ts` pour vos bannières et leurs liens.
- `components/Editor/aiMetadata.ts` pour associer vos logos au nom de votre structure.

Un détail sur les polices : le fichier `index.html` appelle des kits Adobe Fonts qui appartiennent à Loyus Création. Sur votre propre site, remplacez-les par les vôtres ou retirez-les, l'éditeur se rabattra sur une police standard.

Pensez aussi à ne jamais mettre de vraies adresses mail, de numéros ou de logos privés dans une copie publique du projet.

## Un coup de main ?

Si vous voulez signaler un bug, proposer une idée, ou adapter l'outil pour une autre association, ouvrez un ticket. Tout est expliqué dans [CONTRIBUTING.md](CONTRIBUTING.md). On est une petite équipe, donc les demandes courtes et précises sont les plus faciles à traiter.

## Qui est derrière

Le projet est fait par Loyus Création, graphiste et chargé de communication à la Compagnie Déracinemoa. Je ne suis pas développeur de métier, alors le gros du travail a été de comprendre ce qu'il fallait : recenser les besoins de l'équipe, chercher comment les signatures se comportent d'une messagerie à l'autre, et tester chaque version avant de la publier.

Pour l'écriture du code, je me suis aidé de Google AI Studio au début, puis de Claude. Les choix, la recherche et les essais, c'est moi.

C'est le premier d'une série d'outils gratuits qu'on veut ouvrir aux petites structures culturelles.

## Licence

[MIT](LICENSE). Vous pouvez l'utiliser, le modifier et le partager librement, dans une association comme dans une entreprise.
