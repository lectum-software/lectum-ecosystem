import { Router } from "express";
import { guardMeasurementIdentity } from "@/modules/marketing/internal-measurement";
import optionalAuth from "../../../middlewares/optional-auth";
import { museIntent } from "./muse-intent";
import { presentationDeliveryRoutes } from "./presentation-delivery";
import {
  contact,
  contactClick,
  index,
  posts,
  reviews,
  searchImpression,
  show,
  videoWatch,
  view,
} from "./use-cases/controller";
import validator, {
  contactClickValidator,
  contactValidator,
  profileListValidator,
  profileShowValidator,
  profileVideoWatchValidator,
  searchImpressionValidator,
} from "./validator";

const routes = Router();

routes.use("/presentation-delivery", presentationDeliveryRoutes());

routes.get(
  "",
  optionalAuth,
  (req, res, next) =>
    validator(req, res, (e: Error) => {
      if (!e) return next();
    }),
  index,
);
routes.post("/:id/muse-intent", optionalAuth, guardMeasurementIdentity, museIntent);
routes.post("/:id/contact", optionalAuth, guardMeasurementIdentity, contactValidator, contact);
routes.post(
  "/:id/contact-click",
  optionalAuth,
  guardMeasurementIdentity,
  contactClickValidator,
  contactClick,
);
routes.post("/:id/view", optionalAuth, profileShowValidator, view);
routes.post("/:id/search-impression", optionalAuth, searchImpressionValidator, searchImpression);
routes.post("/:id/video-watch", optionalAuth, profileVideoWatchValidator, videoWatch);
routes.get("/:id/posts", optionalAuth, profileListValidator, posts);
routes.get("/:id/reviews", optionalAuth, profileListValidator, reviews);
routes.get("/:id", optionalAuth, profileShowValidator, show);

export default routes;
