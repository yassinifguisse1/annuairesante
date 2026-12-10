"use client";

import { useId, useTransition } from "react";

import { fieldClassName } from "@/components/workspace/workspace-styles";
import { useRouter } from "@/i18n/navigation";

/**
 * A select that filters an admin table through one URL parameter, keeping the
 * other parameters. The default value removes the parameter.
 */
export function AdminFilterSelect<Value extends string>({ label, name, value, defaultValue, options, pathname, query }: Readonly<{
  label: string;
  name: string;
  value: Value;
  defaultValue: Value;
  options: ReadonlyArray<{ value: Value; label: string }>;
  pathname: string;
  query: Record<string, string>;
}>) {
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();
  return (
    <label className="grid gap-1.5 text-sm font-semibold text-[#345459]" htmlFor={id}>
      {label}
      <select
        aria-busy={pending}
        className={`${fieldClassName} w-auto min-w-44`}
        id={id}
        name={name}
        onChange={(event) => {
          const next = event.currentTarget.value;
          const rest = Object.fromEntries(Object.entries(query).filter(([key]) => key !== name));
          startTransition(() => {
            router.replace(
              { pathname, query: next === defaultValue ? rest : { ...rest, [name]: next } } as Parameters<typeof router.replace>[0],
              { scroll: false },
            );
          });
        }}
        value={value}
      >
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}
