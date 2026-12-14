# ProjectEstima

Project cost, resource and deadline estimation: NestJS + Prisma + PostgreSQL API, Next.js web app.

```
backend/    REST API, estimation and scheduling engines, Prisma schema, tests
frontend/   Next.js App Router application
docs/       Formulas, architecture, deployment
scripts/    Local database and backup scripts
```

## Run locally (Windows, PostgreSQL installed)

```powershell
.\scripts\dev-db.ps1 init        # first time: private cluster on port 5433, writes backend\.env
.\scripts\dev-db.ps1 start       # later sessions

cd backend
npm install
npx prisma migrate deploy
npm run seed                     # roles, settings, admin and demo data
npm run start:dev                # http://localhost:4000/api , Swagger at /api/docs

cd ..\frontend                   # second terminal
npm install
npm run dev                      # http://localhost:3000
```

Sign in as `admin@projectestima.local` with the `SEED_PASSWORD` value in `backend\.env`.
Demo accounts `pm@`, `viewer@` and `dev@projectestima.local` use the same password.
Change these before any real use, or seed with `SEED_DEMO=false`.

To use your own PostgreSQL server, copy `backend/.env.example` to `backend/.env` and set
`DATABASE_URL` instead of running `dev-db.ps1`.

## Tests

```
cd backend  && npm test            # engines, capacity, variance
cd backend  && npm run test:e2e    # API and authentication against a throw-away database
cd frontend && npm test            # form validation
```

`test:e2e` creates a new database for each run (the `TEST_DATABASE_URL` name plus a
timestamp) and drops only that one, so the database user needs `CREATEDB`.

## Typical workflow

1. **Projects > New estimation**: project details, then panels, APIs, team, extra tasks.
2. Review cost and timeline, **Save as estimate version**, **Approve**.
3. Compare team setups under **Scenarios**.
4. Download PDF, Excel or CSV from the saved estimate.
5. Record hours, expenses and panel progress under **Tracking**.

## Active and inactive records

Developers, projects, catalog APIs and users can be deactivated. Lists show active records;
**All** shows both. Estimations and reports follow their project. Inactive developers and APIs
cannot be newly selected, existing assignments and saved figures are unchanged, and an inactive
project still counts towards developer capacity.

## Documentation

- [Formulas and scheduling assumptions](docs/estimation-formulas.md)
- [Architecture, security and roles](docs/architecture.md)
- [Deployment and backups](docs/deployment.md)

## Known limitations

- No individual leave calendars; scheduling is at whole-working-day precision between tasks.
- Additional tasks keep their assigned developer in scenarios.
- Developer and catalog pickers list the first 100 entries.
- PDF reports use built-in fonts, so only Latin scripts render; Excel and CSV are Unicode.
- One exchange rate per project, entered by hand.
