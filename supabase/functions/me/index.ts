// GET /functions/v1/me
// Returns: { user, integrations: [...], quota: { limit, used, remaining, monthKey } }

import { requireUser } from "../_shared/auth.ts";
import { handlePreflight, jsonResponse } from "../_shared/cors.ts";
import { errorToPayload } from "../_shared/errors.ts";
import { getAdminClient } from "../_shared/supabase-admin.ts";
import { currentMonthKey } from "../_shared/month-key.ts";

const FREE_LIMIT = 5;

Deno.serve(async (req) => {
  const pre = handlePreflight(req);
  if (pre) return pre;

  try {
    const user = await requireUser(req);
    const admin = getAdminClient();
    const monthKey = currentMonthKey();

    const [{ data: profile }, { data: integrations }, { count: used }] = await Promise.all([
      admin.from("signals_profiles").select("*").eq("id", user.id).maybeSingle(),
      admin
        .from("signals_crm_integrations")
        .select("id, provider, external_account_id, external_account_name, scopes, expires_at, is_active, created_at, updated_at")
        .eq("user_id", user.id)
        .eq("is_active", true),
      admin
        .from("signals_revealed_signals")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("month_key", monthKey),
    ]);

    return jsonResponse(req, {
      user: {
        id: user.id,
        email: user.email,
        fullName: profile?.full_name ?? null,
        companyName: profile?.company_name ?? null,
      },
      integrations: integrations ?? [],
      quota: {
        limit: FREE_LIMIT,
        used: used ?? 0,
        remaining: Math.max(0, FREE_LIMIT - (used ?? 0)),
        monthKey,
      },
    });
  } catch (err) {
    const { status, body } = errorToPayload(err);
    return jsonResponse(req, body, { status });
  }
});
