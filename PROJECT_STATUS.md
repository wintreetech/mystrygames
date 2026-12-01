# MysteryVault V3 project status

The existing Next.js app has been redesigned around illustrated, scene-by-scene mystery adventures and the monetary Credit Store. The catalog contains 25 mysteries and the independent free tutorial. Verified new accounts can use their welcome grant to cover a default Standard mystery.

## Verification

| Check | Result |
| --- | --- |
| PostgreSQL | V3 migration applied to the existing workspace database. A fresh test database migrated and seeded successfully. The workspace contains 25 public mysteries, one tutorial, one active credit product and all 66 previous price rows. |
| Unit and integration | 67 passed, including all 26 authored adventure paths, default USD and EUR quotes, amount validation, one-time welcome grants, stage pricing, retry and replay, prior entitlements and duplicate signed payment events. |
| Browser | Six Playwright scenarios passed, covering the homepage and archive, theme, monetary selector, 360-pixel tutorial and protected image, paid access, the 25-credit Standard case, simulated EUR top-up and return, and the admin economy form. |
| ESLint and TypeScript | Passed. |
| Production build | Passed on Next.js 16.4.6. |
| Production smoke test | All 52 case and adventure routes responded successfully. Edge rendered the 360-pixel tutorial and loaded protected WebP evidence. |
| Production dependency audit | pnpm reported no known production dependency advisories. |

The billing tests use local checkout simulation and signed Stripe fixtures. The production app gates live credit sales and card-network artwork on merchant, legal and brand settings.

## Reports

- [Local setup and routes](README.md)
- [V3 changes and database migration](docs/V3_CHANGES.md)
- [Case list and verification](docs/CASE_VERIFICATION.md)
- [Artwork assets and image-generation prompts](docs/ASSETS.md)
- [Deployment and merchant checklist](docs/OPERATIONS.md)
