import type { Request, Response } from "express";
import { error500, send } from "@/helpers/return";
import { classifyTraffic } from "@/modules/muse-capture/policy";
import service, {
  contactClick as contactClickService,
  contact as contactService,
  posts as postsService,
  reviews as reviewsService,
  searchImpression as searchImpressionService,
  show as showService,
  videoWatch as videoWatchService,
  view as viewService,
} from "./services";

export const index = async (req: Request, res: Response) => {
  try {
    const resolve = await service(req as unknown as Parameters<typeof service>[0]);

    return send(res, resolve);
  } catch (err) {
    return error500(res, "directory_psychologists_index", err);
  }
};

export const show = async (req: Request, res: Response) => {
  try {
    const resolve = await showService(req as unknown as Parameters<typeof showService>[0]);

    return send(res, resolve);
  } catch (err) {
    return error500(res, "directory_psychologists_show", err);
  }
};

export const posts = async (req: Request, res: Response) => {
  try {
    const resolve = await postsService(req as unknown as Parameters<typeof postsService>[0]);

    return send(res, resolve);
  } catch (err) {
    return error500(res, "directory_psychologists_posts", err);
  }
};

export const reviews = async (req: Request, res: Response) => {
  try {
    const resolve = await reviewsService(req as unknown as Parameters<typeof reviewsService>[0]);

    return send(res, resolve);
  } catch (err) {
    return error500(res, "directory_psychologists_reviews", err);
  }
};

export const contact = async (req: Request, res: Response) => {
  Object.assign(req, {
    museTraffic: classifyTraffic(req.get("user-agent"), Boolean(req.admin?.id)),
  });
  try {
    const resolve = await contactService(req as unknown as Parameters<typeof contactService>[0]);

    return send(res, resolve);
  } catch (err) {
    return error500(res, "directory_psychologists_contact", err);
  }
};

export const contactClick = async (req: Request, res: Response) => {
  Object.assign(req, {
    museTraffic: classifyTraffic(req.get("user-agent"), Boolean(req.admin?.id)),
  });
  try {
    const resolve = await contactClickService(
      req as unknown as Parameters<typeof contactClickService>[0],
    );

    return send(res, resolve);
  } catch (err) {
    return error500(res, "directory_psychologists_contact_click", err);
  }
};

export const videoWatch = async (req: Request, res: Response) => {
  try {
    const resolve = await videoWatchService(
      req as unknown as Parameters<typeof videoWatchService>[0],
    );

    return send(res, resolve);
  } catch (err) {
    return error500(res, "directory_psychologists_video_watch", err);
  }
};

export const view = async (req: Request, res: Response) => {
  try {
    const resolve = await viewService(req as unknown as Parameters<typeof viewService>[0]);

    return send(res, resolve);
  } catch (err) {
    return error500(res, "directory_psychologists_view", err);
  }
};

export const searchImpression = async (req: Request, res: Response) => {
  try {
    const resolve = await searchImpressionService(
      req as unknown as Parameters<typeof searchImpressionService>[0],
    );

    return send(res, resolve);
  } catch (err) {
    return error500(res, "directory_psychologists_search_impression", err);
  }
};
