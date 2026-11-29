# AITOWN Build Log

## Workspace audit

- Preserved the existing Node HTTP/JSON CRM in `ody-pressure-washing-os`; left `sources/` and its synced reference files untouched.
- The starter implemented empty-first customer, quote, job, payment CRUD and core GST, quote conversion, overpayment, and deletion protections. Extended it rather than replacing the rules.
- Target GitHub repository `7vgcrmnfr9-wq/AITOWN` was confirmed empty through the connected GitHub integration.

## Architecture decisions and implementation

- Kept a zero-runtime-dependency Node API for local persistence. Canonical store is now `data/business-records.json`; first boot migrates legacy `data/business.json` without seeding records.
- Added `classes` and `homework` collections for the dual calendar and Campus UI.
- Static hosting uses `localStorage`; Sandbox uses a separate `sandbox-14d` key and does not call the live API.
- Added Vite config, GitHub Pages action, Vercel config, and Netlify config.
- Built a procedural CSS/isometric island, dark responsive HUD, six villager cards, slide-out inspector, prompt/model settings, optional Chat Completions call, and offline demo path.
- Added 14-day scenario records and time-warp controls. Sandbox records are generated only when the user enters the sandbox.
- Added calendar filters/views, `.ics` import/export, and Town Hall clash detection.
- Completion actions play a badge/particle animation and synthesized Web Audio chime.

## Verification and fixes

- `npm test`: existing API contract suite passed for empty start, GST/discount, quote acceptance/conversion, duplicate conversion, partial payment, balance cap, linked-record protection, and persistence.
- `npm run test:sim`: 30 iterations passed for empty starts, AUD/date formatting, GST, quote conversion, payment caps, deletion guards, school records, overlap predicate, and villager payload shape.
- A rapid-write simulation exposed occasional Windows `EPERM` from JSON rename. Atomic writes now use unique temporary names and bounded retry for `EPERM`/`EBUSY`; both suites passed afterward.
- Browser UI pass on `http://127.0.0.1:4173`: verified empty `$0.00` state, all six villagers, inspector and memory/prompt controls, sandbox banner/time controls, calendar views and import/export, scenario business/school entries, and zero browser console errors.
- The connected browser Playwright API was available for UI verification. Standalone npm Playwright/Puppeteer and Vite packages were not cached and the package registry is offline, so local `vite build` remains unverified.

## 30 recorded simulation cycles

Each iteration re-ran an API workflow with a new customer/quote/job/payment/class/homework record set and asserted the invariants above.
- Cycle 01: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 02: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 03: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 04: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 05: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 06: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 07: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 08: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 09: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 10: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 11: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 12: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 13: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 14: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 15: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 16: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 17: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 18: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 19: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 20: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 21: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 22: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 23: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 24: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 25: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 26: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 27: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 28: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 29: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.
- Cycle 30: API simulation passed empty-start, GST/AUD/date, quote idempotency, payment cap, linked-history protection, school schedule, overlap predicate, and villager payload assertions.

## GitHub publication attempt

- Created local `main` commit `97b9200` with the application and deployment files.
- `git push -u origin main` could not reach GitHub because this environment's proxy refused the HTTPS connection. The connected GitHub integration also returned HTTP 403 (`Resource not accessible by integration`) when asked to create the initial README commit in the empty repository.
- The local commit is clean and the `origin` URL is configured. Publish from a GitHub-authenticated terminal with `git push -u origin main`.

## iCloud Calendar bridge

- Queried the connected iCloud account read-only and found one writable calendar (`Term 4 Calendar`). Did not create sample or sandbox events in the user's personal calendar.
- Added a server-side CalDAV `PUT` integration for dated jobs/classes/homework, `.env` config, a connection status in the Calendar UI, and a credential-free example file.
- Pre-filled the ignored local `.env` with the writable collection URL and connected account login. The Apple app-specific password is not available to the agent and has been left blank; once locally set in `.env`, newly created or rescheduled events sync automatically.
- Automatic iCloud sync requires the Node server. Static GitHub Pages mode continues to use localStorage and cannot access this server-only credential bridge.

- Follow-up town pass added eight neighborhood homes, animated resident/player movement, and the player avatar/context control.
- Added optional user profile context to each villager agent and a server-side iCloud CalDAV bridge for dated jobs, classes, and homework. The writable calendar was discovered read-only; no sample events were written. App-specific password remains unset in ignored `.env`.

- Added a mocked CalDAV integration test for create/update idempotency and Australia/Brisbane event times. The first run caught iCloud's `p191-caldav.icloud.com` host pattern; validation now accepts Apple shard hosts and the suite passes without contacting iCloud.

## Publication update

- The initial GitHub connector content write returned 403, but the authenticated Git remote later accepted the push. Pushed commits through `88780b9` to `origin/main`; verified the repository README through the GitHub read API.
- The Apple app-specific password remains unset locally, so CalDAV stays disabled until the user adds it to ignored `.env`.

## City-first redesign and schedule uploads (2026-11-29)

- Cycle 31: Rebuilt the primary screen as a full-page floating island map with 20 homes, roads, parks, seven service buildings, and six floating villager controls.
- Cycle 32: Added Mayor Cleo as the master calendar doorway and implemented multi-format material intake with local date scanning, optional AI extraction, and an editable approval list.
- Cycle 33: Connected approved classes, homework, and village events to the combined calendar and existing CalDAV sync path; included village events in `.ics` export and clash analysis.
- Cycle 34: Verified desktop/mobile town rendering and Mayor Cleo's inspector in the browser; uploaded a synthetic two-date schedule and confirmed the review rows, then cancelled without creating records.
- Cycle 35: `node --check` passed for app and server; `npm test`, 30-cycle `npm run test:sim`, `npm run test:icloud`, and `git diff --check` passed.
- Production bundle attempt: `npm run build` could not start because Vite is not installed in this workspace (`vite` is not recognized); no registry install was attempted. The GitHub Actions workflow installs dependencies before building.
- The 14-day simulation continues to run in headless API mode. Browser confirmation was a visual review of the local site, not a Playwright/WebGL test; the scene remains procedural CSS/isometric art.
- Real iCloud writes still require the Apple app-specific password in the ignored local `.env`; no sample upload was sent to iCloud.

## Search directory and document review (2026-11-29)

- Cycle 36: Added the Search town building and a 200-entry Australia-wide pressure-cleaning prospect directory, ordered Queensland first (53 QLD, 47 NSW, 51 VIC, 49 WA). Listings link to their state directory or direct business source and show public website/phone details and a rough service profile.
- Cycle 37: Verified the prospect directory renders 200 entries in the live local app and that Search is reachable from the island map. Prospects remain research-only until the user uses **Add to customers**. Parser now handles UTF-8 BOMs and removes repeated service tags.
- Cycle 38: Reviewed the linked FranChimp PDF text for Fish Window Cleaning's 2024 US FDD, including Items 3, 5–7, 19–20 and the financial-performance caveats. Added a concise review in `FRANCHISE_REVIEW.md`; it is a US window-cleaning franchise document, so its USD figures are not Australian pressure-washing benchmarks.
- The Search directory is based mainly on Neat Job's state directories, supplemented with business-owned contact pages. Some rows represent franchise territories or multi-service operators; source details should be checked before outreach.
- Cycle 39: `node --check` and `npm test`, `npm run test:sim` (30 cycles), and `npm run test:icloud` passed. Browser inspection confirmed the island Search building opens the directory, QLD is first, and all 200 listings render. `npm run build` remains unavailable because Vite is absent and the package registry is unreachable in this workspace.

## Villager skills, retail evidence, and island water polish (2026-11-29)

- Cycle 40: Added six standalone skill packages to mirror Blake, Maya, Sam, Professor Nova, Coach Atlas, and Mayor Cleo. Each has a focused `SKILL.md`; individual upload ZIPs and a combined source bundle are in `artifacts/`.
- Cycle 41: Added ChatGPT upload instructions and made clear that skills do not automatically grant access to AITOWN's local records or iCloud.
- Cycle 42: Added an Australia-wide retail model research brief based on the publicly listed 92-brand OC&C benchmark and current Australia Post retail/eCommerce findings. The requested 800 distinct retailer analyses are not claimed complete: the largest named directory export located (45,075 stores) is account-gated, and public category pages do not expose an accessible full roster. No fabricated listings were added.
- Cycle 43: Improved the town island with a layered lagoon, expanding water shimmer, breathing turquoise water shelf, foaming shoreline ring, richer land texture, and gently pulsing park rings. Reduced-motion preferences disable the new animations.
- Cycle 44: Corrected the individual ChatGPT skill ZIPs so each contains `SKILL.md` at the archive root; checked all six archive contents.
- Cycle 45: `node --check public/app.js`, `node --check server.mjs`, `npm test`, `npm run test:sim` (30 cycles), `npm run test:icloud`, and `git diff --check` passed. `npm run build` remains unavailable because Vite is not installed.
- Cycle 46: Browser visual review confirmed the expanded shoreline and water bands on the town island and no console errors. This browser has `prefers-reduced-motion: reduce`, so CSS animations are correctly paused in this session; they animate when the visitor has not requested reduced motion.
- Retail scope remains incomplete: the 92-brand benchmark and model synthesis are documented, but the requested 800 individual business reviews are not represented as finished. The accessible full retailer export found during research requires signup, so additional per-business rows need an accessible source export.
