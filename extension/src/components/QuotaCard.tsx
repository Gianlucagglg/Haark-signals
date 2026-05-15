import type { Quota } from "~lib/types";

const MARKETING_URL = process.env.PLASMO_PUBLIC_HAARK_MARKETING_URL ?? "https://haark.fr";

export function QuotaCard({ quota }: { quota: Quota }) {
  const pct = Math.min(100, Math.round((quota.used / quota.limit) * 100));
  const exceeded = quota.remaining === 0;
  return (
    <div className="hs-card">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-haark-mist">
            Quota mensuel
          </div>
          <div className="mt-0.5 text-sm font-medium text-haark-ink">
            {quota.used} / {quota.limit} signaux gratuits
          </div>
        </div>
        {exceeded ? (
          <span className="hs-chip bg-haark-yellow/20 text-haark-blue">Limite atteinte</span>
        ) : (
          <span className="hs-chip bg-haark-blue/10 text-haark-blue">
            {quota.remaining} restant{quota.remaining > 1 ? "s" : ""}
          </span>
        )}
      </div>
      <div className="mt-3 h-1.5 w-full rounded-full bg-haark-panel overflow-hidden">
        <div
          className={`h-full ${exceeded ? "bg-haark-yellow" : "bg-haark-blue"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {exceeded && (
        <div className="mt-3 space-y-2">
          <div className="text-sm text-haark-slate">
            Vous avez utilisé vos 5 signaux gratuits ce mois-ci.
          </div>
          <a
            href={MARKETING_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="hs-btn-accent w-full"
          >
            Découvrir Haark
          </a>
        </div>
      )}
    </div>
  );
}
