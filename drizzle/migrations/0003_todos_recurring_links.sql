ALTER TABLE "todos" ADD COLUMN "recurrence" text;--> statement-breakpoint
ALTER TABLE "todos" ADD COLUMN "loan_id" uuid;--> statement-breakpoint
ALTER TABLE "todos" ADD COLUMN "budget_id" uuid;--> statement-breakpoint
ALTER TABLE "todos" ADD COLUMN "inventory_item_id" uuid;--> statement-breakpoint
ALTER TABLE "todos" ADD CONSTRAINT "todos_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "todos" ADD CONSTRAINT "todos_budget_id_budgets_id_fk" FOREIGN KEY ("budget_id") REFERENCES "public"."budgets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "todos" ADD CONSTRAINT "todos_inventory_item_id_inventory_items_id_fk" FOREIGN KEY ("inventory_item_id") REFERENCES "public"."inventory_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "todos.loan_id_index" ON "todos" USING btree ("loan_id");--> statement-breakpoint
CREATE INDEX "todos.budget_id_index" ON "todos" USING btree ("budget_id");--> statement-breakpoint
CREATE INDEX "todos.inventory_item_id_index" ON "todos" USING btree ("inventory_item_id");--> statement-breakpoint
ALTER TABLE "todos" ADD CONSTRAINT "todos.at_most_one_link" CHECK (num_nonnulls("todos"."loan_id", "todos"."budget_id", "todos"."inventory_item_id") <= 1);