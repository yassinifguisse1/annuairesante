import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchAction } from "convex/nextjs";
import { NextResponse } from "next/server";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

function safeFileName(value: string) {
  return value.replaceAll(/["\r\n]/g, "").slice(0, 180) || "evidence";
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ kind: string; evidenceId: string }> },
) {
  const token = await convexAuthNextjsToken();
  if (!token) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { kind, evidenceId } = await context.params;
  if (kind !== "professional" && kind !== "company") {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const file =
      kind === "professional"
        ? await fetchAction(
            api.verification.actions.downloadProfessionalVerificationEvidence,
            {
              evidenceId: evidenceId as Id<"professionalVerificationEvidence">,
            },
            { token },
          )
        : await fetchAction(
            api.verification.actions.downloadCompanyVerificationEvidence,
            {
              evidenceId: evidenceId as Id<"companyVerificationEvidence">,
            },
            { token },
          );

    return new NextResponse(Buffer.from(file.dataBase64, "base64"), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `attachment; filename="${safeFileName(file.fileName)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Forbidden", { status: 403 });
  }
}
