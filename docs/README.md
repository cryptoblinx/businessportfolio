# Jose Zancudo, portfolio

One page, English at `/` and Spanish at `/es/`, built with Astro and Three.js.

## Run it

```
npm install
npm run dev          # http://localhost:4321
npm test             # unit tests (Vitest)
npm run test:e2e     # browser tests (Playwright; builds and serves the site itself)
```

## Where things live

- `src/content/copy/en.ts`, `es.ts`: every word on the page. Change text here, never in components.
- `src/content/media.ts`: images, real figures and links. A `null` figure or link shows as a marked gap; fill it in when Jose passes the real value (office numbers, LoRA steps and GPU, label name, YouTube, SoundCloud, Instagram, TikTok).
- `src/scene/`: the 3D brain (pure maths in small files, rendering in `BrainScene.ts`).
- `src/components/`: one component per section.
- `public/games/`: copies of the four games, made by `node bin/sync-games.mjs`. Run it again after changing a game. It never edits the game repos (it only runs Wizard Cat Cafe's own build into its `var/dist`).

## Deploy

Jose deploys with his own Vercel account, from this folder:

```
npx vercel
```

That gives a preview `*.vercel.app` link. `npx vercel --prod` publishes. The domain (josezancudo.com) is connected at the end.

The CSP is enforcing (checked on the 2026-12-05 preview: Cal.com, YouTube and the games raised no reports).
