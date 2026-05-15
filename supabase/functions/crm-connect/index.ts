// POST /functions/v1/crm-connect
// Body: { provider: "hubspot" | "salesforce" | "pipedrive" }
// Returns: { authorizationUrl: string }
//
// Issues a signed OAuth `state` parameter so the unauthenticated
// `crm-callback` can identify the user later.

import { requireUser } from "../_shared/auth.ts";
import { handlePreflight, jsonResponse } from "../_shared/cors.ts";
import { errorToPayload, badRequest } from "../_shared/errors.ts";
import { getProvider, getProviderEnv } from "../_shared/providers/index.ts";
import type { CrmProvider } from "../_shared/providers/types.ts";
import { signState } from "../_shared/crypto.ts";

Deno.serve(async (req) => {
  const pre = handlePreflight(req);
  if (pre) return pre;

  try {
    const user = await requireUser(req);
    const body = await req.json().catch(() => ({})) as { provider?: string };
    const provider = body.provider as CrmProvider | undefined;
    if (!provider || !["hubspot", "salesforce", "pipedrive"].includes(provider)) {
      throw badRequest("provider must be 'hubspot', 'salesforce' or 'pipedrive'");
    }

    const adapter = getProvider(provider);
    if (!adapter.isImplemented) {
      throw badRequest(`${provider} is not available yet`, "provider_unavailable");
    }
    const env = getProviderEnv(provider);

    const state = await signState({
      userId: user.id,
      provider,
      nonce: crypto.randomUUID(),
      exp: Math.floor(Date.now() / 1000) + 10 * 60, // 10 min
    });

    const authorizationUrl = adapter.buildAuthorizationUrl(state, env);
    return jsonResponse(req, { authorizationUrl });
  } catch (err) {
    const { status, body } = errorToPayload(err);
    return jsonResponse(req, body, { status });
  }
});
