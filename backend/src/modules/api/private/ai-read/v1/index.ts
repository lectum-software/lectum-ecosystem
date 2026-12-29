import { Router } from "express";
import { MuseError } from "./DTOs";
import { whatsappClicks } from "./use-cases/analytics";
import { detailContent, listContent } from "./use-cases/content";
import { endpoint } from "./use-cases/controller";
import { dailySummary } from "./use-cases/daily";
import { feedSummary } from "./use-cases/feed";
import { detailMonitoring, listMonitoring } from "./use-cases/monitoring";
import { searchTerms } from "./use-cases/search-terms";
import { meta } from "./use-cases/services";

const routes = Router();
routes.get("/ads/search-terms", endpoint("ads.search-terms", "search_terms", searchTerms));
routes.get("/feed/daily", endpoint("feed.daily", "feed", dailySummary));
routes.get("/feed/videos", endpoint("feed.videos", "feed", feedSummary("video")));
routes.get(
  "/feed/psychologists",
  endpoint("feed.psychologists", "feed", feedSummary("psychologist")),
);
routes.get("/psychologists/monitoring", endpoint("monitoring.list", "monitoring", listMonitoring));
routes.get(
  "/psychologists/:psychologist_code/summary",
  endpoint("monitoring.detail", "monitoring", detailMonitoring),
);
routes.get(
  "/meta",
  endpoint("meta", null, (_req, principal) => meta(principal)),
);
routes.get("/content/videos", endpoint("content.list", "content", listContent));
routes.get("/content/videos/:id", endpoint("content.detail", "content", detailContent));
routes.get(
  "/analytics/whatsapp-clicks",
  endpoint("analytics.whatsapp-clicks", "analytics", whatsappClicks),
);
routes.use(
  endpoint("unknown", null, async () => {
    throw new MuseError(404, "muse_not_found");
  }),
);
export default routes;
