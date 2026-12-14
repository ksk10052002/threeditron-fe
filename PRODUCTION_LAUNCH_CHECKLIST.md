# THREEDITRON production launch checklist

**Gate on 14 December 2026 · HOLD LAUNCH**

Passed refers to a named local verification. Failed means a known gate violation. Blocked means the check requires an environment, permission, secret or fixture. Pending means the work is identifiable but incomplete. Not applicable covers technology or flows absent from this implementation.

| Requirement | Status | Evidence or exit criterion |
| --- | --- | --- |
| Local audit branches and preserved frontend work | Passed | Both repos have `pre-production-audit`. Implementation commits contain audit paths only. |
| Clean production candidate | Pending | Review pre-audit edits, build from exact intended commits and compare immutable deployment artifacts. |
| Next compile, TypeScript and route serving | Passed | Production build and 29 production HTTP checks passed on loopback. |
| Backend compile/start and migrations | Passed | Syntax and clean disposable SQLite startup passed. Backend has no separate compile script. |
| Repository-wide lint | Failed | 25 errors and 19 warnings. Fix without disabling checks. |
| Dependency security | Failed | Resolve and rescan critical/high findings in both lockfiles. |
| Navbar, home, about/services/contact, catalog and E2E search | Blocked | Run in browser at all target widths. Decide whether a dedicated About route is required. |
| Shop filters, sorting, variants, cart controls, disabled stock and product pictures | Blocked | Stage contract tests for static and Worker products and run desktop/mobile browser workflows. |
| Login, signup, duplicate signup, logout and token expiration | Passed | Isolated Express suite. |
| Browser session after refresh and Vercel-to-Render auth in staging | Blocked | Verify HTTPS proxy cookie flags and supported origins on the real preview domain. |
| Password reset, email verification, revocation and abuse throttles | Failed | Implement and verify safe recovery and session lifecycle. |
| Admin checks and customer isolation | Blocked | Local anonymous/customer denial passed. Review existing admin roles and test inter-customer record boundaries. |
| Product/project CRUD, publish state, images, stock, admin orders and notifications | Blocked | Requires staging admins, a non-production bucket and a disposable catalog. |
| Discounts, coupons, variants and customer/quote administration | Pending | Confirm release scope, resolve the admin Dashboard and Users links, and test the approved management flows. |
| Server-authoritative order pricing, tax, discounts and shipping | Failed | Use canonical catalog/order intent values and reject mismatches in test-mode integration. |
| Captured payments, ownership, dedupe, webhook and refunds | Failed | Signature check exists. Persist only verified capture against the intent and test failures, cancellation and retries. |
| Stock reservation, concurrent sales and fulfillment | Failed | A limited stock fixture must show a consistent reservation and final stock under concurrency. |
| Test-mode checkout journey through order history and admin | Blocked | Configure Razorpay test credentials and isolated catalog and account data after the payment gates close. |
| Public tracking privacy and private URL indexing | Passed | Worker/proxy allowlists, no-store and local private headers verified. |
| Customer file limits, type/content verification and R2 access | Failed | Add upload intents, lifecycle cleanup, ownership verification and size limits. Verify R2 policies on staging. |
| ASCII/binary STL, malformed files, preview, dimensions and slicing accuracy | Blocked | Run known geometry and print specimens in browser and server fixtures. |
| Quote calculation authority, ID, duplicate protection and PDF | Failed | Server-controlled estimates and idempotent quotation records required. Verify print assumptions, PDF pagination and recovery. |
| Google Sheets and production email/attachments | Blocked | Use isolated test Sheets, private R2 and a controlled mail destination. Verify retry behavior. |
| Orders SMTP sender identity and authentication | Failed | Orders alias returned SMTP 535. Provision an authenticated sender and inspect actual message headers. |
| Order/quote/shipping mail delivery, registration/reset mail and SPF/DKIM/DMARC | Blocked | Configure sender DNS and test with controlled inboxes. Confirm which account lifecycle emails are in release scope. |
| Brevo configuration | Not applicable | Active mail paths use Nodemailer/SMTP. |
| Database persistence, uniqueness, backups and restore | Blocked | SQLite mount and D1 migration history require hosting access. Run a restore drill before approval. |
| CSP, HSTS, CORS, CSRF, input/output protection and resource limits | Pending | Local privacy headers and allowed-origin auth regression pass. Verify deployment policy, sizes and rate budgets. |
| Lighthouse, CWV and bundle/asset performance | Blocked | Run at least three representative audits and gather field evidence when available. Target LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 and Lighthouse 90/95/95/95 for performance/accessibility/best practices/SEO. |
| Responsive viewports and accessibility | Blocked | Cover 320, 375, 390, 768, 1024, 1440 and 1920 px with keyboard checks, contrast, assistive tech and reduced motion. |
| Public metadata, canonical URLs, Open Graph and structured product data | Failed | Resolve build warning and correct metadata, price/availability schema and sitemap entries. |
| Actual domain/TLS/redirects, robots and Search Console | Blocked | Local routes served XML. Verify public host redirects, certificates, indexing controls and private route behavior on preview. |
| Indian launch disclosures, GST, grievance, policies and licensing | Pending | Obtain approved entity details and policies, GST and invoice treatment, product warnings/material/dimensions and model licenses. [Consumer Affairs rules](https://consumeraffairs.gov.in/pages/consumer-protection-acts) |
| Data protection, retention and support | Pending | Approve customer disclosure, collection purposes, handling of STL designs, access control and deletion/retention process. [MeitY DPDP rules and timeline](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa?pageTitle=Digital-Personal-Data-Protection-Rules-2025-2) |
| Preview versus production configuration | Failed | Local keys were live. Isolate all provider keys/resources, configure real service URLs and validate required environment values before deploy. |
| DNS, domains, logs, uptime, alerts and rollback | Blocked | Vercel/Render/Cloudflare dashboards, DNS and recovery access were unavailable. Set notification owners and confirm rollback artifacts. |

## Deployment sequence after sign-off

1. Close P0 and P1 launch gates and record evidence against exact frontend, backend and Worker commits. Review the pre-existing local frontend work separately. Keep payments in Razorpay test mode throughout staging.
2. Provision isolated Vercel preview, Render staging, D1, R2, Sheets and mail settings through provider secret stores. Use separate service URLs and keys. Confirm that no localhost URL is embedded in the production frontend and no secret uses a public-prefixed variable. Verify Node, package lockfile installs and the pinned runtime versions in both environments.
3. Take backup checkpoints and test restore on disposable copies before applying reviewed additive migrations. On Render, point `DATABASE_PATH` inside the persistent mount and verify an account survives a controlled redeploy in staging. Capture the D1 schema version and Worker/R2 bindings. [Render persistent disks](https://render.com/docs/disks)
4. Build and deploy staging in dependency order. Apply compatible database migrations, deploy Worker and Express, then deploy the Next preview. Run the full test-mode customer workflow, all HTTP/auth/security gates, and the requested browser/device matrix. Review email headers and automated failure alerts.
5. Obtain explicit approval for production, including environment, deployment SHA, owner and rollback target. Record previous Vercel, Render and Worker revisions. Confirm production price, inventory and fulfillment integration before enabling live checkout.

Expected commands for the current stack are `npm ci` then `npm run build` on Vercel, and `npm ci` then `npm start` on Render with `/wakeup` as a liveness check. Validate these in the provider dashboards and add a readiness check that exercises the database before treating the backend as ready.

## Post-deployment smoke and rollback

- Check the canonical HTTPS host, redirects, public page/catalog rendering, staging-proven login proxy, stylesheet and model delivery, noindex/private redirects, provider health, database connectivity and error rates.
- Perform state-changing order, upload, admin and email checks in the linked staging environment with controlled recipients and test payment keys. Use approved non-destructive live checks for production. Watch for captured payments without orders, unacknowledged webhooks, failed emails and queue backlogs.
- Pause checkout if payments and order state diverge. Preserve request IDs and payment event records. Revert the Vercel deployment and compatible Render/Worker revisions to the recorded last-known-good versions. Reconcile outstanding captures and avoid destructive DB rollback. Restore data only through the tested, authorized recovery procedure. Re-run the read-only smoke and verify monitoring. [Vercel rollback](https://vercel.com/docs/instant-rollback) · [Render rollback](https://render.com/docs/rollbacks)
