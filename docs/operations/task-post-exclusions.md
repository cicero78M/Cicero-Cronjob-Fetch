# Instagram task exclusions

The scheduled Instagram fetch reads `task_post_exclusions` by case-insensitive client ID and platform `instagram`. Excluded content IDs are removed before database upserts and client/task association. Shortcodes remain case-sensitive. A failed exclusion query stops the operation rather than importing an excluded task.

The table is an existing production dependency. Deleting a task without an exclusion allows upstream API results to recreate it. Before removing a task, snapshot the post and dependent rows privately; respect collaboration/client associations and insert the client-scoped exclusion in the deletion transaction.

2026-11-20: DITBINMAS / Df83ha6hP5f was excluded and removed on administrator request. Backup: /home/cicero/ops-backups/remove-Df83ha6hP5f-20261120/rows.json (private; includes dependent attendance/report records). Only DITBINMAS was associated. Source test `instaFetchPostSourceType.test.js` verifies a refetched excluded post creates neither an upsert nor a client association. This guard covers scheduled fetch; deliberate manual input is a separate operation.
