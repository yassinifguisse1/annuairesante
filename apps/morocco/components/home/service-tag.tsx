export type ServiceTagProps = {
  label: string;
};

export function ServiceTag({ label }: ServiceTagProps) {
  return (
    <li className="max-w-full truncate rounded-lg border border-[#142d3214] bg-[#f6faf9] px-2 py-1 text-[0.68rem] leading-none font-[590] text-[#29464b]">
      {label}
    </li>
  );
}
