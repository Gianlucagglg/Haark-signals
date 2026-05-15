import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.PLASMO_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.PLASMO_PUBLIC_SUPABASE_ANON_KEY!;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  // Surfaced loudly in dev; the popup also renders a fallback error.
  console.warn(
    "[haark-signals] PLASMO_PUBLIC_SUPABASE_URL / _ANON_KEY are not set",
  );
}

let cached: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (cached) return cached;
  cached = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      // Plasmo gives us `chrome.storage.local` — use it so sessions
      // persist across popup/content-script contexts.
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storage: chromeStorage(),
    },
  });
  return cached;
}

function chromeStorage() {
  // Mirror the localStorage interface that gotrue expects, backed by
  // chrome.storage.local so the session is shared between contexts.
  return {
    async getItem(key: string) {
      const v = await chrome.storage.local.get(key);
      return v[key] ?? null;
    },
    async setItem(key: string, value: string) {
      await chrome.storage.local.set({ [key]: value });
    },
    async removeItem(key: string) {
      await chrome.storage.local.remove(key);
    },
  };
}

export async function getAccessToken(): Promise<string | null> {
  const { data } = await getSupabase().auth.getSession();
  return data.session?.access_token ?? null;
}
