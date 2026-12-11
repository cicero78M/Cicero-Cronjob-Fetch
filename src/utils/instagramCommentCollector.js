const normalize = value => typeof value === 'string' ? value.trim().replace(/^@+/, '').toLowerCase() : '';

/** Isolated collector: real continuation tokens only; retain verified positives on partial failure. */
export async function collectInstagramComments(shortcode, requestPage, {
  maxPages = 250, maxDurationMs = 300000, delayMs = 1500, onBatch = async () => {},
  now = () => Date.now(), sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
} = {}) {
  const started = now(), records = new Map(), totals = new Set();
  const status = { shortcode, mainPages: 0, replyPages: 0, mainExhausted: false, repliesExhausted: true,
    mainComments: 0, replies: 0, usernames: 0, reportedTotals: [], complete: false, errors: [], stopReason: null };
  const ingest = (items, parentId = null) => {
    const added = [];
    for (const c of items) {
      const id = String(c?.id ?? c?.pk ?? '').trim();
      const username = normalize(c?.user?.username);
      if (!id || !username || records.has(id)) continue;
      const record = { ...c, id, user: { username }, parent_comment_id: parentId || c.parent_comment_id || null };
      records.set(id, record); added.push(record);
    }
    return added;
  };
  const update = () => {
    const all = [...records.values()];
    status.mainComments = all.filter(c => !c.parent_comment_id).length;
    status.replies = all.length - status.mainComments;
    status.usernames = new Set(all.map(c => c.user.username)).size;
    status.reportedTotals = [...totals];
    status.complete = status.mainExhausted && status.repliesExhausted && status.errors.length === 0 &&
      totals.size > 0 && all.length >= Math.max(...totals);
  };
  const walk = async parentId => {
    let token = null; const seen = new Set(); let emptyPages = 0;
    for (let page = 1; page <= maxPages; page++) {
      if (now() - started >= maxDurationMs) throw new Error('comment_fetch_deadline');
      const response = await requestPage({ shortcode, parentId, token });
      if (!Array.isArray(response?.data?.items)) throw new Error('invalid_comment_response');
      const items = response.data.items;
      if (!parentId && Number.isFinite(Number(response.data.total)) && response.data.total != null) totals.add(Number(response.data.total));
      const added = ingest(items, parentId);
      if (parentId) status.replyPages++; else status.mainPages++;
      const next = response.pagination_token || response.data.pagination_token || null;
      update(); await onBatch(added, { ...status });
      if (!next) return true;
      if (seen.has(next)) throw new Error('repeated_comment_token');
      emptyPages = items.length ? 0 : emptyPages + 1;
      if (emptyPages >= 5) throw new Error('empty_comment_pages_with_token');
      if (page >= maxPages) throw new Error('comment_page_safety_limit');
      seen.add(next); token = next;
      if (delayMs) await sleep(delayMs);
    }
    return false;
  };
  try { status.mainExhausted = await walk(null); }
  catch (error) { status.errors.push(error.message); status.stopReason = error.message; }
  const parents = [...records.values()].filter(c => !c.parent_comment_id && Number(c.child_comment_count) > 0);
  let visitedParents = 0;
  for (const parent of parents) {
    if (status.errors.some(message => message.includes('429'))) break;
    visitedParents++;
    if (delayMs) await sleep(delayMs);
    try { if (!await walk(parent.id)) status.repliesExhausted = false; }
    catch (error) { status.repliesExhausted = false; status.errors.push(`${parent.id}:${error.message}`); }
    if (now() - started >= maxDurationMs) break;
  }
  if (visitedParents < parents.length) status.repliesExhausted = false;
  const missingReplies = parents.reduce((sum,p) => sum + Math.max(0, Number(p.child_comment_count) - [...records.values()].filter(r => r.parent_comment_id === p.id).length), 0);
  if (missingReplies) status.errors.push(`missing_reply_records:${missingReplies}`);
  update(); status.stopReason ||= status.mainExhausted ? 'no_next_token' : 'partial';
  status.capturedAt = new Date(now()).toISOString();
  await onBatch([...records.values()], { ...status });
  return { comments: [...records.values()], status };
}
