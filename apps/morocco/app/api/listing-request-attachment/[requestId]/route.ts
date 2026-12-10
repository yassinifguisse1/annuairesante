import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchAction } from "convex/nextjs";
import { NextResponse } from "next/server";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { attachmentContentDisposition } from "@/lib/content-disposition";

export async function GET(_request: Request, context: { params: Promise<{ requestId: string }> }) {
  const token = await convexAuthNextjsToken();
  if (!token) return new NextResponse("Unauthorized", { status: 401 });
  const { requestId } = await context.params;
  try {
    const file = await fetchAction(
      api.listingRequests.actions.downloadListingRequestAttachment,
      { requestId: requestId as Id<"listingRequests"> },
      { token },
    );
    return new NextResponse(Buffer.from(file.dataBase64, "base64"), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": attachmentContentDisposition(file.fileName),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Forbidden", { status: 403 });
  }
}
