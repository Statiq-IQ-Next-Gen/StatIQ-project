export function isAccountActive(account: { isActive: boolean; status: string } | null | undefined) {
  return Boolean(account?.isActive && account.status === "ACTIVE");
}
