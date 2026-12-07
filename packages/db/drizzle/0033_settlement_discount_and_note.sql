ALTER TABLE "recurring_transaction_occurrences" ADD COLUMN "settled_with_discount" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "recurring_transaction_occurrences" ADD COLUMN "settlement_note" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "settled_with_discount" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "settlement_note" text;