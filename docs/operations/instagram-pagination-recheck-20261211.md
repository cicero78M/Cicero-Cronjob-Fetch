# Pagination recheck — 2026-12-11 23:45–23:47 WIB

Read-only probes for `/v1/likes`, shortcode DgzG1vpRa4X. Evidence `/home/cicero/ops-backups/instagram-pagination-20261211-v2/`.

- Baseline HTTP200, data only count99/items99/total1204. Items have full_name,id,is_private,is_verified,latest_reel_media,profile_pic_id,profile_pic_url,username. No nested page metadata; latest_reel_media belongs to user profile, not pagination. No Link/cursor/next-page headers observed.
- count=200, limit=200, offset=100, page=2, cursor=diagnostic token each returned HTTP400 Invalid parameter with the corresponding name.
- pagination_token accepted HTTP200, but diagnostic invalid token and numeric100 both returned same99username membership as no token, zero additions, same total1204, no next token. Parameter accepted does NOT establish usable pagination, nor prove that a valid provider-issued token could never work. No provider-issued token was present to exercise a valid continuation.
- Existing collector sends cursor or pagination_token according to returned token type, stops without a token, deduplicates and marks incomplete while unique users < reported total. Raising maxPage alone cannot advance without a valid token. Existing 5 pagination/status tests passed on recheck. No production changes or attendance writes.

Conclusion: correction/precision over earlier generic no-pagination statements: cursor rejected; pagination_token syntactically accepted but no continuation demonstrated. Need provider documentation/support or a real next token. Do not manufacture tokens from total/count/user IDs and claim exhaustive collection.
