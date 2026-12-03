CREATE TABLE "inventory_movements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_user_id" text NOT NULL,
	"item_id" uuid NOT NULL,
	"delta" integer NOT NULL,
	"stock_after" integer NOT NULL,
	"reason" text NOT NULL,
	"note" text,
	"invoice_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "todos" ADD COLUMN "due_date" date;--> statement-breakpoint
ALTER TABLE "todos" ADD COLUMN "priority" text DEFAULT 'medium' NOT NULL;--> statement-breakpoint
ALTER TABLE "todos" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "todos" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "todos" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN "sku" text;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN "reorder_level" integer;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN "is_archived" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_invoice_id_sales_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."sales_invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inventory_movements.clerk_user_id_index" ON "inventory_movements" USING btree ("clerk_user_id");--> statement-breakpoint
CREATE INDEX "inventory_movements.item_created_index" ON "inventory_movements" USING btree ("item_id","created_at");--> statement-breakpoint
CREATE INDEX "todos.user_completed_position_index" ON "todos" USING btree ("clerkUserId","completed","position");--> statement-breakpoint
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items.user_sku_unique" UNIQUE("clerk_user_id","sku");--> statement-breakpoint
UPDATE "todos" SET "completed_at" = "updated_at" WHERE "completed" = true AND "completed_at" IS NULL;--> statement-breakpoint
INSERT INTO "inventory_movements" ("clerk_user_id", "item_id", "delta", "stock_after", "reason") SELECT "clerk_user_id", "id", "stock_qty", "stock_qty", 'opening' FROM "inventory_items" WHERE "stock_qty" > 0;
--> statement-breakpoint
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items.stock_qty_non_negative" CHECK ("inventory_items"."stock_qty" >= 0);
