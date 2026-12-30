import { prisma } from "@/external/prisma/client";
import { captureOperationalError, flushSentry } from "@/infra/observability/sentry";
import { startCourtesyNoticeScheduler, stopCourtesyNoticeScheduler } from "@/main/billing/courtesy";
import { startBillingDunningScheduler, stopBillingDunningScheduler } from "@/main/billing/dunning";
import { startInvoiceScheduler, stopInvoiceScheduler } from "@/main/billing/invoices";
import {
  startNotificationCampaignScheduler,
  stopNotificationCampaignScheduler,
} from "@/main/notification/campaigns";
import {
  startNotificationDigestScheduler,
  stopNotificationDigestScheduler,
} from "@/main/notification/digests";
import { soc } from "@/main/socket/state";
import {
  startAccountMediaCleanup,
  stopAccountMediaCleanup,
} from "@/modules/account-deletion/media-cleanup";
import {
  startStripeBillingScheduler,
  stopStripeBillingScheduler,
} from "@/modules/billing/stripe/scheduler";
import {
  startEditorialScheduler,
  stopEditorialScheduler,
} from "@/modules/editorial-publishing/scheduler";
import {
  startAttributionRetention,
  stopAttributionRetention,
} from "@/modules/marketing/attribution-retention";
import {
  startMetaDeliveryScheduler,
  stopMetaDeliveryScheduler,
} from "@/modules/marketing/delivery-scheduler";
import {
  startVisibilityReturns,
  stopVisibilityReturns,
} from "@/modules/profile-visibility/scheduler";
import {
  startAutomaticCaptions,
  stopAutomaticCaptions,
} from "@/modules/video-assets/captions/scheduler";
import {
  startDistributionResults,
  stopDistributionResults,
} from "@/modules/video-distribution/contact-results-service";
import {
  startPerformanceRetention,
  stopPerformanceRetention,
} from "@/modules/video-distribution/performance-retention-scheduler";
import { toSafeErrorLog } from "@/utils/safe-error-log";
import app from "./app";
import { env } from "./environment";

const server = app.listen(env.PORT, () => {
  console.log("Backend iniciado.");
  startEditorialScheduler();
  startNotificationDigestScheduler();
  startNotificationCampaignScheduler();
  startBillingDunningScheduler();
  startCourtesyNoticeScheduler();
  startStripeBillingScheduler();
  startInvoiceScheduler();
  startAccountMediaCleanup();
  startAutomaticCaptions();
  startAttributionRetention();
  startMetaDeliveryScheduler();
  startDistributionResults();
  startPerformanceRetention();
  startVisibilityReturns();
});

let shuttingDown = false;

const shutdown = async () => {
  if (shuttingDown) return;
  shuttingDown = true;

  await stopEditorialScheduler();
  stopNotificationCampaignScheduler();
  stopNotificationDigestScheduler();
  stopBillingDunningScheduler();
  stopCourtesyNoticeScheduler();
  stopStripeBillingScheduler();
  stopInvoiceScheduler();
  stopAccountMediaCleanup();
  stopAutomaticCaptions();
  await stopAttributionRetention();
  await stopMetaDeliveryScheduler();
  await stopDistributionResults();
  await stopPerformanceRetention();
  await stopVisibilityReturns();
  soc?.disconnectSockets(true);

  const forceCloseTimer = setTimeout(() => {
    server.closeAllConnections();
  }, 10_000);

  try {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error && (error as NodeJS.ErrnoException).code !== "ERR_SERVER_NOT_RUNNING") {
          reject(error);
          return;
        }

        resolve();
      });
      server.closeIdleConnections();
    });
    await prisma.$disconnect();
    process.exitCode = 0;
  } catch (error) {
    captureOperationalError(error, {
      boundary: "shutdown",
      classification: "BackendShutdownError",
    });
    console.error("[SHUTDOWN] Falha ao encerrar a API com segurança.", {
      ...toSafeErrorLog(error, "UnknownShutdownError"),
    });
    process.exitCode = 1;
  } finally {
    clearTimeout(forceCloseTimer);
    await flushSentry();
  }
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

export default app;
