import { ArrowLeft, ExternalLink, ShieldCheck, UserRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { InlineLoading, Notice } from "../components/Feedback.jsx";
import { getErrorMessage } from "../services/api.js";
import {
  fetchVideo,
  getDriveFileId,
  getPresenterName,
  recordWatchHistory,
  reportVideo
} from "../services/library.js";

export default function VideoPlayerPage() {
  const { videoId } = useParams();
  const [video, setVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [reportError, setReportError] = useState("");
  const [reportSuccess, setReportSuccess] = useState("");
  const [reportReason, setReportReason] = useState("inappropriate");
  const [reportDetails, setReportDetails] = useState("");
  const [reporting, setReporting] = useState(false);

  const load = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      setVideo(await fetchVideo(videoId, signal));
    } catch (requestError) {
      if (requestError.name !== "CanceledError") {
        setError(getErrorMessage(requestError, "This presentation could not be loaded."));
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

  useEffect(() => {
    const currentVideoId = video?.id ?? video?.pk;
    if (!currentVideoId) return undefined;

    const controller = new AbortController();
    setHistoryError("");
    recordWatchHistory(currentVideoId, controller.signal).catch((requestError) => {
      if (requestError.name !== "CanceledError") {
        setHistoryError(getErrorMessage(requestError, "Watch history could not be saved."));
      }
    });

    return () => controller.abort();
  }, [video?.id, video?.pk]);

  async function handleReport(event) {
    event.preventDefault();
    setReportError("");
    setReportSuccess("");
    setReporting(true);

    try {
      await reportVideo(videoId, {
        reason: reportReason,
        details: reportDetails.trim()
      });
      setReportSuccess("Your report was sent to the ClassVault administrators.");
      setReportDetails("");
    } catch (requestError) {
      setReportError(getErrorMessage(requestError, "Your report could not be sent."));
    } finally {
      setReporting(false);
    }
  }

  const driveUrl = video?.drive_url || video?.google_drive_url || "";
  const driveFileId = getDriveFileId(driveUrl);
  const suppliedId = /^[a-zA-Z0-9_-]{10,}$/.test(video?.drive_file_id || "")
    ? video.drive_file_id
    : null;
  const embedId = driveFileId || suppliedId;
  const subjectId = video?.subject?.id ?? video?.subject?.pk;

  return (
    <>
      <Link
        className="back-link"
        to={subjectId ? `/subjects/${encodeURIComponent(subjectId)}` : "/library"}
      >
        <ArrowLeft size={15} />
        {subjectId ? "Back to subject library" : "Back to video library"}
      </Link>
      {loading && <InlineLoading label="Loading presentation…" />}
      {error && <Notice onRetry={() => load()}>{error}</Notice>}
      {video && !loading && (
        <article className="player-page">
          <div className="player-frame">
            {embedId ? (
              <iframe
                src={`https://drive.google.com/file/d/${encodeURIComponent(embedId)}/preview`}
                title={video.title || "Student presentation"}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <div className="player-unavailable">
                <ShieldCheck size={28} />
                <strong>Video link unavailable</strong>
                <span>This presentation doesn’t include a valid Google Drive file link.</span>
              </div>
            )}
          </div>
          <div className="player-details">
            <div>
              <span className="eyebrow">{video.subject?.name || video.subject_name || "CLASS PRESENTATION"}</span>
              <h1>{video.title || "Untitled presentation"}</h1>
              <div className="player-meta">
                <span><UserRound size={15} /> Presented by {getPresenterName(video)}</span>
                {video.presentation_date && <time dateTime={video.presentation_date}>{formatDate(video.presentation_date)}</time>}
              </div>
            </div>
            {driveUrl && (
              <a className="button button--secondary" href={driveUrl} target="_blank" rel="noreferrer">
                Open in Drive <ExternalLink size={15} />
              </a>
            )}
          </div>
          <Notice kind="info">
            Playback depends on Google Drive sharing permissions. Embedding does not prevent downloading or screen recording.
          </Notice>
          {historyError && <Notice>{historyError}</Notice>}
          {video.description && <p className="player-description">{video.description}</p>}
          <details className="report-panel">
            <summary>Report a problem with this video</summary>
            <form className="report-form" onSubmit={handleReport}>
              {reportError && <Notice>{reportError}</Notice>}
              {reportSuccess && <Notice kind="success">{reportSuccess}</Notice>}
              <label className="field">
                <span>Reason</span>
                <select value={reportReason} onChange={(event) => setReportReason(event.target.value)}>
                  <option value="inappropriate">Inappropriate content</option>
                  <option value="broken_link">Broken video link</option>
                  <option value="copyright">Copyright concern</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="field">
                <span>Details (optional)</span>
                <textarea
                  value={reportDetails}
                  onChange={(event) => setReportDetails(event.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder="Share any helpful context for the administrator."
                />
              </label>
              <button className="button button--secondary" type="submit" disabled={reporting}>
                {reporting ? "Sending report…" : "Send report"}
              </button>
            </form>
          </details>
        </article>
      )}
    </>
  );
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { dateStyle: "long" });
}
