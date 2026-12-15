# THREEDITRON production launch checklist

## Remediation decision · 14 December 2026

| Launch mode | Decision | Gates still open |
| --- | --- | --- |
| Catalogue only | **Hold pending staging sign-off.** | Safe catalogue behaviour is verified locally. Validate the exact deployment, published products, contact form to an approved inbox/workflow, customer-facing disclosures, accessible UX targets and admin access before exposing the public domain. |
| Full e-commerce | **Hold.** | Razorpay test-mode provider round trip, D1 rollout and recovery, invoice and tax verification, SMTP delivery, R2/Sheets validation, refunds and remaining operational controls. This release deliberately rejects live Razorpay credentials. |

### Catalogue-only configuration

1. Create a protected Vercel preview, isolated Render service, D1 staging database, catalog-image R2 bucket and private customer-design bucket. Use Node 22 for the deployment candidate and re-run the tests there. The local machine ran Node 20.20.2 and a graphics dependency declared Node 22.
2. On the Next preview set `FEATURE_REGISTRATION=false`, `FEATURE_CUSTOMER_LOGIN=false`, `FEATURE_CHECKOUT=false`, `FEATURE_PAYMENTS=false`, `FEATURE_STL_UPLOADS=false` and `FEATURE_QUOTES=false`. Set the public API URL to the Render preview. Set `CATALOG_WORKER_URL` and a preview-only `CATALOG_WORKER_SECRET` in the Next secret store. Mirror the relevant flags on Render and the Worker. Rebuild Next after changing feature flags so static page controls reflect the new settings.
3. In Render inject a persistent staging `DATABASE_PATH`, a random `JWT_SECRET`, exact comma-separated allowed `ORIGINS`, and a test Google Sheets service account and sheet for contact enquiries. Verify contact submission, operations access, alerts, customer-data handling and recovery. Admins still sign in through the protected login route with an operator-provisioned role. The public menu hides account controls while customer login is off.
4. Review the Worker’s existing schema and migration ledger before applying additive migrations in staging. The repository includes a fresh-catalogue baseline for disposable D1. Seed approved products through admin tools. Verify publish/unpublish, images and stock before relying on the Worker as the sole public catalogue source. Do not apply migrations to production during this audit.
5. Only set `FEATURE_WHATSAPP_ENQUIRIES=true` after confirming the number in `BUSINESS_WHATSAPP_NUMBER` in international digits. Until then, enquiries use the contact form. Populate `BUSINESS_SUPPORT_EMAIL` and `BUSINESS_SUPPORT_PHONE` only after approval. Run the browser suite on staging, review Lighthouse failures, test DNS/TLS and redirects, and obtain explicit public deployment approval.

### Payment and GST staging configuration

1. In Razorpay **Test Mode**, create a test key and put its ID and secret in `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Set `RAZORPAY_PAYMENT_MODE=test`. Create a separate strong webhook secret, store it in `RAZORPAY_WEBHOOK_SECRET`, and configure `payment.captured` at `https://<preview-host>/api/webhooks/razorpay`. Verify captures against the matching D1 intent. Leave live credentials outside the test environment. [Razorpay integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/)
2. Set `CHECKOUT_PRICING_POLICY` in the Worker staging environment. This purely provisional example uses the 18% test rate and inclusive shipping tax. `productTaxes` is keyed by the D1 product ID and accepts `gstBps` and an approved `hsn`. `discounts` maps approved codes to integer basis points. Free standard shipping uses the discounted product subtotal and includes exactly ₹999. Owner and CA approval are still required for that eligibility choice, product-specific rates, HSN/SAC, shipping tax, address/place-of-supply validation, rounding and invoice rules.

```json
{
  "supplierStateCode": "20",
  "taxMode": "inclusive",
  "gstByCategory": {
    "designs": 1800, "filaments": 1800, "microcontrollers": 1800,
    "sensors": 1800, "motors": 1800, "power": 1800
  },
  "productTaxes": {},
  "discounts": {},
  "shipping": {
    "standard": { "pricePaise": 7900, "freeAtPaise": 99900, "gstBps": 1800, "taxMode": "inclusive" },
    "express": { "pricePaise": 14900, "gstBps": 1800, "taxMode": "inclusive" }
  }
}
```

3. Enable customer login, checkout and payments only on the isolated preview, and complete a controlled verified customer signup before testing. Apply `0004_checkout_intents.sql` and `0005_order_paise.sql` with a D1 restore checkpoint, verify the reservation sweep, and reconcile late or mismatched captures with `checkout_captures.disposition = 'review'`. A review case must not trigger fulfillment or automatic refund. Test the manual refund procedure in Razorpay Test Mode. Obtain explicit approval before designing live activation.
4. Validate the registration certificate supplied by the owner for K S KAMAL KUMAR, trading as THREEDITRON, sole proprietorship, regular GST registration, Jharkhand state code 20, Jamshedpur PIN 831009. Verify active registration and CA-approved tax rates, place of supply, shipping tax, HSN/SAC, invoice numbering, invoice records and any e-invoicing applicability. The checkout snapshot and quotation PDF are not statutory invoices. [CBIC invoice rules](https://cbic-gst.gov.in/gst-invoice-rules.html)

### Email, quotation and storage staging configuration

- **Hostinger.** Generate an SMTP app password for the real mailbox in hPanel and put it in `SMTP_PASS` along with `SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=465` and the real mailbox address in `SMTP_USER`. Use the parent admin mailbox while orders is an alias. If the sender must be `orders@threeditron.com`, provision that address as a full mailbox and use its own app password. Verify DNS provider records against Hostinger’s current MX, SPF, DKIM and DMARC values. Verify actual message headers and inbox placement with a controlled recipient before changing sender settings in production. [Hostinger app passwords](https://www.hostinger.com/support/how-to-create-an-app-password-for-hostinger-email/) · [Alias limitations](https://www.hostinger.com/support/how-to-send-emails-from-an-email-alias-using-hostinger-mail-web-app/) · [Hostinger DNS setup](https://www.hostinger.com/support/8671319-set-up-a-domain-for-hostinger-email-manually/)
- **Test jobs.** Set `ORDER_EMAIL_TEST_RECIPIENT`, a random `ORDER_EMAIL_JOB_SECRET` of at least 32 characters and HTTPS `SITE_ORIGIN` on Next. Schedule an authenticated `POST /api/order/complete` with that secret as a bearer credential, and monitor retries and claims. On Express use `AUTH_EMAIL_MODE=test` and `AUTH_EMAIL_TEST_RECIPIENT` for account links. Set `QUOTE_EMAIL_TEST_RECIPIENT`, a separate `QUOTE_JOB_SECRET`, and an isolated tab name in `QUOTE_SHEET_TAB`. Schedule authenticated `POST /api/uploads/jobs` and monitor failed jobs. SMTP leases reduce concurrent duplicates. Recipient acceptance followed by an interrupted database acknowledgement can still result in a retry.
- **STL storage.** On Express supply a scoped `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ACCOUNT_ID`, private `R2_BUCKET_NAME`, and a distinct `STL_UPLOAD_SECRET` of at least 32 characters. Approve staging origin CORS for PUT and the signed headers. Enable STL and quotation flags on the appropriate preview services. Set `STL_QUOTE_POLICY` with approved test values for `materialPaisePerGram` keys 1–4, `shippingPaise` keys 1–3 and a `shellMm` estimate. Validate expired URLs, private reads, binary and ASCII upload, R2 writes and Sheets row updates with this bucket and service account. [R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/)
- **Retention.** After explicit policy approval, configure 24-hour lifecycle rules for `pending-stl/` and temporary previews, and 30 days for unaccepted `customer-designs/`. Implement order-linked retention and holds separately before moving accepted designs to a 90-day-after-completion policy. Test a deletion request within seven working days, preserve required records and ensure customer designs are never reused, sold, publicly disclosed or used for AI training without permission. No automated deletion was enabled on existing data. [R2 lifecycle rules](https://developers.cloudflare.com/r2/buckets/object-lifecycles/)

### Business sign-off

| Item | Status |
| --- | --- |
| Entity and registered address | Owner supplied from the certificate. Active registration and public disclosure requirements still need verification. |
| GST, invoices and place of supply | CA approval and approved invoice implementation pending. No live payments. |
| Shipping and delays | Proposed pan-India coverage. Ready stock 1–3 working days to dispatch, made to order 3–7, customized 3–10, and transit 3–7 after dispatch. Local pickup by arrangement, no initial COD, and manual heavy/oversize pricing. Owner approval and customer-facing policy pending. |
| Returns and refunds | Owner proposed a 7-day standard return request window, replacement/refund for wrong/defective/damaged items, no change-of-mind returns for custom items, cancellation conditions before production, 5–7 working day refund target after approval, and seller-paid seller-fault returns. Publish approved wording that preserves statutory rights. |
| Privacy, terms, custom orders and grievance | Pending approved wording and grievance officer, email, phone and hours. No placeholders published. |
| Product disclosures and licensing | Populate verified materials, dimensions, stock, safety information and commercial rights for all displayed models, including the hero asset. |
| STL and statutory record retention | Proposed periods above, with owner/legal approval, lifecycle setup, and verified restore/deletion procedure still pending. |

### Credential handling and rollback

Current tracked source and credential-like filenames were checked without printing values. No matching private key or live Razorpay token was identified in the checked source paths. That limited scan cannot establish historical or deployed secret exposure. If a credential was published, revoke it at the provider, generate a replacement in each environment, install it in the secret store and verify service health. For JWT rotation, invalidate active sessions. For a webhook rotation, reconcile outstanding events according to provider guidance. Rotate Worker bearer, R2, Sheets and SMTP credentials independently, monitor old-key use, and avoid copying secrets between environments.

Keep the audit deployment disabled until approved. Record the exact Vercel, Render and Worker revisions; preserve payment/quote/outbox records during rollback, and turn off checkout before reverting. Restore only from an authorized, rehearsed backup into an isolated destination before promoting it. A fresh disposable SQLite boot and D1-style SQLite batch test are not a hosting backup/restore test.

## Initial audit baseline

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
