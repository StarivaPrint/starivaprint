ALTER TABLE "shop_orders" ADD COLUMN "user_id" text;--> statement-breakpoint
ALTER TABLE "shop_orders" ADD CONSTRAINT "shop_orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shop_orders_user_idx" ON "shop_orders" USING btree ("user_id");--> statement-breakpoint
UPDATE "shop_order_items" AS "item"
SET "payload" = jsonb_set("item"."payload", '{imageId}', to_jsonb("image"."id"::text), true)
FROM (
  SELECT DISTINCT ON ("product_id") "product_id", "id"
  FROM "product_images"
  ORDER BY "product_id", "position"
) AS "image"
WHERE "item"."payload"->>'productId' = "image"."product_id"::text
  AND NOT ("item"."payload" ? 'imageId');
