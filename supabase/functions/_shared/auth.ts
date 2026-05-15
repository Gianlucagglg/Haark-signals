// Authenticates the calling user from the Authorization header.
// Edge Functions configured with `verify_jwt = true` already enforce a
// valid JWT — this helper additionally resolves the user record so we
// can scope queries by `user_id`.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { unauthorized } from "./errors.ts";

export type AuthedUser = {
  id: string;
  email: string | null;
};

export async function requireUser(req: Request): Promise<AuthedUser> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : null;
  if (!token) throw unauthorized("missing bearer token");

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey) throw unauthorized("supabase env not configured");

  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) throw unauthorized("invalid token");
  return { id: data.user.id, email: data.user.email ?? null };
}
