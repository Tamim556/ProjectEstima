# Deployment

## Docker Compose

`docker-compose.yml`, the two Dockerfiles and these steps have **not been run yet**;
treat them as a starting point and verify them on a Docker host.

```
# .env beside docker-compose.yml
DB_PASSWORD=...            # letters and digits (it is placed inside a URL)
JWT_ACCESS_SECRET=...      # 32+ random characters
APP_URL=https://estima.example.com
SEED_PASSWORD=...          # first run only
SMTP_URL=smtp://user:pass@host:587

docker compose up -d --build
docker compose exec -e SEED_DEMO=false backend npm run seed   # once
```

## Production checklist

- Terminate TLS in front of the frontend. The refresh cookie is `Secure` when
  `NODE_ENV=production`.
- Have that reverse proxy **overwrite** `X-Forwarded-For`; rate limiting relies on it.
- Do not expose the backend or database ports publicly.
- Configure `SMTP_URL`, otherwise password reset mail is not sent.
- Run `prisma migrate deploy` (never `migrate dev`) against production.
- Swagger is off in production unless `SWAGGER=true`.
- Health check: `GET /api/health`.
- Change the seeded admin password.

## Backups

- Daily `scripts/backup.ps1` (or `pg_dump --format=custom` from cron), kept 30 days,
  copied off the server.
- For point-in-time recovery enable WAL archiving or use a managed PostgreSQL service.
- Test a restore into an empty database at least quarterly.
