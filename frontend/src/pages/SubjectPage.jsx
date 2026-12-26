import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import EmptyState from "../components/EmptyState.jsx";
import { InlineLoading, Notice } from "../components/Feedback.jsx";
import PageHeading from "../components/PageHeading.jsx";
import { getErrorMessage } from "../services/api.js";
import VideoCard from "../components/VideoCard.jsx";
import { getCollection, fetchSubject, fetchVideos } from "../services/library.js";

export default function SubjectPage() {
  const { subjectId } = useParams();
  const [subject, setSubject] = useState(null);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const [subjectData, videoData] = await Promise.all([
        fetchSubject(subjectId, signal),
        fetchVideos({ subject: subjectId }, signal)
      ]);
      setSubject(subjectData);
      setVideos(getCollection(videoData).items);
    } catch (requestError) {
      if (requestError.name !== "CanceledError") {
        setError(getErrorMessage(requestError, "This subject could not be loaded."));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [subjectId]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <>
      <Link className="back-link" to="/library"><ArrowLeft size={15} /> Back to library</Link>
      <PageHeading
        eyebrow={subject?.subject_code || "SUBJECT LIBRARY"}
        title={subject?.name || subject?.title || "Subject presentations"}
        description={subject?.description || "Watch and learn from presentations shared for this subject."}
      />
      {error && <Notice onRetry={() => load()}>{error}</Notice>}
      {loading && <InlineLoading label="Loading subject presentations…" />}
      {!loading && videos.length > 0 && (
        <div className="video-grid">
          {videos.map((video) => <VideoCard video={video} key={video.id ?? video.pk} />)}
        </div>
      )}
      {!loading && !videos.length && !error && (
        <EmptyState
          title="No presentations in this subject yet"
          description="When students share a presentation for this subject, it will appear here."
        />
      )}
    </>
  );
}
