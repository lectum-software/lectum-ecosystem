import { getVideoStreamProvider } from "@/infra/video-stream";
import prisma from "@/modules/muse-capture/database";
import { ContentRepository } from "../repositories/ContentRepository";
import { DownloadRepository } from "../repositories/DownloadRepository";

export async function prepareDownloads(ids: readonly string[], env = process.env) {
  if (env.MUSE_DOWNLOAD_PREPARE_ENABLED !== "true") return { enabled: false, processed: 0 };
  if (
    ids.length < 1 ||
    ids.length > 10 ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !/^[a-zA-Z0-9_-]{8,128}$/.test(id))
  )
    throw new Error("muse_invalid_batch");
  const provider = getVideoStreamProvider();
  if (!provider) return { enabled: true, processed: 0, reason: "provider_unavailable" };
  const jobs = new DownloadRepository();
  const content = new ContentRepository();
  let processed = 0;
  for (const id of ids) {
    if (process.env.MUSE_DOWNLOAD_PREPARE_ENABLED !== "true") break;
    const metadata = await content.detail(id, false);
    if ("unavailable" in metadata) continue;
    const asset = await prisma.video_asset.findUnique({ where: { id } });
    if (asset?.provider !== "cloudflare_stream") continue;
    const lease = await jobs.claim(id, asset.provider_uid);
    if (!lease) continue;
    try {
      const status = await provider.ensureVideoDownload(asset.provider_uid);
      let originalObserved = false;
      if (status.status === "ready") {
        const signed = provider.createDownload(asset.provider_uid, { original: true });
        const probe = await fetch(signed.downloadUrl, {
          method: "HEAD",
          redirect: "error",
          signal: AbortSignal.timeout(15000),
        });
        originalObserved =
          probe.ok &&
          /video\/mp4/i.test(probe.headers.get("content-type") ?? "") &&
          Number(probe.headers.get("content-length")) > 0;
      }
      const item = await content.detail(id, false);
      const ready = originalObserved && !("unavailable" in item);
      if (
        await jobs.finish(id, asset.provider_uid, lease, ready, ready ? null : "original_not_ready")
      )
        processed++;
    } catch {
      await jobs.finish(id, asset.provider_uid, lease, false, "provider_unavailable");
    }
  }
  return { enabled: true, processed };
}
