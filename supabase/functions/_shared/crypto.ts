// AES-GCM encryption helpers for CRM tokens at rest.
//
// We never want the access/refresh tokens to be readable from the
// database alone; an attacker who exfiltrates the table must also have
// `ENCRYPTION_KEY` (a 32-byte base64 secret stored in Supabase secrets)
// to decrypt them. We use Web Crypto (available in Deno Deploy).

const TEXT_ENC = new TextEncoder();
const TEXT_DEC = new TextDecoder();

let cachedKey: CryptoKey | null = null;

async function getKey(): Promise<CryptoKey> {
  if (cachedKey) return cachedKey;
  const raw = Deno.env.get("ENCRYPTION_KEY");
  if (!raw) throw new Error("ENCRYPTION_KEY is not set");
  const bytes = base64ToBytes(raw);
  if (bytes.byteLength !== 32) {
    throw new Error(
      `ENCRYPTION_KEY must decode to 32 bytes (got ${bytes.byteLength}). Generate with: openssl rand -base64 32`,
    );
  }
  cachedKey = await crypto.subtle.importKey(
    "raw",
    bytes,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
  return cachedKey;
}

export async function encryptString(plaintext: string): Promise<string> {
  const key = await getKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    TEXT_ENC.encode(plaintext),
  );
  // Format: base64(iv) "." base64(ciphertext+tag)
  return `${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(ct))}`;
}

export async function decryptString(blob: string): Promise<string> {
  const key = await getKey();
  const [ivB64, ctB64] = blob.split(".");
  if (!ivB64 || !ctB64) throw new Error("malformed ciphertext");
  const iv = base64ToBytes(ivB64);
  const ct = base64ToBytes(ctB64);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return TEXT_DEC.decode(pt);
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ---------------------------------------------------------------------
// Signed OAuth state
// ---------------------------------------------------------------------
// `crm-callback` is unauthenticated (the user comes back from HubSpot
// directly), so we cannot trust the redirect to identify them. Instead,
// we issue a short-lived HMAC-signed `state` parameter when generating
// the authorization URL and verify it on callback.

export type OAuthState = {
  userId: string;
  provider: "hubspot" | "salesforce" | "pipedrive";
  nonce: string;
  exp: number; // seconds since epoch
};

export async function signState(state: OAuthState): Promise<string> {
  const key = await getHmacKey();
  const payload = base64UrlEncode(TEXT_ENC.encode(JSON.stringify(state)));
  const sig = await crypto.subtle.sign("HMAC", key, TEXT_ENC.encode(payload));
  return `${payload}.${base64UrlEncode(new Uint8Array(sig))}`;
}

export async function verifyState(token: string): Promise<OAuthState> {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) throw new Error("malformed state");
  const key = await getHmacKey();
  const ok = await crypto.subtle.verify(
    "HMAC",
    key,
    base64UrlDecode(sig),
    TEXT_ENC.encode(payload),
  );
  if (!ok) throw new Error("invalid state signature");
  const decoded = JSON.parse(TEXT_DEC.decode(base64UrlDecode(payload))) as OAuthState;
  if (decoded.exp < Math.floor(Date.now() / 1000)) {
    throw new Error("state expired");
  }
  return decoded;
}

let cachedHmac: CryptoKey | null = null;
async function getHmacKey(): Promise<CryptoKey> {
  if (cachedHmac) return cachedHmac;
  const raw = Deno.env.get("ENCRYPTION_KEY");
  if (!raw) throw new Error("ENCRYPTION_KEY is not set");
  cachedHmac = await crypto.subtle.importKey(
    "raw",
    base64ToBytes(raw),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  return cachedHmac;
}

function base64UrlEncode(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  return base64ToBytes(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
}
