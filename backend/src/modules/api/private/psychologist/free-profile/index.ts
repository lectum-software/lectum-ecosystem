import { Router } from "express";
import multer from "@/config/multer";
import { UPLOAD_LIMITS } from "@/config/multer/limits";
import { saveVisibilityPreferences } from "@/modules/profile-visibility/controller";
import {
  abortProfileVideoMultipartUpload,
  completeProfileVideoMultipartUpload,
  hideProfile,
  initiateProfileVideoMultipartUpload,
  removeAvatar,
  removeCoverImage,
  removeVideo,
  saveDraft,
  show,
  update,
  uploadAvatar,
  uploadCoverImage,
  uploadProfileVideoMultipartPart,
  uploadVideo,
  uploadVideoCover,
} from "./use-cases/controller";
import {
  videoMultipartAbortValidator,
  videoMultipartCompleteValidator,
  videoMultipartInitiateValidator,
} from "./validator";

const routes = Router();

routes.get("", show);
routes.put("", update);
routes.put("/draft", saveDraft);
routes.delete("/visibility", hideProfile);
routes.put("/visibility/preferences", saveVisibilityPreferences);
routes.delete("/visibility/preferences", saveVisibilityPreferences);
routes.post(
  "/avatar",
  multer({
    single: "avatar",
    allowed: ["image/jpeg", "image/png", "image/webp"],
    size: UPLOAD_LIMITS.psychologist.avatarMb,
  }),
  uploadAvatar,
);
routes.delete("/avatar", removeAvatar);
routes.post(
  "/cover-image",
  multer({
    single: "cover-image",
    allowed: ["image/jpeg", "image/png", "image/webp"],
    size: UPLOAD_LIMITS.psychologist.coverImageMb,
  }),
  uploadCoverImage,
);
routes.delete("/cover-image", removeCoverImage);
routes.post(
  "/video/multipart/initiate",
  videoMultipartInitiateValidator,
  initiateProfileVideoMultipartUpload,
);
routes.post("/video/multipart/part", uploadProfileVideoMultipartPart);
routes.post(
  "/video/multipart/complete",
  videoMultipartCompleteValidator,
  completeProfileVideoMultipartUpload,
);
routes.delete("/video/multipart", videoMultipartAbortValidator, abortProfileVideoMultipartUpload);
routes.post("/video", uploadVideo);
routes.post(
  "/video/cover",
  multer({
    single: "video-cover",
    allowed: ["image/jpeg", "image/png", "image/webp"],
    size: UPLOAD_LIMITS.psychologist.videoCoverMb,
  }),
  uploadVideoCover,
);
routes.delete("/video", removeVideo);

export default routes;
