import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Play,
  ShieldCheck,
  Sparkles,
  UsersRound
} from "lucide-react";
import { Link } from "react-router-dom";

import Brand from "../components/Brand.jsx";

const benefits = [
  {
    icon: BookOpen,
    title: "Every subject, one library",
    description: "Find class presentations by subject, presenter, or title."
  },
  {
    icon: UsersRound,
    title: "Made for your class",
    description: "Learn from the perspectives and research of your classmates."
  },
  {
    icon: ShieldCheck,
    title: "A private campus space",
    description: "A student library designed for your college community."
  }
];

export default function HomePage() {
  return (
    <main className="landing">
      <header className="landing-header">
        <Brand />
        <nav className="landing-nav" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <Link to="/login">Sign in</Link>
          <Link className="button button--small button--nav" to="/register">
            Get started <ArrowRight size={15} />
          </Link>
        </nav>
      </header>

      <section className="landing-hero">
        <div className="landing-hero__copy">
          <span className="eyebrow"><Sparkles size={14} /> YOUR CLASS, CONNECTED</span>
          <h1>Good ideas deserve<br />a <span>place to be heard.</span></h1>
          <p>
            ClassVault brings your student presentations together in one
            thoughtful library. Watch, learn, and share what you know.
          </p>
          <div className="landing-hero__actions">
            <Link className="button button--primary" to="/register">
              Join your class <ArrowRight size={17} />
            </Link>
            <Link className="button button--quiet" to="/login">
              Student sign in
            </Link>
          </div>
          <div className="landing-proof">
            <span className="landing-proof__avatars" aria-hidden="true">
              <i>A</i><i>M</i><i>R</i><i>+</i>
            </span>
            <span><strong>A better way to learn together.</strong><small>For your college community</small></span>
          </div>
        </div>

        <div className="landing-visual" aria-label="ClassVault presentation library preview">
          <div className="landing-visual__glow" />
          <div className="preview-window">
            <div className="preview-window__top">
              <Brand compact />
              <span><i /> Your learning space</span>
              <span className="preview-window__dots">•••</span>
            </div>
            <div className="preview-window__body">
              <div className="preview-window__greeting">
                <span>YOUR CLASS LIBRARY</span>
                <strong>Ideas worth sharing.</strong>
                <small>Explore presentations from your classmates</small>
              </div>
              <div className="preview-play-card">
                <div className="preview-play-card__art">
                  <div className="preview-orbit preview-orbit--one" />
                  <div className="preview-orbit preview-orbit--two" />
                  <span><Play size={22} fill="currentColor" /></span>
                  <small>STUDENT PRESENTATION</small>
                </div>
                <div className="preview-play-card__details">
                  <strong>New perspectives start here</strong>
                  <span><i /> Shared by your class <b>•</b> Ready to explore</span>
                </div>
              </div>
              <div className="preview-subjects">
                <div><span className="preview-subjects__icon preview-subjects__icon--blue"><BookOpen size={16} /></span><span><b>Browse by subject</b><small>Find your next topic</small></span><ArrowUpRight size={16} /></div>
                <div><span className="preview-subjects__icon preview-subjects__icon--gold"><UsersRound size={16} /></span><span><b>Learn from peers</b><small>Fresh ideas, shared</small></span><ArrowUpRight size={16} /></div>
              </div>
            </div>
            <div className="preview-window__footer">
              <span><Check size={13} /> Private to your college</span>
              <span>ClassVault <span className="preview-window__spark">✳</span></span>
            </div>
          </div>
          <div className="floating-note">
            <span className="floating-note__icon"><BookOpen size={17} /></span>
            <span><b>Learn at your pace</b><small>Discover student insights</small></span>
          </div>
          <div className="visual-caption"><span /> A shared space for better learning</div>
        </div>
      </section>

      <section className="landing-benefits" id="how-it-works">
        <div className="landing-benefits__heading">
          <span className="eyebrow">BUILT AROUND YOUR CLASS</span>
          <h2>Learning, a little more <span>connected.</span></h2>
        </div>
        <div className="benefit-grid">
          {benefits.map(({ icon: Icon, title, description }, index) => (
            <article className="benefit-card" key={title}>
              <span className={`benefit-card__icon benefit-card__icon--${index}`}><Icon size={20} /></span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="landing-footer">
        <Brand />
        <span>Built for curious minds, shared with your class.</span>
        <Link to="/register">Join ClassVault <ArrowUpRight size={14} /></Link>
      </footer>
    </main>
  );
}
