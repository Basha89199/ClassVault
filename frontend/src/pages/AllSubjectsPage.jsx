import { Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import EmptyState from "../components/EmptyState.jsx";
import { InlineLoading, Notice } from "../components/Feedback.jsx";
import PageHeading from "../components/PageHeading.jsx";
import SubjectCard from "../components/SubjectCard.jsx";
import { getErrorMessage } from "../services/api.js";
import { fetchSubjects, getCollection } from "../services/library.js";

export default function AllSubjectsPage() {
  const [query, setQuery] = useState("");
  const [subjects, setSubjects] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (signal, search = query.trim()) => {
    setLoading(true);
    setError("");
    try {
      const collection = getCollection(await fetchSubjects(search ? { search } : {}, signal));
      setSubjects(collection.items);
      setCount(collection.count);
    } catch (requestError) {
      if (requestError.name !== "CanceledError") {
        setError(getErrorMessage(requestError, "Subjects could not be loaded."));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => load(controller.signal), 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);

  return (
    <>
      <PageHeading
        eyebrow="LEARN ACROSS YOUR CLASS"
        title="All subjects"
        description="Choose a subject to explore the presentations shared by students in your college."
        action={<Link className="button button--secondary" to="/library">Browse video library</Link>}
      />
      <div className="library-search" role="search">
        <Search size={19} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Find a subject…"
          aria-label="Find a subject"
        />
      </div>

      <section className="section-block section-block--last">
        <div className="section-heading">
          <div><span className="eyebrow">SUBJECT DIRECTORY</span><h2>{query ? "Matching subjects" : "Browse all subjects"}</h2></div>
          {!loading && !error && <span className="section-heading__meta">{count} subjects</span>}
        </div>
        {error && <Notice onRetry={() => load()}>{error}</Notice>}
        {loading && !subjects.length && <InlineLoading label="Loading subjects…" />}
        {subjects.length > 0 && (
          <div className="subject-grid">
            {subjects.map((subject, index) => (
              <SubjectCard subject={subject} index={index} key={subject.id ?? subject.pk} />
            ))}
          </div>
        )}
        {!loading && !subjects.length && !error && (
          <EmptyState
            title={query ? "No subjects match that search" : "No subjects available yet"}
            description={query ? "Try another subject name." : "Subjects will appear here once your college adds them to ClassVault."}
          />
        )}
      </section>
    </>
  );
}
