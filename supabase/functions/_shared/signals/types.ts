import type { CrmObjectType, CrmProvider } from "../providers/types.ts";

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
  createdAt: string; // ISO
};

export type SignalEnvelope = Omit<Signal, "id" | "createdAt"> & {
  detectedAt: Date;
};
