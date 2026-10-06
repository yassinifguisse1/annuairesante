// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import { resolveStudioRedirect } from "./studio-access";

vi.mock("@convex-dev/auth/nextjs/server", () => ({ convexAuthNextjsToken: vi.fn() }));
vi.mock("convex/nextjs", () => ({ fetchQuery: vi.fn() }));

describe("Studio server route authorization", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(convexAuthNextjsToken).mockResolvedValue("test-auth-token");
    vi.mocked(fetchQuery).mockResolvedValue({ isMember: false, permissionKeys: [] });
  });

  it("sends anonymous visitors to localized sign-in", async () => {
    vi.mocked(convexAuthNextjsToken).mockResolvedValue(undefined);
    expect(await resolveStudioRedirect("fr")).toBe("/fr/connexion");
    expect(fetchQuery).not.toHaveBeenCalled();
  });

  it("denies authenticated non-members on a stable public destination", async () => {
    expect(await resolveStudioRedirect("ar")).toBe("/ar");
  });

  it("denies missing-read members without redirecting back to Studio", async () => {
    vi.mocked(fetchQuery).mockResolvedValue({ isMember: true, permissionKeys: ["editorial.manage", "editorial.publish"] });
    expect(await resolveStudioRedirect("fr")).toBe("/fr");
    expect(await resolveStudioRedirect("en", "editorial.manage")).toBe("/en");
    expect(await resolveStudioRedirect("ar", "editorial.publish")).toBe("/ar");
  });

  it("allows members with read capability", async () => {
    vi.mocked(fetchQuery).mockResolvedValue({ isMember: true, permissionKeys: ["editorial.read"] });
    expect(await resolveStudioRedirect("fr")).toBeNull();
  });

  it("returns readers missing another capability to a resolvable Studio root", async () => {
    vi.mocked(fetchQuery).mockResolvedValue({ isMember: true, permissionKeys: ["editorial.read"] });
    expect(await resolveStudioRedirect("en", "editorial.manage")).toBe("/en/studio");
    expect(await resolveStudioRedirect("en")).toBeNull();
  });

  it("fails closed on a backend access failure", async () => {
    vi.mocked(fetchQuery).mockRejectedValue(new Error("backend unavailable"));
    expect(await resolveStudioRedirect("fr")).toBe("/fr");
  });
});
