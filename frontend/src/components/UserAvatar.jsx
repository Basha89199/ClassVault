export default function UserAvatar({ user, className = "" }) {
  const displayName =
    user?.full_name ||
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.roll_number ||
    user?.email ||
    "Student";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  return (
    <span className={`avatar ${className}`.trim()}>
      <span className="avatar__initials">{initials}</span>
      {user?.profile_picture && (
        <img
          src={user.profile_picture}
          alt=""
          onError={(event) => event.currentTarget.remove()}
        />
      )}
    </span>
  );
}
