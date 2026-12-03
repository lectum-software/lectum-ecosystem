import { callEndpoint } from "@/api/generator";
import { handleReq } from "@/api/handle";

export const pricingNotice = (acknowledge = false) =>
  handleReq<{ acknowledged: boolean }>({
    ...callEndpoint({
      route: "/api/private/account/whatsapp-pricing",
      method: acknowledge ? "POST" : "GET",
      config: { timeout: 4000 },
    }),
    hideError: true,
    signOutOnUnauthorized: false,
  });
