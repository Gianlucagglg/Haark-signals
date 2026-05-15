// URL -> CrmContext detection.
//
// HubSpot company page : https://app.hubspot.com/contacts/{portalId}/company/{companyId}
// HubSpot deal page    : https://app.hubspot.com/contacts/{portalId}/deal/{dealId}
// HubSpot record page  : https://app.hubspot.com/contacts/{portalId}/record/{schemaId}/{objectId}
//   - schemaId 0-2 = company, 0-3 = deal (typical defaults)
//
// Salesforce account   : https://*.lightning.force.com/lightning/r/Account/{id}/view
// Salesforce opp       : https://*.lightning.force.com/lightning/r/Opportunity/{id}/view
//
// Pipedrive organization: https://app.pipedrive.com/organization/{id}
// Pipedrive deal        : https://app.pipedrive.com/deal/{id}
//
// We return `null` if no recognised CRM object is in the URL — the
// sidebar then renders an empty state instead of triggering detection.

import type { CrmContext } from "./types";

const HUBSPOT_HOSTS = new Set([
  "app.hubspot.com",
  "app-eu1.hubspot.com",
  "app-na1.hubspot.com",
  "app-na2.hubspot.com",
]);

// HubSpot's modern "record" routes use object type IDs. The two
// defaults are stable across portals; custom objects fall outside V1.
const HUBSPOT_RECORD_TYPE: Record<string, "company" | "deal"> = {
  "0-2": "company",
  "0-3": "deal",
};

export function extractCrmContext(url: string): CrmContext | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }

  if (HUBSPOT_HOSTS.has(u.hostname)) return extractHubspot(u);
  if (u.hostname.endsWith(".lightning.force.com") || u.hostname.endsWith(".my.salesforce.com")) {
    return extractSalesforce(u);
  }
  if (u.hostname === "app.pipedrive.com") return extractPipedrive(u);
  return null;
}

function extractHubspot(u: URL): CrmContext | null {
  const parts = u.pathname.split("/").filter(Boolean);
  // /contacts/{portalId}/company/{id} | /contacts/{portalId}/deal/{id}
  const i = parts.indexOf("contacts");
  if (i !== -1 && parts.length >= i + 4) {
    const type = parts[i + 2];
    const id = parts[i + 3];
    if (type === "company" && /^\d+$/.test(id)) {
      return { provider: "hubspot", sourceObjectType: "company", sourceObjectId: id };
    }
    if (type === "deal" && /^\d+$/.test(id)) {
      return { provider: "hubspot", sourceObjectType: "deal", sourceObjectId: id };
    }
    if (type === "record" && parts.length >= i + 5) {
      const schema = parts[i + 3];
      const id2 = parts[i + 4];
      const mapped = HUBSPOT_RECORD_TYPE[schema];
      if (mapped && /^\d+$/.test(id2)) {
        return { provider: "hubspot", sourceObjectType: mapped, sourceObjectId: id2 };
      }
    }
  }
  return null;
}

function extractSalesforce(u: URL): CrmContext | null {
  // Skeleton for future implementation — the rest of the app already
  // branches on provider, so we return the context if recognisable
  // even though the backend will reject `detect-signals` until the
  // Salesforce provider is implemented.
  const parts = u.pathname.split("/").filter(Boolean);
  const r = parts.indexOf("r");
  if (r !== -1 && parts.length >= r + 3) {
    const obj = parts[r + 1];
    const id = parts[r + 2];
    if (obj === "Account") {
      return { provider: "salesforce", sourceObjectType: "company", sourceObjectId: id };
    }
    if (obj === "Opportunity") {
      return { provider: "salesforce", sourceObjectType: "deal", sourceObjectId: id };
    }
  }
  return null;
}

function extractPipedrive(u: URL): CrmContext | null {
  const m1 = u.pathname.match(/^\/organization\/(\d+)/);
  if (m1) return { provider: "pipedrive", sourceObjectType: "company", sourceObjectId: m1[1] };
  const m2 = u.pathname.match(/^\/deal\/(\d+)/);
  if (m2) return { provider: "pipedrive", sourceObjectType: "deal", sourceObjectId: m2[1] };
  return null;
}
