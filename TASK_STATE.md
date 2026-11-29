# ODY project checkpoint

## Current state

Started a new local-first application because the expected Phase 2 project ZIP and its source code were not present in the workspace. The unrelated `Customer_Onboarding_Refresh_Project_Brief.docx` and all files under `sources/` were left untouched.

## Implemented

- Node.js local HTTP server and static browser client
- Empty-on-first-run JSON data store for customers, jobs, quotes, and payments
- Customer create, edit, delete, and search
- Job create, edit, delete, scheduling, and statuses
- Quote create/edit with one service line, discount, GST, status updates, and expiry date
- Accepted quote conversion to a job, with duplicate conversion prevention
- Payment records, partial payment balance checking, and dashboard financial totals
- Dark responsive UI with Australian date/currency formatting
- Optional LAN start mode for phone access over the same trusted Wi-Fi

## Known limitations

- This is a clean starter rather than a continuation of Phase 2; original project architecture was unavailable.
- Single-user local operation only; normal start binds to `127.0.0.1`. LAN mode has no login or encryption and is intended only for trusted private Wi-Fi.
- Windows Firewall currently refuses inbound access to the LAN address. A Private-profile, LocalSubnet-only rule on TCP port 4173 must be added from an elevated PowerShell session if phone access is blocked.
- JSON persistence is not safe for simultaneous concurrent writes from multiple clients.
- No included backup/restore workflow, authentication, audit trail, PDF quote, expenses, or analytics exports.
- Quote editor currently handles one line item.

## Next phase

Recover the Phase 2 project ZIP if it exists and reconcile its features/data model with this starter. Then add automated API tests, backup/restore, multi-line quote items and printable quotes, calendar views, follow-ups, expenses, and validation/error coverage.

## Run

Requires Node.js 20+. Run `npm start` from this folder and open <http://127.0.0.1:4173>. For same-Wi-Fi phone access, run `npm run start:lan` and open the PC's Wi-Fi IPv4 address on port 4173. Data is stored in `data/business.json` and starts empty.
