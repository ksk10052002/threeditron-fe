# Pre-production audit changelog

## Remediation · 14 December 2026

- **Checkout and Worker.** Replaced client-authoritative checkout with server pricing, configurable delivery and GST, inventory reservations and durable order intents. Added captured-payment verification, signed webhook reconciliation, idempotent persistence and a test-recipient order email outbox. Added additive catalog, checkout and integer-paise migrations.
- **Backend accounts.** Persisted sessions with expiry and revocation, bounded login and recovery requests, one-use reset and verification tokens, and an admin-only paginated customer directory. Added independent backend registration, customer-login, STL and quotation gates.
- **Quotations.** Added bounded STL validation, short-lived upload capabilities, server estimates, durable quote records, deterministic Google Sheets write jobs, and protected PDF download and test mail jobs. Retired the unverified alternate quotation handlers.
- **Catalogue-only mode.** Added independent feature settings and protected route checks, in-stock cart gating, published-catalogue queries, customer-facing enquiries and configurable contact publication. Kept the brand animation and interactive dragon.
- **SEO and performance.** Corrected public canonical metadata and sitemap, added publisher-backed product structured data, expanded private indexing headers, rendered catalogue results on the server, and deferred the hero scene and checkout script.
- **Dependencies and tests.** Upgraded Next.js and Nodemailer, applied compatible registry fixes, resolved lint errors without disabling rules and added frontend, Worker, backend and Playwright fixture coverage. Tests exercised the proposed tax and shipping settings without using live credentials.
- **Configuration and open work.** Added `env.example` and `wrangler.toml.example` and provider setup in the launch checklist. Live payments, invoices, provider round trips, refunds, buffer-free delivery guarantees, production data retention, verified business support details and deployment remain gated.

## 14 December 2026

Both repositories were audited on local `pre-production-audit` branches. No push or deployment was performed. The pre-existing frontend changes and untracked assets were kept outside the audit implementation commit.

### Frontend and Worker · `9760bbd`

| Files | Change |
| --- | --- |
| `app/components/StatsSection.tsx`, `app/shop/data.ts` | Removed unsupported stat counter props, rendered the stat value and fixed an invalid product image entry and path. |
| `app/shop/layout.tsx`, `app/track-order/page.tsx` | Added loading boundaries for query-based pages and cancelled stale tracking requests. |
| `app/api/orders/track/route.ts`, `catalog-worker.js` | Limited tracking to shipment fields, kept the proxy response private and filtered courier links to HTTPS. |
| `next.config.ts` | Added `nosniff`, private-page `noindex` and a strict private-page referrer setting. |
| `lib/catalog.ts`, `lib/admin-auth.ts` | Bound upstream catalog and user-introspection requests with deadlines. |
| `app/CustomerDetails/page.tsx` | Stopped quote submission on failed file upload and removed client logs containing upload details. |
| `app/Contact_Us/ContactForm.tsx` | Kept user input on errors, presented accessible feedback and disabled submit while the request is pending. |
| `tests/pre-production.test.mjs` | Added eight tests for tracking data minimization, error handling, private routes and anonymous access. |

### Backend · `447893a`

| Files | Change |
| --- | --- |
| `src/controllers/auth/login.js` | Removed automatic admin assignment from public registration, validated signup fields, normalized emails, standardized invalid sign-in responses and removed cookie logging. |
| `src/db/client.js`, `.gitignore`, `src/db/migrations/0000_optimal_sugar_man.sql`, `src/db/migrations/meta/{0000_snapshot.json,_journal.json}` | Tracked the existing migration and added optional `DATABASE_PATH` for a persistent mount. No data migration ran on any user database. |
| `src/routes/upload.js`, `src/controllers/quote.js` | Removed raw quotation logs. |
| `src/services/{contactSheet,googleSheet}.js` | Append form input as raw Google Sheets cell values. |
| `package.json`, `tests/auth.test.js` | Added the Node test runner command and nine isolated tests using a newly created SQLite fixture. |

### Configuration, dependencies and verification

No application dependencies or lockfiles changed. The registry audit findings require a separate reviewed upgrade and reachability check. The tested frontend build used the current worktree, including preserved pre-audit edits. The exact clean release candidate must be rebuilt after those edits are independently reviewed and included or excluded.

Auth and tracking privacy fixes are verified locally. R2 and Sheets verification, SMTP sender provisioning, authoritative payment and inventory, full lint, responsive accessibility, policy approval, production security configuration, and deployment access remain open. The frontend audit contains the issue owners’ verification criteria and the launch checklist groups the remaining gates.
