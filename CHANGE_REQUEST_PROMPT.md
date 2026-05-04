# SportsCal change request guardrails

Paste the section below into the prompt box whenever you ask for changes.

---

You are working on the SportsCal repo. Make the requested change, but do not break deployment or database setup.

Project-specific guardrails:

- Do not change deployment-critical files unless the task clearly requires it:
  - `next.config.ts`
  - `Dockerfile`
  - `render.yaml`
  - `prisma/schema.prisma`
  - `package.json`
  - `package-lock.json`
- Do not rename `next.config.ts` to any other extension.
- Keep Prisma configured for PostgreSQL.
- Keep both Prisma env vars supported:
  - `DATABASE_URL` for runtime
  - `DIRECT_URL` for migrations
- Be careful with `src/lib/env.ts`:
  - do not import it into pages or modules that may be evaluated at build time unless absolutely necessary
  - avoid causing `next build` to require runtime-only secrets
- If changing dependencies:
  - update `package-lock.json`
  - verify with `npm ci`
  - prefer npm 10-compatible lockfile generation if needed
- If changing Prisma schema:
  - create and commit a Prisma migration
  - run Prisma generate
- Do not break Render deployment assumptions:
  - Render Free has no shell
  - Neon is used for Postgres
  - seeding may need to be run from a local machine against Neon

Required verification:

- Always run `npm run build` before claiming success.
- Always run relevant tests, at minimum `npm test`, unless the task truly does not touch tested code.
- If dependencies changed, also run `npm ci`.
- If Prisma schema changed, also run:
  - `npx prisma generate`
  - the relevant Prisma migration command

What to report back:

- What changed
- What commands were run
- What was verified
- Any follow-up step I need to do in Render, Neon, or locally

If you discover a deployment-sensitive issue while making the change, fix it carefully rather than working around it silently.

---

## Short version

Use this shorter version when you want something compact:

```text
Make the requested SportsCal change without breaking deployment. Keep PostgreSQL + Prisma + Neon + Render compatibility intact. Do not casually modify next.config.ts, Dockerfile, render.yaml, prisma/schema.prisma, package.json, or package-lock.json. Avoid importing src/lib/env.ts into build-time page code. If dependencies change, update package-lock.json and verify with npm ci. If Prisma schema changes, create a migration and run prisma generate. Before finishing, run npm run build and npm test, and tell me exactly what changed and what I still need to do manually.
```

## Extra notes for this repo

- A local dev success is not enough; `npm run build` must pass.
- Render build issues have previously come from:
  - unsupported Next config filename
  - lockfile/npm version mismatch
  - strict env parsing during build
- If the task adds a new required environment variable, update:
  - `.env.example`
  - `render.yaml`
  - any relevant docs

