"use client";

import Image from "next/image";
import { useState } from "react";

type GalleryImage = { id: string };

export function ProductGallery({
  images,
  name,
}: {
  images: GalleryImage[];
  name: string;
}) {
  const [selected, setSelected] = useState(0);
  const image = images[selected] ?? images[0];

  if (!image)
    return (
      <div className="shop-gallery">
        <span className="shop-nophoto shop-main-photo">фото скоро</span>
      </div>
    );

  return (
    <div className="shop-gallery">
      <div className="shop-main-frame">
        <Image
          key={image.id}
          src={`/api/product-image/${image.id}`}
          alt={name}
          width={1100}
          height={1100}
          priority
          sizes="(max-width: 800px) 100vw, 52vw"
        />
      </div>
      {images.length > 1 && (
        <div className="shop-thumbs">
          {images.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={index === selected ? "active" : ""}
              aria-label={`Показать фото ${index + 1}`}
              aria-pressed={index === selected}
              onClick={() => setSelected(index)}
            >
              <Image
                src={`/api/product-image/${item.id}`}
                alt=""
                width={180}
                height={180}
                sizes="90px"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
