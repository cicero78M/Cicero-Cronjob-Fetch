import { query } from '../repository/db.js';

export function normalizeCommentEvidence(shortcode, comments = []) {
  const records = new Map();
  for (const c of comments) {
    const id = String(c?.id ?? c?.pk ?? '').trim();
    const username = String(c?.user?.username ?? c?.username ?? '').trim().replace(/^@+/, '').toLowerCase();
    if (!id || !username) continue;
    const seconds = Number(c.created_at);
    records.set(id, { comment_id: id, shortcode, username,
      parent_comment_id: c.parent_comment_id ? String(c.parent_comment_id) : null,
      commented_at: Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000).toISOString() : null });
  }
  return [...records.values()];
}

export async function saveInstagramCommentEvidence(shortcode, comments, status) {
  const records = normalizeCommentEvidence(shortcode, comments);
  // One statement: evidence and indexed username helper commit atomically.
  await query(`WITH payload AS (
    SELECT * FROM jsonb_to_recordset($2::jsonb) AS x(comment_id text,shortcode text,username text,parent_comment_id text,commented_at timestamptz)
  ), evidence AS (
    INSERT INTO insta_comment_evidence(comment_id,shortcode,username,parent_comment_id,commented_at)
    SELECT comment_id,shortcode,username,parent_comment_id,commented_at FROM payload WHERE TRUE
    ON CONFLICT(comment_id) DO UPDATE SET username=EXCLUDED.username RETURNING comment_id
  ), users AS (
    INSERT INTO insta_comment_users(shortcode,username)
    SELECT DISTINCT shortcode,username FROM payload WHERE TRUE
    ON CONFLICT(shortcode,username) DO UPDATE SET last_seen_at=NOW() RETURNING username
  )
  INSERT INTO insta_comment_fetch_state(shortcode,status) VALUES($1,$3::jsonb)
  ON CONFLICT(shortcode) DO UPDATE SET status=EXCLUDED.status,updated_at=NOW()`,
  [shortcode, JSON.stringify(records), JSON.stringify(status || {})]);
  return records.length;
}

export async function getCommentUsernamesByShortcode(shortcode, observedBefore = null) {
  const { rows } = await query(`SELECT username FROM insta_comment_users WHERE shortcode=$1
    AND ($2::timestamptz IS NULL OR observed_at <= $2::timestamptz)`, [shortcode, observedBefore]);
  return rows.map(r => r.username);
}
