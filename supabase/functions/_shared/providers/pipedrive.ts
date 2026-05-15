// Pipedrive provider — ARCHITECTURE PREPARED, NOT IMPLEMENTED.
//
// Same shape as the HubSpot adapter so swapping it in later is a
// matter of replacing the bodies. The real implementation will use
// https://oauth.pipedrive.com/oauth/authorize and
// https://api.pipedrive.com/v1/{organizations,deals,activities}.

import type {
  CrmProviderAdapter,
  CrmTokens,
  NormalizedCrmContext,
  ProviderEnv,
} from "./types.ts";

const NOT_IMPLEMENTED = "Pipedrive provider is not implemented yet in Haark Signals V1.";

export const pipedriveProvider: CrmProviderAdapter = {
  id: "pipedrive",
  isImplemented: false,

  buildAuthorizationUrl(_state: string, _env: ProviderEnv): string {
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
