import { AlertCircle, CheckCircle2, LoaderCircle } from "lucide-react";

export function PageLoading({ label = "Loading…" }) {
  return (
    <div className="page-loading" role="status">
      <LoaderCircle className="spin" size={25} />
      <span>{label}</span>
    </div>
  );
}

export function InlineLoading({ label = "Loading…" }) {
  return (
    <div className="inline-loading" role="status">
      <LoaderCircle className="spin" size={20} />
      <span>{label}</span>
    </div>
  );
}

export function Notice({ kind = "error", children, onRetry }) {
  const Icon = kind === "success" ? CheckCircle2 : AlertCircle;

  return (
    <div className={`notice notice--${kind}`} role={kind === "error" ? "alert" : "status"}>
      <Icon size={18} aria-hidden="true" />
      <span>{children}</span>
      {onRetry && (
        <button className="notice__retry" type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
