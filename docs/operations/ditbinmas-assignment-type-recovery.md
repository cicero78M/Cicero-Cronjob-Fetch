# Ditbinmas task notification recovery — 2026-12-02

After the service-unit rollout, Ditbinmas failed from 14:30 WIB in
`addClientToPost`, before engagement refresh and notification enqueue.
PostgreSQL returned 42P08: `text versus character varying` for parameter $1.
An INSERT SELECT with parameters reused by a WHERE subquery inferred conflicting
types. Explicit varchar casts in the SELECT fix both shortcode and client ID.
The resumed run then exposed the same client-ID inference error in TikTok's
INSERT SELECT. Cast client ID in both TikTok write paths and Instagram's primary
write as well; the real PostgreSQL regression exercises all four write paths.
Keep the service-unit timestamp guard and conflict idempotency unchanged.

Verification: reproduce original SQL using EXPLAIN (no writes); execute the actual
model against PostgreSQL in a rolled-back transaction, checking legacy client
assignment, repeat assignment, missing shortcode, and pre-cutover unit rejection.
Run with TEST_POSTGRES=1 for tests/instaPostClientsPostgres.test.js. Mock-only SQL
substring assertions do not validate PostgreSQL parameter inference.

Recovery: restart only fetch-primary; retain WhatsApp auth. Run the normal scoped
cron for DITBINMAS under the existing distributed lock, without forcing posts,
rewinding scheduler state, replaying historical messages, or creating a second WA
client. Verify outbox sent_at and transport success, not only process readiness.
Backup and private logs: /home/cicero/ops-backups/fetch-ditbinmas-20261202-v1.
Rollback: restore only the three saved model files from that directory and restart
fetch-primary. This restores the faulty query; prefer the validated forward fix.

Checks: 43 focused tests pass including opt-in PostgreSQL execution; changed-file
ESLint passes. Full lint has an unrelated ecosystem.config.cjs __dirname error.
Full suite is not green (missing optional dependencies, stale mocks/assertions:
32 failing suites, 48 passing, one skipped); see the private tests.log. Do not
describe the full repository as passing.
