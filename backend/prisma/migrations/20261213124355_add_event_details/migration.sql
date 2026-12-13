-- CreateTable
CREATE TABLE "event_details" (
    "event_id" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "image_url" TEXT,
    "days" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "event_details_pkey" PRIMARY KEY ("event_id")
);

-- AddForeignKey
ALTER TABLE "event_details" ADD CONSTRAINT "event_details_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
