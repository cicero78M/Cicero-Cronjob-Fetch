import { createTaskGatewayInboundPolicy } from '../src/utils/taskGatewayInboundPolicy.js';
test('ignores unrelated historical chats but preserves task-group receipts and protocol', () => {
  const p = createTaskGatewayInboundPolicy(['12345@g.us; 67890', '111-222@g.us']);
  expect(p.shouldIgnoreJid('12345@g.us')).toBe(false);
  expect(p.shouldIgnoreJid('67890@g.us')).toBe(false);
  expect(p.shouldIgnoreJid('111-222@g.us')).toBe(false);
  expect(p.shouldIgnoreJid('other@g.us')).toBe(true);
  expect(p.shouldIgnoreJid('123@lid')).toBe(true);
  expect(p.shouldIgnoreJid('123@s.whatsapp.net')).toBe(true);
  expect(p.shouldIgnoreJid('status@broadcast')).toBe(true);
  expect(p.shouldIgnoreJid('s.whatsapp.net')).toBe(false);
  expect(p.shouldIgnoreJid('@s.whatsapp.net')).toBe(false);
  expect(p.shouldIgnoreJid(undefined)).toBe(false);
});
test('new outbound groups immediately accept retry/delivery receipts', () => {
  const p = createTaskGatewayInboundPolicy([]);
  expect(p.shouldIgnoreJid('999@g.us')).toBe(true);
  p.allowGroup('999@g.us');
  expect(p.shouldIgnoreJid('999@g.us')).toBe(false);
  p.allowGroup('bad');
  expect(p.shouldIgnoreJid('bad@g.us')).toBe(true);
});
