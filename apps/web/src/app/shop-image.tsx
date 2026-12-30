"use client";

import { useEffect, useRef, useState } from "react";

/** Public product photo with a graceful placeholder for missing objects. */
export function ShopImage({
  src,
  alt,
  className,
  eager = false,
}: {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth === 0)
      setFailed(true);
  }, []);

  if (failed)
    return (
      <span className={`shop-nophoto ${className ?? ""}`}>фото скоро</span>
    );
  return (
    <img
      ref={ref}
      className={className}
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      onError={() => setFailed(true)}
    />
  );
}
