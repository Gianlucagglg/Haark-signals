// Orchestrates signal detection for a given CRM object.
// 1. Loads the active integration for the user/provider.
// 2. Refreshes the access token if needed.
// 3. Fetches and normalizes CRM data via the provider adapter.
// 4. Runs the rule engine.

import { decryptString, encryptString } from "../crypto.ts";
import { getProvider, getProviderEnv } from "../providers/index.ts";
import type { CrmObjectType, CrmProvider } from "../providers/types.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import type { Signal, SignalEnvelope } from "./types.ts";
import { runRules } from "./rules.ts";

export async function detectForObject(
  admin: SupabaseClient,
  userId: string,
  provider: CrmProvider,
  objectType: CrmObjectType,
  objectId: string,
): Promise<{ signals: Signal[]; signalEnvelopes: SignalEnvelope[] }> {
  const adapter = getProvider(provider);
  if (!adapter.isImplemented) {
    throw new Error(`${provider} provider not implemented yet`);
  }

  // 1. Load active integration
  const { data: integration, error } = await admin
    .from("signals_crm_integrations")
    .select("*")
    .eq("user_id", userId)
    .eq("provider", provider)
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!integration) throw new Error(`no active ${provider} integration`);

  // 2. Refresh if expired
  let accessToken = await decryptString(integration.access_token_encrypted);
  const env = getProviderEnv(provider);
  const expiresAt = integration.expires_at ? new Date(integration.expires_at) : null;
  const needsRefresh = expiresAt
    ? expiresAt.getTime() - Date.now() < 60_000
    : false;
  if (needsRefresh && integration.refresh_token_encrypted) {
    const refresh = await decryptString(integration.refresh_token_encrypted);
    const next = await adapter.refreshAccessToken(refresh, env);
    accessToken = next.accessToken;
    await admin
      .from("signals_crm_integrations")
      .update({
        access_token_encrypted: await encryptString(next.accessToken),
        refresh_token_encrypted: next.refreshToken
          ? await encryptString(next.refreshToken)
          : integration.refresh_token_encrypted,
        expires_at: next.expiresAt?.toISOString() ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", integration.id);
  }

  // 3. Fetch + normalize
  const raw = await adapter.fetchObjectContext(accessToken, objectType, objectId);
  const ctx = adapter.normalizeCrmData(raw, objectType, objectId);

  // 4. Rules
  const envelopes = runRules(ctx);
  const signals: Signal[] = envelopes.map((e, idx) => ({
    id: `${provider}:${objectType}:${objectId}:${e.type}:${idx}`,
    type: e.type,
    priority: e.priority,
    title: e.title,
    description: e.description,
    recommendedAction: e.recommendedAction,
    evidence: e.evidence,
    sourceProvider: e.sourceProvider,
    sourceObjectType: e.sourceObjectType,
    sourceObjectId: e.sourceObjectId,
    createdAt: e.detectedAt.toISOString(),
  }));
  return { signals, signalEnvelopes: envelopes };
}
