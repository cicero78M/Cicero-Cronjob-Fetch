import { jest } from '@jest/globals';

// Opt-in real PostgreSQL regression: mock-only SQL assertions missed 42P08.
const postgresTest = process.env.TEST_POSTGRES === '1' ? test : test.skip;
const mockQuery = jest.fn();
jest.unstable_mockModule('../src/repository/db.js', () => ({ query: mockQuery }));

postgresTest('assignment SQL parses in PostgreSQL, remains idempotent and preserves unit cutover', async () => {
  const { getClient, close } = await import('../src/db/postgres.js');
  const { addClientToPost } = await import('../src/model/instaPostClientsModel.js');
  const db = await getClient();
  mockQuery.mockImplementation((sql, params) => db.query(sql, params));
  try {
    await db.query('BEGIN');
    const { rows: [post] } = await db.query(`SELECT p.shortcode FROM insta_post p
      JOIN client_service_units su ON su.client_id = 'JOMBANG_SATLANTAS'
      WHERE COALESCE(p.original_created_at, p.created_at) < su.starts_at LIMIT 1`);
    expect(post).toBeDefined();
    const count = async (clientId) => Number((await db.query(
      'SELECT count(*) FROM insta_post_clients WHERE shortcode=$1 AND client_id=$2',
      [post.shortcode, clientId])).rows[0].count);
    const unitBefore = await count('JOMBANG_SATLANTAS');
    await addClientToPost(post.shortcode, 'DITBINMAS');
    await addClientToPost(post.shortcode, 'DITBINMAS');
    expect(await count('DITBINMAS')).toBe(1);
    await addClientToPost(post.shortcode, 'JOMBANG_SATLANTAS');
    expect(await count('JOMBANG_SATLANTAS')).toBe(unitBefore);
    await addClientToPost('__missing_post_regression__', 'DITBINMAS');
    expect(mockQuery).toHaveBeenCalledTimes(4);
    const { upsertInstaPost } = await import('../src/model/instaPostModel.js');
    const { upsertTiktokPosts, upsertTiktokPostWithStatus } = await import('../src/model/tiktokPostModel.js');
    const { rows: [ig] } = await db.query("SELECT * FROM insta_post WHERE client_id='DITBINMAS' LIMIT 1");
    const { rows: [tt] } = await db.query("SELECT * FROM tiktok_post WHERE client_id='DITBINMAS' LIMIT 1");
    expect(ig).toBeDefined();
    expect(tt).toBeDefined();
    await upsertInstaPost(ig);
    await upsertTiktokPosts('DITBINMAS', [tt]);
    expect(await upsertTiktokPostWithStatus(tt)).toEqual({ inserted: false, updated: true });
  } finally {
    await db.query('ROLLBACK');
    db.release();
    await close();
  }
}, 30000);
