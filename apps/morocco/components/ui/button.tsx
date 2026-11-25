import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

const variants = {
  default: "bg-[#086d64] text-white hover:bg-[#075c55]",
  outline: "border border-[#becfc9] bg-white text-[#174940] hover:bg-[#edf6f1]",
  ghost: "text-[#345953] hover:bg-[#edf6f1]",
};

// shadcn/ui Button with the Morocco workspace palette.
export function Button({
  className,
  type = "button",
  variant = "default",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof variants }) {
  return (
    <button
      data-slot="button"
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
        variants[variant],
        className,
      )}
      type={type}
      {...props}
    />
  );
}
