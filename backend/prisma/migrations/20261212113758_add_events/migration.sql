-- CreateEnum
CREATE TYPE "EventCategory" AS ENUM ('CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'FESTIVAL', 'OTHER');

-- CreateTable
CREATE TABLE "events" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "category" "EventCategory" NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "price_paise" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL,
    "seats_available" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "events_code_key" ON "events"("code");

-- CreateIndex
CREATE INDEX "events_starts_at_idx" ON "events"("starts_at");

-- Business invariants enforced by the database itself
ALTER TABLE "events" ADD CONSTRAINT "events_seats_within_capacity" CHECK ("seats_available" >= 0 AND "seats_available" <= "capacity");
ALTER TABLE "events" ADD CONSTRAINT "events_capacity_positive" CHECK ("capacity" >= 1);
ALTER TABLE "events" ADD CONSTRAINT "events_price_non_negative" CHECK ("price_paise" >= 0);
