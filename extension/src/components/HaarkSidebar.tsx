import { useEffect, useState } from "react";
import type { CrmContext, MeResponse, Quota, Signal } from "~lib/types";
import { api } from "~lib/api";
import { getSupabase } from "~lib/supabase";
import { SIDEBAR_COLLAPSED_KEY, storage } from "~lib/storage";
import { LoadingState } from "./LoadingState";
import { ErrorState } from "./ErrorState";
import { EmptyState } from "./EmptyState";
import { QuotaCard } from "./QuotaCard";
import { SignalCard } from "./SignalCard";
import { ConnectCrmCard } from "./ConnectCrmCard";

const MARKETING_URL = process.env.PLASMO_PUBLIC_HAARK_MARKETING_URL ?? "https://haark.fr";

type State =
  | { kind: "boot" }
  | { kind: "needs-auth" }
  | { kind: "needs-crm"; me: MeResponse }
  | { kind: "no-context"; me: MeResponse }
  | { kind: "loading"; me: MeResponse; context: CrmContext }
  | { kind: "ready"; me: MeResponse; context: CrmContext; signals: Signal[]; quota: Quota }
  | { kind: "error"; message: string; retry: () => void };

export function HaarkSidebar({ context }: { context: CrmContext | null }) {
  const [collapsed, setCollapsed] = useState(false);
  const [state, setState] = useState<State>({ kind: "boot" });
  const [connectPending, setConnectPending] = useState(false);

  // Read collapsed preference
  useEffect(() => {
    storage.get<boolean>(SIDEBAR_COLLAPSED_KEY).then((v) => setCollapsed(!!v));
  }, []);

  // Boot: fetch /me and decide initial state
  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        const { data: { session } } = await getSupabase().auth.getSession();
        if (!session) {
          if (!cancelled) setState({ kind: "needs-auth" });
          return;
        }
        const me = await api.me();
        if (cancelled) return;
        if (me.integrations.length === 0) {
          setState({ kind: "needs-crm", me });
          return;
        }
        if (!context) {
          setState({ kind: "no-context", me });
          return;
        }
        setState({ kind: "loading", me, context });
        const res = await api.detectSignals(
          context.provider,
          context.sourceObjectType,
          context.sourceObjectId,
        );
        if (cancelled) return;
        setState({ kind: "ready", me, context, signals: res.signals, quota: res.quota });
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Erreur inconnue";
        setState({ kind: "error", message, retry: boot });
      }
    }
    void boot();
    return () => { cancelled = true; };
    // context identity is by value, but the inner key works
  }, [context?.provider, context?.sourceObjectType, context?.sourceObjectId]);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    void storage.set(SIDEBAR_COLLAPSED_KEY, next);
  }

  async function handleConnect() {
    setConnectPending(true);
    try {
      const { authorizationUrl } = await api.connectCrm("hubspot");
      window.open(authorizationUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Connexion impossible";
      setState({ kind: "error", message, retry: () => location.reload() });
    } finally {
      setConnectPending(false);
    }
  }

  function openPopup() {
    // The user can also open the Plasmo popup via the toolbar icon, but
    // we surface a direct link to the marketing site for signed-out
    // users so the sidebar isn't a dead-end.
    window.open(MARKETING_URL, "_blank", "noopener,noreferrer");
  }

  if (collapsed) {
    return (
      <button
        onClick={toggleCollapsed}
        className="fixed right-3 top-24 z-[2147483646] flex h-10 w-10 items-center justify-center rounded-full bg-haark-blue text-white shadow-panel hover:bg-haark-blue-soft"
        aria-label="Ouvrir Haark Signals"
        title="Haark Signals"
      >
        <span className="text-xs font-semibold">HS</span>
      </button>
    );
  }

  return (
    <aside
      className="fixed right-3 top-20 bottom-6 z-[2147483646] w-[360px] overflow-hidden rounded-panel border border-haark-line bg-haark-panel shadow-panel"
      role="complementary"
      aria-label="Haark Signals"
    >
      <header className="flex items-center justify-between border-b border-haark-line bg-white px-4 py-3">
        <div>
          <div className="text-sm font-semibold text-haark-blue">Haark Signals</div>
          <div className="text-[11px] text-haark-mist">
            Signaux détectés dans votre CRM
          </div>
        </div>
        <button
          onClick={toggleCollapsed}
          className="hs-btn-ghost px-2 py-1 text-xs"
          aria-label="Réduire"
          title="Réduire"
        >
          —
        </button>
      </header>

      <div className="flex h-[calc(100%-56px)] flex-col overflow-y-auto p-3 space-y-3">
        {renderBody({ state, onConnect: handleConnect, connectPending, openPopup })}
      </div>
    </aside>
  );
}

function renderBody({
  state,
  onConnect,
  connectPending,
  openPopup,
}: {
  state: State;
  onConnect: () => void;
  connectPending: boolean;
  openPopup: () => void;
}) {
  switch (state.kind) {
    case "boot":
      return <LoadingState label="Chargement…" />;
    case "needs-auth":
      return (
        <>
          <div className="hs-card">
            <div className="text-sm font-medium text-haark-ink">Connectez-vous</div>
            <div className="mt-1 text-sm text-haark-slate">
              Ouvrez l'extension Haark Signals depuis la barre Chrome pour vous connecter.
            </div>
            <button onClick={openPopup} className="hs-btn-outline mt-3 w-full">
              En savoir plus
            </button>
          </div>
        </>
      );
    case "needs-crm":
      return (
        <ConnectCrmCard provider="hubspot" onConnect={onConnect} pending={connectPending} />
      );
    case "no-context":
      return (
        <>
          <QuotaCard quota={state.me.quota} />
          <EmptyState
            title="Aucun objet CRM détecté"
            message="Ouvrez une fiche entreprise ou un deal pour voir les signaux."
          />
        </>
      );
    case "loading":
      return (
        <>
          <QuotaCard quota={state.me.quota} />
          <LoadingState />
        </>
      );
    case "ready": {
      const masked = state.quota.isExceeded;
      return (
        <>
          <QuotaCard quota={state.quota} />
          {state.signals.length === 0 ? (
            <EmptyState />
          ) : (
            state.signals.map((s) => (
              <SignalCard
                key={s.id}
                signal={s}
                masked={masked && Boolean((s.evidence as { masked?: boolean }).masked)}
              />
            ))
          )}
        </>
      );
    }
    case "error":
      return <ErrorState message={state.message} onRetry={state.retry} />;
  }
}
