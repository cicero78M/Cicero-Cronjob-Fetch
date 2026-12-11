# Instagram likes completeness (2026-12-10)

Active worker: `/home/cicero/apps/worker-releases/fetch-20261207-stability-v1`, PM2 `fetch-primary` via `/home/cicero/bin/pm2-cicero`.

The live provider `social-api4` `/v1/likes` returned only `data.items/count/total`, no continuation cursor, even when total exceeded returned usernames (100 Ditbinmas, 98 Karawang). Do not invent cursors or assume a successful HTTP response means complete attendance.

Parser accepts nested/top-level cursor and pagination_token, preserving request parameter type. Fetch deduplicates normalized usernames, stops repeated cursors/page cap, emits `[IG LIKES API STATUS]`, and attaches fetchStatus to the result array. Completeness requires known total reached and no further page. Handler refreshes insta_post.like_count from provider total, preserves historical/exception attendance behavior, warns PARTIAL, and returns partial/failed counts. Cron likesRefresh logs partial or failed accordingly. Overall cron completion means execution ended, not all usernames retrieved.

`insta_like.likes` remains cumulative historical usernames PLUS exception usernames, NOT current actual like count. Do not remove exception logic to make counts match. Provider support or a documented complete endpoint is needed to resolve truncated membership; no complete substitute was verified and no new paid service authorized.

Verification: 13 targeted Jest tests (pagination, handler status, cron client and lock), 4 Node parser tests. Global lint retains existing ecosystem.config.cjs __dirname error; forced service lint has existing legacy issues. Backups and live evidence: `/home/cicero/ops-backups/instagram-likes-20261210-v1/`. Manual live run uses the same Redis `cron:dirfetch:sosmed` lease, no task messages, and validates persisted totals for every today's post. Preserve other users' pending repo edits.
