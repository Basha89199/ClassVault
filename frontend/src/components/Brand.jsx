import { Link } from "react-router-dom";
import { Layers3 } from "lucide-react";

export default function Brand({ light = false, compact = false, to = "/" }) {
  return (
    <Link className={`brand${light ? " brand--light" : ""}`} to={to}>
      <span className="brand__mark">
        <Layers3 size={19} strokeWidth={2.5} />
      </span>
      {!compact && <span className="brand__name">Class<span>Vault</span></span>}
    </Link>
  );
}
