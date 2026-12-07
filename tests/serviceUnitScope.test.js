import { jest, beforeEach } from '@jest/globals';
import { isWithinServiceUnitPeriod, serviceUnitContentEligible, serviceUnitConflictAllowed } from '../src/utils/serviceUnitScope.js';
const mockQuery = jest.fn();
jest.unstable_mockModule('../src/repository/db.js', () => ({ query: mockQuery }));

beforeEach(() => mockQuery.mockReset());

test('unit cutover includes boundary, excludes older/invalid timestamps, leaves legacy unchanged', () => {
  const start = '2026-12-02T00:00:00+07:00';
  expect(isWithinServiceUnitPeriod('2026-12-01T23:59:59+07:00', start)).toBe(false);
  expect(isWithinServiceUnitPeriod('2026-12-02T00:00:00+07:00', start)).toBe(true);
  expect(isWithinServiceUnitPeriod(1796144400, start)).toBe(true);
  expect(isWithinServiceUnitPeriod('invalid', start)).toBe(false);
  expect(isWithinServiceUnitPeriod(null, null)).toBe(true);
});

test('unit SQL guards retain primary ownership, reject missing posting dates, and do not gate on parent status', () => {
  const guard = serviceUnitContentEligible('$1', '$2::timestamptz');
  expect(guard).toContain('$2::timestamptz IS NULL');
  expect(guard).toContain('$2::timestamptz < su.starts_at');
  const conflict = serviceUnitConflictAllowed('insta_post');
  expect(conflict).toContain('insta_post.client_id = EXCLUDED.client_id');
  expect(conflict).toContain('IN (insta_post.client_id, EXCLUDED.client_id)');
  expect(conflict).not.toContain('parent_client_id');
  expect(() => serviceUnitConflictAllowed('unsafe')).toThrow();
});

test('explicit unit membership roster ignores legacy operator requirement and inactive parent', async () => {
  mockQuery.mockResolvedValueOnce({ rows: [{ client_type: 'ORG', is_service_unit: true }] });
  mockQuery.mockResolvedValueOnce({ rows: [{ user_id: '160', client_id: 'JOMBANG' }] });
  const { getUsersByClient } = await import('../src/model/userModel.js');
  const result = await getUsersByClient('JOMBANG_SATLANTAS', 'operator');
  expect(result).toEqual([{ user_id: '160', client_id: 'JOMBANG' }]);
  const [sql, params] = mockQuery.mock.calls[1];
  expect(sql).toContain('client_service_memberships');
  expect(sql).toContain('sm.valid_from <= NOW()');
  expect(sql).toContain('u.client_id = su.parent_client_id');
  expect(sql).toContain('sm.valid_until > NOW()');
  expect(sql).toContain('su.starts_at <= NOW()');
  expect(sql).not.toContain('user_roles');
  expect(sql).not.toContain('client_status');
  expect(params).toEqual(['JOMBANG_SATLANTAS']);
});

test('legacy client keeps affiliation and role behavior unchanged', async () => {
  mockQuery.mockResolvedValueOnce({ rows: [{ client_type: 'ORG', is_service_unit: false }] });
  mockQuery.mockResolvedValueOnce({ rows: [] });
  const { getUsersByClient } = await import('../src/model/userModel.js');
  await getUsersByClient('JOMBANG', 'operator');
  const [sql, params] = mockQuery.mock.calls[1];
  expect(sql).toContain('u.client_id = $1');
  expect(sql).toContain('r.role_name = $2');
  expect(params).toEqual(['JOMBANG', 'operator']);
});

test('both TikTok write paths guard cutover and ownership; rejected update is not reported successful', async () => {
  mockQuery.mockResolvedValue({ rows: [] });
  const { upsertTiktokPosts, upsertTiktokPostWithStatus } = await import('../src/model/tiktokPostModel.js');
  await upsertTiktokPosts('JOMBANG_SATLANTAS', [{ id: 'one', created_at: '2026-12-01T00:00:00Z' }]);
  const status = await upsertTiktokPostWithStatus({ client_id: 'JOMBANG_SATLANTAS', video_id: 'two' });
  expect(status).toEqual({ inserted: false, updated: false });
  for (const [sql] of mockQuery.mock.calls) {
    expect(sql).toContain('COALESCE($7::timestamptz, $6::timestamptz) < su.starts_at');
    expect(sql).toContain('IN (tiktok_post.client_id, EXCLUDED.client_id)');
  }
});

test('IG primary and assignment writes reject pre-cutover service-unit content', async () => {
  mockQuery.mockResolvedValue({ rows: [] });
  const { upsertInstaPost } = await import('../src/model/instaPostModel.js');
  const { addClientToPost } = await import('../src/model/instaPostClientsModel.js');
  await upsertInstaPost({ client_id: 'JOMBANG_SATLANTAS', shortcode: 'old' });
  await addClientToPost('old', 'JOMBANG_SATLANTAS');
  expect(mockQuery.mock.calls[0][0]).toContain('IN (insta_post.client_id, EXCLUDED.client_id)');
  expect(mockQuery.mock.calls[0][0]).toContain('COALESCE($13::timestamptz, $12::timestamptz) < su.starts_at');
  expect(mockQuery.mock.calls[1][0]).toContain('COALESCE(p.original_created_at, p.created_at) < su.starts_at');
});


test('role and operator exports exclude members transferred out of the parent organization', async () => {
  const { getUsersByClientAndRole, getOperatorsByClient } = await import('../src/model/userModel.js');
  mockQuery.mockResolvedValueOnce({ rows: [] });
  await getUsersByClientAndRole('JOMBANG_SATLANTAS', 'operator');
  expect(mockQuery.mock.calls[0][0]).toContain('u.client_id = su.parent_client_id');
  mockQuery.mockReset();
  mockQuery.mockResolvedValueOnce({ rows: [{ client_type: 'ORG', is_service_unit: true }] });
  mockQuery.mockResolvedValueOnce({ rows: [] });
  await getOperatorsByClient('JOMBANG_SATLANTAS');
  expect(mockQuery.mock.calls[1][0]).toContain('u.client_id = su.parent_client_id');
});
