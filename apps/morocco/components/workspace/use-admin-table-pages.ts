"use client";

import type { UsePaginatedQueryResult } from "convex/react";
import { useWorkspaceTablePages } from "@/components/workspace/use-workspace-table-pages";

export const ADMIN_TABLE_PAGE_SIZE = 10;

export function useAdminTablePages<Row>(query: UsePaginatedQueryResult<Row>) {
  return useWorkspaceTablePages(query, ADMIN_TABLE_PAGE_SIZE);
}
