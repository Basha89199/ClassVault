import { ArrowUpRight, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";

const tones = ["blue", "violet", "cyan", "rose"];

export default function SubjectCard({ subject, index = 0 }) {
  const id = subject.id ?? subject.pk;
  const videoCount = subject.video_count ?? subject.videos_count;

  return (
    <Link
      className={`subject-card subject-card--${tones[index % tones.length]}`}
      to={`/subjects/${encodeURIComponent(id)}`}
    >
      <div className="subject-card__top">
        <span className="subject-card__icon"><BookOpen size={20} /></span>
        {subject.subject_code && <span className="subject-card__code">{subject.subject_code}</span>}
        <ArrowUpRight size={18} className="subject-card__arrow" />
      </div>
      <h3>{subject.name || subject.title || "Untitled subject"}</h3>
      <p>{subject.description || "Explore student presentations for this subject."}</p>
      <span className="subject-card__count">
        {Number.isFinite(Number(videoCount)) ? `${videoCount} presentations` : "Browse presentations"}
      </span>
    </Link>
  );
}
