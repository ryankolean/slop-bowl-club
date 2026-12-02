---
name: new-migration
description: Create the next numbered D1 migration, apply it locally and add a worker test.
argument-hint: <DB|IMAGES_DB> <short_name>
disable-model-invocation: true
---

# New migration

Migrations are additive only: new tables, nullable columns and indexes. Never drop, rename or rewrite data.

1. Pick the folder: `migrations/` for `DB`, `migrations-images/` for `IMAGES_DB`.
2. Create the next file: `npx wrangler d1 migrations create <DB|IMAGES_DB> <short_name>`.
3. Write the SQL. Re-read it for anything that is not additive.
4. Apply locally: `npx wrangler d1 migrations apply <DB|IMAGES_DB> --local`.
5. Add or extend a test in `tests/worker/` that proves the new schema, and run `npm run test:worker`.
6. Note the migration in the PR body. Preview and production apply it in GitHub Actions before the deploy.
