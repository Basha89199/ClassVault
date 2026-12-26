import { ArrowRight, BookOpen, CirclePlay, Plus, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import EmptyState from "../components/EmptyState.jsx";
import { InlineLoading, Notice } from "../components/Feedback.jsx";
import PageHeading from "../components/PageHeading.jsx";
import { getErrorMessage } from "../services/api.js";
import SubjectCard from "../components/SubjectCard.jsx";
import VideoCard from "../components/VideoCard.jsx";
import { useAuth } from "../services/auth.jsx";
import { getDisplayName, getCollection, fetchSubjects, fetchVideos } from "../services/library.js";

export default function DashboardPage() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [subjectCount, setSubjectCount] = useState(0);
  const [videos, setVideos] = useState([]);
  const [videoCount, setVideoCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const name = getDisplayName(user).split(/\s+/)[0];

  const load = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const [subjectData, videoData] = await Promise.all([
        fetchSubjects({}, signal),
        fetchVideos({ ordering: "-created_at" }, signal)
      ]);
      const subjectCollection = getCollection(subjectData);
      const videoCollection = getCollection(videoData);
      setSubjects(subjectCollection.items.slice(0, 4));
      setSubjectCount(subjectCollection.count);
      setVideos(videoCollection.items.slice(0, 3));
      setVideoCount(videoCollection.count);
    } catch (requestError) {
      if (requestError.name !== "CanceledError") {
        setError(getErrorMessage(requestError, "The library could not be loaded."));
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <>
      <PageHeading
        eyebrow="YOUR LEARNING SPACE"
        title={`Good to see you, ${name}.`}
        description="A little inspiration from your class is just around the corner."
        action={<Link className="button button--primary" to="/submit"><Plus size={17} /> Share a presentation</Link>}
      />
      {error && <Notice onRetry={() => load()}>{error}</Notice>}

      <section className="welcome-banner">
        <div className="welcome-banner__content">
          <span className="welcome-banner__eyebrow"><Sparkles size={14} /> YOUR CLASS, IN ONE PLACE</span>
          <h2>Every presentation is<br />a new point of view.</h2>
          <p>Explore what your classmates are learning and share what you know.</p>
          <Link to="/library" className="welcome-banner__link">Explore the library <ArrowRight size={15} /></Link>
        </div>
        <div className="welcome-banner__art" aria-hidden="true">
          <div className="welcome-banner__ring welcome-banner__ring--one" />
          <div className="welcome-banner__ring welcome-banner__ring--two" />
          <span className="welcome-banner__play"><CirclePlay size={35} /></span>
          <span className="welcome-banner__art-note welcome-banner__art-note--one"><BookOpen size={15} /> Learn something new</span>
          <span className="welcome-banner__art-note welcome-banner__art-note--two">SHARE · LEARN · GROW</span>
        </div>
      </section>

      <section className="stat-grid" aria-label="Library overview">
        <article className="stat-card">
          <span className="stat-card__icon stat-card__icon--blue"><BookOpen size={19} /></span>
          <span className="stat-card__label">Subjects</span>
          <strong>{loading ? "—" : subjectCount}</strong>
          <small>Across your class library</small>
        </article>
        <article className="stat-card">
          <span className="stat-card__icon stat-card__icon--violet"><CirclePlay size={19} /></span>
          <span className="stat-card__label">Presentations</span>
          <strong>{loading ? "—" : videoCount}</strong>
          <small>Shared by your classmates</small>
        </article>
        <article className="stat-card stat-card--tip">
          <span className="stat-card__icon stat-card__icon--gold"><Sparkles size={18} /></span>
          <span className="stat-card__label">Your next step</span>
          <strong>Share an idea</strong>
          <Link to="/submit">Upload a presentation <ArrowRight size={14} /></Link>
        </article>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div><span className="eyebrow">START EXPLORING</span><h2>Browse by subject</h2></div>
          <Link className="text-link" to="/subjects">All subjects <ArrowRight size={15} /></Link>
        </div>
        {loading && !subjects.length ? <InlineLoading label="Loading subjects…" /> : null}
        {!loading && subjects.length > 0 && (
          <div className="subject-grid">
            {subjects.map((subject, index) => <SubjectCard subject={subject} index={index} key={subject.id ?? subject.pk} />)}
          </div>
        )}
        {!loading && !subjects.length && !error && (
          <EmptyState title="No subjects yet" description="Subjects will appear here once your college adds them to the library." />
        )}
      </section>

      <section className="section-block section-block--last">
        <div className="section-heading">
          <div><span className="eyebrow">FROM YOUR CLASS</span><h2>Recently shared</h2></div>
          <Link className="text-link" to="/library">View library <ArrowRight size={15} /></Link>
        </div>
        {loading && !videos.length ? <InlineLoading label="Loading presentations…" /> : null}
        {!loading && videos.length > 0 && (
          <div className="video-grid">
            {videos.map((video) => <VideoCard video={video} key={video.id ?? video.pk} />)}
          </div>
        )}
        {!loading && !videos.length && !error && (
          <EmptyState title="No presentations to show" description="When students share presentations, you’ll find them here." />
        )}
      </section>
    </>
  );
}
