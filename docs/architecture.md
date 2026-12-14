# Architecture

```
Browser -> Next.js (:3000) --/api/* rewrite--> NestJS (:4000) -> PostgreSQL
```

No business calculation runs in the browser.

## Calculation flow

```
database -> SnapshotService -> EngineInput (plain JSON)
                                 |-- buildWorkPlan      demand + supply -> work chunks
                                 |-- calculateCost      pure
                                 '-- calculateSchedule  pure
```

A saved estimate or scenario stores the input and the result. Reports are rebuilt from
them, and `GET /api/estimates/:id/verify` replays the calculation to check it still
matches. When changing the engine so results differ, raise `ENGINE_VERSION`.

Draft and estimated projects show the latest calculation. Once approved, the budget and
deadline are a fixed baseline; later edits change only the live forecast.

## Security

- argon2id password hashes; 5 failed logins lock an account for 15 minutes; rate limits.
- 15-minute access token held in memory. Refresh token in an httpOnly, SameSite=Strict
  cookie, stored hashed, rotated on every use; reuse revokes the session family.
- Role and permissions are read from the database on each request.
- Developers only see projects they are assigned to, without any money fields.
- DTO whitelisting, Helmet, CORS allow-list, formula-injection escaping in exports.
- Successful changes are written to `ProjectActivityLog` with secrets redacted.
- Capacity checks run in serializable transactions to prevent concurrent over-booking.

## Default roles (editable in Settings > Roles)

| Role | Access |
|---|---|
| Super Admin | Everything; only role that manages Super Admins |
| Admin | Everything |
| Project Manager | Everything except system settings and users |
| Team Lead | Projects, assignments, progress; no salaries or costs |
| Developer | Assigned projects, read only, no costs |
| Viewer | Read only, including costs and reports |
