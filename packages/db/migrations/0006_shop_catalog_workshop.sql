CREATE TABLE "catalog_entries" (
	"position" integer PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text NOT NULL,
	"category" varchar(40) NOT NULL,
	"price_cents" integer NOT NULL,
	"discount" integer DEFAULT 0 NOT NULL,
	"colors" jsonb NOT NULL,
	"sizes" jsonb NOT NULL,
	"photo" uuid,
	"published" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_orders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"name" varchar(100) NOT NULL,
	"contact" varchar(120) NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"delivery" varchar(80),
	"pickup_point" varchar(240),
	"business_company" varchar(120),
	"business_quantity" integer,
	"business_requested_date" date,
	"attachment_file_name" varchar(240),
	"attachment_file_key" varchar(500),
	"attachment_file_size" integer,
	"attachment_content_type" varchar(160),
	"total_cents" integer,
	"notification_status" varchar(20),
	"notification_demo" text,
	"notification_attempt_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"title" varchar(240) NOT NULL,
	"details" text NOT NULL,
	"qty" integer NOT NULL,
	"subtotal_cents" integer NOT NULL,
	"preview_file_key" varchar(500),
	"payload" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_order_production" (
	"order_id" uuid PRIMARY KEY NOT NULL,
	"version" integer NOT NULL,
	"invoice" jsonb,
	"due" date,
	"planned_minutes" integer DEFAULT 0 NOT NULL,
	"material_id" uuid,
	"printer_id" uuid,
	"stage" varchar(30) NOT NULL,
	"received_cents" integer DEFAULT 0 NOT NULL,
	"grams" integer DEFAULT 0 NOT NULL,
	"per_kg_cents" integer DEFAULT 0 NOT NULL,
	"minutes" integer DEFAULT 0 NOT NULL,
	"per_hour_cents" integer DEFAULT 0 NOT NULL,
	"other_cents" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_states" (
	"scope" varchar(40) PRIMARY KEY NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workshop_resources" (
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" varchar(20) NOT NULL,
	"name" varchar(80) NOT NULL,
	"rate_cents" integer NOT NULL,
	"color" varchar(7),
	"received_grams" integer,
	"threshold_grams" integer,
	"state" varchar(30),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shop_order_items" ADD CONSTRAINT "shop_order_items_order_id_shop_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."shop_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_order_production" ADD CONSTRAINT "shop_order_production_order_id_shop_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."shop_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_order_production" ADD CONSTRAINT "shop_order_production_material_id_workshop_resources_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."workshop_resources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_order_production" ADD CONSTRAINT "shop_order_production_printer_id_workshop_resources_id_fk" FOREIGN KEY ("printer_id") REFERENCES "public"."workshop_resources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "catalog_entries_photo_idx" ON "catalog_entries" USING btree ("photo");--> statement-breakpoint
CREATE INDEX "shop_orders_created_at_idx" ON "shop_orders" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "shop_order_items_order_position_unique" ON "shop_order_items" USING btree ("order_id","position");--> statement-breakpoint
CREATE INDEX "shop_order_items_order_idx" ON "shop_order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "shop_order_production_material_idx" ON "shop_order_production" USING btree ("material_id");--> statement-breakpoint
CREATE INDEX "shop_order_production_printer_idx" ON "shop_order_production" USING btree ("printer_id");--> statement-breakpoint
INSERT INTO "sync_states" ("scope", "version") VALUES
	('catalog', 0),
	('workshop_resources', 0);
