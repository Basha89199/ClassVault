import { ArrowLeft, ArrowUpRight, Link2, Save, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { InlineLoading, Notice } from "../components/Feedback.jsx";
import PageHeading from "../components/PageHeading.jsx";
import { getErrorMessage } from "../services/api.js";
import { useAuth } from "../services/auth.jsx";
import {
  fetchSubjects,
  fetchVideo,
  getCollection,
  getDriveFileId,
  updateVideo
} from "../services/library.js";

export default function EditVideoPage() {
  const { videoId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [video, setVideo] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [values, setValues] = useState({ title: "", subject: "", video_url: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const [videoData, subjectData] = await Promise.all([
        fetchVideo(videoId, signal),
        fetchSubjects({}, signal)
      ]);
      setVideo(videoData);
      setSubjects(getCollection(subjectData).items);
      setValues({
        title: videoData.title || "",
        subject: String(videoData.subject?.id ?? videoData.subject?.pk ?? ""),
        video_url: videoData.video_url || ""
      });
    } catch (requestError) {
      if (requestError.name !== "CanceledError") {
        setError(getErrorMessage(requestError, "This video could not be loaded for editing."));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!getDriveFileId(values.video_url)) {
      setError("Enter a valid video link to a shareable file.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateVideo(videoId, {
        title: values.title.trim(),
        subject: values.subject,
        video_url: values.video_url.trim()
      });
      navigate(`/videos/${encodeURIComponent(updated.id ?? updated.pk)}`, { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Your video could not be updated."));
    } finally {
      setSaving(false);
    }
  }

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  const isOwner = String(video?.presenter?.id ?? "") === String(user?.id ?? "");
  const subjectId = video?.subject?.id ?? video?.subject?.pk;

  return (
    <>
      <Link
        className="back-link"
        to={`/videos/${encodeURIComponent(video?.id ?? video?.pk ?? videoId)}`}
      >
        <ArrowLeft size={15} /> Back to video
      </Link>
      <PageHeading
        eyebrow="YOUR CONTRIBUTION"
        title="Edit video"
        description="Update the title, subject, or video link for your presentation."
      />
      {loading && <InlineLoading label="Loading video…" />}
      {error && <Notice onRetry={() => load()}>{error}</Notice>}
      {!loading && video && !isOwner && (
        <Notice>
          Only the original uploader or an administrator can edit this video.
        </Notice>
      )}
      {!loading && video && isOwner && (
        <div className="submit-layout">
          <section className="form-card">
            <form className="form-stack" onSubmit={handleSubmit}>
              <label className="field">
                <span>Video title</span>
                <input
                  value={values.title}
                  onChange={(event) => update("title", event.target.value)}
                  maxLength={180}
                  required
                />
              </label>
              <label className="field">
                <span>Subject</span>
                <select
                  value={values.subject}
                  onChange={(event) => update("subject", event.target.value)}
                  required
                >
                  <option value="">Choose a subject</option>
                  {subjects.map((subject) => (
                    <option key={subject.id ?? subject.pk} value={subject.id ?? subject.pk}>
                      {subject.subject_code ? `${subject.subject_code} — ` : ""}
                      {subject.name || subject.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Video link</span>
                <div className="input-with-icon">
                  <Link2 size={17} />
                  <input
                    type="url"
                    value={values.video_url}
                    onChange={(event) => update("video_url", event.target.value)}
                    placeholder="https://drive.google.com/file/d/…"
                    required
                  />
                </div>
              </label>
              <button className="button button--primary button--full" type="submit" disabled={saving}>
                {saving ? "Saving changes…" : "Save video"} <Save size={16} />
              </button>
            </form>
          </section>
          <aside className="submit-aside">
            <span className="submit-aside__icon"><ShieldCheck size={20} /></span>
            <span className="eyebrow">KEEP IT CURRENT</span>
            <h2>Update the existing video</h2>
            <p>Your changes update this video record. Its original uploader and submission date stay the same.</p>
            <Link to={subjectId ? `/subjects/${encodeURIComponent(subjectId)}` : "/library"} className="text-link">
              Browse the library <ArrowUpRight size={14} />
            </Link>
          </aside>
        </div>
      )}
    </>
  );
}
