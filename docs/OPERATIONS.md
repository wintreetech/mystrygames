# MysteryVault operations

## Deploy on Render

### Free test Blueprint

1. Commit `render.free.yaml` to your Git repository and push the deployment branch.
2. In Render, choose **New → Blueprint**, connect the repository, and select that branch. Enter `render.free.yaml` in **Blueprint Path**. [Render Blueprint guide](https://render.com/docs/infrastructure-as-code)
3. Confirm the review lists the Free plan for `mysteryvault-test`, `mysteryvault-test-db`, and `mysteryvault-test-limits`, then apply the Blueprint. The build installs dependencies, migrates PostgreSQL, and loads the case catalog. Render generates the session secret and connects both datastores over its private network.
4. When the web service is live, open its Render URL and try **Play a free case**. Add an email provider if you want to test account verification. Live checkout is disabled in this Blueprint.

Each Render workspace can have one active Free Postgres database and one Free Key Value instance. If you already created those resources, use their internal URLs with the manual setup below. Free Postgres expires after 30 days. [Render free plan limits](https://render.com/docs/free)

### Paid Blueprint

1. Push the project source to a Git repository Render can access. If you are using the clean source ZIP, extract it and commit its contents at the repository root. A Render Web Service runs the Next.js server and APIs.
2. In the Render Dashboard, choose **New → Blueprint** and connect the repository and branch that contain `render.yaml`. The Blueprint selects paid plans for a Node.js web service, PostgreSQL and Key Value in Singapore. Review the displayed cost and edit the region on all three resources together before creating them if you need a different region. [Render Blueprint guide](https://render.com/docs/infrastructure-as-code) · [Render pricing](https://render.com/pricing)
3. Apply the Blueprint. Render provides a generated session secret and internal datastore URLs. The pre-deploy step applies migrations and seeds the catalog before the app receives traffic. Open the service’s `onrender.com` URL after the deploy succeeds. Confirm the homepage, `/api/health` and `/play/the-first-clue` load.
4. For verified accounts, email-based password resets and starter credits, add `EMAIL_PROVIDER=resend`, `EMAIL_API_KEY` and a verified `EMAIL_FROM` in the service’s **Environment** panel. For the first admin, add `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` of at least 12 characters, redeploy, confirm sign-in and remove the two seed variables. Keep live checkout disabled until the commercial launch checks below pass.

The default public URL comes from `RENDER_EXTERNAL_URL`. If you add a custom domain, set `APP_URL` to that full HTTPS URL and redeploy. The app uses this URL for account links and browser request validation. The Blueprint creates a fresh database. Migrating existing accounts, saved games, orders or balances requires a PostgreSQL backup and restore.

### Manual Render setup

Create PostgreSQL, Key Value and a **Node Web Service** in the same region. Set `DATABASE_URL` and `REDIS_URL` to the internal connection URLs in the web service’s Environment panel. Also set `NODE_VERSION=24.x`, a generated `AUTH_SECRET` of at least 32 characters, `AUTH_TRUST_HOST=true` and `VALIDATE_PRODUCTION_ENV=true`.

| Web Service setting | Value |
| --- | --- |
| Build Command | `pnpm install --frozen-lockfile --prod=false && APP_URL="${APP_URL:-$RENDER_EXTERNAL_URL}" pnpm build` |
| Pre-Deploy Command on paid plans | `pnpm db:migrate && pnpm db:seed` |
| Start Command | `APP_URL="${APP_URL:-$RENDER_EXTERNAL_URL}" pnpm start --hostname 0.0.0.0` |
| Health Check Path | `/api/health` |

On a Free Web Service, append `&& pnpm db:migrate && pnpm db:seed` to the build command and omit the separate pre-deploy step. Render’s free PostgreSQL expires after 30 days. [Render free plan limits](https://render.com/docs/free) · [Render deploy commands](https://render.com/docs/deploys)

## Staging and production

Deploy to a Node.js-compatible Next.js host with PostgreSQL connectivity, HTTPS and private environment configuration. Provide a stable public `APP_URL`, a unique `AUTH_SECRET` of at least 32 characters and a private `DATABASE_URL`. Configure `REDIS_URL` for shared throttling. Run `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm db:migrate` and a controlled seed for a new installation. Start with `pnpm start`. Set `VALIDATE_PRODUCTION_ENV=true` on production deployments.

Only set `TRUST_PROXY_HEADERS=true` if your boundary proxy overwrites the trusted client IP headers. Apply upstream request-size and time limits. Keep database connections and storage credentials scoped to the app. Configure logs and alerting through the hosting environment.

Set `EMAIL_PROVIDER=resend` with a verified sender and `EMAIL_API_KEY`, or use `EMAIL_PROVIDER=smtp` with `SMTP_URL`. Both use `EMAIL_FROM`. Without a provider, accounts can be created locally and no email is sent.

Set `STORAGE_BUCKET`, `STORAGE_REGION`, `STORAGE_ACCESS_KEY` and `STORAGE_SECRET_KEY` for cover and evidence image uploads. For a compatible provider, specify `STORAGE_ENDPOINT` and `STORAGE_PATH_STYLE` as appropriate. Restrict permissions to the `mysteryvault/` prefix and keep the bucket private. Enable versioning and set retention with the configured provider.

## Stripe test-mode checklist

1. Configure a Stripe sandbox and set `STRIPE_SECRET_KEY` to its test credential. Set `PAYMENTS_MODE=test` and leave live flags disabled.
2. Forward events to `/api/payments/webhook` with the Stripe CLI or configure a sandbox webhook endpoint. Put that endpoint’s signing secret in `STRIPE_WEBHOOK_SECRET`.
3. Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.dispute.created`, `charge.dispute.closed` and `refund.updated`.
4. In an account, use the Credit Store to buy credits in USD and EUR. Check the wallet quantity and the final charge shown by hosted checkout. Use a configured billing country and the same country at checkout. Confirm order snapshots, duplicate deliveries and cancellation behavior in PostgreSQL.
5. Test when the webhook is delayed. The order remains pending until verified. The order page can request direct provider reconciliation.
6. Enable purchasing in the sandbox to test the ledger, explicitly authorized stage unlocks, return to the prior investigation and refund review. The default rate is 10 credits for one USD or EUR and default selection is 5 units.

See [Stripe Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment) and [Stripe webhook signatures](https://docs.stripe.com/webhooks/signature).

## Commercial launch checklist

- Confirm the registered business identity, contact channels, selling territories and title and trademark clearance.
- Review the legal drafts, local purchase eligibility, parental authorization, consumer withdrawal and refund disclosures, and account data retention.
- Confirm the merchant account and supported currencies. Obtain separate approval for credit purchases and configure the wallet balance limit. Configure the countries, prices and tax handling for the markets where the business can sell.
- Confirm accepted card brands and store original, approved assets under `public/payment-marks` before setting their paths and enabling marks. [Visa Brand](https://corporate.visa.com/en/about-visa/brand.html) · [Mastercard Brand Center](https://www.mastercard.com/brandcenter/)
- Run real sandbox checkout and email-delivery tests, application security review, accessibility audit and performance tests on staging.
- Set `PAYMENTS_MODE=live`, `ENABLE_LIVE_PAYMENTS=true`, `MERCHANT_APPROVED=true` and `LEGAL_REVIEW_APPROVED=true` only after the corresponding approvals. The runtime checks for live credentials, a valid signing secret, business identity, HTTPS, the database and Redis. Leave credit and brand mark flags disabled unless approved.

## Security and recovery

- Keep test and live credentials, databases, event endpoints and storage separate. Rotate credentials when operators change and monitor admin audit logs. Use a memory-safe way to manage secrets in your deployment tooling.
- Retain database backups according to the business policy. Use encrypted PostgreSQL backups and provider snapshots or point-in-time recovery. Include the object storage version inventory and independently stored environment configuration.
- Restore periodically to an isolated staging database. Verify migration status, published case count, account access, order totals by currency, entitlement uniqueness and wallet balance against the ledger.
- After recovery, reconcile provider payments, refunds and disputes with PostgreSQL before resuming fulfillment. Use signed Stripe event replay or the provider reconciliation flow and inspect orders with mismatched FX denomination, billing country or amount. Keep references and preserve the audit trail.
- Review the customer-specific statements and investigation content before publication. Run tests at least after schema, access, pricing, case dependency and webhook changes.
