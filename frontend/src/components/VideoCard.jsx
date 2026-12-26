import { ArrowUpRight, Play, UserRound } from "lucide-react";
import { Link } from "react-router-dom";

import { getPresenterName } from "../services/library.js";

export default function VideoCard({ video }) {
  const id = video.id ?? video.pk;
  const subject = video.subject?.name || video.subject_name || "Presentation";
  const date = video.presentation_date || video.created_at;

  return (
    <article className="video-card">
      <Link
        className="video-card__art"
        to={`/videos/${encodeURIComponent(id)}`}
        aria-label={`Watch ${video.title || "presentation"}`}
      >
        <span className="video-card__art-grid" />
        <span className="video-card__play"><Play size={19} fill="currentColor" /></span>
        <span className="video-card__tag">{subject}</span>
        <ArrowUpRight className="video-card__open" size={17} />
      </Link>
      <div className="video-card__body">
        <Link className="video-card__title" to={`/videos/${encodeURIComponent(id)}`}>
          {video.title || "Untitled presentation"}
        </Link>
        <div className="video-card__meta">
          <span><UserRound size={14} />{getPresenterName(video)}</span>
          {date && <time dateTime={date}>{formatDate(date)}</time>}
        </div>
      </div>
    </article>
  );
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}
