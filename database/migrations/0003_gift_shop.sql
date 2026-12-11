CREATE TABLE "gift_favourites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"gift_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "gift_catalogue" ADD COLUMN "slug" text;--> statement-breakpoint
ALTER TABLE "gift_catalogue" ADD COLUMN "price" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gift_catalogue" ADD COLUMN "image_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "gift_catalogue" ADD COLUMN "product_url" text;--> statement-breakpoint
ALTER TABLE "gift_catalogue" ADD COLUMN "price_verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "share_wishlist" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "gift_favourites" ADD CONSTRAINT "gift_favourites_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_favourites" ADD CONSTRAINT "gift_favourites_gift_id_gift_catalogue_id_fk" FOREIGN KEY ("gift_id") REFERENCES "public"."gift_catalogue"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "gift_favourites_user_gift_uq" ON "gift_favourites" USING btree ("user_id","gift_id");--> statement-breakpoint
CREATE INDEX "gift_favourites_user_idx" ON "gift_favourites" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "gift_catalogue_price_idx" ON "gift_catalogue" USING btree ("price");--> statement-breakpoint
ALTER TABLE "gift_catalogue" ADD CONSTRAINT "gift_catalogue_slug_unique" UNIQUE("slug");