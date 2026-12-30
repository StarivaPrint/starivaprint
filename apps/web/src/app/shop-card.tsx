import { rubles } from "@starivaprint/products";
import Image from "next/image";
import Link from "next/link";
import {
  discountPercent,
  displayName,
  type ShopProduct,
  stockLabel,
} from "./shop-utils";

export function ShopCard({
  product,
  priority = false,
}: {
  product: ShopProduct;
  priority?: boolean;
}) {
  const discount = discountPercent(product);
  return (
    <Link href={`/catalog/${product.slug}`} className="shop-card">
      <span className="shop-card-media">
        {product.imageId ? (
          <Image
            src={`/api/product-image/${product.imageId}`}
            alt={product.name}
            width={640}
            height={640}
            priority={priority}
            sizes="(max-width: 700px) 46vw, (max-width: 1100px) 30vw, 250px"
          />
        ) : (
          <span className="shop-nophoto">фото скоро</span>
        )}
        {discount > 0 && <span className="shop-badge">−{discount}%</span>}
      </span>
      <span className="shop-card-text">
        <strong>{displayName(product.name)}</strong>
        <span className="shop-card-meta">{stockLabel(product.stock)}</span>
        <span className="shop-price">
          {rubles(product.priceCents)}
          {product.oldPriceCents ? (
            <s>{rubles(product.oldPriceCents)}</s>
          ) : null}
        </span>
      </span>
    </Link>
  );
}
