ALTER TABLE "memberships" DROP CONSTRAINT "memberships_organization_id_user_id_pk";--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "memberships" ADD COLUMN "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "logo" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "metadata" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "active_organization_id" text;--> statement-breakpoint
CREATE INDEX "invitations_email_idx" ON "invitations" USING btree ("email");--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_organization_id_user_id_unique" UNIQUE("organization_id","user_id");--> statement-breakpoint
UPDATE "invitations" SET "status" = CASE
	WHEN "revoked_at" IS NOT NULL THEN 'canceled'
	WHEN "accepted_at" IS NOT NULL THEN 'accepted'
	ELSE 'pending'
END;
