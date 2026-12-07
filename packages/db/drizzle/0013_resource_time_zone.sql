ALTER TABLE "resources" ADD COLUMN "time_zone" text;--> statement-breakpoint
UPDATE "resources"
SET "time_zone" = "organizations"."time_zone"
FROM "organizations"
WHERE "organizations"."id" = "resources"."organization_id";--> statement-breakpoint
ALTER TABLE "resources" ALTER COLUMN "time_zone" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" DROP COLUMN "time_zone";
