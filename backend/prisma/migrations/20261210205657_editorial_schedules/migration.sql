-- AlterTable
ALTER TABLE "community_posts" ADD COLUMN     "editorial_avatar" TEXT,
ADD COLUMN     "editorial_name" TEXT;

-- CreateTable
CREATE TABLE "editorial_schedules" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "spreadsheet_id" TEXT NOT NULL,
    "revision" TEXT NOT NULL,
    "admin_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "community_id" TEXT NOT NULL,
    "public_name" TEXT NOT NULL,
    "avatar_url" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "scheduled_at" TIMESTAMP(3) NOT NULL,
    "approved_at" TIMESTAMP(3) NOT NULL,
    "published_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "post_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "editorial_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "editorial_schedules_source_id_key" ON "editorial_schedules"("source_id");

-- CreateIndex
CREATE UNIQUE INDEX "editorial_schedules_post_id_key" ON "editorial_schedules"("post_id");

-- CreateIndex
CREATE INDEX "editorial_schedules_status_scheduled_at_idx" ON "editorial_schedules"("status", "scheduled_at");

-- AddForeignKey
ALTER TABLE "editorial_schedules" ADD CONSTRAINT "editorial_schedules_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "editorial_schedules" ADD CONSTRAINT "editorial_schedules_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "editorial_schedules" ADD CONSTRAINT "editorial_schedules_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "editorial_schedules" ADD CONSTRAINT "editorial_schedules_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "community_posts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
