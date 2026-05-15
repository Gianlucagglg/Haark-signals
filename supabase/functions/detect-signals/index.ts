// POST /functions/v1/detect-signals
// Body: { provider, sourceObjectType: "company" | "deal", sourceObjectId }
// Returns: {
//   quota: { limit, used, remaining, isExceeded },
//   signals: Signal[]
// }
//
// Quota: 5 signal reveals per calendar month (UTC). Reveals are
// idempotent on (user, month_key, provider, object, signal_type) — so
// re-opening the same CRM object does NOT consume new slots.

import { requireUser } from "../_shared/auth.ts";
import { handlePreflight, jsonResponse } from "../_shared/cors.ts";
import { badRequest, errorToPayload } from "../_shared/errors.ts";
import { getAdminClient } from "../_shared/supabase-admin.ts";
import { detectForObject } from "../_shared/signals/detect.ts";
import { currentMonthKey } from "../_shared/month-key.ts";
import type { CrmObjectType, CrmProvider } from "../_shared/providers/types.ts";

const FREE_LIMIT = 5;

Deno.serve(async (req) => {
  const pre = handlePreflight(req);
  if (pre) return pre;

  try {
    const user = await requireUser(req);
    const body = await req.json().catch(() => ({})) as {
      provider?: string;
      sourceObjectType?: string;
      sourceObjectId?: string;
    };
    const provider = body.provider as CrmProvider | undefined;
    const objectType = body.sourceObjectType as CrmObjectType | undefined;
    const objectId = body.sourceObjectId;
    if (!provider || !objectType || !objectId) {
      throw badRequest("provider, sourceObjectType and sourceObjectId are required");
    }
    if (!["hubspot", "salesforce", "pipedrive"].includes(provider)) {
      throw badRequest("unknown provider");
    }
    if (!["company", "deal"].includes(objectType)) {
      throw badRequest("sourceObjectType must be 'company' or 'deal'");
    }

    const admin = getAdminClient();
    const monthKey = currentMonthKey();

    // 1. Detect signals (server-side; tokens never leave the function).
    const { signals } = await detectForObject(
      admin,
      user.id,
      provider,
      objectType,
      objectId,
    );

    // 2. Log a detection event (does not consume quota by itself).
    await admin.from("signals_usage_events").insert({
      user_id: user.id,
      event_type: "detect_signals",
      provider,
      source_object_type: objectType,
      source_object_id: objectId,
      month_key: monthKey,
    });

    // 3. Quota: count distinct revealed signals this month.
    const { count: usedCount, error: countErr } = await admin
      .from("signals_revealed_signals")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("month_key", monthKey);
    if (countErr) throw countErr;
    let used = usedCount ?? 0;

    // 4. Reveal up to `remaining` new signals (idempotent).
    const revealed: typeof signals = [];
    const masked: typeof signals = [];
    for (const sig of signals) {
      // Has this exact signal already been revealed this month? If so,
      // it stays revealed and does NOT count again.
      const { data: existing } = await admin
        .from("signals_revealed_signals")
        .select("id")
        .eq("user_id", user.id)
        .eq("month_key", monthKey)
        .eq("provider", provider)
        .eq("source_object_type", objectType)
        .eq("source_object_id", objectId)
        .eq("signal_type", sig.type)
        .maybeSingle();
      if (existing) {
        revealed.push(sig);
        continue;
      }
      if (used >= FREE_LIMIT) {
        // Out of quota — return the signal in masked form.
        masked.push(maskSignal(sig));
        continue;
      }
      const { error: insErr } = await admin.from("signals_revealed_signals").insert({
        user_id: user.id,
        provider,
        source_object_type: objectType,
        source_object_id: objectId,
        signal_type: sig.type,
        signal_payload: sig,
        month_key: monthKey,
      });
      if (insErr) {
        // Likely a race on the unique index — treat as already revealed.
        revealed.push(sig);
        continue;
      }
      await admin.from("signals_usage_events").insert({
        user_id: user.id,
        event_type: "reveal_signal",
        provider,
        source_object_type: objectType,
        source_object_id: objectId,
        signal_type: sig.type,
        month_key: monthKey,
      });
      used += 1;
      revealed.push(sig);
    }

    const remaining = Math.max(0, FREE_LIMIT - used);
    return jsonResponse(req, {
      quota: {
        limit: FREE_LIMIT,
        used,
        remaining,
        isExceeded: remaining === 0 && masked.length > 0,
        monthKey,
      },
      signals: [...revealed, ...masked],
    });
  } catch (err) {
    const { status, body } = errorToPayload(err);
    return jsonResponse(req, body, { status });
  }
});

function maskSignal<T extends { type: string; priority: string; sourceProvider: string; sourceObjectType: string; sourceObjectId: string; createdAt: string; id: string }>(s: T): T {
  return {
    ...s,
    title: "Signal verrouillé",
    description: "Vous avez utilisé vos 5 signaux gratuits ce mois-ci.",
    recommendedAction: "Découvrez Haark pour débloquer tous les signaux.",
    evidence: { masked: true },
  };
}
