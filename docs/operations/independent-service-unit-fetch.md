# Independent service-unit fetch

Deploy `client_service_units` and `client_service_memberships` before restarting Fetch.
An independent service client is a normal ORG client; its own active/platform flags
control scheduling. Parent status is deliberately not checked.

The service-unit roster uses explicit current memberships and active personnel,
including personnel without the legacy operator role. Personnel affiliation and
all prior task history remain with the original client.

- Unit cron content is restricted to original posting time >= `starts_at`.
- Unit model writes reject missing or earlier posting dates.
- A service-unit upsert cannot overwrite another client's primary post. The reverse
  operation is also blocked when the existing owner is a service unit.
- Instagram assignment rows also respect the cutover timestamp.
- Existing non-service-unit write behavior is retained.
- Fetch task notifications count scoped task rows; they do not calculate attendance.

Read-only smoke exports in `src/model/userModel.js`:
`getUsersByClient`, `getUsersByClientAndRole`, `getOperatorsByClient`.
For JOMBANG_SATLANTAS, all three returned 160 distinct members, preserving their
JOMBANG affiliation during pre-activation verification on 2026-12-02.

Focused tests:

```
node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --forceExit tests/serviceUnitScope.test.js tests/userModel.test.js tests/instaPostClients.test.js tests/instaFetchPostSourceType.test.js tests/tiktokFetchPost.test.js
```

PostgreSQL rollback integration was executed using TEMP shadow tables, covering
pre-start rejection, cross-owner preservation, new unit posts and IG assignments.
The script and pre-change sources are kept under the operational backup directory
`/home/cicero/ops-backups/satlantas-independent-20261202-v1/fetch/`.

The existing IG/TikTok model test suites have 15 baseline failures unrelated to
this change (verified against backed-up source); do not describe the full suite
as green. No automatic historical reassignment or deployment restart is part of
these source changes.
