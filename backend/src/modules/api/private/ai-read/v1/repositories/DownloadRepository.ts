import prisma from "@/modules/muse-capture/database";
export class DownloadRepository {
  async claim(id: string, uid: string) {
    const rows = await prisma.$queryRaw<Array<{ lease_until: Date }>>`
   INSERT INTO ai_content_downloads(asset_id,provider_uid,state,lease_until,attempts)
   VALUES(${id},${uid},'preparing',date_trunc('milliseconds',now())+interval '5 minutes',1)
   ON CONFLICT(asset_id) DO UPDATE SET lease_until=date_trunc('milliseconds',now())+interval '5 minutes',
   attempts=CASE WHEN ai_content_downloads.state='ready' OR ai_content_downloads.provider_uid<>EXCLUDED.provider_uid
    THEN 1 ELSE ai_content_downloads.attempts+1 END,
   state='preparing',provider_uid=EXCLUDED.provider_uid
   WHERE (ai_content_downloads.lease_until IS NULL OR ai_content_downloads.lease_until<now())
   AND (ai_content_downloads.state='ready' OR ai_content_downloads.attempts<3 OR ai_content_downloads.provider_uid<>EXCLUDED.provider_uid)
   AND (ai_content_downloads.state<>'ready' OR ai_content_downloads.observed_at IS NULL
    OR ai_content_downloads.observed_at<now()-interval '24 hours' OR ai_content_downloads.provider_uid<>EXCLUDED.provider_uid)
   RETURNING lease_until`;
    return rows[0]?.lease_until ?? null;
  }
  async finish(id: string, uid: string, lease: Date, ready: boolean, reason: string | null) {
    const result = await prisma.ai_content_downloads.updateMany({
      where: { asset_id: id, provider_uid: uid, lease_until: lease },
      data: {
        state: ready ? "ready" : "unavailable",
        observed_at: new Date(),
        lease_until: null,
        attempts: ready ? 0 : undefined,
        reason: ready ? null : reason,
      },
    });
    return result.count === 1;
  }
}
