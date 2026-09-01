import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type SearchFieldProps = {
  children: ReactNode;
  htmlFor: string;
  icon: LucideIcon;
  label: string;
};

export function SearchField({
  children,
  htmlFor,
  icon: Icon,
  label,
}: SearchFieldProps) {
  return (
    <div className="flex min-h-16 min-w-0 items-center gap-2.5 rounded-2xl border border-transparent bg-[#eef8f7] px-3 py-2.5 transition-[border-color,background-color,box-shadow] duration-200 focus-within:border-[#087f788c] focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(8,127,120,0.09)] min-[641px]:min-h-[4.25rem] motion-reduce:transition-none">
      <Icon
        className="shrink-0 text-[#087f78]"
        aria-hidden="true"
        size={21}
        strokeWidth={1.8}
      />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <label
          className="text-[0.64rem] leading-tight font-[780] tracking-[0.045em] text-[#567176] uppercase"
          htmlFor={htmlFor}
        >
          {label}
        </label>
        {children}
      </div>
    </div>
  );
}
