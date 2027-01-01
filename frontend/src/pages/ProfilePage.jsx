import { LogOut, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";

import PageHeading from "../components/PageHeading.jsx";
import { useAuth } from "../services/auth.jsx";
import { getDisplayName } from "../services/library.js";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const displayName = getDisplayName(user);

  function signOut() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <PageHeading
        eyebrow="YOUR ACCOUNT"
        title="Student profile"
        description="Your ClassVault account information."
      />
      <section className="profile-card">
        <div className="profile-card__cover">
          <span className="profile-card__badge"><ShieldCheck size={14} /> COLLEGE COMMUNITY</span>
        </div>
        <div className="profile-card__body">
          <span className="avatar avatar--large">{initials(displayName)}</span>
          <div className="profile-card__heading">
            <h2>{displayName}</h2>
            <span>Student account</span>
          </div>
          <div className="profile-details">
            <div><span className="profile-details__icon"><UserRound size={17} /></span><span><small>Name</small><strong>{displayName}</strong></span></div>
            <div><span className="profile-details__icon"><Mail size={17} /></span><span><small>Email address</small><strong>{user?.email || "Not provided"}</strong></span></div>
            <div><span className="profile-details__icon"><ShieldCheck size={17} /></span><span><small>Roll number</small><strong>{user?.roll_number || "Not provided"}</strong></span></div>
            <div><span className="profile-details__icon"><ShieldCheck size={17} /></span><span><small>Year</small><strong>{user?.year || "Not provided"}</strong></span></div>
            <div><span className="profile-details__icon"><ShieldCheck size={17} /></span><span><small>Section</small><strong>{user?.section || "Not provided"}</strong></span></div>
            <div><span className="profile-details__icon"><ShieldCheck size={17} /></span><span><small>Admission year</small><strong>{user?.admission_year || "Not provided"}</strong></span></div>
          </div>
          <div className="profile-card__actions">
            <p>For account changes, please contact your ClassVault administrator.</p>
            <button className="button button--secondary" type="button" onClick={signOut}><LogOut size={15} /> Sign out</button>
          </div>
        </div>
      </section>
    </>
  );
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}
