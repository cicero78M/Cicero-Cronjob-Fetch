import { query } from '../../db/index.js';
import { sendDebug } from '../../middleware/debugHandler.js';
import { fetchInstagramCommentsForAttendance } from '../../service/instaRapidService.js';
import { saveInstagramCommentEvidence } from '../../model/instaCommentModel.js';

export async function handleFetchKomentarInstagram(waClient = null, chatId = null, clientId = null, options = {}) {
  const date = options.date || new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const summary = { stored: 0, failed: 0, partial: 0, statuses: [] };
  const { rows } = await query(`SELECT DISTINCT p.shortcode FROM insta_post p
    LEFT JOIN insta_post_clients pc ON pc.shortcode=p.shortcode
    WHERE (LOWER(p.client_id)=LOWER($1) OR LOWER(pc.client_id)=LOWER($1))
      AND (CASE WHEN p.original_created_at IS NOT NULL THEN timezone('Asia/Jakarta',p.original_created_at)
        ELSE p.created_at END)::date=$2::date
    ORDER BY p.shortcode`, [clientId, date]);
  for (const { shortcode } of rows) {
    try {
      const { status } = await fetchInstagramCommentsForAttendance(shortcode, {
        ...options,
        onBatch: (comments, state) => saveInstagramCommentEvidence(shortcode, comments, state),
      });
      if (status.mainPages === 0 && status.errors.length) summary.failed++;
      else summary.stored++;
      if (!status.complete) summary.partial++;
      summary.statuses.push(status);
      sendDebug({ tag: 'IG COMMENT ATTENDANCE', client_id: clientId, msg: JSON.stringify(status) });
    } catch (error) {
      summary.failed++;
      sendDebug({ tag: 'IG COMMENT ATTENDANCE ERROR', client_id: clientId, msg: `${shortcode}: ${error.message}` });
    }
  }
  if (waClient && chatId) await waClient.sendMessage(chatId,
    `Fetch komentar Instagram: tersimpan ${summary.stored}, parsial ${summary.partial}, gagal ${summary.failed}. Absensi: like ATAU komentar per konten.`);
  return summary;
}
