import type { ReactNode } from "react";

export type FooterColumnProps = {
  children: ReactNode;
};

export function FooterColumn({ children }: FooterColumnProps) {
  return <div className="min-w-0">{children}</div>;
}
