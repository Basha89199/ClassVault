import { Search, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import EmptyState from "../components/EmptyState.jsx";
import { InlineLoading, Notice } from "../components/Feedback.jsx";
import PageHeading from "../components/PageHeading.jsx";
import VideoCard from "../components/VideoCard.jsx";
import { getErrorMessage } from "../services/api.js";
import { fetchSubjects, fetchVideos, getCollection } from "../services/library.js";

export default function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("search") || "");
  const [subjectId, setSubjectId] = useState(searchParams.get("subject") || "");
  const [subjects, setSubjects] = useState([]);
  const [videos, setVideos] = useState([]);
  const [videoCount, setVideoCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setQuery(searchParams.get("search") || "");
    setSubjectId(searchParams.get("subject") || "");
  }, [searchParams]);

  const load = useCallback(async (signal, search = query.trim(), selectedSubject = subjectId) => {
    setLoading(true);
    setError("");

    try {
      const params = {};
      if (search) params.search = search;
      if (selectedSubject) params.subject = selectedSubject;

      const [subjectData, videoData] = await Promise.all([
        fetchSubjects({}, signal),
        fetchVideos(params, signal)
      ]);
      const collection = getCollection(videoData);
      setSubjects(getCollection(subjectData).items);
      setVideos(collection.items);
      setVideoCount(collection.count);
    } catch (requestError) {
      if (requestError.name !== "CanceledError") {
        setError(getErrorMessage(requestError, "The video library could not be loaded."));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [query, subjectId]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => load(controller.signal), 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);

  function submitSearch(event) {
    event.preventDefault();
    updateSearchParams();
  }

  function updateSearchParams() {
    const nextParams = new URLSearchParams();
    if (query.trim()) nextParams.set("search", query.trim());
    if (subjectId) nextParams.set("subject", subjectId);
    setSearchParams(nextParams);
  }

  function clearFilters() {
    setQuery("");
    setSubjectId("");
    setSearchParams({});
  }

  return (
    <>
      <PageHeading
        eyebrow="THE CLASS LIBRARY"
        title="Video library"
        description="Search presentations shared by students, or filter the library by subject."
      />
      <form className="library-search" role="search" onSubmit={submitSearch}>
        <Search size={19} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by title or presenter…"
          aria-label="Search by title or presenter"
        />
        <button className="button button--primary" type="submit">Search</button>
      </form>

      <section className="section-block section-block--last">
        <div className="section-heading">
          <div><span className="eyebrow">{query ? "SEARCH RESULTS" : "STUDENT PRESENTATIONS"}</span><h2>{query ? `Results for “${query}”` : "All presentations"}</h2></div>
          <span className="section-heading__meta"><SlidersHorizontal size={15} /> {!loading && !error ? `${videoCount} videos` : "Filter by subject"}</span>
        </div>
        <div className="library-filters">
          <label className="library-filters__subject">
            <span>Subject</span>
            <select
              value={subjectId}
              onChange={(event) => {
                setSubjectId(event.target.value);
                const nextParams = new URLSearchParams(searchParams);
                if (event.target.value) nextParams.set("subject", event.target.value);
                else nextParams.delete("subject");
                if (query.trim()) nextParams.set("search", query.trim());
                setSearchParams(nextParams);
              }}
              aria-label="Filter videos by subject"
            >
              <option value="">All subjects</option>
              {subjects.map((subject) => (
                <option key={subject.id ?? subject.pk} value={subject.id ?? subject.pk}>
                  {subject.subject_code ? `${subject.subject_code} — ` : ""}
                  {subject.name || subject.title}
                </option>
              ))}
            </select>
          </label>
          {(query || subjectId) && (
            <button className="text-button" type="button" onClick={clearFilters}>Clear filters</button>
          )}
        </div>
        {error && <Notice onRetry={() => load()}>{error}</Notice>}
        {loading && !videos.length && <InlineLoading label="Loading presentations…" />}
        {videos.length > 0 && (
          <div className="video-grid">
            {videos.map((video) => <VideoCard video={video} key={video.id ?? video.pk} />)}
          </div>
        )}
        {!loading && !videos.length && !error && (
          <EmptyState
            title={query || subjectId ? "No matching presentations" : "No presentations yet"}
            description={query || subjectId ? "Try another search or subject filter." : "Student presentations will appear here once they’re shared."}
          />
        )}
      </section>
    </>
  );
}
