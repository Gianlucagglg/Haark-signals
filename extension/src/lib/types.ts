// Shared types between extension code and Edge Function responses.
// Mirrors the server-side `Signal` shape; kept hand-written here to
// avoid coupling the extension bundle to the Deno code.

export type CrmProvider = "hubspot" | "salesforce" | "pipedrive";
export type CrmObjectType = "company" | "deal";

export type SignalPriority = "high" | "medium" | "low";

export type SignalType =
  | "no_recent_activity"
  | "no_next_step"
  | "stalled_deal"
  | "renewal_without_activity"
  | "single_threaded_relationship"
  | "missing_owner"
  | "stale_open_deal";

export type Signal = {
  id: string;
  type: SignalType;
  priority: SignalPriority;
  title: string;
  description: string;
  recommendedAction: string;
  evidence: Record<string, unknown>;
  sourceProvider: CrmProvider;
  sourceObjectType: CrmObjectType;
  sourceObjectId: string;
  createdAt: string;
};

export type Quota = {
  limit: number;
  used: number;
  remaining: number;
  isExceeded: boolean;
  monthKey: string;
};

export type DetectSignalsResponse = {
  quota: Quota;
  signals: Signal[];
};

export type Integration = {
  id: string;
  provider: CrmProvider;
  external_account_id: string | null;
  external_account_name: string | null;
  scopes: string[] | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type MeResponse = {
  user: {
    id: string;
    email: string | null;
    fullName: string | null;
    companyName: string | null;
  };
  integrations: Integration[];
  quota: Quota;
};

export type CrmContext = {
  provider: CrmProvider;
  sourceObjectType: CrmObjectType;
  sourceObjectId: string;
};
