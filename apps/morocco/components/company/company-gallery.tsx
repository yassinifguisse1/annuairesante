import Image from "next/image";

import type { AppLocale } from "@/i18n/locales";

export type CompanyGalleryImage = {
  src: string;
  alt: Record<AppLocale, string>;
};

export type CompanyGalleryProps = {
  title: string;
  locale: AppLocale;
  images: readonly CompanyGalleryImage[];
};

export function CompanyGallery({ title, locale, images }: CompanyGalleryProps) {
  if (images.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="galerie-entreprise">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="galerie-entreprise"
      >
        {title}
      </h2>
      <ul className="mt-4 m-0 grid list-none gap-3 p-0 min-[640px]:grid-cols-2">
        {images.map((image) => (
          <li
            className="relative aspect-[4/3] overflow-hidden rounded-[1.1rem] bg-[#eef4f3]"
            key={image.src + image.alt[locale]}
          >
            <Image
              alt={image.alt[locale]}
              className="object-cover"
              fill
              sizes="(max-width: 639px) 100vw, 36rem"
              src={image.src}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
