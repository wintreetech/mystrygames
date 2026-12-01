# MysteryVault V3 implementation and migration

## Player experience

- The homepage and archive use warm editorial surfaces, an illustrated Detective Morgan hero, large illustrated case covers and a persistent light or dark theme preference.
- A case opens with its story, then progresses through Explore, Discover, Question, Solve, Final Investigation and Reveal. The location has interactive evidence hotspots, a Canvas magnifier and a keyboard-friendly list. Suspect portraits open witness dialogue and evidence can unlock follow-up questions.
- The First Clue uses the same engine as the other 25 mysteries, with free guest progress, Back, Skip and Replay. Quick cases narrow the original evidence collection to the clues needed for one puzzle and the deduction. Extended cases have secondary locations.
- The Missing Professor is part of the new catalog. The migration retires The Map Without North from the public list and preserves owners’ access. A new edition of The Midnight Heist adds a fourth witness while an existing investigation can retain its assigned edition.

## Credit economy

The store at `/credits` accepts a monetary amount in USD or EUR. Default rates are 10 credits per unit in each currency. The slider starts at 5, ends at 500 and moves in steps of 5. The shortcut buttons set the slider value. The server calculates credits from integer minor units and the configured currency rate.

| Default amount in USD or EUR | Credits |
| ---: | ---: |
| 5 | 50 |
| 10 | 100 |
| 25 | 250 |
| 50 | 500 |
| 100 | 1,000 |
| 250 | 2,500 |
| 500 | 5,000 |

New eligible verified accounts receive one ledger grant of 25 promotional credits. Quick, Standard and Extended mysteries default to 10, 25 and 50 credits. Standard mysteries have five paid stages at 5 credits each. The purchase button and each stage-unlock button authorize separate operations. Replays, failed attempts, and the solution reveal incur zero debits.

The migration `20261130002000_adventure_economy` adds the welcome eligibility flag, adventure progress, the order’s validated return path, a unique per-account/per-case/per-stage entitlement and new wallet ledger event types. It deactivates prior offerings and leaves historical balances, order snapshots, payments and whole-case entitlements intact. The server checks the approved amount, credits, currency, billing country and verified provider event before adding purchased credits. A paid order with an investigation return path opens the saved case after verification.

## Changed modules

| Area | Main files |
| --- | --- |
| Homepage, theme and discovery | `src/app/page.tsx`, `src/app/adventure.css`, `src/components/navigation.tsx`, `src/components/cases.tsx`, `src/components/archive-page.tsx` |
| Credit Store and checkout | `src/app/credits/page.tsx`, `src/components/credit-selector.tsx`, `src/app/checkout/actions.ts`, `src/server/payments.ts`, `src/lib/credits.ts` |
| Adventure progression | `src/features/game/adventure.ts`, `src/server/adventure.ts`, `src/components/game/adventure-workspace.tsx`, `src/app/api/adventure/` |
| Art and authoring | `src/components/adventure-art.tsx`, `src/server/exhibit-art.ts`, `src/server/admin.ts`, `src/app/admin/`, `src/content/cases.ts` |
| Account, ledger and migration | `src/server/registration.ts`, `prisma/schema.prisma`, `prisma/migrations/20261130002000_adventure_economy/`, `prisma/seed.ts` |

See the [asset manifest and generation prompts](ASSETS.md) for the illustrations and their saved locations. The written brief supplied the selector layout reference used in V3.

## Outstanding commercial checks

- Run real hosted Stripe sandbox checkout, tax, receipt and refund verification using the merchant’s credentials. Local tests use explicit checkout simulation and signed Stripe event fixtures.
- Exercise transactional email and custom media uploads with the live providers selected for the deployment. The built-in assets are bundled with the app.
- Confirm provider and legal approval, business identity, consumer terms, permitted locations and approved Visa or Mastercard assets before enabling live credit sales.
- Confirm the duration bands with first-time human players. Automated tests exercise every authored solution and cover the mobile interface, while an independent accessibility and editorial review remains a launch step.

See [local setup](../README.md), the [release verification status](../PROJECT_STATUS.md), and the [deployment checklist](OPERATIONS.md).
