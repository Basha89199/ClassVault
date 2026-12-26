import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import AuthPageLayout from "../components/AuthPageLayout.jsx";
import { Notice } from "../components/Feedback.jsx";
import {
  EMAIL_FORMAT_ERROR,
  getEmailValidationError,
  getErrorMessage
} from "../services/api.js";
import { registerStudent } from "../services/library.js";

const initialValues = {
  first_name: "",
  last_name: "",
  username: "",
  email: "",
  password: "",
  password_confirm: ""
};

export default function RegisterPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setEmailError("");

    const emailInput = event.currentTarget.elements.email;
    if (!emailInput.validity.valid) {
      setEmailError(EMAIL_FORMAT_ERROR);
      emailInput.focus();
      return;
    }

    if (!event.currentTarget.checkValidity()) {
      event.currentTarget.reportValidity();
      return;
    }

    if (values.password !== values.password_confirm) {
      setError("Your passwords don’t match.");
      return;
    }

    setSubmitting(true);
    try {
      await registerStudent(values);
      navigate("/login", {
        replace: true,
        state: { message: "Your student account has been created. Sign in to continue." }
      });
    } catch (requestError) {
      const backendEmailError = getEmailValidationError(requestError);
      if (backendEmailError) {
        setEmailError(backendEmailError);
      } else {
        setError(getErrorMessage(requestError, "Registration could not be completed."));
      }
    } finally {
      setSubmitting(false);
    }
  }

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  return (
    <AuthPageLayout
      title="Join your class"
      subtitle="Create your student account to explore and share presentations."
      footer={<>Already have an account? <Link to="/login">Sign in instead</Link></>}
    >
      {error && <Notice>{error}</Notice>}
      <form className="form-stack" noValidate onSubmit={handleSubmit}>
        <div className="field-row">
          <label className="field">
            <span>First name</span>
            <input autoComplete="given-name" value={values.first_name} onChange={(event) => update("first_name", event.target.value)} required />
          </label>
          <label className="field">
            <span>Last name</span>
            <input autoComplete="family-name" value={values.last_name} onChange={(event) => update("last_name", event.target.value)} required />
          </label>
        </div>
        <label className="field">
          <span>Student username</span>
          <input autoComplete="username" value={values.username} onChange={(event) => update("username", event.target.value)} minLength={3} required />
        </label>
        <label className="field">
          <span>College email</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            value={values.email}
            onChange={(event) => {
              update("email", event.target.value);
              setError("");
              if (event.currentTarget.validity.valid) {
                setEmailError("");
              }
            }}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "registration-email-error" : undefined}
            required
          />
          {emailError && <span id="registration-email-error" className="field__error">{emailError}</span>}
        </label>
        <div className="field-row">
          <label className="field">
            <span>Password</span>
            <input type="password" autoComplete="new-password" value={values.password} onChange={(event) => update("password", event.target.value)} minLength={8} required />
          </label>
          <label className="field">
            <span>Confirm password</span>
            <input type="password" autoComplete="new-password" value={values.password_confirm} onChange={(event) => update("password_confirm", event.target.value)} minLength={8} required />
          </label>
        </div>
        <button className="button button--primary button--full" type="submit" disabled={submitting}>
          {submitting ? "Creating account…" : "Create student account"}
        </button>
        <p className="form-caption">Registration is subject to your college’s student account policy.</p>
      </form>
    </AuthPageLayout>
  );
}
