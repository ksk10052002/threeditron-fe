# THREEDITRON test report

14 December 2026 · Windows · Node.js 20.20.2 · local audit branches

## Counts and build gates

| Executed suite | Total | Passed | Failed | Runner skips |
| --- | ---: | ---: | ---: | ---: |
| Frontend/Worker audit regressions | 8 | 8 | 0 | 0 |
| Express auth and permission integration | 9 | 9 | 0 | 0 |
| Production-build HTTP smoke | 29 | 29 | 0 | 0 |
| **Total** | **46** | **46** | **0** | **0** |

Test counts include the final result per case. Build, lint, advisory scans and checks without an executable environment are reported below. Twelve groups were blocked or not run, as enumerated under Coverage gaps.

| Independent check | Baseline | Final |
| --- | --- | --- |
| Frontend production build | Compilation completed but TypeScript failed at `StatsSection.tsx:42`. | **Passed.** 39 static generation tasks completed. Middleware deprecation and metadata-base warnings remain. |
| Frontend TypeScript check | Three errors in `StatsSection.tsx` and `app/shop/data.ts`. | **Passed.** `node node_modules/typescript/bin/tsc --noEmit --incremental false`. |
| ESLint | 25 errors and 19 warnings. | **Failed repository-wide.** 25 errors and 19 warnings. The 12 audited frontend files had zero errors and four existing warnings. |
| Static source and image inventory | — | Parsed 105 JS/TS source files across the application and Express source folders. Of 95 distinct literal local image references, 91 exist and four absent references belong to the unused stats component. Runtime/remote assets need browser verification. |
| Backend build | Express has no separate compile/build script. All 25 application JavaScript files passed syntax checks. Startup passed with a copied source fixture and the local migration files. | **Operational build substitute passed.** Backend booted with a newly initialized disposable SQLite database and returned HTTP 200. Backend package now has an executable `npm test` suite. |
| Production dependency audit | npm production-scope advisory scan. | **Failed gates.** Frontend 2 critical, 7 high, 2 moderate. Backend 1 critical, 1 high, 10 moderate. These are package findings, with runtime reachability pending. No forced upgrade applied. |
| Source security review | OWASP-aligned static review of auth, payment, order, template, upload, query and configuration boundaries. | See open and fixed findings in the [audit](PRE_PRODUCTION_AUDIT.md). No exploit payloads or production security probes were executed. |

## Executed workflow evidence

- **Tracking and privacy.** Worker tests check authorization, absent record, and the response field list. Next handler tests check missing link parameters, catalog failure, legacy response filtering and no list request for an anonymous customer. Private HTTP routes expose `noindex` and suppress referrers.
- **Authentication.** The Express suite used the real server, JWT, bcrypt and SQLite with synthetic credentials. It covers customer signup, mixed-case duplicates, invalid and overlong inputs, valid and invalid login, authenticated session persistence, missing/invalid/expired tokens, user-only admin denial, logout cookie expiry and configured credentialed CORS preflight. No actual account was touched.
- **HTTP smoke.** A locally served `next start` build on loopback used a mock catalog. Responses were checked for home, services, contact, shop/shop search shell, product detail, projects/project detail, STL, customer details, login, signup, checkout and outcome pages, order history shell, tracking, catalog APIs, XML and robots files, a GLB asset, and a missing-page response. Anonymous admin calls were denied and the admin page redirected to login. HTTP success is a routing check, with browser interaction reported separately.
- **Earlier checkout email evidence.** A controlled Gmail test before the audit received an order sample from the admin mailbox. A later localhost test tried to authenticate with the orders alias, returned HTTP 500 and logged SMTP `535 5.7.8`. The audit sent no live messages and did not initiate a payment.

### Re-run

```text
Frontend repository
node --test tests/pre-production.test.mjs
node node_modules/typescript/bin/tsc --noEmit --incremental false
npm run build
npm run lint
npm audit --omit=dev

Backend repository
npm test
npm audit --omit=dev
```

The backend test creates a temporary database and copies the checked-in migrations. On managed Windows, `THREEDITRON_TEST_TMP` can name a writable scratch directory if temporary-folder access is restricted. The local smoke harness used a mock service, no provider credentials and no writes to site data.

## Performance

Single sequential loopback sample after a local production build. Timings include full response-body reads with an already-started process and mock catalog. Asset and HTML sizes are uncompressed response bytes.

| Request | Duration | Body |
| --- | ---: | ---: |
| Home | 30 ms | 126,015 B |
| Shop | 10 ms | 50,894 B |
| Product detail | 98 ms | 57,616 B |
| STL calculator | 12 ms | 55,915 B |
| Checkout | 10 ms | 50,602 B |
| GLB model | 113 ms | 3,124,140 B |

Lighthouse, LCP, INP, CLS, GPU cost, browser bundle execution, field performance, CDN performance, database concurrency and Render cold starts remain unmeasured. Local HTTP timings cannot establish the performance targets.

## Coverage gaps

| Group | Status and dependency |
| --- | --- |
| Browser navigation, forms, state, cart, hydration and console | **Blocked.** Browser access host unavailable. HTTP smoke verifies routing only. |
| Responsive 320/375/390/768/1024/1440/1920 and WCAG 2.2 AA | **Blocked.** Needs browser screenshots, keyboard, contrast and assistive-tech checks. |
| Lighthouse and field CWV | **Blocked.** Needs browser tooling and a representative staging or field sample. |
| Customer cart to completed Razorpay payment, callback/webhook/refund paths | **Blocked.** Local configuration uses live keys and there are unresolved payment architecture gates. No real payment initiated. |
| Price, discount, currency, tax and shipping assertions, oversell and retries | **Blocked.** Requires server-authoritative pricing and isolated payment/D1 fixtures. |
| Auth recovery, revocation, production cookie round trip, two-customer isolation | **Pending/blocked.** Recovery flow absent in source. Production origins, DB and accounts not available. |
| Admin catalog/image/variant/stock mutations, order updates, customer/quote/coupon management | **Blocked.** Requires approved staging roles and disposable data. Local denial checks passed. |
| STL valid/invalid binary and ASCII, oversized files, expiration and interrupted upload | **Blocked.** Requires browser and private staging R2. Failure-handling patch built successfully. |
| Quote calculations, real Sheets, browser PDF and email attachment | **Blocked.** Requires trusted sample models and a test spreadsheet/mailbox. |
| Order, quote, registration, reset, admin and shipment mail, DNS authentication | **Blocked.** Known sender login failure, staging mailbox not available, and no complete registration/reset mail flow found. |
| Deployed Vercel/Render/Worker, database restore and DNS/TLS | **Blocked.** Public URLs could not be verified with the browse surface. Hosting dashboards and restore fixtures were unavailable. |
| Legal policies, GST invoices, licensing and privacy | **Pending.** Requires business records and approved policy language. |
