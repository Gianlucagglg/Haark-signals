// Salesforce provider — ARCHITECTURE PREPARED, NOT IMPLEMENTED.
//
// The interface is wired up so the rest of the codebase can already
// branch on `provider === "salesforce"`, but the OAuth flow and data
// fetch will be filled in once HubSpot V1 ships. Calling any method
// throws a clear "not implemented" error.

import type {
  CrmProviderAdapter,
  CrmTokens,
  NormalizedCrmContext,
  ProviderEnv,
} from "./types.ts";

const NOT_IMPLEMENTED = "Salesforce provider is not implemented yet in Haark Signals V1.";

export const salesforceProvider: CrmProviderAdapter = {
  id: "salesforce",
  isImplemented: false,

  buildAuthorizationUrl(_state: string, _env: ProviderEnv): string {
    // Skeleton kept for reference — the real implementation will hit
    // https://login.salesforce.com/services/oauth2/authorize with the
    // `api`, `refresh_token`, `id` scopes (read-only).
    throw new Error(NOT_IMPLEMENTED);
  },

  async exchangeCodeForTokens(_code: string, _env: ProviderEnv): Promise<CrmTokens> {
    throw new Error(NOT_IMPLEMENTED);
  },

  async refreshAccessToken(_refreshToken: string, _env: ProviderEnv): Promise<CrmTokens> {
    throw new Error(NOT_IMPLEMENTED);
  },

  async fetchObjectContext(): Promise<unknown> {
    throw new Error(NOT_IMPLEMENTED);
  },

  normalizeCrmData(): NormalizedCrmContext {
    throw new Error(NOT_IMPLEMENTED);
  },
};
