import { describe, expect, it } from "vitest";
import { resolvePostLoginRedirect } from "./post-login-redirect";

describe("resolvePostLoginRedirect", () => {
  it("sends a member of exactly one store straight in", () => {
    expect(resolvePostLoginRedirect(["store-1"], false)).toEqual({
      kind: "single-store",
      storeId: "store-1",
    });
  });

  it("sends a member of several stores to the switcher", () => {
    expect(resolvePostLoginRedirect(["store-1", "store-2"], false)).toEqual({
      kind: "store-switcher",
    });
  });

  it("sends a bbp_admin to the switcher even with one store", () => {
    expect(resolvePostLoginRedirect(["store-1"], true)).toEqual({
      kind: "store-switcher",
    });
  });

  it("sends a bbp_admin with no store memberships to the switcher", () => {
    expect(resolvePostLoginRedirect([], true)).toEqual({
      kind: "store-switcher",
    });
  });

  it("sends a user with no store memberships to no-access", () => {
    expect(resolvePostLoginRedirect([], false)).toEqual({ kind: "no-access" });
  });
});
