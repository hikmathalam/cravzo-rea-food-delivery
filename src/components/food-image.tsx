"use client";

import Image from "next/image";
import { useState } from "react";

const fallback = "/food/fallback.webp";

export function FoodImage({ path, alt, priority = false, optimize = false, sizes = "(max-width: 930px) 50vw, 280px" }: {
  path?: string | null; alt: string; priority?: boolean; optimize?: boolean; sizes?: string;
}) {
  const [failedPath, setFailedPath] = useState<string>();
  const local = path && /^\/food\/[a-z0-9-]+\.webp$/.test(path) ? path : fallback;
  const source = failedPath === local ? fallback : local;

  return (
    <Image src={source} alt={alt} fill unoptimized={!optimize} priority={priority} className="object-cover"
      sizes={sizes} onError={source === fallback ? undefined : () => setFailedPath(local)} />
  );
}
