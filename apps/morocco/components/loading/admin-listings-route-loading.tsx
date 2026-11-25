"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { AdminListingsSkeleton } from "@/components/loading/admin-skeletons";

export function AdminListingsRouteLoading({ company = false }: { company?: boolean }) {
  return (
    <Suspense fallback={<AdminListingsSkeleton company={company} />}>
      <ListingViewSkeleton company={company} />
    </Suspense>
  );
}

function ListingViewSkeleton({ company }: { company: boolean }) {
  const search = useSearchParams();
  return <AdminListingsSkeleton company={company} published={search.get("view") === "published"} />;
}
