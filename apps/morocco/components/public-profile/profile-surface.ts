import { cn } from "@/lib/utils";

const surfaceClassName =
  "rounded-[1.25rem] bg-white shadow-[0_0_0_1px_rgba(20,45,50,0.07),0_1px_2px_rgba(20,45,50,0.04),0_12px_32px_-20px_rgba(20,45,50,0.16)]";

/** The white card surface shared by every public profile block. */
export function profileSurfaceClassName(className?: string) {
  return cn(surfaceClassName, className);
}
