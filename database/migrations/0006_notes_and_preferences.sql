CREATE TABLE "gift_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"categories" text DEFAULT '' NOT NULL,
	"hobbies" text DEFAULT '' NOT NULL,
	"colours" text DEFAULT '' NOT NULL,
	"preferences" text DEFAULT '' NOT NULL,
	"special_requests" text DEFAULT '' NOT NULL,
	"product_link" text,
	"important_info" text DEFAULT '' NOT NULL,
	"share_with_giver" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organizer_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"body" text NOT NULL,
	"admin_read_at" timestamp with time zone,
	"status" text DEFAULT 'pending' NOT NULL,
	"response" text,
	"responded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organizer_messages_kind_chk" CHECK ("organizer_messages"."kind" in ('question','feedback','participation','request','shared_note')),
	CONSTRAINT "organizer_messages_status_chk" CHECK ("organizer_messages"."status" in ('pending','resolved'))
);
--> statement-breakpoint
CREATE TABLE "personal_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"body" text NOT NULL,
	"shared_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "gift_preferences" ADD CONSTRAINT "gift_preferences_member_id_group_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."group_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizer_messages" ADD CONSTRAINT "organizer_messages_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizer_messages" ADD CONSTRAINT "organizer_messages_member_id_group_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."group_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_notes" ADD CONSTRAINT "personal_notes_member_id_group_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."group_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "gift_preferences_member_uq" ON "gift_preferences" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "organizer_messages_group_idx" ON "organizer_messages" USING btree ("group_id","created_at");--> statement-breakpoint
CREATE INDEX "organizer_messages_member_idx" ON "organizer_messages" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "personal_notes_member_idx" ON "personal_notes" USING btree ("member_id");