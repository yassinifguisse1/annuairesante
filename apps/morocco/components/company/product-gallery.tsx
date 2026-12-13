"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { ProductPhoto } from "@/components/company/product-card";
import type { PublicProfileImage } from "@/convex/listingMedia/validators";
import { cn } from "@/lib/utils";

export function ProductGallery({
  images,
  name,
}: {
  images: readonly PublicProfileImage[];
  name: string;
}) {
  const t = useTranslations("companyProfile.product");
  const [selected, setSelected] = useState(0);
  const index = selected < images.length ? selected : 0;

  return (
    <div className="grid min-w-0 gap-3">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.25rem] bg-[#f6f9f8]">
        <ProductPhoto
          alt={t("photo", { number: index + 1, name })}
          image={images[index] ?? null}
          preload
          sizes="(min-width: 1024px) 640px, 94vw"
        />
      </div>
      {images.length > 1 ? (
        <ul aria-label={t("photos", { name })} className="m-0 flex list-none flex-wrap gap-2 p-0">
          {images.map((image, position) => (
            <li key={image.url}>
              <button
                aria-label={t("photo", { number: position + 1, name })}
                aria-pressed={position === index}
                className={cn(
                  "relative block size-16 cursor-pointer overflow-hidden rounded-xl bg-[#f6f9f8] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] min-[640px]:size-20",
                  position === index
                    ? "shadow-[0_0_0_2px_#087f78]"
                    : "shadow-[0_0_0_1px_rgba(20,45,50,0.14)] hover:shadow-[0_0_0_1px_rgba(8,127,120,0.6)]",
                )}
                onClick={() => setSelected(position)}
                type="button"
              >
                <ProductPhoto alt="" image={image} sizes="80px" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
