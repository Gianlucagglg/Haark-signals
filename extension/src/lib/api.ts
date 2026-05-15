// Thin client over the Supabase Edge Functions. Every request injects
// the user's Supabase Auth JWT — we never touch CRM tokens here.

import { getAccessToken } from "./supabase";
import type {
  CrmProvider,
  CrmObjectType,
  DetectSignalsResponse,
  MeResponse,
} from "./types";

const SUPABASE_URL = process.env.PLASMO_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.PLASMO_PUBLIC_SUPABASE_ANON_KEY!;

class ApiError extends Error {
  constructor(public status: number, public code: string | undefined, message: string) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
  if (!token) throw new ApiError(401, "unauthenticated", "Vous devez vous connecter.");
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      apikey: ANON_KEY,
    },
  });
  const text = await res.text();
  const json = text ? (() => { try { return JSON.parse(text); } catch { return null; } })() : null;
  if (!res.ok) {
    const message = (json && (json.error || json.message)) || `HTTP ${res.status}`;
    throw new ApiError(res.status, json?.code, message);
  }
  return (json ?? {}) as T;
}

export const api = {
  me: () => call<MeResponse>("me"),

  connectCrm: (provider: CrmProvider) =>
    call<{ authorizationUrl: string }>("crm-connect", {
      method: "POST",
      body: JSON.stringify({ provider }),
    }),

  disconnectCrm: (provider: CrmProvider) =>
    call<{ ok: true }>("disconnect-crm", {
      method: "POST",
      body: JSON.stringify({ provider }),
    }),

  detectSignals: (
    provider: CrmProvider,
    sourceObjectType: CrmObjectType,
    sourceObjectId: string,
  ) =>
    call<DetectSignalsResponse>("detect-signals", {
      method: "POST",
      body: JSON.stringify({ provider, sourceObjectType, sourceObjectId }),
    }),
};

export { ApiError };
