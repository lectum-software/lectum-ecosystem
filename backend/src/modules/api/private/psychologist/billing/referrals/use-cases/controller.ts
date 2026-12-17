import type { Request, Response } from "express";
import { error500, send } from "@/helpers/return";
import { error } from "@/helpers/translate";
import { ReferralConflictError } from "@/modules/billing/referrals/repository";
import { StripeBillingError } from "@/modules/billing/stripe/policy";
import type { IReferralsDTO } from "../DTOs/IReferralsDTO";
import * as services from "./services";

const controller =
  (service: (data: IReferralsDTO) => Promise<unknown>) => async (req: Request, res: Response) => {
    try {
      return send(res, {
        status: 200,
        success: true,
        data: await service(req as unknown as IReferralsDTO),
      });
    } catch (failure) {
      if (failure instanceof StripeBillingError)
        return send(res, { status: failure.status, ...error(failure.code, {}) });
      if (failure instanceof ReferralConflictError)
        return send(res, { status: 409, ...error("billing_referral_unavailable", {}) });
      return error500(res, "professional_referrals", failure);
    }
  };
export const show = controller(services.show);
export const issue = controller(services.issue);
export const checkCode = controller(services.checkCode);
