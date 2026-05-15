// POST /functions/v1/disconnect-crm
// Body: { provider: "hubspot" | "salesforce" | "pipedrive" }
// Deactivates the user's active integration for that provider.
// We do NOT delete the row (keeps audit trail) — just flip `is_active`.

import { requireUser } from "../_shared/auth.ts";
import { handlePreflight, jsonResponse } from "../_shared/cors.ts";
import { badRequest, errorToPayload } from "../_shared/errors.ts";
import { getAdminClient } from "../_shared/supabase-admin.ts";
import type { CrmProvider } from "../_shared/providers/types.ts";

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
    const admin = getAdminClient();
    const { error } = await admin
      .from("signals_crm_integrations")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .eq("provider", provider)
      .eq("is_active", true);
    if (error) throw error;
    return jsonResponse(req, { ok: true });
  } catch (err) {
    const { status, body } = errorToPayload(err);
    return jsonResponse(req, body, { status });
  }
});
