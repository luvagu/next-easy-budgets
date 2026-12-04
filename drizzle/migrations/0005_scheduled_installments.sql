ALTER TABLE "installments" ADD COLUMN "due_date" date;--> statement-breakpoint
ALTER TABLE "installments" ADD COLUMN "is_paid" boolean DEFAULT true NOT NULL;