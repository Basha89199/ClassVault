import { ArrowLeft, Compass } from "lucide-react";
import { Link } from "react-router-dom";

import Brand from "../components/Brand.jsx";

export default function NotFoundPage() {
  return (
    <main className="not-found">
      <div className="not-found__top"><Brand /></div>
      <div className="not-found__content">
        <span className="not-found__icon"><Compass size={26} /></span>
        <span className="eyebrow">PAGE NOT FOUND</span>
        <h1>Looks like this page took a different route.</h1>
        <p>The page you’re looking for may have moved or isn’t available.</p>
        <Link className="button button--primary" to="/"><ArrowLeft size={16} /> Back to ClassVault</Link>
      </div>
    </main>
  );
}
