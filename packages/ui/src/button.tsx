import type { ComponentProps } from "react";

export type ButtonProps = ComponentProps<"button">;

export function Button({ className, type = "button", ...props }: ButtonProps) {
  const classes = [
    "inline-flex min-h-10 items-center justify-center rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return <button className={classes} type={type} {...props} />;
}
