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
    <div className="flex min-h-14 min-w-0 items-center gap-2.5 rounded-2xl bg-[#f3f8f7] px-3.5 py-2 transition-[background-color,box-shadow] duration-150 focus-within:bg-white focus-within:shadow-[inset_0_0_0_1.5px_rgba(8,127,120,0.55)] motion-reduce:transition-none">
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
