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
  roll_number: "",
  email: "",
  year: "",
  section: "",
  admission_year: "",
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
          <span>Roll number</span>
          <input autoComplete="username" value={values.roll_number} onChange={(event) => update("roll_number", event.target.value)} required />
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
            <span>Year</span>
            <select value={values.year} onChange={(event) => update("year", event.target.value)} required>
              <option value="">Choose your year</option>
              <option value="2nd">2nd year</option>
              <option value="3rd">3rd year</option>
              <option value="4th">4th year</option>
            </select>
          </label>
          <label className="field">
            <span>Section</span>
            <select value={values.section} onChange={(event) => update("section", event.target.value)} required>
              <option value="">Choose your section</option>
              <option value="1">Section 1</option>
              <option value="2">Section 2</option>
            </select>
          </label>
        </div>
        <label className="field">
          <span>Admission year</span>
          <input
            type="number"
            min="1900"
            max={new Date().getFullYear()}
            value={values.admission_year}
            onChange={(event) => update("admission_year", event.target.value)}
            placeholder="e.g. 2025"
            required
          />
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
