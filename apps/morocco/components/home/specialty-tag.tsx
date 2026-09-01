export type SpecialtyTagProps = {
  label: string;
};

export function SpecialtyTag({ label }: SpecialtyTagProps) {
  return (
    <li className="inline-flex max-w-full min-w-0 items-center gap-1.5 text-[0.72rem] leading-snug font-[590] text-[#567176]">
      <span
        className="size-1 shrink-0 rounded-full bg-[#087f78]"
        aria-hidden="true"
      />
      <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
    </li>
  );
}
