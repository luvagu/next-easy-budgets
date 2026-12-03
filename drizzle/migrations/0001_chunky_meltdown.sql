ALTER TABLE "budgets" ADD COLUMN "is_archived" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "loans" ADD COLUMN "is_archived" boolean DEFAULT false NOT NULL;