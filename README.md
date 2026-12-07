# Jose Zancudo, portfolio

Source of my personal site: I study how a business works, then build the AI agents and the second brain that run it.

Live at [zancudo-portfolio.vercel.app](https://zancudo-portfolio.vercel.app), in English and Spanish (`/es/`).

## What is in it

- A Three.js hero: a company's departments float around complaining, and as you scroll they organise into a brain whose neurons pass messages to each other.
- My own office, drawn as the system it is: triggers, a task queue, agents with a daily budget, a model gateway, a shared second brain (RAG) and human approval.
- A LoRA training animation, from a character sheet to new images of the same character.
- Four browser games I built (Wizard Cat Cafe, Dominó, Truco and Caída), playable in the page and loaded only when you press play.

## Stack

Astro (static output), Three.js, GSAP ScrollTrigger, Vitest and Playwright. Fonts are self-hosted (Anybody and Martian Mono). Nothing is sent to a server of mine; Cal.com and YouTube load only when you reach or press them.

## Run it

```
npm install
npm run dev          # http://localhost:4321
npm test             # unit tests
npm run test:e2e     # browser tests (builds and serves the site itself)
```

More detail on where things live is in [docs/README.md](docs/README.md).
