// Tiny wrapper around chrome.storage.local for non-auth state
// (sidebar collapsed/open, dismissed onboarding tips, etc.).
// Auth lives in the Supabase client and uses the same backend.

export const storage = {
  async get<T = unknown>(key: string): Promise<T | null> {
    const v = await chrome.storage.local.get(key);
    return (v[key] as T) ?? null;
  },
  async set(key: string, value: unknown): Promise<void> {
    await chrome.storage.local.set({ [key]: value });
  },
  async remove(key: string): Promise<void> {
    await chrome.storage.local.remove(key);
  },
};

export const SIDEBAR_COLLAPSED_KEY = "haark-signals:sidebar-collapsed";
