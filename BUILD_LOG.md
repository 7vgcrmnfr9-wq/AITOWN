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
