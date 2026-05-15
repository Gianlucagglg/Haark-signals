// HubSpot provider — real implementation for Haark Signals V1.
//
// Scopes requested cover the read-only CRM data the V1 rule engine
// needs: companies, deals, contacts, owners, and engagements (notes,
// emails, calls, meetings, tasks). The provider is defensive: if a
// particular call fails (e.g. the portal hasn't granted an optional
// engagement scope), we degrade gracefully to empty results rather
// than failing the whole detection.

import type {
  CrmObjectType,
  CrmProviderAdapter,
  CrmTokens,
  NormalizedActivity,
  NormalizedContact,
  NormalizedCrmContext,
  NormalizedDealStage,
  NormalizedOwner,
  NormalizedTask,
  ProviderEnv,
} from "./types.ts";

const AUTHORIZE_URL = "https://app.hubspot.com/oauth/authorize";
const TOKEN_URL = "https://api.hubapi.com/oauth/v1/token";
const API_BASE = "https://api.hubapi.com";

// Read-only scopes only. V1 never writes to HubSpot.
const SCOPES = [
  "oauth",
  "crm.objects.companies.read",
  "crm.objects.deals.read",
  "crm.objects.contacts.read",
  "crm.objects.owners.read",
  "crm.schemas.companies.read",
  "crm.schemas.deals.read",
  "crm.schemas.contacts.read",
];

const COMPANY_PROPERTIES = [
  "name",
  "domain",
  "hubspot_owner_id",
  "createdate",
  "hs_lastmodifieddate",
  "notes_last_contacted",
  "notes_last_updated",
  "renewal_date",
];

const DEAL_PROPERTIES = [
  "dealname",
  "dealstage",
  "pipeline",
  "amount",
  "closedate",
  "hubspot_owner_id",
  "createdate",
  "hs_lastmodifieddate",
  "hs_date_entered_current_stage",
  "notes_last_contacted",
  "notes_last_updated",
  "renewal_date",
  "hs_is_closed",
];

const CONTACT_PROPERTIES = ["firstname", "lastname", "email"];

// ---------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------
export const hubspotProvider: CrmProviderAdapter = {
  id: "hubspot",
  isImplemented: true,

  buildAuthorizationUrl(state, env) {
    const url = new URL(AUTHORIZE_URL);
    url.searchParams.set("client_id", env.clientId);
    url.searchParams.set("redirect_uri", env.redirectUri);
    url.searchParams.set("scope", SCOPES.join(" "));
    url.searchParams.set("state", state);
    return url.toString();
  },

  async exchangeCodeForTokens(code, env) {
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: env.clientId,
      client_secret: env.clientSecret,
      redirect_uri: env.redirectUri,
      code,
    });
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!res.ok) {
      throw new Error(`hubspot token exchange failed: ${res.status} ${await res.text()}`);
    }
    const json = await res.json() as HubspotTokenResponse;
    return tokensFromResponse(json);
  },

  async refreshAccessToken(refreshToken, env) {
    const body = new URLSearchParams({
      grant_type: "refresh_token",
      client_id: env.clientId,
      client_secret: env.clientSecret,
      refresh_token: refreshToken,
    });
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!res.ok) {
      throw new Error(`hubspot refresh failed: ${res.status} ${await res.text()}`);
    }
    const json = await res.json() as HubspotTokenResponse;
    return tokensFromResponse(json, refreshToken);
  },

  async fetchObjectContext(accessToken, objectType, objectId) {
    return objectType === "company"
      ? await fetchCompanyContext(accessToken, objectId)
      : await fetchDealContext(accessToken, objectId);
  },

  normalizeCrmData(raw, objectType, objectId) {
    const data = raw as HubspotContext;
    return normalize(data, objectType, objectId);
  },
};

// ---------------------------------------------------------------------
// Token helpers
// ---------------------------------------------------------------------
type HubspotTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  hub_id?: number;
  hub_domain?: string;
};

function tokensFromResponse(
  json: HubspotTokenResponse,
  fallbackRefresh?: string,
): CrmTokens {
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? fallbackRefresh ?? null,
    expiresAt: json.expires_in ? new Date(Date.now() + json.expires_in * 1000) : null,
    scopes: SCOPES,
    externalAccountId: json.hub_id ? String(json.hub_id) : null,
    externalAccountName: json.hub_domain ?? null,
  };
}

// ---------------------------------------------------------------------
// Context fetch
// ---------------------------------------------------------------------
type HubspotCompany = {
  id: string;
  properties: Record<string, string | null>;
  createdAt?: string;
  updatedAt?: string;
};
type HubspotDeal = {
  id: string;
  properties: Record<string, string | null>;
  createdAt?: string;
  updatedAt?: string;
  associations?: {
    contacts?: { results?: Array<{ id: string }> };
  };
};
type HubspotContact = HubspotCompany;
type HubspotEngagement = {
  id: string;
  properties?: Record<string, string | null>;
  createdAt?: string;
};

type HubspotContext = {
  objectType: CrmObjectType;
  objectId: string;
  company?: HubspotCompany;
  deal?: HubspotDeal;
  contacts: HubspotContact[];
  owner: { id: string; firstName?: string; lastName?: string; email?: string } | null;
  engagements: {
    notes: HubspotEngagement[];
    emails: HubspotEngagement[];
    calls: HubspotEngagement[];
    meetings: HubspotEngagement[];
    tasks: HubspotEngagement[];
  };
};

async function hubFetch<T>(token: string, path: string): Promise<T | null> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return null;
  if (res.status === 401) throw new Error("hubspot token unauthorized");
  if (!res.ok) {
    // Degrade gracefully for scope-related errors so partial data is
    // still useful to the rule engine.
    if (res.status === 403) return null;
    throw new Error(`hubspot fetch ${path} failed: ${res.status}`);
  }
  return await res.json() as T;
}

async function fetchEngagements(
  token: string,
  parentType: "companies" | "deals",
  parentId: string,
): Promise<HubspotContext["engagements"]> {
  const types: Array<keyof HubspotContext["engagements"]> = [
    "notes",
    "emails",
    "calls",
    "meetings",
    "tasks",
  ];
  const results = await Promise.all(
    types.map(async (type) => {
      // List associated engagement IDs, then fetch up to 20 of them.
      const assoc = await hubFetch<{ results?: Array<{ toObjectId: number }> }>(
        token,
        `/crm/v4/objects/${parentType}/${parentId}/associations/${type}?limit=20`,
      );
      const ids = (assoc?.results ?? []).slice(0, 20).map((r) => String(r.toObjectId));
      if (ids.length === 0) return [type, []] as const;
      // Batch read engagements
      const propMap: Record<string, string[]> = {
        notes: ["hs_note_body", "hs_timestamp"],
        emails: ["hs_email_subject", "hs_timestamp"],
        calls: ["hs_call_title", "hs_timestamp"],
        meetings: ["hs_meeting_title", "hs_timestamp"],
        tasks: ["hs_task_subject", "hs_task_status", "hs_timestamp"],
      };
      const body = {
        inputs: ids.map((id) => ({ id })),
        properties: propMap[type],
      };
      const res = await fetch(`${API_BASE}/crm/v3/objects/${type}/batch/read`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) return [type, []] as const;
      const json = await res.json() as { results?: HubspotEngagement[] };
      return [type, json.results ?? []] as const;
    }),
  );
  const out: HubspotContext["engagements"] = {
    notes: [], emails: [], calls: [], meetings: [], tasks: [],
  };
  for (const [type, list] of results) out[type] = list;
  return out;
}

async function fetchOwner(
  token: string,
  ownerId: string | null | undefined,
): Promise<HubspotContext["owner"]> {
  if (!ownerId) return null;
  const owner = await hubFetch<HubspotContext["owner"]>(
    token,
    `/crm/v3/owners/${ownerId}`,
  );
  return owner ?? null;
}

async function fetchAssociatedContacts(
  token: string,
  parentType: "companies" | "deals",
  parentId: string,
): Promise<HubspotContact[]> {
  const assoc = await hubFetch<{ results?: Array<{ toObjectId: number }> }>(
    token,
    `/crm/v4/objects/${parentType}/${parentId}/associations/contacts?limit=10`,
  );
  const ids = (assoc?.results ?? []).slice(0, 10).map((r) => String(r.toObjectId));
  if (ids.length === 0) return [];
  const res = await fetch(`${API_BASE}/crm/v3/objects/contacts/batch/read`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs: ids.map((id) => ({ id })),
      properties: CONTACT_PROPERTIES,
    }),
  });
  if (!res.ok) return [];
  const json = await res.json() as { results?: HubspotContact[] };
  return json.results ?? [];
}

async function fetchCompanyContext(
  token: string,
  companyId: string,
): Promise<HubspotContext> {
  const company = await hubFetch<HubspotCompany>(
    token,
    `/crm/v3/objects/companies/${companyId}?properties=${COMPANY_PROPERTIES.join(",")}`,
  );
  if (!company) throw new Error(`company ${companyId} not found`);
  const [owner, contacts, engagements] = await Promise.all([
    fetchOwner(token, company.properties.hubspot_owner_id),
    fetchAssociatedContacts(token, "companies", companyId),
    fetchEngagements(token, "companies", companyId),
  ]);
  return {
    objectType: "company",
    objectId: companyId,
    company,
    contacts,
    owner,
    engagements,
  };
}

async function fetchDealContext(token: string, dealId: string): Promise<HubspotContext> {
  const deal = await hubFetch<HubspotDeal>(
    token,
    `/crm/v3/objects/deals/${dealId}?properties=${DEAL_PROPERTIES.join(",")}`,
  );
  if (!deal) throw new Error(`deal ${dealId} not found`);
  const [owner, contacts, engagements] = await Promise.all([
    fetchOwner(token, deal.properties.hubspot_owner_id),
    fetchAssociatedContacts(token, "deals", dealId),
    fetchEngagements(token, "deals", dealId),
  ]);
  return {
    objectType: "deal",
    objectId: dealId,
    deal,
    contacts,
    owner,
    engagements,
  };
}

// ---------------------------------------------------------------------
// Normalize
// ---------------------------------------------------------------------
function parseDate(v: string | null | undefined): Date | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t) : null;
}

function parseNumber(v: string | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function normalize(
  ctx: HubspotContext,
  objectType: CrmObjectType,
  objectId: string,
): NormalizedCrmContext {
  const owner: NormalizedOwner | null = ctx.owner
    ? {
      id: ctx.owner.id,
      name: [ctx.owner.firstName, ctx.owner.lastName].filter(Boolean).join(" ") || null,
      email: ctx.owner.email ?? null,
    }
    : null;

  const contacts: NormalizedContact[] = ctx.contacts.map((c, idx) => ({
    id: c.id,
    name: [c.properties.firstname, c.properties.lastname].filter(Boolean).join(" ") || null,
    email: c.properties.email ?? null,
    isPrimary: idx === 0,
  }));

  const activities: NormalizedActivity[] = [];
  const pushEngagements = (list: HubspotEngagement[], type: string) => {
    for (const e of list) {
      const ts = parseDate(e.properties?.hs_timestamp) ?? parseDate(e.createdAt);
      if (!ts) continue;
      activities.push({ id: `${type}:${e.id}`, type, occurredAt: ts });
    }
  };
  pushEngagements(ctx.engagements.notes, "note");
  pushEngagements(ctx.engagements.emails, "email");
  pushEngagements(ctx.engagements.calls, "call");
  pushEngagements(ctx.engagements.meetings, "meeting");
  // Tasks tracked separately below, but completed tasks also count as activities.
  for (const t of ctx.engagements.tasks) {
    const ts = parseDate(t.properties?.hs_timestamp) ?? parseDate(t.createdAt);
    if (ts && t.properties?.hs_task_status === "COMPLETED") {
      activities.push({ id: `task:${t.id}`, type: "task", occurredAt: ts });
    }
  }
  activities.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());

  const tasks: NormalizedTask[] = ctx.engagements.tasks.map((t) => ({
    id: t.id,
    title: t.properties?.hs_task_subject ?? null,
    dueAt: parseDate(t.properties?.hs_timestamp),
    isCompleted: t.properties?.hs_task_status === "COMPLETED",
  }));

  let stage: NormalizedDealStage | null = null;
  let amount: number | null = null;
  let closeDate: Date | null = null;
  let renewalDate: Date | null = null;
  let isOpen: boolean | null = null;
  let createdAt: Date | null = null;
  let updatedAt: Date | null = null;
  let objectName: string | null = null;

  if (ctx.objectType === "deal" && ctx.deal) {
    const p = ctx.deal.properties;
    objectName = p.dealname ?? null;
    stage = {
      id: p.dealstage ?? "",
      label: p.dealstage ?? null,
      enteredAt: parseDate(p.hs_date_entered_current_stage),
    };
    amount = parseNumber(p.amount);
    closeDate = parseDate(p.closedate);
    renewalDate = parseDate(p.renewal_date);
    isOpen = p.hs_is_closed === "true" ? false : true;
    createdAt = parseDate(p.createdate) ?? parseDate(ctx.deal.createdAt);
    updatedAt = parseDate(p.hs_lastmodifieddate) ?? parseDate(ctx.deal.updatedAt);
  } else if (ctx.objectType === "company" && ctx.company) {
    const p = ctx.company.properties;
    objectName = p.name ?? null;
    renewalDate = parseDate(p.renewal_date);
    createdAt = parseDate(p.createdate) ?? parseDate(ctx.company.createdAt);
    updatedAt = parseDate(p.hs_lastmodifieddate) ?? parseDate(ctx.company.updatedAt);
  }

  return {
    provider: "hubspot",
    objectType,
    objectId,
    objectName,
    owner,
    contacts,
    activities,
    tasks,
    stage,
    amount,
    closeDate,
    renewalDate,
    isOpen,
    createdAt,
    updatedAt,
  };
}
