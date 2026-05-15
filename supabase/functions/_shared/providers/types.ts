// Provider contract — every CRM provider implements this interface.
// The signal engine consumes `NormalizedCrmContext`, so adding a new
// CRM = implementing this contract.

export type CrmProvider = "hubspot" | "salesforce" | "pipedrive";

export type CrmObjectType = "company" | "deal";

// ---------------------------------------------------------------------
// Tokens returned by `exchangeCodeForTokens` / `refreshAccessToken`
// ---------------------------------------------------------------------
export type CrmTokens = {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
  scopes: string[];
  externalAccountId: string | null;
  externalAccountName: string | null;
};

// ---------------------------------------------------------------------
// Normalized CRM data consumed by the signal rule engine.
// Anything the rules need must be expressed here; provider-specific
// shapes must not leak past `normalizeCrmData`.
// ---------------------------------------------------------------------
export type NormalizedContact = {
  id: string;
  name: string | null;
  email: string | null;
  isPrimary: boolean;
};

export type NormalizedActivity = {
  id: string;
  type: string; // "email" | "call" | "meeting" | "note" | "task" | ...
  occurredAt: Date;
};

export type NormalizedTask = {
  id: string;
  title: string | null;
  dueAt: Date | null;
  isCompleted: boolean;
};

export type NormalizedOwner = {
  id: string;
  name: string | null;
  email: string | null;
};

export type NormalizedDealStage = {
  id: string;
  label: string | null;
  enteredAt: Date | null;
};

export type NormalizedCrmContext = {
  provider: CrmProvider;
  objectType: CrmObjectType;
  objectId: string;
  objectName: string | null;
  owner: NormalizedOwner | null;
  contacts: NormalizedContact[];
  activities: NormalizedActivity[]; // newest first
  tasks: NormalizedTask[];
  // Deal-only fields
  stage: NormalizedDealStage | null;
  amount: number | null;
  closeDate: Date | null;
  renewalDate: Date | null;
  isOpen: boolean | null;
  // Raw object timestamps
  createdAt: Date | null;
  updatedAt: Date | null;
};

// ---------------------------------------------------------------------
// Provider interface
// ---------------------------------------------------------------------
export type ProviderEnv = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

export interface CrmProviderAdapter {
  readonly id: CrmProvider;
  readonly isImplemented: boolean;

  // OAuth
  buildAuthorizationUrl(state: string, env: ProviderEnv): string;
  exchangeCodeForTokens(code: string, env: ProviderEnv): Promise<CrmTokens>;
  refreshAccessToken(refreshToken: string, env: ProviderEnv): Promise<CrmTokens>;

  // Data
  fetchObjectContext(
    accessToken: string,
    objectType: CrmObjectType,
    objectId: string,
  ): Promise<unknown>;

  // Normalize provider response into the engine's vocabulary
  normalizeCrmData(
    raw: unknown,
    objectType: CrmObjectType,
    objectId: string,
  ): NormalizedCrmContext;
}
