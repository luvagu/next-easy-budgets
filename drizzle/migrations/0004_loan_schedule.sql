ALTER TABLE "loans" ADD COLUMN "settlement_date" date;--> statement-breakpoint
ALTER TABLE "loans" ADD COLUMN "schedule_type" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "loans" ADD COLUMN "schedule_value" integer;
--> statement-breakpoint
-- Existing loans keep their date as the "Pay off by" date (schedule: none).
UPDATE "loans" SET "settlement_date" = "due_date" WHERE "due_date" IS NOT NULL;
--> statement-breakpoint
-- Archive is loans-only now: bring any archived budget back to the active list.
UPDATE "budgets" SET "is_archived" = false WHERE "is_archived" = true;
