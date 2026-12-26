import { ArrowUpRight, Link2, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { InlineLoading, Notice } from "../components/Feedback.jsx";
import PageHeading from "../components/PageHeading.jsx";
import { getErrorMessage } from "../services/api.js";
import { fetchSubjects, getCollection, getDriveFileId, submitVideo } from "../services/library.js";

export default function SubmitVideoPage() {
  const [subjects, setSubjects] = useState([]);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [subjectsError, setSubjectsError] = useState("");
  const [values, setValues] = useState({
    title: "",
    subject: "",
    description: "",
    presentation_date: "",
    drive_url: ""
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadSubjects = useCallback(async (signal) => {
    setSubjectsLoading(true);
    setSubjectsError("");
    try {
      setSubjects(getCollection(await fetchSubjects({}, signal)).items);
    } catch (requestError) {
      if (requestError.name !== "CanceledError") {
        setSubjectsError(getErrorMessage(requestError, "Subjects could not be loaded."));
      }
    } finally {
      if (!signal?.aborted) setSubjectsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadSubjects(controller.signal);
    return () => controller.abort();
  }, [loadSubjects]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!getDriveFileId(values.drive_url)) {
      setError("Enter a valid Google Drive file link. Make sure the URL includes a shareable file ID.");
      return;
    }

    setSubmitting(true);
    try {
      await submitVideo({
        title: values.title.trim(),
        subject: values.subject,
        description: values.description.trim(),
        presentation_date: values.presentation_date,
        drive_url: values.drive_url.trim()
      });
      setSuccess("Your presentation was submitted successfully.");
      setValues({
        title: "",
        subject: "",
        description: "",
        presentation_date: "",
        drive_url: ""
      });
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Your presentation could not be submitted."));
    } finally {
      setSubmitting(false);
    }
  }

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  return (
    <>
      <PageHeading
        eyebrow="CONTRIBUTE TO YOUR CLASS"
        title="Share your presentation"
        description="Add your presentation details and a Google Drive link to share it with your classmates."
      />
      <div className="submit-layout">
        <section className="form-card">
          {error && <Notice>{error}</Notice>}
          {success && <Notice kind="success">{success}</Notice>}
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field">
              <span>Presentation title</span>
              <input
                value={values.title}
                onChange={(event) => update("title", event.target.value)}
                placeholder="Give your presentation a clear title"
                maxLength={180}
                required
              />
            </label>
            <label className="field">
              <span>Subject</span>
              {subjectsLoading ? (
                <InlineLoading label="Loading subjects…" />
              ) : (
                <select value={values.subject} onChange={(event) => update("subject", event.target.value)} required>
                  <option value="">Choose a subject</option>
                  {subjects.map((subject) => (
                    <option key={subject.id ?? subject.pk} value={subject.id ?? subject.pk}>
                      {subject.subject_code ? `${subject.subject_code} — ` : ""}
                      {subject.name || subject.title}
                    </option>
                  ))}
                </select>
              )}
              {subjectsError && <span className="field__error">{subjectsError}</span>}
              {!subjectsLoading && !subjectsError && !subjects.length && (
                <span className="field__hint">There are no subjects available yet. Try again later.</span>
              )}
            </label>
            <label className="field">
              <span>Description</span>
              <textarea
                value={values.description}
                onChange={(event) => update("description", event.target.value)}
                rows={4}
                placeholder="What will classmates learn from this presentation?"
              />
            </label>
            <label className="field">
              <span>Presentation date</span>
              <input type="date" value={values.presentation_date} onChange={(event) => update("presentation_date", event.target.value)} required />
            </label>
            <label className="field">
              <span>Google Drive video link</span>
              <div className="input-with-icon">
                <Link2 size={17} />
                <input
                  type="url"
                  value={values.drive_url}
                  onChange={(event) => update("drive_url", event.target.value)}
                  placeholder="https://drive.google.com/file/d/…"
                  required
                />
              </div>
              <span className="field__hint">Use the share link for the video file, not a folder link.</span>
            </label>
            <button className="button button--primary button--full" type="submit" disabled={submitting || subjectsLoading || !subjects.length}>
              {submitting ? "Submitting presentation…" : "Submit presentation"} <ArrowUpRight size={16} />
            </button>
          </form>
        </section>
        <aside className="submit-aside">
          <span className="submit-aside__icon"><ShieldCheck size={20} /></span>
          <span className="eyebrow">BEFORE YOU SHARE</span>
          <h2>Check your Drive permissions</h2>
          <p>Your classmates need permission to view the file in Google Drive. Set sharing access appropriately before you submit.</p>
          <div className="submit-aside__note">
            <strong>About embedded videos</strong>
            <span>An embedded player does not bypass Drive access settings or prevent downloading or screen recording.</span>
          </div>
          <Link to="/library" className="text-link">Browse the library <ArrowUpRight size={14} /></Link>
        </aside>
      </div>
    </>
  );
}
