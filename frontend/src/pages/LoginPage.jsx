import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import AuthPageLayout from "../components/AuthPageLayout.jsx";
import { Notice } from "../components/Feedback.jsx";
import { getErrorMessage } from "../services/api.js";
import { useAuth } from "../services/auth.jsx";

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [values, setValues] = useState({ roll_number: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const message = location.state?.message;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(values);
      navigate(location.state?.from?.pathname || "/dashboard", { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, "We couldn’t sign you in. Check your details and try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageLayout
      title="Welcome back"
      subtitle="Sign in with your student account to continue."
      footer={<>New to ClassVault? <Link to="/register">Create a student account</Link></>}
    >
      {message && <Notice kind="success">{message}</Notice>}
      {error && <Notice>{error}</Notice>}
      <form className="form-stack" onSubmit={handleSubmit}>
        <label className="field">
          <span>Roll number or email</span>
          <input
            name="roll_number"
            autoComplete="username"
            value={values.roll_number}
            onChange={(event) => setValues({ ...values, roll_number: event.target.value })}
            placeholder="Enter your roll number or email"
            required
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={values.password}
            onChange={(event) => setValues({ ...values, password: event.target.value })}
            placeholder="Enter your password"
            required
          />
        </label>
        <Link className="auth-forgot-link" to="/forgot-password">
          Forgot password?
        </Link>
        <button className="button button--primary button--full" type="submit" disabled={submitting}>
          {submitting ? "Signing in…" : "Sign in to ClassVault"}
        </button>
        <p className="form-caption">Your account is for registered students at your college.</p>
      </form>
    </AuthPageLayout>
  );
}
