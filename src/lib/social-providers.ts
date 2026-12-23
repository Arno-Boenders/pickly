/** Sign-in with another account, offered next to email and password. */
export const SOCIAL_PROVIDERS = [
  { id: "google", name: "Google" },
  { id: "microsoft", name: "Microsoft" },
] as const;

export type SocialProviderId = (typeof SOCIAL_PROVIDERS)[number]["id"];

/** Keys for a provider, or null when it isn't set up here (local dev,
 * previews), so its button stays hidden. */
export function socialCredentials(id: SocialProviderId): { clientId: string; clientSecret: string } | null {
  const prefix = id.toUpperCase();
  const clientId = process.env[`${prefix}_CLIENT_ID`];
  const clientSecret = process.env[`${prefix}_CLIENT_SECRET`];
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export function enabledSocialProviders(): SocialProviderId[] {
  return SOCIAL_PROVIDERS.map((p) => p.id).filter((id) => socialCredentials(id));
}
