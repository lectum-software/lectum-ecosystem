import { Router } from "express";
import { error500, send } from "@/helpers/return";
import { acknowledgePricingNotice, getPricingNotice } from "./repository";

const routes = Router();
routes.get("/", async (req, res) => {
  try {
    res.setHeader("Cache-Control", "no-store");
    return send(res, { status: 200, success: true, data: await getPricingNotice(req.auth.id!) });
  } catch (error) {
    return error500(res, "whatsapp_pricing_read", error);
  }
});
routes.post("/", async (req, res) => {
  try {
    return send(res, {
      status: 200,
      success: true,
      data: await acknowledgePricingNotice(req.auth.id!),
    });
  } catch (error) {
    return error500(res, "whatsapp_pricing_acknowledge", error);
  }
});
export default routes;
