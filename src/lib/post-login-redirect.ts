/**
 * Decides where to send a user right after login (SPEC.md §5.1):
 * - bbp_admin always sees the store switcher (with all stores + BBP Admin link).
 * - a member of exactly one store goes straight in.
 * - a member of more than one store sees the switcher.
 * - a member of no store (not yet set up) is sent to a "no access" page.
 */
export type PostLoginDestination =
  | { kind: "store-switcher" }
  | { kind: "single-store"; storeId: string }
  | { kind: "no-access" };

export function resolvePostLoginRedirect(
  storeIds: string[],
  isBbpAdmin: boolean,
): PostLoginDestination {
  if (isBbpAdmin) {
    return { kind: "store-switcher" };
  }
  if (storeIds.length === 1) {
    return { kind: "single-store", storeId: storeIds[0] };
  }
  if (storeIds.length > 1) {
    return { kind: "store-switcher" };
  }
  return { kind: "no-access" };
}
