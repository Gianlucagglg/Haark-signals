import type { CrmProvider, CrmProviderAdapter, ProviderEnv } from "./types.ts";
import { hubspotProvider } from "./hubspot.ts";
import { salesforceProvider } from "./salesforce.ts";
import { pipedriveProvider } from "./pipedrive.ts";

export * from "./types.ts";

const REGISTRY: Record<CrmProvider, CrmProviderAdapter> = {
  hubspot: hubspotProvider,
  salesforce: salesforceProvider,
  pipedrive: pipedriveProvider,
};

export function getProvider(id: CrmProvider): CrmProviderAdapter {
  const p = REGISTRY[id];
  if (!p) throw new Error(`unknown provider: ${id}`);
  return p;
}

export function getProviderEnv(id: CrmProvider): ProviderEnv {
  const prefix = id.toUpperCase();
  const clientId = Deno.env.get(`${prefix}_CLIENT_ID`);
  const clientSecret = Deno.env.get(`${prefix}_CLIENT_SECRET`);
  const redirectUri = Deno.env.get(`${prefix}_REDIRECT_URI`);
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(`${prefix}_CLIENT_ID/_SECRET/_REDIRECT_URI are not configured`);
  }
  return { clientId, clientSecret, redirectUri };
}
