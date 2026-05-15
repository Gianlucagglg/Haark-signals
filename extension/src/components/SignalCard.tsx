import type { Signal, SignalPriority } from "~lib/types";

const PRIORITY_STYLES: Record<SignalPriority, { chip: string; label: string }> = {
  high:   { chip: "bg-red-50 text-red-700",         label: "Prioritaire" },
  medium: { chip: "bg-haark-yellow/20 text-haark-blue", label: "À traiter" },
  low:    { chip: "bg-haark-panel text-haark-slate",    label: "Info" },
};

export function SignalCard({ signal, masked }: { signal: Signal; masked: boolean }) {
  const p = PRIORITY_STYLES[signal.priority];
  return (
    <div className={`hs-card ${masked ? "opacity-80" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className={`hs-chip ${p.chip}`}>{p.label}</span>
            {masked && <span className="hs-chip bg-haark-panel text-haark-mist">Verrouillé</span>}
          </div>
          <div className="mt-2 text-sm font-medium text-haark-ink">
            {masked ? "Signal détecté — débloquez Haark" : signal.title}
          </div>
        </div>
      </div>
      <div className="mt-2 text-sm leading-relaxed text-haark-slate">
        {masked ? signal.description : signal.description}
      </div>
      {!masked && (
        <div className="mt-3 rounded-lg bg-haark-panel p-3">
          <div className="text-[11px] uppercase tracking-wide text-haark-mist">
            Action recommandée
          </div>
          <div className="mt-1 text-sm text-haark-ink">{signal.recommendedAction}</div>
        </div>
      )}
    </div>
  );
}
