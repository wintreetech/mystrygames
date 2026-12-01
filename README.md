# MysteryVault

MysteryVault V3 is a fictional interactive mystery platform with 25 original cases and *The First Clue*, a separate free tutorial. Follow Detective Morgan through illustrated scenes, discover evidence, question witnesses and make your deduction. Every mystery has a free introduction.

## Run locally

Use Node.js 24, pnpm and PostgreSQL. Docker Compose supplies PostgreSQL and Redis for local development. Start with the provided environment example and generate a different session secret for each environment.

```sh
pnpm install --frozen-lockfile
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(36).toString('base64url'))"
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

On PowerShell, use `Copy-Item .env.example .env` to create the file. Add the generated value to `AUTH_SECRET` before running the app. If pnpm is available via Corepack, prefix the commands with `corepack`. Visit [http://localhost:3000](http://localhost:3000).

An installed PostgreSQL service works in place of Docker. Create a dedicated database and set `DATABASE_URL`. Redis is optional during local development. The local rate limiter is process-scoped. With no database configured, the public archive and guest chapters use bundled definitions. A configured database enables accounts, administration and durable orders and progress.

To test checkout locally, set `PAYMENTS_MODE=simulation` and `ENABLE_CREDIT_PURCHASES=true` and run the development server on localhost. The interface labels simulation and offers success and failure scenarios. In this mode a successful local registration can open a labelled email verification preview when email delivery is unconfigured. Verification is still required before the welcome grant.

Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` before running `pnpm db:seed` to create a new administrator. Use a unique email address and a strong one-time password. The seed preserves existing user credentials and roles.

## Deploy on Render

Connect the project’s Git repository to Render. Set **Blueprint Path** to `render.free.yaml` for [free testing](docs/OPERATIONS.md#free-test-blueprint). The `render.yaml` Blueprint uses [paid plans](docs/OPERATIONS.md#paid-blueprint). Both install dependencies, run database migrations, seed the case catalog and start the Next.js web service.

## Routes

| Area | Routes |
| --- | --- |
| Discovery | `/`, `/discover`, `/cases`, `/cases/[slug]`, `/categories/[slug]`, `/how-it-works`, `/tour`, `/pricing`, `/detective-club`, `/about`, `/faq`, `/help`, `/contact` |
| Accounts | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/my-cases`, `/profile`, `/achievements`, `/settings`, `/support` |
| Investigations | `/play/[caseSlug]`, `/play/[caseSlug]/chapter/[chapterSlug]`, `/play/[caseSlug]/results` |
| Commerce | `/credits`, `/checkout`, `/checkout/success`, `/checkout/cancelled`, `/wallet`, `/wallet/history`, `/orders`, `/orders/[orderId]` |
| Legal | `/legal/terms`, `/legal/privacy`, `/legal/cookies`, `/legal/refunds`, `/legal/digital-delivery`, `/legal/credits`, `/legal/age-policy`, `/legal/accessibility` |
| Administration | `/admin`, `/admin/cases`, `/admin/cases/new`, `/admin/cases/[id]`, `/admin/categories`, `/admin/users`, `/admin/orders`, `/admin/payments`, `/admin/credits`, `/admin/pricing`, `/admin/refunds`, `/admin/support`, `/admin/analytics`, `/admin/settings`, `/admin/audit-logs`, `/admin/content` |

## Architecture

- Next.js App Router renders the catalog and cinematic adventure. React, Tailwind, Radix Dialog, Motion, Canvas and SVG provide the visual controls. The legacy workspace uses Zustand and React Flow.
- Prisma stores users, products, independent currency prices, immutable price snapshots, orders, payment events, ledger rows, case versions, progress, entitlements, rewards and audit records in PostgreSQL.
- An immutable version document holds scenes, evidence, characters, dialogue, chapter puzzles and deductions. Progress is bound to a version. Puzzle and deduction checks execute on the server and the browser receives the unlocked view.
- Auth.js supplies credential sessions. Account handlers cover verification, resets, preferences, data export and deletion. Resend and SMTP are configurable. S3-compatible storage can hold administrator-uploaded covers and protected exhibit images.
- Stripe Checkout handles card data. The server quotes integer minor units independently in USD and EUR. Fulfillment checks verified provider data against the stored quote and grants purchased credits in one transaction. Funding the wallet and authorizing paid stage unlocks are separate operations.

## Verification

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
pnpm build
```

Set `TEST_DATABASE_URL` to a dedicated, migrated, seeded database with a name ending in `_test` to enable integration and browser account tests. Seed an administrator there and set `TEST_ADMIN_EMAIL` and `TEST_ADMIN_PASSWORD` for the publishing test. Optionally set `TEST_BROWSER_CHANNEL=msedge` to use an installed Microsoft Edge browser. Test fixtures create records in that database.

- [Deployment, payments and recovery](docs/OPERATIONS.md)
- [Case authoring](docs/CASE_AUTHORING.md)
- [Asset and licensing manifest](docs/ASSETS.md)
- [Case verification report](docs/CASE_VERIFICATION.md)
- [V3 implementation and migration report](docs/V3_CHANGES.md)
- [Project status and launch requirements](PROJECT_STATUS.md)
