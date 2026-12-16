import { createHash } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { matchesDeclaredFileType } from "@/config/multer/file-signature";
import { isR2Configured, PUBLIC_BUCKET, S3 } from "@/config/multer/s3";
import { publicFileUrl } from "@/utils/public-origin";
import type { BridgeRow } from "./bridge-client";
import { EditorialError } from "./policy";
export const validateBridgePhoto = async (photo: NonNullable<BridgeRow["photo"]>) => {
  const raw = photo.base64;
  if (!raw || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) throw new EditorialError("editorial_invalid");
  const buffer = Buffer.from(raw, "base64");
  if (
    buffer.toString("base64") !== raw ||
    buffer.length > 5 * 1024 * 1024 ||
    createHash("sha256").update(buffer).digest("hex") !== photo.sha256 ||
    !matchesDeclaredFileType(buffer, photo.mime)
  )
    throw new EditorialError("editorial_invalid");
  const meta = await sharp(buffer, { limitInputPixels: 25000000 }).metadata();
  if (!meta.width || !meta.height || (meta.pages || 1) !== 1)
    throw new EditorialError("editorial_invalid");
  return buffer;
};
export const saveBridgePhoto = async (photo: NonNullable<BridgeRow["photo"]>) => {
  if (!isR2Configured()) throw new EditorialError("editorial_unavailable");
  const buffer = await validateBridgePhoto(photo);
  const extension = photo.mime === "image/jpeg" ? "jpg" : photo.mime.split("/")[1];
  const key = `editorial/avatar/${photo.sha256}.${extension}`;
  const url = publicFileUrl(key);
  if (!url) throw new EditorialError("editorial_unavailable");
  await S3.send(
    new PutObjectCommand({
      Bucket: PUBLIC_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: photo.mime,
      CacheControl: "public, max-age=31536000, immutable",
      ContentLength: buffer.length,
    }),
    { abortSignal: AbortSignal.timeout(15000) },
  );
  return url;
};
