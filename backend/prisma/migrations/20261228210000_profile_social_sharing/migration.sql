ALTER TABLE "psychologist_profiles"
ADD COLUMN "social_sharing_authorized" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "instagram_collaboration_requested" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "instagram_username" TEXT,
ADD COLUMN "social_sharing_confirmed_at" TIMESTAMP(3);
