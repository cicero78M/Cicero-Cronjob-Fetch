# WhatsApp Web version recovery

## 2026-12-01 incident

The Fetch gateway repeatedly closed with status 405 while repository metadata
reported version 2.3000.1043857760 as latest. WhatsApp Web advertised revision
1056633114. The adapter now prefers Baileys fetchLatestWaWebVersion with a bounded
HTTP timeout and validation of the three integer version components/isLatest;
it falls back to repository metadata, then the bundled default if unavailable.
No package upgrade or auth reset was required. After restarting only fetch-primary,
the existing session authenticated using 2.3000.1056633114.

Verification: adapter Jest suite 29/29 passes. Forced ESLint findings are unchanged
against the pre-fix files (6 adapter + 6 test findings); lint is not clean overall.
Original files and queue snapshot: /home/cicero/ops-backups/fetch-wa-version-20261201-v1.

## Recovery controls

- Prove whether ingestion or outbound delivery is failing; process online is not
  proof of WhatsApp readiness. Check scheduler completion and outbox status.
- Keep one owner for each auth folder. Do not create a second client on live auth,
  delete auth, or request pairing just because of handshake errors.
- Validate the authoritative live Web revision against metadata before changing
  library versions. Keep a bounded fallback and verify reconnection in production.
- Replay only justified failed notifications after inspecting sent_at, failure
  evidence, staleness and duplicate risk. Preserve original queue rows privately.
  For this incident only outbox 17831–17833 (10:00 slot, never sent) received one
  additional attempt, keeping their idempotency keys and prior attempt counts.
  The older 08:00/09:00 notifications were not replayed.
- Verify markOutboxSent and transport success; these are not recipient read receipts.
- Rollback only the changed adapter/test files from the protected backup and
  restart only fetch-primary if needed. Preserve unrelated source edits.
