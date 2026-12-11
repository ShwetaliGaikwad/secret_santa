CREATE TABLE "admin_accounts" (
	"user_id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"admin_user_id" text NOT NULL,
	"join_open" boolean DEFAULT false NOT NULL,
	"list_complete" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_event_group_id_unique" UNIQUE("group_id")
);
--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "access_code_hash" text;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "failed_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "locked_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "group_members" ADD COLUMN "employee_id" uuid;--> statement-breakpoint
ALTER TABLE "admin_accounts" ADD CONSTRAINT "admin_accounts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_event" ADD CONSTRAINT "company_event_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_event" ADD CONSTRAINT "company_event_admin_user_id_user_id_fk" FOREIGN KEY ("admin_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "admin_accounts_single_uq" ON "admin_accounts" USING btree ((true));--> statement-breakpoint
CREATE UNIQUE INDEX "company_event_single_uq" ON "company_event" USING btree ((true));--> statement-breakpoint
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "employees_owner_name_uq" ON "employees" USING btree ("owner_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "members_employee_uq" ON "group_members" USING btree ("employee_id");