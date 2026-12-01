# MysteryVault implementation plan

The [V3 implementation and migration report](docs/V3_CHANGES.md) records the completed visual redesign and credit economy.

1. Initialize the Next.js App Router project, responsive design tokens, PostgreSQL schema, Auth.js and public routes.
2. Author the case library and tutorial, implement a versioned investigation engine and build the evidence, interview, puzzle and deduction workflows.
3. Add the guided tour, progress migration and synchronization, detective profiles, rewards and personal archives.
4. Build independent USD and EUR prices, hosted Stripe Checkout, signed fulfillment and a feature-gated credit ledger.
5. Add role-protected case publishing, support and financial operations, and configurable legal drafts.
6. Verify the case library, build, database, security and browser flows. Record results and external dependencies in PROJECT_STATUS.md.

Development takes place in the current checkout. Early case prices come from the brief and remain configurable per currency. Public routes and free guest play can use bundled read-only content when no database is configured. A configured database supplies published case versions and durable accounts, progress, orders and entitlements.
