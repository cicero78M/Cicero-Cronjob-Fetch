// Fetch is an outbound task gateway, not an inbox/bot. Avoid decrypting unrelated
// historical chats while retaining configured group receipts and server control.
export function createTaskGatewayInboundPolicy(groupValues = []) {
  const groups = new Set();
  const allowGroup = (value) => {
    const jid = String(value || '').trim();
    const normalized = jid.endsWith('@g.us') ? jid : `${jid}@g.us`;
    if (/^\d+(?:-\d+)?@g\.us$/.test(normalized)) groups.add(normalized);
  };
  for (const value of groupValues) {
    for (const jid of String(value || '').split(/[,;]/)) allowGroup(jid);
  }
  return {
    allowGroup,
    shouldIgnoreJid(jid) {
      // Missing identifiers and protocol/server messages must reach Baileys.
      if (!jid || jid === 's.whatsapp.net' || jid === '@s.whatsapp.net') return false;
      return !groups.has(jid);
    },
  };
}
