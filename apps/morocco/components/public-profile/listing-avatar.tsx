import Image from "next/image";

import type { PublicProfileImage } from "@/convex/listingMedia/validators";
import { isLoopbackImageUrl } from "@/lib/convex-image-host";
import { listingInitials } from "@/lib/image-sniff";

const sizes = {
  sm: { px: 56, className: "size-14 rounded-2xl text-lg" },
  md: { px: 72, className: "size-[4.5rem] rounded-2xl text-xl" },
  lg: { px: 112, className: "size-24 rounded-[1.5rem] text-3xl min-[768px]:size-28" },
} as const;

/**
 * A listing's photo or logo, or its initials when it has none. Thumbnails are
 * lazy; the profile header image is preloaded. `shape="logo"` letterboxes the
 * image instead of cropping it.
 */
export function ListingAvatar({
  image,
  name,
  alt,
  size = "sm",
  shape = "photo",
  preload = false,
}: Readonly<{
  image: PublicProfileImage | null;
  name: string;
  alt: string;
  size?: keyof typeof sizes;
  shape?: "photo" | "logo";
  preload?: boolean;
}>) {
  const { px, className } = sizes[size];
  if (image === null) {
    return (
      <span
        aria-hidden="true"
        className={`${className} inline-flex shrink-0 select-none items-center justify-center bg-[#e4f4f1] font-['Figtree_Variable','Avenir_Next',sans-serif] font-semibold text-[#09645f]`}
        data-testid="listing-avatar-placeholder"
      >
        {listingInitials(name)}
      </span>
    );
  }
  return (
    <Image
      alt={alt}
      className={`${className} shrink-0 border border-[#142d3214] bg-white ${shape === "logo" ? "object-contain p-1.5" : "object-cover"}`}
      data-testid="listing-avatar-image"
      height={px}
      loading={preload ? undefined : "lazy"}
      preload={preload}
      sizes={`${px}px`}
      src={image.url}
      unoptimized={isLoopbackImageUrl(image.url)}
      width={px}
    />
  );
}
