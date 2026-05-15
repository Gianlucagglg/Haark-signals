export function EmptyState({
  title = "Aucun signal détecté",
  message = "Tout semble en ordre sur ce dossier.",
}: {
  title?: string;
  message?: string;
}) {
  return (
    <div className="hs-card">
      <div className="text-sm font-medium text-haark-ink">{title}</div>
      <div className="mt-1 text-sm text-haark-slate">{message}</div>
    </div>
  );
}
