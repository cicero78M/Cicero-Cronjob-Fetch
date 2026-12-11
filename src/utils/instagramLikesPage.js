export function parseInstagramLikesPage(response) {
  const data = response?.data || {};
  const items = Array.isArray(data.items) ? data.items : [];
  const usernames = items.map(item => typeof item === 'string' ? item : item?.username)
    .filter(value => typeof value === 'string' && value.trim()).map(value => value.trim().replace(/^@/, '').toLowerCase());
  const token = data.pagination_token || response?.pagination_token;
  const cursor = data.next_cursor || data.end_cursor || response?.next_cursor || response?.end_cursor;
  const next_cursor = token || cursor || null;
  const rawTotal = data.total ?? data.like_count ?? response?.total;
  const total = rawTotal !== null && rawTotal !== undefined && Number.isFinite(Number(rawTotal)) ? Number(rawTotal) : null;
  return { items, usernames, next_cursor, cursor_parameter: token ? 'pagination_token' : 'cursor',
    has_more: Boolean(data.has_more || response?.has_more || next_cursor), total };
}
