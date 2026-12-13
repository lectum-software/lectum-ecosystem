import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import type { Application, Request, Response } from "express";
import { PUBLIC_BUCKET, S3 } from "@/config/multer/s3";
import { send } from "@/helpers/return";
import { error } from "@/helpers/translate";
import { isAccountMediaRemoved } from "@/modules/account-deletion/media-cleanup";
import { videoStreamImportObjectKey } from "@/utils/video-stream-import-source";

const getRequestedFile = (file?: string | string[]) => {
  return Array.isArray(file) ? file.join("/") : file;
};

type ObjectHeaders = {
  AcceptRanges?: string;
  CacheControl?: string;
  ContentLength?: number;
  ContentRange?: string;
  ContentType?: string;
  ETag?: string;
  LastModified?: Date;
};

const isSafeObjectKey = (file: string | undefined) =>
  Boolean(
    file &&
      file.length <= 1024 &&
      !file.includes("\\") &&
      !file.includes("\0") &&
      !file.split("/").some((part) => part === "." || part === ".."),
  );

const isAllowedPublicFile = (file: string | undefined) =>
  Boolean(
    isSafeObjectKey(file) &&
      (file?.startsWith("psychologist/avatar/") ||
        file?.startsWith("community/avatar/") ||
        file?.startsWith("psychologist/cover-image/") ||
        file?.startsWith("psychologist/video/") ||
        file?.startsWith("psychologist/video-cover/") ||
        file?.startsWith("patient/avatar/") ||
        file?.startsWith("editorial/avatar/") ||
        file?.startsWith("posts/media/") ||
        file?.startsWith("posts/share-artifacts/") ||
        file?.startsWith("seo/og-image/")),
  );

const setObjectResponseHeaders = (res: Response, data: ObjectHeaders) => {
  res.setHeader("Accept-Ranges", "bytes");

  if (data.CacheControl) res.setHeader("Cache-Control", data.CacheControl);
  if (data.ContentLength !== undefined) {
    res.setHeader("Content-Length", String(data.ContentLength));
  }
  if (data.ContentRange) res.setHeader("Content-Range", data.ContentRange);
  if (data.ContentType) res.setHeader("Content-Type", data.ContentType);
  if (data.ETag) res.setHeader("ETag", data.ETag);
  if (data.LastModified) res.setHeader("Last-Modified", data.LastModified.toUTCString());
};

const normalizeRangeHeader = (value: string | undefined) => {
  if (!value || value.length > 100 || !/^bytes=(?:\d+-\d*|-\d+)$/.test(value)) return undefined;

  return value;
};

const sendNotFound = (res: Response) =>
  send(res, {
    status: 404,
    ...error("not_found"),
    type: 2,
  });

const isVideoObject = (file: string, contentType?: string) =>
  contentType?.trim().toLowerCase().startsWith("video/") === true ||
  /\.(?:mov|mp4|webm)$/i.test(file);

const setStreamImportResponseHeaders = (res: Response) => {
  res.setHeader("Cache-Control", "private, no-store, max-age=0");
  res.setHeader("CDN-Cache-Control", "no-store");
  res.setHeader("Cloudflare-CDN-Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
};

type FileResponseOptions = {
  streamImport?: boolean;
};

const headFile = async (
  file: string | undefined,
  res: Response,
  options: FileResponseOptions = {},
) => {
  if (!file) {
    return sendNotFound(res);
  }

  try {
    if (await isAccountMediaRemoved(file)) return sendNotFound(res);
    const command = new HeadObjectCommand({
      Bucket: PUBLIC_BUCKET,
      Key: file,
    });
    const data = await S3.send(command);
    if (options.streamImport && !isVideoObject(file, data.ContentType)) {
      return sendNotFound(res);
    }
    const contentRange =
      isVideoObject(file, data.ContentType) && data.ContentLength && data.ContentLength > 0
        ? `bytes 0-${data.ContentLength - 1}/${data.ContentLength}`
        : undefined;

    setObjectResponseHeaders(res, { ...data, ContentRange: contentRange });
    if (options.streamImport) setStreamImportResponseHeaders(res);
    return res.status(200).end();
  } catch {
    return sendNotFound(res);
  }
};

const streamFile = async (
  file: string | undefined,
  req: Request,
  res: Response,
  options: FileResponseOptions = {},
) => {
  if (!file) {
    return sendNotFound(res);
  }

  try {
    if (await isAccountMediaRemoved(file)) return sendNotFound(res);
    const range = normalizeRangeHeader(req.headers.range);
    const command = new GetObjectCommand({
      Bucket: PUBLIC_BUCKET,
      Key: file,
      Range: range,
    });
    const data = await S3.send(command);
    if (!data.Body) {
      return sendNotFound(res);
    }

    const body = data.Body as NodeJS.ReadableStream & { destroy?: (error?: Error) => void };
    if (options.streamImport && !isVideoObject(file, data.ContentType)) {
      body.destroy?.();
      return sendNotFound(res);
    }

    const fullContentRange =
      options.streamImport && !range && data.ContentLength && data.ContentLength > 0
        ? `bytes 0-${data.ContentLength - 1}/${data.ContentLength}`
        : undefined;
    setObjectResponseHeaders(res, { ...data, ContentRange: data.ContentRange ?? fullContentRange });
    if (options.streamImport) setStreamImportResponseHeaders(res);

    if (data.ContentRange) {
      res.status(206);
    }

    const destroyBody = () => body.destroy?.();

    body.once("error", () => {
      if (!res.headersSent) res.status(502);
      res.destroy();
    });
    res.once("close", destroyBody);
    res.once("finish", () => res.off("close", destroyBody));
    body.pipe(res);
    return undefined;
  } catch (err) {
    const httpStatusCode =
      err && typeof err === "object" && "$metadata" in err
        ? (err.$metadata as { httpStatusCode?: number } | undefined)?.httpStatusCode
        : undefined;

    if (httpStatusCode === 416) {
      res.setHeader("Accept-Ranges", "bytes");
      return res.status(416).end();
    }

    return sendNotFound(res);
  }
};

export const filesRoute = (server: Application) => {
  const handlePublicFileRequest = async (req: Request, res: Response) => {
    const params = req.params as {
      file?: string | string[];
    };
    const file = getRequestedFile(params.file);

    if (!isAllowedPublicFile(file)) {
      return sendNotFound(res);
    }

    return req.method === "HEAD" ? headFile(file, res) : streamFile(file, req, res);
  };

  const handleVideoStreamImportSource = async (req: Request, res: Response) => {
    if (Object.keys(req.query).length > 0) return sendNotFound(res);

    const params = req.params as { source?: string };
    const file = videoStreamImportObjectKey(params.source);
    if (!file) return sendNotFound(res);

    const options = { streamImport: true } as const;
    return req.method === "HEAD"
      ? headFile(file, res, options)
      : streamFile(file, req, res, options);
  };

  server.head("/public/files/*file", handlePublicFileRequest);
  server.get("/public/files/*file", handlePublicFileRequest);
  server.head("/public/video-stream-import/v1/:source", handleVideoStreamImportSource);
  server.get("/public/video-stream-import/v1/:source", handleVideoStreamImportSource);
};
