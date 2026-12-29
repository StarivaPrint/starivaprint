// One bit per pixel: a 48x48 relief fits in 384 base64 characters.
export async function readLogo(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 5_000_000
  )
    throw new Error("Выберите PNG, JPEG или WebP до 5 МБ.");
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 48;
  const ctx = canvas.getContext("2d");
  try {
    if (!ctx) throw new Error("Canvas unavailable");
    const scale = 48 / Math.max(image.width, image.height);
    const w = image.width * scale,
      h = image.height * scale;
    ctx.drawImage(image, (48 - w) / 2, (48 - h) / 2, w, h);
    const pixels = ctx.getImageData(0, 0, 48, 48).data;
    const bits = new Uint8Array(288);
    let filled = 0;
    for (let i = 0; i < 48 * 48; i++) {
      const j = i * 4;
      const light =
        (pixels[j] ?? 0) * 0.299 +
        (pixels[j + 1] ?? 0) * 0.587 +
        (pixels[j + 2] ?? 0) * 0.114;
      if ((pixels[j + 3] ?? 0) < 100 || light > 190) continue;
      const byte = i >> 3;
      bits[byte] = (bits[byte] ?? 0) | (1 << (i % 8));
      filled++;
    }
    if (!filled || filled === 48 * 48)
      throw new Error("Нужен тёмный знак на белом или прозрачном фоне.");
    return btoa(String.fromCharCode(...bits));
  } finally {
    image.close();
  }
}

export function logoPath(logo: string) {
  const bytes = atob(logo);
  let path = "";
  for (let y = 0; y < 48; y++) {
    const on = (x: number) =>
      bytes.charCodeAt(y * 6 + (x >> 3)) & (1 << (x % 8));
    for (let x = 0; x < 48; ) {
      if (!on(x)) {
        x++;
        continue;
      }
      const start = x;
      while (x < 48 && on(x)) x++;
      path += `M${start} ${y}H${x}v1H${start}Z`;
    }
  }
  return path;
}
