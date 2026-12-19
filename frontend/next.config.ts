import { withSentryConfig } from "@sentry/nextjs";
import type { NextConfig } from "next";
import packageMetadata from "./package.json";
import {
  getPublicApiSource,
  getPublicAssetSources,
  isIpLiteralHostname,
  isLocalAssetHostname,
  parsePublicAssetSource,
} from "./src/utils/public-asset-sources";
import {
  getSentryIngestOrigin,
  resolveSentryBuildConfiguration,
  resolveSentryRelease,
} from "./src/utils/sentry-policy";

type RemotePattern = NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number];

const publicAssetSources = getPublicAssetSources();
const remotePatterns: RemotePattern[] = publicAssetSources.map((source) => ({
  hostname: source.hostname,
  port: source.port,
  protocol: source.protocol,
}));
const assetCspSources = publicAssetSources.map((source) => source.origin);
const allowedDevOrigins = new Set<string>();
const stripeScriptCspSources = ["https://js.stripe.com", "https://*.js.stripe.com"];
const stripeFrameCspSources = [...stripeScriptCspSources, "https://hooks.stripe.com"];
const mercadoPagoCoreCspSources = [
  "https://mercadopago.com",
  "https://*.mercadopago.com",
  "https://mercadopago.com.br",
  "https://*.mercadopago.com.br",
];
const mercadoPagoStaticCspSources = [
  "https://http2.mlstatic.com",
  "https://api-static.mercadopago.com",
];
const cepLookupCspSources = ["https://viacep.com.br"];
const cloudflareStreamCspSources = ["https://*.cloudflarestream.com"];
const cloudflareStreamUploadCspSources = ["https://upload.videodelivery.net"];
const sentryIngestOrigin = getSentryIngestOrigin(
  process.env.NEXT_PUBLIC_SENTRY_DSN,
  process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT,
);
const mercadoPagoScriptCspSources = [
  "https://sdk.mercadopago.com",
  "https://www.mercadopago.com",
  "https://www.mercadopago.com.br",
  ...mercadoPagoStaticCspSources,
];

const getApiCspSources = () => {
  const source = getPublicApiSource();
  if (!source) return [];

  const socketProtocol = source.protocol === "https" ? "wss:" : "ws:";
  return [source.origin, `${socketProtocol}//${source.host}`];
};

const experiencePreview =
  process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_EXPERIENCE_PREVIEW === "true";
const experienceEnabled =
  process.env.NEXT_PUBLIC_EXPERIENCE_ENABLED !== "false" &&
  (process.env.NODE_ENV === "production" || experiencePreview);
const googleEnabled =
  process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ENABLED === "true" &&
  /^G-[A-Z0-9]{6,20}$/.test(process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID || "");
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} ${mercadoPagoScriptCspSources.join(" ")} ${stripeScriptCspSources.join(" ")}`,
  `style-src 'self' 'unsafe-inline' ${mercadoPagoStaticCspSources.join(" ")}`,
  `font-src 'self' data: ${mercadoPagoStaticCspSources.join(" ")}`,
  `img-src 'self' data: blob: ${assetCspSources.join(" ")} ${mercadoPagoStaticCspSources.join(" ")} ${mercadoPagoCoreCspSources.join(" ")} ${cloudflareStreamCspSources.join(" ")}`,
  `media-src 'self' blob: ${assetCspSources.join(" ")} ${cloudflareStreamCspSources.join(" ")}`,
  `connect-src 'self' ${getApiCspSources().join(" ")} ${mercadoPagoCoreCspSources.join(" ")} ${mercadoPagoStaticCspSources.join(" ")} ${cepLookupCspSources.join(" ")} ${cloudflareStreamCspSources.join(" ")} ${cloudflareStreamUploadCspSources.join(" ")} ${sentryIngestOrigin ?? ""} https://*.mercadolibre.com https://api.stripe.com`,
  `frame-src ${mercadoPagoCoreCspSources.join(" ")} https://*.mercadolibre.com ${stripeFrameCspSources.join(" ")}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
]
  .map((directive) => {
    if (process.env.NEXT_PUBLIC_META_PIXEL_ENABLED === "true") {
      if (directive.startsWith("script-src ")) directive += " https://connect.facebook.net";
      if (directive.startsWith("connect-src ") || directive.startsWith("img-src "))
        directive += " https://www.facebook.com https://connect.facebook.net";
    }
    if (googleEnabled) {
      if (directive.startsWith("script-src ")) directive += " https://www.googletagmanager.com";
      if (directive.startsWith("connect-src ") || directive.startsWith("img-src "))
        directive +=
          " https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://www.googletagmanager.com";
    }
    if (!experienceEnabled) return directive;
    if (directive.startsWith("script-src ")) return `${directive} https://scripts.clarity.ms`;
    if (directive.startsWith("connect-src ")) return `${directive} https://b.clarity.ms`;
    return directive;
  })
  .join("; ");
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy,
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

if (process.env.NODE_ENV === "production") {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  });
}

const addAllowedDevOrigin = (value?: string | null) => {
  const raw = value?.trim();
  const hasControlCharacter = value
    ? Array.from(value).some((character) => {
        const code = character.charCodeAt(0);
        return code <= 31 || code === 127;
      })
    : false;
  if (!raw || raw.length > 2048 || raw.includes("*") || raw.includes("\\") || hasControlCharacter) {
    return;
  }

  let source: ReturnType<typeof parsePublicAssetSource>;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (url.username || url.password) return;

    source = parsePublicAssetSource(url.origin);
  } catch {
    return;
  }

  if (
    !source ||
    isIpLiteralHostname(source.hostname) ||
    isLocalAssetHostname(source.hostname) ||
    source.protocol === "http"
  ) {
    return;
  }

  allowedDevOrigins.add(source.host);
};

addAllowedDevOrigin(process.env.NEXT_PUBLIC_API_URL);
addAllowedDevOrigin(process.env.NEXT_PUBLIC_LOGIN_URL);
process.env.NEXT_PUBLIC_IMAGE_REMOTE_HOSTS?.split(",")
  .map((entry) => entry.trim())
  .filter(Boolean)
  .forEach((entry) => {
    addAllowedDevOrigin(entry);
  });

const nextConfig: NextConfig = {
  // Keep the optional privacy preview separate from an already-running dev server.
  distDir:
    process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_EXPERIENCE_PREVIEW === "true"
      ? ".next-experience-preview"
      : ".next",
  logging: {
    // Stripe may append a client secret during bank authentication. Do not log
    // the incoming callback before the proxy strips its query parameters.
    incomingRequests: { ignore: [/^\/app\/profissional\/assinatura\/retorno(?:[/?]|$)/] },
  },
  webpack(config) {
    if (process.env.LECTUM_LOW_DISK_MODE === "1") {
      config.cache = false;
    }
    return config;
  },
  env: {
    LECTUM_APP_VERSION: packageMetadata.version,
  },
  async redirects() {
    return [
      {
        source: "/psicologos-em-video",
        destination:
          "https://www.lectum.com.br/?utm_source=instagram&utm_medium=organic_social&utm_campaign=bio_profile",
        permanent: false,
      },
      {
        source: "/psychologist/cfp",
        destination: "/app/profissional/cfp",
        permanent: false,
      },
      {
        source: "/psychologist/cfp/:path*",
        destination: "/app/profissional/cfp/:path*",
        permanent: false,
      },
      {
        source: "/app/account/need-reset",
        destination: "/app/conta/redefinir-senha",
        permanent: true,
      },
      {
        source: "/app/settings/notifications",
        destination: "/app/configuracoes/notificacoes",
        permanent: true,
      },
      {
        source: "/app/settings/account",
        destination: "/app/configuracoes/conta",
        permanent: true,
      },
      {
        source: "/app/profile/edit",
        destination: "/app/perfil/editar",
        permanent: true,
      },
      {
        source: "/app/profile",
        destination: "/app/perfil",
        permanent: true,
      },
      {
        source: "/app/notifications",
        destination: "/app/notificacoes",
        permanent: true,
      },
      {
        source: "/app/favorites",
        destination: "/app/favoritos",
        permanent: true,
      },
      {
        source: "/app/following",
        destination: "/app/comunidades-seguidas",
        permanent: true,
      },
      {
        source: "/app/posts/mine",
        destination: "/app/publicacoes/minhas",
        permanent: true,
      },
      {
        source: "/app/posts/saved",
        destination: "/app/publicacoes/salvas",
        permanent: true,
      },
      {
        source: "/app/reviews/success",
        destination: "/app/avaliacoes/sucesso",
        permanent: true,
      },
      {
        source: "/app/reviews/new",
        destination: "/app/avaliacoes/nova",
        permanent: true,
      },
      {
        source: "/app/reviews",
        destination: "/app/avaliacoes",
        permanent: true,
      },
      {
        source: "/app/professional/profile/setup",
        destination: "/app/profissional/perfil/configurar",
        permanent: true,
      },
      {
        source: "/app/professional/billing/subscription",
        destination: "/app/profissional/assinatura/gerenciar",
        permanent: true,
      },
      {
        source: "/app/professional/billing/checkout",
        destination: "/app/profissional/assinatura/pagamento",
        permanent: true,
      },
      {
        source: "/app/professional/billing/address",
        destination: "/app/profissional/assinatura/endereco",
        permanent: true,
      },
      {
        source: "/app/professional/billing/card",
        destination: "/app/profissional/assinatura/cartao",
        permanent: true,
      },
      {
        source: "/app/professional/billing/plans",
        destination: "/app/profissional/assinatura/planos",
        permanent: true,
      },
      {
        source: "/app/professional/billing",
        destination: "/app/profissional/assinatura",
        permanent: true,
      },
      {
        source: "/app/professional/analytics",
        destination: "/app/profissional/estatisticas",
        permanent: true,
      },
      {
        source: "/app/professional/reviews",
        destination: "/app/profissional/avaliacoes",
        permanent: true,
      },
      {
        source: "/app/professional/whatsapp/verify",
        destination: "/app/profissional/whatsapp/verificar",
        permanent: true,
      },
      {
        source: "/app/professional/cfp",
        destination: "/app/profissional/cfp",
        permanent: true,
      },
      {
        source: "/app/psychologist/:id/contact",
        destination: "/app/psicologo/:id/contato",
        permanent: true,
      },
      {
        source: "/app/psychologist/:id",
        destination: "/app/psicologo/:id",
        permanent: true,
      },
      {
        source: "/app/psychologists",
        destination: "/app/psicologos",
        permanent: true,
      },
      {
        source: "/app/community/suggest/success",
        destination: "/app/comunidades/sugerir/sucesso",
        permanent: true,
      },
      {
        source: "/app/community/suggest",
        destination: "/app/comunidades/sugerir",
        permanent: true,
      },
      {
        source: "/app/community/top-mentors",
        destination: "/app/comunidades/top-mentores",
        permanent: true,
      },
      {
        source: "/app/community/post/new",
        destination: "/app/comunidades/publicacao/nova",
        permanent: true,
      },
      {
        source: "/app/community/:slug/post/new",
        destination: "/app/comunidades/:slug/publicacao/nova",
        permanent: true,
      },
      {
        source: "/app/community/:slug/post/success",
        destination: "/app/comunidades/:slug/publicacao/sucesso",
        permanent: true,
      },
      {
        source: "/app/community/:slug/post/:id/thread/:replyId",
        destination: "/app/comunidades/:slug/publicacao/:id/resposta/:replyId",
        permanent: true,
      },
      {
        source: "/app/community/:slug/post/:id",
        destination: "/app/comunidades/:slug/publicacao/:id",
        permanent: true,
      },
      {
        source: "/app/community/:slug",
        destination: "/app/comunidades/:slug",
        permanent: true,
      },
      {
        source: "/app/community",
        destination: "/app/comunidades",
        permanent: true,
      },
      {
        source: "/psychologists/:id/contact",
        destination: "/psicologos/:id/contato",
        permanent: true,
      },
      {
        source: "/psychologists/:id",
        destination: "/psicologos/:id",
        permanent: true,
      },
      {
        source: "/psychologists",
        destination: "/psicologos",
        permanent: true,
      },
      {
        source: "/community/feed",
        destination: "/",
        permanent: true,
      },
      {
        source: "/comunidades/feed",
        destination: "/",
        permanent: true,
      },
      {
        source: "/community/top-mentors",
        destination: "/comunidades/top-mentores",
        permanent: true,
      },
      {
        source: "/community/:slug/post/:id/thread/:replyId",
        destination: "/comunidades/:slug/publicacao/:id/resposta/:replyId",
        permanent: true,
      },
      {
        source: "/community/:slug/post/:id",
        destination: "/comunidades/:slug/publicacao/:id",
        permanent: true,
      },
      {
        source: "/community/:slug",
        destination: "/comunidades/:slug",
        permanent: true,
      },
      {
        source: "/community",
        destination: "/comunidades",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/app/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/app/profissional/assinatura/retorno",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/auth/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/dashboard/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/patient/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/paciente/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/psychologist/cfp/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  allowedDevOrigins: Array.from(allowedDevOrigins),
  images: {
    remotePatterns,
  },
  turbopack: {
    root: process.cwd(),
  },
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
};

const sentryBuildConfiguration = resolveSentryBuildConfiguration(process.env);
const canUploadSentrySourceMaps = Boolean(sentryIngestOrigin && sentryBuildConfiguration);
const sentryRelease = resolveSentryRelease(packageMetadata.version);
let didWarnAboutSentryUploadFailure = false;

export default withSentryConfig(nextConfig, {
  authToken: canUploadSentrySourceMaps ? sentryBuildConfiguration?.authToken : undefined,
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
    excludeReplayIframe: true,
    excludeReplayShadowDom: true,
    excludeReplayWorker: true,
    excludeTracing: true,
  },
  errorHandler: () => {
    if (didWarnAboutSentryUploadFailure) return;
    didWarnAboutSentryUploadFailure = true;
    console.warn("[observability] Não foi possível publicar os mapas de origem.");
  },
  org: canUploadSentrySourceMaps ? sentryBuildConfiguration?.org : undefined,
  project: canUploadSentrySourceMaps ? sentryBuildConfiguration?.project : undefined,
  release: {
    create: canUploadSentrySourceMaps,
    finalize: canUploadSentrySourceMaps,
    name: canUploadSentrySourceMaps ? sentryRelease : undefined,
  },
  routeManifestInjection: false,
  sentryUrl: canUploadSentrySourceMaps ? sentryBuildConfiguration?.sentryUrl : undefined,
  silent: true,
  sourcemaps: {
    deleteSourcemapsAfterUpload: true,
    disable: !canUploadSentrySourceMaps,
    filesToDeleteAfterUpload: [".next/static/**/*.map"],
  },
  suppressOnRouterTransitionStartWarning: true,
  telemetry: false,
  widenClientFileUpload: false,
});
