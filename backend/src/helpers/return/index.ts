import type { Response } from "express";
import { captureOperationalError } from "@/infra/observability/sentry";
import { sanitizePublicErrorData, sanitizePublicErrorMessage } from "@/utils/public-error";
import { sanitizePublicResponseData } from "@/utils/public-response";
import { toSafeErrorLog } from "@/utils/safe-error-log";
import { sanitizeSensitiveData } from "@/utils/sanitize-sensitive";
import { applyUserAuthCookie } from "@/utils/user-auth-cookie";

export type Resolve = {
  schema_version?: string;
  allowBillingIntentSecret?: boolean;
  allowAuthTokens?: boolean;
  allowSignedMediaUrls?: boolean;
  status?: number;
  success: boolean;
  data?: unknown;
  message?: string;
  errors?: unknown;
  error?: string;
  code?: unknown;
  entity?: "c" | "d" | "s";
  type?: number | string;
};

export const send = (res: Response, resolve: Resolve) => {
  const versionedResolve = res.req.originalUrl?.startsWith("/api/private/ai-read/v1/")
    ? { ...resolve, schema_version: "1.0" }
    : resolve;
  const cookieAwareResolve = applyUserAuthCookie(res.req, res, versionedResolve);
  const {
    allowBillingIntentSecret = false,
    allowAuthTokens = false,
    allowSignedMediaUrls = false,
    entity: _entity,
    type: _type,
    ...publicResolve
  } = cookieAwareResolve;
  const sanitizedResolve = {
    ...publicResolve,
    data: sanitizePublicResponseData(
      sanitizeSensitiveData(cookieAwareResolve.data, {
        allowBillingIntentSecret:
          allowBillingIntentSecret === true &&
          publicResolve.success === true &&
          res.req.method === "POST" &&
          res.req.auth?.role === "psicologo" &&
          typeof res.req.auth.id === "string" &&
          /^\/api\/private\/psychologist\/billing\/stripe\/(?:checkout|payment-method)(?:\/[A-Za-z0-9_-]{1,128}\/confirm)?\/?$/.test(
            (res.req.originalUrl || res.req.path || "").split("?")[0],
          ),
        allowSignedMediaUrls,
        removeAuthTokens: !allowAuthTokens,
      }),
      {
        viewerId: res.req.auth?.id,
        revealAnonymousAuthors: Boolean(res.req.admin?.id),
      },
    ),
  };

  if (sanitizedResolve.success) {
    return res.status(sanitizedResolve.status || 200).send(sanitizedResolve);
  }

  const objectError: Resolve = {
    status: sanitizedResolve.status,
    success: false,
    ...(publicResolve.schema_version === "1.0" ? { schema_version: "1.0" } : {}),
  };

  if (sanitizedResolve.message) {
    objectError.message = sanitizePublicErrorMessage(sanitizedResolve.message);
  }
  if (sanitizedResolve.error) {
    objectError.error = sanitizePublicErrorMessage(sanitizedResolve.error);
  }
  if (sanitizedResolve.errors)
    objectError.errors = sanitizePublicErrorData(
      sanitizeSensitiveData(sanitizedResolve.errors, {
        removeAuthTokens: true,
        removePii: true,
      }),
    );
  if (sanitizedResolve.code) objectError.code = sanitizedResolve.code;
  // `error()` usa `data` internamente para interpolar traduções. Esses parâmetros
  // (por exemplo nomes de modelos) não fazem parte do contrato público de falha.

  return res.status(sanitizedResolve.status || 400).send(objectError);
};

export const error500 = (res: Response, type: number | string, err: unknown) => {
  captureOperationalError(err, {
    boundary: "http_controller",
    classification: "HttpControllerError",
    operation: type,
  });
  console.error("[INTERNAL ERROR] Falha ao processar a solicitação.", {
    ...toSafeErrorLog(err),
    type,
  });

  return send(res, {
    status: 500,
    success: false,
    error: "Não foi possível concluir a solicitação agora.",
    type,
  });
};
