import { Play } from "lucide-react";
import Image from "next/image";

export type ProviderMediaPanelFrame = {
  src: string;
  alt: string;
};

export type ProviderMediaPanelProps = {
  frames: readonly ProviderMediaPanelFrame[];
  playLabel: string;
};

export function ProviderMediaPanel({
  frames,
  playLabel,
}: ProviderMediaPanelProps) {
  return (
    <div className="relative isolate aspect-square min-h-[16.5rem] overflow-hidden rounded-[1.25rem] bg-[#142d32] min-[768px]:aspect-[16/10] min-[768px]:min-h-[20rem] min-[768px]:rounded-[1.4rem] min-[1024px]:aspect-auto min-[1024px]:h-full min-[1024px]:min-h-[26rem] min-[1280px]:rounded-[1.5rem]">
      <ul className="absolute inset-0 m-0 grid list-none grid-cols-2 grid-rows-2 gap-[3px] p-0">
        {frames.map((frame) => (
          <li className="relative min-h-0 min-w-0" key={frame.src}>
            <Image
              alt={frame.alt}
              className="object-cover"
              fill
              sizes="(max-width: 767px) 50vw, (max-width: 1023px) 50vw, 28vw"
              src={frame.src}
            />
          </li>
        ))}
      </ul>

      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(13,47,46,0.08),rgba(13,47,46,0.38))]"
        aria-hidden="true"
      />

      <div className="pointer-events-none absolute inset-0 z-[1] grid place-items-center">
        <button
          className="pointer-events-auto grid size-[4.5rem] place-items-center rounded-full border border-white/70 bg-white/92 text-[#0d3f3c] shadow-[0_14px_36px_rgba(13,47,46,0.28)] backdrop-blur-sm transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-px hover:bg-white hover:shadow-[0_18px_40px_rgba(13,47,46,0.34)] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#7ecfc8] active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none min-[768px]:size-[5rem]"
          type="button"
          aria-disabled="true"
          aria-label={playLabel}
        >
          <Play
            className="ms-0.5"
            aria-hidden="true"
            fill="currentColor"
            size={28}
            strokeWidth={0}
          />
        </button>
      </div>
    </div>
  );
}
