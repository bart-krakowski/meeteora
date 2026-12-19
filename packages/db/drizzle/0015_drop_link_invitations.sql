ALTER TABLE "invitations" DROP CONSTRAINT "invitations_token_unique";--> statement-breakpoint
ALTER TABLE "invitations" DROP CONSTRAINT "invitations_accepted_by_user_id_users_id_fk";
--> statement-breakpoint
DELETE FROM "invitations" WHERE "email" IS NULL OR btrim("email") = '';--> statement-breakpoint
ALTER TABLE "invitations" ALTER COLUMN "email" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "invitations" DROP COLUMN "token";--> statement-breakpoint
ALTER TABLE "invitations" DROP COLUMN "accepted_at";--> statement-breakpoint
ALTER TABLE "invitations" DROP COLUMN "accepted_by_user_id";--> statement-breakpoint
ALTER TABLE "invitations" DROP COLUMN "revoked_at";