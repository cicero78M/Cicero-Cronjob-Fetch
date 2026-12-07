# Archived local source — 2026-12-07

This branch preserves pre-existing local source changes that differ from the current deployed release. It is an archival/review branch, not an approved release or instruction to roll back production. Use fix/production-sync-20261207 for the active source snapshot. The original working tree was not reset or cleaned.

## Checks and limitations
- npm run lint: exit 1.
- npm test -- --runInBand --silent: timeout. Timeout is the bounded70second limit; exit134 is the explicit768MiB heap bound. Existing failures are retained, not silently described as passing.
- Test commands used isolated configuration, no real .env, unreachable test DB/Redis endpoints and no live WhatsApp session.
- Private environment backups, .before snapshots, exported personnel data, database archives, auth/session files, graph databases and runtime diagnostic artifacts are excluded.
- Synthetic fixture contacts replace any newly copied real contact values where applicable. No production logic was changed for that sanitization.

Review individual changes against the active branch before reuse; this branch may contain older behavior superseded by production fixes. No production restart, deployment, data mutation or history rewrite is part of this archival commit.
