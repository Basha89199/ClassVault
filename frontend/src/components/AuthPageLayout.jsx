import { ArrowLeft, Check, GraduationCap } from "lucide-react";
import { Link } from "react-router-dom";

import Brand from "./Brand.jsx";

export default function AuthPageLayout({ title, subtitle, children, footer }) {
  return (
    <main className="auth-page">
      <section className="auth-aside">
        <div className="auth-aside__top">
          <Brand light />
          <Link to="/" className="auth-back"><ArrowLeft size={15} /> Back to home</Link>
        </div>
        <div className="auth-aside__content">
          <span className="auth-aside__badge"><GraduationCap size={15} /> FOR YOUR CAMPUS</span>
          <h2>Knowledge is better when it&apos;s <em>shared.</em></h2>
          <p>One home for the ideas, lessons, and presentations that move your class forward.</p>
          <div className="auth-benefits">
            <span><Check size={16} /> Learn from every subject</span>
            <span><Check size={16} /> Share your own presentations</span>
            <span><Check size={16} /> Built for your college community</span>
          </div>
        </div>
        <span className="auth-aside__footnote">A focused space for your class to learn together.</span>
      </section>
      <section className="auth-form-side">
        <div className="auth-mobile-brand"><Brand /></div>
        <div className="auth-form-wrap">
          <span className="eyebrow">CLASSVAULT STUDENT PORTAL</span>
          <h1>{title}</h1>
          <p className="auth-form-wrap__subtitle">{subtitle}</p>
          {children}
          {footer && <div className="auth-form-footer">{footer}</div>}
        </div>
        <span className="auth-legal">Private to your college community</span>
      </section>
    </main>
  );
}
