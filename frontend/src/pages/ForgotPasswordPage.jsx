import { useState } from "react";
import { Link } from "react-router-dom";

import AuthPageLayout from "../components/AuthPageLayout.jsx";
import { Notice } from "../components/Feedback.jsx";
import { getErrorMessage } from "../services/api.js";
import { requestStudentPasswordReset } from "../services/library.js";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);

    try {
      const response = await requestStudentPasswordReset(email.trim());
      setMessage(response.detail);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "We couldn’t request a password reset. Try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageLayout
      title="Reset your password"
      subtitle="Enter the email address registered to your student account."
      footer={<>Remembered your password? <Link to="/login">Sign in</Link></>}
    >
      {error && <Notice>{error}</Notice>}
      {message && <Notice kind="success">{message}</Notice>}
      <form className="form-stack" onSubmit={handleSubmit}>
        <label className="field">
          <span>Registered email</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <button className="button button--primary button--full" type="submit" disabled={submitting}>
          {submitting ? "Sending link…" : "Send reset link"}
        </button>
      </form>
    </AuthPageLayout>
  );
}
