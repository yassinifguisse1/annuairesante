import Image from "next/image";

export type ProviderMediaPanelFrame = {
  src: string;
  alt: string;
};

export type ProviderMediaPanelProps = {
  frames: readonly ProviderMediaPanelFrame[];
};

export function ProviderMediaPanel({ frames }: ProviderMediaPanelProps) {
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
    </div>
  );
}
