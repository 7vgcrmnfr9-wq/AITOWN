# AITOWN — Townsville Command

A local-first command centre combining an Australian pressure-washing CRM, school calendar, sandbox simulator, and a living town interface for six task-focused AI villagers.

## Run locally

Requires Node.js 20 or newer.

```sh
npm install
npm start
```

Open <http://127.0.0.1:4173>. The API starts an empty record store at `data/business-records.json`. If a previous `data/business.json` exists, it is migrated on first launch. Static hosting falls back to browser `localStorage`.

## Features

- Customers, quotes with 10% GST and discounts, accepted quote conversion, jobs, and capped partial payments
- Protected deletion for customers and jobs with linked history
- AUD money and `DD/MM/YYYY` dates
- Business and school Day, Week, Agenda, Combined, School Only, and Business Only calendar views, with `.ics` import/export and clash alerts
- A city-first full-page floating island map with 20 neighborhood homes, parks, roads, and service buildings for Mayor Cleo, sales, dispatch, accounts, school, and the town bulletin
- Six named villagers float over their workplace areas; click one to zoom the island and open their chat, study/work tools, memory panel, and prompt settings
- Upload TXT, Markdown, CSV, ICS, text PDF, DOCX, and image material to Mayor Cleo; review proposed titles, dates, times, and categories before adding them to the calendar
- Six built-in villagers: Blake, Maya, Sam, Professor Nova, Coach Atlas, and Mayor Cleo
- Villager inspector with prompt/model settings, memory panel, optional Chat Completions endpoint, offline demo responses, and a setting to include your profile across agents
- Completion animations with jump/spin, celebratory particles, floating badges, and Web Audio chime
- Isolated 14-day test drive with sample business and school activity plus time-warp controls
- Optional server-side iCloud CalDAV sync for dated jobs, classes, homework, and village events

## Tests and build

```sh
npm test
npm run test:sim
npm run test:icloud
npm run build
```

The simulation suite runs 30 iterations of CRM and school-record invariants. The iCloud suite mocks CalDAV create/update calls. Vite builds `public/` for GitHub Pages, Vercel, and Netlify. Vite was not cached and the package registry was offline in this workspace, so `npm run build` could not be verified locally; CI installs dependencies from `package.json`.

## iCloud Calendar sync

The ignored local `.env` is prefilled with the connected writable calendar URL and iCloud account login. Add an Apple app-specific password to `ICLOUD_APP_PASSWORD` in `.env`, then restart the server. Keep the password there; do not paste it into chat or commit it. New dated wash jobs, classes, homework deadlines, and Mayor Cleo events will then sync to iCloud. Uploaded items are only added after review and approval in the app. For another checkout, copy `.env.example` and set all three values. Static GitHub Pages mode cannot run the credentialed CalDAV bridge.

## Schedule material uploads

Text-like files can be scanned locally for dates without an AI key. PDF and DOCX text extraction uses the local Node server. For AI extraction from text or images, enter an OpenAI API key in any villager inspector; uploaded contents are then sent from the browser to OpenAI. Review every proposed event before adding it. With iCloud CalDAV configured, approved dated items sync automatically from the Node server.

## Deployment

The workflow in `.github/workflows/deploy.yml` builds with the `/AITOWN/` path and deploys `dist/` to GitHub Pages. Enable GitHub Pages with **GitHub Actions** as its build source. Vercel and Netlify configs are included for static deployment; local JSON persistence and CalDAV sync require the Node server.

The app is pushed to [7vgcrmnfr9-wq/AITOWN](https://github.com/7vgcrmnfr9-wq/AITOWN). Current `main` includes the living town and iCloud bridge.

## Implementation scope

The town scene is procedural CSS/isometric art with animated sprites and no external asset dependencies. It is not a Three.js/WebGL scene graph and does not implement physical villager pathfinding. Browser ChatGPT and AI material extraction are optional and send prompts or uploaded contents directly to the configured endpoint; use a backend proxy and secret manager before exposing the app to multiple users.
