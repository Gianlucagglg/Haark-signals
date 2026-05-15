export function ErrorState({
  title = "Une erreur est survenue",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="hs-card border-red-100 bg-red-50/50">
      <div className="text-sm font-medium text-red-700">{title}</div>
      <div className="mt-1 text-sm text-haark-slate">{message}</div>
      {onRetry && (
        <button onClick={onRetry} className="hs-btn-outline mt-3 text-xs">
          Réessayer
        </button>
      )}
    </div>
  );
}
