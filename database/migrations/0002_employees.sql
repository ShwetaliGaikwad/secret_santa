CREATE TABLE "employees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"employee_code" text NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"email_normalized" text,
	"department" text DEFAULT '' NOT NULL,
	"designation" text DEFAULT '' NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"opted_in" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "employees_owner_code_uq" ON "employees" USING btree ("owner_id",lower("employee_code"));--> statement-breakpoint
CREATE UNIQUE INDEX "employees_owner_email_uq" ON "employees" USING btree ("owner_id","email_normalized");--> statement-breakpoint
CREATE INDEX "employees_owner_dept_idx" ON "employees" USING btree ("owner_id","department");