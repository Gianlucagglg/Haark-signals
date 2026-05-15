import type { CrmProvider } from "~lib/types";

const PROVIDER_LABEL: Record<CrmProvider, string> = {
  hubspot: "HubSpot",
  salesforce: "Salesforce",
  pipedrive: "Pipedrive",
};

export function ConnectCrmCard({
  provider,
  onConnect,
  pending,
}: {
  provider: CrmProvider;
  onConnect: () => void;
  pending?: boolean;
}) {
  return (
    <div className="hs-card">
      <div className="text-sm font-medium text-haark-ink">
        Connectez {PROVIDER_LABEL[provider]}
      </div>
      <div className="mt-1 text-sm text-haark-slate">
        Haark Signals lit votre CRM en lecture seule pour détecter les signaux.
      </div>
      <button
        onClick={onConnect}
        disabled={pending}
        className="hs-btn-primary mt-3 w-full disabled:opacity-60"
      >
        {pending ? "Ouverture…" : `Connecter ${PROVIDER_LABEL[provider]}`}
      </button>
    </div>
  );
}
