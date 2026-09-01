import { ArrowUpRight, MapPin } from "lucide-react";
import Image from "next/image";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { PopularCity } from "@/config/home-cities";

export type CityCardProps = {
  city: PopularCity;
  context: string;
};

export function CityCard({ city, context }: CityCardProps) {
  const featured = Boolean(city.featured);

  return (
    <Link
      className={cn(
        "group/city relative isolate block min-h-0 min-w-0 overflow-hidden rounded-[1.15rem] border border-[#142d3214] bg-[#142d32] no-underline shadow-[0_1px_0_rgba(20,45,50,0.03)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#087f7859] hover:shadow-[0_16px_36px_rgba(35,65,67,0.1)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transform-none motion-reduce:transition-none",
        featured
          ? "h-full aspect-[4/3] min-[1180px]:min-h-[22rem] min-[1180px]:aspect-auto"
          : "h-full aspect-[4/3] min-[1180px]:aspect-[5/4]",
      )}
      href={city.href}
    >
      <Image
        alt={city.image.alt}
        className="object-cover transition-transform duration-500 ease-out group-hover/city:scale-[1.045] motion-reduce:transition-none"
        fill
        sizes={
          featured
            ? "(max-width: 767px) 100vw, (max-width: 1179px) 50vw, 50vw"
            : "(max-width: 767px) 100vw, (max-width: 1179px) 50vw, 25vw"
        }
        src={city.image.src}
      />
      <span
        className="absolute inset-0 bg-gradient-to-t from-[#142d32]/82 via-[#142d32]/28 to-transparent transition-colors duration-300 group-hover/city:from-[#142d32]/90 group-hover/city:via-[#142d32]/36"
        aria-hidden="true"
      />
      <span className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 p-4 min-[641px]:p-5">
        <span className="min-w-0">
          <span className="mb-1 flex items-center gap-1.5 text-white">
            <MapPin
              className="shrink-0 text-white/80 transition-opacity duration-200 group-hover/city:text-white"
              aria-hidden="true"
              size={featured ? 16 : 14}
              strokeWidth={2}
            />
            <span
              className={cn(
                "min-w-0 font-['Figtree_Variable','Avenir_Next',sans-serif] leading-tight font-[650] tracking-[-0.035em] [overflow-wrap:anywhere] [text-wrap:balance]",
                featured
                  ? "text-[clamp(1.35rem,2vw,1.85rem)]"
                  : "text-[1.15rem]",
              )}
            >
              {city.name}
            </span>
          </span>
          <span className="block ps-5 text-[0.75rem] leading-snug font-[590] text-white/82 [overflow-wrap:anywhere] [text-wrap:pretty] min-[641px]:text-[0.8rem]">
            {context}
          </span>
        </span>
        <ArrowUpRight
          className="mb-0.5 shrink-0 text-white/45 transition-[opacity,transform] duration-200 group-hover/city:translate-x-0.5 group-hover/city:-translate-y-0.5 group-hover/city:text-white group-focus-visible/city:text-white rtl:-scale-x-100 rtl:group-hover/city:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none"
          aria-hidden="true"
          size={featured ? 20 : 18}
          strokeWidth={2}
        />
      </span>
    </Link>
  );
}
