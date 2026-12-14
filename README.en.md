# Loyus Signature

A free, open-source email signature editor. You fill in your details, tweak the look, and paste the result into Outlook, Gmail or Apple Mail.

[**Try the demo**](https://loyus.github.io/Signator/) · [Version française](README.md)

The interface is in French for now.

![The editor in action](docs/demo.gif)

## Why we built it

Compagnie Déracinemoa is a street theatre company based in Metz and Nancy, in France. We send a lot of email: programming, partners, press, volunteers. Everyone had their own signature, with logos of different sizes and links that broke from one email client to another.

We looked for a tool that costs nothing and doesn't ask you to create an account. We couldn't find one, so we made it. The whole team uses it now, and since we're surely not the only small association in this situation, we're sharing it.

![A signature in an email](docs/mise-en-situation.png)

## What you can do

- Type your name, job title and contact details and watch the signature update live.
- Add a photo, a banner, partner logos and social links.
- Switch layouts in one click (modern, compact, horizontal, sidebar...) or build your own.
- Add a "Donate" or "Join us" button if your association needs one.
- Copy the HTML and paste it into your email client.
- Make a double-sided business card too, and export it as a PDF.
- Save several signatures for the whole team.

Everything stays in your browser. There is no server and no account, and nothing is sent anywhere.

![The business card](docs/carte-de-visite.png)

## Run it yourself

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

A few other commands:

```bash
npm test           # run the tests
npm run build      # build the version to put online
npm run build:mac  # macOS app
npm run build:win  # Windows app
```

Steps for the desktop apps are in `GUIDE_CREATION_EXECUTABLES.md`.

## Make it yours

The signatures, logos and banners you see at first are made-up examples. To use yours:

- `types.ts` holds the starting data and the example signatures.
- `components/Editor/logoPresets.ts` is for your logos.
- `components/Editor/bannerPresets.ts` is for your banners and their links.
- `components/Editor/aiMetadata.ts` links your logos to your organization's name.

One note about fonts: `index.html` loads Adobe Fonts kits that belong to Loyus Création. On your own site, swap them for yours or remove them, and the editor will fall back to a standard font.

Also, never put real email addresses, phone numbers or private logos in a public copy of the project.

## Want to help?

If you want to report a bug, suggest an idea, or adapt the tool for another association, open an issue. It's all explained in [CONTRIBUTING.md](CONTRIBUTING.md). We're a small team, so short and specific requests are the easiest for us to handle.

## Who is behind it

The project is made by Loyus Création, graphic designer and communications officer at Compagnie Déracinemoa. I'm not a developer by trade, so most of the work was figuring out what was needed: listing the team's needs, researching how signatures behave from one email client to another, and testing every version before publishing it.

For writing the code I used Google AI Studio at first, then Claude. The decisions, the research and the testing are mine.

It's the first of a series of free tools we want to open up to small cultural organizations.

## License

[MIT](LICENSE). Use it, change it and share it freely, in an association or a company.
