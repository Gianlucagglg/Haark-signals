export function LoadingState({ label = "Détection en cours…" }: { label?: string }) {
  return (
    <div className="hs-card flex items-center gap-3">
      <div className="w-4 h-4 rounded-full border-2 border-haark-line border-t-haark-blue animate-spin" />
      <div className="text-sm text-haark-slate">{label}</div>
    </div>
  );
}
