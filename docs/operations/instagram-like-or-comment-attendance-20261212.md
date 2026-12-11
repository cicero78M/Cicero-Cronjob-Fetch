# Instagram attendance: LIKE OR COMMENT per assigned content (2026-12-12)

## Policy

For each assigned Instagram shortcode, a person completes it if any normalized legacy or active Instagram alias is present in either likes or comments/replies. Multiple comments and like+comment count once per content/person. A person is complete only when every required content item is completed. Existing scopes, client/service-unit/role filters and exception behavior remain. Raw like metrics/endpoints remain like-only. Legacy attendance field `jumlah_like` remains for API compatibility but now counts completed Instagram tasks; formatter advertises `attendanceRule=like_or_comment_per_post` and uses updated labels.

## Storage and Fetch

Apply backend SQL migration `sql/migrations/20261212_instagram_like_or_comment_attendance.sql` before code. Database was confirmed writable primary. Additive tables insta_comment_evidence, insta_comment_users (indexed shortcode/username and username/shortcode), insta_comment_fetch_state; views insta_attendance_users and insta_attendance combine observed comment usernames with existing likes only on reads. Preserve INSTA_LIKE_USERS_ENABLED=true. No inserts/updates of raw insta_like or user exception flags by comment collector.

Fetch owner `fetch-primary` calls new handleFetchKomentarInstagram in existing processClient Instagram engagement slot. No scheduler expression/client gate/outbox flags changed. Uses provider `/v1/comments`, real pagination_token until exhaustion, and `/v1/comments_thread` for every observed reply parent. Captions are not comments. Deduplicates IDs and normalized usernames. Checkpoints each page plus final records atomically with indexed usernames. Five consecutive empty-token pages, repeated tokens, per-thread250page cap, request30s/one transient retry and per-post300s deadline guard the worker. On429 stops reply continuation; positives retained but state partial/failed. A no-token result is NOT certified complete when collected records under reported total, or replies missing. Never infer definitive noncompliance from partial provider coverage.

Date scope uses original_created_at in Asia/Jakarta when present, otherwise local timestamp created_at; includes junction mapped clients. Optional date is for explicit controlled backfill. No automatic all-history refetch; normal run uses current Jakarta date. The 11Dec verified trial records were seeded for two real posts, observed_at at actual ingestion time, without backdating snapshots. Tests populated691and310unique commenters; raw likes hashes before/after match.

## Readers

Backend getRekapLikesByClient uses indexed OR view. Report/Telegram legacy recap now groups aliases by user BEFORE COUNT DISTINCT shortcode. likesHelper, reminders and task messages use attendance-only reader, leaving raw getLikesByShortcode unchanged. Audit-backed task messages union only comment aliases observed by snapshot end when a like audit exists; prior live fallback behavior remains if no like audit (backend strict missing-audit fallback accepts only observed-before comments). Claim pending content and existing Instagram prerequisite checks for TikTok exceptions read OR view; TikTok rules themselves unchanged. Human labels updated to like/comment; API legacy fields retained.

## Deployment and evidence

Stage /home/cicero/staging/instagram-or-comment-20261212-v1; backups/57file manifest and pre-change hashes /home/cicero/ops-backups/instagram-or-comment-20261212-v1. All four canonical repos patched with context-checked git apply; zero conflicts, unrelated edits preserved. No commits of unrelated changes.

Active runtimes remain existing paths: backend-release-20261203-dependencies-v2, fetch-20261207-stability-v1, report-20261203-amplification-scope-v1, telegram-20261203-dependencies-v2. Backend/report/bot_tele restarted once; Fetch restarted twice (final fail-isolation hardening); frontend PID194773 unchanged. Fetch lease absent before restart, no outbox sending/processing rows at Report restart. Auth/credentials/env unmodified, no pairing. Backend /readyz DB+Redis ok; Report WA ready, bots started, Fetch scheduler enabled and WA outbox disabled. Report's preexisting library MAC noise remains; readiness confirmed, no auth repair attempted.

28 Fetch/pagination/status/model/cron tests pass in production. Relevant backend17, report7, Telegram6 tests passed; additional report recap/reminder tests passed. PostgreSQL rollback fixtures cover like-only/comment-only/both/neither/mixed aliases, no double counting. Live backend/report matched6664people/5posts,147people gained recognized tasks, none regressed; ~1.1s query, production~0.7s. This is NOT147newly complete people. Raw likes count954 vs union1107 on sample Collab; no mutation to raw metric. Baseline legacy failures remain: backend instaLikeModel11, fetch14(stale withTransaction mock), report instaLikeModel2 and absensiLikesInsta5; reproduced before changes, no additional failures after updating intentional label expectation. No false all-suite-green claim. Candidate lint and focused new-file lint passed; baseline unrelated config/service lint issues were not rewritten.

## Rollback

Restore only existing files from manifest backups, then restart affected four processes, preserving current auth/env. Newly added helper files/schema may remain unused; do not destructively drop data. Raw likes were never replaced by comments. Keep backup and evidence. Inspect locks/outbox before another restart. Do not replay already sent tasks merely to reflect the new rule.

Final hardening: comment-handler failures are isolated in processClient so a failed comment query cannot suppress existing TikTok refresh or task delivery. A dedicated regression test proves continuation. Final Fetch28tests pass; original backup remains authoritative and manifest after-hashes updated.
