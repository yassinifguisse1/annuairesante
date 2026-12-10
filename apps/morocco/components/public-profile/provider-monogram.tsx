import { Check } from "lucide-react";
import Image from "next/image";

import type { PublicProfileImage } from "@/convex/listingMedia/validators";
import { isLoopbackImageUrl } from "@/lib/convex-image-host";
import { cn } from "@/lib/utils";

/**
 * Text-only avatar for listings without a photo or logo. The tint is derived
 * from the slug so a listing keeps the same color everywhere it appears.
 */
/**
 * Deep two-tone gradients so white initials stay legible (large text, 3:1+)
 * while each listing keeps a recognisable color of its own.
 */
const TINTS = [
  "bg-[linear-gradient(140deg,#0e7c74_0%,#0a5a55_100%)]",
  "bg-[linear-gradient(140deg,#4a5fa8_0%,#2f3f7a_100%)]",
  "bg-[linear-gradient(140deg,#b54a5b_0%,#86303f_100%)]",
  "bg-[linear-gradient(140deg,#b07a1c_0%,#7d520c_100%)]",
] as const;

/**
 * Calm tints for the large profile portrait, where a saturated block of
 * color would overpower the page. Dark initials keep strong contrast.
 */
const SOFT_TINTS = [
  "bg-[linear-gradient(160deg,#e6f3f0_0%,#cfe7e2_100%)] text-[#0a5a55]",
  "bg-[linear-gradient(160deg,#eaeefa_0%,#d6ddf3_100%)] text-[#2f3f7a]",
  "bg-[linear-gradient(160deg,#f8ecee_0%,#efd7dc_100%)] text-[#86303f]",
  "bg-[linear-gradient(160deg,#f7f0e3_0%,#ecdfc4_100%)] text-[#7d520c]",
] as const;

const HONORIFICS = new Set(["dr", "dr.", "pr", "pr.", "د.", "الدكتور"]);

export function monogramInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0 && !HONORIFICS.has(word.toLowerCase()));
  const letters = (words.length > 0 ? words : [name.trim()])
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("");
  return letters.toLocaleUpperCase() || "?";
}

function tintFor(seed: string, soft = false): string {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const palette = soft ? SOFT_TINTS : TINTS;
  return palette[hash % palette.length] ?? palette[0];
}

/** Rendered width in CSS pixels, for `next/image` `sizes`. */
const IMAGE_SIZES = {
  md: "48px",
  lg: "96px",
  xl: "136px",
  fill: "(min-width: 1024px) 232px, (min-width: 640px) 192px, 120px",
} as const;

const SIZES = {
  md: "size-12 text-[0.95rem]",
  lg: "size-20 text-[1.6rem] min-[768px]:size-24 min-[768px]:text-[1.9rem]",
  xl: "size-28 text-[2.2rem] min-[768px]:size-[8.5rem] min-[768px]:text-[2.7rem]",
  /** Fills its parent; the parent sets the size and the corner radius. */
  fill: "size-full text-[clamp(2.25rem,5vw,3.75rem)]",
} as const;

const RADII = {
  md: "rounded-[0.9rem]",
  lg: "rounded-[1.4rem]",
  xl: "rounded-[1.9rem]",
  fill: "rounded-[inherit]",
} as const;

const SEAL_SIZES = {
  md: "size-5 [&>svg]:size-3",
  lg: "size-7 [&>svg]:size-4",
  xl: "size-9 [&>svg]:size-5 min-[768px]:size-10 min-[768px]:[&>svg]:size-[1.35rem]",
  fill: "size-9 [&>svg]:size-5",
} as const;

export function ProviderMonogram({
  name,
  seed,
  shape,
  size = "md",
  className,
  image,
  preload = false,
  verified = false,
}: {
  /** The listing's Profile Image; the monogram is shown when there is none. */
  image?: PublicProfileImage | null;
  /** Preloads the image (the profile header); thumbnails stay lazy. */
  preload?: boolean;
  name: string;
  seed: string;
  shape: "person" | "organization";
  size?: keyof typeof SIZES;
  className?: string;
  /** Adds a check seal on the corner; the visible badge carries the label. */
  verified?: boolean;
}) {
  const fill = size === "fill";
  const radius = fill ? RADII.fill : shape === "person" ? "rounded-full" : RADII[size];

  const face = image ? (
    // Decorative: the listing name is always next to it.
    <Image
      alt=""
      className={cn(
        "bg-white outline outline-1 -outline-offset-1 outline-[oklch(0_0_0/0.1)]",
        shape === "person" ? "object-cover" : "object-contain p-[12%]",
        radius,
      )}
      data-testid="listing-avatar-image"
      fill
      loading={preload ? undefined : "lazy"}
      preload={preload}
      sizes={IMAGE_SIZES[size]}
      src={image.url}
      unoptimized={isLoopbackImageUrl(image.url)}
    />
  ) : (
    <span
      data-testid="listing-avatar-placeholder"
      className={cn(
        "relative grid size-full place-items-center overflow-hidden font-['Figtree_Variable','Avenir_Next',sans-serif] font-[680] tracking-[-0.04em] select-none",
        fill
          ? "shadow-[inset_0_0_0_1px_rgba(20,45,50,0.06)]"
          : "text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_0_0_1px_rgba(255,255,255,0.12)]",
        radius,
        tintFor(seed, fill),
      )}
    >
      {fill ? null : (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1/2 bg-[linear-gradient(180deg,rgba(255,255,255,0.16),rgba(255,255,255,0))]"
        />
      )}
      <span className="relative">{monogramInitials(name)}</span>
    </span>
  );

  return (
    <span
      aria-hidden="true"
      className={cn("relative inline-block shrink-0", radius, SIZES[size], className)}
    >
      {face}
      {verified ? (
        <span
          className={cn(
            "absolute -end-0.5 -bottom-0.5 grid place-items-center rounded-full bg-[#087f78] text-white shadow-[0_0_0_3px_#fff,0_4px_10px_rgba(8,127,120,0.35)]",
            shape === "organization" && "-end-1.5 -bottom-1.5",
            SEAL_SIZES[size],
          )}
        >
          <Check strokeWidth={3} />
        </span>
      ) : null}
    </span>
  );
}
