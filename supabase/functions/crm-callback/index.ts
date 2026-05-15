// GET /functions/v1/crm-callback?code=...&state=...
//
// Unauthenticated by design — the user comes back here directly from
// the CRM's OAuth flow. We authenticate them via the signed `state`
// parameter issued by `crm-connect`. On success we exchange the code
// for tokens, encrypt them, upsert the integration row, and render a
// minimal success page that the extension polls for via `me`.

import { handlePreflight } from "../_shared/cors.ts";
import { errorToPayload } from "../_shared/errors.ts";
import { verifyState, encryptString } from "../_shared/crypto.ts";
import { getAdminClient } from "../_shared/supabase-admin.ts";
import { getProvider, getProviderEnv } from "../_shared/providers/index.ts";

Deno.serve(async (req) => {
  const pre = handlePreflight(req);
  if (pre) return pre;

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error");

  if (errorParam) {
    return htmlPage("error", `Connexion CRM refusée : ${errorParam}`);
  }
  if (!code || !stateParam) {
    return htmlPage("error", "Paramètres manquants dans le retour OAuth.");
  }

  try {
    const state = await verifyState(stateParam);
    const adapter = getProvider(state.provider);
    const env = getProviderEnv(state.provider);
    const tokens = await adapter.exchangeCodeForTokens(code, env);

    const admin = getAdminClient();

    // Deactivate any prior active integration for this user/provider so
    // the user can reconnect cleanly without leaving dangling rows.
    await admin
      .from("signals_crm_integrations")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("user_id", state.userId)
      .eq("provider", state.provider)
      .eq("is_active", true);

    const { error } = await admin.from("signals_crm_integrations").insert({
      user_id: state.userId,
      provider: state.provider,
      access_token_encrypted: await encryptString(tokens.accessToken),
      refresh_token_encrypted: tokens.refreshToken
        ? await encryptString(tokens.refreshToken)
        : null,
      expires_at: tokens.expiresAt?.toISOString() ?? null,
      scopes: tokens.scopes,
      external_account_id: tokens.externalAccountId,
      external_account_name: tokens.externalAccountName,
      is_active: true,
    });
    if (error) throw error;

    return htmlPage(
      "success",
      `Connexion ${labelProvider(state.provider)} réussie. Vous pouvez fermer cet onglet.`,
    );
  } catch (err) {
    const { body } = errorToPayload(err);
    return htmlPage("error", body.error ?? "Erreur lors de la connexion CRM.");
  }
});

function labelProvider(p: string): string {
  if (p === "hubspot") return "HubSpot";
  if (p === "salesforce") return "Salesforce";
  if (p === "pipedrive") return "Pipedrive";
  return p;
}

function htmlPage(kind: "success" | "error", message: string): Response {
  const color = kind === "success" ? "#192A56" : "#B00020";
  const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Haark Signals — ${kind === "success" ? "Connexion réussie" : "Erreur"}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body { font-family: -apple-system, system-ui, "Segoe UI", Helvetica, Arial, sans-serif; background: #F7F8FB; color: #1A1F2E; margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; }
    .card { background: #FFFFFF; border: 1px solid #E5E8EF; border-radius: 12px; padding: 32px 36px; max-width: 420px; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04); }
    .badge { display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: ${color}; margin-right: 8px; vertical-align: middle; }
    h1 { font-size: 18px; margin: 0 0 8px; color: ${color}; }
    p  { font-size: 14px; line-height: 1.5; margin: 0; color: #4A5468; }
    .footer { margin-top: 24px; font-size: 12px; color: #8A93A6; }
  </style>
  <script>
    // Notify any listening extension popup/sidebar.
    window.opener && window.opener.postMessage({ source: 'haark-signals', kind: '${kind}' }, '*');
  </script>
</head>
<body>
  <div class="card">
    <h1><span class="badge"></span>Haark Signals</h1>
    <p>${escapeHtml(message)}</p>
    <div class="footer">Vous pouvez fermer cet onglet et revenir dans votre CRM.</div>
  </div>
</body>
</html>`;
  return new Response(html, {
    status: kind === "success" ? 200 : 400,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
