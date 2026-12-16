import { AlertCircle, Inbox } from "lucide-react";

export default function PageState({ kind = "empty", title, children, action }) {
  const Icon = kind === "error" ? AlertCircle : Inbox;
  return <div className={`page-state page-state--${kind}`} role={kind === "error" ? "alert" : undefined}>
    {kind !== "loading" && <Icon size={25} aria-hidden="true" />}
    {kind === "loading" && <span className="state-spinner" aria-hidden="true" />}
    <h2>{title}</h2>
    {children && <p>{children}</p>}
    {action && <div className="page-state-action">{action}</div>}
  </div>;
}
