import { useEffect, useState } from "react";
import { getSupabase } from "~lib/supabase";
import { api, ApiError } from "~lib/api";
import type { MeResponse, CrmProvider } from "~lib/types";
import "~styles/globals.css";

const MARKETING_URL = process.env.PLASMO_PUBLIC_HAARK_MARKETING_URL ?? "https://haark.fr";

type Mode = "loading" | "signin" | "signed-in";

export default function Popup() {
  const [mode, setMode] = useState<Mode>("loading");
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setError(null);
    try {
      const { data: { session } } = await getSupabase().auth.getSession();
      if (!session) {
        setMode("signin");
        setMe(null);
        return;
      }
      const m = await api.me();
      setMe(m);
      setMode("signed-in");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur inconnue";
      setError(message);
      if (err instanceof ApiError && err.status === 401) setMode("signin");
    }
  }

  useEffect(() => { void refresh(); }, []);

  return (
    <div className="w-[360px] bg-haark-panel p-4 space-y-3">
      <Header />
      {error && (
        <div className="hs-card bg-red-50 border-red-100 text-sm text-red-700">{error}</div>
      )}
      {mode === "loading" && (
        <div className="hs-card text-sm text-haark-slate">Chargement…</div>
      )}
      {mode === "signin" && <SignIn onSuccess={refresh} />}
      {mode === "signed-in" && me && (
        <SignedIn me={me} onChange={refresh} onSignOut={async () => {
          await getSupabase().auth.signOut();
          await refresh();
        }} />
      )}
    </div>
  );
}

function Header() {
  return (
    <div className="flex items-center justify-between">
      <div>
        <div className="text-sm font-semibold text-haark-blue">Haark Signals</div>
        <div className="text-[11px] text-haark-mist">
          Signaux pour HubSpot, Salesforce et Pipedrive
        </div>
      </div>
      <a
        href={MARKETING_URL}
        target="_blank"
        rel="noreferrer noopener"
        className="hs-btn-ghost text-xs"
      >
        Haark ↗
      </a>
    </div>
  );
}

function SignIn({ onSuccess }: { onSuccess: () => void }) {
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setPending(true);
    setErr(null);
    try {
      const auth = getSupabase().auth;
      const { error } = tab === "signin"
        ? await auth.signInWithPassword({ email, password })
        : await auth.signUp({ email, password });
      if (error) throw error;
      onSuccess();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erreur");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="hs-card space-y-3">
      <div className="flex gap-2">
        <button
          onClick={() => setTab("signin")}
          className={`hs-btn px-3 py-1 text-xs ${tab === "signin" ? "bg-haark-blue text-white" : "bg-haark-panel text-haark-slate"}`}
        >
          Connexion
        </button>
        <button
          onClick={() => setTab("signup")}
          className={`hs-btn px-3 py-1 text-xs ${tab === "signup" ? "bg-haark-blue text-white" : "bg-haark-panel text-haark-slate"}`}
        >
          Créer un compte
        </button>
      </div>
      <input
        type="email"
        placeholder="email@entreprise.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full rounded-lg border border-haark-line bg-white px-3 py-2 text-sm"
      />
      <input
        type="password"
        placeholder="Mot de passe"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="w-full rounded-lg border border-haark-line bg-white px-3 py-2 text-sm"
      />
      {err && <div className="text-xs text-red-700">{err}</div>}
      <button onClick={submit} disabled={pending || !email || !password} className="hs-btn-primary w-full disabled:opacity-60">
        {pending ? "…" : tab === "signin" ? "Se connecter" : "Créer mon compte"}
      </button>
    </div>
  );
}

function SignedIn({
  me,
  onChange,
  onSignOut,
}: {
  me: MeResponse;
  onChange: () => void;
  onSignOut: () => Promise<void>;
}) {
  const connectedProviders = new Set(me.integrations.map((i) => i.provider));
  return (
    <div className="space-y-3">
      <div className="hs-card">
        <div className="text-[11px] uppercase tracking-wide text-haark-mist">
          Compte
        </div>
        <div className="mt-0.5 text-sm font-medium text-haark-ink">
          {me.user.email}
        </div>
      </div>

      <div className="hs-card">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wide text-haark-mist">
              Quota mensuel
            </div>
            <div className="mt-0.5 text-sm font-medium text-haark-ink">
              {me.quota.used} / {me.quota.limit} signaux
            </div>
          </div>
          <span className="hs-chip bg-haark-blue/10 text-haark-blue">
            {me.quota.monthKey}
          </span>
        </div>
      </div>

      <ProviderRow
        provider="hubspot"
        label="HubSpot"
        connected={connectedProviders.has("hubspot")}
        onChange={onChange}
      />
      <ProviderRow provider="salesforce" label="Salesforce" connected={false} disabled />
      <ProviderRow provider="pipedrive" label="Pipedrive" connected={false} disabled />

      <a href={MARKETING_URL} target="_blank" rel="noreferrer noopener" className="hs-btn-accent w-full">
        Ouvrir Haark
      </a>
      <button onClick={onSignOut} className="hs-btn-ghost w-full text-xs">
        Se déconnecter
      </button>
    </div>
  );
}

function ProviderRow({
  provider,
  label,
  connected,
  disabled,
  onChange,
}: {
  provider: CrmProvider;
  label: string;
  connected: boolean;
  disabled?: boolean;
  onChange?: () => void;
}) {
  const [pending, setPending] = useState(false);

  async function connect() {
    setPending(true);
    try {
      const { authorizationUrl } = await api.connectCrm(provider);
      chrome.tabs.create({ url: authorizationUrl });
    } finally {
      setPending(false);
    }
  }

  async function disconnect() {
    setPending(true);
    try {
      await api.disconnectCrm(provider);
      onChange?.();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="hs-card flex items-center justify-between gap-3">
      <div>
        <div className="text-sm font-medium text-haark-ink">{label}</div>
        <div className="text-[11px] text-haark-mist">
          {disabled ? "Bientôt disponible" : connected ? "Connecté" : "Non connecté"}
        </div>
      </div>
      {disabled ? (
        <span className="hs-chip bg-haark-panel text-haark-mist">Bientôt</span>
      ) : connected ? (
        <button onClick={disconnect} disabled={pending} className="hs-btn-outline text-xs">
          {pending ? "…" : "Déconnecter"}
        </button>
      ) : (
        <button onClick={connect} disabled={pending} className="hs-btn-primary text-xs">
          {pending ? "…" : "Connecter"}
        </button>
      )}
    </div>
  );
}
