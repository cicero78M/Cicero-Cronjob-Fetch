/** Migration client_service_units must precede deployment. No parent status gating. */
export function serviceUnitContentEligible(clientExpression, timestampExpression) {
  return `NOT EXISTS (SELECT 1 FROM client_service_units su
    WHERE su.client_id = ${clientExpression}
      AND (${timestampExpression} IS NULL OR ${timestampExpression} < su.starts_at))`;
}

export function serviceUnitConflictAllowed(table) {
  if (!['insta_post', 'tiktok_post'].includes(table)) throw new Error('Unsupported content table');
  return `(${table}.client_id = EXCLUDED.client_id OR NOT EXISTS (
    SELECT 1 FROM client_service_units su
    WHERE su.client_id IN (${table}.client_id, EXCLUDED.client_id)))`;
}

export function isWithinServiceUnitPeriod(timestamp, startsAt) {
  if (!startsAt) return true;
  const start = new Date(startsAt).getTime();
  const numeric = typeof timestamp === 'number' || /^\d+(\.\d+)?$/.test(String(timestamp || ''));
  const value = numeric ? Number(timestamp) : timestamp;
  const date = new Date(numeric && value < 1e12 ? value * 1000 : value).getTime();
  return Number.isFinite(start) && Number.isFinite(date) && date >= start;
}
