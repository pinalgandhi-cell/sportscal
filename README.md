# SportsCal

SportsCal is a self-hostable family sports scheduling app for parents managing multiple children, teams, organisations, feed imports, transport, conflicts, and manual events.

## Local development

1. Copy `.env.example` to `.env`
2. Start Postgres
3. Install dependencies
4. Run migrations and seed data
5. Run the app

```bash
docker compose up -d postgres
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Open http://localhost:3000

## Local database

This project uses Prisma with PostgreSQL.

Useful commands:

```bash
npm run prisma:generate
npx prisma migrate deploy
npm run db:seed
npm run build
npm test
```

## Deploying on Render

This repository is configured for Render using `render.yaml`.

### Important

- Render Free works only if you use an external Postgres database.
- The Docker container now runs migrations on boot, but it does **not** reseed on every restart.
- Seed the app once after the first deploy.
- Render Free web services still spin down on idle, so expect cold starts.

### Render setup

1. Create a new Web Service from this GitHub repo.
2. Render should detect the included `render.yaml`.
3. Create a hosted Postgres database with a provider such as Neon, Supabase, Railway, or Render Postgres.
4. Set or confirm these environment variables:

- `DATABASE_URL=postgresql://...` (Neon pooled URL recommended for app traffic)
- `DIRECT_URL=postgresql://...` (Neon direct URL for Prisma migrations)
- `APP_URL=https://your-render-service.onrender.com`
- `AUTH_SECRET`
- `AUTH_TRUST_HOST=true`
- `SEED_ADMIN_EMAIL`
- `SEED_ADMIN_PASSWORD`

Optional feed and family configuration:

- `SPORTS_CAL_FAMILY_NAME`
- `SPORTS_CAL_FEED_SCHOOL_1ST_XI_URL`
- `SPORTS_CAL_FEED_SCHOOL_U15A_URL`
- `SPORTS_CAL_FEED_EALING_CC_URL`
- `SPORTS_CAL_FEED_LORDS_YOUTH_URL`
- `SPORTS_CAL_FEED_SPOND_URL`

### First deploy

After the service is live, open a Render shell for the service and run:

```bash
npm run db:seed
```

That seeds the initial family, admin user, organisations, teams, and feed configuration once.

### Neon

If you use Neon:

- copy the pooled connection string into `DATABASE_URL`
- copy the direct connection string into `DIRECT_URL`
- keep `sslmode=require` in both URLs

Prisma uses `DIRECT_URL` for migration operations and `DATABASE_URL` for normal runtime queries.

### Subsequent deploys

Normal restarts and redeploys will:

- run `prisma migrate deploy`
- start the app

They will **not** wipe and reseed your data.
