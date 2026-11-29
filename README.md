# AITOWN — Townsville Command

A local-first command centre combining an Australian pressure-washing CRM, school calendar, sandbox simulator, and a town island interface for six task-focused AI villagers.

## Run locally

Requires Node.js 20 or newer.

```sh
npm install
npm start
```

Open <http://127.0.0.1:4173>. The API server starts with an empty record store at `data/business-records.json`. If a previous `data/business.json` exists, it is migrated on first launch. For GitHub Pages or another static host, CRM and school records fall back to browser `localStorage`.

## Features

- Customers, quotes with 10% GST and discounts, accepted quote conversion, jobs, and capped partial payments
- Protected deletion for customers and jobs with linked history
- AUD money and `DD/MM/YYYY` dates
- Business and school calendar with Day, Week, Agenda, Combined, School Only, Business Only, and `.ics` import/export
- Conflict alerts when a scheduled wash overlaps a school class
- Town Square, Pressure Wash, Client Cove, and Campus represented on a procedural island scene
- Six built-in villagers: Blake, Maya, Sam, Professor Nova, Coach Atlas, and Mayor Cleo
- Villager inspector with prompt/model settings, memory panel, optional Chat Completions endpoint, and offline demo responses
- Completion animations with jump/spin, celebratory particles, floating badges, and Web Audio chime
- Isolated 14-day test drive with sample customers, jobs, payments, classes and homework, plus clock controls

## Tests and build

```sh
npm test
npm run test:sim
npm run build
```

The simulation suite runs 30 iterations of the Australian CRM and school-record invariants. `npm run build` uses Vite and is also run by the GitHub Pages workflow. This workspace had no cached Vite package and no registry access during implementation, so the local Vite build could not be installed or run; CI will install it from the package manifest.

## iCloud Calendar sync

The local server can push dated jobs, school classes, and homework deadlines to iCloud Calendar through CalDAV. The ignored local `.env` is prefilled with the connected writable calendar URL and account login. Set `ICLOUD_APP_PASSWORD` there to an Apple app-specific password, then restart the server. Keep the password in `.env`; do not paste it into chat or commit it. For another checkout, copy `.env.example` and provide all three values. The Calendar page shows whether sync is configured. Static GitHub Pages cannot run this private credential bridge.

## Deployment

The GitHub Pages workflow in `.github/workflows/deploy.yml` builds `public/` with the `/AITOWN/` base path and deploys `dist/`. Enable GitHub Pages with **GitHub Actions** as its build source in repository settings. The repo can also be imported into Vercel or Netlify; the supplied config publishes the same static build. Static hosting uses browser-local storage; the Node API and JSON file are available only when running the local server.

The target GitHub repository is `https://github.com/7vgcrmnfr9-wq/AITOWN`. If the initial push cannot authenticate from this environment, set it as `origin`, then run `git push -u origin main` from a GitHub-authenticated terminal.

## Implementation scope

The island is an original procedural CSS/isometric scene with animated UI sprites and no external asset dependencies. It does not currently use a Three.js/WebGL scene graph, physical villager pathfinding, or a complete multi-user/authenticated production backend. The optional browser ChatGPT connection sends prompts directly to the configured endpoint from the browser; use a backend proxy and secret manager before exposing it to other users.

## Publish to the requested repository

The local `main` commit is ready and `origin` points at the requested empty repository. This session could not push: outbound GitHub HTTPS was blocked by its proxy, and the connected GitHub integration denied writes with HTTP 403. In a terminal with GitHub credentials/network access, run:

```sh
git push -u origin main
```
## iCloud Calendar sync

Copy `.env.example` to `.env` (already excluded from Git) and set the writable iCloud CalDAV collection URL, account email, and an Apple app-specific password. New scheduled wash jobs, classes, and homework deadlines are then written to that calendar from the Node server. The connected iCloud account exposed one writable calendar in this session; this integration uses the iCloud CalDAV bridge and never stores the app-specific password in the browser. Static-only GitHub Pages mode cannot run the private CalDAV bridge.
