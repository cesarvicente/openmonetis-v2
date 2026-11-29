CREATE TABLE "advisor_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"advisor_user_id" uuid NOT NULL,
	"client_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "advisor_links_distinct_users_check" CHECK ("advisor_links"."advisor_user_id" <> "advisor_links"."client_user_id")
);
--> statement-breakpoint
ALTER TABLE "advisor_links" ADD CONSTRAINT "advisor_links_advisor_user_id_user_id_fk" FOREIGN KEY ("advisor_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advisor_links" ADD CONSTRAINT "advisor_links_client_user_id_user_id_fk" FOREIGN KEY ("client_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "advisor_links_advisor_client_unique" ON "advisor_links" USING btree ("advisor_user_id","client_user_id");--> statement-breakpoint
CREATE INDEX "advisor_links_client_user_id_idx" ON "advisor_links" USING btree ("client_user_id");