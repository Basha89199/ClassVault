import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import AuthPageLayout from "../components/AuthPageLayout.jsx";
import { Notice } from "../components/Feedback.jsx";
import { getErrorMessage } from "../services/api.js";
import { confirmStudentPasswordReset } from "../services/library.js";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const uid = searchParams.get("uid") || "";
  const token = searchParams.get("token") || "";
  const [values, setValues] = useState({ new_password: "", confirm_password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (values.new_password !== values.confirm_password) {
      setError("Your passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await confirmStudentPasswordReset({ uid, token, ...values });
      navigate("/login", { replace: true, state: { message: response.detail } });
    } catch (requestError) {
      setError(getErrorMessage(requestError, "This reset link is invalid or expired."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageLayout
      title="Choose a new password"
      subtitle="Create a strong password for your student account."
      footer={<>Return to <Link to="/login">sign in</Link></>}
    >
      {!uid || !token ? (
        <>
          <Notice>This password reset link is incomplete or invalid.</Notice>
          <p className="form-caption"><Link to="/forgot-password">Request a new reset link</Link></p>
        </>
      ) : (
        <>
          {error && <Notice>{error}</Notice>}
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field">
              <span>New password</span>
              <input
                type="password"
                name="new_password"
                autoComplete="new-password"
                minLength={8}
                value={values.new_password}
                onChange={(event) => setValues({ ...values, new_password: event.target.value })}
                required
              />
            </label>
            <label className="field">
              <span>Confirm new password</span>
              <input
                type="password"
                name="confirm_password"
                autoComplete="new-password"
                minLength={8}
                value={values.confirm_password}
                onChange={(event) => setValues({ ...values, confirm_password: event.target.value })}
                required
              />
            </label>
            <button className="button button--primary button--full" type="submit" disabled={submitting}>
              {submitting ? "Updating password…" : "Save new password"}
            </button>
          </form>
        </>
      )}
    </AuthPageLayout>
  );
}
