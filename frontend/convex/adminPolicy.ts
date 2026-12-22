export function isSuperAdmin(identity: { email?: string; emailVerified?: boolean } | null) {
  return identity?.emailVerified === true && identity.email?.toLowerCase() === "riderezzy@gmail.com";
}
