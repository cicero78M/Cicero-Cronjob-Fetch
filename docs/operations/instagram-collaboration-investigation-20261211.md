# Collaboration likes investigation — 2026-12-11

## Verified live evidence

Read-only diagnostics in `/home/cicero/ops-backups/instagram-collaboration-20261211-v1/`: post-info.json, comparison.json, comparison.log, control.json. No attendance writes, notifications, new subscription, or service restart in this investigation.

All five Ditbinmas posts today have accepted `coauthor_producers` containing binmas.poldajatim. Owners and matching source timeline media IDs were verified:

| Shortcode | Original owner | API total | Returned unique users per identity |
|---|---|---:|---:|
| DgzG1vpRa4X | satbinmaskedirikota | 1159 | 99 |
| DgywH3HzKQY | satbinmas_bondowoso | 1115 | 99 |
| DgysG3fB9ZU | binmaspolrestatuban | 1140 | 99 |
| DgynMeYoNLk | satbinmassumenep | 1147 | 99 |
| DgyiNnrzLuH | satbinmas_bondowoso | 1125 | 99 |

For each, `/v1/likes` was tested with shortcode, verified original media ID, and original permalink. All three returned exactly the same 99 normalized usernames (union99, zero additional), no continuation token, total1115–1159. Changing identifiers does not bypass current response incompleteness. These are observations for this provider/run, not proof of a universal 99-user platform cap.

## Relevant scenarios

1. Accepted Collab, same media identity: likes shared; canonical original ID/shortcode is appropriate, but retain client mapping in insta_post_clients and count the post once per scoped assignment. Never sum copies of the same likes.
2. Wrong/missing identity: resolve from post_info and verify against original owner's timeline before fallback to original ID. Never substitute another post merely because captions/video look similar.
3. Separate reupload/repost with different ID: engagement separate. Do not transfer attendance unless an explicitly approved assignment-equivalence policy exists.
4. Pending invitation/tag only: not proof of an accepted Collab; do not infer shared engagement.
5. Private/deleted/restricted original or API errors: retain last known observations with partial/unavailable status; don't assign noncompliance on missing provider evidence.
6. Valid identity but partial membership (current case): original-source fallback cannot complete the list. A provider-supported complete pagination/endpoint is needed. Retrying periodically may grow cumulative observations, but absence remains inconclusive and historical/exception merged totals are not real current likes.

## Outcome

Original-source mechanism was exercised read-only for all five candidates and verified, with no completeness gain. Do not deploy unconditional triple-fetch: it adds requests without more evidence in this test. Existing partial warnings remain. Source metadata persistence and guarded fallback are reasonable future resilience improvements, but were not deployed as a fix for the observed provider limitation.

Meta confirms Collabs share likes/views/comments: https://about.fb.com/ja/news/2021/10/collab_superbeat_3d_dynamiclyrics/ and coauthor appearance across profiles: https://about.fb.com/news/2023/08/music-and-collabs-on-instagram/ . Public developer documentation does not establish a complete Instagram liker-usernames endpoint; aggregate metrics alone cannot verify individual attendance.
